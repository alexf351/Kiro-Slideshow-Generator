// Run: RF_MODULES=<package.json next to node_modules> node build.mjs (needs @sparticuz/chromium@131, puppeteer-core@23, @fontsource/newsreader, @fontsource/inter). Renders at 2x; downscale to 1080 wide.
import fs from 'fs';import path from 'path';import {createRequire} from 'module';
import {defs,P,K,M} from './art.mjs';
const req=createRequire(process.env.RF_MODULES||'/tmp/rf/package.json');
const chromium=req('@sparticuz/chromium'),pp=req('puppeteer-core');
const F=n=>'data:font/woff2;base64,'+fs.readFileSync(path.dirname(req.resolve('@fontsource/newsreader/package.json'))+'/files/'+n).toString('base64');
const FE=n=>'data:font/woff2;base64,'+fs.readFileSync(path.dirname(req.resolve('@fontsource/inter/package.json'))+'/files/'+n).toString('base64');
const css=`${[300,400,500].flatMap(w=>['normal','italic'].flatMap(st=>[['latin',''],['latin-ext','unicode-range:U+0100-02BA,U+1E00-1E9F;']].map(([s,u])=>`@font-face{font-family:Newsreader;font-weight:${w};font-style:${st};src:url(${F(`newsreader-${s}-${w}-${st}.woff2`)});${u}}`))).join('')}
${[400,500].map(w=>`@font-face{font-family:Inter;font-weight:${w};src:url(${FE(`inter-latin-${w}-normal.woff2`)})}`).join('')}
*{margin:0;box-sizing:border-box}body{background:${P};color:${K};position:relative;overflow:hidden;font-family:Inter}
.h{position:absolute;left:80px;font-family:Newsreader;font-weight:400;letter-spacing:-.02em;line-height:1.06}.b{position:absolute;left:84px;font-size:43px;line-height:1.38;font-weight:400}.h,.b{text-wrap:balance}
svg{position:absolute;overflow:visible}.n{position:absolute;font-family:Newsreader;font-style:italic;color:#B07A12}`;
export const svg=(x,y,w,vw,vh,inner,wob=true)=>`<svg style="left:${x}px;top:${y}px" width="${w}" height="${w*vh/vw}" viewBox="0 0 ${vw} ${vh}"><defs>${defs}</defs><g ${wob?'filter="url(#wob)"':''}>${inner}</g></svg>`;
export async function render(dir,slides,W=1080,H=1440){
 const b=await pp.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:'shell'});
 const pg=await b.newPage();await pg.setViewport({width:W,height:H,deviceScaleFactor:2});
 for(const [n,html] of slides){await pg.setContent(`<style>${css}body{width:${W}px;height:${H}px}</style>${html}`);await pg.evaluate(()=>document.fonts.ready);
  const bad=await pg.evaluate((W)=>[...document.querySelectorAll('.h,.b,.n,.lab')].filter(q=>{const r=document.createRange();r.selectNodeContents(q);const x=r.getBoundingClientRect();return x.right>W-60||x.left<30||x.bottom>1240}).map(q=>q.innerText),W);if(bad.length)console.log('CHECK',n,bad);
  await pg.screenshot({path:`${dir}/${n}.png`});}
 await b.close();}
