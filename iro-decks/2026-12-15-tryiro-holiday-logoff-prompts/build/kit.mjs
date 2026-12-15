// Classic Fastlane look for @tryiro (copied from the Dec 8 deck kit): full-bleed photo, TikTok-native white text boxes only.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire('/tmp/render/index.js');
const chromiumMod = require('@sparticuz/chromium');
const chromium = chromiumMod.default || chromiumMod;
const puppeteer = require('puppeteer-core');
export const A = path.dirname(fileURLToPath(import.meta.url));
export const f = p => `file://${A}/${p}`;

const css = (W, H) => `@font-face{font-family:TT;src:url(${f('fonts/tiktok-600.woff2')}) format('woff2');font-weight:300 900}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000;font-family:TT,Inter,sans-serif;-webkit-font-smoothing:antialiased}
.bg{position:absolute;left:0;top:0;width:${W}px;height:${H}px;object-fit:cover}
.wrap{position:absolute;left:110px;width:820px;text-align:center}
.wrap>div{text-wrap:balance}
.bx{display:inline;background:#fff;color:#000;font-weight:600;padding:5px 22px 7px;border-radius:14px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.ico{width:96px;height:96px;border-radius:22px;display:block;margin:0 auto 26px;box-shadow:0 3px 14px rgba(0,0,0,.4)}`;

export const page = (W, H, bg, body, pos = '50% 50%') => `<!doctype html><html><head><meta charset="utf-8"><style>${css(W, H)}</style></head><body>
<img class="bg" src="${f(bg)}" style="object-position:${pos}">${body}</body></html>`;
export const box = (txt, size, lh = 1.5) => `<div style="font-size:${size}px;line-height:${lh}"><span class="bx">${txt}</span></div>`;
export const cover = (W, H, bg, hook, sub, o = {}) => page(W, H, bg,
  `<div class="wrap" data-c="${o.hy || 0.47}">${box(hook, o.hs || 64, 1.42)}</div>
   <div class="wrap" data-c="${o.sy || 0.69}" style="left:40px;width:960px">${box(sub, o.ss || 40).replace('<div style="','<div style="white-space:nowrap;')}</div>`, o.pos);
export const prompt = (W, H, bg, n, title, text, o = {}) => page(W, H, bg,
  `<div class="wrap" data-c="${o.cy || 0.5}">${box(`${n}. ${title}`, o.ts || 46)}
   <div style="height:${o.gap || 22}px"></div>${box(`"${text}"`, o.ps || 44, 1.43)}</div>`, o.pos);

export async function render(OUT, W, H, slides) {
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
    const r = await pg.evaluate((H) => [...document.querySelectorAll('.wrap[data-c]')].map(e => {
      const h = e.getBoundingClientRect().height; e.style.top = Math.round(H * +e.dataset.c - h / 2) + 'px';
      const q = e.getBoundingClientRect();
      return `${Math.round(q.top)}-${Math.round(q.bottom)}`;
    }), H);
    await pg.screenshot({ path: `${OUT}/${k}.png` });
    fs.unlinkSync(tmp);
    console.log(k, r.join(' | '));
  }
  await b.close();
}
