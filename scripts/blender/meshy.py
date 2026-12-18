"""Prepara un modello fatto con Meshy (una sola mesh, senza scheletro né colori) per il gioco.

Uso (Blender headless):
  python scripts/blender/meshy.py <input.glb> <corporatura> <id> <altezza_mm>

Passi:
1. alleggerisce la mesh (i modelli Meshy hanno centinaia di migliaia di triangoli: troppo per un telefono);
2. la scala all'altezza del lottatore, piedi a terra, centrata;
3. la colora (colori per vertice, regole per zone: corpo, pancia, cresta e spine, punta della coda, artigli);
4. lega la pelle alle ossa della corporatura con al massimo quattro influenze per vertice.
Poi comprimere: `npm run models:compress` (meshopt, circa 4 volte più piccolo; il gioco lo decodifica da solo).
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

# Abbastanza triangoli da restare fedeli alla forma di Meshy (a distanza di gioco non si vede differenza),
# pochi abbastanza per un telefono. Il file poi si comprime con meshopt (scripts/optimize-model.ts).
TARGET_TRIS = 45000


def srgb(h):
    # Il livello colore di bmesh è a byte e già in sRGB: l'esportatore glTF lo porta in lineare.
    # (Linearizzarlo qui lo scuriva e lo rendeva più rosso due volte.)
    return [((h >> s) & 255) / 255 for s in (16, 8, 0)]


# palette presa dalla tavola di riferimento di Salvatore (assets/meshy/emberback-riferimento.png)
BODY = srgb(0xd0623a)      # terracotta
BODY_TOP = srgb(0xb54e30)  # più scuro su schiena e testa
BELLY = srgb(0xecc394)     # pancia, gola e mento color sabbia
SPIKE = srgb(0x4d3d39)     # spine e cresta: roccia scura
SPIKE_TIP = srgb(0x5e4b45)
LAVA = srgb(0xff7a1a)      # crepe incandescenti nelle spine
FLAME = srgb(0xffa63a)     # fiamma della coda
FLAME_BASE = srgb(0xf06a1c)
CLAW = srgb(0x3f3330)      # artigli scuri
SOLE = srgb(0x9a4228)
EYE = srgb(0xffa52a)       # iride ambra
PUPIL = srgb(0x1a0f0a)


def mixc(a, b, t):
    t = max(0.0, min(1.0, t))
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def paint(me, H):
    """Colori per vertice a zone. Il davanti del lottatore è -y in Blender, il dietro +y."""
    bm = bmesh.new()
    bm.from_mesh(me.data)
    bm.normal_update()
    bm.verts.ensure_lookup_table()
    verts = bm.verts
    ymin = min(v.co.y for v in verts)  # punto più avanti (muso)
    ymax = max(v.co.y for v in verts)  # punto più indietro (punta della coda)

    # cavità: quanto i vicini stanno "sopra" la normale (pieghe, bocca, solchi delle scaglie)
    cav = {}
    for v in verts:
        acc, n = 0.0, 0
        for e in v.link_edges:
            d = e.other_vert(v).co - v.co
            if d.length > 1e-9:
                acc += v.normal.dot(d.normalized())
                n += 1
        cav[v.index] = acc / n if n else 0.0

    # occhi (fessure sotto le sopracciglia) e narici: posizioni misurate sul modello di Meshy
    nose_z, nose_x = 0.68 * H, 0.04 * H
    # punta dei piedi (artigli) e punta delle mani: le parti più avanti / più in basso
    foot_front = min((v.co.y for v in verts if v.co.z < 0.07 * H), default=ymin)
    arm = [v for v in verts if 0.3 * H < v.co.z < 0.62 * H]
    xmax = max((abs(v.co.x) for v in arm), default=H)
    hand_x = 0.8 * xmax
    hand_low = {sd: min((v.co.z for v in arm if v.co.x * sd > hand_x), default=0.0) for sd in (-1, 1)}

    colors = {}
    keep = set()  # vertici da non sfumare (occhi)
    for v in verts:
        p, n = v.co, v.normal
        h = p.z / H
        back = (p.y - ymin) / (ymax - ymin)  # 0 davanti, 1 punta della coda
        fixed_glow = False
        c = mixc(BODY, BODY_TOP, 0.6 * max(0.0, n.z) + 0.5 * max(0.0, n.y))
        # pancia e gola: davanti, al centro
        if 0.17 < h < 0.64 and p.y < -0.035 * H and abs(p.x) < H * (0.105 - 0.05 * h):
            c = BELLY
        # spine sulla schiena e cresta: in mezzo, sporgenti all'indietro o in alto
        spine_line = abs(p.x) < 0.07 * H
        if spine_line and ((p.y > 0.06 * H and n.y > 0.1 and h > 0.25) or (h > 0.88)):
            c = mixc(SPIKE, SPIKE_TIP, (h - 0.3) * 1.4 if h > 0.88 else 0.3)
            if cav[v.index] > 0.04:  # solchi tra le scaglie: lava che brilla
                c = LAVA
                fixed_glow = True
        # coda: fiamma verso la punta
        if back > 0.77 and h < 0.56:
            c = mixc(FLAME_BASE, FLAME, (h - .32) / .16)
        # artigli: in fondo davanti ai piedi, e punte delle mani
        if h < 0.07 and p.y < foot_front + 0.048 * H and n.y < 0.3:
            c = CLAW
        elif h < 0.015:
            c = SOLE
        side = 1 if p.x > 0 else -1
        if abs(p.x) > hand_x and hand_low[side] <= p.z < hand_low[side] + 0.045 * H:
            c = CLAW
        # narici scure
        for side in (-1, 1):
            r = ((p.x - side * nose_x) / (0.03 * H)) ** 2 + ((p.z - nose_z) / (0.025 * H)) ** 2
            if r < 1 and p.y < ymin + .04 * H:
                c = mixc(SOLE, c, r)
        fixed = False
        # Proiezione obliqua sulle orbite, visibile anche di profilo.
        u = (abs(p.x) + p.y) / (1.414 * H) + .023
        z = h - .775 - .42 * u
        if p.y < -.09 * H and abs(p.x) > .066 * H:
            r = (u / .049)**2 + (z / .031)**2
            if r < 1.25:
                c = PUPIL
                if r < .88 and abs(u + .007) > .009:
                    c = mixc(EYE, srgb(0xffdf63), .5 - z * 16)
                if (u + .019)**2 + (z - .011)**2 < .000055:
                    c = [1, 1, .9]
                fixed = True
        # ombre nelle pieghe, luce leggera sui bordi
        k = 1.0 - max(0.0, cav[v.index]) * 2.2 + max(0.0, -cav[v.index]) * 0.4
        k = max(0.35, min(1.15, k))
        if fixed_glow or fixed:
            k = 1.0  # la lava non va in ombra
        colors[v.index] = [x * k for x in c]
        if fixed:
            keep.add(v.index)

    # due passate di sfumatura: bordi tra le zone morbidi invece che seghettati
    for _ in range(2):
        nxt = {}
        for v in verts:
            if v.index in keep:
                nxt[v.index] = colors[v.index]
                continue
            acc = list(colors[v.index])
            for e in v.link_edges:
                o = colors[e.other_vert(v).index]
                acc = [acc[i] + o[i] for i in range(3)]
            m = len(v.link_edges) + 1
            nxt[v.index] = [x / m for x in acc]
        colors = nxt

    layer = bm.loops.layers.color.new("Col")
    for f in bm.faces:
        for loop in f.loops:
            c = colors[loop.vert.index]
            loop[layer] = (c[0], c[1], c[2], 1.0)
    bm.to_mesh(me.data)
    bm.free()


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
        dec.use_symmetry = True
        dec.symmetry_axis = "X"
        bpy.ops.object.modifier_apply(modifier="dec")
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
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

    # 3. Colori per vertice, dipinti per zone + ombre nelle pieghe (cavità).
    paint(me, H)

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

    # 4. Pelle unica con pesi sulle ossa (non più un pezzo rigido per osso: ai giunti si aprivano buchi).
    #    Ogni vertice segue fino a 4 ossa vicine, con pesi che sfumano secondo la distanza dal segmento
    #    giunto -> fine osso (meno il raggio). Il gioco ricollega le ossa per nome (mannequin.ts).
    load_rig(rig)
    from fighters import REST
    bones = list(REST.keys())
    segs = {b: (Vector(J(b)), Vector(E(b)), REST[b]["radius"] / 1000) for b in bones}

    arm_data = bpy.data.armatures.new(f"{fid}_rig")
    arm = bpy.data.objects.new(f"{fid}_rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for b in bones:
        eb = arm_data.edit_bones.new(b)
        a, e, _ = segs[b]
        if parent := REST[b].get("parent"):
            eb.parent = arm_data.edit_bones[parent]
        eb.head = a
        eb.tail = e if (e - a).length > 1e-4 else a + Vector((0, 0, 0.02))
    bpy.ops.object.mode_set(mode="OBJECT")
    arm.show_in_front = True
    arm_data.display_type = "STICK"

    groups = {b: me.vertex_groups.new(name=b) for b in bones}
    weights = []
    sigma = 0.025 * H
    for v in me.data.vertices:
        x, y, z = v.co / H
        candidates = bones
        if rig == "chibi":
            # Evita che le dita trascinino la pancia o che la coda segua i talloni.
            side = "L" if x > 0 else "R"
            candidates = ["hips", "spine", "chest", "head"]
            if y > .38:
                candidates = ["tail2"]
            elif z > .59:
                candidates = ["head"]
            elif y > .24:
                candidates = ["tail1", "tail2"]
            elif z < .26 and abs(x) > .065:
                candidates = [b + side for b in ("thigh", "shin", "foot")]
                if z > .17:
                    candidates.append("hips")
            elif abs(x) > .12 and .26 <= z < .54:
                candidates += [b + side for b in ("upperArm", "foreArm", "hand")]
            elif y > .08 and z < .35:
                candidates += ["tail1", "tail2"]
        d = sorted((seg_dist(v.co, a, e) - r * .6, b)
                   for b in candidates for a, e, r in [segs[b]])[:4]
        w = [(math.exp(-(di - d[0][0]) / sigma), b) for di, b in d]
        tot = sum(x for x, _ in w if x > .02)
        weights.append({b: x / tot for x, b in w if x > .02})

    # Sfumatura lungo la superficie, senza saltare tra parti vicine ma separate.
    neighbors = [[] for _ in weights]
    for edge in me.data.edges:
        i, j = edge.vertices
        neighbors[i].append(j)
        neighbors[j].append(i)
    for _ in range(5):
        smooth = []
        for i, adj in enumerate(neighbors):
            acc = dict(weights[i])
            for j in adj:
                for b, w in weights[j].items():
                    acc[b] = acc.get(b, 0) + w / len(adj)
            best = sorted(acc.items(), key=lambda pair: -pair[1])[:4]
            total = sum(w for _, w in best)
            smooth.append({b: w / total for b, w in best})
        weights = smooth
    for i, influences in enumerate(weights):
        for b, w in influences.items():
            groups[b].add([i], w, "REPLACE")
    me.parent = arm
    mod = me.modifiers.new("arm", "ARMATURE")
    mod.object = arm
    print("pelle con", len(bones), "ossa,", len(me.data.vertices), "vertici")

    if os.getenv("BRO_BLEND"):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.environ["BRO_BLEND"]))
    out = os.path.join(OUT_DIR, f"{fid}.glb")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=False, export_apply=False, export_skins=True, export_yup=True)
    print("esportato:", out, os.path.getsize(out) // 1024, "KB")


if __name__ == "__main__":
    main()
