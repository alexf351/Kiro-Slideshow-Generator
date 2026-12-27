"""alexlearns "9 apps I found" part 15 for Sun Dec 27, 10 slides, 1080x1350 PNG. Iro AI is app 2 (slide 3).
Same look as part 14 (its build.mjs measurements, gold grid cover), drawn with Pillow. Fresh app set.
Run: python3 build/build.py    Iro 4.0 only: icon-iro.png = purple penguin, screens-iro.png = iro-4.0/raw/en/03-practice-match-exercise.png
Icons and screens: each app's US App Store page, Dec 27, 2026."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

DECK = Path(__file__).resolve().parent.parent
CAP = DECK / "capture"
W, H, S = 1080, 1350, 2            # drawn at 2x, saved at 1x
PART, SUB = 15, "worth keeping on your phone"

# key, name, three lines, crop box of the app screen inside the capture, background
APPS = [
    ("turo", "Turo", ["Rents you the exact", "car you pick, from", "the person who owns it"], (56, 266, 662, 1556), "#ffffff"),
    ("iro", "Iro AI", ["Quick games that", "teach you which AI", "to use for what"], None, "#FBF7F2"),
    ("spotthestation", "Spot the Station", ["NASA tells you when", "the space station is", "flying over your house"], (2, 2, 511, 1112), "#000000"),
    ("firstaid", "First Aid", ["What to do in an", "emergency, step by", "step. Works offline"], (599, 264, 1030, 1112), "#ffffff"),
    ("what3words", "what3words", ["Every 10 foot square", "on earth has 3 words.", "Send those, not a pin"], (73, 249, 437, 1050), "#ffffff"),
    ("touchretouch", "TouchRetouch", ["Erases fences, power", "lines and strangers", "from your photos"], (2, 2, 511, 1112), "#000000"),
    ("myradar", "MyRadar", ["Tells you the minute", "rain starts where you", "are, an hour ahead"], (76, 234, 432, 1028), "#000000"),
    ("guitartuna", "GuitarTuna", ["Hears your guitar and", "says which string to", "tighten. Free tuner"], (78, 247, 436, 1043), "#0d0f12"),
    ("nps", "National Park Service", ["Maps and trails for", "420+ US parks, and", "they work offline"], (653, 314, 975, 1018), "#ffffff"),
]


def F(px, w):
    f = ImageFont.truetype(str(DECK / "build" / "dmsans.ttf"), round(px * S))
    f.set_variation_by_axes([w])
    return f


def width(t, f, track):
    return f.getlength(t) + track * f.size * len(t)


def text(d, x, y, t, px, w, fill, track=0.0, lh=1.0):
    """CSS-like: y is the top of a line box lh tall."""
    f = F(px, w); asc, desc = f.getmetrics()
    base = y * S + (lh * f.size - (asc + desc)) / 2 + asc
    for i, ch in enumerate(t):
        d.text((x * S + f.getlength(t[:i + 1]) - f.getlength(ch) + track * f.size * i, base), ch, font=f, fill=fill, anchor="ls")


def rmask(w, h, r):
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), radius=r, fill=255); return m


def shadow(c, box, r, dy, blur, color, a):
    x0, y0, x1, y1 = [round(v * S) for v in box]
    l = Image.new("L", c.size, 0); ImageDraw.Draw(l).rounded_rectangle((x0, y0 + dy * S, x1, y1 + dy * S), radius=r * S, fill=round(255 * a))
    c.paste(Image.new("RGB", c.size, color), (0, 0), l.filter(ImageFilter.GaussianBlur(blur * S / 2)))


def icon(key, px):
    im = Image.open(CAP / f"icon-{key}.png").convert("RGB")
    d = 0 if key == "iro" else round(im.width * .028)
    im = im.crop((d, d, im.width - d, im.height - d)).resize((px * S, px * S), Image.LANCZOS).convert("RGBA")
    im.putalpha(rmask(px * S * 2, px * S * 2, round(px * S * 2 * .23)).resize((px * S, px * S), Image.LANCZOS))
    return im


def screen(key, box, bg):
    w, h = 400 * S, 890 * S
    im = Image.open(CAP / f"screens-{key}.png").convert("RGB")
    if key == "touchretouch":                                  # the store's video buttons are not part of the app
        d = ImageDraw.Draw(im); d.rectangle((0, 962, 513, 1121), fill="black")
    if box: im = im.crop(box)
    out = Image.new("RGB", (w, h), bg)
    if key == "firstaid":                                      # shorter than the frame: fit the width, fade to white
        k = w / im.width; im = im.resize((w, round(im.height * k)), Image.LANCZOS); out.paste(im, (0, 0))
        g = Image.linear_gradient("L").resize((w, 130 * S)); y = im.height - 130 * S
        out.paste(Image.new("RGB", (w, 130 * S), bg), (0, y), g); return out
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out.paste(im, ((w - im.width) // 2, 0)); return out


def save(c, n):
    c.resize((W, H), Image.LANCZOS).save(DECK / f"slide-{n:02d}.png"); print("slide", n)


def app(i, a):
    key, name, desc, box, bg = a
    c = Image.new("RGB", (W * S, H * S), "#F1F2EC"); left = i % 2 == 0
    px, tx = (560, 85) if left else (60, 540)
    shadow(c, (px, 214, px + 430, 1134), 70, 40, 60, "black", .13); shadow(c, (px, 214, px + 430, 1134), 70, 10, 20, "black", .06)
    d = ImageDraw.Draw(c)
    d.rounded_rectangle((px * S, 214 * S, (px + 430) * S, 1134 * S), radius=70 * S, fill="#D5D3DB")
    d.rounded_rectangle(((px + 3) * S, 217 * S, (px + 427) * S, 1131 * S), radius=67 * S, fill="#121214")
    c.paste(screen(key, box, bg), ((px + 15) * S, 229 * S), rmask(400 * S, 890 * S, 56 * S))
    t = f"{i + 1:02d} / {len(APPS):02d}"; tw = width(t, F(26, 400), .01) / S
    d.rounded_rectangle((tx * S, 420 * S, (tx + tw + 42) * S, 470 * S), radius=25 * S, outline="#D9D9D3", width=2 * S)
    text(d, tx + 21, 422, t, 26, 400, "#3C3C3A", .01, 46 / 26)
    shadow(c, (tx, 500, tx + 140, 640), 32, 10, 22, "black", .10)
    ic = icon(key, 140); c.paste(ic, (tx * S, 500 * S), ic); d = ImageDraw.Draw(c)
    f = 66
    while width(name, F(f, 700), -.03) / S > 412: f -= 1
    text(d, tx - 3, 675 + (66 - f) * .75, name, f, 700, "#131313", -.03)
    for k, ln in enumerate(desc):
        assert width(ln, F(34, 400), 0) / S < 460, ln
        text(d, tx, 752 + 45 * k, ln, 34, 400, "#56565A", -.003, 45 / 34)
    save(c, i + 2)


def cover():
    y, x = np.mgrid[0:H * S, 0:W * S].astype(float)
    r = np.sqrt(((x / S - .38 * W) / (.75 * W)) ** 2 + ((y / S - .28 * H) / (.60 * H)) ** 2)
    st = [(0, (0xE4, 0xD3, 0xB1)), (.55, (0xD9, 0xC2, 0x9A)), (1, (0xCB, 0xB2, 0x8A))]
    c = Image.fromarray(np.stack([np.interp(r, [s[0] for s in st], [s[1][k] for s in st]) for k in range(3)], 2).round().astype("uint8"))
    # the phone, drawn flat on its own layer, then turned 10 degrees about its middle
    L = Image.new("RGBA", (1500 * S, 1500 * S), (0, 0, 0, 0)); d = ImageDraw.Draw(L); ox, oy = (1500 - 640) / 2, (1500 - 1180) / 2
    for ins, rad, col in ((0, 100, "#2A2A30"), (7, 94, "#C8C5D2"), (11, 90, "#1D1D21")):
        d.rounded_rectangle(((ox + ins) * S, (oy + ins) * S, (ox + 640 - ins) * S, (oy + 1180 - ins) * S), radius=rad * S, fill=col)
    order = [a[0] for a in APPS if a[0] != "iro"]; order.insert(4, None)
    for i, k in enumerate(order):
        px, py = round((ox + 11 + 48 + i % 3 * 172) * S), round((oy + 11 + 335 + i // 3 * 172) * S)
        if k:
            L.alpha_composite(icon(k, 142), (px, py)); o = Image.new("RGBA", L.size, (0, 0, 0, 0))
            ImageDraw.Draw(o).rounded_rectangle((px, py, px + 142 * S - 1, py + 142 * S - 1), radius=33 * S, outline=(255, 255, 255, 42), width=2 * S)
            L.alpha_composite(o); d = ImageDraw.Draw(L); continue
        d.rounded_rectangle((px, py, px + 142 * S, py + 142 * S), radius=33 * S, fill="#F28A2E")
        f1, f2 = F(30, 800), F(74, 800)
        d.text((px + 71 * S, py + 45 * S), "PART", font=f1, fill="white", anchor="mm"); d.text((px + 71 * S, py + 90 * S), str(PART), font=f2, fill="white", anchor="mm")
    L = L.rotate(-10, Image.BICUBIC); at = (round((600 + 320 - 750) * S), round((-240 + 590 - 750) * S))
    for dx, dy, blur, a in ((-10, 50, 70, .35), (0, 15, 25, .2)):
        m = Image.new("L", c.size, 0); m.paste(L.split()[3].point(lambda v: round(v * a)), (at[0] + dx * S, at[1] + dy * S))
        c.paste(Image.new("RGB", c.size, (70, 45, 10)), (0, 0), m.filter(ImageFilter.GaussianBlur(blur * S / 2)))
    c.paste(L, at, L); d = ImageDraw.Draw(c)
    text(d, 68, 812, "9 apps", 160, 800, "#121212", -.045, .88); text(d, 68, 812 + 160 * .88, "I found", 160, 800, "#121212", -.045, .88)
    text(d, 80, 1093, SUB, 38, 400, "#3A3226", .005, 1.3); text(d, 80, 1150, "@alexlearns.ai", 25, 400, "#7F7058", 0, 1.3)
    save(c, 1)


if __name__ == "__main__":
    cover()
    for i, a in enumerate(APPS): app(i, a)
