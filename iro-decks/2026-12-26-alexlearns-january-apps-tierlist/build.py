# alexlearns Sat Dec 26: "apps everyone downloads in January, ranked honestly", 2 slides, 1080x1920. Iro 4.0 icon in S+.
# Copied from iro-decks/2026-12-25-alexlearns-built-in-iphone-apps-tierlist (same grid); cover photo, icons, words and tiers differ.
# Gold cover: library photo iphone-screen-blank-0005 cut out, our own home screen drawn into the phone (Iro is not on it).
# Run: python3 build.py   (src/hand-mask.png came from rembg u2net_human_seg, src/screen-mask.png from the lit screen)
import json, os, numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1920
GOLD = (229, 206, 160); BG = (246, 239, 224); INK = (18, 14, 8)
LIGHT = ('headspace', 'rocketmoney', 'blinkist', 'insighttimer', 'notion', 'alltrails')          # white icons get a hairline
NEW = ('ynab', 'hevy', 'headspace', 'rocketmoney', 'insighttimer', 'peloton', 'babbel', 'blinkist', 'c25k', 'planetfitness')   # captured Dec 26, trimmed tighter
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))

def icon(key, size, inset=0.045):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGB')
    inset = {'iro': 0}.get(key, .03 if key in NEW else .045)
    d = int(im.width * inset); im = im.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

def coeffs(dst, src):
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))

# measured on the 2160x2160 photo: the four sides of the lit screen as lines (two points each)
SIDES = dict(l=((1153, 545), (808, 1036)), r=((1711, 729), (1221, 1409)), t=((1411, 397), (1666, 552)), b=((755, 1364), (1000, 1517)))
POS = (-385, 370); K, ROT = .74, 13                                                               # photo scale (never enlarged) and turn, so the phone stands straighter

def meet(p, q):
    (x1, y1), (x2, y2) = p; (x3, y3), (x4, y4) = q
    d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4); m, n = x1 * y2 - y1 * x2, x3 * y4 - y3 * x4
    return (m * (x3 - x4) - (x1 - x2) * n) / d, (m * (y3 - y4) - (y1 - y2) * n) / d

def cutout():
    im = Image.open(HERE + '/src/iphone-screen-blank-0005.jpg').convert('RGB'); a = np.asarray(im).astype(float); h, w, _ = a.shape
    sm = np.asarray(im.filter(ImageFilter.GaussianBlur(1))).astype(float); lum = sm.mean(2)
    scr = np.asarray(Image.open(HERE + '/src/screen-mask.png')) > 127
    near = ndimage.binary_dilation(scr, iterations=40)
    frame = near & (lum < 125) & (sm[..., 0] - sm[..., 2] < 40)                # the black frame around the screen
    phone = ndimage.binary_opening(ndimage.binary_closing(scr | frame, iterations=4), iterations=6)
    pa = np.asarray(Image.fromarray((phone * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6))) / 255.; pa = np.clip((pa - .5) / .4, 0, 1)
    ha = np.asarray(Image.open(HERE + '/src/hand-mask.png').convert('L').filter(ImageFilter.GaussianBlur(1.5))) / 255.; ha = np.clip((ha - .55) / .35, 0, 1)
    out = Image.fromarray(np.dstack([a, np.maximum(pa, ha) * 255]).astype('uint8'), 'RGBA')
    # our own home screen
    S = 4; sw, sh = 393 * S, 852 * S
    t = np.linspace(0, 1, sh)
    stops = np.array([[0, 58, 40, 24], [.35, 150, 104, 50], [.7, 226, 178, 104], [1, 250, 224, 170]], float)
    wall = np.stack([np.interp(t, stops[:, 0], stops[:, i + 1]) for i in range(3)], 1)[:, None, :].repeat(sw, 1)
    sc = Image.fromarray(wall.astype('uint8'), 'RGB').convert('RGBA'); d = ImageDraw.Draw(sc)
    d.rounded_rectangle((134 * S, 14 * S, 259 * S, 50 * S), radius=18 * S, fill=(4, 4, 4, 255))
    d.text((68 * S, 32 * S), '9:41', font=F('Inter', 'SemiBold', 17 * S), fill='white', anchor='mm')
    d.rounded_rectangle((322 * S, 26 * S, 347 * S, 38 * S), radius=4 * S, fill='white')
    for i, b in enumerate((4, 6, 8, 11)): d.rounded_rectangle(((294 + i * 5) * S, (38 - b) * S, (297 + i * 5) * S, 38 * S), radius=S, fill='white')
    s = 70 * S; gx = (sw - 4 * s) / 5.
    for i, k in enumerate(cfg['cover_order']):
        r, c = divmod(i, 4); sc.alpha_composite(icon(k, s), (int(gx + c * (s + gx)), int((82 + r * 94) * S)))
    quad = [meet(SIDES['t'], SIDES['l']), meet(SIDES['t'], SIDES['r']), meet(SIDES['b'], SIDES['r']), meet(SIDES['b'], SIDES['l'])]
    wr = sc.transform((w * 2, h * 2), Image.PERSPECTIVE, coeffs([(x * 2, y * 2) for x, y in quad], [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC).resize((w, h), Image.LANCZOS)
    m = Image.fromarray((ndimage.binary_dilation(scr, iterations=3) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.4))   # the screen shows only where the lit screen was, so the thumb stays in front
    m = Image.fromarray((np.asarray(m) / 255. * np.asarray(wr.split()[3])).astype('uint8'))
    out.paste(wr.convert('RGB'), (0, 0), m)
    return out.rotate(ROT, Image.BICUBIC, expand=True).resize((int((w * np.cos(np.radians(ROT)) + h * np.sin(np.radians(ROT))) * K),) * 2, Image.LANCZOS)

def cover():
    c = Image.new('RGB', (W, H), GOLD); d = ImageDraw.Draw(c)
    for t, s, y in cfg['cover']:
        f = F('InterDisplay', 'ExtraLight', s); assert d.textlength(t, font=f) <= 860, (t, d.textlength(t, font=f))
        d.text((540, y), t, font=f, fill=INK, anchor='ms')
    p = cutout(); c.paste(p, (POS[0], POS[1]), p)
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
