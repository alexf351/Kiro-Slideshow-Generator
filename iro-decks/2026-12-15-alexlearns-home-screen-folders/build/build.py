"""Build 'organize your home screen into 5 folders before 2027' for @alexlearns.ai
(7 slides, 1080x1920 JPEG). New format, Dec 15, 2026.

Run: python3 build/build.py
Icons in ../capture are App Store icon captures reused from earlier alexlearns decks
(project-files iro-decks), plus the Iro 4.0 icon (d1-bold-violet).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DECK = Path(__file__).resolve().parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
W, H = 1080, 1920
INK = (24, 20, 14)
SUBC = (88, 70, 40)
LEFT, RIGHT = 90, 930
IRO = "iro-4.0-d1-bold-violet"

FOLDERS = [
    ("Morning", "the apps that get you up and going",
     [("sleepcycle", "Sleep Cycle"), ("rise", "Rise"), ("fabulous", "Fabulous"), ("finch", "Finch")]),
    ("Focus", "the ones that stop the doomscroll",
     [("opal", "Opal"), ("onesec", "one sec"), ("forest", "Forest"), ("brainfm", "Brain.fm")]),
    ("Learn", "5 minutes a day actually adds up",
     [(IRO, "Iro AI"), ("duolingo", "Duolingo"), ("headway", "Headway"), ("brilliant", "Brilliant")]),
    ("Money", "so you know where it all goes",
     [("ynab", "YNAB"), ("splitwise", "Splitwise"), ("wise", "Wise"), ("cardpointers", "CardPointers")]),
    ("Travel", "every trip, one swipe away",
     [("flighty", "Flighty"), ("kayak", "KAYAK"), ("citymapper", "Citymapper"), ("airalo", "Airalo")]),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def background():
    # warm gold gradient (gold covers do best on this account)
    top, bot = (236, 214, 170), (205, 172, 118)
    im = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        d.line((0, y, W, y), fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((-200, 200, 900, 1200), fill=(255, 240, 205, 120))
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    im = im.convert("RGBA")
    im.alpha_composite(glow)
    return im


def icon(name, size):
    src = Image.open(CAP / f"icon-{name}.png").convert("RGBA")
    edge = src.getpixel((src.width // 2, max(2, src.height // 40)))
    flat = Image.new("RGBA", src.size, edge[:3] + (255,))
    flat.alpha_composite(src)
    im = flat.convert("RGB")
    if IRO not in name:
        s, dd = im.width, int(im.width * 0.05)
        im = im.crop((dd, dd, s - dd, s - dd))
    im = im.resize((size, size), Image.LANCZOS)
    sc = 4
    mask = Image.new("L", (size * sc, size * sc), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * sc - 1, size * sc - 1), radius=int(size * sc * 0.225), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def shadowed(canvas, im, x, y, alpha=0.25, blur=16, dy=12):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    blob = Image.new("RGBA", im.size, (60, 40, 10, 255))
    blob.putalpha(im.split()[3].point(lambda v: int(v * alpha)))
    sh.paste(blob, (x, y + dy), blob)
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
    canvas.alpha_composite(im, (x, y))


def panel(canvas, box, radius, fill=(255, 255, 255, 120)):
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(box, radius=radius, fill=fill, outline=(255, 255, 255, 170), width=3)
    canvas.alpha_composite(layer)


def folder_thumb(apps, size):
    """Closed iOS-style folder: frosted square with a 2x2 of mini icons."""
    t = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(t).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.24),
                                        fill=(255, 255, 255, 150), outline=(255, 255, 255, 200), width=3)
    pad, gap = int(size * 0.14), int(size * 0.08)
    m = (size - 2 * pad - gap) // 2
    for k, (key, _) in enumerate(apps):
        t.alpha_composite(icon(key, m), (pad + (k % 2) * (m + gap), pad + (k // 2) * (m + gap)))
    return t


def wrap(d, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + ([cur] if cur else [])


def pill(d, x, y, text, size=38):
    f = font("InterDisplay-Bold", size)
    tw = d.textlength(text, font=f)
    d.rounded_rectangle((x, y, x + tw + 56, y + 70), radius=35, fill=INK)
    d.text((x + 28, y + 35), text, font=f, fill=(255, 255, 255), anchor="lm")


def cover():
    c = background()
    d = ImageDraw.Draw(c)
    pill(d, LEFT, 300, "before 2027")
    hook = ["organize your", "home screen into", "these 5 folders"]
    size = 124
    f = font("InterDisplay-Black", size)
    while max(d.textlength(t, font=f) for t in hook) > RIGHT - LEFT:
        size -= 2
        f = font("InterDisplay-Black", size)
    y = 410
    for ln in hook:
        d.text((LEFT, y), ln, font=f, fill=INK)
        y += 132
    d.text((LEFT, y + 14), "(and the apps that go in each)", font=font("InterDisplay-Medium", 50), fill=SUBC)
    s, gx, gy = 210, 95, 90
    fl = font("InterDisplay-SemiBold", 38)
    top = 950
    for r, row in enumerate([FOLDERS[:3], FOLDERS[3:]]):
        total = len(row) * s + (len(row) - 1) * gx
        x0 = (W - total) // 2 - 20
        for i, (name, _, apps) in enumerate(row):
            x, yy = x0 + i * (s + gx), top + r * (s + gy + 30)
            shadowed(c, folder_thumb(apps, s), x, yy, alpha=0.18)
            d.text((x + s // 2, yy + s + 22), name, font=fl, fill=INK, anchor="ma")
    return c


def folder_slide(n, name, line, apps):
    c = background()
    d = ImageDraw.Draw(c)
    pill(d, LEFT, 300, f"folder {n} of 5", 36)
    d.text((LEFT - 4, 400), name, font=font("InterDisplay-Black", 150), fill=INK)
    fs = font("InterDisplay-Medium", 50)
    y = 580
    for ln in wrap(d, line, fs, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=fs, fill=SUBC)
        y += 64
    box = (LEFT, 720, RIGHT, 1440)
    panel(c, box, 90)
    s = 230
    fn = font("InterDisplay-SemiBold", 42)
    cols = [LEFT + 210, LEFT + 630]
    for k, (key, label) in enumerate(apps):
        cx, yy = cols[k % 2], 790 + (k // 2) * 330
        shadowed(c, icon(key, s), cx - s // 2, yy, alpha=0.22)
        size = 42
        while d.textlength(label, font=fn) > 360:
            size -= 2
            fn = font("InterDisplay-SemiBold", size)
        d.text((cx, yy + s + 20), label, font=fn, fill=INK, anchor="ma")
        fn = font("InterDisplay-SemiBold", 42)
    return c


def outro():
    c = background()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 112)
    y = 560
    for ln in wrap(d, "which folder are you making first?", f, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=f, fill=INK)
        y += 124
    d.text((LEFT, y + 30), "lmk what you think in the comments", font=font("InterDisplay-Medium", 52), fill=SUBC)
    s, gap = 140, 35
    fl = font("InterDisplay-SemiBold", 30)
    for k, (name, _, apps) in enumerate(FOLDERS):
        x, yy = LEFT + k * (s + gap), y + 200
        shadowed(c, folder_thumb(apps, s), x, yy, alpha=0.18)
        d.text((x + s // 2, yy + s + 16), name, font=fl, fill=INK, anchor="ma")
    return c


def save(im, n):
    im.convert("RGB").save(DECK / f"slide-{n:02d}.jpg", "JPEG", quality=92)
    print("wrote", f"slide-{n:02d}.jpg")


if __name__ == "__main__":
    save(cover(), 1)
    for n, (name, line, apps) in enumerate(FOLDERS, 1):
        save(folder_slide(n, name, line, apps), n + 1)
    save(outro(), len(FOLDERS) + 2)
