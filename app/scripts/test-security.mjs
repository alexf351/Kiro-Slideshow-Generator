// Security regression suite for the Studio's server endpoints: the shared
// access check (lib/studio-auth.ts), the SSRF guard (lib/safe-fetch.ts) and the
// handlers that use them. Same tiny ok()/eq() harness as test.mjs, same
// esbuild bundling. Nothing here leaves the machine: DNS and upstream requests
// are mocked, Blob writes are stubs, and the one real socket test talks to a
// throwaway server on 127.0.0.1.
//
// Run: node scripts/test-security.mjs   (exit 1 on any failure)

import { writeFileSync, mkdtempSync } from 'node:fs';
import http from 'node:http';
import zlib from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const dir = mkdtempSync(join(tmpdir(), 'iro-sec-test-'));

// @vercel/blob is never really called: handlers get a fake put() injected.
const blobStub = {
  name: 'blob-stub',
  setup(build) {
    build.onResolve({ filter: /^@vercel\/(blob|node)$/ }, (a) => ({ path: a.path, namespace: 'blob-stub' }));
    build.onLoad({ filter: /.*/, namespace: 'blob-stub' }, () => ({ contents: 'export async function put(){ throw new Error("blob disabled in tests"); }', loader: 'js' }));
  },
};

async function load(relFromRepoRoot) {
  const out = await esbuild.build({
    entryPoints: [new URL(`../../${relFromRepoRoot}`, import.meta.url).pathname],
    bundle: true, platform: 'node', format: 'esm', write: false, plugins: [blobStub],
  });
  const file = join(dir, relFromRepoRoot.replace(/[\/.]/g, '_') + '.mjs');
  writeFileSync(file, out.outputFiles[0].text);
  return import(pathToFileURL(file).href);
}

let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log(`✗ ${n}`); } };
const eq = (n, a, b) => ok(n + ` (got ${JSON.stringify(a)})`, JSON.stringify(a) === JSON.stringify(b));

// Made-up values, only ever compared inside this file.
const TOKEN = 'studio-panel-password-0001';
const OTHER = 'another-long-password-0002';
const READ = 'read-only-panel-token-0003';
const HOST = 'studio.example.app';
const ORIGIN = `https://${HOST}`;

function mockRes() {
  const r = {
    statusCode: 0, headers: {}, body: undefined, ended: false,
    setHeader(k, v) { r.headers[k.toLowerCase()] = v; return r; },
    status(s) { r.statusCode = s; return r; },
    json(b) { r.body = b; r.ended = true; return r; },
    send(b) { r.body = b; r.ended = true; return r; },
    end() { r.ended = true; return r; },
  };
  return r;
}
const mkReq = ({ method = 'GET', headers = {}, query = {}, body } = {}) => ({ method, headers: { host: HOST, ...headers }, query, body });
// What a browser on the Studio page sends.
const sameOriginPost = { origin: ORIGIN, 'sec-fetch-site': 'same-origin' };
const sameOriginGet = { referer: `${ORIGIN}/`, 'sec-fetch-site': 'same-origin' };
// What a page on another site makes a browser send.
const crossSite = { origin: 'https://evil.example', referer: 'https://evil.example/x', 'sec-fetch-site': 'cross-site' };

// ---- lib/studio-auth: the access check ----
{
  const { checkStudioAccess, readStudioEnv, isSameOriginRequest, requireStudioAccess, studioStatus } = await load('lib/studio-auth.ts');
  const envTok = { FASTLANE_ADMIN_TOKEN: TOKEN };
  const envEnforce = { FASTLANE_ADMIN_TOKEN: TOKEN, STUDIO_AUTH_MODE: 'enforce' };
  const check = (headers, env, method = 'POST') => checkStudioAccess(mkReq({ method, headers }), env);

  // defaults
  eq('auth default mode is same-origin', readStudioEnv(envTok).mode, 'same-origin');
  eq('auth enforce mode read', readStudioEnv(envEnforce).mode, 'enforce');
  eq('auth mode is case/space tolerant', readStudioEnv({ ...envTok, STUDIO_AUTH_MODE: ' Enforce ' }).mode, 'enforce');
  eq('auth unknown mode value -> same-origin', readStudioEnv({ ...envTok, STUDIO_AUTH_MODE: 'strict' }).mode, 'same-origin');

  // token ok
  const t1 = check({ 'x-studio-token': TOKEN, ...crossSite }, envTok);
  ok('auth right token passes, even cross-site', t1.ok && t1.via === 'token');
  ok('auth right token via fastlane header', check({ 'x-fastlane-panel-token': TOKEN }, envEnforce).via === 'token');
  ok('auth right token via generate header', check({ 'x-generate-panel-token': TOKEN }, envEnforce).via === 'token');
  ok('auth token with surrounding space', check({ 'x-studio-token': ` ${TOKEN} ` }, envEnforce).ok);

  // wrong token
  const w1 = check({ 'x-studio-token': OTHER, ...crossSite }, envTok);
  ok('auth wrong token + cross-site refused', !w1.ok && w1.reason === 'not_same_origin');
  const w2 = check({ 'x-studio-token': OTHER, ...sameOriginPost }, envTok);
  ok('auth wrong token + same-origin passes in grace mode', w2.ok && w2.via === 'same-origin');
  ok('auth wrong token refused in enforce', !check({ 'x-studio-token': OTHER, ...sameOriginPost }, envEnforce).ok);

  // no token + same-origin
  ok('auth no token + same-origin POST passes', check(sameOriginPost, envTok).via === 'same-origin');
  ok('auth same-origin POST, Origin only (older browser)', check({ origin: ORIGIN }, envTok).ok);
  ok('auth same-origin GET via Referer', check({ referer: `${ORIGIN}/studio?x=1` }, envTok, 'GET').ok);
  ok('auth same-origin GET via Sec-Fetch-Site alone', check({ 'sec-fetch-site': 'same-origin' }, envTok, 'GET').ok);
  ok('auth host match is case-insensitive', check({ origin: `https://${HOST.toUpperCase()}` }, envTok).ok);
  ok('auth x-forwarded-host counts as the request host', checkStudioAccess({ method: 'POST', headers: { host: 'internal:3000', 'x-forwarded-host': HOST, origin: ORIGIN } }, envTok).ok);

  // cross-origin
  ok('auth cross-site POST refused', !check(crossSite, envTok).ok);
  ok('auth cross-site GET refused', !check(crossSite, envTok, 'GET').ok);
  ok('auth other Origin, no fetch metadata, refused', !check({ origin: 'https://evil.example' }, envTok).ok);
  ok('auth right Origin but Sec-Fetch-Site cross-site refused', !check({ origin: ORIGIN, 'sec-fetch-site': 'cross-site' }, envTok).ok);
  ok('auth sibling subdomain (same-site) refused', !check({ origin: `https://x.${HOST}`, 'sec-fetch-site': 'same-site' }, envTok).ok);
  ok('auth look-alike host refused', !check({ origin: `https://${HOST}.evil.example` }, envTok).ok);
  ok('auth Origin: null (sandboxed frame) refused', !check({ origin: 'null' }, envTok).ok);
  ok('auth bare request (curl, no headers) refused', !check({}, envTok).ok && !check({}, envTok, 'GET').ok);
  ok('auth typed-in URL (Sec-Fetch-Site: none) refused', !check({ 'sec-fetch-site': 'none' }, envTok, 'GET').ok);
  ok('auth POST with Referer but no Origin refused', !check({ referer: `${ORIGIN}/` }, envTok).ok);
  ok('auth GET with foreign Referer refused', !check({ referer: 'https://evil.example/' }, envTok, 'GET').ok);
  ok('auth no host header refused', !isSameOriginRequest({ method: 'POST', headers: { origin: ORIGIN } }));

  // enforce mode
  const e1 = check(sameOriginPost, envEnforce);
  ok('auth enforce: same-origin without token refused', !e1.ok && e1.reason === 'token_required' && e1.mode === 'enforce');
  ok('auth enforce: same-origin GET without token refused', !check(sameOriginGet, envEnforce, 'GET').ok);
  ok('auth enforce: right token passes', check({ 'x-studio-token': TOKEN }, envEnforce).ok);

  // no token configured
  const n1 = check(sameOriginPost, {});
  ok('auth no token set: same-origin passes', n1.ok && n1.via === 'same-origin' && n1.tokenConfigured === false);
  ok('auth no token set: cross-site refused', !check(crossSite, {}).ok);
  ok('auth no token set: a presented token proves nothing', !check({ 'x-studio-token': TOKEN, ...crossSite }, {}).ok);
  const n2 = readStudioEnv({ STUDIO_AUTH_MODE: 'enforce' });
  ok('auth enforce without a token falls back to same-origin', n2.mode === 'same-origin' && n2.requestedMode === 'enforce');
  ok('auth enforce without a token: same-origin still passes', check(sameOriginPost, { STUDIO_AUTH_MODE: 'enforce' }).ok);
  ok('auth empty presented token never matches empty server token', !check({ 'x-studio-token': '', ...crossSite }, { FASTLANE_ADMIN_TOKEN: '' }).ok);

  // short token, precedence, read token
  const short = { FASTLANE_ADMIN_TOKEN: 'short', STUDIO_AUTH_MODE: 'enforce' };
  ok('auth too-short token is not accepted', !check({ 'x-studio-token': 'short', ...crossSite }, short).ok && readStudioEnv(short).tokenUsable === false);
  const both = { STUDIO_ADMIN_TOKEN: OTHER, FASTLANE_ADMIN_TOKEN: TOKEN, STUDIO_AUTH_MODE: 'enforce' };
  ok('auth STUDIO_ADMIN_TOKEN wins when set', check({ 'x-studio-token': OTHER }, both).ok && !check({ 'x-studio-token': TOKEN }, both).ok);
  eq('auth token source reported', [readStudioEnv(both).tokenSource, readStudioEnv(envTok).tokenSource, readStudioEnv({}).tokenSource], ['STUDIO_ADMIN_TOKEN', 'FASTLANE_ADMIN_TOKEN', '']);
  ok('auth read-only Fastlane token does not unlock the Studio', !check({ 'x-fastlane-panel-token': READ }, { ...envEnforce, FASTLANE_READ_TOKEN: READ }).ok);

  // requireStudioAccess answers 401 itself
  const res = mockRes();
  const allowed = requireStudioAccess(mkReq({ method: 'POST', headers: crossSite }), res, envTok);
  ok('auth deny -> 401, no-store, code', allowed === false && res.statusCode === 401 && res.headers['cache-control'] === 'no-store' && res.body.code === 'studio_locked');
  ok('auth deny message points at the panel', /Fastlane or Generate panel/.test(res.body.error) && !JSON.stringify(res.body).includes(TOKEN));
  const res2 = mockRes();
  requireStudioAccess(mkReq({ method: 'POST', headers: crossSite }), res2, {});
  ok('auth deny message when no token is set', res2.statusCode === 401 && /no panel password is set/.test(res2.body.error));
  const res3 = mockRes();
  ok('auth allow leaves the response alone', requireStudioAccess(mkReq({ method: 'POST', headers: sameOriginPost }), res3, envTok) === true && res3.statusCode === 0);

  // status for the UI
  const st = studioStatus(mkReq({ headers: { 'x-fastlane-panel-token': TOKEN } }), envTok);
  eq('auth status with the right password', st, { mode: 'same-origin', requestedMode: 'same-origin', tokenSet: true, tokenTooShort: false, tokenSource: 'FASTLANE_ADMIN_TOKEN', unlocked: true });
  const st2 = studioStatus(mkReq({}), {});
  ok('auth status exposes the no-token state', st2.tokenSet === false && st2.unlocked === false && st2.mode === 'same-origin');
  ok('auth status never carries a token value', !JSON.stringify(st).includes(TOKEN));
}

