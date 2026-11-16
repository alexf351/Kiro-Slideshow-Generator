// Client side of the Pinterest boards source. Talks only to this app's own
// /api/pinterest route — the Pinterest access token stays on the server. The
// browser sends the same panel token the Fastlane panel uses.
//
// The official API only reaches YOUR boards and saved pins (there is no
// search across all of Pinterest), so the flow is: save photos you like to a
// board, then browse that board here. Image bytes go through /api/proxy-image
// because i.pinimg.com sends no CORS headers.

import { PANEL_TOKEN_KEY, TOKEN_HEADER } from './fastlane';
import type { StockPhoto } from './stockPhotos';

export type PinterestBoard = {
  id: string;
  name: string;
  pinCount: number;
  coverUrl: string;
  secret: boolean;
};

export type PinterestPage<T> = { items: T[]; bookmark: string | null };

export class PinterestError extends Error {
  constructor(message: string, public readonly code: string, public readonly status: number) {
    super(message);
    this.name = 'PinterestError';
  }
}

export function readPanelToken(): string {
  try { return localStorage.getItem(PANEL_TOKEN_KEY) || ''; } catch { return ''; }
}

type RawImage = { url?: string; width?: number; height?: number };
type RawPin = {
  id?: string; title?: string; description?: string; alt_text?: string;
  media?: { media_type?: string; images?: Record<string, RawImage>; items?: { images?: Record<string, RawImage> }[] };
};
type RawBoard = { id?: string; name?: string; pin_count?: number; privacy?: string; media?: { image_cover_url?: string } };

// Pinterest returns a handful of fixed sizes ("150x150", "400x300", "600x",
// "1200x", sometimes "originals"). Pick the widest for the slide and a
// mid-size one for the grid. "400x300" and "150x150" are center crops, so
// they're only a last resort.
function sizeList(images: Record<string, RawImage> | undefined): (RawImage & { key: string })[] {
  return Object.entries(images || {})
    .filter(([, v]) => v && typeof v.url === 'string' && v.url)
    .map(([key, v]) => ({ key, ...v }));
}
const CROPPED = new Set(['150x150', '400x300']);

export function pickPinImages(images: Record<string, RawImage> | undefined): { full: RawImage; thumb: RawImage } | null {
  const all = sizeList(images);
  if (!all.length) return null;
  const uncropped = all.filter((x) => !CROPPED.has(x.key));
  const pool = uncropped.length ? uncropped : all;
  const byWidth = [...pool].sort((a, b) => (b.width || 0) - (a.width || 0));
  const full = byWidth[0];
  const thumb = pool.find((x) => x.key === '600x') || byWidth[byWidth.length - 1];
  return { full, thumb };
}

// A pin as a StockPhoto, so it drops into the same grid + import path as the
// stock providers. Video pins have no still to use and return null; carousel
// pins use their first card.
export function normalizePin(raw: unknown): StockPhoto | null {
  const p = (raw && typeof raw === 'object' ? raw : {}) as RawPin;
  const id = typeof p.id === 'string' ? p.id : '';
  if (!id) return null;
  const type = p.media?.media_type || 'image';
  if (type === 'video') return null;
  const images = type === 'multiple_images' || !p.media?.images ? p.media?.items?.[0]?.images : p.media.images;
  const picked = pickPinImages(images);
  if (!picked) return null;
  const alt = (p.alt_text || p.title || p.description || '').trim().slice(0, 200);
  return {
    id: `pinterest:${id}`,
    provider: 'pinterest',
    thumbUrl: picked.thumb.url as string,
    fullUrl: picked.full.url as string,
    width: picked.full.width || 0,
    height: picked.full.height || 0,
    alt: alt || 'Pinterest pin',
    photographer: (p.title || '').trim().slice(0, 60) || 'Pinterest',
    photographerUrl: '',
    photoUrl: `https://www.pinterest.com/pin/${encodeURIComponent(id)}/`,
  };
}

export function normalizeBoard(raw: unknown): PinterestBoard | null {
  const b = (raw && typeof raw === 'object' ? raw : {}) as RawBoard;
  const id = typeof b.id === 'string' ? b.id : '';
  if (!id) return null;
  return {
    id,
    name: (b.name || '').trim() || 'Untitled board',
    pinCount: Number.isFinite(Number(b.pin_count)) ? Number(b.pin_count) : 0,
    coverUrl: b.media?.image_cover_url || '',
    secret: b.privacy === 'SECRET' || b.privacy === 'PROTECTED',
  };
}

async function pinterestCall(op: string, token: string, query: Record<string, string | undefined> = {}): Promise<{ data: unknown[]; bookmark: string | null }> {
  const qs = new URLSearchParams({ op });
  for (const [k, v] of Object.entries(query)) if (v) qs.set(k, v);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers[TOKEN_HEADER] = token;
  let r: Response;
  try {
    r = await fetch(`/api/pinterest?${qs.toString()}`, { headers });
  } catch {
    throw new PinterestError('Could not reach this app’s server. Pinterest boards only work on the deployed site (or `vercel dev`).', 'network', 0);
  }
  let j: { data?: unknown; bookmark?: unknown; error?: { code?: string; message?: string } } = {};
  try { j = await r.json(); } catch {
    throw new PinterestError(`The server answered ${r.status} without JSON. Pinterest boards need the deployed site (or \`vercel dev\`).`, 'no_api', r.status);
  }
  if (!r.ok || j.error) throw new PinterestError(j.error?.message || `Request failed (${r.status}).`, j.error?.code || 'error', r.status);
  return { data: Array.isArray(j.data) ? j.data : [], bookmark: typeof j.bookmark === 'string' ? j.bookmark : null };
}

export async function listBoards(token: string, bookmark?: string): Promise<PinterestPage<PinterestBoard>> {
  const r = await pinterestCall('boards', token, { bookmark });
  return { items: r.data.map(normalizeBoard).filter((b): b is PinterestBoard => !!b), bookmark: r.bookmark };
}

export async function listBoardPins(token: string, boardId: string, bookmark?: string): Promise<PinterestPage<StockPhoto>> {
  const r = await pinterestCall('pins', token, { board: boardId, bookmark });
  return { items: r.data.map(normalizePin).filter((p): p is StockPhoto => !!p), bookmark: r.bookmark };
}

export async function searchMyPins(token: string, q: string, bookmark?: string): Promise<PinterestPage<StockPhoto>> {
  const r = await pinterestCall('search', token, { q, bookmark });
  return { items: r.data.map(normalizePin).filter((p): p is StockPhoto => !!p), bookmark: r.bookmark };
}
