# "How to become AI expert from zero (in 2027)": bar-for-bar Iro copy of @sideme.ai's
# "How to become programmer from zero (in 2027)" (6 slides: night-coding collage cover, then
# 5 app screens with a numbered step in a white TikTok-style box). For @tryiro TikTok.
# Iro 4.0 raw App Store captures only (iro-assets/iro-4.0/raw/en). Run from the repo root:
#   python3 iro-decks/2026-12-14-tryiro-ai-expert-from-zero/build.py
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
RAW = os.path.join(ROOT, 'iro-assets/iro-4.0/raw/en/')
LIB = os.path.join(ROOT, 'iro-assets/library/')
W, H = 1080, 1920
BOLD = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
EMOJI = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'

def font(px, path=BOLD): return ImageFont.truetype(path, px)

def save(im, n): im.convert('RGB').save(os.path.join(HERE, f'slide-{n:02d}.png'))

def cover_fit(path, w, h, fx=0.5, fy=0.5):
    """Crop to w:h around focus (fx, fy) and scale down to w x h (never up)."""
    im = Image.open(path).convert('RGB')
    r = w / h
    if im.width / im.height > r:
        cw, ch = round(im.height * r), im.height
    else:
        cw, ch = im.width, round(im.width / r)
    assert cw >= w and ch >= h, f'{path} would need upscaling'
    x = min(max(0, round(im.width * fx - cw / 2)), im.width - cw)
    y = min(max(0, round(im.height * fy - ch / 2)), im.height - ch)
    return im.crop((x, y, x + cw, y + ch)).resize((w, h), Image.LANCZOS)

# ---------- slide 1: 2x2 night-desk collage, plain white hook, violet "(in 2027)" ----------
cells = [  # (library file, focus x, focus y)
    ('coding/coding-0001.jpg', 0.5, 0.5),
    ('coding/coding-0013.jpg', 0.5, 0.55),
    ('coding/coding-0006.jpg', 0.45, 0.55),
    ('coding/coding-0020.jpg', 0.62, 0.5),
]
im = Image.new('RGB', (W, H))
for i, (f, fx, fy) in enumerate(cells):
    im.paste(cover_fit(LIB + f, W // 2, H // 2, fx, fy), ((i % 2) * W // 2, (i // 2) * H // 2))
im = im.convert('RGBA')
dim = Image.new('RGBA', (W, H), (0, 0, 0, 70))
im.alpha_composite(dim)

def shadowed(base, xy, text, fnt, fill, glow, blur, anchor='ms'):
    layer = Image.new('RGBA', base.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).text(xy, text, font=fnt, fill=glow, anchor=anchor)
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(layer); base.alpha_composite(layer)
    ImageDraw.Draw(base).text(xy, text, font=fnt, fill=fill, anchor=anchor)

hf = font(70)
shadowed(im, (W / 2, 900), 'How to become AI expert', hf, (255, 255, 255), (0, 0, 0, 230), 7)
shadowed(im, (W / 2, 984), 'from zero', hf, (255, 255, 255), (0, 0, 0, 230), 7)
shadowed(im, (W / 2, 1150), '(in 2027)', font(72), (236, 178, 255), (150, 80, 240, 255), 14)
save(im, 1)

# ---------- slides 2-6: Iro 4.0 app screen, full bleed, step in a white rounded box ----------
def screen(file, top):
    """Raw capture scaled to 1080 wide (a downscale), 1920-tall window starting at `top` (scaled px)."""
    sc = Image.open(RAW + file).convert('RGB')
    sc = sc.resize((W, round(sc.height * W / sc.width)), Image.LANCZOS)
    if top < 0:   # push the screen down, filling the top with the app's own background colour
        pad = Image.new('RGB', (W, H), sc.getpixel((W // 2, 4)))
        pad.paste(sc.crop((0, 0, W, H + top)), (0, -top))
        return pad.convert('RGBA')
    return sc.crop((0, top, W, top + H)).convert('RGBA')

def box(base, lines, cy, px=72, emoji_line=None):
    """TikTok-style white text box(es), one per line, centred at cy, black text, soft shadow."""
    f = font(px); d = ImageDraw.Draw(base)
    lh = round(px * 1.28); pad_x, pad_y = 26, 12
    rows = list(lines) + ([emoji_line] if emoji_line else [])
    top = cy - len(rows) * lh / 2
    sh = Image.new('RGBA', base.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
    rects = []
    for i, t in enumerate(rows):
        if t is emoji_line and emoji_line:
            ew = emoji_line[1] * (px + 12) - 12
            w = ew
        else:
            w = d.textlength(t, font=f)
        x0 = W / 2 - w / 2 - pad_x; y0 = top + i * lh - pad_y / 2
        r = [x0, y0, W / 2 + w / 2 + pad_x, y0 + lh + pad_y / 2]
        rects.append(r); sd.rounded_rectangle([r[0], r[1] + 6, r[2], r[3] + 6], 14, fill=(0, 0, 0, 70))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
    d = ImageDraw.Draw(base)
    for r in rects: d.rounded_rectangle(r, 14, fill=(255, 255, 255))
    for i, t in enumerate(rows):
        r = rects[i]; cyl = (r[1] + r[3]) / 2
        if t is emoji_line and emoji_line:
            ch, n = emoji_line
            e = Image.new('RGBA', (160, 160), (0, 0, 0, 0))
            ImageDraw.Draw(e).text((0, 0), ch, font=ImageFont.truetype(EMOJI, 109), embedded_color=True)
            e = e.crop(e.getbbox()).resize((px, px), Image.LANCZOS)
            x = W / 2 - (n * (px + 12) - 12) / 2
            for k in range(n): base.alpha_composite(e, (round(x + k * (px + 12)), round(cyl - px / 2)))
        else:
            d.text((W / 2, cyl), t, font=f, fill=(0, 0, 0), anchor='mm')

def screen_with_slot(file, top, split, slot):
    """Full-bleed screen: scaled rows from `top` fill the slide edge to edge; at screen row `split`
    the rows part by `slot` px of the app's own background, where the step box sits.
    No empty band at the top, and the rest of the screen runs to the bottom of the slide."""
    sc = Image.open(RAW + file).convert('RGB')
    sc = sc.resize((W, round(sc.height * W / sc.width)), Image.LANCZOS)
    out = Image.new('RGB', (W, H), sc.getpixel((W // 2, 4)))
    above = split - top
    out.paste(sc.crop((0, top, W, split)), (0, 0))
    out.paste(sc.crop((0, split, W, split + H - above - slot)), (0, above + slot))
    return out.convert('RGBA'), above + slot / 2

steps = [  # (screen, first screen row shown, row where the box goes, box slot height, box lines)
    ('02-tool-mastery-paths.png', 150, 370, 130, ['1) Pick one AI tool']),
    ('03-practice-match-exercise.png', 260, 456, 130, ['2) Learn basics']),
    ('04-create-custom-path.png', 290, 650, 130, ['3) Build projects']),
    ('06-ask-iro-coach.png', 150, 340, 210, ['4) Understand your', 'mistakes']),
]
for n, (f, top, split, slot, lines) in enumerate(steps, start=2):
    im, cy = screen_with_slot(f, top, split, slot); box(im, lines, cy); save(im, n)

im = screen('01-learn-map.png', 170)
box(im, ['5) Practice everyday'], 850, emoji_line=('\U0001F525', 3))
save(im, 6)
