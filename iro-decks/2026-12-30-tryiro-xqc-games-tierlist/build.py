# @tryiro Wed Dec 30 2026: "every game xQc made with AI, ranked honestly", emoji tier list look with real game frames in place of the emoji. No Iro.
# Same colors, fonts and grid as iro-decks/2026-12-29-tryiro-xqc-tierlist-pt2/build.py. Six games per tier need two lines, so the list runs over two slides.
# Run: python3 build.py  (reads deck.json, frames/ and src/; writes slide-01.jpg to slide-03.jpg)
import json, os
from PIL import Image, ImageDraw, ImageFont
H=os.path.dirname(os.path.abspath(__file__)); BG=(237,242,235); INK=(14,18,12); GREY=(84,90,81)
def FD(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf',s)
def FI(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
cfg=json.load(open(H+'/deck.json'))
c=Image.new('RGB',(1080,1350),BG); d=ImageDraw.Draw(c)
p=Image.open(H+'/src/cover-person.png').convert('RGBA')      # native size, never enlarged
c.paste(p,(int(cfg['person_cx']-p.width/2),cfg['person_top']),p)
for t,s,y in zip(cfg['cover'],cfg['sizes'],cfg['base']): d.text((541,y),t,font=FD('ExtraLight',s),fill=INK,anchor='ms')
c.save(H+'/slide-01.jpg',quality=95)
FILL=[(253,1,0),(255,158,61),(250,219,126),(251,255,108),(187,252,132),(134,133,237)]
SUBC=[(70,0,0),(80,20,0),(80,60,10),(75,78,10),(30,75,15),(11,18,37)]
L,M,R=82,240,922; CW=(R-M)/3
def fit(d,cx,y,t,w,s,col,mk):
    f=mk(w,s)
    while f.getlength(t)>CW-10: s-=1; f=mk(w,s)
    assert s>=19,(t,s); d.text((cx,y),t,font=f,fill=col,anchor='ms')
for sl in cfg['slides']:
    s=Image.new('RGB',(1080,1350),BG); d=ImageDraw.Draw(s); lh=sl['line_h']; y=236
    d.text((120,132),sl['header'],font=FD('ExtraLight',64),fill=INK,anchor='ls')
    d.text((122,200),sl['legend'],font=FI('Regular',28),fill=(70,76,66),anchor='ls')
    for t in sl['tiers']:
        T=cfg['tiers'][t]; n=-(-len(T['games'])//3); y1=y+n*lh
        d.rectangle((L,y,M,y1),fill=FILL[t]); mid=(y+y1)//2
        d.text(((L+M)//2,mid+20),T['tier'],font=FD('ExtraLight',84),fill=INK,anchor='ms')
        d.text(((L+M)//2,mid+58),T['sub'],font=FI('Medium',21),fill=SUBC[t],anchor='ms')
        for i,g in enumerate(T['games']):
            cx=round(M+CW*(i%3)+CW/2); ty=y+(i//3)*lh; h=lh-72; w=round(h*16/9)
            if w>CW-14: w=int(CW-14); h=round(w*9/16)
            f=Image.open(f"{H}/frames/{g['f']}.png").convert('RGB').resize((w,h),Image.LANCZOS)
            m=Image.new('L',(w*4,h*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,w*4-1,h*4-1),radius=32,fill=255)
            s.paste(f,(cx-w//2,ty+8),m.resize((w,h),Image.LANCZOS))
            fit(d,cx,ty+lh-36,g['name'],'SemiBold',25,INK,FD); fit(d,cx,ty+lh-12,g['note'],'Regular',20,GREY,FD)
        d.line((L,y,R,y),fill=INK,width=2); d.line((L,y1,R,y1),fill=INK,width=2); d.line((M,y,M,y1),fill=INK,width=2); y=y1
    d.line((L,236,L,y),fill=INK,width=2); d.line((R,236,R,y),fill=INK,width=2)
    d.text((122,1294),sl['footer'],font=FD('ExtraLight',54),fill=INK,anchor='ls')
    s.save(f"{H}/{sl['file']}.jpg",quality=95)
print(sum(len(t['games']) for t in cfg['tiers']),'games')
