// Image proxy for the Studio. Browsers can't draw cross-origin images to a
// canvas without CORS headers from the upstream — so html2canvas-based
// slide export fails silently for any pasted URL that comes from a
// non-CORS host (Pinterest, most CDNs, scraped image sources). The
// React side calls this endpoint on URL paste, gets the bytes back
// same-origin, stores the blob in the media bank, and uses it as a data
// URL during render.
//
// This is the Studio's own tool, not a public proxy:
// - only the Studio may call it (lib/studio-auth.ts: the panel token, or a
//   same-origin request while STUDIO_AUTH_MODE is not "enforce")
// - no Access-Control-Allow-Origin: every caller is a same-origin fetch()
//   from the SPA, so no other site gets to read the bytes
// - Cache-Control is private, so the CDN never answers for us and every
//   request goes through the access check
// - http/https only; the host is resolved and every address it maps to must
//   be public; redirects are followed by hand and re-checked per hop
//   (lib/safe-fetch.ts)
// - 10 MB / 30 s caps
// - image content types only, and never SVG (an SVG served from this origin
//   could run script next to the keys the Studio keeps in localStorage)

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { SafeFetchError, safeFetch, type LookupAll, type SafeResponse, type Transport } from '../lib/safe-fetch.js';
import { requireStudioAccess } from '../lib/studio-auth.js';

const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 30000;
const MAX_REDIRECTS = 4;

export type ProxyDeps = {
  env?: Record<string, string | undefined>;
  lookup?: LookupAll;
  transport?: Transport;
  retryDelayMs?: number;
};

// Fetch the upstream image, retrying transient failures. A fresh timeout is
// used per attempt; network blips and upstream 5xx are retried, but our own
// timeout and every refusal (blocked host, too large, bad redirect) surface
// immediately.
async function fetchUpstreamWithRetry(target: string, deps: ProxyDeps): Promise<SafeResponse> {
  const maxAttempts = 3;
  const delay = deps.retryDelayMs ?? 600;
  let lastErr: Error | null = null;
  for (let a = 0; a < maxAttempts; a++) {
    try {
      const upstream = await safeFetch(target, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
            '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept': 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8',
          'Accept-Encoding': 'identity',
        },
        timeoutMs: TIMEOUT_MS,
        maxBytes: MAX_BYTES,
        maxRedirects: MAX_REDIRECTS,
        lookup: deps.lookup,
        transport: deps.transport,
      });
      if (upstream.status < 500 || a === maxAttempts - 1) return upstream;
      upstream.discard();
      await new Promise((r) => setTimeout(r, delay * (a + 1)));
    } catch (e) {
      const transient = e instanceof SafeFetchError && (e.code === 'network' || e.code === 'dns');
      if (!transient || a === maxAttempts - 1) throw e;
      lastErr = e as Error;
      await new Promise((r) => setTimeout(r, delay * (a + 1)));
    }
  }
  throw lastErr || new Error('Upstream fetch failed.');
}

function headerValue(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] || '' : v || '').toString();
}

export async function handle(req: VercelRequest, res: VercelResponse, deps: ProxyDeps = {}): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Use GET ?url=<image url>' });
    return;
  }
  if (!requireStudioAccess(req, res, deps.env)) return;

  // Whatever we answer below is for this caller only.
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const target = (req.query.url || '').toString();
  if (!target) {
    res.status(400).json({ error: 'Missing ?url=' });
    return;
  }

  try {
    const upstream = await fetchUpstreamWithRetry(target, deps);

    if (upstream.status < 200 || upstream.status > 299) {
      upstream.discard();
      res.status(502).json({ error: `Upstream returned ${upstream.status}.` });
      return;
    }

    const rawType = headerValue(upstream.headers['content-type']) || 'image/jpeg';
    const contentType = rawType.split(';')[0].trim().toLowerCase();
    if (!/^image\/[a-z0-9.+-]+$/.test(contentType)) {
      upstream.discard();
      res.status(415).json({ error: `Upstream returned non-image content (${rawType.slice(0, 80)}).` });
      return;
    }
    if (contentType === 'image/svg+xml') {
      upstream.discard();
      res.status(415).json({ error: 'SVG images are not supported. Use a JPEG, PNG or WebP.' });
      return;
    }

    const advertisedLen = Number(headerValue(upstream.headers['content-length']) || '0');
    if (advertisedLen && advertisedLen > MAX_BYTES) {
      upstream.discard();
      res.status(413).json({ error: `Image too large (${advertisedLen} bytes > ${MAX_BYTES}).` });
      return;
    }

    // Stops reading (and throws too_large) once the body passes MAX_BYTES.
    const buf = await upstream.body();

    res.setHeader('Content-Type', contentType);
    // The browser may keep its own copy; a shared cache (the CDN) may not.
    res.setHeader('Cache-Control', 'private, max-age=86400, immutable');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.status(200).send(buf);
  } catch (e) {
    const code = e instanceof SafeFetchError ? e.code : '';
    const message = (e as Error).message;
    if (code === 'bad_url' || code === 'blocked' || code === 'too_many_redirects') {
      res.status(400).json({ error: message });
    } else if (code === 'dns') {
      res.status(502).json({ error: message });
    } else if (code === 'too_large') {
      res.status(413).json({ error: message });
    } else if (code === 'timeout') {
      res.status(504).json({ error: 'Upstream timed out.' });
    } else {
      res.status(500).json({ error: `Proxy failed: ${message}` });
    }
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handle(req, res);
}
