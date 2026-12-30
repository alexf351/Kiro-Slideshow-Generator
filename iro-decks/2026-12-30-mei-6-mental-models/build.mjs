import {render,svg} from './lib.mjs';import {reader,sitter,S} from './art.mjs';
const D=[["Hitchens’s razor","a claim made without evidence can be thrown out without evidence. you don’t owe it a rebuttal.",'razor'],
["Motte and bailey","they say something wild. you push back. suddenly they only meant something obvious. call out the swap.",'motte'],
["Base rates","before you believe the story, ask how often it happens to everyone else.",'dots'],
["Survivorship bias","the planes that made it home were hit here. the ones hit anywhere else never came back. ask who’s missing.",'plane'],
["Chesterton’s fence","don’t tear a rule down until you can explain why someone put it up.",'fence'],
["Double crux","find the one fact that would change both your minds. argue about that and nothing else.",'crux']];
const sl=D.map(([t,b,k],i)=>[`slide-0${i+2}`,`<div class="h" style="top:120px;font-size:100px">${t}</div><div class="b" style="top:268px;width:840px">${b}</div>`+svg(i===5?190:150,i===5?570:575,i===5?700:780,640,560,S[k])+(i===5?`<div class="n" style="left:84px;top:1170px;font-size:44px">(now go be insufferable)</div>`:'')]);
const cov=`<div class="h" style="top:112px;font-size:100px;width:920px">6 mental models that make you disgustingly hard to argue with</div><div class="n" style="left:84px;top:470px;font-size:50px">(use responsibly)</div>`+svg(280,650,540,400,620,reader);
await render(new URL('.',import.meta.url).pathname,[['slide-01',cov],...sl]);
