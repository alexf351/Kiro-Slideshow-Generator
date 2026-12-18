// Maya Fri Dec 18: "how to unrot your brain before 2027" (classic white background box, same layout as the Dec 12 likable deck, less text). Cover: Natalie Portman, Gage Skidmore, CC BY-SA 2.0.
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
const cover = (title, sub, credit) => `<h1 style="top:224px;font-size:68px;line-height:96px">${title}</h1>
 <div style="left:60px;top:521px;width:961px;height:657px;background:#e8e8e8;padding:8px"><img src="${f('cover.png')}" style="width:945px;height:641px"></div>
 <p style="left:0;width:1080px;top:1191px;font-size:24px;line-height:30px;text-align:center">${sub}</p><p style="left:60px;top:1236px;width:961px;font-size:15px;line-height:20px;color:#999;text-align:right">${credit}</p>`;
const s = (title, why, img, tip, left=false) => `<div class="flow"><h1>${title}</h1>
 <div class="why">${left ? img : ''}<div class="t"><p class="lab">why</p><p>${why}</p></div>${left ? '' : img}</div>
 <div class="try"><p class="lab">try this</p><p>${tip}</p></div></div>`;
const row = (h, d) => `<div class="r"><p class="h">${h}</p><p class="d">${d}</p></div>`;
const tl = (title, rows) => `<div class="flow"><h1>${title}</h1><div class="tl">${rows.join('')}</div></div>`;

const slides = {
  'slide-01': cover('how to <u>unrot</u> your brain<br>before 2027', '(science-backed)', 'photo: Gage Skidmore, CC BY-SA 2.0'),
  'slide-02': s('read on <u>paper</u> again', 'in a review of 54 studies, people understood long reads better on paper than on a screen', pic('reading-0010.jpg', 0, '50% 45%'), '10 pages before bed. phone in the other room'),
  'slide-03': s('walk with <u>no</u> headphones', 'in a Stanford study, people came up with way more ideas while walking than sitting', pic('lifestyle-0016.jpg', 0, '50% 50%'), 'one 10 min walk a day. no podcast, no music', true),
  'slide-04': s('learn something <u>new</u> every day', 'in one study, adults who spent 3 months learning a hard new skill got a sharper memory', pic('iro-learn-map.png', 24, '50% 0%'), 'i learn a new skill 5 min a day (apps like Iro). learn, then scroll'),
  'slide-05': s('let yourself be <u>bored</u>', 'people who did a boring task first came up with more creative ideas after', pic('fashion-0026.jpg', 0, '50% 40%'), 'next time you wait in line, leave your phone in your pocket', true),
  'slide-06': s('write things down by <u>hand</u>', 'brain scans show handwriting lights up more of the brain than typing', pic('journaling-0002.jpg', 0, '50% 40%'), 'one page of notes a day. pen and paper'),
  'slide-07': tl('how to unrot your brain', [
    row('1', 'read on paper again'),
    row('2', 'walk with no headphones'),
    row('3', 'learn something new every day'),
    row('4', 'let yourself be bored'),
    row('5', 'write things down by hand')]),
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
