# Maya Sat Jan 2: same graph as iro-decks/2027-01-01-maya-get-over-your-ex-graph, new subject, items, pictures and cover art.
# Maya Fri Jan 1: same graph as iro-decks/2026-12-30-maya-ways-to-spend-money-in-your-20s-graph, new subject, items, pictures and cover art.
# Maya Wed Dec 30: same graph as iro-decks/2026-12-27-maya-ways-to-spend-your-20s-graph, new subject, items, pictures and cover art.
# Maya Sun Dec 27 TEST: the effort vs payoff graph from iro-decks/2026-12-26-tryiro-ai-at-work-graph (layout by @ben.growth999), 2 slides, 1080x1440.
# Maya's own subject, items, pictures, cover art and page colour.
# Run: python3 build.py  (reads deck.json, tiles/, src/ and assets/ next to this file; writes slide-01.jpg and slide-02.jpg)
import json, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); W,HT=1080,1440; S=2
BG=(237,242,235); INK=(24,23,21); RED=(178,66,58); BLUE=(52,116,166); GREY=(132,128,120); LINE=(176,166,150)
cfg=json.load(open(H+'/deck.json'))
def F(w,s,d=True): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter{'Display' if d else ''}-{w}.otf",s)
def text(dr,x,y,s,f,fill,tr=0.0,a='l'):      # tracked text on a baseline; tr is in em
    w=f.getlength(s)+tr*f.size*(len(s)-1)
    if a=='m': x-=w/2
    if a=='r': x-=w
    for i,ch in enumerate(s): dr.text((x+f.getlength(s[:i+1])-f.getlength(ch)+tr*f.size*i,y),ch,font=f,fill=fill,anchor='ls')
    return w
def paste(im,p,cx,bottom,h):
    k=h/p.height; p=p.resize((round(p.width*k),round(p.height*k)),Image.LANCZOS); im.paste(p,(round(cx-p.width/2),round(bottom-p.height)),p)
def crop(p): p=p.convert('RGBA'); return p.crop(p.getbbox())
# ---------- slide 1
c=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(c)
for s,y in zip(cfg['cover'],(250,380,510)): text(d,540*S,y*S,s,F('Regular',cfg['cover_size']*S),INK,-0.04,'m')
y=1082; d.rectangle((190*S,(y-3)*S,890*S,(y+2)*S),fill=(150,142,130))
d.polygon([(150*S,y*S),(191*S,(y-22)*S),(191*S,(y+22)*S)],fill=(196,74,62)); d.polygon([(930*S,y*S),(889*S,(y-22)*S),(889*S,(y+22)*S)],fill=(43,116,180))
text(d,312*S,1172*S,cfg['left'],F('Regular',50*S),(196,74,62),-0.035,'m'); text(d,750*S,1172*S,cfg['right'],F('Regular',50*S),(43,116,180),-0.035,'m')
c=c.resize((W,HT),Image.LANCZOS)
paste(c,crop(Image.open(H+"/src/left.png")),326,1046,cfg['left_h']); paste(c,crop(Image.open(H+'/src/right.png')),755,1068,cfg['right_h'])
c.save(H+'/slide-01.jpg',quality=95)
# ---------- slide 2
AX,AY=500,716; TOP,BOT=262,1204; L0,R0=72,936; T=82
s=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(s)
text(d,70*S,132*S,cfg['title'],F('Regular',cfg['title_size']*S),INK,-0.04); text(d,73*S,178*S,cfg['subtitle'],F('Light',30*S,False),GREY,-0.03)
d.rounded_rectangle((73*S,199*S,223*S,205*S),radius=3*S,fill=(43,116,180))
cap=F('Regular',19*S,False)
text(d,L0*S,245*S,'HARD & POINTLESS',cap,GREY,-0.03); text(d,R0*S,245*S,'HARD & WORTH IT',cap,GREY,-0.03,'r')
text(d,L0*S,1232*S,'EASY & POINTLESS',cap,GREY,-0.03); text(d,R0*S,1232*S,'EASY & WORTH IT',cap,GREY,-0.03,'r')
d.line((AX*S,TOP*S,AX*S,BOT*S),fill=LINE,width=2*S); d.line((L0*S,AY*S,R0*S,AY*S),fill=LINE,width=2*S)
ax=F('Regular',31*S,False)
def arrow(x,y,dx,dy,col,n=24):               # small arrow, tip at x,y pointing dx,dy
    x,y,n=x*S,y*S,n*S; d.line((x,y,x-dx*n,y-dy*n),fill=col,width=int(2.6*S)); k=8*S
    for q in (1,-1): d.line((x,y,x-dx*k+dy*q*k,y-dy*k+dx*q*k),fill=col,width=int(2.6*S))
