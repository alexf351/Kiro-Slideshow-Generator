"""Build 'ChatGPT annoyances and the one-line fix for each' for @alexlearns.ai (7 slides, 1080x1920 JPEG).

Run: python3 build/build.py  (from anywhere)
New test, Sat Dec 19, 2026: name the daily annoyance first (Volume: 4 accounts at about 13x;
a lead, not proof). Cover hook is the annoyance itself. Each slide: the annoyance, a short
example of it in a chat, then the fix typed into a chat box. Iro AI is the fix on slide 3
(mid-deck), for "you don't know what to type in the first place", styled like the other fixes.
Dark chat look so it stands apart from the gold decks. Example replies are written by us to
show the problem; they are not quotes of real ChatGPT answers.
Icons: ChatGPT icon reused from earlier alexlearns decks (App Store capture); Iro 4.0 icon
(d1-bold-violet); no Iro screenshot (no room under the chat example).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DECK = Path(__file__).resolve().parent.parent
REPO = DECK.parent.parent
CAP = DECK / "capture"
FONTS = Path("/usr/share/fonts/opentype/inter")
W, H = 1080, 1920
BG = (23, 23, 23)
BUBBLE = (47, 47, 47)
WHITE = (245, 245, 245)
GREY = (160, 160, 160)
DIM = (110, 110, 110)
GREEN = (52, 199, 123)
RED = (255, 99, 92)
LEFT, RIGHT = 80, 940

ITEMS = [
    dict(annoy="when it writes 10 paragraphs for a yes or no question",
         you="should I reply to this email tonight?",
         bot="Great question! There are several factors to consider. First, think about the tone of the email and the expectations of the sender. Second, consider your own work-life balance and",
         fix="Answer in one sentence first. Only add more if I ask.",
         tip="put it in your custom instructions so you never type it again"),
    dict(annoy="when you don't even know what to type in the first place",
         you="umm... make this better?",
         bot="Sure! Here's an improved version with a more professional tone, clearer structure and stronger",
         iro=True,
         tip="learn it in 5 minutes a day, so you stop guessing"),
    dict(annoy="when it agrees with everything you say",
         you="here's my plan to quit and start a business",
         bot="What a brilliant plan! This is a great idea and you're clearly ready to",
         fix="Before you agree, tell me the 3 weakest parts of this.",
         tip="you get the problems first, then you decide"),
    dict(annoy="when it makes stuff up and sounds 100% sure",
         you="what does that law say exactly?",
         bot="Yes, that law changed in 2023. Here is the exact wording of the new rule:",
         fix="If you're not sure, say so. Give me a source for every fact.",
         tip="then open the sources before you trust it"),
    dict(annoy="when everything it writes sounds like a robot",
         you="write a quick message to my team",
         bot="I hope this message finds you well! I wanted to reach out and touch base regarding",
         fix="Write it like a quick text to a coworker. No greetings, no fluff.",
         tip="or paste one of your own messages and say \"match this tone\""),
]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.otf"), size)


def rounded(im, radius):
    sc = 3
    w, h = im.size
    mask = Image.new("L", (w * sc, h * sc), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w * sc - 1, h * sc - 1), radius=radius * sc, fill=255)
    im = im.convert("RGBA")
    im.putalpha(mask.resize((w, h), Image.LANCZOS))
    return im


def icon(name, size):
    src = Image.open(CAP / f"icon-{name}.png").convert("RGBA")
    edge = src.getpixel((src.width // 2, max(2, src.height // 40)))
    flat = Image.new("RGBA", src.size, edge[:3] + (255,))
    flat.alpha_composite(src)
    im = flat.convert("RGB")
    if "iro" not in name:
        s = im.width
        d = int(s * 0.05)
        im = im.crop((d, d, s - d, s - d))
    im = im.resize((size, size), Image.LANCZOS)
    return rounded(im, int(size * 0.225))


def wrap(d, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def canvas():
    return Image.new("RGBA", (W, H), BG + (255,))


def save(c, n):
    out = DECK / f"slide-{n:02d}.jpg"
    c.convert("RGB").save(out, "JPEG", quality=92)
    print("wrote", out.name)


def chat(c, top, you, bot, bot_lines_max=4, fade=True, size=40):
    """User bubble on the right, ChatGPT reply on the left. Returns the bottom y."""
    d = ImageDraw.Draw(c)
    fu = font("Inter-Regular", size)
    lines = wrap(d, you, fu, 560)
    lh = int(size * 1.35)
    bw = max(d.textlength(t, font=fu) for t in lines) + 64
    bh = len(lines) * lh + 40
    x1 = RIGHT
    d.rounded_rectangle((x1 - bw, top, x1, top + bh), radius=40, fill=BUBBLE)
    y = top + 20
    for ln in lines:
        d.text((x1 - bw + 32, y), ln, font=fu, fill=WHITE)
        y += lh
    y = top + bh + 40
    av = 64
    c.alpha_composite(icon("chatgpt", av), (LEFT, y))
    fb = font("Inter-Regular", size)
    blines = wrap(d, bot, fb, RIGHT - (LEFT + av + 28))[:bot_lines_max]
    yy = y + 6
    tx = LEFT + av + 28
    for i, ln in enumerate(blines):
        col = WHITE
        if fade and i >= len(blines) - 2:
            k = 0.55 if i == len(blines) - 2 else 0.25
            col = tuple(int(BG[j] + (WHITE[j] - BG[j]) * k) for j in range(3))
        d.text((tx, yy), ln, font=fb, fill=col)
        yy += lh
    return yy


def input_box(c, top, text):
    d = ImageDraw.Draw(c)
    f = font("Inter-Medium", 44)
    lines = wrap(d, text, f, RIGHT - LEFT - 160)
    lh = 60
    h = len(lines) * lh + 60
    d.rounded_rectangle((LEFT, top, RIGHT, top + h), radius=48, fill=BUBBLE, outline=(70, 70, 70), width=2)
    y = top + 30
    for ln in lines:
        d.text((LEFT + 40, y), ln, font=f, fill=WHITE)
        y += lh
    # send button
    r = 36
    cx, cy = RIGHT - 30 - r, top + h - 30 - r + 6
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=WHITE)
    d.line((cx, cy + 16, cx, cy - 16), fill=BG, width=7)
    d.line((cx - 14, cy - 2, cx, cy - 16), fill=BG, width=7)
    d.line((cx + 14, cy - 2, cx, cy - 16), fill=BG, width=7)
    return top + h


def label(d, x, y, text, color):
    d.text((x, y), text, font=font("InterDisplay-Bold", 38), fill=color)


def cover():
    c = canvas()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 96)
    y = 300
    for ln in wrap(d, "when ChatGPT writes 10 paragraphs to answer a yes or no question", f, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=f, fill=WHITE)
        y += 106
    d.text((LEFT, y + 18), "(and the one-line fix for each annoying thing it does)",
           font=font("InterDisplay-Medium", 40), fill=GREY)
    long_reply = ("Great question! Whether you can wear jeans to a wedding depends on several "
                  "important factors. 1. The dress code: if the invitation says black tie, "
                  "formal or cocktail, jeans are usually not appropriate. 2. The venue: a barn "
                  "or beach wedding may feel more relaxed, while a church or hotel ballroom "
                  "often calls for something dressier. 3. The couple: some couples love a "
                  "casual vibe, while others have a clear vision for how guests should look. "
                  "4. Regional and cultural norms can also play a role, since expectations "
                  "differ from place to place. 5. The time of day")
    chat(c, y + 120, "can I wear jeans to a wedding?", long_reply, bot_lines_max=11, size=38)
    return c


def item_slide(n, total, it):
    c = canvas()
    d = ImageDraw.Draw(c)
    pill = f"{n:02d} / {total:02d}"
    fp = font("InterDisplay-SemiBold", 34)
    tw = d.textlength(pill, font=fp)
    d.rounded_rectangle((LEFT, 300, LEFT + tw + 48, 358), radius=29, outline=(90, 90, 90), width=3)
    d.text((LEFT + 24, 308), pill, font=fp, fill=GREY)
    f = font("InterDisplay-Black", 76)
    y = 390
    for ln in wrap(d, it["annoy"], f, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=f, fill=WHITE)
        y += 86
    y = chat(c, y + 40, it["you"], it["bot"], bot_lines_max=3, size=36)
    y += 50
    label(d, LEFT, y, "THE FIX", GREEN)
    y += 64
    if it.get("iro"):
        ic = 150
        c.alpha_composite(icon("iro-4.0-d1-bold-violet", ic), (LEFT, y))
        d.text((LEFT + ic + 36, y + 14), "Iro AI", font=font("InterDisplay-Black", 72), fill=WHITE)
        d.text((LEFT + ic + 36, y + 100), "learn how to talk to AI", font=font("InterDisplay-Medium", 38),
               fill=GREY)
        y += ic + 36
        ft = font("InterDisplay-Medium", 42)
        for ln in wrap(d, "5-minute lessons you play like a game, so you stop guessing what to type",
                       ft, RIGHT - LEFT):
            d.text((LEFT, y), ln, font=ft, fill=WHITE)
            y += 56
    else:
        y = input_box(c, y, it["fix"])
        y += 30
        ft = font("InterDisplay-Medium", 38)
        for ln in wrap(d, it["tip"], ft, RIGHT - LEFT):
            d.text((LEFT, y), ln, font=ft, fill=GREY)
            y += 50
    assert y <= 1475, (n, y)
    return c


def outro():
    c = canvas()
    d = ImageDraw.Draw(c)
    f = font("InterDisplay-Black", 104)
    y = 420
    for ln in wrap(d, "which one annoys you the most?", f, RIGHT - LEFT):
        d.text((LEFT, y), ln, font=f, fill=WHITE)
        y += 116
    d.text((LEFT, y + 30), "lmk what you think in the comments", font=font("InterDisplay-Medium", 48), fill=GREY)
    y += 150
    fl = font("InterDisplay-SemiBold", 40)
    names = ["the 10-paragraph answer", "not knowing what to type", "the yes-man",
             "the confident make-up", "the robot voice"]
    for i, nm in enumerate(names, 1):
        d.rounded_rectangle((LEFT, y, LEFT + 70, y + 70), radius=35, fill=BUBBLE)
        d.text((LEFT + 35, y + 35), str(i), font=fl, fill=WHITE, anchor="mm")
        d.text((LEFT + 100, y + 35), nm, font=fl, fill=WHITE, anchor="lm")
        y += 96
    assert y <= 1475, y
    return c


if __name__ == "__main__":
    save(cover(), 1)
    for i, it in enumerate(ITEMS, 1):
        save(item_slide(i, len(ITEMS), it), i + 1)
    save(outro(), len(ITEMS) + 2)
