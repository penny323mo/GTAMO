"""Seam-aware Catmull-Clark refinement and top-four skinning data for the game character."""
import numpy as np
from collections import defaultdict
from fit import Mesh

def refine(m):
    if m.blink is not None:raise ValueError('Refine static garments before adding morphs')
    attributes=np.hstack((m.xyz,m.weights))
    n=len(m.xyz)
    faces=m.polys
    centres=np.stack([attributes[[i[0] for i in f]].mean(0) for f in faces])
    border=defaultdict(list)
    adjacent=defaultdict(list)
    neighbors=defaultdict(set)
    edge_faces=defaultdict(list)
    for i,face in enumerate(faces):
        for j,(a,_) in enumerate(face):
            b=face[(j+1)%len(face)][0]
            edge_faces[tuple(sorted((a,b)))].append(i)
            adjacent[a].append(i);neighbors[a].update((b,face[j-1][0]))
    eids={}
    extra=[]
    for (a,b),touch in edge_faces.items():
        p=attributes[a]+attributes[b]
        if len(touch)==2:p=(p+centres[touch].sum(0))*.25
        else:
            border[a].append(b);border[b].append(a)
            p*=.5
        eids[(a,b)]=n+len(centres)+len(extra)
        extra.append(p)
    results=attributes.copy()
    for i,p in enumerate(attributes):
        if len(border[i])==2:
            results[i]=p*.75+attributes[border[i]].sum(0)*.125
        elif not border[i] and adjacent[i]:
            count=len(adjacent[i])
            means=centres[adjacent[i]].mean(0)
            others=attributes[list(neighbors[i])].mean(0)
            results[i]=(means+others+(count-2)*p)/count
    attrs=np.vstack((results,centres,extra))
    tex=list(m.tex)
    uv_edges={}
    out=[]
    for idx,f in enumerate(faces):
        centre_uv=len(tex)
        tex.append(m.tex[[v[1] for v in f]].mean(0))
        edges=[]
        for j,(a,u) in enumerate(f):
            b,v=f[(j+1)%len(f)]
            ukey=tuple(sorted((u,v)))
            if ukey not in uv_edges:
                uv_edges[ukey]=len(tex);tex.append((m.tex[u]+m.tex[v])*.5)
            edges.append((eids[tuple(sorted((a,b)))],uv_edges[ukey]))
        for j,vert in enumerate(f):out.append([vert,edges[j],(n+idx,centre_uv),edges[j-1]])
    return Mesh(m.name,attrs[:,:3],np.asarray(tex),out,{},attrs[:,3:])

def triangles(m):
    return np.asarray([[face[0],face[i],face[i+1]] for face in m.polys for i in range(1,len(face)-1)],int)

def normals(xyz,tri):
    a,b,c=xyz[tri].transpose(1,0,2)
    cross=np.cross(b-a,c-a)
    out=np.zeros_like(xyz,dtype=float)
    for ids in tri.T:np.add.at(out,ids,cross)
    lengths=np.linalg.norm(out,axis=1)
    out[lengths<1e-13]=[0,1,0]
    out/=np.linalg.norm(out,axis=1,keepdims=True)
    return out

def surface(m):
    tri=triangles(m)
    original=tri[:,:,0]
    smooth=normals(m.xyz,original)
    if m.name=='Skin':
        x,y,z=m.xyz.T
        # Only the face, neck and arms are needed. Omit surface hidden by the outfit.
        exposed=((y>1.368)&(abs(x)<.138)) | ((abs(x)>.245)&(y>.78)&(y<1.385))
        tri=tri[exposed[original].any(1)]
    pairs,idx=np.unique(tri.reshape(-1,2),axis=0,return_inverse=True)
    vi,ti=pairs.T
    uv=m.tex[ti].copy()
    uv[:,1]=1-uv[:,1]
    data=dict(name=m.name,positions=m.xyz[vi],normals=smooth[vi],uv=uv,weights=m.weights[vi],faces=idx.reshape(-1,3))
    if m.blink is not None:
        data['blink']=m.blink[vi]
        data['blink_normals']=normals(m.xyz+m.blink,original)[vi]-smooth[vi]
    return data

def bind(weights):
    w=weights.clip(min=0)
    joints=np.argsort(-w,axis=1,kind='stable')[:,:4]
    top=np.take_along_axis(w,joints,axis=1)
    if (top.sum(axis=1)<=1e-7).any():raise ValueError('unbound vertex')
    top/=top.sum(axis=1,keepdims=True)
    joints[top<1.e-12]=0
    return joints.astype('<u2'),top.astype('<f4')

