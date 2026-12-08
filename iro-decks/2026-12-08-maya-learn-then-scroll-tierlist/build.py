from PIL import Image, ImageDraw, ImageFont
import numpy as np, sys
W='/home/user/work/'; OUT=sys.argv[1]
BG=(237,242,235); INK=(14,18,12)
def F(w,s): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf',s)
# ---- slide 1 (cover)
o1=Image.open(W+'orig-slide1.png').convert('RGB')
c=Image.new('RGB',(1080,1350),BG)
c.paste(o1.crop((330,330,752,796)),(330,330))
d=ImageDraw.Draw(c)
def put(txt,font,top,cx=541):
    b=font.getbbox(txt); d.text((cx-(b[0]+b[2])/2, top-b[1]),txt,font=font,fill=INK)
put('how to learn',F('ExtraLight',176),122)
put('anything',F('ExtraLight',190),872)
put('faster',F('ExtraLight',135),1061)
c.save(OUT+'/slide-01.png')
# ---- slide 2 (tier list), swap S+ cell 1 to Iro
o2=Image.open(W+'orig-slide2.png').convert('RGB')
d=ImageDraw.Draw(o2)
d.rectangle((272,239,378,340),fill=BG)       # old app icon
d.rectangle((242,360,408,384),fill=BG)       # old line 2 label
o2.paste(Image.open(W+'orig-slide2.png').convert('RGB').crop((292,359,300,364)),(292,359))  # keep the comma
ic=Image.open('/home/user/dl/icon/icon.png').convert('RGB').resize((90,90),Image.LANCZOS)
mask=Image.new('L',(360,360),0); ImageDraw.Draw(mask).rounded_rectangle((0,0,359,359),radius=80,fill=255)
mask=mask.resize((90,90),Image.LANCZOS)
o2.paste(ic,(279,244),mask)
# line 2 label, condensed like the original
f=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Light.otf',23)
t='(apps like Iro)'; b=f.getbbox(t)
tmp=Image.new('L',(b[2]+4,40),0); ImageDraw.Draw(tmp).text((2,0),t,font=f,fill=255)
nw=int(tmp.width*0.83); tmp=tmp.resize((nw,40),Image.LANCZOS)
col=Image.new('RGB',tmp.size,(40,44,38))
# baseline: original line2 ink rows 361..380 ('(' spans); f bbox top 5 -> place so ink top ~361
o2.paste(col,(int(324-nw/2),361-5),tmp)
o2.save(OUT+'/slide-02.png')
