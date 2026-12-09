// Server-side fetch guard for the image proxy (SSRF protection). Lives outside
// api/ so Vercel doesn't build it as its own function.
//
// A URL the browser hands us must never make this server talk to itself, to
// the cloud provider's metadata service, or to any private network. Checking
// the hostname text is not enough: a public name can resolve to a private
// address, a redirect can point anywhere, and an IP can be written many ways.
// So safeFetch():
//   1. accepts http/https only, with no credentials in the URL;
//   2. resolves the host itself and refuses if ANY address it resolves to is
//      not a public one (IPv4 and IPv6, including IPv4-mapped IPv6);
//   3. connects to exactly the addresses it just checked (the socket's DNS
//      lookup is pinned to them), so a second, different DNS answer cannot
//      slip in between the check and the connection;
//   4. follows redirects by hand, a few hops at most, running 1-3 again for
//      every hop;
//   5. stops reading as soon as the body passes the size limit, and gives up
//      after a time limit.
// Bare-number hosts (http://2130706433/, http://0x7f.1/) are turned into
// dotted IPv4 by the URL parser before step 2, and are checked there too.

import { lookup as dnsLookup } from 'node:dns';
import * as http from 'node:http';
import * as https from 'node:https';
import { isIP } from 'node:net';
import type { Readable } from 'node:stream';
import * as zlib from 'node:zlib';

export type Addr = { address: string; family: number };
export type LookupAll = (host: string) => Promise<Addr[]>;

export type SafeFetchCode = 'bad_url' | 'blocked' | 'dns' | 'timeout' | 'too_large' | 'too_many_redirects' | 'network';

export class SafeFetchError extends Error {
  code: SafeFetchCode;
  constructor(code: SafeFetchCode, message: string) {
    super(message);
    this.name = 'SafeFetchError';
    this.code = code;
  }
}

// ---------- address classification ----------

function parseIPv4(s: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (!m) return null;
  const b = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  return b.every((x) => x <= 255) ? b : null;
}

