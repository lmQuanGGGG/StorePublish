"""Headline as a real lit sign in front of the shop: letters are built and lit in Blender, then laid into the photo.
    python renders/hero/sign/sign.py vi|en|vi-tall|en-tall [scale 2] [samples 48] [out.webp]
-tall is the upright picture for phones: the first line is broken in two and stacked.
Camera, step height and paving were measured from public/storepublish-office.png (1448 x 1086)."""
import tempfile
import bpy, sys, os, json, math, time, re, numpy as np
from mathutils import Matrix, Vector
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.dirname(HERE))
_a=sys.argv; sys.argv=['x']; import scene as s; sys.argv=_a
B=os.path.join(os.path.dirname(HERE),'fonts','mona-sans','mona-sans-')
LANG=sys.argv[1] if len(sys.argv)>1 else 'vi'; TALL=LANG.endswith('-tall'); YTOP=470 if TALL else 660; K=float(sys.argv[2]) if len(sys.argv)>2 else 2; SM=int(sys.argv[3]) if len(sys.argv)>3 else 48
OUT=sys.argv[4] if len(sys.argv)>4 else os.path.join(HERE,f'sign-{LANG}.webp'); PUB=os.path.join(HERE,'..','..','..','public','storepublish-office.png'); TMP=tempfile.mkdtemp()
W0,H0=1448,1086; F=1200.0; HOR=642.0; EYE=1.35
def ground(x,y,z=0.0):
    d=F*(EYE-z)/(y-HOR); return Vector(((x-W0/2)/F*d,d,z))
def proj(p): return (W0/2+F*p[0]/p[1], HOR+F*(EYE-p[2])/p[1])
E0,E1=ground(527,1013),ground(1240,818)
U=(E1-E0).normalized(); V=Vector((-U.y,U.x,0))          # along the front, and into the building
def at(a,b,z=0): return Vector((E0.x+U.x*a+V.x*b,E0.y+U.y*a+V.y*b,z))   # metres along the step edge, metres back from it
def glyphs(txt,wght,wdth):
    import pathops
    from fontTools.pens.svgPathPen import SVGPathPen
    out={}; fs=[]
    for sub in ('latin','vietnamese'):
        s.FONT=B+sub+'-wdth-normal.woff2'; f=s.open_font(dict(wght=wght,wdth=wdth)); fs.append((f.getGlyphSet(),f.getBestCmap(),f['head'].unitsPerEm))
    for ch in set(txt)-{' '}:
        gs,cm,u=next(q for q in fs if ord(ch) in q[1])
        sh=pathops.Path(); gs[cm[ord(ch)]].draw(sh.getPen(glyphSet=gs)); sh.simplify(); pen=SVGPathPen(None,ntos=lambda v:f"{v:.3f}"); sh.draw(pen)
        out[ch]=[[tuple(np.array(q[:2],float)/u for q in c) for c in sg] for sg in s.svg_cubics(re.sub(r"(?<=\d)-"," -",pen.getCommands()))]
    return out
def emis(name,col,k):
    m=s.Mat(name); return m.out(m("Emission",Color=(*col,1),Strength=k))
def islands(cts):
    """split a glyph into separate pieces, each an outline followed by its holes, outline and holes wound opposite ways"""
    P=[np.array([sg[0] for sg in c]) for c in cts]
    area=[float(np.sum(p[:,0]*np.roll(p[:,1],-1)-p[:,1]*np.roll(p[:,0],-1)))/2 for p in P]
    def inside(q,p):
        n=False
        for (x0,y0),(x1,y1) in zip(p,np.roll(p,-1,0)):
            if (y0>q[1])!=(y1>q[1]) and q[0]<(x1-x0)*(q[1]-y0)/(y1-y0)+x0: n=not n
        return n
    par=[[j for j in range(len(P)) if j!=i and abs(area[j])>abs(area[i]) and inside(P[i][0],P[j])] for i in range(len(P))]
    rev=lambda c:[tuple(sg[::-1]) for sg in c[::-1]]
    fix=lambda i,pos:cts[i] if (area[i]>0)==pos else rev(cts[i])
    return [[fix(i,True)]+[fix(j,False) for j in range(len(P)) if len(par[j])==1 and par[j][0]==i] for i in range(len(P)) if not par[i]]
