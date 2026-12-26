"""Fit the CC0 VRoid hair sample to the Afterlight runner. Positions in metres.
Keep the source artwork separate from the clothing and from reference imagery.
"""
from pathlib import Path
import hashlib,struct,json
from base64 import b64encode
import numpy as np
from shape import normals
from glb import Document
from groom import wave
from undercoat import line_hair

SOURCE='4af2194f90ba846f3b13c00b50b14262419062d2171d17de922bcce2f89979c7'
SCALE=np.array([-.816,.9,-.898])
def unit(x):return x/np.maximum(1.e-10,np.linalg.norm(x,axis=1,keepdims=True))
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
def place(p):
    # The source is authored looking down. Level the eye line in the character's
    # own coordinate system and soften the sharp point at the bottom of the chin.
    q=(p-[.0005,1.4962,0])*SCALE+[0,1.531,.028]
    x,y,z=q.T
    jaw=1-smooth(1.532,1.588,y)
    x+=x*jaw*.105
    z-=.0049*np.exp(-(x/.012)**2-((y-1.591)/.012)**2)*smooth(.119,.14,z)
    y+=.0063*jaw**3+.065*(z-.009)
    z-=.065*(y-1.637)
    return q

class Sample:
    def __init__(self,path):
        p=path.read_bytes()
        if hashlib.sha256(p).hexdigest()!=SOURCE:raise ValueError('unrecognised VRM')
        l=struct.unpack_from('<I',p,12)[0]
        self.g=json.loads(p[20:20+l])
        self.b=p[28+l:]
        meta=self.g['extensions']['VRM']['meta']
        if (meta['title'],meta['licenseName'],meta['commercialUssageName'])!=('HairSample_Male','CC0','Allow'):
            raise ValueError('unexpected model licence')
        self.expression=self.g['extensions']['VRM']['blendShapeMaster']['blendShapeGroups']
    def view(self,i):
        v=self.g['bufferViews'][i]
        start=v.get('byteOffset',0)
        return self.b[start:start+v['byteLength']]
    def get(self,i):
        a=self.g['accessors'][i]
        dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'<u1'}[a['componentType']]
        n={'VEC3':3,'VEC4':4,'VEC2':2,'SCALAR':1}[a['type']]
        return np.frombuffer(self.view(a['bufferView']),dtype,count=n*a['count'],offset=a.get('byteOffset',0)).reshape((-1,n))
    def texture(self,doc,name,index):
        img=self.g['images'][index]
        assert img['mimeType']=='image/png'
        i=len(doc.g['images'])
        doc.g['images'].append({'name':name,'mimeType':img['mimeType'],'bufferView':doc.view(self.view(img['bufferView']))})
        doc.g['textures'].append({'source':i})
        doc.texture_ids[name]=i
    def part(self,name,mesh,indices):
        source=self.g['meshes'][mesh]['primitives']
        q=source[indices[0]]
        attr=q['attributes']
        faces=np.concatenate([self.get(source[n]['indices']).reshape(-1,3) for n in indices])
        vi,fi=np.unique(faces,return_inverse=True)
        faces=fi.reshape(-1,3)
        pos=place(self.get(attr['POSITION'])[vi])
        normal=unit(self.get(attr['NORMAL'])[vi]/SCALE)
        result=dict(name=name,positions=pos,normals=normal,faces=faces,uv=self.get(attr['TEXCOORD_0'])[vi].copy())
        if mesh==0:
            blink=next(t['binds'][0]['index'] for t in self.expression if t['presetName']=='blink')
            target=q['targets'][blink]
            d=self.get(target['POSITION'])[vi]*SCALE
            if np.max(abs(d))>.000005:
                result['blink']=d
                result['blink_normals']=unit(normal+self.get(target['NORMAL'])[vi]/SCALE)-normal
        return result
    def crop(self):
        return self.part('Hair',2,list(range(len(self.g['meshes'][2]['primitives']))))

