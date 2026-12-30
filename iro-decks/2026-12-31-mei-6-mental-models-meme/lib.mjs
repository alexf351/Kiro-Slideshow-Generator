// Run: RF_MODULES=<package.json next to node_modules> node build.mjs (needs @sparticuz/chromium@131, puppeteer-core@23, @fontsource/instrument-sans). Renders at 2x; downscale to 1080x1440.
import fs from 'fs';import path from 'path';import {createRequire} from 'module';
const req=createRequire(process.env.RF_MODULES||'/tmp/rf/package.json');
const chromium=req('@sparticuz/chromium'),pp=req('puppeteer-core');
const F=w=>'data:font/woff2;base64,'+fs.readFileSync(path.dirname(req.resolve('@fontsource/instrument-sans/package.json'))+`/files/instrument-sans-latin-${w}-normal.woff2`).toString('base64');
let D='.';export const use=d=>{D=d};
export const src=n=>{const f=`${D}/img/${n}`;return `data:image/${/jpg$/.test(n)?'jpeg':'png'};base64,`+fs.readFileSync(f).toString('base64')};
const css=`${[400,500,600].map(w=>`@font-face{font-family:IS;font-weight:${w};src:url(${F(w)})}`).join('')}
*{margin:0;box-sizing:border-box}body{background:#fff;color:#111;position:relative;overflow:hidden;font-family:IS;letter-spacing:-.015em}
.t{position:absolute;left:0;right:0;text-align:center;text-wrap:balance}img,.i{position:absolute}.i{background-size:cover;background-position:center}
.c{position:absolute;left:0;right:0;text-align:center;font-size:19px;color:#a3a3a3;letter-spacing:0}`;
// photo tile: x,y,w,h, file, css background-position
export const tile=(x,y,w,h,n,pos='center',ex='')=>`<div class="i" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background-image:url(${src(n)});background-position:${pos};${ex}"></div>`;
export const cut=(x,y,w,n,ex='')=>`<img src="${src(n)}" style="left:${x}px;top:${y}px;width:${w}px;${ex}">`;
export const row=(a)=>a.map(([n,p],i)=>tile(90+i*310,90,280,280,n,p==='fit'?'center':p,p==='fit'?'background-size:contain;background-repeat:no-repeat':'')).join('');
export const foot=(n,h,ex='')=>`<img src="${src(n)}" style="bottom:0;left:50%;height:${h}px;transform:translateX(-50%) ${ex}">`;
export const cover=(tiles,hook,sub,n,h,size=74,ex='')=>row(tiles)+`<div class="t" style="top:430px;padding:0 90px;font-size:${size}px;line-height:1.12;font-weight:500">${hook}</div><div class="t sub" style="top:0;font-size:38px;color:#555">${sub}</div>`+foot(n,h,ex);
export async function render(dir,slides,W=1080,H=1440){
 const b=await pp.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:'shell'});
 const pg=await b.newPage();await pg.setViewport({width:W,height:H,deviceScaleFactor:2});
 for(const [n,html] of slides){await pg.setContent(`<style>${css}body{width:${W}px;height:${H}px}</style>${html}`);await pg.evaluate(()=>document.fonts.ready);
  await pg.evaluate(()=>{const s=document.querySelector('.sub');if(s){const p=s.previousElementSibling.getBoundingClientRect();s.style.top=p.bottom+26+'px'}});
  const bad=await pg.evaluate((W)=>[...document.querySelectorAll('.t')].filter(q=>{const r=document.createRange();r.selectNodeContents(q);const x=r.getBoundingClientRect();return x.right>W-50||x.left<50||x.bottom>1240}).map(q=>q.innerText),W);if(bad.length)console.log('CHECK',n,bad);
  await pg.screenshot({path:`${dir}/${n}.png`});}
 await b.close();}
