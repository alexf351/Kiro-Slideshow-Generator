"""alexlearns "the first apps to download in 2027" for Thu Dec 31, 2026. New series, 8 slides, 1080x1920 JPEG.
One app a day, Jan 1 to Jan 6 (Jan 1, 2027 is a Friday). Iro AI is Jan 4, slide 5.
Cover: library photo iphone-hands-0008, hand and phone cut out onto flat gold, our own lock screen drawn into the phone.
Run: python3 build/build.py   (needs pillow, numpy, scipy, opencv-python-headless)
Icons and screens: each app's US App Store page, Dec 31, 2026. Iro 4.0 only: 03-practice-match-exercise + purple icon."""
from pathlib import Path
import cv2, numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

DECK = Path(__file__).resolve().parent.parent; CAP = DECK / "capture"
W, H = 1080, 1920
GOLD, BG, INK, GREY, RED = (229, 206, 160), (250, 246, 237), (18, 14, 8), (104, 95, 80), (226, 58, 46)
HOOK, SUB = ["the first apps to", "download in 2027"], "(one a day, jan 1 to jan 6)"
OUTRO, OUTRO_SUB = ["what's the first app", "on your 2027 phone?"], "lmk what you think in the comments"

# key, name, weekday, day, headline, line, crop of the app screen, colour under a screen shorter than the frame
DAYS = [
    ("waterminder", "WaterMinder", "friday", 1, "undo last night", "nags you to drink water all day. today of all days, let it", (616, 236, 1006, 1070), "#000000"),
    ("fiton", "FitOn", "saturday", 2, "move a little", "free workouts in your living room, before you sign a gym contract", (104, 66, 774, 1330), "#3a3033"),
    ("everydollar", "EveryDollar", "sunday", 3, "face december", "see what the holidays cost you, then give every january dollar a job", (10, 12, 513, 985), "#ffffff"),
    ("iro", "Iro AI", "monday", 4, "back to work", "5 minute lessons on using AI, so week one goes faster", None, "#ffffff"),
    ("habitkit", "HabitKit", "tuesday", 5, "keep it going", "every day you show up fills in a square. an empty one will bug you", (626, 236, 996, 1048), "#0d0d0f"),
    ("hoteltonight", "HotelTonight", "wednesday", 6, "plan an escape", "last minute hotel deals. the next long weekend starts jan 16", (82, 245, 441, 1030), "#0b0b0f"),
]


def F(w, s, fam="InterDisplay"): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/{fam}-{w}.otf", s)


def fit(d, t, w, s, mx):
    while d.textlength(t, font=F(w, s)) > mx: s -= 1
    return F(w, s)


