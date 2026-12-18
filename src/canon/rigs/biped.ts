import { guardKey, over, type AttackAnim, type BoneDef, type Pose, type Rig, type Vec3 } from '../rig';

/**
 * Corporatura UMANA (1,80 m). Le braccia a riposo pendono lungo i fianchi.
 */
const arm = (side: 'L' | 'R', x: number): BoneDef[] => [
  { name: `upperArm${side}`, parent: 'chest', offset: [x, 200, 0], tip: [0, -290, 0], radius: 55 },
  { name: `foreArm${side}`, parent: `upperArm${side}`, offset: [0, -290, 0], tip: [0, -260, 0], radius: 45 },
  { name: `hand${side}`, parent: `foreArm${side}`, offset: [0, -260, 0], tip: [0, -90, 0], radius: 50 },
];
const leg = (side: 'L' | 'R', x: number): BoneDef[] => [
  { name: `thigh${side}`, parent: 'hips', offset: [x, -50, 0], tip: [0, -450, 0], radius: 80 },
  { name: `shin${side}`, parent: `thigh${side}`, offset: [0, -450, 0], tip: [0, -430, 0], radius: 60 },
  { name: `foot${side}`, parent: `shin${side}`, offset: [0, -430, 0], tip: [0, -40, 140], radius: 45 },
];

const BONES: BoneDef[] = [
  { name: 'hips', parent: null, offset: [0, 1000, 0], tip: [0, 100, 0], radius: 140 },
  { name: 'spine', parent: 'hips', offset: [0, 100, 0], tip: [0, 200, 0], radius: 130 },
  { name: 'chest', parent: 'spine', offset: [0, 200, 0], tip: [0, 220, 0], radius: 150 },
  { name: 'head', parent: 'chest', offset: [0, 250, 0], tip: [0, 180, 0], radius: 110 },
  ...arm('L', 190),
  ...arm('R', -190),
  ...leg('L', 100),
  ...leg('R', -100),
];

/** Guardia: braccia alzate davanti al viso, ginocchia appena piegate. */
const GUARD: Pose = {
  spine: [5, 0, 0],
  upperArmL: [-45, 0, -10], foreArmL: [-95, 0, 0],
  upperArmR: [-35, 0, 10], foreArmR: [-105, 0, 0],
  thighL: [-18, 0, 0], shinL: [22, 0, 0],
  thighR: [12, 0, 0], shinR: [14, 0, 0],
};
const GR: Vec3 = [0, -30, 0];
const G = { pose: GUARD, root: GR };
const g = (f: number) => guardKey(G, f);
const k = (frame: number, changes: Pose, root: Vec3 = GR) => ({ frame, pose: over(GUARD, changes), root });

