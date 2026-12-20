# @tryiro Sun Dec 20: "xQc is making a Severance horror game with AI" as game patch notes.
# Dark Steam-style patch-notes look, 1080x1440, one change per slide over a real frame from his stream.
# Frames: his Dec 16 "2027 goty" Twitch clip (flooded office, settings panel) + Dec 12 webcam frames (from the Dec 19 dictionary deck).
# Run: python3 build.py   (writes slide-01.png ... into the deck folder)
import os
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
W, H = 1080, 1440; M = 80; CW = 920
def F(name, size): return ImageFont.truetype(f'{HERE}/fonts/{name}.otf', size)
BG1, BG2 = (23, 26, 33), (27, 40, 56)
TXT, SUB, MUTED, ACC = (255, 255, 255), (199, 213, 224), (143, 152, 160), (102, 192, 244)
TAGS = {'PATCH NOTES': (102, 192, 244), 'NEW': (91, 163, 43), 'CHANGED': (64, 130, 210), 'REMOVED': (196, 62, 62),
        'KNOWN ISSUE': (229, 165, 10), 'FEATURE': (142, 92, 214), 'DEV NOTE': (110, 120, 134)}

def canvas():
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=tuple(int(BG1[i] + (BG2[i] - BG1[i]) * t) for i in range(3)))
    return im

def wrap(d, text, f, maxw):
    out = []
    for para in text.split('\n'):
        cur = ''
        for w in para.split():
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) <= maxw or not cur: cur = t
            else: out.append(cur); cur = w
        out.append(cur)
    return out

def text(im, x, y, s, f, fill, maxw=CW, lh=1.25):
    d = ImageDraw.Draw(im); lines = wrap(d, s, f, maxw); size = f.size
    for i, ln in enumerate(lines): d.text((x, y + i * size * lh), ln, font=f, fill=fill)
    return y + len(lines) * size * lh

def header(im, label='xQc · HANK · patch notes'):
    av = ImageOps.fit(Image.open(f'{HERE}/img-face-avatar.jpg').convert('RGB'), (60, 60))
    m = Image.new('L', (240, 240), 0); ImageDraw.Draw(m).ellipse((0, 0, 239, 239), fill=255)
    im.paste(av, (M, 100), m.resize((60, 60), Image.LANCZOS))
    ImageDraw.Draw(im).text((M + 78, 130), label, font=F('Inter-Medium', 30), fill=MUTED, anchor='lm')

def tag(im, y, name):
    d = ImageDraw.Draw(im); f = F('Inter-Bold', 26); tw = d.textlength(name, font=f)
    d.rounded_rectangle((M, y, M + tw + 40, y + 50), 10, fill=TAGS[name])
    d.text((M + 20, y + 25), name, font=f, fill='white', anchor='lm'); return y + 50

def photo(im, name, y, h, crop=None, pos=(0.5, 0.5), w=CW):
    src = Image.open(f'{HERE}/{name}').convert('RGB')
    if crop: src = src.crop(crop)
    p = ImageOps.fit(src, (w, h), Image.LANCZOS, centering=pos)
    m = Image.new('L', (w * 3, h * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 3 - 1, h * 3 - 1), 66, fill=255)
    im.paste(p, (M, int(y)), m.resize((w, h), Image.LANCZOS))
    ImageDraw.Draw(im).rounded_rectangle((M, int(y), M + w - 1, int(y) + h - 1), 22, outline=(60, 72, 86), width=2)
    return y + h

def bullets(im, y, items, size=36):
    f = F('Inter-Regular', size); d = ImageDraw.Draw(im)
    for it in items:
        d.text((M, y), '•', font=f, fill=ACC)
        y = text(im, M + 38, y, it, f, SUB, maxw=CW - 38, lh=1.3) + 14
    return y

def quote(im, y, q, who='xQc on stream', size=42):
    f = F('InterDisplay-SemiBoldItalic', size); d = ImageDraw.Draw(im)
    lines = wrap(d, q, f, CW - 40); hh = len(lines) * size * 1.25
    d.rounded_rectangle((M, y, M + 6, y + hh + 44), 3, fill=ACC)
    for i, ln in enumerate(lines): d.text((M + 34, y + i * size * 1.25), ln, font=f, fill=TXT)
    d.text((M + 34, y + hh + 8), who, font=F('Inter-Medium', 26), fill=MUTED)
    return y + hh + 50

def slide(tagname, title, img, img_h=470, items=(), q=None, who='xQc on stream', crop=None, pos=(0.5, 0.5), title_size=60, cta=None):
    im = canvas(); header(im)
    y = tag(im, 200, tagname) + 26
    y = text(im, M, y, title, F('InterDisplay-Bold', title_size), TXT, lh=1.12) + 30
    y = photo(im, img, y, img_h, crop, pos) + 36
    if items: y = bullets(im, y, items)
    if q: y = quote(im, y + 6, q, who)
    if cta: y = text(im, M, y + 10, cta, F('InterDisplay-Bold', 46), ACC, lh=1.15)
    assert y < H - 90, (title, y)
    return im

