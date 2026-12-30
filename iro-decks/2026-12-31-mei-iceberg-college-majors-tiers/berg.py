import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
rng=np.random.default_rng(7)
W,H=1080,1440;S=2;w,h=W*S,H*S
def fbm(n,o,seed,base=4,g=.55):
    r=np.random.default_rng(seed);x=np.linspace(0,1,n);y=np.zeros(n);a=1;f=base
    for _ in range(o):
        p=r.uniform(-1,1,f+2);y+=a*np.interp(x*f,np.arange(f+2),p);a*=g;f*=2
    return y
def poly(pts,rough,seed):
    """closed jagged outline: subdivide with angular noise"""
    pts=np.array(pts,float);P=[]
    r=np.random.default_rng(seed)
    def sub(a,b,d):
        L=np.hypot(*(b-a))
        if L<7 or d==0: return [a]
        t=r.uniform(.38,.62);m=a+(b-a)*t;n=np.array([-(b-a)[1],(b-a)[0]])/L
        m=m+n*r.normal(0,rough)*L
        return sub(a,m,d-1)+sub(m,b,d-1)
    for i in range(len(pts)): P+=sub(pts[i],pts[(i+1)%len(pts)],7)
    im=Image.new('L',(w,h),0);ImageDraw.Draw(im).polygon([(x*S,y*S) for x,y in P],fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)),float)/255
ped=Image.open('ped.png').convert('RGB');wall=Image.open('wall.png').convert('RGB')
a=np.asarray(ped,float)
sil=[(0,95),(100,122),(170,84),(232,66),(300,100),(368,120),(376,80),(420,66),(480,34),(524,52),(600,50),(680,72),(722,110),(750,200),(790,190),(822,220),(860,318),(905,420),(930,415),(965,352),(1040,285),(1090,275),(1150,325),(1200,365),(1206,430),(1215,520),(1290,530),(1345,560),(1392,585),(1440,760),(1440,810),(0,810)]
mi=Image.new('L',ped.size,0);ImageDraw.Draw(mi).polygon(sil,fill=255);ice=np.asarray(mi)>0
Image.fromarray((ice*255).astype('uint8')).save('icemask.png')
def lum(im): 
    g=np.asarray(im.convert('L'),float)/255;return g
def norm(g,sig):
    # flatten large-scale light so labels read evenly, keep ridges
    lo=nd.gaussian_filter(g,sig);sd=np.sqrt(nd.gaussian_filter((g-lo)**2,sig))+.03
    return np.clip((g-lo)/sd*.17+.5,0,1)
def fit(im,box,flip=False):
    # box in dest px (x0,y0,x1,y1)
    x0,y0,x1,y1=[int(v*S) for v in box]
    if flip: im=im.transpose(Image.FLIP_TOP_BOTTOM)
    im=im.resize((x1-x0,y1-y0),Image.LANCZOS)
    out=Image.new(im.mode,(w,h));out.paste(im,(x0,y0));return out
def grad(v,stops):
    xs=[s[0] for s in stops];return np.stack([np.interp(v,xs,[s[1][i] for s in stops]) for i in range(3)],-1)
def build(water,tip,body,tipbox,bodybox,wallbox,deep=1.0,seed=3):
    Mt=poly(tip,.10,seed);Mb=poly(body,.085,seed+1)
    icem=Image.open('icemask.png')
    # body
    P=fit(ped,bodybox,True);Pm=np.asarray(fit(icem,bodybox,True),float)/255
    Wl=fit(wall,wallbox)
    lp=norm(lum(P),70*S);lw=norm(lum(Wl),70*S)
    Pm=nd.gaussian_filter(nd.binary_erosion(Pm>.5,iterations=6).astype(float),10)
    base=lp*Pm+lw*(1-Pm)
    det=lw-nd.gaussian_filter(lw,6*S)
    v=np.clip(base+.35*det,0,1)
    Y,X=np.mgrid[0:h,0:w]/S
    # form shading: light from upper left, darker to the edges and with depth
    dist=nd.distance_transform_edt(Mb>.5)/S
    rim=np.clip(dist/46,0,1)**.7
    v=np.clip(v*(.78+.22*rim)+.10*(1-rim)*0 ,0,1)
    dep=np.clip((Y-water)/(H-water),0,1)
    c1=grad(v,[(0,(66,128,178)),(.28,(112,174,216)),(.52,(146,200,232)),(.78,(190,226,245)),(1,(232,247,253))])
    c2=grad(v,[(0,(44,102,156)),(.28,(84,148,198)),(.52,(122,182,222)),(.78,(150,202,234)),(1,(205,234,249))])
    k=(dep*deep)[...,None];cb=c1*(1-k)+c2*k
    edge=np.clip(1-dist/5,0,1)[...,None]*.55
    cb=cb*(1-edge)+np.array([214,240,251])*edge
    # tip
    T=fit(ped,tipbox);Tm=np.asarray(fit(icem,tipbox),float)/255
    lt=norm(lum(T),60*S);
    dt=nd.distance_transform_edt(Mt>.5)/S
    vt=np.clip(lt*1.0+.12,0,1)
    ct=grad(vt,[(0,(118,164,196)),(.3,(172,206,226)),(.55,(213,232,243)),(.8,(238,247,251)),(1,(255,255,255))])
    Mt=Mt*nd.gaussian_filter((Tm>.5).astype(float),1.5)*np.where(Y<water+4,1,0)
    return cb,Mb*np.where(Y>water-4,1,0),ct,Mt
