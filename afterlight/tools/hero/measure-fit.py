"""Look for actual triangle contact in the dressed, posed game asset."""
import sys,json,bpy,numpy as np,hashlib,struct
from pathlib import Path
from mathutils.bvhtree import BVHTree
raw=Path(sys.argv[1]).read_bytes()
end=20+struct.unpack_from('<I',raw,12)[0]
manifest=json.loads(raw[20:end])
def get(index):
    a=manifest['accessors'][index]
    view=manifest['bufferViews'][a['bufferView']]
    n={'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
    return np.frombuffer(raw,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],n*a['count'],
                         end+8+view.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
data=json.loads(Path(sys.argv[2]).read_text())
assert data['fileHash']==hashlib.sha256(raw).hexdigest()
class Layer:
    def __init__(self,name):
        self.p=next(m for m in manifest['meshes'] if m['name']==name)['primitives'][0]
        get_attr=lambda k:get(self.p['attributes'][k])
        self.points=get_attr('POSITION')
        self.faces=get(self.p['indices']).reshape(-1,3)
        self.joints=get_attr('JOINTS_0')
        self.weights=get_attr('WEIGHTS_0')
        self.vertices=np.column_stack([self.points,np.ones(len(self.points))])
    def pose(self,frame):
        m=np.einsum('ijkm,ij->ikm',frame[self.joints],self.weights)
        return np.einsum('ijk,ik->ij',m,self.vertices)[:,:3]
def tree(x,f):
    return BVHTree.FromPolygons(x.tolist(),f.tolist(),all_triangles=True)
def measure(data):
    polo=Layer('Polo'); leg=Layer('Trousers')
    hem=polo.faces[polo.points[polo.faces,1].min(1)<1.13]
    waist=leg.faces[leg.points[leg.faces,1].max(1)>.655]
    findings=[]
    for pose in data['poses']:
        frame=np.array(pose['matrices']).reshape(-1,4,4).transpose(0,2,1)
        a=polo.pose(frame);b=leg.pose(frame)
        hits=tree(a,hem).overlap(tree(b,waist))
        row=dict(action=pose['action'],phase=pose['phase'],hits=len(hits))
        if hits:
            h=hem[np.unique(np.array(hits)[:,0])]
            r=polo.points[h].mean(1)
            row.update(min=r.min(0).round(4).tolist(),max=r.max(0).round(4).tolist())
        findings.append(row)
    return findings
rows=measure(data)
for action in ('idle','walk','run','jump','vault'):
    samples=[r for r in rows if r['action']==action]
    print(action,'poses with intersections',sum(1 for r in samples if r['hits']),'/',len(samples),'peak',max(samples,key=lambda r:r['hits']))
Path(sys.argv[3]).write_text(json.dumps({'sha256':data['fileHash'],'samples':rows},indent=2)+'\n')
if any(r['hits'] for r in rows):sys.exit(1)
