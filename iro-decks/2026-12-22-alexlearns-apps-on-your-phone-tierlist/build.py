# alexlearns Tue Dec 22: "the apps on your phone ranked honestly", 2 slides, 1080x1350.
# Layout from the Maya emoji tier lists (iro-decks/2026-12-21-maya-first-date-ideas-tierlist), with real app logos in the grid
# and a hand holding a phone on the cover (library photo iphone-hands-0001, our app grid drawn on its blank screen).
# Run: python3 build.py
import json, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
BG = (237, 242, 235); INK = (14, 18, 12)
def F(fam, w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/{fam}-{w}.otf', s)
cfg = json.load(open(HERE + '/deck.json'))

def icon(key, size, inset=0.045):
    im = Image.open(f'{HERE}/icons/icon-{key}.png').convert('RGBA')
    flat = Image.new('RGBA', im.size, im.getpixel((im.width // 2, max(3, im.height // 20)))[:3] + (255,)); flat.alpha_composite(im)
    d = int(im.width * inset); im = flat.crop((d, d, im.width - d, im.height - d)).resize((size, size), Image.LANCZOS)
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * .225), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS)); return im

def coeffs(dst, src):   # perspective coefficients: output (dst) -> input (src)
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))

def cutout():
    im = Image.open(HERE + '/src/iphone-hands-0001.jpg').convert('RGB')
    a = np.asarray(im).astype(float); H, W, _ = a.shape
    L = a.mean(2); yy, xx = np.mgrid[0:H, 0:W]
    # smooth background fitted on the plain wall, then alpha = how much darker each pixel is than the wall
    P = np.stack([np.ones_like(L), xx / W, yy / H, (xx / W) ** 2, (yy / H) ** 2, xx * yy / W / H], 2)
    ok = np.zeros_like(L, bool); ok[:, :230] = 1; ok[:, 800:] = 1; ok[:210] = 1
    bg = np.stack([(P @ np.linalg.lstsq(P[ok], a[..., c][ok], rcond=None)[0]) for c in range(3)], 2)
    al = np.clip((bg.mean(2) - L - 14) / 70, 0, 1)
    # inside the phone the screen is as light as the wall: fill the phone body
    phone = Image.new('L', (W, H), 0)
    ImageDraw.Draw(phone).polygon([(425, 240), (640, 242), (668, 262), (640, 520), (600, 800), (540, 900), (350, 878), (330, 855), (396, 270)], fill=255)
    al = np.maximum(al, np.asarray(phone) / 255.)
    col = np.where(al[..., None] > .02, (a - (1 - al[..., None]) * bg) / np.maximum(al[..., None], .02), a).clip(0, 255)
    out = Image.fromarray(np.dstack([col, al * 255]).astype('uint8'), 'RGBA')
    # app grid on the screen, warped to the screen's four corners
    S = 4; sw, sh = 252 * S, 640 * S
    scr = Image.new('RGBA', (sw, sh), (0, 0, 0, 0))
    order = [0, 10, 5, 16, 3, 14, 8, 4, 12, 17, 1, 6, 15, 7, 18, 20, 11, 2, 13, 19, 9, 21, 22]
    keys = [k for row in cfg['tiers'] for k, _ in row]
    s = 47 * S; gx = (252 * S - 4 * s) / 5.; top = 60 * S; gy = 73 * S
    for i, o in enumerate(order):
        r, c = divmod(i, 4)
        scr.alpha_composite(icon(keys[o], s), (int(gx + c * (s + gx)), int(top + r * gy)))
    quad = [(405, 241), (658, 247), (581, 900), (327, 878)]
    big = [(x * 2, y * 2) for x, y in quad]
    w = scr.transform((W * 2, H * 2), Image.PERSPECTIVE, coeffs(big, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC).resize((W, H), Image.LANCZOS)
    out.alpha_composite(w)
    return out

# ---- cover
c = Image.new('RGB', (1080, 1350), BG); d = ImageDraw.Draw(c)
for t, s, y in cfg['cover']: d.text((540, y), t, font=F('InterDisplay', 'ExtraLight', s), fill=INK, anchor='ms')
p = cutout().crop((240, 215, 790, 1040)); k = 1.0
c.paste(p, (540 - 272, 575), p)
c.save(HERE + '/slide-01.jpg', quality=95)

# ---- grid
s = Image.open(HERE + '/template/slide-02.png').convert('RGB'); d = ImageDraw.Draw(s)
d.rectangle((0, 0, 1080, 232), fill=BG); d.rectangle((0, 1222, 1080, 1350), fill=BG)
rows = [(237, 386), (388, 537), (539, 688), (690, 839), (841, 990), (1067, 1216)]
tier = [(253, 1, 0), (255, 158, 61), (250, 219, 126), (251, 255, 108), (187, 252, 132), (134, 133, 237)]
sub = [(70, 0, 0), (95, 28, 0), (95, 72, 20), (90, 92, 15), (45, 88, 25), (11, 18, 37)]
for r, (y0, y1) in enumerate(rows):
    d.rectangle((84, y0 + 114, 237, y1 - 1), fill=tier[r])
    d.text((160, y1 - 12), cfg['subs'][r], font=F('Inter', 'Regular', 20), fill=sub[r], anchor='ms')
    for ci in range(4):
        x0 = 240 + 170 * ci
        if r == 5 and ci == 3: continue
        d.rectangle((x0, y0, x0 + 169, y1 - 1), fill=BG)
        key, name = cfg['tiers'][r][ci]
        ic = icon(key, 92); s.paste(ic, (x0 + 85 - 46, y0 + 13), ic)
        if key in ('notes', 'applemusic', 'chatgpt', 'googlemaps', 'youtube', 'pinterest', 'shazam'):   # hairline so white icons keep an edge
            d.rounded_rectangle((x0 + 39, y0 + 13, x0 + 130, y0 + 104), radius=21, outline=(208, 213, 206), width=1)
        d.text((x0 + 85, y1 - 14), name, font=F('Inter', 'Light', 27), fill=INK, anchor='ms')
d.text((120, 158), cfg['header'], font=F('InterDisplay', 'ExtraLight', 64), fill=INK, anchor='ls')
d.text((82, 1300), cfg['footer'], font=F('InterDisplay', 'ExtraLight', 56), fill=INK, anchor='ls')
s.save(HERE + '/slide-02.jpg', quality=95)
