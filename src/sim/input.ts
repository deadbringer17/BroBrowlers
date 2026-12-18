/**
 * Input di un giocatore per UN frame di simulazione: una bitmask di interi.
 * Le direzioni sono RELATIVE al lottatore (avanti = verso l'avversario),
 * così la simulazione non sa nulla della camera e un replay è solo una lista di numeri.
 */
export const IN = {
  FWD: 1 << 0,
  BACK: 1 << 1,
  /** Tap = sidestep verso lo sfondo. (Tenuto: salto, non ancora in Fase 0.) */
  UP: 1 << 2,
  /** Tap = sidestep verso la camera, tenuto = accovacciata. */
  DOWN: 1 << 3,
  P1: 1 << 4,
  P2: 1 << 5,
  K1: 1 << 6,
  K2: 1 << 7,
  /**
   * "Sfondo" è alla destra del lottatore invece che alla sinistra.
   * Lo decide il livello di input guardando la camera, così la sim resta pura.
   */
  FLIP_DEPTH: 1 << 8,
} as const;

export const ATTACK_BUTTONS = [IN.P1, IN.P2, IN.K1, IN.K2] as const;

export type FrameInput = number;
