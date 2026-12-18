"""Due lottatori, "vestiti" sul manichino canonico: public/models/brace.glb e volt.glb.

Ogni osso diventa un oggetto con lo stesso nome dell'osso e l'origine sul suo giunto,
modellato nella posa di riposo (braccia e gambe dritte verso il basso, sguardo in avanti).
Il gioco muove i pezzi con le pose canoniche: i modelli non contengono animazioni.
Uso: python scripts/blender/fighters.py
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import common  # noqa: E402
from common import box, cone, cyl, export_glb, join, mat, reset_scene, set_origin, sphere, torus  # noqa: E402

HERE = os.path.dirname(__file__)
OUT_DIR = os.path.join(HERE, "..", "..", "public", "models")
REST = {}


def load_rig(rig):
    """Carica la posa di riposo della corporatura (scritta da `npx tsx scripts/rest-pose.ts`)."""
    REST.clear()
    REST.update({b["name"]: b for b in json.load(open(os.path.join(HERE, f"rest-{rig}.json")))})


def bl(p):
    """mm del gioco (x sinistra del lottatore, y su, z avanti) -> metri Blender."""
    return (p[0] / 1000, -p[2] / 1000, p[1] / 1000)


def J(name):
    return bl(REST[name]["joint"])


def E(name):
    return bl(REST[name]["end"])


def mid(a, b, t=0.5):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def seg(name, a, b, r1, material, r2=None, verts=14):
    """Cilindro (o tronco di cono) da a a b, con l'asse sulla congiungente."""
    d = [b[i] - a[i] for i in range(3)]
    length = math.sqrt(sum(x * x for x in d))
    c = mid(a, b)
    # rotazione che porta l'asse Z sul vettore d
    pitch = math.acos(max(-1, min(1, d[2] / length)))
    yaw = math.atan2(d[1], d[0]) + math.pi / 2
    o = cyl(name, c, r1, length, material, verts=verts, radius2=r2, rot=(pitch, 0, yaw) if pitch > 1e-4 else (0, 0, 0))
    if r2 is None:
        pass
    # le primitive cono di Blender puntano r1 in basso: se il segmento scende, gira
    return o


def capsule(name, a, b, r, material, r2=None):
    r2 = r if r2 is None else r2
    parts = [seg(name + "_c", a, b, r, material, r2=r2 if r2 != r else None)]
    parts.append(sphere(name + "_a", a, r, material))
    parts.append(sphere(name + "_b", b, r2, material))
    return parts


def finish(bone, parts):
    o = join(parts, bone)
    set_origin(o, J(bone))
    return o


def build(spec):
    load_rig("biped")
    reset_scene()
    common._materials.clear()
    S = spec
    m = {k: mat(f"{S['id']}_{k}", *v) if isinstance(v, tuple) else mat(f"{S['id']}_{k}", v) for k, v in S["mats"].items()}

    # ---- bacino / pantaloncini
    hj, he = J("hips"), E("hips")
    p = [sphere("hips_m", mid(hj, he, 0.3), 0.17, m["pants"], scale=(1.15, 0.85, 0.75))]
    p.append(box("belt", (0, 0, he[2] - 0.02), (0.36, 0.26, 0.06), m["belt"], bevel=0.02))
    p.append(box("buckle", (0, -0.135, he[2] - 0.02), (0.08, 0.02, 0.05), m["accent"], bevel=0.005))
    finish("hips", p)

    # ---- addome
    sj, se = J("spine"), E("spine")
    p = [sphere("spine_m", mid(sj, se), 0.135, m["torso_low"], scale=(1.1, 0.8, 1.0))]
    finish("spine", p)

    # ---- petto
    cj, ce = J("chest"), E("chest")
    p = [sphere("chest_m", mid(cj, ce, 0.55), 0.19, m["torso"], scale=(1.15, 0.78, 0.85))]
    p.append(cyl("neck", (0, 0, ce[2] + 0.02), 0.055, 0.08, m["skin"], verts=10))
    S["chest_extra"](p, m, cj, ce)
    finish("chest", p)

    # ---- testa
    hj2, he2 = J("head"), E("head")
    c = mid(hj2, he2, 0.45)
    p = [sphere("head_m", c, 0.115, m["head"], scale=(0.95, 1.0, 1.05), segments=20, rings=12)]
    S["head_extra"](p, m, c)
    finish("head", p)

    # ---- braccia
    for side in ("L", "R"):
        ua, ue = J("upperArm" + side), E("upperArm" + side)
        p = capsule("ua" + side, ua, ue, 0.058, m["arm"], r2=0.05)
        S["upper_arm_extra"](p, m, ua, ue, side)
        finish("upperArm" + side, p)
        fa, fe = J("foreArm" + side), E("foreArm" + side)
        p = capsule("fa" + side, fa, fe, 0.05, m["forearm"], r2=0.045)
        p.append(cyl("cuff" + side, mid(fa, fe, 0.85), 0.058, 0.07, m["cuff"], verts=12))
        finish("foreArm" + side, p)
        hj3, he3 = J("hand" + side), E("hand" + side)
        S["hand"](p := [], m, hj3, he3, side)
        finish("hand" + side, p)

    # ---- gambe
    for side in ("L", "R"):
        tj, te = J("thigh" + side), E("thigh" + side)
        p = capsule("th" + side, tj, te, 0.085, m["thigh"], r2=0.065)
        finish("thigh" + side, p)
        sj2, se2 = J("shin" + side), E("shin" + side)
        p = capsule("sh" + side, sj2, se2, 0.062, m["shin"], r2=0.05)
        S["shin_extra"](p, m, sj2, se2, side)
        finish("shin" + side, p)
        fj, fe2 = J("foot" + side), E("foot" + side)
        # piede: dal giunto (caviglia) in avanti (-Y) e giù
        length = abs(fe2[1] - fj[1]) + 0.07
        cy = (fj[1] + fe2[1]) / 2 - 0.01
        p = [box("shoe" + side, (fj[0], cy, fj[2] - 0.035), (0.11, length, 0.08), m["shoe"], bevel=0.03)]
        p.append(box("sole" + side, (fj[0], cy, fj[2] - 0.08), (0.12, length + 0.01, 0.025), m["sole"], bevel=0.008))
        finish("foot" + side, p)

    path = os.path.abspath(os.path.join(OUT_DIR, S["id"] + ".glb"))
    export_glb(path)
    print("esportato", path)


