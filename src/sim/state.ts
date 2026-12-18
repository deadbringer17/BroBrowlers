import { DIR_ONE, MAX_HP, START_DISTANCE } from './constants';

export type FighterState =
  | 'idle' // fermo o camminata
  | 'crouch'
  | 'sidestep'
  | 'attack'
  | 'hitstun'
  | 'blockstun'
  | 'ko';

export interface Fighter {
  /** Posizione sul pavimento, mm. */
  x: number;
  z: number;
  /** Direzione dello sguardo, intera scalata di DIR_ONE. Bloccata durante attacchi e stun. */
  fx: number;
  fz: number;
  hp: number;
  state: FighterState;
  /** Frame trascorsi nello stato corrente (parte da 1). */
  t: number;
  moveId: string | null;
  /** L'attacco corrente ha già colpito (un colpo = un contatto). */
  hasHit: boolean;
  /** Frame di stun rimanenti (hitstun o blockstun). */
  stun: number;
  /** Frame di freeze rimanenti: durante l'hitstop il lottatore non avanza. */
  hitstop: number;
  /** Guardia bassa: vale in accovacciata e nel blockstun da guardia bassa. */
  low: boolean;
  /** Velocità di knockback, mm/frame. */
  vx: number;
  vz: number;
  /** Segno del sidestep: +1 verso la sinistra del lottatore, -1 verso la destra. */
  ssSign: number;
  /** Input del frame precedente, per riconoscere le pressioni. */
  prevInput: number;
  /** Per ogni pulsante d'attacco, il frame in cui è stato premuto l'ultima volta (-1 = mai). */
  pressFrame: number[];
  /** Ultimo frame in cui è stato premuto DOWN o UP: serve per distinguere tap e tenuto. */
  depthPressFrame: number;
}

export interface GameState {
  frame: number;
  fighters: [Fighter, Fighter];
  /** Frame rimanenti prima del reset dopo un KO; 0 = round in corso. */
  koTimer: number;
}

export function createFighter(x: number, fx: number): Fighter {
  return {
    x,
    z: 0,
    fx,
    fz: 0,
    hp: MAX_HP,
    state: 'idle',
    t: 1,
    moveId: null,
    hasHit: false,
    stun: 0,
    hitstop: 0,
    low: false,
    vx: 0,
    vz: 0,
    ssSign: 0,
    prevInput: 0,
    pressFrame: [-1, -1, -1, -1],
    depthPressFrame: -1,
  };
}

export function createGame(): GameState {
  const half = START_DISTANCE / 2;
  return {
    frame: 0,
    fighters: [createFighter(-half, DIR_ONE), createFighter(half, -DIR_ONE)],
    koTimer: 0,
  };
}

/** Impronta dello stato: due partite con gli stessi input devono avere la stessa. */
export function hashState(s: GameState): string {
  let h = 2166136261;
  const str = JSON.stringify(s);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
