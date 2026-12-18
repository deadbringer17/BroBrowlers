import { IN } from './input';

export type HitLevel = 'high' | 'mid' | 'low';

/**
 * Frame data CANONICI di un colpo. In futuro arriveranno dalla libreria di animazioni
 * del manichino; per ora sono scritti a mano qui e sono l'unica cosa da toccare per il bilanciamento.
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
  /** Hitbox: sfera davanti all'attaccante. */
  reach: number; // distanza in avanti del centro, mm
  height: number; // altezza del centro, mm
  radius: number;
}

export const MOVES: Record<string, MoveData> = {
  jab: {
    id: 'jab', name: 'Jab (alto)', button: IN.P1, level: 'high',
    startup: 10, active: 2, recovery: 12,
    damage: 50, hitstun: 21, blockstun: 14, hitstop: 6, knockback: 18,
    reach: 650, height: 1550, radius: 150,
  },
  midPunch: {
    id: 'midPunch', name: 'Pugno medio', button: IN.P2, level: 'mid',
    startup: 13, active: 3, recovery: 18,
    damage: 80, hitstun: 26, blockstun: 17, hitstop: 9, knockback: 26,
    reach: 700, height: 1150, radius: 160,
  },
  lowKick: {
    id: 'lowKick', name: 'Calcio basso', button: IN.K1, level: 'low',
    startup: 16, active: 3, recovery: 22,
    damage: 60, hitstun: 26, blockstun: 11, hitstop: 8, knockback: 16,
    reach: 750, height: 250, radius: 170,
  },
  heavyKick: {
    id: 'heavyKick', name: 'Calcio pesante (medio)', button: IN.K2, level: 'mid',
    startup: 20, active: 4, recovery: 26,
    damage: 140, hitstun: 34, blockstun: 18, hitstop: 14, knockback: 70,
    reach: 800, height: 1100, radius: 190,
  },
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
