"""Build 'unpopular app opinions' for @alexlearns.ai (7 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from the deck folder or anywhere)
New test, Dec 20, 2026: hot takes on huge apps as comment bait (the delete-before-2027 series
wins on people arguing in the comments). Gold cover with no Iro; Iro AI is take 3 (slide 4),
same styling as the other takes. Icons reused from earlier alexlearns decks (App Store captures);
Iro 4.0 icon (d1-bold-violet). Fresh build file for this deck; no shared code changed.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DECK = Path(__file__).resolve().parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
W, H = 1080, 1920
GOLD = (240, 196, 84)
CREAM = (244, 242, 237)
INK = (17, 17, 17)
GREY = (95, 95, 95)
LEFT, RIGHT = 90, 930

TAKES = [
    ("duolingo", "Duolingo", "Duolingo is a game, not a language class."),
    ("snapchat", "Snapchat", "Snapchat streaks are a chore you agreed to."),
    ("iro-4.0-d1-bold-violet", "Iro AI", "You don't need an AI course. You need 5 minutes a day."),
    ("bereal", "BeReal", "BeReal was the last fun social app."),
    ("notes", "Apple Notes", "Apple Notes beats every productivity app you downloaded."),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def icon(name, size, inset=0.05):
    src = Image.open(CAP / f"icon-{name}.png").convert("RGBA")
    edge = src.getpixel((src.width // 2, max(2, src.height // 40)))
    flat = Image.new("RGBA", src.size, edge[:3] + (255,))
    flat.alpha_composite(src)
    im = flat.convert("RGB")
    if inset:
        d = int(im.width * inset)
        im = im.crop((d, d, im.width - d, im.width - d))
    im = im.resize((size, size), Image.LANCZOS)
    k = 4
    mask = Image.new("L", (size * k, size * k), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * k - 1, size * k - 1), radius=int(size * k * 0.225), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def paste_icon(c, im, x, y):
    sh = Image.new("RGBA", c.size, (0, 0, 0, 0))
    blob = Image.new("RGBA", im.size, (0, 0, 0, 255))
    blob.putalpha(im.split()[3].point(lambda v: int(v * 0.22)))
    sh.paste(blob, (x, y + 14), blob)
    c.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18)))
    c.alpha_composite(im, (x, y))


def wrap(d, text, f, width):
    out, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= width:
            cur = t
        else:
            out.append(cur)
            cur = w
    out.append(cur)
    return out


def canvas(bg):
    return Image.new("RGBA", (W, H), bg + (255,))


def save(c, n):
    c.convert("RGB").save(DECK / f"slide-{n:02d}.jpg", "JPEG", quality=92)
    print("wrote", f"slide-{n:02d}.jpg")


def cover():
    c = canvas(GOLD)
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 150)
    y = 420
    for t in ["unpopular", "app opinions"]:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += 160
    d.text((LEFT, y + 30), "(fight me in the comments)", font=font("InterDisplay-Medium", 56), fill=(70, 55, 20))
    # the non-Iro apps, tilted like a hand of cards
    names = [t[0] for t in TAKES if "iro" not in t[0]]
    s = 200
    x0 = (W - (len(names) * s + (len(names) - 1) * 40)) // 2
    for i, n in enumerate(names):
        im = icon(n, s).rotate([-8, 4, -4, 8][i], resample=Image.BICUBIC, expand=True)
        paste_icon(c, im, x0 + i * (s + 40) - 10, 1080 + [0, 30, 10, 40][i])
    return c


def take(i, t):
    name, label, text = t
    c = canvas(CREAM)
    d = ImageDraw.Draw(c)
    pill = f"hot take {i} / {len(TAKES)}"
    fp = font("InterDisplay-Bold", 38)
    tw = d.textlength(pill, font=fp)
    d.rounded_rectangle((LEFT, 320, LEFT + tw + 52, 384), radius=32, fill=GOLD)
    d.text((LEFT + 26, 352), pill, font=fp, fill=INK, anchor="lm")
    s = 200
    paste_icon(c, icon(name, s, inset=0 if "iro" in name else 0.05), LEFT, 450)
    d.text((LEFT + s + 40, 450 + s // 2), label, font=font("InterDisplay-Bold", 70), fill=INK, anchor="lm")
    size = 104
    f = font("InterDisplay-Black", size)
    lines = wrap(d, text, f, RIGHT - LEFT)
    while len(lines) * size * 1.12 > 500:
        size -= 4
        f = font("InterDisplay-Black", size)
        lines = wrap(d, text, f, RIGHT - LEFT)
    y = 740
    for ln in lines:
        d.text((LEFT, y), ln, font=f, fill=INK)
        y += int(size * 1.12)
    # agree / disagree buttons
    y = max(y + 60, 1290)
    fb = font("InterDisplay-Bold", 46)
    x = LEFT
    for lab, fill, ink in [("agree", INK, (255, 255, 255)), ("disagree", (255, 255, 255), INK)]:
        bw = d.textlength(lab, font=fb) + 90
        d.rounded_rectangle((x, y, x + bw, y + 96), radius=48, fill=fill, outline=INK, width=4)
        d.text((x + bw / 2, y + 48), lab, font=fb, fill=ink, anchor="mm")
        x += bw + 30
    assert y + 96 <= 1470, (i, y)
    return c


def outro():
    c = canvas(GOLD)
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 116)
    y = 560
    for ln in wrap(d, "which one are you fighting me on?", f, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=f, fill=INK)
        y += 128
    d.text((LEFT, y + 30), "lmk what you think in the comments", font=font("InterDisplay-Medium", 52), fill=(70, 55, 20))
    s, gap = 136, 40
    for k, t in enumerate(TAKES):
        paste_icon(c, icon(t[0], s, inset=0 if "iro" in t[0] else 0.05), LEFT + k * (s + gap), y + 200)
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, t in enumerate(TAKES, 1):
        save(take(i, t), i + 1)
    save(outro(), len(TAKES) + 2)
