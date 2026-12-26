"""Hairline and nuchal layer for the first five registered VRoid-derived cuts.

The two shorter styles previously moved locks *through* the skull. Fit the ends
against the scalp first, then add a continuous underlayer and chisel its edge
with separate tapered locks. Use the parent mesh's head transform and UV atlas.
"""
import numpy as np
from groom import _unit,_ease,_spline
from shape import normals

def line_hair(hair,style):
    p=hair['positions'].copy()*1000
    x,y,z=p.T
    # Keep swept fringe ends in front of the convex forehead. Angle masks
    # preserve the profile of sideburns and locks behind either ear.
    front=_ease(85,109,z)*_ease(1601,1640,y)*(1-_ease(1702,1730,y))
    bridge=137-27*(x/60)**2-7*((y-1655)/58)**2
    dz=bridge-z
    z+=front*(dz+np.sqrt(dz*dz+5))*.5
    # Make the sweep round the back, avoiding isolated points in the neck.
    if style in (2,4):
        rear=(1-_ease(-5,31,z))*(1-_ease(1630,1663,y))
        reach=31-105*np.sqrt(np.maximum(.01,1-(x/82)**2-((y-1666)/114)**2))
        z-=rear*np.maximum(z-reach,0)
    # Draw tucked nape tips below the occiput instead of into the neck.
    at_nape=(1-_ease(1586,1624,y))*(1-_ease(48,61,z))*_ease(12,40,np.abs(x))*(1-_ease(42,57,np.abs(x)))
    z-=at_nape*np.maximum(z+8,0)
    x*=1-.17*at_nape
    # Keep the roots of sideburns at the front edge of the ear.
    roots=_ease(47,58,np.abs(x))*(1-_ease(60,70,np.abs(x)))*_ease(30,45,z)*(1-_ease(1598,1626,y))
    y+=roots*9
    x*=1-.12*roots
    # Avoid small isolated ink fragments where narrow temple locks just graze
    # the face at an oblique viewing angle.
    edge=_ease(65,89,z)*_ease(44,53,np.abs(x))*(1-_ease(62,77,np.abs(x)))
    edge*=1-_ease(1650,1690,y)
    z+=edge*np.maximum(108-z,0)
    x+=np.sign(x)*6*edge
    # The ends over the pupils should stop above the upper lashes.
    clear=_ease(11,23,np.abs(x))
    if style==3:
        # The longest forelock sweeps past the bridge. Move the entire tip
        # and its neighbouring rows together so the end stays pointed.
        y+=_ease(98,122,z)*(1-_ease(24,54,np.abs(x)))*(1-_ease(1618,1694,y))*29
    elif style==4:
        y+=_ease(99,126,z)*(1-_ease(27,52,np.abs(x)))*(1-_ease(1645,1690,y))*5
    low=(1621+23*clear)-y
    y+=_ease(94,121,z)*(1-_ease(47,68,np.abs(x)))*.5*(low+np.sqrt(low**2+8))
    points=[p];normal=[_unit(.78*hair['normals']+.22*normals(p,hair['faces']))]
    uv=[hair['uv']];colors=[hair['colors']];faces=[hair['faces']]
    center=np.array([0,1665,32])
    def add(q,n,t,shade,tri):
        faces.append(np.asarray(tri)+sum(map(len,points)))
        points.append(q);normal.append(_unit(n));uv.append(t)
        colors.append(np.clip(shade[:,None]*[.803,.875,.932],.03,1))

    # Top centre, then concentric arcs. The lower boundary follows the front,
    # temple, upper ear and nuchal line at different heights.
    cols,rows=48,12
    theta=np.linspace(-np.pi,np.pi,cols,endpoint=False)
    a=np.abs(theta)
    lo=np.interp(a,[0,.32,.67,.87,1.01,1.17,1.34,1.55,1.80,2.05,2.4,2.76,np.pi],
                   [1706,1707,1697,1678,1655,1643,1657,1655,1627,1598,1575,1569,1566])
    length=[1,-5,4,0,9][style]
    lo+=_ease(1.72,2.62,a)*length+2*np.sin(theta*17)*np.sin(theta*6.5)
    phi=np.linspace(.033,1,rows)[:,None]*np.arccos((lo-1665)/108)
    ca=np.cos(theta);sa=np.sin(theta)
    p=np.stack([80*sa*np.sin(phi),1665+108*np.cos(phi),
                32+(103+ca)*ca*np.sin(phi)],axis=-1).reshape((-1,3))
    # Tuck the upper dome under short-cropped guard hairs.
    drop=[5,3,1,2,9][style]
    p[:,1]-=drop*_ease(1665,1767,p[:,1])
    p[:,2]-=4*_ease(66,130,p[:,2])
    n=_unit((p-center)/np.square([80,108,103]))
    tex=np.column_stack([np.tile(.47+.31*np.sin(theta*5),rows),.045+phi.ravel()*.31])
    q=np.vstack([p,[0,1773-drop,32],[0,1646,32]])
    n=np.vstack([n,[0,1,0],[0,-1,0]])
    tex=np.vstack([tex,[.4,.04],[.53,.9]])
    j=np.arange(cols);k=(j+1)%cols;last=(rows-1)*cols
    tri=[np.stack([np.full(cols,len(p)),j,k],axis=1),
         np.stack([np.full(cols,len(p)+1),k+last,j+last],axis=1)]
    for i in range(rows-1):
        u=j+i*cols;v=k+i*cols
        tri.extend([np.stack([u,u+cols,v],axis=1),np.stack([u+cols,v+cols,v],axis=1)])
    add(q,n,tex,.40+.30*_ease(1560,1740,q[:,1]),np.vstack(tri))
    def lock(guide,width,shine=.82,steps=7):
        # Closed five-point lenticular sections. The cap-facing surface is
        # darker, so the new roots keep their relief with light hair colours.
        t=np.linspace(0,1,steps+1)
        path=_spline(guide,t)
        axis=_unit(np.gradient(path,axis=0))
        rad=_unit((path-center)/np.square([80,108,103]))
        across=_unit(np.cross(axis,rad))
        out=_unit(np.cross(across,axis))
        u=np.array([1,.39,-.42,-1,0])[None,:]
        v=np.array([0,.81,1,0,-.95])[None,:]
        profile=(.22+.78*np.sin(np.pi*t)**.59)*(1-.96*t**2.9)
        p=path[:,None,:]+(profile*width)[:,None,None]*(
            u[:,:,None]*across[:,None,:]+.34*v[:,:,None]*out[:,None,:])
        n=_unit(.67*u[:,:,None]*across[:,None,:]+v[:,:,None]*out[:,None,:]+.48*rad[:,None,:])
        tex=np.stack([.37+.18*u+.07*np.sin(t[:,None]*4),.084+.81*t[:,None]+.017*u],axis=-1)
        gain=shine*(.59+.34*_ease(1565,1710,path[:,1]))[:,None]*(.92+.17*v-.11*np.abs(u))
        j=np.arange(steps*5);k=j-(j%5)+(j+1)%5
        a=np.arange(5);b=(a+1)%5
        base=np.full(5,p.shape[0]*5)
        f=np.vstack([np.column_stack(r) for r in (
            (j,j+5,k),(k,j+5,k+5),(base,a,b),(base+1,steps*5+b,steps*5+a))])
        add(np.vstack([p.reshape(-1,3),path[[0,-1]]]),
            np.vstack([n.reshape(-1,3),-axis[0],axis[-1]]),
            np.vstack([tex.reshape(-1,2),[.36,.04],[.35,.90]]),
            np.r_[gain.ravel(),gain[0].mean(),gain[-1].mean()],f)

    for sign in (-1,1):
        for curve,width in [
            ([[42,1702,107],[56,1681,117],[62,1658,111],[64,1635,97]],8),
            ([[41,1715,98],[61,1694,107],[72,1663,90],[75,1630,68],[68,1609,54]],11),
            ([[59,1718,85],[73,1683,89],[80,1650,66],[78,1621,56]],8),
            ([[65,1691,12],[78,1651,-5],[72,1617,-8],[64,1598,8]],10),
            ([[56,1670,-23],[72,1636,-18],[65,1598,-10],[48,1567,-3]],12),
            ([[60,1662,-13],[71,1621,-17],[58,1585,-8],[51,1560,4]],8),
        ]:
            guide=np.array(curve,dtype=float)*[sign,1,1]
            if guide[-1,2]<20:guide[-1,1]+=length
            lock(guide,width)
    if style in (2,4):
        # Staggered short tapered wisps soften the lower crop line.
        half=slice(cols//2,None,-1)
        for i,az in enumerate(np.linspace(1.96,4.32,12)):
            line=np.interp(np.arccos(np.cos(az)),a[half],lo[half])
            end=np.arccos((line-1665)/108)
            ph=np.linspace(1.40+.18*np.cos(i*2.15),end,5)
            az=az+np.array([-.17,-.095,-.038,.006,.065+.08*np.sin(i*2.39)])
            guide=np.stack([80*np.sin(az)*np.sin(ph),1665+108*np.cos(ph),32+102*np.cos(az)*np.sin(ph)],axis=-1)
            guide+=_unit(guide-center)*np.array([-6,3,6,5,3])[:,None]
            guide[-1,1]-=1+10*np.sin(i*1.07)**2
            lock(guide,11+3*np.sin(i*2.5),.75)
    if style==1:
        for w,curve in [
          (8,[(-11,1730,113),(-24,1710,144),(-41,1687,131),(-64,1652,103)]),
          (7,[(-6,1726,114),(11,1704,143),(21,1675,137),(45,1659,125)]),
        ]:lock(curve,w,.94,10)
    if style==2:
        # A second, shorter sweep under the main forelock.
        for w,curve in [
          (9,[(-16,1735,118),(-36,1711,133),(-48,1682,126),(-64,1651,106)]),
          (15,[(37,1733,107),(18,1718,140),(-4,1691,143),(-41,1678,130)]),
          (12,[(20,1729,115),(1,1719,143),(-31,1693,137),(-57,1665,116)]),
          (11,[(26,1735,116),(41,1711,135),(52,1685,124),(66,1655,100)]),
          (9,[(14,1730,118),(-9,1720,141),(-28,1713,136),(-58,1687,118)]),
          (8,[(28,1735,109),(36,1700,139),(39,1677,131),(53,1668,118)]),
        ]:lock(curve,w,.95,10)
    if style==4:
        for w,curve in [
          (9,[(-18,1726,117),(-31,1707,138),(-55,1682,116),(-69,1657,99)]),
          (7,[(19,1724,119),(38,1699,135),(57,1676,118),(68,1655,97)]),
          (8,[(25,1729,113),(14,1702,144),(-2,1691,147),(-29,1672,136)]),
        ]:lock(curve,w,.89,9)
    hair.update(positions=np.vstack(points)*.001,faces=np.vstack(faces),
                normals=np.vstack(normal),uv=np.vstack(uv),colors=np.vstack(colors))
    return hair
