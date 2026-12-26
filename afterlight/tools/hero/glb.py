"""Emit a self-contained glTF 2 binary. Joint matrices are identity in bind orientation."""
import json,struct
import numpy as np
from shape import bind,normals,tangents

def padded(b,pad=b'\0'):return b+pad*((-len(b))%4)

class Document:
    def __init__(self,bones):
        self.b=bytearray()
        self.g=g={'asset':{'version':'2.0','generator':'Afterlight figure workshop','copyright':'Original work with CC0 sources in THIRD-PARTY.txt'},
            'scene':0,'scenes':[{'name':'Long','nodes':[]}],'nodes':[],'meshes':[],'materials':[],
            'images':[],'textures':[],'bufferViews':[],'accessors':[],'buffers':[]}
        order=list(bones)
        self.texture_ids={}
        self.order=order
        if not order:return
        inverse=[]
        for name,bone in bones.items():
            parent=bone['parent']
            p=np.array(bone['point'])
            local=p-(np.array(bones[parent]['point']) if parent else 0)
            obj={'name':name,'translation':local.tolist()}
            children=[i for i,other in enumerate(bones.values()) if other['parent']==name]
            if children:obj['children']=children
            g['nodes'].append(obj)
            m=np.eye(4);m[:3,3]=-p
            inverse.append(m.T.reshape(-1))
        g['skins']=[{'name':'LongSkeleton','joints':list(range(len(bones))),'skeleton':order.index('Hips'),
                     'inverseBindMatrices':self.access(np.array(inverse),'MAT4')}]
        g['scenes'][0]['nodes'].append(order.index('Hips'))

    def view(self,raw,target=None):
        v={'buffer':0,'byteOffset':len(self.b),'byteLength':len(raw)}
        if target:v['target']=target
        self.b+=padded(raw)
        self.g['bufferViews'].append(v)
        return len(self.g['bufferViews'])-1
    def access(self,a,kind,typ=5126,target=None,extent=False):
        a=np.array(a,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[typ])
        if not np.isfinite(a).all():raise ValueError('bad numeric component')
        row={'bufferView':self.view(a.tobytes(),target),'componentType':typ,'count':len(a),'type':kind}
        if extent:row.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        self.g['accessors'].append(row)
        return len(self.g['accessors'])-1
    def picture(self,name,path):
        img={'name':name,'mimeType':'image/png' if path.suffix=='.png' else 'image/jpeg','bufferView':self.view(path.read_bytes())}
        i=len(self.g['images']);self.g['images'].append(img)
        self.g['textures'].append({'source':i})
        self.texture_ids[name]=i
    def material(self,part):
        name=part['name']
        tint,rough=finishes.get(name,([1,1,1],part.get('roughness',.7)))
        pbr={'baseColorFactor':[float(t) for t in tint]+[1],'roughnessFactor':rough,'metallicFactor':part.get('metallic',0)}
        m={'name':name,'pbrMetallicRoughness':pbr}
        if name in self.texture_ids:pbr['baseColorTexture']={'index':self.texture_ids[name]}
        if name+'Detail' in self.texture_ids:m['normalTexture']={'index':self.texture_ids[name+'Detail'],'scale':.74}
        if name=='Hair':
            m.update(alphaMode='MASK',alphaCutoff=.35,doubleSided=True)
        if name=='Cornea':
            m['alphaMode']='BLEND'
            pbr['baseColorFactor'][3]=.028
        if name in ('Brows','Eyelashes','Glint','Corner'):
            m.update(alphaMode='BLEND',doubleSided=True)
            pbr['baseColorFactor'][3]=1
        if name=='Iris':m.update(alphaMode='MASK',alphaCutoff=.28,doubleSided=True)
        if name in ('Polo','Trousers'):m['doubleSided']=True
        self.g['materials'].append(m)
        return len(self.g['materials'])-1
    def part(self,part):
        g=self.g
        positions=np.asarray(part['positions'])
        faces=np.asarray(part['faces'])
        assert faces.min()>=0 and faces.max()<len(positions)
        normal=part.get('normals')
        if normal is None:normal=normals(positions,faces)
        attr={'POSITION':self.access(positions,'VEC3',target=34962,extent=True),
              'NORMAL':self.access(normal,'VEC3',target=34962)}
        if self.order:
            j,w=bind(part['weights'])
            assert w.shape[0]==len(positions)
            attr.update(JOINTS_0=self.access(j,'VEC4',5123,34962),WEIGHTS_0=self.access(w,'VEC4',target=34962))
        if 'uv' in part:attr['TEXCOORD_0']=self.access(part['uv'],'VEC2',target=34962)
        if part['name']+'Detail' in self.texture_ids:
            tangent=tangents(positions,faces,normal,part['uv'])
            attr['TANGENT']=self.access(tangent,'VEC4',target=34962)
        if 'colors' in part:attr['COLOR_0']=self.access(part['colors'],'VEC3',target=34962)
        prim={'attributes':attr,'indices':self.access(faces.reshape(-1),'SCALAR',5123 if len(positions)<65535 else 5125,34963),'material':self.material(part)}
        mesh={'name':part['name'],'primitives':[prim]}
        if 'blink' in part:
            prim['targets']=[{'POSITION':self.access(part['blink'],'VEC3',target=34962,extent=True),
                              'NORMAL':self.access(part['blink_normals'],'VEC3',target=34962)}]
            mesh['weights']=[0]
            mesh['extras']={'targetNames':['Blink']}
        g['scenes'][0]['nodes'].append(len(g['nodes']))
        node={'name':part['name'],'mesh':len(g['meshes'])}
        if self.order:node['skin']=0
        g['nodes'].append(node)
        g['meshes'].append(mesh)
    def save(self,path):
        self.g['buffers']=[{'byteLength':len(self.b)}]
        meta=padded(json.dumps(self.g,separators=(',',':')).encode(),b' ')
        path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(self.b),len(meta),b'JSON')+meta+struct.pack('<I4s',len(self.b),b'BIN\0')+self.b)

finishes={'Skin':([1,.945,.89],.61),'Iris':([.95,.935,.9],.49),'Cornea':([.013,.016,.021],.16),'Hair':([.92,.78,.66],.77),
          'Brows':([.30,.26,.235],.84),'Eyelashes':([.24,.21,.19],.64),'Polo':([.043,.249,.269],.83),
          'Trousers':([.69,.87,1],.77),'Trainers':([.62,.56,.39],.78)}
