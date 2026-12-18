// "20 Claude prompts that feel like cheating" (Iro, @tryiro), Fri Dec 18 2026.
// New format test: the whole list crammed onto one static screen (Dec 17 scout lead, @pinnacleaisolutions ~64x, n=1).
// Slide 1 = all 20 prompts at once, slide 2 = Iro, slide 3 = one prompt in a Claude chat box + comment ask.
// All prompts written by us. Run: node build.mjs ..
import { page, render, box } from './deckkit.mjs';
import path from 'path'; const A = path.resolve(process.argv[2] || '..');
const f = n => `file://${new URL('.', import.meta.url).pathname}${n}`;
const extra = `<style>
.hd{position:absolute;left:60px;top:150px;width:960px;display:flex;align-items:center;gap:22px}
.hd img{width:78px;height:78px;border-radius:18px}
.hd h1{font-size:50px;font-weight:700;letter-spacing:-.8px;line-height:1.08}
.ls{position:absolute;left:60px;top:268px;width:960px;display:grid;grid-template-columns:1fr 1fr;gap:12px 16px}
.it{border:1.5px solid #dedcd1;border-radius:16px;padding:10px 14px 11px;background:#fff;box-shadow:0 3px 10px rgba(31,30,29,.05)}
.it .n{font-size:19.5px;font-weight:700;color:#111;letter-spacing:-.2px}
.it .n b{color:#d97757;font-weight:800;margin-right:6px}
.it .p{font-size:18px;line-height:1.3;color:#3d3d3a;margin-top:3px}
</style>`;
const pg = b => page(extra + b);
const P = [
 ['the pre-send check', 'Read my email as the person getting it. What will annoy them?'],
 ['the meeting killer', 'Turn this meeting invite into 3 questions I can answer by email.'],
 ['the boss translator', 'What is my boss actually asking for here? Give me the real ask in one line.'],
 ['the first day explainer', 'Explain this doc like it&rsquo;s my first day, then quiz me with 3 questions.'],
 ['the devil&rsquo;s advocate', 'Argue against my plan as hard as you can. Then tell me which point is real.'],
 ['the formula fixer', 'Write the Excel formula for this, then explain it in one sentence.'],
 ['the inbox sorter', 'Sort these emails into: reply today, reply this week, ignore.'],
 ['the half cut', 'Cut this in half without losing a single fact.'],
 ['the tie breaker', 'I&rsquo;m stuck between these two. Ask me 5 questions, then pick one.'],
 ['the update my manager reads', 'Turn my messy notes into a 5 line update. Decisions first.'],
 ['the other side', 'Play the other side of this negotiation. Push back like they would.'],
 ['the 7 day plan', 'Give me a 7 day plan to learn this, 20 minutes a day.'],
 ['the kind but clear', 'Help me say this kindly without watering it down.'],
 ['the question first', 'Before you answer, ask me 3 questions that would make your answer better.'],
 ['the 2 weeks later', 'What&rsquo;s missing from this plan that will bite me in 2 weeks?'],
 ['the interview decoder', 'Read this job post. What will they actually grill me on?'],
 ['the tone check', 'Does this sound passive aggressive? Rewrite it so it doesn&rsquo;t.'],
 ['the thread recap', 'Summarize this thread: what was decided, who owns what, what&rsquo;s still open.'],
 ['the 1 to 10', 'Rate this from 1 to 10 and tell me the one change that gets it to a 9.'],
 ['the teach it back', 'I&rsquo;ll explain this to you. Tell me exactly what I got wrong.'],
];
const S = [];
S.push(['slide-01', pg(`<div class="hd"><img src="${f('claude.png')}"><h1>20 Claude prompts that feel like cheating</h1></div>
<div class="wrap ls">${P.map(([n, p], i) => `<div class="it"><div class="n"><b>${i + 1}</b>${n}</div><div class="p">&ldquo;${p}&rdquo;</div></div>`).join('')}</div>`)]);

S.push(['slide-02', pg(`<div class="wrap">
 <h1>all 20 work for the same reason: they give Claude <u>a goal, a limit and a finish line</u></h1>
 <div class="row mt2" style="gap:34px"><div style="width:456px">
   <p>writing prompts like that is a skill you can practice</p>
   <p class="mt3">Iro turns it into 5 minute lessons that play like a game</p>
   <div class="card mt3"><img src="${f('icon.png')}"><div><div class="t">Iro AI</div><div class="s">Learn AI Skills</div><span class="get">GET</span></div></div></div>
  <img src="${f('iro-match.png')}" style="width:390px;height:720px;object-position:50% 4%;border-radius:28px;border:1.5px solid #e6e4dc"></div></div>`)]);

S.push(['slide-03', pg(`<div class="wrap">
 <h1>if you only try one, start with <u>#14</u></h1>
 <div class="mt2">${box('Before you answer, ask me 3 questions that would make your answer better.')}</div>
 <p class="mt1">it turns a generic answer into one built for your exact situation</p>
 <p class="mt1">which number are you trying first? lmk what you think in the comments</p></div>`)]);
await render(A, A, S);
