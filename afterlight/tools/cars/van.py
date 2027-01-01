"""A people-and-parcels van of no particular make, drawn here from curves. No outside model is used.
python3 tools/cars/van.py -- public/assets/van.bin
Same file layout, axes and door hinge as sedan.py: x left, y up, z forward, metres."""
import sys,json,struct,math
out=sys.argv[-1]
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
REAR,NOSE=-2.24,2.27
top=curve([(-2.24,1.86),(-2,1.895),(-1,1.925),(.1,1.91),(.45,1.865),(.75,1.70),(1.1,1.40),(1.42,1.125),(1.6,1.065),(1.9,1.00),(2.12,.93),(2.27,.84)])
drop=curve([(-2.24,.15),(.3,.15),(1.0,.10),(1.5,.065),(2.27,.09)])
wide=curve([(-2.24,.845),(-1.7,.872),(-.6,.88),(.9,.88),(1.6,.865),(1.95,.835),(2.27,.75)])
BELT,HIGH=1.06,1.76
def shoulder(z):return top(z)-drop(z)
def level(z,a):
    """Height of nominal level a: levels bunch up as the screen comes down and the nose falls."""
    s=shoulder(z);k=BELT+.02
    if a>BELT:a=BELT+(a-BELT)*(max(s,k)-BELT)/(HIGH-BELT)
    if s<k and a>.5:a=.5+(a-.5)*(s-.5)/(k-.5)
    return a
