# Part 8 of the alexlearns "6 Useful apps for iPhone" infographic for Sat Dec 12 (copied from the part 7 build, Dec 10; only the app list and PART label changed).
# Same 8-slide format; cover = the Nov 20 hands photo with the phone recolored gold and a warmer backdrop.
# Iro is Application 3 (slide 4, midway), 4.0 purple penguin icon, same styling as the other rows.
# Icons: App Store page header icons (captured Dec 12 at 1x, padded 8px) in build/icons/.
# Usage: LUC=<lucide icons dir> python3 build.py <out dir>
import sys, os, io
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import cairosvg

HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
A = '/mnt/project-files/iro-decks/2026-11-20-useful-apps-alexlearns-assets/'
LUC = os.environ.get('LUC', '/tmp/claude-0/-home-user-kiro-slideshow-generator/ee9fd834-5430-560a-8ef7-a5de6294e06d/scratchpad/node/node_modules/lucide-static/icons/')
ICONS = HERE + 'icons/'
PART = os.environ.get('PART', 'PART EIGHT')
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
F = A + 'fonts/'
BG = (232, 242, 251); WM = (207, 226, 243); CARD = (21, 24, 27); BLOB = (213, 231, 249)
SERIF_B = '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'
K = 4
def font(n, px): return ImageFont.truetype(n if n.startswith('/') else F + n, round(px))

def rr_mask(size, r):
    big = Image.new('L', (size[0]*K, size[1]*K), 0)
    ImageDraw.Draw(big).rounded_rectangle([0, 0, size[0]*K-1, size[1]*K-1], r*K, fill=255)
    return big.resize(size, Image.LANCZOS)

def app_icon(name, px, rf=0.225):
    if name == 'iro':
        ic = Image.open(ICONS + 'iro.png').convert('RGB')  # Iro 4.0 icon (d1-bold-violet)
    else:
        ic = Image.open(ICONS + f'{name}-raw.png').convert('RGB'); ic = ic.crop((8, 8, ic.width-8, ic.height-8))
    ic = ic.resize((px, px), Image.LANCZOS).convert('RGBA')
    ic.putalpha(rr_mask((px, px), round(px*rf))); return ic

def lucide(name, px, col, sw=2.0):
    svg = open(LUC + name + '.svg').read().replace('currentColor', '#%02x%02x%02x' % col)
    svg = svg.replace('stroke-width="2"', f'stroke-width="{sw}"')
    png = cairosvg.svg2png(bytestring=svg.encode(), output_width=px, output_height=px)
    return Image.open(io.BytesIO(png)).convert('RGBA')

def save(im, n):
    im = im.convert('RGB'); TW, TH = 1080, 1435
    w = round(im.width * TH / im.height)
    if w >= TW:
        r = im.resize((TW, round(im.height * TW / im.width)), Image.LANCZOS)
        t = (r.height - TH) // 2; r = r.crop((0, t, TW, t + TH))
    else:
        r0 = im.resize((w, TH), Image.LANCZOS); r0 = r0.crop((8, 0, w-8, TH)); w -= 16
        r = Image.new('RGB', (TW, TH)); l = (TW - w) // 2; r.paste(r0, (l, 0))
        r.paste(r0.crop((0, 0, 1, TH)).resize((l, TH)), (0, 0))
        r.paste(r0.crop((w-1, 0, w, TH)).resize((TW - w - l, TH)), (l + w, 0))
    r.save(f'{OUT}/slide-{n:02d}.png')

def fit_font(d, s, name, px, maxw, minpx=10):
    f = font(name, px)
    while d.textlength(s, font=f) > maxw and px > minpx:
        px -= 2; f = font(name, px)
    return f

