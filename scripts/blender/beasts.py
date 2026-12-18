"""Lottatori non umani, costruiti sulle loro corporature: Krag (dinosauro) e Fang (lupo).

Come per gli umani: un oggetto per osso, chiamato come l'osso, origine sul giunto, posa di riposo.
"""
import os

import common
from common import cone_along, ellipsoid, export_glb, mat, reset_scene, sphere
from fighters import E, J, OUT_DIR, finish, load_rig


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def add(a, d):
    return tuple(a[i] + d[i] for i in range(3))


def spikes(parts, name, a, b, n, height, radius, material, up=(0, 0, 1), lift=0.0):
    """Fila di spine lungo il segmento a→b, sporgenti verso `up`."""
    for i in range(n):
        p = lerp(a, b, (i + 0.5) / n)
        base = add(p, tuple(u * lift for u in up))
        parts.append(cone_along(f"{name}{i}", base, add(base, tuple(u * height for u in up)), radius, material, verts=5))


def eye(parts, name, center, r, iris, pupil):
    parts.append(sphere(name, center, r, iris, segments=12, rings=8))
    parts.append(sphere(name + "_p", add(center, (0, -r * 0.6, 0)), r * 0.55, pupil, segments=10, rings=6))


def export(name):
    path = os.path.abspath(os.path.join(OUT_DIR, name + ".glb"))
    export_glb(path)
    print("esportato", path)


