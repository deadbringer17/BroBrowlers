"""Stage "Isola del Cielo": genera public/models/stage.glb con Blender headless.

Uso:  python scripts/blender/stage.py   (con il modulo bpy installato)
Le misure combaciano con src/sim/stage.ts (metri = millimetri / 1000).
"""
import math

import bpy  # noqa: E402
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import (box, cone, cyl, deg, export_glb, ico, join, mat, reset_scene,  # noqa: E402
                    set_origin, sphere, torus)

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "stage.glb")
rnd = random.Random(7)

reset_scene()

GRASS = mat("grass", 0x5fbf4a, rough=0.9)
GRASS_D = mat("grass_dark", 0x3f8f35, rough=0.9)
DIRT = mat("dirt", 0x8a5a3c, rough=1.0)
STONE = mat("stone", 0x9a9fae, rough=0.85)
STONE_D = mat("stone_dark", 0x6b6f80, rough=0.9)
BRICK = mat("brick", 0xd8c9a8, rough=0.8)
GOLD = mat("gold", 0xffc94d, rough=0.35, metal=0.8)
CRYSTAL = mat("crystal", 0x7ef0ff, rough=0.15, emit=0x3fd8ff, emit_strength=3.0)
CRYSTAL_P = mat("crystal_pink", 0xff8ad8, rough=0.15, emit=0xff4fc0, emit_strength=2.5)
LEAF = mat("leaf", 0x4cae4c, rough=0.9)
FLOWER_Y = mat("flower_y", 0xffe066, rough=0.7)
FLOWER_R = mat("flower_r", 0xff6b6b, rough=0.7)
WOOD = mat("wood", 0x7a4b2a, rough=0.9)
BG_ROCK = mat("bg_rock", 0x8d93b5, rough=1.0)
BG_GRASS = mat("bg_grass", 0x7fcf8a, rough=1.0)
MOUNT = mat("mountain", 0x9db0d8, rough=1.0)
SNOW = mat("snow", 0xf4f8ff, rough=0.9)
CLOUD = mat("cloud", 0xffffff, rough=1.0)

# ---------------------------------------------------------------- isola principale
L, R = -4.2, 4.2
parts = []
# corpo in pietra: da y 0 a -1.6, profondo 2.4 (asse Y di Blender)
parts.append(box("island_body", (0, 0, -0.8), (8.4, 2.4, 1.6), STONE, bevel=0.06))
# cornice in mattoni chiari sul fronte
for i in range(14):
    x = L + 0.3 + i * 0.6
    parts.append(box(f"trim{i}", (x, -1.23, -0.24), (0.56, 0.08, 0.3), BRICK, bevel=0.02))
for i in range(13):
    x = L + 0.6 + i * 0.6
    parts.append(box(f"trim_b{i}", (x, -1.23, -0.57), (0.56, 0.06, 0.3), STONE_D, bevel=0.02))
island = join(parts, "island")

# sottosuolo roccioso rastremato (cono rovesciato schiacciato + rocce)
under = []
under.append(cone("under_main", (0, 0, -3.3), 4.4, 0.6, 3.4, DIRT, verts=10, rot=(math.pi, 0, 0)))
under[-1].scale = (1, 0.32, 1)
for i in range(16):
    a = rnd.uniform(0, math.tau)
    x = rnd.uniform(-3.6, 3.6)
    z = -1.7 - rnd.uniform(0, 2.4) * (1 - abs(x) / 4.2)
    under.append(ico(f"rock{i}", (x, rnd.uniform(-0.9, 0.4), z), rnd.uniform(0.35, 0.8), STONE_D,
                     jitter=0.08, seed=i, scale=(1, 0.8, 0.9)))
for i in range(6):
    x = rnd.uniform(-2.8, 2.8)
    under.append(cone(f"crystal_u{i}", (x, -0.6, -2.0 - rnd.uniform(0, 1.6)), 0.18, 0.0,
                      rnd.uniform(0.6, 1.2), CRYSTAL, verts=6, rot=(math.pi + rnd.uniform(-0.3, 0.3), 0, rnd.uniform(-0.3, 0.3))))
