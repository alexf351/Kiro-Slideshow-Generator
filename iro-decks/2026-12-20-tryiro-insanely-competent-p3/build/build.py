# @tryiro Sun Dec 20: "7 Claude prompts that make you look insanely competent at work" part 3 (fresh set).
# Classic Fastlane white box look (same layout as the Dec 15 holiday logoff deck's build.mjs, drawn with PIL
# because no headless browser is installed in this session). Full-bleed photo, TikTok Sans 600, one white
# rounded box per line. Run: python3 build.py  (writes slide-01.png ... slide-09.png into the deck folder)
import os
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
W, H = 1080, 1350
def font(size):
    f = ImageFont.truetype(HERE + '/fonts/tiktok-600.woff2', size); f.set_variation_by_axes([600]); return f

def bg(name, pos=(0.5, 0.5)):
    return ImageOps.fit(Image.open(HERE + '/' + name).convert('RGB'), (W, H), Image.LANCZOS, centering=pos)

def wrap_balanced(d, text, f, maxw):
    words = text.split()
    def greedy(width):
        lines, cur = [], ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) <= width or not cur: cur = t
            else: lines.append(cur); cur = w
        lines.append(cur); return lines
    base = greedy(maxw); n = len(base); best = base
    # text-wrap: balance: shrink the width while the line count stays the same
    w = maxw
    while w > 200:
        w -= 10; t = greedy(w)
        if len(t) != n: break
        best = t
    return best

def block(img, text, size, lh, cy, maxw=820 - 44):
    """Draw centered lines, each on its own white rounded box (TikTok text style). cy = centre as fraction of H."""
    d = ImageDraw.Draw(img); f = font(size)
    lines = wrap_balanced(d, text, f, maxw)
    line_h = size * lh; total = line_h * len(lines)
    top = H * cy - total / 2
    asc, desc = f.getmetrics()
    for i, ln in enumerate(lines):
        tw = d.textlength(ln, font=f)
        mid = top + i * line_h + line_h / 2
        x0 = W / 2 - tw / 2 - 22; x1 = W / 2 + tw / 2 + 22
        y0 = mid - size * 0.62 - 1; y1 = mid + size * 0.62 + 2
        d.rounded_rectangle((x0, y0, x1, y1), radius=14, fill='white')
    for i, ln in enumerate(lines):
        mid = top + i * line_h + line_h / 2
        d.text((W / 2, mid + 1), ln, font=f, fill='black', anchor='mm')
    return top, top + total

def cover(name, hook, sub, pos=(0.5, 0.5), hy=0.5, sy=0.7):
    img = bg(name, pos); block(img, hook, 64, 1.42, hy); block(img, sub, 40, 1.5, sy, maxw=960); return img

def prompt(name, n, title, text, pos=(0.5, 0.5), cy=0.66):
    img = bg(name, pos)
    d = ImageDraw.Draw(img); f = font(44)
    body = wrap_balanced(d, f'"{text}"', f, 820 - 44)
    tot = 46 * 1.5 + 22 + len(body) * 44 * 1.43
    top = H * cy - tot / 2
    block(img, f'{n}. {title}', 46, 1.5, (top + 46 * 0.75) / H)
    block(img, f'"{text}"', 44, 1.43, (top + 46 * 1.5 + 22 + len(body) * 44 * 1.43 / 2) / H)
    return img

def iro_slide():
    img = bg('iro-phone-match.jpg', (0.5, 0.2))
    block(img, 'want to get this good at prompting?', 44, 1.5, 0.075, maxw=960)
    ic = Image.open(HERE + '/iro.png').convert('RGBA').resize((96, 96), Image.LANCZOS)
    m = Image.new('L', (384, 384), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 383, 383), 88, fill=255)
    ic.putalpha(m.resize((96, 96), Image.LANCZOS))
    t, b = block(img, 'Iro AI. 5-minute lessons that play like a game, so you learn how to talk to AI instead of copying prompts', 40, 1.45, 0.89)
    sh = Image.new('L', (136, 136), 0); ImageDraw.Draw(sh).rounded_rectangle((20, 20, 116, 116), 22, fill=110)
    sh = sh.filter(ImageFilter.GaussianBlur(7))
    x = W // 2 - 48; y = int(t - 96 - 26)
    img.paste(Image.new('RGB', sh.size, 'black'), (x - 20, y - 17), sh)
    img.paste(ic, (x, y), ic)
    return img

S = [
 cover('corporate-tv-0004.jpg', '7 Claude prompts that make you look insanely competent at work (part 3)', '(save these. i just got promoted.)', pos=(0.4, 0.3)),
 prompt('corporate-tv-0014.jpg', 1, 'The Inherited Mess', "I just took over this project from someone who left. Here's everything I have: [paste]. Tell me what's done, what's broken, and the 3 questions I should ask before I touch anything.", pos=(0.5, 0.3)),
 prompt('corporate-tv-0016.jpg', 2, 'The Meeting Pre-Read', "Here's the agenda and who's attending tomorrow: [paste]. What will each person care about, and what's the one point I should make so they remember me?", pos=(0.5, 0.25)),
 None,
 prompt('corporate-tv-0024.jpg', 3, 'The Number Check', "Here's the analysis I'm about to send: [paste]. Check every number against the others and flag anything that doesn't add up before my boss sees it.", pos=(0.45, 0.4)),
 prompt('corporate-tv-0030.jpg', 4, 'The Priority Call', "Here's everything on my plate this week: [paste]. My manager's top goal is [goal]. Which 3 tasks matter most for that, and what should I push back on?", pos=(0.5, 0.3)),
 prompt('corporate-tv-0039.jpg', 5, 'The Help Ask', "Write a message asking [coworker] for help with [task]. Show what I've already tried, say exactly what I need, and make it something they can answer in 5 minutes.", pos=(0.5, 0.3)),
 prompt('corporate-tv-0028.jpg', 6, 'The Mistake Owner', "I made this mistake at work: [describe]. Write a short message to my manager that owns it, says what I've already fixed, and what I'll do so it doesn't happen again.", pos=(0.45, 0.35)),
 prompt('corporate-tv-0022.jpg', 7, 'The Feedback Ask', "I just finished [project]. Give me 3 specific questions to ask my manager so I get honest feedback I can actually use.", pos=(0.5, 0.3)),
]
S[3] = iro_slide()
for i, im in enumerate(S, 1):
    im.save(f'{OUT}/slide-{i:02d}.png')
print('rendered', len(S))
