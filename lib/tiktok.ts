// Shared helpers for the TikTok Content Posting integration. Lives outside
// api/ so Vercel doesn't try to build it as its own serverless function;
// the api/tiktok/* handlers import it.
//
// Setup (all in the Vercel project's Environment Variables):
//   TIKTOK_CLIENT_KEY     — from your TikTok for Developers app
//   TIKTOK_CLIENT_SECRET  — same app
//   BLOB_READ_WRITE_TOKEN — auto-added when you enable Vercel Blob storage
//   TIKTOK_REDIRECT_URI   — optional; defaults to <deploy-origin>/api/tiktok/callback
//   TIKTOK_EXTRA_REDIRECT_URIS — optional, off when unset. Exact addresses,
//                           comma separated, that a second site (the Studio
//                           inside Growth OS) may use as the place TikTok
//                           sends the sign-in back to. See the section
//                           "Sign-in for a second address" below.
//
// You must also, in the TikTok developer portal:
//   • add the redirect URI above to the app's Login Kit settings
//   • request the scopes user.info.basic + video.upload (Content Posting API)
//   • verify your deploy domain's URL prefix
//        https://<your-domain>/api/tiktok/media/
//     under "URL Properties" so PULL_FROM_URL is allowed to fetch slides.

import type { VercelRequest } from '@vercel/node';

export const TIKTOK_AUTHORIZE = 'https://www.tiktok.com/v2/auth/authorize/';
export const TIKTOK_TOKEN = 'https://open.tiktokapis.com/v2/oauth/token/';
export const TIKTOK_POST_INIT = 'https://open.tiktokapis.com/v2/post/publish/content/init/';
export const TIKTOK_POST_STATUS = 'https://open.tiktokapis.com/v2/post/publish/status/fetch/';

// Scopes: basic identity + Content Posting upload-to-inbox.
export const TIKTOK_SCOPES = 'user.info.basic,video.upload';

export function clientKey(): string {
  return process.env.TIKTOK_CLIENT_KEY || '';
}
export function clientSecret(): string {
  return process.env.TIKTOK_CLIENT_SECRET || '';
}

// The Vercel Blob read-write token. A single connected store injects
// BLOB_READ_WRITE_TOKEN, but a store created with a custom env-var prefix is
// named <PREFIX>_READ_WRITE_TOKEN instead — so the bare name check can come up
// empty even though Blob is correctly connected. Resolve either: the exact
// name first, then any var ending in _READ_WRITE_TOKEN (which is specific to
// Blob). Returns '' when Blob truly isn't connected.
export function resolveBlobToken(): string {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  for (const [k, v] of Object.entries(process.env)) {
    if (v && k.endsWith('_READ_WRITE_TOKEN')) return v;
  }
  return '';
}

// The public host of THIS project's Blob store, e.g.
// "ab12cd34.public.blob.vercel-storage.com". A read-write token is
// "vercel_blob_rw_<storeId>_<secret>" and the store's public URLs live on
// "<storeId>.public.blob.vercel-storage.com" (the same rule @vercel/blob uses
// to build URLs). Returns '' when there is no token or it has another shape.
// Only the store id is read; the secret part is never used or returned.
export function ownBlobHost(token: string = resolveBlobToken()): string {
  const parts = String(token || '').split('_');
  if (parts.length < 5 || parts[0] !== 'vercel' || parts[1] !== 'blob' || parts[2] !== 'rw') return '';
  const storeId = parts[3];
  return /^[A-Za-z0-9]{6,}$/.test(storeId) ? `${storeId.toLowerCase()}.public.blob.vercel-storage.com` : '';
}

// True when `raw` is an https URL in this project's own public Blob store.
// Anyone can open a Blob store of their own on the same parent domain, so
// "some *.blob.vercel-storage.com host" is not enough to trust a URL. If the
// store host can't be worked out (ownHost ''), this falls back to accepting
// any public Blob store host, which is what the endpoints did before; callers
// must not rely on the content being ours in that case.
export function isProjectBlobUrl(raw: unknown, ownHost: string = ownBlobHost()): boolean {
  if (typeof raw !== 'string' || raw.length > 2048) return false;
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  const h = u.hostname.toLowerCase();
  if (ownHost) return h === ownHost;
  return /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/.test(h);
}

// The publicly-reachable origin of this deployment, e.g.
// https://kiro-slideshow-generator.vercel.app — derived from the request so
// it works on previews and the production domain alike.
export function originFromRequest(req: VercelRequest): string {
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || (req.headers.host as string) || '';
  return `${proto}://${host}`;
}

export function redirectUri(req: VercelRequest): string {
  return process.env.TIKTOK_REDIRECT_URI || `${originFromRequest(req)}/api/tiktok/callback`;
}

// ---- Sign-in for a second address (off unless TIKTOK_EXTRA_REDIRECT_URIS is set) ----
//
// The Studio can also run inside another site (Growth OS). TikTok sends a
// sign-in back to one registered address, and the popup that receives it has
// to be on the same site as the page that opened it. So that site needs its
// own return address, while the TikTok app key and secret stay here, in one
// place.
//
// With TIKTOK_EXTRA_REDIRECT_URIS set, the other site's SERVER (never a
// browser) may, with the Studio lock password in x-studio-token:
//   GET  /api/tiktok/auth-url?redirect_uri=<one of the listed addresses>
//        -> { url, state, redirect_uri }   (no cookie: the caller keeps state)
//   POST /api/tiktok/callback  { code, redirect_uri }
//        -> { ok, accessToken, openId, scope, expiresIn }
// The other site checks the state itself, against its own signed-in user and
// its own cookie, before it asks for the exchange. Each address must also be
// added to the TikTok app's Login Kit redirect list.
//
// Without the variable both endpoints behave exactly as they always have.

function parseRedirect(raw: string): URL | null {
  if (!raw || raw.length > 512) return null;
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.username || u.password || u.hash) return null;
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  // https only; plain http is accepted for a local test server alone.
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null;
  return u;
}

export function extraRedirectUris(env: Record<string, string | undefined> = process.env): string[] {
  const out: string[] = [];
  for (const part of String(env.TIKTOK_EXTRA_REDIRECT_URIS || '').split(',')) {
    const v = part.trim();
    if (v && parseRedirect(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

// The listed address that `raw` is, character for character, or ''. No
// prefix, wildcard or normalised match: TikTok compares the same way.
export function matchExtraRedirect(raw: unknown, env: Record<string, string | undefined> = process.env): string {
  if (typeof raw !== 'string') return '';
  return extraRedirectUris(env).find((u) => u === raw) || '';
}

export function isConfigured(): boolean {
  return Boolean(clientKey() && clientSecret());
}

// Exchange an authorization code for an access token (confidential client —
// uses the client secret, so no PKCE needed).
export async function exchangeCodeForToken(code: string, redirect: string): Promise<{
  access_token: string; expires_in: number; refresh_token: string;
  refresh_expires_in: number; open_id: string; scope: string;
}> {
  const body = new URLSearchParams({
    client_key: clientKey(),
    client_secret: clientSecret(),
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirect,
  });
  const res = await fetch(TIKTOK_TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok || data.error) {
    const msg = (data.error_description as string) || (data.error as string) || `token exchange failed (${res.status})`;
    throw new Error(msg);
  }
  return data as never;
}

// Random URL-safe token for CSRF state.
export function randomState(): string {
  const bytes = new Uint8Array(16);
  (globalThis.crypto || require('node:crypto').webcrypto).getRandomValues(bytes);
  return Buffer.from(bytes).toString('base64url');
}
