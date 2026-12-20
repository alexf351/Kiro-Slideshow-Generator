# Maya Sun Dec 20: copy of @ben.growth999 "Iceberg of Mentalmaxxing things" (2 slides).
# Slide 1: pale page, "Iceberg of" / drawn head silhouette with an iceberg inside / "Mentalmaxxing things".
# Slide 2: "how deep did you go?" + a drawn iceberg in 5 tiers, Fluent emoji per item, Iro at the deepest tier (where the original puts its app).
# Run: python3 build.py  (reads deck.json, template/ and em/ next to this file; writes slide-01.jpg and slide-02.jpg)
import json, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); EM = HERE + '/em/'
BG = (237, 242, 235); INK = (14, 18, 12)
W, H = 1080, 1350
def FD(w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf', s)
def FI(w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))
tpl2 = Image.open(HERE + '/template/slide-02.png').convert('RGB')

def put_center(img, txt, font, cx, top, color=INK, sx=1.0):
    b = font.getbbox(txt); w = b[2] + 4; h = font.size * 2
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text((2, 0), txt, font=font, fill=255)
    if sx != 1.0: m = m.resize((max(1, int(w * sx)), h), Image.LANCZOS)
    img.paste(Image.new('RGB', m.size, color), (int(cx - m.width / 2), int(top - b[1])), m)
def put_left(img, txt, font, x, top, color=INK):
    b = font.getbbox(txt); w = b[2] + 4; h = font.size * 2
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text((2, 0), txt, font=font, fill=255)
    img.paste(Image.new('RGB', m.size, color), (int(x - 2), int(top - b[1])), m)

def catmull(pts, n=14, closed=True):
    out = []; P = pts + pts[:3] if closed else pts
    for i in range(len(pts) if closed else len(pts) - 3):
        p0, p1, p2, p3 = P[i], P[i + 1], P[i + 2], P[i + 3]
        for k in range(n):
            t = k / n; t2 = t * t; t3 = t2 * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append((x, y))
    return out

def vgrad(w, h, top, bot):
    a = np.linspace(0, 1, h)[:, None, None]
    arr = (np.array(top)[None, None, :] * (1 - a) + np.array(bot)[None, None, :] * a)
    return Image.fromarray(np.repeat(arr, w, 1).astype('uint8'), 'RGB')

def faceted(draw, poly, seed, light=(246, 251, 255), mid=(214, 234, 248), dark=(170, 207, 232), S=1):
    """fill a polygon with random light/dark triangles from a centre point, like a low-poly ice block"""
    rnd = random.Random(seed)
    cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly)
    draw.polygon([(x * S, y * S) for x, y in poly], fill=mid)
    for i in range(len(poly)):
        a = poly[i]; b = poly[(i + 1) % len(poly)]
        j = (cx + rnd.uniform(-30, 30), cy + rnd.uniform(-30, 30))
        col = rnd.choice([light, mid, dark, light])
        draw.polygon([(a[0] * S, a[1] * S), (b[0] * S, b[1] * S), (j[0] * S, j[1] * S)], fill=col)

# ---------------- slide 1 ----------------
S = 4
HEAD = [(150, 470), (152, 410), (118, 352), (88, 285), (80, 215), (95, 148), (132, 92), (186, 55), (246, 44),
        (300, 54), (340, 84), (362, 128), (370, 176), (368, 210), (382, 240), (400, 268), (384, 280), (386, 296),
        (378, 304), (384, 318), (372, 330), (374, 350), (356, 366), (316, 372), (306, 404), (316, 470)]
