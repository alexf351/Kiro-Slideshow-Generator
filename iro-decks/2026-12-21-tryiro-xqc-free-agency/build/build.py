# @tryiro Mon Dec 21: "every AI company is trying to sign xQc" as sports free-agency / transfer news graphics.
# One "deal" per slide: the AI company, what they did, a real quote, a real frame from his stream.
# Frames: Dec 12 VOD webcam + screen frames (copied from the Dec 18-19 xQc deck builds). Logos: real app icons from earlier decks,
# ElevenLabs mark from the simple-icons npm package (CC0).
# Run: python3 build.py   (writes slide-01.png ... into the deck folder)
import os
from PIL import Image, ImageDraw, ImageFont, ImageOps
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
W, H = 1080, 1440; M = 80; CW = 920
def F(name, size): return ImageFont.truetype(f'{HERE}/fonts/{name}.otf', size)
BG1, BG2 = (8, 12, 28), (18, 28, 62)
TXT, SUB, MUTED = (255, 255, 255), (204, 212, 232), (140, 150, 178)
RED, GOLD, GREEN, BLUE = (230, 40, 55), (245, 190, 40), (40, 190, 110), (70, 140, 255)

def canvas():
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=tuple(int(BG1[i] + (BG2[i] - BG1[i]) * t) for i in range(3)))
    # faint diagonal stripes, sports-graphic feel
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    for x in range(-H, W, 90): od.polygon([(x, H), (x + 30, H), (x + 30 + H, 0), (x + H, 0)], fill=(255, 255, 255, 7))
    im = Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB')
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
    d = ImageDraw.Draw(im); lines = wrap(d, s, f, maxw)
    for i, ln in enumerate(lines): d.text((x, y + i * f.size * lh), ln, font=f, fill=fill)
    return y + len(lines) * f.size * lh

def topbar(im, label='AI FREE AGENCY', pill='BREAKING', pill_col=RED):
    d = ImageDraw.Draw(im); f = F('Inter-Bold', 28); tw = d.textlength(pill, font=f)
    d.rounded_rectangle((M, 96, M + tw + 36, 144), 8, fill=pill_col)
    d.text((M + 18, 120), pill, font=f, fill='white', anchor='lm')
    d.text((M + tw + 60, 120), label, font=F('Inter-Bold', 30), fill=SUB, anchor='lm')
    d.line((M, 170, M + CW, 170), fill=(60, 72, 110), width=2)

def logo(name, size):
    if name in ('elevenlabs', 'x'):
        tile = Image.new('RGBA', (size, size), (0, 0, 0, 255))
        mk = Image.open(f'{HERE}/{name}-mark.png').convert('RGBA').resize((int(size * .56),) * 2, Image.LANCZOS)
        tile.paste(mk, ((size - mk.width) // 2, (size - mk.height) // 2), mk); ic = tile
    else:
        ic = Image.open(f'{HERE}/{name}').convert('RGBA').resize((size, size), Image.LANCZOS)
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), int(size * .9), fill=255)
    ic.putalpha(m.resize((size, size), Image.LANCZOS)); return ic

def codex_comp():
    base = ImageOps.fit(Image.open(f'{HERE}/img-face-voice.jpg').convert('RGB'), (CW, 560), Image.LANCZOS, centering=(0.5, 0.25))
    bar = Image.open(f'{HERE}/img-aiusage.jpg').convert('RGB'); bw = CW - 60
    bar = bar.resize((bw, int(bar.height * bw / bar.width)), Image.LANCZOS)
    base.paste(bar, (30, 560 - bar.height - 30)); return base

def photo(im, name, y, h, pos=(0.5, 0.5), crop=None, w=CW, x=M):
    src = codex_comp() if name == 'codex-comp' else Image.open(f'{HERE}/{name}').convert('RGB')
    if crop: src = src.crop(crop)
    p = ImageOps.fit(src, (w, h), Image.LANCZOS, centering=pos)
    m = Image.new('L', (w * 3, h * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 3 - 1, h * 3 - 1), 60, fill=255)
    im.paste(p, (x, int(y)), m.resize((w, h), Image.LANCZOS))
    return y + h

