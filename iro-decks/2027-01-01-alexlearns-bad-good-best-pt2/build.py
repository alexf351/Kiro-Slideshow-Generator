# alexlearns Fri Jan 1, 2027: "the bad, good and best app for 6 more everyday things", part 2, 8 slides, 1080x1920. No Iro. Same build as part 1; the last slide shows the "best" picks.
# Cover: library photo iphone-hands-0010, hand and phone cut out onto flat gold, our own screen drawn into the phone.
# Run: python3 build.py   (needs pillow, numpy, scipy, opencv-python-headless)
import json, os, numpy as np, cv2
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); cfg = json.load(open(HERE + '/deck.json'))
W, H = 1080, 1920
GOLD = (229, 206, 160); BG = (250, 246, 237); INK = (18, 14, 8); GREY = (112, 103, 88)
TIER = [('BAD', (214, 48, 38)), ('GOOD', (226, 146, 18)), ('BEST', (30, 146, 72))]
def F(w, s, fam='InterDisplay'): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
def fit(d, t, w, s, mx):
    while d.textlength(t, font=F(w, s)) > mx: s -= 1
    return F(w, s)

def icon(key, size, inset=0.03):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGB'); k = int(im.width * (.012 if key == 'weatherchannel' else inset))
    im = im.crop((k, k, im.width - k, im.height - k)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

def drop(c, box, r, dy=10, blur=16, a=.16):
    m = Image.new('L', c.size, 0); ImageDraw.Draw(m).rounded_rectangle((box[0], box[1] + dy, box[2], box[3] + dy), radius=r, fill=round(255 * a))
    c.paste((70, 45, 10), (0, 0) + c.size, m.filter(ImageFilter.GaussianBlur(blur)))

SCREEN = [(500, 270), (989, 298), (732, 1417), (234, 1345)]
PHONE = [(462, 365), (470, 336), (481, 311), (496, 291), (516, 274), (538, 263), (562, 259), (640, 262), (900, 281), (940, 286), (972, 302), (1000, 335), (1008, 370), (1000, 430), (965, 590), (905, 860), (800, 1290), (770, 1380), (738, 1428), (690, 1428), (640, 1424), (320, 1378), (275, 1352), (250, 1315), (244, 1280), (250, 1230), (380, 720), (398, 628)]
FINGERS = [[(355, 838), (300, 832), (250, 836), (230, 860), (230, 890), (250, 925), (325, 965)], [(300, 1075), (230, 1070), (195, 1090), (192, 1125), (215, 1165), (270, 1195)]]
THUMB = [(925, 665), (960, 636), (1005, 640), (1012, 700), (1050, 800), (1055, 870), (1090, 1080), (1100, 1250), (1092, 1390), (1095, 1600), (590, 1600), (560, 1510), (500, 1425), (740, 1430), (800, 1200), (890, 1060), (912, 870), (900, 750)]

def cutout():
    im = Image.open(HERE + '/src/iphone-hands-0010.jpg').convert('RGB'); w, h = im.size
    def poly(ps):
        m = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(m)
        for p in ps: dr.polygon(p, fill=255)
        return np.asarray(m) > 0
    ph, hd = poly([PHONE]), poly(FINGERS + [THUMB])
    ph = np.asarray(Image.fromarray((ph * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(3))) > 127
    g = np.full((h, w), cv2.GC_BGD, np.uint8); g[ndimage.binary_dilation(hd, iterations=16)] = cv2.GC_PR_FGD
    g[ndimage.binary_erosion(hd, iterations=8, border_value=1) | ph] = cv2.GC_FGD
    cv2.grabCut(np.asarray(im)[:, :, ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    m = (g == 1) | (g == 3); m = ndimage.binary_opening(ndimage.binary_fill_holes(m), iterations=3)
    m = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(4))) > 140
    m = ndimage.binary_erosion(m | ph, iterations=1, border_value=1)
    out = im.convert('RGBA'); out.putalpha(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.1)))
    # our own screen
    sw, sh = 1170, 2532; t = np.linspace(0, 1, sh); st = np.array([[0, 255, 250, 238], [1, 246, 226, 184]], float)
    sc = Image.fromarray(np.stack([np.interp(t, st[:, 0], st[:, i + 1]) for i in range(3)], 1)[:, None, :].repeat(sw, 1).astype('uint8'), 'RGB'); d = ImageDraw.Draw(sc)
    d.rounded_rectangle((400, 40, 770, 148), radius=54, fill=(6, 6, 8)); d.text((205, 100), '9:41', font=F('SemiBold', 58), fill=INK, anchor='mm')
    d.rounded_rectangle((905, 78, 985, 120), radius=12, fill=INK)
    for i, (key, _, _) in enumerate(cfg['slides'][0]['picks']):
        y = 330 + i * 680; z = 430; x = 110
        drop(sc, (x, y, x + z, y + z), 100, 18, 26, .25); ic = icon(key, z); sc.paste(ic, (x, y), ic); d = ImageDraw.Draw(sc)
        lab, col = TIER[i]; d.rounded_rectangle((600, y + 125, 1070, y + 305), radius=90, fill=col); d.text((835, y + 215), lab, font=F('ExtraBold', 124), fill='white', anchor='mm')
        if i < 2: d.line((x + z / 2, y + z + 50, x + z / 2, y + z + 175), fill=TIER[i + 1][1], width=26); d.polygon([(x + z / 2 - 62, y + z + 150), (x + z / 2 + 62, y + z + 150), (x + z / 2, y + z + 215)], fill=TIER[i + 1][1])
    sm = Image.new('L', (sw, sh), 0); ImageDraw.Draw(sm).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=175, fill=255)
    M = cv2.getPerspectiveTransform(np.float32([(0, 0), (sw, 0), (sw, sh), (0, sh)]), np.float32(SCREEN) * 3)
    def warp(a): return Image.fromarray(cv2.warpPerspective(np.asarray(a), M, (w * 3, h * 3), flags=cv2.INTER_AREA)).resize((w, h), Image.LANCZOS)
    out.paste(warp(sc), (0, 0), warp(sm)); return out

