// Mei iceberg template: 5 tiers (4, 4, 4, 3, 1) on a wide pale-blue berg. Swap T, BOTTOM and the cover words for a new one.
import path from 'path';import {fileURLToPath} from 'url';import {render,use,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const LINES=[352,608,864,1120];
// [centre x, picture, picture height, label]  per tier: [top y, picture box height, items]
const T=[
 [62,176,[[158,'case.png',150,'business'],[412,'blot.png',132,'psychology'],[668,'steth.png',160,'nursing'],[918,'emac.png',172,'computer<br>science']]],
 [364,168,[[166,'phil.png',176,'philosophy'],[412,'einstein.png',172,'physics'],[660,'pisa.png',178,'architecture'],[902,'macaw.png',172,'linguistics']]],
 [618,152,[[162,'tut.png',164,'egyptology'],[376,'skull.png',150,'mortuary<br>science'],[602,'beer.png',154,'fermentation<br>science'],[836,'box.png',150,'packaging']]],
 [874,152,[[290,'pino.png',178,'puppet arts'],[538,'golf.png',154,'turfgrass<br>science'],[776,'bag.png',154,'bagpipe<br>performance']]]];
const BOTTOM=[540,1134,'eight.png',146,'undecided'];
const item=(cx,top,box,n,h,lab)=>`<img src="${src(n)}" style="left:${cx}px;top:${top+box-h+(h>box?h-box:0)}px;height:${h}px;transform:translateX(-50%);filter:drop-shadow(0 2px 5px rgba(10,40,70,.28))"><div class="l" style="left:${cx-160}px;top:${top+Math.max(box,h)+2}px">${lab}</div>`;
const css=`<style>.l{position:absolute;width:320px;text-align:center;font-size:42px;line-height:.94;font-weight:500;color:#0b0f14;letter-spacing:-.02em}
.r{position:absolute;left:62px;width:956px;height:7px;border-radius:4px;background:#fff;box-shadow:0 1px 4px rgba(20,70,110,.18)}</style>`;
await render(d,[
 ['slide-01',`<style>body{background:#0c2034!important}</style><div class="t" style="top:112px;font-size:122px;line-height:1;color:#fff">Iceberg of</div>
 <div style="position:absolute;left:215px;top:292px;width:650px;height:800px;border-radius:50%;overflow:hidden"><img src="${src('cover.jpg')}" style="left:-10px;top:-14px;width:670px;height:893px"></div>
 <div class="t" style="top:1132px;font-size:122px;line-height:1;color:#fff;white-space:nowrap">college majors</div>`],
 ['slide-02',css+`<img src="${src('berg.jpg')}" style="left:0;top:0;width:1080px;height:1440px">`+LINES.map(y=>`<div class="r" style="top:${y-3}px"></div>`).join('')
 +T.map(([y,b,a])=>a.map(([x,n,h,l])=>item(x,y,b,n,h,l)).join('')).join('')+item(BOTTOM[0],BOTTOM[1],BOTTOM[3],BOTTOM[2],BOTTOM[3],BOTTOM[4])
 +`<div style="position:absolute;left:44px;top:1246px;font-size:58px;font-weight:500;color:#0b0f14;letter-spacing:-.02em">disagreed?</div>`],
]);
