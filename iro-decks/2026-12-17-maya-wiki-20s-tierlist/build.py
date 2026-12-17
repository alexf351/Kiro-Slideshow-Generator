# Wikipedia-article tier list renderer (1080x1440), copy of @socrates.back's format.
# Maya Thu Dec 17: copied from the Dec 16 resolutions deck (new content and a new cover treatment only).
# Earlier history: Dec 14 friends deck, Dec 13 procrastinating deck, Dec 12 reset deck.
import os, json, datetime
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = "/home/user/kiro-slideshow-generator/iro-assets/library"
W, H = 1080, 1440
L, R = 71, 1009
SERIF = "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
SANS_B = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
SANS_I = "/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf"
INK = (32, 33, 34); GREY = (84, 89, 93); RULE = (162, 169, 177)
BLUE = (51, 102, 204); BOXBG = (248, 249, 250)

def F(p, s): return ImageFont.truetype(p, s)

def jet(x):
    r = np.clip(1.5 - np.abs(4 * x - 3), 0, 1)
    g = np.clip(1.5 - np.abs(4 * x - 2), 0, 1)
    b = np.clip(1.5 - np.abs(4 * x - 1), 0, 1)
    return np.stack([r, g, b], -1)

def turbo(x):
    # Google Turbo polynomial approximation
    x = np.clip(x, 0, 1)
    r = 0.13572138 + x*(4.61539260 + x*(-42.66032258 + x*(132.13108234 + x*(-152.94239396 + x*59.28637943))))
    g = 0.09140261 + x*(2.19418839 + x*(4.84296658 + x*(-14.18503333 + x*(4.27729857 + x*2.82956604))))
    b = 0.10667330 + x*(12.64194608 + x*(-60.58204836 + x*(110.36276771 + x*(-89.90310912 + x*27.34824973))))
    return np.clip(np.stack([r, g, b], -1), 0, 1)

def false_colour(path, cmap, size, gamma=1.0, black_below=0.06):
    g = ImageOps.grayscale(Image.open(path))
    a = np.asarray(g).astype(float) / 255.0
    a = (a - a.min()) / max(1e-6, a.max() - a.min())
    a = a ** gamma
    rgb = (cmap(a) * 255).astype(np.uint8)
    rgb[a < black_below] = 0
    im = Image.fromarray(rgb)
    return fit(im, size, resample=Image.BICUBIC)

def fit(im, size, centering=(0.5, 0.5), resample=Image.LANCZOS):
    return ImageOps.fit(im.convert("RGB"), size, method=resample, centering=centering)

