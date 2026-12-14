// Maya Mon Dec 14: "5 habits of people who actually enjoy the holidays" (classic white background box, Zendaya cover). Copied from the Dec 12 likable deck; new slides only.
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
  'slide-01': cover('5 habits of people who actually <u>enjoy</u> the holidays', '(science-backed)', 'photo: PhilipRomano, CC BY-SA 4.0'),
  'slide-02': s('they spend on <u>experiences</u>, not stuff', 'people stay happier about things they did than things they bought', pic('lifestyle-0001.jpg', 0, '50% 50%'), 'book the skating, the show, the day trip'),
  'slide-03': s('they <u>give</u> more than they get', 'in one study, spending on other people made people happier than spending on themselves', pic('self-care-0018.jpg', 0, '50% 50%'), 'small counts. a coffee, a note, an hour of help', true),
  'slide-04': s('they write a <u>thank-you</u> letter', 'writing and delivering one thank-you letter left people happier for about a month', pic('journaling-0011.jpg', 0, '50% 50%'), 'pick one person who helped you this year. tell them why'),
  'slide-05': s('their phone stays <u>off</u> the table', 'people enjoyed a meal with friends less when phones were out', pic('female-aesthetics-0003.jpg', 0, '50% 45%'), 'phones in a basket until dessert', true),
  'slide-06': s('they get <u>outside</u> every day', 'about two hours a week in nature was linked to better wellbeing', pic('lifestyle-0015.jpg', 0, '50% 50%'), 'a cold walk after the big meal counts'),
  'slide-07': tl('how to actually enjoy the holidays', [
    row('1', 'spend on experiences, not stuff'),
    row('2', 'give more than you get'),
    row('3', 'write one thank-you letter'),
    row('4', 'keep phones off the table'),
    row('5', 'get outside every day')]),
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
