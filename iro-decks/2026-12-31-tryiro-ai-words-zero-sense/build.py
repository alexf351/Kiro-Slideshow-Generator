# @tryiro Thu Dec 31 2026: "why AI words make zero sense", 9 slides 1080x1440. Each word: what it sounds like, then what it means. Iro slide 3.
# Run: python3 build.py  (reads deck.json and art/; writes slide-01.jpg to slide-09.jpg)
import json, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); W,HT=1080,1440; INK=(22,21,26); GREY=(112,108,116); CX=510
cfg=json.load(open(H+'/deck.json'))
def F(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf',s)
def T(d,x,y,s,f,c,tr=-0.02,a='m'):
    w=f.getlength(s)+tr*f.size*(len(s)-1); x=x-w/2 if a=='m' else x
    for i,ch in enumerate(s): d.text((x+f.getlength(s[:i+1])-f.getlength(ch)+tr*f.size*i,y),ch,font=f,fill=c,anchor='ls')
    assert w<=900,(s,w); return w
def art(im,name,cx,cy,box,rot=0):
    p=Image.open(f'{H}/art/{name}.png').convert('RGBA'); p=p.crop(p.getbbox())
    if rot: p=p.rotate(rot,Image.BICUBIC,expand=True)
    k=min(box/p.width,box/p.height,1); p=p.resize((round(p.width*k),round(p.height*k)),Image.LANCZOS); im.paste(p,(round(cx-p.width/2),round(cy-p.height/2)),p)
def pill(d,cx,y,s,f,fg,bg):
    w=round(f.getlength(s)+56); m=Image.new('L',(w*4,248),0); ImageDraw.Draw(m).rounded_rectangle((0,0,w*4-1,247),radius=124,fill=255); m=m.resize((w,62),Image.LANCZOS); d._image.paste(Image.new('RGB',m.size,bg),(round(cx-w/2),y),m); d.text((cx,y+31),s,font=f,fill=fg,anchor='mm')
c=cfg['cover']; im=Image.new('RGB',(W,HT),tuple(c['bg'])); d=ImageDraw.Draw(im)
for t,y in zip(c['lines'],(238,372)): T(d,540,y,t,F('SemiBold',c['size']),INK,-0.035)
for a in c['art']: art(im,*a)
for t,x,y in c['words']: pill(d,x,y,t,F('Medium',38),INK,(255,255,255))
im.save(H+'/slide-01.jpg',quality=95)
for n,s in enumerate(cfg['slides'],2):
    im=Image.new('RGB',(W,HT),tuple(s['bg'])); d=ImageDraw.Draw(im)
    f=170
    while F('SemiBold',f).getlength(s['word'])*0.965>860: f-=2
    T(d,CX,268,s['word'],F('SemiBold',f),INK,-0.035)
    for a in s['art']: art(im,*a)
    if s.get('arrow'):
        x,y=s['arrow']; d.line((x-34,y,x+22,y),fill=INK,width=9); d.polygon([(x+16,y-20),(x+46,y),(x+16,y+20)],fill=INK)
    pill(d,CX,722,'sounds like',F('Medium',34),GREY,(255,255,255)); T(d,CX,856,s['sounds'],F('Medium',62),INK)
    d.line((CX-430,908,CX+430,908),fill=(205,200,208),width=3)
    pill(d,CX,944,'actually means',F('Medium',34),(255,255,255),INK)
    L=s['means']; y=1074
    if s.get('icon'):
        p=Image.open(H+'/art/iro-icon.png').convert('RGBA').resize((150,150),Image.LANCZOS); m=Image.new('L',(600,600),0); ImageDraw.Draw(m).rounded_rectangle((0,0,599,599),radius=134,fill=255); m=m.resize((150,150),Image.LANCZOS)
        ws=max(F('SemiBold',54).getlength(l) for l in L)*0.98; x0=CX-(ws+182)/2; im.paste(p,(round(x0),1034),m)
        for l in L: T(d,x0+182,y+16,l,F('SemiBold',54),INK,-0.02,'l'); y+=68
    else:
        for l in L: T(d,CX,y,l,F('SemiBold',54),INK); y+=68
    if s.get('ask'): T(d,CX,1250,s['ask'],F('Regular',42),GREY)
    im.save(f'{H}/slide-{n:02d}.jpg',quality=95)
