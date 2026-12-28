# alexlearns Mon Dec 28: "every food app, ranked honestly", 2 slides, 1080x1920. No Iro.
# Grid copied from iro-decks/2026-12-27-alexlearns-social-media-apps-tierlist, with 5 tiers; cover photo, icons, words and tiers differ.
# Gold cover: library photo iphone-screen-blank-0004, hand and phone cut out of the desk behind them, our own home screen drawn into the phone.
# Run: python3 build.py   (needs pillow, numpy, scipy, opencv-python-headless)
import json, os, numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1920
GOLD = (229, 206, 160); BG = (246, 239, 224); INK = (18, 14, 8)
LIGHT = ('dominos', 'doordash', 'dunkin', 'burgerking', 'tacobell', 'subway', 'instacart')                       # white icons get a hairline
SQUARE = {}                             # icons that need another crop
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))

def icon(key, size, inset=0.04):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGB')
    d = int(im.width * SQUARE.get(key, inset)); im = im.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

X0, Y0, WIDE = -30, 452, 1150                                     # where the photo sits and how wide it is drawn; the photo is 2160 wide, so this only shrinks it
# outline of the hand, traced loosely in a 900x1600 view of the photo; grabCut finds the exact edge
HAND = [(0, 1600), (0, 840), (60, 740), (140, 640), (180, 565), (215, 580), (230, 700), (240, 1150), (460, 1150), (420, 1210), (345, 1275), (318, 1340), (290, 1440), (262, 1600)]
TIPS = [[(690, 430), (735, 430), (758, 465), (745, 510), (690, 540)], [(690, 600), (760, 592), (785, 625), (770, 680), (690, 730)], [(685, 835), (750, 832), (772, 862), (750, 920), (685, 955)]]
BODY = (220, 199, 703, 1163)                                       # the phone in the same view
SCREEN = (249, 223, 669, 1134)

