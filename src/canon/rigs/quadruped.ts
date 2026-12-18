import { guardKey, over, type AttackAnim, type BoneDef, type Pose, type Rig, type Vec3 } from '../rig';

/**
 * Corporatura QUADRUPEDE (lupo, felino, cane...). Bacino dietro, petto davanti.
 * Il bacino con X negativa solleva la parte anteriore (si impenna), con X positiva la abbassa.
 * Collo e testa con X positiva si abbassano; mascella con X positiva si apre; coda con X positiva si alza.
 */
const side = (s: 'L' | 'R', x: number): BoneDef[] => [
  { name: `frontUpper${s}`, parent: 'chest', offset: [x * 0.95, -70, 180], tip: [0, -350, -30], radius: 85 },
  { name: `frontLower${s}`, parent: `frontUpper${s}`, offset: [0, -350, -30], tip: [0, -330, 20], radius: 60 },
  { name: `frontPaw${s}`, parent: `frontLower${s}`, offset: [0, -330, 20], tip: [0, -50, 90], radius: 50 },
  { name: `thigh${s}`, parent: 'hips', offset: [x, -60, 40], tip: [0, -330, 110], radius: 110 },
  { name: `shin${s}`, parent: `thigh${s}`, offset: [0, -330, 110], tip: [0, -300, -140], radius: 70 },
  { name: `paw${s}`, parent: `shin${s}`, offset: [0, -300, -140], tip: [0, -40, 110], radius: 50 },
];

const BONES: BoneDef[] = [
  { name: 'hips', parent: null, offset: [0, 780, -300], tip: [0, 40, 0], radius: 160 },
  { name: 'spine', parent: 'hips', offset: [0, 40, 0], tip: [0, 40, 380], radius: 170 },
  { name: 'chest', parent: 'spine', offset: [0, 40, 380], tip: [0, 20, 280], radius: 190 },
  { name: 'neck', parent: 'chest', offset: [0, 20, 280], tip: [0, 200, 140], radius: 110 },
  { name: 'head', parent: 'neck', offset: [0, 200, 140], tip: [0, -40, 320], radius: 125 },
  { name: 'jaw', parent: 'head', offset: [0, -75, 40], tip: [0, -15, 250], radius: 55 },
  { name: 'tail1', parent: 'hips', offset: [0, 60, -120], tip: [0, -80, -300], radius: 70 },
  { name: 'tail2', parent: 'tail1', offset: [0, -80, -300], tip: [0, -120, -280], radius: 55 },
  ...side('L', 140),
  ...side('R', -140),
];

const GUARD: Pose = {
  neck: [15, 0, 0], head: [5, 0, 0], tail1: [25, 0, 0], tail2: [10, 0, 0],
  frontUpperL: [-8, 0, 0], frontLowerL: [5, 0, 0], frontUpperR: [5, 0, 0], frontLowerR: [5, 0, 0],
  thighL: [-10, 0, 0], shinL: [5, 0, 0], thighR: [5, 0, 0], shinR: [5, 0, 0],
};
const GR: Vec3 = [0, -30, 0];
const G = { pose: GUARD, root: GR };
const g = (f: number) => guardKey(G, f);
const k = (frame: number, changes: Pose, root: Vec3 = GR) => ({ frame, pose: over(GUARD, changes), root });

