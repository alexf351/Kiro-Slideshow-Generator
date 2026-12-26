# alexlearns Sat Dec 26 TEST: "what your most used app says about your IQ", 2 slides, 1080x1920. No Iro in this deck.
# Curve copied from iro-decks/2026-12-26-tryiro-ai-app-iq-curve (itself a copy of @ben.growth999's IQ bell curve), moved to 9:16 and the alexlearns gold and cream.
# Cover: two phones drawn here (no photo, no hands).
# Run: python3 build.py
import json, math, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); W, HT = 1080, 1920
GOLD = (229, 206, 160); BG = (246, 239, 224); INK = (18, 14, 8); RED = (190, 52, 40); BLUE = (30, 92, 160); GREY = (112, 104, 90)
NEW = ('snapchat', 'wikipedia', 'chess')
WHITE = ('youtube', 'googlemaps', 'chatgpt', 'applemusic', 'notes', 'amazon', 'temu', 'snapchat')
cfg = json.load(open(H + '/deck.json'))
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)

def icon(key, size):
    im = Image.open(f'{H}/icons/icon-{key}.png').convert('RGB'); d = int(im.width * (.03 if key in NEW else .045))
    im = im.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

def phone(spec, w, turn):                       # a plain drawn phone, no hands
    key, name, t = spec; S = 4; sw, sh = 393 * S, 852 * S; e = 13 * S; r = 6 * S
    wall = np.linspace([72, 50, 30], [24, 16, 10], sh)[:, None, :].repeat(sw, 1)
    sc = Image.fromarray(wall.astype('uint8'), 'RGB').convert('RGBA'); d = ImageDraw.Draw(sc)
    d.rounded_rectangle((134 * S, 14 * S, 259 * S, 50 * S), radius=18 * S, fill=(4, 4, 4, 255))
    d.text((sw / 2, 190 * S), 'most used app', font=F('Inter', 'Medium', 33 * S), fill=(214, 196, 168), anchor='mm')
    sc.alpha_composite(icon(key, 220 * S), ((sw - 220 * S) // 2, 240 * S))
    d.text((sw / 2, 518 * S), name, font=F('InterDisplay', 'SemiBold', 54 * S), fill='white', anchor='mm')
    d.text((sw / 2, 590 * S), t, font=F('InterDisplay', 'Medium', 54 * S), fill=(236, 200, 132), anchor='mm')
    rm = Image.new('L', (sw, sh), 0); ImageDraw.Draw(rm).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=55 * S, fill=255); sc.putalpha(rm)
    P = 90 * S; o = Image.new('RGBA', (sw + 2 * P, sh + 2 * P), (0, 0, 0, 0)); d = ImageDraw.Draw(o); q = e + r
    for y0, y1 in ((190, 226), (262, 330), (346, 414)): d.rounded_rectangle((P - q - 4 * S, P + y0 * S, P, P + y1 * S), radius=3 * S, fill=(92, 80, 64, 255))
    d.rounded_rectangle((P + sw, P + 280 * S, P + sw + q + 4 * S, P + 390 * S), radius=3 * S, fill=(92, 80, 64, 255))
    d.rounded_rectangle((P - q, P - q, P + sw + q, P + sh + q), radius=74 * S, fill=(122, 106, 84, 255))
    d.rounded_rectangle((P - e, P - e, P + sw + e, P + sh + e), radius=68 * S, fill=(6, 6, 6, 255))
    o.alpha_composite(sc, (P, P)); k = w / (sw + 2 * q)
    return o.rotate(turn, Image.BICUBIC, expand=True).resize((round((o.rotate(turn, expand=True)).width * k), round((o.rotate(turn, expand=True)).height * k)), Image.LANCZOS)

def cover():
    c = Image.new('RGB', (W, HT), GOLD); d = ImageDraw.Draw(c)
    for t, s, y in cfg['cover']:
        f = F('InterDisplay', 'ExtraLight', s); assert d.textlength(t, font=f) <= 860, (t, d.textlength(t, font=f))
        d.text((540, y), t, font=f, fill=INK, anchor='ms')
    S = 3; b = Image.new('RGB', (W * S, 60 * S), GOLD); e = ImageDraw.Draw(b)          # red to blue arrow
    for x in range(190, 890): 
        t = (x - 190) / 700; e.rectangle((x * S, 28 * S, x * S + S, 32 * S), fill=tuple(int(p + (q - p) * t) for p, q in zip(RED, BLUE)))
    e.polygon([(150 * S, 30 * S), (192 * S, 8 * S), (192 * S, 52 * S)], fill=RED); e.polygon([(930 * S, 30 * S), (888 * S, 8 * S), (888 * S, 52 * S)], fill=BLUE)
    c.paste(b.resize((W, 60), Image.LANCZOS), (0, 690))
    for t, x, col in ((cfg['left'], 277, RED), (cfg['right'], 803, BLUE)): d.text((x, 822), t, font=F('InterDisplay', 'Regular', 74), fill=col, anchor='ms')
    for side, cx, turn in (('left', 292, 5), ('right', 788, -5)):
        p = phone(cfg['phones'][side], 372, turn); x, y = int(cx - p.width / 2), 1310 - p.height // 2
        sh = Image.new('RGBA', c.size, (60, 40, 10, 0)); blk = Image.new('RGBA', p.size, (60, 40, 10, 255)); blk.putalpha(p.split()[3].point(lambda v: int(v * .34))); sh.paste(blk, (x, y + 22), blk)
        sh = sh.filter(ImageFilter.GaussianBlur(26)); c.paste(sh, (0, 0), sh); c.paste(p, (x, y), p)
    c.save(H + '/slide-01.jpg', quality=95)

DY = 180                                       # the 3:4 original sits this far down on the 9:16 page
X = lambda iq: 72 + (iq - 64) * 8.4
BASE, PEAK = 1130 + DY, 480 + DY
Y = lambda iq: BASE - (BASE - PEAK) * math.exp(-((iq - 100) ** 2) / (2 * 16.0 ** 2))
def curve():
    S = 2; s = Image.new('RGB', (W * S, HT * S), BG); d = ImageDraw.Draw(s)
    for a, b, col in ((64, 85, (246, 205, 193)), (85, 115, (248, 226, 170)), (115, 130, (208, 228, 196)), (130, 166, (201, 217, 238))):
        pts = [(X(a + (b - a) * i / 80) * S, Y(a + (b - a) * i / 80) * S) for i in range(81)]
        d.polygon(pts + [(X(b) * S, BASE * S), (X(a) * S, BASE * S)], fill=col)
    d.line([(X(64 + 102 * i / 400) * S, Y(64 + 102 * i / 400) * S) for i in range(401)], fill=INK, width=3 * S, joint='curve')
    d.line((X(64) * S, BASE * S, X(166) * S, BASE * S), fill=INK, width=3 * S)
    for iq in (70, 85, 100, 115, 130, 145, 160):
        d.line((X(iq) * S, BASE * S, X(iq) * S, (BASE + 11) * S), fill=INK, width=3 * S)
        d.text((X(iq) * S, (BASE + 40) * S), str(iq), font=F('InterDisplay', 'Medium', 26 * S), fill=INK, anchor='ms')
    for iq, t in cfg['bands']:
        for i, l in enumerate(t.split('\n')): d.text((X(iq) * S, (BASE + 74 + i * 26) * S), l, font=F('Inter', 'Light', 23 * S), fill=GREY, anchor='ms')
    d.text((72 * S, 372 * S), cfg['header'], font=F('InterDisplay', 'ExtraLight', 70 * S), fill=INK, anchor='ls')
    d.text((72 * S, 1470 * S), cfg['footer'], font=F('InterDisplay', 'ExtraLight', 54 * S), fill=INK, anchor='ls')
    T = 84; LF = F('Inter', 'Regular', 23 * S); boxes = []
    for k, l, x, y in cfg['items']:
        y += DY; d.text((x * S, (y + T + 25) * S), l, font=LF, fill=INK, anchor='ms'); w = d.textlength(l, font=LF) / S
        boxes += [(l, x - w / 2, y + T + 6, x + w / 2, y + T + 30), (l, x - T / 2, y, x + T / 2, y + T)]
    s = s.resize((W, HT), Image.LANCZOS)
    for k, l, x, y in cfg['items']:
        p = icon(k, T); s.paste(p, (x - T // 2, y + DY), p)
        if k in WHITE: ImageDraw.Draw(s).rounded_rectangle((x - T // 2, y + DY, x + T // 2 - 1, y + DY + T - 1), radius=19, outline=(216, 206, 186), width=1)
    s.save(H + '/slide-02.jpg', quality=95)
    for i, a in enumerate(boxes):               # report anything that touches or leaves the safe area
        if a[1] < 58 or a[3] > 942 or a[2] < 400 or a[4] > BASE: print('edge', a)
        for b in boxes[i + 1:]:
            if a[0] != b[0] and a[1] - 3 < b[3] and b[1] - 3 < a[3] and a[2] < b[4] and b[2] < a[4]: print('overlap', a[0], '/', b[0])
    print(len(cfg['items']), 'items')

if __name__ == '__main__': cover(); curve()
