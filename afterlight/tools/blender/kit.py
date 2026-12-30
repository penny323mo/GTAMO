"""Shared helpers for landmark models: metre frames, textured sheets, lettering, GLB export.

Run with Blender in background mode. Game space is x east, y up, z south.
Blender space is (x, -z, y), which the glTF exporter turns back into game space.
"""
import math, os
import bpy, numpy as np

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

class Frame:
    """Building frame. u runs along the main front, w away from it, d = outward offset."""
    def __init__(s, o, eu, ew, origin):
        s.o, s.eu, s.ew, s.origin = o, eu, ew, origin
    def p(s, u, y, w):
        x = s.o[0] + u*s.eu[0] + w*s.ew[0] - s.origin[0]
        z = s.o[1] + u*s.eu[1] + w*s.ew[1] - s.origin[1]
        return (x, -z, y)

class Sheet:
    """Quads that share one material. Vertices carry a tint and metre-based UVs."""
    def __init__(s, name, mat, tile=(1, 1)):
        s.name, s.mat, s.tile = name, mat, tile
        s.v, s.f, s.uv, s.c = [], [], [], []
    def quad(s, pts, uvs=None, tint=(1, 1, 1)):
        i = len(s.v)
        s.v += pts
        s.f.append(tuple(range(i, i+len(pts))))
        s.uv += [(a/s.tile[0], b/s.tile[1]) for a, b in (uvs or [(0, 0)]*len(pts))]
        t = tint if isinstance(tint[0], (tuple, list)) else [tint]*len(pts)
        s.c += [(*k, 1) for k in t]
    def build(s):
        if not s.f: return None
        m = bpy.data.meshes.new(s.name)
        m.from_pydata(s.v, [], s.f)
        layer = m.uv_layers.new(name='UVMap')
        col = m.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        for poly in m.polygons:
            for li in poly.loop_indices:
                vi = m.loops[li].vertex_index
                layer.data[li].uv = s.uv[vi]
                col.data[li].color = s.c[vi]
        m.materials.append(s.mat)
        o = bpy.data.objects.new(s.name, m)
        bpy.context.collection.objects.link(o)
        return o

def image(name, rgb, path, srgb=True):
    """rgb: float array h×w×3, first row at the top."""
    h, w = rgb.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False)
    if not srgb: im.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(rgb[::-1], 0, 1)
    im.pixels.foreach_set(px.ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save()
    return bpy.data.images.load(path)

def material(name, color=(1, 1, 1), metal=0., rough=.6, tex=None, glow=None, emit=None, strength=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if glow:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = glow
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = strength
    elif emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    m.use_backface_culling = True
    return m

def lettering(name, text, font, height, depth, mat, place, res=1):
    """Extruded lettering. place(x, y, d) maps sign metres to Blender space."""
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = text; cu.font = bpy.data.fonts.load(font)
    cu.size = 1; cu.extrude = .5; cu.resolution_u = res; cu.align_x = 'CENTER'
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    ys = [v.co.y for v in me.vertices]; lo, k = min(ys), height/(max(ys)-min(ys))
    for v in me.vertices: v.co = place(v.co.x*k, (v.co.y-lo)*k, (v.co.z+.5)*depth)
    me.materials.clear(); me.materials.append(mat)
    layer = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    for c in col.data: c.color = (1, 1, 1, 1)
    out = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(out)
    return out

def join(objs, name):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = name; objs[0].data.name = name
    return objs[0]

def export(path, quality=82):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='WEBP',
        export_image_quality=quality, export_yup=True, export_apply=True, export_animations=False,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_extras=False)
