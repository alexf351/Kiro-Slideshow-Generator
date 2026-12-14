# @tryiro: Wikipedia-article tier list (1080x1440), same look as Maya's wiki tier lists (copy of @socrates.back's format).
# Run: python3 build.py (reads assets/ here and photos from the repo's iro-assets/library; writes slide-NN.png + deck.json)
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
        draw.text((x, y), w, font=font, fill=col, anchor="ls")
        x += draw.textlength(w, font=font) + sp
    return x

def header(draw, title, title_size=74, title_lines_gap=86):
    ft = F(SERIF, title_size)
    lines = wrap(draw, title, ft, R - L)
    y = 172
    for i, ln in enumerate(lines):
        draw.text((L, y + i * title_lines_gap), ln, font=ft, fill=INK, anchor="ls")
    y_rule = 199 + (len(lines) - 1) * title_lines_gap
    draw.line([(L, y_rule), (R, y_rule)], fill=RULE, width=2)
    draw.text((L, y_rule + 38), "From the free encyclopedia of getting good at AI",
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
    box_b = infobox(img, d, 571, top, "Overview", brain, spec.get("box_caption","[prompting edition]"), ih)
    fb = F(SANS, 34)
    lines = runs_wrap(d, spec["lead"], fb, 545 - L)
    y = top + 40
    for ln in lines:
        draw_runs_line(d, L, y, ln, fb); y += 51
    see_also(d, max(box_b, y) + 90, spec["see_also"])
    img.save(out)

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
    img.save(out)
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

def render(DECK):
    outs = []
    cover(DECK["cover"], os.path.join(HERE, "slide-01.png")); outs.append("slide-01.png")
    for i, s in enumerate(DECK["tiers"], start=2):
        fn = f"slide-{i:02d}.png"; tier(s, os.path.join(HERE, fn)); outs.append(fn)
    meta = {"title": DECK["cover"]["title"], "slides": outs, "size": [W, H],
            "rendered_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            "photos": [s["photo"] for s in DECK["tiers"]], "brain": DECK["brain_credit"]}
    json.dump(meta, open(os.path.join(HERE, "deck.json"), "w"), indent=2)
    print("rendered", outs)

# ---- Deck: Tier list of ways to prompt AI (@tryiro, Iro on B tier, slide 5) ----
def mirrored_brain():
    im = false_colour(os.path.join(HERE, "assets/commons-normal-axial-t2-brain.png"), jet, (R - 571 - 22, 442), gamma=0.85, black_below=0.05)
    return ImageOps.mirror(im)

DECK = {
  "brain_credit": "assets/commons-normal-axial-t2-brain.png (Wikimedia Commons, Normal axial T2-weighted MR image of the brain.jpg, Novaksean, CC BY-SA 4.0), false-coloured (jet), mirrored",
  "cover": {
    "title": "Tier list of ways to prompt AI",
    "title_size": 92,
    "lead": [("Same AI, very different answers.", INK), ("Here's every way people prompt it, worst to best.", BLUE)],
    "brain": mirrored_brain,
    "see_also": "Start with the one everyone does",
  },
  "tiers": [
    {"title": "F tier: vague",
     "heading": "\u201cmake it better\u201d \u00b7 one-word prompts \u00b7 \u201cwrite me an email\u201d",
     "body": ["AI can't read your mind. Give it three words and it fills in the rest with the most average answer it has.",
              "That's why everything it writes for you sounds like everyone else.",
              [("Vague in.", INK), ("Vague out.", BLUE)]],
     "photo": "corporate-tv/corporate-tv-0025.jpg", "caption": "make it better",
     "see_also": "the copy-paste tier"},
    {"title": "D tier: copy-paste",
     "heading": "Viral mega prompts \u00b7 \u201cact as a world-class expert\u201d \u00b7 50 rules in one message",
     "body": ["That 400-word prompt from someone's thread was written for their problem, not yours.",
              "And calling it a world-class expert changes less than you'd think. What it really needs is your situation.",
              [("Borrow the idea.", INK), ("Not the whole prompt.", BLUE)]],
     "photo": "corporate-tv/corporate-tv-0021.jpg", "caption": "act as a world-class expert",
     "see_also": "the tier that depends on you"},
    {"title": "C tier: depends how you use it",
     "heading": "Asking for 10 options \u00b7 one endless chat \u00b7 \u201cbe concise\u201d",
     "body": ["Ten options can help you think, or hand you ten average ideas to pick from.",
              "One long chat keeps the context, until it starts mixing in details from an hour ago.",
              [("New topic?", INK), ("Start a fresh chat.", BLUE)]],
     "photo": "corporate-tv/corporate-tv-0015.jpg", "caption": "pick one of ten",
     "see_also": "the tier where it clicks"},
    {"title": "B tier: solid",
     "hatnote": [("This article is about the tier. For the app, see ", INK), ("Iro (app)", BLUE), (".", INK)],
     "heading": "Giving context \u00b7 saying who it's for \u00b7 practicing on purpose",
     "img_h": 300,
     "body": ["Who's reading it, what they already know, how long it should be. Three sentences of context change the whole answer.",
              "People who prompt well didn't get there by accident. They practiced, a few minutes at a time.",
              [("Context is the cheat code.", BLUE)]],
     "photo": "corporate-tv/corporate-tv-0005.jpg", "caption": "she already knows the context",
     "card": app_card(os.path.join(HERE, "assets/iro-4.0-app-icon-d1-bold-violet.png"), "Iro AI", "learn AI in 5 min a day")},
    {"title": "A tier: great",
     "heading": "Showing one example \u00b7 \u201cask me 3 questions first\u201d \u00b7 a second round",
     "body": ["Paste one example of what good looks like and it copies the style. Tell it to ask you questions before it starts and it stops guessing.",
              "Then push back: shorter, less formal, what did you leave out?",
              [("It's a draft,", INK), ("not a vending machine.", BLUE)]],
     "photo": "corporate-tv/corporate-tv-0012.jpg", "caption": "round two",
     "see_also": "the top tier"},
    {"title": "S+ tier: the best way",
     "heading": "\u201cWhat's wrong with my plan?\u201d \u00b7 \u201cquiz me before the meeting\u201d \u00b7 thinking first",
     "body": ["The best users don't ask AI to do their thinking. They ask it to check their thinking.",
              "Write your own plan first, then ask it to find the holes. Prep for a meeting by letting it quiz you.",
              [("You stay the smart one.", INK), ("AI just makes you sharper.", BLUE)]],
     "photo": "corporate-tv/corporate-tv-0035.jpg", "caption": "closer"},
  ],
}
if __name__ == "__main__":
    render(DECK)