const OPEN: Pose = { neck: [-10, 0, 0], head: [-15, 0, 0], jaw: [40, 0, 0] };
const SNAP: Pose = { neck: [35, 0, 0], head: [10, 0, 0], jaw: [0, 0, 0], frontUpperL: [-25, 0, 0], frontUpperR: [-15, 0, 0] };
const SWIPE_UP: Pose = { hips: [-15, 0, 0], frontUpperR: [-40, 0, 0], frontLowerR: [90, 0, 0], neck: [0, 0, 0] };
const SWIPE_OUT: Pose = { hips: [-12, 0, 0], frontUpperR: [-95, 0, 0], frontLowerR: [0, 0, 0], frontPawR: [-20, 0, 0], neck: [20, 0, 0] };
const REAR: Pose = { hips: [-55, 0, 0], neck: [-20, 0, 0], head: [-20, 0, 0], jaw: [30, 0, 0], frontUpperL: [-130, 0, 0], frontLowerL: [20, 0, 0], frontUpperR: [-140, 0, 0], frontLowerR: [15, 0, 0], thighL: [30, 0, 0], thighR: [40, 0, 0], tail1: [-10, 0, 0] };
const LOW: Pose = { neck: [60, 0, 0], head: [20, 0, 0], jaw: [0, 0, 0], frontUpperL: [-30, 0, 0], frontLowerL: [40, 0, 0], frontUpperR: [-20, 0, 0], frontLowerR: [40, 0, 0] };
const CROUCHED: Pose = { thighL: [-50, 0, 0], shinL: [60, 0, 0], thighR: [-45, 0, 0], shinR: [60, 0, 0], frontUpperL: [-30, 0, 0], frontLowerL: [50, 0, 0], frontUpperR: [-25, 0, 0], frontLowerR: [50, 0, 0], neck: [25, 0, 0] };
const STRETCH: Pose = { neck: [0, 0, 0], head: [5, 0, 0], jaw: [35, 0, 0], frontUpperL: [-80, 0, 0], frontLowerL: [0, 0, 0], frontUpperR: [-75, 0, 0], frontLowerR: [0, 0, 0], thighL: [60, 0, 0], shinL: [0, 0, 0], thighR: [55, 0, 0], shinR: [0, 0, 0], tail1: [0, 0, 0] };
const KICK_BACK: Pose = { hips: [15, 0, 0], neck: [40, 0, 0], thighL: [75, 0, 0], shinL: [-40, 0, 0], thighR: [70, 0, 0], shinR: [-40, 0, 0], frontUpperL: [-30, 0, 0], frontUpperR: [-30, 0, 0], tail1: [50, 0, 0] };
const CURL: Pose = { neck: [60, 0, 0], head: [40, 0, 0], tail1: [-60, 0, 0], tail2: [-40, 0, 0], frontUpperL: [-80, 0, 0], frontLowerL: [100, 0, 0], frontUpperR: [-80, 0, 0], frontLowerR: [100, 0, 0], thighL: [-90, 0, 0], shinL: [90, 0, 0], thighR: [-90, 0, 0], shinR: [90, 0, 0] };
const DIVE: Pose = { hips: [35, 0, 0], neck: [10, 0, 0], frontUpperL: [-30, 0, 0], frontLowerL: [0, 0, 0], frontUpperR: [-25, 0, 0], frontLowerR: [0, 0, 0], thighL: [40, 0, 0], thighR: [45, 0, 0], tail1: [40, 0, 0] };
const LEAP: Pose = { hips: [-70, 0, 0], neck: [-10, 0, 0], jaw: [35, 0, 0], frontUpperL: [-120, 0, 0], frontLowerL: [0, 0, 0], frontUpperR: [-110, 0, 0], frontLowerR: [0, 0, 0], thighL: [40, 0, 0], shinL: [0, 0, 0], thighR: [35, 0, 0], shinR: [0, 0, 0] };
const HOWL: Pose = { hips: [-25, 0, 0], neck: [-50, 0, 0], head: [-40, 0, 0], jaw: [45, 0, 0], thighL: [-60, 0, 0], shinL: [80, 0, 0], thighR: [-55, 0, 0], shinR: [80, 0, 0], tail1: [-10, 0, 0] };
const HOLD: Pose = { neck: [30, 0, 0], head: [15, 0, 0], jaw: [5, 0, 0] };
const SNAP_UP: Pose = { neck: [-70, 0, 0], head: [-60, 0, 0], jaw: [10, 0, 0], hips: [-15, 0, 0] };

