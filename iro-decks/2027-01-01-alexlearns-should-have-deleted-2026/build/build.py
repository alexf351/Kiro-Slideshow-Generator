"""alexlearns "apps you should've deleted in 2026" for Fri Jan 1, 2027. Starts a new delete series, 7 slides, 1080x1920 JPEG.
Old app on the left (2026), its replacement on the right (2027), the replacement's own screen in a phone below.
ChatGPT > Claude, Target > ALDI, Prime Video > Pluto TV, Duolingo > Iro AI (slide 5), TikTok > YouTube.
Cover: library photo iphone-screen-blank-0001, hands and phone cut out onto flat gold, our own home screen and delete box drawn into the phone.
Run: python3 build/build.py   (needs pillow, numpy, scipy)
Icons and screens: each app's US App Store page, Jan 1, 2027. Iro 4.0 only: 01-learn-map + purple icon."""
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageChops

DECK = Path(__file__).resolve().parent.parent; CAP = DECK / "capture"
W, H = 1080, 1920
GOLD, BG, INK, GREY, RED, GREEN = (229, 206, 160), (250, 246, 237), (18, 14, 8), (112, 103, 88), (222, 52, 42), (26, 142, 74)
HOOK, SUB = ["apps you should've", "deleted in 2026"], "(it's not too late)"
OUTRO, OUTRO_SUB = ["which one are you", "never deleting?"], "lmk what you think in the comments"

# old key, old name, new key, new name, line, crop of the new app's screen, colour under a short screen
SWAPS = [
    ("chatgpt", "ChatGPT", "claude", "Claude", "it said your idea was brilliant. it says that to everyone", (30, 190, 484, 1020), "#1d1712"),
    ("target", "Target", "aldi", "ALDI", "you went in for toothpaste and left $94 later. go be boring and keep the $94", (8, 14, 717, 1557), "#ffffff"),
    ("primevideo", "Prime Video", "plutotv", "Pluto TV", "you pay for it and still get ads. this one has ads too, but it's free", (88, 293, 636, 1492), "#000000"),
    ("duolingo", "Duolingo", "iro", "Iro AI", "a 200 day streak and you still can't order a coffee. do 5 minute AI lessons instead", None, "#ffffff"),
    ("tiktok", "TikTok", "youtube", "YouTube", "yes i know where you're reading this. finish the post first", (113, 414, 719, 1344), "#ffffff"),
]


def F(w, s, fam="InterDisplay"): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/{fam}-{w}.otf", s)


def fit(d, t, w, s, mx):
    while d.textlength(t, font=F(w, s)) > mx: s -= 1
    return F(w, s)