def row(txt,pos,wght,cap,a0,b0,z0,deep,mats,wdth=115,face=2.4):
    """a line of channel letters: black metal return, slim black lip, white lit face set just inside it"""
    g=glyphs(txt,wght,wdth); em=cap/.729      # .729 em = height of a Mona Sans capital
    R=Matrix((( U.x,0,-V.x),(U.y,0,-V.y),(0,1,0))).to_4x4(); obs=[]; end=0
    for i,(ch,x) in enumerate(pos):
        if ch==' ': continue
        lip=.011*cap/.6; bev=.004
        for j,isl in enumerate(islands(g[ch])):
            loops=s.flatten(isl,lambda q:((q[0]+x)*em,q[1]*em),14,lip*1.2)
            end=max(end,max(float(p[:,0].max()) for p,_ in loops))
            body=[(0,-deep),(0,-bev),(bev,0),(lip,0),(lip,-.006)]
            ob=s.solid(f"L{i}{ch}{j}",loops,[(body,0,1),([(0,-deep)],0,-1),([(lip,-.0055)],1,1)],mats)
            ob.matrix_world=Matrix.Translation(at(a0,b0,z0))@R; obs.append(ob)
    return obs,end

# ---- scene
A=json.load(open(os.path.join(HERE,'letters.json'))); P1,P2=A[:2] if LANG[:2]=='vi' else A[2:]; T1=''.join(c for c,_ in P1); T2=''.join(c for c,_ in P2)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles
c.device='CPU'; c.samples=SM; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.sample_clamp_indirect=4; c.caustics_reflective=False
sc.view_settings.view_transform='Standard'; sc.render.film_transparent=True; sc.render.use_compositing=False
black=s.simple('black',(.010,.011,.014),.30,.3); face=emis('face',(1.0,.985,.955),1.15); face.cycles.emission_sampling='FRONT'
h=.162
t=ground(900,969,-h)-at(0,0); TD=-(t.x*V.x+t.y*V.y); w=ground(545,885)-at(0,0); FB=w.x*V.x+w.y*V.y; print('tread depth',round(TD,2),'front set back',round(FB,2))
def a_of(px,b=0,z=0):   # metres along the edge for an image column
    lo,hi=-3.,14.
    for _ in range(50):
        m=(lo+hi)/2; lo,hi=(m,hi) if proj(at(m,b,z))[0]<px else (lo,m)
    return lo
O=[]
def place(P,T,wght,wdth,px0,px1,b,z,deep):
    a0=a_of(px0,b); L_=a_of(px1,b)-a0
    o,e=row(T,P,wght,1.0,a0,b,z,deep,[black,face],wdth)
    for q in o: bpy.data.objects.remove(q)
    cap=L_/e; o,e2=row(T,P,wght,cap,a0,b,z,deep,[black,face],wdth); print(T,'cap',round(cap,3),'len',round(e2,2)); return o,cap,a0,e2
def bar(a0,a1,b,z,th,dp):
    q=[at(a,bb,zz) for zz in (z,z+th) for a,bb in ((a0,b),(a1,b),(a1,b+dp),(a0,b+dp))]
    ob=s.mesh_ob('bar',[tuple(v) for v in q],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],[black]); O.append(ob)
# first line on a low black plinth, second line on the edge of the landing: tails of p, g, y hang in front of the stone
if not TALL:
    zp=.235; o,cap,a0,e=place(P1,T1,700,115,578,1206,.66,zp,.15); O+=o
    o,cap2,a2,e2=place(P2,T2,700,115,604,1096,-.03,0,.07); O+=o
    bar(a0-1.2,a0+e+.10,.695,0,zp-.004,.30)
