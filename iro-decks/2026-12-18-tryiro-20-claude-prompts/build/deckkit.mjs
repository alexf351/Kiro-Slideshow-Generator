// White builder-authority chat-box style, copied from the Dec 2 Karpathy deck kit (1080x1440, Inter, Claude composer box).
// 1080x1440 (3:4), Inter, underlined phrases, prompts in a claude.ai-style composer box.
import { createRequire } from 'module';
const require = createRequire('/tmp/render/index.js');
const _c = require('@sparticuz/chromium'); const chromium = _c.default || _c;
const puppeteer = require('puppeteer-core');
import fs from 'fs';
export const W = 1080, H = 1440;

export const css = `@font-face{font-family:Inter;src:url(file:///mnt/project-files/iro-decks/2026-12-18-tryiro-20-claude-prompts/build/inter-var.woff2) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#fff;color:#111;font-family:Inter,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{position:absolute;left:60px;top:222px;width:880px}
h1{font-size:55px;font-weight:400;line-height:1.2;letter-spacing:-.4px}
p{font-size:37px;font-weight:400;line-height:1.32;letter-spacing:-.1px}
u{text-decoration:underline;text-decoration-thickness:2.5px;text-underline-offset:7px}
.row{display:flex;gap:36px;align-items:flex-start}
img{display:block;object-fit:cover}
.mt1{margin-top:36px}.mt2{margin-top:30px}.mt3{margin-top:30px}
.cb{width:880px;background:#fff;border:1.5px solid #dedcd1;border-radius:26px;padding:26px 24px 18px 28px;
 box-shadow:0 8px 28px rgba(31,30,29,.07),0 1px 3px rgba(31,30,29,.05)}
.cb .tx{font-size:31px;line-height:1.38;color:#1f1e1d;letter-spacing:-.1px}
.bar{display:flex;align-items:center;justify-content:space-between;margin-top:24px}
.bl,.br{display:flex;align-items:center;gap:12px}
.btn{width:52px;height:52px;border:1.5px solid #dedcd1;border-radius:13px;display:flex;align-items:center;justify-content:center}
.model{font-size:24px;color:#5e5d59;display:flex;align-items:center;gap:6px;margin-right:10px}
.send{width:52px;height:52px;border-radius:13px;background:#d97757;display:flex;align-items:center;justify-content:center}
.gb{width:880px;background:#f6f6f4;border-radius:24px;padding:24px 28px}
.gb .lb{font-size:22px;font-weight:600;letter-spacing:1.5px;color:#8a8a85;text-transform:uppercase}
.gb .tx{font-size:31px;line-height:1.38;color:#1f1e1d;margin-top:10px}
.win{display:flex;align-items:center;gap:22px}
.lg{width:104px;height:104px;border-radius:50%;overflow:hidden;border:1.5px solid #e4e4e7;background:#fff;flex:none}
.lg img{width:100%;height:100%;transform:scale(1.2)}
.win .k{font-size:24px;font-weight:600;letter-spacing:1.5px;color:#8a8a85;text-transform:uppercase}
.win .n{font-size:46px;font-weight:600;letter-spacing:-.4px;margin-top:2px}
.card{display:flex;align-items:center;gap:20px;width:456px;padding:18px 20px;border:1.5px solid #e4e4e7;border-radius:22px;background:#fafafa}
.card img{width:92px;height:92px;border-radius:21px}
.card .t{font-size:25px;font-weight:600;color:#111;line-height:1.2}
.card .s{font-size:21px;color:#8a8a8e;margin-top:3px}
.card .get{margin-top:10px;display:inline-block;background:#e9eefb;color:#0a66ff;font-weight:700;font-size:20px;padding:7px 22px;border-radius:999px}`;
export const page = body => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`;

const plus = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#3d3d3a" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
const sliders = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#3d3d3a" stroke-width="1.8" stroke-linecap="round"><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2.2"/><circle cx="9" cy="16" r="2.2"/></svg>`;
const clock = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#3d3d3a" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 2"/></svg>`;
const chev = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5e5d59" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;
const arrow = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>`;
// prompt typed into a Claude chat box
export const box = t => `<div class="cb"><div class="tx">${t}</div>
 <div class="bar"><div class="bl"><div class="btn">${plus}</div><div class="btn">${sliders}</div><div class="btn">${clock}</div></div>
 <div class="br"><div class="model">Fable 5.2 ${chev}</div><div class="send">${arrow}</div></div></div></div>`;
// neutral "try this" box for prompts meant for other tools
export const tryBox = t => `<div class="gb"><div class="lb">try this</div><div class="tx">${t}</div></div>`;

export async function render(A, OUT, slides) {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const b = await puppeteer.launch({ args: [...chromium.args, '--allow-file-access-from-files'], executablePath: await chromium.executablePath(), headless: true });
  const pg = await b.newPage();
  await pg.setViewport({ width: W, height: H });
  for (const [k, html] of slides) {
    if (only && !only.includes(k)) continue;
    const tmp = `${A}/_${k}.html`;
    fs.writeFileSync(tmp, html);
    await pg.goto('file://' + tmp, { waitUntil: 'networkidle0' });
    await pg.evaluate(() => document.fonts.ready);
    const r = await pg.evaluate(() => { const e = document.querySelector('.wrap'); const q = e.getBoundingClientRect(); return [Math.round(q.top), Math.round(q.bottom), Math.round(q.right)]; });
    await pg.screenshot({ path: `${OUT}/${k}.png` });
    fs.unlinkSync(tmp);
    console.log('wrote', k, 'top/bottom/right', r.join('/'));
  }
  await b.close();
}