def wrap(draw, text, font, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def runs_wrap(draw, runs, font, width):
    """runs: list of (text, colour). Returns list of lines, each a list of (word, colour)."""
    words = []
    for text, col in runs:
        for w in text.split():
            words.append((w, col))
    lines, cur, curw = [], [], 0
    sp = draw.textlength(" ", font=font)
    for w, col in words:
        ww = draw.textlength(w, font=font)
        add = ww if not cur else sp + ww
        if cur and curw + add > width:
            lines.append(cur); cur, curw = [(w, col)], ww
        else:
            cur.append((w, col)); curw += add
    if cur: lines.append(cur)
    return lines

def draw_runs_line(draw, x, y, line, font):
    sp = draw.textlength(" ", font=font)
    for i, (w, col) in enumerate(line):
        draw.text((x, y), w.replace("_", " "), font=font, fill=col, anchor="ls")  # "_" keeps two words on one line
        x += draw.textlength(w.replace("_", " "), font=font) + sp
    return x

def header(draw, title, title_size=74, title_lines_gap=86):
    ft = F(SERIF, title_size)
    lines = wrap(draw, title, ft, R - L)
    y = 172
    for i, ln in enumerate(lines):
        draw.text((L, y + i * title_lines_gap), ln, font=ft, fill=INK, anchor="ls")
    y_rule = 199 + (len(lines) - 1) * title_lines_gap
    draw.line([(L, y_rule), (R, y_rule)], fill=RULE, width=2)
    draw.text((L, y_rule + 38), "From the free encyclopedia of getting your life back",
              font=F(SANS, 23), fill=GREY, anchor="ls")
    return y_rule + 38

def infobox(img, draw, x0, y0, head, photo, caption, img_h):
    x1 = R
    fh = F(SANS_B, 28); fc = F(SANS, 21)
    ih_top = y0 + 58
    box_b = ih_top + img_h + 56
    draw.rectangle([x0, y0, x1, box_b], fill=BOXBG, outline=RULE, width=2)
    draw.text(((x0 + x1) / 2, y0 + 30), head, font=fh, fill=INK, anchor="mm")
    iw = x1 - x0 - 22
    ph = photo if isinstance(photo, Image.Image) else None
    img.paste(ph.resize((iw, img_h)) if ph.size != (iw, img_h) else ph, (x0 + 11, ih_top))
    draw.text(((x0 + x1) / 2, ih_top + img_h + 26), caption, font=fc, fill=INK, anchor="mm")
    return box_b

def see_also(draw, y, link):
    fs = F(SERIF, 38); fb = F(SANS, 32)
    draw.text((L, y), "See also", font=fs, fill=INK, anchor="ls")
    draw.line([(L, y + 16), (R, y + 16)], fill=RULE, width=2)
    yb = y + 70
    draw.ellipse([L + 14, yb - 14, L + 21, yb - 7], fill=INK)
    x = L + 40
    draw.text((x, yb), link, font=fb, fill=BLUE, anchor="ls")
    x += draw.textlength(link + " ", font=fb)
    draw.text((x, yb), "→", font=F("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30), fill=INK, anchor="ls")

def library_photo(rel, size, centering=(0.5, 0.5)):
    return fit(Image.open(os.path.join(LIB, rel)), size, centering)

def cover(spec, out):
    img = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(img)
    ts = spec.get("title_size", 74)
    sub_y = header(d, spec["title"], ts, int(ts * 1.16))
    top = sub_y + 36
    iw, ih = R - 571 - 22, 442
    brain = spec["brain"]()
    box_b = infobox(img, d, 571, top, "Overview", brain, "[neuroscience edition]", ih)
    fb = F(SANS, 34)
    lines = runs_wrap(d, spec["lead"], fb, 545 - L)
    y = top + 40
    for ln in lines:
        draw_runs_line(d, L, y, ln, fb); y += 51
    see_also(d, max(box_b, y) + 90, spec["see_also"])
    img.save(out, quality=95)

def tier(spec, out):
    img = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(img)
    sub_y = header(d, spec["title"])
    top = sub_y + 36
    if spec.get("hatnote"):
        fi = F(SANS_I, 25)
        x = L + 42; y = sub_y + 46
        for text, col in spec["hatnote"]:
            d.text((x, y), text, font=fi, fill=col, anchor="ls"); x += d.textlength(text, font=fi)
        top = y + 30
    ih = spec.get("img_h", 440)
    iw = R - 571 - 22
    photo = library_photo(spec["photo"], (iw, ih), spec.get("centering", (0.5, 0.5)))
    box_b = infobox(img, d, 571, top, "Activity", photo, spec["caption"], ih)
    # section heading
    fh = F(SERIF, 43)
    hl = wrap(d, spec["heading"], fh, 551 - L)
    y = top + 34
    for ln in hl:
        d.text((L, y), ln, font=fh, fill=INK, anchor="ls"); y += 51
    d.line([(L, y - 30), (571, y - 30)], fill=RULE, width=2)
    y += 26
    fb = F(SANS, 33); LH = 51
    for para in spec["body"]:
        runs = para if isinstance(para, list) else [(para, INK)]
        # wrap narrow while beside the infobox, full width below it
        words = []
        for text, col in runs:
            for w in text.split(): words.append((w, col))
        sp = d.textlength(" ", font=fb)
        cur, curw = [], 0
        def width_at(yy): return (548 - L) if yy - 36 < box_b + 18 else (R - L)
        for w, col in words:
            ww = d.textlength(w, font=fb)
            add = ww if not cur else sp + ww
            if cur and curw + add > width_at(y):
                draw_runs_line(d, L, y, cur, fb); y += LH
                cur, curw = [(w, col)], ww
            else:
                cur.append((w, col)); curw += add
        if cur:
            draw_runs_line(d, L, y, cur, fb); y += LH
        y += 26
    y = max(y, box_b + 60)
    if spec.get("card"):
        y = spec["card"](img, d, y) 
    if spec.get("see_also"):
        see_also(d, y + 36, spec["see_also"])
    img.save(out, quality=95)
    return y

def rounded(im, r):
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], r, fill=255)
    return m

def app_card(icon_path, name, subtitle):
    def draw_card(img, d, y):
        cw, ch = 540, 210
        x0 = (W - cw) // 2; y0 = y + 6
        d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], 34, fill=(242, 242, 247))
        ic = Image.open(icon_path).convert("RGB").resize((142, 142), Image.LANCZOS)
        img.paste(ic, (x0 + 26, y0 + 34), rounded(ic, 32))
        tx = x0 + 196
        d.text((tx, y0 + 74), name, font=F(SANS_B, 36), fill=(0, 0, 0), anchor="ls")
        d.text((tx, y0 + 112), subtitle, font=F(SANS, 23), fill=(110, 110, 115), anchor="ls")
        d.rounded_rectangle([tx, y0 + 134, tx + 92, y0 + 176], 21, fill=(10, 132, 255))
        d.text((tx + 46, y0 + 155), "Get", font=F(SANS_B, 24), fill="white", anchor="mm")
        return y0 + ch + 20
    return draw_card