def forehead(p):
    x,y,z=p.T
    return smooth(.045,.104,z)*smooth(1.572,1.613,y)*(1-smooth(1.646,1.698,y))

def shape(p,field,style):
    # Continuous fields act on the lid, sclera, glint and lash at the same
    # physical location. The eyelid's closed pose is evaluated independently.
    x,y,z=p.T
    a=np.abs(x);s=np.sign(x)
    out=p.copy()
    X,Y,Z=out.T
    if field=='face':
        jaw=smooth(1.51,1.567,y)*(1-smooth(1.566,1.64,y))*smooth(.025,.087,z)
        tip=(1-smooth(1.53,1.588,y))*smooth(.05,.105,z)
        X+=x*jaw*[-.081,.095,.036][style]
        Z+=tip*[.0028,.0055,-.0018][style]
        Y+=tip*[.0002,-.001,.0057][style]
        X+=x*forehead(p)*smooth(.04,.073,a)*[-.025,.021,.04][style]
    if field=='eyes':
        f=forehead(p)*smooth(.004,.017,a)
        axis=1.634
        h=smooth(1.595,1.619,y)*(1-smooth(1.645,1.661,y))
        dx=(a-.033)
        # Slightly oblique upper lid and a brow resting close to the eye.
        Y+=f*((y-axis)*[-.24,-.38,.116][style]*h+dx*[.062,.13,-.043][style])
        Y+=f*smooth(1.643,1.658,y)*[-.0027,-.0046,.0009][style]
        X+=s*f*(-.0011+dx*[-.045,.047,-.11][style])
    if field=='nose':
        bridge=np.exp(-(x/.012)**2-((y-1.610)/.023)**2)*smooth(.111,.13,z)
        X+=x*bridge*[.12,-.32,.45][style]
        Y+=bridge*[-.0011,.0033,-.0019][style]
        Z+=bridge*[.0034,-.0061,.0062][style]
    if field=='mouth':
        f=smooth(.077,.107,z)*(1-smooth(.022,.04,a))*smooth(1.551,1.565,y)*(1-smooth(1.579,1.592,y))
        X+=f*x*[.11,.197,-.142][style]
        Y+=f*(smooth(.001,.024,a)*[.00126,-.00067,.0003][style]+(y-1.575)*[-.083,-.21,.29][style])
        Z+=f*[.0004,-.0012,.0022][style]
    if field=='ears':
        f=smooth(1.56,1.588,y)*smooth(.063,.082,a)*(1-smooth(.041,.069,z))*(1-smooth(1.653,1.676,y))
        X+=s*f*[-.0031,-.0051,.0049][style]
        Y+=f*((y-1.621)*[-.035,-.19,.091][style]+[0,.0026,-.0027][style])
        Z+=f*[-.001,-.0007,.0038][style]
    return out

def dome(iris):
    # A convex transparent film over each iris. Subdivide in 3D so its
    # specular reflection follows the viewing angle, including on a turn.
    old=iris['positions']
    f=iris['faces']
    pairs=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
    edges,idx=np.unique(np.sort(pairs,axis=1),axis=0,return_inverse=True)
    a,b,c=f.T
    d,e,h=idx.reshape(3,-1)+len(old)
    triangles=np.vstack([np.stack(t,axis=1) for t in ((a,d,h),(d,b,e),(e,c,h),(d,e,h))])
    p=np.vstack([old,old[edges].mean(1)])
    x,y,z=p.T
    z+=.00018+.00118*np.exp(-((np.abs(x)-.034)/.012)**2-((y-1.627)/.014)**2)
    return dict(name='Cornea',positions=p,normals=normals(p,triangles),faces=triangles)

