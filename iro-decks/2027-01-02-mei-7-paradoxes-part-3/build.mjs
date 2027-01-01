import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,b,n,w,h,pos)=>`<div class="t" style="top:96px;padding:0 60px;font-size:${t.length>22?68:78}px;font-weight:500">${t}</div>`+tile((1080-w)/2,235+(600-h)/2,w,h,n,pos)+`<div class="t" style="top:905px;padding:0 110px;font-size:46px;line-height:1.34">${b}</div>`;
await render(d,[
 ['slide-01',row([['mouth.jpg','center'],['goat.jpg','42% center'],['hen.jpg','68% center']])+`<div class="t" style="top:418px;padding:0 90px;font-size:80px;line-height:1.1;font-weight:500">7 paradoxes you'll think you solved</div><div class="t sub" style="top:0;font-size:38px;color:#555">(part 3. the comments did too)</div>`+`<div style="position:absolute;left:175px;top:${1440-738}px;width:730px;height:738px;overflow:hidden;z-index:-1"><img src="${src('thinker.png')}" style="position:absolute;left:0;top:0;width:730px"></div>`],
 ['slide-02',m('The liar paradox',`"this sentence is a lie." if that's true, then it's a lie. but if it's a lie, then it just told the truth. so which one is it?`,'mouth.jpg',652,594)],
 ['slide-03',m('The grandfather paradox',"you go back in time and stop your grandparents from ever meeting. now you were never born. so who went back and stopped them?",'grandpa.jpg',750,590)],
 ['slide-04',m("Newcomb's paradox","one box has $1,000. the sealed one has $1 million, but only if a machine that's almost never wrong predicted you'd take just the sealed one. one box or both?",'box.jpg',860,593)],
 ['slide-05',m('The Monty Hall problem',"three doors, one car, two goats. you pick a door. the host knows where the car is, and opens another door to show you a goat. switch or stay? it isn't 50/50.",'goat.jpg',860,573)],
 ['slide-06',m('The unstoppable force',"it hits an immovable object. if the object moves, it wasn't immovable. if the force stops, it wasn't unstoppable. so what happens?",'train.jpg',745,596)],
 ['slide-07',m('The paradox of the court',"a law student will pay his teacher once he wins his first case. he never takes one, so the teacher sues him for the money. if the student wins, does he owe it?",'lawyers.jpg',770,596)],
 ['slide-08',m('The chicken or the egg',"every chicken came out of a chicken egg. every chicken egg came out of a chicken. one of them had to go first.<br><span style='color:#777;font-size:40px'>(answer all 7 in the comments. good luck)</span>",'hen.jpg',860,573)],
]);