const JAB_OUT: Pose = { chest: [0, -13, 0], upperArmL: [-92, 0, -4], foreArmL: [0, 0, 0] };
const JAB2_OUT: Pose = { chest: [0, 18, 0], upperArmR: [-90, 0, 4], foreArmR: [0, 0, 0], thighL: [-35, 0, 0], shinL: [35, 0, 0] };
const HOOK_OUT: Pose = {
  spine: [22, 0, 0], chest: [0, 15, 0], upperArmR: [-72, 0, 6], foreArmR: [-12, 0, 0],
  thighL: [-45, 0, 0], shinL: [55, 0, 0], thighR: [25, 0, 0], shinR: [25, 0, 0],
};
const LOW_OUT: Pose = { spine: [-8, 0, 0], thighL: [-38, 0, 0], shinL: [0, 0, 0], footL: [10, 0, 0], thighR: [22, 0, 0], shinR: [28, 0, 0] };
const KICK_OUT: Pose = { spine: [-18, 0, 0], chest: [0, -30, 0], thighR: [-80, 0, 0], shinR: [-2, 0, 0], footR: [20, 0, 0], thighL: [0, 0, 0], shinL: [10, 0, 0] };
const HIGH_KICK: Pose = { spine: [-25, 0, 0], chest: [0, -30, 0], thighR: [-120, 0, 0], shinR: [0, 0, 0], footR: [20, 0, 0], thighL: [5, 0, 0], shinL: [5, 0, 0] };
const UPPER_OUT: Pose = { spine: [-10, 0, 0], chest: [0, 20, 0], upperArmR: [-158, 0, 4], foreArmR: [-5, 0, 0], thighL: [-30, 0, 0], shinL: [20, 0, 0] };
const BACK_OUT: Pose = { spine: [28, 0, 0], head: [-20, 0, 0], thighR: [82, 0, 0], shinR: [4, 0, 0], footR: [-30, 0, 0], thighL: [-20, 0, 0], shinL: [30, 0, 0] };
const STOMP_OUT: Pose = {
  spine: [10, 0, 0], thighL: [-5, 0, 0], shinL: [0, 0, 0], footL: [20, 0, 0], thighR: [-45, 0, 0], shinR: [100, 0, 0],
  upperArmL: [-20, 0, -40], upperArmR: [-20, 0, 40], foreArmL: [-30, 0, 0], foreArmR: [-30, 0, 0],
};
const TUCK: Pose = { thighL: [-110, 0, 0], shinL: [140, 0, 0], thighR: [-100, 0, 0], shinR: [140, 0, 0] };
const HAYMAKER_WIND: Pose = { spine: [-5, 0, 0], chest: [0, -45, 0], upperArmR: [30, 0, 20], foreArmR: [-120, 0, 0], thighL: [-40, 0, 0], shinL: [40, 0, 0], thighR: [30, 0, 0] };
const HAYMAKER_OUT: Pose = { spine: [25, 0, 0], chest: [0, 30, 0], upperArmR: [-85, 0, 0], foreArmR: [0, 0, 0], upperArmL: [-20, 0, -30], foreArmL: [-60, 0, 0], thighL: [-60, 0, 0], shinL: [60, 0, 0], thighR: [35, 0, 0], shinR: [10, 0, 0] };
const OVERHEAD: Pose = { spine: [-12, 0, 0], upperArmL: [-175, 0, -8], foreArmL: [0, 0, 0], upperArmR: [-175, 0, 8], foreArmR: [0, 0, 0], thighL: [-5, 0, 0], shinL: [5, 0, 0], thighR: [-5, 0, 0], shinR: [5, 0, 0] };
const SPLIT: Pose = { spine: [0, 0, 0], thighL: [-88, 0, 0], shinL: [0, 0, 0], thighR: [88, 0, 0], shinR: [0, 0, 0], upperArmL: [-10, 0, -70], upperArmR: [-10, 0, 70], foreArmL: [0, 0, 0], foreArmR: [0, 0, 0] };
const FLYING_KICK: Pose = { spine: [-30, 0, 0], thighR: [-95, 0, 0], shinR: [0, 0, 0], footR: [30, 0, 0], thighL: [-40, 0, 0], shinL: [110, 0, 0], upperArmL: [-60, 0, -40], upperArmR: [10, 0, 40] };
const PALMS: Pose = { spine: [15, 0, 0], upperArmL: [-88, 0, -5], foreArmL: [-5, 0, 0], handL: [-70, 0, 0], upperArmR: [-88, 0, 5], foreArmR: [-5, 0, 0], handR: [-70, 0, 0], thighL: [-45, 0, 0], shinL: [45, 0, 0], thighR: [25, 0, 0] };
const SHOULDER: Pose = { spine: [35, 0, 0], chest: [0, 30, 0], head: [-25, 0, 0], upperArmL: [-30, 0, -20], foreArmL: [-100, 0, 0], upperArmR: [-10, 0, 20], foreArmR: [-90, 0, 0], thighL: [-60, 0, 0], shinL: [50, 0, 0], thighR: [40, 0, 0], shinR: [30, 0, 0] };
const RISING: Pose = { spine: [-5, 0, 0], upperArmR: [-170, 0, 5], foreArmR: [0, 0, 0], upperArmL: [-40, 0, -30], foreArmL: [-80, 0, 0], thighL: [-70, 0, 0], shinL: [90, 0, 0], thighR: [10, 0, 0], shinR: [20, 0, 0] };
const COUNTER: Pose = { spine: [10, 0, 0], upperArmL: [-100, 0, -30], foreArmL: [-80, 0, 0], upperArmR: [-20, 0, 20], foreArmR: [-120, 0, 0], thighL: [-40, 0, 0], shinL: [50, 0, 0], thighR: [20, 0, 0], shinR: [40, 0, 0] };
const DIVE: Pose = { spine: [-20, 0, 0], thighL: [-40, 0, 0], shinL: [0, 0, 0], footL: [30, 0, 0], thighR: [-20, 0, 0], shinR: [30, 0, 0], upperArmL: [-150, 0, -30], upperArmR: [-150, 0, 30] };
const GRAB_OUT: Pose = { spine: [15, 0, 0], upperArmL: [-85, 0, 10], foreArmL: [-10, 0, 0], upperArmR: [-85, 0, -10], foreArmR: [-10, 0, 0], thighL: [-40, 0, 0], shinL: [40, 0, 0] };
const HOLD: Pose = { spine: [10, 0, 0], upperArmL: [-70, 0, 10], foreArmL: [-40, 0, 0], upperArmR: [-70, 0, -10], foreArmR: [-40, 0, 0] };

