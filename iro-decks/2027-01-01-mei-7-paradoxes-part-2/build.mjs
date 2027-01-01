import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,b,n,w,h,pos)=>`<div class="t" style="top:96px;padding:0 60px;font-size:${t.length>22?68:78}px;font-weight:500">${t}</div>`+tile((1080-w)/2,235+(600-h)/2,w,h,n,pos)+`<div class="t" style="top:905px;padding:0 110px;font-size:46px;line-height:1.34">${b}</div>`;
await render(d,[
 ['slide-01',row([['barber.jpg','35% 20%'],['croc.jpg','70% 60%'],['night.jpg','center']])+`<div class="t" style="top:418px;padding:0 90px;font-size:80px;line-height:1.1;font-weight:500">7 paradoxes that get worse when you explain them out loud</div><div class="t sub" style="top:0;font-size:38px;color:#555">(part 2. sorry again)</div>`+`<img src="${src('droste.jpg')}" style="left:${(1080-880)/2}px;bottom:0;width:880px;z-index:-1">`],
 ['slide-02',m('The barber paradox',"he shaves everyone in town who doesn't shave himself, and nobody else. so who shaves the barber? if he does, he can't. if he doesn't, he has to.",'barber.jpg',860,572)],
 ['slide-03',m("Hilbert's hotel","infinite rooms, and every one is taken. you show up anyway. everyone moves one door down, and now there's a room for you. was it ever full?",'hotel.jpg',860,573)],
 ['slide-04',m('The crocodile paradox',`a crocodile steals a child. it'll give him back if his mother guesses what it's about to do. she says "you won't give him back." now what?`,'croc.jpg',880,434)],
 ['slide-05',m('The raven paradox',`"all ravens are black" also means "anything that isn't black isn't a raven." so every green apple you see is evidence about ravens.`,'raven.jpg',860,500,'20% center')],
 ['slide-06',m('The coastline paradox',"measure a coast with a smaller ruler and it gets longer. go smaller again, it gets longer again. so how long is it? nobody can tell you.",'coast.jpg',800,568)],
 ['slide-07',m('The birthday paradox',"there are 365 birthdays to go around. put just 23 people in a room and it's more likely than not that two of them match.",'cake.jpg',880,527)],
 ['slide-08',m("Olbers' paradox","if the stars went on forever, every direction you looked would end at one. so why is the night dark?<br><span style='color:#777;font-size:40px'>(sleep well, again)</span>",'night.jpg',860,573)],
]);
