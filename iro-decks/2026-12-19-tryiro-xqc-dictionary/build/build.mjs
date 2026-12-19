// "xQc's vibecoding dictionary" (Iro, @tryiro), Sat Dec 19 2026. 1080x1440, white, dictionary-entry layout.
// One of his terms per slide, a real stream frame, and a real line from him "in a sentence" where one was reported.
// Celebrates his words; nothing here corrects him. Iro entry on slide 3.
// Sources (lines as the outlets reported them; not checked against the full VODs):
//  Decrypt (Jose Antonio Lanz, Dec 15 2026): "Tell the other agents when I say swarm I mean open up a bunch of sub agents and start
//   macrotasking"; "My job is to write slop prompt. Do your job. I'll do my job."
//  MindStudio (Dec 15 2026): megacook = "do the best work possible"; rage prompting = "scolding the AI like a slacking employee";
//   "don't speak when I'm speaking"; he had never heard of Git; "Do the git thing" (also CryptoSlate, Dec 14).
//  CryptoSlate (Dec 14 2026): Dec 13 stream title "ASTRA MEGACOOKING TODAY", peak 81,540.
//  Net Influencer (Dec 16 2026): his Dec 12 post "Just got done evaporating the rest of my tokens, tomorrow we're taking a leap forward."
//  "zerg it": the word is reported by Neon Gamewall (Dec 15); the meaning (swarm x10) is what his viewers say. No line quoted.
// Images: frames from xQc's Twitch VOD 2956082200 (Dec 12), the clip "how to roll frfr" (VOD 2957890644) and Dexerto's Dec 11
//  article image, copied from iro-decks/2026-12-17-tryiro-xqc-vibecoding/build. Iro 4.0 icon + practice match screen (iro-assets/iro-4.0).
// Run: node build.mjs ..   (writes slide-01.png ... slide-09.png)
import { page, render } from './deckkit.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
const A = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(A, '..');
const f = p => `file://${A}/${p}`;
const extra = `<style>
@font-face{font-family:DSerif;src:url(file:///usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf)}
@font-face{font-family:DSerifI;src:url(file:///usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf)}
.top{display:flex;align-items:center;gap:16px;font-size:26px;color:#7a7975;letter-spacing:.2px}
.top .av{width:56px;height:56px;border-radius:50%;overflow:hidden;border:1.5px solid #e6e4dc}
.top .av img{width:100%;height:100%}
.hw{font-family:DSerif,serif;font-size:96px;line-height:1.02;letter-spacing:-1px;color:#111;margin-top:38px}
.pr{font-family:DSerifI,serif;font-size:36px;color:#6d6c68;margin-top:14px}
.pr b{font-family:Inter;font-style:normal;font-weight:600;font-size:24px;letter-spacing:1.6px;text-transform:uppercase;color:#b5512f;margin-left:18px}
.rule{height:2px;background:#e6e4dc;margin-top:28px}
.df{font-size:40px;line-height:1.3;margin-top:28px;letter-spacing:-.3px}
.df .n{font-weight:700;margin-right:10px}
.ex{margin-top:28px;border-left:5px solid #b5512f;padding:4px 0 4px 26px}
.ex .k{font-size:22px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#8a8a85}
.ex .q{font-family:DSerifI,serif;font-size:38px;line-height:1.3;color:#2b2a27;margin-top:8px}
.ex .s{font-size:21px;color:#9a9893;margin-top:10px}
.note{font-size:30px;line-height:1.35;color:#5e5d59;margin-top:24px}
.shot{width:880px;border-radius:22px;border:1.5px solid #e6e4dc}
.cap{font-size:20px;color:#9a9893;margin-top:8px}
.big{font-family:DSerif,serif;font-size:104px;line-height:1.0;letter-spacing:-1.5px}
</style>`;
const pg = b => page(extra + b);
const TOP = `<div class="top"><div class="av"><img src="${f('img-face-avatar.jpg')}"></div>xQc&rsquo;s vibecoding dictionary</div>`;
const entry = ({ word, pron, pos, defs, ex, src, note = '', img, h, pos2 = '50% 50%', cap, w = 880 }) => pg(`<div class="wrap" style="top:150px">
 ${TOP}
 <div class="hw">${word}</div>
 <div class="pr">${pron}<b>${pos}</b></div>
 <div class="rule"></div>
 ${defs.map((d, i) => `<div class="df"><span class="n">${defs.length > 1 ? i + 1 : 1}</span>${d}</div>`).join('')}
 ${ex ? `<div class="ex"><div class="k">in a sentence</div><div class="q">&ldquo;${ex}&rdquo;</div><div class="s">${src}</div></div>` : ''}
 ${note ? `<div class="note">${note}</div>` : ''}
 <div style="margin-top:34px"><img class="shot" src="${f(img)}" style="width:${w}px;height:${h}px;object-position:${pos2}"><div class="cap">${cap}</div></div></div>`);
const S = [];

S.push(['slide-01', pg(`<div class="wrap" style="top:190px">
 ${TOP}
 <div class="big" style="margin-top:44px">xQc&rsquo;s vibecoding dictionary</div>
 <p style="font-size:38px;color:#5e5d59;margin-top:30px">every word he used to build a game without writing a line of code</p>
 <div style="margin-top:44px"><img class="shot" src="${f('img-dexerto.jpg')}" style="height:500px;object-position:62% 40%"><div class="cap">xQc in his own Roblox game (image: Dexerto)</div></div></div>`)]);

