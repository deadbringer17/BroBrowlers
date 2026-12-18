import type { Pose, PoseKey } from './pose';
import type { BoneName } from './skeleton';

/**
 * Libreria di animazioni del manichino. Ogni animazione d'attacco porta con sé i suoi
 * FRAME DATA CANONICI: il frame d'impatto della posa coincide con il primo frame attivo.
 * La scheda di un personaggio in futuro potrà spostarli solo di pochi frame (pagando budget),
 * e l'animazione verrà accelerata o rallentata per fase.
 *
 * Il frame 1 è il primo frame dell'attacco, come nella simulazione.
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

export const ATTACK_ANIMS: Record<string, AttackAnim> = {
  jab: {
    id: 'jab', startup: 10, active: 2, recovery: 12,
    hitBone: 'handL', hitRadius: 150,
    keys: [
      g(1),
      { frame: 5, pose: { ...GUARD, chest: [0, 8, 0], upperArmL: [-55, 0, -10], foreArmL: [-110, 0, 0] }, root: [0, -30, -10] },
      { frame: 10, pose: { ...GUARD, chest: [0, -13, 0], upperArmL: [-92, 0, -4], foreArmL: [0, 0, 0], handL: [0, 0, 0] }, root: [0, -30, 60] },
      { frame: 12, pose: { ...GUARD, chest: [0, -13, 0], upperArmL: [-92, 0, -4], foreArmL: [-4, 0, 0] }, root: [0, -30, 60] },
      { frame: 17, pose: { ...GUARD, chest: [0, -8, 0], upperArmL: [-60, 0, -10], foreArmL: [-70, 0, 0] }, root: [0, -30, 20] },
      g(23),
    ],
  },
  midPunch: {
    id: 'midPunch', startup: 13, active: 3, recovery: 18,
    hitBone: 'handR', hitRadius: 160,
    keys: [
      g(1),
      { frame: 7, pose: { ...GUARD, chest: [0, -15, 0], upperArmR: [-20, 0, 15], foreArmR: [-100, 0, 0] }, root: [0, -90, -20] },
      { frame: 13, pose: { ...GUARD, spine: [22, 0, 0], chest: [0, 15, 0], upperArmR: [-72, 0, 6], foreArmR: [-12, 0, 0], thighL: [-45, 0, 0], shinL: [55, 0, 0], thighR: [25, 0, 0], shinR: [25, 0, 0] }, root: [0, -110, 100] },
      { frame: 15, pose: { ...GUARD, spine: [22, 0, 0], chest: [0, 15, 0], upperArmR: [-72, 0, 6], foreArmR: [-16, 0, 0], thighL: [-45, 0, 0], shinL: [55, 0, 0], thighR: [25, 0, 0], shinR: [25, 0, 0] }, root: [0, -110, 100] },
      { frame: 24, pose: { ...GUARD, spine: [12, 0, 0], chest: [0, 10, 0], upperArmR: [-40, 0, 10], foreArmR: [-80, 0, 0] }, root: [0, -90, 50] },
      g(33),
    ],
  },
  lowKick: {
    id: 'lowKick', startup: 16, active: 3, recovery: 22,
    hitBone: 'footL', hitRadius: 170,
    keys: [
      g(1),
      { frame: 9, pose: { ...GUARD, thighL: [-55, 0, 0], shinL: [80, 0, 0], thighR: [15, 0, 0], shinR: [20, 0, 0] }, root: [0, -50, 0] },
      { frame: 16, pose: { ...GUARD, spine: [-8, 0, 0], thighL: [-38, 0, 0], shinL: [-2, 0, 0], footL: [10, 0, 0], thighR: [22, 0, 0], shinR: [28, 0, 0] }, root: [0, -110, 110] },
      { frame: 18, pose: { ...GUARD, spine: [-8, 0, 0], thighL: [-38, 0, 0], shinL: [0, 0, 0], footL: [10, 0, 0], thighR: [22, 0, 0], shinR: [28, 0, 0] }, root: [0, -110, 110] },
      { frame: 28, pose: { ...GUARD, thighL: [-45, 0, 0], shinL: [70, 0, 0] }, root: [0, -60, 40] },
      g(40),
    ],
  },
  heavyKick: {
    id: 'heavyKick', startup: 20, active: 4, recovery: 26,
    hitBone: 'footR', hitRadius: 190,
    keys: [
      g(1),
      { frame: 13, pose: { ...GUARD, spine: [-10, 0, 0], chest: [0, -20, 0], thighR: [-105, 0, 0], shinR: [115, 0, 0], thighL: [-5, 0, 0], shinL: [15, 0, 0] }, root: [0, -20, -30] },
      { frame: 20, pose: { ...GUARD, spine: [-18, 0, 0], chest: [0, -30, 0], thighR: [-80, 0, 0], shinR: [-4, 0, 0], footR: [20, 0, 0], thighL: [0, 0, 0], shinL: [10, 0, 0] }, root: [0, -10, -40] },
      { frame: 23, pose: { ...GUARD, spine: [-18, 0, 0], chest: [0, -30, 0], thighR: [-80, 0, 0], shinR: [-2, 0, 0], footR: [20, 0, 0], thighL: [0, 0, 0], shinL: [10, 0, 0] }, root: [0, -10, -40] },
      { frame: 34, pose: { ...GUARD, spine: [-5, 0, 0], thighR: [-70, 0, 0], shinR: [100, 0, 0] }, root: [0, -40, 20] },
      g(49),
    ],
  },
};

/** Pose di stato usate solo per disegnare (non toccano le hitbox). */
export const STATE_POSES = {
  crouch: {
    pose: {
      ...GUARD,
      spine: [22, 0, 0],
      thighL: [-95, 0, 0], shinL: [120, 0, 0], footL: [-25, 0, 0],
      thighR: [-60, 0, 0], shinR: [135, 0, 0], footR: [-40, 0, 0],
    } as Pose,
    root: [0, -420, -60] as [number, number, number],
  },
  hitstun: {
    pose: { ...GUARD, spine: [-20, 0, 0], chest: [-10, 0, 0], head: [-25, 0, 0], upperArmL: [-20, 0, -25], upperArmR: [-15, 0, 25], foreArmL: [-40, 0, 0], foreArmR: [-40, 0, 0] } as Pose,
    root: [0, -50, -60] as [number, number, number],
  },
  blockstun: {
    pose: { ...GUARD, spine: [-6, 0, 0], upperArmL: [-60, 0, -5], foreArmL: [-110, 0, 0], upperArmR: [-55, 0, 5], foreArmR: [-112, 0, 0] } as Pose,
    root: [0, -60, -40] as [number, number, number],
  },
};
