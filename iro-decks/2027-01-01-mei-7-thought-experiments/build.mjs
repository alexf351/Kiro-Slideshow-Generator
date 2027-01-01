import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,who,b,n,w,h,pos)=>`<div class="t" style="top:80px;padding:0 60px;font-size:${t.length>22?68:78}px;font-weight:500">${t}</div><div class="t" style="top:186px;font-size:34px;color:#888">${who}</div>`+tile((1080-w)/2,265+(590-h)/2,w,h,n,pos)+`<div class="t" style="top:905px;padding:0 110px;font-size:46px;line-height:1.34">${b}</div>`;
const J={x:315,y:716,w:450,h:575};
const jar=`<div style="position:absolute;left:${J.x+6}px;top:${J.y}px;width:${J.w-12}px;height:${J.h}px;border-radius:224px 224px 0 0/210px 210px 0 0;background:linear-gradient(90deg,rgba(150,195,215,.42),rgba(225,240,246,.18) 18%,rgba(235,245,250,.1) 55%,rgba(150,195,215,.36))"></div>
<img src="${src('jar-base.png')}" style="left:${J.x-4}px;top:${J.y+J.h-50}px;width:${J.w+8}px">
<img src="${src('mman-cut.png')}" style="left:${J.x+J.w/2-160}px;top:${J.y+64}px;height:506px">
<div style="position:absolute;left:${J.x+6}px;top:${J.y}px;width:${J.w-12}px;height:${J.h}px;border-radius:224px 224px 0 0/210px 210px 0 0;border:4px solid rgba(120,165,190,.75);border-bottom:0;box-shadow:inset 14px 0 26px rgba(255,255,255,.75),inset -14px 0 26px rgba(120,165,190,.35);background:linear-gradient(90deg,transparent 7%,rgba(255,255,255,.62) 9%,rgba(255,255,255,.5) 13%,transparent 15%,transparent 17.5%,rgba(255,255,255,.4) 18.5%,rgba(255,255,255,.35) 20%,transparent 21%,transparent 88%,rgba(255,255,255,.5) 90%,transparent 93%);-webkit-mask:linear-gradient(#000,#000)"></div>`;
await render(d,[
 ['slide-01',row([['beetle.jpg','50% 45%'],['mann.jpg','55% 60%'],['mars.jpg','center']])+`<div class="t" style="top:418px;padding:0 90px;font-size:82px;line-height:1.1;font-weight:500">7 thought experiments that ruin your day</div><div class="t sub" style="top:0;font-size:38px;color:#555">(you can't unthink them)</div>`+jar],
 ['slide-02',m('The five-minute world','Bertrand Russell, 1921',"the world popped into existence five minutes ago, with the fossils, the old photos and your memories already in it. prove it didn't.",'dino.jpg',520,590,'50% 70%')],
 ['slide-03',m('The beetle in the box','Ludwig Wittgenstein, 1953',`everyone has a box. nobody can look inside yours. everyone calls what's in theirs a beetle. now swap the word "beetle" for "pain."`,'beetle.jpg',440,590)],
 ['slide-04',m("Mary's room",'Frank Jackson, 1982',"Mary knows every fact about color, but she's only ever lived in black and white. one day she sees a tomato. did she learn something new?",'tomato.jpg',560,590,'50% 60%')],
 ['slide-05',m('The teleporter','Derek Parfit, 1984',"it scans you, takes you apart and builds an exact copy on mars. the copy has all your memories. is that you, or a really good impression?",'mars.jpg',590,590)],
 ['slide-06',m('The philosophical zombie','Robert Kirk, 1974. David Chalmers, 1996',`it laughs at your jokes, it says "i'm fine," and there's nobody home inside. how would you know if your friend was one?`,'mann.jpg',806,586)],
 ['slide-07',m('The experience machine','Robert Nozick, 1974',"plug in and live your perfect life. you'd never know it was fake. do you plug in? and if not, what exactly would be missing?",'vr.jpg',592,590)],
 ['slide-08',m("Nietzsche's demon",'Friedrich Nietzsche, 1882',"a demon says you'll live this exact life again, every second of it, forever. best news you've ever had, or the worst?<br><span style='color:#777;font-size:40px'>(anyway, have a good day)</span>",'demon.jpg',727,590)],
]);
