"""A people-and-parcels van and a small tall hatchback of no particular make, drawn here from curves. No outside model is used.
python3 tools/cars/van.py -- public/assets/van.bin
python3 tools/cars/van.py hatch -- public/assets/hatch.bin
Same file layout, axes and door hinge as sedan.py: x left, y up, z forward, metres."""
import sys,json,struct,math
out=sys.argv[-1];HATCH='hatch' in sys.argv[1:-1]
def curve(rows):
    """Smooth curve through the rows that never overshoots them."""
    xs=[r[0] for r in rows];ys=[r[1] for r in rows];n=len(xs)
    d=[(ys[i+1]-ys[i])/(xs[i+1]-xs[i]) for i in range(n-1)]
    m=[d[0]]+[0 if d[i-1]*d[i]<=0 else 2*d[i-1]*d[i]/(d[i-1]+d[i]) for i in range(1,n-1)]+[d[-1]]
    def f(x):
        if x<=xs[0]:return ys[0]
        if x>=xs[-1]:return ys[-1]
        i=next(i for i in range(n-1) if x<=xs[i+1]);h=xs[i+1]-xs[i];t=(x-xs[i])/h
        return ys[i]*(1+2*t)*(1-t)**2+h*m[i]*t*(1-t)**2+ys[i+1]*t*t*(3-2*t)+h*m[i+1]*t*t*(t-1)
    return f
if HATCH:
    REAR,NOSE=-2.0,2.17
    top=curve([(-2.0,1.475),(-1.8,1.515),(-1.3,1.57),(-.5,1.60),(.08,1.585),(.36,1.53),(.7,1.36),(1.05,1.13),(1.22,1.065),(1.6,1.02),(1.92,.955),(2.17,.85)])
    drop=curve([(-2.0,.13),(.1,.13),(.8,.09),(1.3,.065),(2.17,.085)])
    wide=curve([(-2.0,.83),(-1.5,.868),(-.6,.872),(.9,.872),(1.5,.868),(1.85,.84),(2.17,.75)])
    BELT,HIGH,TURN=.98,1.46,1.0
else:
    REAR,NOSE=-2.24,2.27
    top=curve([(-2.24,1.86),(-2,1.895),(-1,1.925),(.1,1.91),(.45,1.865),(.75,1.70),(1.1,1.40),(1.42,1.125),(1.6,1.065),(1.9,1.00),(2.12,.93),(2.27,.84)])
    drop=curve([(-2.24,.15),(.3,.15),(1.0,.10),(1.5,.065),(2.27,.09)])
    wide=curve([(-2.24,.845),(-1.7,.872),(-.6,.88),(.9,.88),(1.6,.865),(1.95,.835),(2.27,.75)])
    BELT,HIGH=1.06,1.76;TURN=1.08
def shoulder(z):return top(z)-drop(z)
def level(z,a):
    """Height of nominal level a: levels bunch up as the screen comes down and the nose falls."""
    s=shoulder(z);k=BELT+.02
    if a>BELT:a=BELT+(a-BELT)*(max(s,k)-BELT)/(HIGH-BELT)
    if s<k and a>.5:a=.5+(a-.5)*(s-.5)/(k-.5)
    return a
RELIEF=True
def girth(y,a):
    f=1-.055*max(0,(.52-y)/.24)**1.7-.02*max(0,(y-.78)/.3)**2*(y<TURN)
    if y>=TURN:f-=.02+.13*((y-TURN)/.72)**1.35
    # A line pressed along the side below the windows, and a hollow under it that holds shade.
    if RELIEF and y<TURN:f+=.010*max(0,1-abs(y-.84)/.07)-.022*max(0,1-abs(y-.64)/.17)**2*(3-2*max(0,1-abs(y-.64)/.17))
    return f
def point(z,a,inset=0,face=1):
    """a up to HIGH climbs the side; HIGH+0..1 goes over the roof to the middle."""
    w=wide(z)
    if a<=HIGH:
        y=level(z,a);x=w*girth(y,a)
    else:
        t=min(1,a-HIGH)*math.pi/2;s=shoulder(z);n=2/3.1
        x=w*girth(s,HIGH)*max(0,math.cos(t))**n;y=s+(top(z)-s)*math.sin(t)**n
    if inset:
        # Rounding of the two ends.
        x*=1-inset/.87;y=.62+(y-.62)*(1-inset/(.85 if z<0 else .42))
    return (face*x,y,z)
def normal(z,a,face=1):
    e=.004;p=point(z,a);b=point(z+e,a);b0=point(z-e,a);c=point(z,min(a+e,HIGH+.999));c0=point(z,a-e)
    u=[b[i]-b0[i] for i in range(3)];v=[c[i]-c0[i] for i in range(3)]
    n=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);l=math.sqrt(sum(q*q for q in n)) or 1
    s=1 if n[0]*p[0]+n[1]*(p[1]-.8)>0 else -1
    return (face*s*n[0]/l,s*n[1]/l,s*n[2]/l)
DOOR=(-.372,.857,.36,1.41 if HATCH else 1.70)
WIN=(-.29,.80,1.02,1.40) if HATCH else (-.29,.80,1.10,1.69)
# The windscreen from its head to its foot, and the front of its black band.
HEAD,FOOT,BAND=(.28,1.06,1.16) if HATCH else (.62,1.34,1.45)
def lean(p,n):
    """The hatchback's tail rakes forward above the waist."""
    k=min(1,max(0,(-1.35-p[2])/.5))*max(0,p[1]-1.0)
    if not HATCH or not k:return p,n
    m=(n[0],n[1]+.55*max(0,-n[2]),n[2]);l=math.sqrt(sum(v*v for v in m)) or 1
    return (p[0],p[1],p[2]+.62*k),tuple(v/l for v in m)
