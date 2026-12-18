/**
 * L'arena: una piattaforma principale solida e tre piattaforme "morbide"
 * (ci si sale da sotto, si scende tenendo giù). Fuori dalle zone di esplosione si perde una vita.
 */
export interface Solid {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface SoftPlatform {
  left: number;
  right: number;
  y: number;
}

/**
 * Proporzioni del genere: la piattaforma principale è larga circa 8 lottatori in piedi,
 * le zone di esplosione stanno lontane (quasi 3 volte la mezza larghezza dello stage).
 */
export const MAIN: Solid = { left: -7560, right: 7560, top: 0, bottom: -2880 };

export const PLATFORMS: SoftPlatform[] = [
  { left: -4860, right: -1980, y: 2700 },
  { left: 1980, right: 4860, y: 2700 },
  { left: -1440, right: 1440, y: 5220 },
];

export const BLAST = { left: -21000, right: 21000, top: 15500, bottom: -10000 };

export const SPAWNS: Array<{ x: number; dir: 1 | -1 }> = [
  { x: -3600, dir: 1 },
  { x: 3600, dir: -1 },
  { x: -3420, dir: 1 },
  { x: 3420, dir: -1 },
];
/** La piattaforma di rientro: sopra il centro, più in alto della piattaforma in cima. */
export const RESPAWN_POINT = { y: 7400 };
