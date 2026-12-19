# @tryiro Sat Dec 19 2026: "xQc (vibe coder): Part 2" Wikipedia-article deck (1080x1440), sequel to the Dec 17
# "xQc (vibe coder)" wiki (89K views by Dec 19). Covers new ground only; rage prompting is a section; "zerg it" corrected
# to swarm x10 (what his viewers say). Iro hatnote + app card on slide 3. Dry wiki tone on purpose (part 1 comments called it "Claude slop").
# Facts come only from press reports (see credits.md); quotes are as reported. Real stream frames, chat cropped out.
# Run: python3 build.py  (reads assets/ here; writes slide-NN.png, slide-NN.jpg and deck.json)
import os, json, datetime
from PIL import Image, ImageDraw, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
A = lambda f: os.path.join(HERE, "assets", f)
W, H = 1080, 1440
L, R = 71, 1009
BX = 571                      # infobox left edge
SERIF = "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
SANS_B = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
SANS_I = "/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf"
INK = (32, 33, 34); GREY = (84, 89, 93); RULE = (162, 169, 177)
BLUE = (51, 102, 204); BOXBG = (248, 249, 250)
SUP = "sup"   # colour tag for a citation mark like [1]

def F(p, s): return ImageFont.truetype(p, s)

def fit(path, size, centering=(0.5, 0.5), crop=None):
    im = Image.open(path).convert("RGB")
    if crop: im = im.crop(crop)
    return ImageOps.fit(im, size, method=Image.LANCZOS, centering=centering)

