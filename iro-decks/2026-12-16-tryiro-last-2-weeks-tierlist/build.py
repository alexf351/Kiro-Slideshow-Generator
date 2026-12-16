# @tryiro: tier list of the last 2 weeks of 2026 at work, in Maya's 2-slide tier list look (copied from the Dec 14 career moves deck).
# App cells use real App Store icons from apps/ (rounded the same way); F-row extras use Fluent emoji from em/.
# Run: python3 build.py  (reads deck.json, template/ and em/ next to this file; writes slide-01.png and slide-02.png)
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
def put_center(img,txt,font,cx,top,color=INK,sx=1.0):
    m=text_img(txt,font,color,sx); b=font.getbbox(txt)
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
def load_app(name, inset=0.035):
    import glob
    fn=glob.glob(HERE+'/apps/'+name+'.*')[0]
    im=Image.open(fn).convert('RGB'); w,h=im.size; k=int(min(w,h)*inset)
    im=im.crop((k,k,w-k,h-k)).resize((300,300),Image.LANCZOS)
    m=Image.new('L',(1200,1200),0); ImageDraw.Draw(m).rounded_rectangle((0,0,1199,1199),radius=270,fill=255)
    im=im.convert('RGBA'); im.putalpha(m.resize((300,300),Image.LANCZOS)); return im
def load_icon(name):
    if name.startswith('app:'):
        n=name[4:].split('@'); return load_app(n[0], float(n[1]) if len(n)>1 else 0.035)
    if name in CROPS:
        c=CROPS[name]
        if name=='iro':
            m=Image.new('L',(360,360),0); ImageDraw.Draw(m).rounded_rectangle((0,0,359,359),radius=80,fill=255)
            im=tpl2.crop((279,244,369,334)).convert('RGBA'); im.putalpha(m.resize((90,90),Image.LANCZOS)); return im
        return alpha_from_bg(c)
    im=Image.open(EM+name+'.png').convert('RGBA'); return im.crop(im.getbbox())

# ---------- slide 1
c=tpl1.copy(); d=ImageDraw.Draw(c)
brain=tpl1.crop((330,330,752,796))
d.rectangle((0,0,1080,1350),fill=BG)
br=np.array(brain.convert('HSV')).astype(int)
rgb=np.array(brain).astype(int); isbg=np.abs(rgb-np.array(BG)).sum(2)<40
br[...,0]=(br[...,0]+int(cfg['hue']*255/360))%256
nb=Image.fromarray(br.astype('uint8'),'HSV').convert('RGB')
nbarr=np.array(nb); nbarr[isbg]=BG; nb=Image.fromarray(nbarr)
if cfg.get('flip'): nb=nb.transpose(Image.FLIP_LEFT_RIGHT)
c.paste(nb,(330,330))
t=cfg['cover']
put_center(c,t[0],FD('ExtraLight',176),541,122)
put_center(c,t[1],FD('ExtraLight',cfg.get('big_size',190)),541,872)
put_center(c,t[2],FD('ExtraLight',135),541,1061)
c.save(OUT+'/slide-01.png')

# ---------- slide 2
s=tpl2.copy(); d=ImageDraw.Draw(s)
d.rectangle((0,0,1080,232),fill=BG); d.rectangle((0,1222,1080,1350),fill=BG)
rows=[(237,386),(388,537),(539,688),(690,839),(841,990),(1067,1216)]
tiercol=[(253,1,0),(255,158,61),(250,219,126),(251,255,108),(187,252,132),(134,133,237)]
subcol=[(130,10,0),(125,34,0),(120,95,40),(115,118,30),(70,120,45),(11,18,37)]
lab=FI('Light',27); sub=FI('Light',20); lab_small=FI('Light',22)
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
        for L,tp in zip(lines,tops):
            f=lab_small if (L.startswith('(') and cell['icon']=='app:iro') else lab  # Dec 14: softer "(apps like Iro)" line
            sx=1.0; w=f.getbbox(L)[2]
            if w*0.95>160: sx=160/w
            else: sx=0.95
            put_center(s,L,f,x0+85,tp+(3 if f is lab_small else 0),INK,sx)
        ic=load_icon(cell['icon'])
        boxh=tops[0]-(y0+8)-4; boxw=150; mx=cell.get('max',100)
        sc=min(boxw/ic.width,boxh/ic.height,mx/max(ic.width,ic.height))
        ic=ic.resize((max(1,int(ic.width*sc)),max(1,int(ic.height*sc))),Image.LANCZOS)
        s.paste(ic,(int(x0+85-ic.width/2),int(y0+8+(boxh-ic.height)/2)),ic)
    # redraw grid lines just in case
put_left(s,cfg['header'],FD('ExtraLight',64),120,113)
put_left(s,cfg['footer'],FD('ExtraLight',56),122,1270,INK,0.9)
s.save(OUT+'/slide-02.png')
