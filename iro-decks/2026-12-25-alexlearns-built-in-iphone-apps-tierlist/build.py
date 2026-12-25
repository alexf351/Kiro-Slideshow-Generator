# alexlearns Fri Dec 25: "apps that came with your iPhone, ranked honestly", 2 slides, 1080x1920. No Iro in this deck.
# Copied from iro-decks/2026-12-24-alexlearns-subscriptions-tierlist (same grid); cover photo, icons, words and tiers differ.
# Gold cover: library photo iphone-hands-0012 cut out, our own home screen drawn into the phone.
# Run: python3 build.py
import json, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1920
GOLD = (229, 206, 160); BG = (246, 239, 224); INK = (18, 14, 8)
LIGHT = ('applemusic', 'photos', 'safari', 'reminders', 'news', 'siri', 'clock', 'notes')          # white icons get a hairline
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))

def icon(key, size, inset=0.045):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGB')
    inset = {'notes': 0.045}.get(key, .012)
    d = int(im.width * inset); im = im.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .235), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

def coeffs(dst, src):
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))

# points measured on the 1179x1474 photo
PHONE = [(240, 446), (241, 424), (250, 404), (268, 385), (298, 367), (340, 352), (420, 322), (500, 294), (540, 283), (560, 282), (580, 285), (600, 297), (613, 311),
         (624, 332), (636, 360), (660, 420), (685, 480), (708, 540), (733, 600), (745, 630), (771, 690), (793, 750), (820, 810), (842, 870), (869, 930), (890, 990),
         (894, 1012), (892, 1030), (885, 1048), (874, 1061), (857, 1072), (800, 1095), (700, 1137), (616, 1174), (606, 1172),
         (500, 1052), (468, 1022), (440, 960), (400, 850), (356, 732), (300, 600), (252, 480)]
QUAD = [(250.6, 403.5), (589.4, 286.0), (898.0, 1050.0), (573.0, 1172.0)]
SOLID = [[(372, 1474), (395, 1448), (440, 1432), (530, 1430), (534, 1412), (546, 1408), (556, 1415), (620, 1440), (675, 1474)]]   # watch strap
FRONT = [(440, 1005), (480, 1040), (503, 1060), (520, 1078), (560, 1118), (600, 1164), (620, 1190), (560, 1230), (440, 1100)]   # the thumb's base sits in front of the phone's corner
K = 1.0                      # photo scale: full size, never enlarged

