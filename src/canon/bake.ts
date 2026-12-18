import { ATTACK_ANIMS } from './anims';
import { sampleKeys, solvePose } from './pose';

/**
 * "Cottura" delle hitbox: per ogni frame di ogni attacco, la posizione della hitbox
 * calcolata sulle ossa del manichino, arrotondata a millimetri interi.
 * Il risultato è un file dati che la simulazione legge così com'è: niente trigonometria a runtime.
 *
 * Ogni riga: [frame, x, y, z, raggio] in spazio personaggio (x = sinistra, z = avanti).
 */
export type BakedFrame = [number, number, number, number, number];
export interface BakedMove {
  startup: number;
  active: number;
  recovery: number;
  frames: BakedFrame[];
}
export interface BakedData {
  note: string;
  moves: Record<string, BakedMove>;
}

export function bakeHitboxes(): BakedData {
  const moves: Record<string, BakedMove> = {};
  for (const a of Object.values(ATTACK_ANIMS)) {
    const total = a.startup - 1 + a.active + a.recovery;
    const frames: BakedFrame[] = [];
    for (let t = 1; t <= total; t++) {
      const { pose, root } = sampleKeys(a.keys, t);
      const bones = solvePose(pose, root);
      const [x, y, z] = bones[a.hitBone].end;
      frames.push([t, Math.round(x), Math.round(y), Math.round(z), a.hitRadius]);
    }
    moves[a.id] = { startup: a.startup, active: a.active, recovery: a.recovery, frames };
  }
  return { note: 'GENERATO da `npm run bake` (src/canon/bake.ts). Non modificare a mano.', moves };
}
