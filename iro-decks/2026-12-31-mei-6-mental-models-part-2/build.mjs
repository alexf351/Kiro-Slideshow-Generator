import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,src,cut} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,b,n,w,h,pos='center')=>`<div class="t" style="top:96px;font-size:80px;font-weight:500">${t}</div>`+tile((1080-w)/2,240+(620-h)/2,w,h,n,pos)+`<div class="t" style="top:945px;padding:0 120px;font-size:47px;line-height:1.34">${b}</div>`;
// cover: Meme Man looking through a magnifying glass. E = where his eye sits, Z = zoom inside the lens, R = lens radius
const HH=620,k=HH/792,X=325,E=[X+350*k,1440-HH+233*k],Z=1.9,R=111,M=.95;
const lens=cut(E[0]-129*M,E[1]-129*M,406*M,'mag.png')+`<div class="i" style="left:${E[0]-R}px;top:${E[1]-R}px;width:${2*R}px;height:${2*R}px;border-radius:50%;background:#fff url(${src('mman-cut.png')}) no-repeat;background-size:auto ${HH*Z}px;background-position:${R-350*k*Z}px ${R-233*k*Z}px;box-shadow:inset 0 0 22px rgba(0,0,0,.45)"></div><div class="i" style="left:${E[0]-R}px;top:${E[1]-R}px;width:${2*R}px;height:${2*R}px;border-radius:50%;background:linear-gradient(135deg,rgba(255,255,255,.38) 0 24%,rgba(255,255,255,0) 25% 70%,rgba(255,255,255,.16) 71%)"></div>`;
await render(d,[
 ['slide-01',row([['dragon.jpg','28% 60%'],['bull.jpg','82% center'],['coaster.jpg','48% 0%']])+`<div class="t" style="top:430px;padding:0 90px;font-size:78px;line-height:1.12;font-weight:500">6 mental models that make you annoyingly hard to fool</div><div class="t sub" style="top:0;font-size:38px;color:#555">(part 2. side effects: trust issues)</div>`+cut(X,1440-HH,HH*261/396,'mman-cut.png')+lens],
 ['slide-02',m("Sagan's dragon",`"there's a dragon in the garage. you just can't see it, hear it or test it." if nothing could prove it wrong, it's the same as no dragon.`,'dragon.jpg',790,600)],
 ['slide-03',m('Texas sharpshooter',"shoot the barn first, then paint a target around the holes. ask if they picked the target before or after.",'barn.jpg',840,570)],
 ['slide-04',m('Gell-Mann amnesia',"you catch the news being wrong about the one thing you know. then you turn the page and believe the rest.",'news.jpg',840,560,'30% center')],
 ['slide-05',m("Brandolini's law","killing nonsense takes about ten times the energy of making it up. you're allowed to walk away.",'bull.jpg',840,580)],
 ['slide-06',m("Goodhart's law","when a measure becomes the target, it stops being a good measure. chase grades and you get good at grades.",'class.jpg',780,600)],
 ['slide-07',m('Regression to the mean',"after your worst day, the next one is usually better anyway. whatever you tried in between gets the credit.<br><span style='color:#777;font-size:40px'>(yes, even the crystals)</span>",'coaster.jpg',790,600)],
]);