def facepack(parts):
    def compressed(d,n):
        offsets=np.rint(d*1_000_000)
        if not offsets.any():return
        dn=np.rint(n*16000)
        keep=(offsets!=0).any(1)|(np.abs(dn)>8).any(1)
        data=np.column_stack((np.nonzero(keep)[0],offsets[keep],dn[keep]))
        assert abs(data).max()<32767
        return b64encode(data.astype('<i2').tobytes()).decode('ascii')
    library={}
    for feature in ('face','eyes','nose','mouth','ears'):
        variants=[]
        for i in range(3):
            record={}
            for name,m in parts.items():
                if name in ('Hair','Crown'):continue
                p=m['positions']
                q=shape(p,feature,i)
                if name=='BodySkin':q[p[:,1]<=1.515]=p[p[:,1]<=1.515]
                n=normals(p,m['faces']);n2=normals(q,m['faces'])
                data=compressed(q-p,n2-n)
                if data:record[name]=data
                if 'blink' in m:
                    closed=p+m['blink']
                    next_closed=shape(closed,feature,i)
                    rel=next_closed-q-m['blink']
                    change=normals(next_closed,m['faces'])-normals(closed,m['faces'])-(n2-n)
                    data=compressed(rel,change)
                    if data:record['blink-'+name]=data
            variants.append(record)
        library[feature]=variants+[None]
    return library

def brush(hair,style):
    p=hair['positions']
    x,y,z=p.T
    a=np.abs(x)
    front=smooth(.067,.131,z)
    fringe=(1-smooth(1.625,1.742,y))*front
    top=smooth(1.678,1.806,y)
    side=smooth(.056,.105,a)
    nape=(1-smooth(1.536,1.644,y))*(1-smooth(.017,.064,z))
    X,Y,Z=p.copy().T
    # Sweep, taper and part individual layers without flattening the nape.
    if style==0:
        X+=fringe*(-.015+.12*x)+.008*top
        Y+=fringe*(.019+.009*np.sin(60*x-.6))-.008*top
        Z-=.011*fringe
    elif style==1:
        X+=fringe*np.tanh((x+.012)/.016)*.019-.009*front
        Y+=fringe*(.011+.043*np.exp(-((x+.009)/.026)**2))
        Z-=.011*fringe
        Y-=nape*.019
    elif style==2:
        X+=front*.023*(1-side)-x*side*.046
        Y+=fringe*(.057+.018*np.sin(36*x))+.005*top+.026*nape
        Z-=fringe*.023
    elif style==4:
        X-=x*smooth(.052,.118,a)*.143
        Y-=top*.018
        Y+=nape*.033+fringe*(.043-.015*np.cos(64*x))
        Z+=(.028-z)*.103
    hair['positions']=np.column_stack([X,Y,Z])
    hair['normals']=unit(.56*hair['normals']+.44*normals(hair['positions'],hair['faces']))
    tone=(.57+.5*smooth(1.56,1.735,Y))*(1-.12*side)
    hair['colors']=np.column_stack([tone*.803,tone*.875,tone*.932])
    return line_hair(hair,style)

def section(part,level,above):
    """Clip a skinned triangle mesh against a horizontal plane, carrying weights."""
    p,w=part['positions'],part['weights']
    inside=(p[:,1]>level) if above else (p[:,1]<level)
    f=part['faces']
    kept=f[inside[f].all(1)]
    split=f[inside[f].any(1)&~inside[f].all(1)]
    extra=[];new=[];edges={}
    def border(a,b):
        i,j=sorted((a,b))
        if (i,j) not in edges:
            u=(level-p[i,1])/(p[j,1]-p[i,1])
            point=p[i]+u*(p[j]-p[i])
            point[1]=level
            edges[i,j]=len(p)+len(extra)
            extra.append(np.r_[point,w[i]+u*(w[j]-w[i])])
        return edges[i,j]
    for tri in split:
        ring=[]
        for i,a in enumerate(tri):
            b=tri[(i+1)%3]
            if inside[a]:ring.append(a)
            if inside[a]!=inside[b]:ring.append(border(a,b))
        for j in range(1,len(ring)-1):new.append([ring[0],ring[j],ring[j+1]])
    all_pts=np.vstack([np.column_stack((p,w)),extra])
    vi,fi=np.unique(np.vstack([kept,new]),return_inverse=True)
    # No texture coordinates on the skin. Weld source UV seams geometrically.
    _,first,rev=np.unique(all_pts[vi,:3].round(8),axis=0,return_index=True,return_inverse=True)
    return all_pts[vi[first]],rev[fi.reshape(-1,3)]

