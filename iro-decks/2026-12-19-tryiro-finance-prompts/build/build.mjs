// "If you work in finance and still prompt like this, it's a big mistake" (Iro, @tryiro), Sat Dec 19 2026. NEW TEST.
// Call-out-the-exact-group hook (from the Dec 18 scout), corporate lane. 1080x1440.
// Cover: full-bleed Wolf of Wall Street still, hook in one white rounded box, the "like this" prompt in a Claude chat box.
// Slides: the lazy ask in a grey box vs the better prompt in a Claude chat box (capital C). Iro slide 3.
// All prompts are ours. No claims about any person. Photos from iro-assets/library/corporate-tv (0021 cover, 0029 end).
// Run: node build.mjs ..   (writes slide-01.png ... slide-08.png)
import { page, render, box } from './deckkit.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
const A = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(A, '..');
const f = p => `file://${A}/${p}`;
const extra = `<style>
.bg{position:absolute;left:0;top:0;width:1080px;height:1440px;object-fit:cover}
.hook{background:#fff;border-radius:30px;padding:34px 38px;font-size:56px;font-weight:600;line-height:1.16;letter-spacing:-1px;color:#111;box-shadow:0 10px 40px rgba(0,0,0,.25)}
.num{font-size:28px;font-weight:700;letter-spacing:2px;color:#b5512f;text-transform:uppercase}
.tag{display:inline-flex;align-items:center;gap:10px;font-size:22px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;padding:8px 18px;border-radius:999px}
.bad{background:#fdecea;color:#c0392b}.good{background:#e8f6ec;color:#1e8a44}
.his{width:880px;background:#f4f3ef;border:1.5px dashed #cfccc2;border-radius:26px;padding:24px 28px;margin-top:14px}
.his .tx{font-size:38px;line-height:1.3;color:#3d3d3a}
.why{font-size:33px;line-height:1.34;color:#5e5d59}
.cb .tx{font-size:31px}
.bar{margin-top:16px}
.shot{width:880px;border-radius:24px;border:1.5px solid #e6e4dc}
.big{font-size:76px;font-weight:600;line-height:1.08;letter-spacing:-1.6px}
</style>`;
const pg = b => page(extra + b);
const fix = (n, title, lazy, why, better) => pg(`<div class="wrap" style="top:200px">
 <div class="num">${n} of 5</div>
 <h1 style="margin-top:14px;font-size:66px;font-weight:600;letter-spacing:-1px">${title}</h1>
 <div class="mt2"><span class="tag bad">&#10005; how most people ask</span>
  <div class="his"><div class="tx">${lazy}</div></div></div>
 <p class="why mt2">${why}</p>
 <div class="mt2"><span class="tag good">&#10003; ask it like this</span><div style="margin-top:14px">${box(better)}</div></div></div>`);
const S = [];

S.push(['slide-01', pg(`<img class="bg" src="${f('cover.jpg')}">
 <div class="wrap" style="top:470px">
  <div class="hook">If you work in finance and still prompt like this, it&rsquo;s a big mistake</div>
  <div style="margin-top:26px">${box('summarize this 10-K')}</div></div>`)]);

S.push(['slide-02', fix(1, 'the 10-K',
 'summarize this 10-K',
 'you get a book report. you wanted the numbers',
 'You&rsquo;re a credit analyst. From this 10-K, put revenue, EBITDA, total debt and cash for the last 3 years in a table. Then give me the 3 biggest risks, one line each. Cite the page for every number.')]);

S.push(['slide-03', pg(`<div class="wrap" style="top:200px">
 <h1 style="font-size:58px;font-weight:500">every fix in this post does the same 4 things: <u>a role, a task, a format, proof</u></h1>
 <div class="row mt2" style="gap:34px"><div style="width:456px">
   <p>that&rsquo;s a skill, and you get it with reps</p>
   <p class="mt3">Iro turns it into 5 minute lessons that play like a game</p>
   <div class="card mt3"><img src="${f('icon.png')}"><div><div class="t">Iro AI</div><div class="s">Learn AI Skills</div><span class="get">GET</span></div></div></div>
  <img src="${f('iro-match.png')}" style="width:390px;height:720px;object-position:50% 4%;border-radius:28px;border:1.5px solid #e6e4dc"></div></div>`)]);

S.push(['slide-04', fix(2, 'budget vs actual',
 'why did expenses go up this quarter',
 'with no data and no limits, Claude will guess. and it guesses with confidence',
 'Here&rsquo;s our Q3 budget vs actual. Find the 5 biggest variances in dollars. Write one sentence on each that a CFO would accept. If the data can&rsquo;t explain one, say so. Don&rsquo;t guess.')]);

S.push(['slide-05', fix(3, 'the broken formula',
 'fix my formula',
 'Claude can&rsquo;t see your sheet. show it the formula, the error and what&rsquo;s in the cells',
 'This XLOOKUP returns #N/A on 40 of 500 rows. I&rsquo;ll paste the formula and 3 rows that fail. Tell me the most likely cause, then give me the fixed formula.')]);

S.push(['slide-06', fix(4, 'the model review',
 'check my model',
 '&ldquo;looks good&rdquo; is not a review. give it a checklist and make it find problems',
 'Act as a skeptical VP reviewing my model. Check that the balance sheet balances every year, that debt paydown ties to cash flow, and that the exit assumptions are reasonable. List every issue with the cell. Don&rsquo;t fix anything yet.')]);

S.push(['slide-07', fix(5, 'the client email',
 'write an email to the client about the delay',
 'you&rsquo;ll get three paragraphs of sorry. say what the email has to do',
 'Write a 4 sentence email telling a client the closing moves from March 3 to March 17. Lead with the new date, give one reason, skip the long apology. Calm and direct.')]);

S.push(['slide-08', pg(`<div class="wrap" style="top:230px">
 <div class="big">which one are you <u>stealing</u> first?</div>
 <p class="mt2" style="font-size:36px;color:#5e5d59">lmk what you think in the comments</p>
 <div class="mt2"><img class="shot" src="${f('end.jpg')}" style="height:640px;object-position:50% 35%"></div></div>`)]);

await render(A, OUT, S);
