import fs from 'fs';import {render,svg} from './lib.mjs';import {sitter,S,K,M,L} from './art.mjs';
const icon='data:image/png;base64,'+fs.readFileSync(new URL('./assets/iro-4.0-app-icon-d1-bold-violet.png',import.meta.url)).toString('base64');
const D=[["A handstand",5.2,"your wrists do the balancing. expect months of falling over, not a weekend.",'handstand'],
["Drawing what you see",5.9,"your brain keeps swapping in symbols. a real eye isn’t a football with lashes.",'drawing'],
["Getting AI to do what you meant",6.4,"it answers what you typed. say who it’s for, show it an example, then practice a little every day (apps like iro)",'ai'],
["Sight-reading piano",7.3,"two hands, two clefs, and your eyes have to stay ahead of both.",'music'],
["A Rubik’s cube, blindfolded",8.1,"you memorize the whole cube first. one wrong turn and you won’t know until the end.",'cube'],
["Mandarin",8.8,"about 2,200 class hours for english speakers, by the US state department’s count.",'mandarin'],
["Writing a real proof",9.3,"Russell and Whitehead needed over 300 pages to get to 1 + 1 = 2.",'proof'],
["Changing your mind",10,"everything else on this list is easier than saying “i was wrong” out loud.",'mind']];
const sl=D.map(([t,d,b,k],i)=>{const two=t.length>24,y=two?346:246;return [`slide-0${i+2}`,`<div class="h" style="top:118px;font-size:${two?94:100}px;width:${two?800:920}px">${t}</div>
<div class="n" style="left:84px;top:${y}px;font-size:48px">difficulty ${d}/10</div><div style="position:absolute;left:430px;top:${y+26}px;width:450px;height:18px;border-radius:9px;background:${L}"><div style="width:${d*10}%;height:18px;border-radius:9px;background:${M}"></div></div>
<div class="b" style="top:${y+84}px;width:850px">${b}</div>`+(k==='ai'?svg(200,745,680,640,330,S.ai)+`<img src="${icon}" style="position:absolute;left:205px;top:1066px;width:174px;height:174px;border-radius:39px">`:svg(k==='mandarin'?200:200,k==='mandarin'?530:two?690:560,two?620:740,640,560,S[k]))]});
const cov=`<div class="h" style="top:112px;font-size:120px;width:900px">8 skills that are genuinely hard to learn</div><div class="n" style="left:84px;top:520px;font-size:50px">(with difficulty scores)</div>`+svg(300,640,480,460,570,sitter);
await render(new URL('.',import.meta.url).pathname,[['slide-01',cov],...sl]);
