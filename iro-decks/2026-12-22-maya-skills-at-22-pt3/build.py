# Maya Tue Dec 22: part 3 (same look, 6 new skills); the cover now has a person standing in front of the 22.
# Maya Mon Dec 21: part 2 of the Dec 19 deck (same look, fresh set, 'part 2' pill on the cover).
# Maya Sat Dec 19, NEW TEST: advice pinned to an age. "skills to learn at 22 so you're not behind at 30".
# Same pale-page, thin-type look as Maya's emoji tier lists (Inter Display ExtraLight, Fluent 3D icons), text-light.
# One skill per slide: icon, skill, "at 22" (what you do) and "at 30" (what you get). Iro on slide 4 as "5 min of learning".
# Run: python3 build.py  (reads deck.json, em/ and assets/ next to this file; writes slide-01.jpg ... and deck.json render info)
import json, os, datetime
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1350
BG = (244, 239, 231); INK = (20, 18, 14); SOFT = (120, 110, 98); PILL = (226, 216, 200)
def FD(w, s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf', s)
cfg = json.load(open(os.path.join(HERE, 'deck.json')))

def icon(name, size):
    if name == 'iro':
        im = Image.open(os.path.join(HERE, 'assets/iro-4.0-app-icon-d1-bold-violet.png')).convert('RGBA').resize((size, size), Image.LANCZOS)
        m = Image.new('L', (size * 4, size * 4), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * 0.225), fill=255)
        im.putalpha(m.resize((size, size), Image.LANCZOS)); return im
    im = Image.open(os.path.join(HERE, 'em', name + '.png')).convert('RGBA'); im = im.crop(im.getbbox())
    s = size / max(im.size)
    return im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)

def centered(d, y, text, font, fill=INK):
    d.text((W / 2, y), text, font=font, fill=fill, anchor='ms')

def wrap(d, text, font, width):
    out, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) <= width or not cur: cur = t
        else: out.append(cur); cur = w
    if cur: out.append(cur)
    return out

def cover(out):
    img = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(img)
    c = cfg['cover']
    centered(d, 300, c[0], FD('ExtraLight', 112))
    f22 = FD('ExtraLight', 560)
    for ch, cx in zip(c[1], (W / 2 - 165, W / 2 + 165)): d.text((cx, 830), ch, font=f22, fill=INK, anchor='ms')
    p = Image.open(os.path.join(HERE, 'src/cover-person.png')).convert('RGBA'); s = 470 / p.height
    p = p.resize((int(p.width * s), 470), Image.LANCZOS); img.paste(p, (int(W / 2 - p.width / 2), 831 - p.height), p)
    for i, ln in enumerate(c[2]):
        centered(d, 1010 + i * 98, ln, FD('ExtraLight', 88))
    if cfg.get('part'):
        fp2 = FD('Light', 44); tw = d.textlength(cfg['part'], font=fp2)
        d.rounded_rectangle((W / 2 - tw / 2 - 34, 96, W / 2 + tw / 2 + 34, 162), 33, fill=PILL)
        d.text((W / 2, 129), cfg['part'], font=fp2, fill=INK, anchor='mm')
    img.save(out, quality=95)

def balanced(d, text, font, width):
    # wrap, then even out two-line titles so one word isn't left alone
    lines = wrap(d, text, font, width)
    if len(lines) == 2:
        words = text.split(); best = None
        for k in range(1, len(words)):
            a, b = ' '.join(words[:k]), ' '.join(words[k:])
            wa, wb = d.textlength(a, font=font), d.textlength(b, font=font)
            if max(wa, wb) <= width and (best is None or abs(wa - wb) < best[0]): best = (abs(wa - wb), [a, b])
        if best: lines = best[1]
    return lines

def skill(i, s, out, footer=None):
    img = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(img)
    d.text((100, 190), f'{i:02d}', font=FD('ExtraLight', 64), fill=SOFT, anchor='ls')
    fn = FD('ExtraLight', 88); fp = FD('Light', 36); ft = FD('ExtraLight', 50)
    title = balanced(d, s['skill'], fn, W - 180)
    rows = [(tag, wrap(d, text, ft, W - 100 - 300)) for tag, text in (('at 22', s['at22']), ('at 30', s['at30']))]
    icon_h = 300
    h = icon_h + 70 + 100 * len(title) + (44 if s.get('note') else 0) + 50 + sum(62 * len(l) + 50 for _, l in rows)
    top = 250 + (1130 - 250 - h) // 2
    ic = icon(s['icon'], 300 if s['icon'] != 'iro' else 270)
    img.paste(ic, ((W - ic.width) // 2, top + (icon_h - ic.height) // 2), ic)
    y = top + icon_h + 70 + 70
    for ln in title:
        centered(d, y, ln, fn); y += 100
    if s.get('note'):
        centered(d, y - 34, s['note'], FD('ExtraLight', 46), SOFT); y += 44
    y += 40
    for tag, lines in rows:
        d.rounded_rectangle((100, y - 46, 258, y + 10), 28, fill=PILL)
        d.text((179, y - 18), tag, font=fp, fill=INK, anchor='mm')
        for k, ln in enumerate(lines):
            d.text((295, y + k * 62), ln, font=ft, fill=INK, anchor='ls')
        y += 62 * len(lines) + 50
    if footer:
        centered(d, 1235, footer, FD('ExtraLight', 58))
    img.save(out, quality=95)

outs = ['slide-01.jpg']; cover(os.path.join(HERE, outs[0]))
for i, s in enumerate(cfg['skills'], start=1):
    fn = f'slide-{i + 1:02d}.jpg'; outs.append(fn)
    skill(i, s, os.path.join(HERE, fn), cfg['footer'] if i == len(cfg['skills']) else None)
json.dump({'rendered_at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'slides': outs, 'size': [W, H]},
          open(os.path.join(HERE, 'render.json'), 'w'), indent=1)
print('rendered', outs)