# ------------------------------------------------------------------ KRAG: dinosauro
def build_krag():
    load_rig("saurian")
    reset_scene()
    common._materials.clear()
    SKIN = mat("krag_skin", 0x5f9a4a, 0.65)
    BELLY = mat("krag_belly", 0xd6dc8f, 0.7)
    SPIKE = mat("krag_spike", 0xff8a3d, 0.45)
    EYE = mat("krag_eye", 0xffd23f, 0.2, 0, 0xffb000, 1.2)
    DARK = mat("krag_dark", 0x1d1f1a, 0.4)
    TOOTH = mat("krag_tooth", 0xfff8e8, 0.3)
    CLAW = mat("krag_claw", 0x3a3328, 0.4)
    STRIPE = mat("krag_stripe", 0x3f7334, 0.7)
    UP = (0, 0, 1)

    p = [ellipsoid("hips_b", J("hips"), E("hips"), 0.25, 0.22, SKIN, extend=0.12)]
    spikes(p, "hs", J("hips"), E("hips"), 2, 0.16, 0.06, SPIKE, UP, 0.18)
    finish("hips", p)

    a, b = J("torso"), E("torso")
    p = [ellipsoid("torso_b", a, b, 0.28, 0.25, SKIN, extend=0.08)]
    p.append(ellipsoid("torso_belly", add(a, (0, 0, -0.07)), add(b, (0, -0.03, -0.09)), 0.22, 0.17, BELLY, extend=0.02))
    for i in range(3):
        c = lerp(a, b, 0.2 + i * 0.3)
        p.append(ellipsoid(f"torso_st{i}", add(c, (0, 0.04, 0.17)), add(c, (0, -0.06, 0.22)), 0.18, 0.04, STRIPE))
    spikes(p, "ts", a, b, 3, 0.2, 0.07, SPIKE, UP, 0.2)
    finish("torso", p)

    a, b = J("chest"), E("chest")
    p = [ellipsoid("chest_b", a, b, 0.24, 0.22, SKIN, extend=0.08)]
    p.append(ellipsoid("chest_belly", add(a, (0, -0.02, -0.07)), add(b, (0, -0.03, -0.06)), 0.18, 0.15, BELLY))
    spikes(p, "cs", a, b, 2, 0.17, 0.06, SPIKE, UP, 0.18)
    finish("chest", p)

    a, b = J("neck"), E("neck")
    p = [ellipsoid("neck_b", a, b, 0.15, 0.15, SKIN, extend=0.06)]
    p.append(ellipsoid("neck_belly", add(a, (0, -0.06, -0.02)), add(b, (0, -0.07, -0.03)), 0.1, 0.1, BELLY))
    spikes(p, "ns", a, b, 2, 0.13, 0.05, SPIKE, (0, 0.5, 0.86), 0.12)
    finish("neck", p)

    a, b = J("head"), E("head")
    p = [ellipsoid("skull", a, b, 0.17, 0.15, SKIN, extend=0.07, segments=20, rings=12)]
    p.append(ellipsoid("snout_top", lerp(a, b, 0.4), add(b, (0, 0, -0.01)), 0.13, 0.09, SKIN, extend=0.05))
    for s in (-1, 1):
        eye(p, f"eye{s}", add(lerp(a, b, 0.32), (s * 0.13, 0, 0.07)), 0.04, EYE, DARK)
        p.append(ellipsoid(f"brow{s}", add(lerp(a, b, 0.2), (s * 0.12, 0, 0.12)), add(lerp(a, b, 0.42), (s * 0.12, 0, 0.11)), 0.035, 0.03, STRIPE))
        p.append(sphere(f"nostril{s}", add(b, (s * 0.04, 0.02, 0.03)), 0.018, DARK, segments=8, rings=5))
        for i in range(4):
            t = lerp(a, b, 0.45 + i * 0.14)
            base = add(t, (s * 0.09, 0, -0.07))
            p.append(cone_along(f"tooth{s}_{i}", base, add(base, (0, 0, -0.07)), 0.022, TOOTH, verts=5))
    spikes(p, "crest", lerp(a, b, -0.1), lerp(a, b, 0.35), 3, 0.11, 0.045, SPIKE, UP, 0.13)
    finish("head", p)

    a, b = J("jaw"), E("jaw")
    p = [ellipsoid("jaw_b", a, b, 0.12, 0.06, SKIN, extend=0.04)]
    p.append(ellipsoid("jaw_in", add(a, (0, 0, 0.02)), add(b, (0, 0, 0.02)), 0.09, 0.03, mat("krag_mouth", 0xc2454e, 0.6)))
    for s in (-1, 1):
        for i in range(3):
            base = add(lerp(a, b, 0.4 + i * 0.2), (s * 0.08, 0, 0.03))
            p.append(cone_along(f"ltooth{s}_{i}", base, add(base, (0, 0, 0.06)), 0.018, TOOTH, verts=5))
    finish("jaw", p)

    widths = {"tail1": (0.17, 0.11), "tail2": (0.11, 0.07), "tail3": (0.07, 0.03)}
    for t, (w1, w2) in widths.items():
        a, b = J(t), E(t)
        p = [ellipsoid(t + "_a", a, lerp(a, b, 0.6), w1, w1 * 0.95, SKIN, extend=0.05)]
        p.append(ellipsoid(t + "_b", lerp(a, b, 0.4), b, (w1 + w2) / 2, (w1 + w2) / 2 * 0.95, SKIN, extend=0.03))
        spikes(p, t + "s", a, b, 2, 0.1 + w1 * 0.4, 0.035 + w1 * 0.15, SPIKE, UP, w1 * 0.9)
        finish(t, p)

    for s in ("L", "R"):
        finish("arm" + s, [ellipsoid("arm" + s + "_b", J("arm" + s), E("arm" + s), 0.05, 0.05, SKIN, extend=0.04)])
        a, b = J("claw" + s), E("claw" + s)
        p = [ellipsoid("claw" + s + "_b", a, b, 0.04, 0.04, SKIN, extend=0.02)]
        for i, dx in enumerate((-0.02, 0.02)):
            p.append(cone_along(f"claw{s}{i}", add(b, (dx, 0, 0)), add(b, (dx, -0.05, -0.04)), 0.016, CLAW, verts=5))
        finish("claw" + s, p)
        a, b = J("thigh" + s), E("thigh" + s)
        finish("thigh" + s, [ellipsoid("thigh" + s + "_b", a, b, 0.16, 0.17, SKIN, extend=0.1),
                             ellipsoid("thigh" + s + "_st", add(lerp(a, b, 0.3), (0, 0.02, 0.05)), add(lerp(a, b, 0.5), (0, -0.02, 0.02)), 0.17, 0.05, STRIPE)])
        finish("shin" + s, [ellipsoid("shin" + s + "_b", J("shin" + s), E("shin" + s), 0.09, 0.09, SKIN, extend=0.05)])
        a, b = J("foot" + s), E("foot" + s)
        p = [ellipsoid("foot" + s + "_b", a, b, 0.09, 0.06, SKIN, extend=0.05)]
        for i, dx in enumerate((-0.06, 0, 0.06)):
            base = add(b, (dx, 0.01, -0.01))
            p.append(cone_along(f"toe{s}{i}", base, add(base, (0, -0.09, -0.03)), 0.028, CLAW, verts=5))
        finish("foot" + s, p)

    export("krag")


