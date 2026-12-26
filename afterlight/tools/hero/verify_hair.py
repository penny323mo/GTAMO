"""Occlusion tests in the head's unposed coordinates. No image thresholds."""
import numpy as np
from pathlib import Path
from ink import Sample,brush
from groom import wave
import sys
s=Sample(Path(sys.argv[1] if len(sys.argv)>1 else 'anime/hair-sample-male.vrm'))
# Test in bind coordinates rather than Head-local coordinates.
bones={'Head':{'point':[0.,0.,0.]}}
def depth(mesh,xy,axis):
    # Orthographic intersections with each indexed triangle, measured from back
    # or front. Signed distance to the z=0 plane is enough to order surfaces.
    p=mesh['positions']*1000
    if axis:
        ca,sa=np.cos(axis),np.sin(axis)
        p=(p-[0,0,32])@np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]])
    a,b,c=p[mesh['faces']].transpose(1,0,2)
    u=b-a;v=c-a
    d=u[:,0]*v[:,1]-u[:,1]*v[:,0]
    keep=abs(d)>1e-9
    d=d[keep];a=a[keep];u=u[keep];v=v[keep]
    D=[]
    for x,y in xy:
        bx=x-a[:,0];by=y-a[:,1]
        r=(bx*v[:,1]-by*v[:,0])/d
        t=(u[:,0]*by-u[:,1]*bx)/d
        pick=(r>=0)&(t>=0)&(r+t<=1)
        z=a[pick,2]+r[pick]*u[pick,2]+t[pick]*v[pick,2]
        D.append([np.min(z,initial=np.inf),np.max(z,initial=-np.inf)])
    return np.array(D)
def check(part):
    assert np.isfinite(part['positions']).all()
    for attr in ['normals','uv','colors']:
        a=part[attr]
        assert len(a)==len(part['positions']) and np.isfinite(a).all(),attr
    v=part['positions'][part['faces']]
    area=.5*np.linalg.norm(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]),axis=1)
    return int((area<1e-15).sum())
back=np.array([(x,y) for x in range(-30,31,5) for y in range(1595,1700,8)])
eyes=np.array([(x*sign,y) for x in range(26,45,3) for y in range(1620,1636,3) for sign in [-1,1]])
nape=s.part('Nape',1,[3])
print('rear samples per style',3*len(back),'eye samples per style',len(eyes))
fail=[]
angles=[0,.30,-.30]
mask=[depth(nape,back,angle)[:,0] for angle in angles]
for k in range(6):
    hair=brush(s.crop(),k) if k<5 else wave(s,bones)
    gaps=[]
    for angle,skin in zip(angles,mask):
        h=depth(hair,back,angle)[:,0]
        gaps.append(int(((h>skin-.20)&np.isfinite(skin)).sum()))
    fg=depth(hair,eyes,0)[:,1]
    overlap=int((fg>95).sum())
    bad=check(hair)
    print(k,'triangles',len(hair['faces']),'nape holes',gaps,'eye overlaps',overlap,'bad triangles',bad)
    if any(gaps) or overlap>0 or bad:fail.append(k)
assert not fail,fail
