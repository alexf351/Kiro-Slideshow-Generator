// "the guy who built Claude Code just shared how he uses it now" (Iro, @tryiro), Thu Dec 24 2026.
// Builder-authority format (same structure as the Dec 2 Karpathy, Dec 11 Andrew Ng and Dec 23 Jensen Huang decks).
// Every quote is verbatim from Boris Cherny's Dec 23 2026 X thread; tip numbers in ../credits.md. The "try this" prompts are ours.
// Run: node build.mjs ..   (writes slide-01.png ... slide-07.png into the deck folder)
import { page, render, box } from './deckkit.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const A = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(A, '..');
const f = p => `file://${A}/${p}`;
const extra = `<style>
h1{font-size:51px}
.who{display:flex;align-items:center;gap:22px}
.who img{width:96px;height:96px;border-radius:50%;flex:none}
.who .n{font-size:36px;font-weight:600;letter-spacing:-.4px;line-height:1.15}
.who .r{font-size:27px;color:#7a7975;margin-top:4px}
.q{width:880px;border-left:6px solid #d97757;padding:6px 0 6px 28px}
.q .tx{font-size:38px;line-height:1.36;color:#1f1e1d}
.q .sr{font-size:24px;color:#8a8a85;margin-top:16px}
.big{font-size:77px;font-weight:600;line-height:1.06;letter-spacing:-2.6px}
.cr{font-size:33px;line-height:1.28}
.cr .y{display:block;font-size:26px;font-weight:600;letter-spacing:1px;color:#c15f3c;margin-bottom:4px}
.lb{font-size:24px;font-weight:600;letter-spacing:1.5px;color:#8a8a85;text-transform:uppercase;margin-bottom:14px}
.pr{width:880px;border-radius:24px;padding:26px 30px;font-size:34px;line-height:1.38}
.pr .k{font-size:24px;font-weight:700;letter-spacing:1.5px;margin-bottom:10px}
.bad{background:#fbefed;color:#6d4a45}.bad .k{color:#c0392b}
.good{background:#ebf6ee;color:#1f1e1d}.good .k{color:#1e8449}
.lgs{display:flex;gap:20px}
.lgw{width:160px;text-align:center;font-size:24px;color:#5e5d59}
.lgi{width:104px;height:104px;border-radius:24px;border:1.5px solid #e4e4e7;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;overflow:hidden}
.lgi svg{width:60px;height:60px}
.lgi img{width:100%;height:100%}
.st{display:flex;align-items:center;gap:24px;width:880px;padding:20px 0;border-top:1.5px solid #ecebe6}
.st:last-child{border-bottom:1.5px solid #ecebe6}
.st .a{width:300px;font-size:32px;color:#8a8a85;line-height:1.28}
.st .ar{font-size:36px;color:#d97757}
.st .b{width:470px;font-size:34px;line-height:1.28}
</style>`;
const pg = b => page(extra + b);
const BC = `<div class="who"><img src="${f('boris-avatar.png')}"><div><div class="n">Boris Cherny</div><div class="r">creator of Claude Code</div></div></div>`;
const q = (t, n) => `<div class="q"><div class="tx">&ldquo;${t}&rdquo;</div><div class="sr">tip ${n} of 12, on X, Dec 23</div></div>`;
const tryIt = t => `<div class="lb">try this</div>${box(t)}`;
const svg = (n, hex) => fs.readFileSync(`${A}/${n}.svg`, 'utf8').replace('<svg ', `<svg fill="#${hex}" `);
const lg = (inner, name) => `<div class="lgw"><div class="lgi">${inner}</div>${name}</div>`;
const S = [];

S.push(['slide-01', pg(`<div class="wrap" style="top:200px">
 <div class="big">the guy who built<br>Claude Code just shared<br><u>how he uses it now</u></div>
 <div class="row" style="gap:44px;align-items:center;margin-top:46px">
  <img src="${f('boris-cover.png')}" style="width:480px;height:540px;border-radius:30px">
  <div style="width:356px;display:flex;flex-direction:column;gap:34px">
   <div class="cr"><span class="y">2024</span>Boris Cherny creates Claude Code</div>
   <div class="cr"><span class="y">DEC 23, 2026</span>he posts 12 tips on how he works today</div>
   <div class="cr"><span class="y">HIS WORDS</span>&ldquo;different than how I used it a year ago&rdquo;</div>
  </div></div>
 <p style="font-size:40px;margin-top:36px">the 5 you can use without writing code</p></div>`)]);

