// @tryiro Sat Dec 12 8am: "insanely competent" Claude prompts, fresh set (classic Fastlane 4:5).
// Run: node build.mjs ..   (writes slide-01.png ... slide-09.png into the deck folder)
import { page, box, cover, prompt, render, f } from './kit.mjs';
const W = 1080, H = 1350, OUT = process.argv[2] || '..';
const S = [];
S.push(['slide-01', cover(W, H, 'corporate-tv-0035.jpg', '7 Claude prompts that make you look insanely competent at work', '(save these. i just got promoted.)', { pos: '50% 40%', hy: 0.5, sy: 0.7 })]);
S.push(['slide-02', prompt(W, H, 'corporate-tv-0008.jpg', 1, 'The Pre-Mortem', "It's 3 months from now and [project] failed. Write the 5 most likely reasons, then tell me which one I can still prevent this week.", { pos: '50% 30%', cy: 0.62 })]);
S.push(['slide-03', prompt(W, H, 'corporate-tv-0012.jpg', 2, 'The 2-Minute Answer', "My boss just asked me about [topic] and I have 2 minutes. Give me the answer in 3 sentences, plus the one number I should have ready.", { pos: '50% 40%', cy: 0.66 })]);
S.push(['slide-04', page(W, H, 'iro-phone-coach.jpg', `<div class="wrap" data-c="0.075">${box('want to write prompts like these yourself?', 44)}</div>
  <div class="wrap" data-c="0.86"><img class="ico" src="${f('iro.png')}">${box("Iro AI. 5-minute lessons that play like a game. it teaches you how to talk to AI, not just what to paste", 40, 1.45)}</div>`, '50% 20%')]);
S.push(['slide-05', prompt(W, H, 'corporate-tv-0015.jpg', 3, 'The Exec Summary', "Rewrite this update for a VP reading it on their phone: [paste]. 3 bullets max, with the decision I need in bold at the top.", { pos: '50% 30%', cy: 0.68 })]);
S.push(['slide-06', prompt(W, H, 'corporate-tv-0006.jpg', 4, 'The Stakeholder Map', "Here's my project: [describe]. List everyone it affects, what each person cares about, and who I should talk to first so nobody gets surprised.", { pos: '62% 50%', cy: 0.6 })]);
S.push(['slide-07', prompt(W, H, 'corporate-tv-0020.jpg', 5, 'The Smart Question', "I have a meeting about [topic] and I barely know it. Give me 3 questions to ask that make me sound like I've worked on this for years.", { pos: '50% 40%', cy: 0.7 })]);
S.push(['slide-08', prompt(W, H, 'corporate-tv-0038.jpg', 6, 'The Spreadsheet Translator', "Here's a spreadsheet: [paste]. Tell me the 3 things my boss will care about, and the one number that looks wrong.", { pos: '48% 50%', cy: 0.66 })]);
S.push(['slide-09', prompt(W, H, 'corporate-tv-0017.jpg', 7, 'The Tradeoff Table', "I'm choosing between [option A] and [option B]. Make a table of cost, time, risk and who it affects, then tell me which you'd pick and why.", { pos: '50% 40%', cy: 0.68 })]);
await render(OUT, W, H, S);
