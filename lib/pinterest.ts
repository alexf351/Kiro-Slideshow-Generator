// Shared helpers for the Pinterest integration. Lives outside api/ so Vercel
// doesn't build it as its own serverless function; api/pinterest.ts imports it.
//
// Setup (Vercel project → Environment Variables):
//   PINTEREST_ACCESS_TOKEN — a Pinterest API v5 access token for your own
//                            account with the boards:read and pins:read
//                            scopes. Never leaves the server.
//
// The route reuses the Fastlane panel tokens (FASTLANE_ADMIN_TOKEN or
// FASTLANE_READ_TOKEN) as its password, so there is one secret to paste into
// the app instead of two. Everything here is read-only.
//
// What the official API can and can't do: it lists YOUR boards and the pins
// on them, and searches YOUR saved pins. It has no search across all of
// Pinterest. The workflow is: save the photos you like to boards, then pull
// from those boards.

export const PINTEREST_BASE = 'https://api.pinterest.com/v5';
export const PINTEREST_UA = 'iro-slideshow-generator/1.0 (+pinterest-boards)';

export const PINTEREST_OPS = ['boards', 'pins', 'search'] as const;
export type PinterestOp = (typeof PINTEREST_OPS)[number];

export function isPinterestOp(op: string): op is PinterestOp {
  return (PINTEREST_OPS as readonly string[]).includes(op);
}

export function readPinterestToken(env: Record<string, string | undefined> = process.env): string {
  return (env.PINTEREST_ACCESS_TOKEN || '').trim();
}

// Board and pin ids are numeric strings; keep them to a safe charset since
// they go into a URL path.
export function safePinterestId(v: unknown): string {
  const s = typeof v === 'string' ? v.trim() : '';
  return /^[A-Za-z0-9_-]{1,64}$/.test(s) ? s : '';
}

// Pinterest pages with an opaque `bookmark`.
export function bookmarkQS(v: unknown): string {
  const b = typeof v === 'string' ? v.slice(0, 1024) : '';
  return b ? `&bookmark=${encodeURIComponent(b)}` : '';
}

export function clampPageSize(v: unknown, def = 50, max = 100): number {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n <= 0) return def;
  return Math.min(n, max);
}

export type PinterestResult = { status: number; json: unknown; retryAfter?: string | null };

// One call to Pinterest. The token is only ever placed in the Authorization
// header here; it is never logged or echoed back.
export async function pinterestFetch(
  token: string,
  path: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PinterestResult> {
  const r = await fetchImpl(PINTEREST_BASE + path, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'User-Agent': PINTEREST_UA,
    },
  });
  const text = await r.text();
  let json: unknown = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { message: `Pinterest answered ${r.status} with a non-JSON body.` }; }
  return { status: r.status, json, retryAfter: r.headers.get('retry-after') };
}

// Keep only the fields the app uses, so board descriptions, owner details
// and the like don't travel to the browser for nothing.
type RawImage = { url?: string; width?: number; height?: number };
type RawPin = {
  id?: string; title?: string; description?: string; alt_text?: string; link?: string;
  board_id?: string;
  media?: { media_type?: string; images?: Record<string, RawImage>; items?: { images?: Record<string, RawImage> }[] };
};
type RawBoard = { id?: string; name?: string; pin_count?: number; privacy?: string; media?: { image_cover_url?: string } };

export function slimPin(p: RawPin): RawPin {
  const media = p.media || {};
  return {
    id: p.id, title: p.title, description: p.description, alt_text: p.alt_text, link: p.link, board_id: p.board_id,
    media: {
      media_type: media.media_type,
      images: media.images,
      // Carousel pins: keep the first card's images only.
      items: Array.isArray(media.items) && media.items[0] ? [{ images: media.items[0].images }] : undefined,
    },
  };
}

export function slimBoard(b: RawBoard): RawBoard {
  return { id: b.id, name: b.name, pin_count: b.pin_count, privacy: b.privacy, media: { image_cover_url: b.media?.image_cover_url } };
}

// Strip anything that looks like a bearer token or the token itself out of an
// error message before it goes back to the browser.
export function scrubPinterestMessage(msg: string, token: string): string {
  let m = String(msg || '').slice(0, 500);
  if (token) m = m.split(token).join('[redacted]');
  return m.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]');
}