def ramp(stops):
    xs = np.array([s[0] for s in stops]); cs = np.array([s[1] for s in stops], float) / 255.0
    def f(x):
        x = np.clip(x, 0, 1)
        return np.stack([np.interp(x, xs, cs[:, k]) for k in range(3)], -1)
    return f
magma = ramp([(0, (0, 0, 4)), (0.2, (59, 15, 112)), (0.4, (140, 41, 129)), (0.6, (222, 73, 104)), (0.8, (254, 159, 109)), (1, (252, 253, 191))])
viridis = ramp([(0, (68, 1, 84)), (0.25, (59, 82, 139)), (0.5, (33, 145, 140)), (0.75, (94, 201, 98)), (1, (253, 231, 37))])

def big_app_card(icon_path, name, subtitle):
    def draw_card(img, d, y):
        cw, ch = 700, 260
        x0 = (W - cw) // 2; y0 = y + 6
        d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], 40, fill=(242, 242, 247))
        ic = Image.open(icon_path).convert("RGB").resize((200, 200), Image.LANCZOS)
        img.paste(ic, (x0 + 30, y0 + 30), rounded(ic, 45))
        tx = x0 + 262
        d.text((tx, y0 + 92), name, font=F(SANS_B, 48), fill=(0, 0, 0), anchor="ls")
        d.text((tx, y0 + 140), subtitle, font=F(SANS, 30), fill=(110, 110, 115), anchor="ls")
        d.rounded_rectangle([tx, y0 + 166, tx + 120, y0 + 222], 28, fill=(10, 132, 255))
        d.text((tx + 60, y0 + 194), "Get", font=F(SANS_B, 30), fill="white", anchor="mm")
        return y0 + ch + 20
    return draw_card

