/**
 * Scheletro CANONICO del manichino ufficiale (proporzioni fisse, 1,80 m).
 * È l'unica cosa che conta per il combattimento: le hitbox nascono da qui,
 * mai dal modello caricato dall'utente.
 *
 * Spazio del personaggio, in millimetri: +y in alto, +z in avanti (verso l'avversario),
 * +x verso la SINISTRA del lottatore. Nella posa di riposo tutte le rotazioni sono zero:
 * in piedi, braccia lungo i fianchi.
 */
export type BoneName =
  | 'hips' | 'spine' | 'chest' | 'head'
  | 'upperArmL' | 'foreArmL' | 'handL'
  | 'upperArmR' | 'foreArmR' | 'handR'
  | 'thighL' | 'shinL' | 'footL'
  | 'thighR' | 'shinR' | 'footR';

export interface BoneDef {
  name: BoneName;
  parent: BoneName | null;
  /** Posizione dell'articolazione rispetto a quella del genitore, a riposo. */
  offset: [number, number, number];
  /** Dove finisce il segmento, rispetto alla propria articolazione, a riposo. */
  tip: [number, number, number];
  /** Spessore del segmento (per disegnare il manichino e, in futuro, per le hurtbox). */
  radius: number;
}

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

/** Ordinate in modo che ogni genitore venga prima dei figli. */
export const SKELETON: BoneDef[] = [
  { name: 'hips', parent: null, offset: [0, 1000, 0], tip: [0, 100, 0], radius: 140 },
  { name: 'spine', parent: 'hips', offset: [0, 100, 0], tip: [0, 200, 0], radius: 130 },
  { name: 'chest', parent: 'spine', offset: [0, 200, 0], tip: [0, 220, 0], radius: 150 },
  { name: 'head', parent: 'chest', offset: [0, 250, 0], tip: [0, 180, 0], radius: 110 },
  ...arm('L', 190),
  ...arm('R', -190),
  ...leg('L', 100),
  ...leg('R', -100),
];

export const BONES: Record<BoneName, BoneDef> = Object.fromEntries(SKELETON.map((b) => [b.name, b])) as Record<
  BoneName,
  BoneDef
>;
