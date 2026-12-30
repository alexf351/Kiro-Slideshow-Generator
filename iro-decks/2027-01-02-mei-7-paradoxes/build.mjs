import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,b,n,w,h,pos,credit)=>`<div class="t" style="top:96px;padding:0 60px;font-size:${t.length>22?68:78}px;font-weight:500">${t}</div>`+tile((1080-w)/2,235+(600-h)/2,w,h,n,pos)+(credit?`<div class="c" style="top:${235+(600+h)/2+14}px">${credit}</div>`:'')+`<div class="t" style="top:905px;padding:0 110px;font-size:46px;line-height:1.34">${b}</div>`;
const head=(x,f)=>`<img src="${src('mman-cut.png')}" style="left:${x}px;bottom:0;height:560px;transform:scaleX(${f})">`;
await render(d,[
 ['slide-01',row([['ship.jpg','22% 60%'],['pino.jpg','50% 12%'],['tortoise.jpg','75% center']])+`<div class="t" style="top:430px;padding:0 90px;font-size:80px;line-height:1.12;font-weight:500">7 paradoxes that get worse the longer you think</div><div class="t sub" style="top:0;font-size:38px;color:#555">(sorry in advance)</div>`+head(130,1)+head(581,-1)],
 ['slide-02',m('The ship of Theseus',"swap a ship's planks one by one until none are left. same ship? now rebuild one from the old planks. which is the real one?",'ship.jpg',806,600)],
 ['slide-03',m('The heap',"one grain isn't a heap. adding one more grain never turns it into a heap. so how does this exist?",'heap.jpg',830,594)],
 ['slide-04',m("Pinocchio's nose",`he says "my nose is about to grow." if that's a lie, it grows, so it was true. if it's true, it isn't a lie, so it won't.`,'pino.jpg',430,600,'50% 40%')],
 ['slide-05',m('The surprise test',"there's a surprise test next week. it can't be friday, you'd know by thursday night. so not thursday either. you rule out every day. it's tuesday. you're surprised.",'class.jpg',860,553)],
 ['slide-06',m('Achilles and the tortoise',"the tortoise gets a head start. every time Achilles reaches where it was, it has moved a little further. so when does he pass it?",'tortoise.jpg',860,573,'center','photo: Matthew Field, CC BY-SA 3.0')],
 ['slide-07',m('The bootstrap paradox',"you go back in time and hand young Shakespeare a copy of Hamlet. he copies it out and gets famous. so who wrote it?",'will.jpg',500,600,'50% 15%')],
 ['slide-08',m('The Fermi paradox',"billions of planets. billions of years. not one hello. so where is everyone?<br><span style='color:#777;font-size:40px'>(sleep well)</span>",'hubble.jpg',600,600)],
]);
