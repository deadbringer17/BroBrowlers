/**
 * Tutte le unità sono INTERE: millimetri e frame (60 al secondo).
 * Niente float nella logica di gioco = stessa partita su ogni browser.
 *
 * Vista laterale: x orizzontale (positivo a destra), y verticale (positivo in alto).
 * La posizione di un lottatore è quella dei suoi piedi.
 */
export const FPS = 60;
export const DIR_ONE = 1024; // le direzioni sono vettori interi scalati di 1024

// Corpo
export const HALF_WIDTH = 280;
/** Spinta massima (mm/frame) quando due lottatori a terra si sovrappongono. */
export const PUSH_SPEED = 8;
export const STAND_HEIGHT = 1800;
export const CROUCH_HEIGHT = 1200;

// Movimento a terra
export const WALK_MAX = 60;
export const WALK_ACCEL = 10;
export const GROUND_FRICTION = 8;

// Salti e aria
export const JUMPSQUAT_FRAMES = 3;
export const FULL_HOP = 165; // velocità iniziale, mm/frame
export const SHORT_HOP = 110;
export const DOUBLE_JUMP = 155;
export const GRAVITY = 8;
export const MAX_FALL = 120;
export const FAST_FALL = 175;
export const AIR_ACCEL = 5;
export const AIR_MAX = 50;
export const AIR_FRICTION = 2;
export const LANDING_LAG = 4;
export const AERIAL_LANDING_LAG = 10;

// Colpi subiti
/** Rallentamento orizzontale del lancio, mm/frame per frame. */
export const LAUNCH_DECAY = 3;
/** Hitstun = knockback × 40 / 100 frame. */
export const HITSTUN_PERCENT = 40;
export const MAX_HITSTOP = 14;

// Scudo e schivate
export const SHIELD_MAX = 600;
export const SHIELD_DRAIN = 2; // per frame tenuto
export const SHIELD_REGEN = 1;
export const SHIELD_DAMAGE_MULT = 12; // punti scudo persi per ogni % di danno
export const SHIELD_DROP_FRAMES = 6;
export const SHIELD_BREAK_FRAMES = 180;
export const ROLL_FRAMES = 24;
export const ROLL_SPEED = 65;
export const ROLL_INVULN: [number, number] = [4, 16];
export const SPOTDODGE_FRAMES = 20;
export const SPOTDODGE_INVULN: [number, number] = [3, 15];
export const AIRDODGE_FRAMES = 30;
export const AIRDODGE_INVULN: [number, number] = [3, 22];

// Speciale su (recupero)
export const UPSPECIAL_LIFT = 200;

// Partita
export const STOCKS = 3;
export const RESPAWN_FRAMES = 60;
export const RESPAWN_INVULN = 120;
export const GAME_OVER_RESET_FRAMES = 240;

/** Quanti frame un pulsante premuto "resta in memoria" mentre non puoi agire. */
export const INPUT_BUFFER_FRAMES = 6;