def cutout():
    im = Image.open(HERE + '/src/iphone-hands-0012.jpg').convert('RGB')
    a = np.asarray(im).astype(float); h, w, _ = a.shape
    sm = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(float)
    warm = sm[..., 0] - sm[..., 2]                                            # skin is warm, the street behind it is grey
    zone = Image.new('L', (w, h), 0); z = ImageDraw.Draw(zone)                # keep skin only where the hand is
    z.polygon([(735, 585), (860, 585), (945, 780), (950, 1000), (880, 990)], fill=255)
    z.polygon([(340, 730), (400, 760), (500, 1040), (620, 1160), (770, 1105), (775, 1300), (735, 1474), (380, 1474), (355, 1300), (235, 1100), (235, 880)], fill=255)
    al = np.clip((warm - 8) / 8, 0, 1) * np.asarray(zone) / 255.
    al = np.asarray(Image.fromarray((al * 255).astype('uint8')).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(2))) / 255.
    raw = al.copy(); al = np.clip((al - .72) / .25, 0, 1)                                         # pulled in past the pale fringe
    solid = Image.new('L', (w * 2, h * 2), 0); d = ImageDraw.Draw(solid)
    for poly in [PHONE] + SOLID: d.polygon([(x * 2, y * 2) for x, y in poly], fill=255)
    al = np.maximum(al, np.asarray(solid.resize((w, h), Image.LANCZOS)) / 255.)
    # nothing inside the hand is see-through: fill whatever the outside can't reach, 4px in from the edge
    hole = Image.fromarray(((np.maximum(raw, al) > .4) * 255).astype('uint8')).copy()
    for c in ((0, 0), (w - 1, 0), (w - 1, h - 1), (0, h - 1)): ImageDraw.floodfill(hole, c, 128)
    inner = Image.fromarray(((np.asarray(hole) != 128) * 255).astype('uint8')).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(1))
    al = np.maximum(al, np.asarray(inner) / 255.)
    out = Image.fromarray(np.dstack([a, al * 255]).astype('uint8'), 'RGBA')
    # our own home screen
    S = 4; sw, sh = 393 * S, 896 * S
    t = np.linspace(0, 1, sh)
    stops = np.array([[0, 58, 40, 24], [.35, 150, 104, 50], [.7, 226, 178, 104], [1, 250, 224, 170]], float)
    wall = np.stack([np.interp(t, stops[:, 0], stops[:, i + 1]) for i in range(3)], 1)[:, None, :].repeat(sw, 1)
    scr = Image.fromarray(wall.astype('uint8'), 'RGB').convert('RGBA'); d = ImageDraw.Draw(scr)
    d.rounded_rectangle((134 * S, 14 * S, 259 * S, 50 * S), radius=18 * S, fill=(4, 4, 4, 255))
    d.text((68 * S, 32 * S), '9:41', font=F('Inter', 'SemiBold', 17 * S), fill='white', anchor='mm')
    d.rounded_rectangle((322 * S, 26 * S, 347 * S, 38 * S), radius=4 * S, fill='white')
    for i, b in enumerate((4, 6, 8, 11)): d.rounded_rectangle(((294 + i * 5) * S, (38 - b) * S, (297 + i * 5) * S, 38 * S), radius=S, fill='white')
    s = 70 * S; gx = (sw - 4 * s) / 5.
    for i, k in enumerate(cfg['cover_order']):
        r, c = divmod(i, 4); scr.alpha_composite(icon(k, s), (int(gx + c * (s + gx)), int((78 + r * 94) * S)))
    m = Image.new('L', (sw, sh), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=56 * S, fill=255); scr.putalpha(m)
    o = out.resize((int(w * K), int(h * K)), Image.LANCZOS); ow, oh = o.size
    big = [(x * K * 3, y * K * 3) for x, y in QUAD]
    wr = scr.transform((ow * 3, oh * 3), Image.PERSPECTIVE, coeffs(big, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC).resize((ow, oh), Image.LANCZOS)
    # black under the new screen so nothing of the old one shows at the rounded corners
    blk = Image.new('L', (w * 2, h * 2), 0); cx = np.mean([p[0] for p in QUAD]); cy = np.mean([p[1] for p in QUAD])
    ov = Image.new('L', (sw, sh), 0); ImageDraw.Draw(ov).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=44 * S, fill=255)
    ovw = ov.transform((ow * 3, oh * 3), Image.PERSPECTIVE, coeffs(big, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC).resize((ow, oh), Image.LANCZOS)
    o.paste(Image.new('RGBA', (ow, oh), (6, 6, 6, 255)), (0, 0), ovw)
    o.alpha_composite(wr)
    fr = Image.new('L', (w * 2, h * 2), 0); ImageDraw.Draw(fr).polygon([(x * 2, y * 2) for x, y in FRONT], fill=255)
    hand = im.convert('RGBA'); hand.putalpha(fr.resize((w, h), Image.LANCZOS)); o.alpha_composite(hand.resize((ow, oh), Image.LANCZOS)); return o

def cover():
    c = Image.new('RGB', (W, H), GOLD); d = ImageDraw.Draw(c)
    for t, s, y in cfg['cover']:
        f = F('InterDisplay', 'ExtraLight', s); assert d.textlength(t, font=f) <= 860, (t, d.textlength(t, font=f))
        d.text((540, y), t, font=f, fill=INK, anchor='ms')
    p = cutout(); c.paste(p, (-45, H - p.height), p)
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
