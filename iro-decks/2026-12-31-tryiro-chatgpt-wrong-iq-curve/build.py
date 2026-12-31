# @tryiro Thu Dec 31 2026: the IQ bell curve (2 slides, 1080x1440), replies people send when ChatGPT is wrong. From the Dec 29 ask-ChatGPT version's build.py; new lines, cover bubbles resized.
# Run: python3 build.py  (reads deck.json next to this file; writes slide-01.jpg and slide-02.jpg)
import json, math, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); W,HT=1080,1440
BG=(241,238,232); INK=(24,23,21); RED=(196,74,62); BLUE=(43,116,180); GREY=(112,108,100)
cfg=json.load(open(H+'/deck.json'))
def F(w,s,d=True): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter{'Display' if d else ''}-{w}.otf",s)
def text(dr,x,y,s,f,fill,tr=0.0,a='l'):      # tracked text on a baseline; tr is in em
    w=f.getlength(s)+tr*f.size*(len(s)-1)
    if a=='m': x-=w/2
    if a=='r': x-=w
    for i,ch in enumerate(s):
        dr.text((x+f.getlength(s[:i+1])-f.getlength(ch)+tr*f.size*i,y),ch,font=f,fill=fill,anchor='ls')
    return w
def bubble(d,cx,y,label,f,lh,px,py,r):   # a chat bubble the way your own message looks: rounded, with a small tail corner at the bottom right
    L=label.split('\n'); w=max(px*2+max(f.getlength(l)/S*.965 for l in L),r*2+6); h=py*2+lh*len(L); x=cx-w/2; k=S
    for o,c in ((5,(222,217,207)),(2,(206,200,189)),(0,(255,255,255))):
        g=2 if o==2 else 0; q=(x-g,y-g+(5 if o==5 else 0),x+w+g,y+h+g+(5 if o==5 else 0)); q=[v*k for v in q]
        d.rounded_rectangle(q,radius=(r+g)*k,fill=c); d.rounded_rectangle((q[2]-r*1.5*k,q[3]-r*1.5*k,q[2],q[3]),radius=r*.28*k,fill=c)
    for i,l in enumerate(L):
        t=x+px if len(L)>1 else cx-f.getlength(l)/S*.965/2
        text(d,t*k,(y+py+lh*i+lh*.77)*k,l,f,INK,-0.03)
    return x,y,x+w,y+h
# ---------- slide 1
S=2; c=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(c)
for t,y in zip(cfg['cover'],(250,372,494)): text(d,540*S,y*S,t,F('Regular',116*S),INK,-0.045,'m')
y=1082; d.rectangle((190*S,(y-3)*S,890*S,(y+2)*S),fill=(150,142,130))
d.polygon([(150*S,y*S),(191*S,(y-22)*S),(191*S,(y+22)*S)],fill=RED); d.polygon([(930*S,y*S),(889*S,(y-22)*S),(889*S,(y+22)*S)],fill=BLUE)
text(d,310*S,1184*S,cfg['left'],F('Regular',72*S),RED,-0.035,'m'); text(d,770*S,1184*S,cfg['right'],F('Regular',72*S),BLUE,-0.035,'m')
bubble(d,306,700,cfg['cover_left'],F('Regular',52*S),66,40,36,56)
bubble(d,780,766,cfg['cover_right'],F('Regular',104*S),118,62,44,70)
c=c.resize((W,HT),Image.LANCZOS); c.save(H+'/slide-01.jpg',quality=95)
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
text(d,72*S,160*S,cfg['header'],F('Regular',82*S),INK,-0.04)
LF=F('Medium',26*S,False); boxes=[]
for l,x,y in cfg['items']: boxes.append((l,*bubble(d,x,y,l,LF,30,20,14,24)))
s=s.resize((W,HT),Image.LANCZOS); s.save(H+'/slide-02.jpg',quality=95)
for i,a in enumerate(boxes):                   # report anything that touches or leaves the safe area
    if a[1]<60 or a[3]>942 or a[2]<200 or a[4]>BASE: print('edge',a)
    for b in boxes[i+1:]:
        if a[1]-6<b[3] and b[1]-6<a[3] and a[2]<b[4]+6 and b[2]<a[4]+6: print('overlap',a,b)
print(len(boxes),'items')
