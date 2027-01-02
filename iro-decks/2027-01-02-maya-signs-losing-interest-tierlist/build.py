# Maya Sat Jan 2: same 2-slide tier list as iro-decks/2027-01-01-maya-talking-stage-green-flags-pt2-tierlist, new cover person and items.
# Maya Fri Jan 1: same 2-slide tier list as iro-decks/2026-12-30-maya-relationship-green-flags-tierlist, new cover person and items.
# Maya Wed Dec 30: same 2-slide tier list as iro-decks/2026-12-29-maya-2027-ins-and-outs-tierlist, new cover person and items.
# Maya Tue Dec 29: same 2-slide tier list as iro-decks/2026-12-28-maya-hobbies-2027-tierlist, new cover person and items.
# Maya Mon Dec 28: same 2-slide tier list as iro-decks/2026-12-27-maya-doing-better-than-you-think-tierlist, new cover person and items.
# Maya Sat Dec 26: same 2-slide tier list as iro-decks/2026-12-25-maya-regret-not-doing-in-your-20s-tierlist, new cover person and items.
# Maya Fri Dec 25: same 2-slide tier list as iro-decks/2026-12-24-maya-not-wasting-your-20s-tierlist, new cover person and items.
# Maya Thu Dec 24: same 2-slide tier list as iro-decks/2026-12-23-maya-attractive-hobbies-tierlist, new cover person and items.
# Maya Wed Dec 23: same 2-slide tier list as iro-decks/2026-12-22-maya-first-date-green-flags-tierlist, new cover person and items.
# Maya Sun Dec 20: copy of @ben.growth999 "things that waste your 20s" tier list (same 2-slide tier list look).
# Copied from the Dec 18 5-minute dopamine deck; slide 1 now uses a person cover (src/cover-person.png) instead of the brain.
# Run: python3 build.py  (reads deck.json, template/ and em/ next to this file; writes slide-01.jpg and slide-02.jpg)
import json, sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE=os.path.dirname(os.path.abspath(__file__)); T=HERE+'/template/'; EM=HERE+'/em/'
BG=(237,242,235); INK=(14,18,12)
def FD(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf',s)
def FI(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
cfg=json.load(open(HERE+'/deck.json')); OUT=HERE
tpl1=Image.open(T+'slide-01.png').convert('RGB'); tpl2=Image.open(T+'slide-02.png').convert('RGB')

def text_img(txt,font,color,sx=1.0):
    b=font.getbbox(txt); w=b[2]+4; h=font.size*2
    m=Image.new('L',(w,h),0); ImageDraw.Draw(m).text((2,0),txt,font=font,fill=255)
    m=m.crop((0,0,w,h))
    if sx!=1.0: m=m.resize((max(1,int(w*sx)),h),Image.LANCZOS)
    return m
def put_mask(img,m,x,y,color):
    img.paste(Image.new('RGB',m.size,color),(int(x),int(y)),m)
def put_center(img,txt,font,cx,top,color=INK,sx=1.0,ref=None):   # ref: line up on this letter's top so labels share a baseline
    m=text_img(txt,font,color,sx); b=font.getbbox(ref or txt)
    put_mask(img,m,cx-m.width/2,top-b[1],color)
def put_left(img,txt,font,x,top,color=INK,sx=1.0):
    m=text_img(txt,font,color,sx); b=font.getbbox(txt)
    put_mask(img,m,x-2,top-b[1],color)

def alpha_from_bg(crop):
    a=np.array(crop).astype(int); d=np.abs(a-np.array(BG)).sum(2)
    al=np.clip((d-12)*6,0,255).astype('uint8')
    im=crop.convert('RGBA'); im.putalpha(Image.fromarray(al)); return im.crop(im.getbbox())
# reusable crops from template
CROPS={'iro':tpl2.crop((276,241,372,337)),
       'instagram':tpl2.crop((612,697,722,781)),
       'youtube':tpl2.crop((420,697,570,790)),
       'reels':tpl2.crop((600,1080,730,1186))}
def load_icon(name):
    if name=='iro':   # Iro 4.0 app icon at full size
        im=Image.open(HERE+'/assets/iro-4.0-app-icon-d1-bold-violet.png').convert('RGBA').resize((360,360),Image.LANCZOS)
        m=Image.new('L',(1440,1440),0); ImageDraw.Draw(m).rounded_rectangle((0,0,1439,1439),radius=324,fill=255)
        im.putalpha(m.resize((360,360),Image.LANCZOS)); return im
    if name in CROPS:
        c=CROPS[name]
        if name=='iro':
            m=Image.new('L',(360,360),0); ImageDraw.Draw(m).rounded_rectangle((0,0,359,359),radius=80,fill=255)
            im=tpl2.crop((279,244,369,334)).convert('RGBA'); im.putalpha(m.resize((90,90),Image.LANCZOS)); return im
        return alpha_from_bg(c)
    im=Image.open(EM+name+'.png').convert('RGBA'); return im.crop(im.getbbox())

# ---------- slide 1 (person cover)
c=Image.new('RGB',(1080,1350),BG); dc=ImageDraw.Draw(c)
p=Image.open(HERE+'/src/cover-person.png').convert('RGBA'); ph=cfg['person_h']; k=ph/p.height
p=p.resize((int(p.width*k),ph),Image.LANCZOS); px=int(cfg['person_cx']-p.width/2)
if cfg.get('ledge'):   # thin line she walks on (the park bench was cut out); x from/to around the cover centre, y in cutout pixels
    x0,x1,ly=cfg['ledge']; yy=cfg['person_top']+int(ly*k); dc.line((541+x0,yy,541+x1,yy),fill=INK,width=3)
c.paste(p,(px,cfg['person_top']),p)
for txt,sz,y in zip(cfg['cover'],cfg['sizes'],cfg['base']):
    dc.text((541,y),txt,font=FD('ExtraLight',sz),fill=INK,anchor='ms')
if cfg.get('tag'): dc.text((541,cfg['tag_base']),cfg['tag'],font=FD('ExtraLight',cfg['tag_size']),fill=INK,anchor='ms')
c.save(OUT+'/slide-01.jpg',quality=95)

# ---------- slide 2
s=tpl2.copy(); d=ImageDraw.Draw(s)
d.rectangle((0,0,1080,232),fill=BG); d.rectangle((0,1222,1080,1350),fill=BG)
rows=[(237,386),(388,537),(539,688),(690,839),(841,990),(1067,1216)]
tiercol=[(253,1,0),(255,158,61),(250,219,126),(251,255,108),(187,252,132),(134,133,237)]
subcol=[(130,10,0),(125,34,0),(120,95,40),(115,118,30),(70,120,45),(11,18,37)]
lab=FI('Light',27); sub=FI('Light',20)
for ri,(y0,y1) in enumerate(rows):
    d.rectangle((84,y0+116,237,y1-1),fill=tiercol[ri])
    put_center(s,cfg['subs'][ri],sub,160,y1-26,subcol[ri],0.95)
    for ci in range(4):
        x0=240+170*ci; x1=x0+170
        if ri==5 and ci==3: continue   # keep "? your option (comment)"
        d.rectangle((x0,y0,x1-1,y1-1),fill=BG)
        cell=cfg['tiers'][ri][ci]; lines=cell['label'].split('\n')
        pitch=27
        last_top=y1-31
        tops=[last_top-pitch*(len(lines)-1-i) for i in range(len(lines))]
        if cell.get('note'):   # smaller note under a one-line label, e.g. "(apps like iro)"
            lines=[cell['label'],cell['note']]
            tops=[y1-31-27,y1-29]
            fonts=[FI('Light',cell.get('label_size',24)),FI('Light',21)]
        else:
            fonts=[lab]*len(lines)
        for L,tp,fnt in zip(lines,tops,fonts):
            sx=1.0; w=fnt.getbbox(L)[2]
            if w*0.95>160: sx=160/w
            else: sx=0.95
            put_center(s,L,fnt,x0+85,tp,INK,sx,'h')
        ic=load_icon(cell['icon'])
        boxh=tops[0]-(y0+8)-4; boxw=150; mx=cell.get('max',100)
        sc=min(boxw/ic.width,boxh/ic.height,mx/max(ic.width,ic.height))
        ic=ic.resize((max(1,int(ic.width*sc)),max(1,int(ic.height*sc))),Image.LANCZOS)
        s.paste(ic,(int(x0+85-ic.width/2),int(y0+8+(boxh-ic.height)/2)),ic)
    # redraw grid lines just in case
put_left(s,cfg['header'],FD('ExtraLight',64),120,113)
put_left(s,cfg['footer'],FD('ExtraLight',56),122,1270,INK,0.9)
s.save(OUT+'/slide-02.jpg',quality=95)
