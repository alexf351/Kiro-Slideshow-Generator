# @tryiro Mon Dec 21: "7 Claude prompts to get ahead while everyone's on vacation" (quiet week before New Year's).
# Classic Fastlane white box look, copied from the Dec 20 insanely competent part 3 build (PIL). Full-bleed photo, TikTok Sans 600, one white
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
 cover('corporate-tv-0035.jpg', "7 Claude prompts to get ahead while everyone's on vacation", '(save these. i just got promoted.)', pos=(0.5, 0.3)),
 prompt('corporate-tv-0005.jpg', 1, 'The Quiet Week Plan', "I have 4 quiet workdays before New Year's. Here's my backlog: [paste]. Pick the 3 things that will make January easiest and give me a day-by-day plan.", pos=(0.5, 0.25)),
 prompt('corporate-tv-0012.jpg', 2, 'The Doc Nobody Wrote', "Here's how I do [task I always get asked about]: [notes]. Turn it into a one-page how-to someone else could follow, with the steps and the mistakes to avoid.", pos=(0.5, 0.25)),
 None,
 prompt('corporate-tv-0017.jpg', 3, 'The Time Thief', "This task eats [X] hours of my week: [describe it step by step]. Show me which steps I can cut, turn into a template, or batch into one sitting.", pos=(0.5, 0.25)),
 prompt('corporate-tv-0021.jpg', 4, 'The Unread Pile', "Here are the threads I skipped this month: [paste]. Tell me which ones still need a reply and draft each answer in 2 sentences.", pos=(0.5, 0.25)),
 prompt('corporate-tv-0037.jpg', 5, 'The January Kickoff', "Draft the note I'll send on Jan 4 to kick off [project]: the goal, who owns what, the first deadline, and the one question we need answered.", pos=(0.5, 0.2)),
 prompt('corporate-tv-0029.jpg', 6, 'The Skill Sprint', "My job is [role]. What's one skill that would make me noticeably better at it in 2027? Give me a 10-minute-a-day plan for January.", pos=(0.5, 0.25)),
 prompt('corporate-tv-0020.jpg', 7, 'The Problem Nobody Owns', "Here's what my team worked on this year: [paste]. Find one problem that keeps coming back that nobody owns, and write me a 5-line pitch to fix it in Q1.", pos=(0.5, 0.25)),
]
S[3] = iro_slide()
for i, im in enumerate(S, 1):
    im.save(f'{OUT}/slide-{i:02d}.png')
print('rendered', len(S))
