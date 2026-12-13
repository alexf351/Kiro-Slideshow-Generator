"""alexlearns: "apps that'll make you dangerously overeducated" (Dec 13).
Cover: golden bookstore photo from the library with the hook in serif.
App slides: warm paper background, serif "No. N", real App Store icon, app name,
one-line why, and the app's real screen (from its US App Store screenshot) in a phone frame.
Output 1080x1920 JPEG.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

HERE = Path(__file__).parent
OUT = HERE.parent
REPO = HERE.parents[2]
W, H = 1080, 1920
FONTS = Path("/usr/share/fonts/opentype/inter")
BG = (243, 236, 222)
INK = (38, 28, 20)
GOLD = (158, 112, 44)
SERIF = Path("/usr/share/fonts/truetype/crosextra")
COVER = REPO / "iro-assets/library/reading/reading-0012.jpg"
IRO_SCREEN = REPO / "iro-assets/iro-4.0/raw/en/03-practice-match-exercise.png"

SLIDES = [
    # key, name, why, crop box in the App Store screenshot (None = full raw screen), top pad
    ("kinnu", "Kinnu", "Bite-sized lessons on history, science and philosophy that actually stick.", (110, 550, 525, 1130), 80),
    ("dailyart", "DailyArt", "One masterpiece a day, with the story behind it.", (70, 0, 665, 1150), 70),
    ("iro", "Iro AI - Learn AI Skills", "Learn AI like a game, 5 minutes a day, until you're the one people ask.", None),
    ("vocabulary", "Vocabulary", "One new word a day, with the meaning and how to use it.", (180, 545, 590, 1340), 90),
    ("smartify", "Smartify", "Audio tours and the stories behind the art in museums worldwide.", (100, 530, 630, 1565)),
    ("ted", "TED", "Talks from experts on any topic you can think of.", (115, 385, 600, 1450), 60),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def serif(name, size):
    return ImageFont.truetype(str(SERIF / name), size)


def rounded_mask(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=255)
    return m


def cover_fit(img, size):
    sw, sh = size
    s = max(sw / img.width, sh / img.height)
    im = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x = (im.width - sw) // 2
    return im.crop((x, 0, x + sw, sh))


def fit_width(img, size, pad_top=0):
    """Scale to fill the screen below pad_top (top-anchored), center horizontally."""
    sw, sh = size
    s = max(sw / img.width, (sh - pad_top) / img.height)
    im = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x = (im.width - sw) // 2
    canvas = Image.new("RGB", (sw, sh), im.getpixel((im.width // 2, 2)))
    canvas.paste(im.crop((x, 0, x + sw, sh - pad_top)), (0, pad_top))
    return canvas


def wrap(d, text, f, maxw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= maxw:
            cur = t
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


WIDTH_FIT = {"kinnu": (4, 4, 4), "vocabulary": None}  # short crops: fit to width, fill below with the app's own background


def fit_to_width(img, size, pad_top=0, fill=None):
    sw, sh = size
    s = sw / img.width
    im = img.resize((sw, round(img.height * s)), Image.LANCZOS)
    canvas = Image.new("RGB", (sw, sh), fill or im.getpixel((sw // 2, im.height - 3)))
    canvas.paste(Image.new("RGB", (sw, pad_top), fill or im.getpixel((sw // 2, 2))), (0, 0))
    canvas.paste(im.crop((0, 0, sw, min(im.height, sh - pad_top))), (0, pad_top))
    return canvas


def phone(base, screen, top, height, pad_top=0, key=""):
    """Draw a black iPhone frame with the screen inside, centered horizontally."""
    sw = round(height * 0.462)
    bez = 16
    fw, fh = sw + 2 * bez, height + 2 * bez
    x0 = (W - fw) // 2
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((x0, top + 10, x0 + fw, top + fh + 10), 70, fill=(60, 40, 20, 90))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(24)))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle((x0 - 3, top - 3, x0 + fw + 3, top + fh + 3), 72, fill=(150, 140, 128))
    d.rounded_rectangle((x0, top, x0 + fw, top + fh), 68, fill=(8, 8, 9))
    if key in WIDTH_FIT:
        scr = fit_to_width(screen.convert("RGB"), (sw, height), pad_top, WIDTH_FIT[key])
    else:
        scr = fit_width(screen.convert("RGB"), (sw, height), pad_top)
    base.paste(scr, (x0 + bez, top + bez), rounded_mask((sw, height), 54))
    di_w = round(sw * 0.3)
    cx = W // 2
    d.rounded_rectangle((cx - di_w // 2, top + bez + 14, cx + di_w // 2, top + bez + 46), 16, fill=(0, 0, 0))


def put_icon(base, path, size, xy):
    ic = Image.open(path).convert("RGBA")
    if ic.width < 1000:  # App Store capture: trim the soft edge, re-round
        i = round(ic.width * 0.02)
        ic = ic.crop((i, i, ic.width - i, ic.height - i))
    ic = ic.resize((size, size), Image.LANCZOS)
    r = round(size * 0.225)
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((xy[0], xy[1] + 4, xy[0] + size, xy[1] + size + 4), r, fill=(60, 40, 20, 70))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(8)))
    base.paste(ic, xy, rounded_mask((size, size), r))
    ImageDraw.Draw(base).rounded_rectangle((xy[0], xy[1], xy[0] + size - 1, xy[1] + size - 1), r, outline=(200, 188, 170), width=2)


def app_slide(n, total, key, name, why, box, pad_top=0):
    base = Image.new("RGBA", (W, H), BG + (255,))
    d = ImageDraw.Draw(base)
    lf = serif("Caladea-Italic.ttf", 46)
    d.text((W / 2, 326), f"No. {n}", font=lf, fill=GOLD, anchor="mm")
    # icon + name on one row
    isz = 104
    nf = serif("Caladea-Bold.ttf", 70 if len(name) < 16 else 56)
    nw = d.textlength(name, font=nf)
    rw = isz + 26 + nw
    x = round((W - rw) / 2)
    put_icon(base, HERE / "icons" / f"{key}-icon.png", isz, (x, 382))
    d.text((x + isz + 26, 382 + isz / 2), name, font=nf, fill=INK, anchor="lm")
    # why line
    wf = serif("Caladea-Regular.ttf", 42)
    y = 548
    for line in wrap(d, why, wf, 860):
        d.text((W / 2, y), line, font=wf, fill=(92, 74, 58), anchor="mm")
        y += 54
    # phone
    if key == "iro":
        scr = Image.open(IRO_SCREEN)
    else:
        scr = Image.open(HERE / "screens" / f"{key}-screen.png").crop(box)
        scr = ImageEnhance.Sharpness(scr.convert("RGB")).enhance(1.3)
    phone(base, scr, 680, 1300, pad_top, key)
    return base


def cover():
    img = Image.open(COVER).convert("RGB")
    img = cover_fit(img, (W, H))
    base = img.convert("RGBA")
    # soft dark band behind the hook
    band = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(band).rectangle((0, 640, W, 1080), fill=(20, 12, 6, 120))
    base.alpha_composite(band.filter(ImageFilter.GaussianBlur(90)))
    lines = [("apps that'll make you", serif("Caladea-Italic.ttf", 70)),
             ("dangerously", serif("Caladea-Bold.ttf", 132)),
             ("overeducated", serif("Caladea-Bold.ttf", 132))]
    y = 730
    for text, f in lines:
        sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((W / 2, y + 4), text, font=f, anchor="mm", fill=(0, 0, 0, 200))
        base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14)))
        ImageDraw.Draw(base).text((W / 2, y), text, font=f, anchor="mm", fill=(255, 248, 236))
        y += 90 if f.size == 70 else 132
    return base


def main():
    imgs = [cover()] + [app_slide(i, len(SLIDES), *s) for i, s in enumerate(SLIDES, 1)]
    for i, im in enumerate(imgs, 1):
        im.convert("RGB").save(OUT / f"slide-{i:02d}.jpg", quality=92)
    print(f"wrote {len(imgs)} slides")


if __name__ == "__main__":
    main()
