# "Apps you need to download for work" pt 2: Iro 4.0 remake for @tryiro TikTok.
# Original: @apps_you_must_try (That Girl app spotlight, 7 slides). Our pre-4.0 copy: iro-decks/2026-11-23-tryiro-apps-you-need-export.
# 4.0 assets only: official mascot stills (Notion "Iro 4.0 - Brand & Marketing Asset Library"), d1-bold-violet icon, iro-assets/iro-4.0 raw screens.
# Usage: python3 build.py <out dir>
import sys, os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter

A = os.path.dirname(os.path.abspath(__file__)) + '/assets/'
M = A + 'mascot/'
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
W, H = 1080, 1920
SERIF_B = '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'
SERIF = '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'
INK = (52, 26, 112)        # deep violet titles
VIOLET = (137, 84, 217)    # Royal Violet (icon)
SOFT = (196, 176, 246)     # sparkles
GRAY = (58, 52, 72)

def f(path, px): return ImageFont.truetype(path, px)

def rr_mask(size, r, k=4):
    big = Image.new('L', (size[0] * k, size[1] * k), 0)
    ImageDraw.Draw(big).rounded_rectangle([0, 0, size[0] * k - 1, size[1] * k - 1], r * k, fill=255)
    return big.resize(size, Image.LANCZOS)

def sparkle(d, cx, cy, r, fill):
    k = r * 0.28
    d.polygon([(cx, cy - r), (cx + k, cy - k), (cx + r, cy), (cx + k, cy + k),
               (cx, cy + r), (cx - k, cy + k), (cx - r, cy), (cx - k, cy - k)], fill=fill)

def background(seed):
    # lavender top fading to warm white, soft violet glow, scattered sparkles
    top, bot = (236, 226, 255), (255, 250, 245)
    g = Image.new('RGB', (1, H))
    for y in range(H):
        t = y / (H - 1)
        g.putpixel((0, y), tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    im = g.resize((W, H)).convert('RGBA')
    glow = Image.new('RGBA', (W, H), (200, 175, 255, 0))   # colour under alpha 0 too, so the blur leaves no grey haze
    gd = ImageDraw.Draw(glow)
    gd.ellipse([140, 760, 940, 1560], fill=(200, 175, 255, 70))
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    im.alpha_composite(glow)
    d = ImageDraw.Draw(im)
    rnd = random.Random(seed)
    spots = [(120, 210), (930, 260), (70, 1010), (1000, 820), (980, 1640), (90, 1720), (540, 150), (860, 1780)]
    for (x, y) in spots:
        sparkle(d, x + rnd.randint(-25, 25), y + rnd.randint(-25, 25), rnd.choice([14, 18, 24]), SOFT)
    for _ in range(26):
        x, y = rnd.randint(30, W - 30), rnd.randint(30, H - 30)
        r = rnd.choice([3, 4, 5])
        d.ellipse([x - r, y - r, x + r, y + r], fill=(214, 200, 250))
    return im

def mascot(name, height):
    im = Image.open(M + name).convert('RGBA')
    im = im.crop(im.split()[3].getbbox())
    s = min(1.0, height / im.height)          # never upscale
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)

def shadow(base, cx, by, w):
    sh = Image.new('RGBA', (W, H), (70, 40, 140, 0))
    ImageDraw.Draw(sh).ellipse([cx - w / 2, by - 16, cx + w / 2, by + 16], fill=(70, 40, 140, 60))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))

def place(base, img, cx, by, shad=True):
    if shad: shadow(base, cx, by - 6, img.width * 0.7)
    base.alpha_composite(img, (round(cx - img.width / 2), round(by - img.height)))

def text_c(d, cx, base, s, font, fill):
    d.text((cx, base), s, font=font, fill=fill, anchor='ms')

def save(im, n):
    im.convert('RGB').save(f'{OUT}/slide-{n:02d}.png')

# ---------- phone mockup ----------
PW = 540; BZ = 20; SW = PW - 2 * BZ; SH = round(SW * 2.1674); PH = SH + 2 * BZ