# ------------------------------------------------------------------ BRACE: picchiatore da strada
def brace_chest(p, m, cj, ce):
    # gilet aperto: due pannelli arancioni sui lati del petto e colletto
    for s in (-1, 1):
        p.append(box(f"vest{s}", (s * 0.12, -0.02, (cj[2] + ce[2]) / 2 + 0.03), (0.13, 0.3, 0.26), m["accent2"], bevel=0.04))
    p.append(torus("collar", (0, 0, ce[2] - 0.02), 0.1, 0.025, m["accent2"], scale=(1.2, 1, 1)))
    p.append(sphere("pecL", (0.07, -0.12, ce[2] - 0.08), 0.07, m["skin"], scale=(1, 0.5, 0.8)))
    p.append(sphere("pecR", (-0.07, -0.12, ce[2] - 0.08), 0.07, m["skin"], scale=(1, 0.5, 0.8)))


def brace_head(p, m, c):
    x, y, z = c
    # capelli a spuntoni
    for i, (dx, dz, ry, rx) in enumerate([(0, 0.11, 0, -20), (0.06, 0.09, 30, -10), (-0.06, 0.09, -30, -10),
                                         (0.03, 0.08, 10, 35), (-0.03, 0.08, -10, 35), (0, 0.06, 0, 60)]):
        p.append(cone(f"spike{i}", (x + dx, y + 0.02, z + dz), 0.05, 0.0, 0.14, m["hair"], verts=6,
                      rot=(math.radians(rx), math.radians(ry), 0)))
    p.append(sphere("hair_cap", (x, y + 0.02, z + 0.04), 0.112, m["hair"], scale=(1, 1, 0.75)))
    p.append(torus("band", (x, y, z + 0.035), 0.112, 0.018, m["band"]))
    for s in (-1, 1):
        p.append(sphere(f"eye{s}", (x + s * 0.04, y - 0.105, z + 0.0), 0.018, m["eye"], segments=8, rings=6))
        p.append(box(f"brow{s}", (x + s * 0.042, y - 0.11, z + 0.03), (0.05, 0.012, 0.014), m["hair"], rot=(0, s * 0.25, 0)))
    p.append(sphere("nose", (x, y - 0.115, z - 0.02), 0.02, m["skin"], segments=8, rings=6))
    p.append(box("chin", (x, y - 0.06, z - 0.08), (0.1, 0.09, 0.05), m["skin"], bevel=0.02))


def brace_upper_arm(p, m, a, b, side):
    p.append(sphere("shoulder" + side, a, 0.075, m["accent2"], scale=(1.1, 1, 0.9)))


def brace_hand(p, m, j, e, side):
    c = mid(j, e, 0.55)
    p.append(sphere("glove" + side, c, 0.085, m["glove"], scale=(1, 1.05, 1.1), segments=16, rings=10))
    p.append(cyl("glove_cuff" + side, (j[0], j[1], j[2] + 0.01), 0.065, 0.06, m["band"], verts=12))


def brace_shin(p, m, a, b, side):
    p.append(cyl("sock" + side, mid(a, b, 0.88), 0.058, 0.09, m["band"], verts=12))