// ---- lib/safe-fetch: address rules ----
const sf = await load('lib/safe-fetch.ts');
{
  const { isBlockedAddress, isBlockedHostname } = sf;
  const priv = [
    '127.0.0.1', '127.255.255.254', '10.0.0.1', '10.255.255.255', '172.16.0.1', '172.31.255.255', '192.168.1.1',
    '169.254.169.254', '169.254.0.1', '100.64.0.1', '100.127.255.255', '0.0.0.0', '0.1.2.3', '192.0.0.1', '192.0.2.5',
    '198.18.0.1', '198.19.255.255', '198.51.100.7', '203.0.113.9', '224.0.0.1', '239.255.255.255', '240.0.0.1', '255.255.255.255',
    '::', '::1', '0:0:0:0:0:0:0:1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:10.0.0.1', '::ffff:169.254.169.254', '::ffff:a9fe:a9fe',
    '::127.0.0.1', 'fc00::1', 'fd12:3456:789a::1', 'fe80::1', 'fe80::1%eth0', 'febf::1', 'fec0::1', 'ff02::1', '64:ff9b::7f00:1',
    '64:ff9b::a9fe:a9fe', '100::1', '2001:db8::1', '2001::1', '2002:7f00:1::1', '2002:a9fe:a9fe::1', '[::1]',
  ];
  const pub = ['8.8.8.8', '1.1.1.1', '93.184.216.34', '172.15.255.255', '172.32.0.1', '100.63.255.255', '100.128.0.1', '169.253.1.1', '192.167.1.1', '198.17.0.1', '223.255.255.254',
    '2606:4700:4700::1111', '2a00:1450:4001:81b::200e', '2001:4860:4860::8888', '::ffff:8.8.8.8', '::ffff:808:808'];
  eq('ssrf private/reserved addresses blocked', priv.filter((a) => !isBlockedAddress(a)), []);
  eq('ssrf public addresses allowed', pub.filter((a) => isBlockedAddress(a)), []);
  eq('ssrf junk is blocked, not allowed', ['', 'not-an-ip', '1.2.3', '1.2.3.4.5', '256.1.1.1', ':::', '1::2::3', 'gggg::1'].filter((a) => !isBlockedAddress(a)), []);
  eq('ssrf blocked hostnames', ['localhost', 'LOCALHOST', 'localhost.', 'a.localhost', 'printer.local', 'metadata.google.internal', 'x.internal', 'nas.lan', 'box.home.arpa', '', '127.0.0.1', '[::1]'].filter((h) => !isBlockedHostname(h)), []);
  eq('ssrf ordinary hostnames pass the name check', ['example.com', 'i.pinimg.com', 'localhost.example.com', 'internal.example.com'].filter((h) => isBlockedHostname(h)), []);
}

