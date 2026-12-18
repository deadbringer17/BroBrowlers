import baked from './baked-hitboxes.json';

/**
 * Le mosse. Ogni lottatore assegna a ogni "slot" un'animazione della sua corporatura
 * (frame data e hitbox cotti in `baked-hitboxes.json`) più i suoi dati di gioco.
 */
export type MoveSlot =
  | 'jab' | 'jab2' | 'jab3' | 'ftilt' | 'utilt' | 'dtilt' | 'dashAttack'
  | 'fsmash' | 'usmash' | 'dsmash'
  | 'nair' | 'fair' | 'bair' | 'uair' | 'dair'
  | 'neutralB' | 'sideB' | 'upB' | 'downB' | 'counterHit'
  | 'grab' | 'fthrow' | 'bthrow' | 'uthrow' | 'dthrow';

export const AERIAL_SLOTS: readonly MoveSlot[] = ['nair', 'fair', 'bair', 'uair', 'dair'];
export const SMASH_SLOTS: readonly MoveSlot[] = ['fsmash', 'usmash', 'dsmash'];
export const THROW_SLOTS: readonly MoveSlot[] = ['fthrow', 'bthrow', 'uthrow', 'dthrow'];

/** Direzioni di lancio intere (scala 1024), x positiva = davanti all'attaccante. */
export const ANGLES = {
  low: [985, 280],
  mid: [840, 586],
  diag: [724, 724],
  up: [178, 1008],
  back: [-800, 640],
  backLow: [-940, 400],
  spike: [178, -1008],
  pop: [400, 943],
} as const satisfies Record<string, readonly [number, number]>;
export type AngleName = keyof typeof ANGLES;

/** Comportamenti speciali, tutti a interi. */
export type Special =
  | { kind: 'projectile'; speed: number; life: number; radius: number; height: number; gravity?: number }
  | { kind: 'lunge'; speed: number; hover?: boolean }
  | { kind: 'recovery'; lift: number; drift: number }
  | { kind: 'pound'; speed: number }
  | { kind: 'counter' };

export interface MoveSpec {
  anim: string;
  name: string;
  damage: number;
  kbBase: number;
  kbGrowth: number;
  angle: AngleName;
  special?: Special;
  /** Solo per i lanci: frame in cui la vittima parte. */
  release?: number;
}

export interface MoveData extends Omit<MoveSpec, 'angle'> {
  id: MoveSlot;
  aerial: boolean;
  startup: number;
  active: number;
  recovery: number;
  angle: readonly [number, number];
  /** Riga per frame (indice = frame − 1): [frame, x, y, z, r, x, y, z, r, ...]. */
  hitboxes: ReadonlyArray<readonly number[]>;
}

type BakedMove = { startup: number; active: number; recovery: number; frames: number[][] };
type BakedRig = { body: { halfWidth: number; height: number; crouchHeight: number }; anims: Record<string, BakedMove> };
export const BAKED = baked.rigs as Record<string, BakedRig>;

export function resolveMoves(rig: string, specs: Record<MoveSlot, MoveSpec>): Record<MoveSlot, MoveData> {
  const out = {} as Record<MoveSlot, MoveData>;
  for (const [slot, s] of Object.entries(specs) as Array<[MoveSlot, MoveSpec]>) {
    const b = BAKED[rig]?.anims[s.anim];
    if (!b) throw new Error(`Animazione ${rig}/${s.anim} mancante: esegui npm run bake`);
    out[slot] = {
      ...s, id: slot, aerial: AERIAL_SLOTS.includes(slot) || slot === 'upB',
      startup: b.startup, active: b.active, recovery: b.recovery, angle: ANGLES[s.angle], hitboxes: b.frames,
    };
  }
  return out;
}

/** Durata totale: startup-1 frame di preparazione + active + recovery. */
export function totalFrames(m: MoveData): number {
  return m.startup - 1 + m.active + m.recovery;
}

export type MovePhase = 'startup' | 'active' | 'recovery';

export function phaseAt(m: MoveData, t: number): MovePhase {
  if (t < m.startup) return 'startup';
  if (t < m.startup + m.active) return 'active';
  return 'recovery';
}

/** Danno con la carica degli attacchi smash (0..60 frame di carica = +0..40%). */
export function chargedDamage(damage: number, charge: number): number {
  return Math.trunc((damage * (150 + charge)) / 150);
}

/**
 * Knockback (mm/frame) su un bersaglio che, dopo il colpo, ha `percent`%.
 * Più pesante il bersaglio, meno vola (peso 100 = medio).
 */
/** I valori kbBase/kbGrowth dei dati sono "piccoli": la velocità di lancio vera è × KB_SCALE / 10. */
export const KB_SCALE = 20;

export function knockback(kbBase: number, kbGrowth: number, percent: number, weight = 100): number {
  return Math.trunc(((kbBase + Math.trunc((percent * kbGrowth) / 100)) * KB_SCALE * 10) / weight);
}
