"""alexlearns: "My must have iPhone Apps" part 2 (Dec 13). Same desk photo and cover as the
Dec 11 deck (2026-12-11-alexlearns-must-have-handheld), fresh apps.
Every slide: same desk photo, hand holding iPhone, real app screen on the phone,
icon + bold app name at top, "*footnote" near the bottom. Output 1080x1440 JPEG.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

HERE = Path(__file__).parent
OUT = HERE.parent
REPO = HERE.parents[2]
IRO_SCREEN = REPO / "iro-assets/iro-4.0/raw/en/02-tool-mastery-paths.png"
W, H = 1080, 1440
FONTS = Path("/usr/share/fonts/opentype/inter")
SCR = (376, 429, 721, 1173)  # phone screen box on base.png
SCR_R = 48

SLIDES = [
    # key, name, footnote, crop box in the App Store screenshot, mode
    ("applesports", "Apple Sports", "*live scores without all the clutter", (95, 330, 625, 1480), "cover"),
    ("resy", "Resy", "*for getting a table at the good spots", (65, 0, 660, 1120), "cover"),
    ("iro", "Iro AI - Learn AI Skills", "*for getting good at AI in 5 min a day", None, "cover"),
    ("capcut", "CapCut", "*for editing videos on your phone", (90, 280, 635, 1480), "cover"),
    ("vsco", "VSCO", "*for photo edits that don't look edited", (0, 330, 710, 1520), "cover"),
    ("gemini", "Gemini", "*for asking literally anything", (125, 320, 640, 1460), "cover"),
    ("audible", "Audible", "*for finishing books on the commute", (70, 450, 650, 1565), "cover"),
    ("invites", "Apple Invites", "*for planning anything with friends", (0, 0, 723, 1565), "cover"),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def rounded_mask(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=255)
    return m


def fit_screen(img, mode):
    sw, sh = SCR[2] - SCR[0], SCR[3] - SCR[1]
    if mode == "fitw":
        s = sw / img.width
        im = img.resize((sw, round(img.height * s)), Image.LANCZOS)
        bg = im.getpixel((sw // 2, im.height - 4))
        canvas = Image.new("RGB", (sw, sh), bg)
        canvas.paste(im.crop((0, 0, sw, min(sh, im.height))), (0, 0))
        return canvas
    s = max(sw / img.width, sh / img.height)
    im = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x = (im.width - sw) // 2
    return im.crop((x, 0, x + sw, sh))


def put_screen(base, screen):
    screen = ImageEnhance.Brightness(screen.convert("RGB")).enhance(0.93)
    base.paste(screen, SCR[:2], rounded_mask(screen.size, SCR_R))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle((493, 438, 602, 470), 16, fill=(0, 0, 0))  # dynamic island


def shadow_text(base, xy, text, f, anchor="mm", blur=10, alpha=110, fill=(255, 255, 255)):
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((xy[0], xy[1] + 3), text, font=f, anchor=anchor, fill=(0, 0, 0, alpha))
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(sh)
    ImageDraw.Draw(base).text(xy, text, font=f, anchor=anchor, fill=fill)


def put_icon(base, path, size=96, top=150):
    ic = Image.open(path).convert("RGBA")
    if ic.width < 1000:  # App Store captures: trim the grey edge, re-round
        i = round(ic.width * 0.012)
        ic = ic.crop((i, i, ic.width - i, ic.height - i))
    ic = ic.resize((size, size), Image.LANCZOS)
    m = rounded_mask((size, size), round(size * 0.225))
    x = (W - size) // 2
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((x, top + 4, x + size, top + size + 4), round(size * 0.225), fill=(0, 0, 0, 90))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(8)))
    base.paste(ic, (x, top), m)


def app_slide(key, name, note, box, mode):
    base = Image.open(HERE / "base.png").convert("RGBA")
    if key == "iro":
        scr = Image.open(IRO_SCREEN).convert("RGB")
    else:
        scr = Image.open(HERE / "screens" / f"{key}-screen.png").convert("RGB").crop(box)
    put_screen(base, fit_screen(scr, mode))
    put_icon(base, HERE / "icons" / f"{key}-icon.png")
    size = 62 if len(name) < 18 else 52
    shadow_text(base, (W // 2, 318), name, font("InterDisplay-Bold.otf", size))
    shadow_text(base, (W // 2, 1278), note, font("Inter-Regular.otf", 31), blur=6, alpha=120)
    return base


def lock_screen():
    sw, sh = SCR[2] - SCR[0], SCR[3] - SCR[1]
    g = Image.new("RGB", (sw, sh))
    px = g.load()
    for y in range(sh):
        t = y / sh
        for x in range(sw):
            u = x / sw
            r = int(46 + 70 * (1 - t) * (1 - u) + 30 * t)
            gg = int(28 + 30 * (1 - t))
            b = int(92 + 90 * (1 - t) + 30 * u)
            px[x, y] = (r, gg, b)
    g = g.filter(ImageFilter.GaussianBlur(6))
    d = ImageDraw.Draw(g)
    d.text((sw // 2, 92), "Sunday, December 13", font=font("Inter-SemiBold.otf", 17), anchor="mm", fill=(235, 232, 250))
    d.text((sw // 2, 150), "9:41", font=font("InterDisplay-SemiBold.otf", 84), anchor="mm", fill=(245, 243, 255))
    # flashlight / camera buttons
    for cx in (58, sw - 58):
        d.ellipse((cx - 24, sh - 82, cx + 24, sh - 34), fill=(30, 22, 50))
    d.rounded_rectangle((sw // 2 - 60, sh - 16, sw // 2 + 60, sh - 11), 3, fill=(240, 240, 250))
    return g


def cover():
    base = Image.open(HERE / "base.png").convert("RGBA")
    put_screen(base, lock_screen())
    shadow_text(base, (W // 2, 250), "My must have", font("InterDisplay-Medium.otf", 58))
    shadow_text(base, (W // 2, 372), "iPhone Apps", font("InterDisplay-SemiBold.otf", 150), blur=14, alpha=130)
    return base


def main():
    imgs = [cover()]
    for s in SLIDES:
        imgs.append(app_slide(*s))
    for i, im in enumerate(imgs, 1):
        im.convert("RGB").save(OUT / f"slide-{i:02d}.jpg", quality=92)
    print(f"wrote {len(imgs)} slides")


if __name__ == "__main__":
    main()