// ---- lib/safe-fetch: URL + DNS check, redirects ----
{
  const { assertPublicUrl, safeFetch, SafeFetchError } = sf;
  const dns = {
    'img.example.com': [{ address: '93.184.216.34', family: 4 }],
    'v6.example.com': [{ address: '2606:4700:4700::1111', family: 6 }],
    'rebind.example.com': [{ address: '127.0.0.1', family: 4 }],
    'meta.example.com': [{ address: '169.254.169.254', family: 4 }],
    'mixed.example.com': [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.5', family: 4 }],
    'v6priv.example.com': [{ address: 'fd00::1', family: 6 }],
    'mapped.example.com': [{ address: '::ffff:127.0.0.1', family: 6 }],
    'empty.example.com': [],
  };
  const looked = [];
  const lookup = async (h) => { looked.push(h); if (!(h in dns)) throw new Error('ENOTFOUND'); return dns[h]; };
  const codeOf = async (p) => { try { await p; return 'ok'; } catch (e) { return e instanceof SafeFetchError ? e.code : `other:${e.message}`; } };

  eq('ssrf public host ok', await codeOf(assertPublicUrl('https://img.example.com/a.jpg', lookup)), 'ok');
  const c = await assertPublicUrl('https://img.example.com/a.jpg', lookup);
  eq('ssrf returns the checked addresses to pin', c.addrs, [{ address: '93.184.216.34', family: 4 }]);
  eq('ssrf public IPv6 host ok', await codeOf(assertPublicUrl('https://v6.example.com/', lookup)), 'ok');
  eq('ssrf name resolving to loopback blocked', await codeOf(assertPublicUrl('https://rebind.example.com/', lookup)), 'blocked');
  eq('ssrf name resolving to metadata blocked', await codeOf(assertPublicUrl('http://meta.example.com/latest/meta-data/', lookup)), 'blocked');
  eq('ssrf one private answer among public ones blocked', await codeOf(assertPublicUrl('https://mixed.example.com/', lookup)), 'blocked');
  eq('ssrf name resolving to private IPv6 blocked', await codeOf(assertPublicUrl('https://v6priv.example.com/', lookup)), 'blocked');
  eq('ssrf name resolving to IPv4-mapped loopback blocked', await codeOf(assertPublicUrl('https://mapped.example.com/', lookup)), 'blocked');
  eq('ssrf unresolvable host', await codeOf(assertPublicUrl('https://nope.example.com/', lookup)), 'dns');
  eq('ssrf empty DNS answer', await codeOf(assertPublicUrl('https://empty.example.com/', lookup)), 'dns');

  // IP literals in every spelling: refused before any lookup.
  looked.length = 0;
  const literals = [
    'http://127.0.0.1/', 'http://10.1.2.3/', 'http://192.168.0.1:8080/x', 'http://169.254.169.254/latest/meta-data/',
    'http://2130706433/', 'http://0x7f000001/', 'http://0x7f.0.0.1/', 'http://0177.0.0.1/', 'http://017700000001/', 'http://127.1/', 'http://0/',
    'http://3232235521/', 'http://2852039166/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://[::ffff:a9fe:a9fe]/',
    'http://[fd00::1]/', 'http://[fe80::1]/', 'http://[::]/', 'http://localhost/', 'http://localhost./', 'http://foo.localhost/', 'http://metadata.google.internal/',
  ];
  const leaked = [];
  for (const u of literals) if ((await codeOf(assertPublicUrl(u, lookup))) !== 'blocked') leaked.push(u);
  eq('ssrf private IP literals blocked (dotted, decimal, hex, octal, IPv6)', leaked, []);
  eq('ssrf literals are refused without a DNS lookup', looked, []);
  eq('ssrf public IP literal ok', await codeOf(assertPublicUrl('http://93.184.216.34/a.png', lookup)), 'ok');

  eq('ssrf non-http schemes refused', [await codeOf(assertPublicUrl('ftp://img.example.com/a', lookup)), await codeOf(assertPublicUrl('file:///etc/passwd', lookup)), await codeOf(assertPublicUrl('data:image/png;base64,AAAA', lookup)), await codeOf(assertPublicUrl('gopher://img.example.com/', lookup))], ['bad_url', 'bad_url', 'bad_url', 'bad_url']);
  eq('ssrf credentials in URL refused', await codeOf(assertPublicUrl('https://user:pw@img.example.com/', lookup)), 'bad_url');
  eq('ssrf garbage URL refused', await codeOf(assertPublicUrl('not a url', lookup)), 'bad_url');

  // Redirects: each hop is checked before it is requested.
  const mkTransport = (routes, seen) => async (url, addrs) => {
    seen.push({ url: url.toString(), addrs });
    const r = routes[url.toString()];
    if (!r) return { status: 404, headers: {}, body: async () => Buffer.alloc(0), discard() {} };
    return { status: r.status, headers: r.headers || {}, body: async () => Buffer.from(r.body || ''), discard() {} };
  };
  let seen = [];
  const r1 = await safeFetch('https://img.example.com/start', {
    lookup,
    transport: mkTransport({
      'https://img.example.com/start': { status: 302, headers: { location: '/next' } },
      'https://img.example.com/next': { status: 301, headers: { location: 'https://v6.example.com/final.png' } },
      'https://v6.example.com/final.png': { status: 200, headers: { 'content-type': 'image/png' }, body: 'PNG' },
    }, seen),
  });
  ok('ssrf follows public redirects (relative + absolute)', r1.status === 200 && r1.url === 'https://v6.example.com/final.png' && (await r1.body()).toString() === 'PNG' && seen.length === 3);
  ok('ssrf every hop connects to its own checked addresses', seen[0].addrs[0].address === '93.184.216.34' && seen[2].addrs[0].address === '2606:4700:4700::1111');

  for (const [name, target] of [
    ['a private IP', 'http://169.254.169.254/latest/meta-data/'],
    ['loopback', 'http://127.0.0.1:9001/'],
    ['a decimal IP', 'http://2130706433/'],
    ['IPv6 loopback', 'http://[::1]/'],
    ['a name that resolves privately', 'https://rebind.example.com/'],
    ['localhost', 'http://localhost/admin'],
  ]) {
    seen = [];
    const code = await codeOf(safeFetch('https://img.example.com/start', { lookup, transport: mkTransport({ 'https://img.example.com/start': { status: 302, headers: { location: target } } }, seen) }));
    ok(`ssrf redirect to ${name} blocked, never requested`, code === 'blocked' && seen.length === 1 && seen[0].url === 'https://img.example.com/start');
  }
  seen = [];
  eq('ssrf redirect to a non-http scheme refused', await codeOf(safeFetch('https://img.example.com/start', { lookup, transport: mkTransport({ 'https://img.example.com/start': { status: 302, headers: { location: 'file:///etc/passwd' } } }, seen) })), 'bad_url');

  // Hop limit.
  seen = [];
  const loopRoutes = {};
  for (let i = 0; i < 10; i++) loopRoutes[`https://img.example.com/h${i}`] = { status: 302, headers: { location: `/h${i + 1}` } };
  eq('ssrf redirect chain capped', await codeOf(safeFetch('https://img.example.com/h0', { lookup, transport: mkTransport(loopRoutes, seen) })), 'too_many_redirects');
  eq('ssrf at most 4 redirects are followed', seen.length, 5);
  seen = [];
  const r2 = await safeFetch('https://img.example.com/x', { lookup, transport: mkTransport({ 'https://img.example.com/x': { status: 302, headers: {} } }, seen) });
  eq('ssrf 3xx without Location is returned as is', r2.status, 302);
}

// ---- lib/safe-fetch: the real socket path, against a local server ----
{
  const { nodeTransport, SafeFetchError } = sf;
  const big = Buffer.alloc(200_000, 0x61);
  let seenHost = '';
  const server = http.createServer((req, res) => {
    seenHost = req.headers.host || '';
    if (req.url === '/ok') { res.writeHead(200, { 'content-type': 'image/png' }); res.end('PNGDATA'); return; }
    if (req.url === '/big') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(big); return; }
    if (req.url === '/gzip') { res.writeHead(200, { 'content-type': 'image/png', 'content-encoding': 'gzip' }); res.end(zlib.gzipSync('PNGDATA')); return; }
    if (req.url === '/bomb') { res.writeHead(200, { 'content-type': 'image/png', 'content-encoding': 'gzip' }); res.end(zlib.gzipSync(big)); return; }
    if (req.url === '/cut') { res.writeHead(200, { 'content-type': 'image/png', 'content-length': '1000' }); res.write('partial'); setTimeout(() => res.destroy(), 20); return; }
    if (req.url === '/redir') { res.writeHead(302, { location: 'http://127.0.0.1:1/' }); res.end(); return; }
    if (req.url === '/slow') { res.writeHead(200, { 'content-type': 'image/png' }); res.write('x'); return; } // never ends
    res.writeHead(404); res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  // "pinned.test" does not exist in DNS: the only way to reach the server is
  // through the address list handed to the transport.
  const pin = [{ address: '127.0.0.1', family: 4 }];
  const o = { headers: { 'User-Agent': 'test' }, timeoutMs: 4000, maxBytes: 100_000 };
  try {
    const hop = await nodeTransport(new URL(`http://pinned.test:${port}/ok`), pin, o);
    ok('transport connects to the pinned address', hop.status === 200 && (await hop.body()).toString() === 'PNGDATA' && seenHost === `pinned.test:${port}`);
    const hopBig = await nodeTransport(new URL(`http://pinned.test:${port}/big`), pin, o);
    let bigCode = '';
    try { await hopBig.body(); } catch (e) { bigCode = e instanceof SafeFetchError ? e.code : String(e); }
    eq('transport stops reading past the size limit', bigCode, 'too_large');
    const hopGz = await nodeTransport(new URL(`http://pinned.test:${port}/gzip`), pin, o);
    eq('transport decodes a gzip body', (await hopGz.body()).toString(), 'PNGDATA');
    const hopBomb = await nodeTransport(new URL(`http://pinned.test:${port}/bomb`), pin, o);
    let bombCode = '';
    try { await hopBomb.body(); } catch (e) { bombCode = e instanceof SafeFetchError ? e.code : String(e); }
    eq('transport applies the size limit after decompression', bombCode, 'too_large');
    const hopCut = await nodeTransport(new URL(`http://pinned.test:${port}/cut`), pin, o);
    let cutCode = '';
    try { await hopCut.body(); } catch (e) { cutCode = e instanceof SafeFetchError ? e.code : String(e); }
    eq('transport reports a body cut short', cutCode, 'network');
    const hopLate = await nodeTransport(new URL(`http://pinned.test:${port}/slow`), pin, { ...o, timeoutMs: 150 });
    await new Promise((r) => setTimeout(r, 300));
    let lateCode = '';
    try { await hopLate.body(); } catch (e) { lateCode = e instanceof SafeFetchError ? e.code : String(e); }
    eq('transport: reading after the clock ran out fails instead of hanging', lateCode, 'timeout');
    const hopRedir = await nodeTransport(new URL(`http://pinned.test:${port}/redir`), pin, o);
    ok('transport does not follow redirects itself', hopRedir.status === 302 && hopRedir.headers.location === 'http://127.0.0.1:1/');
    hopRedir.discard();
    const hopSlow = await nodeTransport(new URL(`http://pinned.test:${port}/slow`), pin, { ...o, timeoutMs: 300 });
    let slowCode = '';
    try { await hopSlow.body(); } catch (e) { slowCode = e instanceof SafeFetchError ? e.code : String(e); }
    eq('transport times out a stalled body', slowCode, 'timeout');
    let deadCode = '';
    try { await nodeTransport(new URL('http://pinned.test:1/ok'), pin, { ...o, timeoutMs: 2000 }); } catch (e) { deadCode = e instanceof SafeFetchError ? e.code : String(e); }
    ok(`transport reports an unreachable address as an error, not a hang (got ${deadCode})`, deadCode === 'network' || deadCode === 'timeout');
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
}

// Shared fakes for the handler tests.
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('rest-of-png')]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('rest-of-jpeg')]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 2, 3, 4]), Buffer.from('WEBPVP8 ')]);
const OWN_HOST = 'abc123def456.public.blob.vercel-storage.com';
const OWN = `https://${OWN_HOST}`;
const FOREIGN = 'https://zzz999other.public.blob.vercel-storage.com';
const envTok = { FASTLANE_ADMIN_TOKEN: TOKEN };
const envEnforce = { FASTLANE_ADMIN_TOKEN: TOKEN, STUDIO_AUTH_MODE: 'enforce' };

// ---- GET /api/proxy-image ----
{
  const { handle } = await load('api/proxy-image.ts');
  const dns = { 'img.example.com': [{ address: '93.184.216.34', family: 4 }], 'rebind.example.com': [{ address: '10.0.0.7', family: 4 }] };
  const lookup = async (h) => { if (!(h in dns)) throw new Error('ENOTFOUND'); return dns[h]; };
  const routes = {
    'https://img.example.com/a.png': { status: 200, headers: { 'content-type': 'image/png' }, body: PNG },
    'https://img.example.com/typed': { status: 200, headers: { 'content-type': 'IMAGE/JPEG; charset=binary' }, body: JPG },
    'https://img.example.com/notype': { status: 200, headers: {}, body: JPG },
    'https://img.example.com/x.svg': { status: 200, headers: { 'content-type': 'image/svg+xml' }, body: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>' },
    'https://img.example.com/x2.svg': { status: 200, headers: { 'content-type': 'image/svg+xml; charset=utf-8' }, body: '<svg/>' },
    'https://img.example.com/page': { status: 200, headers: { 'content-type': 'text/html' }, body: '<script>alert(1)</script>' },
    'https://img.example.com/huge': { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(11 * 1024 * 1024) }, body: PNG },
    'https://img.example.com/missing': { status: 404, headers: {}, body: '' },
    'https://img.example.com/to-meta': { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } },
    'https://img.example.com/to-ok': { status: 302, headers: { location: '/a.png' } },
    'https://img.example.com/flaky': { status: 503, headers: {}, body: '' },
  };
  let hits = [];
  const transport = async (url) => {
    hits.push(url.toString());
    const r = routes[url.toString()] || { status: 404, headers: {} };
    return { status: r.status, headers: r.headers || {}, body: async () => Buffer.from(r.body || ''), discard() {} };
  };
  async function get(url, { headers = sameOriginGet, env = envTok, method = 'GET' } = {}) {
    hits = [];
    const res = mockRes();
    await handle(mkReq({ method, headers, query: url === undefined ? {} : { url } }), res, { env, lookup, transport, retryDelayMs: 1 });
    return res;
  }

  const good = await get('https://img.example.com/a.png');
  ok('proxy same-origin fetch works', good.statusCode === 200 && Buffer.isBuffer(good.body) && good.body.equals(PNG) && good.headers['content-type'] === 'image/png');
  ok('proxy sends no Access-Control-Allow-Origin', !('access-control-allow-origin' in good.headers));
  ok('proxy response is private (CDN never serves it)', /^private\b/.test(good.headers['cache-control']) && !/s-maxage|public/.test(good.headers['cache-control']));
  ok('proxy response is nosniff + sandboxed', good.headers['x-content-type-options'] === 'nosniff' && /sandbox/.test(good.headers['content-security-policy']) && good.headers['cross-origin-resource-policy'] === 'same-origin');
  eq('proxy content type is normalised', (await get('https://img.example.com/typed')).headers['content-type'], 'image/jpeg');
  eq('proxy missing content type defaults to jpeg', (await get('https://img.example.com/notype')).headers['content-type'], 'image/jpeg');

  // access
  const denied = await get('https://img.example.com/a.png', { headers: crossSite });
  ok('proxy cross-site caller -> 401, upstream never contacted', denied.statusCode === 401 && denied.body.code === 'studio_locked' && hits.length === 0 && denied.headers['cache-control'] === 'no-store');
  ok('proxy bare caller (no headers) -> 401', (await get('https://img.example.com/a.png', { headers: {} })).statusCode === 401 && hits.length === 0);
  ok('proxy enforce: same-origin without token -> 401', (await get('https://img.example.com/a.png', { env: envEnforce })).statusCode === 401 && hits.length === 0);
  ok('proxy enforce: token -> 200', (await get('https://img.example.com/a.png', { env: envEnforce, headers: { 'x-studio-token': TOKEN } })).statusCode === 200);
  ok('proxy enforce: wrong token -> 401', (await get('https://img.example.com/a.png', { env: envEnforce, headers: { 'x-studio-token': OTHER, ...sameOriginGet } })).statusCode === 401);
  ok('proxy no token configured: same-origin still works', (await get('https://img.example.com/a.png', { env: {} })).statusCode === 200);
  ok('proxy no token configured: cross-site refused', (await get('https://img.example.com/a.png', { env: {}, headers: crossSite })).statusCode === 401);
  ok('proxy POST refused', (await get('https://img.example.com/a.png', { method: 'POST', headers: sameOriginPost })).statusCode === 405);

  // content rules
  const svg = await get('https://img.example.com/x.svg');
  ok('proxy rejects SVG', svg.statusCode === 415 && !Buffer.isBuffer(svg.body));
  ok('proxy rejects SVG with charset param', (await get('https://img.example.com/x2.svg')).statusCode === 415);
  ok('proxy rejects non-image content', (await get('https://img.example.com/page')).statusCode === 415);
  ok('proxy rejects an oversized image by Content-Length', (await get('https://img.example.com/huge')).statusCode === 413);
  ok('proxy upstream 404 -> 502', (await get('https://img.example.com/missing')).statusCode === 502);
  const flaky = await get('https://img.example.com/flaky');
  ok('proxy retries upstream 5xx three times, then 502', flaky.statusCode === 502 && hits.length === 3);
  ok('proxy error answers are not cacheable', flaky.headers['cache-control'] === 'no-store' && svg.headers['cache-control'] === 'no-store');

  // SSRF
  const meta = await get('https://img.example.com/to-meta');
  ok('proxy redirect to a private host -> 400, private hop never requested', meta.statusCode === 400 && hits.length === 1 && hits[0] === 'https://img.example.com/to-meta');
  ok('proxy follows a public redirect', (await get('https://img.example.com/to-ok')).statusCode === 200 && hits.length === 2);
  const blocked = [];
  for (const u of ['http://127.0.0.1/', 'http://2130706433/', 'http://0x7f000001/', 'http://[::1]/', 'http://[::ffff:169.254.169.254]/', 'http://169.254.169.254/', 'http://localhost:3000/', 'https://rebind.example.com/x.png', 'http://10.0.0.1/a.png', 'http://192.168.1.1/']) {
    const r = await get(u);
    if (r.statusCode !== 400 || hits.length !== 0) blocked.push(u);
  }
  eq('proxy private targets -> 400 with no request made', blocked, []);
  ok('proxy bad scheme -> 400', (await get('file:///etc/passwd')).statusCode === 400 && (await get('ftp://img.example.com/a.png')).statusCode === 400);
  ok('proxy missing url -> 400', (await get(undefined)).statusCode === 400 && (await get('nonsense')).statusCode === 400);
  ok('proxy unknown host -> 502', (await get('https://nope.example.com/a.png')).statusCode === 502 && hits.length === 0);
}