S.push(['slide-02', pg(`<div class="wrap">
 ${BC}
 <h1 class="mt1">1. he names the goal, <u>not the steps</u></h1>
 <div class="pr bad mt2"><div class="k">HIS BAD PROMPT</div>&ldquo;audit every unit test in tests/unit/ and run them 5 times to find flaky tests. record results in results.txt. then start a new agent to check each result.&rdquo;</div>
 <div class="pr good" style="margin-top:20px"><div class="k">HIS GOOD PROMPT</div>&ldquo;fix the root causes for all our flakies. use the data from ci to find flakes. be exhaustive. do it weekly.&rdquo;</div>
 <p class="mt1">flaky tests = checks that randomly fail. he says what done looks like, Claude works out the rest</p>
 <p style="font-size:24px;color:#8a8a85;margin-top:20px">tip 6 of 12, on X, Dec 23. bad prompt shortened</p></div>`)]);

S.push(['slide-03', pg(`<div class="wrap">
 ${BC}
 <h1 class="mt1">2. he makes Claude <u>check its work</u></h1>
 <div class="mt2">${q('Your results will be way better if Claude can verify its work.', 4)}</div>
 <p class="mt1">for him that means Claude opens the app and tests it. for you it's a file to check against</p>
 <div class="mt1">${tryIt("before you show me this, check every number and name against the file i attached. fix what's wrong and tell me what you changed")}</div></div>`)]);

S.push(['slide-04', pg(`<div class="wrap">
 <h1>tips don't stick <u>without practice</u></h1>
 <p class="mt1">5 minutes a day is enough to start</p>
 <div class="row mt2" style="gap:34px"><div style="width:456px">
   <p>Iro is short AI lessons that play like a game</p>
   <p class="mt3">there's a <u>whole path for Claude</u>, plus ChatGPT, Gemini and more</p>
   <div class="card mt3"><img src="${f('icon.png')}"><div><div class="t">Iro AI</div><div class="s">Learn AI Skills</div><span class="get">GET</span></div></div></div>
  <img src="${f('iro-paths.jpg')}" style="width:390px;height:700px;border-radius:28px;border:1.5px solid #e6e4dc"></div></div>`)]);

S.push(['slide-05', pg(`<div class="wrap">
 ${BC}
 <h1 class="mt1">3. wrong answer? he <u>adds context</u></h1>
 <div class="mt2">${q('what is the context Claude would have needed to do this better?', 7)}</div>
 <p class="mt1">so he connects it to the tools he works in:</p>
 <div class="lgs" style="margin-top:26px">
  ${lg(`<img src="${f('slack.png')}">`, 'Slack')}${lg(svg('googledocs', '4285F4'), 'Google Docs')}${lg(svg('github', '181717'), 'GitHub')}${lg(svg('googlebigquery', '669DF6'), 'BigQuery')}${lg(svg('datadog', '632CA6'), 'Datadog')}
 </div>
 <div class="mt1">${tryIt("what would you need to see to do this better? list it, and i'll send it over")}</div></div>`)]);

S.push(['slide-06', pg(`<div class="wrap">
 ${BC}
 <h1 class="mt1">4. he puts Claude <u>on a schedule</u></h1>
 <div class="mt2">${q('Routines are a way for Claude to do work on a schedule, without you having to check in.', 5)}</div>
 <p class="mt1">he uses them for the boring weekly stuff. to start one, just ask Claude</p>
 <div class="mt1">${tryIt("every friday at 3pm, go through my calendar and notes and draft my status update. keep it to 5 lines")}</div></div>`)]);

S.push(['slide-07', pg(`<div class="wrap">
 ${BC}
 <h1 class="mt1">5. he asks for things<br><u>he thinks are too hard</u></h1>
 <div class="mt2">${q('this is one I think people get wrong the most', 12)}</div>
 <p class="mt1">take what you were about to ask, then go bigger:</p>
 <div style="margin-top:26px">
  <div class="st"><div class="a">fix this slide</div><div class="ar">&rarr;</div><div class="b">build the whole deck from my notes</div></div>
  <div class="st"><div class="a">answer this email</div><div class="ar">&rarr;</div><div class="b">draft replies to everything i missed this week</div></div>
 </div>
 <p class="mt1">can't do it yet? &ldquo;just try again in a month or two&rdquo;</p>
 <p class="mt1">which one are you trying first?</p></div>`)]);

await render(A, OUT, S);
