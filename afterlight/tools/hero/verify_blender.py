"""Validate the shipped glTF with Blender independently of the browser loader."""
import bpy,sys,json,math
from pathlib import Path
source=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(source),import_pack_images=True,disable_bone_shape=True)=={'FINISHED'}
objs=list(bpy.context.scene.objects)
rigs=[o for o in objs if o.type=='ARMATURE']
meshes=[o for o in objs if o.type=='MESH']
assert len(rigs)==1 and len(rigs[0].data.bones)>=52
points=[o.matrix_world@v.co for o in meshes for v in o.data.vertices]
assert all(math.isfinite(n) for v in points for n in v)
height=max(v.z for v in points)-min(v.z for v in points)
assert 1.74<=height<=1.84
assert all(any(m.type=='ARMATURE' for m in o.modifiers) for o in meshes)
report={'blender':bpy.app.version_string,'bones':len(rigs[0].data.bones),'height':height,
 'images':[im.name for im in bpy.data.images if im.packed_file],
 'materials':[m.name for m in bpy.data.materials],
 'parts':{o.name:sum(len(f.vertices)-2 for f in o.data.polygons) for o in meshes}}
(out/'blender-report.json').write_text(json.dumps(report,indent=2)+'\n')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'long.blend'),compress=True)
print(json.dumps(report)[:575])