join(under, "underside")

# erba sopra (lastra leggermente sporgente) e bordo frastagliato
grass = [box("grass_top", (0, 0, 0.04), (8.5, 2.5, 0.08), GRASS, bevel=0.03)]
for i in range(28):
    x = L + 0.15 + i * 0.3
    grass.append(box(f"tuft{i}", (x, -1.275, -0.06 - rnd.uniform(0, 0.08)), (0.32, 0.05, 0.16 + rnd.uniform(0, 0.08)), GRASS_D))
join(grass, "grass")

# bandierine dorate agli angoli (segnano il bordo)
for s in (-1, 1):
    cyl(f"edge_post{s}", (s * 4.05, 0.7, 0.45), 0.06, 0.9, GOLD, verts=8)
    sphere(f"edge_ball{s}", (s * 4.05, 0.7, 0.95), 0.12, GOLD)

# ---------------------------------------------------------------- piattaforme morbide
def platform(name, left, right, y):
    w = right - left
    cx = (left + right) / 2
    ps = [box(name + "_slab", (cx, 0, y - 0.09), (w, 1.6, 0.18), BRICK, bevel=0.04)]
    ps.append(box(name + "_edge", (cx, -0.78, y - 0.2), (w - 0.1, 0.08, 0.12), GOLD, bevel=0.02))
    ps.append(cone(name + "_keel", (cx, 0, y - 0.55), w * 0.42, 0.08, 0.7, STONE_D, verts=8, rot=(math.pi, 0, 0)))
    ps[-1].scale = (1, 0.35, 1)
    for k in range(3):
        ps.append(cone(f"{name}_cr{k}", (cx + (k - 1) * w * 0.25, -0.2, y - 0.9 - 0.15 * (k % 2)), 0.1, 0.0,
                       0.5, CRYSTAL_P if k == 1 else CRYSTAL, verts=6, rot=(math.pi, 0, 0)))
    return join(ps, name)

platform("plat_left", -2.7, -1.1, 1.5)
platform("plat_right", 1.1, 2.7, 1.5)
platform("plat_top", -0.8, 0.8, 2.9)

# ---------------------------------------------------------------- decorazioni sull'isola (dietro ai lottatori)
deco = []
# rovine: due colonne e un arco spezzato sul retro
for s in (-1, 1):
    deco.append(cyl(f"col{s}", (s * 3.3, 0.9, 1.1), 0.22, 2.2, BRICK, verts=12))
    deco.append(box(f"col_cap{s}", (s * 3.3, 0.9, 2.25), (0.6, 0.6, 0.12), BRICK, bevel=0.02))
    deco.append(box(f"col_base{s}", (s * 3.3, 0.9, 0.08), (0.6, 0.6, 0.16), STONE_D, bevel=0.02))
deco.append(torus("arch", (0, 1.05, 0.2), 1.6, 0.16, BRICK, rot=(deg(90), 0, 0), scale=(1, 1, 1.15)))
# metà inferiore dell'arco sotto il pavimento: la nascondiamo col corpo dell'isola
for i in range(5):
    x = rnd.uniform(-3.8, 3.8)
    deco.append(ico(f"bush{i}", (x, 0.95 + rnd.uniform(-0.1, 0.1), 0.22), rnd.uniform(0.28, 0.42), LEAF,
                    jitter=0.04, seed=40 + i, scale=(1.3, 1, 0.8), smooth=True))
for i in range(18):
    x = rnd.uniform(-4.0, 4.0)
    y = rnd.uniform(-1.0, 1.0)
    deco.append(cyl(f"stem{i}", (x, y, 0.13), 0.012, 0.18, GRASS_D, verts=4))
    deco.append(sphere(f"flower{i}", (x, y, 0.23), 0.045, FLOWER_Y if i % 2 else FLOWER_R, segments=8, rings=5))
