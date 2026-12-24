"""alexlearns Thu Dec 24: "you deleted the apps. now get these 5" (7 slides, 1080x1920 JPEG).

Run: python3 build.py  (from anywhere)
One app per slide with its real logo and an in-app screen in the same phone frame. Iro AI is app 2 (slide 3), styled like the others;
it is not on the cover. Screens: each app's own US App Store screenshot, captured Dec 24, 2026, marketing headline and frame cropped off;
Iro uses iro-assets/iro-4.0/raw/en/01-learn-map.png. Reason lines checked against each listing that day.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
DECK = Path(__file__).resolve().parent
REPO = DECK.parent.parent
CAP = DECK / "capture"
W, H = 1080, 1920
BG = (245, 196, 52); PANEL = (255, 219, 112); INK = (17, 17, 17); SOFT = (74, 58, 18)
LEFT, RIGHT = 80, 940
SW = 418                      # every screen is shown this wide: no capture is enlarged past its own size (Fender is 418)

APPS = [  # key, name, reason, crop box of the screen in the capture, colour of the status strip we add when the capture has none
    ("recime", "ReciMe", "turns TikTok and Instagram recipes into ingredients, steps and a grocery list", (141, 507, 563, 1300), None),
    ("iro", "Iro AI", "5-minute AI lessons you play like a game, so you get good at AI without a course", None, None),
    ("tandem", "Tandem", "practice a language by texting and calling native speakers who are learning yours", (121, 344, 585, 1300), None),
    ("librivox", "LibriVox", "45,000 free audiobooks read by volunteers, and you can save them offline", (66, 360, 566, 1205), (249, 239, 231)),
    ("fender", "Fender Play", "short video lessons that teach you guitar with songs by Nirvana and Taylor Swift", (139, 334, 557, 1226), (255, 255, 255)),
]

def F(name, size): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/{name}.otf", size)

def rounded(im, r):
    w, h = im.size
    m = Image.new("L", (w * 3, h * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 3 - 1, h * 3 - 1), radius=r * 3, fill=255)
    im = im.convert("RGBA"); im.putalpha(m.resize((w, h), Image.LANCZOS)); return im

def icon(key, size):
    im = Image.open(CAP / f"icon-{key}.png").convert("RGBA")
    if key != "iro":
        im = im.crop((14, 14, 580, 580) if im.width == 606 else (16, 16, 528, 528)); d = int(im.width * .035); im = im.crop((d, d, im.width - d, im.height - d))
    else:
        flat = Image.new("RGBA", im.size, im.getpixel((512, 30))[:3] + (255,)); flat.alpha_composite(im); im = flat
    return rounded(im.convert("RGB").resize((size, size), Image.LANCZOS), int(size * .23))

def shadow(c, im, x, y, k=.28, blur=22, dy=16):
    sh = Image.new("RGBA", c.size, (0, 0, 0, 0)); b = Image.new("RGBA", im.size, (40, 26, 0, 255)); b.putalpha(im.split()[3].point(lambda v: int(v * k)))
    sh.paste(b, (x, y + dy), b); c.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur))); c.alpha_composite(im, (x, y))

def wrap(d, text, f, width):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    return lines + [cur]

def canvas(): return Image.new("RGBA", (W, H), BG + (255,))

def screen(key, box, strip):
    if key == "iro": im = Image.open(REPO / "iro-assets/iro-4.0/raw/en/01-learn-map.png").convert("RGB")
    else: im = Image.open(CAP / f"shot-{key}.png").convert("RGB").crop(box)
    assert im.width >= SW, key
    im = im.resize((SW, round(im.height * SW / im.width)), Image.LANCZOS)
    if strip:                                                         # the store card has rounded top corners: square them off, then add a status bar
        r, up = (22, 4) if key == "librivox" else (56, 12); m = Image.new("L", im.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((-1, -up, im.width, im.height + 200), radius=r, fill=255); b = Image.new("RGB", im.size, strip); b.paste(im, (0, 0), m); im = b
        top = 70; o = Image.new("RGB", (SW, im.height + top), strip); o.paste(im, (0, top)); d = ImageDraw.Draw(o, "RGBA"); k = 4
        t = Image.new("RGBA", (SW * k, top * k), (0, 0, 0, 0)); q = ImageDraw.Draw(t)
        q.rounded_rectangle((143 * k, 15 * k, 275 * k, 51 * k), radius=18 * k, fill=(4, 4, 4, 255)); q.text((68 * k, 34 * k), "9:41", font=F("Inter-SemiBold", 18 * k), fill=INK, anchor="mm")
        q.rounded_rectangle((345 * k, 28 * k, 370 * k, 40 * k), radius=4 * k, fill=INK)
        for i, b in enumerate((4, 6, 8, 11)): q.rounded_rectangle(((316 + i * 5) * k, (40 - b) * k, (319 + i * 5) * k, 40 * k), radius=k, fill=INK)
        t = t.resize((SW, top), Image.LANCZOS); o.paste(t, (0, 0), t); im = o
    return im

def frame(im, pad=13, r=66):
    f = Image.new("RGB", (im.width + pad * 2, im.height + pad * 2 + 120), (14, 14, 14)); f = rounded(f, r)
    t = Image.new("RGB", (im.width, im.height + 200)); t.paste(im, (0, 0)); s = rounded(t, r - pad).crop((0, 0, im.width, im.height)); f.alpha_composite(s, (pad, pad)); return f

def save(c, n): c.convert("RGB").save(DECK / f"slide-{n:02d}.jpg", "JPEG", quality=94, subsampling=0)

def cover():
    c = canvas(); d = ImageDraw.Draw(c); f = F("InterDisplay-Black", 124); y = 316
    for t in ["you deleted", "the apps. now", "get these 5"]: d.text((LEFT, y), t, font=f, fill=INK); y += 134
    # a home screen with the holes the deleted apps left, and the new ones moving in (Iro left off the cover)
    k = 2; pw = 760; ph = 1200; scr = Image.new("RGB", (pw * k, ph * k))
    q = ImageDraw.Draw(scr)
    for yy in range(ph * k):
        t = yy / (ph * k); q.line((0, yy, pw * k, yy), fill=tuple(int(a + (b - a) * t) for a, b in zip((52, 36, 22), (150, 104, 44))))
    q.rounded_rectangle((270 * k, 24 * k, 490 * k, 84 * k), radius=30 * k, fill=(4, 4, 4)); q.text((130 * k, 56 * k), "9:41", font=F("Inter-SemiBold", 34 * k), fill="white", anchor="mm")
    q.rounded_rectangle((630 * k, 45 * k, 676 * k, 67 * k), radius=7 * k, fill="white")
    for i, b in enumerate((8, 12, 16, 21)): q.rounded_rectangle(((578 + i * 10) * k, (67 - b) * k, (584 + i * 10) * k, 67 * k), radius=2 * k, fill="white")
    s = 126; gap = (pw - 4 * s) / 5; put = {1: "recime", 4: "librivox", 7: "tandem", 10: "fender"}
    for i in range(16):
        r, cc = divmod(i, 4); x = gap + cc * (s + gap); yy = 128 + r * 170
        if i in put: ic = icon(put[i], s * k); scr.paste(ic, (int(x * k), int(yy * k)), ic)
        else:
            m = Image.new("RGBA", (s * k, s * k), (0, 0, 0, 0)); e = ImageDraw.Draw(m); e.rounded_rectangle((3, 3, s * k - 4, s * k - 4), radius=int(s * k * .23), fill=(255, 255, 255, 20), outline=(255, 226, 170, 120), width=4)
            scr.paste(m, (int(x * k), int(yy * k)), m)
    fr = frame(scr.resize((pw, ph), Image.LANCZOS), 18, 92); shadow(c, fr, (W - fr.width) // 2, 800); return c

def app_slide(i, key, name, reason, box, strip):
    c = canvas(); d = ImageDraw.Draw(c); ic = 150; shadow(c, icon(key, ic), LEFT, 300); tx = LEFT + ic + 36
    d.text((tx, 300), f"app {i} of 5", font=F("InterDisplay-Bold", 40), fill=SOFT)
    size = 84
    while d.textlength(name, font=F("InterDisplay-Black", size)) > RIGHT - tx: size -= 2
    d.text((tx, 352), name, font=F("InterDisplay-Black", size), fill=INK)
    fr = F("InterDisplay-Medium", 46); y = 490; lines = wrap(d, reason, fr, RIGHT - LEFT); assert len(lines) <= 2, (key, lines)
    for ln in lines: d.text((LEFT, y), ln, font=fr, fill=SOFT); y += 60
    x0, y0, x1, y1 = LEFT, 650, W - LEFT, 1480                       # panel crops the phone at its bottom edge
    p = Image.new("RGBA", (x1 - x0, y1 - y0), PANEL + (255,)); ph = frame(screen(key, box, strip))
    assert 46 + 13 + (ph.height - 146) >= p.height, (key, ph.height)
    shadow(p, ph.crop((0, 0, ph.width, p.height - 46)), (p.width - ph.width) // 2, 46, .3, 24, 10); c.alpha_composite(rounded(p, 56), (x0, y0)); return c

def outro():
    c = canvas(); d = ImageDraw.Draw(c); f = F("InterDisplay-Black", 92); y = 316
    for ln in wrap(d, "which one are you downloading first?", f, RIGHT - LEFT): d.text((LEFT, y), ln, font=f, fill=INK); y += 104
    y += 46
    for i, a in enumerate(APPS):
        shadow(c, icon(a[0], 122), LEFT, y); d.text((LEFT + 162, y + 61), f"{i + 1}. {a[1]}", font=F("InterDisplay-Bold", 56), fill=INK, anchor="lm"); y += 160
    assert y <= 1480, y; return c

if __name__ == "__main__":
    save(cover(), 1)
    for i, a in enumerate(APPS): save(app_slide(i + 1, *a), i + 2)
    save(outro(), 7)