# ---------------- app content ----------------
FCOL = [(226, 96, 88), (64, 150, 214), (160, 110, 230), (96, 196, 126), (226, 162, 82)]
APPS = [
 dict(key='truecaller', num=1, name='TRUECALLER', by='by Truecaller', tag='Caller ID', pill='Caller ID',
      sub='Look up unknown numbers and block spam calls.',
      feats=[('phone-incoming', 'Caller', 'ID'), ('shield-alert', 'Spam', 'alerts'), ('ban', 'Block', 'numbers'),
             ('search', 'Number', 'lookup'), ('message-square', 'SMS', 'filter')],
      steps=[('download', '1. INSTALL', 'IT', 'Free on the', 'App Store'),
             ('settings', '2. TURN ON', 'BLOCKING', 'In your Phone', 'settings'),
             ('search', '3. LOOK UP', 'A NUMBER', 'Paste or', 'type it'),
             ('ban', '4. BLOCK', 'SPAMMERS', 'Stop repeat', 'callers'),
             ('shield-check', '5. STAY', 'PROTECTED', 'The spam list', 'keeps updating')]),
 dict(key='rakuten', num=2, name='RAKUTEN', by='by Rakuten', tag='Cash back', pill='Cash back',
      sub='Get cash back when you shop at 3,500+ stores.',
      feats=[('badge-percent', 'Cash', 'back'), ('ticket', 'Auto', 'coupons'), ('store', '3,500+', 'stores'),
             ('gift', 'Bonus', 'offers'), ('wallet', 'Paid out', 'to you')],
      steps=[('download', '1. INSTALL', 'IT', 'Free on the', 'App Store'),
             ('user-plus', '2. SIGN', 'UP', 'Free', 'account'),
             ('shopping-bag', '3. SHOP', 'THROUGH IT', 'Pick a store', 'in the app'),
             ('badge-percent', '4. EARN', 'CASH BACK', 'Tracked on', 'your account'),
             ('wallet', '5. GET', 'PAID', 'By PayPal', 'or check')]),
 dict(key='iro', num=3),
 dict(key='goodrx', num=4, name='GOODRX', by='by GoodRx', tag='Rx prices', pill='Rx savings',
      sub='Compare prescription prices at pharmacies near you.',
      feats=[('pill', 'Compare', 'prices'), ('ticket', 'Free', 'coupons'), ('map-pin', 'Nearby', 'pharmacies'),
             ('bell', 'Refill', 'reminders'), ('badge-percent', 'Save at', 'checkout')],
      steps=[('download', '1. INSTALL', 'IT', 'Free on the', 'App Store'),
             ('search', '2. SEARCH', 'YOUR RX', 'Name and', 'dose'),
             ('map-pin', '3. COMPARE', 'PHARMACIES', 'Prices near', 'you'),
             ('ticket', '4. GET THE', 'COUPON', 'Free, right', 'in the app'),
             ('badge-percent', '5. SHOW IT', 'AT PICKUP', 'Pay the', 'coupon price')]),
 dict(key='scannerpro', num=5, name='SCANNER PRO', by='by Readdle', tag='PDF scanner', pill='Scanner',
      sub='Turn paper documents into clean PDFs in seconds.',
      feats=[('scan-line', 'Auto', 'edges'), ('file-text', 'Clean', 'PDFs'), ('text-search', 'Search', 'text'),
             ('pen-line', 'Sign', 'docs'), ('cloud-upload', 'Cloud', 'backup')],
      steps=[('download', '1. INSTALL', 'IT', 'Free on the', 'App Store'),
             ('file', '2. LAY OUT', 'THE PAGE', 'Any document', 'or receipt'),
             ('camera', '3. POINT', 'THE CAMERA', 'It finds', 'the edges'),
             ('wand-sparkles', '4. CLEAN', 'IT UP', 'Crop and', 'straighten'),
             ('share-2', '5. SAVE', 'OR SHARE', 'As a PDF', 'or image')]),
 dict(key='currency', num=6, name='CURRENCY', by='by Jeffrey Grossman', tag='Converter', pill='Converter',
      sub='Convert 160+ currencies, even with no signal.',
      feats=[('arrow-left-right', 'Quick', 'convert'), ('globe', '160+', 'currencies'), ('wifi-off', 'Works', 'offline'),
             ('chart-line', 'Rate', 'charts'), ('layout-grid', 'Home', 'widgets')],
      steps=[('download', '1. INSTALL', 'IT', 'Free on the', 'App Store'),
             ('globe', '2. PICK', 'CURRENCIES', 'Home and', 'travel'),
             ('hash', '3. TYPE', 'AN AMOUNT', 'See it in', 'each currency'),
             ('chart-line', '4. CHECK', 'THE CHART', 'See how rates', 'moved'),
             ('plane', '5. USE IT', 'ABROAD', 'Works with', 'no signal')]),
]

