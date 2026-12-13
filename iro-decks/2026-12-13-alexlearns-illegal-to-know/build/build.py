"""alexlearns: "apps that feel illegal to know about" (new format test, Dec 13).
Cover: hands-only phone photo from the library with the hook.
App slides: near-black background, red file number, real App Store icon, app name,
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
BG = (13, 13, 15)
RED = (232, 54, 54)
COVER = REPO / "iro-assets/library/iphone-hands/iphone-hands-0013.jpg"
IRO_SCREEN = REPO / "iro-assets/iro-4.0/raw/en/01-learn-map.png"

SLIDES = [
    # key, name, why, crop box in the App Store screenshot (None = full raw screen)
    ("kanopy", "Kanopy", "Free movies, docs and Criterion films with just your library card. No ads.", (85, 350, 645, 1565)),
    ("skiplagged", "Skiplagged", "Finds the hidden-city flights other sites won't show you.", (95, 445, 660, 1565)),
    ("iro", "Iro AI - Learn AI Skills", "Learn the AI skills everyone pretends to have, 5 min a day like a game.", None),
    ("keepa", "Keepa", "Shows an Amazon product's full price history, so you know if the \"sale\" is real.", (125, 430, 605, 1480)),
    ("spotangels", "SpotAngels", "Finds free street parking and cheaper garage deals near you.", (100, 370, 610, 1450)),
    ("upside", "Upside", "Cash back on gas and food at places you already go.", (78, 0, 632, 1160), 80),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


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


def phone(base, screen, top, height, pad_top=0):
    """Draw a black iPhone frame with the screen inside, centered horizontally."""
    sw = round(height * 0.462)
    bez = 16
    fw, fh = sw + 2 * bez, height + 2 * bez
    x0 = (W - fw) // 2
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((x0, top + 10, x0 + fw, top + fh + 10), 70, fill=(0, 0, 0, 150))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(24)))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle((x0 - 3, top - 3, x0 + fw + 3, top + fh + 3), 72, fill=(58, 58, 62))
    d.rounded_rectangle((x0, top, x0 + fw, top + fh), 68, fill=(8, 8, 9))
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
    base.paste(ic, xy, rounded_mask((size, size), round(size * 0.225)))


def app_slide(n, total, key, name, why, box, pad_top=0):
    base = Image.new("RGBA", (W, H), BG + (255,))
    d = ImageDraw.Draw(base)
    # red file label
    lab = f"FILE {n:02d} / {total:02d}"
    lf = font("Inter-Bold.otf", 30)
    tw = d.textlength(lab, font=lf)
    d.rounded_rectangle(((W - tw) / 2 - 22, 300, (W + tw) / 2 + 22, 352), 12, outline=RED, width=3)
    d.text((W / 2, 327), lab, font=lf, fill=RED, anchor="mm")
    # icon + name on one row
    isz = 104
    nf = font("InterDisplay-Bold.otf", 64 if len(name) < 16 else 52)
    nw = d.textlength(name, font=nf)
    rw = isz + 26 + nw
    x = round((W - rw) / 2)
    put_icon(base, HERE / "icons" / f"{key}-icon.png", isz, (x, 392))
    d.text((x + isz + 26, 392 + isz / 2), name, font=nf, fill=(255, 255, 255), anchor="lm")
    # why line
    wf = font("Inter-Medium.otf", 38)
    y = 548
    for line in wrap(d, why, wf, 860):
        d.text((W / 2, y), line, font=wf, fill=(206, 206, 212), anchor="mm")
        y += 52
    # phone
    if key == "iro":
        scr = Image.open(IRO_SCREEN)
    else:
        scr = Image.open(HERE / "screens" / f"{key}-screen.png").crop(box)
        scr = ImageEnhance.Sharpness(scr.convert("RGB")).enhance(1.3)
    phone(base, scr, y + 24, 1300, pad_top)
    return base


def cover():
    img = Image.open(COVER).convert("RGB")
    img = cover_fit(img, (W, H))
    base = img.convert("RGBA")
    d = ImageDraw.Draw(base)
    f = font("InterDisplay-Bold.otf", 84)
    lines = ["apps that feel", "illegal to know about"]
    y = 1180
    for line in lines:
        tw = d.textlength(line, font=f)
        d.rounded_rectangle(((W - tw) / 2 - 34, y - 62, (W + tw) / 2 + 34, y + 58), 26, fill=(255, 255, 255))
        d.text((W / 2, y), line, font=f, anchor="mm", fill=(0, 0, 0))
        y += 112
    return base


def main():
    imgs = [cover()] + [app_slide(i, len(SLIDES), *s) for i, s in enumerate(SLIDES, 1)]
    for i, im in enumerate(imgs, 1):
        im.convert("RGB").save(OUT / f"slide-{i:02d}.jpg", quality=92)
    print(f"wrote {len(imgs)} slides")


if __name__ == "__main__":
    main()
