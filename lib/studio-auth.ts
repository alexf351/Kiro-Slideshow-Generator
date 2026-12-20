// Shared access check for the Studio's own write / proxy endpoints:
//   POST /api/tiktok/upload, POST /api/gallery, GET /api/proxy-image.
// Lives outside api/ so Vercel doesn't build it as its own function (the Hobby
// plan caps a deployment at 12 functions).
//
// It reuses the panel password the browser already stores for the Fastlane and
// Generate panels. Env vars (Vercel → Settings → Environment Variables):
//
//   STUDIO_ADMIN_TOKEN  — optional. A separate password for these endpoints.
//                         Leave it unset to reuse FASTLANE_ADMIN_TOKEN: the
//                         browser stores ONE panel password, so a different
//                         value here only works if that is the one you paste
//                         into the panel.
//   FASTLANE_ADMIN_TOKEN — used when STUDIO_ADMIN_TOKEN is not set.
//   STUDIO_AUTH_MODE    — "enforce"     : the token is required.
//                         "same-origin" : a request with the right token
//                                         passes, and so does a request that
//                                         comes from the Studio page itself.
//                         Unset (the default) means "same-origin", so a deploy
//                         never locks the owner out of his own Studio. Flip it
//                         to "enforce" once the Fastlane panel shows that this
//                         browser's password unlocks the Studio.
//
// What each mode is worth, honestly:
//   - "same-origin" stops other websites (a page on another origin cannot make
//     a browser send our Origin / Referer / Sec-Fetch-Site) and casual callers
//     who just paste the URL. It does NOT stop a script that forges those
//     headers; they are plain request headers outside a browser.
//   - "enforce" is the real lock: without the token nothing gets through.
//
// With no usable token on the server (unset, or shorter than MIN_TOKEN_LEN)
// there is nothing to enforce with, so the check falls back to "same-origin"
// whatever STUDIO_AUTH_MODE says. That is never weaker than having no check at
// all, and studioStatus() reports it so the UI can nudge.
//
// FASTLANE_READ_TOKEN is deliberately not accepted here: it is meant for
// automations that may read stats but must never write.

import { MIN_TOKEN_LEN, safeEqual } from './fastlane.js';

export const STUDIO_TOKEN_HEADER = 'x-studio-token';
// The SPA's older panels send the same password under these names.
export const STUDIO_TOKEN_HEADERS = [STUDIO_TOKEN_HEADER, 'x-fastlane-panel-token', 'x-generate-panel-token'] as const;

export type StudioMode = 'enforce' | 'same-origin';

// The part of a request this module reads. VercelRequest fits it.
export type StudioRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
};

export type StudioEnv = {
  token: string;
  tokenSource: 'STUDIO_ADMIN_TOKEN' | 'FASTLANE_ADMIN_TOKEN' | '';
  tokenUsable: boolean; // set and at least MIN_TOKEN_LEN long
  requestedMode: StudioMode; // what STUDIO_AUTH_MODE asks for
  mode: StudioMode; // what is actually applied (enforce needs a usable token)
};

export function readStudioEnv(env: Record<string, string | undefined> = process.env): StudioEnv {
  const own = (env.STUDIO_ADMIN_TOKEN || '').trim();
  const shared = (env.FASTLANE_ADMIN_TOKEN || '').trim();
  const token = own || shared;
  const tokenUsable = token.length >= MIN_TOKEN_LEN;
  const requestedMode: StudioMode = (env.STUDIO_AUTH_MODE || '').trim().toLowerCase() === 'enforce' ? 'enforce' : 'same-origin';
  return {
    token,
    tokenSource: own ? 'STUDIO_ADMIN_TOKEN' : shared ? 'FASTLANE_ADMIN_TOKEN' : '',
    tokenUsable,
    requestedMode,
    mode: requestedMode === 'enforce' && tokenUsable ? 'enforce' : 'same-origin',
  };
}

function header(req: StudioRequest, name: string): string {
  const v = req.headers ? req.headers[name] : undefined;
  return (Array.isArray(v) ? v[0] || '' : v || '').toString().trim();
}

function hostOf(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.host.toLowerCase() : '';
  } catch {
    return '';
  }
}

// The host(s) this request was addressed to. On Vercel `host` and
// `x-forwarded-host` are the same value (the platform sets both).
function requestHosts(req: StudioRequest): string[] {
  const out: string[] = [];
  for (const name of ['host', 'x-forwarded-host']) {
    const h = header(req, name).split(',')[0].trim().toLowerCase();
    if (h && !out.includes(h)) out.push(h);
  }
  return out;
}