// 16 bytes, or null. Accepts "::" compression and a dotted IPv4 tail.
function parseIPv6(input: string): number[] | null {
  let s = input;
  const zone = s.indexOf('%');
  if (zone >= 0) s = s.slice(0, zone);
  if (!s.includes(':')) return null;
  let tail: number[] = [];
  const lastColon = s.lastIndexOf(':');
  const last = s.slice(lastColon + 1);
  if (last.includes('.')) {
    const v4 = parseIPv4(last);
    if (!v4) return null;
    tail = v4;
    s = s.slice(0, lastColon + 1) + '0:0';
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const groups = (part: string): number[] | null => {
    if (part === '') return [];
    const out: number[] = [];
    for (const g of part.split(':')) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  };
  const head = groups(halves[0]);
  const rest = halves.length === 2 ? groups(halves[1]) : [];
  if (!head || !rest) return null;
  let words: number[];
  if (halves.length === 2) {
    const fill = 8 - head.length - rest.length;
    if (fill < 1) return null;
    words = [...head, ...new Array<number>(fill).fill(0), ...rest];
  } else {
    if (head.length !== 8) return null;
    words = head;
  }
  const bytes: number[] = [];
  for (const w of words) bytes.push(w >> 8, w & 0xff);
  if (tail.length === 4) bytes.splice(12, 4, ...tail);
  return bytes;
}

function blockedV4(b: number[]): boolean {
  const [a, c] = b;
  if (a === 0) return true; // 0.0.0.0/8 "this network"
  if (a === 10) return true; // private
  if (a === 100 && c >= 64 && c <= 127) return true; // 100.64/10 carrier-grade NAT
  if (a === 127) return true; // loopback
  if (a === 169 && c === 254) return true; // link-local, incl. 169.254.169.254 metadata
  if (a === 172 && c >= 16 && c <= 31) return true; // private
  if (a === 192 && c === 0 && b[2] === 0) return true; // 192.0.0.0/24 protocol assignments
  if (a === 192 && c === 0 && b[2] === 2) return true; // TEST-NET-1
  if (a === 192 && c === 88 && b[2] === 99) return true; // 6to4 relay
  if (a === 192 && c === 168) return true; // private
  if (a === 198 && (c === 18 || c === 19)) return true; // benchmarking
  if (a === 198 && c === 51 && b[2] === 100) return true; // TEST-NET-2
  if (a === 203 && c === 0 && b[2] === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast, reserved, broadcast
  return false;
}

function blockedV6(b: number[]): boolean {
  const zeroUpTo = (n: number) => b.slice(0, n).every((x) => x === 0);
  // ::ffff:a.b.c.d (IPv4-mapped): judge the IPv4 address inside.
  if (zeroUpTo(10) && b[10] === 0xff && b[11] === 0xff) return blockedV4(b.slice(12));
  // ::a.b.c.d (IPv4-compatible, long deprecated), which also covers :: and ::1.
  if (zeroUpTo(12)) return true;
  // Only global unicast (2000::/3) can be public. That alone rules out
  // loopback, unique-local fc00::/7, link-local fe80::/10, site-local,
  // multicast ff00::/8, NAT64 64:ff9b::/96 and the discard prefix.
  if ((b[0] & 0xe0) !== 0x20) return true;
  if (b[0] === 0x20 && b[1] === 0x01) {
    if (b[2] === 0x0d && b[3] === 0xb8) return true; // 2001:db8::/32 documentation
    if (b[2] < 0x02) return true; // 2001::/23 special purpose (Teredo, ORCHID, ...)
  }
  if (b[0] === 0x20 && b[1] === 0x02) return true; // 2002::/16 6to4 wraps an IPv4 address
  return false;
}

// True for anything that is not a plain public unicast address. Text that is
// not an IP address at all is blocked too.
export function isBlockedAddress(ip: string): boolean {
  const s = String(ip || '').trim().replace(/^\[|\]$/g, '');
  const v4 = parseIPv4(s);
  if (v4) return blockedV4(v4);
  const v6 = parseIPv6(s);
  if (v6) return blockedV6(v6);
  return true;
}

const BLOCKED_NAMES = new Set(['localhost', 'metadata', 'metadata.google.internal', 'instance-data']);
const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.intranet', '.lan', '.home.arpa'];

// A cheap first pass on the hostname text. The address check after DNS is the
// one that counts; this just refuses the obvious names without a lookup.
export function isBlockedHostname(hostname: string): boolean {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!h) return true;
  if (isIP(h)) return isBlockedAddress(h);
  if (BLOCKED_NAMES.has(h)) return true;
  return BLOCKED_SUFFIXES.some((s) => h.endsWith(s));
}

// ---------- URL + DNS check ----------

const systemLookup: LookupAll = (host) =>
  new Promise((resolve, reject) => {
    dnsLookup(host, { all: true }, (err, list) => (err ? reject(err) : resolve(list as Addr[])));
  });

export type CheckedUrl = { url: URL; addrs: Addr[] };

// Parses and vets one URL, returning the addresses the connection must use.
export async function assertPublicUrl(raw: string | URL, lookup: LookupAll = systemLookup): Promise<CheckedUrl> {
  let url: URL;
  try {
    url = typeof raw === 'string' ? new URL(raw) : raw;
  } catch {
    throw new SafeFetchError('bad_url', 'Not a valid URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SafeFetchError('bad_url', 'Only http/https URLs are supported.');
  }
  if (url.username || url.password) throw new SafeFetchError('bad_url', 'URLs with a username or password are not supported.');
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (isBlockedHostname(host)) throw new SafeFetchError('blocked', 'Host is not allowed.');
  const family = isIP(host);
  if (family) return { url, addrs: [{ address: host, family }] };
  let addrs: Addr[];
  try {
    addrs = await lookup(host);
  } catch {
    throw new SafeFetchError('dns', 'Could not resolve that host.');
  }
  if (!Array.isArray(addrs) || addrs.length === 0) throw new SafeFetchError('dns', 'Could not resolve that host.');
  // One private answer among public ones is enough to refuse the lot.
  if (addrs.some((a) => !a || isBlockedAddress(a.address))) throw new SafeFetchError('blocked', 'Host is not allowed.');
  return { url, addrs: addrs.map((a) => ({ address: a.address, family: a.family || isIP(a.address) || 4 })) };
}

// ---------- transport ----------

export type Hop = {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: () => Promise<Buffer>; // rejects with too_large past maxBytes
  discard: () => void;
};
export type HopOptions = { headers: Record<string, string>; timeoutMs: number; maxBytes: number };
export type Transport = (url: URL, addrs: Addr[], o: HopOptions) => Promise<Hop>;

// One GET over node:http(s), connecting only to `addrs`. No redirects.
export const nodeTransport: Transport = (url, addrs, o) =>
  new Promise<Hop>((resolve, reject) => {
    const hostname = url.hostname.replace(/^\[|\]$/g, '');
    const secure = url.protocol === 'https:';
    let settled = false;
    let timedOut = false;
    let timer: NodeJS.Timeout | null = null;
    const asError = (e: Error): SafeFetchError =>
      timedOut ? new SafeFetchError('timeout', 'Upstream timed out.')
        : e instanceof SafeFetchError ? e : new SafeFetchError('network', e.message);
    const stop = () => { if (timer) { clearTimeout(timer); timer = null; } };
    // http hands the socket a lookup function; ours only ever answers with the
    // addresses that passed the check.
    const pinned = (_host: string, opts: unknown, cb?: unknown): void => {
      const done = (typeof opts === 'function' ? opts : cb) as (e: Error | null, a?: unknown, f?: number) => void;
      const all = typeof opts === 'object' && opts !== null && (opts as { all?: boolean }).all === true;
      if (all) done(null, addrs);
      else done(null, addrs[0].address, addrs[0].family);
    };
    const req = (secure ? https : http).request(
      {
        protocol: url.protocol,
        hostname,
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        headers: o.headers,
        agent: false,
        lookup: pinned as never,
      },
      (res) => {
        settled = true;
        // A response nobody reads yet must not crash the process if the
        // socket dies or the clock runs out; body() reports those itself.
        res.on('error', () => {});
        const headers = res.headers as Record<string, string | string[] | undefined>;
        const discard = () => { stop(); res.destroy(); req.destroy(); };
        const body = () =>
          new Promise<Buffer>((ok, bad) => {
            if (timedOut || res.destroyed) { bad(asError(new Error('Upstream closed the connection early.'))); return; }
            const enc = String(headers['content-encoding'] || '').trim().toLowerCase();
            let stream: Readable = res;
            if (enc === 'gzip' || enc === 'x-gzip') stream = res.pipe(zlib.createGunzip());
            else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
            else if (enc === 'br') stream = res.pipe(zlib.createBrotliDecompress());
            const chunks: Buffer[] = [];
            let size = 0;
            let finished = false;
            const end = (err: Error | null) => {
              if (finished) return;
              finished = true;
              stop();
              if (err) { res.destroy(); req.destroy(); bad(asError(err)); } else ok(Buffer.concat(chunks));
            };
            stream.on('data', (c: Buffer) => {
              size += c.length;
              if (size > o.maxBytes) end(new SafeFetchError('too_large', `Image too large (over ${o.maxBytes} bytes).`));
              else chunks.push(c);
            });
            stream.on('end', () => end(null));
            stream.on('error', (e: Error) => end(e));
            if (stream !== res) res.on('error', (e: Error) => end(e));
            res.on('aborted', () => end(new SafeFetchError('network', 'Upstream closed the connection early.')));
            res.on('close', () => { if (!res.complete) end(new SafeFetchError('network', 'Upstream closed the connection early.')); });
          });
        resolve({ status: res.statusCode || 0, headers, body, discard });
      },
    );
    // One clock for the whole hop: connect, headers and body.
    timer = setTimeout(() => { timedOut = true; req.destroy(new Error('timeout')); }, o.timeoutMs);
    req.on('error', (e: Error) => {
      if (settled) return; // the body reader reports errors after the headers
      stop();
      reject(asError(e));
    });
    req.end();
  });

// ---------- safeFetch ----------

export type SafeFetchOptions = {
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  lookup?: LookupAll;
  transport?: Transport;
};

export type SafeResponse = {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  url: string; // the URL that finally answered
  body: () => Promise<Buffer>;
  discard: () => void;
};

export const DEFAULT_MAX_REDIRECTS = 4;

export async function safeFetch(raw: string, opts: SafeFetchOptions = {}): Promise<SafeResponse> {
  const lookup = opts.lookup || systemLookup;
  const transport = opts.transport || nodeTransport;
  const maxRedirects = opts.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const hopOpts: HopOptions = {
    headers: opts.headers || {},
    timeoutMs: opts.timeoutMs ?? 30000,
    maxBytes: opts.maxBytes ?? 10 * 1024 * 1024,
  };
  let next: string | URL = raw;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const { url, addrs } = await assertPublicUrl(next, lookup);
    const r = await transport(url, addrs, hopOpts);
    const loc = r.headers.location;
    const location = Array.isArray(loc) ? loc[0] : loc;
    if ([301, 302, 303, 307, 308].includes(r.status) && location) {
      r.discard();
      try {
        next = new URL(location, url);
      } catch {
        throw new SafeFetchError('bad_url', 'Upstream sent a redirect that is not a valid URL.');
      }
      continue;
    }
    return { status: r.status, headers: r.headers, url: url.toString(), body: r.body, discard: r.discard };
  }
  throw new SafeFetchError('too_many_redirects', `Too many redirects (more than ${maxRedirects}).`);
}

// ---------- allowlisted redirect following for fetch() ----------
// For endpoints that may only talk to a fixed family of hosts (TikTok and its
// CDNs). fetch()'s own redirect following would go wherever the upstream
// points; this follows by hand and stops at the first hop that leaves the
// allowlist, returning that redirect response un-followed.

export async function fetchWithinAllowlist(
  target: string,
  init: RequestInit,
  isAllowed: (url: URL) => boolean,
  maxRedirects = 20, // the same ceiling fetch() uses itself
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  let current = target;
  for (let hop = 0; ; hop++) {
    const res = await fetchImpl(current, { ...init, redirect: 'manual' });
    const location = res.headers.get('location');
    if (![301, 302, 303, 307, 308].includes(res.status) || !location) return res;
    let nextUrl: URL;
    try {
      nextUrl = new URL(location, current);
    } catch {
      return res;
    }
    if (hop >= maxRedirects || !isAllowed(nextUrl)) return res;
    // Release the redirect's body without waiting for it. A host that wraps
    // fetch() can hand back a body whose cancel() never settles (Next.js
    // splits each GET body in two); waiting here would stop the follow at
    // the first hop. The body is dropped either way.
    try { void res.body?.cancel().catch(() => { /* nothing to release */ }); } catch { /* nothing to release */ }
    current = nextUrl.toString();
  }
}
