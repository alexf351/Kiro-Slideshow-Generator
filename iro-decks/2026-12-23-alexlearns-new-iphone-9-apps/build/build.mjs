// alexlearns "new iPhone for Christmas? 9 apps to get first" for Wed Dec 23 (copied from the Dec 22 part 13 build; the cover text, the orange tile and the app set differ). Iro 4.0 assets only: icon-iro.png = purple penguin, iro-learn-map.png = iro-assets/iro-4.0/raw/en/01-learn-map.png. Gold grid cover, 1080x1350.
// Usage: node build.mjs <deck: a|b|c> <out dir>   (ONLY=slide-03 renders one)
// Assets: this folder (font, Iro, covers) + ../capture (icon-*.png, screen-*.png)
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = process.env.DECK_DIR || path.dirname(fileURLToPath(import.meta.url));
const cap = path.join(here, '..', 'capture');
const deck = process.argv[2];
const out = process.argv[3];
fs.mkdirSync(out, { recursive: true });
const find = (f) => [path.join(here, f), path.join(cap, f)].find(p => fs.existsSync(p));
const A = (f) => { const p = find(f); if (!p) throw new Error('missing ' + f); return 'data:' + (f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.jpg') ? 'image/jpeg' : 'image/png') + ';base64,' + fs.readFileSync(p).toString('base64'); };
const CFG = JSON.parse(fs.readFileSync(path.join(here, 'decks.json'), 'utf8'));

const W = 1080, H = 1350;
const cfg = CFG[deck];
const apps = cfg.apps; // {key,name,desc,pill?,bg?,pos?,top?}
const N = apps.length;

const css = `
@font-face{font-family:DM;src:url(${A('dmsans.woff2')}) format('woff2');font-weight:100 1000;}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
.stage{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#F1F2EC;font-family:DM}
.pill{position:absolute;height:50px;padding:0 19px;border:2px solid #D9D9D3;border-radius:25px;font-size:26px;font-weight:400;color:#3C3C3A;line-height:46px;letter-spacing:.01em;white-space:nowrap}
.ic{position:absolute;width:140px;height:140px;border-radius:32px;overflow:hidden;box-shadow:0 10px 22px rgba(0,0,0,.10)}
.ic img{position:absolute;left:-4px;top:-4px;width:148px;height:148px;display:block}
.name{position:absolute;font-size:66px;font-weight:700;letter-spacing:-.03em;color:#131313;line-height:1;white-space:nowrap}
.desc{position:absolute;font-size:34px;font-weight:400;color:#56565A;line-height:45px;letter-spacing:-.003em;white-space:nowrap}
.cphone{position:absolute;width:430px;height:920px;border-radius:70px;background:#121214;border:3px solid #D5D3DB;box-shadow:0 40px 60px rgba(0,0,0,.13),0 10px 20px rgba(0,0,0,.06);padding:12px}
.cphone .scr{width:100%;height:100%;border-radius:56px;overflow:hidden;background:#0B2325;position:relative}
.cphone .scr img{width:100%;display:block}
.cphone .scr img.fit{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover}
.cov{position:absolute;font-family:DM;color:#fff;white-space:nowrap}
`;

function appSlide(i) {
  if (cfg.coverType === 'wrapped') return wrappedSlide(i);
  const app = apps[i];
  const textLeft = i % 2 === 0;
  const tx = textLeft ? 85 : 540;
  const scr = `<div class="scr" style="background:${app.bg || '#111'}">${app.fit === 'width' ? `<img style="margin-top:${app.mt || 0}px" src="${A(app.src || ('screen-' + app.key + '.png'))}"><div style="position:absolute;left:0;right:0;top:${app.fadeTop || 680}px;height:140px;background:linear-gradient(rgba(0,0,0,0),${app.bg})"></div>` : `<img class="fit" style="${app.contain ? 'object-fit:contain;' : ''}object-position:${app.pos || '50% 0%'}" src="${A(app.src || ('screen-' + app.key + '.png'))}">`}</div>`;
  const pill = cfg.pillStyle === 'award'
    ? `<div class="pill" style="left:${tx}px;top:420px;border-color:#C9A24A;color:#6E5112;background:#F3E6C4;font-weight:600">${app.pill}</div>`
    : cfg.pillStyle === 'goal'
    ? `<div class="pill" style="left:${tx}px;top:420px;border-color:#F28A2E;color:#B5571A;background:#FBE9DA;font-weight:600">${app.pill}</div>`
    : `<div class="pill" style="left:${tx}px;top:420px">${String(i + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}</div>`;
  return `<div class="stage">
    <div class="cphone" style="left:${textLeft ? 560 : 60}px;top:214px">${scr}</div>
    ${pill}
    <div class="ic" style="left:${tx}px;top:500px"><img src="${A('icon-' + app.key + '.png')}"></div>
    <div class="name" style="left:${tx - 3}px;top:675px">${app.name}</div>
    <div class="desc" style="left:${tx}px;top:752px">${app.desc}</div>
  </div>`;
}

function gridCover() {
  // part-style graphic cover; Iro stays off this cover (not every cover gets Iro)
  const order = apps.map(a => a.key).filter(k => k !== 'iro');
  order.splice(4, 0, '__p');
  let icons = '';
  order.forEach((k, i) => {
    const c = i % 3, r = Math.floor(i / 3);
    const pos = `left:${48 + c * 172}px;top:${410 + r * 172}px;width:142px;height:142px;border-radius:33px;box-shadow:0 6px 14px rgba(0,0,0,.35)`;
    if (k === '__p') { icons += `<div class="ic" style="${pos};background:#F28A2E;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;font-family:DM;font-weight:800;line-height:.9"><div style="font-size:78px;letter-spacing:-.04em">${cfg.tile[1]}</div><div style="font-size:30px;letter-spacing:.02em">${cfg.tile[0]}</div></div>`; return; }
    icons += `<div class="ic" style="${pos};outline:2px solid rgba(255,255,255,.16);outline-offset:-2px"><img src="${A('icon-' + k + '.png')}" style="left:-4px;top:-4px;width:150px;height:150px"></div>`;
  });
  return `<div class="stage" style="background:radial-gradient(ellipse 75% 60% at 38% 28%, #E4D3B1 0%, #D9C29A 55%, #CBB28A 100%)">
    <div style="position:absolute;left:600px;top:-335px;width:640px;height:1180px;transform:rotate(10deg);transform-origin:50% 50%;border-radius:100px;background:#2A2A30;padding:7px;box-shadow:-10px 50px 70px rgba(70,45,10,.35),0 15px 25px rgba(70,45,10,.2)">
      <div style="position:relative;width:100%;height:100%;border-radius:94px;background:#C8C5D2;padding:4px">
        <div style="position:relative;width:100%;height:100%;border-radius:90px;background:linear-gradient(160deg,#28282D 0%,#1D1D21 55%,#18181B 100%);overflow:hidden">${icons}</div>
      </div>
    </div>
    <div class="name" style="left:68px;top:858px;font-size:122px;font-weight:800;letter-spacing:-.045em;line-height:.93;color:#121212">${cfg.title}</div>
    <div style="position:absolute;left:76px;top:1086px;font-family:DM;font-size:52px;font-weight:500;letter-spacing:-.02em;color:#3A3226;letter-spacing:.005em">${cfg.sub}</div>
    <div style="position:absolute;left:80px;top:1160px;font-family:DM;font-size:25px;font-weight:400;color:#7F7058">@alexlearns.ai</div>
  </div>`;
}

function photoCover() {
  const c = cfg.cover; // {img,l1,l2,top,grad:'top'|'bottom',pos}
  const grad = c.grad === 'top'
    ? `<div style="position:absolute;left:0;right:0;top:0;height:620px;background:linear-gradient(rgba(0,0,0,.62),rgba(0,0,0,.35) 55%,rgba(0,0,0,0))"></div>`
    : `<div style="position:absolute;left:0;right:0;bottom:0;height:660px;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.55) 55%,rgba(0,0,0,.72))"></div>`;
  return `<div class="stage" style="background:#111">
    <img src="${A(c.img)}" style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;object-fit:cover;object-position:${c.pos || '50% 50%'}">
    ${grad}
    <div class="cov" style="left:80px;top:${c.top}px;font-size:${c.size || 132}px;font-weight:800;letter-spacing:-.045em;line-height:.9;text-shadow:0 4px 24px rgba(0,0,0,.35)">${c.l1}</div>
    <div class="cov" style="left:84px;top:${c.top + (c.size || 132) - 8}px;font-size:58px;font-weight:600;letter-spacing:-.02em;line-height:1.05;text-shadow:0 3px 16px rgba(0,0,0,.4)">${c.l2}</div>
    <div class="cov" style="left:86px;top:${c.top + (c.size || 132) + 72}px;font-size:25px;font-weight:400;color:rgba(255,255,255,.8)">@alexlearns.ai</div>
  </div>`;
}


function ageCover() {
  const shown = apps.filter(a => a.key !== 'iro');
  const row = shown.map((a, i) => `<div class="ic" style="left:${85 + i * 186}px;top:925px;width:150px;height:150px;border-radius:34px;box-shadow:0 8px 18px rgba(0,0,0,.45)"><img src="${A('icon-' + a.key + '.png')}" style="left:-4px;top:-4px;width:158px;height:158px"></div>`).join('');
  return `<div class="stage" style="background:#141416">
    <div style="position:absolute;left:85px;top:300px;font-size:40px;font-weight:600;color:#F28A2E;letter-spacing:-.005em">${cfg.kicker}</div>
    <div class="cov" style="left:78px;top:365px;font-size:128px;font-weight:800;letter-spacing:-.05em;line-height:.9">${cfg.title}</div>
    <div class="cov" style="left:85px;top:640px;font-size:38px;font-weight:400;color:rgba(255,255,255,.72);line-height:1.3">${cfg.sub}</div>
    ${row}
    <div class="cov" style="left:86px;top:1120px;font-size:25px;color:rgba(255,255,255,.5)">@alexlearns.ai</div>
  </div>`;
}

function awardsCover() {
  const c = cfg.cover; // {img,pos}
  return `<div class="stage" style="background:#111">
    <img src="${A(c.img)}" style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;object-fit:cover;object-position:${c.pos || '50% 50%'}">
    ${c.grad === 'bottom' ? '<div style="position:absolute;left:0;right:0;bottom:0;height:720px;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.6) 45%,rgba(0,0,0,.78))"></div>' : '<div style="position:absolute;left:0;right:0;top:0;height:700px;background:linear-gradient(rgba(0,0,0,.66),rgba(0,0,0,.38) 58%,rgba(0,0,0,0))"></div>'}
    <div class="cov" style="left:84px;top:${c.top}px;font-size:40px;font-weight:700;color:#F1C866;letter-spacing:.14em;text-shadow:0 3px 14px rgba(0,0,0,.45)">${c.kicker}</div>
    <div class="cov" style="left:78px;top:${c.top + 58}px;font-size:${c.size || 140}px;font-weight:800;letter-spacing:-.045em;line-height:.9;text-shadow:0 4px 24px rgba(0,0,0,.35)">${c.l1}</div>
    <div class="cov" style="left:84px;top:${c.top + 58 + (c.size || 140) * 1.8 + 6}px;font-size:40px;font-weight:500;color:rgba(255,255,255,.9);text-shadow:0 3px 16px rgba(0,0,0,.4)">${c.l2}</div>
    <div class="cov" style="left:86px;top:${c.top + 58 + (c.size || 140) * 1.8 + 66}px;font-size:25px;font-weight:400;color:rgba(255,255,255,.8)">@alexlearns.ai</div>
  </div>`;
}

function phoneScr(app) {
  const of = app.contain ? 'object-fit:contain;' : '';
  return `<div class="scr" style="background:${app.bg || '#111'}"><img class="fit" style="${of}object-position:${app.pos || '50% 0%'}" src="${A(app.src || ('screen-' + app.key + '.png'))}"></div>`;
}

function wrappedSlide(i) {
  const app = apps[i];
  const textLeft = i % 2 === 0;
  const tx = textLeft ? 80 : 545;
  const ink = app.dark ? '#FFFFFF' : '#111111';
  const sub = app.dark ? 'rgba(255,255,255,.82)' : 'rgba(17,17,17,.72)';
  return `<div class="stage" style="background:${app.color}">
    <div style="position:absolute;${textLeft ? 'left:420px' : 'left:-260px'};top:120px;width:920px;height:920px;border-radius:50%;background:rgba(${app.dark ? '255,255,255,.08' : '255,255,255,.22'})"></div>
    <div class="cphone" style="left:${textLeft ? 570 : 55}px;top:214px">${phoneScr(app)}</div>
    <div class="cov" style="left:${tx}px;top:300px;font-size:24px;font-weight:700;letter-spacing:.16em;color:${sub}">MY IPHONE WRAPPED &middot; ${String(i + 1).padStart(2, '0')}</div>
    <div class="cov wcat" style="left:${tx - 3}px;top:345px;width:455px;white-space:normal;font-size:72px;font-weight:800;letter-spacing:-.045em;line-height:.95;color:${ink}">${app.cat}</div>
    <div class="ic" style="left:${tx}px;top:600px;width:130px;height:130px;border-radius:30px"><img src="${A('icon-' + app.key + '.png')}" style="width:138px;height:138px"></div>
    <div class="cov" style="left:${tx - 2}px;top:752px;font-size:56px;font-weight:700;letter-spacing:-.03em;line-height:1;color:${ink}">${app.name}</div>
    <div class="cov" style="left:${tx}px;top:822px;font-size:32px;font-weight:500;line-height:42px;color:${sub}">${app.desc}</div>
  </div>`;
}

function wrappedCover() {
  const shown = apps.filter(a => a.key !== 'iro');
  const spots = [[790, 230, -10, '#FF4FA3'], [870, 480, 8, '#C6F432'], [640, 600, 6, '#3DB8FF'], [830, 760, -7, '#FF7A1A'], [660, 900, -4, '#FFD60A']];
  const st = shown.map((a, i) => { const [x, y, r, c] = spots[i]; return `<div style="position:absolute;left:${x}px;top:${y}px;width:190px;height:190px;border-radius:46px;background:${c};transform:rotate(${r}deg);box-shadow:0 14px 30px rgba(20,0,60,.35);padding:14px"><div class="ic" style="position:relative;left:0;top:0;width:162px;height:162px;border-radius:38px;box-shadow:none"><img src="${A('icon-' + a.key + '.png')}" style="width:170px;height:170px"></div></div>`; }).join('');
  return `<div class="stage" style="background:#7B3FF2">
    <div style="position:absolute;left:-180px;top:880px;width:640px;height:640px;border-radius:50%;background:#FF4FA3"></div>
    <div style="position:absolute;left:560px;top:120px;width:600px;height:1100px;border-radius:300px;background:rgba(255,255,255,.10);transform:rotate(12deg)"></div>
    ${st}
    <div class="cov" style="left:82px;top:300px;font-size:44px;font-weight:800;letter-spacing:.12em;color:#C6F432">${cfg.kicker}</div>
    <div class="cov" style="left:74px;top:362px;font-size:132px;font-weight:800;letter-spacing:-.05em;line-height:.9">${cfg.title}</div>
    <div class="cov" style="left:82px;top:620px;font-size:42px;font-weight:600;line-height:1.15;color:rgba(255,255,255,.9)">${cfg.sub}</div>
    <div class="cov" style="left:84px;top:760px;font-size:25px;color:rgba(255,255,255,.7)">@alexlearns.ai</div>
  </div>`;
}

const slides = [cfg.coverType === 'wrapped' ? wrappedCover : cfg.coverType === 'awards' ? awardsCover : cfg.coverType === 'age' ? ageCover : cfg.cover ? photoCover : gridCover, ...apps.map((_, i) => () => appSlide(i))];

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true, defaultViewport: { width: W, height: H } });
const page = await browser.newPage();
for (let i = 0; i < slides.length; i++) {
  const name = `slide-${String(i + 1).padStart(2, '0')}`;
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  await page.setContent(`<html><head><style>${css}</style></head><body>${slides[i]()}</body></html>`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { document.querySelectorAll('.stage > .name').forEach(el => { if (el.style.fontSize) return; let f = 66; while (el.scrollWidth > 395 && f > 40) { f -= 2; el.style.fontSize = f + 'px'; } }); document.querySelectorAll('.stage > .pill').forEach(el => { let f = 26; while (el.offsetWidth > 440 && f > 18) { f -= 1; el.style.fontSize = f + 'px'; } }); });
  await page.screenshot({ path: path.join(out, name + '.png') });
  console.log(name);
}
await browser.close();
