# @tryiro Mon Dec 21 (NEW TEST): "things that should be illegal at work", rapid-fire work grievances as a wall of text.
# Fastlane white box look (box helpers copied from the Dec 20 insanely competent part 3 build). 20 grievances over two
# slides, Iro as one plain line in the list (no. 8), same styling as the rest. Full-bleed photo, TikTok Sans 600, one white
# rounded box per line. Run: python3 build.py  (writes slide-01.png ... slide-09.png into the deck folder)
import os
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
W, H = 1080, 1350
def font(size):
    f = ImageFont.truetype(HERE + '/fonts/tiktok-600.woff2', size); f.set_variation_by_axes([600]); return f

def bg(name, pos=(0.5, 0.5)):
    return ImageOps.fit(Image.open(HERE + '/' + name).convert('RGB'), (W, H), Image.LANCZOS, centering=pos)

def wrap_balanced(d, text, f, maxw):
    words = text.split()
    def greedy(width):
        lines, cur = [], ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) <= width or not cur: cur = t
            else: lines.append(cur); cur = w
        lines.append(cur); return lines
    base = greedy(maxw); n = len(base); best = base
    # text-wrap: balance: shrink the width while the line count stays the same
    w = maxw
    while w > 200:
        w -= 10; t = greedy(w)
        if len(t) != n: break
        best = t
    return best

def block(img, text, size, lh, cy, maxw=820 - 44):
    """Draw centered lines, each on its own white rounded box (TikTok text style). cy = centre as fraction of H."""
    d = ImageDraw.Draw(img); f = font(size)
    lines = wrap_balanced(d, text, f, maxw)
    line_h = size * lh; total = line_h * len(lines)
    top = H * cy - total / 2
    asc, desc = f.getmetrics()
    for i, ln in enumerate(lines):
        tw = d.textlength(ln, font=f)
        mid = top + i * line_h + line_h / 2
        x0 = W / 2 - tw / 2 - 22; x1 = W / 2 + tw / 2 + 22
        y0 = mid - size * 0.62 - 1; y1 = mid + size * 0.62 + 2
        d.rounded_rectangle((x0, y0, x1, y1), radius=14, fill='white')
    for i, ln in enumerate(lines):
        mid = top + i * line_h + line_h / 2
        d.text((W / 2, mid + 1), ln, font=f, fill='black', anchor='mm')
    return top, top + total

from PIL import ImageEnhance
def dim(img, k=0.55): return ImageEnhance.Brightness(img).enhance(k)

def cover(name, hook, sub, pos=(0.5, 0.5), hy=0.5, sy=0.66):
    img = bg(name, pos); block(img, hook, 70, 1.42, hy); block(img, sub, 40, 1.5, sy, maxw=960); return img

def wall(name, items, start, pos=(0.5, 0.5)):
    img = dim(bg(name, pos)); d = ImageDraw.Draw(img); f = font(38); lh = 38 * 1.55; gap = 14
    rows = [wrap_balanced(d, f'{start + i}. {t}', f, 900) for i, t in enumerate(items)]
    total = sum(len(r) for r in rows) * lh + gap * (len(rows) - 1)
    y = (H - total) / 2 + 20
    for r in rows:
        for ln in r:
            tw = d.textlength(ln, font=f); mid = y + lh / 2
            d.rounded_rectangle((90 - 18, mid - 38 * .62, 90 + tw + 18, mid + 38 * .62 + 2), 12, fill='white')
            d.text((90, mid + 1), ln, font=f, fill='black', anchor='lm'); y += lh
        y += gap
    return img

A = ['"quick call?" at 4:57pm', 'meetings that should have been an email', '"per my last email"', 'reply-all "thanks!"',
     'cameras on at 8am', '"let\'s circle back" with no date', '"can you just..." (it\'s never just)',
     'being told to "use AI more" with zero training (5 min a day on iro fixed that one)', 'a 40-slide deck for 3 numbers', '"it\'s a fun team-building thing"']
B = ['"we\'re like a family here"', 'a Monday 8am meeting invite sent Sunday night', '"small favor" that takes 3 days',
     '"as discussed" (it was not discussed)', '6 people cc\'d on a yes or no question', 'meetings over lunch',
     '"urgent" with no deadline', '"stretch opportunity" with no raise', 'green dot on Slack = you\'re free, apparently', 'the printer']

S = [
 cover('corporate-tv-0032.jpg', 'things that should be illegal at work', '(be honest, which one got you)', pos=(0.45, 0.4)),
 wall('corporate-tv-0006.jpg', A, 1, pos=(0.75, 0.5)),
 wall('corporate-tv-0033.jpg', B, 11, pos=(0.5, 0.5)),
 cover('corporate-tv-0025.jpg', "comment the one you'd ban first", '(if it\'s the printer, we get it)', pos=(0.5, 0.4)),
]
for i, im in enumerate(S, 1):
    im.save(f'{OUT}/slide-{i:02d}.png')
print('rendered', len(S))
