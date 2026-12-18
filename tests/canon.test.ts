import { describe, expect, it } from 'vitest';
import { bakeHitboxes } from '../src/canon/bake';
import { solvePose } from '../src/canon/pose';
import { RIGS } from '../src/canon/rigs';
import baked from '../src/sim/baked-hitboxes.json';
import { totalFrames, type MoveSlot } from '../src/sim/moves';
import { ROSTER } from '../src/sim/roster';

describe('corporature e hitbox cotte', () => {
  it('il file delle hitbox è aggiornato rispetto alle animazioni (altrimenti: npm run bake)', () => {
    expect(bakeHitboxes()).toEqual(baked);
  });

  it('ogni corporatura ha i piedi a terra a riposo e ossa ordinate (genitore prima dei figli)', () => {
    for (const rig of Object.values(RIGS)) {
      const seen = new Set<string>();
      for (const b of rig.bones) {
        if (b.parent) expect(seen.has(b.parent), `${rig.id}/${b.name}`).toBe(true);
        seen.add(b.name);
      }
      const rest = solvePose(rig.bones, rig.states.guard.pose, rig.states.guard.root);
      const lowest = Math.min(...rig.bones.map((b) => rest[b.name].end[1] - b.radius));
      expect(Math.abs(lowest), rig.id).toBeLessThan(140);
      const top = Math.max(...rig.bones.map((b) => Math.max(rest[b.name].end[1], rest[b.name].joint[1]) + b.radius));
      expect(Math.abs(top - rig.body.height), `${rig.id}: altezza ${top}`).toBeLessThan(260);
    }
  });

  it('ogni mossa di ogni lottatore ha una riga per frame, tutta di interi', () => {
    for (const f of ROSTER) {
      for (const m of Object.values(f.moves)) {
        expect(m.hitboxes, `${f.id}/${m.id}`).toHaveLength(totalFrames(m));
        for (const row of m.hitboxes) for (const v of row) expect(Number.isInteger(v)).toBe(true);
      }
    }
  });

  it('le hitbox all\'impatto sono dove il colpo dice di colpire, per tutti i lottatori', () => {
    for (const f of ROSTER) {
      const at = (id: MoveSlot) => {
        const m = f.moves[id];
        const row = m.hitboxes[m.startup - 1];
        const boxes = [];
        for (let i = 1; i < row.length; i += 4) boxes.push({ y: row[i + 1], z: row[i + 2] });
        return boxes;
      };
      const front = f.body.halfWidth + 150;
      const label = (id: string) => `${f.id}/${id}`;
      for (const id of ['jab', 'ftilt', 'fair', 'fsmash', 'dashAttack'] as const) expect(Math.max(...at(id).map((b) => b.z)), label(id)).toBeGreaterThan(front);
      expect(Math.min(...at('bair').map((b) => b.z)), label('bair')).toBeLessThan(-front);
      // i colpi in alto possono partire davanti (arco), ma durante la fase attiva arrivano sopra la testa
      const activeMaxY = (id: MoveSlot) => {
        const m = f.moves[id];
        let y = -Infinity;
        for (let t = m.startup - 1; t < m.startup - 1 + m.active; t++) {
          const row = m.hitboxes[t];
          for (let i = 1; i < row.length; i += 4) y = Math.max(y, row[i + 1]);
        }
        return y;
      };
      for (const id of ['utilt', 'uair', 'usmash', 'upB'] as const) expect(activeMaxY(id), label(id)).toBeGreaterThan(f.body.height);
      expect(Math.min(...at('dair').map((b) => b.y)), label('dair')).toBeLessThan(400);
      expect(Math.min(...at('dtilt').map((b) => b.y)), label('dtilt')).toBeLessThan(450);
      expect(at('grab').length, label('grab')).toBeGreaterThan(0);
    }
  });
});