def rmask(w, h, r):
    m = Image.new("L", (w * 3, h * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 3 - 1, h * 3 - 1), radius=r * 3, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def icon(key, size):
    im = Image.open(CAP / f"icon-{key}.png").convert("RGB"); k = 0 if key == "iro" else round(im.width * .028)
    im = im.crop((k, k, im.width - k, im.height - k)).resize((size, size), Image.LANCZOS).convert("RGBA")
    im.putalpha(rmask(size, size, round(size * .23))); return im


def drop(c, box, r, dy=12, blur=18, a=.2):
    m = Image.new("L", c.size, 0); ImageDraw.Draw(m).rounded_rectangle((box[0], box[1] + dy, box[2], box[3] + dy), radius=r, fill=round(255 * a))
    c.paste((70, 45, 10), (0, 0) + c.size, m.filter(ImageFilter.GaussianBlur(blur)))


# ---- cover: points are in the photo scaled to 1200x1600 ----
SCREEN = [(346, 270.5), (879, 245.5), (893, 1391), (386, 1389)]
PHONE = [(321, 360), (326, 315), (337, 283), (359, 259), (389, 244), (422, 238), (460, 236), (600, 228), (780, 219), (816, 219), (845, 226), (871, 241), (892, 264), (904, 287), (912, 318), (915, 360), (918, 700), (921, 1000), (922, 1270), (921, 1317), (916, 1345), (904, 1375), (885, 1398), (855, 1413), (816, 1419), (780, 1420), (600, 1420), (458, 1416), (418, 1408), (393, 1390), (373, 1359), (359, 1321), (356, 1270), (340, 850), (328, 560)]
HAND = [(334, 644), (262, 690), (182, 765), (100, 852), (60, 905), (0, 950), (0, 1600), (366, 1600), (402, 1530), (434, 1412), (400, 1380), (356, 1270), (338, 800)]
FINGER = [(916, 924), (938, 934), (950, 962), (944, 995), (920, 1020)]


def lock():
    sw, sh = 1170, 2532; t = np.linspace(0, 1, sh)
    sc = Image.fromarray(np.stack([np.interp(t, [0, .55, 1], v) for v in ((16, 38, 92), (20, 30, 52), (48, 38, 60))], 1)[:, None, :].repeat(sw, 1).astype("uint8"), "RGB")
    rng = np.random.default_rng(27); g = Image.new("RGB", (sw, sh)); gd = ImageDraw.Draw(g)       # fireworks, drawn
    for cx, cy, R, col in ((250, 1960, 330, (255, 205, 110)), (870, 2130, 380, (255, 150, 90)), (610, 1700, 240, (255, 236, 190))):
        for a in np.linspace(0, 2 * np.pi, 44, endpoint=False):
            r0, r1 = R * rng.uniform(.25, .45), R * rng.uniform(.8, 1.05); f = rng.uniform(.6, 1)
            for u in np.linspace(0, 1, 26):
                r = r0 + (r1 - r0) * u; x, y = cx + np.cos(a) * r, cy + np.sin(a) * r + 60 * (r / R) ** 2; q = 2 + 4 * u
                gd.ellipse((x - q, y - q, x + q, y + q), fill=tuple(int(v * f * (.25 + .75 * u)) for v in col))
    s = np.asarray(sc).astype(int) + np.asarray(g) + np.asarray(g.filter(ImageFilter.GaussianBlur(22))) // 1
    sc = Image.fromarray(np.clip(s, 0, 255).astype("uint8")); d = ImageDraw.Draw(sc)
    d.rounded_rectangle((400, 40, 770, 148), radius=54, fill=(4, 4, 6))
    d.text((585, 300), "Friday, January 1", font=F("SemiBold", 74), fill="white", anchor="mm")
    d.text((585, 510), "12:01", font=F("SemiBold", 330), fill="white", anchor="mm")
    def note(y, h):
        box = (50, y, 1120, y + h); b = sc.crop(box).filter(ImageFilter.GaussianBlur(40))
        sc.paste(Image.blend(b, Image.new("RGB", b.size, "white"), .88), box, rmask(1070, h, 76)); return ImageDraw.Draw(sc)
    d = note(790, 250)
    d.rounded_rectangle((95, 840, 245, 990), radius=36, fill=(120, 122, 130)); d.text((170, 915), "27", font=F("Bold", 84), fill="white", anchor="mm")
    d.text((285, 885), "2027 is ready to install", font=F("Bold", 66), fill=INK, anchor="lm"); d.text((285, 958), "6 apps waiting to download", font=F("Medium", 58), fill=(80, 80, 86), anchor="lm")
    d = note(1070, 270); ks = [k[0] for k in DAYS if k[0] != "iro"]
    for i, k in enumerate(ks): ic = icon(k, 166); sc.paste(ic, (92 + i * 205, 1122), ic)
    return sc


def cutout():
    im = ImageOps.exif_transpose(Image.open(DECK / "src/iphone-hands-0008.jpg")).convert("RGB").resize((1200, 1600), Image.LANCZOS); w, h = im.size
    def poly(*ps):
        m = Image.new("L", (w, h), 0); dr = ImageDraw.Draw(m)
        for p in ps: dr.polygon(p, fill=255)
        return np.asarray(m) > 0
    ph, hd = poly(PHONE), poly(HAND, FINGER)
    ph = np.asarray(Image.fromarray((ph * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(4))) > 127
    g = np.full((h, w), cv2.GC_BGD, np.uint8); g[ndimage.binary_dilation(hd, iterations=14)] = cv2.GC_PR_FGD
    g[ndimage.binary_erosion(hd, iterations=9, border_value=1) | ph] = cv2.GC_FGD
    cv2.grabCut(np.asarray(im)[:, :, ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    m = (g == 1) | (g == 3); m = ndimage.binary_opening(ndimage.binary_fill_holes(m), iterations=3)
    m = np.asarray(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(5))) > 140
    m = ndimage.binary_erosion(m | ph, iterations=1, border_value=1)
    out = im.convert("RGBA"); out.putalpha(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.1)))
    sc = lock(); sw, sh = sc.size; sm = Image.new("L", (sw, sh), 0); ImageDraw.Draw(sm).rounded_rectangle((0, 0, sw - 1, sh - 1), radius=185, fill=255)
    M = cv2.getPerspectiveTransform(np.float32([(0, 0), (sw, 0), (sw, sh), (0, sh)]), np.float32(SCREEN) * 3)
    def warp(a): return Image.fromarray(cv2.warpPerspective(np.asarray(a), M, (w * 3, h * 3), flags=cv2.INTER_AREA)).resize((w, h), Image.LANCZOS)
    out.paste(warp(sc), (0, 0), warp(sm)); return out


def cover():
    c = Image.new("RGB", (W, H), GOLD); d = ImageDraw.Draw(c)
    f = fit(d, max(HOOK, key=lambda t: d.textlength(t, font=F('ExtraBold', 100))), "ExtraBold", 108, 856)
    for t, y in zip(HOOK, (372, 482)): d.text((510, y), t, font=f, fill=INK, anchor="ms")
    d.text((510, 556), SUB, font=F("Medium", 44), fill=(92, 74, 40), anchor="ms")
    p = cutout(); c.paste(p, (-100, 390), p); c.save(DECK / "slide-01.jpg", quality=95)


# ---- one day per slide ----
def screen(key, box, bg, w, h):
    im = Image.open(CAP / f"screens-{key}.png").convert("RGB"); im = im.crop(box) if box else im
    out = Image.new("RGB", (w, h), bg); k = w / im.width; im = im.resize((w, round(im.height * k)), Image.LANCZOS); out.paste(im, (0, 0))
    if im.height < h:
        n = 90; g = Image.linear_gradient("L").resize((w, n)); out.paste(Image.new("RGB", (w, n), bg), (0, im.height - n), g)
    return out


def day(n, s):
    key, name, wd, num, head, line, box, bg = s
    c = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(c)
    x, y, s1 = 80, 300, 190                                    # calendar page
    drop(c, (x, y, x + s1, y + 200), 34); page = Image.new("RGB", (s1, 200), "white"); pd = ImageDraw.Draw(page)
    pd.rectangle((0, 0, s1, 62), fill=RED); pd.text((s1 / 2, 32), "JAN", font=F("Bold", 40), fill="white", anchor="mm"); pd.text((s1 / 2, 130), str(num), font=F("Bold", 118), fill=INK, anchor="mm")
    c.paste(page, (x, y), rmask(s1, 200, 34)); d = ImageDraw.Draw(c)
    d.text((306, 352), wd, font=F("Medium", 44), fill=GREY, anchor="ls"); d.text((304, 452), head, font=fit(d, head, "ExtraBold", 92, 630), fill=INK, anchor="ls")
    ic = icon(key, 132); drop(c, (80, 560, 212, 692), 30); c.paste(ic, (80, 560), ic); d = ImageDraw.Draw(c)
    d.text((240, 610), name, font=F("Bold", 62), fill=INK, anchor="lm")
    d.text((240, 668), f"app {num} of {len(DAYS)}", font=F("Medium", 36), fill=GREY, anchor="lm")
    f = F("Regular", 46); ws = line.split()
    rows = min(([" ".join(ws[:k]), " ".join(ws[k:])] for k in range(1, len(ws))), key=lambda r: max(d.textlength(q, font=f) for q in r))
    assert max(d.textlength(q, font=f) for q in rows) <= 860, rows
    for k, q in enumerate(rows): d.text((80, 768 + 60 * k), q, font=f, fill=(50, 45, 36), anchor="ls")
    pw, ph = 470, 983; px, py = 275, 880                      # phone; its foot runs under TikTok's caption
    drop(c, (px, py, px + pw, py + ph), 76, 22, 34, .3); d = ImageDraw.Draw(c)
    d.rounded_rectangle((px, py, px + pw, py + ph), radius=76, fill="#D5D3DB"); d.rounded_rectangle((px + 3, py + 3, px + pw - 3, py + ph - 3), radius=73, fill="#121214")
    sw, sh = pw - 32, ph - 32; c.paste(screen(key, box, bg, sw, sh), (px + 16, py + 16), rmask(sw, sh, 60))
    c.save(DECK / f"slide-{n:02d}.jpg", quality=95)


def outro(n):
    c = Image.new("RGB", (W, H), GOLD)
    for i, s in enumerate(DAYS):
        x, y = 130 + i % 3 * 270, 420 + i // 3 * 290; drop(c, (x, y, x + 210, y + 210), 48, 12, 18, .24); ic = icon(s[0], 210); c.paste(ic, (x, y), ic)
        ImageDraw.Draw(c).text((x + 105, y + 246), f"jan {s[3]}", font=F("SemiBold", 34), fill=(92, 74, 40), anchor="mm")
    d = ImageDraw.Draw(c); f = fit(d, max(OUTRO, key=lambda t: d.textlength(t, font=F('ExtraBold', 100))), "ExtraBold", 92, 850)
    for t, y in zip(OUTRO, (1120, 1220)): d.text((505, y), t, font=f, fill=INK, anchor="ms")
    d.text((505, 1300), OUTRO_SUB, font=F("Medium", 44), fill=(92, 74, 40), anchor="ms"); c.save(DECK / f"slide-{n:02d}.jpg", quality=95)


if __name__ == "__main__":
    cover()
    for i, s in enumerate(DAYS): day(i + 2, s)
    outro(len(DAYS) + 2)
