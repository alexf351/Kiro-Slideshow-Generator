"""Build 'an app for every friend in the group chat' for @alexlearns.ai (7 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from the deck folder or anywhere)
NEW format, Dec 21, 2026: one friend type per slide ("the friend who never pays you back") matched
to one app, built to be sent to a group chat (shares) and argued about ("which friend are you?").
Gold cover with no Iro; Iro AI is friend 3 (slide 4), same styling as the others.
Icons reused from earlier alexlearns decks (App Store captures); Iro 4.0 icon (d1-bold-violet).
Fresh build file for this deck; no shared code changed.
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

FRIENDS = [
    ("never pays you back", "splitwise", "Splitwise",
     "keeps a running tab of who owes who, so nobody has to bring it up"),
    ("can't wake up", "alarmy", "Alarmy",
     "the alarm won't stop until you do a mission, like a math problem or a photo of your sink"),
    ("still doesn't know how to use AI", "iro-4.0-d1-bold-violet", "Iro AI",
     "5-minute lessons that teach you to actually use ChatGPT and Claude"),
    ("always gets lost", "citymapper", "Citymapper",
     "step-by-step train, bus and walking directions in big cities"),
    ("can't put their phone down", "onesec", "one sec",
     "makes you take a breath before TikTok or Instagram opens"),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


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
    k = 4
    mask = Image.new("L", (size * k, size * k), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * k - 1, size * k - 1), radius=int(size * k * 0.225), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def shadowed(canvas, im, x, y, blur=18, alpha=0.22, dy=14):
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
    c = Image.new("RGBA", (W, H), GOLD + (255,))
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 118)
    lines = ["an app for every", "friend in the", "group chat"]
    y = 360
    for t in lines:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += 128
    d.text((LEFT, y + 24), "(send this to the group chat)", font=font("InterDisplay-SemiBold", 52), fill=(70, 55, 20))
    # chat bubble with icon tiles, no Iro on the cover
    top = y + 160
    bub = (LEFT, top, RIGHT, top + 360)
    card = Image.new("RGBA", c.size, (0, 0, 0, 0))
    ImageDraw.Draw(card).rounded_rectangle(bub, radius=60, fill=(255, 255, 255, 255))
    sh = card.split()[3].point(lambda v: int(v * 0.18))
    shimg = Image.new("RGBA", c.size, (0, 0, 0, 0))
    blk = Image.new("RGBA", c.size, (0, 0, 0, 255))
    blk.putalpha(sh)
    shimg.alpha_composite(blk, (0, 16))
    c.alpha_composite(shimg.filter(ImageFilter.GaussianBlur(20)))
    c.alpha_composite(card)
    d = ImageDraw.Draw(c)
    d.polygon([(LEFT + 70, top + 350), (LEFT + 40, top + 420), (LEFT + 150, top + 350)], fill="white")
    names = ["splitwise", "alarmy", "citymapper", "onesec"]
    s, gap = 170, 32
    x0 = LEFT + ((RIGHT - LEFT) - (len(names) * s + (len(names) - 1) * gap)) // 2
    for i, n in enumerate(names):
        shadowed(c, icon(n, s), x0 + i * (s + gap), top + 95, blur=10, alpha=0.18, dy=8)
    return c


def friend(i, fr):
    who, key, name, why = fr
    c = Image.new("RGBA", (W, H), CREAM + (255,))
    d = ImageDraw.Draw(c)
    pill = f"{i:02d} / {len(FRIENDS):02d}"
    fp = font("InterDisplay-SemiBold", 36)
    tw = d.textlength(pill, font=fp)
    d.rounded_rectangle((LEFT, 320, LEFT + tw + 48, 380), radius=30, outline=(200, 197, 190), width=3)
    d.text((LEFT + 24, 329), pill, font=fp, fill=GREY)
    d.text((LEFT, 430), "THE FRIEND WHO", font=font("InterDisplay-Bold", 44), fill=(184, 138, 20))
    size = 104
    fw = font("InterDisplay-Black", size)
    lines = wrap(d, who, fw, RIGHT - LEFT)
    while len(lines) > 3:
        size -= 6
        fw = font("InterDisplay-Black", size)
        lines = wrap(d, who, fw, RIGHT - LEFT)
    y = 495
    for t in lines:
        d.text((LEFT, y), t, font=fw, fill=INK)
        y += int(size * 1.1)
    # app card
    top = y + 60
    fr_ = font("InterDisplay-Medium", 50)
    wl = wrap(d, why, fr_, RIGHT - LEFT - 100)
    hgt = 50 + 200 + 50 + len(wl) * 66 + 40
    assert top + hgt <= 1470, (i, top + hgt)
    card = (LEFT, top, RIGHT, top + hgt)
    d.rounded_rectangle(card, radius=44, fill=(255, 255, 255))
    d.text((LEFT + 50, top + 22), "", font=fr_)
    shadowed(c, icon(key, 200), LEFT + 50, top + 50, blur=12, alpha=0.18, dy=8)
    d = ImageDraw.Draw(c)
    d.text((LEFT + 50 + 200 + 40, top + 50 + 100), name, font=font("InterDisplay-Black", 84), fill=INK, anchor="lm")
    yy = top + 50 + 200 + 50
    for t in wl:
        d.text((LEFT + 50, yy), t, font=fr_, fill=(55, 55, 55))
        yy += 66
    return c


def outro():
    c = Image.new("RGBA", (W, H), CREAM + (255,))
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 120)
    y = 560
    for t in ["which friend", "are you?"]:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += 132
    d.text((LEFT, y + 30), "send this to the group chat", font=font("InterDisplay-Medium", 54), fill=GREY)
    s, gap = 136, 40
    for k, fr in enumerate(FRIENDS):
        shadowed(c, icon(fr[1], s), LEFT + k * (s + gap), y + 190, blur=10, alpha=0.18, dy=8)
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, fr in enumerate(FRIENDS, 1):
        save(friend(i, fr), i + 1)
    save(outro(), len(FRIENDS) + 2)