def gold_cover(im):
    """Recolor the silver iPhone in the Nov 20 cover photo to gold and warm the backdrop."""
    import numpy as np
    a = np.asarray(im.convert('RGB')).astype(np.float32); H, W = a.shape[:2]
    m = Image.new('L', (W*K, H*K), 0)
    ImageDraw.Draw(m).rounded_rectangle([493*K, 523*K, 831*K, 1289*K], 46*K, fill=255)
    m = np.asarray(m.resize((W, H), Image.LANCZOS)).astype(np.float32)/255
    mx = a.max(2); mn = a.min(2); sat = (mx-mn)/np.maximum(mx, 1)
    mask = m*np.clip((0.20-sat)/0.08, 0, 1)
    mask = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)/255
    L = (0.299*a[..., 0]+0.587*a[..., 1]+0.114*a[..., 2])/255
    stops = np.array([[0.0, 20, 16, 12], [0.25, 92, 66, 36], [0.55, 178, 140, 86], [0.8, 224, 192, 140], [1.0, 252, 240, 216]])
    g = np.stack([np.interp(L, stops[:, 0], stops[:, c+1]) for c in range(3)], -1)
    mk = (mask*np.clip((L-0.10)/0.15, 0, 1))[..., None]
    w = a*(1-mk)+g*mk
    Lw = (0.299*w[..., 0]+0.587*w[..., 1]+0.114*w[..., 2])/255
    t = np.clip((Lw-0.35)/0.4, 0, 1)
    warm = np.stack([w[..., 0]*(1+0.045*t), w[..., 1]*(1+0.005*t), w[..., 2]*(1-0.075*t)], -1)
    mm = (1-m)[..., None]
    fin = np.clip(w*(1-mm)+warm*mm, 0, 255).astype(np.uint8)
    return Image.fromarray(fin)

# ---------------- cover ----------------
im = gold_cover(Image.open(A + 'orig-hi/slide-01.png')); W1 = im.width
lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
d.rounded_rectangle([60, 1615, W1-62, 1690], 14, fill=(246, 248, 251, 255))
lay = lay.filter(ImageFilter.GaussianBlur(1.2))
im = Image.alpha_composite(im.convert('RGBA'), lay); d = ImageDraw.Draw(im)
pw_ = d.textlength(PART, font=font('rc-500.ttf', 34)) + 64
d.rounded_rectangle([74, 1622, 74+pw_, 1683], 30, outline=(70, 74, 82), width=3)
d.text((74+pw_/2, 1653), PART, font=font('rc-500.ttf', 34), fill=(22, 24, 28), anchor='mm')
X0 = 74+pw_+30
d.text((X0, 1653), '@ALEXLEARNS.AI', font=font('oswald-600.ttf', 36), fill=(22, 24, 28), anchor='lm')
wh = d.textlength('@ALEXLEARNS.AI', font=font('oswald-600.ttf', 36))
d.text((X0+wh+26, 1653), '•  AI & PRODUCTIVITY TIPS', font=font('rc-500.ttf', 36), fill=(22, 24, 28), anchor='lm')
save(im, 1)

