import { SKELETON, type BoneName } from './skeleton';

/**
 * Cinematica diretta del manichino. Usa float e trigonometria: si usa SOLO offline (per "cuocere"
 * le hitbox in tabelle intere) e nel rendering, MAI nella simulazione.
 */
export type Vec3 = [number, number, number];
/** Rotazioni locali in gradi, ordine X poi Y poi Z. */
export type Pose = Partial<Record<BoneName, Vec3>>;

export interface PoseKey {
  frame: number;
  pose: Pose;
  /** Spostamento del bacino (mm), per affondi e accovacciate. */
  root?: Vec3;
}

type Mat3 = number[]; // 3x3, riga per riga

function rotXYZ([rx, ry, rz]: Vec3): Mat3 {
  const d = Math.PI / 180;
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx * d), Math.sin(rx * d), Math.cos(ry * d), Math.sin(ry * d), Math.cos(rz * d), Math.sin(rz * d)];
  const X = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
  const Y = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const Z = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  return mul(mul(X, Y), Z);
}

function mul(a: Mat3, b: Mat3): Mat3 {
  const r = new Array(9).fill(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j];
  return r;
}

function apply(m: Mat3, v: Vec3): Vec3 {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export interface BoneWorld {
  /** Articolazione e punta del segmento, in spazio personaggio (mm). */
  joint: Vec3;
  end: Vec3;
  rot: Mat3;
}

export function solvePose(pose: Pose, root: Vec3 = [0, 0, 0]): Record<BoneName, BoneWorld> {
  const out = {} as Record<BoneName, BoneWorld>;
  for (const b of SKELETON) {
    const local = rotXYZ(pose[b.name] ?? [0, 0, 0]);
    if (!b.parent) {
      const joint = add(b.offset, root);
      out[b.name] = { joint, rot: local, end: add(joint, apply(local, b.tip)) };
      continue;
    }
    const p = out[b.parent];
    const joint = add(p.joint, apply(p.rot, b.offset));
    const rot = mul(p.rot, local);
    out[b.name] = { joint, rot, end: add(joint, apply(rot, b.tip)) };
  }
  return out;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: Vec3 = [0, 0, 0], b: Vec3 = [0, 0, 0], t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Posa al frame `f` (anche frazionario), interpolando tra i keyframe. */
export function sampleKeys(keys: PoseKey[], f: number): { pose: Pose; root: Vec3 } {
  if (f <= keys[0].frame) return { pose: keys[0].pose, root: keys[0].root ?? [0, 0, 0] };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (f <= b.frame) {
      const t = smooth((f - a.frame) / (b.frame - a.frame));
      const pose: Pose = {};
      for (const n of new Set([...Object.keys(a.pose), ...Object.keys(b.pose)]) as Set<BoneName>) {
        pose[n] = lerp3(a.pose[n], b.pose[n], t);
      }
      return { pose, root: lerp3(a.root, b.root, t) };
    }
  }
  const last = keys[keys.length - 1];
  return { pose: last.pose, root: last.root ?? [0, 0, 0] };
}
