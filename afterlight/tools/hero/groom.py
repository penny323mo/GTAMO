"""6:4 wave locks and tapered side layers. Millimetres before head-local export.
Bespoke profiles fit the VRoid HairSample_Male cranium in ink.place coordinates.
Uses that model's Hair texture (index 20) and the existing colour selector.
"""
import numpy as np


def _unit(v):
    return v / np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)


def _ease(a,b,x):
    u=np.clip((x-a)/(b-a),0,1)
    return u*u*(3-2*u)


def _spline(points,t):
    # Endpoint-interpolating Catmull-Rom along each lock.
    p=np.asarray(points,dtype=float)
    v=t*(len(p)-1)
    i=np.minimum(v.astype(int),len(p)-2)
    u=(v-i)[:,None]
    a,b,c,d=p[np.maximum(0,i-1)],p[i],p[i+1],p[np.minimum(len(p)-1,i+2)]
    return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*b-3*c+d-a)))


def wave(sample,bones):
    # Falloff measured against the character's face, in the unposed head frame.
    nape=sample.part('Nape',1,[3])['positions']
    if not 1.74<nape[:,1].max()<1.78:
        raise ValueError('Wave needs the upright Afterlight head')
    rng=np.random.default_rng(224071)
    points=[];normal=[];uv=[];colors=[];faces=[]
    center=np.array([0,1664,32])
    def layer(p,n,t,shade,f):
        faces.append(np.asarray(f)+sum(map(len,points)))
        points.append(p);normal.append(_unit(n));uv.append(t)
        colors.append(np.clip(shade[:,None]*[.865,.928,1],.03,1))

    def rim(theta):
        # Above brow at the forehead, cut above either ear before dropping to nape.
        return np.interp(np.abs(theta),[0,.33,.70,.95,1.09,1.24,1.53,1.76,2.12,2.49,3.15],
                         [1.264,1.209,1.286,1.49,1.875,1.77,1.669,1.841,2.17,2.432,2.55])

    def cap(theta,phi):
        front=np.cos(theta)
        side=np.sin(theta)
        x=81*side*np.sin(phi)
        z=32+(104+3*front)*front*np.sin(phi)
        y=1664+108*np.cos(phi)
        y-=6.8*np.exp(-((x-15)/12)**2)*_ease(43,93,z)*_ease(1660,1743,y)
        return np.stack([x,y,z],axis=-1)

    # A continuous inner silhouette prevents a bright gap between adjacent locks.
    cols,rows=48,12
    az=np.linspace(-np.pi,np.pi,cols,endpoint=False)
    angles=np.repeat(az[None,:],rows,axis=0)
    phis=np.linspace(.024,1,rows)[:,None]*rim(angles)
    shell=cap(angles,phis).reshape(-1,3)
    normals=_unit((shell-center)/np.square([81,108,104]))
    shell=np.vstack([shell,[0,1772,32]])
    normals=np.vstack([normals,[0,1,0]])
    tex=np.column_stack([np.linspace(.12,.86,len(shell)),np.r_[phis.ravel()*.3,.02]])
    tri=[]
    for j in range(cols):
        k=(j+1)%cols
        tri.append([cols*rows,j,k])
        for i in range(rows-1):
            a=i*cols+j;b=i*cols+k
            tri.extend([[a,a+cols,b],[a+cols,b+cols,b]])
    root=len(shell)
    shell=np.vstack([shell,[0,1648,32]])
    normals=np.vstack([normals,[0,-1,0]])
    tex=np.vstack([tex,[.63,.86]])
    tri.extend([[root,(rows-1)*cols+(j+1)%cols,(rows-1)*cols+j] for j in range(cols)])
    layer(shell,normals,tex,.38+.19*_ease(1610,1750,shell[:,1]),tri)

    def lock(curve,width,power=1.,bend=0.,steps=15,cols=6):
        # Curved, lenticular section. Its ridge faces outwards, tapering down to
        # the flick at the tip. The line renderer can trace either silhouette.
        t=np.linspace(0,1,steps+1)
        path=_spline(curve,t)
        tangent=_unit(np.gradient(path,axis=0))
        outward=_unit((path-center)/np.square([81,108,104]))
        across=_unit(np.cross(tangent,outward))
        for j in range(1,len(across)):
            if across[j]@across[j-1]<0:across[j]*=-1
        out=_unit(np.cross(across,tangent))
        roll=(bend*np.sin(t*np.pi))[:,None]
        r=across*np.cos(roll)+out*np.sin(roll)
        b=out*np.cos(roll)-across*np.sin(roll)
        phi=np.arange(cols)*np.pi*2/cols
        u=np.cos(phi)[None,:];v=np.sin(phi)[None,:]
        profile=(.17+.83*np.sin(np.pi*t)**.54)*(1-.96*t**3.28)
        w=(profile*width)[:,None,None]
        p=path[:,None,:]+w*(u[:,:,None]*r[:,None,:]+v[:,:,None]*.315*b[:,None,:])
        local=_unit(r[:,None,:]*u[:,:,None]*.65+v[:,:,None]*b[:,None,:])
        n=_unit(local+.66*outward[:,None,:])
        phase=rng.uniform(.18,.68)
        tex=np.stack([phase+.16*u+.015*np.sin(4*t[:,None]),.057+.88*t[:,None]+.017*u],axis=-1)
        gain=(.67+.23*_ease(1600,1712,path[:,1]))*(.92+.08*np.sin(t*6))
        tint=np.clip((gain[:,None]+.17*v-.074*np.abs(u))*power,.17,1)
        j=np.arange(steps*cols);k=j-(j%cols)+(j+1)%cols
        f=np.vstack([np.column_stack([j,j+cols,k]),np.column_stack([k,j+cols,k+cols])])
        p=p.reshape(-1,3);n=n.reshape(-1,3)
        # Close root and tip so the contour pass never reveals hollow ends.
        ring=np.arange(cols);next_ring=(ring+1)%cols
        base=np.full(cols,len(p));tip=base+1
        f=np.vstack([f,np.column_stack([base,ring,next_ring]),
                     np.column_stack([tip,steps*cols+next_ring,steps*cols+ring])])
        p=np.vstack([p,path[0],path[-1]])
        n=np.vstack([n,-tangent[0],tangent[-1]])
        tex=np.vstack([tex.reshape(-1,2),[phase,.037],[phase,.947]])
        layer(p,n,tex,np.r_[tint.ravel(),tint[0].mean(),tint[-1].mean()],f)

    # The top breaks to the wearer's left, with a forward S-curve over the
    # longer side. Multiple elevations put separate wisps *above* the sweep.
    front=[
      # Width, roll, profile arc from the roots to the leading end.
      (18, .24, [(12,1734,92),(-1,1747,120),(-26,1727,141),(-51,1693,134),(-71,1669,115)]),
      (19, .22, [(13,1749,63),(-16,1766,95),(-53,1734,121),(-70,1695,115),(-89,1665,93)]),
      (17, .13, [(12,1760,38),(-26,1778,66),(-65,1746,96),(-81,1708,93),(-85,1678,77)]),
      (14,-.08, [(8,1763,21),(-33,1778,38),(-70,1752,61),(-88,1714,70),(-91,1670,50)]),
      (13, .14, [(16,1727,107),(5,1731,135),(-14,1710,145),(-27,1676,141),(-49,1652,124)]),
      (10, .26, [(17,1722,114),(10,1721,140),(-3,1698,150),(-8,1673,145),(-24,1653,137)]),
      (6,.04, [(17,1713,118),(15,1712,137),(15,1694,143),(8,1669,142),(-7,1646,133)]),
      (6,-.16, [(-32,1753,97),(-60,1729,119),(-74,1680,111),(-90,1656,89)]),
      (3,.07, [(-6,1726,119),(-22,1708,150),(-41,1682,143),(-60,1668,123)]),
      (3,.12, [(11,1710,127),(1,1694,148),(-6,1676,146),(-15,1654,139)]),
      (16,-.31,[(17,1732,92),(33,1741,118),(53,1716,126),(65,1684,115),(76,1658,90)]),
      (19,-.12,[(15,1751,63),(45,1754,94),(69,1722,104),(81,1681,88),(85,1654,63)]),
      (16,-.15,[(10,1765,42),(46,1769,64),(73,1740,77),(86,1706,67),(91,1673,51)]),
      (15,-.04,[(9,1761,14),(52,1761,26),(78,1735,47),(89,1697,41),(87,1671,27)]),
      (13,-.06,[(18,1720,112),(25,1724,136),(36,1699,140),(47,1674,129),(66,1651,106)]),
      (7,-.14,[(17,1714,118),(21,1705,135),(25,1686,139),(39,1665,128)]),
      (4,.12,[(38,1741,98),(61,1727,123),(71,1694,119),(84,1665,105)]),
      (3,.04,[(22,1714,129),(32,1698,144),(44,1671,133),(55,1658,120)]),
    ]
    for w,roll,curve in front:
        lock(curve,w,.94 if w>8 else 1,roll,steps=12,cols=6 if w>8 else 5)
    # Wind away from the part and over the temple. The smaller clusters
    # overlap and split, with the direction reversed near the ear.
    for w,bend,curve in [
      (7,.12,[(15,1764,47),(-16,1781,73),(-52,1768,85),(-84,1736,84)]),
      (4,.16,[(8,1762,36),(-29,1783,66),(-67,1753,75)]),
      (8,.31,[(9,1747,92),(-3,1757,128),(-21,1731,146),(-38,1693,144),(-59,1675,125)]),
      (4,.24,[(-6,1756,106),(-28,1746,140),(-41,1717,144),(-63,1686,126)]),
      (9,.15,[(-7,1761,89),(-47,1754,119),(-73,1710,122),(-91,1683,109)]),
      (6,-.09,[(-41,1750,107),(-66,1720,127),(-77,1671,112),(-94,1653,87)]),
      (6,-.21,[(-61,1745,84),(-83,1711,98),(-87,1671,88),(-98,1652,64)]),
      (5,.25,[(-40,1748,101),(-73,1736,114),(-85,1703,105),(-96,1680,86)]),
      (7,-.16,[(14,1765,53),(46,1774,71),(70,1752,91),(87,1726,74)]),
      (6,-.15,[(18,1752,90),(44,1756,115),(66,1730,125),(81,1696,111)]),
      (5,-.18,[(19,1724,110),(29,1729,139),(45,1699,140),(62,1673,118)]),
      (7,.05,[(51,1742,98),(77,1716,109),(85,1682,87),(92,1663,56)]),
      (4,-.35,[(53,1751,68),(78,1738,93),(88,1704,85),(98,1688,68)]),
    ]:
        lock(curve,w,1,bend,steps=10,cols=5)
    # Lighter, broken ends at the temples. These taper behind either ear.
    side=[
      (11, [(39,1719,97),(60,1690,107),(73,1655,88),(74,1625,66),(69,1603,49)]),
      (8, [(60,1713,96),(77,1680,88),(81,1650,66),(77,1613,48)]),
      (11,[(63,1714,80),(81,1694,69),(84,1667,52),(80,1639,40)]),
      (8, [(48,1711,98),(60,1682,107),(70,1646,88),(67,1617,67)]),
      (6, [(80,1711,38),(87,1681,29),(81,1651,4)]),
      (14,[(64,1724,30),(83,1703,32),(87,1669,25),(82,1650,4)]),
      (6, [(72,1680,78),(77,1657,76),(74,1635,67),(72,1620,55)]),
      (8, [(65,1713,25),(79,1682,11),(83,1644,0),(73,1606,1)]),
      (10,[(66,1706,17),(79,1660,-3),(74,1622,-13),(59,1581,-6)]),
      (10,[(67,1690,3),(73,1656,-10),(66,1612,-20),(48,1572,-5)]),
      (5, [(77,1670,9),(77,1630,-3),(67,1603,1),(60,1584,12)]),
    ]
    for sign in (-1,1):
        for w,guide in side:
            curve=np.array(guide,dtype=float)
            curve[:,0]*=sign
            curve[:,-1]+=rng.uniform(-1.5,1.5)
            curve[-1,1]+=rng.uniform(-4,4)
            lock(curve,w,.84,rng.uniform(-.17,.17),steps=9,cols=5)
    for side in (-1,1):
        lock(np.array([[66,1662,-16],[71,1610,-14],[56,1575,-1],[43,1555,3]])*[side,1,1],9,.77,steps=9)
        lock(np.array([[55,1662,-34],[65,1615,-25],[52,1570,-15],[40,1552,-1]])*[side,1,1],11,.74,steps=9)
    # Drape the crown over the occiput, with staggered layers blending into
    # the side profile instead of one perfectly concentric ring of points.
    def tuft(theta,bounds,flow,lift,w,bend,steps,tone,drop=0):
        guide=cap(theta+np.array(flow),np.array(bounds))
        guide+=_unit(guide-center)*np.array(lift)[:,None]
        guide[-1,1]-=drop
        # Keep the tapered ends clear of the helix.
        near_ear=_ease(65,84,np.abs(guide[:,0]))*_ease(-18,9,guide[:,2])*(1-_ease(28,54,guide[:,2]))
        guide[:,2]-=25*near_ear*(1-_ease(1625,1678,guide[:,1]))
        lock(guide,w,tone,bend,steps=steps,cols=6)
    # Follow a half spiral on the crown. The outer layer turns with the
    # guard hairs and opens into individual points near the tips.
    for theta in np.linspace(1.26,4.97,16):
        end=rim(np.arccos(np.cos(theta)))+rng.uniform(-.14,.04)
        tuft(theta,[.10,.32*end,.57*end,.79*end,.94*end,end],
             [-.35,-.26,-.22,-.19,-.13,.015],
             [-5,6,9,8,7,4],rng.uniform(14,18),rng.uniform(-.18,.18),11,.88)
    for theta in np.linspace(1.38,4.87,15):
        end=rim(np.arccos(np.cos(theta)))+rng.uniform(-.60,-.13)
        flick=rng.uniform(-.05,.16)
        tuft(theta,[.08,.29*end,.51*end,.80*end,end],
             [-.42,-.29,-.24,-.17,flick],
             [-6,8,16,16,rng.uniform(9,16)],rng.uniform(8,13),rng.uniform(-.18,.18),10,.92)
    for theta in np.linspace(1.87,4.46,16):
        end=rim(np.arccos(np.cos(theta)))+rng.uniform(.15,.34)
        roll=rng.uniform(-.15,.2)
        tuft(theta,[1.29,1.78,(1.83+end)/2,end*.92,end],
             [.22,.06,-.03,-.04,roll],
             [-4,5,8,8,5],rng.uniform(8,12),rng.uniform(-.24,.21),8,.79,drop=rng.uniform(5,19))
    for theta in np.linspace(1.72,4.51,11):
        end=rim(np.arccos(np.cos(theta)))+rng.uniform(-.04,.22)
        swing=rng.uniform(-.08,.11)
        tuft(theta,[.94,1.32,(1.37+end)/2,end*.94,end],
             [-.10,-.08,-.14,-.07,swing],
             [-4,7,13,13,rng.uniform(8,15)],rng.uniform(7,11),rng.uniform(-.19,.12),9,.87,drop=rng.uniform(3,11))
    return dict(name='Wave',positions=np.vstack(points)*.001-np.array(bones['Head']['point']),
                faces=np.vstack(faces),uv=np.vstack(uv),normals=np.vstack(normal),colors=np.vstack(colors))
