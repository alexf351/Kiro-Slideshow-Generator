"""Build 'new iPhone for Christmas? download these 4 apps first' for @alexlearns.ai (6 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from anywhere)
Replacement post, Sat Dec 19, 2026 (Alex: the ChatGPT annoyances post "doesn't make sense for
alexlearns", "needs to be app based"). App list, one app per slide, each with its in-app screen in a
phone frame. Iro AI is app 3 (slide 4), styled like the others. Gold background (Alex: gold works best).
Screens: each app's own US App Store screenshot (captured Dec 19, 2026), cropped to the phone;
Final Cut Camera's landscape screen gets a drawn phone frame. Iro uses
iro-assets/iro-4.0/app-store/en/01-learn-map.png. Reason lines checked against each App Store listing.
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
    ("gphotos", "Google Photos", "back up every photo from your old phone first, free up to 15 GB on your Google account"),
    ("fccamera", "Final Cut Camera", "Apple's free pro video camera: set ISO, shutter speed, white balance and focus yourself"),
    ("iro-4.0-d1-bold-violet", "Iro AI", "learn to actually use AI in 5-minute lessons you play like a game"),
    ("protonpass", "Proton Pass", "free unlimited passwords on every device, with 2FA codes and email aliases built in"),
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
    """In-app screen in a phone frame, from each app's App Store image."""
    if key == "fccamera":
        scr = Image.open(CAP / "shot-fccamera.png").convert("RGB")
        scr = scr.crop((6, 6, scr.width - 6, scr.height - 6))
        bez = 22
        w = max_w - 2 * bez
        h = int(scr.height * w / scr.width)
        scr = rounded(scr.resize((w, h), Image.LANCZOS), 52)
        body = Image.new("RGBA", (w + 2 * bez, h + 2 * bez), (0, 0, 0, 0))
        ImageDraw.Draw(body).rounded_rectangle((0, 0, body.width - 1, body.height - 1), radius=74, fill=(18, 18, 20, 255))
        ImageDraw.Draw(body).rounded_rectangle((3, 3, body.width - 4, body.height - 4), radius=72, outline=(70, 70, 76, 255), width=3)
        body.alpha_composite(scr, (bez, bez))
        return body
    if key.startswith("iro"):
        im = Image.open(REPO / "iro-assets/iro-4.0/app-store/en/01-learn-map.png").convert("RGB")
        im = im.crop((132, 700, 1172, 2772))
    elif key == "gphotos":
        im = Image.open(CAP / "shot-gphotos.png").convert("RGB")
        im = im.crop((60, 232, 664, 1500))
    else:  # protonpass
        im = Image.open(CAP / "shot-protonpass.png").convert("RGB")
        im = im.crop((84, 476, 660, im.height - 6))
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
    # small pill
    pf = font("InterDisplay-Bold", 40)
    tw = d.textlength("before Christmas", font=pf)
    d.rounded_rectangle((LEFT, 312, LEFT + tw + 56, 372), radius=30, fill=INK)
    d.text((LEFT + 28, 342), "before Christmas", font=pf, fill=BG, anchor="lm")
    f = font("InterDisplay-Black", 118)
    y = 410
    for t in ["new iPhone?", "download these", "4 apps first"]:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += 128
    d.text((LEFT, y + 18), "(set it up right before 2027)", font=font("InterDisplay-SemiBold", 52), fill=SOFT)
    s, gap = 180, 36
    top = 1080
    x0 = (W - (4 * s + 3 * gap)) // 2
    for i, (key, name, _) in enumerate(APPS):
        shadow_paste(c, icon(key, s), x0 + i * (s + gap), top)
    return c


def app_slide(i, key, name, reason):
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
    ph = phone(key, 880 if key == "fccamera" else 560, 1520 - top if key != "fccamera" else 600)
    x = (W - ph.width) // 2
    if key == "fccamera":
        top = top + 160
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
    for i, (key, name, _) in enumerate(APPS):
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
