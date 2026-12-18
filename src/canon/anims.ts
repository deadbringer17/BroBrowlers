import type { Pose, PoseKey } from './pose';
import type { BoneName } from './skeleton';

/**
 * Libreria di animazioni del manichino. Ogni animazione d'attacco porta con sé i suoi
 * FRAME DATA CANONICI: il keyframe d'impatto cade sul primo frame attivo.
 * Tempi da picchiaduro a piattaforme: colpi rapidi (4-12 frame di startup).
 *
 * Il frame 1 è il primo frame dell'attacco, come nella simulazione.
 * Spazio personaggio: +z avanti, +y su, +x sinistra; rotazioni in gradi (X poi Y poi Z).
 * Rotazione X negativa = l'arto va in avanti, positiva = indietro.
 */
export interface AttackAnim {
  id: string;
  startup: number; // numero del primo frame attivo
  active: number;
  recovery: number;
  /** Osso che porta la hitbox: la sfera sta sulla punta del segmento. */
  hitBone: BoneName;
  hitRadius: number;
  keys: PoseKey[];
}

/** Guardia: braccia alzate davanti al viso, ginocchia appena piegate. */
export const GUARD: Pose = {
  spine: [5, 0, 0],
  upperArmL: [-45, 0, -10],
  foreArmL: [-95, 0, 0],
  upperArmR: [-35, 0, 10],
  foreArmR: [-105, 0, 0],
  thighL: [-18, 0, 0],
  shinL: [22, 0, 0],
  thighR: [12, 0, 0],
  shinR: [14, 0, 0],
};
export const GUARD_ROOT: [number, number, number] = [0, -30, 0];

const g = (frame: number): PoseKey => ({ frame, pose: GUARD, root: GUARD_ROOT });

const JAB_OUT: Pose = { ...GUARD, chest: [0, -13, 0], upperArmL: [-92, 0, -4], foreArmL: [0, 0, 0] };
const HOOK_OUT: Pose = {
  ...GUARD, spine: [22, 0, 0], chest: [0, 15, 0], upperArmR: [-72, 0, 6], foreArmR: [-12, 0, 0],
  thighL: [-45, 0, 0], shinL: [55, 0, 0], thighR: [25, 0, 0], shinR: [25, 0, 0],
};
const LOW_OUT: Pose = {
  ...GUARD, spine: [-8, 0, 0], thighL: [-38, 0, 0], shinL: [0, 0, 0], footL: [10, 0, 0], thighR: [22, 0, 0], shinR: [28, 0, 0],
};
const KICK_OUT: Pose = {
  ...GUARD, spine: [-18, 0, 0], chest: [0, -30, 0], thighR: [-80, 0, 0], shinR: [-2, 0, 0], footR: [20, 0, 0], thighL: [0, 0, 0], shinL: [10, 0, 0],
};
const UPPER_OUT: Pose = {
  ...GUARD, spine: [-10, 0, 0], chest: [0, 20, 0], upperArmR: [-158, 0, 4], foreArmR: [-5, 0, 0], thighL: [-30, 0, 0], shinL: [20, 0, 0],
};
const BACK_OUT: Pose = {
  ...GUARD, spine: [28, 0, 0], head: [-20, 0, 0], thighR: [82, 0, 0], shinR: [4, 0, 0], footR: [-30, 0, 0], thighL: [-20, 0, 0], shinL: [30, 0, 0],
};
const STOMP_OUT: Pose = {
  ...GUARD, spine: [10, 0, 0], thighL: [-5, 0, 0], shinL: [0, 0, 0], footL: [20, 0, 0], thighR: [-45, 0, 0], shinR: [100, 0, 0],
  upperArmL: [-20, 0, -40], upperArmR: [-20, 0, 40], foreArmL: [-30, 0, 0], foreArmR: [-30, 0, 0],
};

