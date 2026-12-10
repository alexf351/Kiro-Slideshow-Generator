// POST /api/tiktok/upload   body: { dataUrl: "data:image/jpeg;base64,..." }
// Stores one slide image in Vercel Blob and returns a media URL served from
// THIS deployment's own domain (via /api/tiktok/media), so the URL's domain
// can be verified in the TikTok developer portal for PULL_FROM_URL.
//
// Requires Vercel Blob enabled on the project (provides BLOB_READ_WRITE_TOKEN).
//
// Only the Studio may call this (lib/studio-auth.ts): it writes to public
// storage. JPEG, PNG and WebP only, and the bytes must really be one of those
// (no SVG or HTML under an image label).

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { put } from '@vercel/blob';
import { originFromRequest, resolveBlobToken } from '../../lib/tiktok.js';
import { requireStudioAccess } from '../../lib/studio-auth.js';

const MAX_BYTES = 8 * 1024 * 1024;

export const config = { api: { bodyParser: { sizeLimit: '12mb' } } };

export type UploadType = 'image/jpeg' | 'image/png' | 'image/webp';

// What the first bytes say the file is, whatever the data URL claims.
export function sniffImageType(buf: Buffer): UploadType | '' {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return '';
}

export type UploadDeps = {
  env?: Record<string, string | undefined>;
  blobToken?: string;
  put?: typeof put;
};

export async function handle(req: VercelRequest, res: VercelResponse, deps: UploadDeps = {}): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }
  if (!requireStudioAccess(req, res, deps.env)) return;
  const blobToken = deps.blobToken ?? resolveBlobToken();
  if (!blobToken) {
    res.status(501).json({ error: 'Vercel Blob is not enabled on this project (no BLOB_READ_WRITE_TOKEN).' });
    return;
  }
  const dataUrl = (req.body && (req.body.dataUrl as string)) || '';
  const m = typeof dataUrl === 'string' ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl) : null;
  if (!m) {
    res.status(400).json({ error: 'Expected { dataUrl } as a base64 JPEG, PNG or WebP data URL.' });
    return;
  }
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_BYTES) {
    res.status(413).json({ error: `Image too large (${buf.length} bytes).` });
    return;
  }
  // Store it as what it is, not as what the caller said it was.
  const contentType = sniffImageType(buf);
  if (!contentType) {
    res.status(400).json({ error: 'That file is not a JPEG, PNG or WebP image.' });
    return;
  }
  try {
    const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const id = `tiktok/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    // addRandomSuffix:false keeps the pathname predictable; access public so
    // the media proxy can stream it back.
    const blob = await (deps.put || put)(id, buf, { access: 'public', contentType, addRandomSuffix: false, token: blobToken });
    const mediaUrl = `${originFromRequest(req)}/api/tiktok/media?src=${encodeURIComponent(blob.url)}`;
    res.status(200).json({ mediaUrl, blobUrl: blob.url });
  } catch (e) {
    res.status(500).json({ error: `Blob upload failed: ${(e as Error).message}` });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handle(req, res);
}