else:
    cut=max(i for i,(c,_) in enumerate(P1) if c==' ' and i<len(P1)*.62)
    off=P1[cut+1][1]; X,Y=P1[:cut],[(c,x-off) for c,x in P1[cut+1:]]; tx,ty=(''.join(c for c,_ in q) for q in (X,Y))
    zp=.235; b=.66; long=X if len(X)>len(Y) else Y
    o,cap,a0,e=place(long,''.join(c for c,_ in long),700,115,562,1000,b,zp,.15)
    for q in o: bpy.data.objects.remove(q)
    z2=zp+cap*1.32
    o,e1=row(tx,X,700,cap,a0,b,z2,.15,[black,face],115); O+=o
    o,e2=row(ty,Y,700,cap,a0,b,zp,.15,[black,face],115); O+=o
    o,cap2,a2,_=place(P2,T2,700,115,592,1000,-.03,0,.06); O+=o
    m=max(e1,e2); bar(a0-1.2,a0+m+.10,b+.035,0,zp-.004,.30); bar(a0-.02,a0+m+.02,b+.05,z2-.05,.045,.09)
    for t in (.06,.5,.94): bar(a0+m*t-.02,a0+m*t+.02,b+.16,zp,z2-zp,.05)
# stand-ins for the real ground, only to catch light, shadow and reflection
prox=s.simple('stone',(.36,.33,.30),.38,0,.5); slate=s.simple('slate',(.10,.10,.11),.42,0,.5)
def quad(n,a,m): return s.mesh_ob(n,[tuple(v) for v in a],[(0,1,2,3)],[m])
G=[quad('land',[at(-9,0),at(14,0),at(14,FB+6),at(-9,FB+6)],prox),quad('r1',[at(-9,0,-h),at(14,0,-h),at(14,0,0),at(-9,0,0)],slate),
   quad('t1',[at(-9,-TD,-h),at(14,-TD,-h),at(14,0,-h),at(-9,0,-h)],slate),quad('r2',[at(-9,-TD,-2*h),at(14,-TD,-2*h),at(14,-TD,-h),at(-9,-TD,-h)],slate),
   quad('pave',[at(-9,-9,-2*h),at(14,-9,-2*h),at(14,-TD,-2*h),at(-9,-TD,-2*h)],prox)]
def light(p,q,w_,h_,Lm,col): return s.area('l',s.aim(p,q),w_,h_,Lm,col)
ca=a_of(700,FB)
light(at(ca,FB+.05,1.45),at(ca,FB-3,1.0),7.0,2.5,.55,(1,.74,.44))
for px,z in ((662,2.95),(992,2.95),(1156,2.95)):
    a=a_of(px-40,.8); light(at(a,.9,z),at(a,.9,0),.16,.16,55,(1,.80,.56))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.05,.085,.16,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.55
cd=bpy.data.cameras.new('c'); cam=sc.camera=s.link(bpy.data.objects.new('c',cd)); cd.sensor_fit='HORIZONTAL'; cd.sensor_width=36; cd.lens=F/W0*36; cd.shift_y=(HOR-H0/2)/W0; cam.location=(0,0,EYE); cam.rotation_euler=(math.pi/2,0,0)
def shoot(n):
    r=sc.render; r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=.2,.75 if TALL else .9,0,1-YTOP/H0; r.resolution_x,r.resolution_y=int(W0*K),int(H0*K); r.image_settings.file_format='OPEN_EXR'; r.image_settings.color_mode='RGBA'; r.image_settings.color_depth='16'; r.filepath=f'{TMP}/{n}.exr'; t0=time.time(); bpy.ops.render.render(write_still=True); print(n,round(time.time()-t0,1),flush=True)
for o in O: o.hide_render=True
shoot('clean')
for o in O: o.hide_render=False; o.visible_camera=False
shoot('lit')
for o in O: o.visible_camera=True
for g in G: g.is_holdout=True
shoot('let')

