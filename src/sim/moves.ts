import baked from './baked-hitboxes.json';

/**
 * Un colpo = dati di gioco (danno, knockback, angolo) scritti qui
 * + frame data e hitbox CANONICI che arrivano dall'animazione del manichino,
 * già "cotti" in interi in `baked-hitboxes.json` (vedi src/canon/ e `npm run bake`).
 * Più animazioni possono essere riusate da colpi diversi (es. lo stesso calcio a terra e in aria).
 */
export type MoveSlot =
  | 'jab' | 'ftilt' | 'utilt' | 'dtilt'
  | 'nair' | 'fair' | 'bair' | 'uair' | 'dair'
  | 'upSpecial';

export interface MoveData {
  id: MoveSlot;
  name: string;
  anim: string;
  aerial: boolean;
  startup: number; // numero del primo frame attivo
  active: number;
  recovery: number;
  damage: number; // percentuale
  /** Knockback = base + percentuale_dopo_il_colpo × growth / 100 (mm/frame). */
  kbBase: number;
  kbGrowth: number;
  /** Direzione del lancio, intera scalata di 1024, con x positiva = "davanti all'attaccante". */
  angle: [number, number];
  /**
   * Hitbox per ogni frame (indice = frame - 1): [frame, x, y, z, raggio] in spazio personaggio.
   * In vista laterale contano y (altezza) e z (avanti).
   */
  hitboxes: ReadonlyArray<readonly number[]>;
}

type BakedMove = { startup: number; active: number; recovery: number; frames: number[][] };

function move(g: Omit<MoveData, 'startup' | 'active' | 'recovery' | 'hitboxes'>): MoveData {
  const b = (baked.moves as Record<string, BakedMove>)[g.anim];
  if (!b) throw new Error(`Animazione ${g.anim} mancante: esegui npm run bake`);
  return { ...g, startup: b.startup, active: b.active, recovery: b.recovery, hitboxes: b.frames };
}

/** Angoli comodi, già convertiti in vettori interi (niente trigonometria a runtime). */
const A = {
  low: [985, 280] as [number, number], // ~16°
  mid: [840, 586] as [number, number], // ~35°
  diag: [724, 724] as [number, number], // 45°
  up: [178, 1008] as [number, number], // ~80°
  back: [-800, 640] as [number, number], // all'indietro e in alto
  spike: [178, -1008] as [number, number], // verso il basso
};

export const MOVES: Record<MoveSlot, MoveData> = {
  jab: move({ id: 'jab', name: 'Jab', anim: 'jab', aerial: false, damage: 3, kbBase: 25, kbGrowth: 25, angle: A.low }),
  ftilt: move({ id: 'ftilt', name: 'Calcio avanti', anim: 'heavyKick', aerial: false, damage: 11, kbBase: 55, kbGrowth: 115, angle: A.mid }),
  utilt: move({ id: 'utilt', name: 'Montante', anim: 'upper', aerial: false, damage: 8, kbBase: 50, kbGrowth: 100, angle: A.up }),
  dtilt: move({ id: 'dtilt', name: 'Calcio basso', anim: 'lowKick', aerial: false, damage: 6, kbBase: 40, kbGrowth: 55, angle: A.low }),
  nair: move({ id: 'nair', name: 'Pugno aereo', anim: 'midPunch', aerial: true, damage: 8, kbBase: 45, kbGrowth: 80, angle: A.diag }),
  fair: move({ id: 'fair', name: 'Calcio aereo avanti', anim: 'heavyKick', aerial: true, damage: 12, kbBase: 50, kbGrowth: 115, angle: A.mid }),
  bair: move({ id: 'bair', name: 'Calcio aereo indietro', anim: 'backKick', aerial: true, damage: 13, kbBase: 55, kbGrowth: 120, angle: A.back }),
  uair: move({ id: 'uair', name: 'Montante aereo', anim: 'upper', aerial: true, damage: 9, kbBase: 45, kbGrowth: 100, angle: A.up }),
  dair: move({ id: 'dair', name: 'Pestone (schiaccia giù)', anim: 'stomp', aerial: true, damage: 13, kbBase: 40, kbGrowth: 95, angle: A.spike }),
  upSpecial: move({ id: 'upSpecial', name: 'Speciale su (recupero)', anim: 'upper', aerial: true, damage: 6, kbBase: 50, kbGrowth: 60, angle: A.up }),
};

export const MOVE_LIST: MoveData[] = Object.values(MOVES);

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

/** Knockback (mm/frame) di un colpo su un bersaglio che, dopo il colpo, ha `percent`%. */
export function knockback(m: MoveData, percent: number): number {
  return m.kbBase + Math.trunc((percent * m.kbGrowth) / 100);
}