def stamp(im, x, y, s, col, size=40, angle=-6):
    f = F('InterDisplay-ExtraBold', size); d0 = ImageDraw.Draw(im); tw = int(d0.textlength(s, font=f))
    t = Image.new('RGBA', (tw + 60, size + 44), (0, 0, 0, 0)); td = ImageDraw.Draw(t)
    td.rounded_rectangle((3, 3, tw + 56, size + 40), 10, outline=col + (255,), width=6, fill=(10, 14, 30, 210))
    td.text(((tw + 60) // 2, (size + 44) // 2), s, font=f, fill=col + (255,), anchor='mm')
    t = t.rotate(angle, expand=True, resample=Image.BICUBIC); im.paste(t, (int(x), int(y)), t)

def deal_row(im, y, logo_name, team, sub):
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((M, y, M + CW, y + 130), 24, fill=(24, 34, 70), outline=(60, 78, 130), width=2)
    av = ImageOps.fit(Image.open(f'{HERE}/img-face-avatar.jpg').convert('RGB'), (90, 90))
    mk = Image.new('L', (360, 360), 0); ImageDraw.Draw(mk).ellipse((0, 0, 359, 359), fill=255)
    im.paste(av, (M + 22, y + 20), mk.resize((90, 90), Image.LANCZOS))
    d.text((M + 132, y + 65), '×', font=F('Inter-Bold', 44), fill=MUTED, anchor='mm')
    lg = logo(logo_name, 90); im.paste(lg, (M + 154, y + 20), lg)
    d.text((M + 266, y + 42), team, font=F('InterDisplay-Bold', 40), fill=TXT, anchor='lm')
    d.text((M + 266, y + 92), sub, font=F('Inter-Medium', 28), fill=MUTED, anchor='lm')
    return y + 130

def quote(im, y, q, who, size=50, col=GOLD):
    f = F('InterDisplay-SemiBoldItalic', size); d = ImageDraw.Draw(im)
    lines = wrap(d, '“' + q + '”', f, CW - 40); hh = len(lines) * size * 1.25
    d.rounded_rectangle((M, y, M + 6, y + hh + 44), 3, fill=col)
    for i, ln in enumerate(lines): d.text((M + 34, y + i * size * 1.25), ln, font=f, fill=TXT)
    d.text((M + 34, y + hh + 8), who, font=F('Inter-Medium', 26), fill=MUTED)
    return y + hh + 52

def deal(pill, pill_col, logo_name, team, sub, status, status_col, img, img_h, body, q=None, who='', pos=(0.5, 0.5), crop=None):
    im = canvas(); topbar(im, pill=pill, pill_col=pill_col)
    y = deal_row(im, 200, logo_name, team, sub) + 28
    ytop = y; y = photo(im, img, y, img_h, pos, crop) + 30
    stamp(im, M + CW - 380, ytop + 24, status, status_col)
    y = text(im, M, y, body, F('Inter-Regular', 40), SUB, lh=1.3) + 26
    if q: y = quote(im, y, q, who)
    assert y < H - 70, (team, y)
    return im

def cover():
    im = canvas(); topbar(im)
    y = text(im, M, 210, 'every AI company is trying to sign xQc', F('InterDisplay-ExtraBold', 80), TXT, lh=1.06) + 20
    y = text(im, M, y, 'the free agency tracker, so far', F('Inter-Regular', 40), SUB) + 34
    y0 = y; y = photo(im, 'img-mocap.jpg', y, 820, pos=(0.5, 0.4)) + 24
    # logo strip over the photo
    x = M + 30
    for n in ['icon-claude.png', 'icon-chatgpt.png', 'elevenlabs']:
        lg = logo(n, 120); im.paste(lg, (x, int(y0 + 820 - 150)), lg); x += 140
    ImageDraw.Draw(im).text((M, y), 'xQc in a mocap suit, live on his stream', font=F('Inter-Regular', 26), fill=MUTED)
    return im

def iro():
    im = canvas(); topbar(im, pill='UNSIGNED', pill_col=BLUE)
    y = text(im, M, 210, 'nobody is raising your limits', F('InterDisplay-Bold', 70), TXT, lh=1.1) + 18
    y = text(im, M, y, "so get good with what you've got. 5 minutes a day of prompting practice: give it a goal, a limit, a finish line", F('Inter-Regular', 40), SUB, lh=1.3) + 40
    ph = Image.open(f'{HERE}/iro-match.png').convert('RGB'); ph = ph.crop((0, 180, ph.width, 180 + int(ph.width * 1.45)))
    pw, phh = 470, 680; ph = ph.resize((pw, phh), Image.LANCZOS)
    m = Image.new('L', (pw * 3, phh * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, pw * 3 - 1, phh * 3 - 1), 120, fill=255)
    im.paste(ph, (M, int(y)), m.resize((pw, phh), Image.LANCZOS))
    d = ImageDraw.Draw(im); cx, cy = M + pw + 40, int(y) + 190; cw = CW - pw - 40
    d.rounded_rectangle((cx, cy, cx + cw, cy + 200), 26, fill=(24, 34, 70), outline=(60, 78, 130), width=2)
    ic = logo('icon.png', 120); im.paste(ic, (cx + 24, cy + 40), ic)
    d.text((cx + 166, cy + 52), 'Iro AI', font=F('Inter-SemiBold', 36), fill=TXT)
    d.text((cx + 166, cy + 98), 'Learn AI Skills', font=F('Inter-Regular', 28), fill=MUTED)
    d.rounded_rectangle((cx + 166, cy + 140, cx + 276, cy + 182), 21, fill=BLUE)
    d.text((cx + 221, cy + 161), 'GET', font=F('Inter-Bold', 24), fill='white', anchor='mm')
    stamp(im, cx + 20, cy - 130, 'FREE AGENT: YOU', BLUE, size=36)
    return im

def outro():
    im = canvas(); topbar(im, pill='RUMORS', pill_col=GOLD)
    y = text(im, M, 210, 'who signs him next?', F('InterDisplay-ExtraBold', 80), TXT, lh=1.06) + 30
    y = photo(im, 'kitchenette.png', y, 620, pos=(0.35, 0.5)) + 26
    y = text(im, M, y, 'he is already on his next AI-built game: a horror game called Hank, set in a flooding office. he is not slowing down.', F('Inter-Regular', 38), SUB, lh=1.3) + 34
    x = M
    for n in ['icon-gemini.png']:
        lg = logo(n, 100); im.paste(lg, (x, int(y)), lg); x += 120
    d = ImageDraw.Draw(im)
    for s in ['Grok?', 'Meta?']:
        f = F('InterDisplay-Bold', 40); tw = d.textlength(s, font=f)
        d.rounded_rectangle((x, y + 10, x + tw + 50, y + 90), 40, fill=(24, 34, 70), outline=(60, 78, 130), width=2)
        d.text((x + 25 + tw / 2, y + 50), s, font=f, fill=TXT, anchor='mm'); x += tw + 70
    text(im, M, y + 130, 'comment your pick', F('InterDisplay-Bold', 46), GOLD)
    return im

S = [
 cover(),
 deal('SIGNED', GREEN, 'icon-claude.png', 'Claude', 'Anthropic · first to sign, Dec 8', 'FIRST CONTRACT', GREEN,
      'img-face-hero.jpg', 560, 'he drew roads and islands on a map, handed it to Claude Code, and it built a Roblox shooter called Rot Run',
      q='Let Claude cook.', who='xQc on stream', pos=(0.5, 0.5)),
 iro(),
 deal('TRANSFER', GOLD, 'icon-chatgpt.png', 'OpenAI Codex', 'takes over from Claude · Dec 12', 'TRANSFER', GOLD,
      'img-handoff.jpg', 470, 'mid-stream he had Codex take over running his Roblox build from Claude. then the Codex lead showed him how to run up to 128 agents at once:',
      q='This will destroy your usage.', who='Thibault Sottiaux, Codex lead, on X'),
 deal('PROMOTED', BLUE, 'icon-chatgpt.png', 'Astra', 'OpenAI model · now team captain', 'CAPTAIN', BLUE,
      'img-livewall.jpg', 470, 'he split his agents into departments, cut the weak ones and made Astra the lead',
      q='The Avengers are now assembled.', who='xQc on stream'),
 deal('DONE DEAL', GREEN, 'elevenlabs', 'ElevenLabs', '11 million credits sent', 'SOUND DEPT', GREEN,
      'img-roll-stand.jpg', 560, 'an ElevenLabs employee said they sent him 11 million credits. he used them for a narrator, sound effects and music',
      q='Low key, you cooked heavy on that music.', who='xQc, quoted by ElevenLabs', pos=(0.5, 0.0)),
 deal('SCOUTING', GOLD, 'x', 'the scouts', 'AI engineers on X', 'MILLIONS OF VIEWS', GOLD,
      'codex-comp', 560, 'an AI engineer posted his clip with two words, it hit millions of views, then joined his stream to coach him:',
      q='generational prompter', who='Lauren Tan, on X', pos=(0.5, 0.3)),
 outro(),
]
for i, im in enumerate(S, 1): im.save(f'{OUT}/slide-{i:02d}.png')
print('rendered', len(S))
