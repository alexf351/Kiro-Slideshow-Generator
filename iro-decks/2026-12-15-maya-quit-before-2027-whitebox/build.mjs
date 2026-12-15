// Maya Tue Dec 15: "5 habits to quit before 2027" (classic white background box, Taylor Swift cover, no Iro). Copied from the Dec 14 holidays deck; new slides only.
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
  'slide-01': cover('5 habits to <u>quit</u> before 2027', '(science-backed)', 'photo: iHeartRadioCA, CC BY 3.0'),
  'slide-02': s('quit <u>multitasking</u>', 'heavy media multitaskers did worse at tuning out distractions in a Stanford study', pic('study-0009.jpg', 0, '50% 50%'), 'one tab, one task, 25 minutes'),
  'slide-03': s('quit <u>sleeping in</u> till noon on weekends', 'shifting your sleep every weekend hits your body clock like jet lag. researchers call it "social jet lag"', pic('self-care-0020.jpg', 0, '50% 40%'), 'wake up within an hour of your weekday time', true),
  'slide-04': s('quit <u>venting</u> to calm down', 'in one study, people who vented their anger came out angrier, not calmer', pic('lifestyle-0021.jpg', 0, '50% 50%'), 'walk it off first, then talk it through'),
  'slide-05': s('quit keeping your phone <u>on the desk</u>', 'people did worse on focus tests with their phone on the desk, even face down and silent', pic('study-0010.jpg', 0, '50% 50%'), 'put it in another room while you work', true),
  'slide-06': s('quit going to bed with your to-do list <u>in your head</u>', 'people who wrote tomorrow\'s to-do list before bed fell asleep faster', pic('journaling-0005.jpg', 0, '50% 50%'), '5 minutes, one page, then lights off'),
  'slide-07': tl('what to do instead in 2027', [
    row('1', 'one task at a time'),
    row('2', 'same wake-up time, even on weekends'),
    row('3', 'walk first, talk later'),
    row('4', 'phone in another room'),
    row('5', 'write tomorrow down before bed')]),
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
