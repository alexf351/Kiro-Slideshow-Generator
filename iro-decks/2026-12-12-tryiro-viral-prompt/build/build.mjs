// @tryiro Sat Dec 12 12pm: "this ChatGPT prompt went viral" breakdown (classic Fastlane 4:5).
// Prompt: Tom Morgan on X, Oct 2024; Sam Altman reposted it with "love this" (TechRadar, Oct 14, 2024).
// Run: node build.mjs ..
import { page, box, cover, render, f } from './kit.mjs';
const W = 1080, H = 1350, OUT = process.argv[2] || '..';
const two = (bg, a, b, o = {}) => page(W, H, bg, `<div class="wrap" data-c="${o.cy || 0.62}">${box(a, o.ts || 46)}
   <div style="height:22px"></div>${box(b, o.ps || 44, 1.43)}</div>`, o.pos);
const S = [];
S.push(['slide-01', cover(W, H, 'corporate-tv-0029.jpg', 'this ChatGPT prompt went viral', '(Sam Altman reposted it: "love this")', { pos: '50% 30%', hy: 0.62, sy: 0.75, hs: 70 })]);
S.push(['slide-02', two('corporate-tv-0016.jpg', 'the prompt:', '"From all of our interactions what is one thing that you can tell me about myself that I may not know about myself"', { pos: '50% 30%', cy: 0.66 })]);
S.push(['slide-03', two('corporate-tv-0019.jpg', 'why it works', "ChatGPT can remember your past chats, so it answers from everything you've told it. And \"may not know\" stops it from repeating the obvious.", { pos: '50% 40%', cy: 0.66 })]);
S.push(['slide-04', page(W, H, 'iro-phone-match.jpg', `<div class="wrap" data-c="0.09">${box('most people copy prompts. the best answers come from knowing why they work', 42)}</div>
  <div class="wrap" data-c="0.86"><img class="ico" src="${f('iro.png')}">${box("Iro AI teaches that in 5-minute lessons that play like a game", 40, 1.45)}</div>`, '50% 20%')]);
S.push(['slide-05', two('corporate-tv-0023.jpg', 'the problem: the answer often comes back vague and nice. add this line:', '"Be specific. Point to what I said that shows it. Don\'t soften it."', { pos: '50% 40%', cy: 0.6 })]);
S.push(['slide-06', two('corporate-tv-0014.jpg', 'the better version:', '"From all of our interactions, what is one thing you can tell me about myself that I may not know? Be specific, point to what I said that shows it, and don\'t soften it."', { pos: '50% 30%', cy: 0.66 })]);
S.push(['slide-07', two('corporate-tv-0030.jpg', 'no chat history yet?', 'Paste 5 messages or emails you wrote this week, then ask the same question. It works in Claude too.', { pos: '50% 30%', cy: 0.7 })]);
await render(OUT, W, H, S);