// ---- POST /api/tiktok/upload ----
{
  const { handle, sniffImageType } = await load('api/tiktok/upload.ts');
  eq('upload sniff', [sniffImageType(JPG), sniffImageType(PNG), sniffImageType(WEBP), sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), sniffImageType(Buffer.from('GIF89a')), sniffImageType(Buffer.alloc(0))], ['image/jpeg', 'image/png', 'image/webp', '', '', '']);
  let puts = [];
  const put = async (id, buf, opts) => { puts.push({ id, buf, opts }); return { url: `${OWN}/${id}` }; };
  const dataUrl = (mime, buf) => `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
  async function post(body, { headers = sameOriginPost, env = envTok, method = 'POST', blobToken = 'vercel_blob_rw_abc123def456_notarealsecret' } = {}) {
    puts = [];
    const res = mockRes();
    await handle(mkReq({ method, headers, body }), res, { env, blobToken, put });
    return res;
  }

  const good = await post({ dataUrl: dataUrl('image/jpeg', JPG) });
  ok('upload same-origin JPEG works', good.statusCode === 200 && puts.length === 1 && puts[0].opts.contentType === 'image/jpeg' && /^tiktok\/\d+-[a-z0-9]+\.jpg$/.test(puts[0].id));
  ok('upload returns media + blob URLs on this host', good.body.blobUrl.startsWith(OWN) && good.body.mediaUrl.startsWith(`https://${HOST}/api/tiktok/media?src=`));
  ok('upload never returns the blob token', !JSON.stringify(good.body).includes('notarealsecret'));
  ok('upload PNG + WebP accepted', (await post({ dataUrl: dataUrl('image/png', PNG) })).statusCode === 200 && puts[0].id.endsWith('.png') && (await post({ dataUrl: dataUrl('image/webp', WEBP) })).statusCode === 200 && puts[0].id.endsWith('.webp'));
  const relabelled = await post({ dataUrl: dataUrl('image/png', JPG) });
  ok('upload stores the real type, not the claimed one', relabelled.statusCode === 200 && puts[0].opts.contentType === 'image/jpeg' && puts[0].id.endsWith('.jpg'));

  // access
  const denied = await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { headers: crossSite });
  ok('upload cross-site -> 401, nothing written', denied.statusCode === 401 && puts.length === 0);
  ok('upload bare caller -> 401, nothing written', (await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { headers: {} })).statusCode === 401 && puts.length === 0);
  ok('upload JSON POST with no Origin -> 401', (await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { headers: { 'content-type': 'application/json' } })).statusCode === 401);
  ok('upload enforce: same-origin without token -> 401', (await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { env: envEnforce })).statusCode === 401 && puts.length === 0);
  ok('upload enforce: token -> 200', (await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { env: envEnforce, headers: { 'x-studio-token': TOKEN } })).statusCode === 200 && puts.length === 1);
  ok('upload no token configured: same-origin works', (await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { env: {} })).statusCode === 200);
  ok('upload no token configured: cross-site refused', (await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { env: {}, headers: crossSite })).statusCode === 401 && puts.length === 0);
  ok('upload GET refused', (await post(undefined, { method: 'GET', headers: sameOriginGet })).statusCode === 405);

  // content
  const svg = await post({ dataUrl: dataUrl('image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') });
  ok('upload rejects SVG', svg.statusCode === 400 && puts.length === 0);
  ok('upload rejects HTML labelled as PNG', (await post({ dataUrl: dataUrl('image/png', '<!doctype html><script>alert(1)</script>') })).statusCode === 400 && puts.length === 0);
  ok('upload rejects SVG labelled as JPEG', (await post({ dataUrl: dataUrl('image/jpeg', '<svg xmlns="http://www.w3.org/2000/svg"/>') })).statusCode === 400 && puts.length === 0);
  ok('upload rejects gif / text / junk', (await post({ dataUrl: dataUrl('image/gif', 'GIF89a') })).statusCode === 400 && (await post({ dataUrl: dataUrl('text/html', '<b>') })).statusCode === 400 && (await post({ dataUrl: 'hello' })).statusCode === 400 && (await post({})).statusCode === 400 && (await post({ dataUrl: 42 })).statusCode === 400);
  const tooBig = Buffer.concat([JPG, Buffer.alloc(8 * 1024 * 1024)]);
  ok('upload keeps the 8 MB limit', (await post({ dataUrl: dataUrl('image/jpeg', tooBig) })).statusCode === 413 && puts.length === 0);
  ok('upload without Blob -> 501', (await post({ dataUrl: dataUrl('image/jpeg', JPG) }, { blobToken: '' })).statusCode === 501);
}

// ---- lib/tiktok: whose Blob URL is it ----
{
  const { ownBlobHost, isProjectBlobUrl } = await load('lib/tiktok.ts');
  eq('blob host from token', ownBlobHost('vercel_blob_rw_AbC123dEf456_notarealsecret'), OWN_HOST);
  eq('blob host: unknown token shapes', [ownBlobHost(''), ownBlobHost('something-else'), ownBlobHost('vercel_blob_rw__x'), ownBlobHost('vercel_blob_rw_abc123def456')], ['', '', '', '']);
  ok('blob host never contains the secret', !ownBlobHost('vercel_blob_rw_AbC123dEf456_notarealsecret').includes('notarealsecret'));
  ok('blob own URL accepted', isProjectBlobUrl(`${OWN}/tiktok/1-a.jpg`, OWN_HOST) && isProjectBlobUrl(`https://${OWN_HOST.toUpperCase()}/x.jpg`, OWN_HOST));
  eq('blob foreign / odd URLs refused', [
    `${FOREIGN}/x.html`, `http://${OWN_HOST}/x.jpg`, `https://${OWN_HOST}:8443/x.jpg`, `https://user@${OWN_HOST}/x.jpg`, `https://${OWN_HOST}.evil.example/x.jpg`,
    `https://evil.example/${OWN_HOST}/x.jpg`, 'https://blob.vercel-storage.com/x', 'javascript:alert(1)', '', 42, null,
  ].filter((u) => isProjectBlobUrl(u, OWN_HOST)), []);
  ok('blob fallback (store unknown) is still a public Blob host only', isProjectBlobUrl(`${FOREIGN}/x.jpg`, '') && !isProjectBlobUrl('https://evil.example/x.jpg', '') && !isProjectBlobUrl('https://a.b.public.blob.vercel-storage.com.evil.example/x', ''));
}