def girth(y,a):
    f=1-.055*max(0,(.52-y)/.24)**1.7-.02*max(0,(y-.78)/.3)**2*(y<1.08)
    if y>=1.08:f-=.02+.13*((y-1.08)/.72)**1.35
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
DOOR=(-.372,.857,.36,1.70)
WIN=(-.29,.80,1.10,1.69)
levels=[]
for lod in(0,1,2):
    groups={}
    def put(key,tris):
        ids,vs,ix=groups.setdefault(key,({},[],[]))
        for tri in tris:
            for p,n in tri:
                k=tuple(round(v*8000) for v in p)+tuple(round(v*4) for v in n)
                if k not in ids:ids[k]=len(vs);vs.append((p,[0,0,0]))
                for i in range(3):vs[ids[k]][1][i]+=n[i]
                ix.append(ids[k])
    def quad(key,a,b,c,d):
        """Corners as (point,normal); wound to face their normals."""
        p,q,r=a[0],b[0],c[0];u=[q[i]-p[i] for i in range(3)];v=[r[i]-p[i] for i in range(3)]
        f=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
        if sum(f[i]*(a[1][i]+c[1][i]) for i in range(3))<0:b,d=d,b
        put(key,[(a,b,c),(a,c,d)])
    def fine(lo,hi,step,marks=()):
        ms=sorted({lo,hi,*[m for m in marks if lo<m<hi]});o=[]
        for a,b in zip(ms,ms[1:]):
            n=max(1,round((b-a)/step));o+=[a+(b-a)*i/n for i in range(n)]
        return o+[hi]
    step=[.075,.16,.42][lod]
    zs=fine(REAR,NOSE,step,(DOOR[0],DOOR[1],WIN[0],WIN[1],.62,1.34)+(() if lod==2 else (1.42,)))
    ups=fine(.28,HIGH,[.07,.14,.3][lod],(DOOR[2],DOOR[3],WIN[2],WIN[3],.5))
    over=[HIGH+i/[10,6,3][lod] for i in range([10,6,3][lod]+1)]
    lev=ups+over[1:]
    # Arches are cut by moving the lowest rows of the side up round the wheel.
    def arch(z,a):
        for c in(1.35,-1.304):
            r=.375;d=abs(z-c)
            if d<r:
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
                if .62<zm<1.34 and am>HIGH+.3:continue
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
        for i in range(h):quad('body:paint',(last[i][0],flat),(last[i+1][0],flat),(last[-2-i][0],flat),(last[-1-i][0],flat))
    back,front=REAR-R*.6,NOSE+R*.55
    # Patches that lie on the skin: windows, rubbers, seams, mouldings.
    def patch(key,z0,z1,a0,a1,off,face,nz=0,na=0,cut=0):
        nz=nz or max(1,round((z1-z0)/step));na=na or max(1,round((a1-a0)/[.1,.2,.4][lod]))
        def c(i,j):
            z=z0+(z1-z0)*i/nz;a=a0+(a1-a0)*j/na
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
        for z0,z1 in((-1.27,-.47),(-2.06,-1.37)):
            patch('body:trim',z0-.03,z1+.03,1.08,1.70,.003,face,cut=.09);patch('body:glass',z0,z1,1.11,1.67,.007,face,cut=.09)
        if lod<2:
            for z in(DOOR[0],DOOR[1]):patch('body:trim',z-.004,z+.004,DOOR[2] if z<0 else .70,DOOR[3] if z<0 else 1.60,.0012,face,1)
            patch('body:trim',DOOR[0],DOOR[1]-.1,DOOR[2]-.004,DOOR[2]+.004,.0012,face,0,1)
            patch('body:trim',-1.324,-1.316,.86,1.72,.0012,face,1);patch('body:trim',-2.12,-1.32,.955,.972,.002,face,0,1)
            patch('body:trim',-1.32,-.38,1.722,1.73,.0012,face,0,1)
            box(side+':trim',face*(point(-.26,.97)[0]+.012),.965,-.27,.028,.03,.15,.012)
            box('body:trim',face*(point(-.46,.97)[0]+.012),.965,-.49,.028,.03,.13,.012)
        patch('body:trim',-1.90+.0,-1.69,.52,.60,.012,face,0,1);patch('body:trim',-.93,-.38,.52,.60,.012,face,0,1)
        patch(side+':trim',-.365,.85,.52,.60,.012,face,0,1);patch('body:trim',1.74,2.2,.42,.50,.01,face,0,1)
        patch('body:trim',-.93,.96,.28,.355,.006,face,0,1)
        # Mirrors on short arms.
        box(side+':trim',face*.93,1.12,.76,.12,.035,.05,.012);
        # A rounded shell, its open end to the rear with the glass just inside.
        m,k=[(20,5),(12,3),(6,1)][lod];hx,hy,deep=.076,.104,.105
        def shell(i,j):
            a=2*math.pi*i/m;t=j/k;f=(1-t**2.2)**.5 if t<1 else 0;e=2/3.4
            c,s=math.cos(a),math.sin(a);X=math.copysign(abs(c)**e,c);Y=math.copysign(abs(s)**e,s)
            n=(face*c*(1-t*.8),s*(1-t*.8),.15+t);l=math.sqrt(sum(q*q for q in n))
            return ((face*(1.0+X*hx*f),1.17+Y*hy*f,.722+deep*t),tuple(q/l for q in n))
        def rim(i,f,z):
            p=shell(i,0)[0];return ((face*1.0+(p[0]-face*1.0)*f,1.17+(p[1]-1.17)*f,z),(0,0,-1))
        for i in range(m):
            for j in range(k):quad(side+':trim',shell(i,j),shell(i+1,j),shell(i+1,j+1),shell(i,j+1))
            quad(side+':trim',rim(i,1,.722),rim(i+1,1,.722),rim(i+1,.9,.728),rim(i,.9,.728))
            put(side+':chrome',[(rim(i,.9,.728),rim(i+1,.9,.728),((face*1.0,1.17,.728),(0,0,-1)))] if face<0 else [(rim(i+1,.9,.728),rim(i,.9,.728),((face*1.0,1.17,.728),(0,0,-1)))])
        # Arch lips and wells.
        for cz in(1.35,-1.304):
            m=[14,8,5][lod];arc=[]
            for i in range(m+1):
                t=math.pi*(.0+i/m);r=.375;y=.316+r*math.sin(t);z=cz+r*math.cos(t);y=max(y,.29)
                arc.append((z,y,t))
            for (z,y,t),(Z,Y,T) in zip(arc,arc[1:]):
                def lip(z,y,t,r,off):
                    zz=z+math.cos(t)*r;yy=y+math.sin(t)*r
                    return (point(zz,yy,0,face)[0]+face*off,yy,zz)
                o=(face,0,0)
                quad('body:trim',(lip(z,y,t,-.004,.016),o),(lip(Z,Y,T,-.004,.016),o),(lip(Z,Y,T,.042,.008),o),(lip(z,y,t,.042,.008),o))
                e=lambda t:(0,-math.sin(t),-math.cos(t))
                quad('body:trim',(lip(z,y,t,-.004,.016),e(t)),(lip(Z,Y,T,-.004,.016),e(T)),((face*.52,Y,Z),e(T)),((face*.52,y,z),e(t)))
            quad('body:trim',*[((face*.52,y,cz+q),(face,0,0)) for q,y in((-.38,.28),(.38,.28),(.38,.70),(-.38,.70))])
        # Lamps: tall at the back, swept at the front.
        patch('body:trim',REAR+.0,REAR+.10,.84,1.34,.004,face,1);patch('body:rear',REAR,REAR+.085,1.0,1.32,.009,face,1);patch('body:amber',REAR,REAR+.085,.86,.985,.009,face,1)
        def nose(key,x0,x1,y0,y1,z,lift=0):
            f=(0,0,1);quad(key,((face*x0,y0,z),f),((face*x1,y0+lift,z),f),((face*x1,y1+lift,z),f),((face*x0,y1,z),f))
        patch('body:trim',2.02,NOSE,.665,.86,.003,face);patch('body:cover',2.04,NOSE,.68,.845,.0075,face)
        sweep=lambda key,pts,e:quad(key,*[((face*x,y,front+e),(0,0,1)) for x,y in pts])
        sweep('body:trim',[(.33,.665),(.665,.635),(.665,.815),(.37,.775)],.003)
        sweep('body:reflector',[(.35,.677),(.655,.65),(.655,.80),(.385,.764)],.006);sweep('body:front',[(.42,.69),(.56,.678),(.56,.772),(.435,.755)],.010)
        sweep('body:amber',[(.60,.667),(.648,.663),(.648,.787),(.60,.78)],.010)
        f=(0,0,-1)
        for key,y0,y1,e in(('body:trim',.84,1.34,.003),('body:rear',1.0,1.32,.008),('body:amber',.86,.985,.008)):
            quad(key,*[((face*x,y,back-e),f) for x,y in((.60,y0),(.725,y0),(.72 if y1<1.2 else .69,y1),(.60,y1))])
    def plane(key,end,x0,x1,y0,y1,off,X=None):
        z=front+off if end>0 else back-off;X=X or (x0,x1);quad(key,*[((x,y,z),(0,0,end)) for x,y in((x0,y0),(x1,y0),(X[1],y1),(X[0],y1))])
    # Front: grille with bars, bumper. Back: window, tailgate seam, bumper.
    plane('body:trim',1,-.31,.31,.675,.765,.004,(-.34,.34));plane('body:trim',1,-.45,.45,.575,.625,.004)
    if lod<2:
        for y in(.70,.738):box('body:chrome',0,y,front+.008,.62,.008,.012,.003)
        for x in(-.012,):box('body:chrome',0,.72,front+.014,.085,.05,.014,.012)
        plane('body:trim',-1,-.62,.62,.70,.708,.002);plane('body:trim',-1,-.628,-.62,.70,1.66,.002);plane('body:trim',-1,.62,.628,.70,1.66,.002)
        box('body:trim',0,.80,back-.012,.5,.035,.03,.01)
    box('body:trim',0,.415,front-.03,1.50,.29,.13,.05);box('body:trim',0,.47,back+.03,1.52,.2,.14,.045)
    box('body:trim',0,.36,front+.036,.46,.10,.02,.006);box('body:trim',0,.55,back-.045,.46,.10,.02,.006)
    plane('body:trim',-1,-.60,.60,1.12,1.68,.003,(-.545,.545));plane('body:glass',-1,-.572,.572,1.145,1.655,.007,(-.522,.522))
    # Windscreen: an opening from pillar to pillar, glazed, with a black band.
    for face in(1,-1):
        patch('body:glass',.62,1.34,HIGH+.3,HIGH+1,-.004,face);patch('body:trim',.62,1.34,HIGH+.27,HIGH+.325,.002,face,0,1)
        patch('body:trim',.585,.64,HIGH+.27,HIGH+1,.002,face,1);patch('body:trim',1.30,1.45,HIGH+.27,HIGH+1,.002,face,1)
        if lod<2:patch('body:trim',1.52,1.528,HIGH+.05,HIGH+1,.001,face,1)
    # Cabin: floor, bulkhead, dash, seats, lining. Nothing behind the seats is ever seen.
    k='body:cabin';up=(0,1,0)
    quad(k,((-.80,.40,-.5),up),((.80,.40,-.5),up),((.80,.40,1.3),up),((-.80,.40,1.3),up))
    quad(k,*[((x,y,-.46),(0,0,1)) for x,y in((-.82,.38),(.82,.38),(.70,1.84),(-.70,1.84))])
    quad(k,((-.68,1.79,-.46),(0,-1,0)),((.68,1.79,-.46),(0,-1,0)),((.66,1.72,.55),(0,-1,0)),((-.66,1.72,.55),(0,-1,0)))
    box(k,0,.86,1.12,1.60,.34,.52,.08)
    for face in(1,-1):
        o=(-face,0,0);side='doorl' if face>0 else 'door'
        quad(side+':cabin',((face*.80,.40,-.36),o),((face*.80,.40,.85),o),((face*.80,1.07,.85),o),((face*.80,1.07,-.36),o))
    if lod<2:
        for x in(-.394,.394):box(k,x,.60,.14,.50,.16,.50,.05);box(k,x,.98,-.16,.48,.66,.13,.05);box(k,x,1.40,-.17,.26,.18,.10,.04)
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
