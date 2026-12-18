import { guardKey, over, type AttackAnim, type BoneDef, type Pose, type Rig, type Vec3 } from '../rig';

/**
 * Corporatura DINOSAURO (bipede con coda, testa grande e braccine).
 * Corpo orizzontale: la testa punta in avanti (+z), la coda indietro (−z).
 * Promemoria segni: collo e testa con X positiva si abbassano, con X negativa si alzano;
 * la coda con X positiva si alza; mascella con X positiva si apre.
 */
const side = (s: 'L' | 'R', x: number): BoneDef[] => [
  { name: `arm${s}`, parent: 'chest', offset: [x * 0.9, -80, 120], tip: [0, -180, 80], radius: 50 },
  { name: `claw${s}`, parent: `arm${s}`, offset: [0, -180, 80], tip: [0, -110, 110], radius: 40 },
  { name: `thigh${s}`, parent: 'hips', offset: [x, -40, 40], tip: [0, -420, 120], radius: 140 },
  { name: `shin${s}`, parent: `thigh${s}`, offset: [0, -420, 120], tip: [0, -450, -160], radius: 90 },
  { name: `foot${s}`, parent: `shin${s}`, offset: [0, -450, -160], tip: [0, -80, 260], radius: 70 },
];

const BONES: BoneDef[] = [
  { name: 'hips', parent: null, offset: [0, 1000, 0], tip: [0, 80, 60], radius: 220 },
  { name: 'torso', parent: 'hips', offset: [0, 80, 60], tip: [0, 150, 300], radius: 240 },
  { name: 'chest', parent: 'torso', offset: [0, 150, 300], tip: [0, 80, 200], radius: 210 },
  { name: 'neck', parent: 'chest', offset: [0, 80, 200], tip: [0, 230, 120], radius: 130 },
  { name: 'head', parent: 'neck', offset: [0, 230, 120], tip: [0, -20, 360], radius: 150 },
  { name: 'jaw', parent: 'head', offset: [0, -90, 40], tip: [0, -10, 300], radius: 80 },
  { name: 'tail1', parent: 'hips', offset: [0, 30, -120], tip: [0, -40, -380], radius: 160 },
  { name: 'tail2', parent: 'tail1', offset: [0, -40, -380], tip: [0, -60, -330], radius: 110 },
  { name: 'tail3', parent: 'tail2', offset: [0, -60, -330], tip: [0, -50, -300], radius: 70 },
  ...side('L', 190),
  ...side('R', -190),
];

const GUARD: Pose = {
  torso: [-5, 0, 0], neck: [10, 0, 0], head: [5, 0, 0], tail1: [8, 0, 0], tail2: [5, 0, 0],
  armL: [-30, 0, 0], armR: [-30, 0, 0],
  thighL: [-15, 0, 0], shinL: [10, 0, 0], footL: [5, 0, 0], thighR: [5, 0, 0], shinR: [10, 0, 0], footR: [-5, 0, 0],
};
const GR: Vec3 = [0, -30, 0];
const G = { pose: GUARD, root: GR };
const g = (f: number) => guardKey(G, f);
const k = (frame: number, changes: Pose, root: Vec3 = GR) => ({ frame, pose: over(GUARD, changes), root });

