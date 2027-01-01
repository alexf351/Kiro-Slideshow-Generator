# @tryiro Fri Jan 1 2027: "things streamers said to their AI", 2-slide emoji tier list, 18 real lines from 6 streamers, sources in credits.md. No Iro.
# Same layout as iro-decks/2026-12-31-tryiro-xqc-tierlist-pt3; new lines, icons and cover.
# Run: python3 build.py  (reads deck.json, template/, src/ and em/; writes slide-01.jpg and slide-02.jpg)
import json, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); BG=(237,242,235); INK=(14,18,12)
def FD(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf',s)
def FI(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
cfg=json.load(open(H+'/deck.json')); tpl=Image.open(H+'/template/slide-02.png').convert('RGB')
# ---------- slide 1
c=Image.new('RGB',(1080,1350),BG); d=ImageDraw.Draw(c)
p=Image.open(H+'/src/cover-person.png').convert('RGBA'); k=cfg['person_h']/p.height
p=p.resize((round(p.width*k),cfg['person_h']),Image.LANCZOS); c.paste(p,(int(cfg['person_cx']-p.width/2),cfg['person_top']),p)
for t,s,y in zip(cfg['cover'],cfg['sizes'],cfg['base']): d.text((541,y),t,font=FD('ExtraLight',s),fill=INK,anchor='ms')
c.save(H+'/slide-01.jpg',quality=95)
# ---------- slide 2
s=tpl.copy(); d=ImageDraw.Draw(s)
opt=tpl.crop((752,1069,919,1215))
d.rectangle((0,0,1080,232),fill=BG); d.rectangle((0,1222,1080,1350),fill=BG)
rows=[(237,386),(388,537),(539,688),(690,839),(841,990),(1067,1216)]
tier=[(253,1,0),(255,158,61),(250,219,126),(251,255,108),(187,252,132),(134,133,237)]
subc=[(70,0,0),(80,20,0),(80,60,10),(75,78,10),(30,75,15),(11,18,37)]
CW=227
for r,(y0,y1) in enumerate(rows):
    d.rectangle((84,y0+116,237,y1-1),fill=tier[r])
    d.text((160,y1-16),cfg['subs'][r],font=FI('Medium',21),fill=subc[r],anchor='ms')
    d.rectangle((240,y0,920,y1-1),fill=BG)
    for i in range(3):
        cx=240+CW*i+CW//2; cell=cfg['tiers'][r][i]
        if cell is None: s.paste(opt,(cx-opt.width//2,y0+2)); continue
        L=list(cell['q'])
        if not cell.get('plain'): L[0]='\u201c'+L[0]; L[-1]+='\u201d'   # plain = no quotation marks, for a line nobody could confirm
        items=[(t,FD('Regular',cell.get('size',25)),INK) for t in L]
        if cell.get('note'): items.append((cell['note'],FD('Regular',22),(95,100,92)))
        pitch=27; base=y1-13; top=base-pitch*(len(items)-1)-19
        for j,(t,f,col) in enumerate(items):
            w=f.getlength(t); sx=min(0.96,(CW-9)/w); assert sx>0.9,(t,w)   # same light squeeze as the earlier tier lists
            m=Image.new('L',(int(w)+8,60),0); ImageDraw.Draw(m).text((4,40),t,font=f,fill=255,anchor='ls'); m=m.resize((round(m.width*sx),60),Image.LANCZOS)
            s.paste(Image.new('RGB',m.size,col),(round(cx-m.width/2),base-pitch*(len(items)-1-j)-40),m)
        ic=Image.open(H+'/em/'+cell['icon']+'.png').convert('RGBA')
        if cell['icon']=='iro': mk=Image.new('L',ic.size,0); ImageDraw.Draw(mk).rounded_rectangle((0,0,ic.width-1,ic.height-1),radius=int(ic.width*.225),fill=255); ic.putalpha(mk)
        ic=ic.crop(ic.getbbox())
        box=min(top-(y0+6)-5,88); q=min(box/ic.height,100/ic.width)
        ic=ic.resize((round(ic.width*q),round(ic.height*q)),Image.LANCZOS)
        s.paste(ic,(cx-ic.width//2,int(y0+6+(top-5-y0-6-ic.height)/2)),ic)
d.text((120,132),cfg['header'],font=FD('ExtraLight',64),fill=INK,anchor='ls')
d.text((122,206),cfg['legend'],font=FI('Regular',28),fill=(70,76,66),anchor='ls')
d.text((122,1312),cfg['footer'],font=FD('ExtraLight',56),fill=INK,anchor='ls')
s.save(H+'/slide-02.jpg',quality=95)