const attacks: Record<string, AttackAnim> = {
  bite: { id: 'bite', startup: 4, active: 3, recovery: 12, hits: [{ bone: 'head', radius: 175 }], keys: [
    g(1), k(2, OPEN, [0, -20, -40]), k(4, SNAP, [0, -50, 140]), k(6, SNAP, [0, -50, 140]), g(18),
  ] },
  pawSwipe: { id: 'pawSwipe', startup: 7, active: 3, recovery: 16, hits: [{ bone: 'frontPawR', radius: 190 }], keys: [
    g(1), k(4, SWIPE_UP, [0, -20, -30]), k(7, SWIPE_OUT, [0, -20, 90]), k(9, SWIPE_OUT, [0, -20, 90]), g(25),
  ] },
  rearUp: { id: 'rearUp', startup: 10, active: 5, recovery: 24, hits: [{ bone: 'frontPawL', radius: 200 }, { bone: 'frontPawR', radius: 200 }, { bone: 'head', radius: 180 }], keys: [
    g(1), k(6, CROUCHED, [0, -150, 0]), k(10, REAR, [0, 0, 0]), k(14, REAR, [0, 0, 0]), g(38),
  ] },
  lowBite: { id: 'lowBite', startup: 6, active: 3, recovery: 14, hits: [{ bone: 'head', radius: 180 }], keys: [
    g(1), k(3, { ...OPEN, neck: [40, 0, 0] }, [0, -100, -20]), k(6, LOW, [0, -150, 120]), k(8, LOW, [0, -150, 120]), g(22),
  ] },
  pounce: { id: 'pounce', startup: 14, active: 6, recovery: 26, hits: [{ bone: 'head', radius: 220 }, { bone: 'frontPawR', radius: 180 }], keys: [
    g(1), k(9, CROUCHED, [0, -200, -120]), k(14, STRETCH, [0, 80, 330]), k(19, STRETCH, [0, 40, 380]), k(30, CROUCHED, [0, -120, 200]), g(45),
  ] },
  hindKick: { id: 'hindKick', startup: 9, active: 4, recovery: 18, hits: [{ bone: 'pawL', radius: 190 }, { bone: 'pawR', radius: 190 }], keys: [
    g(1), k(5, { thighL: [-50, 0, 0], shinL: [80, 0, 0], thighR: [-45, 0, 0], shinR: [80, 0, 0], neck: [30, 0, 0] }, [0, -60, 30]), k(9, KICK_BACK, [0, 20, 60]), k(12, KICK_BACK, [0, 20, 60]), g(30),
  ] },
  spinRoll: { id: 'spinRoll', startup: 6, active: 12, recovery: 14, hits: [{ bone: 'head', radius: 210 }, { bone: 'tail2', radius: 190 }], keys: [
    g(1), k(5, { ...CURL, hips: [0, 0, 0] }, [0, 200, 150]), k(17, { ...CURL, hips: [360, 0, 0] }, [0, 200, 150]), g(31),
  ] },
  sweep: { id: 'sweep', startup: 10, active: 8, recovery: 26, hits: [{ bone: 'tail2', radius: 240 }, { bone: 'head', radius: 200 }], keys: [
    g(1), k(6, CROUCHED, [0, -200, 0]), k(10, { ...CROUCHED, hips: [0, 30, 0] }, [0, -220, 150]), k(17, { ...CROUCHED, hips: [0, 360, 0] }, [0, -220, 150]), g(43),
  ] },
  divePounce: { id: 'divePounce', startup: 8, active: 26, recovery: 14, hits: [{ bone: 'frontPawL', radius: 210 }, { bone: 'frontPawR', radius: 210 }], keys: [
    g(1), k(6, CURL, [0, 200, 100]), k(8, DIVE, [0, 250, 150]), k(33, DIVE, [0, 250, 150]), g(47),
  ] },
  leapUp: { id: 'leapUp', startup: 4, active: 15, recovery: 10, hits: [{ bone: 'head', radius: 220 }, { bone: 'frontPawR', radius: 190 }], keys: [
    g(1), k(3, CROUCHED, [0, -150, 0]), k(4, LEAP, [0, 0, 300]), k(18, LEAP, [0, 0, 300]), k(28, CURL, [0, 150, 150]),
  ] },
  snapUp: { id: 'snapUp', startup: 6, active: 4, recovery: 16, hits: [{ bone: 'head', radius: 210 }], keys: [
    g(1), k(3, { neck: [40, 0, 0], head: [20, 0, 0], jaw: [40, 0, 0] }, [0, 0, 0]), k(6, SNAP_UP, [0, 60, 0]), k(9, SNAP_UP, [0, 60, 0]), g(25),
  ] },
  howl: { id: 'howl', startup: 14, active: 2, recovery: 26, hits: [], keys: [
    g(1), k(8, { neck: [40, 0, 0], head: [20, 0, 0] }, [0, -60, 0]), k(14, HOWL, [0, -80, -60]), k(24, HOWL, [0, -80, -60]), g(41),
  ] },
  grab: { id: 'grab', startup: 6, active: 3, recovery: 24, hits: [{ bone: 'head', radius: 190 }], keys: [
    g(1), k(3, OPEN, [0, -20, -20]), k(6, SNAP, [0, -50, 160]), k(8, SNAP, [0, -50, 160]), k(20, HOLD, [0, -30, 60]), g(32),
  ] },
  tossF: { id: 'tossF', startup: 12, active: 1, recovery: 18, hits: [], keys: [
    k(1, HOLD, GR), k(7, { neck: [-40, 0, 0], head: [-30, 0, 0], hips: [-10, 0, 0] }, [0, 0, -60]), k(12, { neck: [35, 0, 0], head: [10, 0, 0], jaw: [40, 0, 0] }, [0, -40, 140]), g(31),
  ] },
};

