// "how Jensen Huang actually uses AI" (Iro, @tryiro), Wed Dec 23 2026.
// Builder-authority format (same structure as the Dec 2 Karpathy and Dec 11 Andrew Ng decks), plus a real photo.
// Every quote is verbatim with where and when he said it; sources in ../credits.md. The "try this" prompts are ours.
// Run: node build.mjs ..   (writes slide-01.png ... slide-07.png into the deck folder)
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
.q{width:880px;border-left:6px solid #76b900;padding:6px 0 6px 28px}
.q .tx{font-size:36px;line-height:1.36;color:#1f1e1d}
.q .sr{font-size:24px;color:#8a8a85;margin-top:16px}
.big{font-size:104px;font-weight:600;line-height:1.05;letter-spacing:-3px}
.cr{font-size:33px;line-height:1.28}
.cr .y{display:block;font-size:26px;font-weight:600;letter-spacing:1px;color:#5b8f00;margin-bottom:4px}
.lgs{display:flex;gap:22px}
.lgi{width:92px;height:92px;border-radius:21px;overflow:hidden;border:1.5px solid #e4e4e7;flex:none}
.lgi img{width:100%;height:100%;transform:scale(1.08)}
.ai{display:flex;align-items:center;gap:28px;width:880px;padding:20px 0;border-top:1.5px solid #ecebe6}
.ai:last-child{border-bottom:1.5px solid #ecebe6}
.ai .n{font-size:28px;color:#7a7975}
.ai .d{font-size:37px;line-height:1.25;margin-top:2px}
</style>`;
const pg = b => page(extra + b);
const JH = `<div class="who"><img src="${f('jensen-avatar.jpg')}"><div><div class="n">Jensen Huang</div><div class="r">co-founder and CEO of Nvidia</div></div></div>`;
const q = (t, src) => `<div class="q"><div class="tx">&ldquo;${t}&rdquo;</div><div class="sr">${src}</div></div>`;
const lg = n => `<div class="lgi"><img src="${f(n + '.png')}"></div>`;
const ai = (n, name, d) => `<div class="ai">${lg(n)}<div><div class="n">${name}</div><div class="d">${d}</div></div></div>`;
const CNN = 'on CNN, July 2025', TR = 'TechRadar, September 2025', MI = 'Milken Institute conference, May 2025';
const S = [];

S.push(['slide-01', pg(`<div class="wrap" style="top:170px">
 <div class="big">how Jensen Huang <u>actually uses AI</u></div>
 <div class="row mt1" style="gap:44px;align-items:center;margin-top:48px">
  <img src="${f('jensen-cover.jpg')}" style="width:480px;height:540px;border-radius:30px">
  <div style="width:356px;display:flex;flex-direction:column;gap:34px">
   <div class="cr"><span class="y">1993</span>co-founded Nvidia</div>
   <div class="cr"><span class="y">2025</span>Nvidia became the first $4 trillion company</div>
   <div class="cr"><span class="y">HOW OFTEN</span>&ldquo;literally every single day&rdquo;</div>
  </div></div>
 <p class="mt1" style="font-size:40px">5 habits, all in his own words</p>
 <p style="font-size:19px;color:#a3a29d;margin-top:22px">photo: Anders Eidesvik, CC BY 4.0, cropped</p></div>`)]);

S.push(['slide-02', pg(`<div class="wrap">
 ${JH}
 <h1 class="mt1">he asks <u>more than one AI</u></h1>
 <div class="mt2">${q('I ask the same question of multiple AIs. And I ask them to compare each other&rsquo;s notes and then, you know, give me the best of all the answers.', CNN)}</div>
 <p class="mt1">his four:</p>
 <div class="lgs" style="margin-top:20px">${['chatgpt', 'gemini', 'perplexity', 'grok'].map(lg).join('')}</div>
 <div class="mt1">${tryBox("another AI gave me this answer to the same question: [paste]. what did it get right that you missed? now give me the best version of both")}</div></div>`)]);

S.push(['slide-03', pg(`<div class="wrap">
 ${JH}
 <h1 class="mt1">he doesn't take <u>the first answer</u></h1>
 <div class="mt2">${q('Usually what I do is I say, are you sure this is the best answer you can provide?', CNN)}</div>
 <p class="mt1">you can steal that one word for word</p>
 <div class="mt3">${tryBox("are you sure this is the best answer you can provide? tell me what's weak about it, then fix it")}</div></div>`)]);

S.push(['slide-04', pg(`<div class="wrap">
 <h1>the skill isn't <u>picking the right AI</u></h1>
 <p class="mt1">it's knowing what to ask, and when to push back on the answer</p>
 <div class="row mt2" style="gap:34px"><div style="width:456px">
   <p>that's what Iro teaches. 5 minute lessons that play like a game</p>
   <p class="mt3">tell it what you want to get good at and it <u>builds the path</u></p>
   <div class="card mt3"><img src="${f('icon.png')}"><div><div class="t">Iro AI</div><div class="s">Learn AI Skills</div><span class="get">GET</span></div></div></div>
  <img src="${f('iro-create.jpg')}" style="width:390px;height:700px;object-position:50% 4%;border-radius:28px;border:1.5px solid #e6e4dc"></div></div>`)]);

S.push(['slide-05', pg(`<div class="wrap">
 ${JH}
 <h1 class="mt1">each AI gets <u>a different job</u></h1>
 <div class="mt1">
 ${ai('gemini', 'Gemini', '&ldquo;a bit more technical&rdquo;')}
 ${ai('grok', 'Grok', '&ldquo;more artistic&rdquo;')}
 ${ai('perplexity', 'Perplexity', '&ldquo;fast information access&rdquo;')}
 ${ai('chatgpt', 'ChatGPT', '&ldquo;for near-everyday use, I really enjoy using ChatGPT&rdquo;')}
 </div>
 <p style="font-size:24px;color:#8a8a85;margin-top:24px">${TR}</p></div>`)]);

S.push(['slide-06', pg(`<div class="wrap">
 ${JH}
 <h1 class="mt1">new topic? he starts <u>like he's 12</u></h1>
 <div class="mt2">${q('start by explaining it to me like I&rsquo;m a 12-year-old, and then work your way up into, you know, into a doctorate level over time', MI)}</div>
 <p class="mt1">he said he uses it &ldquo;as a tutor every day&rdquo;</p>
 <div class="mt3">${tryBox("explain [topic] like i'm 12. when i say next, go one level harder. stop at expert")}</div></div>`)]);

S.push(['slide-07', pg(`<div class="wrap">
 ${JH}
 <h1 class="mt1">he doesn't ask it to <u>think for him</u></h1>
 <div class="mt2">${q('I&rsquo;m not asking it to think for me. I&rsquo;m asking it to teach me things that I don&rsquo;t know or help me solve problems that I otherwise wouldn&rsquo;t be able to solve reasonably.', CNN)}</div>
 <div class="mt1">${tryBox("don't give me the answer yet. teach me how to work it out, then check mine")}</div>
 <p class="mt1">which one are you stealing first?</p></div>`)]);

await render(A, OUT, S);