BRACE = {
    "id": "brace",
    "mats": {
        "skin": (0xe0a47a, 0.6), "head": (0xe0a47a, 0.6), "torso": (0xe0a47a, 0.6), "torso_low": (0xe0a47a, 0.6),
        "arm": (0xe0a47a, 0.6), "forearm": (0xe0a47a, 0.6), "cuff": (0xffffff, 0.7),
        "pants": (0xff7a3d, 0.7), "thigh": (0xff7a3d, 0.7), "shin": (0xe0a47a, 0.6),
        "belt": (0x2b2b33, 0.6), "accent": (0xffc94d, 0.3, 0.8), "accent2": (0xff7a3d, 0.65),
        "hair": (0x1c1c22, 0.7), "band": (0xffffff, 0.7), "eye": (0x14141a, 0.3),
        "glove": (0xe23b3b, 0.35), "shoe": (0x2b2b33, 0.6), "sole": (0xffffff, 0.7),
    },
    "chest_extra": brace_chest, "head_extra": brace_head, "upper_arm_extra": brace_upper_arm,
    "hand": brace_hand, "shin_extra": brace_shin,
}


# ------------------------------------------------------------------ VOLT: pilota in tuta elettrica
def volt_chest(p, m, cj, ce):
    zc = (cj[2] + ce[2]) / 2 + 0.03
    # saetta gialla sul petto, fatta di tre segmenti inclinati
    p.append(box("bolt1", (0.03, -0.15, zc + 0.07), (0.05, 0.03, 0.11), m["accent"], rot=(0, 0.5, 0)))
    p.append(box("bolt2", (0.0, -0.155, zc + 0.01), (0.09, 0.03, 0.035), m["accent"]))
    p.append(box("bolt3", (-0.03, -0.15, zc - 0.05), (0.05, 0.03, 0.11), m["accent"], rot=(0, 0.5, 0)))
    p.append(box("backpack", (0, 0.15, zc), (0.22, 0.1, 0.24), m["armor"], bevel=0.03))
    for s in (-1, 1):
        p.append(cyl(f"coil{s}", (s * 0.07, 0.21, zc + 0.02), 0.03, 0.2, m["glow"], verts=8))


def volt_head(p, m, c):
    x, y, z = c
    p.append(sphere("helmet", (x, y + 0.005, z + 0.01), 0.128, m["armor"], scale=(1, 1.02, 1.02), segments=20, rings=12))
    p.append(sphere("visor", (x, y - 0.07, z + 0.0), 0.09, m["glow"], scale=(1.1, 0.6, 0.5), segments=16, rings=8))
    p.append(cone("fin", (x, y + 0.02, z + 0.13), 0.03, 0.0, 0.1, m["accent"], verts=4, rot=(math.radians(-25), 0, 0)))
    for s in (-1, 1):
        p.append(cyl(f"ear{s}", (x + s * 0.125, y, z), 0.04, 0.03, m["accent"], verts=12, rot=(0, math.pi / 2, 0)))


def volt_upper_arm(p, m, a, b, side):
    p.append(sphere("pad" + side, (a[0] + (0.02 if side == "L" else -0.02), a[1], a[2] + 0.01), 0.085, m["armor"],
                    scale=(1.1, 1.0, 0.75)))


def volt_hand(p, m, j, e, side):
    c = mid(j, e, 0.5)
    p.append(sphere("glove" + side, c, 0.062, m["armor"], scale=(0.9, 1.0, 1.15)))
    p.append(cyl("glove_ring" + side, (j[0], j[1], j[2] + 0.005), 0.055, 0.03, m["accent"], verts=12))


def volt_shin(p, m, a, b, side):
    p.append(cyl("boot" + side, mid(a, b, 0.72), 0.07, 0.24, m["shoe"], verts=14))
    p.append(sphere("knee" + side, (a[0], a[1] - 0.04, a[2] - 0.02), 0.05, m["armor"], scale=(1, 0.7, 1)))


VOLT = {
    "id": "volt",
    "mats": {
        "skin": (0x2a5fd6, 0.5), "head": (0x2a5fd6, 0.5), "torso": (0x3d7bff, 0.45), "torso_low": (0x2a5fd6, 0.5),
        "arm": (0x3d7bff, 0.45), "forearm": (0x3d7bff, 0.45), "cuff": (0xffe14d, 0.4),
        "pants": (0x1d3f99, 0.5), "thigh": (0x3d7bff, 0.45), "shin": (0x3d7bff, 0.45),
        "belt": (0x1b1d2a, 0.5), "accent": (0xffe14d, 0.35, 0.3), "armor": (0xf2f5ff, 0.3, 0.1),
        "glow": (0x7ef0ff, 0.1, 0.0, 0x3fd8ff, 3.0), "shoe": (0x1b1d2a, 0.5), "sole": (0xffe14d, 0.5),
    },
    "chest_extra": volt_chest, "head_extra": volt_head, "upper_arm_extra": volt_upper_arm,
    "hand": volt_hand, "shin_extra": volt_shin,
}

if __name__ == "__main__":
    from beasts import build_fang, build_krag
    os.makedirs(OUT_DIR, exist_ok=True)
    for spec in (BRACE, VOLT):
        build(spec)
    build_krag()
    build_fang()