# ---------------- app slides (all built on the Application 1 template) ----------------
def base_slide(num):
    im = Image.open(A + 'orig-hi/slide-02.png').convert('RGB').copy(); d = ImageDraw.Draw(im)
    # header digit
    d.rectangle([936, 92, 1010, 182], fill=BG)
    d.text((945, 172), str(num), font=font('oswald-700.ttf', 100), fill=(18, 20, 24), anchor='ls')
    d.rectangle([170, 205, 1146, 298], fill=BG)
    d.rectangle([150, 455, 640, 712], fill=BG)
    px = im.load()
    for y in range(715, 1065):
        for x in range(110, 1130):
            r, g, b = px[x, y]
            if r > 190 and b - r > 8 and (r, g, b) != BG: px[x, y] = BG
    OX, OY = 600, 260
    poly = [(OX+160, OY+180), (OX+352, OY+180), (OX+326, OY+500), (OX+92, OY+500)]
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); m = m.filter(ImageFilter.GaussianBlur(5))
    im = Image.composite(Image.new('RGB', im.size, (15, 17, 19)), im, m)
    return im

def watermark(im, text):
    wm = Image.new('L', im.size, 0)
    ImageDraw.Draw(wm).text((138, 1048), text, font=font('bebas.ttf', 418), fill=255, anchor='ls')
    a = im.load(); bgm = Image.new('L', im.size, 0); bl = bgm.load()
    for y in range(700, 1080):
        for x in range(100, 1140):
            if a[x, y] == BG: bl[x, y] = 255
    wm = ImageChops.multiply(wm, bgm)
    return Image.composite(Image.new('RGB', im.size, WM), im, wm)

def build_app(ap, n):
    if ap['key'] == 'iro': return build_iro(n)
    im = watermark(base_slide(ap['num']), ap['name'])
    d = ImageDraw.Draw(im)
    fsub = fit_font(d, ap['sub'], 'rc-400.ttf', 49, 1040)
    d.text((658, 252), ap['sub'], font=fsub, fill=(24, 27, 32), anchor='mm')
    fn = fit_font(d, ap['name'], 'bebas.ttf', 216, 480)
    d.text((156, 625), ap['name'], font=fn, fill=(10, 10, 12), anchor='ls')
    d.text((172, 700), ap['by'], font=font('rc-400.ttf', 48), fill=(112, 120, 130), anchor='ls')
    # phone screen
    layer = Image.new('RGBA', (420, 420), (0, 0, 0, 0)); ld = ImageDraw.Draw(layer)
    layer.alpha_composite(app_icon(ap['key'], 168), (126, 40))
    ld.text((210, 268), ap['name'], font=fit_font(ld, ap['name'], 'bebas.ttf', 62, 230), fill=(255, 255, 255), anchor='ms')
    ld.text((210, 312), ap['tag'], font=font('roboto-400.ttf', 30), fill=(232, 232, 232), anchor='ms')
    layer = layer.rotate(-11, resample=Image.BICUBIC, center=(210, 210))
    im = im.convert('RGBA'); im.alpha_composite(layer, (638, 380))
    # card
    d = ImageDraw.Draw(im)
    d.rectangle([252, 946, 500, 1040], fill=CARD); d.rounded_rectangle([536, 972, 716, 1024], 12, fill=CARD)
    im.alpha_composite(app_icon(ap['key'], 82, 0.22), (259, 952))
    fo = font('oswald-600.ttf', 46)
    d.text((364, 1020), ap['name'], font=fo, fill=(245, 245, 245), anchor='ls')
    nx = 364 + d.textlength(ap['name'], font=fo) + 28
    fp = font('rc-400.ttf', 32); pw = d.textlength(ap['pill'], font=fp) + 44
    d.rounded_rectangle([nx, 976, nx+pw, 1020], 10, fill=(52, 70, 92))
    d.text((nx+pw/2, 998), ap['pill'], font=fp, fill=(232, 238, 245), anchor='mm')
    COLS = [323, 491, 653, 821, 990]
    fl = font('rc-400.ttf', 33)
    for cx, (ic, l1, l2), col in zip(COLS, ap['feats'], FCOL):
        d.rectangle([cx-78, 1063, cx+78, 1232], fill=CARD)
        icn = lucide(ic, 80, col, 1.8); im.alpha_composite(icn, (cx-40, 1074))
        d.text((cx, 1191), l1, font=fit_font(d, l1, 'rc-400.ttf', 33, 148), fill=(236, 236, 236), anchor='ms')
        if l2: d.text((cx, 1223), l2, font=fit_font(d, l2, 'rc-400.ttf', 33, 148), fill=(236, 236, 236), anchor='ms')
    # steps
    STEPX = [222, 441, 655, 862, 1080]
    for cx in STEPX:
        d.ellipse([cx-56, 1363-56, cx+56, 1363+56], fill=BLOB)
    d.rectangle([118, 1424, 1200, 1600], fill=BG)
    fc = font('rc-400.ttf', 36); fs = font(SERIF_B, 29)
    for cx, (ic, a1, a2, b1, b2) in zip(STEPX, ap['steps']):
        icn = lucide(ic, 72, (20, 20, 22), 1.9); im.alpha_composite(icn, (cx-36, 1363-36))
        if a2:
            d.text((cx, 1454), a1, font=fc, fill=(26, 26, 28), anchor='ms')
            d.text((cx, 1486), a2, font=fc, fill=(26, 26, 28), anchor='ms')
        else:
            d.text((cx, 1470), a1, font=fit_font(d, a1, 'rc-400.ttf', 36, 200), fill=(26, 26, 28), anchor='ms')
        d.text((cx, 1520), b1, font=fs, fill=(16, 16, 18), anchor='ms')
        d.text((cx, 1551), b2, font=fs, fill=(16, 16, 18), anchor='ms')
    save(im, n)