// True when the request looks like it was made by a page on this same origin:
//   - Sec-Fetch-Site, when the browser sent it, must be "same-origin";
//   - the Origin header's host must equal the request host;
//   - a GET may arrive without Origin (browsers leave it off same-origin GETs),
//     so its Referer host is checked instead; with neither header, an explicit
//     Sec-Fetch-Site: same-origin is accepted (browsers set it, pages cannot).
// See the note at the top: this is a browser-level check, not a secret.
export function isSameOriginRequest(req: StudioRequest): boolean {
  const hosts = requestHosts(req);
  if (hosts.length === 0) return false;
  const site = header(req, 'sec-fetch-site').toLowerCase();
  if (site && site !== 'same-origin') return false;
  const origin = header(req, 'origin');
  if (origin) return hosts.includes(hostOf(origin));
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return false;
  const referer = header(req, 'referer');
  if (referer) return hosts.includes(hostOf(referer));
  return site === 'same-origin';
}

export function presentedStudioTokens(req: StudioRequest): string[] {
  return STUDIO_TOKEN_HEADERS.map((h) => header(req, h)).filter(Boolean);
}

function tokenMatches(presented: string[], env: StudioEnv): boolean {
  if (!env.tokenUsable) return false;
  let hit = false;
  for (const p of presented) if (safeEqual(p, env.token)) hit = true;
  return hit;
}

export type StudioAccess = {
  ok: boolean;
  via: 'token' | 'same-origin' | 'none';
  mode: StudioMode; // the mode that was applied
  tokenConfigured: boolean; // a usable token exists on the server
  reason: '' | 'token_required' | 'not_same_origin';
};

export function checkStudioAccess(
  req: StudioRequest,
  env: Record<string, string | undefined> | StudioEnv = process.env,
): StudioAccess {
  const e: StudioEnv = typeof (env as StudioEnv).tokenUsable === 'boolean' ? (env as StudioEnv) : readStudioEnv(env as Record<string, string | undefined>);
  const base = { mode: e.mode, tokenConfigured: e.tokenUsable };
  if (tokenMatches(presentedStudioTokens(req), e)) return { ...base, ok: true, via: 'token', reason: '' };
  if (e.mode === 'enforce') return { ...base, ok: false, via: 'none', reason: 'token_required' };
  if (isSameOriginRequest(req)) return { ...base, ok: true, via: 'same-origin', reason: '' };
  return { ...base, ok: false, via: 'none', reason: 'not_same_origin' };
}

// The text the Studio shows on a 401. Names no secret and no env value.
export function studioDeniedMessage(access: StudioAccess): string {
  if (access.tokenConfigured) {
    return 'Studio is locked. Open the Fastlane or Generate panel, paste the panel password (FASTLANE_ADMIN_TOKEN), then try again.';
  }
  return 'This request did not come from the Studio page, and no panel password is set on the server. Add FASTLANE_ADMIN_TOKEN in Vercel (16+ characters), redeploy, then paste it into the Fastlane or Generate panel.';
}

type DenyResponse = {
  setHeader(name: string, value: string): unknown;
  status(code: number): { json(body: unknown): unknown };
};

// Runs the check and, when it fails, answers 401 itself. Returns true when the
// handler may go on.
export function requireStudioAccess(
  req: StudioRequest,
  res: DenyResponse,
  env: Record<string, string | undefined> | StudioEnv = process.env,
): boolean {
  const access = checkStudioAccess(req, env);
  if (access.ok) return true;
  res.setHeader('Cache-Control', 'no-store');
  res.status(401).json({ error: studioDeniedMessage(access), code: 'studio_locked' });
  return false;
}

// What the Fastlane panel's status call reports, so the UI can say whether the
// lock is on and whether this browser's saved password would pass it. Booleans
// and names only; never a token value.
export type StudioStatus = {
  mode: StudioMode;
  requestedMode: StudioMode;
  tokenSet: boolean;
  tokenTooShort: boolean;
  tokenSource: StudioEnv['tokenSource'];
  unlocked: boolean; // the presented password passes the Studio check
};

export function studioStatus(req: StudioRequest, env: Record<string, string | undefined> = process.env): StudioStatus {
  const e = readStudioEnv(env);
  return {
    mode: e.mode,
    requestedMode: e.requestedMode,
    tokenSet: !!e.token,
    tokenTooShort: !!e.token && !e.tokenUsable,
    tokenSource: e.tokenSource,
    unlocked: tokenMatches(presentedStudioTokens(req), e),
  };
}
