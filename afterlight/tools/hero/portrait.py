"""Layer the eyes, fit a cropped hairstyle and bake close contact occlusion."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from fit import Mesh
from shape import surface,triangles,normals

def components(mesh):
    t=triangles(mesh)[:,:,0]
    ids=t.flatten()
    graph=coo_matrix((np.ones(len(ids)),(ids,np.roll(t,1,axis=1).flatten())),
                     shape=(len(mesh.xyz),len(mesh.xyz)))
    return connected_components(graph,directed=False)[1]

def subset(mesh,name,keep):
    polys=[f for f in mesh.polys if keep[f[0][0]]]
    return Mesh(name,mesh.xyz,mesh.tex,polys,{},mesh.weights)

def eyes(mesh):
    ids=components(mesh)
    groups=[np.nonzero(ids==k)[0] for k in np.unique(ids)]
    if len(groups)!=4:raise ValueError('expected two corneas and two eyeballs')
    # Each transparent front surface is a separate connected component.
    shell=np.zeros(len(ids),bool)
    for side in (-1,1):
        candidates=[g for g in groups if side*mesh.xyz[g,0].mean()>0]
        shell[max(candidates,key=lambda g:mesh.xyz[g,2].max())]=True
    lens=surface(subset(mesh,'Cornea',shell))
    del lens['uv']
    return surface(subset(mesh,'Iris',~shell)),lens

def trim(mesh):
    # Discard the independent floating cards. Keep the fitted scalp.
    labels=components(mesh)
    h=subset(mesh,'Hair',labels==np.bincount(labels).argmax())
    x,y,z=h.xyz.T
    top=np.clip((y-1.712)/.067,0,1)
    fringe=top*np.clip((z-.022)/.079,0,1)
    x+=.010*fringe-.004*top**2
    y+=.0032*fringe*np.cos((x-.014)*38)-.0025*top**2
    z+=.0025*fringe
    h=surface(h)
    x,y,z=h['positions'].T
    back=np.clip((.012-z)/.06,0,1)
    side=np.clip((np.abs(x)-.042)/.029,0,1)
    fade=back*np.clip((1.637-y)/.067,0,1)+side*np.clip((1.706-y)/.09,0,1)
    h['colors']=np.column_stack([.63+.34*fade,.63+.26*fade,.63+.23*fade])
    h['colors']=h['colors'].clip(0,1)
    return h

def complexion(p):
    x,y,z=p.T
    face=np.clip((z-.059)/.061,0,1)*np.clip((.085-np.abs(x))/.021,0,1)
    jaw=face*np.clip((1.605-y)/.05+.23*(np.abs(x)/.055)**2,0,1)*np.clip((y-1.497)/.04,0,1)
    lip=np.exp(-((x/.023)**4+((y-1.579)/.011)**2))
    beard=jaw*(1-.94*lip)
    under=np.exp(-((np.abs(x)-.032)/.016)**2-((y-1.647)/.0054)**2)*face
    cheek=np.exp(-((np.abs(x)-.042)/.022)**2-((y-1.625)/.017)**2)*face
    tint=np.ones_like(p)
    tint-=beard[:,None]*[.247,.167,.076]
    tint-=under[:,None]*[.124,.126,.102]
    tint+=cheek[:,None]*[.045,-.029,-.016]
    return tint.clip(.52,1)

def occlude(parts):
    # Trace short rays to the real folded surfaces, including the inside
    # of the collar, wrists and fitted pouch in the rest pose.
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    blockers=('Skin','Hair','Trainers','Polo','Trousers','CourierCanvas','CourierInlay','CourierMetal')
    vertices=[];faces=[];n=0
    for key in blockers:
        m=parts[key]
        vertices.append(m['positions']);faces.append(m['faces']+n);n+=len(m['positions'])
    tree=BVHTree.FromPolygons(np.vstack(vertices).tolist(),np.vstack(faces).tolist(),all_triangles=True)
    for key,distance,power in [('Skin',.038,.64),('Polo',.072,.69),('Trousers',.069,.63),
                               ('Trainers',.034,.58),('CourierCanvas',.035,.67),('CourierMetal',.017,.49)]:
        m=parts[key]
        p=m['positions']
        normal=m.get('normals')
        if normal is None:normal=normals(p,m['faces'])
        count=44 if key=='Skin' else 32
        k=np.arange(count)+.5
        lat=2*k/count-1
        r=np.sqrt(1-lat**2)
        directions=np.stack([np.cos(k*2.39996323)*r,lat,np.sin(k*2.39996323)*r],axis=1)
        rays=[Vector(v) for v in directions]
        starts=[Vector(v) for v in p+normal*.00056]
        occlusion=np.zeros(len(p))
        for j,ray in enumerate(rays):
            dot=normal@directions[j]
            for i in np.flatnonzero(dot>.045):
                d=tree.ray_cast(starts[i],ray,distance)[3]
                if d is not None:occlusion[i]+=dot[i]*(1-d/distance)**1.6
        factor=np.maximum(1-power*occlusion*(4/count),.36)
        if key=='Skin':m['colors']=complexion(p)
        if 'colors' not in m:m['colors']=np.ones_like(p)
        m['colors']*=factor[:,None]
        m['colors']=m['colors'].clip(0,1)

def tufts(hair,bones):
    # Groom tangential locks directly on the fitted crown. Each lock has
    # a curved cross section and a taper, including the outer strands.
    import bpy
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    tree=BVHTree.FromPolygons(hair['positions'].tolist(),hair['faces'].tolist(),all_triangles=True)
    rng=np.random.default_rng(3923)
    p=[];n=[];t=[];colors=[]
    def on_top(x,z):
        h,u,_,_=tree.ray_cast(Vector((x,1.82,z)),Vector((0,-1,0)),.121)
        if h is None:return None
        return np.array(h),np.array(u)
    def unit(v):
        return v/max(1.e-10,np.linalg.norm(v))
    locks=0
    for j in range(1210):
        x,z=rng.uniform([-.071,-.046],[.07,.135])
        root=on_top(x,z)
        if root is None or root[1][1]<.19:continue
        fore=np.clip((z-.041)/.082,0,1)
        sgn=1 if x>-.046 else -1
        wide=j<465
        length=rng.uniform(.015,.042) if wide else rng.uniform(.017,.031)
        dx=(sgn*(.29+.37*fore)+x*2+rng.normal(0,.088))*length
        dz=(-.62-.22*fore+rng.normal(0,.12))*length
        lift=rng.uniform(.00069,.00215)+.00046*fore
        width=rng.uniform(.00028,.00087) if wide else rng.uniform(.00009,.00029)
        layers=[on_top(x+dx*s,z+dz*s) for s in np.linspace(0,1,6)]
        if any(l is None for l in layers):continue
        if any(np.linalg.norm(a[0]-b[0])>.0145 for a,b in zip(layers,layers[1:])):continue
        start=len(p)
        shade=np.array([.0074,.0057,.0048])*rng.uniform(.39,1.54)
        for i,(pos,norm) in enumerate(layers):
            f=i/5
            norm=unit(norm)
            direction=unit(layers[min(i+1,5)][0]-layers[max(i-1,0)][0])
            across=unit(np.cross(direction,norm))
            v=width*(.58+.62*np.sin(f*np.pi))*(1-f*.962)
            height=lift*np.sin(np.pi*f)**.94-(.0012 if i==0 else .00046)
            for a in [-1,0,1] if wide else [-1,1]:
                p.append(pos+across*(a*v)+norm*(height+.000105*(1-a*a)))
                n.append(unit(norm+across*(a*.52)))
                colors.append(shade*(.84+.25*(i/5)+.18*(1-a*a)))
        cols=3 if wide else 2
        for i in range(5):
            for k in range(cols-1):
                a=start+i*cols+k
                t.extend([(a,a+1,a+cols),(a+cols,a+1,a+1+cols)])
        locks+=1
    p,n,t=np.array(p),np.array(n),np.array(t)
    weights=np.zeros((len(p),len(bones)))
    weights[:,list(bones).index('Head')]=1
    if locks<300:raise ValueError('incomplete crop')
    return dict(name='Crown',positions=p,faces=t,normals=n,weights=weights,
                colors=np.array(colors),roughness=.795)
