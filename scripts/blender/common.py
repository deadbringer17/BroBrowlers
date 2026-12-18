"""Funzioni comuni agli script Blender (eseguiti headless con il modulo `bpy`).

Convenzione: Blender ha Z in alto. L'esportatore glTF converte in Y in alto:
X Blender -> x del gioco, Z Blender -> y del gioco, -Y Blender -> z del gioco (verso la camera).
Quindi "davanti" (verso chi guarda) è -Y, lo "sfondo" è +Y.
"""
import math
import random

import bpy
import bmesh


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


_materials = {}


def mat(name, color, rough=0.8, metal=0.0, emit=None, emit_strength=2.0, alpha=1.0):
    """Materiale Principled semplice (esportato in glTF come PBR)."""
    if name in _materials:
        return _materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    r, g, b = [((c >> s) & 255) / 255 for c, s in ((color, 16), (color, 8), (color, 0))]
    # i colori esadecimali sono sRGB: Blender lavora in lineare
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in (r, g, b)]
    bsdf.inputs["Base Color"].default_value = (*lin, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit is not None:
        er, eg, eb = [((emit >> s) & 255) / 255 for s in (16, 8, 0)]
        elin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in (er, eg, eb)]
        bsdf.inputs["Emission Color"].default_value = (*elin, 1)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
    _materials[name] = m
    return m


def _finish(obj, name, material, smooth, bevel=0.0, segments=2):
    obj.name = name
    obj.data.name = name
    if material is not None:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    if bevel > 0:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    return obj


def box(name, loc, size, material, bevel=0.0, rot=(0, 0, 0), smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, name, material, smooth, bevel)


def sphere(name, loc, radius, material, scale=(1, 1, 1), segments=16, rings=10, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, name, material, smooth)


def ico(name, loc, radius, material, subdiv=1, scale=(1, 1, 1), smooth=False, jitter=0.0, seed=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if jitter:
        rnd = random.Random(seed)
        for v in o.data.vertices:
            v.co.x += rnd.uniform(-jitter, jitter)
            v.co.y += rnd.uniform(-jitter, jitter)
            v.co.z += rnd.uniform(-jitter, jitter)
    return _finish(o, name, material, smooth)


def cyl(name, loc, radius, depth, material, verts=16, rot=(0, 0, 0), smooth=True, radius2=None, bevel=0.0):
    if radius2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius, radius2=radius2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, name, material, smooth, bevel)


def cone(name, loc, r1, r2, depth, material, verts=8, rot=(0, 0, 0), smooth=False):
    return cyl(name, loc, r1, depth, material, verts=verts, rot=rot, smooth=smooth, radius2=r2)


def torus(name, loc, major, minor, material, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=24, minor_segments=8, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, name, material, True)


def join(objs, name):
    """Unisce più oggetti in uno (con tutti i loro materiali)."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    o.data.name = name
    return o


def set_origin(obj, point):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.context.scene.cursor.location = point
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")


def export_glb(path):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=False,
        export_apply=True,
        export_yup=True,
        export_lights=False,
        export_cameras=False,
    )


def deg(x):
    return math.radians(x)


def ellipsoid(name, a, b, rw, rh, material, segments=16, rings=10, extend=0.0):
    """Ellissoide lungo il segmento a→b (raggi rw in larghezza, rh in altezza), allungato di `extend` per lato."""
    from mathutils import Vector
    va, vb = Vector(a), Vector(b)
    d = vb - va
    length = d.length + 2 * extend
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1, location=(va + vb) / 2)
    o = bpy.context.active_object
    o.rotation_mode = "QUATERNION"
    o.scale = (rw, rh, length / 2)
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, name, material, True)


def cone_along(name, base, tip, radius, material, verts=8):
    """Cono con la base in `base` e la punta in `tip` (spine, denti, artigli, orecchie)."""
    from mathutils import Vector
    vb, vt = Vector(base), Vector(tip)
    d = vt - vb
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius, radius2=0, depth=d.length, location=(vb + vt) / 2)
    o = bpy.context.active_object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, name, material, False)
