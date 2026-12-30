import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
L=lambda n:Image.open(n).convert('RGBA')
def pm(size,pts,b=1):
    m=Image.new('L',size,0);ImageDraw.Draw(m).polygon(pts,fill=255);return m.filter(ImageFilter.GaussianBlur(b))
def hard(im,lo=.25,hi=.75):
    a=np.asarray(im.getchannel('A'),float)/255;im.putalpha(Image.fromarray((np.clip((a-lo)/(hi-lo),0,1)*255).astype('uint8')));return im
def big(im):
    a=np.asarray(im.getchannel('A'))>60;l,n=nd.label(a);
    k=1+np.argmax(nd.sum(a,l,range(1,n+1)));m=nd.binary_dilation(l==k,iterations=2)
    x=np.asarray(im).copy();x[...,3]=x[...,3]*m;return Image.fromarray(x)
def save(im,n,h=560):
    im=im.crop(im.getchannel('A').point(lambda v:255*(v>50)).getbbox())
    if im.height>h or im.width>h: im.thumbnail((h,h),Image.LANCZOS)
    im.save('o-'+n+'.png');print(n,im.size)
def lift(im,g=1.15,c=1.0):
    x=np.asarray(im,float).copy();x[...,:3]=np.clip(255*(x[...,:3]/255)**(1/g)*c,0,255);return Image.fromarray(x.astype('uint8'))
for n in('pisa','case','emac'): save(big(hard(L(n+'-cut.png'))),n)
# skull: fill nose and jaw holes from the photo
im=hard(L('skull-cut.png'));a=np.asarray(im.getchannel('A'))>100;l,k=nd.label(a);a=l==(1+np.argmax(nd.sum(a,l,range(1,k+1))));a=nd.binary_fill_holes(nd.binary_closing(a,iterations=4))
rgb=Image.open('skull.png').convert('RGBA');rgb.putalpha(Image.fromarray((nd.gaussian_filter(a.astype(float),1)*255).astype('uint8')));x=np.asarray(rgb,float).copy();x[...,0]*=1.10;x[...,1]*=1.06;save(lift(Image.fromarray(np.clip(x,0,255).astype('uint8')),1.3),'skull')
# golf: ball circle + tee + a tuft of the same grass
g=Image.open('golf.png').convert('RGBA');w,h=g.size;cx,cy,r=351-57,418-150,190
S=4;m=Image.new('L',(w*S,h*S),0);d=ImageDraw.Draw(m);d.ellipse([(cx-r+3)*S,(cy-r+2)*S,(cx+r-3)*S,(cy+r-3)*S],fill=255)
d.polygon([(p[0]*S,p[1]*S) for p in[(250,452),(343,452),(334,480),(324,530),(320,640),(286,640),(280,530),(266,485)]],fill=255)
rg=np.random.default_rng(5)
for i in range(900):
    x=rg.normal(300,95);t=1-min(1,abs(x-300)/235)
    if t<=0: continue
    y=640;H=(26+88*t**.6)*rg.uniform(.55,1.1);dx=rg.normal(0,14)
    d.polygon([((x-3.2)*S,y*S),((x+3.2)*S,y*S),((x+dx)*S,(y-H)*S)],fill=255)
m=m.resize((w,h),Image.LANCZOS);g.putalpha(m);save(g,'golf')
# macaw: bird above the perch
im=hard(L('macaw-cut.png'));mm=pm(im.size,[(0,0),(590,0),(590,560),(520,549),(430,543),(330,548),(255,566),(180,598),(118,640),(60,690),(0,740)]);A=np.minimum(np.asarray(im.getchannel('A')),np.asarray(mm));im.putalpha(Image.fromarray(A));save(big(im),'macaw')
# beer: keep the glass handle visible
im=L('beer-cut.png');src=Image.open('beer.png').convert('RGBA');A=np.asarray(hard(im.copy(),.15,.6).getchannel('A'),float)
hp=pm(im.size,[(408,170),(440,176),(480,152),(560,158),(578,175),(588,280),(578,400),(545,510),(510,586),(490,594),(445,572),(390,562),(384,520),(398,508),(470,518),(505,495),(528,420),(532,320),(520,245),(495,224),(450,230),(408,252)])
A=np.maximum(A,np.asarray(hp,float)*.92);A[:, 600:]=0
x=np.asarray(src).copy();x[...,3]=A;save(big(Image.fromarray(x)),'beer')
# einstein: bust
im=L('einstein-cut.png').crop((180,70,545,430));save(big(hard(im,.3,.7)),'einstein')
# blot: ink on transparent
b=np.asarray(Image.open('blot.png').convert('L'),float);al=np.clip((205-b)/70,0,1);al[:14]=0;al[-14:]=0;al[:,:14]=0;al[:,-14:]=0
o=np.zeros(b.shape+(4,));o[...,:3]=(b*.55)[...,None]+[2,2,10];o[...,3]=al*255;o=Image.fromarray(np.clip(o,0,255).astype('uint8'));save(o,'blot')
# box: polygon outline
bx=Image.open('box.png').convert('RGBA');P=[(436,223),(664,133),(722,237),(757,137),(1063,192),(1043,240),(1076,222),(1021,297),(1021,557),(828,702),(517,602),(517,342),(441,256),(461,261)]
bx.putalpha(pm(bx.size,[(x-366,y-60) for x,y in P],.8));save(bx,'box')
for n in('steth','tut','pino','phil','eight'): save(big(hard(L(f'/tmp/rf/m/{n}-cut.png'),.2,.7)),n)
im=L('/tmp/rf/m/bag-cut.png');im=im.crop(im.getchannel('A').point(lambda v:255*(v>50)).getbbox());ww=im.width;im=im.crop((0,0,int(ww*.80),im.height));save(lift(big(hard(im,.35,.75)),1.35),'bag')
ns=['case','blot','steth','emac','phil','einstein','macaw','pisa','tut','skull','beer','box','pino','golf','bag','eight']
s=Image.new('RGB',(8*240,2*240),'#8dc2e4')
for i,n in enumerate(ns):
    im=Image.open(f'o-{n}.png');im.thumbnail((225,225));s.paste(im,(i%8*240+7,i//8*240+7),im)
s.save('/tmp/rf/chk.png')