def cover():
    im = canvas(); header(im)
    y = tag(im, 200, 'PATCH NOTES') + 30
    y = text(im, M, y, 'xQc is making a Severance horror game with AI', F('InterDisplay-ExtraBold', 76), TXT, lh=1.08) + 26
    y = text(im, M, y, 'zero lines of code. here are the patch notes', F('Inter-Regular', 40), SUB) + 40
    y = photo(im, 'kitchenette.png', y, 680, pos=(0.35, 0.5)) + 18
    ImageDraw.Draw(im).text((M, y), 'his game, live on his Twitch stream', font=F('Inter-Regular', 26), fill=MUTED)
    return im

def iro():
    im = canvas(); header(im)
    y = tag(im, 200, 'KNOWN ISSUE') + 26
    y = text(im, M, y, "You don't have 2.5 million tokens", F('InterDisplay-Bold', 60), TXT, lh=1.12) + 22
    y = text(im, M, y, 'workaround: get good at prompting in 5 minutes a day, so every token counts', F('Inter-Regular', 36), SUB, lh=1.3) + 40
    # phone screen (Iro 4.0 practice match) on the left, app card on the right
    ph = Image.open(f'{HERE}/iro-match.png').convert('RGB'); ph = ph.crop((0, 180, ph.width, 180 + int(ph.width * 1.45)))
    pw, phh = 400, 580; ph = ph.resize((pw, phh), Image.LANCZOS)
    m = Image.new('L', (pw * 3, phh * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, pw * 3 - 1, phh * 3 - 1), 120, fill=255)
    im.paste(ph, (M, int(y)), m.resize((pw, phh), Image.LANCZOS))
    d = ImageDraw.Draw(im); cx, cy = M + pw + 40, int(y) + 190; cw = CW - pw - 40
    d.rounded_rectangle((cx, cy, cx + cw, cy + 200), 26, fill=(36, 48, 64), outline=(60, 72, 86), width=2)
    ic = Image.open(f'{HERE}/icon.png').convert('RGBA').resize((120, 120), Image.LANCZOS)
    mk = Image.new('L', (480, 480), 0); ImageDraw.Draw(mk).rounded_rectangle((0, 0, 479, 479), 108, fill=255)
    ic.putalpha(mk.resize((120, 120), Image.LANCZOS)); im.paste(ic, (cx + 24, cy + 40), ic)
    d.text((cx + 166, cy + 52), 'Iro AI', font=F('Inter-SemiBold', 36), fill=TXT)
    d.text((cx + 166, cy + 98), 'Learn AI Skills', font=F('Inter-Regular', 28), fill=MUTED)
    d.rounded_rectangle((cx + 166, cy + 140, cx + 276, cy + 182), 21, fill=ACC)
    d.text((cx + 221, cy + 161), 'GET', font=F('Inter-Bold', 24), fill=(23, 26, 33), anchor='mm')
    return im

S = [
 cover(),
 slide('NEW', 'A 1:1 Severance-style office', 'clock.png', 540,
       ['a West Wing, a Kitchenette, a clock on the wall', 'Mr. Hank, typing away at his desk'],
       q="The carpet's good.", pos=(0.5, 0.45)),
 iro(),
 slide('NEW', 'The office floods', 'flood-settings.png', 590,
       ['water depth, fill rate and a door that drains it, all on a settings panel', 'a flashlight for when the lights go out'],
       crop=(12, 0, 1325, 907)),
 slide('CHANGED', 'Lighting', 'doors.png', 560,
       ['every room can fade out and back in', 'neon buzz now has its own slider'],
       q='Second light should be in permanent flicker', crop=(0, 0, 525, 538), pos=(0.5, 0.5)),
 slide('FEATURE', 'AI hallucinations, kept on purpose', 'flood-ceiling.png', 680,
       q="This is why AI hallucinations aren't always bad, you can embrace them"),
 slide('REMOVED', 'Token warnings', 'img-face-hero.jpg', 560,
       ['his agent kept warning him about how much he was spending'],
       q="Stop pocket watching my tokens. I didn't hire you to be my accountant.", pos=(0.5, 0.35)),
 slide('DEV NOTE', 'Next patch: game of the year', 'img-face-voice.jpg', 520,
       ['8 hours polishing it off stream, then he showed it to his dad', 'his Dec 19 stream title: "BUILDING GOTY"'],
       cta='what should the next patch add?', pos=(0.5, 0.35)),
]
for i, im in enumerate(S, 1): im.save(f'{OUT}/slide-{i:02d}.png')
print('rendered', len(S))
