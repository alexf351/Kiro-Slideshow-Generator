// @tryiro Tue Dec 15: "7 Claude prompts to clear your plate before you log off for the holidays" (classic Fastlane 4:5 white box, kit copied from the Dec 13 deck).
// Run: node build.mjs ..   (writes slide-01.png ... slide-09.png into the deck folder)
import { page, box, cover, prompt, render, f } from './kit.mjs';
const W = 1080, H = 1350, OUT = process.argv[2] || '..';
const S = [];
S.push(['slide-01', cover(W, H, 'corporate-tv-0017.jpg', '7 Claude prompts to clear your plate before you log off for the holidays', '(save these. i just got promoted.)', { pos: '50% 30%', hy: 0.5, sy: 0.7 })]);
S.push(['slide-02', prompt(W, H, 'corporate-tv-0006.jpg', 1, 'The Loose Ends Sweep', "Here's my to-do list and every open thread: [paste]. Tell me what has to get done before I'm out, what can wait until January, and who I need to tell.", { pos: '55% 50%', cy: 0.64 })]);
S.push(['slide-03', prompt(W, H, 'corporate-tv-0024.jpg', 2, 'The Handoff Doc', "I'm out from [date] to [date]. Turn these notes into a one-page handoff for [coworker]: what's in progress, who to ask, and what to do if something breaks.", { pos: '50% 40%', cy: 0.66 })]);
S.push(['slide-04', page(W, H, 'iro-phone-coach.jpg', `<div class="wrap" data-c="0.075">${box('want to get this good at prompting?', 44)}</div>
  <div class="wrap" data-c="0.86"><img class="ico" src="${f('iro.png')}">${box("Iro AI. 5-minute lessons that play like a game, so you learn how to talk to AI instead of copying prompts", 40, 1.45)}</div>`, '50% 20%')]);
S.push(['slide-05', prompt(W, H, 'corporate-tv-0027.jpg', 3, 'The Out-of-Office', "Write my out-of-office reply. I'm back on [date]. Say who to contact for anything urgent, keep it warm, and keep it under 50 words.", { pos: '50% 50%', cy: 0.66 })]);
S.push(['slide-06', prompt(W, H, 'corporate-tv-0038.jpg', 4, 'The Boss Update', "Write a short end-of-year update to my boss: my 3 biggest wins this quarter, what's on track for January, and one thing I need from them.", { pos: '45% 40%', cy: 0.66 })]);
S.push(['slide-07', prompt(W, H, 'corporate-tv-0028.jpg', 5, 'The Polite No', "Someone just asked me to take on [request] before the break. Write a kind reply that says it has to wait until January and offers one small thing I can do now.", { pos: '40% 40%', cy: 0.68 })]);
S.push(['slide-08', prompt(W, H, 'corporate-tv-0039.jpg', 6, 'The January Me Note', "Here's where every project stands: [paste]. Write a note to January me with the first 3 things to do when I'm back, so I don't lose a whole day catching up.", { pos: '50% 35%', cy: 0.68 })]);
S.push(['slide-09', prompt(W, H, 'corporate-tv-0030.jpg', 7, 'The Guilt-Free Logoff', "Here's everything I finished this year: [paste]. Write the one-line message I send my team before I log off, then remind me why it's fine to actually rest.", { pos: '50% 100%', cy: 0.68 })]);
await render(OUT, W, H, S);