def phone(screen_file):
    sc = Image.open(A + screen_file).convert('RGB')
    sc = sc.resize((SW, round(sc.height * SW / sc.width)), Image.LANCZOS)
    screen = Image.new('RGB', (SW, SH), sc.getpixel((SW // 2, sc.height - 3)))
    screen.paste(sc.crop((0, 0, SW, min(SH, sc.height))), (0, 0))
    sd = ImageDraw.Draw(screen)
    sd.rounded_rectangle([SW / 2 - 58, 15, SW / 2 + 58, 49], 17, fill=(0, 0, 0))
    sd.rounded_rectangle([SW / 2 - 88, SH - 20, SW / 2 + 88, SH - 13], 4, fill=(40, 40, 40))
    ph = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    frame = Image.new('RGBA', (PW, PH), (171, 150, 214, 255))     # lavender titanium
    fd = ImageDraw.Draw(frame)
    fd.rounded_rectangle([3, 3, PW - 4, PH - 4], 80, outline=(208, 194, 240, 255), width=2)
    fd.rounded_rectangle([6, 6, PW - 7, PH - 7], 77, fill=(12, 10, 18, 255))
    ph.paste(frame, (0, 0), rr_mask((PW, PH), 84))
    screen = screen.convert('RGBA'); screen.putalpha(rr_mask((SW, SH), 64))
    ph.alpha_composite(screen, (BZ, BZ))
    return ph

PY = 470   # phone top

def feature(n, title, screen_file, pose, side, pose_h, seed):
    im = background(seed); d = ImageDraw.Draw(im)
    text_c(d, W / 2, 405, title, f(SERIF_B, 66), INK)
    ph = phone(screen_file); px = round((W - PW) / 2)
    sh = Image.new('RGBA', (W, H), (60, 30, 120, 0))
    ImageDraw.Draw(sh).rounded_rectangle([px, PY + 16, px + PW, PY + 16 + PH], 84, fill=(60, 30, 120, 70))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)))
    im.alpha_composite(ph, (px, PY))
    m = mascot(pose, pose_h)
    if side == 'left':      # leaning on the phone's left edge, above the caption area
        im.alpha_composite(m, (78, 1330 - m.height))
    else:                   # perched by the phone's upper right, above TikTok's buttons
        im.alpha_composite(m, (W - 140 - m.width, 860 - m.height))
    save(im, n)

# ---------- slide 1: cover, the six rank penguins ----------
im = background(1); d = ImageDraw.Draw(im)
tf = f(SERIF_B, 80)
text_c(d, W / 2, 560, 'Apps you need to', tf, INK)
text_c(d, W / 2, 648, 'download for work', tf, INK)
ranks = ['bronze-rest.png', 'silver-rest.png', 'gold-rest.png', 'platinum-rest.png', 'diamond-rest.png', 'iridescent-rest.png']
# a rank pyramid: bronze, silver, gold on the bottom, platinum and diamond above, iridescent on top
rows = [
    [('iridescent-rest.png', 520, 1030)],
    [('platinum-rest.png', 370, 1190), ('diamond-rest.png', 670, 1190)],
    [('bronze-rest.png', 220, 1350), ('silver-rest.png', 520, 1350), ('gold-rest.png', 820, 1350)],
]
for row in rows:
    for name, cx, by in row:
        place(im, mascot(name, 290), cx, by)
d = ImageDraw.Draw(im)
d.text((925, 1460), 'pt 2', font=f(SERIF_B, 70), fill=INK, anchor='rs')
save(im, 1)

# ---------- slide 2: it's called ----------
im = background(2)
IC = 290; cx, cy = W / 2, 640
ic = Image.open(A + 'iro-4.0-app-icon-d1-bold-violet.png').convert('RGBA').resize((IC, IC), Image.LANCZOS)
ic.putalpha(rr_mask((IC, IC), 66))
icsh = Image.new('RGBA', (W, H), (60, 30, 120, 0))
ImageDraw.Draw(icsh).rounded_rectangle([cx - IC / 2, cy - IC / 2 + 18, cx + IC / 2, cy + IC / 2 + 18], 66, fill=(60, 30, 120, 80))
im.alpha_composite(icsh.filter(ImageFilter.GaussianBlur(20)))
im.alpha_composite(ic, (round(cx - IC / 2), round(cy - IC / 2)))
d = ImageDraw.Draw(im)
B = cy + IC / 2
text_c(d, cx, B + 108, 'It’s called:', f(SERIF, 54), GRAY)
text_c(d, cx, B + 185, 'Iro AI - Learn AI Skills', f(SERIF_B, 70), INK)
wave = mascot('bronze-wave.png', 330)
place(im, wave, 760, 1400)
d = ImageDraw.Draw(im)
d.text((84, 1440), '*5 minutes a day btw*', font=f(SERIF_B, 42), fill=VIOLET, anchor='ls')
save(im, 2)

# ---------- slides 3-6: features, a different pose on each ----------
feature(3, 'Learn AI like a game', '01-learn-map.png', 'bronze-cheer.png', 'left', 330, 3)
feature(4, 'Master Claude + ChatGPT', '02-tool-mastery-paths.png', 'bronze-proud.png', 'right', 300, 4)
feature(5, 'Train in your own AI world', '05-train-world.png', 'diamond-rest.png', 'left', 320, 5)
feature(6, 'Track your progress', '07-operator-progress.png', 'bronze-victory.png', 'right', 300, 6)

# ---------- slide 7: comments ----------
im = background(7); d = ImageDraw.Draw(im)
cf = f(SERIF_B, 70)
text_c(d, W / 2, 760, 'Lmk what you think', cf, INK)
text_c(d, W / 2, 845, 'in the comments', cf, INK)
place(im, mascot('bronze-down.png', 420), W / 2, 1360)
save(im, 7)
print('ok')