def tangents(positions,faces,normal,uv):
    a,b,c=positions[faces].transpose(1,0,2)
    s,t,u=uv[faces].transpose(1,0,2)
    d1=t-s;d2=u-s
    det=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]
    inv=np.divide(1,det,out=np.zeros_like(det),where=abs(det)>1.e-12)
    tx=((b-a)*d2[:,1,None]-(c-a)*d1[:,1,None])*inv[:,None]
    ty=((c-a)*d1[:,0,None]-(b-a)*d2[:,0,None])*inv[:,None]
    d=np.zeros_like(positions);e=d.copy()
    for f in faces.T:
        np.add.at(d,f,tx);np.add.at(e,f,ty)
    d-=normal*(normal*d).sum(1)[:,None]
    bad=np.linalg.norm(d,axis=1)<1.e-9
    d[bad]=np.cross(normal[bad],np.eye(3)[np.argmin(abs(normal[bad]),axis=1)])
    d/=np.linalg.norm(d,axis=1)[:,None]
    sign=np.where((np.cross(normal,d)*e).sum(1)<0,-1.,1.)
    return np.column_stack([d,sign])

def tailor(m,bones):
    x,y,z=m.xyz.T
    if m.name=='Trousers':
        top=np.clip((y-.865)/.053,0,1)
        narrow=np.clip((.44-y)/.28,0,1)**1.3
        centre=np.sign(x)*(.197-np.clip(y-.085,0,.39)*.1)
        x[:]=centre+(x-centre)*(1-.245*narrow)
        x*=1-.085*top
        z[:]=.005+(z-.005)*(1-.365*narrow)*(1-.168*top)
        y+=.058*np.clip((.27-y)/.19,0,1)
        angle=np.arctan2(z-.005,x-centre)
        folds=np.exp(-((y-.156)/.049)**2)*.0036*np.sin(188*y+1.7*np.sin(3*angle))
        folds+=np.exp(-((y-.522)/.087)**2)*.0033*np.cos(142*y-3*np.sin(angle))
        x+=np.cos(angle)*folds;z+=np.sin(angle)*folds
    elif m.name=='Polo':
        h=np.clip((1.18-y)/.2,0,1)
        x*=1+.018*h
        z[:]=.01+(z-.01)*(1+.056*h)
        angle=np.arctan2((z-.01)*1.45,x)
        a=.0025*np.sin(11*angle-5*y)+.0021*np.sin(16*angle+8*y)
        a+=.0032*np.cos(86*y+3*np.sin(angle*3))*np.exp(-((y-1.04)/.115)**2)
        mix=np.clip((1.343-y)/.18,0,1)*np.clip((y-.89)/.065,0,1)
        x+=a*mix*np.cos(angle);z+=a*mix*np.sin(angle)
        # A shorter, eased front hem rides over the waistband. Transfer the
        # cross-body component of the leg weights to the pelvis so the
        # front placket does not follow both thighs during a long stride.
        lower=np.clip((1.122-y)/.218,0,1)**1.12
        front=np.clip((z+.028)/.125,0,1)
        for side,sgn in [('Left',1),('Right',-1)]:
            joint=list(bones).index(side+'UpLeg')
            across=np.clip((.123-x*sgn)/.095,0,1)
            ease=m.weights[:,joint]*.39*(.35+.65*front)*(.7+.3*across)
            m.weights[:,joint]-=ease
            m.weights[:,list(bones).index('Hips')]+=ease
        y+=.055*(.68+.32*front)*lower
        z+=.018*lower*front
    elif m.name=='Trainers':
        # Fit the cotton upper of each sock inside the hem. Anchor the top
        # to the tibia so it cannot twist out through cloth at toe-off.
        cuff=np.clip((y-.103)/.044,0,1)
        ax=np.sign(x)*(.1942-(y-.0882)*.094)
        az=.00815+(y-.0882)*.0245
        x[:]=ax+(x-ax)*(1-.49*cuff)
        z[:]=az+(z-az)*(1-.53*cuff)
        m.weights.fill(0)
        for side,mask in [('Left',x>0),('Right',x<=0)]:
            leg=cuff[mask]
            toe=np.clip((z[mask]-.145)/.045,0,1)*(1-leg)
            m.weights[mask,list(bones).index(side+'Leg')]=leg
            m.weights[mask,list(bones).index(side+'ToeBase')]=toe
            m.weights[mask,list(bones).index(side+'Foot')]=1-toe-leg
