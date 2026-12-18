import { sampleKeys, solvePose } from './pose';
import type { RigId } from './rig';
import { RIGS } from './rigs';

/**
 * "Cottura" delle hitbox: per ogni corporatura, per ogni frame di ogni attacco, la posizione delle
 * hitbox calcolata sulle ossa, arrotondata a millimetri interi. La simulazione legge solo questi
 * numeri: niente trigonometria a runtime, stessa partita su ogni dispositivo.
 *
 * Ogni riga: [frame, x, y, z, raggio, x, y, z, raggio, ...] in spazio personaggio
 * (x = sinistra, y = su, z = avanti); una quaterna per hitbox.
 */
export interface BakedMove {
  startup: number;
  active: number;
  recovery: number;
  frames: number[][];
}
export interface BakedRig {
  body: { halfWidth: number; height: number; crouchHeight: number };
  anims: Record<string, BakedMove>;
}
export interface BakedData {
  note: string;
  rigs: Record<RigId, BakedRig>;
}

export function bakeHitboxes(): BakedData {
  const rigs = {} as Record<RigId, BakedRig>;
  for (const rig of Object.values(RIGS)) {
    const anims: Record<string, BakedMove> = {};
    for (const a of Object.values(rig.attacks)) {
      const total = a.startup - 1 + a.active + a.recovery;
      const frames: number[][] = [];
      for (let t = 1; t <= total; t++) {
        const { pose, root } = sampleKeys(a.keys, t);
        const bones = solvePose(rig.bones, pose, root);
        const row = [t];
        for (const h of a.hits) {
          const b = bones[h.bone];
          if (!b) throw new Error(`${rig.id}/${a.id}: osso ${h.bone} inesistente`);
          const at = h.at ?? 1;
          const p = [0, 1, 2].map((i) => b.joint[i] + (b.end[i] - b.joint[i]) * at);
          row.push(Math.round(p[0]) || 0, Math.round(p[1]) || 0, Math.round(p[2]) || 0, h.radius);
        }
        frames.push(row);
      }
      anims[a.id] = { startup: a.startup, active: a.active, recovery: a.recovery, frames };
    }
    rigs[rig.id] = { body: { ...rig.body }, anims };
  }
  return { note: 'GENERATO da `npm run bake` (src/canon/bake.ts). Non modificare a mano.', rigs };
}