def build_iro(n):
    # Iro is Application 3 (slide 4, midway); 4.0 icon
    im = watermark(base_slide(3), 'IRO'); d = ImageDraw.Draw(im)
    d.text((658, 252), 'Learn AI skills in 5 minutes a day. Iro makes it a game.', font=font('rc-400.ttf', 49), fill=(24, 27, 32), anchor='mm')
    d.text((156, 625), 'IRO', font=font('bebas.ttf', 216), fill=(10, 10, 12), anchor='ls')
    d.text((172, 700), 'Learn AI Skills', font=font('rc-400.ttf', 48), fill=(112, 120, 130), anchor='ls')
    layer = Image.new('RGBA', (420, 420), (0, 0, 0, 0)); ld = ImageDraw.Draw(layer)
    layer.alpha_composite(app_icon('iro', 168), (126, 40))
    ld.text((210, 268), 'IRO', font=font('bebas.ttf', 62), fill=(255, 255, 255), anchor='ms')
    ld.text((210, 312), 'Learn AI Skills', font=font('roboto-400.ttf', 30), fill=(232, 232, 232), anchor='ms')
    layer = layer.rotate(-11, resample=Image.BICUBIC, center=(210, 210))
    im = im.convert('RGBA'); im.alpha_composite(layer, (638, 380))
    d = ImageDraw.Draw(im)
    d.rectangle([252, 946, 500, 1040], fill=CARD); d.rounded_rectangle([536, 972, 716, 1024], 12, fill=CARD)
    im.alpha_composite(app_icon('iro', 82, 0.22), (259, 952))
    d.text((364, 1020), 'IRO', font=font('oswald-600.ttf', 46), fill=(245, 245, 245), anchor='ls')
    nx = 364 + d.textlength('IRO', font=font('oswald-600.ttf', 46)) + 28
    fp = font('rc-400.ttf', 32); pw = d.textlength('Iro Pro', font=fp) + 44
    d.rounded_rectangle([nx, 976, nx+pw, 1020], 10, fill=(52, 70, 92))
    d.text((nx+pw/2, 998), 'Iro Pro', font=fp, fill=(232, 238, 245), anchor='mm')
    COLS = [323, 491, 653, 821, 990]
    feats = [('book-open', 'Bite-size', 'lessons'), ('message-circle', 'AI', 'coach'), ('wand-sparkles', 'Prompt', 'Lab'),
             ('flame', 'Daily', 'streaks'), ('gamepad-2', 'Learn like', 'a game')]
    fl = font('rc-400.ttf', 33)
    for cx, (ic, l1, l2), col in zip(COLS, feats, FCOL):
        d.rectangle([cx-78, 1063, cx+78, 1232], fill=CARD)
        im.alpha_composite(lucide(ic, 80, col, 1.8), (cx-40, 1074))
        d.text((cx, 1191), l1, font=fl, fill=(236, 236, 236), anchor='ms')
        if l2: d.text((cx, 1223), l2, font=fl, fill=(236, 236, 236), anchor='ms')
    STEPX = [222, 441, 655, 862, 1080]
    for cx in STEPX: d.ellipse([cx-56, 1363-56, cx+56, 1363+56], fill=BLOB)
    d.rectangle([118, 1424, 1200, 1600], fill=BG)
    steps = [('flag', '1. PICK', 'A PATH', 'Choose a skill', 'to learn'),
             ('circle-play', '2. TAKE', 'A LESSON', 'Short lessons', 'like a game'),
             ('keyboard', '3. PRACTICE', 'PROMPTS', 'Write prompts,', 'see what works'),
             ('message-circle', '4. ASK', 'IRO', 'Stuck? Ask', 'your AI coach'),
             ('briefcase', '5. USE IT', 'AT WORK', 'Your new skills', 'pay off at work')]
    fc = font('rc-400.ttf', 36); fs = font(SERIF_B, 29)
    for cx, (ic, a1, a2, b1, b2) in zip(STEPX, steps):
        im.alpha_composite(lucide(ic, 72, (20, 20, 22), 1.9), (cx-36, 1363-36))
        d.text((cx, 1454), a1, font=fc, fill=(26, 26, 28), anchor='ms')
        d.text((cx, 1486), a2, font=fc, fill=(26, 26, 28), anchor='ms')
        d.text((cx, 1520), b1, font=fs, fill=(16, 16, 18), anchor='ms')
        d.text((cx, 1551), b2, font=fs, fill=(16, 16, 18), anchor='ms')
    save(im, n)

