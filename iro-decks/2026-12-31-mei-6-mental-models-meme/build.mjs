import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,cover} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,b,n,w,h,pos,credit)=>`<div class="t" style="top:96px;font-size:80px;font-weight:500">${t}</div>`+tile((1080-w)/2,240+(620-h)/2,w,h,n,pos)+(credit?`<div class="c" style="top:${240+(620+h)/2+14}px">${credit}</div>`:'')+`<div class="t" style="top:945px;padding:0 120px;font-size:47px;line-height:1.34">${b}</div>`;
const T=[['razor.jpg','50% 35%'],['chess.jpg','30% 60%'],['plane.jpg','fit']],H='6 mental models that make you disgustingly hard to argue with',S='(use responsibly)';
await render(d,[
 ['slide-01',cover(T,H,S,'mman-cut.png',590)],
 ['alt-cover-ducreux',cover(T,H,S,'ducreux-cut.png',610)],
 ['alt-cover-smort',cover(T,H,S,'smort-cut.png',520)],
 ['slide-02',m("Hitchens's razor","a claim made without evidence can be thrown out without evidence. you don't owe it a rebuttal.",'razor.jpg',620,600,'50% 40%','photo: Toxophilus, CC BY-SA 4.0')],
 ['slide-03',m('Motte and bailey','they say something wild. you push back. suddenly they only meant something obvious. call out the swap.','motte.jpg',680,600,'50% 0%','photo: Segundonome, CC BY-SA 4.0')],
 ['slide-04',m('Base rates','before you believe the story, ask how often it happens to everyone else.','sheep.jpg',840,560,'center','photo: Jesus Solana, CC BY 2.0')],
 ['slide-05',m('Survivorship bias',"the planes that made it home were hit here. the ones hit anywhere else never came back. ask who's missing.",'plane.jpg',800,596,'center','diagram: Martin Grandjean, McGeddon, CC BY-SA 4.0')],
 ['slide-06',m("Chesterton's fence","don't tear a rule down until you can explain why someone put it up.",'chest.jpg',820,600,'center')],
 ['slide-07',m('Double crux',"find the one fact that would change both your minds. argue about that and nothing else.<br><span style='color:#777;font-size:40px'>(now go be insufferable)</span>",'chess.jpg',780,600,'center')],
]);
