"""Repost of alexlearns 'delete these apps before 2027' part 4 with a new hook.

Only slide 1 is rendered here. Slides 2 to 7 are the part 4 files, byte for byte
(iro-decks/2026-12-16-alexlearns-delete-before-2027-pt4, branch claude/project-thread-nbb30n).
Helpers and icon grid copied from that deck's build.py; only the hook text differs.
Run: python3 build/build.py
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


def save(canvas, n):
    out = DECK / f"slide-{n:02d}.jpg"
    canvas.convert("RGB").save(out, "JPEG", quality=92)
    print("wrote", out.name)


OLDS = ["spotify", "googlemaps", "duolingo", "whatsapp", "chatgpt"]
HOOK = ["if you still have", "these apps in 2027,", "we need to talk"]
SUB = "(here's what to get instead)"


def cover():
    c = Image.new("RGBA", (W, H), BG + (255,))
    d = ImageDraw.Draw(c)
    size = 98
    f = font("InterDisplay-Black", size)
    while max(d.textlength(t, font=f) for t in HOOK) > RIGHT - LEFT:
        size -= 2
        f = font("InterDisplay-Black", size)
    print("hook size", size)
    y = 306
    for t in HOOK:
        d.text((LEFT, y), t, font=f, fill=INK)
        y += int(size * 1.08)
    d.text((LEFT, y + 18), SUB, font=font("InterDisplay-Medium", 54), fill=GREY)
    # same icon grid as part 4: 3 + 2, each with a red X
    s, gap, top = 220, 70, 940
    for r, row in enumerate([OLDS[:3], OLDS[3:]]):
        total = len(row) * s + (len(row) - 1) * gap
        x0 = (W - total) // 2 - 20
        for i, name in enumerate(row):
            x = x0 + i * (s + gap)
            yy = top + r * (s + 60)
            paste_icon(c, icon(name, s), x, yy)
            x_badge(c, x + s - 12, yy + 12, 34)
    return c


if __name__ == "__main__":
    save(cover(), 1)
