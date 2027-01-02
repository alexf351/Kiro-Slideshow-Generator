import path from 'path';import fs from 'fs';import {createRequire} from 'module';import {fileURLToPath} from 'url';import {render,use,tile,row,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const req=createRequire(process.env.RF_MODULES||'/tmp/rf/package.json');
const inter='data:font/woff2;base64,'+fs.readFileSync(path.dirname(req.resolve('@fontsource/inter/package.json'))+'/files/inter-latin-500-normal.woff2').toString('base64');
const s=(t,sc,b,n,w,h,pos='center')=>`<div class="t" style="top:88px;padding:0 60px;font-size:${t.length>22?66:76}px;font-weight:500">${t}</div>`+tile((1080-w)/2,225+(560-h)/2,w,h,n,pos)+`<div class="t" style="top:822px;font-size:84px;font-weight:600">${sc}<span style="font-size:42px;font-weight:400;color:#888">/10</span></div><div class="t" style="top:948px;padding:0 100px;font-size:45px;line-height:1.33">${b}</div>`;
// Iro 4.0 Create screen: only the typed line is changed
const W=620,k=W/1290,up=70;
const phone=`<style>@font-face{font-family:IN;font-weight:500;src:url(${inter})}</style><div style="position:absolute;left:${(1080-W)/2-14}px;top:452px;width:${W+28}px;height:1300px;border:14px solid #111;border-radius:78px;overflow:hidden;background:#FBF7F2"><img src="${src('create.png')}" style="left:0;top:${-up}px;width:${W}px"><div style="position:absolute;left:${100*k}px;top:${975*k-up}px;width:${1060*k}px;height:${90*k}px;background:#fff"></div><div style="position:absolute;left:${114*k}px;top:${985*k-up}px;font:500 ${51.6*k}px/${62*k}px IN;letter-spacing:-.01em;color:#1a1a2e;white-space:nowrap">How to make a good Fermi estimate</div></div>`;
await render(d,[
 ['slide-01',row([['hippo.jpg','30% center'],['trinity.jpg','center'],['armor.jpg','50% 0%']])+`<div class="t" style="top:418px;padding:0 70px;font-size:76px;line-height:1.1;font-weight:500">5 niche skills that'll boost your superiority complex</div><div class="t sub" style="top:0;font-size:38px;color:#555">(use them irresponsibly)</div>`+`<img src="${src('king.png')}" style="left:170px;top:728px;width:740px;z-index:-1">`],
 ['slide-02',s('Reading Cyrillic','3.2',"Russian has 33 letters, and you already know a few. you still won't understand a word. nobody has to find out.",'azbuka.jpg',407,560)],
 ['slide-03',s('Taking words apart','4.6',"a lot of big words are small Greek and Latin ones glued together. hippos is horse, potamos is river. a hippopotamus is a river horse.",'hippo.jpg',818,560)],
 ['slide-04',s('Weekday math','5.9',"4/4, 6/6, 8/8, 10/10 and 12/12 always land on the same weekday. in 2027, that's sunday. now count from there.",'berry.jpg',607,560)],
 ['slide-05',s('Estimating anything','7.4',"at the first atomic bomb test, Fermi dropped bits of paper and watched how far they blew. he guessed 10 kilotons, with confetti. it was about 21.",'trinity.jpg',827,560)],
 ['slide-06',s('Steelmanning','9.6',"make the other side's argument so well that they thank you for it. then disagree. almost nobody gets past the first part.",'armor.jpg',607,560)],
 ['slide-07',`<div class="t" style="top:110px;padding:0 90px;font-size:80px;line-height:1.1;font-weight:500">btw, Iro can teach you all of these</div><div class="t sub" style="top:0;font-size:38px;color:#555;padding:0 90px">(yes, this is the ad. type in anything you want to learn)</div>`+phone],
]);