arrow(521,264,0,-1,INK); text(d,538*S,287*S,'Hard',ax,INK,-0.03)
arrow(521,1204,0,1,INK); text(d,538*S,1203*S,'Easy',ax,INK,-0.03)
arrow(L0+2,AY-23,-1,0,RED); text(d,(L0+36)*S,(AY-13)*S,cfg['x_left'],ax,RED,-0.03)
arrow(R0-2,AY-23,1,0,BLUE); text(d,(R0-36)*S,(AY-13)*S,cfg['x_right'],ax,BLUE,-0.03,'r')
LF=F('Regular',22*S,False); boxes=[('axis label left',L0,AY-44,360,AY-4),('axis label right',610,AY-44,R0,AY-4),('Hard',505,262,612,294),('Easy',505,1176,612,1210)]
for it in cfg['items']:
    for i,l in enumerate(it['label'].split('\n')):
        w=text(d,it['x']*S,(it['y']+T+23+i*22)*S,l,LF,INK,-0.035,'m')/S
        boxes.append((it['label'],it['x']-w/2,it['y']+T+6+i*22,it['x']+w/2,it['y']+T+27+i*22))
    boxes.append((it['label'],it['x']-T/2,it['y'],it['x']+T/2,it['y']+T))
s=s.resize((W,HT),Image.LANCZOS)
LOGOS=('notion','linkedin','gmail','mail','chatgpt','excel','claude')
def tile(n):
    if n=='iro': p=Image.open(H+'/assets/iro-4.0-app-icon-d1-bold-violet.png').convert('RGB').resize((400,400),Image.LANCZOS)
    elif n=='models':                          # four chatbot logos in one tile
        p=Image.new('RGB',(400,400),(255,255,255))
        for i,m in enumerate(('chatgpt','claude','gemini','grok')):
            q=Image.open(f'{H}/tiles/{m}.png').convert('RGB').resize((170,170),Image.LANCZOS); r=Image.new('L',(170,170),0); ImageDraw.Draw(r).rounded_rectangle((0,0,169,169),radius=40,fill=255); p.paste(q,(20+190*(i%2),20+190*(i//2)),r)
    else: p=Image.open(f'{H}/tiles/{n}.png').convert('RGB')
    if n=='megaprompt': p=p.point(lambda v:int(v*.84))   # so the paper stands out from the background
    if n in LOGOS: e=round(p.width*.035); p=p.crop((e,e,p.width-e,p.height-e))   # trim the store's rounded edge
    m=Image.new('L',(T*8,T*8),0); ImageDraw.Draw(m).rounded_rectangle((0,0,T*8-1,T*8-1),radius=int(T*8*.225),fill=255)
    p=p.resize((T,T),Image.LANCZOS); p.putalpha(m.resize((T,T),Image.LANCZOS)); return p
for it in cfg['items']:
    p=tile(it['t']); s.paste(p,(round(it['x']-T/2),it['y']),p)
s.save(H+'/slide-02.jpg',quality=95)
for i,a in enumerate(boxes):                   # report anything that touches, crosses an axis or leaves the safe area
    if a[1]<60 or a[3]>942 or a[4]>1240: print('edge',a)
    if a[1]<AX<a[3] or a[2]<AY<a[4]: print('axis',a)
    for b in boxes[i+1:]:
        if a[0]!=b[0] and a[1]-3<b[3] and b[1]-3<a[3] and a[2]<b[4] and b[2]<a[4]: print('overlap',a[0].replace('\n',' '),'/',b[0].replace('\n',' '))
print(len(cfg['items']),'items')