const A = (a: AttackAnim) => a;

const attacks: Record<string, AttackAnim> = {
  jab: A({ id: 'jab', startup: 4, active: 2, recovery: 10, hits: [{ bone: 'handL', radius: 150 }], keys: [
    g(1), k(2, { chest: [0, 8, 0], upperArmL: [-55, 0, -10], foreArmL: [-110, 0, 0] }, [0, -30, -10]),
    k(4, JAB_OUT, [0, -30, 60]), k(5, JAB_OUT, [0, -30, 60]), k(10, { chest: [0, -8, 0], upperArmL: [-60, 0, -10], foreArmL: [-70, 0, 0] }, [0, -30, 20]), g(15),
  ] }),
  jab2: A({ id: 'jab2', startup: 3, active: 2, recovery: 12, hits: [{ bone: 'handR', radius: 155 }], keys: [
    k(1, JAB_OUT, [0, -30, 60]), k(3, JAB2_OUT, [0, -40, 110]), k(4, JAB2_OUT, [0, -40, 110]), k(10, { chest: [0, 8, 0] }, [0, -30, 40]), g(16),
  ] }),
  jab3: A({ id: 'jab3', startup: 6, active: 3, recovery: 20, hits: [{ bone: 'footR', radius: 190 }], keys: [
    k(1, JAB2_OUT, [0, -40, 110]), k(3, { thighR: [-110, 0, 0], shinR: [120, 0, 0], spine: [-10, 0, 0] }, [0, -20, 60]),
    k(6, HIGH_KICK, [0, 0, 80]), k(8, HIGH_KICK, [0, 0, 80]), k(18, { thighR: [-60, 0, 0], shinR: [90, 0, 0] }, [0, -30, 40]), g(28),
  ] }),
  midPunch: A({ id: 'midPunch', startup: 6, active: 4, recovery: 14, hits: [{ bone: 'handR', radius: 170 }], keys: [
    g(1), k(3, { chest: [0, -15, 0], upperArmR: [-20, 0, 15], foreArmR: [-100, 0, 0] }, [0, -90, -20]),
    k(6, HOOK_OUT, [0, -110, 100]), k(9, HOOK_OUT, [0, -110, 100]), k(16, { spine: [12, 0, 0], chest: [0, 10, 0], upperArmR: [-40, 0, 10], foreArmR: [-80, 0, 0] }, [0, -90, 50]), g(23),
  ] }),
  lowKick: A({ id: 'lowKick', startup: 7, active: 3, recovery: 14, hits: [{ bone: 'footL', radius: 170 }], keys: [
    g(1), k(4, { thighL: [-55, 0, 0], shinL: [80, 0, 0], thighR: [15, 0, 0], shinR: [20, 0, 0] }, [0, -50, 0]),
    k(7, LOW_OUT, [0, -110, 110]), k(9, LOW_OUT, [0, -110, 110]), k(16, { thighL: [-45, 0, 0], shinL: [70, 0, 0] }, [0, -60, 40]), g(23),
  ] }),
  heavyKick: A({ id: 'heavyKick', startup: 9, active: 3, recovery: 20, hits: [{ bone: 'footR', radius: 190 }], keys: [
    g(1), k(5, { spine: [-10, 0, 0], chest: [0, -20, 0], thighR: [-105, 0, 0], shinR: [115, 0, 0], thighL: [-5, 0, 0], shinL: [15, 0, 0] }, [0, -20, -30]),
    k(9, KICK_OUT, [0, -10, -40]), k(11, KICK_OUT, [0, -10, -40]), k(21, { spine: [-5, 0, 0], thighR: [-70, 0, 0], shinR: [100, 0, 0] }, [0, -40, 20]), g(31),
  ] }),
  // Arco dal davanti verso l'alto: prende anche chi è in piedi accanto, come nel genere.
  upper: A({ id: 'upper', startup: 5, active: 6, recovery: 16, hits: [{ bone: 'handR', radius: 180 }, { bone: 'foreArmR', radius: 160, at: 0.5 }], keys: [
    g(1), k(3, { spine: [15, 0, 0], upperArmR: [-10, 0, 10], foreArmR: [-120, 0, 0], thighL: [-50, 0, 0], shinL: [70, 0, 0] }, [0, -160, 0]),
    k(5, { spine: [5, 0, 0], upperArmR: [-80, 0, 10], foreArmR: [-30, 0, 0] }, [0, -60, 40]),
    k(8, UPPER_OUT, [0, 20, 40]), k(10, UPPER_OUT, [0, 20, 40]), k(18, { upperArmR: [-120, 0, 10], foreArmR: [-40, 0, 0] }, [0, -20, 20]), g(26),
  ] }),
  backKick: A({ id: 'backKick', startup: 8, active: 3, recovery: 18, hits: [{ bone: 'footR', radius: 190 }], keys: [
    g(1), k(4, { spine: [15, 0, 0], thighR: [-60, 0, 0], shinR: [110, 0, 0] }, [0, -20, 0]),
    k(8, BACK_OUT, [0, 0, 60]), k(10, BACK_OUT, [0, 0, 60]), k(19, { thighR: [30, 0, 0], shinR: [60, 0, 0] }, [0, -20, 20]), g(28),
  ] }),
  stomp: A({ id: 'stomp', startup: 12, active: 4, recovery: 18, hits: [{ bone: 'footL', radius: 180 }], keys: [
    g(1), k(7, TUCK, [0, 250, 0]), k(12, STOMP_OUT, [0, -20, 40]), k(15, STOMP_OUT, [0, -20, 40]), k(24, { thighL: [-60, 0, 0], shinL: [90, 0, 0] }, [0, 100, 0]), g(33),
  ] }),
  haymaker: A({ id: 'haymaker', startup: 15, active: 3, recovery: 28, hits: [{ bone: 'handR', radius: 210 }], keys: [
    g(1), k(10, HAYMAKER_WIND, [0, -80, -80]), k(15, HAYMAKER_OUT, [0, -120, 260]), k(17, HAYMAKER_OUT, [0, -120, 260]),
    k(30, { spine: [15, 0, 0], upperArmR: [-50, 0, 10], foreArmR: [-60, 0, 0] }, [0, -60, 120]), g(45),
  ] }),
  overhead: A({ id: 'overhead', startup: 10, active: 7, recovery: 26, hits: [{ bone: 'handL', radius: 200 }, { bone: 'handR', radius: 200 }, { bone: 'foreArmR', radius: 170, at: 0.5 }], keys: [
    g(1), k(7, { spine: [25, 0, 0], upperArmL: [-20, 0, -20], foreArmL: [-130, 0, 0], upperArmR: [-20, 0, 20], foreArmR: [-130, 0, 0], ...TUCK, thighL: [-80, 0, 0], thighR: [-70, 0, 0] }, [0, -300, 0]),
    k(10, { spine: [5, 0, 0], upperArmL: [-85, 0, -20], foreArmL: [-30, 0, 0], upperArmR: [-85, 0, 20], foreArmR: [-30, 0, 0] }, [0, -80, 40]),
    k(13, OVERHEAD, [0, 60, 0]), k(16, OVERHEAD, [0, 60, 0]), k(28, { upperArmL: [-120, 0, -10], upperArmR: [-120, 0, 10] }, [0, -20, 0]), g(42),
  ] }),
  splitKick: A({ id: 'splitKick', startup: 10, active: 4, recovery: 26, hits: [{ bone: 'footL', radius: 200 }, { bone: 'footR', radius: 200 }], keys: [
    g(1), k(6, { spine: [15, 0, 0], ...TUCK }, [0, -350, 0]), k(10, SPLIT, [0, -520, 0]), k(13, SPLIT, [0, -520, 0]), k(26, { thighL: [-60, 0, 0], shinL: [80, 0, 0], thighR: [40, 0, 0], shinR: [60, 0, 0] }, [0, -250, 0]), g(39),
  ] }),
  flyingKick: A({ id: 'flyingKick', startup: 7, active: 8, recovery: 20, hits: [{ bone: 'footR', radius: 190 }, { bone: 'shinR', radius: 140, at: 0.5 }], keys: [
    g(1), k(4, { spine: [10, 0, 0], ...TUCK }, [0, 80, 40]), k(7, FLYING_KICK, [0, 180, 160]), k(14, FLYING_KICK, [0, 150, 220]), k(24, { thighL: [-40, 0, 0], shinL: [60, 0, 0] }, [0, -40, 120]), g(34),
  ] }),
  spinKick: A({ id: 'spinKick', startup: 5, active: 10, recovery: 14, hits: [{ bone: 'footR', radius: 180 }], keys: [
    g(1), k(5, { hips: [0, 0, 0], thighR: [-88, 0, 0], shinR: [0, 0, 0], thighL: [-60, 0, 0], shinL: [90, 0, 0] }, [0, 60, 0]),
    k(10, { hips: [0, 180, 0], thighR: [-88, 0, 0], shinR: [0, 0, 0], thighL: [-60, 0, 0], shinL: [90, 0, 0] }, [0, 60, 0]),
    k(14, { hips: [0, 340, 0], thighR: [-88, 0, 0], shinR: [0, 0, 0], thighL: [-60, 0, 0], shinL: [90, 0, 0] }, [0, 60, 0]),
    k(16, { hips: [0, 360, 0], thighR: [-70, 0, 0], shinR: [60, 0, 0] }, [0, 60, 0]), g(28),
  ] }),
  palmBlast: A({ id: 'palmBlast', startup: 12, active: 2, recovery: 22, hits: [], keys: [
    g(1), k(8, { spine: [-10, 0, 0], upperArmL: [-30, 0, -10], foreArmL: [-130, 0, 0], upperArmR: [-30, 0, 10], foreArmR: [-130, 0, 0] }, [0, -60, -60]),
    k(12, PALMS, [0, -80, 80]), k(18, PALMS, [0, -80, 80]), g(35),
  ] }),
  shoulderCharge: A({ id: 'shoulderCharge', startup: 6, active: 16, recovery: 14, hits: [{ bone: 'chest', radius: 280, at: 0.8 }], keys: [
    g(1), k(5, SHOULDER, [0, -80, 150]), k(21, SHOULDER, [0, -80, 150]), g(35),
  ] }),
  risingFist: A({ id: 'risingFist', startup: 4, active: 14, recovery: 10, hits: [{ bone: 'handR', radius: 200 }, { bone: 'chest', radius: 220, at: 0.9 }], keys: [
    g(1), k(3, { spine: [15, 0, 0], upperArmR: [-10, 0, 10], foreArmR: [-120, 0, 0], ...TUCK }, [0, -150, 0]), k(4, RISING, [0, 0, 0]), k(17, RISING, [0, 0, 0]), k(27, { upperArmR: [-150, 0, 10], ...TUCK }, [0, 0, 0]),
  ] }),
  counter: A({ id: 'counter', startup: 4, active: 22, recovery: 16, hits: [], keys: [g(1), k(4, COUNTER, [0, -80, -40]), k(25, COUNTER, [0, -80, -40]), g(41)] }),
  counterStrike: A({ id: 'counterStrike', startup: 3, active: 4, recovery: 20, hits: [{ bone: 'handR', radius: 220 }], keys: [
    k(1, COUNTER, [0, -80, -40]), k(3, HAYMAKER_OUT, [0, -120, 220]), k(6, HAYMAKER_OUT, [0, -120, 220]), g(26),
  ] }),
  diveKick: A({ id: 'diveKick', startup: 8, active: 30, recovery: 14, hits: [{ bone: 'footL', radius: 200 }, { bone: 'shinL', radius: 150, at: 0.4 }], keys: [
    g(1), k(6, TUCK, [0, 200, -60]), k(8, DIVE, [0, 100, 0]), k(37, DIVE, [0, 100, 0]), g(51),
  ] }),
  grab: A({ id: 'grab', startup: 6, active: 3, recovery: 22, hits: [{ bone: 'handL', radius: 170 }, { bone: 'handR', radius: 170 }], keys: [
    g(1), k(4, { spine: [5, 0, 0], upperArmL: [-40, 0, 20], upperArmR: [-40, 0, -20], foreArmL: [-60, 0, 0], foreArmR: [-60, 0, 0] }, [0, -40, 0]),
    k(6, GRAB_OUT, [0, -80, 120]), k(8, GRAB_OUT, [0, -80, 120]), k(18, HOLD, [0, -40, 40]), g(31),
  ] }),
  throwF: A({ id: 'throwF', startup: 10, active: 1, recovery: 16, hits: [], keys: [
    k(1, HOLD, GR), k(6, { ...HOLD, chest: [0, -30, 0], spine: [-5, 0, 0] }, [0, -40, -60]), k(10, PALMS, [0, -60, 140]), g(27),
  ] }),
  throwB: A({ id: 'throwB', startup: 14, active: 1, recovery: 16, hits: [], keys: [
    k(1, HOLD, GR), k(8, { ...HOLD, hips: [0, 90, 0] }, [0, -60, 0]), k(14, { ...HOLD, hips: [0, 180, 0], spine: [20, 0, 0] }, [0, -80, 0]), k(22, { hips: [0, 180, 0] }, GR), k(31, { hips: [0, 360, 0] }, GR),
  ] }),
  throwU: A({ id: 'throwU', startup: 12, active: 1, recovery: 18, hits: [], keys: [
    k(1, HOLD, GR), k(6, { ...HOLD, ...TUCK, thighL: [-70, 0, 0], thighR: [-60, 0, 0] }, [0, -250, 0]), k(12, OVERHEAD, [0, 40, 0]), g(31),
  ] }),
  throwD: A({ id: 'throwD', startup: 12, active: 1, recovery: 18, hits: [], keys: [
    k(1, HOLD, GR), k(6, { upperArmL: [-170, 0, -10], upperArmR: [-170, 0, 10], foreArmL: [0, 0, 0], foreArmR: [0, 0, 0] }, [0, 40, 0]),
    k(12, { spine: [50, 0, 0], upperArmL: [-60, 0, 0], upperArmR: [-60, 0, 0], foreArmL: [0, 0, 0], foreArmR: [0, 0, 0], ...TUCK, thighL: [-80, 0, 0], thighR: [-70, 0, 0] }, [0, -320, 60]), g(31),
  ] }),
};