def render(DECK):
    outs = []
    cover(DECK["cover"], os.path.join(HERE, "slide-01.jpg")); outs.append("slide-01.jpg")
    for i, s in enumerate(DECK["tiers"], start=2):
        fn = f"slide-{i:02d}.jpg"; tier(s, os.path.join(HERE, fn)); outs.append(fn)
    meta = {"title": DECK["cover"]["title"], "slides": outs, "size": [W, H],
            "rendered_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            "photos": [s["photo"] for s in DECK["tiers"]], "brain": DECK["brain_credit"]}
    json.dump(meta, open(os.path.join(HERE, "deck.json"), "w"), indent=2)
    print("rendered", outs)


def hue_shift(path, size, degrees, mirror=True, centering=(0.5, 0.45)):
    im = Image.open(path).convert("RGB")
    if mirror: im = ImageOps.mirror(im)
    a = np.asarray(im).astype(int)
    hsv = np.asarray(im.convert("HSV")).astype(int)
    dark = a.sum(2) < 40
    hsv[..., 0] = (hsv[..., 0] + int(degrees * 255 / 360)) % 256
    out = np.asarray(Image.fromarray(hsv.astype("uint8"), "HSV").convert("RGB")).copy()
    out[dark] = 0
    return fit(Image.fromarray(out), size, centering)

# ---- Deck: Tier list of ways to spend winter break (smarterwithmaya, soft Iro on S+) ----
def pad_white(path, box, size):
    """Crop the brain out of a white-background image and pad it with white to the infobox size (no upscaling past the source)."""
    im = Image.open(path).convert("RGB").crop(box)
    tw, th = size
    s = min(tw / im.width, th / im.height)
    im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
    out = Image.new("RGB", size, "white")
    out.paste(im, ((tw - im.width) // 2, (th - im.height) // 2))
    return out

# ---- Deck: Tier list of ways to spend your 20s (smarterwithmaya, soft Iro on S+) ----
DECK = {
  "brain_credit": "assets/commons-mri-brain-sagittal-section.png (Wikimedia Commons, MRI brain sagittal section.jpg, everyone's idle via Flickr, CC BY-SA 2.0), false-coloured with a magma map and mirrored",
  "cover": {
    "title": "Tier list of ways to spend your 20s",
    "title_size": 80,
    "lead": [("Your 20s go fast. Most of it isn't decided by big moments, it's decided on a random Tuesday.", INK), ("Here's how to spend them, worst to best.", BLUE)],
    "brain": lambda: false_colour(os.path.join(HERE, "assets/commons-mri-brain-sagittal-section.png"), magma, (R - 571 - 22, 442), gamma=0.85).transpose(Image.FLIP_LEFT_RIGHT),
    "see_also": "Start with the tier most of us fall into",
  },
  "tiers": [
    {"title": "F tier: waiting for it to start",
     "heading": "Waiting to feel ready · \"when things calm down\" · \"next year, for real\"",
     "body": ["Nothing calms down. There's always a reason to start after the next thing.",
              "Then you're 29, wondering where the last five years went.",
              [("Ready is a feeling,", INK), ("not a date.", BLUE)]],
     "photo": "faceless-selfies/faceless-selfies-0010.jpg", "caption": "starting monday (since 2021)", "centering": (0.5, 0.45),
     "see_also": "the tier that costs you years"},
    {"title": "D tier: costs you years",
     "heading": "Dating people who don't text back · staying for the history",
     "body": ["Mixed signals feel like chemistry. Mostly it's just anxiety with good lighting.",
              "A year of maybe is a year you don't get back.",
              [("Unclear", INK), ("is an answer.", BLUE)]],
     "photo": "female-selfies/female-selfies-0001.jpg", "caption": "seen 3 days ago", "centering": (0.5, 0.35),
     "see_also": "the tier that looks good on paper"},
    {"title": "C tier: looks good on paper",
     "heading": "A job just for the title · a city just for the rent · plans just to impress people",
     "body": ["Nothing wrong with a good title. It just can't be the only reason you get up.",
              "If you can't name one thing you're learning there, ask yourself why you stay.",
              [("Impressive", INK), ("isn't the same as good for you.", BLUE)]],
     "photo": "luxury/luxury-0011.jpg", "caption": "corner office energy", "centering": (0.5, 0.6),
     "see_also": "the tier that's scary but worth it"},
    {"title": "B tier: scary but worth it",
     "heading": "Moving cities alone · eating out alone · a trip with no plan",
     "body": ["The first month is lonely. Then you find your coffee shop, your walk, your people.",
              "You learn you can start over, and you keep that forever.",
              [("Alone", INK), ("doesn't mean lonely for long.", BLUE)]],
     "photo": "female-aesthetics/female-aesthetics-0011.jpg", "caption": "new city, week one", "centering": (0.5, 0.4),
     "see_also": "the tier that changes everything"},
    {"title": "A tier: changes everything",
     "heading": "Friends who make you better · saving a little every month · looking after your body",
     "body": ["The people around you in your 20s shape a lot of your 30s.",
              "Pick friends who ask about your goals, not just the gossip. A little saved early beats a lot saved later.",
              [("Small and early", INK), ("beats big and late.", BLUE)]],
     "photo": "lifestyle/lifestyle-0010.jpg", "caption": "the group chat, in person", "centering": (0.5, 0.6),
     "see_also": "the top tier"},
    {"title": "S+ tier: your 20s done right",
     "hatnote": [("This article is about the tier. For the app, see ", INK), ("Iro (app)", BLUE), (".", INK)],
     "heading": "Learning skills · 5 minutes a day · starting now, not someday",
     "img_h": 300,
     "body": ["Every skill you pick up in your 20s keeps paying off for decades: cooking, writing, money, the tools your job will use next.",
              "5_min of learning a day is about 30 hours a year. Small enough to keep, big enough to notice.",
              [("Learn, then scroll.", INK), ("Your 30s will thank you.", BLUE)]],
     "photo": "journaling/journaling-0014.jpg", "caption": "one skill at a time", "centering": (0.5, 0.5),
     "card": big_app_card(os.path.join(HERE, "assets/iro-4.0-app-icon-d1-bold-violet.png"), "Iro AI", "learn a skill in 5 min")},
  ],
}
if __name__ == "__main__":
    render(DECK)