export const ATTACK_ANIMS: Record<string, AttackAnim> = {
  jab: {
    id: 'jab', startup: 4, active: 2, recovery: 10,
    hitBone: 'handL', hitRadius: 150,
    keys: [
      g(1),
      { frame: 2, pose: { ...GUARD, chest: [0, 8, 0], upperArmL: [-55, 0, -10], foreArmL: [-110, 0, 0] }, root: [0, -30, -10] },
      { frame: 4, pose: JAB_OUT, root: [0, -30, 60] },
      { frame: 5, pose: JAB_OUT, root: [0, -30, 60] },
      { frame: 10, pose: { ...GUARD, chest: [0, -8, 0], upperArmL: [-60, 0, -10], foreArmL: [-70, 0, 0] }, root: [0, -30, 20] },
      g(15),
    ],
  },
  midPunch: {
    id: 'midPunch', startup: 6, active: 4, recovery: 14,
    hitBone: 'handR', hitRadius: 170,
    keys: [
      g(1),
      { frame: 3, pose: { ...GUARD, chest: [0, -15, 0], upperArmR: [-20, 0, 15], foreArmR: [-100, 0, 0] }, root: [0, -90, -20] },
      { frame: 6, pose: HOOK_OUT, root: [0, -110, 100] },
      { frame: 9, pose: HOOK_OUT, root: [0, -110, 100] },
      { frame: 16, pose: { ...GUARD, spine: [12, 0, 0], chest: [0, 10, 0], upperArmR: [-40, 0, 10], foreArmR: [-80, 0, 0] }, root: [0, -90, 50] },
      g(23),
    ],
  },
  lowKick: {
    id: 'lowKick', startup: 7, active: 3, recovery: 14,
    hitBone: 'footL', hitRadius: 170,
    keys: [
      g(1),
      { frame: 4, pose: { ...GUARD, thighL: [-55, 0, 0], shinL: [80, 0, 0], thighR: [15, 0, 0], shinR: [20, 0, 0] }, root: [0, -50, 0] },
      { frame: 7, pose: LOW_OUT, root: [0, -110, 110] },
      { frame: 9, pose: LOW_OUT, root: [0, -110, 110] },
      { frame: 16, pose: { ...GUARD, thighL: [-45, 0, 0], shinL: [70, 0, 0] }, root: [0, -60, 40] },
      g(23),
    ],
  },
  heavyKick: {
    id: 'heavyKick', startup: 9, active: 3, recovery: 20,
    hitBone: 'footR', hitRadius: 190,
    keys: [
      g(1),
      { frame: 5, pose: { ...GUARD, spine: [-10, 0, 0], chest: [0, -20, 0], thighR: [-105, 0, 0], shinR: [115, 0, 0], thighL: [-5, 0, 0], shinL: [15, 0, 0] }, root: [0, -20, -30] },
      { frame: 9, pose: KICK_OUT, root: [0, -10, -40] },
      { frame: 11, pose: KICK_OUT, root: [0, -10, -40] },
      { frame: 21, pose: { ...GUARD, spine: [-5, 0, 0], thighR: [-70, 0, 0], shinR: [100, 0, 0] }, root: [0, -40, 20] },
      g(31),
    ],
  },
  upper: {
    id: 'upper', startup: 7, active: 4, recovery: 16,
    hitBone: 'handR', hitRadius: 180,
    keys: [
      g(1),
      { frame: 4, pose: { ...GUARD, spine: [15, 0, 0], upperArmR: [-10, 0, 10], foreArmR: [-120, 0, 0], thighL: [-50, 0, 0], shinL: [70, 0, 0] }, root: [0, -160, 0] },
      { frame: 7, pose: UPPER_OUT, root: [0, 20, 40] },
      { frame: 10, pose: UPPER_OUT, root: [0, 20, 40] },
      { frame: 18, pose: { ...GUARD, upperArmR: [-120, 0, 10], foreArmR: [-40, 0, 0] }, root: [0, -20, 20] },
      g(26),
    ],
  },
  backKick: {
    id: 'backKick', startup: 8, active: 3, recovery: 18,
    hitBone: 'footR', hitRadius: 190,
    keys: [
      g(1),
      { frame: 4, pose: { ...GUARD, spine: [15, 0, 0], thighR: [-60, 0, 0], shinR: [110, 0, 0] }, root: [0, -20, 0] },
      { frame: 8, pose: BACK_OUT, root: [0, 0, 60] },
      { frame: 10, pose: BACK_OUT, root: [0, 0, 60] },
      { frame: 19, pose: { ...GUARD, thighR: [30, 0, 0], shinR: [60, 0, 0] }, root: [0, -20, 20] },
      g(28),
    ],
  },
  stomp: {
    id: 'stomp', startup: 12, active: 4, recovery: 18,
    hitBone: 'footL', hitRadius: 180,
    keys: [
      g(1),
      { frame: 7, pose: { ...GUARD, thighL: [-110, 0, 0], shinL: [140, 0, 0], thighR: [-100, 0, 0], shinR: [140, 0, 0] }, root: [0, 250, 0] },
      { frame: 12, pose: STOMP_OUT, root: [0, -20, 40] },
      { frame: 15, pose: STOMP_OUT, root: [0, -20, 40] },
      { frame: 24, pose: { ...GUARD, thighL: [-60, 0, 0], shinL: [90, 0, 0] }, root: [0, 100, 0] },
      g(33),
    ],
  },
};

