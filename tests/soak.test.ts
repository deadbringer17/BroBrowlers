import { describe, expect, it } from 'vitest';
import { Cpu, type CpuLevel } from '../src/game/cpu';
import { createGame } from '../src/sim/state';
import { step } from '../src/sim/step';

describe('partite CPU contro CPU', () => {
  it.each([1, 2, 3] as CpuLevel[])('livello %i: la partita finisce e nessuno resta bloccato', (level) => {
    for (let seed = 1; seed <= 4; seed++) {
      const s = createGame();
      const a = new Cpu(seed * 7919, level);
      const b = new Cpu(seed * 104729, level);
      let frames = 0;
      let idleFrames = 0;
      while (s.winner < 0 && frames < 60 * 60 * 8) {
        const x0 = s.fighters.map((f) => f.x);
        step(s, [a.next(s, 0), b.next(s, 1)]);
        frames++;
        // nessuno resta fermo nello stesso punto per un minuto intero
        idleFrames = s.fighters.every((f, i) => f.x === x0[i]) ? idleFrames + 1 : 0;
        expect(idleFrames).toBeLessThan(3600);
      }
      expect(s.winner).toBeGreaterThanOrEqual(0);
    }
  });
});
