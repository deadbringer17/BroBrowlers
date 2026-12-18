import baked from './baked-hitboxes.json';
import { IN } from './input';

export type HitLevel = 'high' | 'mid' | 'low';

/**
 * Un colpo = dati di gioco (danno, stun, hitstop...) scritti qui
 * + frame data e hitbox CANONICI che arrivano dall'animazione del manichino,
 * già "cotti" in interi in `baked-hitboxes.json` (vedi src/canon/ e `npm run bake`).
 */
export interface MoveData {
  id: string;
  name: string;
  button: number;
  level: HitLevel;
  /** Numero del primo frame attivo ("i10" = colpisce al frame 10). */
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  hitstun: number;
  blockstun: number;
  hitstop: number; // frame di freeze su hit (su block: 2/3)
  knockback: number; // mm/frame iniziali sul difensore
  /**
   * Hitbox per ogni frame (indice = frame - 1): [frame, x, y, z, raggio] in spazio personaggio,
   * x = sinistra del lottatore, z = avanti. Calcolata dalle ossa del manichino.
   */
  hitboxes: ReadonlyArray<readonly number[]>;
}

type GameplayData = Omit<MoveData, 'startup' | 'active' | 'recovery' | 'hitboxes'>;

function fromAnim(g: GameplayData): MoveData {
  const b = (baked.moves as Record<string, { startup: number; active: number; recovery: number; frames: number[][] }>)[g.id];
  if (!b) throw new Error(`Animazione mancante per il colpo ${g.id}: esegui npm run bake`);
  return { ...g, startup: b.startup, active: b.active, recovery: b.recovery, hitboxes: b.frames };
}

export const MOVES: Record<string, MoveData> = {
  jab: fromAnim({
    id: 'jab', name: 'Jab (alto)', button: IN.P1, level: 'high',
    damage: 50, hitstun: 21, blockstun: 14, hitstop: 6, knockback: 18,
  }),
  midPunch: fromAnim({
    id: 'midPunch', name: 'Pugno medio', button: IN.P2, level: 'mid',
    damage: 80, hitstun: 26, blockstun: 17, hitstop: 9, knockback: 26,
  }),
  lowKick: fromAnim({
    id: 'lowKick', name: 'Calcio basso', button: IN.K1, level: 'low',
    damage: 60, hitstun: 26, blockstun: 11, hitstop: 8, knockback: 16,
  }),
  heavyKick: fromAnim({
    id: 'heavyKick', name: 'Calcio pesante (medio)', button: IN.K2, level: 'mid',
    damage: 140, hitstun: 34, blockstun: 18, hitstop: 14, knockback: 70,
  }),
};

export const MOVE_LIST: MoveData[] = Object.values(MOVES);

export function moveForButton(button: number): MoveData | undefined {
  return MOVE_LIST.find((m) => m.button === button);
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

/** Vantaggio teorico se il colpo connette al primo frame attivo. */
export function frameAdvantage(m: MoveData, onBlock: boolean): number {
  const remaining = m.active - 1 + m.recovery;
  return (onBlock ? m.blockstun : m.hitstun) - remaining;
}
