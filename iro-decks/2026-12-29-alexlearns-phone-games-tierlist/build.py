# alexlearns Tue Dec 29: "every phone game, ranked honestly", 2 slides, 1080x1920. No Iro.
# Grid copied from iro-decks/2026-12-28-alexlearns-food-apps-tierlist; cover photo, icons, words and tiers differ.
# Gold cover: library photo iphone-hands-0002, hand and phone cut out of the wall behind them, our own home screen drawn into the phone.
# Run: python3 build.py   (needs pillow, numpy, scipy, opencv-python-headless)
import json, os, numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1920
GOLD = (229, 206, 160); BG = (246, 239, 224); INK = (18, 14, 8)
LIGHT = ()                       # white icons get a hairline
SQUARE = {}                             # icons that need another crop
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))

def icon(key, size, inset=0.04):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGB')
    d = int(im.width * SQUARE.get(key, inset)); im = im.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

Y0 = 481                                                       # the photo is 1080 wide and drawn 1:1, bottom edge on the slide's bottom edge
K = 1080 / 750                                                  # shapes below are traced in a 750 px wide view of the photo
HAND = [[(548, 440), (590, 478), (640, 524), (750, 518), (750, 1000), (562, 1000), (505, 900), (500, 870), (548, 870)],
        [(222, 875), (218, 905), (238, 938), (285, 946), (385, 914), (440, 898), (478, 888), (478, 870)],
        [(185, 562), (160, 568), (147, 590), (152, 618), (185, 632)], [(185, 688), (162, 694), (152, 720), (160, 748), (185, 758)]]
BODY = [(167, 129), (544, 117), (557, 888), (174, 891)]          # phone corners: top left, top right, bottom right, bottom left
SCREEN = [(188, 148), (524, 136), (532, 860), (194, 866)]

def warp(im, quad, size):
    """Lay a flat picture onto the four corners `quad` of the photo."""
    import cv2
    w, h = im.size; m = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), np.float32([[x * K, y * K] for x, y in quad]))
    return Image.fromarray(cv2.warpPerspective(np.asarray(im), m, size, flags=cv2.INTER_AREA))

def cutout():
    import cv2
    im = Image.open(HERE + '/src/iphone-hands-0002.jpg').convert('RGB'); w, h = im.size
    rr = lambda W_, H_, r: (lambda m: (ImageDraw.Draw(m).rounded_rectangle((0, 0, W_ - 1, H_ - 1), radius=r, fill=255), m)[1])(Image.new('L', (W_, H_), 0))
    body = warp(rr(1140, 2310, 170), BODY, (w, h)); b = np.asarray(body) > 128
    poly = Image.new('L', (w, h), 0); d = ImageDraw.Draw(poly)
    for p in HAND: d.polygon([(x * K, y * K) for x, y in p], fill=255)
    p = np.asarray(poly) > 0; g = np.full(p.shape, cv2.GC_BGD, np.uint8)
    g[ndimage.binary_dilation(p, iterations=12)] = cv2.GC_PR_BGD; g[p] = cv2.GC_PR_FGD; g[ndimage.binary_erosion(p, iterations=16, border_value=1)] = cv2.GC_FGD; g[b] = cv2.GC_BGD
    gap = Image.new('L', (w, h), 0); ImageDraw.Draw(gap).polygon([(x * K, y * K) for x, y in [(395, 919), (445, 904), (480, 896), (506, 895), (512, 908), (505, 930), (400, 950)]], fill=255); ImageDraw.Draw(gap).polygon([(x * K, y * K) for x, y in [(172, 878), (219, 892), (215, 906), (172, 906)]], fill=255)
    gap = (np.asarray(gap) > 0) & ~ndimage.binary_dilation(b, iterations=4); g[gap] = cv2.GC_BGD
    cv2.grabCut(np.asarray(im)[:, :, ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    m = (g == cv2.GC_FGD) | (g == cv2.GC_PR_FGD); m = ndimage.binary_opening(ndimage.binary_fill_holes(m), iterations=2)
    lab, n = ndimage.label(m); size = ndimage.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i in range(n) if size[i] > 600])
    m = m | (ndimage.binary_closing(np.pad(m | b, 12), iterations=6)[12:-12, 12:-12] & ~b); m = m & ~gap
    hand = Image.fromarray((ndimage.binary_erosion(m | b, iterations=1, border_value=1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.1))
    out = im.point(lambda v: min(255, round(v * 1.15))).convert('RGBA'); out.putalpha(hand)
    edge = [(184, 143), (529, 131), (538, 868), (190, 872)]; out.paste((6, 6, 8), (0, 0, w, h), warp(rr(1170, 2532, 125), edge, (w, h)))   # hides the old screen's rim
    # our own home screen, laid onto the photo's screen
    sw, sh = 1170, 2532; U = sw / 393.
    t = np.linspace(0, 1, sh); stops = np.array([[0, 58, 40, 24], [.35, 150, 104, 50], [.7, 226, 178, 104], [1, 250, 224, 170]], float)
    wall = np.stack([np.interp(t, stops[:, 0], stops[:, i + 1]) for i in range(3)], 1)[:, None, :].repeat(sw, 1)
    sc = Image.fromarray(wall.astype('uint8'), 'RGB').convert('RGBA'); d = ImageDraw.Draw(sc)
    d.rounded_rectangle((85 * U, -30 * U, 308 * U, 31 * U), radius=21 * U, fill=(8, 8, 10))        # this phone has a notch
    d.text((44 * U, 22 * U), '9:41', font=F('Inter', 'SemiBold', round(16 * U)), fill='white', anchor='mm')
    d.rounded_rectangle((350 * U, 16 * U, 374 * U, 28 * U), radius=4 * U, fill='white')
    for i, q in enumerate((4, 6, 8, 11)): d.rounded_rectangle(((326 + i * 5) * U, (28 - q) * U, (329 + i * 5) * U, 28 * U), radius=U, fill='white')
    z = round(74 * U); gx = (sw - 4 * z) / 5.
    for i, key in enumerate(cfg['cover_order']):
        r, c = divmod(i, 4); sc.alpha_composite(icon(key, z), (int(gx + c * (z + gx)), int((70 + r * 98) * U)))
    m = warp(rr(sw, sh, round(40 * U)), SCREEN, (w, h)); out.paste(warp(sc.convert('RGB'), SCREEN, (w, h)), (0, 0), m)
    return out

def cover():
    c = Image.new('RGB', (W, H), GOLD); d = ImageDraw.Draw(c)
    for t, s, y in cfg['cover']:
        f = F('InterDisplay', 'ExtraLight', s); assert d.textlength(t, font=f) <= 860, (t, d.textlength(t, font=f))
        d.text((540, y), t, font=f, fill=INK, anchor='ms')
    p = cutout(); c.paste(p, (0, Y0), p)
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
