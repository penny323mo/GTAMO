"""Original courier equipment. Metres, +Y up, +Z forward, anatomical left +X.
Only numpy is needed. Call workshop(parts, bones) after fitting the clothes.
"""
import numpy as np
from functools import lru_cache

TAU = np.pi * 2
X, Y, Z = np.eye(3)


def unit(v):
    v = np.asarray(v, dtype=float)
    return v / np.maximum(1e-15, np.linalg.norm(v, axis=-1, keepdims=True))


@lru_cache(maxsize=None)
def dye(hexcode):
    c = np.array([int(hexcode[i:i + 2], 16) for i in (0, 2, 4)]) / 255.
    return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def color(c):
    return dye(c) if isinstance(c, str) else np.asarray(c)


def unit_weights(raw):
    a = np.maximum(0., np.asarray(raw, float))
    ids = np.argpartition(a, -4, axis=-1)[..., -4:]
    s = np.zeros_like(a)
    np.put_along_axis(s, ids, np.take_along_axis(a, ids, axis=-1), axis=-1)
    return s / np.maximum(1e-12, s.sum(axis=-1, keepdims=True))


def join_faces(rows, cols, closed=True, wrap=False):
    i, j = np.meshgrid(np.arange(rows if wrap else rows - 1),
                       np.arange(cols if closed else cols - 1), indexing='ij')
    a = i * cols + j
    b = i * cols + (j + 1) % cols
    c = ((i + 1) % rows) * cols + (j + 1) % cols
    d = ((i + 1) % rows) * cols + j
    return np.stack([a, b, c, a, c, d], axis=-1).reshape(-1, 3)


def smooth(anchors, steps):
    """Catmull-Rom interpolating guide points with clamped ends."""
    p = np.asarray(anchors, float)
    pad = np.vstack((2*p[0]-p[1], p, 2*p[-1]-p[-2]))
    a,b,c,d = [pad[i:i+len(p)-1, None, :] for i in range(4)]
    t = np.arange(steps)[None, :, None]/steps
    out = b + .5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)))
    return np.vstack((out.reshape(-1,p.shape[1]),p[-1]))


def superoval(theta, exponent=.55):
    cs = np.stack((np.cos(theta), np.sin(theta)), axis=-1)
    return np.sign(cs)*np.abs(cs)**exponent


def closed_path(p, t):
    q = np.vstack((p, p[0]))
    ar = np.r_[0., np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=-1))]
    return np.stack([np.interp(t%1, ar/ar[-1], a) for a in q.T], axis=-1)


