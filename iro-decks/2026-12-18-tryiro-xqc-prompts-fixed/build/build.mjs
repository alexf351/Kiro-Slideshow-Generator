// "xQc's real vibecoding prompts, fixed" (Iro, @tryiro), Fri Dec 18 2026.
// Before/after format: his line (as reported) in a greyed "his prompt" box, our rewrite in a Claude chat box.
// Sources for his lines (verbatim as the outlets reported them; not checked against the full VODs):
//  Decrypt (Jose Antonio Lanz, Dec 15 2026): "You just cook something for me, a one of one that will change the world";
//   "Tell the other agents when I say swarm I mean open up a bunch of sub agents and start macrotasking".
//  MindStudio (Dec 15 2026) + CryptoSlate (Dec 14 2026): "Do the git thing" (he had never heard of Git).
//  MindStudio (Dec 15 2026): "don't speak when I'm speaking" to a voice model that talked over him.
//  CryptoSlate (Dec 14 2026): his Dec 11 post "I'm overspending on useless prompts but I CANT STOP."
// Images: frames from xQc's Twitch VOD 2956082200 (Dec 12) copied from iro-decks/2026-12-17-tryiro-xqc-vibecoding/build.
// The fixed prompts are ours, never his.
// Run: node build.mjs ..   (writes slide-01.png ... slide-08.png)
import { page, render, box } from './deckkit.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
const A = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(A, '..');
const f = p => `file://${A}/${p}`;
const extra = `<style>
.who{display:flex;align-items:center;gap:20px}
.av{width:80px;height:80px;border-radius:50%;flex:none;overflow:hidden;border:1.5px solid #e6e4dc}
.av img{width:100%;height:100%}
.who .n{font-size:33px;font-weight:600;letter-spacing:-.4px;line-height:1.15}
.who .r{font-size:25px;color:#7a7975;margin-top:3px}
.big{font-size:82px;font-weight:600;line-height:1.06;letter-spacing:-2px}
.num{font-size:28px;font-weight:700;letter-spacing:2px;color:#b5512f;text-transform:uppercase}
.tag{display:inline-flex;align-items:center;gap:10px;font-size:22px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;padding:8px 18px;border-radius:999px}
.bad{background:#fdecea;color:#c0392b}.good{background:#e8f6ec;color:#1e8a44}
.his{width:880px;background:#f4f3ef;border:1.5px dashed #cfccc2;border-radius:26px;padding:26px 28px;margin-top:14px}
.his .tx{font-size:40px;line-height:1.34;color:#3d3d3a;font-style:italic}
.his .src{font-size:21px;color:#9a9893;margin-top:12px}
.why{font-size:34px;line-height:1.34;color:#5e5d59}
.cb .tx{font-size:34px}
.bar{margin-top:18px}
.shot{width:880px;border-radius:24px;border:1.5px solid #e6e4dc}
.cap{font-size:20px;color:#9a9893;margin-top:8px}
</style>`;
const pg = b => page(extra + b);
const XQ = `<div class="who"><div class="av"><img src="${f('img-face-avatar.jpg')}"></div><div><div class="n">xQc</div><div class="r">vibecoding live on stream</div></div></div>`;
const fix = (n, title, line, src, why, fixed, more = '') => pg(`<div class="wrap">
 <div class="num">fix ${n} of 5</div>
 <h1 class="mt1" style="margin-top:14px;font-size:68px;font-weight:600;letter-spacing:-1px">${title}</h1>
 <div class="mt2"><span class="tag bad">&#10005; his prompt</span>
  <div class="his"><div class="tx">&ldquo;${line}&rdquo;</div><div class="src">${src}</div></div></div>
 <p class="why mt2">${why}</p>
 ${more}
 <div class="mt2"><span class="tag good">&#10003; fixed</span><div style="margin-top:14px">${box(fixed)}</div></div></div>`);
const S = [];