def comp(bg,cb,Mb,ct,Mt):
    o=bg.copy()
    for c,m in((ct,Mt),(cb,Mb)): o=o*(1-m[...,None])+c*m[...,None]
    return o
if __name__=='__main__':
    wy=352
    tip=[(120,wy+60),(186,322),(258,270),(300,206),(346,176),(392,108),(440,80),(486,42),(540,30),(600,40),(660,70),(715,150),(762,196),(822,252),(884,290),(940,330),(990,wy+60)]+[(x,wy+130) for x in range(960,120,-30)]
    body=[(80,wy-90),(990,wy-90),(1026,wy+6),(1046,430),(1034,560),(1006,660),(1000,760),(966,850),(912,890),(884,980),(840,1050),(822,1130),(770,1190),(722,1262),(676,1300),(640,1380),(560,1432),(500,1420),(446,1352),(420,1282),(352,1236),(318,1160),(238,1110),(206,1020),(150,960),(128,870),(70,800),(56,700),(34,600),(40,470),(58,wy+6)]
    cb,Mb,ct,Mt=build(wy,tip,body,(110,18,1010,410),(10,330,1080,1450),(0,340,1080,1440))
    Y=np.linspace(0,1,h)[:,None,None]
    bg=np.ones((h,w,3))*np.array([243,246,247]);bg=bg-(Y*np.array([10,8,7]))
    o=comp(bg,cb,Mb,ct,Mt)
    Image.fromarray(np.clip(o,0,255).astype('uint8')).resize((W,H),Image.LANCZOS).save('berg2.png')

    # cover art: same iceberg, deep water colours
    L=lambda c:(c@np.array([.3,.59,.11]))/255
    Yp=np.mgrid[0:h,0:w][0]/S
    v=np.clip((L(cb)-.36)/.52,0,1)**1.25;dep=np.clip((Yp-wy)/1080,0,1)
    v=np.clip(v*(1.12-.45*dep),0,1)
    cc=grad(v,[(0,(4,38,92)),(.25,(9,78,156)),(.5,(24,128,208)),(.75,(82,186,238)),(1,(196,238,252))])
    glow=np.exp(-((Yp-wy)/150)**2)[...,None]*(Yp>wy)[...,None]*.28
    cc=cc*(1-glow)+np.array([120,214,246])*glow
    t=np.clip((L(ct)-.62)/.38,0,1)**1.15
    tc=grad(t,[(0,(92,134,172)),(.35,(170,202,224)),(.7,(236,245,250)),(1,(255,255,255))])
    sky=grad(np.clip(Yp/wy,0,1),[(0,(38,120,198)),(.6,(118,184,230)),(1,(206,231,245))])
    sea=grad(dep,[(0,(12,82,146)),(.25,(8,56,112)),(1,(5,22,48))])
    bg=np.where((Yp<wy)[...,None],sky,sea)
    # berg pushed out of the frame a little so it reads chunky
    o=comp(bg,cc,Mb,tc,Mt)
    band=np.exp(-((Yp-wy)/5)**2)[...,None]*.6;o=o*(1-band)+np.array([14,70,120])*band
    Image.fromarray(np.clip(o,0,255).astype('uint8')).resize((W,H),Image.LANCZOS).save('cover.png')
