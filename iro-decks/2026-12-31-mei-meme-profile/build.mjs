import path from 'path';import {fileURLToPath} from 'url';import {render,use,tile,cut,src} from './lib.mjs';
const d=path.dirname(fileURLToPath(import.meta.url));use(d);
const bg=c=>`<style>body{background:${c}!important}</style>`;
await render(d,[
 ['profile-1-ducreux',tile(0,0,1080,1080,'ducreux.jpg','0 0','background-size:2020px;background-position:-440px -40px')],
 ['profile-2-meme-man',bg('#123a72')+cut(190,70,690,'mman-cut.png')],
 ['profile-3-smort',tile(0,0,1080,1080,'smort.jpg','0 0','background-size:auto 1120px;background-position:-90px -10px')],
],1080,1080);
