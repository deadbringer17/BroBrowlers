"""Rigenera e verifica i quattro scheletri nella cartella corrente. Eseguire in una copia."""

import bpy
import json
from mathutils import Matrix, Vector
from pathlib import Path

# Dal gioco (Y alto, Z avanti) a Blender (Z alto, -Y avanti).
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))


def point(v):
    return C @ Vector(v) / 1000


def world(p):
    r = p["rot"]
    m = (C @ Matrix([r[:3], r[3:6], r[6:]]) @ C.transposed()).to_4x4()
    m.translation = point(p["joint"])
    return m


demos = json.loads(Path("pose-demo.json").read_text(encoding="utf8"))
for rig in ("biped", "chibi", "saurian", "quadruped"):
    demo = demos[rig]
    bones = json.loads(Path(rig + ".json").read_text())["bones"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = "METRIC"
    s.render.fps = 60
    s.frame_end = len(demo["frames"])
    arm = bpy.data.armatures.new(rig)
    obj = bpy.data.objects.new(rig, arm)
    s.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    obj.show_in_front = True
    arm.show_names = True
    bpy.ops.object.mode_set(mode="EDIT")
    for b in bones:
        e = arm.edit_bones.new(b["name"])
        e.head = point(b["joint"])
        e.tail = point(b["end"])
        assert (e.head - e.tail).length > 0
        if b["parent"]:
            e.parent = arm.edit_bones[b["parent"]]
    bpy.ops.object.mode_set(mode="POSE")
    for i, frame in enumerate(demo["frames"], 1):
        mats = {}
        for b in bones:
            n = b["name"]
            pb = obj.pose.bones[n]
            rest = pb.bone.matrix_local
            mats[n] = world(frame[n]) @ Matrix.Translation(-point(b["joint"])) @ rest
            parent = b["parent"]
            pb.matrix_basis = (
                rest.inverted()
                @ (
                    pb.parent.bone.matrix_local @ mats[parent].inverted()
                    if parent
                    else Matrix.Identity(4)
                )
                @ mats[n]
            )
            for prop in ("location", "rotation_quaternion"):
                pb.keyframe_insert(data_path=prop, frame=i)
    obj.animation_data.action.name = demo["id"]
    s.timeline_markers.new("Impatto", frame=demo["impact"])
    bpy.ops.object.mode_set(mode="OBJECT")
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active.region_3d
            view.view_distance = 3.6
            view.view_location = (0, 0, 0.85)
            view.view_rotation = Vector((-3, 5, -1)).to_track_quat("-Z", "Y")
    s.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(rig + ".blend").resolve()))
    bpy.ops.wm.open_mainfile(filepath=str(Path(rig + ".blend").resolve()))
    s = bpy.context.scene
    # Riapriamo il file per verificare giunti e punte entro 0,1 mm.
    for i, f in enumerate(demo["frames"], 1):
        s.frame_set(i)
        for pb in bpy.data.objects[rig].pose.bones:
            assert (pb.head - point(f[pb.name]["joint"])).length < 0.0001 and (
                pb.tail - point(f[pb.name]["end"])
            ).length < 0.0001, (rig, i, pb.name)
    print(rig, len(bones), len(demo["frames"]))