for i, ap in enumerate(APPS):
    build_app(ap, i + 2)

# ---------------- recap ----------------
im = Image.open(A + 'orig-hi/slide-08.png').convert('RGBA').copy(); d = ImageDraw.Draw(im)
CELLS = [(60, 258), (265, 457), (464, 655), (662, 853), (860, 1052), (1059, 1256)]
names = [('Truecaller', None), ('Rakuten', None), ('Iro AI', None), ('GoodRx', None), ('Scanner Pro', None), ('Currency', None)]
keys = ['truecaller', 'rakuten', 'iro', 'goodrx', 'scannerpro', 'currency']
for (x0, x1) in CELLS:
    col = im.getpixel(((x0+x1)//2, 1040))[:3]
    d.rectangle([x0, 712, x1, 1040], fill=col)
sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
for (x0, x1) in CELLS:
    cx = (x0+x1)//2; sd.rounded_rectangle([cx-87, 732, cx+87, 906], 40, fill=(40, 60, 90, 60))
im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(7)))
d = ImageDraw.Draw(im)
for (x0, x1), k, (nm, _) in zip(CELLS, keys, names):
    cx = (x0+x1)//2
    im.alpha_composite(app_icon(k, 176, 0.23), (cx-88, 726))
    d.text((cx, 977), nm, font=fit_font(d, nm, 'rc-400.ttf', 40, x1-x0-14), fill=(22, 24, 28), anchor='ms')
save(im, 8)
print('ok')