/** Pose di stato usate solo per disegnare (non toccano le hitbox). */
type StatePose = { pose: Pose; root: [number, number, number] };
export const STATE_POSES: Record<'crouch' | 'hitstun' | 'shield' | 'air' | 'jumpsquat' | 'dodge' | 'helpless', StatePose> = {
  crouch: {
    pose: { ...GUARD, spine: [22, 0, 0], thighL: [-95, 0, 0], shinL: [120, 0, 0], footL: [-25, 0, 0], thighR: [-60, 0, 0], shinR: [135, 0, 0], footR: [-40, 0, 0] },
    root: [0, -420, -60],
  },
  hitstun: {
    pose: { ...GUARD, spine: [-20, 0, 0], chest: [-10, 0, 0], head: [-25, 0, 0], upperArmL: [-20, 0, -25], upperArmR: [-15, 0, 25], foreArmL: [-40, 0, 0], foreArmR: [-40, 0, 0], thighL: [-40, 0, 0], shinL: [60, 0, 0] },
    root: [0, -50, -60],
  },
  shield: {
    pose: { ...GUARD, spine: [12, 0, 0], upperArmL: [-60, 0, -5], foreArmL: [-110, 0, 0], upperArmR: [-55, 0, 5], foreArmR: [-112, 0, 0], thighL: [-40, 0, 0], shinL: [60, 0, 0], thighR: [-10, 0, 0], shinR: [50, 0, 0] },
    root: [0, -150, 0],
  },
  air: {
    pose: { ...GUARD, thighL: [-70, 0, 0], shinL: [100, 0, 0], thighR: [-30, 0, 0], shinR: [80, 0, 0] },
    root: [0, 150, 0],
  },
  jumpsquat: {
    pose: { ...GUARD, spine: [20, 0, 0], thighL: [-70, 0, 0], shinL: [110, 0, 0], thighR: [-50, 0, 0], shinR: [110, 0, 0] },
    root: [0, -300, 0],
  },
  dodge: {
    pose: { ...GUARD, spine: [40, 0, 0], head: [30, 0, 0], thighL: [-100, 0, 0], shinL: [130, 0, 0], thighR: [-90, 0, 0], shinR: [130, 0, 0] },
    root: [0, -300, 0],
  },
  helpless: {
    pose: { ...GUARD, upperArmL: [-170, 0, -20], upperArmR: [-170, 0, 20], foreArmL: [0, 0, 0], foreArmR: [0, 0, 0], thighL: [-20, 0, 0], shinL: [30, 0, 0] },
    root: [0, 50, 0],
  },
};
