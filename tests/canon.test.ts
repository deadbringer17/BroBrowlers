import { describe, expect, it } from 'vitest';
import { bakeHitboxes } from '../src/canon/bake';
import baked from '../src/sim/baked-hitboxes.json';
import { MOVES, totalFrames } from '../src/sim/moves';

describe('manichino e hitbox cotte', () => {
  it('il file delle hitbox è aggiornato rispetto alle animazioni (altrimenti: npm run bake)', () => {
    expect(bakeHitboxes()).toEqual(baked);
  });

  it('ogni colpo ha una hitbox per ogni frame, tutta di interi', () => {
    for (const m of Object.values(MOVES)) {
      expect(m.hitboxes).toHaveLength(totalFrames(m));
      for (const row of m.hitboxes) for (const v of row) expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('le hitbox all\'impatto sono dove il colpo dice di colpire', () => {
    const at = (id: keyof typeof MOVES) => {
      const m = MOVES[id];
      const [, , y, z] = m.hitboxes[m.startup - 1];
      return { y, z };
    };
    for (const id of ['jab', 'ftilt', 'dtilt', 'fair', 'nair'] as const) expect(at(id).z).toBeGreaterThan(500); // davanti
    expect(at('bair').z).toBeLessThan(-500); // dietro
    for (const id of ['utilt', 'uair', 'upSpecial'] as const) expect(at(id).y).toBeGreaterThan(1900); // sopra la testa
    expect(at('dair').y).toBeLessThan(300); // sotto i piedi
    expect(at('dtilt').y).toBeLessThan(400); // radente
  });
});