def join_neck(lower,upper):
    lo,tri=section(lower,1.497,False)
    hi,cap=section(upper,1.519,True)
    pts=np.vstack((lo,hi))
    x,y,z=pts[:,:3].T
    # Join both circumference loops in angular order. +Y then tangent yields
    # outward normals with theta running from +X toward +Z.
    def border(level):
        row=np.flatnonzero(abs(y-level)<1e-8)
        angle=np.arctan2(z[row]-.023,x[row])
        idx=angle.argsort()
        return list(zip(angle[idx],row[idx]))
    l=border(1.497);r=border(1.519)
    assert len(l)>20 and len(r)>12
    a=l[-1][1];b=r[-1][1];bridge=[]
    for _,side,idx in sorted([(t,0,i) for t,i in l]+[(t,1,i) for t,i in r]):
        bridge.append((a,b,idx))
        if side:a,b=a,idx
        else:a,b=idx,b
    return pts[:,:3],pts[:,3:],np.vstack([tri,cap+len(lo),bridge])

def nape_seam(upper,nape):
    # One source vertex is off by 7.6 micrometres. Snap and interpolate
    # both sides of the rear silhouette before fitting it to the spine.
    from scipy.spatial import cKDTree
    d,i=cKDTree(nape['positions']).query(upper['positions'])
    shared=d<.00001
    upper['positions'][shared]=nape['positions'][i[shared]]
    def refine_edge(m,indices):
        p=m['positions'];extra=[];out=[];centres={}
        for f in m['faces']:
            for j,a in enumerate(f):
                b=f[(j+1)%3]
                if a not in indices or b not in indices:continue
                edge=tuple(sorted((a,b)))
                if edge not in centres:
                    centres[edge]=len(p)+len(extra)
                    extra.append((p[a]+p[b])*.5)
                mid=centres[edge]
                c=f[(j+2)%3]
                out.extend([(a,mid,c),(mid,b,c)])
                break
            else:out.append(f)
        m['positions']=np.vstack((p,extra))
        m['faces']=np.array(out)
        m['normals']=normals(m['positions'],m['faces'])
    refine_edge(upper,set(np.where(shared)[0]))
    refine_edge(nape,set(i[shared]))

def body_skin(part,upper,bones):
    # The original face opens along a curved edge under the jaw. Preserve the
    # exact mating vertices of its authored throat, including behind the ears.
    p=upper['positions']
    x,y,z=p.T
    mix=1-smooth(1.518,1.549,y)
    x*=1+.07*mix
    z-=(.006+.013*(1-smooth(.009,.060,z)))*mix
    head=smooth(1.515,1.551,y)
    w=np.zeros((len(p),len(bones)))
    w[:,list(bones).index('Head')]=head
    w[:,list(bones).index('Neck')]=1-head
    upper['weights']=w

    base=part['positions'].copy()
    x,y,z=base.T
    shoulder=smooth(1.449,1.503,y)*(1-smooth(.13,.171,np.abs(x)))
    x*=1-.255*shoulder
    z+=(.023-z)*.20*shoulder
    # Only narrow the portion inside the sleeves. The fitted bicep must
    # survive a forward reach without projecting through the armpit seam.
    a=abs(x);side=np.sign(x)
    u=np.clip(((a-.18959)*.1687-(y-1.40065)*.1928)/.06564,0,1)
    shrink=.18*smooth(.16,.212,a)*(1-smooth(.33,.65,u))
    x+=side*(.18959+.1687*u-a)*shrink
    y+=(1.40065-.1928*u-y)*shrink
    z+=(.013-z)*shrink
    q,w,tri=join_neck({**part,'positions':base},upper)
    x,y,z=q.T
    n=normals(q,tri)
    shadow=smooth(1.493,1.552,y)*(1-.26*smooth(1.56,1.597,y))
    wrap=.90+.10*smooth(-.58,.67,n[:,0]*.36+n[:,1]*.43+n[:,2]*.56)
    t=wrap*(1-.35*shadow)*(1-.1*smooth(.24,.35,np.abs(x))*smooth(1.12,1.313,y))
    return dict(name='BodySkin',positions=q,normals=n,faces=tri,weights=w,
                colors=np.column_stack([t,t**1.51,t**1.62]))

