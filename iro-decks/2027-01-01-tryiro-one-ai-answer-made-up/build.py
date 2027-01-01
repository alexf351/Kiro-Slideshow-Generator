# @tryiro Fri Jan 1 2027: "one of these AI answers is made up", 8 slides 1080x1440. Five lettered answers, one false (C), Iro hint on slide 4.
# Run: python3 build.py  (reads deck.json and art/; writes slide-01.jpg to slide-08.jpg)
import json, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); W,HT=1080,1440; INK=(22,21,26); GREY=(112,108,116); CX=510
cfg=json.load(open(H+'/deck.json'))
def F(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf',s)
def T(d,x,y,s,f,c,tr=-0.02,a='m'):
    w=f.getlength(s)+tr*f.size*(len(s)-1); x=x-w/2 if a=='m' else x
    for i,ch in enumerate(s): d.text((x+f.getlength(s[:i+1])-f.getlength(ch)+tr*f.size*i,y),ch,font=f,fill=c,anchor='ls')
    assert w<=920,(s,w); return w
def box(im,x,y,w,h,r,col):
    m=Image.new('L',(w*4,h*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,w*4-1,h*4-1),radius=r*4,fill=255); im.paste(Image.new('RGB',(w,h),col),(x,y),m.resize((w,h),Image.LANCZOS))
def art(im,name,cx,cy,b):
    p=Image.open(f'{H}/art/{name}.png').convert('RGBA'); p=p.crop(p.getbbox())
    if name=='iro-icon':
        m=Image.new('L',p.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,p.width-1,p.height-1),radius=int(p.width*.225),fill=255); p.putalpha(m)
    k=min(b/p.width,b/p.height); p=p.resize((round(p.width*k),round(p.height*k)),Image.LANCZOS); im.paste(p,(round(cx-p.width/2),round(cy-p.height/2)),p)
def badge(im,cx,cy,s,size=112,fg=(255,255,255),bg=INK):
    f=F('SemiBold',round(size*.56)); w=max(size,round(f.getlength(s)+size*(.7 if len(s)>1 else 0))); box(im,round(cx-w/2),round(cy-size/2),w,size,size//2,bg); ImageDraw.Draw(im).text((cx,cy),s,font=f,fill=fg,anchor='mm')
def wrap(s,f,w):
    L=[]
    for t in s.split():
        if L and f.getlength(L[-1]+' '+t)<=w: L[-1]+=' '+t
        else: L.append(t)
    return L
c=cfg['cover']; im=Image.new('RGB',(W,HT),tuple(c['bg'])); d=ImageDraw.Draw(im)
for t,y in zip(c['lines'],(222,352,482)): T(d,CX,y,t,F('SemiBold',c['size']),INK,-0.035)
T(d,CX,568,c['sub'],F('Regular',46),GREY)
for a in c['art']: art(im,*a)
for s,x,y in c['letters']: badge(im,x,y,s,72)
im.save(H+'/slide-01.jpg',quality=95); n=2
for s in cfg['slides']:
    im=Image.new('RGB',(W,HT),tuple(s['bg'])); d=ImageDraw.Draw(im)
    badge(im,CX,190,s['tag'])
    for a in s['art']: art(im,*a)
    f=F('Medium',43); w=round(f.getlength(s['q']))+80; assert w<=860; x1=940
    box(im,x1-w,690,w,104,48,INK); d.text((x1-w/2,742),s['q'],font=f,fill=(255,255,255),anchor='mm')
    f=F('Medium',50); L=wrap(s['a'],f,740); h=len(L)*66+76; box(im,80,830,840,h,48,(255,255,255))
    for i,l in enumerate(L): d.text((126,830+38+33+66*i),l,font=f,fill=INK,anchor='lm')
    if s.get('ask'): T(d,CX,1240,s['ask'],F('SemiBold',50),INK)
    im.save(f'{H}/slide-{n:02d}.jpg',quality=95); n+=1
s=cfg['reveal']; im=Image.new('RGB',(W,HT),tuple(s['bg'])); d=ImageDraw.Draw(im); w1=(255,255,255); g=(176,172,182)
T(d,CX,210,'the made-up one was',F('Medium',50),g); badge(im,CX,350,s['big'],190,INK,(250,219,126))
for t,y in zip(s['lines'],(590,710)): T(d,CX,y,t,F('SemiBold',112),w1,-0.035)
for i,t in enumerate(s['body']): T(d,CX,815+58*i,t,F('Regular',42),g,-0.01)
for i,t in enumerate(s['rest']): T(d,CX,1060+66*i,t,F('SemiBold',50),w1)
T(d,CX,1250,s['ask'],F('Regular',46),g)
im.save(f'{H}/slide-{n:02d}.jpg',quality=95)