def cover():
    c = Image.new('RGB', (W, H), GOLD); d = ImageDraw.Draw(c)
    for t, y in zip(cfg['cover'], (372, 456)): d.text((540, y), t, font=fit(d, t, 'Bold', 76, 860), fill=INK, anchor='ms')
    d.text((540, 524), cfg['cover_sub'], font=F('Regular', 40), fill=(92, 74, 40), anchor='ms')
    p = cutout(); c.paste(p, (-108, 340), p); c.save(HERE + '/slide-01.jpg', quality=95)

def job(n, s):
    c = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(c)
    d.text((80, 392), s['job'], font=fit(d, s['job'], 'Bold', 96, 860), fill=INK, anchor='ls')
    seg = [('from ', GREY, 'Regular'), (s['from'], TIER[0][1], 'SemiBold'), (' to ', GREY, 'Regular'), (s['to'], TIER[2][1], 'SemiBold')]; z = 42
    while sum(d.textlength(t, font=F(w, z)) for t, _, w in seg) > 860: z -= 1
    x = 80
    for t, col, w in seg: d.text((x, 464), t, font=F(w, z), fill=col, anchor='ls'); x += d.textlength(t, font=F(w, z))
    for i, (key, name, line) in enumerate(s['picks']):
        y = 545 + i * 310; ic = icon(key, 210); drop(c, (80, y, 290, y + 210), 49); c.paste(ic, (80, y), ic); d = ImageDraw.Draw(c)
        d.rounded_rectangle((80, y, 289, y + 209), radius=49, outline=(222, 214, 198), width=2)
        lab, col = TIER[i]; f = F('ExtraBold', 30); lw = d.textlength(lab, font=f)
        d.rounded_rectangle((330, y + 6, 330 + lw + 40, y + 54), radius=24, fill=col); d.text((350 + lw / 2, y + 31), lab, font=f, fill='white', anchor='mm')
        d.text((328, y + 122), name, font=F('Bold', 60), fill=INK, anchor='ls')
        ws = line.split(); best = None                      # one line, or two balanced ones
        f = F('Regular', 36)
        if d.textlength(line, font=f) <= 612: rows = [line]
        else: rows = min(([' '.join(ws[:k]), ' '.join(ws[k:])] for k in range(1, len(ws))), key=lambda r: max(d.textlength(q, font=f) for q in r))
        for k, q in enumerate(rows): d.text((330, y + 170 + 44 * k), q, font=f, fill=GREY, anchor='ls')
        if i < 2:
            col = TIER[i + 1][1]; d.line((185, y + 232, 185, y + 270), fill=col, width=12); d.polygon([(157, y + 262), (213, y + 262), (185, y + 292)], fill=col)
    c.save(f'{HERE}/slide-{n:02d}.jpg', quality=95)

def outro(n):
    c = Image.new('RGB', (W, H), GOLD); d = ImageDraw.Draw(c)
    keys = [s["picks"][2][0] for s in cfg['slides']]
    for i, k in enumerate(keys):
        x, y = 150 + i % 3 * 250, 440 + i // 3 * 250; drop(c, (x, y, x + 200, y + 200), 47, 12, 18, .22); ic = icon(k, 200); c.paste(ic, (x, y), ic)
    d = ImageDraw.Draw(c)
    for t, y in zip(cfg['outro'], (1070, 1166)): d.text((500, y), t, font=F('Bold', 84), fill=INK, anchor='ms')
    d.text((500, 1246), cfg['outro_sub'], font=F('Regular', 42), fill=(92, 74, 40), anchor='ms'); c.save(f'{HERE}/slide-{n:02d}.jpg', quality=95)

if __name__ == '__main__':
    cover()
    for i, s in enumerate(cfg['slides']): job(i + 2, s)
    outro(len(cfg['slides']) + 2)
