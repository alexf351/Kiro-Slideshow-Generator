// "the xQc vibecoding starter pack" (Iro, @tryiro), Fri Dec 18 2026. Classic starter-pack meme, 3 packs:
// 1) xQc's pack (real stream frames + reported facts), 2) the "can't afford 37 agents" pack (Iro here), 3) your boss's AI pack.
// Facts on pack 1 (as reported, not checked against full VODs):
//  37 agents working at once: his live wall on screen, VOD 2956082200 at 06:08:30.
//  $8,033 extra spend: his AI usage panel, same VOD at 06:09:55.
//  Claude, then Codex, ChatGPT voice mode as his interface: MindStudio, Dec 15 2026.
//  "megacook", "swarm it": MindStudio / Decrypt / Neon Gamewall, Dec 15. "Do the git thing": MindStudio + CryptoSlate.
//  asked Claude to fire itself and write a handover: CryptoSlate, Dec 14 (frame at 06:19:41).
//  webcam dodge roll: Twitch clip "how to roll frfr" (VOD 2957890644). Mocap suit: TalkEsport, Dec 16 (image xQc / Kick).
//  "Zero knowledge, Zero lines of code.": CryptoSlate, Dec 14.
// Pack 3 is a generic joke about bosses, about nobody real.
// Run: node build.mjs ..
import { page, render } from './deckkit.mjs';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const A = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(A, '..');
const f = p => `file://${A}/${p}`;
const oai = fs.readFileSync(`${A}/openai.svg`, 'utf8').replace(/<title>.*?<\/title>/, '').replace('height="1em"', 'height="120"').replace('width="1em"', 'width="120"');
const extra = `<style>
.wrap{left:60px;top:150px;width:960px}
.ttl{font-size:60px;font-weight:800;letter-spacing:-1.5px;line-height:1.05;text-align:center}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:36px 24px;margin-top:40px;align-items:center}
.g2{gap:90px 30px;margin-top:90px}
.g2 .ic{width:220px;height:220px;border-radius:50px}
.g2 .q{font-size:58px}
.g2 .lb{font-size:33px}
.it{display:flex;flex-direction:column;align-items:center;text-align:center}
.it img{border-radius:14px}
.lb{font-size:29px;font-weight:600;line-height:1.18;margin-top:12px;letter-spacing:-.3px}
.q{font-size:50px;font-weight:800;line-height:1.05;letter-spacing:-1px}
.ic{width:150px;height:150px;border-radius:34px}
.ics{display:flex;gap:10px;align-items:center}
.ics img{width:130px;height:130px;border-radius:30px}
.ics .o{width:92px;height:92px;border-radius:22px;background:#fff;border:1.5px solid #e4e4e7;display:flex;align-items:center;justify-content:center}
.ft{font-size:28px;color:#9a9893;text-align:center;margin-top:34px}
</style>`;
const pg = b => page(extra + b);
const im = (src, w, h, pos, lb) => `<div class="it"><img src="${f(src)}" style="width:${w}px;height:${h}px;object-fit:cover;object-position:${pos}"><div class="lb">${lb}</div></div>`;
const tx = (q, lb = '') => `<div class="it"><div class="q">${q}</div>${lb ? `<div class="lb">${lb}</div>` : ''}</div>`;
const ic = (src, lb) => `<div class="it"><img class="ic" src="${f(src)}"><div class="lb">${lb}</div></div>`;
const S = [];

S.push(['slide-01', pg(`<div class="wrap">
 <div class="ttl">the xQc vibecoding<br>starter pack</div>
 <div class="grid">
  ${im('img-livewall.jpg', 300, 180, '50% 70%', '37 agents working at once')}
  ${tx('&ldquo;megacook&rdquo;')}
  <div class="it"><div style="background:#151416;border-radius:14px;padding:22px 8px;width:310px;box-sizing:border-box"><img src="${f('img-aiusage.jpg')}" style="width:294px;display:block"></div><div class="lb">$8,033 of extra spend</div></div>
  <div class="it"><div class="ics"><img src="${f('icon-claude.png')}"><img src="${f('icon-chatgpt.png')}"></div><div class="lb">Claude, then Codex, run by ChatGPT voice mode</div></div>
  ${im('img-roll-mid.jpg', 220, 240, '70% 85%', 'doing the dodge roll yourself so the AI gets it')}
  ${tx('&ldquo;swarm it&rdquo;')}
  ${tx('&ldquo;do the git thing&rdquo;', 'had never heard of Git')}
  ${im('img-handoff.jpg', 300, 190, '50% 70%', 'making Claude fire itself and write a handover')}
  ${im('img-mocap.jpg', 260, 240, '28% 25%', 'a full mocap suit')}
 </div>
 <div class="ft">zero lines of code. 81,540 people watching (Dec 13)</div></div>`)]);

S.push(['slide-02', pg(`<div class="wrap">
 <div class="ttl">the &ldquo;can&rsquo;t afford 37 agents&rdquo;<br>vibecoding starter pack</div>
 <div class="grid g2">
  ${ic('icon-claude.png', 'one agent. just one')}
  ${tx('&ldquo;show me the plan first&rdquo;')}
  ${ic('icon.png', 'Iro AI: 5 min a day of prompt practice')}
  ${tx('a goal, a limit, a finish line', 'in every prompt')}
  ${tx('1 commit', 'before every change')}
  ${tx('&ldquo;make the fun part work first&rdquo;')}
 </div>
 <div class="ft">same game. way smaller bill.</div></div>`)]);

S.push(['slide-03', pg(`<div class="wrap">
 <div class="ttl">your boss&rsquo;s<br>AI starter pack</div>
 <div class="grid g2">
  ${ic('icon-copilot.png', 'Copilot, opened once')}
  ${tx('&ldquo;can AI just do this?&rdquo;')}
  ${ic('icon-teams.png', 'a 1 hour meeting about AI')}
  ${tx('&ldquo;let&rsquo;s circle back on AI in Q1&rdquo;')}
  ${ic('icon-excel.png', 'the AI plan, in a spreadsheet')}
  ${ic('icon-chatgpt.png', 'one ChatGPT tab from 2023')}
 </div>
 <div class="ft">which pack are you? lmk what you think in the comments</div></div>`)]);

await render(A, OUT, S);
