# @tryiro Mon Dec 28: the IQ bell curve (2 slides, 1080x1440), with email sign-offs as small email snippets. Started from the Dec 27 jobs version's build.py.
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
def snippet(d,cx,y,w,h,label,f,skel,r,dash=False):   # a white email card: grey body lines, then the sign-off
    x=cx-w/2; k=S
    d.rounded_rectangle(((x+2)*k,(y+4)*k,(x+w+2)*k,(y+h+5)*k),radius=r*k,fill=(222,217,207))
    d.rounded_rectangle((x*k,y*k,(x+w)*k,(y+h)*k),radius=r*k,fill=(255,255,255),outline=(206,200,189),width=2*k)
    for ly,lw,lh in skel: d.rounded_rectangle(((x+r)*k,(y+ly)*k,(x+r+(w-2*r)*lw)*k,(y+ly+lh)*k),radius=lh*k/2,fill=(219,216,209))
    text(d,(x+r)*k,(y+h-r*.95)*k,label,f,GREY if dash else INK,-0.03)
# ---------- slide 1
S=2; c=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(c)
for t,y in zip(cfg['cover'],(250,376,502)): text(d,540*S,y*S,t,F('Regular',114*S),INK,-0.045,'m')
y=1082; d.rectangle((190*S,(y-3)*S,890*S,(y+2)*S),fill=(150,142,130))
d.polygon([(150*S,y*S),(191*S,(y-22)*S),(191*S,(y+22)*S)],fill=RED); d.polygon([(930*S,y*S),(889*S,(y-22)*S),(889*S,(y+22)*S)],fill=BLUE)
text(d,310*S,1184*S,cfg['left'],F('Regular',72*S),RED,-0.035,'m'); text(d,770*S,1184*S,cfg['right'],F('Regular',72*S),BLUE,-0.035,'m')
snippet(d,310,640,372,386,cfg['cover_left'],F('Medium',52*S),((44,.55,18),(96,1,14),(126,.94,14),(156,1,14),(186,.9,14),(216,.97,14),(246,.5,14)),34)
snippet(d,770,640,372,386,cfg['cover_right'],F('Medium',52*S),((44,.55,18),),34)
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
LF=F('Medium',27*S,False); boxes=[]; CH=84
for l,x,y,*e in cfg['items']:
    w=max(84,LF.getlength(l)/S*.96+30); snippet(d,x,y,w,CH,l,LF,() if e else ((16,.9,6),(29,.6,6)),14,bool(e)); boxes.append((l,x-w/2,y,x+w/2,y+CH))
s=s.resize((W,HT),Image.LANCZOS); s.save(H+'/slide-02.jpg',quality=95)
for i,a in enumerate(boxes):                   # report anything that touches or leaves the safe area
    if a[1]<60 or a[3]>942 or a[2]<200 or a[4]>BASE: print('edge',a)
    for b in boxes[i+1:]:
        if a[1]-6<b[3] and b[1]-6<a[3] and a[2]<b[4]+6 and b[2]<a[4]+6: print('overlap',a,b)
print(len(boxes),'items')
