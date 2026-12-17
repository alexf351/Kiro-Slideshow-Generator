// alexlearns "build this iPhone home screen for 2027" for Thu Dec 17. Same layout, fonts and build script as part 1
// (iro-decks/2026-12-12-alexlearns-home-screen-test) and part 2 (iro-decks/2026-12-14-alexlearns-home-screen-p2);
// only the apps, the widget and the cover text changed (no part pill: new year angle).
// Slide 1 = the whole home screen + hook; slides 2-6 = the same screen with one app lit up and the rest dimmed,
// plus that app's job; slide 7 = "rate it 1-10" comment prompt. Iro (4.0 purple penguin icon) is slide 4.
// Icons: App Store header icons (capture/icon-*.png; Strava, Speak, Rocket Money, Structured captured Dec 17,
// fillers reused from earlier alexlearns decks). App descriptions only from the App Store listings (capture/lookup.md).
// Usage (ESM needs the packages next to the script): copy to a folder with @sparticuz/chromium + puppeteer-core, then
//   DECK_DIR=<this build folder> node build.mjs <out dir>
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = process.env.DECK_DIR || path.dirname(fileURLToPath(import.meta.url));
const cap = path.join(here, '..', 'capture');
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const find = (f) => [path.join(here, f), path.join(cap, f)].find(p => fs.existsSync(p));
const A = (f) => { const p = find(f); if (!p) throw new Error('missing ' + f); return 'data:' + (f.endsWith('.woff2') ? 'font/woff2' : 'image/png') + ';base64,' + fs.readFileSync(p).toString('base64'); };

const W = 1080, H = 1350;

// home screen: 4x4 grid + dock. Highlighted apps are marked with job/desc.
const GRID = [
  ['strava', 'Strava'], ['libby', 'Libby'], ['speak', 'Speak'], ['kinnu', 'Kinnu'],
  ['ted', 'TED'], ['alltrails', 'AllTrails'], ['flighty', 'Flighty'], ['iro', 'Iro AI'],
  ['rocketmoney', 'Rocket Money'], ['brilliant', 'Brilliant'], ['structured', 'Structured'], ['sleepcycle', 'Sleep Cycle'],
  ['citymapper', 'Citymapper'], ['wise', 'Wise'], ['dayone', 'Day One'], ['opal', 'Opal'],
];
const DOCK_KEYS = ['claude', 'spotify', 'googlemaps', 'notes'];

const PICKS = [
  { key: 'strava', kicker: 'THE RUNNING APP', name: 'Strava', desc: 'Tracks your runs, rides<br>and hikes, and shares<br>them with friends' },
  { key: 'speak', kicker: 'THE LANGUAGE APP', name: 'Speak', desc: 'Practice real<br>conversations out loud<br>with an AI tutor' },
  { key: 'iro', kicker: 'THE AI SKILLS APP', name: 'Iro AI', desc: 'Get better at ChatGPT<br>and Claude in 5-minute<br>game-style lessons' },
  { key: 'rocketmoney', kicker: 'THE MONEY APP', name: 'Rocket Money', desc: 'Finds the subscriptions<br>you forgot about and<br>helps you cancel them' },
  { key: 'structured', kicker: 'THE PLANNER APP', name: 'Structured', desc: 'Plans your whole day<br>on one visual timeline,<br>block by block' },
];

const css = `
@font-face{font-family:DM;src:url(${A('dmsans.woff2')}) format('woff2');font-weight:100 1000;}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
.stage{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#F1F2EC;font-family:DM;color:#131313}
.phone{position:absolute;left:560px;top:120px;width:470px;height:1010px;border-radius:76px;background:#121214;border:3px solid #D5D3DB;padding:12px;box-shadow:0 40px 60px rgba(0,0,0,.14),0 10px 20px rgba(0,0,0,.06)}
.scr{position:relative;width:100%;height:100%;border-radius:62px;overflow:hidden;background:linear-gradient(170deg,#1B2140 0%,#2B2350 38%,#5A3A63 70%,#B0675A 100%)}
.island{position:absolute;left:50%;top:14px;width:120px;height:34px;margin-left:-60px;border-radius:20px;background:#000}
.sb{position:absolute;top:20px;font-size:19px;font-weight:600;color:#fff}
.app{position:absolute;width:78px;text-align:center}
.ic{position:relative;width:78px;height:78px;border-radius:19px;overflow:hidden;margin:0 auto;background:#222}
.ic img{position:absolute;left:-3px;top:-3px;width:84px;height:84px;display:block}
.lbl{margin-top:7px;font-size:15px;font-weight:500;color:#fff;white-space:nowrap;letter-spacing:-.01em;text-shadow:0 1px 3px rgba(0,0,0,.35);margin-left:-20px;margin-right:-20px}
.dim{opacity:.22;filter:saturate(.4)}
.hi .ic{box-shadow:0 0 0 5px #fff,0 0 34px 10px rgba(255,255,255,.55)}
.dock{position:absolute;left:14px;right:14px;bottom:16px;height:110px;border-radius:38px;background:rgba(255,255,255,.22);backdrop-filter:blur(10px)}
.widget{position:absolute;left:26px;right:26px;top:82px;height:170px;border-radius:30px;background:rgba(255,255,255,.18);color:#fff;padding:22px 26px}
.t{position:absolute;white-space:nowrap}
.pill{position:absolute;height:50px;padding:0 19px;border:2px solid #D9D9D3;border-radius:25px;font-size:26px;color:#3C3C3A;line-height:46px;white-space:nowrap}
`;

