import { guardKey, over, type AttackAnim, type BoneDef, type Pose, type PoseKey, type Rig, type Vec3 } from '../rig';
import { BIPED } from './biped';

/**
 * Corporatura "CHIBI" (1,5 m): bipede con gambe corte, testa grande e coda, come un draghetto.
 * Articolazioni misurate sul modello a riposo, con pose specifiche per muso, zampe e coda.
 * Gli spostamenti del corpo nelle animazioni (root) si accorciano in proporzione alle gambe.
 */
const arm = (side: 'L' | 'R', x: number): BoneDef[] => [
  { name: `upperArm${side}`, parent: 'chest', offset: [x, 145, 0], tip: [x * 0.5, -105, 50], radius: 60 },
  { name: `foreArm${side}`, parent: `upperArm${side}`, offset: [x * 0.5, -105, 50], tip: [x * 0.3, -60, 65], radius: 50 },
  { name: `hand${side}`, parent: `foreArm${side}`, offset: [x * 0.3, -60, 65], tip: [0, -85, 30], radius: 55 },
];
const leg = (side: 'L' | 'R', x: number): BoneDef[] => [
  { name: `thigh${side}`, parent: 'hips', offset: [x, -10, -70], tip: [0, -130, 75], radius: 85 },
  { name: `shin${side}`, parent: `thigh${side}`, offset: [0, -130, 75], tip: [0, -115, -65], radius: 70 },
  { name: `foot${side}`, parent: `shin${side}`, offset: [0, -115, -65], tip: [0, -65, 245], radius: 55 },
];

const BONES: BoneDef[] = [
  { name: 'hips', parent: null, offset: [0, 360, 0], tip: [0, 110, 0], radius: 190 },
  { name: 'spine', parent: 'hips', offset: [0, 110, 0], tip: [0, 110, 0], radius: 180 },
  { name: 'chest', parent: 'spine', offset: [0, 110, 0], tip: [0, 200, 0], radius: 170 },
  { name: 'head', parent: 'chest', offset: [0, 290, 0], tip: [0, 520, 110], radius: 260 },
  ...arm('L', 200),
  ...arm('R', -200),
  ...leg('L', 190),
  ...leg('R', -190),
  { name: 'tail1', parent: 'hips', offset: [0, 0, -180], tip: [0, 20, -330], radius: 90 },
  { name: 'tail2', parent: 'tail1', offset: [0, 20, -330], tip: [0, 205, -330], radius: 70 },
];

/** Gambe corte di circa 350 mm invece di 950: gli spostamenti verticali del corpo si riducono di conseguenza. */
const SY = 0.35;
const SXZ = 0.7;
const root = (r: Vec3): Vec3 => [Math.round(r[0] * SXZ), Math.round(r[1] * SY), Math.round(r[2] * SXZ)];
const keyOf = (k: PoseKey): PoseKey => (k.root ? { ...k, root: root(k.root) } : k);
const attackOf = (a: AttackAnim): AttackAnim => ({ ...a, keys: a.keys.map(keyOf) });

// ---------------------------------------------------------------- mosse proprie: testa e coda

const GUARD = root(BIPED.states.guard.root);
const G = { pose: over(BIPED.states.guard.pose, {
  upperArmL: [-15, 0, 0], foreArmL: [-32, 0, 0], upperArmR: [-8, 0, 0], foreArmR: [-26, 0, 0],
  thighL: [-8, 0, 0], shinL: [8, 0, 0], thighR: [8, 0, 0], shinR: [-8, 0, 0],
}), root: GUARD };
const g = (f: number) => guardKey(G, f);
const k = (frame: number, changes: Pose, r: Vec3 = GUARD): PoseKey => ({ frame, pose: over(G.pose, changes), root: r });

const HEAD_OUT: Pose = { spine: [45, 0, 0], chest: [25, 0, 0], head: [15, 0, 0], thighL: [-40, 0, 0], shinL: [40, 0, 0], thighR: [30, 0, 0] };
const BASH_WIND: Pose = { spine: [-25, 0, 0], chest: [-15, 0, 0], head: [-20, 0, 0], thighR: [-30, 0, 0], shinR: [40, 0, 0] };
const BASH_OUT: Pose = { spine: [60, 0, 0], chest: [25, 0, 0], head: [20, 0, 0], thighL: [-60, 0, 0], shinL: [50, 0, 0], thighR: [40, 0, 0], shinR: [10, 0, 0] };
const HORN_UP: Pose = { spine: [4, 0, 0], chest: [0, 0, 0], head: [6, 0, 0], upperArmL: [-40, 0, -30], upperArmR: [-40, 0, 30] };
const TAIL_OUT: Pose = { spine: [30, 0, 0], tail1: [25, 0, 0], tail2: [-30, 0, 0] };

