import {render,svg} from './lib.mjs';import {sitter,berg,I,K} from './art.mjs';
const T=[[ [130,64],[[204,'briefcase','business'],[414,'mind','psychology'],[640,'nurse','nursing'],[842,'laptop','computer science']] ],
 [[352],[[170,'column','philosophy'],[410,'atom','physics'],[650,'speech','linguistics'],[888,'arch','architecture']]],
 [[588],[[200,'storm','meteorology'],[420,'pyramid','egyptology'],[645,'tomb','mortuary science'],[868,'jar','fermentation science']]],
 [[822],[[255,'puppet','puppet arts'],[440,'turf','turfgrass science'],[606,'box','packaging'],[792,'bagpipe','bagpipe performance']]],
 [[1046],[[540,'undecided','undecided']]]];
let h=svg(10,40,1060,1060,1310,berg(true));
T[0][0]=[110];
for(const [[y],items] of T)for(const [x,i,l] of items)h+=svg(x-54,y,108,120,120,I[i])+`<div class="lab" style="position:absolute;left:${x-105}px;width:210px;top:${y+112}px;text-align:center;font-size:31px;line-height:1.08;font-weight:500">${l}</div>`;
for(const [y,a,b] of [[566,70,1010],[800,130,960],[1034,240,888]])h+=`<div style="position:absolute;left:${a}px;width:${b-a}px;top:${y}px;height:4px;background:#fff;border-radius:2px"></div>`;
h+=`<div class="n" style="left:52px;top:1176px;font-size:52px;color:${K}">disagreed?</div>`;
const cov=`<div class="h" style="left:0;width:1080px;text-align:center;top:112px;font-size:124px">Iceberg of<br>college majors</div>`+svg(60,470,960,1010,920,berg(false))+svg(436,398,190,460,570,sitter);
await render(new URL('.',import.meta.url).pathname,[['slide-01',cov],['slide-02',h]]);
