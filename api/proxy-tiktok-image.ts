// Vercel serverless function: streams a TikTok CDN image through with
// CORS headers so the browser can fetch it and stuff it into the media
// bank IndexedDB store. TikTok's image CDNs don't return permissive
// CORS, so a direct browser fetch fails for taint reasons.
//
// Allowlisted to TikTok CDN hostnames only — otherwise this would be
// an open proxy. The allowlist is applied to every redirect hop too, not
// just the first URL, and the response is always sent as an image or as an
// opaque download (never as a page that could run script on this origin).
//
// Left public on purpose (no Studio token): it can only reach TikTok's CDNs,
// and callers other than the Studio page may fetch scraped slides through it.

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchWithinAllowlist } from '../lib/safe-fetch.js';

const TIKTOK_CDN_PATTERNS: RegExp[] = [
  /\.tiktokcdn\.com$/i,
  /\.tiktokcdn-us\.com$/i,
  /\.tiktokcdn-eu\.com$/i,
  /\.tiktokv\.com$/i,
  /\.bytedanceapi\.com$/i,
  /\.ibyteimg\.com$/i,
  /\.byteimg\.com$/i,
  /\.muscdn\.com$/i,
];

function isAllowedUrl(u: URL): boolean {
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  return TIKTOK_CDN_PATTERNS.some((re) => re.test(u.hostname));
}

function isAllowedHost(url: string): boolean {
  try {
    return isAllowedUrl(new URL(url));
  } catch {
    return false;
  }
}

// Fetch the CDN image, retrying transient failures (network blips, 5xx).
async function fetchWithRetry(target: string, init: RequestInit, fetchImpl: typeof fetch): Promise<Response> {
  const maxAttempts = 3;
  let lastErr: Error | null = null;
  for (let a = 0; a < maxAttempts; a++) {
    let res: Response;
    try {
      // Follows redirects by hand, only while they stay on the allowlist.
      res = await fetchWithinAllowlist(target, init, isAllowedUrl, undefined, fetchImpl);
    } catch (e) {
      lastErr = e as Error;
      if (a < maxAttempts - 1) { await new Promise((r) => setTimeout(r, 600 * (a + 1))); continue; }
      throw e;
    }
    if (res.ok || res.status < 500 || a === maxAttempts - 1) return res;
    await new Promise((r) => setTimeout(r, 600 * (a + 1)));
  }
  throw lastErr || new Error('Upstream fetch failed.');
}

export async function handle(req: VercelRequest, res: VercelResponse, fetchImpl: typeof fetch = fetch): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Use GET ?url=<tiktok cdn url>' });
    return;
  }

  const target = (req.query.url || '').toString();
  if (!target) {
    res.status(400).json({ error: 'Missing ?url=' });
    return;
  }
  if (!isAllowedHost(target)) {
    res.status(400).json({ error: 'URL not on TikTok CDN allowlist.' });
    return;
  }

  try {
    const upstream = await fetchWithRetry(target, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 ' +
          '(KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        'Referer': 'https://www.tiktok.com/',
        'Accept': 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8',
      },
    }, fetchImpl);
    if (!upstream.ok || !upstream.body) {
      res.status(502).json({ error: `Upstream image fetch failed (${upstream.status})` });
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    // Pass real image types through; anything else (HTML, SVG, unknown) goes
    // out as an opaque download so a browser never renders it on this origin.
    const upstreamType = (upstream.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    const safeType = /^image\/[a-z0-9.+-]+$/.test(upstreamType) && upstreamType !== 'image/svg+xml';
    res.setHeader('Content-Type', safeType ? upstreamType : 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).send(buf);
  } catch (e) {
    res.status(500).json({ error: `Proxy failed: ${(e as Error).message}` });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handle(req, res);
}