const extra: Record<string, AttackAnim> = {
  claw: { id: 'claw', startup: 4, active: 3, recovery: 9, hits: [{ bone: 'handL', radius: 155 }], keys: [
    g(1), k(2, { chest: [0, -15, 0] }),
    k(4, { chest: [14, -25, 0], upperArmL: [-40, 0, -15], foreArmL: [-12, 0, 0] }, [0, 0, 145]),
    k(6, { chest: [12, -32, 0], upperArmL: [-25, 0, -30], foreArmL: [-10, 0, 0] }, [0, 0, 115]), g(15),
  ] },
  // Il soffio parte dalla bocca. Il contraccolpo rialza il muso.
  fireBreath: { id: 'fireBreath', startup: 12, active: 2, recovery: 22, hits: [], keys: [
    g(1), k(8, { spine: [-13, 0, 0], head: [-12, 0, 0], tail1: [18, 0, 0] }, [0, -35, -45]),
    k(12, { spine: [12, 0, 0], head: [-10, 0, 0], tail2: [20, 0, 0] }, [0, -25, 35]),
    k(16, { spine: [-6, 0, 0], head: [-18, 0, 0] }, [0, 0, -60]), g(35),
  ] },
  emberRush: { id: 'emberRush', startup: 9, active: 7, recovery: 19, hits: [{ bone: 'head', at: .65, radius: 235 }], keys: [
    g(1), k(6, BASH_WIND, [0, -50, -85]),
    k(9, { ...HEAD_OUT, tail1: [-8, 0, 0], tail2: [-22, 0, 0] }, [0, 40, 145]),
    k(15, { ...HEAD_OUT, tail1: [8, 0, 0], tail2: [-18, 0, 0] }, [0, 40, 160]), g(34),
  ] },
  flareRise: { id: 'flareRise', startup: 6, active: 9, recovery: 20, hits: [{ bone: 'head', at: .93, radius: 205 }], keys: [
    g(1), k(4, { spine: [24, 0, 0], tail1: [20, 0, 0] }, [0, -75, 0]),
    k(6, { ...HORN_UP, tail1: [-27, 0, 0], tail2: [-30, 0, 0] }, [0, 195, 40]),
    k(14, { ...HORN_UP, head: [-18, 0, 0], tail1: [-45, 0, 0] }, [0, 150, 60]), g(34),
  ] },
  // Testata: il testone è l'arma migliore del draghetto.
  headbutt: { id: 'headbutt', startup: 7, active: 4, recovery: 16, hits: [{ bone: 'head', radius: 230, at: 0.45 }], keys: [
    g(1), k(4, { spine: [-10, 0, 0], head: [-10, 0, 0] }, [0, -10, -40]), k(7, HEAD_OUT, [0, -65, 245]), k(10, HEAD_OUT, [0, -65, 245]), k(20, { spine: [15, 0, 0] }, [0, -10, 40]), g(27),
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
    g(1), k(5, { spine: [15, 0, 0], tail1: [15, 0, 0] }, [0, -20, 0]),
    k(8, { hips: [0, 90, 0], spine: [15, 0, 0], tail1: [-10, 0, 0] }, [0, -20, 0]),
    k(14, { hips: [0, 270, 0], spine: [15, 0, 0], tail1: [-10, 0, 0] }, [0, -20, 0]),
    k(19, { hips: [0, 450, 0], spine: [15, 0, 0], tail1: [-10, 0, 0] }, [0, -20, 0]),
    k(28, { hips: [0, 675, 0] }), k(37, { hips: [0, 720, 0] }),
  ] },
};

export const CHIBI: Rig = {
  id: 'chibi',
  bones: BONES,
  body: { halfWidth: 300, height: 1500, crouchHeight: 1100 },
  states: { ...Object.fromEntries(Object.entries(BIPED.states).map(([k, v]) => [k, { pose: v.pose, root: root(v.root) }])) as Rig['states'], guard: G },
  walk: (p, run) => {
    const w = BIPED.walk(p, run);
    return { pose: w.pose, root: root(w.root) };
  },
  attacks: { ...Object.fromEntries(Object.entries(BIPED.attacks).map(([id, a]) => [id, attackOf(a)])), ...extra },
};
