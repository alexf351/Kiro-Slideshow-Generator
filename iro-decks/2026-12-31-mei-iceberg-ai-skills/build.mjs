// Mei iceberg of AI skills, on the iceberg template: 5 tiers (4, 4, 4, 3, 1). Swap T, BOTTOM and the cover words for a new one.
import path from 'path';import {fileURLToPath} from 'url';import {render,use,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const LINES=[352,608,864,1120];
// [centre x, picture, picture height, label]  per tier: [top y, picture box height, items]
const T=[
 [62,176,[[160,'type.png',160,'writing<br>emails'],[412,'sciss.png',122,'summarizing'],[664,'globe.png',178,'translating'],[908,'gogh.png',172,'making<br>images']]],
 [364,142,[[158,'lamp.png',92,'prompting'],[414,'mag.png',150,'fact-checking'],[668,'phones.png',150,'vibe coding'],[906,'mask.png',142,'role<br>prompting']]],
 [618,152,[[166,'robot.png',158,'AI agents'],[380,'film.png',146,'few-shot<br>prompting'],[628,'iro.png',138,'daily practice<br>(apps like iro)'],[866,'chain.png',78,'prompt<br>chaining']]],
 [874,152,[[290,'dog.png',164,'RAG'],[538,'tape.png',130,'evals'],[782,'horse.png',176,'red teaming']]]];
const BOTTOM=[540,1128,'think.png',150,'knowing when<br>not to use it'];
const item=(cx,top,box,n,h,lab)=>`<img src="${src(n)}" style="left:${cx}px;top:${top+box-h+(h>box?h-box:0)}px;height:${h}px;transform:translateX(-50%);${n==='iro.png'?'border-radius:30px;':''}filter:drop-shadow(0 2px 5px rgba(10,40,70,.28))"><div class="l" style="left:${cx-160}px;top:${top+Math.max(box,h)+2}px">${lab}</div>`;
const css=`<style>.l{position:absolute;width:320px;text-align:center;font-size:42px;line-height:.94;font-weight:500;color:#0b0f14;letter-spacing:-.02em}
.r{position:absolute;left:62px;width:956px;height:7px;border-radius:4px;background:#fff;box-shadow:0 1px 4px rgba(20,70,110,.18)}</style>`;
await render(d,[
 ['slide-01',`<div class="t" style="top:92px;font-size:122px;line-height:1;font-weight:500">Iceberg of</div>
 <div style="position:absolute;left:160px;top:258px;width:760px;height:860px;overflow:hidden;border-radius:28px"><img src="${src('cover.jpg')}" style="left:0;top:0;width:760px;height:860px"></div>
 <div class="t" style="top:1150px;font-size:122px;line-height:1;font-weight:500;white-space:nowrap">AI skills</div>`],
 ['slide-02',css+`<img src="${src('berg.jpg')}" style="left:0;top:0;width:1080px;height:1440px">`+LINES.map(y=>`<div class="r" style="top:${y-3}px"></div>`).join('')
 +T.map(([y,b,a])=>a.map(([x,n,h,l])=>item(x,y,b,n,h,l)).join('')).join('')+item(BOTTOM[0],BOTTOM[1],BOTTOM[3],BOTTOM[2],BOTTOM[3],BOTTOM[4])
 +`<div style="position:absolute;left:44px;top:1246px;font-size:58px;font-weight:500;color:#0b0f14;letter-spacing:-.02em">disagreed?</div>`],
]);
