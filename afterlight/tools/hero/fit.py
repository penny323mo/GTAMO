"""Fit CC0 base geometry and garment anchors in model space, then convert to metres."""
from pathlib import Path
from collections import defaultdict
from dataclasses import dataclass
import json,gzip
import numpy as np

@dataclass
class Mesh:
    name: str
    xyz: np.ndarray
    tex: np.ndarray
    polys: list
    groups: dict
    weights: np.ndarray | None = None
    blink: np.ndarray | None = None

def obj(path,name):
    v=[];uv=[];faces=[];names=defaultdict(set);group=''
    for line in path.read_text(errors='strict').splitlines():
        if line.startswith('v '):v.append([float(n) for n in line.split()[1:4]])
        elif line.startswith('vt '):uv.append([float(n) for n in line.split()[1:3]])
        elif line.startswith('g '):group=line.strip()[2:].strip()
        elif line.startswith('f '):
            face=[tuple(int(i)-1 for i in p.split('/')[:2]) for p in line.split()[1:]]
            names[group].update(i[0] for i in face)
            if name!='Skin' or group=='body':faces.append(face)
    return Mesh(name,np.array(v),np.array(uv),faces,names)

def target(root,name):
    delta=np.zeros((19158,3))
    with gzip.open(root/'targets'/(name+'.target.gz'),'rt') as f:
        for row in f:
            if row.lstrip()[:1].isdigit():
                i,x,y,z=row.split()
                delta[int(i)]=[float(x),float(y),float(z)]
    return delta

def profile(directory):
    core=directory/'mpfb'
    base=obj(core/'3dobjs/base.obj','Skin')
    assert len(base.xyz)==19158
    morphs={
      'macrodetails/asian-male-young':1,
      'macrodetails/universal-male-young-maxmuscle-averageweight':.29,
      'macrodetails/universal-male-young-averagemuscle-minweight':.078,
      'head/head-oval':.058,'head/head-square':.162,'head/head-scale-horiz-decr':.045,
      'chin/chin-height-incr':.088,'chin/chin-width-incr':.161,'chin/chin-prominent-incr':.062,
      'nose/nose-point-width-decr':.103,'nose/nose-scale-depth-incr':.142,
      'nose/nose-nostrils-width-decr':.065,'mouth/mouth-angles-up':.127,
      'mouth/mouth-scale-horiz-incr':.115,'mouth/mouth-scale-vert-decr':.12,
      'mouth/mouth-lowerlip-height-decr':.128,'mouth/mouth-lowerlip-middle-up':.184,
      'mouth/mouth-upperlip-middle-down':.145,'mouth/mouth-lowerlip-volume-decr':.056,
      'mouth/mouth-laugh-lines-in':.091,
      'eyebrows/eyebrows-angle-down':.07,'eyebrows/eyebrows-trans-down':.034,
    }
    for side in ['l','r']:
        morphs.update({'cheek/'+side+'-cheek-bones-incr':.13,'cheek/'+side+'-cheek-volume-decr':.064,
                       'eyes/'+side+'-eye-height2-incr':.045,'eyes/'+side+'-eye-scale-incr':.057})
    for key,power in morphs.items():
        base.xyz+=power*target(core,key)
    base.blink=sum(target(core,'expression/units/asian/eye-'+side+'-closure') for side in ['left','right'])
    rig=json.loads((core/'rigs/standard/rig.mixamo.json').read_text())['bones']
    weightdata=json.loads((core/'rigs/standard/weights.mixamo.json').read_text())['weights']
    base.weights=np.zeros((len(base.xyz),len(rig)))
    bones={}
    for i,(name,bone) in enumerate(rig.items()):
        head=bone['head']
        ids=head['vertex_indices'] if head['strategy']=='MEAN' else sorted(base.groups[head['cube_name']])
        point=base.xyz[ids].mean(0)
        bones[name.split(':')[-1]]={'parent':bone['parent'].split(':')[-1] or None,'point':point}
        for idx,value in weightdata[name]:
            base.weights[idx,i]=value
    return base,bones

def garment(base,folder,name):
    spec,anchors={},[]
    parsing=False
    for line in next(folder.glob('*.mhclo')).read_text(encoding='utf-8-sig').splitlines():
        t=line.strip().split()
        if not t or t[0].startswith('#'):continue
        if t[0]=='delete_verts':break
        if t[0]=='verts':parsing=True;continue
        if parsing and t[0].isnumeric():
            if len(t)==1:t=[t[0]]*3+['1','0','0','0','0','0']
            assert len(t)==9,(name,t)
            anchors.append([float(i) for i in t])
        else:spec[t[0]]=t[1:]
    mesh=obj(folder/' '.join(spec['obj_file']),name)
    assert len(mesh.xyz)==len(anchors),(name,len(mesh.xyz),len(anchors))
    ratio=[]
    for axis,c in enumerate('xyz'):
        a,b,d=spec[c+'_scale']
        ratio.append(abs(base.xyz[int(a),axis]-base.xyz[int(b),axis])/float(d))
    table=np.array(anchors)
    ids=table[:,:3].astype(int)
    def bind(arr):return np.sum(arr[ids]*table[:,3:6,None],axis=1)
    mesh.xyz=bind(base.xyz)+table[:,6:9]*np.array(ratio)
    mesh.weights=bind(base.weights).clip(min=0)
    if name=='Eyelashes':mesh.blink=bind(base.blink)
    return mesh

def fitted(directory):
    base,bones=profile(directory)
    core=directory/'system'
    outfit=directory/'clothes'
    gear={'Iris':core/'eyes/high-poly','Brows':core/'eyebrows/eyebrow012','Eyelashes':core/'eyelashes/eyelashes01',
          'Hair':core/'hair/short01','Trainers':core/'clothes/shoes06',
          'Polo':outfit/'namuhekam_male_polo_shirt','Trousers':outfit/'cortu_cargo_pants'}
    meshes={name:garment(base,folder,name) for name,folder in gear.items()}
    # Use the sole and crown to set the height. Do not scale limb lengths independently.
    allparts={'Skin':base,**meshes}
    floor=meshes['Trainers'].xyz[:,1].min()
    pivot=np.array([0,floor,bones['Hips']['point'][2]])
    scale=1.79/(meshes['Hair'].xyz[:,1].max()-floor)
    for joint in bones.values():
        joint['point']=((joint['point']-pivot)*scale).round(7).tolist()
    for mesh in allparts.values():
        mesh.xyz=(mesh.xyz-pivot)*scale
        if mesh.blink is not None:mesh.blink*=scale
    return allparts,bones

if __name__=='__main__':
    root=Path.cwd()
    parts,bones=fitted(root)
    (root/'joints.json').write_text(json.dumps(bones,indent=2))
    for n in ['Head','Hips','LeftArm','LeftForeArm','LeftHand','LeftLeg','LeftUpLeg','LeftFoot','LeftToeBase','Neck']:
        print(n,bones[n]['point'])
    for name,m in parts.items():
        tri=np.array([[f[0][0],f[i][0],f[i+1][0]] for f in m.polys for i in range(1,len(f)-1)])
        print(name,m.xyz[tri].min((0,1)).round(3),m.xyz[tri].max((0,1)).round(3),len(m.xyz),len(tri),'missing',int((m.weights.sum(1)==0).sum()))
        if name in ['Polo','Trousers','Trainers','Skin']:
            nv=sorted(m.groups['body']) if name=='Skin' else range(len(m.xyz))
            np.savez(root/(name+'.npz'),positions=m.xyz[list(nv)],faces=tri,weights=m.weights[list(nv)])
