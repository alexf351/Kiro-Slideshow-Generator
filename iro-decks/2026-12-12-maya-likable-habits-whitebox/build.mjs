// Maya Sat Dec 12: "10/10 habits of people who are effortlessly likable" (classic white background box, same look as the Dec 3 decks, less text).
// Usage: NODE_PATH=<dir with @sparticuz/chromium@131 + puppeteer-core@23>/node_modules node build.mjs   (1080x1440, 3:4)
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'x.js') : import.meta.url);
const chromium = require('@sparticuz/chromium'); const puppeteer = require('puppeteer-core');
const ROOT = path.dirname(fileURLToPath(import.meta.url)); const A = `${ROOT}/assets`;
const f = p => `file://${A}/${p}`; const W = 1080, H = 1440;
const css = `@font-face{font-family:Arimo;src:url('${f('LiberationSans-Regular.ttf')}')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#fff;color:#000;font-family:Arimo,Arial,'Liberation Sans',sans-serif;-webkit-font-smoothing:antialiased}
.wrap{position:absolute;left:0;top:0;width:${W}px;height:${H}px}
.wrap>*{position:absolute}
h1{left:64px;top:217px;width:953px;font-size:59.5px;font-weight:400;line-height:71px;letter-spacing:-.2px}
p{font-size:42px;font-weight:400;line-height:49px}
u{text-decoration:underline;text-decoration-thickness:.075em;text-underline-offset:.26em}
img{display:block;object-fit:cover}
.flow{left:64px;top:217px;width:953px}
.flow>h1{position:static;width:953px}
.why{margin-top:44px;width:953px;display:flex;gap:40px;align-items:flex-start}
.why .t{width:449px}
.lab{font-size:30px;line-height:36px;letter-spacing:1.5px;text-transform:uppercase;color:#666;margin-bottom:14px}
.try{margin-top:44px;width:953px;border-top:2px solid #000;padding-top:26px}
.tl{margin-top:40px;width:953px}.tl .r{display:flex;gap:28px;padding:19px 0;border-top:2px solid #000}.tl .r:last-child{border-bottom:2px solid #000}
.tl .h{width:120px;flex:none;font-size:38px;line-height:46px}.tl .d{font-size:38px;line-height:46px}`;
const pic = (src, r=0, pos='50% 50%') => `<img src="${f(src)}" style="width:464px;height:556px;object-position:${pos};border-radius:${r}px">`;
const cover = (title, sub, credit) => `<h1 style="top:234px;font-size:68px;line-height:79px">${title}</h1>
 <div style="left:60px;top:521px;width:961px;height:657px;background:#e8e8e8;padding:8px"><img src="${f('cover.png')}" style="width:945px;height:641px"></div>
 <p style="left:0;width:1080px;top:1191px;font-size:24px;line-height:30px;text-align:center">${sub}</p><p style="left:60px;top:1236px;width:961px;font-size:15px;line-height:20px;color:#999;text-align:right">${credit}</p>`;
const s = (title, why, img, tip, left=false) => `<div class="flow"><h1>${title}</h1>
 <div class="why">${left ? img : ''}<div class="t"><p class="lab">why</p><p>${why}</p></div>${left ? '' : img}</div>
 <div class="try"><p class="lab">try this</p><p>${tip}</p></div></div>`;
const row = (h, d) => `<div class="r"><p class="h">${h}</p><p class="d">${d}</p></div>`;
const tl = (title, rows) => `<div class="flow"><h1>${title}</h1><div class="tl">${rows.join('')}</div></div>`;

const slides = {
  'slide-01': cover('10/10 habits of people who are <u>effortlessly likable</u>', '(science-backed)', 'photo: Elyot Boudart, CC BY-SA 4.0'),
  'slide-02': s('they assume people <u>like</u> them', 'after a first chat, people like you more than you think. it’s called the liking gap', pic('female-selfies-0014.jpg', 0, '50% 30%'), 'walk in like they’re already glad you came'),
  'slide-03': s('they say the compliment <u>out loud</u>', 'we think compliments come off awkward. the person hearing one feels way better than we guess', pic('female-selfies-0011.jpg', 0, '50% 35%'), 'if you think it, say it. today', true),
  'slide-04': s('they’re always <u>learning</u> something', 'curious people make strangers feel closer to them, even in a first conversation', pic('iro-learn-map.png', 24, '50% 0%'), 'i learn a new skill 5 min a day (apps like Iro). it always gives me something to talk about'),
  'slide-05': s('they laugh at their own <u>mistakes</u>', 'in a classic study, a capable person who spilled coffee was liked more after the spill', pic('female-selfies-0015.jpg', 0, '50% 40%'), 'next time you mess up, laugh first', true),
  'slide-06': s('they keep showing <u>up</u>', 'the more often people see your face, the more they like it, even if you never talk', pic('reading-0004.jpg', 0, '50% 40%'), 'be a regular somewhere. same café, same class, same time'),
  'slide-07': tl('how to be effortlessly likable', [
    row('1', 'assume people like you'),
    row('2', 'say the compliment out loud'),
    row('3', 'always be learning something'),
    row('4', 'laugh at your own mistakes'),
    row('5', 'keep showing up')]),
};
const browser = await puppeteer.launch({args:[...chromium.args,'--allow-file-access-from-files'], executablePath: await chromium.executablePath(), headless:true});
const page = await browser.newPage(); await page.setViewport({width:W,height:H,deviceScaleFactor:1});
for (const [k, body] of Object.entries(slides)) {
  const tmp = `${A}/_${k}.html`;
  fs.writeFileSync(tmp, `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="wrap">${body}</div></body></html>`);
  await page.goto(`file://${tmp}`, {waitUntil:'networkidle0'}); await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => { const r=[...document.querySelectorAll('.wrap *')].map(e=>e.getBoundingClientRect()); return [Math.max(...r.map(x=>x.bottom)), Math.max(...r.map(x=>x.right))]; });
  console.log(k, 'bottom', Math.round(m[0]), 'right', Math.round(m[1]));
  await page.screenshot({path:`${ROOT}/${k}.png`}); fs.unlinkSync(tmp);
}
await browser.close();
