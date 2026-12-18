/**
 * Input di un giocatore per UN frame di simulazione: una bitmask di interi.
 * Vista laterale: le direzioni sono quelle dello schermo. Un replay è una lista di questi numeri.
 */
export const IN = {
  LEFT: 1 << 0,
  RIGHT: 1 << 1,
  UP: 1 << 2,
  DOWN: 1 << 3,
  ATTACK: 1 << 4,
  SPECIAL: 1 << 5,
  JUMP: 1 << 6,
  SHIELD: 1 << 7,
} as const;

/** Pulsanti che si "bufferizzano" (premuti mentre non puoi agire, eseguiti appena puoi). */
export const BUFFERED = [IN.ATTACK, IN.SPECIAL, IN.JUMP, IN.SHIELD] as const;

export type FrameInput = number;
