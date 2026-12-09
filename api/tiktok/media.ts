// GET /api/tiktok/media?src=<vercel-blob-url>
// Streams a previously-uploaded slide image from Vercel Blob through THIS
// deployment's own domain. TikTok's PULL_FROM_URL only accepts URLs whose
// domain you've verified in the developer portal — your blob storage domain
// isn't user-verifiable, but your app domain is, so we proxy through here.
//
// This stays public (TikTok's servers call it), so it is strict about what it
// will serve from the Studio's own origin:
// - `src` must be an https URL in THIS project's Blob store, not any store on
//   vercel-storage.com (anyone can create one of those and put HTML in it);
// - only JPEG, PNG and WebP are passed through, with nosniff and a sandboxing
//   CSP, so nothing served here can run as a page or as script next to the
//   keys the Studio keeps in localStorage.

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isProjectBlobUrl } from '../../lib/tiktok.js';

const SAFE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export type MediaDeps = { ownHost?: string; fetchImpl?: typeof fetch };

// Fetch the blob, retrying transient failures (network blips, 5xx). TikTok
// pulls these URLs to ingest the slides, so a flaky read must not 502.
async function fetchWithRetry(target: string, fetchImpl: typeof fetch): Promise<Response> {
  const maxAttempts = 3;
  let lastErr: Error | null = null;
  for (let a = 0; a < maxAttempts; a++) {
    let res: Response;
    try {
      res = await fetchImpl(target);
    } catch (e) {
      lastErr = e as Error;
      if (a < maxAttempts - 1) { await new Promise((r) => setTimeout(r, 500 * (a + 1))); continue; }
      throw e;
    }
    if (res.ok || res.status < 500 || a === maxAttempts - 1) return res;
    await new Promise((r) => setTimeout(r, 500 * (a + 1)));
  }
  throw lastErr || new Error('Blob fetch failed.');
}

export async function handle(req: VercelRequest, res: VercelResponse, deps: MediaDeps = {}): Promise<void> {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const src = (req.query.src || '').toString();
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    res.status(400).json({ error: 'Bad src' });
    return;
  }
  if (!isProjectBlobUrl(src, deps.ownHost)) {
    res.status(400).json({ error: 'src must be a Vercel Blob URL from this project.' });
    return;
  }
  try {
    const upstream = await fetchWithRetry(url.toString(), deps.fetchImpl || fetch);
    if (!upstream.ok) {
      res.status(502).json({ error: `Blob fetch ${upstream.status}` });
      return;
    }
    const ct = (upstream.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!SAFE_TYPES.has(ct)) {
      res.status(415).json({ error: 'Only JPEG, PNG and WebP slides are served here.' });
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', ct);
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).send(buf);
  } catch (e) {
    res.status(500).json({ error: `Media proxy failed: ${(e as Error).message}` });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handle(req, res);
}
