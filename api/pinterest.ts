// /api/pinterest?op=<op>
//
// Server-side proxy to the Pinterest API v5. PINTEREST_ACCESS_TOKEN is read
// from the environment here and only ever sent to Pinterest — it never
// reaches the browser, and no response echoes it.
//
// Read-only. Every op except `status` needs the Fastlane panel token
// (FASTLANE_ADMIN_TOKEN or FASTLANE_READ_TOKEN) in the
// `x-fastlane-panel-token` header, because the production URL is public.
//
//   GET ?op=status                          → what's configured + your access level
//   GET ?op=boards&bookmark=                → your boards
//   GET ?op=pins&board=<id>&bookmark=       → pins on one board
//   GET ?op=search&q=<text>&bookmark=       → search YOUR saved pins
//
// Image bytes still come through /api/proxy-image (i.pinimg.com has no CORS).

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { TOKEN_HEADER, accessFor, readEnv } from '../lib/fastlane.js';
import {
  bookmarkQS,
  clampPageSize,
  isPinterestOp,
  pinterestFetch,
  readPinterestToken,
  safePinterestId,
  scrubPinterestMessage,
  slimBoard,
  slimPin,
  type PinterestResult,
} from '../lib/pinterest.js';

type Fetch = typeof fetch;

function send(res: VercelResponse, status: number, body: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}

function fail(res: VercelResponse, status: number, code: string, message: string): void {
  send(res, status, { error: { code, message } });
}

function relayError(res: VercelResponse, r: PinterestResult, token: string): void {
  const body = (r.json || {}) as { code?: number | string; message?: string };
  let message = scrubPinterestMessage(body.message || `Pinterest answered ${r.status}.`, token);
  if (r.status === 401) {
    message = 'Pinterest refused the access token. It may have expired; generate a new one and update PINTEREST_ACCESS_TOKEN in Vercel.';
  } else if (r.status === 403) {
    message = 'Pinterest says this token lacks permission. It needs the boards:read and pins:read scopes.';
  }
  const out: Record<string, unknown> = { code: `pinterest_${r.status}`, message, upstreamStatus: r.status };
  if (r.status === 429) out.retryAfterMs = (Number(r.retryAfter) || 60) * 1000;
  // Panel auth problems use 401 from this route; Pinterest auth problems come
  // back as 502 so the UI can tell them apart.
  const status = r.status === 401 || r.status === 403 || r.status >= 500 ? 502 : r.status;
  send(res, status, { error: out });
}

function relayList(
  res: VercelResponse,
  r: PinterestResult,
  token: string,
  slim: (x: Record<string, unknown>) => unknown,
): void {
  if (r.status < 200 || r.status >= 300) { relayError(res, r, token); return; }
  const j = (r.json || {}) as { items?: unknown; bookmark?: unknown };
  const items = Array.isArray(j.items) ? (j.items as Record<string, unknown>[]).map(slim) : [];
  send(res, 200, { data: items, bookmark: typeof j.bookmark === 'string' && j.bookmark ? j.bookmark : null });
}

export async function handle(
  req: VercelRequest,
  res: VercelResponse,
  { fetchImpl = fetch, env = process.env }: { fetchImpl?: Fetch; env?: Record<string, string | undefined> } = {},
): Promise<void> {
  const op = String((req.query && req.query.op) || 'status');
  if (req.method !== 'GET') { fail(res, 405, 'method', 'GET only.'); return; }

  const panel = readEnv(env);
  const token = readPinterestToken(env);
  const access = accessFor(String(req.headers[TOKEN_HEADER] || ''), panel);

  if (op === 'status') {
    send(res, 200, { data: { tokenSet: !!token, panelTokenSet: !!(panel.adminToken || panel.readToken), access } });
    return;
  }

  if (!isPinterestOp(op)) { fail(res, 404, 'unknown_op', `Unknown op "${op}".`); return; }

  if (!panel.adminToken && !panel.readToken) {
    fail(res, 503, 'missing_panel_token', 'Add FASTLANE_ADMIN_TOKEN in Vercel (a long password you make up), then redeploy. The Pinterest route stays locked until then.');
    return;
  }
  if (access === 'none') {
    fail(res, 401, 'bad_panel_token', 'Missing or wrong panel token. Paste FASTLANE_ADMIN_TOKEN (or the read token) into the Fastlane panel’s Panel token field.');
    return;
  }
  if (!token) {
    fail(res, 503, 'missing_token', 'Add PINTEREST_ACCESS_TOKEN in Vercel (Settings → Environment Variables), then redeploy.');
    return;
  }

  const q = req.query || {};
  const size = clampPageSize(q.limit);
  try {
    switch (op) {
      case 'boards':
        relayList(res, await pinterestFetch(token, `/boards?page_size=${size}${bookmarkQS(q.bookmark)}`, fetchImpl), token, slimBoard);
        return;
      case 'pins': {
        const board = safePinterestId(q.board);
        if (!board) { fail(res, 400, 'bad_board', 'Missing or invalid board id.'); return; }
        relayList(res, await pinterestFetch(token, `/boards/${board}/pins?page_size=${size}${bookmarkQS(q.bookmark)}`, fetchImpl), token, slimPin);
        return;
      }
      case 'search': {
        const text = typeof q.q === 'string' ? q.q.trim().slice(0, 200) : '';
        if (!text) { fail(res, 400, 'bad_query', 'Missing search text.'); return; }
        relayList(res, await pinterestFetch(token, `/search/pins?query=${encodeURIComponent(text)}${bookmarkQS(q.bookmark)}`, fetchImpl), token, slimPin);
        return;
      }
    }
  } catch (e) {
    fail(res, 502, 'pinterest_unreachable', scrubPinterestMessage(`Could not reach Pinterest: ${(e as Error).message}`, token));
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handle(req, res);
}
