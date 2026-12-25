# @tryiro Fri Dec 25: "How to explain AI to your family at Christmas dinner" (new test: one line per relative, Iro slide 4).
# White box look copied from the Dec 21 quiet week build (PIL). Full-bleed Unsplash photos, TikTok Sans 600, one white rounded box per line.
# Run: python3 build.py  (writes slide-01.png ... slide-08.png into the deck folder)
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

def cover(name, hook, sub, pos=(0.5, 0.5), hy=0.5, sy=0.7):
    img = bg(name, pos); block(img, hook, 64, 1.42, hy); block(img, sub, 40, 1.5, sy, maxw=960); return img


def person(name, who, line, pos=(0.5, 0.5), cy=0.5, end=None):
    """who = the relative (title box), line = what to say to them."""
    img = bg(name, pos)
    d = ImageDraw.Draw(img); f = font(50)
    t1 = wrap_balanced(d, who, font(46), 860); t2 = wrap_balanced(d, line, f, 820 - 44)
    h1 = len(t1) * 46 * 1.5; h2 = len(t2) * 50 * 1.43; gap = 34
    top = H * cy - (h1 + gap + h2) / 2
    block(img, who, 46, 1.5, (top + h1 / 2) / H, maxw=860)
    block(img, line, 50, 1.43, (top + h1 + gap + h2 / 2) / H)
    if end: block(img, end, 40, 1.5, 0.86, maxw=960)
    return img

def rounded(im, r):
    s = 4; m = Image.new('L', (im.width * s, im.height * s), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width * s - 1, im.height * s - 1), r * s, fill=255)
    im = im.convert('RGBA'); im.putalpha(m.resize(im.size, Image.LANCZOS)); return im

def shadowed(img, im, x, y, r, blur=16, op=120):
    p = blur * 3; sh = Image.new('L', (im.width + 2 * p, im.height + 2 * p), 0)
    ImageDraw.Draw(sh).rounded_rectangle((p, p, p + im.width, p + im.height), r, fill=op)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    img.paste(Image.new('RGB', sh.size, 'black'), (x - p, y - p + 8), sh); img.paste(im, (x, y), im)

def iro_slide():
    img = bg('tree.jpg', (0.5, 0.0))
    block(img, 'Mom, who actually wants to learn it', 46, 1.5, 0.075, maxw=960)
    sc = Image.open(HERE + '/iro-match.png').convert('RGB'); h = 800; w = round(sc.width * h / sc.height)
    sc = rounded(sc.resize((w, h), Image.LANCZOS), 44); b = 13
    fr = rounded(Image.new('RGB', (w + 2 * b, h + 2 * b), (18, 18, 20)), 56); fr.paste(sc, (b, b), sc)
    shadowed(img, fr, (W - fr.width) // 2, 160, 56, 22, 150)
    ic = rounded(Image.open(HERE + '/iro.png').convert('RGB').resize((104, 104), Image.LANCZOS), 24)
    block(img, "Put Iro AI on her phone. 5-minute lessons that play like a game. She can do one before dessert.", 46, 1.43, 0.86, maxw=860)
    shadowed(img, ic, (W + fr.width) // 2 - 60, 160 + h - 60, 24, 8, 120)
    return img

S = [
 cover('toast.jpg', 'How to explain AI to your family at Christmas dinner', '(one line per relative)', pos=(0.5, 0.0), hy=0.60, sy=0.765),
 person('plate.jpg', 'Grandma, who thinks it\'s a robot', '"It read a huge chunk of the internet and now it guesses the next word. Like you finishing Grandpa\'s sentences."', cy=0.55),
 person('candles.jpg', 'The uncle who read one article about it', '"Picture an intern. Fast, confident, and sometimes completely wrong."', pos=(0.5, 0.3)),
 iro_slide(),
 person('goblet.jpg', 'Dad, who says it\'s just Google', '"Google gives you ten links. This gives you one answer, so check it like directions from a stranger."', pos=(0.5, 0.2)),
 person('tort.jpg', 'The little cousin using it for homework', '"It\'s a calculator that sometimes makes up numbers. You still have to know the math."', pos=(0.5, 0.55)),
 person('lights.jpg', 'The aunt who says please and thank you to it', '"Never stop doing that. If the robots take over, you\'re the only one here who\'s safe."', cy=0.42),
 person('food.jpg', 'The cousin who\'s "building something with AI"', 'Do not ask a follow-up question. Pass the potatoes.', pos=(0.5, 0.75), cy=0.4, end='Which one is at your table?'),
]
for i, im in enumerate(S, 1):
    im.save(f'{OUT}/slide-{i:02d}.png')
print('rendered', len(S))
