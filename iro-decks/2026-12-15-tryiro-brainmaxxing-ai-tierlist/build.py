# @tryiro: Brainmaxxing tier list (AI edition). Same layout as Maya's
# 2026-12-10-maya-brainmaxxing-focus-tierlist deck and the 2026-12-11 alexlearns apps edition;
# AI tools ranked by whether they make your brain sharper. Real app icons.
# Run: python3 build.py   (renders slide-01..08.png next to this file, 1080x1350)
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE=os.path.dirname(os.path.abspath(__file__)); A=HERE+'/assets/'
W,H=1080,1350
BG=(237,242,235); INK=(14,18,12); GREY=(112,118,110)
TIER={'S+':(253,1,0),'A':(255,158,61),'B':(250,219,126),'C':(251,255,108),'F':(134,133,237)}
SX=0.86
def FD(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf',s)
def FI(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)

def text_mask(txt,font,sx=SX):
    b=font.getbbox(txt); w=b[2]+6; h=b[3]+6
    m=Image.new('L',(w,h),0); ImageDraw.Draw(m).text((3,0),txt,font=font,fill=255)
    m=m.crop((0,b[1],w,h))
    if sx!=1: m=m.resize((max(1,int(m.width*sx)),m.height),Image.LANCZOS)
    return m
def put(img,txt,font,cx,cy,color=INK,sx=SX,anchor='c'):
    m=text_mask(txt,font,sx)
    hb=font.getbbox('H'); caph=hb[3]-hb[1]
    x=cx-m.width/2 if anchor=='c' else cx
    img.paste(Image.new('RGB',m.size,color),(int(x),int(cy-caph/2)),m)
    return m.width

def badge(img,t):
    x,y,s=78,78,146
    d=ImageDraw.Draw(img); d.rectangle((x,y,x+s,y+s),fill=TIER[t],outline=INK,width=2)
    put(img,t,FD('Light',78 if t!='S+' else 66),x+s/2,y+s/2-8,sx=0.92)
    put(img,'tier',FI('Regular',17),x+s/2,y+s-22,sx=1)

def icon(name,size):
    im=Image.open(A+'icons/'+name+'.png').convert('RGB')
    if name!='iro':  # trim the store's own rounded corners / edge pixels, then round our way
        c=int(im.width*0.045); im=im.crop((c,c,im.width-c,im.height-c))
    im=im.resize((size,size),Image.LANCZOS).convert('RGBA')
    m=Image.new('L',(size*4,size*4),0)
    ImageDraw.Draw(m).rounded_rectangle((0,0,size*4-1,size*4-1),radius=int(size*4*0.225),fill=255)
    im.putalpha(m.resize((size,size),Image.LANCZOS))
    return im
def place_icon(img,name,size,cx,cy):
    ic=icon(name,size)
    pad=int(size*0.25); sh=Image.new('L',(size+2*pad,size+2*pad),0)
    ImageDraw.Draw(sh).rounded_rectangle((pad,pad,pad+size,pad+size),radius=int(size*0.225),fill=70)
    sh=sh.filter(ImageFilter.GaussianBlur(size*0.06))
    img.paste(Image.new('RGB',sh.size,(60,66,58)),(int(cx-size/2-pad),int(cy-size/2-pad+size*0.04)),sh)
    img.paste(ic,(int(cx-size/2),int(cy-size/2)),ic)

def slide(n,tier,title,icon_name,lines,foot=None):
    img=Image.new('RGB',(W,H),BG); badge(img,tier)
    put(img,title,FD('Light',118),540,366)
    place_icon(img,icon_name,400,540,715)
    f=FD('Light',50); lh=70
    y0=1046 if len(lines)==2 else 1020
    for i,l in enumerate(lines): put(img,l,f,540,y0+i*lh,sx=0.9)
    if foot: put(img,foot,FI('Regular',29),540,1262,color=GREY,sx=1)
    img.save(f'{HERE}/slide-{n:02d}.png')

# ---- slide 1 (cover): the seven AI apps as a home-screen cluster
c=Image.new('RGB',(W,H),BG)
put(c,'Brainmaxxing',FD('Light',178),540,215,sx=0.84)
put(c,'tier list',FD('Light',96),540,355,sx=0.86)
rows=[['gemini-notebook','metaai','iro','speechify'],['chatgpt','duolingo','claude']]
s,g=184,40
for r,row in enumerate(rows):
    tot=len(row)*s+(len(row)-1)*g; x=540-tot/2+s/2; y=665+r*(s+g)
    for nm in row: place_icon(c,nm,s,x,y); x+=s+g
put(c,'AI edition',FD('Light',76),540,1170)
d=ImageDraw.Draw(c); keys=['S+','A','B','C','F']; bs=64; gap=54
tot=len(keys)*bs+(len(keys)-1)*gap; x=540-tot/2; y=1268-bs/2
for i,k in enumerate(keys):
    d.rectangle((x,y,x+bs,y+bs),fill=TIER[k],outline=INK,width=2)
    put(c,k,FI('Regular',26),x+bs/2,1268,sx=1)
    if i<len(keys)-1:
        ax=x+bs+10; d.line((ax,1268,ax+gap-20,1268),fill=INK,width=2)
        d.polygon([(ax+gap-20,1262),(ax+gap-12,1268),(ax+gap-20,1274)],fill=INK)
    x+=bs+gap
c.save(f'{HERE}/slide-01.png')

slide(2,'A','Gemini Notebook','gemini-notebook',
      ['Drop in your notes and it turns them','into a quiz. Testing yourself is the part','that makes things stick.'],
      foot='formerly NotebookLM')
slide(3,'F','Meta AI','metaai',
      ['It lives inside the apps you scroll. You','ask one question and lose the next hour.'])
slide(4,'S+','Iro AI','iro',
      ['Five minutes a day of practicing prompts.','You get better at AI, not just faster','at copying it.'])
slide(5,'C','Speechify','speechify',
      ['Listening at 3x speed feels like learning.','If you never stop to think, most of it','slips right past you.'],
      foot='slow it down, take notes')
slide(6,'B','ChatGPT','chatgpt',
      ['It can explain anything. It can also hand','you the answer before your brain even tries.'],
      foot='ask it to quiz you first')
slide(7,'A','Duolingo','duolingo',
      ['It makes you produce the answer yourself,','every round. That is the part your','brain actually keeps.'])
slide(8,'S+','Claude','claude',
      ['Ask it to argue with your idea instead of','agreeing with it. Your thinking gets','sharper every round.'],
      foot="try: \"poke holes in this\"")
print('rendered')
