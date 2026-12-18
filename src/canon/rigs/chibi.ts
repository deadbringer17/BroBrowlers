import { guardKey, over, type AttackAnim, type BoneDef, type Pose, type PoseKey, type Rig, type Vec3 } from '../rig';
import { BIPED } from './biped';

/**
 * Corporatura "CHIBI" (1,5 m): bipede con gambe corte, testa grande e coda, come un draghetto.
 * Stesse ossa (più la coda) e stesse animazioni della corporatura umana: cambiano solo le misure.
 * Gli spostamenti del corpo nelle animazioni (root) si accorciano in proporzione alle gambe.
 */
const arm = (side: 'L' | 'R', x: number): BoneDef[] => [
  { name: `upperArm${side}`, parent: 'chest', offset: [x, 150, 0], tip: [0, -160, 0], radius: 60 },
  { name: `foreArm${side}`, parent: `upperArm${side}`, offset: [0, -160, 0], tip: [0, -140, 0], radius: 50 },
  { name: `hand${side}`, parent: `foreArm${side}`, offset: [0, -140, 0], tip: [0, -70, 0], radius: 55 },
];
const leg = (side: 'L' | 'R', x: number): BoneDef[] => [
  { name: `thigh${side}`, parent: 'hips', offset: [x, -40, 0], tip: [0, -140, 0], radius: 85 },
  { name: `shin${side}`, parent: `thigh${side}`, offset: [0, -140, 0], tip: [0, -110, 0], radius: 70 },
  { name: `foot${side}`, parent: `shin${side}`, offset: [0, -110, 0], tip: [0, -20, 120], radius: 55 },
];

const BONES: BoneDef[] = [
  { name: 'hips', parent: null, offset: [0, 300, 0], tip: [0, 110, 0], radius: 190 },
  { name: 'spine', parent: 'hips', offset: [0, 110, 0], tip: [0, 170, 0], radius: 180 },
  { name: 'chest', parent: 'spine', offset: [0, 170, 0], tip: [0, 200, 0], radius: 170 },
  { name: 'head', parent: 'chest', offset: [0, 330, 0], tip: [0, 520, 0], radius: 260 },
  ...arm('L', 200),
  ...arm('R', -200),
  ...leg('L', 150),
  ...leg('R', -150),
  { name: 'tail1', parent: 'hips', offset: [0, 0, -180], tip: [0, 40, -300], radius: 90 },
  { name: 'tail2', parent: 'tail1', offset: [0, 40, -300], tip: [0, 150, -260], radius: 70 },
];

/** Gambe lunghe 290 mm invece di 950: gli spostamenti verticali del corpo si riducono di conseguenza. */
const SY = 0.35;
const SXZ = 0.7;
const root = (r: Vec3): Vec3 => [Math.round(r[0] * SXZ), Math.round(r[1] * SY), Math.round(r[2] * SXZ)];
const keyOf = (k: PoseKey): PoseKey => (k.root ? { ...k, root: root(k.root) } : k);
const attackOf = (a: AttackAnim): AttackAnim => ({ ...a, keys: a.keys.map(keyOf) });

// ---------------------------------------------------------------- mosse proprie: testa e coda

const GUARD = root(BIPED.states.guard.root);
const G = { pose: BIPED.states.guard.pose, root: GUARD };
const g = (f: number) => guardKey(G, f);
const k = (frame: number, changes: Pose, r: Vec3 = GUARD): PoseKey => ({ frame, pose: over(G.pose, changes), root: r });

const HEAD_OUT: Pose = { spine: [45, 0, 0], chest: [25, 0, 0], head: [15, 0, 0], thighL: [-40, 0, 0], shinL: [40, 0, 0], thighR: [30, 0, 0] };
const BASH_WIND: Pose = { spine: [-25, 0, 0], chest: [-15, 0, 0], head: [-20, 0, 0], thighR: [-30, 0, 0], shinR: [40, 0, 0] };
const BASH_OUT: Pose = { spine: [60, 0, 0], chest: [25, 0, 0], head: [20, 0, 0], thighL: [-60, 0, 0], shinL: [50, 0, 0], thighR: [40, 0, 0], shinR: [10, 0, 0] };
const HORN_UP: Pose = { spine: [4, 0, 0], chest: [0, 0, 0], head: [6, 0, 0], upperArmL: [-40, 0, -30], upperArmR: [-40, 0, 30] };
const TAIL_OUT: Pose = { spine: [30, 0, 0], tail1: [25, 0, 0], tail2: [-30, 0, 0] };