const BITE_OPEN: Pose = { neck: [-15, 0, 0], head: [-15, 0, 0], jaw: [35, 0, 0] };
const BITE_SHUT: Pose = { neck: [35, 0, 0], head: [10, 0, 0], jaw: [0, 0, 0], torso: [8, 0, 0], tail1: [20, 0, 0] };
const CHOMP_WIND: Pose = { torso: [-15, 0, 0], neck: [-40, 0, 0], head: [-20, 0, 0], jaw: [45, 0, 0], tail1: [-10, 0, 0], thighL: [5, 0, 0], thighR: [20, 0, 0] };
const CHOMP_OUT: Pose = { torso: [15, 0, 0], neck: [40, 0, 0], head: [15, 0, 0], jaw: [0, 0, 0], tail1: [30, 0, 0], tail2: [10, 0, 0], thighL: [-45, 0, 0], shinL: [30, 0, 0], thighR: [25, 0, 0] };
const TOSS_LOW: Pose = { torso: [10, 0, 0], neck: [45, 0, 0], head: [30, 0, 0], jaw: [20, 0, 0] };
const TOSS_UP: Pose = { torso: [-20, 0, 0], neck: [-65, 0, 0], head: [-50, 0, 0], jaw: [25, 0, 0], tail1: [-15, 0, 0] };
const STOMP_LIFT: Pose = { thighL: [-70, 0, 0], shinL: [80, 0, 0], torso: [-8, 0, 0] };
const STOMP_DOWN: Pose = { thighL: [-50, 0, 0], shinL: [15, 0, 0], footL: [10, 0, 0], torso: [10, 0, 0], neck: [20, 0, 0] };
const TAIL_LOW: Pose = { tail1: [-25, 0, 0], tail2: [-15, 0, 0], torso: [10, 0, 0], neck: [20, 0, 0] };
const TAIL_HIGH: Pose = { tail1: [35, 0, 0], tail2: [15, 0, 0], tail3: [10, 0, 0], torso: [-10, 0, 0], neck: [0, 0, 0] };
const RAM: Pose = { torso: [15, 0, 0], neck: [45, 0, 0], head: [30, 0, 0], jaw: [0, 0, 0], tail1: [25, 0, 0], thighL: [-50, 0, 0], shinL: [30, 0, 0], thighR: [35, 0, 0], shinR: [20, 0, 0] };
const TUCK: Pose = { thighL: [-80, 0, 0], shinL: [100, 0, 0], thighR: [-70, 0, 0], shinR: [100, 0, 0] };
const FEET_DOWN: Pose = { thighL: [-30, 0, 0], shinL: [10, 0, 0], footL: [20, 0, 0], thighR: [-25, 0, 0], shinR: [10, 0, 0], footR: [20, 0, 0], neck: [-20, 0, 0], tail1: [25, 0, 0] };
const ROAR: Pose = { torso: [-20, 0, 0], neck: [-55, 0, 0], head: [-45, 0, 0], jaw: [60, 0, 0], armL: [-60, 0, 0], armR: [-60, 0, 0], tail1: [-10, 0, 0] };
const HOLD: Pose = { neck: [30, 0, 0], head: [20, 0, 0], jaw: [5, 0, 0], torso: [5, 0, 0] };
const SPIN = (y: number): Pose => ({ hips: [0, y, 0], tail1: [20, 0, 0], tail2: [10, 0, 0], ...TUCK });

