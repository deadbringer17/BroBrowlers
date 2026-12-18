import { describe, expect, it } from 'vitest';
import { bakeHitboxes } from '../src/canon/bake';
import { CROUCH_HEIGHT } from '../src/sim/constants';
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

  it("l'altezza all'impatto rispetta il livello del colpo", () => {
    for (const m of Object.values(MOVES)) {
      const [, , y, z, r] = m.hitboxes[m.startup - 1];
      expect(z).toBeGreaterThan(500); // all'impatto il colpo è davanti al corpo
      if (m.level === 'high') expect(y - r).toBeGreaterThan(CROUCH_HEIGHT); // passa sopra chi è accovacciato
      if (m.level === 'mid') expect(y - r).toBeLessThan(CROUCH_HEIGHT); // prende chi è accovacciato
      if (m.level === 'low') expect(y).toBeLessThan(400);
    }
  });
});
