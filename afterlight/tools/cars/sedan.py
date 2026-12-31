"""Prepare the aiSim Archer sedan (ASAM OpenMATERIAL 3D examples, MPL-2.0) for the street.
Blender -b --python tools/cars/sedan.py -- aisim_archer.gltf public/assets/sedan.bin
Three levels of detail. Axes of the game: x left of the driver, y up, z forward, metres."""
import bpy,sys,json,struct,re
src,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
SC=.928;DZ=.06
def place(p):return (p.y*SC,p.z*.9425-.02,p.x*SC+DZ)
kinds=['paint','trim','chrome','rubber','cabin','glass','cover','front','rear','amber','reflector']
def kind(name,mat):
    if mat=='CarPaint':return 'paint'
    if mat=='Glass':return 'cover' if name=='Light_Covers' else 'glass'
    if mat=='Rubber':return 'rubber'
    if mat in('Chrome','Metal','Mirror'):return 'chrome'
    if mat=='ReflectiveChrome':return 'reflector'
    if 'Indicator' in name:return 'amber'
    if re.search('Brake|Tail',name):return 'rear'
    if name.startswith('Light_Fog'):return 'rear'
    if name.startswith('Light_') and 'Case' not in name:return 'front'
    if re.search('Interior|Seat|Steering|Rearview',name):return 'cabin'
    return 'trim'
# Share of the original triangles kept, near, far and distant. None drops the part.
rules=[('^Steering',None,None,None),('^Brake_',None,None,None),('Rearview',.12,None,None),('^Interior',.05,.022,.004),('^Seat',.24,None,None),
 ('^Tire',.2,.09,.05),('^Rim',.32,.09,.02),('^Body',.27,.07,.021),('^Windows',.3,.1,.05),('Light_Covers',.2,None,None),('Reflector',.3,None,None),('Lens',.22,.1,.03),
 ('Mirror_Side',.2,.06,.02),('Door_Window',1,1,1),('^Door_Front',.3,.09,.03),('^Door_Rim',.35,.12,None),('^Door',1,.4,.05),('.',.4,.1,.05)]
def share_of(name,level):return next(x[1:] for x in rules if re.search(x[0],name))[level] or 0
parts=[]
for o in [o for o in bpy.data.objects if o.type=='MESH']:
    name=o.name
    if re.match('(Tire|Rim)_',name) and not name.endswith('_0_1'):continue
    shares=next(x[1:] for x in rules if re.search(x[0],name))
    for level,share in enumerate(shares):
        if share is None:continue
        d=o.copy();d.data=o.data.copy();bpy.context.collection.objects.link(d)
        bpy.context.view_layer.objects.active=d
        w=d.modifiers.new('w','WELD');w.merge_threshold=.0004
        if share<1:
            m=d.modifiers.new('d','DECIMATE');m.ratio=share;m.use_collapse_triangulate=True
            t=d.modifiers.new('n','DATA_TRANSFER');t.object=o;t.use_loop_data=True;t.data_types_loops={'CUSTOM_NORMAL'};t.loop_mapping='POLYINTERP_NEAREST'
        parts.append((level,name,d))
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
levels=[]
for level in(0,1,2):
    groups={}
    for l,name,d in parts:
        if l!=level:continue
        e=d.evaluated_get(dg);m=e.to_mesh();m.calc_loop_triangles();M=d.matrix_world;N=M.to_3x3().inverted().transposed();cn=m.corner_normals
        wheel=bool(re.match('(Tire|Rim)_',name));door=bool(re.search('(Right|Left)_0$|Mount_R$',name)) and bool(re.match('Door|Mirror_Side',name));side='doorl' if 'Left' in name else 'door'
        # Reduced panels keep most corners on their rolled edges. Taking the edge's normal there bends the
        # reflection right across the door, so on paint the large faces around a corner decide.
        near={}
        if share_of(name,level)<1:
            for t in m.loop_triangles:
                if m.materials and m.materials[t.material_index].name=='CarPaint':
                    f=(N@t.normal).normalized()
                    for vi in t.vertices:near.setdefault(tuple(round(v*2e4) for v in m.vertices[vi].co),[]).append((f,t.area))
        for t in m.loop_triangles:
            k=kind(name,m.materials[t.material_index].name if m.materials else '')
            g=groups.setdefault(('wheel' if wheel else side if door else 'body')+':'+k,({},[],[]))
            for li,vi in zip(t.loops,t.vertices):
                p=place(M@m.vertices[vi].co);n=(N@cn[li].vector).normalized();around=near.get(tuple(round(v*2e4) for v in m.vertices[vi].co)) if k=='paint' else None
                if around:
                    f=(N@t.normal).normalized();n=sum(((g*a) for g,a in around if g.dot(f)>.8),f*1e-9).normalized()
                n=(n.y,n.z,n.x)
                if k=='paint':
                    # The donor's flanks are pressed so deep that a door mirrors the street as a row of dents.
                    # Its shape stays; what the light sees there is a calmer curve.
                    w=max(0,min(1,(abs(n[0])-.62)/.24));w=w*w*(3-2*w);n=(n[0],n[1]*(1-.5*w),n[2]*(1-.72*w))
                if wheel:
                    c=place(__import__('mathutils').Vector((1.39,.82,.38)));p=tuple(a-b for a,b in zip(p,c));p=(p[0],p[1]*SC/.9425,p[2])
                key=tuple(round(v*8000) for v in p)+tuple(round(v*3) for v in n)
                ids,vs,ix=g
                if key not in ids:ids[key]=len(vs);vs.append((p,[0,0,0]))
                # Shared corners take the mean of their normals, or a glossy panel shows every facet.
                for a in range(3):vs[ids[key]][1][a]+=n[a]
                ix.append(ids[key])
    levels.append(groups)
head=[];blob=bytearray()
for groups in levels:
    row={}
    for key,(ids,vs,ix) in sorted(groups.items()):
        assert len(vs)<65536
        at=len(blob)
        for p,n in vs:blob+=struct.pack('<3h',*[max(-32767,min(32767,round(v*8000))) for v in p])
        for p,n in vs:
            q=sum(v*v for v in n)**.5 or 1;blob+=struct.pack('<3b',*[round(max(-1,min(1,v/q))*127) for v in n])
        if len(blob)%2:blob+=b'\0'
        ia=len(blob);blob+=struct.pack(f'<{len(ix)}H',*ix)
        row[key]=[at,len(vs),ia,len(ix)]
    head.append(row)
    print('LEVEL',sum(r[3] for r in row.values())//3+3*sum(r[3] for k,r in row.items() if k.startswith('wheel'))//3,{k:r[3]//3 for k,r in row.items()})
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
open(out,'wb').write(struct.pack('<I',len(h))+h+blob);print('LEVEL bytes',len(h)+len(blob))
