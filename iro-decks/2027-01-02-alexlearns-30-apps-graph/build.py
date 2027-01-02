# @alexlearns.ai Sat Jan 2, 2027: 30 apps on an effort vs payoff graph (layout from the @tryiro and Maya graph decks, a copy of @ben.growth999's format; 2 slides, 1080x1440).
# App names only, real App Store icons; the cover has two drawn phones with app icons. Iro is one of the 30, styled like the rest.
# Run: python3 build.py  (reads deck.json, tiles/ and assets/ next to this file; writes slide-01.jpg and slide-02.jpg)
import json, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H=os.path.dirname(os.path.abspath(__file__)); W,HT=1080,1440; S=2
BG=(241,238,232); INK=(24,23,21); RED=(178,66,58); BLUE=(52,116,166); GREY=(132,128,120); LINE=(176,166,150)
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
def tile(n,T=92):                             # real app icon, store's rounded edge trimmed, our own corners
    p=Image.open(H+'/assets/iro-4.0-app-icon-d1-bold-violet.png' if n=='iro' else f'{H}/tiles/{n}.png').convert('RGB')
    e=round(p.width*(0 if n=='iro' else .03)); p=p.crop((e,e,p.width-e,p.height-e))
    m=Image.new('L',(T*4,T*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,T*4-1,T*4-1),radius=int(T*4*.225),fill=255)
    p=p.resize((T,T),Image.LANCZOS); p.putalpha(m.resize((T,T),Image.LANCZOS)); return p
# ---------- slide 1
c=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(c)
for s,y in zip(cfg['cover'],(250,380,510)): text(d,540*S,y*S,s,F('Regular',cfg['cover_size']*S),INK,-0.04,'m')
y=1082; d.rectangle((190*S,(y-3)*S,890*S,(y+2)*S),fill=(150,142,130))
d.polygon([(150*S,y*S),(191*S,(y-22)*S),(191*S,(y+22)*S)],fill=(196,74,62)); d.polygon([(930*S,y*S),(889*S,(y-22)*S),(889*S,(y+22)*S)],fill=(43,116,180))
text(d,312*S,1172*S,cfg['left'],F('Regular',50*S),(196,74,62),-0.035,'m'); text(d,750*S,1172*S,cfg['right'],F('Regular',50*S),(43,116,180),-0.035,'m')
c=c.resize((W,HT),Image.LANCZOS)
def phone(keys,deg):                         # a drawn phone with four real app icons, turned a little
    k=3; w,h=270*k,400*k; L=Image.new('RGBA',(w+120*k,h+120*k),(0,0,0,0)); q=ImageDraw.Draw(L); o=60*k
    for ins,rad,col in ((0,46,'#2A2A30'),(3,43,'#C8C5D2'),(5,41,'#1D1D21')): q.rounded_rectangle((o+ins*k,o+ins*k,o+w-ins*k,o+h-ins*k),radius=rad*k,fill=col)
    q.rounded_rectangle((o+w//2-34*k,o+17*k,o+w//2+34*k,o+36*k),radius=10*k,fill='#000000')
    for i,n in enumerate(keys):
        t=tile(n,98*k); L.alpha_composite(t,(o+(29+i%2*114)*k,o+(92+i//2*126)*k))
    L=L.rotate(deg,Image.BICUBIC); z=Image.new('RGBA',L.size,(0,0,0,0)); z.putalpha(L.split()[3].point(lambda v:int(v*.28)))
    return L.resize((L.width//k,L.height//k),Image.LANCZOS),z.resize((L.width//k,L.height//k),Image.LANCZOS).filter(ImageFilter.GaussianBlur(14))
for keys,deg,cx in ((cfg['cover_left'],7,312),(cfg['cover_right'],-7,760)):
    p,z=phone(keys,deg); x,y0=cx-p.width//2,806-p.height//2; c.paste(z,(x,y0+16),z); c.paste(p,(x,y0),p)
c.save(H+'/slide-01.jpg',quality=95)
# ---------- slide 2
AX,AY=500,716; TOP,BOT=262,1204; L0,R0=72,936; T=92
s=Image.new('RGB',(W*S,HT*S),BG); d=ImageDraw.Draw(s)
text(d,70*S,132*S,cfg['title'],F('Regular',78*S),INK,-0.04); text(d,73*S,178*S,cfg['subtitle'],F('Light',30*S,False),GREY,-0.03)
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
LF=F('Medium',25*S,False); boxes=[('axis label left',L0,AY-44,360,AY-4),('axis label right',610,AY-44,R0,AY-4),('Hard',505,262,612,294),('Easy',505,1176,612,1210)]
for it in cfg['items']:
    for i,l in enumerate(it['label'].split('\n')):
        w=text(d,it['x']*S,(it['y']+T+27+i*25)*S,l,LF,INK,-0.035,'m')/S
        boxes.append((it['label'],it['x']-w/2,it['y']+T+7+i*25,it['x']+w/2,it['y']+T+33+i*25))
    boxes.append((it['label'],it['x']-T/2,it['y'],it['x']+T/2,it['y']+T))
s=s.resize((W,HT),Image.LANCZOS)
for it in cfg['items']:
    p=tile(it['t']); s.paste(p,(round(it['x']-T/2),it['y']),p)
s.save(H+'/slide-02.jpg',quality=95)
for i,a in enumerate(boxes):                   # report anything that touches, crosses an axis or leaves the safe area
    if a[1]<60 or a[3]>942 or a[4]>1240: print('edge',a)
    if a[1]<AX<a[3] or a[2]<AY<a[4]: print('axis',a)
    for b in boxes[i+1:]:
        if a[0]!=b[0] and a[1]-3<b[3] and b[1]-3<a[3] and a[2]<b[4] and b[2]<a[4]: print('overlap',a[0].replace('\n',' '),'/',b[0].replace('\n',' '))
print(len(cfg['items']),'items')
