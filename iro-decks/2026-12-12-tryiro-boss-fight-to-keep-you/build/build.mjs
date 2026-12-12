// @tryiro Sat Dec 12 4pm: work habits, modeled on the Aug 28 work habits post (43K). Classic Fastlane 4:5.
// Run: node build.mjs ..
import { page, box, cover, render, f } from './kit.mjs';
const W = 1080, H = 1350, OUT = process.argv[2] || '..';
const habit = (bg, n, title, text, o = {}) => page(W, H, bg, `<div class="wrap" data-c="${o.cy || 0.64}">${box(`${n}. ${title}`, o.ts || 48)}
   <div style="height:22px"></div>${box(text, o.ps || 42, 1.43)}</div>`, o.pos);
const S = [];
S.push(['slide-01', cover(W, H, 'corporate-tv-0002.jpg', '7 work habits that make your boss fight to keep you', '(save these. i just got promoted.)', { pos: '50% 30%', hy: 0.52, sy: 0.71 })]);
S.push(['slide-02', habit('corporate-tv-0005.jpg', 1, 'You answer first, explain second', 'Lead with the yes, the no or the number. The context comes after, if they ask for it.', { pos: '50% 30%' })]);
S.push(['slide-03', habit('corporate-tv-0034.jpg', 2, 'You send the update before anyone asks', '3 lines every Friday: done, next, blocked. Nobody ever has to chase you.', { pos: '40% 50%' })]);
S.push(['slide-04', habit('corporate-tv-0027.jpg', 3, 'You bring 2 options, not a problem', "Then you say which one you'd pick and why.", { pos: '50% 50%' })]);
S.push(['slide-05', page(W, H, 'iro-phone-map.jpg', `<div class="wrap" data-c="0.085">${box('4. You actually know how to use AI', 48)}</div>
  <div class="wrap" data-c="0.86"><img class="ico" src="${f('iro.png')}">${box("not copy-pasting prompts. real skill. Iro AI teaches it in 5-minute lessons that play like a game", 40, 1.45)}</div>`, '50% 20%')]);
S.push(['slide-06', habit('corporate-tv-0036.jpg', 5, 'You write down what you agreed', '"Just to confirm: X by Friday, I own Y." One message ends every "I thought you said".', { pos: '50% 30%', cy: 0.7 })]);
S.push(['slide-07', habit('corporate-tv-0001.jpg', 6, 'You make your manager look good', "Before their big meeting, you send them the 3 numbers they'll get asked about.", { pos: '50% 40%', cy: 0.7 })]);
S.push(['slide-08', habit('corporate-tv-0013.jpg', 7, 'You flag problems early, with a date', '"This might slip. Here\'s the new date and what I need." Bad news early builds trust. Bad news late kills it.', { pos: '50% 50%' })]);
await render(OUT, W, H, S);