# ---- lay it into the photo
import OpenEXR
from PIL import Image, ImageDraw
dim=.75
def rd(n):
    with OpenEXR.File(f'{TMP}/{n}.exr',separate_channels=True) as f: c=f.channels(); return np.stack([np.array(c[k].pixels,np.float32) for k in 'RGBA'],-1)
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); de=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
cl,li,le=rd('clean'),rd('lit'),rd('let'); h,w=cl.shape[:2]
P=Image.open(PUB).convert('RGB').resize((w,h),1); ph=np.asarray(P)/255.; pl=lin(ph).astype(np.float32); k=w/1448
yy,xx=np.mgrid[0:h,0:w]/k
def blur(a,r):
    r=r*k; n=max(1,int(3*r+.5)); g=np.exp(-.5*(np.arange(-n,n+1)/r)**2); g/=g.sum(); a=a.astype(np.float32); b=a if a.ndim==3 else a[...,None]
    for ax in (0,1):
        N=b.shape[ax]+2*n; q=np.pad(b,[(n,n) if q==ax else (0,0) for q in range(3)],mode='edge'); M=N+2*n
        sh=[1,1,1]; sh[ax]=-1
        b=np.fft.irfft(np.fft.rfft(q,M,axis=ax)*np.fft.rfft(g,M).reshape(sh),M,axis=ax); b=np.take(b,range(2*n,N),axis=ax).astype(np.float32)
    return b if a.ndim==3 else b[...,0]
# the front hedge stays in front: leaves are dark or green, the stone behind them is warm and light
R,G,B=[ph[...,i] for i in range(3)]; lum=pl@[.2126,.7152,.0722]
warm=(R-B); leaf=np.clip((.30-np.maximum(R,0))/.06,0,1); leaf=np.maximum(leaf,np.clip((G-R+.015)/.03,0,1))
m=np.zeros((h,w),np.float32); zone=(xx<566)&(yy>855)&(yy<1010)&~((xx>527)&(yy>985)); m[zone]=leaf[zone]
# left hedge zone excludes the front's dark frame near the door
m[(xx>548)&(yy<905)]=0
for _ in range(max(1,int(round(k)))):      # pull the leaf mask in: its outermost pixels are half stone and would keep a bright rim
    m=np.minimum.reduce([m,np.roll(m,1,0),np.roll(m,-1,0),np.roll(m,1,1),np.roll(m,-1,1)])
m=blur(m,.45)[...,None]
ground=np.zeros((h,w),np.float32)
pts=[(300,1086),(300,905),(545,886),(1045,806),(1130,806),(1240,818),(1262,850),(1262,870),(985,960),(1010,1086)]
im=Image.new('L',(w,h),0); ImageDraw.Draw(im).polygon([(x*k,y*k) for x,y in pts],fill=255); ground=blur(np.asarray(im)/255.,3)
cl[:int((YTOP+2)*k)]=li[:int((YTOP+2)*k)]=1; ratio=np.clip((li[...,:3]+.004)/(cl[...,:3]+.004),.12,5); ratio=1+(ratio-1)*ground[...,None]*(1-np.clip((m-.35)/.65,0,1))
base=pl.copy()
# the room behind is turned down a little so the letters are the brightest thing below the sign
im=Image.new('L',(w,h),0); ImageDraw.Draw(im).polygon([(x*k,y*k) for x,y in [(172,300),(1050,462),(1050,812),(540,892),(172,960)]],fill=255); win=blur(np.asarray(im)/255.,2)[...,None]
base*=1-(1-dim)*win
fm=np.clip((le[...,:3].mean(-1)-.6)/.4,0,1); le[...,:3]*=(1-fm*(1-(.80+.20*np.clip(blur(fm,3.2)*1.25-.12,0,1))))[...,None]      # acrylic is a touch dimmer near its edge
side=blur(fm,38)[...,None]*m*zone[...,None]*2.6; base=base*(1+side*2.2)     # the hedge beside the letters catches their light
le=blur(le,.32); a=np.clip(le[...,3:],0,1)*(1-m); lc=le[...,:3]*(1-m)
out=base*ratio*(1-a)+lc
glow=blur(np.clip(lc-.35,0,None),5)*.08+blur(np.clip(lc-.35,0,None),30)*.07
out=out+glow*(1-a*.6)
im=Image.fromarray((np.clip(de(np.clip(out,0,1)),0,1)*255+.5).astype(np.uint8)); im=im.crop([int(v*k) for v in (468,186,1040,1046)]) if TALL else im; im.save(OUT,quality=90,method=6); print('saved',OUT,im.size)
