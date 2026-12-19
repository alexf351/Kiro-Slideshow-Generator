"""Build 'top 5 apps to download before 2027' for @alexlearns.ai (6 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from anywhere)
New test, Sat Dec 19, 2026: a countdown with #1 saved for last (Volume ranked the countdown
format #1 of 44 in money, about 25x; a lead, not proof). Iro AI is #3 on slide 4, mid-deck,
styled like every other app. Gold background (Alex: gold works best on alexlearns).
Each app slide shows the app's own US App Store screenshot card (captured Dec 19, 2026).
Iro uses its Iro 4.0 App Store image (iro-assets/iro-4.0/app-store/en/03-practice-match-exercise.png).
Reason lines are checked against each App Store listing (read Dec 19, 2026).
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

APPS = [  # countdown order, #5 first
    (5, "bandsintown", "Bandsintown", "shot-bandsintown.png",
     "syncs with Spotify and Apple Music and pings you when your artists play near you"),
    (4, "finimize", "Finimize", "shot-finimize.png",
     "the day's biggest money news in 7 minutes or less, and you can just listen to it"),
    (3, "iro-4.0-d1-bold-violet", "Iro AI", "IRO",
     "5-minute AI lessons you play like a game, so you actually get good at using AI"),
    (2, "rakuten", "Rakuten", "shot-rakuten.png",
     "cash back at 3,500+ stores you already shop at, paid out to PayPal or check"),
    (1, "1se", "1 Second Everyday", "shot-1se.png",
     "film one second a day and by the end of 2027 you have a movie of your whole year"),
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


def shadow_paste(canvas, im, x, y, strength=0.28, blur=20, dy=16):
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
    # soft warm glow, top left
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((-400, -300, 700, 800), fill=(255, 226, 120, 120))
    c.alpha_composite(glow.filter(ImageFilter.GaussianBlur(160)))
    return c


def screenshot(name, width):
    if name == "IRO":
        im = Image.open(REPO / "iro-assets/iro-4.0/app-store/en/03-practice-match-exercise.png").convert("RGB")
    else:
        im = Image.open(CAP / name).convert("RGB")
        # trim the card's own rounded white corner pixels
        im = im.crop((4, 4, im.width - 4, im.height - 4))
        if name == "shot-1se.png":
            # drop the card's headline fragment, keep the calendar screen
            im = im.crop((0, 470, im.width, im.height))
    h = int(im.height * width / im.width)
    im = im.resize((width, h), Image.LANCZOS)
    return rounded(im, 44)


def save(c, n):
    out = DECK / f"slide-{n:02d}.jpg"
    c.convert("RGB").save(out, "JPEG", quality=92)
    print("wrote", out.name)


def cover():
    c = canvas()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 128)
    y = 330
    for t in ["top 5 apps to", "download", "before 2027"]:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += 138
    d.text((LEFT, y + 14), "(#1 is the one nobody talks about)", font=font("InterDisplay-SemiBold", 52), fill=SOFT)
    # five tiles: #5 to #2 show their icons, #1 is locked
    s, gap = 150, 22
    top = 1000
    x0 = (W - (5 * s + 4 * gap)) // 2 - 20
    order = [a for a in APPS]  # 5,4,3,2,1
    fl = font("InterDisplay-Black", 40)
    for i, (num, key, name, _, _) in enumerate(order):
        x = x0 + i * (s + gap)
        if num == 1:
            tile = Image.new("RGB", (s, s), (24, 22, 18))
            tile = rounded(tile, int(s * 0.225))
            shadow_paste(c, tile, x, top)
            d.text((x + s // 2, top + s // 2 + 4), "?", font=font("InterDisplay-Black", 96),
                   fill=(245, 196, 52), anchor="mm")
        else:
            shadow_paste(c, icon(key, s), x, top)
        d.text((x + s // 2, top + s + 46), f"#{num}", font=fl, fill=INK, anchor="mm")
    return c


def app_slide(num, key, name, shot, reason):
    c = canvas()
    d = ImageDraw.Draw(c)
    # right column: App Store screenshot card
    sw = 400
    card = screenshot(shot, sw)
    cx, cy = RIGHT - sw, 470
    if card.height > 1000:
        card = card.crop((0, 0, sw, 1000))
        card = rounded(card.convert("RGB"), 44)
    shadow_paste(c, card, cx, cy)
    # left column
    colw = cx - LEFT - 40
    d.text((LEFT - 6, 290), f"#{num}", font=font("InterDisplay-Black", 230), fill=INK)
    ic = 170
    shadow_paste(c, icon(key, ic), LEFT, 610)
    size = 76
    fn = font("InterDisplay-Black", size)
    lines = wrap(d, name, fn, colw)
    while len(lines) > 2 or max(d.textlength(t, font=fn) for t in lines) > colw:
        size -= 4
        fn = font("InterDisplay-Black", size)
        lines = wrap(d, name, fn, colw)
    y = 820
    for ln in lines:
        d.text((LEFT, y), ln, font=fn, fill=INK)
        y += int(size * 1.08)
    fr = font("InterDisplay-Medium", 44)
    y += 26
    for ln in wrap(d, reason, fr, colw):
        d.text((LEFT, y), ln, font=fr, fill=SOFT)
        y += 58
    if num == 1:
        y += 30
        fq = font("InterDisplay-Bold", 46)
        for ln in wrap(d, "which one are you downloading first?", fq, colw):
            d.text((LEFT, y), ln, font=fq, fill=INK)
            y += 58
    assert y <= 1470, (num, y)
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, a in enumerate(APPS):
        save(app_slide(*a), i + 2)
