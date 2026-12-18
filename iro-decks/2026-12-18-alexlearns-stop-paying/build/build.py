"""Build 'stop paying for these apps in 2027' for @alexlearns.ai (6 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from anywhere)
New format, Fri Dec 18, 2026: a receipt per subscription. Each slide is one paid app with its
real US price struck out, and the free app that does the same job. Gold background (Alex: the
gold cover works best on alexlearns). Iro AI is the swap for paid AI courses on slide 3, styled
like every other free app; it says "free to start" because Iro has a paid tier.
Prices: see ../capture/prices.md (official pages and US App Store listings, read Dec 18, 2026).
Icons in ../capture: App Store captures Dec 18 (Medito, Snapseed, Tubi, Coursera) and icons
reused from earlier alexlearns decks, plus the Iro 4.0 icon (d1-bold-violet).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DECK = Path(__file__).resolve().parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
W, H = 1080, 1920
BG = (245, 196, 52)
PAPER = (255, 253, 247)
INK = (17, 17, 17)
SOFT = (74, 58, 18)
GREY = (120, 118, 112)
RED = (220, 48, 44)
GREEN = (20, 140, 74)
LEFT, RIGHT = 90, 930
CARD_L, CARD_R = 70, 1000

SWAPS = [
    ("meditation", ("calm", "Calm Premium", "$69.99/yr"), ("medito", "Medito", "FREE"),
     "guided meditations and sleep sounds, run by a nonprofit with no premium version"),
    ("AI courses", ("coursera", "Coursera Plus", "$59/mo"), ("iro-4.0-d1-bold-violet", "Iro AI", "FREE TO START"),
     "5-minute AI lessons you play like a game, so you actually learn to use AI"),
    ("photo editing", ("lightroom", "Lightroom Premium", "$49.99/yr"), ("snapseed", "Snapseed", "FREE"),
     "Google's photo editor, with no subscription, no ads and no watermark"),
    ("movies and TV", ("netflix", "Netflix Standard", "$19.99/mo"), ("tubi", "Tubi", "FREE"),
     "free movies and shows with ads, and no subscription to cancel"),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def mono(size, bold=False):
    return ImageFont.truetype(MONO_B if bold else MONO, size)


def icon(name, size, grey=False):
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
    if grey:
        from PIL import ImageOps
        g = ImageOps.grayscale(im).convert("RGB")
        im = Image.blend(im, g, 0.7)
    sc = 4
    mask = Image.new("L", (size * sc, size * sc), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * sc - 1, size * sc - 1),
                                           radius=int(size * sc * 0.225), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def shadow_paste(canvas, im, x, y, strength=0.25, blur=18, dy=14):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    a = im.split()[3].point(lambda v: int(v * strength))
    blob = Image.new("RGBA", im.size, (0, 0, 0, 255))
    blob.putalpha(a)
    sh.paste(blob, (x, y + dy), blob)
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
    canvas.alpha_composite(im, (x, y))


def receipt(canvas, top, bottom):
    """White paper card with zigzag top and bottom edges."""
    card = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    tooth = 22
    pts = []
    x = CARD_L
    while x < CARD_R:
        pts += [(x, top), (min(x + tooth, CARD_R), top - tooth)]
        x += 2 * tooth
    pts += [(CARD_R, top), (CARD_R, bottom)]
    x = CARD_R
    while x > CARD_L:
        pts += [(x, bottom), (max(x - tooth, CARD_L), bottom + tooth)]
        x -= 2 * tooth
    pts += [(CARD_L, bottom)]
    d.polygon(pts, fill=PAPER + (255,))
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    a = card.split()[3].point(lambda v: int(v * 0.22))
    blob = Image.new("RGBA", canvas.size, (0, 0, 0, 255))
    blob.putalpha(a)
    sh.paste(blob, (0, 16), blob)
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)))
    canvas.alpha_composite(card)


def dashed(d, y, x0=LEFT, x1=RIGHT + 30, color=(190, 186, 176)):
    x = x0
    while x < x1:
        d.line((x, y, min(x + 18, x1), y), fill=color, width=4)
        x += 32


def struck(d, xy, text, f, color, anchor="ls"):
    d.text(xy, text, font=f, fill=color, anchor=anchor)
    x0, y0, x1, y1 = d.textbbox(xy, text, font=f, anchor=anchor)
    mid = (y0 + y1) // 2
    d.line((x0 - 6, mid, x1 + 6, mid), fill=RED, width=7)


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
    return Image.new("RGBA", (W, H), BG + (255,))


def save(c, n):
    out = DECK / f"slide-{n:02d}.jpg"
    c.convert("RGB").save(out, "JPEG", quality=92)
    print("wrote", out.name)


def cover():
    c = canvas()
    d = ImageDraw.Draw(c)
    hook = ["stop paying for", "these apps", "in 2027"]
    size = 132
    f = font("InterDisplay-Black", size)
    while max(d.textlength(t, font=f) for t in hook) > RIGHT - LEFT:
        size -= 2
        f = font("InterDisplay-Black", size)
    y = 320
    for t in hook:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += int(size * 1.06)
    d.text((LEFT, y + 14), "(free ones that do the same thing)", font=font("InterDisplay-Medium", 52), fill=SOFT)

    top, bottom = 850, 1460
    receipt(c, top, bottom)
    d = ImageDraw.Draw(c)
    d.text((W // 2 - 20, top + 50), "SUBSCRIPTIONS", font=mono(40, True), fill=INK, anchor="mm")
    dashed(d, top + 95)
    y = top + 130
    s = 70
    fm = mono(42)
    for cat, (key, name, price), _new, _why in SWAPS:
        shadow_paste(c, icon(key, s), LEFT, y, strength=0.12, blur=8, dy=5)
        d.text((LEFT + s + 26, y + s // 2), name, font=font("InterDisplay-SemiBold", 44), fill=INK, anchor="lm")
        struck(d, (RIGHT + 20, y + s // 2), price, fm, (70, 70, 70), anchor="rm")
        y += s + 24
    dashed(d, y + 4)
    d.text((LEFT, y + 52), "FREE SWAPS INSIDE", font=mono(40, True), fill=GREEN, anchor="lm")
    d.text((RIGHT + 20, y + 52), "$0", font=mono(48, True), fill=GREEN, anchor="rm")
    assert y + 80 < bottom, y
    return c


def swap(i, sw):
    cat, (okey, oname, price), (nkey, nname, tag), why = sw
    c = canvas()
    d = ImageDraw.Draw(c)
    pill = f"{i:02d} / {len(SWAPS):02d}"
    fp = font("InterDisplay-SemiBold", 36)
    tw = d.textlength(pill, font=fp)
    d.rounded_rectangle((LEFT, 300, LEFT + tw + 48, 360), radius=30, outline=SOFT, width=3)
    d.text((LEFT + 24, 330), pill, font=fp, fill=SOFT, anchor="lm")
    head = f"paying for {cat}?"
    hs = 78
    fh = font("InterDisplay-Black", hs)
    while d.textlength(head, font=fh) > RIGHT - LEFT:
        hs -= 2
        fh = font("InterDisplay-Black", hs)
    d.text((LEFT, 385 + (78 - hs) // 2), head, font=fh, fill=INK)

    fr = font("InterDisplay-Medium", 48)
    lines = wrap(d, why, fr, RIGHT - LEFT + 20)
    top = 530
    bottom = top + 100 + 150 + 85 + 60 + 220 + 50 + len(lines) * 62 + 30
    receipt(c, top, bottom)
    d = ImageDraw.Draw(c)
    # paid row
    d.text((LEFT, top + 40), "YOU'RE PAYING", font=mono(36, True), fill=RED)
    s_old = 150
    y_old = top + 100
    shadow_paste(c, icon(okey, s_old, grey=True), LEFT, y_old, strength=0.12, blur=8, dy=5)
    d.text((LEFT + s_old + 34, y_old + 48), oname, font=font("InterDisplay-Bold", 50), fill=GREY, anchor="lm")
    struck(d, (LEFT + s_old + 34, y_old + 112), price, mono(52, True), (70, 70, 70), anchor="lm")
    dashed(d, y_old + s_old + 45)
    # free row
    y_lab = y_old + s_old + 85
    d.text((LEFT, y_lab), "SWITCH TO", font=mono(36, True), fill=GREEN)
    s_new = 220
    y_new = y_lab + 60
    shadow_paste(c, icon(nkey, s_new), LEFT, y_new)
    size = 92
    fn = font("InterDisplay-Black", size)
    while d.textlength(nname, font=fn) > RIGHT - (LEFT + s_new + 40):
        size -= 4
        fn = font("InterDisplay-Black", size)
    nx = LEFT + s_new + 40
    d.text((nx, y_new + 70), nname, font=fn, fill=INK, anchor="lm")
    ft = mono(44, True)
    tw = d.textlength(tag, font=ft)
    d.rounded_rectangle((nx, y_new + 130, nx + tw + 44, y_new + 196), radius=33, fill=GREEN)
    d.text((nx + 22, y_new + 163), tag, font=ft, fill=(255, 255, 255), anchor="lm")
    # why
    y = y_new + s_new + 50
    for ln in lines:
        d.text((LEFT, y), ln, font=fr, fill=(60, 60, 60))
        y += 62
    assert y < bottom - 10, (i, y)
    return c


def outro():
    c = canvas()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 112)
    lines = wrap(d, "what app are you still paying for?", f, RIGHT - LEFT)
    y = 560
    for ln in lines:
        d.text((LEFT, y), ln, font=f, fill=INK)
        y += 124
    d.text((LEFT, y + 30), "lmk what you think in the comments", font=font("InterDisplay-Medium", 52), fill=SOFT)
    s, gap = 150, 44
    for k, sw in enumerate(SWAPS):
        shadow_paste(c, icon(sw[2][0], s), LEFT + k * (s + gap), y + 210)
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, sw in enumerate(SWAPS, 1):
        save(swap(i, sw), i + 1)
    save(outro(), len(SWAPS) + 2)
