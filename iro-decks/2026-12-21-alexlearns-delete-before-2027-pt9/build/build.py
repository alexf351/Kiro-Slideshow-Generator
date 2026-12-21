"""Build 'delete these apps before 2027' for @alexlearns.ai (7 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from the deck folder or anywhere)
Part 9 (Dec 21, 2026). Copied from part 8's build; only the swaps and the pill differ.
Part 4 recipe (Growth OS brief brf_20261221_iro: part 4 at 255x its account median, test repeats):
huge apps people fight over, none used as an "old" app in parts 1-8 except YouTube in another form.
Apple Maps > Waze, SHEIN > Depop, YouTube > Iro AI (slide 4), IMDb > Letterboxd, Calm > Medito.
Icons: Waze, SHEIN, Letterboxd captured Dec 21 from each app's US App Store page (browser);
Apple Maps, Depop, YouTube, Calm, Medito reused from earlier alexlearns decks; Iro 4.0 icon (d1-bold-violet).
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
RED = (229, 57, 53)
GREEN = (22, 150, 82)
LEFT, RIGHT = 90, 930  # text area (clear of right ~140px)


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def icon(name, size, inset=0.05, grey=False):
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
    if grey:
        g = ImageOps.grayscale(im).convert("RGB")
        im = Image.blend(im, g, 0.75)
    scale = 4
    mask = Image.new("L", (size * scale, size * scale), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, size * scale - 1, size * scale - 1), radius=int(size * scale * 0.225), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    im.putalpha(mask)
    return im


def paste_icon(canvas, im, x, y, shadow=True):
    if shadow:
        sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        a = im.split()[3].point(lambda v: int(v * 0.22))
        blob = Image.new("RGBA", im.size, (0, 0, 0, 255))
        blob.putalpha(a)
        sh.paste(blob, (x, y + 14), blob)
        sh = sh.filter(ImageFilter.GaussianBlur(18))
        canvas.alpha_composite(sh)
    canvas.alpha_composite(im, (x, y))


def x_badge(canvas, cx, cy, r):
    d = ImageDraw.Draw(canvas)
    d.ellipse((cx - r - 6, cy - r - 6, cx + r + 6, cy + r + 6), fill=BG)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=RED)
    k = int(r * 0.42)
    w = max(6, int(r * 0.22))
    d.line((cx - k, cy - k, cx + k, cy + k), fill="white", width=w)
    d.line((cx - k, cy + k, cx + k, cy - k), fill="white", width=w)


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


def text_block(draw, lines, f, x, y, fill, lh):
    for ln in lines:
        draw.text((x, y), ln, font=f, fill=fill)
        y += lh
    return y


def new_canvas():
    return Image.new("RGBA", (W, H), BG + (255,))


def save(canvas, n):
    out = DECK / f"slide-{n:02d}.jpg"
    canvas.convert("RGB").save(out, "JPEG", quality=92)
    print("wrote", out.name)


SWAPS = [
    ("applemaps", "Apple Maps", "waze", "Waze",
     "other drivers report police, crashes and hazards live, so you see them before you get there"),
    ("shein", "SHEIN", "depop", "Depop",
     "buy secondhand straight from real people's closets, and sell the stuff you never wear"),
    ("youtube", "YouTube", "iro-4.0-d1-bold-violet", "Iro AI",
     "swap one more autoplay video for a 5-minute lesson that teaches you to actually use AI"),
    ("imdb", "IMDb", "letterboxd", "Letterboxd",
     "log and rate every movie you watch, and see what your friends thought of it"),
    ("calm", "Calm", "medito", "Medito",
     "free guided meditations for stress and sleep, with no yearly subscription"),
]
HOOK = ["delete these apps", "before 2027"]
SUB = "(and what to replace them with)"


def cover():
    c = new_canvas()
    d = ImageDraw.Draw(c)
    size = 132
    f = font("InterDisplay-Black", size)
    while max(d.textlength(t, font=f) for t in HOOK) > RIGHT - LEFT:
        size -= 2
        f = font("InterDisplay-Black", size)
    # part 9 pill
    pf = font("InterDisplay-Bold", 44)
    tw = d.textlength("part 9", font=pf)
    d.rounded_rectangle((LEFT, 300, LEFT + tw + 56, 370), radius=35, fill=INK)
    d.text((LEFT + 28, 335), "part 9", font=pf, fill=(255, 255, 255), anchor="lm")
    y = 410
    for t in HOOK:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += int(size * 1.08)
    d.text((LEFT, y + 18), SUB, font=font("InterDisplay-Medium", 54), fill=GREY)
    # old icons, 3 + 2 grid, each with a red X
    s, gap = 220, 70
    olds = [sw[0] for sw in SWAPS]
    top = 940
    rows = [olds[:3], olds[3:]]
    for r, row in enumerate(rows):
        total = len(row) * s + (len(row) - 1) * gap
        x0 = (W - total) // 2 - 20
        for i, name in enumerate(row):
            x = x0 + i * (s + gap)
            yy = top + r * (s + 60)
            paste_icon(c, icon(name, s, inset=0.05 if "iro" not in name else 0), x, yy)
            x_badge(c, x + s - 12, yy + 12, 34)
    return c


def swap(i, sw):
    old, old_name, new, new_name, reason = sw
    c = new_canvas()
    d = ImageDraw.Draw(c)
    # counter pill
    pill = f"{i:02d} / {len(SWAPS):02d}"
    fp = font("InterDisplay-SemiBold", 36)
    tw = d.textlength(pill, font=fp)
    d.rounded_rectangle((LEFT, 320, LEFT + tw + 48, 380), radius=30, outline=(200, 197, 190), width=3)
    d.text((LEFT + 24, 329), pill, font=fp, fill=GREY)

    fl = font("InterDisplay-Bold", 40)
    fr = font("InterDisplay-Medium", 58)
    lines = wrap(d, reason, fr, RIGHT - LEFT)
    s_old, s_new = 180, 270
    block = 62 + s_old + 190 + 66 + s_new + 70 + len(lines) * 76
    top = 400 + max(0, (1450 - 400 - block) // 2)
    # delete row
    d.text((LEFT, top), "DELETE", font=fl, fill=RED)
    y_old = top + 62
    paste_icon(c, icon(old, s_old, grey=True), LEFT, y_old, shadow=False)
    x_badge(c, LEFT + s_old - 10, y_old + 10, 28)
    fo = font("InterDisplay-Bold", 64)
    nx = LEFT + s_old + 44
    ny = y_old + s_old // 2 - 40
    d.text((nx, ny), old_name, font=fo, fill=GREY)
    ow = d.textlength(old_name, font=fo)
    d.line((nx - 4, ny + 47, nx + ow + 4, ny + 47), fill=RED, width=7)

    # arrow
    ax, ay = LEFT + s_old // 2, y_old + s_old + 40
    d.line((ax, ay, ax, ay + 90), fill=INK, width=8)
    d.polygon([(ax - 26, ay + 80), (ax + 26, ay + 80), (ax, ay + 118)], fill=INK)

    # replace row
    y_lab = ay + 150
    d.text((LEFT, y_lab), "REPLACE WITH", font=fl, fill=GREEN)
    y_new = y_lab + 66
    paste_icon(c, icon(new, s_new, inset=0 if "iro" in new else 0.05), LEFT, y_new)
    fn = font("InterDisplay-Black", 96)
    size = 96
    while d.textlength(new_name, font=fn) > RIGHT - (LEFT + s_new + 44):
        size -= 4
        fn = font("InterDisplay-Black", size)
    d.text((LEFT + s_new + 44, y_new + s_new // 2 - int(size * 0.62)), new_name, font=fn, fill=INK)

    # reason
    y = y_new + s_new + 70
    end = text_block(d, lines, fr, LEFT, y, (55, 55, 55), 76)
    assert end - 76 + 64 <= 1470, (i, end)
    return c


def outro():
    c = new_canvas()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 112)
    lines = wrap(d, "what are you deleting before 2027?", f, RIGHT - LEFT)
    y = text_block(d, lines, f, LEFT, 560, INK, 124)
    d.text((LEFT, y + 30), "lmk what you think in the comments", font=font("InterDisplay-Medium", 52), fill=GREY)
    s, gap = 136, 40
    x0 = LEFT
    yy = y + 220
    for k, sw in enumerate(SWAPS):
        new = sw[2]
        paste_icon(c, icon(new, s, inset=0 if "iro" in new else 0.05), x0 + k * (s + gap), yy)
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, sw in enumerate(SWAPS, 1):
        save(swap(i, sw), i + 1)
    save(outro(), len(SWAPS) + 2)
