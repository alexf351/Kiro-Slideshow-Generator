import sys
SRC,OUT=sys.argv[1],sys.argv[2]
TOP=int(sys.argv[3]) if len(sys.argv)>3 else 248
from PIL import Image, ImageDraw
import numpy as np
bg=Image.open('/home/user/kiro-slideshow-generator/iro-assets/library/iphone-screen-blank/iphone-screen-blank-0004.jpg').convert('RGB')
a=np.array(bg.convert('L')).astype(int)
m=a>232
ys,xs=np.where(m[300:3000,560:1700]); 
y0,y1=ys.min()+300,ys.max()+300; x0,x1=xs.min()+560,xs.max()+560
print('screen',x0,y0,x1,y1)
src=Image.open(SRC).convert('RGB')
scr=src.crop((0,TOP,src.width,src.height))
W=x1-x0+1;H=y1-y0+1
s=W/scr.width
scr=scr.resize((W,int(scr.height*s)),Image.LANCZOS)
fill=scr.getpixel((W//2,scr.height-5))
canvas=Image.new('RGB',(W,H),fill); canvas.paste(scr,(0,0))
# keep the notch: pixels in original that are dark within screen bbox top region
mask=Image.fromarray((m[y0:y1+1,x0:x1+1]*255).astype('uint8')).convert('L')
# grow mask slightly to cover anti-aliased edges
from PIL import ImageFilter
mask=mask.filter(ImageFilter.MaxFilter(5))
out=bg.copy(); out.paste(canvas,(x0,y0),mask)
out.save(OUT,quality=95)
out.resize((540,960)).save('/tmp/iro-phone-small.jpg')
