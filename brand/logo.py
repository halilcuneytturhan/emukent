"""Emu Kent markası: ortak EMU harfleri + yay, Kent renkleriyle yeniden kabartılır.
Çıktı: public/brand katmanları, ikon (1024) ve splash görselleri.  Çalıştır: python3 brand/logo.py"""
import cv2, numpy as np, os, math
from PIL import Image, ImageDraw, ImageFont
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=2
def mask(p, keep=None):
    a=np.array(Image.open(f'{R}/brand/{p}').convert('RGBA'))[...,3].astype(np.float32)
    a=cv2.resize(a,None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC)
    a=cv2.GaussianBlur(a,(0,0),4)
    m=(a>150).astype(np.uint8)
    n,l,st,_=cv2.connectedComponentsWithStats(m)
    for i in range(1,n):
        if st[i,4]<4000: m[l==i]=0
    return cv2.GaussianBlur(m.astype(np.float32),(0,0),1.1), m
def emboss(p, top, bot, hi):
    a,m=mask(p)
    d=cv2.distanceTransform(m,cv2.DIST_L2,5)
    r=np.percentile(d[m>0],98)
    h=np.sqrt(np.clip(1-(1-np.clip(d/r,0,1))**2,0,1))*r
    h=cv2.GaussianBlur(h,(0,0),3.5)
    gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8
    n=np.dstack([-gx,-gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    L=np.array([-.35,-.75,.62]);L/=np.linalg.norm(L)
    dif=np.clip((n*L).sum(2),0,1); H=L+np.array([0,0,1]);H/=np.linalg.norm(H)
    sp=np.clip((n*H).sum(2),0,1)**28
    ys=np.where(m.any(1))[0]; t=np.clip((np.arange(m.shape[0])-ys[0])/(ys[-1]-ys[0]),0,1)[:,None,None]
    base=np.array(top)*(1-t)+np.array(bot)*t
    col=base*(.60+.52*dif)[...,None]+np.array(hi)*(sp*.42)[...,None]
    out=np.dstack([np.clip(col,0,255),np.clip(a,0,1)*255]).astype(np.uint8)
    return Image.fromarray(out,'RGBA')
CREAM=((255,250,236),(247,232,206)); GOLD=((255,205,84),(236,160,44))
emu=emboss('kaynak_emu.png',*CREAM,(255,255,255)); arc=emboss('kaynak_yay.png',*GOLD,(255,250,220))
emu.resize((900,897),Image.LANCZOS).save(f'{R}/public/brand/layer_emu.png'); arc.resize((900,897),Image.LANCZOS).save(f'{R}/public/brand/layer_arc.png')
def shadow(im,blur,op):
    a=np.array(im)[...,3].astype(np.float32)*op; a=cv2.GaussianBlur(a,(0,0),blur)
    o=np.zeros((*a.shape,4),np.uint8); o[...,:3]=(2,26,34); o[...,3]=np.clip(a,0,255); return Image.fromarray(o,'RGBA')
def word(d,cx,cy,size,sp,col,rule):
    f=ImageFont.truetype(f'{R}/public/fonts/Figtree-800.ttf',size); W=[f.getlength(c) for c in 'KENT']; tot=sum(W)+sp*3; x=cx-tot/2
    for c,w in zip('KENT',W): d.text((x,cy),c,font=f,fill=col,anchor='lm'); x+=w+sp
    for s in(-1,1): d.rounded_rectangle(sorted([cx+s*(tot/2+size*.45),cx+s*(tot/2+size*.45+rule)])[0:1]+[cy-size*.045]+sorted([cx+s*(tot/2+size*.45),cx+s*(tot/2+size*.45+rule)])[1:]+[cy+size*.045],radius=4,fill=(240,178,60))
def lockup(px):
    k=px/1800; L=Image.new('RGBA',(px,int(1794*k)))
    for im in(emu,arc):
        i=im.resize(L.size,Image.LANCZOS); s=shadow(i,px*.012,.55); L.alpha_composite(s,(0,int(px*.012)) ) if 0 else L.alpha_composite(Image.fromarray(np.roll(np.array(s),int(px*.014),0)))
        L.alpha_composite(i)
    word(ImageDraw.Draw(L),px*.5,px*.93,int(px*.115),px*.062,(255,240,212),px*.1); return L
def skyline(w,h,n,seed,base,col,win=None):
    """basit kent silueti"""
    r=np.random.default_rng(seed); im=Image.new('RGBA',(w,h)); d=ImageDraw.Draw(im); x=-20
    while x<w:
        bw=int(r.integers(int(w/n*.6),int(w/n*1.5))); bh=int(base*r.uniform(.35,1)*(1-.45*math.cos((x+bw/2)/w*math.tau)*-1 if 0 else .55+.45*abs((x+bw/2)/w-.5)*2)); k=r.integers(0,4)
        d.rounded_rectangle((x,h-bh,x+bw,h+20),radius=w//140,fill=col)
        if k==0: d.polygon([(x,h-bh+4),(x+bw/2,h-bh-bw*.45),(x+bw,h-bh+4)],fill=col)
        if k==1: d.rectangle((x+bw*.45,h-bh-bw*.6,x+bw*.55,h-bh),fill=col)
        if win:
            q=w//62
            for yy in range(h-bh+q,h,int(q*1.7)):
                for xx in range(x+q//2+2,x+bw-q//2-2,int(q*1.45)):
                    if r.random()<.42: d.rounded_rectangle((xx,yy,xx+q*.62,yy+q*.8),radius=2,fill=win)
        x+=bw+int(w*.006)
    return im
def icon(px=2048):
    y,x=np.mgrid[0:px,0:px].astype(np.float32)/px
    g=np.clip(np.hypot((x-.5)*1.05,(y-.40))/.78,0,1)[...,None]
    c=np.array([24,138,142])*(1-g)+np.array([6,56,74])*g
    im=Image.fromarray(c.astype(np.uint8)).convert('RGBA')
    im.alpha_composite(skyline(px,px//2,11,4,px*.36,(9,78,94,255)),(0,px//2))
    im.alpha_composite(skyline(px,px//2,8,9,px*.235,(5,48,64,255),(255,200,92,235)),(0,px//2))
    L=lockup(int(px*.74)); im.alpha_composite(L,((px-L.width)//2,int(px*.085)))
    return im.convert('RGB').resize((1024,1024),Image.LANCZOS)
if __name__=='__main__':
    ic=icon(); ic.save(f'{R}/brand/ikon_1024.png'); lockup(1200).save(f'{R}/public/brand/logo.png')
    # native splash: düz zemin; canlı splash aynı renkle başlar
    Image.new('RGB',(2732,2732),(7,60,77)).save(f'{R}/brand/splash_2732.png')
