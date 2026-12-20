// fetch() for the Studio's own locked endpoints: POST /api/tiktok/upload,
// POST /api/gallery and GET /api/proxy-image. It adds the panel password the
// Fastlane / Generate panels already saved in this browser (one password, one
// localStorage key) as the `x-studio-token` header, and when the server
// answers 401 it raises a toast telling the user where to paste the password.
//
// The response is handed back untouched, so call sites keep their own error
// handling. The header is only ever added to this app's own /api/ paths, never
// to another host.

import { PANEL_TOKEN_KEY } from './fastlane';
import { apiUrl } from './basePath';

export const STUDIO_TOKEN_HEADER = 'x-studio-token';
export const STUDIO_LOCKED_EVENT = 'studio-locked';
export const STUDIO_LOCKED_MESSAGE =
  'Studio is locked. Open the Fastlane or Generate panel, paste the panel password, then try again.';

export function studioToken(): string {
  try { return localStorage.getItem(PANEL_TOKEN_KEY) || ''; } catch { return ''; }
}

// Only same-origin API paths get the password ("/api/..." — not "//host/...").
export function isStudioApiPath(input: string): boolean {
  return /^\/api\/[^/]/.test(input);
}

export function withStudioToken(input: string, init?: RequestInit, token: string = studioToken()): RequestInit | undefined {
  if (!token || !isStudioApiPath(input)) return init;
  const headers = new Headers(init?.headers);
  headers.set(STUDIO_TOKEN_HEADER, token);
  return { ...init, headers };
}

let lastAnnounced = 0;

// One toast per burst: a 12-slide upload should not raise 12 of them.
function announceLocked(message: string): void {
  const now = Date.now();
  if (now - lastAnnounced < 8000) return;
  lastAnnounced = now;
  try {
    window.dispatchEvent(new CustomEvent(STUDIO_LOCKED_EVENT, { detail: { message } }));
  } catch { /* no window (tests) */ }
}

export async function studioFetch(input: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(apiUrl(input), withStudioToken(input, init));
  if (res.status === 401 && isStudioApiPath(input)) {
    let message = STUDIO_LOCKED_MESSAGE;
    try {
      const j = (await res.clone().json()) as { error?: unknown; code?: unknown };
      // 'signed_out' is the answer of a site the Studio is mounted in (Growth OS) when its own login has ended.
      if (j && (j.code === 'studio_locked' || j.code === 'signed_out') && typeof j.error === 'string' && j.error) message = j.error.slice(0, 300);
    } catch { /* not JSON: keep the default text */ }
    announceLocked(message);
  }
  return res;
}