S.push(['slide-01', pg(`<div class="wrap" style="top:200px">
 ${XQ}
 <div class="big mt2">xQc&rsquo;s real vibecoding prompts, <u>fixed</u></div>
 <p class="mt2" style="font-size:36px;color:#5e5d59">what he said on stream vs what actually gets the AI to do it</p>
 <div class="mt2"><img class="shot" src="${f('img-face-hero.jpg')}" style="height:470px;object-position:50% 35%"><div class="cap">xQc on stream, Dec 12 (Twitch)</div></div></div>`)]);

S.push(['slide-02', fix(1, 'the <u>megacook</u>',
 'You just cook something for me, a one of one that will change the world', 'as reported by Decrypt, Dec 15',
 'no goal, no limits, no finish line. the AI has to guess what &ldquo;cook&rdquo; means',
 'Build one new boss for my knight game. The fight should last 60 to 90 seconds and use the dodge roll. Reuse the arena we already have. Show me your plan before you write any code.')]);

S.push(['slide-03', fix(2, 'the <u>swarm</u>',
 'when I say swarm I mean open up a bunch of sub agents and start macrotasking', 'as reported by Decrypt, Dec 15',
 'half right: he defined his word. but the agents still don&rsquo;t know who does what',
 'Split this into 5 tasks that don&rsquo;t touch the same files. Give each sub-agent one task. When each one finishes, have it tell me what it changed and what it broke.')]);

S.push(['slide-04', pg(`<div class="wrap">
 <h1>the fixed versions all do the same 3 things: <u>a goal, a limit, a finish line</u></h1>
 <div class="row mt2" style="gap:34px"><div style="width:456px">
   <p>that&rsquo;s a skill, and it takes practice, not 37 agents</p>
   <p class="mt3">Iro turns it into 5 minute lessons that play like a game</p>
   <div class="card mt3"><img src="${f('icon.png')}"><div><div class="t">Iro AI</div><div class="s">Learn AI Skills</div><span class="get">GET</span></div></div></div>
  <img src="${f('iro-match.png')}" style="width:390px;height:720px;object-position:50% 4%;border-radius:28px;border:1.5px solid #e6e4dc"></div></div>`)]);

S.push(['slide-05', fix(3, 'the <u>git thing</u>',
 'Do the git thing', 'as reported by MindStudio and CryptoSlate. he had never heard of Git',
 'the AI can&rsquo;t read your mind about which &ldquo;thing&rdquo;. say what you want saved and why',
 'Set up Git for this project. Save what works right now as the first commit. Then tell me in two lines how to undo my next change if it breaks the game.')]);

S.push(['slide-06', fix(4, 'the <u>interruption</u>',
 'don&rsquo;t speak when I&rsquo;m speaking', 'said to a voice AI that talked over him, as reported by MindStudio',
 'yelling fixes it once. a rule at the start fixes it for the whole chat',
 'When I&rsquo;m talking, just listen. Only answer after I say &ldquo;go&rdquo;, and keep every answer under three sentences.')]);

S.push(['slide-07', fix(5, 'the <u>$8,033 bill</u>',
 'I&rsquo;m overspending on useless prompts but I CANT STOP.', 'his post on Dec 11, as reported by CryptoSlate',
 'vague prompts burn tokens. make the AI size the job before it starts',
 'Before you start, tell me how many steps this will take. If it&rsquo;s more than 10, stop and ask me which part matters most.',
 `<div class="mt2"><img class="shot" src="${f('img-aiusage.jpg')}" style="height:140px;object-position:50% 50%"><div class="cap">his AI usage panel on stream, Dec 12 (Twitch)</div></div>`)]);

S.push(['slide-08', pg(`<div class="wrap" style="top:260px">
 <div class="big" style="font-size:72px">which fix would you <u>steal</u>?</div>
 <p class="mt2" style="font-size:36px;color:#5e5d59">lmk what you think in the comments</p>
 <div class="mt2"><img class="shot" src="${f('img-face-voice.jpg')}" style="height:560px;object-position:50% 55%"><div class="cap">xQc on stream, Dec 12 (Twitch)</div></div></div>`)]);

await render(A, OUT, S);