def rmask(w, h, r):
    m = Image.new("L", (w * 3, h * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 3 - 1, h * 3 - 1), radius=r * 3, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def icon(key, size, grey=False):
    im = Image.open(CAP / f"icon-{key}.png").convert("RGB"); k = 0 if key == "iro" else round(im.width * .028)
    im = im.crop((k, k, im.width - k, im.height - k)).resize((size, size), Image.LANCZOS)
    if grey: im = Image.blend(Image.blend(im, ImageOps.grayscale(im).convert("RGB"), .85), Image.new("RGB", im.size, BG), .25)
    im = im.convert("RGBA"); im.putalpha(rmask(size, size, round(size * .23))); return im


def drop(c, box, r, dy=12, blur=18, a=.2):
    m = Image.new("L", c.size, 0); ImageDraw.Draw(m).rounded_rectangle((box[0], box[1] + dy, box[2], box[3] + dy), radius=r, fill=round(255 * a))
    c.paste((70, 45, 10), (0, 0) + c.size, m.filter(ImageFilter.GaussianBlur(blur)))


# ---- cover: the screen's corners in the photo, when the photo is 1500 wide ----
QUAD = [(553, 345), (1039, 351), (1047, 1349), (555, 1355)]
Z, PX, PY = 1.06, -325, 268                                      # photo scale on the slide, and where its corner goes


def home():
    sw, sh = 1170, 2420; t = np.linspace(0, 1, sh)
    sc = Image.fromarray(np.stack([np.interp(t, [0, .5, 1], v) for v in ((58, 112, 214), (122, 116, 150), (222, 206, 186))], 1)[:, None, :].repeat(sw, 1).astype("uint8"), "RGB")
    d = ImageDraw.Draw(sc); d.text((150, 95), "9:41", font=F("SemiBold", 56), fill="white", anchor="mm")
    d.rounded_rectangle((965, 72, 1055, 116), radius=13, fill="white")
    rng = [-3, 2.5, -2, 3, 2.5, -3, 3, -2.5]; names = [("chatgpt", "ChatGPT"), ("target", "Target"), ("primevideo", "Prime Video"), ("tiktok", "TikTok"), ("duolingo", "Duolingo")]
    s = 300
    for i, (k, n) in enumerate(names):                           # a wobbling home screen, all five old apps with a minus on them
        x = 75 + i % 3 * 360; y = 250 + i // 3 * 445; x += 180 if i > 2 else 0
        ic = icon(k, s * 2).rotate(rng[i], Image.BICUBIC, expand=True); ic = ic.resize((ic.width // 2, ic.height // 2), Image.LANCZOS)
        ox, oy = x - (ic.width - s) // 2, y - (ic.height - s) // 2; sh_ = Image.new("L", sc.size, 0); sh_.paste(ic.split()[3].point(lambda v: v // 4), (ox, oy + 12)); sc.paste((20, 20, 40), (0, 0), sh_.filter(ImageFilter.GaussianBlur(16)))
        sc.paste(ic, (ox, oy), ic); d = ImageDraw.Draw(sc)
        d.ellipse((x - 34, y - 34, x + 56, y + 56), fill=(232, 232, 236)); d.rounded_rectangle((x - 12, y + 6, x + 34, y + 16), radius=4, fill=(40, 40, 46))
        d.text((x + s / 2, y + s + 48), n, font=F("Medium", 52), fill="white", anchor="mm")
    box = (95, 1290, 1075, 2145); b = sc.crop(box).filter(ImageFilter.GaussianBlur(40)); drop(sc, box, 90, 20, 50, .35)
    sc.paste(Image.blend(b, Image.new("RGB", b.size, (250, 250, 252)), .93), box, rmask(980, 855, 90)); d = ImageDraw.Draw(sc)
    d.text((585, 1402), "Delete all 5 apps?", font=F("Bold", 88), fill=INK, anchor="mm")
    d.text((585, 1506), "You won't miss them.", font=F("Regular", 60), fill=(70, 70, 76), anchor="mm")
    for y, z, lab, bg, fg, w, q in ((1600, 190, "Keep them", (226, 226, 232), INK, "SemiBold", 70), (1835, 250, "Delete", RED, "white", "Bold", 112)):
        d.rounded_rectangle((145, y, 1025, y + z), radius=z // 2, fill=bg); d.text((585, y + (z // 2 if z < 200 else 105)), lab, font=F(w, q), fill=fg, anchor="mm")
    return sc


def cover():
    c = Image.new("RGB", (W, H), GOLD); d = ImageDraw.Draw(c)
    f = fit(d, max(HOOK, key=lambda t: d.textlength(t, font=F('ExtraBold', 100))), "ExtraBold", 108, 860)
    for t, y in zip(HOOK, (372, 482)): d.text((510, y), t, font=f, fill=INK, anchor="ms")
    d.text((510, 552), SUB, font=F("Medium", 44), fill=(92, 74, 40), anchor="ms")
    im = Image.open(DECK / "src/iphone-screen-blank-0001.jpg").convert("RGB"); w, h = im.size; k = w / 1500
    a = np.asarray(im).astype(int); near = (a.min(2) > 236) & (a.max(2) - a.min(2) < 9)
    near = ndimage.binary_opening(near, iterations=2); lab, _ = ndimage.label(near)
    scr = lab == lab[round(800 * k), round(800 * k)]; scr = ndimage.binary_fill_holes(ndimage.binary_dilation(scr, iterations=2))
    bg = np.isin(lab, np.unique(np.concatenate([lab[0], lab[:, 0], lab[:, -1]]))) & near & ~scr
    for lb in np.unique(lab):                                    # the wall seen between phone, fingers and wrist
        if lb and (lab == lb).sum() > 4000 and not scr[lab == lb].any(): bg |= lab == lb
    fg = ~ndimage.binary_dilation(bg, iterations=3); l2, n2 = ndimage.label(fg); fg = l2 == 1 + np.argmax(np.bincount(l2.ravel())[1:])
    al = Image.fromarray((fg * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.3))
    import cv2
    sc = home(); M = cv2.getPerspectiveTransform(np.float32([(0, 0), (sc.width, 0), sc.size, (0, sc.height)]), np.float32(QUAD) * k)
    ws = Image.fromarray(cv2.warpPerspective(np.asarray(sc), M, (w, h), flags=cv2.INTER_AREA))
    sm = Image.fromarray((scr * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.2))
    out = im.copy(); out.paste(ImageChops.multiply(ws, im), (0, 0), sm); out = out.convert("RGBA"); out.putalpha(al)
    out = out.resize((round(1500 * Z), round(1500 * Z * h / w)), Image.LANCZOS)
    shd = Image.new("L", (W, H), 0); shd.paste(out.split()[3].point(lambda v: round(v * .22)), (PX, PY + 22)); c.paste((90, 62, 20), (0, 0, W, H), shd.filter(ImageFilter.GaussianBlur(26)))
    c.paste(out, (PX, PY), out); c.save(DECK / "slide-01.jpg", quality=95)


def screen(key, box, bg, w, h):
    im = Image.open(CAP / f"screens-{key}.png").convert("RGB"); im = im.crop(box) if box else im
    out = Image.new("RGB", (w, h), bg); k = w / im.width; im = im.resize((w, round(im.height * k)), Image.LANCZOS); out.paste(im, (0, 0))
    if im.height < h:
        n = 10 if key == "youtube" else 90; g = Image.linear_gradient("L").resize((w, n)); out.paste(Image.new("RGB", (w, n), bg), (0, im.height - n), g)
    return out


def swap(n, s):
    old, on, new, nn, line, box, bg = s
    c = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(c)
    lx, rx, iy, z = 250, 730, 372, 180                           # two columns: 2026 and 2027
    for x, t, col in ((lx, "2026", (172, 163, 147)), (rx, "2027", GREEN)): d.text((x, 342), t, font=F("ExtraBold", 62), fill=col, anchor="ms")
    ic = icon(old, z, True); c.paste(ic, (lx - z // 2, iy), ic); ImageDraw.Draw(c).rounded_rectangle((lx - z // 2, iy, lx + z // 2 - 1, iy + z - 1), radius=42, outline=(222, 214, 198), width=2); drop(c, (rx - z // 2, iy, rx + z // 2, iy + z), 42); ic = icon(new, z); c.paste(ic, (rx - z // 2, iy), ic); d = ImageDraw.Draw(c)
    q, qx, qy = 31, lx + z // 2 - 8, iy + 8; d.ellipse((qx - q - 6, qy - q - 6, qx + q + 6, qy + q + 6), fill=BG); d.ellipse((qx - q, qy - q, qx + q, qy + q), fill=RED)
    for sgn in (1, -1): d.line((qx - 12, qy - 12 * sgn, qx + 12, qy + 12 * sgn), fill="white", width=8)
    d.line((420, iy + 90, 540, iy + 90), fill=INK, width=12); d.polygon([(528, iy + 58), (528, iy + 122), (574, iy + 90)], fill=INK)
    f = fit(d, on, "Bold", 54, 330); d.text((lx, 612), on, font=f, fill=GREY, anchor="ms"); tw = d.textlength(on, font=f); d.line((lx - tw / 2 - 6, 595, lx + tw / 2 + 6, 595), fill=RED, width=6)
    d.text((rx, 612), nn, font=fit(d, nn, "ExtraBold", 60, 380), fill=INK, anchor="ms")
    f = F("Medium", 48); ws = line.split()
    rows = min(([" ".join(ws[:a]), " ".join(ws[a:])] for a in range(1, len(ws))), key=lambda r: max(d.textlength(t, font=f) for t in r))
    while max(d.textlength(t, font=f) for t in rows) > 860: f = F("Medium", f.size - 1)
    for a, t in enumerate(rows): d.text((500, 712 + 62 * a), t, font=f, fill=(50, 45, 36), anchor="ms")
    pw, ph = 500, 1046; px, py = 250, 835                        # the phone's foot runs under TikTok's caption
    drop(c, (px, py, px + pw, py + ph), 80, 22, 34, .3); c.paste("#D5D3DB", (px, py, px + pw, py + ph), rmask(pw, ph, 80)); c.paste("#121214", (px + 3, py + 3, px + pw - 3, py + ph - 3), rmask(pw - 6, ph - 6, 77))
    sw, sh = pw - 34, ph - 34; c.paste(screen(new, box, bg, sw, sh), (px + 17, py + 17), rmask(sw, sh, 63))
    c.save(DECK / f"slide-{n:02d}.jpg", quality=95); print(n, rows, f.size)


def outro(n):
    c = Image.new("RGB", (W, H), GOLD); z = 210
    for i, s in enumerate(SWAPS):
        x = (130 + i * 270) if i < 3 else (265 + (i - 3) * 270); y = 430 + (i // 3) * 270
        drop(c, (x, y, x + z, y + z), 48, 12, 18, .24); ic = icon(s[0], z); c.paste(ic, (x, y), ic)
        d = ImageDraw.Draw(c); q = 32; qx, qy = x + z - 8, y + 8; d.ellipse((qx - q, qy - q, qx + q, qy + q), fill=RED)
        for sgn in (1, -1): d.line((qx - 12, qy - 12 * sgn, qx + 12, qy + 12 * sgn), fill="white", width=8)
    d = ImageDraw.Draw(c); f = fit(d, max(OUTRO, key=lambda t: d.textlength(t, font=F('ExtraBold', 100))), "ExtraBold", 96, 850)
    for t, y in zip(OUTRO, (1100, 1204)): d.text((505, y), t, font=f, fill=INK, anchor="ms")
    d.text((505, 1284), OUTRO_SUB, font=F("Medium", 44), fill=(92, 74, 40), anchor="ms"); c.save(DECK / f"slide-{n:02d}.jpg", quality=95)


if __name__ == "__main__":
    cover()
    for i, s in enumerate(SWAPS): swap(i + 2, s)
    outro(len(SWAPS) + 2)
