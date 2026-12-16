"""Build "you've had these apps for years and you're using them wrong" for @alexlearns.ai
(8 slides, 1080x1920 JPEG). New test format, Dec 16, 2026.

Run: python3 build/build.py  (from anywhere)
Hugely popular apps (comment fuel) + one hidden feature each (save value).
Iro AI sits on slide 4 inside the ChatGPT tip, same icon styling as the other apps.
Icons in ../capture: App Store icon captures (apps.apple.com, Dec 16) and icons reused
from earlier alexlearns decks, plus the Iro 4.0 icon (d1-bold-violet).
Steps checked Dec 16 against each app's help pages / Meta's Nov 2024 announcement.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter

DECK = Path(__file__).resolve().parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
W, H = 1080, 1920
BG = (244, 242, 237)
INK = (17, 17, 17)
GREY = (110, 110, 110)
ACC = (214, 120, 30)
LEFT, RIGHT = 90, 930


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def icon(name, size, inset=0.05):
    src = Image.open(CAP / f"icon-{name}.png").convert("RGBA")
    edge = src.getpixel((src.width // 2, max(2, src.height // 40)))
    flat = Image.new("RGBA", src.size, edge[:3] + (255,))
    flat.alpha_composite(src)
    im = flat.convert("RGB")
    if inset:
        s = im.width
        d = int(s * inset)
        im = im.crop((d, d, s - d, s - d))
    im = im.resize((size, size), Image.LANCZOS)
    sc = 4
    mask = Image.new("L", (size * sc, size * sc), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * sc - 1, size * sc - 1), radius=int(size * sc * 0.225), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def paste_icon(canvas, im, x, y, strength=0.22):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    a = im.split()[3].point(lambda v: int(v * strength))
    blob = Image.new("RGBA", im.size, (0, 0, 0, 255))
    blob.putalpha(a)
    sh.paste(blob, (x, y + 14), blob)
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18)))
    canvas.alpha_composite(im, (x, y))


def wrap(draw, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=f) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def save(canvas, n):
    out = DECK / f"slide-{n:02d}.jpg"
    canvas.convert("RGB").save(out, "JPEG", quality=92)
    print("wrote", out.name)


def ic(name):
    return 0 if "iro" in name else 0.05


TIPS = [
    ("googlemaps", "Google Maps", "download maps so they work with no signal",
     ["tap your profile picture", "Offline maps", "Select your own map", "Download"], None),
    ("notes", "Notes", "it's a free document scanner",
     ["open any note", "tap the paperclip", "Scan Documents", "hold it over the page"], None),
    ("chatgpt", "ChatGPT", "stop typing one-line questions",
     ["give it a role", "add the context", "say what format you want back"],
     ("iro-4.0-d1-bold-violet", "Iro AI", "teaches you this in 5 min a day")),
    ("spotify", "Spotify", "set a sleep timer so it stops when you fall asleep",
     ["open the song that's playing", "tap the three dots", "Sleep timer"], None),
    ("instagram", "Instagram", "reset your feed when it gets bad",
     ["Settings", "Content preferences", "Reset suggested content"], None),
    ("youtube", "YouTube", "read any video instead of watching it",
     ["open the video description", "scroll down", "Show transcript"], None),
]
HOOK = ["you've had these", "apps for years", "and you're using", "them wrong"]


def cover():
    top, bot = (236, 214, 168), (205, 168, 108)
    c = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(c)
    for y in range(H):
        t = y / H
        d.line((0, y, W, y), fill=tuple(int(top[k] + (bot[k] - top[k]) * t) for k in range(3)) + (255,))
    size = 118
    f = font("InterDisplay-Black", size)
    while max(d.textlength(t, font=f) for t in HOOK) > RIGHT - LEFT:
        size -= 2
        f = font("InterDisplay-Black", size)
    y = 330
    for t in HOOK:
        d.text((LEFT, y), t, font=f, fill=(32, 24, 12))
        y += int(size * 1.08)
    names = [t[0] for t in TIPS if "iro" not in t[0]]
    s, gap = 210, 60
    y0 = y + 90
    rows = [names[:3], names[3:]]
    for r, row in enumerate(rows):
        total = len(row) * s + (len(row) - 1) * gap
        x0 = (W - total) // 2 - 20
        for i, n in enumerate(row):
            paste_icon(c, icon(n, s), x0 + i * (s + gap), y0 + r * (s + 55), 0.3)
    assert y0 + 2 * s + 55 <= 1470
    d.text((LEFT, y0 + 2 * s + 55 + 40), "@alexlearns.ai", font=font("InterDisplay-Medium", 34), fill=(110, 85, 45))
    return c


def tip(i, t):
    name, label, head, steps, extra = t
    c = Image.new("RGBA", (W, H), BG + (255,))
    d = ImageDraw.Draw(c)
    fh = font("InterDisplay-Black", 78)
    hl = wrap(d, head, fh, RIGHT - LEFT)
    fs = font("InterDisplay-Medium", 48)
    s_ic = 170
    card_h = 70 + len(steps) * 92 + (190 if extra else 0) + 20
    block = 60 + 30 + s_ic + 50 + len(hl) * 90 + 40 + card_h
    top = 320 + max(0, (1460 - 320 - block) // 2)
    pill = f"{i:02d} / {len(TIPS):02d}"
    fp = font("InterDisplay-SemiBold", 36)
    tw = d.textlength(pill, font=fp)
    d.rounded_rectangle((LEFT, top, LEFT + tw + 48, top + 60), radius=30, outline=(200, 197, 190), width=3)
    d.text((LEFT + 24, top + 9), pill, font=fp, fill=GREY)
    y = top + 90
    paste_icon(c, icon(name, s_ic, ic(name)), LEFT, y)
    d.text((LEFT + s_ic + 40, y + s_ic // 2), label, font=font("InterDisplay-Black", 84), fill=INK, anchor="lm")
    y += s_ic + 50
    for ln in hl:
        d.text((LEFT, y), ln, font=fh, fill=INK)
        y += 90
    y += 40
    d.rounded_rectangle((LEFT - 10, y, RIGHT + 10, y + card_h), radius=40, fill=(255, 255, 255))
    d.text((LEFT + 30, y + 30), "HOW", font=font("InterDisplay-Bold", 34), fill=ACC)
    yy = y + 92
    fn = font("InterDisplay-Bold", 48)
    for k, st in enumerate(steps):
        d.ellipse((LEFT + 30, yy, LEFT + 92, yy + 62), fill=INK)
        d.text((LEFT + 61, yy + 31), str(k + 1), font=font("InterDisplay-Bold", 34), fill="white", anchor="mm")
        d.text((LEFT + 120, yy + 31), st, font=fn if k == len(steps) - 1 else fs, fill=INK, anchor="lm")
        yy += 92
    if extra:
        ename, elabel, edesc = extra
        d.line((LEFT + 30, yy + 4, RIGHT - 30, yy + 4), fill=(225, 222, 215), width=3)
        s2 = 104
        paste_icon(c, icon(ename, s2, ic(ename)), LEFT + 30, yy + 30, 0.15)
        d.text((LEFT + 30 + s2 + 30, yy + 30 + 8), elabel, font=font("InterDisplay-Black", 50), fill=INK)
        d.text((LEFT + 30 + s2 + 30, yy + 30 + 66), edesc, font=fs, fill=(70, 70, 70))
        assert LEFT + 30 + s2 + 30 + d.textlength(edesc, font=fs) <= RIGHT + 10, edesc
    for st in steps:
        assert LEFT + 120 + d.textlength(st, font=fn) <= RIGHT, st
    assert y + card_h <= 1470, (i, y + card_h)
    return c


def outro():
    c = Image.new("RGBA", (W, H), BG + (255,))
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 112)
    y = 560
    for ln in wrap(d, "which one did you not know?", f, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=f, fill=INK)
        y += 124
    d.text((LEFT, y + 30), "lmk what you think in the comments", font=font("InterDisplay-Medium", 52), fill=GREY)
    s, gap = 118, 26
    for k, t in enumerate(TIPS):
        paste_icon(c, icon(t[0], s), LEFT + k * (s + gap), y + 200)
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, t in enumerate(TIPS, 1):
        save(tip(i, t), i + 1)
    save(outro(), len(TIPS) + 2)
