"""Build 'you can only keep one app for 2027' (this or that) for @alexlearns.ai (8 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from anywhere)
New format, Thu Dec 17, 2026: each slide is one round, two rival apps, pick one.
The comment fights on 'delete before 2027' (Spotify vs Apple Music, Google Maps vs Apple Maps)
are where that series gets its views, so here the argument is the whole post.
Gold background (Alex: the gold cover works best on alexlearns). Iro AI is round 3, slide 4,
styled like every other app. Icons in ../capture: App Store icon captures (apps.apple.com,
Dec 17: Uber, Lyft, Notion) and icons reused from earlier alexlearns decks, plus the Iro 4.0
icon (d1-bold-violet).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DECK = Path(__file__).resolve().parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
W, H = 1080, 1920
BG = (245, 196, 52)
INK = (17, 17, 17)
SOFT = (74, 58, 18)
CX = 510  # centre of the safe area (80..940)

ROUNDS = [
    ("the scroll app", ("instagram", "Instagram"), ("tiktok", "TikTok")),
    ("the chat app", ("whatsapp", "WhatsApp"), ("snapchat", "Snapchat")),
    ("your 5 minutes a day", ("duolingo", "Duolingo"), ("iro-4.0-d1-bold-violet", "Iro AI")),
    ("the ride app", ("uber", "Uber"), ("lyft", "Lyft")),
    ("the watch app", ("netflix", "Netflix"), ("youtube", "YouTube")),
    ("the notes app", ("notes", "Notes"), ("notion", "Notion")),
]
INSET = {"iro-4.0-d1-bold-violet": 0.0}


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def icon(name, size):
    src = Image.open(CAP / f"icon-{name}.png").convert("RGBA")
    edge = src.getpixel((src.width // 2, max(2, src.height // 40)))
    flat = Image.new("RGBA", src.size, edge[:3] + (255,))
    flat.alpha_composite(src)
    im = flat.convert("RGB")
    d = int(im.width * INSET.get(name, 0.04))
    if d:
        im = im.crop((d, d, im.width - d, im.height - d))
    im = im.resize((size, size), Image.LANCZOS)
    s = 4
    mask = Image.new("L", (size * s, size * s), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * s - 1, size * s - 1), radius=int(size * s * 0.225), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def paste_icon(canvas, im, x, y):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    blob = Image.new("RGBA", im.size, (60, 40, 0, 255))
    blob.putalpha(im.split()[3].point(lambda v: int(v * 0.30)))
    sh.paste(blob, (x, y + 18), blob)
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)))
    canvas.alpha_composite(im, (x, y))


def centered(d, text, f, y, fill=INK, cx=CX):
    w = d.textlength(text, font=f)
    d.text((cx - w / 2, y), text, font=f, fill=fill)


def pill(d, text, y):
    f = font("InterDisplay-SemiBold", 34)
    w = d.textlength(text, font=f)
    d.rounded_rectangle((CX - w / 2 - 30, y, CX + w / 2 + 30, y + 64), radius=32, outline=INK, width=3)
    d.text((CX - w / 2, y + 12), text, font=f, fill=INK)


def or_badge(d, cx, cy, r=62):
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=INK)
    f = font("InterDisplay-Black", 52)
    w = d.textlength("or", font=f)
    d.text((cx - w / 2, cy - 36), "or", font=f, fill=BG)


def matchup(c, d, a, b, top, size):
    gap = 120
    xl = CX - gap // 2 - size
    xr = CX + gap // 2
    paste_icon(c, icon(a[0], size), xl, top)
    paste_icon(c, icon(b[0], size), xr, top)
    d = ImageDraw.Draw(c)
    or_badge(d, CX, top + size // 2)
    return d, xl, xr


def new():
    c = Image.new("RGBA", (W, H), BG + (255,))
    return c, ImageDraw.Draw(c)


def save(c, n):
    c.convert("RGB").save(DECK / f"slide-{n:02d}.jpg", quality=92)


def cover():
    c, d = new()
    f = font("InterDisplay-Black", 118)
    for i, line in enumerate(["you can only", "keep one app", "for 2027"]):
        centered(d, line, f, 390 + i * 128)
    centered(d, "pick one per round. no switching.", font("InterDisplay-Medium", 44), 820, fill=SOFT)
    d, xl, xr = matchup(c, d, ROUNDS[0][1], ROUNDS[0][2], 960, 250)
    centered(d, "6 rounds", font("InterDisplay-Bold", 40), 1270, fill=SOFT)
    save(c, 1)


def round_slide(i):
    theme, a, b = ROUNDS[i]
    c, d = new()
    pill(d, f"round {i + 1} of {len(ROUNDS)}", 390)
    fs = 92
    while d.textlength(theme, font=font("InterDisplay-Black", fs)) > 800:
        fs -= 2
    centered(d, theme, font("InterDisplay-Black", fs), 510 + (92 - fs) // 2)
    size = 300
    d, xl, xr = matchup(c, d, a, b, 700, size)
    fn = font("InterDisplay-Bold", 54)
    centered(d, a[1], fn, 700 + size + 40, cx=xl + size // 2)
    centered(d, b[1], fn, 700 + size + 40, cx=xr + size // 2)
    centered(d, "only one stays on your phone", font("InterDisplay-Medium", 40), 1190, fill=SOFT)
    save(c, i + 2)


def outro():
    c, d = new()
    f = font("InterDisplay-Black", 118)
    for i, line in enumerate(["comment", "your 6 picks"]):
        centered(d, line, f, 420 + i * 128)
    centered(d, "which round was the hardest?", font("InterDisplay-Medium", 46), 740, fill=SOFT)
    x0 = CX - (6 * 120 + 5 * 24) // 2
    for k, (_, a, b) in enumerate(ROUNDS):
        x = x0 + k * 144
        paste_icon(c, icon(a[0], 120), x, 900)
        paste_icon(c, icon(b[0], 120), x, 1050)
    d = ImageDraw.Draw(c)
    centered(d, "@alexlearns.ai", font("InterDisplay-Medium", 36), 1250, fill=SOFT)
    save(c, len(ROUNDS) + 2)


if __name__ == "__main__":
    cover()
    for i in range(len(ROUNDS)):
        round_slide(i)
    outro()
    print("ok")