const attacks: Record<string, AttackAnim> = {
  bite: { id: 'bite', startup: 5, active: 3, recovery: 12, hits: [{ bone: 'head', radius: 190 }], keys: [
    g(1), k(3, BITE_OPEN, [0, -30, -40]), k(5, BITE_SHUT, [0, -60, 140]), k(7, BITE_SHUT, [0, -60, 140]), g(19),
  ] },
  chomp: { id: 'chomp', startup: 16, active: 4, recovery: 30, hits: [{ bone: 'head', radius: 240 }, { bone: 'jaw', radius: 170 }], keys: [
    g(1), k(11, CHOMP_WIND, [0, -40, -120]), k(16, CHOMP_OUT, [0, -120, 320]), k(19, CHOMP_OUT, [0, -120, 320]), k(32, { neck: [25, 0, 0] }, [0, -60, 150]), g(49),
  ] },
  headToss: { id: 'headToss', startup: 8, active: 5, recovery: 18, hits: [{ bone: 'head', radius: 220 }], keys: [
    g(1), k(5, TOSS_LOW, [0, -90, 40]), k(8, TOSS_UP, [0, 40, 0]), k(12, TOSS_UP, [0, 40, 0]), g(30),
  ] },
  stompLow: { id: 'stompLow', startup: 7, active: 3, recovery: 16, hits: [{ bone: 'footL', radius: 200 }], keys: [
    g(1), k(4, STOMP_LIFT, [0, 0, 0]), k(7, STOMP_DOWN, [0, -80, 80]), k(9, STOMP_DOWN, [0, -80, 80]), g(25),
  ] },
  tailSwipe: { id: 'tailSwipe', startup: 9, active: 4, recovery: 18, hits: [{ bone: 'tail3', radius: 230 }, { bone: 'tail2', radius: 170 }], keys: [
    g(1), k(5, TAIL_LOW, [0, -40, 40]), k(9, TAIL_HIGH, [0, -20, -100]), k(12, TAIL_HIGH, [0, -20, -100]), g(30),
  ] },
  tailSpin: { id: 'tailSpin', startup: 8, active: 12, recovery: 16, hits: [{ bone: 'tail3', radius: 240 }, { bone: 'head', radius: 190 }], keys: [
    g(1), k(5, SPIN(0), [0, 60, 0]), k(8, SPIN(40), [0, 120, 0]), k(19, SPIN(360), [0, 120, 0]), g(35),
  ] },
  lungeRam: { id: 'lungeRam', startup: 7, active: 14, recovery: 16, hits: [{ bone: 'head', radius: 230 }, { bone: 'chest', radius: 230, at: 0.5 }], keys: [
    g(1), k(5, RAM, [0, -80, -40]), k(7, RAM, [0, -80, 150]), k(20, RAM, [0, -80, 200]), g(36),
  ] },
  stompBoth: { id: 'stompBoth', startup: 10, active: 24, recovery: 16, hits: [{ bone: 'footL', radius: 210 }, { bone: 'footR', radius: 210 }], keys: [
    g(1), k(6, TUCK, [0, 250, 0]), k(10, FEET_DOWN, [0, 0, 40]), k(33, FEET_DOWN, [0, 0, 40]), g(49),
  ] },
  leapSpin: { id: 'leapSpin', startup: 5, active: 16, recovery: 10, hits: [{ bone: 'tail3', radius: 230 }, { bone: 'head', radius: 220 }], keys: [
    g(1), k(4, { ...TUCK, neck: [-30, 0, 0] }, [0, 0, 0]), k(5, { ...TUCK, hips: [0, 0, 0], neck: [-40, 0, 0] }, [0, 300, 0]), k(20, { ...TUCK, hips: [-360, 0, 0] }, [0, 300, 0]), k(30, { ...TUCK, hips: [-360, 0, 0] }, [0, 0, 0]),
  ] },
  roar: { id: 'roar', startup: 14, active: 2, recovery: 26, hits: [], keys: [
    g(1), k(9, { neck: [30, 0, 0], head: [20, 0, 0], torso: [10, 0, 0] }, [0, -80, -40]), k(14, ROAR, [0, 20, 40]), k(24, ROAR, [0, 20, 40]), g(41),
  ] },
  grab: { id: 'grab', startup: 7, active: 3, recovery: 24, hits: [{ bone: 'head', radius: 200 }], keys: [
    g(1), k(4, BITE_OPEN, [0, -30, -20]), k(7, BITE_SHUT, [0, -60, 160]), k(9, BITE_SHUT, [0, -60, 160]), k(20, HOLD, [0, -30, 60]), g(33),
  ] },
  tossF: { id: 'tossF', startup: 12, active: 1, recovery: 18, hits: [], keys: [
    k(1, HOLD, GR), k(7, { neck: [-35, 0, 0], head: [-35, 0, 0], torso: [-10, 0, 0] }, [0, -30, -60]), k(12, { neck: [35, 0, 0], head: [10, 0, 0], jaw: [35, 0, 0] }, [0, -60, 140]), g(31),
  ] },
};

const S = (changes: Pose, root: Vec3) => ({ pose: over(GUARD, changes), root });

