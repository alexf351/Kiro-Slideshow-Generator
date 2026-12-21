"""Build 'these apps are secretly owned by the same company' for @alexlearns.ai (8 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from the deck folder or anywhere)
NEW format, Dec 21, 2026: one parent company per slide with the apps it owns. No Iro anywhere
(Alex Dec 20: stop showing Iro in every alexlearns post). Comment bait: "which one surprised you?".
Facts (well-known acquisitions; OkCupid's App Store page lists Match Group as developer, read Dec 21):
Amazon bought IMDb 1998, Audible 2008, Goodreads 2013, Twitch 2014. Google bought YouTube 2006,
Waze 2013. Match Group runs Tinder, Hinge, OkCupid. The New York Times bought Wordle in 2022
(now in NYT Games). Strava bought Runna in 2025. Meta bought Instagram 2012, WhatsApp 2014, launched Threads 2023.
Icons: Twitch, IMDb, OkCupid, Waze captured Dec 21 from each app's US App Store page (browser);
the rest reused from earlier alexlearns decks. Fresh build file for this deck; no shared code changed.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DECK = Path(__file__).resolve().parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
W, H = 1080, 1920
CREAM = (244, 242, 237)
DARK = (16, 16, 18)
INK = (17, 17, 17)
GREY = (95, 95, 95)
LEFT, RIGHT = 90, 930

COMPANIES = [
    ("Amazon", [("audible", "Audible"), ("goodreads", "Goodreads"), ("twitch", "Twitch"), ("imdb", "IMDb")],
     "Amazon bought IMDb in 1998, Audible in 2008, Goodreads in 2013 and Twitch in 2014"),
    ("Google", [("youtube", "YouTube"), ("waze", "Waze"), ("googlemaps", "Google Maps")],
     "Google bought YouTube in 2006 and Waze in 2013. so Waze vs Google Maps is one company"),
    ("Match Group", [("tinder", "Tinder"), ("hinge", "Hinge"), ("okcupid", "OkCupid")],
     "switching dating apps? all three of these belong to the same company"),
    ("The New York Times", [("nytgames", "NYT Games"), ("nytcooking", "NYT Cooking")],
     "the Times bought Wordle in 2022. it lives in the NYT Games app now"),
    ("Strava", [("strava", "Strava"), ("runna", "Runna")],
     "Strava bought Runna, the running-plan app, in 2025"),
    ("Meta", [("instagram", "Instagram"), ("whatsapp", "WhatsApp"), ("threads", "Threads"), ("facebook", "Facebook")],
     "Meta bought Instagram in 2012 and WhatsApp in 2014, then built Threads in 2023"),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def icon(name, size):
    src = Image.open(CAP / f"icon-{name}.png").convert("RGBA")
    edge = src.getpixel((src.width // 2, max(2, src.height // 40)))
    flat = Image.new("RGBA", src.size, edge[:3] + (255,))
    flat.alpha_composite(src)
    im = flat.convert("RGB")
    s = im.width
    d = int(s * 0.05)
    im = im.crop((d, d, s - d, s - d)).resize((size, size), Image.LANCZOS)
    k = 4
    mask = Image.new("L", (size * k, size * k), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * k - 1, size * k - 1), radius=int(size * k * 0.225), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def shadowed(canvas, im, x, y, blur=14, alpha=0.22, dy=10):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    a = im.split()[3].point(lambda v: int(v * alpha))
    blob = Image.new("RGBA", im.size, (0, 0, 0, 255))
    blob.putalpha(a)
    sh.paste(blob, (x, y + dy), blob)
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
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
    canvas.convert("RGB").save(DECK / f"slide-{n:02d}.jpg", "JPEG", quality=92)
    print("wrote", f"slide-{n:02d}.jpg")


def cover():
    c = Image.new("RGBA", (W, H), DARK + (255,))
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 104)
    y = 330
    for t in ["these apps are", "secretly owned", "by the same", "company"]:
        d.text((LEFT, y), t, font=f, fill=(255, 255, 255))
        y += 112
    d.text((LEFT, y + 22), "(wait for #3)", font=font("InterDisplay-SemiBold", 50), fill=(190, 190, 195))
    # pairs joined by a dashed "=" link, no company named on the cover
    pairs = [("waze", "googlemaps"), ("goodreads", "twitch"), ("tinder", "hinge")]
    s = 140
    top = y + 130
    for r, (a, b) in enumerate(pairs):
        yy = top + r * (s + 40)
        xa = LEFT + 40
        xb = RIGHT - 40 - s
        shadowed(c, icon(a, s), xa, yy, alpha=0.5)
        shadowed(c, icon(b, s), xb, yy, alpha=0.5)
        d = ImageDraw.Draw(c)
        cy = yy + s // 2
        x = xa + s + 30
        while x < xb - 30:
            d.line((x, cy, min(x + 22, xb - 30), cy), fill=(240, 196, 84), width=6)
            x += 38
        d.ellipse((W // 2 - 34, cy - 34, W // 2 + 34, cy + 34), fill=(240, 196, 84))
        d.text((W // 2, cy - 2), "=", font=font("InterDisplay-Black", 64), fill=DARK, anchor="mm")
    assert top + 2 * (s + 40) + s <= 1470, top
    return c


def company(i, co):
    name, apps, fact = co
    c = Image.new("RGBA", (W, H), CREAM + (255,))
    d = ImageDraw.Draw(c)
    pill = f"{i:02d} / {len(COMPANIES):02d}"
    fp = font("InterDisplay-SemiBold", 36)
    tw = d.textlength(pill, font=fp)
    d.rounded_rectangle((LEFT, 320, LEFT + tw + 48, 380), radius=30, outline=(200, 197, 190), width=3)
    d.text((LEFT + 24, 329), pill, font=fp, fill=GREY)
    # icons
    n = len(apps)
    s = 200 if n <= 3 else 190
    cols = n if n <= 3 else 2
    if n == 2:
        s = 230
    gapx = 60 if cols == 3 else 110
    rows = (n + cols - 1) // cols
    fl = font("InterDisplay-SemiBold", 40)
    y0 = 440
    for k, (key, label) in enumerate(apps):
        r, col = divmod(k, cols)
        rowcount = min(cols, n - r * cols)
        total = rowcount * s + (rowcount - 1) * gapx
        x0 = LEFT + ((RIGHT - LEFT) - total) // 2
        x = x0 + col * (s + gapx)
        y = y0 + r * (s + 100)
        shadowed(c, icon(key, s), x, y)
        d = ImageDraw.Draw(c)
        d.text((x + s // 2, y + s + 22), label, font=fl, fill=INK, anchor="ma")
    y = y0 + rows * (s + 100) + 20
    d.text((LEFT, y), "ALL OWNED BY", font=font("InterDisplay-Bold", 44), fill=(184, 138, 20))
    size = 128
    fn = font("InterDisplay-Black", size)
    while d.textlength(name, font=fn) > RIGHT - LEFT:
        size -= 6
        fn = font("InterDisplay-Black", size)
    d.text((LEFT, y + 60), name, font=fn, fill=INK)
    fy = y + 60 + int(size * 1.2)
    ff = font("InterDisplay-Medium", 48)
    for t in wrap(d, fact, ff, RIGHT - LEFT):
        d.text((LEFT, fy), t, font=ff, fill=(55, 55, 55))
        fy += 64
    assert fy <= 1480, (i, fy)
    return c


def outro():
    c = Image.new("RGBA", (W, H), DARK + (255,))
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 116)
    y = 520
    for t in ["which one", "surprised you", "the most?"]:
        d.text((LEFT, y), t, font=f, fill=(255, 255, 255))
        y += 126
    d.text((LEFT, y + 30), "lmk what you think in the comments", font=font("InterDisplay-Medium", 50), fill=(190, 190, 195))
    keys = ["goodreads", "waze", "okcupid", "nytgames", "runna"]
    s, gap = 136, 40
    for k, key in enumerate(keys):
        shadowed(c, icon(key, s), LEFT + k * (s + gap), y + 190, alpha=0.5)
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, co in enumerate(COMPANIES, 1):
        save(company(i, co), i + 1)
    save(outro(), len(COMPANIES) + 2)
