import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,cover,cut} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const s=(t,sc,b,pic,h,credit)=>`<div class="t" style="top:84px;padding:0 90px;font-size:${t.length>24?62:74}px;font-weight:500;line-height:1.1">${t}</div>`+pic+(credit?`<div class="c" style="top:${255+(560+h)/2+14}px">${credit}</div>`:'')+`<div class="t" style="top:890px;font-size:84px;font-weight:600">${sc}<span style="font-size:42px;font-weight:400;color:#888">/10</span></div><div class="t" style="top:1016px;padding:0 120px;font-size:45px;line-height:1.32">${b}</div>`;
const p=(n,w,h,pos='center',ex='')=>tile((1080-w)/2,255+(560-h)/2,w,h,n,pos,ex);
await render(d,[
 ['slide-01',cover([['hand.jpg','60% 40%'],['cube.jpg','center'],['liszt.jpg','85% 60%']],'8 skills that are genuinely hard to learn','(with difficulty scores)','mman-cut.png',660,80)],
 ['alt-cover-ducreux',cover([['hand.jpg','60% 40%'],['cube.jpg','center'],['liszt.jpg','85% 60%']],'8 skills that are genuinely hard to learn','(with difficulty scores)','ducreux-cut.png',690,80)],
 ['slide-02',s('A handstand','5.2','your wrists do the balancing. expect months of falling over, not a weekend.',p('hand.jpg',440,560,'50% 0%'),560)],
 ['slide-03',s('Drawing what you see','5.9',"your brain keeps swapping in symbols. a real eye isn't a football with lashes.",p('durer.jpg',780,550),550)],
 ['slide-04',s('Getting AI to do what you meant','6.4',"it answers what you typed. say who it's for, show it an example, then practice a little every day (apps like iro)",cut(250,300,390,'mac-cut.png')+`<img src="${(await import('./lib.mjs')).src('iro.png')}" style="left:690px;top:490px;width:170px;border-radius:38px">`,480,'photo: Grm wnr, CC BY-SA 3.0')],
 ['slide-05',s('Sight-reading piano','7.3','two hands, two clefs, and your eyes have to stay ahead of both.',p('liszt.jpg',750,556),556)],
 ['slide-06',s("A Rubik's cube, blindfolded",'8.1',"you memorize the whole cube first. one wrong turn and you won't know until the end.",p('cube.jpg',560,560),560,'photo: Mike Gonzalez, CC BY-SA 3.0')],
 ['slide-07',s('Mandarin','8.8',"about 2,200 class hours for english speakers, by the US state department's count.",p('lant.jpg',860,497,'70% 50%'),497)],
 ['slide-08',s('Writing a real proof','9.3','Russell and Whitehead needed over 300 pages to get to 1 + 1 = 2.',p('princ.jpg',880,364,'center','outline:1px solid #ddd;outline-offset:18px'),364)],
 ['slide-09',s('Changing your mind','10','everything else on this list is easier than saying "i was wrong" out loud.',p('galileo.jpg',860,545),545)],
]);