class Mesh:
    def __init__(self, name, roughness, metallic):
        self.meta = dict(name=name, roughness=roughness, metallic=metallic)
        self.p, self.f, self.c, self.w = [], [], [], []
        self.n = 0

    def add(self, points, triangles, c, wt, reverse=False):
        p = np.asarray(points).reshape(-1,3)
        f = np.asarray(triangles).reshape(-1,3)
        co = color(c).reshape(-1,3)
        w = wt(p) if callable(wt) else np.asarray(wt)
        self.p.append(p)
        self.f.append(self.n + (f[:,::-1] if reverse else f))
        self.c.append(np.broadcast_to(co,p.shape))
        self.w.append(np.broadcast_to(w.reshape(-1,w.shape[-1]),(len(p),w.shape[-1])))
        self.n += len(p)

    def loft(self, rings, c, wt, reverse=False, closed=True, wrap=False, cap=False):
        p = np.asarray(rings)
        rows, cols = p.shape[:2]
        f = join_faces(rows,cols,closed,wrap)
        if cap:
            j = np.arange(1,cols-1)
            fan = np.stack((j*0,j,j+1),axis=-1)
            f = np.concatenate((f,fan[:,::-1],fan+(rows-1)*cols))
        self.add(p,f,c,wt,reverse)

    def hose(self, path, radius, c, wt, guide, sides=6, loop=False):
        p = np.atleast_2d(path)
        tangent = unit(np.roll(p,-1,0)-np.roll(p,1,0) if loop else np.gradient(p,axis=0))
        guide = np.broadcast_to(guide,p.shape).copy()
        bad = np.abs(np.einsum('ij,ij->i',unit(guide),tangent))>.96
        guide[bad] = np.eye(3)[np.argmin(np.abs(tangent[bad]),axis=1)]
        b = unit(np.cross(tangent,guide))
        a = np.cross(b,tangent)
        angles = np.arange(sides)*TAU/sides
        offset = np.cos(angles)[None,:,None]*a[:,None]+np.sin(angles)[None,:,None]*b[:,None]
        self.loft(p[:,None]+offset*np.asarray(radius)[...,None,None],c,wt,wrap=loop,cap=not loop)

    def plate(self, center, u, v, dims, c, wt, exp=.36, count=12):
        """Softened plate in local UV plane. +cross(u,v) points out."""
        u,v = unit(u),unit(v)
        n = unit(np.cross(u,v))
        a,b,h = dims
        oval = superoval(np.arange(count)*TAU/count,exp)
        ring = oval[:,0,None]*a*.5*u+oval[:,1,None]*b*.5*v
        rings = [center + s*ring + n*z*h for s,z in ((.91,-.5),(1.,-.19),(1.,.21),(.91,.5))]
        self.loft(rings,c,wt,cap=True)

    def finish(self):
        p = np.concatenate(self.p).astype(np.float32)
        f = np.concatenate(self.f).astype(np.int32)
        w = unit_weights(np.concatenate(self.w)).astype(np.float32)
        c = np.clip(np.concatenate(self.c),0.,1.).astype(np.float32)
        e = p[f]
        n = np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0])
        normals = np.zeros_like(p)
        for col in f.T:
            np.add.at(normals,col,n)
        return dict(**self.meta,positions=p,faces=f,weights=w,colors=c,normals=unit(normals).astype(np.float32))