def replace_head(doc,dressed,bones,path):
    sample=Sample(path)
    for n in ('Skin','Hair','Iris','Brows','Eyelashes'):
        doc.texture_ids.pop(n,None)
    layers=[('Brows',0,0),('Mouth',1,4),('Iris',2,5),('Glint',3,6),('Sclera',4,7),
            ('Skin',5,8),('Eyelashes',7,13),('Ears',8,8),('Corner',9,14)]
    parts={}
    for name,n,tex in layers:
        layer=sample.part(name,0,[n])
        if name=='Ears':doc.texture_ids[name]=doc.texture_ids['Skin']
        else:sample.texture(doc,name,tex)
        parts[name]=layer
    parts['Cornea']=dome(parts['Iris'])
    parts['Nape']=sample.part('Nape',1,[3])
    parts['Nape'].pop('uv')
    upper=sample.part('Throat',1,[0])
    nape_seam(upper,parts['Nape'])
    parts['Hair']=brush(sample.crop(),3)
    sample.texture(doc,'Hair',20)
    x,y,z=parts['Skin']['positions'].T
    edge=smooth(.042,.077,abs(x))*(1-smooth(1.62,1.69,y))
    brow=smooth(1.642,1.724,y)
    cheek=np.exp(-((abs(x)-.042)/.022)**2-((y-1.609)/.016)**2)
    t=1-.22*brow-.108*edge
    parts['Skin']['colors']=np.column_stack([t,t**1.6-.069*cheek,t**1.44-.045*cheek])
    for name,part in parts.items():
        p=part['positions']
        weights=np.zeros((len(p),len(bones)))
        weights[:,list(bones).index('Head')]=1
        part['weights']=weights
    parts['BodySkin']=body_skin(dressed['Skin'],upper,bones)
    library=facepack(parts)
    closure={}
    for feature,rows in library.items():
        closure[feature]=[{k[6:]:row.pop(k) for k in list(row) if k.startswith('blink-')} if row else None for row in rows]
    doc.g['scenes'][0]['extras']={'direction':'afterlight-ink','sourceDigest':SOURCE,'features':library,'closure':closure}
    for n in ['Skin','Hair','Crown','Brows','Eyelashes','Iris','Cornea']:del dressed[n]
    dressed.update(parts)

def grooms(bones,path,out):
    sample=Sample(path)
    doc=Document({})
    sample.texture(doc,'Hair',20)
    scenes=[]
    for i,k in enumerate([0,1,2,4]):
        part=brush(sample.crop(),k)
        part['name']=['Fringe','Curtain','Lift','Crop'][i]
        part['positions']-=np.array(bones['Head']['point'])
        doc.texture_ids[part['name']]=doc.texture_ids['Hair']
        doc.part(part)
        scenes.append({'name':part['name']+'Contour','nodes':[i]})
        doc.g['materials'][-1].update(doubleSided=True)
    part=wave(sample,bones)
    doc.texture_ids['Wave']=doc.texture_ids['Hair']
    doc.part(part)
    scenes.append({'name':'WaveContour','nodes':[len(scenes)]})
    doc.g['materials'][-1].update(doubleSided=True)
    doc.g['scenes']=scenes
    doc.save(out)
