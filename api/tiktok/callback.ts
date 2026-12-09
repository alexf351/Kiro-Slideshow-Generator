// GET /api/tiktok/callback?code=...&state=...
// TikTok redirects the user here after they authorize. We verify the CSRF
// state cookie, exchange the code for an access token server-side (using the
// client secret), then hand the token back to the opener window via
// postMessage and close the popup.

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { exchangeCodeForToken, extraRedirectUris, isConfigured, matchExtraRedirect, redirectUri } from '../../lib/tiktok.js';
import { checkStudioAccess } from '../../lib/studio-auth.js';

// JSON that is safe to drop inside a <script> block. JSON.stringify leaves "<"
// alone, so an error text containing "</script>" (it comes straight from the
// query string) would end the block and run as HTML on this origin.
export function scriptSafeJson(json: string): string {
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function page(payloadJsonRaw: string): string {
  const payloadJson = scriptSafeJson(payloadJsonRaw);
  // The token is delivered to the opener (same origin) then the popup closes.
  return `<!doctype html><meta charset="utf-8"><title>TikTok</title>
<body style="font:15px system-ui;background:#0a0e1a;color:#e5e7eb;display:grid;place-items:center;height:100vh;margin:0">
<div>Connecting TikTok… you can close this window.</div>
<script>
  (function(){
    var payload = ${payloadJson};
    try { if (window.opener) window.opener.postMessage(payload, window.location.origin); } catch(e){}
    setTimeout(function(){ try { window.close(); } catch(e){} }, 300);
  })();
</script></body>`;
}

function readCookie(req: VercelRequest, name: string): string | null {
  const raw = req.headers.cookie || '';
  const m = raw.split(';').map((c) => c.trim()).find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}

// Sign-in for a second address (lib/tiktok.ts): the other site's server has
// already checked the state against its own user and cookie, and asks for the
// code exchange. Answers JSON, never a page, and only to the lock password.
async function exchangeForSecondAddress(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (checkStudioAccess(req).via !== 'token') {
    res.status(401).json({ ok: false, error: 'This needs the Studio lock password in x-studio-token.', code: 'studio_locked' });
    return;
  }
  if (!isConfigured()) {
    res.status(501).json({ ok: false, error: 'TikTok is not configured. Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in the Vercel project.', code: 'tiktok_not_configured' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as { code?: unknown; redirect_uri?: unknown };
  const code = typeof body.code === 'string' ? body.code : '';
  const redirect = matchExtraRedirect(body.redirect_uri);
  if (!redirect) {
    res.status(400).json({ ok: false, error: 'This return address is not listed in TIKTOK_EXTRA_REDIRECT_URIS.', code: 'redirect_not_allowed' });
    return;
  }
  if (!code || code.length > 2048) {
    res.status(400).json({ ok: false, error: 'No sign-in code.', code: 'bad_request' });
    return;
  }
  try {
    const token = await exchangeCodeForToken(code, redirect);
    res.status(200).json({ ok: true, accessToken: token.access_token, openId: token.open_id, scope: token.scope, expiresIn: token.expires_in });
  } catch (e) {
    res.status(502).json({ ok: false, error: (e as Error).message, code: 'exchange_failed' });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  // Off unless TIKTOK_EXTRA_REDIRECT_URIS is set; TikTok itself only ever
  // sends a GET here.
  if ((req.method || 'GET').toUpperCase() === 'POST' && extraRedirectUris().length > 0) {
    await exchangeForSecondAddress(req, res);
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  const code = (req.query.code || '').toString();
  const state = (req.query.state || '').toString();
  const err = (req.query.error || '').toString();

  if (err) {
    res.status(200).send(page(JSON.stringify({ type: 'tiktok-auth', ok: false, error: err })));
    return;
  }
  const expected = readCookie(req, 'tt_state');
  if (!code || !state || !expected || state !== expected) {
    res.status(200).send(page(JSON.stringify({ type: 'tiktok-auth', ok: false, error: 'State mismatch — please retry the connection.' })));
    return;
  }
  try {
    const token = await exchangeCodeForToken(code, redirectUri(req));
    // Clear the state cookie.
    res.setHeader('Set-Cookie', 'tt_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
    res.status(200).send(page(JSON.stringify({
      type: 'tiktok-auth', ok: true,
      accessToken: token.access_token,
      openId: token.open_id,
      scope: token.scope,
      expiresIn: token.expires_in,
    })));
  } catch (e) {
    res.status(200).send(page(JSON.stringify({ type: 'tiktok-auth', ok: false, error: (e as Error).message })));
  }
}
