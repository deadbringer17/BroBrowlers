import { SHIELD_MAX, STOCKS } from './constants';
import { fighterDef } from './roster';
import { SPAWNS } from './stage';
import type { MoveSlot } from './moves';

export type Action =
  | 'idle' // a terra: fermo, camminata o corsa
  | 'crouch'
  | 'jumpsquat'
  | 'air' // in aria, libero
  | 'attack'
  | 'charge' // carica dello smash
  | 'landing' // atterraggio (lag)
  | 'hitstun'
  | 'shield'
  | 'shieldDrop'
  | 'shieldStun'
  | 'shieldBreak'
  | 'roll'
  | 'spotdodge'
  | 'airdodge'
  | 'helpless' // dopo lo speciale su o la schivata aerea: cade senza poter agire fino a terra o al bordo
  | 'ledge' // appeso al bordo
  | 'holding' // tiene l'avversario in una presa
  | 'held' // preso dall'avversario
  | 'dead' // fuori dallo schermo, in attesa di rientrare
  | 'respawn'; // sulla piattaforma di rientro: invulnerabile, scende appena si muove

export interface Fighter {
  /** Indice nel ROSTER (quale lottatore). */
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Velocità di lancio (separata dal movimento volontario): decade nel tempo. */
  lx: number;
  ly: number;
  dir: 1 | -1;
  grounded: boolean;
  action: Action;
  /** Frame trascorsi nell'azione corrente (parte da 1). */
  t: number;
  /** Durata o stun rimanente, a seconda dell'azione. */
  timer: number;
  move: MoveSlot | null;
  /** Bitmask dei lottatori già colpiti dall'attacco corrente. */
  hitMask: number;
  /** Frame di carica dello smash in corso. */
  charge: number;
  percent: number;
  stocks: number;
  hitstop: number;
  jumpsLeft: number;
  upSpecialUsed: boolean;
  sideSpecialUsed: boolean;
  fastFalling: boolean;
  shortHop: boolean;
  /** Frame consecutivi con la direzione tenuta a terra (corsa). */
  runFrames: number;
  shield: number;
  invuln: number;
  /** Ultimo lottatore che ha colpito (per il punteggio), -1 = nessuno. */
  lastHitBy: number;
  /** Presa: chi tengo / chi mi tiene (-1 = nessuno). */
  holding: number;
  heldBy: number;
  /** Bordo a cui si è appesi: 0 sinistro, 1 destro, -1 nessuno. */
  ledge: number;
  ledgeCooldown: number;
  prevInput: number;
  /** Frame dell'ultima pressione di ATTACK, SPECIAL, JUMP, SHIELD (-1 = mai). */
  pressFrame: number[];
  /** Frame in cui è stato premuto GIÙ l'ultima volta (per scendere dalle piattaforme). */
  downPressFrame: number;
  /** Frame dell'ultima pressione di una direzione qualsiasi (per distinguere smash e colpo normale). */
  dirPressFrame: number;
  /** 1 se l'ultimo ATTACK è arrivato insieme a un colpo secco di direzione (= smash), altrimenti 0. */
  smashInput: number;
  /** Piattaforma morbida da ignorare (si sta scendendo), -1 = nessuna. */
  dropThrough: number;
}

export interface Projectile {
  owner: number;
  move: MoveSlot;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  gravity: number;
}

export interface GameState {
  frame: number;
  fighters: Fighter[];
  projectiles: Projectile[];
  /** Indice del vincitore, -1 = partita in corso. */
  winner: number;
  /** Frame rimanenti prima di ricominciare dopo la fine, 0 = partita in corso. */
  resetTimer: number;
}

export function createFighter(i: number, kind = i % 2): Fighter {
  const s = SPAWNS[i];
  return {
    kind, x: s.x, y: 0, vx: 0, vy: 0, lx: 0, ly: 0, dir: s.dir,
    grounded: true, action: 'idle', t: 1, timer: 0, move: null, hitMask: 0, charge: 0,
    percent: 0, stocks: STOCKS, hitstop: 0, jumpsLeft: fighterDef(kind).stats.airJumps, upSpecialUsed: false,
    sideSpecialUsed: false, fastFalling: false, shortHop: false, runFrames: 0, shield: SHIELD_MAX, invuln: 0,
    lastHitBy: -1, holding: -1, heldBy: -1, ledge: -1, ledgeCooldown: 0,
    prevInput: 0, pressFrame: [-1, -1, -1, -1], downPressFrame: -1, dirPressFrame: -1, smashInput: 0, dropThrough: -1,
  };
}

/** `kinds`: quale lottatore per ogni giocatore (indici nel ROSTER). */
export function createGame(players = 2, kinds?: number[]): GameState {
  return {
    frame: 0,
    fighters: Array.from({ length: players }, (_, i) => createFighter(i, kinds?.[i] ?? i % 2)),
    projectiles: [],
    winner: -1,
    resetTimer: 0,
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
