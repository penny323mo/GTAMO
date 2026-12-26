"""Fitted embroidery and running shoes. All dimensions below are in metres."""
from satchel import Mesh, unit, dye, TAU, X, Y, Z
import numpy as np

class Pattern:
    def __init__(self,m):
        import bpy
        from mathutils.bvhtree import BVHTree
        self.tree=BVHTree.FromPolygons(m['positions'].tolist(),m['faces'].tolist(),all_triangles=True)
        self.tri=m['positions'][m['faces']]
        self.weights=m['weights'][m['faces']]

    def project(self,start,direction):
        p,_,_,_=self.tree.ray_cast(start,direction,.42)
        if p is None:raise ValueError(('out of fabric',start))
        return np.array(p)

    def sample(self,p):
        # Transfer the barycentric weights of the garment, preserving seams.
        hits=[self.tree.find_nearest(v) for v in p]
        nearest=np.stack([np.array(q[0]) for q in hits])
        i=[q[2] for q in hits]
        a,b,c=self.tri[i].transpose(1,0,2)
        n=np.cross(b-a,c-a)
        length=np.maximum(np.sum(n*n,axis=1),1e-20)
        v=np.sum(n*np.cross(nearest-a,c-a),axis=1)/length
        w=np.sum(n*np.cross(b-a,nearest-a),axis=1)/length
        return np.einsum('ij,ijk->ik',np.stack([1-v-w,v,w],axis=1).clip(0,1),self.weights[i])

def embroider(parts):
    shirt=Pattern(parts['Polo'])
    thread=Mesh('Stitch',.86,0.)
    # An asymmetrical sail over two waves with a copper sunset. These narrow
    # cording profiles wrap the chest rather than floating on a flat decal.
    x,y=-.099,1.336
    def sew(points,r,color):
        cord=[]
        for dx,dy in points:
            p=shirt.project([x+.001*dx,y+.001*dy,.243],-Z)
            cord.append(p+Z*.00071)
        thread.hose(cord,r,color,shirt.sample,Z,6)
    for j in range(2):
        sew([(u,-8-j*4+1.26*np.sin(.254*u-.35*j)) for u in np.linspace(-17,17,25)],.00105,
            'e8dfbc' if j==0 else '92c2b9')
    sew([(-1,14),(-1,10),(-1,6),(-1,2),(-1,-3),(3,-3),(8,-3),(13,-2),
          (10,1),(7,5),(5,8),(2,11),(-1,14)],.00104,'f3e4bd')
    for v in [0,1,2]:
        sew([(-4,9-3*v),(-6,5-2*v),(-8,2-v),(-11,-1-v),(-13,-3),(-4,-3),(-4,1),(-4,6-v)],
            .00074,'d8d1b3')
    for r in [1.,2.4,3.8]:
        sew([(9+r*np.sin(t),10+r*np.cos(t)) for t in np.linspace(0,TAU,18)],.00092,'d78344')
    return thread.finish()

def runners(parts,bones):
    shoe=Pattern(parts['Trainers'])
    trim=Mesh('RunnerTrim',.72,.015)
    for s,name in [(1,'Left'),(-1,'Right')]:
        def weight(p):
            toe=np.clip((p[:,2]-.145)/.045,0,1)
            w=np.zeros((len(p),len(bones)))
            w[:,list(bones).index(name+'Foot')]=1-toe
            w[:,list(bones).index(name+'ToeBase')]=toe
            return w
        # A rubber wrap follows the native last and bends across the toe box.
        angle=np.arange(84)*TAU/84
        directions=unit(np.stack([.055*np.cos(angle),angle*0,-.145*np.sin(angle)],axis=1))
        profile=[]
        for y,r,col in [(.013,-.0003,'464b46'),(.014,.0019,'928e78'),(.0176,.0028,'c4ba99'),
                        (.025,.0025,'d5cbae'),(.027,.0021,'e1dac1'),(.0278,-.0002,'7a796a')]:
            points=[]
            for a,d in zip(angle,directions):
                rise=.0056*(1-np.cos(a)**2)**2+.0023*np.sin(a)
                centre=np.array([s*.197,y+rise,.073])
                p=shoe.project(centre+.27*d,-d)
                points.append(p+d*r)
            profile.append((np.array(points),np.broadcast_to(dye(col),(len(points),3))))
        trim.loft([row[0] for row in profile],[row[1] for row in profile],weight)
        # Soft woven lacing. Each pass lies on the 3-D tongue, with alternating
        # height at its crossing and a shallow metal eyelet at each end.
        def top(x,z):
            return shoe.project([s*(.189+x),.14,z],-Y)
        for j in range(5):
            z=.069+.0148*j
            half=.018+.0007*j
            for side in (-1,1):
                eye=top(side*half,z)
                ring=[eye+Y*.0019+.0033*(np.cos(a)*X+np.sin(a)*unit(Z-.54*Y)) for a in np.arange(10)*TAU/10]
                trim.hose(ring,.00088,'969585',weight,Y,5,True)
                if j==4:continue
                cord=[]
                for f in np.linspace(0,1,9):
                    a=top(side*(half*(1-f)-(half+.0007)*f),z+.0148*f)
                    lift=(.0028+.00275*side)*np.sin(f*np.pi)
                    cord.append(a+(.00145+lift)*Y)
                trim.hose(cord,.00178,'c4bb9f' if j!=0 else 'b7af94',weight,Y,6)
        # Heel pull tab, two ribs and an orange accent stitched into the cuff.
        theta=np.linspace(0,np.pi,14)
        curve=[]
        for f in theta:
            p=shoe.project([s*(.196+.0052*np.cos(f)),.078+.028*np.sin(f),-.102],Z)
            curve.append(p-(.0059*np.sin(f)-.00065)*Z)
        trim.hose(curve,.00257,'aa5b37',weight,X,6)
    return trim.finish()