# ------------------------------------------------------------------ FANG: lupo
def build_fang():
    load_rig("quadruped")
    reset_scene()
    common._materials.clear()
    FUR = mat("fang_fur", 0x7d6fa3, 0.85)
    LIGHT = mat("fang_light", 0xe7e1f2, 0.9)
    DARK = mat("fang_dark", 0x2b2638, 0.6)
    EYE = mat("fang_eye", 0xffe36b, 0.2, 0, 0xffc400, 1.5)
    NOSE = mat("fang_nose", 0x15131c, 0.3)
    SCARF = mat("fang_scarf", 0xe23b3b, 0.6)
    TOOTH = mat("fang_tooth", 0xffffff, 0.3)
    MARK = mat("fang_mark", 0x5b4f80, 0.85)

    a, b = J("hips"), E("hips")
    finish("hips", [ellipsoid("hips_b", add(a, (0, 0.02, -0.02)), add(b, (0, 0, 0.02)), 0.17, 0.18, FUR, extend=0.12)])

    a, b = J("spine"), E("spine")
    p = [ellipsoid("spine_b", a, b, 0.17, 0.17, FUR, extend=0.1)]
    p.append(ellipsoid("spine_belly", add(a, (0, 0, -0.07)), add(b, (0, 0, -0.08)), 0.13, 0.11, LIGHT))
    p.append(ellipsoid("spine_mark", add(lerp(a, b, 0.2), (0, 0, 0.13)), add(lerp(a, b, 0.8), (0, 0, 0.13)), 0.1, 0.05, MARK))
    finish("spine", p)

    a, b = J("chest"), E("chest")
    p = [ellipsoid("chest_b", a, b, 0.19, 0.2, FUR, extend=0.08)]
    p.append(ellipsoid("chest_fluff", add(b, (0, 0.06, -0.1)), add(b, (0, -0.06, -0.2)), 0.13, 0.12, LIGHT))
    finish("chest", p)

    a, b = J("neck"), E("neck")
    p = [ellipsoid("neck_b", a, b, 0.12, 0.13, FUR, extend=0.06)]
    p.append(ellipsoid("mane", add(lerp(a, b, 0.1), (0, 0.05, 0.05)), add(lerp(a, b, 0.8), (0, 0.04, 0.06)), 0.14, 0.12, FUR))
    # sciarpa rossa con le punte che svolazzano dietro
    p.append(ellipsoid("scarf", add(lerp(a, b, 0.25), (0, 0.02, -0.01)), add(lerp(a, b, 0.45), (0, -0.01, 0.0)), 0.15, 0.15, SCARF))
    p.append(ellipsoid("scarf_tail", add(lerp(a, b, 0.3), (0.05, 0.1, 0.05)), add(lerp(a, b, 0.3), (0.1, 0.32, -0.05)), 0.05, 0.025, SCARF))
    finish("neck", p)

    a, b = J("head"), E("head")
    p = [ellipsoid("skull", a, lerp(a, b, 0.55), 0.13, 0.12, FUR, extend=0.06, segments=20, rings=12)]
    p.append(ellipsoid("snout", lerp(a, b, 0.4), b, 0.07, 0.065, FUR, extend=0.03))
    p.append(ellipsoid("muzzle", add(lerp(a, b, 0.5), (0, 0, -0.03)), add(b, (0, 0, -0.03)), 0.06, 0.04, LIGHT))
    p.append(sphere("nose", add(b, (0, -0.02, 0.02)), 0.03, NOSE, segments=10, rings=6))
    for s in (-1, 1):
        eye(p, f"eye{s}", add(lerp(a, b, 0.32), (s * 0.075, 0, 0.05)), 0.028, EYE, NOSE)
        base = add(lerp(a, b, 0.05), (s * 0.08, 0.02, 0.09))
        p.append(cone_along(f"ear{s}", base, add(base, (s * 0.03, 0.04, 0.16)), 0.055, FUR, verts=6))
        p.append(cone_along(f"ear_in{s}", add(base, (0, -0.02, 0.01)), add(base, (s * 0.025, 0.02, 0.12)), 0.03, LIGHT, verts=6))
        p.append(ellipsoid(f"cheek{s}", add(lerp(a, b, 0.15), (s * 0.1, 0, -0.04)), add(lerp(a, b, 0.3), (s * 0.12, 0.02, -0.08)), 0.05, 0.04, LIGHT))
        base = add(lerp(a, b, 0.75), (s * 0.04, 0, -0.05))
        p.append(cone_along(f"fang{s}", base, add(base, (0, 0, -0.05)), 0.014, TOOTH, verts=5))
    finish("head", p)

    a, b = J("jaw"), E("jaw")
    finish("jaw", [ellipsoid("jaw_b", a, b, 0.055, 0.035, LIGHT, extend=0.02)])

    a, b = J("tail1"), E("tail1")
    finish("tail1", [ellipsoid("tail1_b", a, b, 0.08, 0.08, FUR, extend=0.05)])
    a, b = J("tail2"), E("tail2")
    finish("tail2", [ellipsoid("tail2_b", a, lerp(a, b, 0.75), 0.11, 0.1, FUR, extend=0.06),
                     ellipsoid("tail2_tip", lerp(a, b, 0.6), b, 0.08, 0.075, LIGHT, extend=0.04)])

    for s in ("L", "R"):
        finish("frontUpper" + s, [ellipsoid("fu" + s, J("frontUpper" + s), E("frontUpper" + s), 0.08, 0.09, FUR, extend=0.06)])
        finish("frontLower" + s, [ellipsoid("fl" + s, J("frontLower" + s), E("frontLower" + s), 0.05, 0.055, FUR, extend=0.03)])
        a, b = J("frontPaw" + s), E("frontPaw" + s)
        finish("frontPaw" + s, [ellipsoid("fp" + s, a, b, 0.06, 0.045, DARK, extend=0.04)])
        a, b = J("thigh" + s), E("thigh" + s)
        finish("thigh" + s, [ellipsoid("th" + s, a, b, 0.11, 0.13, FUR, extend=0.08)])
        finish("shin" + s, [ellipsoid("sh" + s, J("shin" + s), E("shin" + s), 0.05, 0.06, FUR, extend=0.03)])
        a, b = J("paw" + s), E("paw" + s)
        finish("paw" + s, [ellipsoid("pw" + s, a, b, 0.06, 0.045, DARK, extend=0.04)])

    export("fang")