def wrap(draw, text, font, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width or not cur: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def word_w(draw, w, col, font):
    if col == SUP: return draw.textlength(w, font=F(SANS, int(font.size * 0.62)))
    return draw.textlength(w, font=font)

def draw_words(draw, x, y, line, font):
    sp = draw.textlength(" ", font=font)
    for i, (w, col) in enumerate(line):
        if col == SUP:
            fs = F(SANS, int(font.size * 0.62))
            x -= sp  # citation hugs the word before it
            draw.text((x + 1, y - int(font.size * 0.42)), w, font=fs, fill=BLUE, anchor="ls")
            x += draw.textlength(w, font=fs) + sp
        else:
            draw.text((x, y), w, font=font, fill=col, anchor="ls")
            x += draw.textlength(w, font=font) + sp

def flow(draw, runs, font, y, width_at, LH):
    """Draw runs [(text, colour)] word-wrapped; width_at(y) gives the line width. Returns new y."""
    words = []
    for text, col in runs:
        if col == SUP: words.append((text, SUP)); continue
        for w in text.split(): words.append((w, col))
    sp = draw.textlength(" ", font=font)
    cur, curw = [], 0
    for w, col in words:
        ww = word_w(draw, w, col, font)
        add = ww if not cur or col == SUP else sp + ww
        if cur and col != SUP and curw + add > width_at(y):
            draw_words(draw, L, y, cur, font); y += LH; cur, curw = [(w, col)], ww
        else:
            cur.append((w, col)); curw += add
    if cur: draw_words(draw, L, y, cur, font); y += LH
    return y

def header(draw, title, size=74):
    ft = F(SERIF, size)
    lines = wrap(draw, title, ft, R - L)
    gap = int(size * 1.16)
    for i, ln in enumerate(lines):
        draw.text((L, 172 + i * gap), ln, font=ft, fill=INK, anchor="ls")
    y_rule = 199 + (len(lines) - 1) * gap
    draw.line([(L, y_rule), (R, y_rule)], fill=RULE, width=2)
    draw.text((L, y_rule + 38), "From the free encyclopedia of getting good at AI", font=F(SANS, 23), fill=GREY, anchor="ls")
    return y_rule + 38

def hatnote(draw, y, runs):
    fi = F(SANS_I, 25); x = L + 42
    for text, col in runs:
        draw.text((x, y), text, font=fi, fill=col, anchor="ls"); x += draw.textlength(text, font=fi)

def photo_box(img, draw, y0, head, photo, caption, img_h):
    fh = F(SANS_B, 28); fc = F(SANS, 21)
    top = y0 + 58
    capl = wrap(draw, caption, fc, R - BX - 30)
    bot = top + img_h + 22 + 28 * len(capl) + 10
    draw.rectangle([BX, y0, R, bot], fill=BOXBG, outline=RULE, width=2)
    draw.text(((BX + R) / 2, y0 + 30), head, font=fh, fill=INK, anchor="mm")
    img.paste(photo, (BX + 11, top))
    for i, ln in enumerate(capl):
        draw.text(((BX + R) / 2, top + img_h + 30 + 28 * i), ln, font=fc, fill=INK, anchor="mm")
    return bot

def section(spec, out):
    img = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(img)
    sub_y = header(d, spec["title"], spec.get("title_size", 74))
    top = sub_y + 36
    if spec.get("hatnote"):
        hatnote(d, sub_y + 46, spec["hatnote"]); top = sub_y + 76
    ih = spec.get("img_h", 400); iw = R - BX - 22
    photo = fit(spec["photo"], (iw, ih), spec.get("centering", (0.5, 0.5)), spec.get("crop"))
    box_b = photo_box(img, d, top, spec.get("box_head", "On stream"), photo, spec["caption"], ih)
    fh = F(SERIF, 43); y = top + 34
    for ln in wrap(d, spec["heading"], fh, 551 - L):
        d.text((L, y), ln, font=fh, fill=INK, anchor="ls"); y += 51
    d.line([(L, y - 30), (BX - 20, y - 30)], fill=RULE, width=2)
    y += 26
    fb = F(SANS, spec.get("body_size", 36)); LH = int(fb.size * 1.5)
    width_at = lambda yy: (548 - L) if yy - 36 < box_b + 18 else (R - L)
    for para in spec["body"]:
        runs = para if isinstance(para, list) else [(para, INK)]
        y = flow(d, runs, fb, y, width_at, LH) + 22
    y = max(y, box_b + 50)
    if spec.get("card"): y = spec["card"](img, d, y)
    if spec.get("refs"): y = refs(d, y + 30, spec["refs"])
    if spec.get("closing"):
        d.text((W // 2, min(y + 70, H - 60)), spec["closing"], font=F(SANS_I, 30), fill=GREY, anchor="ms")
    img.save(out)
    return y

def refs(d, y, items):
    d.text((L, y), "References", font=F(SERIF, 38), fill=INK, anchor="ls")
    d.line([(L, y + 16), (R, y + 16)], fill=RULE, width=2)
    fr = F(SANS, 26); y += 58
    for i, (outlet, what) in enumerate(items, 1):
        d.text((L, y), f"{i}.", font=fr, fill=INK, anchor="ls")
        d.text((L + 36, y), outlet, font=fr, fill=BLUE, anchor="ls")
        d.text((L + 36 + d.textlength(outlet + " ", font=fr), y), what, font=fr, fill=GREY, anchor="ls")
        y += 38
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

def cover(spec, out):
    img = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(img)
    sub_y = header(d, spec["title"], spec.get("title_size", 80))
    top = sub_y + 36
    if spec.get("hatnote"):
        hatnote(d, sub_y + 46, spec["hatnote"]); top = sub_y + 76
    iw, ih = R - BX - 22, 330
    fh = F(SANS_B, 30); fl = F(SANS_B, 22); fv = F(SANS, 22)
    d.rectangle([BX, top, R, top + 10], fill=BOXBG)  # placeholder, redrawn below
    y = top + 60
    rows = spec["rows"]
    # measure
    vx = BX + 170; vw = R - vx - 14
    row_lines = [wrap(d, v, fv, vw) for _, v in rows]
    box_b = top + 58 + ih + 52 + sum(30 * len(rl) + 18 for rl in row_lines) + 10
    d.rectangle([BX, top, R, box_b], fill=BOXBG, outline=RULE, width=2)
    d.text(((BX + R) / 2, top + 30), spec["box_head"], font=fh, fill=INK, anchor="mm")
    img.paste(fit(spec["photo"], (iw, ih), spec.get("centering", (0.5, 0.5))), (BX + 11, top + 58))
    d.text(((BX + R) / 2, top + 58 + ih + 28), spec["caption"], font=F(SANS, 21), fill=INK, anchor="mm")
    y = top + 58 + ih + 52
    for (k, _), rl in zip(rows, row_lines):
        d.line([(BX + 11, y - 2), (R - 11, y - 2)], fill=(222, 225, 228), width=1)
        d.text((BX + 16, y + 24), k, font=fl, fill=INK, anchor="ls")
        for j, ln in enumerate(rl):
            d.text((vx, y + 24 + 30 * j), ln, font=fv, fill=INK, anchor="ls")
        y += 30 * len(rl) + 18
    fb = F(SANS, 36); LH = 54
    yy = top + 40
    for para in spec["lead"]:
        yy = flow(d, para, fb, yy, lambda _y: 545 - L, LH) + 20
    img.save(out)

def render(DECK):
    outs = []
    cover(DECK["cover"], os.path.join(HERE, "slide-01.png")); outs.append("slide-01")
    for i, s in enumerate(DECK["sections"], start=2):
        section(s, os.path.join(HERE, f"slide-{i:02d}.png")); outs.append(f"slide-{i:02d}")
    for o in outs:
        Image.open(os.path.join(HERE, o + ".png")).convert("RGB").save(os.path.join(HERE, o + ".jpg"), quality=92)
    meta = {"title": DECK["cover"]["title"], "slides": [o + ".jpg" for o in outs], "size": [W, H],
            "rendered_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            "photos": DECK["photo_credits"]}
    json.dump(meta, open(os.path.join(HERE, "deck.json"), "w"), indent=2)
    print("rendered", outs)

C = lambda n: (f"[{n}]", SUP)

DECK = {
  "photo_credits": "Frames from xQc's Twitch VOD 2956082200 (Dec 12 stream), the Twitch clip 'how to roll frfr' (VOD 2957890644) and Dexerto's Dec 11 article image; chat cropped out. Iro 4.0 icon d1-bold-violet. See credits.md.",
  "cover": {
    "title": "xQc (vibe coder): Part 2",
    "title_size": 80,
    "hatnote": [("For swarming, the $8K bill and the mocap suit, see ", INK), ("Part 1", BLUE), (".", INK)],
    "box_head": "xQc",
    "photo": A("img-dexerto.jpg"), "centering": (0.55, 0.4),
    "caption": "in his own Roblox game",
    "rows": [("Known for", "rage prompting, slop prompts"),
             ("Team", "Claude, Codex, Astra"),
             ("Most agents", "53 at once"),
             ("Clip views", "12M+ on X"),
             ("Code written", "still zero lines")],
    "lead": [[("xQc is a streamer who builds video games by talking to AI agents.", INK), C(2)],
             [("Part 1 covered how he builds. This part covers how he manages the agents, and how much it costs.", INK)]],
  },
  "sections": [
    {"title": "Glossary (corrected)",
     "heading": "Words his viewers made sure we got right",
     "photo": A("img-face-voice.jpg"), "img_h": 330, "centering": (0.5, 0.35), "caption": "on stream, Dec 12",
     "body": [[("Zerg it:", BLUE), ("swarm, times ten. Not the same thing as swarm.", INK)],
              [("Megacook:", BLUE), ("give me your best possible work.", INK), C(1)],
              [("Do the git thing:", BLUE), ("version control. He had never heard of Git.", INK), C(1)]]},
    {"title": "Rage prompting",
     "hatnote": [("For prompting without yelling, see ", INK), ("Iro (app)", BLUE), (".", INK)],
     "heading": "Scolding the AI like a slacking employee",
     "photo": A("img-face-hero.jpg"), "img_h": 262, "crop": (150, 0, 900, 600), "centering": (0.5, 0.25), "caption": "on stream, December 2026",
     "body": [[("Reported lines: “get fired”, “repopulate the sweatshop” and “don't speak when I'm speaking”.", INK), C(1)],
              [("Also: “Everybody back to work before I get really mad.”", INK), C(3)]],
     "card": app_card(A("iro-4.0-app-icon-d1-bold-violet.png"), "Iro AI", "Learn AI Skills")},
    {"title": "Management style",
     "heading": "Clear roles · fast promotions",
     "photo": A("img-livewall.jpg"), "img_h": 300, "caption": "the main squad at work",
     "body": [[("“My job is to write slop prompt. Do your job. I'll do my job.”", INK), C(2)],
              [("“Stop thinking and start doing, man.”", INK), C(2)],
              [("On OpenAI's Astra model: “Astra has now been promoted and hired into the main squad.” Then: “The Avengers are now assembled.”", INK), C(2)]]},
    {"title": "Game design",
     "heading": "Making it fun",
     "photo": A("img-roll-stand.jpg"), "img_h": 330, "centering": (0.5, 0.0), "caption": "on stream, December 2026",
     "body": [[("His design rule: “If the mechanics are fun, people won't care.”", INK), C(4)],
              [("One monster request, in full: “zebra mutant centaur doublehorned flying bat evolution”.", INK), C(2)],
              [("His goal: “I will make and finish and publish a game that will be good.”", INK), C(4)]]},
    {"title": "Budget",
     "heading": "Spend first, ask never",
     "photo": A("vod-060955-aiusage-x3.png"), "img_h": 300, "centering": (0.5, 0.5), "caption": "usage panel shown on his stream",
     "body": [[("“If it's expensive, so be it. I'm rich. Spawn the swarms until they break.”", INK), C(3)],
              [("Dec 12: “Just got done evaporating the rest of my tokens, tomorrow we're taking a leap forward.”", INK), C(4)],
              [("OpenAI's Codex lead sent him a guide to running 128 agents at once: “This will destroy your usage.”", INK), C(4)]]},
    {"title": "Legacy",
     "heading": "The generational prompter",
     "photo": A("img-roll-mid.jpg"), "img_h": 300, "centering": (0.5, 0.45), "caption": "on stream, December 2026",
     "body": [[("His “generational prompter” clip passed 12 million views on X.", INK), C(4)],
              [("AI engineers joined his stream to coach him.", INK), C(4)],
              [("Decrypt's headline: prompt engineering is “officially dead”.", INK), C(2)]],
     "refs": [("MindStudio,", "Dec 15"), ("Decrypt,", "Dec 15"), ("TechFlow,", "Dec 15"), ("Net Influencer,", "Dec 16")],
     "closing": "lmk what you think in the comments"},
  ],
}

if __name__ == "__main__":
    render(DECK)