// ---- GET /api/tiktok/media (public: TikTok pulls from it) ----
{
  const { handle } = await load('api/tiktok/media.ts');
  let fetched = [];
  const blobs = {
    [`${OWN}/tiktok/1-a.jpg`]: { type: 'image/jpeg', body: JPG },
    [`${OWN}/tiktok/2-b.png`]: { type: 'image/png; charset=binary', body: PNG },
    [`${OWN}/old/x.svg`]: { type: 'image/svg+xml', body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') },
    [`${OWN}/old/x.html`]: { type: 'text/html', body: Buffer.from('<script>alert(1)</script>') },
    [`${OWN}/gallery/1.json`]: { type: 'application/json', body: Buffer.from('{}') },
    [`${FOREIGN}/evil.html`]: { type: 'text/html', body: Buffer.from('<script>alert(1)</script>') },
  };
  const fetchImpl = async (u) => {
    fetched.push(String(u));
    const b = blobs[String(u)];
    return b ? new Response(b.body, { status: 200, headers: { 'content-type': b.type } }) : new Response('', { status: 404 });
  };
  async function get(src, headers = {}) {
    fetched = [];
    const res = mockRes();
    await handle(mkReq({ headers, query: { src } }), res, { ownHost: OWN_HOST, fetchImpl });
    return res;
  }
  const good = await get(`${OWN}/tiktok/1-a.jpg`);
  ok('media serves own JPEG with no auth at all', good.statusCode === 200 && good.body.equals(JPG) && good.headers['content-type'] === 'image/jpeg');
  ok('media is nosniff + sandboxed', good.headers['x-content-type-options'] === 'nosniff' && /sandbox/.test(good.headers['content-security-policy']));
  ok('media still works for a cross-site caller (TikTok)', (await get(`${OWN}/tiktok/1-a.jpg`, crossSite)).statusCode === 200);
  eq('media content type normalised', (await get(`${OWN}/tiktok/2-b.png`)).headers['content-type'], 'image/png');
  const foreign = await get(`${FOREIGN}/evil.html`);
  ok('media refuses another Blob store, without fetching it', foreign.statusCode === 400 && fetched.length === 0);
  const svg = await get(`${OWN}/old/x.svg`);
  ok('media never serves SVG inline', svg.statusCode === 415 && !Buffer.isBuffer(svg.body));
  ok('media never serves HTML or JSON', (await get(`${OWN}/old/x.html`)).statusCode === 415 && (await get(`${OWN}/gallery/1.json`)).statusCode === 415);
  ok('media refuses non-Blob and bad URLs', (await get('https://evil.example/x.jpg')).statusCode === 400 && (await get('http://169.254.169.254/')).statusCode === 400 && (await get('')).statusCode === 400 && fetched.length === 0);
  ok('media missing blob -> 502', (await get(`${OWN}/tiktok/nope.jpg`)).statusCode === 502);
}

// ---- /api/gallery ----
{
  const { handle } = await load('api/gallery.ts');
  let puts = [];
  let fetched = [];
  const put = async (id, body, opts) => { puts.push({ id, body, opts }); return { url: `${OWN}/${id}` }; };
  const stored = {
    [`${OWN}/gallery/1.json`]: { images: [`${OWN}/tiktok/1-a.jpg`, `${FOREIGN}/x.jpg`, 'https://evil.example/x.jpg'], caption: 'hi <script>alert(1)</script> "q"' },
    [`${FOREIGN}/gallery/evil.json`]: { images: [`${FOREIGN}/x.jpg`], caption: 'phish' },
  };
  const fetchImpl = async (u) => {
    fetched.push(String(u));
    const d = stored[String(u)];
    return d ? new Response(JSON.stringify(d), { status: 200, headers: { 'content-type': 'application/json' } }) : new Response('', { status: 404 });
  };
  const deps = (env) => ({ env, blobToken: 'vercel_blob_rw_abc123def456_notarealsecret', put, fetchImpl });
  async function call(method, { headers = {}, query = {}, body, env = envTok } = {}) {
    puts = []; fetched = [];
    const res = mockRes();
    await handle(mkReq({ method, headers, query, body }), res, deps(env));
    return res;
  }

  // viewer stays public
  const view = await call('GET', { query: { d: `${OWN}/gallery/1.json` } });
  ok('gallery viewer is public (no token, no Origin)', view.statusCode === 200 && /text\/html/.test(view.headers['content-type']));
  ok('gallery viewer works for a phone arriving cross-site', (await call('GET', { query: { d: `${OWN}/gallery/1.json` }, headers: crossSite })).statusCode === 200);
  ok('gallery viewer works in enforce mode too', (await call('GET', { query: { d: `${OWN}/gallery/1.json` }, env: envEnforce })).statusCode === 200);
  ok('gallery viewer shows only own slides', view.body.includes(`${OWN}/tiktok/1-a.jpg`) && !view.body.includes(FOREIGN) && !view.body.includes('evil.example'));
  ok('gallery viewer escapes the caption', !view.body.includes('<script>alert(1)</script>') && view.body.includes('&lt;script&gt;'));
  const foreignView = await call('GET', { query: { d: `${FOREIGN}/gallery/evil.json` } });
  ok('gallery viewer refuses another Blob store, without fetching it', foreignView.statusCode === 400 && fetched.length === 0);
  ok('gallery viewer refuses junk links', (await call('GET', { query: { d: 'https://evil.example/g.json' } })).statusCode === 400 && (await call('GET', {})).statusCode === 400);

  // publishing is locked
  const body = { images: [`${OWN}/tiktok/1-a.jpg`], caption: 'cap' };
  const good = await call('POST', { headers: sameOriginPost, body });
  ok('gallery same-origin publish works', good.statusCode === 200 && puts.length === 1 && good.body.url.startsWith(`https://${HOST}/api/gallery?d=`) && puts[0].opts.contentType === 'application/json');
  ok('gallery cross-site publish -> 401, nothing written', (await call('POST', { headers: crossSite, body })).statusCode === 401 && puts.length === 0);
  ok('gallery bare publish -> 401, nothing written', (await call('POST', { body })).statusCode === 401 && puts.length === 0);
  ok('gallery enforce: same-origin without token -> 401', (await call('POST', { headers: sameOriginPost, body, env: envEnforce })).statusCode === 401 && puts.length === 0);
  ok('gallery enforce: token -> 200', (await call('POST', { headers: { 'x-studio-token': TOKEN }, body, env: envEnforce })).statusCode === 200 && puts.length === 1);
  ok('gallery no token configured: same-origin works', (await call('POST', { headers: sameOriginPost, body, env: {} })).statusCode === 200);
  ok('gallery refuses foreign-store images', (await call('POST', { headers: sameOriginPost, body: { images: [`${FOREIGN}/x.jpg`] } })).statusCode === 400 && puts.length === 0);
  ok('gallery refuses non-string / empty image lists', (await call('POST', { headers: sameOriginPost, body: { images: [42] } })).statusCode === 400 && (await call('POST', { headers: sameOriginPost, body: { images: [] } })).statusCode === 400);
  ok('gallery other methods refused', (await call('DELETE', { headers: sameOriginPost })).statusCode === 405);
}

// ---- GET /api/tiktok/callback: no script injection through ?error= ----
{
  const { page, scriptSafeJson } = await load('api/tiktok/callback.ts');
  const evil = '</script><script>alert(document.domain)</script><!--';
  const html = page(JSON.stringify({ type: 'tiktok-auth', ok: false, error: evil }));
  ok('callback page has exactly one script block', (html.match(/<script>/g) || []).length === 1 && (html.match(/<\/script>/g) || []).length === 1);
  ok('callback payload cannot close the script block', !html.includes(evil) && !html.includes('<!--'));
  const safe = scriptSafeJson(JSON.stringify({ error: evil, sep: '\u2028\u2029', amp: 'a&b' }));
  eq('callback escaped JSON still parses to the same value', JSON.parse(safe), { error: evil, sep: '\u2028\u2029', amp: 'a&b' });
  ok('callback escaped JSON has no raw < > &', !/[<>&\u2028\u2029]/.test(safe));
}

// ---- TikTok sign-in for a second address (TIKTOK_EXTRA_REDIRECT_URIS, off by default) ----
{
  const { extraRedirectUris, matchExtraRedirect } = await load('lib/tiktok.ts');
  const { default: authUrl } = await load('api/tiktok/auth-url.ts');
  const { default: callback } = await load('api/tiktok/callback.ts');
  const EXTRA = 'https://growth.example.app/studio/slideshow/app/api/tiktok/callback';
  const SECRET = 'tiktok-client-secret-FAKE-0004';
  const KEYS = ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'TIKTOK_REDIRECT_URI', 'TIKTOK_EXTRA_REDIRECT_URIS', 'STUDIO_ADMIN_TOKEN', 'FASTLANE_ADMIN_TOKEN', 'STUDIO_AUTH_MODE'];
  const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  const realFetch = globalThis.fetch;
  const setEnv = (env) => { for (const k of KEYS) { if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k]; } };
  const base = { TIKTOK_CLIENT_KEY: 'client-key-0001', TIKTOK_CLIENT_SECRET: SECRET };
  const on = { ...base, TIKTOK_EXTRA_REDIRECT_URIS: `${EXTRA}, https://other.example/cb`, FASTLANE_ADMIN_TOKEN: TOKEN };
  // Every request TikTok's token address would have received.
  let exchanges = [];
  globalThis.fetch = async (url, init) => {
    exchanges.push({ url: String(url), body: Object.fromEntries(new URLSearchParams(init.body)) });
    const b = exchanges[exchanges.length - 1].body;
    if (b.code !== 'good-code') return new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'Authorization code is expired.' }), { status: 400, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ access_token: 'act.FAKE-access-0005', expires_in: 86400, refresh_token: 'rft.FAKE-refresh-0006', refresh_expires_in: 31536000, open_id: 'open-id-1', scope: 'user.info.basic,video.upload' }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const get = (query = {}, headers = {}) => { const res = mockRes(); authUrl({ method: 'GET', query, headers: { host: HOST, 'x-forwarded-host': HOST, 'x-forwarded-proto': 'https', ...headers } }, res); return res; };
  const cb = async (method, { query = {}, headers = {}, body } = {}) => { const res = mockRes(); await callback({ method, query, body, headers: { host: HOST, 'x-forwarded-host': HOST, 'x-forwarded-proto': 'https', ...headers } }, res); return res; };
  const paramsOf = (res) => Object.fromEntries(new URL(res.body.url).searchParams);
  try {
    // The list itself.
    eq('extra redirect: unset means none', extraRedirectUris({}), []);
    eq('extra redirect: exact https addresses, trimmed, no duplicates', extraRedirectUris({ TIKTOK_EXTRA_REDIRECT_URIS: ` ${EXTRA} ,${EXTRA},, https://other.example/cb ` }), [EXTRA, 'https://other.example/cb']);
    eq('extra redirect: http, credentials, fragments and junk are dropped; http on localhost is for tests', extraRedirectUris({ TIKTOK_EXTRA_REDIRECT_URIS: 'http://growth.example.app/cb,https://u:p@x.example/cb,https://x.example/cb#f,not a url,javascript:alert(1),http://localhost:3994/cb,http://127.0.0.1:3994/cb' }), ['http://localhost:3994/cb', 'http://127.0.0.1:3994/cb']);
    eq('extra redirect: only a character-for-character match counts', [EXTRA, EXTRA + '/', EXTRA + '?x=1', EXTRA.toUpperCase(), 'https://growth.example.app/', '', null, [EXTRA]].map((v) => matchExtraRedirect(v, on)), [EXTRA, '', '', '', '', '', '', '']);

    // OFF (the variable is not set): exactly today's behaviour, whatever is sent.
    setEnv({ ...base, FASTLANE_ADMIN_TOKEN: TOKEN });
    const plain = get();
    const off = get({ redirect_uri: EXTRA }, { 'x-studio-token': TOKEN });
    eq('off: auth-url ignores redirect_uri and answers as it always did', [off.statusCode, paramsOf(off).redirect_uri, Object.keys(off.body), /^tt_state=[\w-]{16,}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=600$/.test(off.headers['set-cookie'])], [200, `${ORIGIN}/api/tiktok/callback`, ['url'], true]);
    eq('off: the plain call is unchanged (own address, state cookie, same fields)', [plain.statusCode, paramsOf(plain).redirect_uri, paramsOf(plain).client_key, paramsOf(plain).scope, paramsOf(plain).response_type, plain.headers['set-cookie'].includes(paramsOf(plain).state)], [200, `${ORIGIN}/api/tiktok/callback`, 'client-key-0001', 'user.info.basic,video.upload', 'code', true]);
    const offPost = await cb('POST', { headers: { 'x-studio-token': TOKEN }, body: { code: 'good-code', redirect_uri: EXTRA } });
    ok('off: a POST to the callback gets the page it always got, and no exchange happens', offPost.statusCode === 200 && /text\/html/.test(offPost.headers['content-type']) && /State mismatch/.test(offPost.body) && exchanges.length === 0);
    setEnv({ ...base, TIKTOK_REDIRECT_URI: 'https://fixed.example/api/tiktok/callback' });
    eq('off: TIKTOK_REDIRECT_URI still wins for the Studio itself', paramsOf(get()).redirect_uri, 'https://fixed.example/api/tiktok/callback');
    setEnv({});
    eq('off: not configured is still 501', get().statusCode, 501);

    // ON: the Studio's own sign-in is untouched.
    setEnv(on);
    const own = get();
    eq('on: the Studio\'s own call is unchanged', [own.statusCode, paramsOf(own).redirect_uri, Object.keys(own.body), /^tt_state=/.test(own.headers['set-cookie'])], [200, `${ORIGIN}/api/tiktok/callback`, ['url'], true]);
    const st = paramsOf(own).state;
    const ownCb = await cb('GET', { query: { code: 'good-code', state: st }, headers: { cookie: `a=b; tt_state=${st}` } });
    ok('on: the Studio\'s own callback still exchanges with its own address and returns the page', ownCb.statusCode === 200 && /text\/html/.test(ownCb.headers['content-type']) && ownCb.body.includes('act.FAKE-access-0005') && exchanges.length === 1 && exchanges[0].body.redirect_uri === `${ORIGIN}/api/tiktok/callback` && exchanges[0].body.client_secret === SECRET);
    ok('on: its state check is as before (wrong or missing cookie -> no exchange)', /State mismatch/.test((await cb('GET', { query: { code: 'good-code', state: st }, headers: { cookie: 'tt_state=other' } })).body) && /State mismatch/.test((await cb('GET', { query: { code: 'good-code', state: st } })).body) && exchanges.length === 1);

    // ON: the second address, server to server.
    exchanges = [];
    const second = get({ redirect_uri: EXTRA }, { 'x-studio-token': TOKEN });
    eq('on: with the lock password the URL carries the listed address', [second.statusCode, paramsOf(second).redirect_uri, second.body.redirect_uri, second.body.state === paramsOf(second).state, second.body.state.length >= 16, paramsOf(second).client_key], [200, EXTRA, EXTRA, true, true, 'client-key-0001']);
    ok('on: no cookie is set for the second address, and the answer is not cached', second.headers['set-cookie'] === undefined && second.headers['cache-control'] === 'no-store');
    ok('on: two calls give two states', get({ redirect_uri: EXTRA }, { 'x-studio-token': TOKEN }).body.state !== second.body.state);
    eq('on: without the password -> 401, also from the Studio page itself', [get({ redirect_uri: EXTRA }).statusCode, get({ redirect_uri: EXTRA }, sameOriginGet).statusCode, get({ redirect_uri: EXTRA }, { 'x-studio-token': OTHER }).statusCode, get({ redirect_uri: EXTRA }, { 'x-studio-token': READ }).body.code], [401, 401, 401, 'studio_locked']);
    eq('on: an address that is not listed -> 400', [get({ redirect_uri: 'https://evil.example/cb' }, { 'x-studio-token': TOKEN }).statusCode, get({ redirect_uri: EXTRA + '/' }, { 'x-studio-token': TOKEN }).body.code], [400, 'redirect_not_allowed']);
    const good = await cb('POST', { headers: { 'x-studio-token': TOKEN, ...crossSite }, body: { code: 'good-code', redirect_uri: EXTRA } });
    eq('on: exchange answers JSON with the token', [good.statusCode, good.headers['content-type'], good.headers['cache-control'], good.body], [200, 'application/json; charset=utf-8', 'no-store', { ok: true, accessToken: 'act.FAKE-access-0005', openId: 'open-id-1', scope: 'user.info.basic,video.upload', expiresIn: 86400 }]);
    eq('on: the exchange used the listed address and the secret that lives here', [exchanges.length, exchanges[0].url, exchanges[0].body.redirect_uri, exchanges[0].body.client_secret === SECRET, exchanges[0].body.grant_type], [1, 'https://open.tiktokapis.com/v2/oauth/token/', EXTRA, true, 'authorization_code']);
    ok('on: the refresh token and the client secret are not in the answer', !JSON.stringify(good.body).includes('rft.') && !JSON.stringify(good.body).includes(SECRET));
    exchanges = [];
    eq('on: exchange without the password -> 401 and nothing is sent to TikTok', [(await cb('POST', { body: { code: 'good-code', redirect_uri: EXTRA } })).statusCode, (await cb('POST', { headers: sameOriginPost, body: { code: 'good-code', redirect_uri: EXTRA } })).statusCode, (await cb('POST', { headers: { 'x-studio-token': OTHER }, body: { code: 'good-code', redirect_uri: EXTRA } })).body.code, exchanges.length], [401, 401, 'studio_locked', 0]);
    eq('on: exchange for an unlisted address or without a code -> 400, nothing sent', [(await cb('POST', { headers: { 'x-studio-token': TOKEN }, body: { code: 'good-code', redirect_uri: `${ORIGIN}/api/tiktok/callback` } })).body.code, (await cb('POST', { headers: { 'x-studio-token': TOKEN }, body: { redirect_uri: EXTRA } })).body.code, (await cb('POST', { headers: { 'x-studio-token': TOKEN }, body: 'code=good-code' })).statusCode, exchanges.length], ['redirect_not_allowed', 'bad_request', 400, 0]);
    const bad = await cb('POST', { headers: { 'x-studio-token': TOKEN }, body: { code: 'used-code', redirect_uri: EXTRA } });
    eq('on: TikTok refusing the code -> 502 with its reason', [bad.statusCode, bad.body], [502, { ok: false, error: 'Authorization code is expired.', code: 'exchange_failed' }]);
    // The lock password must be a real one: too short means the feature is closed.
    setEnv({ ...on, FASTLANE_ADMIN_TOKEN: 'short' });
    eq('on: a too-short lock password opens nothing', [get({ redirect_uri: EXTRA }, { 'x-studio-token': 'short' }).statusCode, (await cb('POST', { headers: { 'x-studio-token': 'short' }, body: { code: 'good-code', redirect_uri: EXTRA } })).statusCode], [401, 401]);
    setEnv({ ...on, FASTLANE_ADMIN_TOKEN: undefined });
    eq('on: no lock password on the server opens nothing', [get({ redirect_uri: EXTRA }, { 'x-studio-token': TOKEN }).statusCode, (await cb('POST', { headers: { 'x-studio-token': TOKEN }, body: { code: 'good-code', redirect_uri: EXTRA } })).statusCode], [401, 401]);
    setEnv({ ...on, STUDIO_ADMIN_TOKEN: OTHER });
    eq('on: STUDIO_ADMIN_TOKEN, when set, is the password that counts', [get({ redirect_uri: EXTRA }, { 'x-studio-token': TOKEN }).statusCode, get({ redirect_uri: EXTRA }, { 'x-studio-token': OTHER }).statusCode], [401, 200]);
    setEnv({ TIKTOK_EXTRA_REDIRECT_URIS: EXTRA, FASTLANE_ADMIN_TOKEN: TOKEN });
    eq('on: TikTok keys missing -> 501 on both', [get({ redirect_uri: EXTRA }, { 'x-studio-token': TOKEN }).statusCode, (await cb('POST', { headers: { 'x-studio-token': TOKEN }, body: { code: 'good-code', redirect_uri: EXTRA } })).statusCode], [501, 501]);
  } finally {
    globalThis.fetch = realFetch;
    setEnv(saved);
  }
}

