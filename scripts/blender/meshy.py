"""Prepara un modello fatto con Meshy (una sola mesh, senza scheletro né colori) per il gioco.

Uso (Blender headless):
  python scripts/blender/meshy.py <input.glb> <corporatura> <id> <altezza_mm>

Passi:
1. alleggerisce la mesh (i modelli Meshy hanno centinaia di migliaia di triangoli: troppo per un telefono);
2. la scala all'altezza del lottatore, piedi a terra, centrata;
3. la colora (colori per vertice, regole per zone: corpo, pancia, cresta e spine, punta della coda, artigli);
4. la divide in un pezzo per osso della corporatura, chiamato come l'osso, origine sul giunto
   (come i lottatori fatti in Blender: il gioco li muove con le stesse animazioni).
"""
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fighters import E, J, OUT_DIR, load_rig  # noqa: E402

TARGET_TRIS = 24000


def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


BODY = srgb(0xd8452a)
BELLY = srgb(0xffd08a)
SPIKE = srgb(0xffb020)
FLAME = srgb(0xffe04a)
CLAW = srgb(0x5a2a1e)
DARK = srgb(0x8f2a1a)


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (p - (a + ab * t)).length


def main():
    src, rig, fid, height_mm = sys.argv[-4], sys.argv[-3], sys.argv[-2], float(sys.argv[-1])
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=src)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    me = bpy.context.view_layer.objects.active
    for o in list(bpy.data.objects):
        if o != me:
            bpy.data.objects.remove(o)
    me.parent = None
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # 1. Alleggerire.
    tris = sum(len(p.vertices) - 2 for p in me.data.polygons)
    if tris > TARGET_TRIS:
        dec = me.modifiers.new("dec", "DECIMATE")
        dec.ratio = TARGET_TRIS / tris
        bpy.ops.object.modifier_apply(modifier="dec")
    print(f"triangoli: {tris} -> {sum(len(p.vertices) - 2 for p in me.data.polygons)}")

    # 2. Scala e posizione: altezza voluta, piedi a z=0, centro su x; in profondità centrato su testa e busto.
    vs = [me.matrix_world @ v.co for v in me.data.vertices]
    zmin = min(v.z for v in vs)
    zmax = max(v.z for v in vs)
    s = (height_mm / 1000) / (zmax - zmin)
    upper = [v for v in vs if v.z > zmin + (zmax - zmin) * 0.45]
    cx = (min(v.x for v in vs) + max(v.x for v in vs)) / 2
    cy = sum(v.y for v in upper) / len(upper)
    for v in me.data.vertices:
        v.co = Vector(((v.co.x - cx) * s, (v.co.y - cy) * s, (v.co.z - zmin) * s))
    me.data.update()
    H = height_mm / 1000

    # 3. Colori per vertice.
    bm = bmesh.new()
    bm.from_mesh(me.data)
    bm.normal_update()
    layer = bm.loops.layers.color.new("Col")
    tail_y = max(v.co.y for v in bm.verts)
    for f in bm.faces:
        for loop in f.loops:
            v = loop.vert
            p, n = v.co, v.normal
            h = p.z / H
            c = BODY
            if h < 0.035:
                c = CLAW  # sotto i piedi e artigli
            elif p.y > 0.08 and abs(p.x) < 0.09 and n.y > 0.15:
                c = SPIKE  # spine sulla schiena (il dietro è +y in Blender)
            elif h > 0.9 and abs(p.x) < 0.08:
                c = SPIKE  # cresta in testa
            if p.y > tail_y - 0.18 * H:
                c = FLAME  # punta della coda
            elif n.y < -0.45 and 0.2 < h < 0.6 and abs(p.x) < 0.17 * H:
                c = BELLY  # pancia
            # un po' di ombreggiatura: più scuro in basso e sui fianchi
            k = 0.75 + 0.25 * min(1.0, h * 1.6)
            if c is BODY and n.z < -0.5:
                c = DARK
            loop[layer] = (c[0] * k, c[1] * k, c[2] * k, 1.0)
    bm.to_mesh(me.data)
    bm.free()

    m = bpy.data.materials.new(f"{fid}_skin")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    attr = nt.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.55
    me.data.materials.clear()
    me.data.materials.append(m)

    # 4. Un pezzo per osso: ogni faccia va all'osso più vicino (segmento giunto -> fine, pesato col raggio).
    load_rig(rig)
    from fighters import REST
    bones = list(REST.keys())
    segs = {b: (Vector(J(b)), Vector(E(b)), REST[b]["radius"] / 1000) for b in bones}
    bm = bmesh.new()
    bm.from_mesh(me.data)
    owner = {}
    for f in bm.faces:
        c = f.calc_center_median()
        best, bd = None, 1e9
        for b, (a, e, r) in segs.items():
            d = seg_dist(c, a, e) - r * 0.6
            if d < bd:
                best, bd = b, d
        owner[f.index] = best
    bm.free()

    pieces = []
    for b in bones:
        idx = [i for i, ob in owner.items() if ob == b]
        if idx:
            dup = me.copy()
            dup.data = me.data.copy()
            bpy.context.collection.objects.link(dup)
            bm = bmesh.new()
            bm.from_mesh(dup.data)
            keep = set(idx)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context="FACES")
            bm.to_mesh(dup.data)
            bm.free()
            dup.name = b
            dup.data.name = b
        else:
            dup = bpy.data.objects.new(b, None)  # osso senza geometria: un nodo vuoto
            bpy.context.collection.objects.link(dup)
        # origine sul giunto
        j = Vector(J(b))
        if dup.type == "MESH":
            for v in dup.data.vertices:
                v.co -= j
        dup.location = j
        pieces.append(dup)
    bpy.data.objects.remove(me)
    print("pezzi:", {p.name: (len(p.data.polygons) if p.type == "MESH" else 0) for p in pieces})

    out = os.path.join(OUT_DIR, f"{fid}.glb")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=False, export_apply=True, export_yup=True)
    print("esportato:", out, os.path.getsize(out) // 1024, "KB")


if __name__ == "__main__":
    main()
