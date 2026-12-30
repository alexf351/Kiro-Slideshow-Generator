import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,b,n,pos='center',w=860,h=600)=>`<div class="t" style="top:96px;padding:0 60px;font-size:78px;font-weight:500">${t}</div>`+tile((1080-w)/2,235,w,h,n,pos)+`<div class="t" style="top:905px;padding:0 120px;font-size:50px;line-height:1.32">${b}</div>`;
// seven heads: back row of four, front row of three, the middle one upside down
const head=(cx,bottom,h,ex='')=>`<img src="${src('mman-cut.png')}" style="left:${cx}px;bottom:${bottom}px;height:${h}px;transform:translateX(-50%) ${ex}">`;
await render(d,[
 ['slide-01',row([['racc.jpg','48% 40%'],['cat.jpg','78% 40%'],['octo.jpg','55% 40%']])+`<div class="t" style="top:430px;padding:0 90px;font-size:80px;line-height:1.12;font-weight:500">7 types of smart, and the one school never tested</div><div class="t sub" style="top:0;font-size:38px;color:#555">(not science, just a way to look at people)</div>`
  +[165,415,665,915].map(x=>head(x,170,330)).join('')+head(250,-30,370)+head(830,-30,370)+head(540,-10,390,'rotate(180deg)')],
 ['slide-02',m('1. Book smart',"got an A in everything. remembers every rule. still reading the sign.",'owl.jpg')],
 ['slide-03',m('2. Street smart',"no plan, no map, no money. somehow already fed.",'racc.jpg','55% center')],
 ['slide-04',m('3. People smart',"everyone likes them and nobody can explain why. that's the skill.",'capy.jpg','center 40%')],
 ['slide-05',m('4. Puzzle smart',"locked door? good. they were already looking for the window.",'octo.jpg')],
 ['slide-06',m('5. Hands smart',"can't explain how it works. built it anyway. it's still standing.",'beav.jpg','70% center')],
 ['slide-07',m('6. Body smart',"didn't do the math on this jump. is going to land it anyway.",'cat.jpg','center 30%')],
 ['slide-08',m('7. Question smart',"asks the thing everyone else was pretending to understand.<br><span style='display:block;height:26px'></span>nobody tested this one. you only got graded on answers.",'meer.jpg','60% center')],
]);
