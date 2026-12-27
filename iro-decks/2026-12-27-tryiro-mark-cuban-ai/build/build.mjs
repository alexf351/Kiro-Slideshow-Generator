// "Mark Cuban had 60 AI apps on his phone. here's how he uses AI" (Iro, @tryiro), Sun Dec 27 2026.
// Builder-authority format (Karpathy, Andrew Ng, Jensen Huang, Boris Cherny decks). Every quote is his, with where and when; sources in ../credits.md.
// The "try this" prompts are ours. Run: node build.mjs ..   (needs /tmp/render with @sparticuz/chromium@131 and puppeteer-core@23)
import { page, render, tryBox } from './deckkit.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
const A = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(A, '..');
const f = p => `file://${A}/${p}`;
const extra = `<style>
.who{display:flex;align-items:center;gap:22px}
.who img{width:96px;height:96px;border-radius:50%;flex:none}
.who .n{font-size:36px;font-weight:600;letter-spacing:-.4px;line-height:1.15}
.who .r{font-size:27px;color:#7a7975;margin-top:4px}
.q{width:880px;border-left:6px solid #1d6fd8;padding:6px 0 6px 28px}
.q .tx{font-size:38px;line-height:1.36;color:#1f1e1d}
.q .sr{font-size:24px;color:#8a8a85;margin-top:16px}
.big{font-size:88px;font-weight:600;line-height:1.06;letter-spacing:-2.6px}
.cr{font-size:33px;line-height:1.28}
.cr .y{display:block;font-size:26px;font-weight:600;letter-spacing:1px;color:#1d6fd8;margin-bottom:4px}
.lgs{display:flex;gap:22px}
.lgi{width:92px;height:92px;border-radius:21px;overflow:hidden;border:1.5px solid #e4e4e7;flex:none;background:#fff}
.lgi img{width:100%;height:100%;transform:scale(1.08)}
.lgi.pad{display:flex;align-items:center;justify-content:center}.lgi.pad img{width:56px;height:56px;transform:none}
</style>`;
const pg = b => page(extra + b);
const MC = `<div class="who"><img src="${f('cuban-avatar.jpg')}"><div><div class="n">Mark Cuban</div><div class="r">investor, co-founder of Cost Plus Drugs</div></div></div>`;
const q = (t, src) => `<div class="q"><div class="tx">&ldquo;${t}&rdquo;</div><div class="sr">${src}</div></div>`;
const lg = n => `<div class="lgi"><img src="${f(n + '.png')}"></div>`;
const S = [];

S.push(['slide-01', pg(`<div class="wrap" style="top:170px">
 <div class="big">Mark Cuban had <u>60 AI apps</u> on his phone. here's how he uses AI</div>
 <div class="row" style="gap:44px;align-items:center;margin-top:48px">
  <img src="${f('cuban-cover.jpg')}" style="width:480px;height:540px;border-radius:30px">
  <div style="width:356px;display:flex;flex-direction:column;gap:34px">
   <div class="cr"><span class="y">SAYS WHO</span>Emma Grede of Skims, who had him on her podcast (2025)</div>
   <div class="cr"><span class="y">HOW MUCH HE USES IT</span>&ldquo;It&rsquo;s insane how much I use it right now.&rdquo;</div>
  </div></div>
 <p class="mt1" style="font-size:40px">5 things to steal, with his own words</p>
 <p style="font-size:19px;color:#a3a29d;margin-top:18px">photo: Bea Phi, CC BY-SA 4.0, cropped</p></div>`)]);

S.push(['slide-02', pg(`<div class="wrap">
 ${MC}
 <h1 class="mt1">AI reads his <u>contracts first</u></h1>
 <p class="mt3">his prompt is one question:</p>
 <div class="mt3">${q('Where are they f***ing me over and what should I do about it?', 'a16z podcast, October 2026')}</div>
 <p class="mt1">works on a lease, a job offer or a gym membership too</p>
 <div class="mt3">${tryBox("here's the contract: [paste]. which parts are bad for me? quote each line, explain it simply, and tell me what to ask for instead")}</div></div>`)]);

S.push(['slide-03', pg(`<div class="wrap">
 ${MC}
 <h1 class="mt1">he makes AIs <u>check each other</u></h1>
 <div class="mt2">${q('Hey, one of your peers came out and said this about this contract, what do you think?', 'a16z podcast, October 2026')}</div>
 <p class="mt1">he&rsquo;s even held phones next to each other so the AIs could talk while he listened in</p>
 <p class="mt3" style="font-size:28px;color:#7a7975">AIs he&rsquo;s named using:</p>
 <div class="lgs" style="margin-top:16px">${['chatgpt', 'gemini', 'grok', 'claude'].map(lg).join('')}</div>
 <div class="mt1">${tryBox("another AI said this about the same thing: [paste]. where is it wrong, and what did it catch that you missed?")}</div></div>`)]);

S.push(['slide-04', pg(`<div class="wrap">
 <h1>you don't need <u>60 AI apps</u></h1>
 <p class="mt1">you need to know what to ask the ones you already have</p>
 <div class="row mt2" style="gap:34px"><div style="width:456px">
   <p>that's what Iro teaches. 5 minute lessons that play like a game</p>
   <p class="mt3">this one: <u>match each AI</u> to what it does best</p>
   <div class="card mt3"><img src="${f('icon.png')}"><div><div class="t">Iro AI</div><div class="s">Learn AI Skills</div><span class="get">GET</span></div></div></div>
  <img src="${f('iro-match.jpg')}" style="width:390px;height:700px;object-position:50% 0%;border-radius:28px;border:1.5px solid #e6e4dc"></div></div>`)]);

S.push(['slide-05', pg(`<div class="wrap">
 ${MC}
 <h1 class="mt1">his agents <u>keep watch for him</u></h1>
 <div class="mt2">${q('I hadn&rsquo;t read a nonfiction book in 25 years. And the only reason I had the time to do it was I have these agents.', 'The Diary Of A CEO, October 2026')}</div>
 <p class="mt1">they watch the big healthcare companies and tell him when one gets sued or bids on something</p>
 <div class="mt3">${tryBox("every monday, check the news on [company or topic]. only tell me what changed since last week, with links")}</div></div>`)]);

S.push(['slide-06', pg(`<div class="wrap">
 ${MC}
 <h1 class="mt1">he built a tool by <u>describing it</u></h1>
 <div class="row mt2" style="gap:24px;align-items:center"><div class="lgi pad"><img src="${f('replit.svg')}"></div><p style="width:760px">he told Replit he wanted to compare pharmacy prices and get alerts when they change</p></div>
 <div class="mt1">${q('Within a few minutes, it had the first pass of the software.', 'High Performance podcast, June 2025')}</div>
 <p class="mt1">then he ran it again and again with new ideas</p>
 <div class="mt3">${tryBox("build me a simple page that [does one thing]. make the smallest version first, then ask me what to change")}</div></div>`)]);

S.push(['slide-07', pg(`<div class="wrap">
 ${MC}
 <h1 class="mt1">he sees <u>2 types of AI users</u></h1>
 <div class="mt2">${q('There are generally 2 types of LLM users, those that use it to learn everything, and those that use it so they don&rsquo;t have to learn anything', 'his post on X, February 2026')}</div>
 <p class="mt1">and he still tells you to &ldquo;be careful and talk to an expert&rdquo;</p>
 <div class="mt3">${tryBox("don't just give me the answer. teach me how you got it, then quiz me on it")}</div>
 <p class="mt1">be honest, which type are you?</p></div>`)]);

await render(A, OUT, S);
