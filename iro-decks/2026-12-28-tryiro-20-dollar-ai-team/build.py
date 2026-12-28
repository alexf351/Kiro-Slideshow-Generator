# "Build your AI team. You have $20." (Iro, @tryiro, Mon Dec 28 2026), new test: a budget draft game, 7 slides, 1080x1440. The prices are made up for the game.
# Run: python3 build.py  (reads deck.json and logos/ next to this file; writes slide-01.jpg ... slide-07.jpg)
import json, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); W,HT=1080,1440; S=2
BG=(241,238,232); INK=(24,23,21); GREY=(118,114,106); GREEN=(30,132,73); RED=(196,74,62); WHITE=(255,255,255); EDGE=(222,217,207)
cfg=json.load(open(H+'/deck.json'))
def F(w,s,d=True): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter{'Display' if d else ''}-{w}.otf",int(s*S))
def text(dr,x,y,s,f,fill,tr=0.0,a='l'):      # tracked text on a baseline; x,y in 1080 units
    x,y=x*S,y*S; w=f.getlength(s)+tr*f.size*(len(s)-1)
    if a=='m': x-=w/2
    if a=='r': x-=w
    for i,ch in enumerate(s): dr.text((x+f.getlength(s[:i+1])-f.getlength(ch)+tr*f.size*i,y),ch,font=f,fill=fill,anchor='ls')
    return w/S
def logo(im,n,x,y,t):                         # app icon with its top left corner at x,y
    p=Image.open(f'{H}/logos/{n}.png').convert('RGB'); T=t*S
    if n in('chatgpt','gemini','grok','perplexity','gemini-notebook','youtube','coursera'): e=round(p.width*.035); p=p.crop((e,e,p.width-e,p.height-e))
    m=Image.new('L',(T*2,T*2),0); ImageDraw.Draw(m).rounded_rectangle((0,0,T*2-1,T*2-1),radius=int(T*2*.225),fill=255); m=m.resize((T,T),Image.LANCZOS)
    e=Image.new('RGB',(T+4,T+4),EDGE); em=Image.new('L',(T+4,T+4),0); ImageDraw.Draw(em).rounded_rectangle((0,0,T+3,T+3),radius=int(T*.23),fill=255)
    im.paste(e,(round(x*S)-2,round(y*S)-2),em); im.paste(p.resize((T,T),Image.LANCZOS),(round(x*S),round(y*S)),m)
def tag(d,x,cy,h,price,col=GREEN):            # price tag, pointing left, right edge at x
    f=F('SemiBold',h*.66); w=f.getlength(f'${price}')/S+h*.95; l=x-w; k=h/2
    pts=[(l,cy),(l+k*.8,cy-k),(x,cy-k),(x,cy+k),(l+k*.8,cy+k)]; pts=[(a*S,b*S) for a,b in pts]
    d.polygon(pts,fill=col); d.line(pts+pts[:2],fill=col,width=int(h*.12*S),joint='curve')
    r=h*.075; d.ellipse(((l+k*.52-r)*S,(cy-r)*S,(l+k*.52+r)*S,(cy+r)*S),fill=BG)
    text(d,x-h*.14,cy+h*.24,f'${price}',f,WHITE,-0.03,'r'); return l
def new(): c=Image.new('RGB',(W*S,HT*S),BG); return c,ImageDraw.Draw(c)
def save(c,n): c.resize((W,HT),Image.LANCZOS).save(f'{H}/slide-{n:02d}.jpg',quality=95)
# ---------- cover
c,d=new()
for s,y in zip(cfg['cover'],(270,405,540)): text(d,72,y,s,F('Medium' if '$' in s else 'Regular',138),GREEN if '$' in s else INK,-0.045)
for i,(n,p) in enumerate(cfg['cover_logos']):
    x,y=(72,520)[i%2],(630,906)[i//2]; logo(c,n,x,y,232); tag(d,x+232+118,y+190,92,p)
text(d,72,1214,cfg['small'],F('Regular',32,False),GREY,-0.03); save(c,1)
# ---------- one role per slide
for i,r in enumerate(cfg['roles']):
    c,d=new(); text(d,72,150,f'pick {i+1} of 5',F('Regular',32,False),GREY,-0.03); text(d,72,248,f"Pick your {r['role']}",F('Regular',96),INK,-0.045)
    for j,(n,name,line,price,*x) in enumerate(r['picks']):
        y=310+j*292; hot=bool(x)
        d.rounded_rectangle((72*S,y*S,940*S,(y+264)*S),radius=40*S,fill=WHITE,outline=GREEN if hot else EDGE,width=(6 if hot else 2)*S)
        logo(c,n,100,y+32,200); l=tag(d,908,y+94,104,price)
        nw=text(d,334,y+118,name,F('SemiBold',50 if len(name)>12 else 60),INK,-0.035); lw=text(d,334,y+196,line,F('Regular',34,False),GREY,-0.03)
        if 334+nw>l-8 or 334+lw>916: print('tight',name,334+nw,l,334+lw)
        if hot: text(d,908,y+196,x[0],F('SemiBold',36),GREEN,-0.02,'r')
    text(d,72,1214,cfg['small'],F('Regular',28,False),GREY,-0.03); save(c,i+2)
# ---------- last slide: the whole board
c,d=new()
for s,y in zip(cfg['last'],(166,272)): text(d,72,y,s,F('Medium' if '$' in s else 'Regular',106),GREEN if '$' in s else INK,-0.045)
text(d,936,272,cfg['last_sub'],F('Regular',30,False),GREY,-0.03,'r')
for i,r in enumerate(cfg['roles']):
    y=314+i*172; d.rounded_rectangle((72*S,y*S,940*S,(y+158)*S),radius=30*S,fill=WHITE,outline=EDGE,width=2*S)
    text(d,96,y+92,r['role'],F('SemiBold',36),INK,-0.03)
    for j,q in enumerate(r['picks']):
        x=300+j*214; logo(c,q[0],x,y+24,110); text(d,x+124,y+96,f'${q[3]}',F('SemiBold',50),GREEN,-0.03)
text(d,72,1214,cfg['small'],F('Regular',28,False),GREY,-0.03); save(c,7)
p=[max(q[3] for q in r['picks']) for r in cfg['roles']]; m=[min(q[3] for q in r['picks']) for r in cfg['roles']]; print('dearest team',sum(p),'cheapest',sum(m))
