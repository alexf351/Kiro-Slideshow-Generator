import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const N='#0b1f4d',L=(y,t)=>`<div class="t" style="top:${y}px;font-size:88px;font-weight:400;color:#fff">${t}</div>`;
const X=[45,295,545,795],W=240;
const it=(c,y,h,n,lab,k)=>{const b=k?`<div class="i" style="left:${(W-h)/2}px;top:0;width:${h}px;height:${h}px;border-radius:50%;background-image:url(${src(n)});background-position:${k}"></div>`:`<img src="${src(n)}" style="left:0;top:0;width:${W}px;height:${h}px;object-fit:contain;filter:drop-shadow(0 0 1px #fff8) drop-shadow(0 3px 8px #0006)">`;
 return `<div style="position:absolute;left:${X[c]}px;top:${y}px;width:${W}px;height:${h+80}px">${b}<div class="lab" style="position:absolute;top:${h+8}px;left:0;right:0;text-align:center;font-size:32px;line-height:1.06;font-weight:600;color:#fff;text-shadow:0 1px 5px #000,0 0 14px #000a">${lab}</div></div>`};
const T=[[88,150,[['brief-cut.png','business'],['phren.png','psychology','center'],['steth-cut.png','nursing'],['mac-cut.png','computer science']]],
[430,140,[['phil-cut.png','philosophy'],['newton.jpg','physics','45% 30%'],['rosetta-cut.png','linguistics'],['pisa-cut.png','architecture']]],
[668,130,[['tornado.jpg','meteorology','62% 40%'],['tut-cut.png','egyptology'],['skull-cut.png','mortuary science'],['kim.jpg','fermentation science','center']]],
[908,130,[['pino-cut.png','puppet arts'],['golf.jpg','turfgrass science','75% 40%'],['box-cut.png','packaging'],['bag-cut.png','bagpipe performance']]]];
await render(d,[
 ['slide-01',`<style>body{background:${N}!important}</style>`+L(120,'Iceberg of')+tile(250,275,580,850,'berg.jpg','50% 40%','border-radius:50%')+L(1130,'college majors')+`<div class="c" style="top:1290px;color:#8fa0c9">photo: Uwe Kils, Wiska Bodo, CC BY-SA 3.0</div>`],
 ['slide-02',`<style>body{background:#061a44!important}</style>`+tile(0,0,1080,1440,'berg.jpg','50% 18%','filter:brightness(.8)')+T.map(([y,h,a])=>a.map(([n,l,k],i)=>it(i,y,h,n,l,k)).join('')).join('')
 +`<div style="position:absolute;left:420px;top:1146px;width:240px;height:190px"><img src="${src('eight-cut.png')}" style="left:60px;top:0;width:120px;filter:drop-shadow(0 0 1px #fff)"><div style="position:absolute;top:128px;left:0;right:0;text-align:center;font-size:32px;font-weight:600;color:#fff;text-shadow:0 1px 5px #000">undecided</div></div>`
 +`<div style="position:absolute;left:60px;top:1262px;font-size:40px;color:#fff">disagreed?</div><div class="c" style="top:1362px;padding:0 70px;font-size:16px;line-height:1.3;color:#9fb0d8">photos, Wikimedia Commons: Uwe Kils, Wiska Bodo, Varano, Grm wnr, NotFromUtrecht, Justin Hobson, Marcel Montes (CC BY-SA 3.0), Hans Hillewaert, MrBeastRapper (CC BY-SA 4.0), Chris Dodds (CC BY-SA 2.0), Lotus Head (CC BY-SA 3.0)</div>`],
]);