S.push(['slide-02', entry({ word: 'swarm it', pron: '\\ &#712;sw&#244;rm-it \\', pos: 'verb',
 defs: ['to open a bunch of AI agents and have them all work at once'],
 ex: 'when I say swarm I mean open up a bunch of sub agents and start macrotasking', src: 'xQc on stream, as reported by Decrypt, Dec 15',
 img: 'img-livewall.jpg', h: 400, cap: 'his live wall: 37 agents working at once, Dec 12 (Twitch)' })]);

S.push(['slide-03', pg(`<div class="wrap" style="top:150px">
 ${TOP}
 <div class="hw">Iro</div>
 <div class="pr">\\ &#712;eye-roh \\<b>noun</b></div>
 <div class="rule"></div>
 <div class="df"><span class="n">1</span>an app that teaches you to prompt AI in 5 minute lessons that play like a game</div>
 <div class="note">for anyone who wants to learn the words before they swarm</div>
 <div class="row" style="margin-top:34px;gap:34px;align-items:center">
  <img src="${f('iro-match.png')}" style="width:380px;height:620px;object-position:50% 4%;border-radius:28px;border:1.5px solid #e6e4dc">
  <div class="card" style="width:466px"><img src="${f('icon.png')}"><div><div class="t">Iro AI</div><div class="s">Learn AI Skills</div><span class="get">GET</span></div></div></div></div>`)]);

S.push(['slide-04', entry({ word: 'zerg it', pron: '\\ &#712;z&#601;rg-it \\', pos: 'verb',
 defs: ['to swarm, times ten'],
 note: 'from StarCraft&rsquo;s Zerg, who win by flooding the map. not the same as swarm it. his viewers were very clear about this',
 img: 'img-face-voice.jpg', h: 470, pos2: '50% 35%', cap: 'xQc on stream, Dec 12 (Twitch)' })]);

S.push(['slide-05', entry({ word: 'megacook', pron: '\\ &#712;me-g&#601;-k&#367;k \\', pos: 'verb',
 defs: ['to do the best work possible'],
 ex: 'ASTRA MEGACOOKING TODAY', src: 'his Dec 13 stream title (81,540 people tuned in), as reported by CryptoSlate',
 img: 'img-face-hero.jpg', h: 430, pos2: '50% 30%', cap: 'xQc on stream, Dec 12 (Twitch)' })]);

S.push(['slide-06', entry({ word: 'slop prompt', pron: '\\ &#712;sl&#228;p pr&#228;m(p)t \\', pos: 'noun',
 defs: ['a fast, messy prompt. making it work is the AI&rsquo;s job'],
 ex: 'My job is to write slop prompt. Do your job. I&rsquo;ll do my job.', src: 'xQc on stream, as reported by Decrypt, Dec 15',
 img: 'img-roll-stand.jpg', h: 420, pos2: '50% 0%', cap: 'xQc on stream, December 2026 (Twitch)' })]);

S.push(['slide-07', entry({ word: 'rage prompting', pron: '\\ &#712;r&#257;j pr&#228;m(p)-ti&#331; \\', pos: 'noun',
 defs: ['scolding the AI like a slacking employee until it works'],
 ex: 'don&rsquo;t speak when I&rsquo;m speaking', src: 'to a voice AI that talked over him, as reported by MindStudio, Dec 15',
 img: 'img-face-hero.jpg', h: 360, pos2: '50% 60%', cap: 'xQc on stream, Dec 12 (Twitch)' })]);

S.push(['slide-08', entry({ word: 'do the git thing', pron: '\\ &#712;d&#252; th&#601; &#712;git thi&#331; \\', pos: 'phrase',
 defs: ['to ask the AI for version control. knowing what Git is: optional'],
 ex: 'Do the git thing', src: 'as reported by MindStudio and CryptoSlate. he had never heard of Git',
 img: 'img-handoff.jpg', h: 350, w: 550, pos2: '50% 50%', cap: 'an agent&rsquo;s handover on his stream, Dec 12 (Twitch)' })]);

S.push(['slide-09', pg(`<div class="wrap" style="top:150px">
 ${TOP}
 <div class="hw">evaporate</div>
 <div class="pr">\\ i-&#712;va-p&#601;-r&#257;t \\<b>verb</b></div>
 <div class="rule"></div>
 <div class="df"><span class="n">1</span>to burn through every token you have</div>
 <div class="ex"><div class="k">in a sentence</div><div class="q">&ldquo;Just got done evaporating the rest of my tokens, tomorrow we&rsquo;re taking a leap forward.&rdquo;</div><div class="s">his post on X, Dec 12, as reported by Net Influencer</div></div>
 <div style="margin-top:34px"><img class="shot" src="${f('img-aiusage.jpg')}" style="height:198px"><div class="cap">his AI usage panel on stream, Dec 12 (Twitch)</div></div>
 <p style="font-size:40px;font-weight:600;margin-top:56px;letter-spacing:-.4px">which word did we miss?</p>
 <p style="font-size:32px;color:#5e5d59;margin-top:8px">lmk what you think in the comments</p></div>`)]);

await render(A, OUT, S);
