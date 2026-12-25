// "xQc rebuilt an unreleased game with AI in 20 minutes" (@tryiro), Fri Dec 25 2026. No Iro on any slide.
// The developer is never named. Every quote is verbatim from a source listed in ../credits.md.
// Run: node build.mjs ..   (writes slide-01.png ... slide-07.png into the deck folder)
import { page, render } from './deckkit.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
const A = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(A, '..');
const f = p => `file://${A}/${p}`;
const extra = `<style>
@font-face{font-family:TT;src:url(${f('tiktok-600.woff2')}) format('woff2');font-weight:100 900}
.full{position:absolute;left:0;width:1080px;object-fit:cover}
.wb{font-family:TT,Inter;font-weight:600;color:#000;text-align:center;position:absolute;left:0;width:1080px}
.wb span{background:#fff;border-radius:14px;padding:6px 22px 8px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.wrap{top:150px;width:900px;left:90px}
.hero{width:900px;height:506px;border-radius:26px}
.cap{font-size:23px;color:#9a9a95;margin-top:12px}
h1{font-size:60px;font-weight:700;letter-spacing:-1.6px;line-height:1.1}
.tl{display:flex;gap:28px;margin-top:40px}
.tl .d{width:140px;flex:none;font-size:37px;font-weight:700;letter-spacing:-.4px;padding-top:1px}
.tl .t{font-size:40px;line-height:1.34;color:#1f1e1d}
.vs{display:flex;gap:28px;margin-top:44px}
.c{width:436px;border-radius:28px;overflow:hidden;background:#f5f5f2}
.c img{width:436px;height:330px}
.c .in{padding:28px 30px 34px;height:425px}
.c .k{font-size:25px;font-weight:600;color:#77766f}
.c .n{font-size:58px;font-weight:700;letter-spacing:-2px;line-height:1.05;margin:10px 0 18px}
.c .s{font-size:33px;line-height:1.36;color:#33322f}
.q{border-left:7px solid #111;padding:2px 0 4px 30px;margin-top:54px}
.q .tx{font-size:53px;line-height:1.26;letter-spacing:-1px;font-weight:500}
.q .sr{font-size:25px;color:#8a8a85;margin-top:14px}
.af{font-size:39px;line-height:1.38;color:#33322f;margin-top:54px}
.arg{margin-top:42px}
.arg .h{font-size:44px;font-weight:700;letter-spacing:-.6px;margin-bottom:6px}
.arg .l{font-size:38px;line-height:1.32;padding:18px 0;border-top:1.5px solid #e6e5df}
</style>`;
const pg = b => page(extra + b);
const slides = [
// 1 cover: the real game on top, xQc below
pg(`<img class="full" style="top:0;height:720px;object-position:50% 50%" src="${f('game-launchpad.jpg')}">
<img class="full" style="top:720px;height:720px;object-position:14% 0" src="${f('img-mocap.jpg')}">
<div class="wb" style="top:120px;font-size:42px"><span>the game: over a year of work</span></div>
<div class="wb" style="top:512px;font-size:66px;line-height:1.4;white-space:nowrap"><span>xQc rebuilt an unreleased<br>game with AI in 20 minutes</span></div>
<div class="wb" style="top:1262px;font-size:42px"><span>xQc: 20 minutes and Claude</span></div><div class="wrap"></div>`),
// 2 what happened
pg(`<div class="wrap"><img class="hero" src="${f('game-workbench.jpg')}"><div class="cap">Basement to the Sky, the original (Steam)</div>
<div class="tl"><div class="d">May</div><div class="t">xQc plays the free demo on stream. You build rockets in a basement. He likes it.</div></div>
<div class="tl"><div class="d">Dec 21</div><div class="t">He pulls up its Steam page and asks chat, “What if I stole this guy’s game?”</div></div>
<div class="tl"><div class="d">20 min later</div><div class="t">Claude has built him a rough rocket game of his own. It’s janky, but it kind of works.</div></div></div>`),
// 3 the gap
pg(`<div class="wrap"><h1>One of these took<br>a little longer.</h1><div class="vs">
<div class="c"><img src="${f('game-flight.jpg')}" style="object-position:56% 50%"><div class="in"><div class="k">The original</div><div class="n">15 months</div><div class="s">One developer, at least six hours almost every day. Still not finished. Planned for 2027.</div></div></div>
<div class="c"><img src="${f('img-face-voice.jpg')}" style="object-position:60% 20%"><div class="in"><div class="k">xQc’s version</div><div class="n">20 minutes</div><div class="s">One stream and a few prompts. It only covers the start of the game: build a water rocket, launch it.</div></div></div></div>
<div class="cap" style="margin-top:20px">Hours and scope as told by the developer (GameDaily, Dec 23)</div></div>`),
// 4 the dev
pg(`<div class="wrap" style="top:190px"><h1 style="font-size:72px">The developer’s side</h1>
<div class="q"><div class="tx">“I feel pretty helpless right now.”</div></div>
<div class="q"><div class="tx">“Seeing someone with that much influence recreate a very similar version of an unreleased game worries me a lot.”</div></div>
<div class="af">The other worry is the viewers. Anyone who watched could make their own version and release it before the real one is out.</div>
<div class="af">They emailed xQc and hadn’t heard back as of Dec 23.</div></div>`),
// 5 xQc
pg(`<div class="wrap" style="top:190px"><h1 style="font-size:72px">xQc’s side</h1>
<div class="q"><div class="tx">“im not releasing the game, or have intention to, im testing the new model and checking possibilities”</div><div class="sr">in his Twitch chat</div></div>
<div class="q"><div class="tx">“Nobody is stopping you, man… Now, get to work, okay? Do the thing and release your game.”</div><div class="sr">on stream, after the story blew up</div></div>
<div class="af">He also said his version “ended up being better.”</div></div>`),
// 6 both
pg(`<div class="wrap" style="top:130px"><h1>Both sides have a point</h1>
<div class="arg"><div class="h">Fair game</div><div class="l">His prompt never named the game.</div><div class="l">He says he won’t release it.</div><div class="l">You can’t copyright an idea. The dev says so too.</div></div>
<div class="arg"><div class="h">Stealing</div><div class="l">He had the game’s page open and used the word “stole” himself.</div><div class="l">A huge audience watched how easy it was.</div><div class="l">He’s xQc. The other side is one person.</div></div>
<div class="af" style="font-size:30px;line-height:1.36;color:#77766f;margin-top:30px">Also: the demo has some AI music and textures in it. The dev says the code is their own and the AI parts won’t be in the full game.</div></div>`),
// 7 question
pg(`<div class="wrap" style="top:190px"><img class="hero"  src="${f('game-space.jpg')}">
<h1 style="font-size:88px;letter-spacing:-3px;margin-top:64px">Fair game<br>or stealing?</h1>
<div class="af" style="margin-top:36px">The developer asked people not to harass anyone over this, xQc included. So argue nicely.</div></div>`),
];
await render(A, OUT, slides.map((h, i) => [`slide-0${i + 1}`, h]));
