# alexlearns Sun Dec 27: "every social media app, ranked honestly", 2 slides, 1080x1920. No Iro.
# Grid copied from iro-decks/2026-12-26-alexlearns-january-apps-tierlist; cover photo, icons, words and tiers differ.
# Gold cover: library photo iphone-screen-blank-0001 cut out of its white studio background, our own home screen drawn into the phone.
# Run: python3 build.py   (needs pillow, numpy, scipy)
import json, os, numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1920
GOLD = (229, 206, 160); BG = (246, 239, 224); INK = (18, 14, 8)
LIGHT = ('pinterest', 'telegram', 'youtube')                       # white icons get a hairline
SQUARE = {'bereal': 0, 'threads': .03}                             # already square crops
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))

def icon(key, size, inset=0.04):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGB')
    d = int(im.width * SQUARE.get(key, inset)); im = im.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

def coeffs(dst, src):
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))

def meet(l1, l2):                                                  # l1: x = a*y + b, l2: y = c*x + d
    a, b = l1; c, d = l2; y = (c * b + d) / (1 - a * c); return a * y + b, y

SCALE = 1.5; POS = (-262, 338)                                     # of a 1040 wide view; the photo is 4160 wide, so this only shrinks it

def cutout():
    w, h = int(1040 * SCALE * 2), int(1456 * SCALE * 2)            # work at 2x, shrink at the end
    im = Image.open(HERE + '/src/iphone-screen-blank-0001.jpg').convert('RGB').resize((w, h), Image.LANCZOS)
    a = np.asarray(im).astype(float); mn = a.min(2); chroma = a.max(2) - mn
    white = (mn > 241) & (chroma < 7)
    lab, _ = ndimage.label(white)
    k = SCALE * 2
    scr = lab == lab[int(500 * k), int(560 * k)]
    scr = ndimage.binary_fill_holes(scr)
    edge = np.unique(np.r_[lab[0], lab[:, -1], lab[:int(300 * k), 0]]); bg = np.isin(lab, edge[edge > 0]) & ~scr
    fg = ndimage.binary_opening(~bg, iterations=2)
    fa = np.asarray(Image.fromarray((ndimage.binary_erosion(fg, iterations=2) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6))) / 255.
    out = Image.fromarray(np.dstack([a, fa * 255]).astype('uint8'), 'RGBA')
    # the four sides of the lit screen, fitted from its mask
    ys = np.arange(int(320 * k), int(780 * k), 7); L = np.polyfit(ys, [np.flatnonzero(scr[y])[0] for y in ys], 1); R = np.polyfit(ys, [np.flatnonzero(scr[y])[-1] + 1 for y in ys], 1)
    xt = np.r_[np.arange(int(415 * k), int(455 * k), 3), np.arange(int(655 * k), int(690 * k), 3)]; T = np.polyfit(xt, [np.flatnonzero(scr[:, x])[0] for x in xt], 1)
    xb = np.arange(int(500 * k), int(690 * k), 5); B = np.polyfit(xb, [np.flatnonzero(scr[:, x])[-1] + 1 for x in xb], 1)
    quad = [meet(L, T), meet(R, T), meet(R, B), meet(L, B)]
    print([(round(x / k), round(y / k)) for x, y in quad])
    U = 4; sw, sh = 393 * U, 800 * U
    t = np.linspace(0, 1, sh)
    stops = np.array([[0, 58, 40, 24], [.35, 150, 104, 50], [.7, 226, 178, 104], [1, 250, 224, 170]], float)
    wall = np.stack([np.interp(t, stops[:, 0], stops[:, i + 1]) for i in range(3)], 1)[:, None, :].repeat(sw, 1)
    sc = Image.fromarray(wall.astype('uint8'), 'RGB').convert('RGBA'); d = ImageDraw.Draw(sc)
    d.text((52 * U, 22 * U), '9:41', font=F('Inter', 'SemiBold', 16 * U), fill='white', anchor='mm')
    d.rounded_rectangle((345 * U, 16 * U, 369 * U, 28 * U), radius=4 * U, fill='white')
    for i, b in enumerate((4, 6, 8, 11)): d.rounded_rectangle(((318 + i * 5) * U, (28 - b) * U, (321 + i * 5) * U, 28 * U), radius=U, fill='white')
    s = 70 * U; gx = (sw - 4 * s) / 5.
    for i, key in enumerate(cfg['cover_order']):
        r, c = divmod(i, 4); sc.alpha_composite(icon(key, s), (int(gx + c * (s + gx)), int((66 + r * 94) * U)))
    wr = sc.transform((w, h), Image.PERSPECTIVE, coeffs(quad, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC)
    m = Image.fromarray((ndimage.binary_dilation(scr, iterations=3) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6))
    out.paste(wr.convert('RGB'), (0, 0), m)
    return out.resize((w // 2, h // 2), Image.LANCZOS)

def cover():
    c = Image.new('RGB', (W, H), GOLD); d = ImageDraw.Draw(c)
    for t, s, y in cfg['cover']:
        f = F('InterDisplay', 'ExtraLight', s); assert d.textlength(t, font=f) <= 860, (t, d.textlength(t, font=f))
        d.text((540, y), t, font=f, fill=INK, anchor='ms')
    p = cutout(); c.paste(p, POS, p)
    c.save(HERE + '/slide-01.jpg', quality=95)

def grid():
    s = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(s)
    rows = [400, 551, 702, 853, 1004, 1204]
    tier = [(253, 1, 0), (255, 158, 61), (250, 219, 126), (251, 255, 108), (187, 252, 132), (134, 133, 237)]
    sub = [(70, 0, 0), (95, 28, 0), (95, 72, 20), (90, 92, 15), (45, 88, 25), (11, 18, 37)]
    for r, y0 in enumerate(rows):
        d.rectangle((82, y0 - 1, 922, y0 + 150), fill=BG, outline=INK, width=2)
        d.rectangle((84, y0 + 1, 237, y0 + 148), fill=tier[r]); d.line((239, y0, 239, y0 + 149), fill=INK, width=2)
        d.text((160, y0 + 100), ['S+', 'A', 'B', 'C', 'D', 'F'][r], font=F('InterDisplay', 'ExtraLight', 74), fill=INK, anchor='ms')
        f = 20
        while d.textlength(cfg['subs'][r], font=F('Inter', 'Regular', f)) > 142: f -= 1
        d.text((160, y0 + 137), cfg['subs'][r], font=F('Inter', 'Regular', f), fill=sub[r], anchor='ms')
        for ci in range(4):
            cx = 240 + 170 * ci + 85
            if ci >= len(cfg['tiers'][r]):
                d.text((cx, y0 + 80), '?', font=F('InterDisplay', 'ExtraLight', 88), fill=INK, anchor='ms')
                d.text((cx, y0 + 114), 'your option', font=F('Inter', 'Light', 25), fill=INK, anchor='ms')
                d.text((cx, y0 + 139), '(comment)', font=F('Inter', 'Light', 25), fill=INK, anchor='ms'); continue
            key, name = cfg['tiers'][r][ci]
            ic = icon(key, 92); s.paste(ic, (cx - 46, y0 + 13), ic)
            if key in LIGHT: d.rounded_rectangle((cx - 46, y0 + 13, cx + 45, y0 + 104), radius=21, outline=(214, 206, 188), width=1)
            f = 27
            while d.textlength(name, font=F('Inter', 'Light', f)) > 160: f -= 1
            d.text((cx, y0 + 135), name, font=F('Inter', 'Light', f), fill=INK, anchor='ms')
    d.text((82, 358), cfg['header'], font=F('InterDisplay', 'ExtraLight', 64), fill=INK, anchor='ls')
    f = 56
    while d.textlength(cfg['footer'], font=F('InterDisplay', 'ExtraLight', f)) > 840: f -= 1
    d.text((82, 1434), cfg['footer'], font=F('InterDisplay', 'ExtraLight', f), fill=INK, anchor='ls')
    s.save(HERE + '/slide-02.jpg', quality=95)

if __name__ == '__main__': cover(); grid()
