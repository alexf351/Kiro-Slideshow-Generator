"""Build '4 apps that feel like a cheat code' for @alexlearns.ai (6 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from anywhere)
Extra post, Sat Dec 19, 2026 evening (Alex: a different alexlearns post for now, no Iro on the cover,
since the last two had Iro on the cover pic). Cover shows the other three app icons only.
One app per slide with its App Store screen; Iro AI is app 3 (slide 4), styled like the others.
Screens: each app's own US App Store screenshot (captured Dec 19, 2026), headline cropped off.
Iro uses iro-assets/iro-4.0/app-store/en/01-learn-map.png. Reason lines checked against each listing.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DECK = Path(__file__).resolve().parent.parent
REPO = DECK.parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
W, H = 1080, 1920
BG = (245, 196, 52)
INK = (17, 17, 17)
SOFT = (74, 58, 18)
LEFT, RIGHT = 80, 940

APPS = [
    ("drops", "Drops", "learn a new language with quick word games and pictures, 55+ languages to pick from", (0, 300)),
    ("yousician", "Yousician", "guitar lessons that listen while you play and tell you right away if you got it", (0, 280)),
    ("iro-4.0-d1-bold-violet", "Iro AI", "5-minute AI lessons you play like a game, so you get good at AI without a course", None),
    ("enki", "Enki", "bite-size coding workouts in Python, SQL and more, with a coach when you get stuck", (0, 340)),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def rounded(im, radius):
    sc = 3
    w, h = im.size
    mask = Image.new("L", (w * sc, h * sc), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w * sc - 1, h * sc - 1), radius=radius * sc, fill=255)
    im = im.convert("RGBA")
    im.putalpha(mask.resize((w, h), Image.LANCZOS))
    return im


def icon(name, size):
    src = Image.open(CAP / f"icon-{name}.png").convert("RGBA")
    edge = src.getpixel((src.width // 2, max(2, src.height // 40)))
    flat = Image.new("RGBA", src.size, edge[:3] + (255,))
    flat.alpha_composite(src)
    im = flat.convert("RGB")
    if "iro" not in name:
        s = im.width
        d = int(s * 0.05)
        im = im.crop((d, d, s - d, s - d))
    im = im.resize((size, size), Image.LANCZOS)
    return rounded(im, int(size * 0.225))


def shadow_paste(canvas, im, x, y, strength=0.3, blur=22, dy=18):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    a = im.split()[3].point(lambda v: int(v * strength))
    blob = Image.new("RGBA", im.size, (0, 0, 0, 255))
    blob.putalpha(a)
    sh.paste(blob, (x, y + dy), blob)
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
    canvas.alpha_composite(im, (x, y))


def wrap(d, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def canvas():
    c = Image.new("RGBA", (W, H), BG + (255,))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((300, 900, 1500, 2200), fill=(255, 226, 120, 130))
    c.alpha_composite(glow.filter(ImageFilter.GaussianBlur(180)))
    return c


def phone(key, max_w, max_h):
    """The app's own App Store screen, headline cropped off."""
    if key.startswith("iro"):
        im = Image.open(REPO / "iro-assets/iro-4.0/app-store/en/01-learn-map.png").convert("RGB")
        im = im.crop((132, 700, 1172, 2772))
    else:
        im = Image.open(CAP / f"shot-{key}.png").convert("RGB")
        top = {a[0]: a[3] for a in APPS}[key][1]
        im = im.crop((6, top, im.width - 6, im.height - 6))
    s = min(max_w / im.width, max_h / im.height)
    im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
    return rounded(im, 40)


def save(c, n):
    out = DECK / f"slide-{n:02d}.jpg"
    c.convert("RGB").save(out, "JPEG", quality=92)
    print("wrote", out.name)


def cover():
    c = canvas()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 124)
    y = 330
    for t in ["4 apps that", "feel like a", "cheat code"]:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += 134
    d.text((LEFT, y + 18), "(for learning anything in 2027)", font=font("InterDisplay-SemiBold", 52), fill=SOFT)
    s, gap = 200, 44
    top = 1060
    keys = [a[0] for a in APPS if not a[0].startswith("iro")]
    x0 = (W - (len(keys) * s + (len(keys) - 1) * gap)) // 2
    for i, key in enumerate(keys):
        shadow_paste(c, icon(key, s), x0 + i * (s + gap), top)
    return c


def app_slide(i, key, name, reason, crop=None):
    c = canvas()
    d = ImageDraw.Draw(c)
    ic = 150
    shadow_paste(c, icon(key, ic), LEFT, 300)
    tx = LEFT + ic + 36
    colw = RIGHT - tx
    d.text((tx, 300), f"app {i} of 4", font=font("InterDisplay-Bold", 40), fill=SOFT)
    size = 84
    fn = font("InterDisplay-Black", size)
    while d.textlength(name, font=fn) > colw:
        size -= 4
        fn = font("InterDisplay-Black", size)
    d.text((tx, 352), name, font=fn, fill=INK)
    fr = font("InterDisplay-Medium", 46)
    y = 490
    for ln in wrap(d, reason, fr, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=fr, fill=SOFT)
        y += 60
    assert y <= 700, (name, y)
    top = y + 40
    ph = phone(key, 560, 1520 - top)
    x = (W - ph.width) // 2
    shadow_paste(c, ph, x, top)
    return c


def outro():
    c = canvas()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 92)
    y = 330
    for ln in wrap(d, "which one are you downloading first?", f, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=f, fill=INK)
        y += 104
    d.text((LEFT, y + 16), "lmk what you think in the comments", font=font("InterDisplay-SemiBold", 48), fill=SOFT)
    y += 140
    fl = font("InterDisplay-Bold", 56)
    for i, (key, name, _, _) in enumerate(APPS):
        shadow_paste(c, icon(key, 120), LEFT, y)
        d.text((LEFT + 160, y + 60), f"{i + 1}. {name}", font=fl, fill=INK, anchor="lm")
        y += 170
    assert y <= 1475, y
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, a in enumerate(APPS):
        save(app_slide(i + 1, *a), i + 2)
    save(outro(), 6)
