import {render,svg} from './lib.mjs';import {head,scarf,M,G,K} from './art.mjs';
await render(new URL('.',import.meta.url).pathname,[['pfp',`<div style="position:absolute;inset:0;background:#F6E3B4"></div>`+svg(75,110,930,400,400,`<path d="M40 620 C50 440 110 340 200 340 C290 340 350 440 360 620Z" fill="${G}" stroke="${K}" stroke-width="9"/>${scarf}${head(0)}`)]],1080,1080);
