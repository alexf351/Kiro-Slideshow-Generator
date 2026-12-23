# alexlearns Wed Dec 23: "every dating app ranked honestly", 2 slides, 1080x1350.
# Same tier list look as iro-decks/2026-12-22-alexlearns-apps-on-your-phone-tierlist, drawn from scratch on a warm cream,
# with a gold cover (library photo iphone-hands-0013 cut out, our own screen drawn into the phone).
# Run: python3 build.py
import json, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
GOLD = (229, 206, 160); BG = (246, 239, 224); INK = (18, 14, 8)
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))

def icon(key, size, inset=0.045):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGB')
    d = int(im.width * inset); im = im.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

def coeffs(dst, src):
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))

K = 0.32                     # photo scale (3584x5120 original, only ever reduced)
Q = K * 4                    # points below were measured on a quarter-size copy
def cutout():
    im = Image.open(HERE + '/src/iphone-hands-0013.jpg').convert('RGB')
    im = im.resize((int(im.width * K), int(im.height * K)), Image.LANCZOS)
    a = np.asarray(im).astype(float); H, W, _ = a.shape; L = a.mean(2); yy, xx = np.mgrid[0:H, 0:W] / float(H)
    P = np.stack([np.ones_like(L), xx, yy, xx ** 2, yy ** 2, xx * yy], 2)
    ok = np.zeros_like(L, bool); ok[:, :int(150 * Q)] = 1; ok[:int(105 * Q)] = 1; ok[:int(400 * Q), int(660 * Q):] = 1; ok[:int(950 * Q), int(840 * Q):] = 1
    bg = np.stack([(P @ np.linalg.lstsq(P[ok], a[..., c][ok], rcond=None)[0]) for c in range(3)], 2)
    dark = (bg.mean(2) - L - 12) / 45; warm = ((a[..., 0] - a[..., 2]) - (bg[..., 0] - bg[..., 2]) - 7) / 16
    al = np.clip(np.maximum(dark, warm), 0, 1)
    ph = Image.new('L', (W * 2, H * 2), 0)
    pts = [(330, 149), (440, 134), (545, 123), (580, 127), (606, 144), (621, 172), (625, 205), (624, 440), (610, 470), (605, 900), (585, 990), (545, 1015), (300, 1017), (262, 1000), (241, 950), (238, 640), (239, 240), (246, 195), (268, 166), (295, 154)]
    ImageDraw.Draw(ph).polygon([(x * Q * 2, y * Q * 2) for x, y in pts], fill=255)
    al = np.maximum(al, np.asarray(ph.resize((W, H), Image.LANCZOS)) / 255.)
    al[al < .06] = 0
    col = np.where(al[..., None] > .02, (a - (1 - al[..., None]) * bg) / np.maximum(al[..., None], .02), a).clip(0, 255)
    out = Image.fromarray(np.dstack([col, al * 255]).astype('uint8'), 'RGBA')
    # our own home screen: plane 393x852 points at 4x
    S = 4; sw, sh = 393 * S, 852 * S
    t = np.linspace(0, 1, sh)[:, None]
    stops = np.array([[0, 58, 40, 24], [.35, 150, 104, 50], [.7, 226, 178, 104], [1, 250, 224, 170]], float)
    wall = np.stack([np.interp(t[:, 0], stops[:, 0], stops[:, i + 1]) for i in range(3)], 1)[:, None, :].repeat(sw, 1)
    scr = Image.fromarray(wall.astype('uint8'), 'RGB').convert('RGBA'); d = ImageDraw.Draw(scr)
    d.rounded_rectangle((134 * S, 13 * S, 259 * S, 49 * S), radius=18 * S, fill=(4, 4, 4, 255))
    d.text((68 * S, 31 * S), '9:41', font=F('Inter', 'SemiBold', 17 * S), fill='white', anchor='mm')
    d.rounded_rectangle((322 * S, 25 * S, 347 * S, 37 * S), radius=4 * S, fill='white')
    for i, h in enumerate((4, 6, 8, 11)): d.rounded_rectangle(((294 + i * 5) * S, (37 - h) * S, (297 + i * 5) * S, 37 * S), radius=S, fill='white')
    order = cfg['cover_order']; s = 66 * S; gx = (sw - 4 * s) / 5.
    for i, k in enumerate(order):
        r, c = divmod(i, 4); x, y = int(gx + c * (s + gx)), int((76 + r * 92) * S)
        scr.alpha_composite(icon(k, s), (x, y))
    m = Image.new('L', (sw, sh), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=54 * S, fill=255); scr.putalpha(m)
    quad = [(250, 165), (590, 131), (590, 1003), (248, 1007)]
    big = [(x * Q * 3, y * Q * 3) for x, y in quad]
    w = scr.transform((W * 3, H * 3), Image.PERSPECTIVE, coeffs(big, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC).resize((W, H), Image.LANCZOS)
    out.alpha_composite(w)
    return out

def cover():
    c = Image.new('RGB', (1080, 1350), GOLD); d = ImageDraw.Draw(c)
    for t, s, y in cfg['cover']: d.text((540, y), t, font=F('InterDisplay', 'ExtraLight', s), fill=INK, anchor='ms')
    p = cutout(); x0 = int(540 - 430 * Q); y0 = int(575 - 123 * Q)
    c.paste(p, (x0, y0), p)
    c.save(HERE + '/slide-01.jpg', quality=95)

def grid():
    s = Image.new('RGB', (1080, 1350), BG); d = ImageDraw.Draw(s)
    rows = [237, 388, 539, 690, 841, 1067]
    tier = [(253, 1, 0), (255, 158, 61), (250, 219, 126), (251, 255, 108), (187, 252, 132), (134, 133, 237)]
    sub = [(70, 0, 0), (95, 28, 0), (95, 72, 20), (90, 92, 15), (45, 88, 25), (11, 18, 37)]
    for r, y0 in enumerate(rows):
        d.rectangle((82, y0 - 1, 922, y0 + 150), fill=BG, outline=INK, width=2)
        d.rectangle((84, y0 + 1, 237, y0 + 148), fill=tier[r]); d.line((239, y0, 239, y0 + 149), fill=INK, width=2)
        d.text((160, y0 + 100), ['S+', 'A', 'B', 'C', 'D', 'F'][r], font=F('InterDisplay', 'ExtraLight', 74), fill=INK, anchor='ms')
        f = 20
        while d.textlength(cfg['subs'][r], font=F('Inter', 'Regular', f)) > 138: f -= 1
        d.text((160, y0 + 137), cfg['subs'][r], font=F('Inter', 'Regular', f), fill=sub[r], anchor='ms')
        for ci in range(4):
            cx = 240 + 170 * ci + 85
            if ci >= len(cfg['tiers'][r]):
                d.text((cx, y0 + 80), '?', font=F('InterDisplay', 'ExtraLight', 88), fill=INK, anchor='ms')
                d.text((cx, y0 + 114), 'your option', font=F('Inter', 'Light', 25), fill=INK, anchor='ms')
                d.text((cx, y0 + 139), '(comment)', font=F('Inter', 'Light', 25), fill=INK, anchor='ms'); continue
            key, name = cfg['tiers'][r][ci]
            ic = icon(key, 92); s.paste(ic, (cx - 46, y0 + 13), ic)
            if key in ('hinge', 'raya', 'match', 'badoo'): d.rounded_rectangle((cx - 46, y0 + 13, cx + 45, y0 + 104), radius=21, outline=(214, 206, 188), width=1)
            f = 27
            while d.textlength(name, font=F('Inter', 'Light', f)) > 160: f -= 1
            d.text((cx, y0 + 135), name, font=F('Inter', 'Light', f), fill=INK, anchor='ms')
    d.text((160, 1048), '+', font=F('InterDisplay', 'ExtraLight', 56), fill=INK, anchor='ms')
    d.text((82, 158), cfg['header'], font=F('InterDisplay', 'ExtraLight', 64), fill=INK, anchor='ls')
    d.text((82, 1300), cfg['footer'], font=F('InterDisplay', 'ExtraLight', 56), fill=INK, anchor='ls')
    s.save(HERE + '/slide-02.jpg', quality=95)

cover(); grid()