const extra: Record<string, AttackAnim> = {
  // Testata: il testone è l'arma migliore del draghetto.
  headbutt: { id: 'headbutt', startup: 7, active: 4, recovery: 16, hits: [{ bone: 'head', radius: 230, at: 0.45 }], keys: [
    g(1), k(4, { spine: [-10, 0, 0], head: [-10, 0, 0] }, [0, -10, -40]), k(7, HEAD_OUT, [0, -20, 120]), k(10, HEAD_OUT, [0, -20, 120]), k(20, { spine: [15, 0, 0] }, [0, -10, 40]), g(27),
  ] },
  skullBash: { id: 'skullBash', startup: 14, active: 4, recovery: 26, hits: [{ bone: 'head', radius: 250, at: 0.45 }], keys: [
    g(1), k(10, BASH_WIND, [0, -10, -120]), k(14, BASH_OUT, [0, -30, 220]), k(17, BASH_OUT, [0, -30, 220]), k(30, { spine: [25, 0, 0] }, [0, -10, 80]), g(44),
  ] },
  hornUp: { id: 'hornUp', startup: 6, active: 6, recovery: 18, hits: [{ bone: 'head', radius: 220, at: 0.95 }], keys: [
    g(1), k(3, { spine: [20, 0, 0], head: [15, 0, 0] }, [0, -40, 0]), k(6, HORN_UP, [0, 190, 20]), k(11, HORN_UP, [0, 200, 20]), k(20, { spine: [5, 0, 0] }, [0, 20, 0]), g(30),
  ] },
  // Frustata di coda all'indietro.
  tailWhip: { id: 'tailWhip', startup: 7, active: 4, recovery: 16, hits: [{ bone: 'tail2', radius: 200, at: 0.7 }, { bone: 'tail1', radius: 150, at: 0.8 }], keys: [
    g(1), k(4, { spine: [-10, 0, 0], tail1: [-20, 0, 0], tail2: [20, 0, 0] }), k(7, TAIL_OUT), k(10, TAIL_OUT), k(20, { tail1: [-10, 0, 0] }), g(27),
  ] },
  // Trottola: il corpo gira su se stesso e la coda colpisce da entrambi i lati.
  tailSpin: { id: 'tailSpin', startup: 8, active: 12, recovery: 18, hits: [{ bone: 'tail2', radius: 200, at: 0.6 }], keys: [
    g(1), k(5, { spine: [15, 0, 0], tail1: [-40, 0, 0] }, [0, -20, 0]),
    k(8, { hips: [0, 90, 0], spine: [15, 0, 0], tail1: [-50, 0, 0] }, [0, -20, 0]),
    k(14, { hips: [0, 270, 0], spine: [15, 0, 0], tail1: [-50, 0, 0] }, [0, -20, 0]),
    k(19, { hips: [0, 450, 0], spine: [15, 0, 0], tail1: [-50, 0, 0] }, [0, -20, 0]),
    k(28, { hips: [0, 360, 0] }), g(38),
  ] },
};

export const CHIBI: Rig = {
  id: 'chibi',
  bones: BONES,
  body: { halfWidth: 300, height: 1500, crouchHeight: 1100 },
  states: Object.fromEntries(Object.entries(BIPED.states).map(([k, v]) => [k, { pose: v.pose, root: root(v.root) }])) as Rig['states'],
  walk: (p, run) => {
    const w = BIPED.walk(p, run);
    return { pose: w.pose, root: root(w.root) };
  },
  attacks: { ...Object.fromEntries(Object.entries(BIPED.attacks).map(([id, a]) => [id, attackOf(a)])), ...extra },
};
