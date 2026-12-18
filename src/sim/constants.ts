/**
 * Tutte le unità sono INTERE: millimetri e frame (60 al secondo).
 * Niente float nella logica di gioco = stessa partita su ogni browser.
 */
export const FPS = 60;

/** Le direzioni sono vettori interi scalati di 1024 (1024 = lunghezza 1). */
export const DIR_ONE = 1024;

export const ARENA_HALF = 5000; // muri a ±5 m
export const START_DISTANCE = 2000;

export const HURT_RADIUS = 300;
export const STAND_HEIGHT = 1800;
export const CROUCH_HEIGHT = 1100;
export const PUSH_DISTANCE = 600; // due capsule non si compenetrano

export const WALK_FWD_SPEED = 40; // mm/frame = 2,4 m/s
export const WALK_BACK_SPEED = 32;
export const SIDESTEP_SPEED = 45;
export const SIDESTEP_FRAMES = 14;
/** Se DOWN resta premuto oltre questi frame, il sidestep diventa accovacciata. */
export const CROUCH_HOLD_FRAMES = 4;

/** Quanti frame un pulsante premuto "resta in memoria" mentre non puoi agire. */
export const INPUT_BUFFER_FRAMES = 6;

/** Il knockback decade di 1/8 a frame. */
export const KNOCKBACK_DECAY_NUM = 7;
export const KNOCKBACK_DECAY_DEN = 8;

export const MAX_HP = 1000;
export const KO_RESET_FRAMES = 120;
