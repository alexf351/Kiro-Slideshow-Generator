import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,cut,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const s=(t,sc,b,pic)=>`<div class="t" style="top:84px;padding:0 90px;font-size:${t.length>24?62:74}px;font-weight:500;line-height:1.1">${t}</div>`+pic+`<div class="t" style="top:890px;font-size:84px;font-weight:600">${sc}<span style="font-size:42px;font-weight:400;color:#888">/10</span></div><div class="t" style="top:1016px;padding:0 120px;font-size:45px;line-height:1.32">${b}</div>`;
const p=(n,w,h,pos='center',ex='')=>tile((1080-w)/2,255+(560-h)/2,w,h,n,pos,ex);
await render(d,[
 ['slide-01',row([['hals.jpg','60% 38%'],['carrier.jpg','85% 40%'],['juggler.jpg','60% 12%']])+`<div class="t" style="top:418px;padding:0 90px;font-size:80px;line-height:1.1;font-weight:500">8 skills that will humble you immediately</div><div class="t sub" style="top:0;font-size:38px;color:#555">(part 2, with difficulty scores)</div>`+`<img src="${src('mman-cut.png')}" style="left:372px;bottom:-60px;height:560px;transform:rotate(7deg)"><img src="${src('books-cut.png')}" style="left:352px;top:690px;width:390px;transform:rotate(5deg)">`],
 ['slide-02',s('Remembering names','4.8','they said it while you were busy shaking their hand. it\'s already gone.',p('hand.jpg',620,560))],
 ['slide-03',s('Juggling','5.5',"you're supposed to stop looking at your hands. nobody told your hands.",p('juggler.jpg',420,560,'50% 0%'))],
 ['slide-04',s('Playing the violin in tune','6.2','no frets, no keys, no mercy. a hair off and the whole room knows.',p('hals.jpg',560,560,'50% 62%'))],
 ['slide-05',s("Catching AI when it's wrong",'6.8',"it sounds just as sure when it's making things up. check one claim, then practice a little every day (apps like iro)",cut(160,300,530,'turk.jpg')+`<img src="${src('iro.png')}" style="left:750px;top:458px;width:170px;border-radius:38px">`)],
 ['slide-06',s('Memorizing a deck of cards','7.5','memory champions turn every card into a character. the record is under 13 seconds.',p('cards.jpg',784,560))],
 ['slide-07',s('Walking a tightrope','8.4','Blondin crossed the Niagara gorge on one in 1859. then he did it with his manager on his back.',p('blondin.jpg',506,560))],
 ['slide-08',s('Landing on an aircraft carrier','9.4',"the runway is short and it's moving. you go to full power as you touch down, in case you miss the wire.",p('carrier.jpg',784,560))],
 ['slide-09',s('Actually listening','10','you were already planning your comment.',p('hare.jpg',778,560))],
]);
