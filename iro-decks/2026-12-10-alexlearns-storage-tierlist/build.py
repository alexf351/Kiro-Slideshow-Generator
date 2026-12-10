# alexlearns Thu Dec 10: 2-slide app tier list in the Maya / @brainmaxxed tier list layout
# ("tier list of ... pt1" cover, "prove me wrong" grid S+ to D, "+", F row with "your option (comment)", "follow for pt2").
# Each cell = real app icon + app name + a few words on what it does. Iro AI (4.0 icon) sits in S+ styled like the others.
# Usage: python3 build.py <deck-dir>   (reads assets/, writes slide-01.png and slide-02.png)
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

D = sys.argv[1]; A = os.path.join(D, 'assets')
W, H = 1080, 1350
BG = (237, 242, 236); INK = (14, 18, 12); GREY = (92, 96, 90); CELL = (239, 241, 236)
FD = '/usr/share/fonts/opentype/inter/'
def F(w, s): return ImageFont.truetype(FD + f'Inter-{w}.otf', s)

def text(img, txt, font, x, top, sx=0.86, color=INK, anchor='l', maxw=None):
    """Draw txt squashed horizontally by sx (Helvetica-condensed look). anchor l/c."""
    b = font.getbbox(txt); w = b[2] + 6; h = int(font.size * 1.4)
    if maxw: sx = min(sx, maxw / w)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text((3, 0), txt, font=font, fill=255)
    m = m.resize((max(1, int(w * sx)), h), Image.LANCZOS)
    px = int(x - m.width / 2) if anchor == 'c' else int(x)
    img.paste(Image.new('RGB', m.size, color), (px, int(top - b[1])), m)
    return m.width

def icon(name, size):
    im = Image.open(os.path.join(A, 'icons', name + '.png')).convert('RGB')
    if name != 'iro':  # trim the store's own rounded corners / edge pixels, then round our way
        c = int(im.width * 0.045); im = im.crop((c, c, im.width - c, im.height - c))
    im = im.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * 0.225), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im

# ---------------- slide 1: cover ----------------
s1 = Image.new('RGB', (W, H), BG)
text(s1, 'tier list of', F('Regular', 150), W / 2, 118, anchor='c', sx=0.86)
src = Image.open(os.path.join(A, 'part7-cover.png')).convert('RGB').crop((250, 425, 890, 1305))  # gold iPhone in hands
sc = 560 / src.height; src = src.resize((int(src.width * sc), 560), Image.LANCZOS)
mask = Image.new('L', src.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((70, 30, src.width - 70, src.height - 60), radius=120, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(40))
s1.paste(src, ((W - src.width) // 2, 300), mask)
text(s1, 'iPhone apps', F('Regular', 140), W / 2, 870, anchor='c', sx=0.86)
text(s1, 'worth the storage', F('Light', 78), W / 2, 1035, anchor='c', sx=0.86)
# small icons as the corner props (like the original's molecule and test tube)
s1.paste(ic := icon('shazam', 118), (120, 1130), ic)
s1.paste(ic := icon('libby', 118), (W - 120 - 118, 1130), ic)
text(s1, 'pt1', F('Light', 40), W / 2, 1262, anchor='c', color=(150, 150, 146))
s1.save(os.path.join(D, 'slide-01.png'))

# ---------------- slide 2: tier grid ----------------
tiers = [
    ('S+', (254, 2, 1), 'never deleting', [
        ('iro', 'Iro AI', 'learn AI in 5 min a day'), ('shazam', 'Shazam', 'names any song'),
        ('libby', 'Libby', 'free library books'), ('flighty', 'Flighty', 'tracks your flights')]),
    ('A', (253, 161, 58), 'earns its spot', [
        ('splitwise', 'Splitwise', 'splits the bill'), ('tgtg', 'Too Good To Go', 'cheap leftover food'),
        ('alltrails', 'AllTrails', 'hikes near you'), ('picturethis', 'PictureThis', 'IDs any plant')]),
    ('B', (250, 220, 124), 'good, kinda niche', [
        ('flightradar24', 'Flightradar24', 'planes overhead'), ('speechify', 'Speechify', 'reads text out loud'),
        ('vivino', 'Vivino', 'scans wine labels'), ('letterboxd', 'Letterboxd', 'logs your movies')]),
    ('C', (255, 254, 104), "fine, there's better", [
        ('evernote', 'Evernote', 'Notes app does this'), ('chrome', 'Chrome', 'Safari does this'),
        ('calm', 'Calm', 'mostly paywalled'), ('kayak', 'KAYAK', 'fine for flights')]),
    ('D', (188, 253, 133), 'mostly hype', [
        ('lumosity', 'Lumosity', 'brain games'), ('forest', 'Forest', 'grows trees, not focus'),
        ('locket', 'Locket', 'photo widget'), ('habitica', 'Habitica', 'to-do list RPG')]),
]
ftier = ('F', (135, 134, 236), 'just eats storage', [
    ('tiktok', 'TikTok', "you're on it rn"), ('linkedin', 'LinkedIn', 'humblebrag feed'),
    ('x', 'X', 'free rage'), ('?', 'your option', '(comment)')])

s2 = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(s2)
text(s2, 'prove me wrong', F('Light', 104), 108, 70, sx=0.86)
X0, LAB, CW, RH = 82, 157, 171, 150
X1 = X0 + LAB + 4 * CW
nm, ds = F('Regular', 27), F('Regular', 19)

def row(y, t):
    lab, col, sub, apps = t
    d.rectangle((X0, y, X0 + LAB, y + RH), fill=col)
    text(s2, lab, F('Light', 84), X0 + LAB / 2, y + 22, anchor='c', sx=0.9)
    text(s2, sub, F('Regular', 19), X0 + LAB / 2, y + RH - 30, anchor='c', sx=0.86, maxw=LAB - 10)
    d.rectangle((X0 + LAB, y, X1, y + RH), fill=CELL)
    for j, (k, name, desc) in enumerate(apps):
        cx = X0 + LAB + CW * j + CW / 2
        if k == '?':
            text(s2, '?', F('Light', 88), cx, y + 8, anchor='c', sx=0.9)
            text(s2, name, nm, cx, y + 90, anchor='c', maxw=CW - 12)
            text(s2, desc, ds, cx, y + 121, anchor='c', color=GREY, maxw=CW - 14)
            continue
        ic = icon(k, 78); s2.paste(ic, (int(cx - 39), y + 9), ic)
        text(s2, name, nm, cx, y + 93, anchor='c', maxw=CW - 12)
        text(s2, desc, ds, cx, y + 123, anchor='c', color=GREY, maxw=CW - 14)
    d.rectangle((X0, y, X1, y + RH), outline=INK, width=2)
    d.line((X0 + LAB, y, X0 + LAB, y + RH), fill=INK, width=2)

for i, t in enumerate(tiers):
    row(236 + i * RH, t)
text(s2, '+', F('Light', 80), X0 + LAB / 2, 1000, anchor='c', sx=1)
row(1068, ftier)
text(s2, 'follow for pt2', F('Light', 64), 120, 1250, sx=0.86)
s2.save(os.path.join(D, 'slide-02.png'))
print('ok')
