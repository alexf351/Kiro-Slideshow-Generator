import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,row,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const m=(t,b,n,w,h,pos='center')=>`<div class="t" style="top:96px;padding:0 60px;font-size:78px;font-weight:500">${t}</div>`+tile((1080-w)/2,235+(600-h)/2,w,h,n,pos)+`<div class="t" style="top:905px;padding:0 110px;font-size:46px;line-height:1.34">${b}</div>`;
await render(d,[
 ['slide-01',row([['cat.jpg','45% center'],['cap.jpg','55% center'],['coin.jpg','center']])+`<div class="t" style="top:418px;padding:0 90px;font-size:80px;line-height:1.1;font-weight:500">7 logical fallacies you used today</div><div class="t sub" style="top:0;font-size:38px;color:#555">(at least two before breakfast)</div>`+`<img src="${src('strawman.png')}" style="left:70px;top:722px;width:960px;z-index:-1">`],
 ['slide-02',m('Straw man',`they said "maybe drink less coffee." you heard "never enjoy anything again," and argued with that instead.`,'straw.jpg',786,600)],
 ['slide-03',m('Post hoc',"a black cat crossed your path. then you missed your bus. so the cat did it. coming first isn't the same as causing it.",'cat.jpg',860,593)],
 ['slide-04',m('False dilemma',`"they didn't reply, so they don't care." you gave them two options. there was a third. they were asleep.`,'hercules.jpg',900,408)],
 ['slide-05',m('Tu quoque',"they told you to get off your phone. you said they're always on theirs. probably true. you're still on your phone.",'kettle.jpg',600,600)],
 ['slide-06',m("The gambler's fallacy","five tails in a row, so heads must be due. it isn't. the coin has no idea what happened last time.",'coin.jpg',600,598)],
 ['slide-07',m('Appeal to nature',`"it's natural, so it's good for you." this is a death cap mushroom. it's completely natural.`,'cap.jpg',816,600)],
 ['slide-08',m('The fallacy fallacy',"you caught a fallacy, so you decided they're wrong. a bad argument can still have a true conclusion.<br><span style='color:#777;font-size:40px'>(now this whole post is a problem)</span>",'socrates.jpg',855,600)],
]);