export const SAURIAN: Rig = {
  id: 'saurian',
  bones: BONES,
  body: { halfWidth: 420, height: 1750, crouchHeight: 1250 },
  states: {
    guard: G,
    crouch: S({ torso: [10, 0, 0], neck: [30, 0, 0], head: [15, 0, 0], thighL: [-60, 0, 0], shinL: [80, 0, 0], footL: [-20, 0, 0], thighR: [-45, 0, 0], shinR: [80, 0, 0], footR: [-20, 0, 0] }, [0, -300, 0]),
    hitstun: S({ torso: [-15, 0, 0], neck: [-35, 0, 0], head: [-30, 0, 0], jaw: [30, 0, 0], tail1: [-20, 0, 0], armL: [-80, 0, 0], armR: [-80, 0, 0] }, [0, -40, -60]),
    shield: S({ torso: [20, 0, 0], neck: [45, 0, 0], head: [40, 0, 0], tail1: [-15, 0, 0], thighL: [-50, 0, 0], shinL: [70, 0, 0], thighR: [-30, 0, 0], shinR: [70, 0, 0] }, [0, -230, -40]),
    air: S({ ...TUCK, tail1: [15, 0, 0], neck: [-10, 0, 0] }, [0, 150, 0]),
    fall: S({ thighL: [-25, 0, 0], shinL: [30, 0, 0], thighR: [0, 0, 0], shinR: [20, 0, 0], tail1: [-5, 0, 0], neck: [-15, 0, 0], armL: [-60, 0, 0], armR: [-60, 0, 0] }, [0, 60, 0]),
    jumpsquat: S({ torso: [10, 0, 0], neck: [25, 0, 0], thighL: [-55, 0, 0], shinL: [80, 0, 0], thighR: [-45, 0, 0], shinR: [80, 0, 0] }, [0, -260, 0]),
    dodge: S({ torso: [20, 0, 0], neck: [55, 0, 0], head: [30, 0, 0], ...TUCK }, [0, -280, 0]),
    helpless: S({ neck: [-45, 0, 0], head: [-30, 0, 0], jaw: [30, 0, 0], armL: [-100, 0, 0], armR: [-100, 0, 0], thighL: [-40, 0, 0], thighR: [20, 0, 0], tail1: [-20, 0, 0] }, [0, 50, 0]),
    ledge: S({ hips: [-65, 0, 0], neck: [-15, 0, 0], head: [10, 0, 0], jaw: [10, 0, 0], thighL: [50, 0, 0], thighR: [40, 0, 0], tail1: [-30, 0, 0] }, [0, -150, -150]),
    holding: S(HOLD, [0, -30, 40]),
    held: S({ torso: [-15, 0, 0], neck: [-40, 0, 0], head: [-30, 0, 0], jaw: [35, 0, 0], armL: [-90, 0, 0], armR: [-90, 0, 0], thighL: [-20, 0, 0], thighR: [10, 0, 0] }, [0, 60, 0]),
    charge: S(CHOMP_WIND, [0, -40, -120]),
    counter: S({ torso: [20, 0, 0], neck: [45, 0, 0], head: [40, 0, 0] }, [0, -200, -40]),
  },
  walk: (p, run) => {
    const s = Math.sin(p);
    const a = 22 + run * 25;
    return {
      pose: over(GUARD, {
        torso: [-5 + run * 10, 0, 0],
        thighL: [-15 + s * a, 0, 0], shinL: [10 + Math.max(0, -s) * (35 + run * 30), 0, 0],
        thighR: [5 - s * a, 0, 0], shinR: [10 + Math.max(0, s) * (35 + run * 30), 0, 0],
        tail1: [8 + run * 10, s * (8 + run * 6), 0], tail2: [5, s * 10, 0],
        neck: [10 + run * 15 + Math.abs(s) * 6, 0, 0],
      }),
      root: [0, GR[1] - Math.abs(s) * (30 + run * 30), 0],
    };
  },
  attacks,
};