SWELL=.025 if HATCH else .03
def BOW(x,lod):return SWELL*max(0,1-(x/.74)**2) if lod<2 else 0
def bowed(x,lod):
    if lod==2:return (0,0,-1)
    k=SWELL*2*x/.74**2;l=math.hypot(1,k);return (k/l,0,-1/l)
levels=[]
for lod in(0,1,2):
    RELIEF=lod<2;groups={}
    def put(key,tris):
        ids,vs,ix=groups.setdefault(key,({},[],[]))
        for tri in tris:
            for p,n in tri:
                p,n=lean(p,n)
                k=tuple(round(v*8000) for v in p)+tuple(round(v*4) for v in n)
                if k not in ids:ids[k]=len(vs);vs.append((p,[0,0,0]))
                for i in range(3):vs[ids[k]][1][i]+=n[i]
                ix.append(ids[k])
    def quad(key,a,b,c,d):
        """Corners as (point,normal); wound to face their normals."""
        p,q,r=a[0],b[0],c[0];u=[q[i]-p[i] for i in range(3)];v=[r[i]-p[i] for i in range(3)]
        f=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
        if HATCH and sum(v*v for v in f)<1e-12:
            # Two corners meet: the other half says which way round it goes.
            p,q,r=a[0],c[0],d[0];u=[q[i]-p[i] for i in range(3)];v=[r[i]-p[i] for i in range(3)]
            f=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
        if sum(f[i]*(a[1][i]+c[1][i]) for i in range(3))<0:b,d=d,b
        put(key,[(a,b,c),(a,c,d)])
    def fine(lo,hi,step,marks=()):
        ms=sorted({lo,hi,*[m for m in marks if lo<m<hi]});o=[]
        for a,b in zip(ms,ms[1:]):
            n=max(1,round((b-a)/step));o+=[a+(b-a)*i/n for i in range(n)]
        return o+[hi]
    step=[.075,.16,.42][lod]
    zs=fine(REAR,NOSE,step,(DOOR[0],DOOR[1],WIN[0],WIN[1],HEAD,FOOT)+(() if lod==2 or HATCH else (1.42,))+tuple(c+.375*math.cos(math.pi*k/[10,6,5][lod]) for c in(1.35,-1.304) for k in range([10,6,5][lod]+1)))
    ups=fine(.28,HIGH,[.07,.14,.3][lod],(DOOR[2],DOOR[3],WIN[2],WIN[3],.5)+((.64,.77,.84,.91) if lod<2 else ()))
    over=[HIGH+i/[10,6,3][lod] for i in range([10,6,3][lod]+1)]
    lev=ups+over[1:]
    # Arches are cut by moving the lowest rows of the side up round the wheel.
    def arch(z,a):
        for c in(1.35,-1.304):
            r=.375;d=abs(z-c)
            if d<r-1e-6:
                h=.316+math.sqrt(r*r-d*d)
                if h>a:return h
        return a
    for face in(1,-1):
        side='doorl' if face>0 else 'door'
        for i in range(len(zs)-1):
            for j in range(len(lev)-1):
                z0,z1,a0,a1=zs[i],zs[i+1],lev[j],lev[j+1];zm,am=(z0+z1)/2,(a0+a1)/2
                part=side if DOOR[0]<zm<DOOR[1] and DOOR[2]<am<DOOR[3] else 'body'
                if WIN[0]<zm<WIN[1] and WIN[2]<am<WIN[3]:continue
                if HEAD<zm<FOOT and am>HIGH+.3:continue
                def c(z,a):
                    b=arch(z,a) if am<HIGH else a
                    return (point(z,b,0,face),normal(z,b,face))
                if am<HIGH and arch(z0,a1)>a1 and arch(z1,a1)>a1:continue
                quad(part+':paint',c(z0,a0),c(z1,a0),c(z1,a1),c(z0,a1))
    # Rounded ends and their flat middles.
    n=[4,2,1][lod];R=.13
    for end,z in((-1,REAR),(1,NOSE)):
        ring=[[] for _ in range(n+1)]
        for k in range(n+1):
            t=math.pi/2*k/n;ins=R*(1-math.cos(t));dz=R*math.sin(t)*(.55 if end>0 else .6)
            for face in(1,-1):
                row=lev if face>0 else lev[::-1][1:]
                for a in row:
                    p=point(z,a,ins,face);m=normal(z,a,face)
                    q=(m[0]*math.cos(t),m[1]*math.cos(t),end*math.sin(t));l=math.sqrt(sum(v*v for v in q));ring[k].append(((p[0],p[1],z+end*dz),tuple(v/l for v in q)))
        for k in range(n):
            for i in range(len(ring[k])-1):quad('body:paint',ring[k][i],ring[k][i+1],ring[k+1][i+1],ring[k+1][i])
        flat=(0,0,end);last=ring[-1];h=len(last)//2
        if end<0 and BOW(0,lod):
            # The tailgate swells a little towards the middle, so light runs across it.
            m=[14 if HATCH else 12,5 if HATCH else 3][lod]
            def b(i,t):
                p,q=last[i][0],last[-1-i][0];x=p[0]+(q[0]-p[0])*t;return ((x,p[1],p[2]-BOW(x,lod)),bowed(x,lod))
            for i in range(h):
                for k in range(m):quad('body:paint',b(i,k/m),b(i+1,k/m),b(i+1,(k+1)/m),b(i,(k+1)/m))
        else:
            for i in range(h):quad('body:paint',(last[i][0],flat),(last[i+1][0],flat),(last[-2-i][0],flat),(last[-1-i][0],flat))
    back,front=REAR-R*.6,NOSE+R*.55
    # Patches that lie on the skin: windows, rubbers, seams, mouldings.
    def patch(key,z0,z1,a0,a1,off,face,nz=0,na=0,cut=0):
        # A thin line takes the rows and columns of the skin under it, or it
        # would sink between them wherever the side is pressed in or out.
        thin=lod<2 and not cut and min(z1-z0,a1-a0)<.02
        Z=[z0]+[z for z in zs if z0+.002<z<z1-.002]+[z1] if thin and z1-z0>.02 else [];A=[a0]+[a for a in lev if a0+.002<a<a1-.002]+[a1] if thin and a1-a0>.02 else []
        if thin:off=max(off,.0026)
        nz=len(Z)-1 if Z else nz or max(1,round((z1-z0)/step));na=len(A)-1 if A else na or max(1,round((a1-a0)/[.1,.2,.4][lod]))
        def c(i,j):
            z=Z[i] if Z else z0+(z1-z0)*i/nz;a=A[j] if A else a0+(a1-a0)*j/na
            if cut:
                # Rounded corners: pull the corner points in.
                u,v=abs(i/nz*2-1),abs(j/na*2-1);k=1-(1-.72**.5)*(u*v)**5
                z=(z0+z1)/2+(z-(z0+z1)/2)*(1-(1-k)*cut/(z1-z0)*2);a=(a0+a1)/2+(a-(a0+a1)/2)*(1-(1-k)*cut/(a1-a0)*2)
            m=normal(z,a,face);p=point(z,a,0,face);return (tuple(p[q]+m[q]*off for q in range(3)),m)
        for i in range(nz):
            for j in range(na):quad(key,c(i,j),c(i+1,j),c(i+1,j+1),c(i,j+1))
    def frame(key,z0,z1,a0,a1,w,off,face):
        patch(key,z0-w,z1+w,a0-w,a0+.004,off,face,0,1);patch(key,z0-w,z1+w,a1-.004,a1+w,off,face,0,1)
        patch(key,z0-w,z0+.004,a0,a1,off,face,1);patch(key,z1-.004,z1+w,a0,a1,off,face,1)
    def box(key,x,y,z,w,h,l,r=.02):
        """Box with bevelled edges, centre x,y,z."""
        r=min(r,w/2.2,h/2.2,l/2.2);V=[]
        for s in((1,0,0),(0,1,0),(0,0,1)):
            for e in(1,-1):
                n=tuple(e*v for v in s);u=(s[1],s[2],s[0]);v=(s[2],s[0],s[1]);H=(w/2,h/2,l/2)
                def c(a,b):
                    p=[n[i]*H[i]+u[i]*a*(H[i]-r)+v[i]*b*(H[i]-r) for i in range(3)]
                    return ((x+p[0],y+p[1],z+p[2]),n)
                quad(key,c(-1,-1),c(1,-1),c(1,1),c(-1,1))
        if lod<2:
            for i,j in((0,1),(1,2),(0,2)):
                k=3-i-j;H=(w/2,h/2,l/2)
                for a in(1,-1):
                    for b in(1,-1):
                        ni=[0,0,0];nj=[0,0,0];ni[i]=a;nj[j]=b
                        def c(n,e):
                            p=[0,0,0];p[i]=a*(H[i]-(0 if n is ni else r));p[j]=b*(H[j]-(0 if n is nj else r));p[k]=e*(H[k]-r)
                            return ((x+p[0],y+p[1],z+p[2]),tuple(n))
                        quad(key,c(ni,-1),c(ni,1),c(nj,1),c(nj,-1))
    for face in(1,-1):
        side='doorl' if face>0 else 'door'
        patch(side+':glass',WIN[0],WIN[1],WIN[2],WIN[3],-.006,face)
        frame(side+':trim',WIN[0],WIN[1],WIN[2],WIN[3],.022,.003,face)
        # Dark privacy glass behind the front doors, in its own rubber.
        for z0,z1 in((-1.15,-.47),(-1.72,-1.25)) if HATCH else((-1.27,-.47),(-2.06,-1.37)):
            lo,hi=(1.02,1.40) if HATCH else (1.11,1.67)
            patch('body:trim',z0-.03,z1+.03,lo-.03,hi+.03,.003,face,cut=.09);patch('body:glass',z0,z1,lo,hi,.012 if lod==0 and not HATCH else .007,face,cut=.09)
            if lod==0 and not HATCH:
                # Across the cabin one sees the windows of the other side, and a seat against them.
                patch('body:haze',z0+.07,z1-.07,1.36,hi-.05,.0055,face,cut=.07);m=(z0+z1)/2
                patch('body:cabin',m-.17,m+.02,1.30,1.53,.0085,face,cut=.06);patch('body:cabin',z0+.07,z1-.07,1.28,1.39,.0085,face,0,1)
        if lod<2:
            for z in(DOOR[0],DOOR[1]):patch('body:trim',z-.004,z+.004,DOOR[2] if z<0 else .70,DOOR[3] if z<0 else DOOR[3]-.1,.0012,face,1)
            patch('body:trim',DOOR[0],DOOR[1]-.1,DOOR[2]-.004,DOOR[2]+.004,.0012,face,0,1)
            if HATCH:
                patch('body:trim',-1.204,-1.196,.80,1.44,.0012,face,1)
                # Roof rails: one bar that follows the roof and dips to meet it at both ends.
                rail=[-1.72,-1.66]+[-1.66+1.6*i/6 for i in range(1,7)]+[0.0]
                def roof(z):return next(p[1] for p in (point(z,HIGH+k/200) for k in range(200)) if p[0]<=.60)
                def bar(i,x,y,n):
                    z=rail[i];end=i in(0,len(rail)-1);return ((face*(.60+x),roof(z)+(-.02 if end else y),z),(face*n[0],n[1],0))
                for i in range(len(rail)-1):
                    for (x0,y0,x1,y1,n) in((-.016,-.02,-.012,.045,(-1,0)),(-.012,.045,.012,.045,(0,1)),(.012,.045,.016,-.02,(1,0))):
                        quad('body:trim',bar(i,x0,y0,n),bar(i+1,x0,y0,n),bar(i+1,x1,y1,n),bar(i,x1,y1,n))
            else:
                patch('body:trim',-1.324,-1.316,.86,1.72,.0012,face,1);patch('body:trim',-2.12,-1.32,.955,.972,.002,face,0,1)
                patch('body:trim',-1.32,-.38,1.722,1.73,.0012,face,0,1)
            grip=.90 if HATCH else .965
            if not HATCH:
                # Each grip bridges a dark hollow, painted like the door.
                for key,z in((side,-.27),('body',-.49)):
                    patch(key+':trim',z-.085,z+.085,grip-.035,grip+.03,.0028,face,cut=.03);X=point(z,grip)[0]
                    box(key+':paint',face*(X+.0135),grip+.004,z,.011,.026,.165,.006)
                    for e in(-.07,.07) if lod==0 else():box(key+':paint',face*(X+.006),grip+.004,z+e,.014,.024,.022,.005)
            else:box(side+':trim',face*(point(-.26,.97)[0]+.012),grip,-.27,.028,.03,.15,.012)
            if HATCH:box('body:trim',face*(point(-.46,.97)[0]+.012),grip,-.49,.028,.03,.13,.012)
        if HATCH:patch('body:trim',-.90,.93,.28,.43,.008,face,0,1);patch(side+':chrome',-.36,.84,.985,1.0,.006,face,0,1);patch('body:chrome',-1.72,-.38,.985,1.0,.006,face,0,1)
        else:
            patch('body:trim',-1.90+.0,-1.69,.52,.60,.012,face,0,1);patch('body:trim',-.93,-.38,.52,.60,.012,face,0,1)
            patch(side+':trim',-.365,.85,.52,.60,.012,face,0,1);patch('body:trim',1.74,2.2,.42,.50,.01,face,0,1)
            patch('body:trim',-.93,.96,.28,.355,.006,face,0,1)
        # Mirrors on short arms.
        MY=1.08 if HATCH else 1.17;box(side+':trim',face*.93,MY-.05,.76,.12,.035,.05,.012);
        # A rounded shell, its open end to the rear with the glass just inside.
        m,k=[(20,5) if HATCH else (16,4),(12,3),(6,1)][lod];hx,hy,deep=.076,.104,.105
        def shell(i,j):
            a=2*math.pi*i/m;t=j/k;f=(1-t**2.2)**.5 if t<1 else 0;e=2/3.4
            c,s=math.cos(a),math.sin(a);X=math.copysign(abs(c)**e,c);Y=math.copysign(abs(s)**e,s)
            n=(face*c*(1-t*.8),s*(1-t*.8),.15+t);l=math.sqrt(sum(q*q for q in n))
            return ((face*(1.0+X*hx*f),MY+Y*hy*f,.722+deep*t),tuple(q/l for q in n))
        def rim(i,f,z):
            p=shell(i,0)[0];return ((face*1.0+(p[0]-face*1.0)*f,MY+(p[1]-MY)*f,z),(0,0,-1))
        for i in range(m):
            for j in range(k):quad(side+':trim',shell(i,j),shell(i+1,j),shell(i+1,j+1),shell(i,j+1))
            quad(side+':trim',rim(i,1,.722),rim(i+1,1,.722),rim(i+1,.9,.728),rim(i,.9,.728))
            put(side+':chrome',[(rim(i,.9,.728),rim(i+1,.9,.728),((face*1.0,MY,.728),(0,0,-1)))] if face<0 else [(rim(i+1,.9,.728),rim(i,.9,.728),((face*1.0,MY,.728),(0,0,-1)))])
        # Arch lips and wells.
        LIP=.07 if HATCH else .042
        for cz in(1.35,-1.304):
            m=[20 if HATCH else 18,6,5][lod];arc=[]
            for i in range(m+1):
                t=math.pi*(.0+i/m);r=.375;y=.316+r*math.sin(t);z=cz+r*math.cos(t);y=max(y,.29)
                arc.append((z,y,t))
            for (z,y,t),(Z,Y,T) in zip(arc,arc[1:]):
                def lip(z,y,t,r,off):
                    zz=z+math.cos(t)*r;yy=y+math.sin(t)*r
                    return (point(zz,yy,0,face)[0]+face*off,yy,zz)
                o=(face,0,0)
                quad('body:trim',(lip(z,y,t,-.004,.016),o),(lip(Z,Y,T,-.004,.016),o),(lip(Z,Y,T,LIP,.008),o),(lip(z,y,t,LIP,.008),o))
                e=lambda t:(0,-math.sin(t),-math.cos(t))
                quad('body:trim',(lip(z,y,t,-.004,.016),e(t)),(lip(Z,Y,T,-.004,.016),e(T)),((face*.52,Y,Z),e(T)),((face*.52,y,z),e(t)))
            quad('body:trim',*[((face*.52,y,cz+q),(face,0,0)) for q,y in((-.38,.28),(.38,.28),(.38,.70),(-.38,.70))])
        # Lamps: tall at the back, swept at the front.
        if HATCH:
            # One lamp wraps the corner: a dark red shell, a lit line along its top and down its inner end, amber below.
            def corner(key,a0,a1,off,t0=0,t1=1):
                m=[5,3,1][lod]
                def c(t,a):
                    w=math.pi/2*t;ins=.13*(1-math.cos(w));p=point(REAR,a,ins,face);q=normal(REAR,a,face)
                    q=(q[0]*math.cos(w),q[1]*math.cos(w),-math.sin(w));l=math.sqrt(sum(v*v for v in q));q=tuple(v/l for v in q)
                    return ((p[0]+q[0]*off,p[1]+q[1]*off,REAR-.13*.6*math.sin(w)+q[2]*off),q)
                for k in range(m):
                    u,v=t0+(t1-t0)*k/m,t0+(t1-t0)*(k+1)/m;quad(key,c(u,a0),c(v,a0),c(v,a1),c(u,a1))
            patch('body:trim',REAR,REAR+.26,.80,1.0,.004,face);patch('body:garnet',REAR,REAR+.24,.865,.99,.009,face);patch('body:amber',REAR,REAR+.16,.815,.855,.009,face)
            corner('body:trim',.80,1.0,.004);corner('body:garnet',.865,.99,.009);corner('body:amber',.815,.855,.009)
            patch('body:rear',REAR,REAR+.22,.962,.980,.013,face,0,1);corner('body:rear',.962,.980,.013)
        else:
            # One tall housing wraps the corner of the body: a rubber bed, three lenses that stand proud of it
            # with their own edges, and lit bars deep in the red one.
            SIDE,IN=.10,.612
            def path(sz,xi,a):
                """Skin points from the flank round the corner to the tailgate at height a."""
                o=[(point(REAR+sz,a,0,face),normal(REAR+sz,a,face))];m=[4,2,1][lod]
                for k in range(m+1):
                    w=math.pi/2*k/m;q=point(REAR,a,.13*(1-math.cos(w)),face);n=normal(REAR,a,face)
                    n=(n[0]*math.cos(w),n[1]*math.cos(w),-math.sin(w));l=math.sqrt(sum(v*v for v in n));o.append(((q[0],q[1],REAR-.13*.6*math.sin(w)),tuple(v/l for v in n)))
                y=o[0][0][1];o.append(((face*xi,y,back-BOW(xi,lod)),bowed(face*xi,lod)));return o
            def lens(key,a0,a1,off,base,sz,xi):
                h=3 if lod==0 and a1-a0>.1 else 1;rows=[a0+(a1-a0)*i/h for i in range(h+1)];P=[path(sz,xi,a) for a in rows]
                up=lambda q,o:(tuple(q[0][i]+q[1][i]*o for i in range(3)),q[1])
                for A,B in zip(P,P[1:]):
                    for k in range(len(A)-1):quad(key,up(A[k],off),up(A[k+1],off),up(B[k+1],off),up(B[k],off))
                if lod==0 and off-base>.006:
                    # The edges that give it thickness.
                    for row,ny in((P[0],-1),(P[-1],1)):
                        f=(0,ny,0)
                        for k in range(len(row)-1):quad(key,(up(row[k],base)[0],f),(up(row[k+1],base)[0],f),(up(row[k+1],off)[0],f),(up(row[k],off)[0],f))
                    for end,f in((0,(0,0,1)),(-1,(-face,0,0))):
                        for A,B in zip(P,P[1:]):quad(key,(up(A[end],base)[0],f),(up(B[end],base)[0],f),(up(B[end],off)[0],f),(up(A[end],off)[0],f))
            lens('body:trim',.83,1.345,.005,0,SIDE+.012,IN-.012)
            lens('body:garnet',1.01,1.33,.020,.005,SIDE,IN);lens('body:reflector',.935,1.0,.018,.005,SIDE*.8,IN);lens('body:amber',.845,.925,.019,.005,SIDE,IN)
            if lod==0:
                for y in(1.05,1.17,1.29):lens('body:rear',y,y+.014,.0215,.0195,.02,IN+.018)
        def nose(key,x0,x1,y0,y1,z,lift=0):
            f=(0,0,1);quad(key,((face*x0,y0,z),f),((face*x1,y0+lift,z),f),((face*x1,y1+lift,z),f),((face*x0,y1,z),f))
        patch('body:trim',NOSE-.25,NOSE,.665,.86,.003,face);patch('body:cover',NOSE-.23,NOSE,.68,.845,.0075,face)
        sweep=lambda key,pts,e:quad(key,*[((face*x,y,front+e),(0,0,1)) for x,y in pts])
        if HATCH:
            # Narrow lamps above, round ones low in the bumper.
            sweep('body:trim',[(.36,.70),(.665,.675),(.665,.785),(.40,.775)],.003);sweep('body:reflector',[(.39,.709),(.655,.688),(.655,.775),(.415,.766)],.006)
            sweep('body:front',[(.40,.712),(.655,.692),(.655,.712),(.404,.731)],.010);sweep('body:front',[(.50,.735),(.60,.728),(.60,.764),(.51,.762)],.010)
            sweep('body:trim',[(.47,.43),(.66,.43),(.645,.56),(.49,.54)],.004);sweep('body:front',[(.535,.46),(.595,.46),(.595,.52),(.535,.52)],.010)
        else:
            sweep('body:trim',[(.33,.665),(.665,.635),(.665,.815),(.37,.775)],.003)
            sweep('body:reflector',[(.35,.677),(.655,.65),(.655,.80),(.385,.764)],.006);sweep('body:front',[(.42,.69),(.56,.678),(.56,.772),(.435,.755)],.010)
            sweep('body:amber',[(.60,.667),(.648,.663),(.648,.787),(.60,.78)],.010)
        f=(0,0,-1)
        if HATCH:
            # Inner part of the same lamp, on the bowed tailgate.
            E=.735
            def strip(key,x0,x1,y0,y1,e):
                m=[5,3,1][lod]
                def c(t,y):q=face*(x0+(x1-x0)*t);return ((q,y,back-e-BOW(q,lod)),bowed(q,lod))
                for k in range(m):quad(key,c(k/m,y0),c((k+1)/m,y0),c((k+1)/m,y1),c(k/m,y1))
            strip('body:trim',.38,E,.80,1.0,.004);strip('body:garnet',.395,E,.865,.99,.009);strip('body:amber',.56,E,.815,.855,.009);strip('body:reflector',.395,.55,.815,.855,.009)
            strip('body:rear',.41,E,.962,.980,.013);strip('body:rear',.41,.43,.882,.962,.013)
            if lod<2:
                for x in(.50,.58,.66):strip('body:rear',x,x+.045,.895,.935,.012)
            # Reflector low in the bumper.
            strip('body:trim',.50,.70,.445,.50,.004);strip('body:garnet',.515,.685,.455,.49,.009)
        else:
            pass
    def plane(key,end,x0,x1,y0,y1,off,X=None):
        if HATCH and end<0 and y0<1.0<y1:
            # The tail bends at the waist, so a strip across it is two strips.
            plane(key,end,x0,x1,y0,1.0,off);y0=1.0
        X=X or (x0,x1)
        if end<0 and BOW(0,lod):
            m=max(1,round((x1-x0)/[.1,.3][lod]))
            def c(t,y,x):q=x[0]+(x[1]-x[0])*t;return ((q,y,back-off-BOW(q,lod)),bowed(q,lod))
            for k in range(m):quad(key,c(k/m,y0,(x0,x1)),c((k+1)/m,y0,(x0,x1)),c((k+1)/m,y1,X),c(k/m,y1,X))
            return
        z=front+off if end>0 else back-off;quad(key,*[((x,y,z),(0,0,end)) for x,y in((x0,y0),(x1,y0),(X[1],y1),(X[0],y1))])
    def bumper(end,y0,y1,out,reach):
        """One moulding round the whole end of the car, from wheel arch to wheel arch."""
        a=(y0+y1)/2;tip=NOSE if end>0 else REAR;squash=.55 if end>0 else .6;m=[5 if HATCH else 4,2,1][lod];g=[3,2,1][lod];half=[]
        for k in range(g):
            z=tip-end*reach*(1-k/g);half.append((point(z,a)[0],z,1,0))
        for k in range(m+1):
            t=math.pi/2*k/m;half.append((point(tip,a,.13*(1-math.cos(t)))[0],tip+end*.13*squash*math.sin(t),math.cos(t),end*math.sin(t)))
        w=half[-1][0];c=([4,3 if HATCH else 2,1] if end<0 else [1,1,1])[lod]
        for k in range(1,c+1):
            x=w*(1-k/c);n=bowed(x,lod) if end<0 else(0,0,1);half.append((x,tip+end*(.13*squash+(BOW(x,lod) if end<0 else 0)),n[0],n[2]))
        path=half+[(-x,z,-nx,nz) for x,z,nx,nz in half[-2::-1]]
        def c(q,d,y,ny):
            x,z,nx,nz=q;e=min(1,abs(tip-end*reach-z)/.06+.25);k=(1-ny*ny)**.5;return ((x+nx*d*e,y,z+nz*d*e),(nx*k,ny,nz*k))
        for p,q in zip(path,path[1:]):
            quad('body:trim',c(p,-.05,y0,-1),c(q,-.05,y0,-1),c(q,out-.012,y0,-1),c(p,out-.012,y0,-1))
            quad('body:trim',c(p,out-.012,y0,-.7),c(q,out-.012,y0,-.7),c(q,out,y0+.018,0),c(p,out,y0+.018,0))
            quad('body:trim',c(p,out,y0+.018,0),c(q,out,y0+.018,0),c(q,out,y1-.018,.1),c(p,out,y1-.018,.1))
            quad('body:trim',c(p,out,y1-.018,.5),c(q,out,y1-.018,.5),c(q,-.02,y1,.99),c(p,-.02,y1,.99))
    # Front: grille with bars, bumper. Back: window, tailgate seam, bumper.
    if HATCH:
        plane('body:trim',1,-.36,.36,.715,.765,.004,(-.39,.39));plane('body:trim',1,-.34,.34,.44,.64,.004,(-.42,.42))
        if lod<2:
            box('body:chrome',0,.708,front+.006,.72,.01,.012,.003);box('body:chrome',0,.74,front+.012,.10,.045,.014,.012)
            for y in(.49,.54,.59):box('body:trim',0,y,front+.008,.70+(y-.49)*.7,.012,.014,.003)
            plane('body:trim',-1,-.62,.62,.66,.668,.002);plane('body:trim',-1,-.628,-.62,.66,1.3,.002);plane('body:trim',-1,.62,.628,.66,1.3,.002)
            box('body:chrome',0,.865,back-.01-BOW(0,lod),.10,.045,.014,.012)
            # Number plate in a dark hollow with a lip over it, and a shut line above the bumper.
            plane('body:trim',-1,-.34,.34,.475,.635,.004,(-.31,.31));box('body:trim',0,.648,back-.02-BOW(0,lod),.60,.022,.05,.008)
            plane('body:trim',-1,-.70,.70,.425,.432,.003)
            # Fuel flap on the near side.
            for q in((-1.60,-1.593,.74,.90),(-1.43,-1.423,.74,.90)):patch('body:trim',*q,.0015,1,1)
            patch('body:trim',-1.60,-1.423,.74,.747,.0015,1,0,1);patch('body:trim',-1.60,-1.423,.893,.90,.0015,1,0,1)
        plane('body:trim',-1,-.39,.39,.925,.99,.004);plane('body:rear',-1,-.40,.40,.962,.974,.012)
        bumper(1,.265,.415,.035,.25);bumper(-1,.27,.425,.035,.18);plane('body:chrome',-1,-.36,.36,.30,.335,.037)
        box('body:trim',0,.36,front+.036,.46,.10,.02,.006);box('body:trim',0,.55,back-.012-BOW(0,lod),.46,.13,.03,.006)
        plane('body:trim',-1,-.655,.655,1.02,1.345,.004,(-.545,.545));plane('body:glass',-1,-.63,.63,1.045,1.325,.009,(-.525,.525))
        box('body:paint',0,1.44,REAR-.06,1.06,.03,.24,.012)
        if lod<2:box('body:trim',.0,1.06,back-.02-BOW(0,lod),.56,.014,.014,.004);box('body:rear',0,1.418,REAR-.172,.34,.012,.012,.003)
    else:
        plane('body:trim',1,-.31,.31,.675,.765,.004,(-.34,.34));plane('body:trim',1,-.45,.45,.575,.625,.004)
        if lod<2:
            for y in(.70,.738):box('body:chrome',0,y,front+.008,.62,.008,.012,.003)
            for x in(-.012,):box('body:chrome',0,.72,front+.014,.085,.05,.014,.012)
            # The shut line of the tailgate, just inside the lamps.
            plane('body:trim',-1,-.592,.592,.70,.708,.0026)
            for q in(-1,1):plane('body:trim',-1,*sorted((q*.592,q*.584)),.70,1.70,.0026,sorted((q*.574,q*.566)))
            B=lambda x:back-BOW(x,lod)
            box('body:trim',0,.80,B(.2)-.012,.5,.035,.03,.01);box('body:chrome',0,.905,B(0)-.01,.10,.045,.014,.012)
            # Wiper on its hub, a third stop lamp under the roof, the name of the model in small raised marks.
            box('body:trim',0,1.135,B(0)-.02,.05,.05,.03,.012)
            for k in range(3) if lod==0 else ():box('body:trim',-.06-.13*k,1.15+.005*k,B(.06+.13*k)-.024,.138,.014,.012,.004)
            box('body:trim',0,1.712,B(0)-.006,.36,.03,.02,.006);box('body:rear',0,1.712,B(0)-.015,.32,.014,.012,.003)
            for k,w in enumerate((.03,.018,.03,.03)) if lod==0 else ():box('body:chrome',.40+.037*k,.90,B(.45)-.004,w,.026,.006,.002)
            for face in(1,-1):
                quad('body:garnet',*[((face*x,y,back-.055-BOW(x,lod)),(0,0,-1)) for x,y in((.50,.44),(.655,.44),(.655,.475),(.50,.475))])
        bumper(1,.27,.56,.035,.30);bumper(-1,.262,.57,.04,.30)
        box('body:trim',0,.36,front+.036,.46,.10,.02,.006);box('body:trim',0,.55,back-.045-BOW(0,lod),.46,.10,.02,.006)
        plane('body:trim',-1,-.60,.60,1.12,1.68,.003,(-.545,.545));plane('body:glass',-1,-.572,.572,1.145,1.655,.013 if lod==0 else .007,(-.522,.522))
        if lod==0:
            # Daylight from the windscreen behind the back bench and its two headrests.
            plane('body:haze',-1,-.50,.50,1.37,1.61,.006,(-.47,.47))
            for x in(-.27,.27):plane('body:cabin',-1,x-.12,x+.12,1.36,1.50,.0095,(x-.095,x+.095))
            plane('body:cabin',-1,-.50,.50,1.32,1.40,.0095)
    # Windscreen: an opening from pillar to pillar, glazed, with a black band.
    for face in(1,-1):
        patch('body:glass',HEAD,FOOT,HIGH+.3,HIGH+1,-.004,face);patch('body:trim',HEAD,FOOT,HIGH+.27,HIGH+.325,.002,face,0,1)
        patch('body:trim',HEAD-.035,HEAD+.02,HIGH+.27,HIGH+1,.002,face,1);patch('body:trim',FOOT-.04,BAND,HIGH+.27,HIGH+1,.002,face,1)
        if lod<2:patch('body:trim',BAND+.07,BAND+.078,HIGH+.05,HIGH+1,.001,face,1)
    # Cabin: floor, bulkhead, dash, seats, lining. Nothing behind the seats is ever seen.
    k='body:cabin';up=(0,1,0);CEIL=1.515 if HATCH else 1.79
    quad(k,((-.80,.40,-.5),up),((.80,.40,-.5),up),((.80,.40,1.3),up),((-.80,.40,1.3),up))
    quad(k,*[((x,y,-.46),(0,0,1)) for x,y in((-.82,.38),(.82,.38),(.62 if HATCH else .70,CEIL+.05),(-.62 if HATCH else -.70,CEIL+.05))])
    w,b,g=(.60,CEIL-.02,.24) if HATCH else (.66,1.72,.55);o=(0,-1,0);quad(k,((-(w+.02),CEIL,-.46),o),((w+.02,CEIL,-.46),o),((w,b,g),o),((-w,b,g),o))
    box(k,0,.82 if HATCH else .86,1.0 if HATCH else 1.12,1.60,.34,.52,.08)
    for face in(1,-1):
        o=(-face,0,0);side='doorl' if face>0 else 'door'
        quad(side+':cabin',((face*.80,.40,-.36),o),((face*.80,.40,.85),o),((face*.80,WIN[2]-.03,.85),o),((face*.80,WIN[2]-.03,-.36),o))
    if lod<2:
        for x in(-.394,.394):box(k,x,.60,.14,.50,.16,.50,.05);box(k,x,.98,-.16,.48,.66,.13,.05);box(k,x,1.35 if HATCH else 1.40,-.17,.26,.18,.10,.04)
    quad('body:trim',*[((x,.285,z),(0,-1,0)) for x,z in((-.5,-2.2),(.5,-2.2),(.5,2.2),(-.5,2.2))])
    # Wheel: tyre and a plain pressed steel disc with ten holes.
    m=[28,16,9][lod];r=.353
    def lathe(key,prof):
        for (x0,r0),(x1,r1) in zip(prof,prof[1:]):
            l=math.hypot(x1-x0,r1-r0) or 1;nx,nr=(-(r1-r0)/l,(x1-x0)/l)
            if nr<0 and key.endswith('rubber'):nx,nr=-nx,-nr
            if key.endswith('chrome') and nx<0:nx,nr=-nx,-nr
            for i in range(m):
                t,T=2*math.pi*i/m,2*math.pi*(i+1)/m;c=lambda x,q,t:((x,q*math.sin(t),q*math.cos(t)),(nx,nr*math.sin(t),nr*math.cos(t)))
                quad(key,c(x0,r0,t),c(x1,r1,t),c(x1,r1,T),c(x0,r0,T))
    lathe('wheel:rubber',[(-.10,.23),(-.108,.31),(-.085,r-.004),(-.05,r),(.05,r),(.085,r-.004),(.108,.31),(.10,.232)])
    if HATCH:
        # A dark dish behind five forked spokes.
        lathe('wheel:chrome',[(.10,.236),(.094,.222),(.06,.212)]);lathe('wheel:trim',[(.06,.212),(.02,.20),(.02,.0001)])
        for i in range(5):
            for fork in(-1,1):
                t=2*math.pi*i/5
                def c(q,w,x):
                    a=t+fork*(.07+.15*(q-.05)/.165);return (x,q*math.sin(a)+w*math.cos(a),q*math.cos(a)-w*math.sin(a))
                f=(1,0,0);A,B,C,D=c(.04,-.017,.088),c(.216,-.013,.078),c(.216,.013,.078),c(.04,.017,.088)
                quad('wheel:chrome',(A,f),(B,f),(C,f),(D,f))
                if lod<2:
                    for P,Q,u in((A,B,-1),(C,D,1)):
                        n=(0,u*math.cos(t),-u*math.sin(t));quad('wheel:trim',(P,n),(Q,n),((.03,Q[1],Q[2]),n),((.03,P[1],P[2]),n))
        lathe('wheel:chrome',[(.086,.052),(.094,.04),(.094,.0001)])
    else:
        lathe('wheel:chrome',[(.10,.236),(.092,.222),(.045,.205),(.052,.17),(.07,.12),(.066,.075),(.088,.06),(.09,.0001)])
        if lod<2:
            for i in range(10):
                t=2*math.pi*i/10;cy,cz=.158*math.sin(t),.158*math.cos(t);f=(1,0,0)
                pts=[((.064,cy+.02*math.sin(q*math.pi/3),cz+.02*math.cos(q*math.pi/3)),f) for q in range(6)]
                quad('wheel:rubber',*pts[:4]);quad('wheel:rubber',pts[3],pts[4],pts[5],pts[0])
    levels.append(groups)
head=[];blob=bytearray()
for groups in levels:
    row={}
    for key,(ids,vs,ix) in sorted(groups.items()):
        assert len(vs)<65536;at=len(blob)
        for p,n in vs:blob+=struct.pack('<3h',*[max(-32767,min(32767,round(v*8000))) for v in p])
        for p,n in vs:
            q=sum(v*v for v in n)**.5 or 1;blob+=struct.pack('<3b',*[round(v/q*127) for v in n])
        if len(blob)%2:blob+=b'\0'
        ia=len(blob);blob+=struct.pack(f'<{len(ix)}H',*ix);row[key]=[at,len(vs),ia,len(ix)]
    head.append(row);print('LEVEL',sum(r[3]//3*(4 if k[0]=='w' else 1) for k,r in row.items()))
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
open(out,'wb').write(struct.pack('<I',len(h))+h+blob);print('LEVEL bytes',len(h)+len(blob))
