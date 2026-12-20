// GET /api/tiktok/auth-url
// Returns the TikTok OAuth authorize URL for the client to open in a popup.
// Sets a short-lived state cookie for CSRF protection (verified in callback).

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { TIKTOK_AUTHORIZE, TIKTOK_SCOPES, clientKey, extraRedirectUris, isConfigured, matchExtraRedirect, randomState, redirectUri } from '../../lib/tiktok.js';
import { checkStudioAccess } from '../../lib/studio-auth.js';

function first(v: unknown): string {
  return (Array.isArray(v) ? v[0] : v || '').toString();
}

export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (!isConfigured()) {
    res.status(501).json({ error: 'TikTok is not configured. Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in the Vercel project.' });
    return;
  }
  // Sign-in for a second address (lib/tiktok.ts). Only when the variable is
  // set AND the caller asks for it; otherwise nothing below this block changed.
  const asked = first(req.query.redirect_uri);
  if (asked && extraRedirectUris().length > 0) {
    res.setHeader('Cache-Control', 'no-store');
    // The lock password itself, never "came from the Studio page".
    if (checkStudioAccess(req).via !== 'token') {
      res.status(401).json({ error: 'This needs the Studio lock password in x-studio-token.', code: 'studio_locked' });
      return;
    }
    const redirect = matchExtraRedirect(asked);
    if (!redirect) {
      res.status(400).json({ error: 'This return address is not listed in TIKTOK_EXTRA_REDIRECT_URIS.', code: 'redirect_not_allowed' });
      return;
    }
    const st = randomState();
    const q = new URLSearchParams({ client_key: clientKey(), scope: TIKTOK_SCOPES, response_type: 'code', redirect_uri: redirect, state: st });
    // No cookie here: the calling site keeps the state with its own user.
    res.status(200).json({ url: `${TIKTOK_AUTHORIZE}?${q.toString()}`, state: st, redirect_uri: redirect });
    return;
  }
  const state = randomState();
  const params = new URLSearchParams({
    client_key: clientKey(),
    scope: TIKTOK_SCOPES,
    response_type: 'code',
    redirect_uri: redirectUri(req),
    state,
  });
  // httpOnly state cookie, 10 min, lax so it survives the TikTok redirect back.
  res.setHeader('Set-Cookie', `tt_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  res.status(200).json({ url: `${TIKTOK_AUTHORIZE}?${params.toString()}` });
}