# cristallo grande dietro al centro
deco.append(cone("big_crystal", (0, 1.0, 0.7), 0.3, 0.0, 1.4, CRYSTAL, verts=6))
deco.append(cone("big_crystal2", (0.35, 1.05, 0.45), 0.18, 0.0, 0.9, CRYSTAL_P, verts=6, rot=(0, deg(-20), 0)))
deco.append(cone("big_crystal3", (-0.32, 1.0, 0.4), 0.16, 0.0, 0.8, CRYSTAL, verts=6, rot=(0, deg(25), 0)))
join(deco, "decor")

# ---------------------------------------------------------------- sfondo (non fa ombra: prefisso bg_ / cloud)
def far_island(name, x, y, z, s):
    ps = [cyl(name + "_top", (x, y, z), 2.0 * s, 0.4 * s, BG_GRASS, verts=10, smooth=False)]
    ps.append(cone(name + "_rock", (x, y, z - 1.6 * s), 2.0 * s, 0.2 * s, 2.8 * s, BG_ROCK, verts=10, rot=(math.pi, 0, 0)))
    ps.append(ico(name + "_tree", (x + 0.5 * s, y, z + 0.9 * s), 0.8 * s, LEAF, jitter=0.1 * s, seed=int(x * 10), smooth=True))
    ps.append(cyl(name + "_trunk", (x + 0.5 * s, y, z + 0.35 * s), 0.12 * s, 0.6 * s, WOOD, verts=6))
    return join(ps, name)

far_island("bg_island1", -16, 22, 4, 1.4)
far_island("bg_island2", 19, 30, 9, 1.8)
far_island("bg_island3", 5, 40, -3, 1.2)
far_island("bg_island4", -30, 45, 12, 2.0)

mts = []
for i in range(9):
    x = -110 + i * 28 + rnd.uniform(-6, 6)
    h = rnd.uniform(28, 46)
    mts.append(cone(f"bg_mount{i}", (x, 120 + rnd.uniform(-10, 10), -18 + h / 2), rnd.uniform(18, 26), 0.0, h, MOUNT, verts=7))
    mts.append(cone(f"bg_snow{i}", (x, 119 + 0, -18 + h - h * 0.12), 4.2, 0.0, h * 0.25, SNOW, verts=7))
join(mts, "bg_mountains")

# nuvole: gruppi di sfere schiacciate
for c in range(14):
    x = rnd.uniform(-45, 45)
    y = rnd.uniform(15, 70)
    z = rnd.uniform(-6, 22)
    s = rnd.uniform(1.2, 3.0)
    puffs = []
    for k in range(5):
        puffs.append(sphere(f"cloud{c}_{k}", (x + (k - 2) * s * 0.9, y + rnd.uniform(-0.5, 0.5), z + rnd.uniform(0, 0.6) * s),
                            s * rnd.uniform(0.7, 1.1), CLOUD, scale=(1.2, 0.8, 0.7), segments=12, rings=8))
    join(puffs, f"cloud_{c}")

# mare di nuvole in basso
sea = []
for i in range(40):
    x = -60 + i * 3.1
    sea.append(sphere(f"cloud_sea{i}", (x, rnd.uniform(-2, 30), -12 + rnd.uniform(-0.6, 0.6)), rnd.uniform(3, 5), CLOUD,
                      scale=(1.3, 1.0, 0.45), segments=10, rings=6))
join(sea, "cloud_sea")

# Tutto lo stage è disegnato in "metri vecchi": lo si ingrandisce di 1,8 per le proporzioni del genere
# (deve restare uguale a src/sim/stage.ts: piattaforma principale ±7,56 m, piattaforme a 2,7 m e 5,22 m).
WORLD_SCALE = 1.8
for ob in bpy.context.scene.objects:
    if ob.parent is None:
        ob.location = ob.location * WORLD_SCALE
        ob.scale = ob.scale * WORLD_SCALE

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export_glb(os.path.abspath(OUT))
print("stage esportato:", os.path.abspath(OUT))