// ---- GET /api/proxy-tiktok-image (public, TikTok CDNs only) ----
{
  const { handle } = await load('api/proxy-tiktok-image.ts');
  let calls = [];
  const routes = {
    'https://p16.tiktokcdn.com/a.jpg': () => new Response(JPG, { status: 200, headers: { 'content-type': 'image/jpeg' } }),
    'https://p16.tiktokcdn.com/hop': () => new Response(null, { status: 302, headers: { location: 'https://p19.tiktokcdn-us.com/b.webp' } }),
    'https://p19.tiktokcdn-us.com/b.webp': () => new Response(WEBP, { status: 200, headers: { 'content-type': 'image/webp' } }),
    'https://p16.tiktokcdn.com/out': () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
    'https://p16.tiktokcdn.com/out2': () => new Response(null, { status: 301, headers: { location: 'https://evil.example/x.jpg' } }),
    'https://p16.tiktokcdn.com/page': () => new Response('<script>alert(1)</script>', { status: 200, headers: { 'content-type': 'text/html' } }),
    'https://p16.tiktokcdn.com/x.svg': () => new Response('<svg/>', { status: 200, headers: { 'content-type': 'image/svg+xml' } }),
  };
  const fetchImpl = async (u, init) => { calls.push({ url: String(u), init }); return (routes[String(u)] || (() => new Response('', { status: 404 })))(); };
  async function get(url, headers = {}) {
    calls = [];
    const res = mockRes();
    await handle(mkReq({ headers, query: { url } }), res, fetchImpl);
    return res;
  }
  const good = await get('https://p16.tiktokcdn.com/a.jpg');
  ok('tiktok-image works with no auth (unchanged)', good.statusCode === 200 && good.body.equals(JPG) && good.headers['content-type'] === 'image/jpeg' && good.headers['access-control-allow-origin'] === '*');
  ok('tiktok-image is nosniff', good.headers['x-content-type-options'] === 'nosniff');
  ok('tiktok-image sends the same upstream headers as before', calls[0].init.headers.Referer === 'https://www.tiktok.com/' && calls[0].init.redirect === 'manual');
  ok('tiktok-image follows a CDN-to-CDN redirect', (await get('https://p16.tiktokcdn.com/hop')).statusCode === 200 && calls.length === 2);
  const out = await get('https://p16.tiktokcdn.com/out');
  ok('tiktok-image does not follow a redirect off the allowlist', out.statusCode === 502 && calls.length === 1);
  ok('tiktok-image does not follow a redirect to another site', (await get('https://p16.tiktokcdn.com/out2')).statusCode === 502 && calls.length === 1);
  eq('tiktok-image HTML goes out as a download, not a page', (await get('https://p16.tiktokcdn.com/page')).headers['content-type'], 'application/octet-stream');
  eq('tiktok-image SVG goes out as a download', (await get('https://p16.tiktokcdn.com/x.svg')).headers['content-type'], 'application/octet-stream');
  ok('tiktok-image refuses other hosts', (await get('https://evil.example/a.jpg')).statusCode === 400 && (await get('https://tiktokcdn.com.evil.example/a.jpg')).statusCode === 400 && (await get('http://127.0.0.1/')).statusCode === 400 && calls.length === 0);
}

