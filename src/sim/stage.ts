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

export const MAIN: Solid = { left: -4200, right: 4200, top: 0, bottom: -1600 };

export const PLATFORMS: SoftPlatform[] = [
  { left: -2700, right: -1100, y: 1500 },
  { left: 1100, right: 2700, y: 1500 },
  { left: -800, right: 800, y: 2900 },
];

export const BLAST = { left: -9500, right: 9500, top: 8500, bottom: -5000 };

export const SPAWNS: Array<{ x: number; dir: 1 | -1 }> = [
  { x: -2000, dir: 1 },
  { x: 2000, dir: -1 },
  { x: -1900, dir: 1 },
  { x: 1900, dir: -1 },
];
export const RESPAWN_POINT = { y: 4200 };
