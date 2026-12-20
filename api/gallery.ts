// POST /api/gallery   body: { images: string[] (public blob URLs), caption?: string }
// Builds a tiny mobile-friendly "save these slides" gallery page, stores it in
// Vercel Blob as a public HTML file, and returns its URL. The desktop app
// renders a QR to this URL so you can open it on your phone and long-press
// each slide to save it to Photos, then copy the caption.
//
// Requires Vercel Blob enabled (BLOB_READ_WRITE_TOKEN) — same as the TikTok flow.
//
// POST writes to public storage, so only the Studio may call it
// (lib/studio-auth.ts). GET ?d= is the viewer a phone opens from the QR code
// and stays public; it only reads galleries and slides from THIS project's
// Blob store.

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { put } from '@vercel/blob';
import { isProjectBlobUrl, ownBlobHost, resolveBlobToken, originFromRequest } from '../lib/tiktok.js';
import { requireStudioAccess } from '../lib/studio-auth.js';

export const config = { api: { bodyParser: { sizeLimit: '2mb' } } };

function esc(s: string): string {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
}

function galleryHtml(images: string[], caption: string): string {
  const imgs = images.map((u, i) =>
    `<img src="${esc(u)}" alt="Slide ${i + 1}" loading="lazy">`).join('\n');
  const cap = caption
    ? `<div class="cap"><div class="cap-label">Caption — tap to copy</div><pre id="cap" onclick="copyCap()">${esc(caption)}</pre></div>`
    : '';
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Your slides — Iro</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; background:#07090f; color:#e5e7eb; font:15px/1.5 system-ui,-apple-system,sans-serif; }
  header { padding:18px 16px 8px; text-align:center; }
  header h1 { font-size:17px; margin:0 0 4px; }
  header p { margin:0; color:#8a93a6; font-size:13px; }
  .grid { display:flex; flex-direction:column; gap:14px; padding:14px; max-width:520px; margin:0 auto; }
  .grid img { width:100%; height:auto; border-radius:14px; display:block; background:#000; box-shadow:0 8px 30px rgba(0,0,0,0.5); }
  .cap { max-width:520px; margin:6px auto 40px; padding:14px; }
  .cap-label { font-size:11px; text-transform:uppercase; letter-spacing:.12em; color:#8a93a6; margin-bottom:6px; }
  .cap pre { white-space:pre-wrap; word-break:break-word; background:#0e131d; border:1px solid #1d2738; border-radius:12px; padding:14px; font:inherit; cursor:pointer; }
  .toast { position:fixed; left:50%; bottom:24px; transform:translateX(-50%); background:#00E5FF; color:#04121a; font-weight:700; padding:10px 18px; border-radius:999px; opacity:0; transition:opacity .2s; }
  .toast.show { opacity:1; }
</style></head><body>
<header><h1>📲 Your slides are ready</h1><p>Long-press each image → <b>Save to Photos</b>, then paste them into TikTok.</p></header>
<div class="grid">${imgs}</div>
${cap}
<div class="toast" id="toast">Caption copied</div>
<script>
  function copyCap(){var t=document.getElementById('cap').innerText;
    (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(show).catch(function(){
      var r=document.createRange();r.selectNodeContents(document.getElementById('cap'));
      var s=getSelection();s.removeAllRanges();s.addRange(r);try{document.execCommand('copy');show();}catch(e){}});}
  function show(){var el=document.getElementById('toast');el.classList.add('show');setTimeout(function(){el.classList.remove('show');},1500);}
</script>
</body></html>`;
}

export type GalleryDeps = {
  env?: Record<string, string | undefined>;
  blobToken?: string;
  ownHost?: string;
  put?: typeof put;
  fetchImpl?: typeof fetch;
};

export async function handle(req: VercelRequest, res: VercelResponse, deps: GalleryDeps = {}): Promise<void> {
  const blobTokenNow = deps.blobToken ?? resolveBlobToken();
  const ownHost = deps.ownHost ?? ownBlobHost(blobTokenNow);
  const isOwnBlobUrl = (u: unknown): boolean => isProjectBlobUrl(u, ownHost);

  // GET: render the gallery page itself. Vercel Blob refuses to serve HTML
  // inline (forces a download as an anti-abuse measure), so we keep only the
  // DATA in Blob and serve the actual page from our own domain — where we
  // control Content-Type — reading the saved {images, caption} JSON.
  if (req.method === 'GET') {
    const src = typeof req.query.d === 'string' ? req.query.d : '';
    if (!isOwnBlobUrl(src)) { res.status(400).send('Bad or missing gallery link.'); return; }
    try {
      const r = await (deps.fetchImpl || fetch)(src);
      if (!r.ok) { res.status(404).send('This gallery was not found (it may have expired).'); return; }
      const data = (await r.json()) as { images?: unknown; caption?: unknown };
      const images = Array.isArray(data.images) ? (data.images as string[]).filter(isOwnBlobUrl) : [];
      const caption = typeof data.caption === 'string' ? data.caption : '';
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(galleryHtml(images, caption));
    } catch {
      res.status(500).send('Could not load this gallery.');
    }
    return;
  }

  if (req.method !== 'POST') { res.status(405).json({ error: 'GET or POST only' }); return; }
  if (!requireStudioAccess(req, res, deps.env)) return;
  const blobToken = blobTokenNow;
  if (!blobToken) {
    res.status(501).json({ error: 'Vercel Blob is not enabled on this project (no BLOB_READ_WRITE_TOKEN).' });
    return;
  }
  const images = (req.body && (req.body.images as string[])) || [];
  const caption = ((req.body && (req.body.caption as string)) || '').slice(0, 2200);
  if (!Array.isArray(images) || images.length === 0) {
    res.status(400).json({ error: 'No slide images provided.' });
    return;
  }
  // Only allow our own blob URLs in the gallery.
  for (const u of images) {
    if (!isOwnBlobUrl(u)) { res.status(400).json({ error: 'Images must be Vercel Blob URLs.' }); return; }
  }
  try {
    // Store the DATA (not HTML) as JSON — Blob serves JSON fine; the GET above
    // turns it into the page. Return a viewer URL on our own domain so the QR
    // opens a real inline page on the phone.
    const id = `gallery/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
    const blob = await (deps.put || put)(id, JSON.stringify({ images, caption }), {
      access: 'public', contentType: 'application/json', addRandomSuffix: false, token: blobToken,
    });
    const viewer = `${originFromRequest(req)}/api/gallery?d=${encodeURIComponent(blob.url)}`;
    res.status(200).json({ url: viewer });
  } catch (e) {
    res.status(500).json({ error: `Gallery publish failed: ${(e as Error).message}` });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handle(req, res);
}