// ---- GET /api/scrape-tiktok (public: other tools call it with no token) ----
{
  const { default: handler } = await load('api/scrape-tiktok.ts');
  const item = {
    desc: 'five habits #ai #fyp',
    author: { uniqueId: 'someone', nickname: 'Some One' },
    createTime: '1760000000',
    imagePost: { images: [
      { imageURL: { urlList: ['https://p16.tiktokcdn.com/s1-small.jpg', 'https://p16.tiktokcdn.com/s1.jpg'] }, imageWidth: 1080, imageHeight: 1920 },
      { imageURL: { urlList: ['https://p16.tiktokcdn.com/s2.jpg'] }, imageWidth: 1080, imageHeight: 1920 },
    ] },
  };
  const postHtml = `<html><head><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { 'webapp.video-detail': { itemInfo: { itemStruct: item } } } })}</script></head></html>`;
  const POST_URL = 'https://www.tiktok.com/@someone/photo/7300000000000000000';
  const withUrl = (r, url) => { Object.defineProperty(r, 'url', { value: url }); return r; };
  const routes = {
    [POST_URL]: () => new Response(postHtml, { status: 200 }),
    'https://vm.tiktok.com/ZMabc123/': () => new Response(null, { status: 301, headers: { location: 'https://m.tiktok.com/v/7300000000000000000.html?x=1' } }),
    'https://vt.tiktok.com/ZSxyz789/': () => new Response(null, { status: 302, headers: { location: POST_URL } }),
    'https://m.tiktok.com/v/7300000000000000000.html?x=1': () => new Response(null, { status: 302, headers: { location: '//www.tiktok.com/@someone/photo/7300000000000000000' } }),
    'https://www.tiktok.com/t/ZTabc999/': () => new Response(null, { status: 302, headers: { location: POST_URL } }),
    'https://www.tiktok.com/link/v2?target=evil': () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
    'https://vm.tiktok.com/ZMevil000/': () => new Response(null, { status: 302, headers: { location: 'https://evil.example/landing' } }),
    'https://evil.example/landing': () => new Response(postHtml, { status: 200 }),
    'http://169.254.169.254/latest/meta-data/': () => new Response(postHtml, { status: 200 }),
    // Pages with no post in them, only a canonical link.
    'https://www.tiktok.com/@someone/interstitial-ok': () => new Response(`<html><head><link rel="canonical" href="${POST_URL}"></head></html>`, { status: 200 }),
    'https://www.tiktok.com/@someone/interstitial-evil': () => new Response('<html><head><link rel="canonical" href="https://evil.example/x?u=https://www.tiktok.com/@a/photo/1"></head></html>', { status: 200 }),
    'https://www.tiktok.com/@someone/interstitial-internal': () => new Response('<html><head><link rel="canonical" href="http://169.254.169.254/latest/?u=https://tiktok.com/@a/video/2"></head></html>', { status: 200 }),
    'https://www.tiktok.com/@someone/interstitial-userinfo': () => new Response('<html><head><link rel="canonical" href="https://www.tiktok.com/@a/photo/1@evil.example/"></head></html>', { status: 200 }),
    'https://evil.example/x?u=https://www.tiktok.com/@a/photo/1': () => new Response(postHtml, { status: 200 }),
    'http://169.254.169.254/latest/?u=https://tiktok.com/@a/video/2': () => new Response(postHtml, { status: 200 }),
  };
  let calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    calls.push({ url: String(u), init });
    return withUrl((routes[String(u)] || (() => new Response('nope', { status: 404 })))(), String(u));
  };
  async function scrape(url, headers = {}, method = 'GET') {
    calls = [];
    const res = mockRes();
    // No host, no Origin, no token: exactly what a server-side agent sends.
    await handler({ method, headers, query: url === undefined ? {} : { url } }, res);
    return res;
  }
  try {
    const direct = await scrape(POST_URL);
    ok('scrape works with no auth and no browser headers', direct.statusCode === 200);
    eq('scrape response shape unchanged', Object.keys(direct.body), ['url', 'kind', 'caption', 'hashtags', 'author', 'slides', 'coverImage', 'durationSeconds', 'createdAt', 'rawTitle']);
    eq('scrape values', [direct.body.url, direct.body.kind, direct.body.caption, direct.body.hashtags, direct.body.author, direct.body.slides.length, direct.body.slides[0], direct.body.coverImage, direct.body.createdAt],
      [POST_URL, 'photo_slideshow', 'five habits #ai #fyp', ['ai', 'fyp'], { uniqueId: 'someone', nickname: 'Some One' }, 2, { index: 0, imageUrl: 'https://p16.tiktokcdn.com/s1.jpg', width: 1080, height: 1920 }, 'https://p16.tiktokcdn.com/s1.jpg', 1760000000000]);
    eq('scrape cache header unchanged', direct.headers['cache-control'], 'public, max-age=300, s-maxage=300');
    ok('scrape direct post: one upstream request, same headers as before', calls.length === 1 && calls[0].init.headers['Sec-Fetch-Mode'] === 'navigate' && /Chrome/.test(calls[0].init.headers['User-Agent']));
    ok('scrape accepts a cross-site caller too', (await scrape(POST_URL, crossSite)).statusCode === 200);

    const vm = await scrape('https://vm.tiktok.com/ZMabc123/');
    ok('scrape vm.tiktok.com short link resolves through tiktok.com hops', vm.statusCode === 200 && vm.body.url === POST_URL && vm.body.slides.length === 2);
    eq('scrape short link request sequence', calls.map((c) => c.url), ['https://vm.tiktok.com/ZMabc123/', 'https://m.tiktok.com/v/7300000000000000000.html?x=1', POST_URL, POST_URL]);
    const vt = await scrape('https://vt.tiktok.com/ZSxyz789/');
    ok('scrape vt.tiktok.com short link works', vt.statusCode === 200 && vt.body.url === POST_URL);
    const tt = await scrape('https://www.tiktok.com/t/ZTabc999/');
    ok('scrape /t/<code>/ share link works', tt.statusCode === 200 && tt.body.url === POST_URL);

    const evil = await scrape('https://www.tiktok.com/link/v2?target=evil');
    ok('scrape never requests an off-site redirect target', evil.statusCode === 404 && calls.every((c) => /^https:\/\/www\.tiktok\.com\//.test(c.url)));
    ok('scrape error shape unchanged (error + diagnostics)', typeof evil.body.error === 'string' && Array.isArray(evil.body.diagnostics) && evil.body.diagnostics.length === 2 &&
      JSON.stringify(Object.keys(evil.body.diagnostics[0])) === JSON.stringify(['ua', 'status', 'hasBlob', 'scopeKeys', 'resolvedTo', 'finalUrl', 'followedCanonical']));
    const evil2 = await scrape('https://vm.tiktok.com/ZMevil000/');
    ok('scrape short link pointing off-site is not followed', evil2.statusCode === 404 && !calls.some((c) => c.url.includes('evil.example')));

    const canon = await scrape('https://www.tiktok.com/@someone/interstitial-ok');
    ok('scrape follows a canonical link to a post on tiktok.com (as before)', canon.statusCode === 200 && canon.body.slides.length === 2 && calls.some((c) => c.url === POST_URL));
    const canonEvil = await scrape('https://www.tiktok.com/@someone/interstitial-evil');
    ok('scrape does not follow a canonical link on another host that only contains a TikTok address', canonEvil.statusCode === 404 && !calls.some((c) => c.url.includes('evil.example')));
    const canonInternal = await scrape('https://www.tiktok.com/@someone/interstitial-internal');
    ok('scrape does not follow a canonical link to an internal address', canonInternal.statusCode === 404 && !calls.some((c) => c.url.includes('169.254')));
    await scrape('https://www.tiktok.com/@someone/interstitial-userinfo');
    ok('a canonical link is only ever requested on a tiktok.com host', calls.every((c) => /(^|\.)tiktok\.com$/.test(new URL(c.url).hostname)));

    ok('scrape refuses non-TikTok hosts (as before)', (await scrape('https://evil.example/@a/video/1')).statusCode === 400 && (await scrape('https://tiktok.com.evil.example/x')).statusCode === 400 && (await scrape('http://169.254.169.254/')).statusCode === 400 && calls.length === 0);
    ok('scrape refuses non-http schemes', (await scrape('ftp://www.tiktok.com/@a/video/1')).statusCode === 400 && calls.length === 0);
    ok('scrape missing url -> 400, POST -> 405', (await scrape(undefined)).statusCode === 400 && (await scrape(POST_URL, {}, 'POST')).statusCode === 405);
  } finally {
    globalThis.fetch = realFetch;
  }
}

// ---- lib/safe-fetch: fetchWithinAllowlist matches fetch()'s own follow ----
{
  const { fetchWithinAllowlist } = sf;
  const server = http.createServer((req, res) => {
    if (req.url === '/a') { res.writeHead(302, { location: '/b?x=1' }); res.end(); return; }
    if (req.url === '/b?x=1') { res.writeHead(301, { location: `http://127.0.0.1:${server.address().port}/c` }); res.end(); return; }
    if (req.url === '/c') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end(`ua=${req.headers['user-agent']}`); return; }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const init = { method: 'GET', headers: { 'User-Agent': 'probe/1' } };
    const native = await fetch(`${base}/a`, { ...init, redirect: 'follow' });
    const manual = await fetchWithinAllowlist(`${base}/a`, init, () => true);
    eq('allowlist follow == native follow (status, final url, body)', [manual.status, manual.url, await manual.text()], [native.status, native.url, await native.text()]);
    const stopped = await fetchWithinAllowlist(`${base}/a`, init, (u) => !u.pathname.startsWith('/c'));
    ok('allowlist follow stops at the first disallowed hop', stopped.status === 301 && stopped.url === `${base}/b?x=1`);

    // A redirect body whose cancel() never settles must not stop the follow.
    let cancels = 0;
    const stuckFetch = async (input, i) => {
      const r = await fetch(input, i);
      if (r.status < 300 || r.status > 399) return r;
      const stuck = new Response(null, { status: r.status, headers: r.headers });
      Object.defineProperty(stuck, 'url', { value: r.url });
      Object.defineProperty(stuck, 'body', { value: { cancel: () => { cancels++; return new Promise(() => {}); } } });
      return stuck;
    };
    const followed = await Promise.race([
      fetchWithinAllowlist(`${base}/a`, init, () => true, 20, stuckFetch),
      new Promise((r) => setTimeout(() => r(null), 2000)),
    ]);
    ok('allowlist follow does not wait for a redirect body that never releases', followed !== null && followed.status === 200 && cancels === 2);
    ok('and still reads the final answer', followed !== null && (await followed.text()) === 'ua=probe/1');
    const rejecting = async (input, i) => {
      const r = await fetch(input, i);
      if (r.status < 300 || r.status > 399) return r;
      const bad = new Response(null, { status: r.status, headers: r.headers });
      Object.defineProperty(bad, 'body', { value: { cancel: () => Promise.reject(new Error('already locked')) } });
      return bad;
    };
    const survived = await fetchWithinAllowlist(`${base}/a`, init, () => true, 20, rejecting);
    ok('a redirect body that refuses to release is ignored, not thrown', survived.status === 200);
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
}

// ---- GET /api/fastlane?op=status reports the Studio lock ----
{
  const { handle } = await load('api/fastlane.ts');
  const keys = ['FASTLANE_API_KEY', 'FASTLANE_ADMIN_TOKEN', 'FASTLANE_READ_TOKEN', 'STUDIO_ADMIN_TOKEN', 'STUDIO_AUTH_MODE'];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const setEnv = (e) => { for (const k of keys) { if (e[k] === undefined) delete process.env[k]; else process.env[k] = e[k]; } };
  async function status(env, token) {
    setEnv(env);
    const res = mockRes();
    await handle(mkReq({ query: { op: 'status' }, headers: token ? { 'x-fastlane-panel-token': token } : {} }), res, async () => { throw new Error('no upstream call expected'); });
    return res;
  }
  try {
    const a = await status({ FASTLANE_ADMIN_TOKEN: TOKEN }, TOKEN);
    ok('status keeps its old fields', a.statusCode === 200 && a.body.data.access === 'admin' && a.body.data.adminTokenSet === true && a.body.data.apiKeySet === false);
    eq('status studio block (grace mode, right password)', a.body.data.studio, { mode: 'same-origin', requestedMode: 'same-origin', tokenSet: true, tokenTooShort: false, tokenSource: 'FASTLANE_ADMIN_TOKEN', unlocked: true });
    ok('status never echoes the token', !JSON.stringify(a.body).includes(TOKEN));
    const b = await status({ FASTLANE_ADMIN_TOKEN: TOKEN, STUDIO_AUTH_MODE: 'enforce', FASTLANE_READ_TOKEN: READ }, READ);
    ok('status: read-only password does not unlock the Studio', b.body.data.access === 'read' && b.body.data.studio.mode === 'enforce' && b.body.data.studio.unlocked === false);
    const c = await status({}, '');
    ok('status: no token configured is visible to the UI', c.body.data.studio.tokenSet === false && c.body.data.studio.mode === 'same-origin');
  } finally {
    setEnv(saved);
  }
}

// ---- app/src/studioFetch (browser helper) ----
{
  const { studioFetch, withStudioToken, isStudioApiPath, STUDIO_TOKEN_HEADER, STUDIO_LOCKED_EVENT, STUDIO_LOCKED_MESSAGE } = await load('app/src/studioFetch.ts');
  const { PANEL_TOKEN_KEY, studioLockNote } = await load('app/src/fastlane.ts');
  const store = {};
  const events = [];
  const realFetch = globalThis.fetch;
  const had = { localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), window: Object.getOwnPropertyDescriptor(globalThis, 'window') };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => (k in store ? store[k] : null) } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { dispatchEvent: (e) => { events.push(e); return true; } } });
  let calls = [];
  let answer = () => new Response('{}', { status: 200 });
  globalThis.fetch = async (u, init) => { calls.push({ url: String(u), init }); return answer(); };
  const sentToken = (c) => (c.init && c.init.headers ? new Headers(c.init.headers).get(STUDIO_TOKEN_HEADER) : null);
  try {
    eq('studioFetch header name matches the server', STUDIO_TOKEN_HEADER, 'x-studio-token');
    eq('studioFetch api path test', ['/api/proxy-image?url=x', '/api/gallery', '/api/tiktok/upload', '//evil.example/api/x', 'https://evil.example/api/x', '/apiary', 'api/x', '/api/'].map(isStudioApiPath), [true, true, true, false, false, false, false, false]);

    await studioFetch('/api/proxy-image?url=x');
    ok('studioFetch sends no header when no password is saved', sentToken(calls[0]) === null);

    store[PANEL_TOKEN_KEY] = TOKEN;
    calls = [];
    await studioFetch('/api/tiktok/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    ok('studioFetch adds the saved password and keeps the caller\'s init', sentToken(calls[0]) === TOKEN && new Headers(calls[0].init.headers).get('content-type') === 'application/json' && calls[0].init.method === 'POST' && calls[0].init.body === '{}');
    calls = [];
    await studioFetch('/api/proxy-image?url=https%3A%2F%2Fimg.example.com%2Fa.png');
    ok('studioFetch adds the password to the proxy GET', sentToken(calls[0]) === TOKEN);
    calls = [];
    await studioFetch('https://images.pexels.com/photos/1.jpg');
    await studioFetch('//evil.example/api/proxy-image');
    ok('studioFetch never sends the password to another host', calls.length === 2 && calls.every((c) => sentToken(c) === null));
    ok('withStudioToken leaves non-API requests untouched', withStudioToken('https://evil.example/', undefined, TOKEN) === undefined);

    // 401 -> one toast event carrying the server's text
    answer = () => new Response(JSON.stringify({ error: 'Studio is locked. Paste it.', code: 'studio_locked' }), { status: 401, headers: { 'content-type': 'application/json' } });
    const r401 = await studioFetch('/api/gallery', { method: 'POST' });
    ok('studioFetch 401 raises the locked event with the server message', events.length === 1 && events[0].type === STUDIO_LOCKED_EVENT && events[0].detail.message === 'Studio is locked. Paste it.');
    eq('studioFetch hands the 401 response back unread', [r401.status, (await r401.json()).code], [401, 'studio_locked']);
    await studioFetch('/api/gallery', { method: 'POST' });
    await studioFetch('/api/tiktok/upload', { method: 'POST' });
    eq('studioFetch does not stack toasts for a burst of 401s', events.length, 1);
    ok('studioFetch default message names the panel', /Fastlane or Generate panel/.test(STUDIO_LOCKED_MESSAGE));

    // the panel's one-line note
    const st = (studio) => ({ apiKeySet: true, adminTokenSet: true, readTokenSet: false, access: 'admin', studio });
    const base = { requestedMode: 'same-origin', tokenSet: true, tokenTooShort: false, tokenSource: 'FASTLANE_ADMIN_TOKEN' };
    ok('lock note: old server (no studio block) says nothing', studioLockNote({ apiKeySet: true, adminTokenSet: true, readTokenSet: false, access: 'admin' }, true) === '' && studioLockNote(null, false) === '');
    ok('lock note: no token configured', /Studio lock: off/.test(studioLockNote(st({ ...base, mode: 'same-origin', tokenSet: false, unlocked: false }), false)));
    ok('lock note: grace mode + working password says it is safe to enforce', /you can set STUDIO_AUTH_MODE=enforce/.test(studioLockNote(st({ ...base, mode: 'same-origin', unlocked: true }), true)));
    ok('lock note: grace mode + no password warns before enforcing', /before you switch/.test(studioLockNote(st({ ...base, mode: 'same-origin', unlocked: false }), false)));
    ok('lock note: enforce + locked out', /locked out/.test(studioLockNote(st({ ...base, mode: 'enforce', unlocked: false }), true)));
    ok('lock note: enforce + unlocked', /Studio lock: on\./.test(studioLockNote(st({ ...base, mode: 'enforce', unlocked: true }), true)));
  } finally {
    globalThis.fetch = realFetch;
    for (const k of ['localStorage', 'window']) { if (had[k]) Object.defineProperty(globalThis, k, had[k]); else delete globalThis[k]; }
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