function screen(hiKey) {
  const dimAll = hiKey !== undefined && hiKey !== null;
  const colX = [30, 135, 240, 345];
  let apps = '';
  GRID.forEach(([k, label], i) => {
    const c = i % 4, r = Math.floor(i / 4);
    const cls = dimAll ? (k === hiKey ? 'app hi' : 'app dim') : 'app';
    apps += `<div class="${cls}" style="left:${colX[c]}px;top:${282 + r * 128}px"><div class="ic"><img src="${A('icon-' + k + '.png')}"></div><div class="lbl">${label}</div></div>`;
  });
  let dock = '';
  DOCK_KEYS.forEach((k, i) => {
    dock += `<div class="app ${dimAll ? 'dim' : ''}" style="left:${colX[i]}px;top:${bottomDockTop()}px"><div class="ic"><img src="${A('icon-' + k + '.png')}"></div></div>`;
  });
  const wdim = dimAll ? 'opacity:.25' : '';
  return `<div class="phone"><div class="scr">
    <div class="island"></div>
    <div class="sb" style="left:46px">9:41</div>
    <div class="sb" style="right:44px;letter-spacing:2px">&#9679;&#9679;&#9679; &#9646;</div>
    <div class="widget" style="${wdim}">
      <div style="font-size:18px;font-weight:700;letter-spacing:.08em;color:#FFB27A">DAYS TO 2027</div>
      <div style="font-size:64px;font-weight:700;line-height:1;margin-top:4px;letter-spacing:-.03em">15</div>
      <div style="position:absolute;left:220px;top:30px;font-size:19px;font-weight:500;line-height:30px;color:rgba(255,255,255,.92)">today<br>&middot; 1 run<br>&middot; 1 lesson<br>&middot; 1 plan</div>
    </div>
    ${apps}
    <div class="dock"></div>
    ${dock}
    <div style="position:absolute;left:50%;bottom:136px;margin-left:-22px;display:flex;gap:9px"><span style="width:8px;height:8px;border-radius:4px;background:#fff"></span><span style="width:8px;height:8px;border-radius:4px;background:rgba(255,255,255,.45)"></span></div>
  </div></div>`;
}
function bottomDockTop() { return 986 - 16 - 110 + 16; }

function cover() {
  return `<div class="stage">
    ${screen(null)}
    <div class="t" style="left:78px;top:340px;font-size:78px;font-weight:800;letter-spacing:-.05em;line-height:.92">build this<br>iPhone<br>home screen<br>for 2027</div>
    <div class="t" style="left:82px;top:700px;font-size:36px;font-weight:400;color:#4A4A48;line-height:1.3">every app on it<br>has a job</div>
    <div class="t" style="left:82px;top:825px;font-size:25px;color:#7F7F7A">@alexlearns.ai</div>
  </div>`;
}

function pick(i) {
  const p = PICKS[i];
  return `<div class="stage">
    ${screen(p.key)}
    <div class="pill" style="left:80px;top:330px">${String(i + 1).padStart(2, '0')} / ${String(PICKS.length).padStart(2, '0')}</div>
    <div class="t" style="left:82px;top:410px;font-size:26px;font-weight:700;letter-spacing:.12em;color:#B5571A">${p.kicker}</div>
    <div class="t" style="left:80px;top:460px;width:140px;height:140px;border-radius:32px;overflow:hidden;box-shadow:0 10px 22px rgba(0,0,0,.12)"><img src="${A('icon-' + p.key + '.png')}" style="position:absolute;left:-4px;top:-4px;width:148px;height:148px"></div>
    <div class="t nm" style="left:77px;top:630px;font-size:66px;font-weight:700;letter-spacing:-.03em;line-height:1">${p.name}</div>
    <div class="t" style="left:80px;top:712px;font-size:34px;color:#56565A;line-height:45px">${p.desc}</div>
  </div>`;
}

function outro() {
  return `<div class="stage">
    ${screen(null)}
    <div class="t" style="left:78px;top:360px;font-size:92px;font-weight:800;letter-spacing:-.05em;line-height:.92">rate it<br>1&ndash;10</div>
    <div class="t" style="left:82px;top:580px;font-size:36px;color:#4A4A48;line-height:1.3">which app would<br>you add to it?</div>
    <div class="t" style="left:82px;top:700px;font-size:25px;color:#7F7F7A">@alexlearns.ai</div>
  </div>`;
}

const slides = [cover, ...PICKS.map((_, i) => () => pick(i)), outro];
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true, defaultViewport: { width: W, height: H } });
const page = await browser.newPage();
for (let i = 0; i < slides.length; i++) {
  const name = `slide-${String(i + 1).padStart(2, '0')}`;
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  await page.setContent(`<html><head><style>${css}</style></head><body>${slides[i]()}</body></html>`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { document.querySelectorAll('.nm').forEach(el => { let f = 66; while (el.scrollWidth > 440 && f > 40) { f -= 2; el.style.fontSize = f + 'px'; } }); });
  await page.screenshot({ path: path.join(out, name + '.png') });
  console.log(name);
}
await browser.close();