def cutout():
    import cv2
    k = WIDE * 2 / 900                                             # work at 2x, shrink at the end
    im = Image.open(HERE + '/src/iphone-screen-blank-0004.jpg').convert('RGB'); w = WIDE * 2; h = round(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS)
    s = im.resize((900, 1600), Image.LANCZOS); a = np.asarray(s)[:, :, ::-1].copy()
    poly = Image.new('L', (900, 1600), 0); d = ImageDraw.Draw(poly)
    for p in [HAND] + TIPS: d.polygon(p, fill=255)
    p = np.asarray(poly) > 0
    g = np.full(p.shape, cv2.GC_BGD, np.uint8); g[ndimage.binary_dilation(p, iterations=9)] = cv2.GC_PR_BGD; g[p] = cv2.GC_PR_FGD; g[ndimage.binary_erosion(p, iterations=16, border_value=1)] = cv2.GC_FGD
    body = Image.new('L', (900, 1600), 0); ImageDraw.Draw(body).rounded_rectangle(BODY, radius=66, fill=255); g[np.asarray(body) > 0] = cv2.GC_BGD
    cv2.grabCut(a, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    m = (g == cv2.GC_FGD) | (g == cv2.GC_PR_FGD); m = ndimage.binary_opening(ndimage.binary_fill_holes(m), iterations=2)
    lab, n = ndimage.label(m); size = ndimage.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i in range(n) if size[i] > 1500])
    b = np.asarray(body) > 0; m = m | (ndimage.binary_closing(np.pad(m | b, 12), iterations=8)[12:-12, 12:-12] & ~b) | (b & ndimage.binary_dilation(m, iterations=6))  # no gap between fingers and phone
    hand = Image.fromarray((ndimage.binary_erosion(m, iterations=1, border_value=1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.4)).resize((w, h), Image.BICUBIC).point(lambda v: max(0, min(255, (v - 64) * 2)))
    ph = Image.new('L', (w, h), 0); ImageDraw.Draw(ph).rounded_rectangle([round(v * k) for v in BODY], radius=round(66 * k), fill=255)
    out = im.convert('RGBA'); out.putalpha(Image.fromarray(np.maximum(np.asarray(hand), np.asarray(ph.filter(ImageFilter.GaussianBlur(1.2))))))
    # our own home screen, drawn into the white of the photo's screen
    x0, y0, x1, y1 = [round(v * k) for v in SCREEN]; sw, sh = x1 - x0, y1 - y0; U = sw / 393.
    t = np.linspace(0, 1, sh); stops = np.array([[0, 58, 40, 24], [.35, 150, 104, 50], [.7, 226, 178, 104], [1, 250, 224, 170]], float)
    wall = np.stack([np.interp(t, stops[:, 0], stops[:, i + 1]) for i in range(3)], 1)[:, None, :].repeat(sw, 1)
    sc = Image.fromarray(wall.astype('uint8'), 'RGB').convert('RGBA'); d = ImageDraw.Draw(sc)
    d.text((46 * U, 20 * U), '9:41', font=F('Inter', 'SemiBold', round(16 * U)), fill='white', anchor='mm')
    d.rounded_rectangle((345 * U, 14 * U, 369 * U, 26 * U), radius=4 * U, fill='white')
    for i, b in enumerate((4, 6, 8, 11)): d.rounded_rectangle(((320 + i * 5) * U, (26 - b) * U, (323 + i * 5) * U, 26 * U), radius=U, fill='white')
    z = round(74 * U); gx = (sw - 4 * z) / 5.
    for i, key in enumerate(cfg['cover_order']):
        r, c = divmod(i, 4); sc.alpha_composite(icon(key, z), (int(gx + c * (z + gx)), int((64 + r * 98) * U)))
    white = np.asarray(im.crop((x0, y0, x1, y1)).convert('L')) > 150
    lab, _ = ndimage.label(white); m = ndimage.binary_dilation(ndimage.binary_fill_holes(lab == lab[sh // 2, sw // 2]), iterations=3)
    out.paste(sc.convert('RGB'), (x0, y0), Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)))
    return out.resize((w // 2, h // 2), Image.LANCZOS)

def cover():
    c = Image.new('RGB', (W, H), GOLD); d = ImageDraw.Draw(c)
    for t, s, y in cfg['cover']:
        f = F('InterDisplay', 'ExtraLight', s); assert d.textlength(t, font=f) <= 860, (t, d.textlength(t, font=f))
        d.text((540, y), t, font=f, fill=INK, anchor='ms')
    p = cutout(); c.paste(p, (X0, Y0), p)
    c.save(HERE + '/slide-01.jpg', quality=95)

def grid():
    s = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(s)
    rows = [430, 581, 732, 883, 1034]
    tier = [(253, 1, 0), (255, 158, 61), (250, 219, 126), (187, 252, 132), (134, 133, 237)]
    sub = [(70, 0, 0), (95, 28, 0), (95, 72, 20), (45, 88, 25), (11, 18, 37)]
    for r, y0 in enumerate(rows):
        d.rectangle((82, y0 - 1, 922, y0 + 150), fill=BG, outline=INK, width=2)
        d.rectangle((84, y0 + 1, 237, y0 + 148), fill=tier[r]); d.line((239, y0, 239, y0 + 149), fill=INK, width=2)
        d.text((160, y0 + 100), ['S+', 'A', 'B', 'C', 'F'][r], font=F('InterDisplay', 'ExtraLight', 74), fill=INK, anchor='ms')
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
    d.text((82, 388), cfg['header'], font=F('InterDisplay', 'ExtraLight', 64), fill=INK, anchor='ls')
    f = 56
    while d.textlength(cfg['footer'], font=F('InterDisplay', 'ExtraLight', f)) > 840: f -= 1
    d.text((82, 1264), cfg['footer'], font=F('InterDisplay', 'ExtraLight', f), fill=INK, anchor='ls')
    s.save(HERE + '/slide-02.jpg', quality=95)

if __name__ == '__main__': cover(); grid()