class FittedPolo:
    """Ray intersections with the actual shirt. Reject the distant sleeve or far side."""
    def __init__(self, part, bones):
        self.p = np.asarray(part['positions'],float)
        self.w = unit_weights(np.asarray(part['weights'],float))
        self.faces = part['faces']
        self.spine = np.eye(len(bones))[[list(bones).index(k) for k in ('Hips','Spine','Spine1','Spine2')]]
        tri = self.p[part['faces']]
        self.origin = tri[:,0]
        e1,e2 = tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]
        self.normal = np.cross(e1,e2)
        area2 = np.maximum(np.sum(self.normal*self.normal,axis=1,keepdims=True),1e-24)
        self.grad1 = np.cross(e2,self.normal)/area2
        self.grad2 = np.cross(self.normal,e1)/area2
        self.centers = tri.mean(axis=1)
        self.radius = np.linalg.norm(tri-self.centers[:,None,:],axis=2).max(axis=1)

    def cast(self, at, n, limit=.057, with_weights=False):
        mask = (np.sum((self.centers-at)**2,axis=1)<(self.radius+limit)**2)
        k, = np.nonzero(mask)
        nn = self.normal[k]
        dn = nn @ n
        off = np.einsum('ij,ij->i',nn,self.origin[k]-at)/np.where(abs(dn)<1e-15,np.inf,dn)
        q = at + n*off[:,None] - self.origin[k]
        a,b = [np.einsum('ij,ij->i',q,g[k]) for g in (self.grad1,self.grad2)]
        hit, = np.nonzero((a>=-1e-6)&(b>=-1e-6)&(a+b<=1.000001)&(abs(dn)>1e-15)&(abs(off)<limit))
        if not len(hit):
            return None
        i = hit[off[hit].argmax()]
        if not with_weights:
            return float(off[i])
        tri = self.faces[k[i]]
        coeff = np.array([1-a[i]-b[i],a[i],b[i]])
        return float(off[i]),coeff@self.w[tri]

    def sample_weights(self, p):
        samples=[]
        for group in np.array_split(p,max(1,len(p)//100)):
            ds = ((group[:,None,:]-self.p[None,:,:])**2).sum(2)
            ii = np.argpartition(ds,5,axis=1)[:,:6]
            pow2 = np.take_along_axis(ds,ii,axis=1)
            samples.append(np.einsum('ij,ijk->ik',1/(pow2+.00008),self.w[ii]))
        return unit_weights(np.concatenate(samples))

    def bag_weights(self,p):
        # Damped spine movement leaves the body of the pouch firm and its ends supple.
        k = np.clip((p[:,1]-1.177)/.15,-1.,1.)
        return np.stack((.025-.018*k,.22-.14*k,.605-.028*k,.15+.186*k),axis=-1).clip(0) @ self.spine


class Courier:
    """Off-axis canvas body fitted across the back. Pattern coordinates use metres."""
    def __init__(self, shirt, cloth, metal, trim):
        self.shirt, self.cloth, self.metal, self.trim = shirt, cloth, metal, trim
        self.wt = shirt.bag_weights
        self.u = unit(np.array([.929,.369,0.]))
        self.v = np.cross(Z,self.u)
        self.n = -Z
        self.at = np.array([-.012,1.176,0.])
        self.a,self.b = .161,.083
        # Fit a low order support surface to the rear garment. Short wavelengths
        # drop away, so wrinkles in the shirt do not ripple through foam padding.
        samples,depths=[],[]
        for x in np.linspace(-.136,.136,9):
            for y in np.linspace(1.078,1.284,7):
                h = shirt.cast(np.array([x,y,-.083]),-Z,.075)
                if h is not None:
                    samples.append([1.,y-1.18,x*x,(y-1.18)**2])
                    depths.append(.083+h)
        A=np.asarray(samples)
        self.fit = np.linalg.lstsq(A,depths,rcond=None)[0]
        self.fit[0] += max(.004, np.percentile(depths-A@self.fit,98)+.0015)

    def foundation(self, u, v):
        u,v = np.broadcast_arrays(u,v)
        q = self.at + u[...,None]*self.u + v[...,None]*self.v
        x,y = q[...,0],q[...,1]-1.18
        r,s,t,h = self.fit
        # Keep stable support beyond the shirt, near the two rounded tips.
        q[...,2] = -(r+s*y+t*np.minimum(x*x,.020)+h*y*y)
        return q

    def pt(self,u,v,d):
        return self.foundation(u,v)+np.asarray(d)[...,None]*self.n

    def pattern(self,t):
        a,b = superoval(t,.61).T
        u = self.a*a*(.974+.037*b) + .004*b
        v = self.b*b*(.96-.10*a+.022*np.cos(3*t))+.008*(a*a-.47)+.003*a
        return np.stack((u,v),axis=-1)

    def canvas(self,u,v):
        a,b = np.asarray(u)/self.a,np.asarray(v)/self.b
        fatigue = (.00088*np.sin(22*a+5*b)+.00056*np.cos(36*a-8*b))*(.3+np.abs(b)**2)
        return .077+.008*(1-a*a)-.006*b*b+.002*a*b+fatigue

    def on(self,u,v,extra=0.):
        return self.pt(u,v,self.canvas(u,v)+extra)

    def make(self):
        c,m,t,w = self.cloth,self.metal,self.trim,self.wt
        uv = self.pattern(np.arange(64)*TAU/64)
        rings=[]; cols=[]
        for scale,depth,hexcode in [
            (.09,.0005,'292a2b'),(.27,.0005,'272a2b'),(.46,.0005,'27292a'),
            (.68,.0005,'25282b'),(.81,.0005,'24272a'),(.937,.003,'252a2e'),(.985,.011,'2b2e2e'),
            (1.,.024,'303335'),(1.012,.039,'292d2e'),(1.009,.048,'24272b'),
            (1.0,.057,'42322a'),(.986,.064,'713e2a'),(.963,.068,'7b4027')]:
            u,v = (uv*scale).T
            rings.append(self.pt(u,v,depth*(1-.050*(u/self.a)**2)))
            cols.append(np.broadcast_to(dye(hexcode),rings[-1].shape))
        for scale in [.937,.9,.8,.68,.56,.44,.32,.2,.085]:
            u,v=(uv*scale).T
            rings.append(self.on(u,v))
            # Physical folded ribs and grain, with higher wear near the rim.
            shade = (.91+.092*np.cos(72*u+18*v)+.036*np.cos(174*u-91*v)+.048*np.sin(263*v))
            cols.append(dye('9e512f')*shade[:,None])
        c.loft(rings,cols,w,reverse=True,cap=True)
        for scale,depth,r,shade in [(.970,.068,.00245,'482b20'),(1.008,.045,.00165,'181d21'),(.969,.008,.00185,'323536')]:
            u,v = (uv*scale).T
            c.hose(self.pt(u,v,depth*(1-.05*(u/self.a)**2)),r,shade,w,self.n,6,True)
        # Lower contour follows a hand-finished eased seam, with individual thread ends.
        u,v=(uv*.888).T
        outline=self.on(u,v,.00065)
        self.stitch(outline,self.n,'c88857',.0054,.00067,True)
        self.pocket()
        self.fasteners()

    def stitch(self, path, n, shade, pitch, width, closed=False, mesh=None, wt=None):
        p = np.asarray(path)
        if closed:
            p = np.vstack((p,p[0]))
        length = np.r_[0., np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
        count = max(2,int(length[-1]/pitch))
        marks = (np.arange(count)[:,None]+np.array([.05,.65]))*length[-1]/count
        q = np.stack([np.interp(marks,length,row) for row in p.T],axis=-1)
        a,b=q[:,0],q[:,1]
        d = unit(np.cross(n,b-a))*(width*.5)
        pts = np.stack((a-d,b-d,b+d,a+d),axis=1)
        tri = np.array([[0,1,2],[0,2,3]])+np.arange(count)[:,None,None]*4
        (mesh or self.cloth).add(pts,tri,shade,wt if wt is not None else self.wt)

    def pocket(self):
        c,m,t,w = self.cloth,self.metal,self.trim,self.wt
        # Overlapping charcoal hood, its seam drops to the right. The zip teeth
        # are real, staggered graphite teeth with lighter tips on both tape edges.
        u = np.linspace(-.128,.125,38)
        a = u/.13
        y = .024-.009*a+.003*np.cos(a*2.8)
        top = .065-.015*a*a-.006*a
        rings=[]; cols=[]
        for j,f in enumerate([0.,.055,.16,.34,.62,.91,.98,1.]):
            v=y*(1-f)+top*f
            d=[.0001,.0038,.0042,.0048,.0052,.0044,.0031,.0001][j]
            rings.append(self.on(u,v,d+.00042*np.cos(57*u+3*f)))
            cols.append(dye(['1d1d1d','323232','363735','363938','303331','343735','282927','1d1e21'][j])*(1+.055*np.cos(310*u))[:,None])
        c.loft(rings,cols,w,reverse=True,closed=False)
        c.hose(self.on(u,y+.0016,.0034),.0016,'252525',w,self.n,6)
        self.stitch(self.on(u,y+.005,.0053),self.n,'74614a',.0054,.00072)
        # A raised, curved narrow tape. The teeth are folded triangular ridges.
        u = np.linspace(-.120,.113,42)
        a = u/.13
        y = .010-.009*a+.003*np.cos(a*2.8)
        rows=[]
        for v,h in [(-.008,.00025),(-.006,.0021),(-.003,.0024),(.003,.0024),(.006,.0021),(.008,.00025)]:
            rows.append(self.on(u,y+v,h))
        c.loft(rows,'252426',w,reverse=True,closed=False)
        for sign in (-1,1):
            c.hose(self.on(u,y+sign*.0047,.0026),.00085,'46403b',w,self.n,5)
            self.stitch(self.on(u,y+sign*.0067,.00186),self.n,'7b695a',.0054,.0005)
            uu = np.arange(-.116,.110,.004)+sign*.00088
            vv = np.interp(uu,u,y)
            flat=[]
            for du,dv,depth in [(-.0011,.0029,.0024),(.0011,.0029,.0024),(.0008,.00005,.00245),(-.0008,.00005,.00245),(0.,.0019,.0039)]:
                flat.append(self.on(uu+du,vv+sign*dv,depth))
            teeth=np.stack(flat,axis=1)
            f=np.array([[0,1,4],[1,2,4],[2,3,4],[3,0,4]]) + 5*np.arange(len(uu))[:,None,None]
            m.add(teeth,f,'82786a',w,reverse=sign<0)
        x=-.077
        y=float(np.interp(x,u,y))
        origin=self.on(x,y,.0055)
        U,V,N = -self.u,self.v,self.n
        m.plate(origin,U,V,(.015,.010,.0048),'655748',w,count=12)
        bridge = np.array([origin+U*s+N*h for s,h in [(-.005,.002),(-.004,.005),(.004,.005),(.005,.002)]])
        m.hose(bridge,.00125,'a09178',w,V,6)
        grip=unit(.40*U-.91*V+.09*N)
        cross=unit(np.cross(N,grip))
        wire=superoval(np.arange(16)*TAU/16,.7)
        loop=origin+N*.0043+grip*(.008+.0095*wire[:,0,None])+cross*.0034*wire[:,1,None]
        m.hose(loop,.00135,'aa997e',w,N,6,True)
        t.plate(origin+.023*grip+.0047*N,grip,cross,(.023,.0074,.0024),'392c24',w,count=12)
        t.plate(origin+.028*grip+.006*N,grip,cross,(.006,.0051,.001),'ad6f45',w,count=8)
        # Reflective fabric with an original broken chevron, sewn to a rubber patch.
        p=self.on(.078,-.033,.003)
        du=unit(self.on(.076,-.033)-self.on(.080,-.033))
        dv=unit(self.on(.078,-.031)-self.on(.078,-.035))
        dn=unit(np.cross(du,dv))
        c.plate(p,du,dv,(.052,.022,.004),'372f29',w,count=16)
        c.plate(p+dn*.0022,du,dv,(.047,.017,.0012),'252725',w,count=12)
        for i in range(3):
            base=p+dn*.0031+(i-1)*du*.0106
            t.plate(base,unit(.81*du+.58*dv),unit(-.58*du+.81*dv),(.0049,.012,.0009),['bb8457','c1b490','d1d4c2'][i],w,count=8)
        for sign in (-1,1):
            u,v=sign*.127,.014-.009*sign
            c.plate(self.on(u,v,.0034),U,V,(.0095,.023,.0048),'3a302a',w,count=10)

    def fasteners(self):
        c,m,t,w = self.cloth,self.metal,self.trim,self.wt
        # Bound webbing panels at each end. A metal D ring takes the load.
        for sign in (-1,1):
            u = sign*.132
            loc=self.pt(u,.004,.055)
            a=unit(self.pt(u+.004,.004,.055)-self.pt(u-.004,.004,.055))*sign
            v=unit(np.cross(self.n,a))
            thick=unit(np.cross(a,v))
            c.plate(loc+a*.014,a,v,(.052,.050,.012),'24282a',w,count=16)
            rect=superoval(np.arange(20)*TAU/20,.48)
            ring=loc+a*(.024+.010*rect[:,0,None])+v*.024*rect[:,1,None]+thick*.005
            m.hose(ring,.0027,'64615b',w,thick,7,True)
            c.plate(loc+a*.012+thick*.007,a,v,(.023,.039,.0045),'30302d',w,count=12)

    def strap(self):
        c,m,t = self.cloth,self.metal,self.trim
        guides = [
            [.132,1.239,-.137, .05,0.,-1.],
            [.126,1.269,-.127, .06,.10,-1.],
            [.122,1.318,-.105, .04,.02,-1.],
            [.125,1.382,-.101, .04,.12,-1.],
            [.127,1.435,-.085, .10,.42,-.9],
            [.130,1.469,-.058, .08,.65,-.76],
            [.130,1.485,-.032, .07,.94,-.35],
            [.130,1.489,.001, .05,1.,.08],
            [.130,1.469,.035, .08,.77,.68],
            [.124,1.429,.074, .11,.56,.86],
            [.107,1.394,.102, .10,.37,.94],
            [.080,1.358,.126, .1,.2,.99],
            [.031,1.307,.142, .01,.06,1.],
            [-.032,1.246,.142, -.035,.01,1.],
            [-.094,1.185,.130, -.20,.0,.97],
            [-.132,1.149,.102, -.58,.00,.80],
            [-.149,1.133,.074, -.90,.0,.45],
            [-.155,1.122,.041, -1.,.0,.16],
            [-.155,1.115,.011, -1.,0.,-.1],
            [-.148,1.112,-.017, -.86,0.,-.48],
            [-.149,1.112,-.046, -.92,.0,-.41],
            [-.157,1.116,-.076, -.9,.0,-.44],
            [-.158,1.123,-.105, -.77,.0,-.63]]
        step_count=4
        path=smooth(guides,step_count)
        pts,normal = path[:,:3],unit(path[:,3:])
        tangent=unit(np.gradient(pts,axis=0))
        D = unit(np.cross(tangent,normal))
        N = unit(np.cross(D,tangent))
        # The two final runs float free of the polo and enter the load rings.
        progress=np.arange(len(path))/step_count
        loose = np.clip(np.maximum((2.70-progress)/1.8,(progress-18.65)/1.54),0.,1.)
        wts = unit_weights(self.shirt.sample_weights(pts)*(1-loose[:,None])+self.wt(pts)*loose[:,None])
        wid = .0208+.0019*np.exp(-((progress-6.4)/3.4)**2)
        across = np.array([-1.,-.937,-.840,-.72,-.49,-.27,0.,.27,.49,.72,.84,.937,1.])
        points = pts[:,None,:]+wid[:,None,None]*across[None,:,None]*D[:,None,:]
        displacement=np.zeros(points.shape[:2])
        fit_weights=np.broadcast_to(wts[:,None,:],(*points.shape[:2],wts.shape[1])).copy()
        for i in range(len(pts)):
            if loose[i]>.999:
                continue
            for j,q in enumerate(points[i]):
                hit=self.shirt.cast(q,N[i],.041,True)
                if hit is not None:
                    displacement[i,j]=hit[0]
                    fit_weights[i,j]=hit[1]*(1.-loose[i])+wts[i]*loose[i]
        for _ in range(2):
            d=np.pad(displacement,((1,1),(1,1)),mode='edge')
            relaxed=(4*displacement+d[:-2,1:-1]+d[2:,1:-1]+d[1:-1,:-2]+d[1:-1,2:])/8
            displacement=np.maximum(displacement-.00028,relaxed)
        extra=.0010+.0048*np.exp(-((progress-17.4)/1.05)**2)
        rise = (.0059+extra[:,None]+displacement)*(1-loose[:,None])+.002*loose[:,None]
        rise += .00064*(1.-across[None,:]**2)+.00023*np.cos(9*across)[None,:]
        top = points+rise[...,None]*N[:,None,:]
        lower = top[:,[12,10,8,6,4,2,0]]-.0030*N[:,None,:]
        band=np.concatenate((top,lower),axis=1)
        palette = ['292a29','474646','2d3030','353636','2b2e2d','363838','303231','373836','2d2f2e','363839','2c302e','474644','2a2b29']+['212425']*7
        cols = np.asarray([dye(h) for h in palette])[None,:,:]
        cols = cols*(.991+.065*(-1.)**np.arange(len(pts)))[:,None,None]
        all_weights=np.concatenate((fit_weights,fit_weights[:,[12,10,8,6,4,2,0]]),axis=1)
        c.loft(band,cols,all_weights,cap=True)

        def near(p):
            # Interpolate the local garment influences below the hardware.
            table=top.reshape(-1,3)
            weights=fit_weights.reshape(-1,wts.shape[1])
            res=[]
            for group in np.array_split(p,max(1,len(p)//64)):
                ds=((group[:,None,:]-table[None,:,:])**2).sum(2)
                ix=np.argpartition(ds,3,axis=1)[:,:4]
                ds=np.take_along_axis(ds,ix,axis=1)
                res.append(np.einsum('ij,ijk->ik',1/(ds+.000005),weights[ix]))
            return unit_weights(np.concatenate(res))

        # Two single-needle rows flex with each new orientation on the loop.
        for j in (2,10):
            line=top[:,j]+N*.00044
            length=np.r_[0,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]
            count=int(length[-1]/.0067)
            t0=(np.arange(count)[:,None]+np.array([.07,.73]))*length[-1]/count
            ends=np.stack([np.interp(t0,length,row) for row in line.T],axis=-1)
            dirs=np.stack([np.interp(t0[:,0],length,row) for row in D.T],axis=-1)*.00035
            a,b = ends[:,0],ends[:,1]
            strips=np.stack((a-dirs,a+dirs,b+dirs,b-dirs),axis=1)
            tri=np.arange(count)[:,None,None]*4+np.array([[0,1,2],[0,2,3]])
            # Interpolate each stitch at its own station along the webbing.
            wi=np.searchsorted(length,t0).clip(1,len(length)-1)
            alpha=((t0-length[wi-1])/(length[wi]-length[wi-1]))[...,None]
            blend=(1.-alpha)*fit_weights[wi-1,j]+alpha*fit_weights[wi,j]
            c.add(strips,tri,'897960',blend[:,[0,0,1,1]])
        # Matte gunmetal slide, folded strap end and attached terracotta keeper.
        k=step_count*12
        center=top[k,6]+.0048*N[k]
        U,V,nn=D[k],tangent[k],N[k]
        uv=superoval(np.arange(28)*TAU/28,.36)
        ring=center+.025*uv[:,0,None]*U+.016*uv[:,1,None]*V
        m.hose(ring,.00275,'625e55',near,nn,7,True)
        m.hose([center-.024*U,center+.024*U],.0025,'6b675c',near,nn,7)
        c.plate(center+.0024*nn,U,V,(.040,.016,.0045),'302e2a',near,count=12)
        a=step_count*13
        here=top[a,6]+.002*N[a]
        c.plate(here,D[a],tangent[a],(.045,.013,.005),'7f472e',near,count=12)
        for sign in (-1,1):
            self.stitch([here-.018*D[a]+sign*.0034*tangent[a]+.00265*N[a],
                         here+.018*D[a]+sign*.0034*tangent[a]+.00265*N[a]],N[a],'bf8763',.0049,.0007,wt=near)


def watch(skin,bones,cloth,metal,trim):
    """Fit a tapered watchband to three actual forearm sections near the hand."""
    def joint(name):
        return np.array(bones[name]['point'])
    axis=unit(joint('LeftHand')-joint('LeftForeArm'))
    thumb=joint('LeftHandThumb2')-joint('LeftHandPinky1')
    n=unit(np.cross(thumb,axis))
    u=unit(np.cross(axis,n))
    v=axis
    at=joint('LeftHand')-.036*axis
    bound=np.eye(len(bones))[list(bones).index('LeftForeArm')]
    triangles=skin['positions'][skin['faces']]
    a=triangles.reshape(-1,3)
    b=triangles[:,[1,2,0],:].reshape(-1,3)
    mask=np.linalg.norm(a-at,axis=1)<.095
    a,b=a[mask],b[mask]

    def section(x):
        mid=at+x*v
        ah,bh=(a-mid)@v,(b-mid)@v
        mask=(ah<=0)&(bh>0)
        f=ah[mask]/(ah[mask]-bh[mask])
        q=a[mask]-mid+(b[mask]-a[mask])*f[:,None]
        return np.column_stack([q@u,q@n])

    count=40
    angles=np.arange(count)*TAU/count
    dirs=np.cos(angles)[:,None]*n+np.sin(angles)[:,None]*u
    mid=section(0.)
    ox,oy=(mid.min(axis=0)+mid.max(axis=0))*.5
    center=at+ox*u+oy*n
    rings=[]; tops=[]; cols=[]
    for k,offset in enumerate([-.0106,-.0093,-.0074,-.0053,.0,.0053,.0074,.0093,.0106]):
        q=section(offset)-[ox,oy]
        theta=np.arctan2(q[:,0],q[:,1])
        radius=np.interp(angles,theta,np.linalg.norm(q,axis=1),period=TAU)
        radial=np.maximum(radius,(2.*radius+np.roll(radius,1)+np.roll(radius,-1))*.25)
        lifts=[.0028,.0036,.0034,.0031,.00355,.0031,.0034,.0036,.0028]
        p=center+offset*v+(radial[:,None]+lifts[k])*dirs
        rings.append(p)
        tops.append(np.max((p-center)@n))
        cols.append(dye(['1c1f1e','383937','232423','262728','292b2a','262728','232423','383937','1c1f1e'][k])*(1+.1*np.cos(20*angles))[:,None])
    for k in (8,4,0):
        rings.append(rings[k]-.0021*dirs)
        cols.append(cols[k]*.62)
    cloth.loft(rings,cols,bound,wrap=True)
    # Low steel case meets the strap via four lugs. The centre is offset dorsally.
    base=center+(max(tops)+.00055)*n
    for su in (-1,1):
        for sv in (-1,1):
            metal.plate(base+su*.019*u+sv*.0097*v-.0029*n,u,v,(.010,.0045,.007),'555453',bound,count=8)
    underside=center-(np.max((center-np.asarray(rings[4]))@n)+.001)*n
    metal.plate(underside,u,-v,(.018,.0225,.003),'595953',bound,count=12)
    cloth.plate(underside-.0016*n,u,-v,(.008,.019,.0018),'2b2c28',bound,count=8)
    phi=np.arange(44)*TAU/44
    circle=np.cos(phi)[:,None]*u+np.sin(phi)[:,None]*v

    def lathe(mesh,spec):
        positions=[base+r*circle+h*n for r,h,col in spec]
        colors=[np.broadcast_to(dye(col),circle.shape) for r,h,col in spec]
        mesh.loft(positions,colors,bound,cap=True)

    lathe(metal,[(.0176,-.0029,'282725'),(.0196,-.0015,'454746'),(.0202,.0029,'4e4e49'),
                 (.0193,.0045,'858074'),(.0187,.0055,'5e5a4e'),(.0174,.0059,'a8977c'),(.0166,.0059,'5c5347')])
    lathe(trim,[(.0165,.0057,'151a1a'),(.0162,.0062,'152326'),(.0146,.00635,'1c2b2c')])
    for i in range(12):
        angle=i*TAU/12
        a=np.cos(angle)*u+np.sin(angle)*v
        b=np.cross(n,a)
        h=.0029 if i%3==0 else .00165
        trim.plate(base+(.0145-h*.5)*a+.0066*n,a,b,(h,.0009,.00047),'d1c5a7' if i%3 else 'dcb17d',bound,count=6)
    for angle,length,width,shade,depth in [(2.65,.0083,.00155,'c6c4ad',.0068),(.74,.0115,.0011,'dfd7b8',.0074),
                                           (4.23,.0125,.00052,'c16938',.0079)]:
        a=np.cos(angle)*u+np.sin(angle)*v
        trim.plate(base+a*(length*.39)+depth*n,a,np.cross(n,a),(length*1.22,width,.00042),shade,bound,count=6)
    metal.hose([base+.00677*n,base+.0083*n],.00115,'b4ad83',bound,u,8)
    metal.hose([base+.018*v+.001*n,base+.0217*v+.001*n],.00245,'77705f',bound,u,12)


def workshop(parts,bones):
    """Return skinned, indexed batches with linear RGB vertex colours."""
    cloth=Mesh('CourierCanvas',.798,.006)
    metal=Mesh('CourierMetal',.355,.63)
    trim=Mesh('CourierInlay',.405,.18)
    fitted=FittedPolo(parts['Polo'],bones)
    bag=Courier(fitted,cloth,metal,trim)
    bag.make()
    bag.strap()
    watch(parts['Skin'],bones,cloth,metal,trim)
    return [batch.finish() for batch in (cloth,metal,trim)]