const S = (changes: Pose, root: Vec3) => ({ pose: over(GUARD, changes), root });

export const BIPED: Rig = {
  id: 'biped',
  bones: BONES,
  body: { halfWidth: 280, height: 1800, crouchHeight: 1200 },
  states: {
    guard: G,
    crouch: S({ spine: [22, 0, 0], thighL: [-95, 0, 0], shinL: [120, 0, 0], footL: [-25, 0, 0], thighR: [-60, 0, 0], shinR: [135, 0, 0], footR: [-40, 0, 0] }, [0, -420, -60]),
    hitstun: S({ spine: [-20, 0, 0], chest: [-10, 0, 0], head: [-25, 0, 0], upperArmL: [-20, 0, -25], upperArmR: [-15, 0, 25], foreArmL: [-40, 0, 0], foreArmR: [-40, 0, 0], thighL: [-40, 0, 0], shinL: [60, 0, 0] }, [0, -50, -60]),
    shield: S({ spine: [12, 0, 0], upperArmL: [-60, 0, -5], foreArmL: [-110, 0, 0], upperArmR: [-55, 0, 5], foreArmR: [-112, 0, 0], thighL: [-40, 0, 0], shinL: [60, 0, 0], thighR: [-10, 0, 0], shinR: [50, 0, 0] }, [0, -150, 0]),
    air: S({ thighL: [-70, 0, 0], shinL: [100, 0, 0], thighR: [-30, 0, 0], shinR: [80, 0, 0] }, [0, 150, 0]),
    fall: S({ thighL: [-30, 0, 0], shinL: [50, 0, 0], thighR: [5, 0, 0], shinR: [30, 0, 0], upperArmL: [-70, 0, -30], upperArmR: [-60, 0, 30] }, [0, 60, 0]),
    jumpsquat: S({ spine: [20, 0, 0], thighL: [-70, 0, 0], shinL: [110, 0, 0], thighR: [-50, 0, 0], shinR: [110, 0, 0] }, [0, -300, 0]),
    dodge: S({ spine: [40, 0, 0], head: [30, 0, 0], thighL: [-100, 0, 0], shinL: [130, 0, 0], thighR: [-90, 0, 0], shinR: [130, 0, 0] }, [0, -300, 0]),
    helpless: S({ upperArmL: [-170, 0, -20], upperArmR: [-170, 0, 20], foreArmL: [0, 0, 0], foreArmR: [0, 0, 0], thighL: [-20, 0, 0], shinL: [30, 0, 0] }, [0, 50, 0]),
    ledge: S({ spine: [0, 0, 0], upperArmL: [-172, 0, -8], foreArmL: [0, 0, 0], upperArmR: [-172, 0, 8], foreArmR: [0, 0, 0], thighL: [-10, 0, 0], shinL: [20, 0, 0], thighR: [5, 0, 0], shinR: [10, 0, 0] }, [0, 0, -120]),
    holding: S(HOLD, GR),
    held: S({ spine: [-15, 0, 0], head: [-20, 0, 0], upperArmL: [-30, 0, -40], upperArmR: [-30, 0, 40], thighL: [-20, 0, 0], shinL: [40, 0, 0], thighR: [10, 0, 0], shinR: [30, 0, 0] }, [0, 60, 0]),
    charge: S(HAYMAKER_WIND, [0, -80, -80]),
    counter: S(COUNTER, [0, -80, -40]),
  },
  walk: (p, run) => {
    const s = Math.sin(p);
    const a = 28 + run * 30;
    return {
      pose: over(GUARD, {
        spine: [5 + run * 18, 0, 0],
        thighL: [-18 + s * a, 0, 0], shinL: [22 + Math.max(0, -s) * (40 + run * 50), 0, 0],
        thighR: [12 - s * a, 0, 0], shinR: [14 + Math.max(0, s) * (40 + run * 50), 0, 0],
        upperArmL: [-45 - s * (10 + run * 30), 0, -10], upperArmR: [-35 + s * (10 + run * 30), 0, 10],
      }),
      root: [0, GR[1] - Math.abs(s) * (25 + run * 30), 0],
    };
  },
  attacks,
};