const S = (changes: Pose, root: Vec3) => ({ pose: over(GUARD, changes), root });

export const QUADRUPED: Rig = {
  id: 'quadruped',
  bones: BONES,
  body: { halfWidth: 460, height: 1250, crouchHeight: 900 },
  states: {
    guard: G,
    crouch: S({ ...CROUCHED, neck: [35, 0, 0], tail1: [5, 0, 0] }, [0, -220, 0]),
    hitstun: S({ hips: [-15, 0, 0], neck: [-35, 0, 0], head: [-20, 0, 0], jaw: [30, 0, 0], frontUpperL: [-50, 0, 0], frontUpperR: [-30, 0, 0], thighL: [30, 0, 0], tail1: [-20, 0, 0] }, [0, 0, -60]),
    shield: S({ ...CROUCHED, neck: [50, 0, 0], head: [30, 0, 0], tail1: [-30, 0, 0] }, [0, -200, -40]),
    air: S({ ...CURL, neck: [10, 0, 0], head: [0, 0, 0], tail1: [10, 0, 0], tail2: [0, 0, 0] }, [0, 150, 0]),
    fall: S({ frontUpperL: [-20, 0, 0], frontUpperR: [-10, 0, 0], thighL: [15, 0, 0], thighR: [25, 0, 0], neck: [-10, 0, 0], tail1: [5, 0, 0] }, [0, 60, 0]),
    jumpsquat: S(CROUCHED, [0, -220, 0]),
    dodge: S(CURL, [0, -200, 0]),
    helpless: S({ neck: [-40, 0, 0], head: [-20, 0, 0], jaw: [30, 0, 0], frontUpperL: [-70, 0, 0], frontUpperR: [-40, 0, 0], thighL: [40, 0, 0], thighR: [10, 0, 0], tail1: [-30, 0, 0] }, [0, 50, 0]),
    ledge: S({ hips: [-75, 0, 0], neck: [-10, 0, 0], frontUpperL: [-150, 0, 0], frontLowerL: [10, 0, 0], frontUpperR: [-150, 0, 0], frontLowerR: [10, 0, 0], thighL: [70, 0, 0], thighR: [60, 0, 0], tail1: [-40, 0, 0] }, [0, 0, -100]),
    holding: S(HOLD, [0, -30, 40]),
    held: S({ hips: [-15, 0, 0], neck: [-40, 0, 0], jaw: [35, 0, 0], frontUpperL: [-60, 0, 0], frontUpperR: [-40, 0, 0], thighL: [30, 0, 0], thighR: [20, 0, 0] }, [0, 60, 0]),
    charge: S(CROUCHED, [0, -200, -120]),
    counter: S({ ...CROUCHED, neck: [45, 0, 0] }, [0, -200, -40]),
  },
  walk: (p, run) => {
    const s = Math.sin(p);
    const a = 25 + run * 30;
    return {
      pose: over(GUARD, {
        frontUpperL: [-8 + s * a, 0, 0], frontLowerL: [5 + Math.max(0, s) * (40 + run * 30), 0, 0],
        frontUpperR: [5 - s * a, 0, 0], frontLowerR: [5 + Math.max(0, -s) * (40 + run * 30), 0, 0],
        thighL: [-10 - s * a, 0, 0], shinL: [5 + Math.max(0, -s) * (30 + run * 30), 0, 0],
        thighR: [5 + s * a, 0, 0], shinR: [5 + Math.max(0, s) * (30 + run * 30), 0, 0],
        hips: [s * run * 8, 0, 0],
        tail1: [25 - run * 15, s * 12, 0],
        neck: [15 + run * 15, 0, 0],
      }),
      root: [0, GR[1] - Math.abs(s) * (15 + run * 50), 0],
    };
  },
  attacks,
};
