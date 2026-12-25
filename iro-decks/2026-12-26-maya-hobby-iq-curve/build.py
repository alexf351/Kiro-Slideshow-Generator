# Maya Sat Dec 26 TEST: copy of @ben.growth999's "what your hobby says about your IQ" bell curve (2 slides, 1080x1440).
# Run: python3 build.py  (reads deck.json, em/, src/ and assets/ next to this file; writes slide-01.jpg and slide-02.jpg)
import json, math, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); W,HT=1080,1440
BG=(241,238,232); INK=(24,23,21); RED=(196,74,62); BLUE=(43,116,180); GREY=(140,136,128)
cfg=json.load(open(H+'/deck.json'))
def F(w,s,d=True): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter{'Display' if d else ''}-{w}.otf",s)
def text(dr,x,y,s,f,fill,tr=0.0,a='l'):      # tracked text on a baseline; tr is in em
    w=f.getlength(s)+tr*f.size*(len(s)-1)
    if a=='m': x-=w/2
    if a=='r': x-=w
    for i,ch in enumerate(s):
        dr.text((x+f.getlength(s[:i+1])-f.getlength(ch)+tr*f.size*i,y),ch,font=f,fill=fill,anchor='ls')
    return w
def paste(im,p,cx,bottom,h=None,w=None):
    k=(h/p.height) if h else (w/p.width)
    p=p.resize((round(p.width*k),round(p.height*k)),Image.LANCZOS); im.paste(p,(round(cx-p.width/2),round(bottom-p.height)),p)
def crop(p): p=p.convert('RGBA'); return p.crop(p.getbbox())
# ---------- slide 1
S=2; c=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(c)
for s,y in zip(cfg['cover'],(250,380,510)): text(d,540*S,y*S,s,F('Light',134*S),INK,-0.035,'m')
y=1082; d.rectangle((190*S,(y-3)*S,890*S,(y+2)*S),fill=(150,142,130))
d.polygon([(150*S,y*S),(191*S,(y-22)*S),(191*S,(y+22)*S)],fill=RED); d.polygon([(930*S,y*S),(889*S,(y-22)*S),(889*S,(y+22)*S)],fill=BLUE)
text(d,300*S,1184*S,cfg['left'],F('Light',74*S),RED,-0.035,'m'); text(d,780*S,1184*S,cfg['right'],F('Light',74*S),BLUE,-0.035,'m')
c=c.resize((W,HT),Image.LANCZOS)
paste(c,crop(Image.open(H+'/src/'+cfg['left_img'])),300,1046,h=cfg['left_h']); paste(c,crop(Image.open(H+'/src/bust.png')),780,1046,h=440)
c.save(H+'/slide-01.jpg',quality=95)
# ---------- slide 2
X=lambda iq:72+(iq-64)*8.4
BASE,PEAK=1130,480
Y=lambda iq:BASE-(BASE-PEAK)*math.exp(-((iq-100)**2)/(2*16.0**2))
s=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(s)
for a,b,col in ((64,85,(244,209,203)),(85,115,(246,230,188)),(115,130,(209,230,207)),(130,166,(205,220,242))):
    n=80; pts=[(X(a+(b-a)*i/n)*S,Y(a+(b-a)*i/n)*S) for i in range(n+1)]
    d.polygon(pts+[(X(b)*S,BASE*S),(X(a)*S,BASE*S)],fill=col)
d.line([(X(64+102*i/400)*S,Y(64+102*i/400)*S) for i in range(401)],fill=INK,width=3*S,joint='curve')
d.line((X(64)*S,BASE*S,X(166)*S,BASE*S),fill=INK,width=3*S)
for iq in (70,85,100,115,130,145,160):
    d.line((X(iq)*S,BASE*S,X(iq)*S,(BASE+11)*S),fill=INK,width=3*S); text(d,X(iq)*S,(BASE+40)*S,str(iq),F('Medium',26*S),INK,0,'m')
for iq,t in cfg['bands']:
    for i,l in enumerate(t.split('\n')): text(d,X(iq)*S,(BASE+78+i*25)*S,l,F('Light',23*S,False),GREY,-0.02,'m')
text(d,72*S,160*S,cfg['header'],F('Light',84*S),INK,-0.035)
LF=F('Light',23*S,False); boxes=[]
for it in cfg['items']:
    L=it['label'].split('\n'); small=it['icon']=='iro'; f=F('Light',21*S,False) if small else LF
    for i,l in enumerate(L):
        w=text(d,it['x']*S,(it['y']+78+26+i*23)*S,l,f,INK,-0.02,'m')/S
        boxes.append((it['label'],it['x']-w/2,it['y']+78+7+i*23,it['x']+w/2,it['y']+78+31+i*23))
    boxes.append((it['label'],it['x']-39,it['y'],it['x']+39,it['y']+78))
s=s.resize((W,HT),Image.LANCZOS)
for it in cfg['items']:
    if it['icon']=='iro':
        p=Image.open(H+'/assets/iro-4.0-app-icon-d1-bold-violet.png').convert('RGBA').resize((400,400),Image.LANCZOS)
        m=Image.new('L',(1600,1600),0); ImageDraw.Draw(m).rounded_rectangle((0,0,1599,1599),radius=360,fill=255); p.putalpha(m.resize((400,400),Image.LANCZOS))
    else: p=crop(Image.open(H+'/em/'+it['icon']+'.png'))
    k=78/max(p.size); p=p.resize((round(p.width*k),round(p.height*k)),Image.LANCZOS)
    s.paste(p,(round(it['x']-p.width/2),round(it['y']+78-p.height)),p)
s.save(H+'/slide-02.jpg',quality=95)
for i,a in enumerate(boxes):                   # report anything that touches or leaves the safe area
    if a[1]<60 or a[3]>940 or a[2]<200 or a[4]>BASE: print('edge',a)
    for b in boxes[i+1:]:
        if a[0]!=b[0] and a[1]<b[3] and b[1]<a[3] and a[2]<b[4] and b[2]<a[4]: print('overlap',a[0].replace('\n',' '),'/',b[0].replace('\n',' '))
print(len(cfg['items']),'items')