BUN = (92, 120, 52)   # hair bun at the back of the head (x, y, r)
cw, ch = 460, 480
mask = Image.new('L', (cw * S, ch * S), 0); md = ImageDraw.Draw(mask)
md.polygon([(x * S, y * S) for x, y in catmull(HEAD)], fill=255)
md.ellipse(((BUN[0] - BUN[2]) * S, (BUN[1] - BUN[2]) * S, (BUN[0] + BUN[2]) * S, (BUN[1] + BUN[2]) * S), fill=255)
WL = 190   # waterline
art = Image.new('RGB', (cw * S, ch * S), (0, 0, 0))
art.paste(vgrad(cw * S, WL * S, (172, 218, 246), (140, 200, 240)), (0, 0))
art.paste(vgrad(cw * S, (ch - WL) * S, (20, 140, 205), (10, 110, 180)), (0, WL * S))
ad = ImageDraw.Draw(art)
# iceberg: tip above the waterline, bigger block below
tip = [(190, WL), (205, 150), (222, 132), (236, 110), (252, 124), (266, 118), (282, 150), (300, WL)]
body = [(178, WL), (300, WL), (318, 236), (312, 288), (290, 336), (262, 372), (236, 386), (214, 360), (196, 318), (172, 276), (166, 232)]
faceted(ad, body, 7, light=(205, 232, 248), mid=(170, 214, 240), dark=(120, 186, 228), S=S)
faceted(ad, tip, 3, S=S)
# waterline shine
ad.rectangle((0, (WL - 2) * S, cw * S, (WL + 2) * S), fill=(196, 230, 250))
rnd = random.Random(11)
for _ in range(60):   # small bubbles
    x = rnd.uniform(150, 330); y = rnd.uniform(WL + 10, 420); r = rnd.uniform(0.8, 2.2)
    ad.ellipse(((x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S), fill=(200, 236, 255))
sc1 = cfg.get('head_scale', 1.0); ow, oh = int(cw * sc1), int(ch * sc1)
art = art.resize((ow, oh), Image.LANCZOS); mask = mask.resize((ow, oh), Image.LANCZOS)
c = Image.new('RGB', (W, H), BG)
hx, hy = cfg.get('head_x', 300), cfg.get('head_y', 330)
c.paste(art, (hx, hy), mask)
t = cfg['cover']
put_center(c, t[0], FD('ExtraLight', 172), 541, cfg.get('t0_top', 175))
put_center(c, t[1], FD('ExtraLight', 150), 541, cfg.get('t1_top', 935))
put_center(c, t[2], FD('ExtraLight', 150), 541, cfg.get('t2_top', 1062))
c.save(HERE + '/slide-01.jpg', quality=95)

# ---------------- slide 2 ----------------
s = Image.new('RGB', (W, H), BG)
S = 3
big = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0)); bd = ImageDraw.Draw(big)
LINES = [345, 600, 858, 1115]          # tier dividers
TIP = [(215, 345), (250, 300), (300, 268), (360, 250), (420, 212), (470, 168), (520, 120), (560, 92), (600, 118),
       (650, 160), (700, 150), (740, 205), (790, 262), (845, 300), (880, 345)]
BODY = [(150, 345), (930, 345), (952, 420), (930, 520), (960, 600), (945, 700), (968, 760), (935, 858), (952, 960),
        (900, 1060), (880, 1115), (860, 1180), (800, 1250), (720, 1300), (600, 1318), (480, 1305), (380, 1268),
        (330, 1200), (300, 1115), (235, 1040), (205, 960), (150, 858), (170, 760), (140, 640), (160, 600), (120, 500), (140, 420)]
# tip: white-grey faceted ice
faceted(bd, TIP, 21, light=(250, 252, 255, 255), mid=(226, 234, 242, 255), dark=(198, 212, 226, 255), S=S)
# body: blue underwater gradient
bm = Image.new('L', (W * S, H * S), 0); ImageDraw.Draw(bm).polygon([(x * S, y * S) for x, y in catmull(BODY, 8)], fill=255)
grad = vgrad(W * S, H * S, (150, 205, 235), (70, 150, 205)).convert('RGBA')
rndb = random.Random(5); gd = ImageDraw.Draw(grad)
for _ in range(26):   # lighter ice facets inside the body
    x = rndb.uniform(180, 900); y = rndb.uniform(360, 1290); r = rndb.uniform(40, 110)
    pts = [(x + r * math.cos(a), y + r * 0.6 * math.sin(a)) for a in sorted(rndb.uniform(0, 6.28) for _ in range(5))]
    gd.polygon([(px * S, py * S) for px, py in pts], fill=(185, 222, 244, 255) if rndb.random() < .5 else (125, 185, 225, 255))
grad = grad.filter(ImageFilter.GaussianBlur(10))
gd2 = ImageDraw.Draw(grad)
for y in LINES:   # white tier lines across the body (clipped to the body by the mask)
    gd2.rectangle((0, (y - 2) * S, W * S, (y + 2) * S), fill=(255, 255, 255, 255))
big.paste(grad, (0, 0), bm)
big = big.resize((W, H), Image.LANCZOS)
s.paste(big, (0, 0), big)

def iro_icon(size):
    m = Image.new('L', (360, 360), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 359, 359), radius=80, fill=255)
    im = tpl2.crop((279, 244, 369, 334)).convert('RGBA'); im.putalpha(m.resize((90, 90), Image.LANCZOS))
    return im.resize((size, size), Image.LANCZOS) if size < 90 else im
def icon(name, box):
    if name == 'iro': return iro_icon(90)
    im = Image.open(EM + name + '.png').convert('RGBA'); im = im.crop(im.getbbox())
    sc = min(box / im.width, box / im.height); return im.resize((int(im.width * sc), int(im.height * sc)), Image.LANCZOS)

lab = FI('Light', 30)
for tier in cfg['tiers']:
    y_icon = tier['icon_y']; box = tier.get('box', 96)
    for it in tier['items']:
        cx = it['x']
        ic = icon(it['icon'], it.get('box', box))
        s.paste(ic, (int(cx - ic.width / 2), int(y_icon - ic.height / 2)), ic)
        lines = it['label'].split('\n'); fs = it.get('size', 30)
        f = FI('Light', fs); top = y_icon + box / 2 + 8
        for i, L in enumerate(lines):
            put_center(s, L, f, cx, top + i * (fs + 2))
put_left(s, cfg['header'], FD('Light', 40), 36, 52)
s.save(HERE + '/slide-02.jpg', quality=95)
