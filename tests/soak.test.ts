import { describe, expect, it } from 'vitest';
import { Cpu, type CpuLevel } from '../src/game/cpu';
import { ROSTER } from '../src/sim/roster';
import { createGame } from '../src/sim/state';
import { step } from '../src/sim/step';

function play(kinds: number[], level: CpuLevel, seed: number) {
  const s = createGame(2, kinds);
  const a = new Cpu(seed * 7919, level);
  const b = new Cpu(seed * 104729, level);
  let frames = 0;
  let idleFrames = 0;
  const used = new Set<string>();
  while (s.winner < 0 && frames < 60 * 60 * 8) {
    const x0 = s.fighters.map((f) => f.x);
    step(s, [a.next(s, 0), b.next(s, 1)]);
    for (const f of s.fighters) if (f.move) used.add(f.move);
    frames++;
    // nessuno resta fermo nello stesso punto per un minuto intero
    idleFrames = s.fighters.every((f, i) => f.x === x0[i]) ? idleFrames + 1 : 0;
    expect(idleFrames).toBeLessThan(3600);
  }
  return { s, used };
}

describe('partite CPU contro CPU', () => {
  it.each([1, 2, 3] as CpuLevel[])('livello %i: la partita finisce e nessuno resta bloccato', (level) => {
    for (let seed = 1; seed <= 3; seed++) expect(play([0, 1], level, seed).s.winner).toBeGreaterThanOrEqual(0);
  });

  it('tutti gli scontri tra lottatori diversi arrivano alla fine, usando molte mosse', () => {
    const used = new Set<string>();
    for (let a = 0; a < ROSTER.length; a++) {
      for (let b = 0; b < ROSTER.length; b++) {
        const r = play([a, b], 3, a * 5 + b + 1);
        expect(r.s.winner, `${ROSTER[a].id} contro ${ROSTER[b].id}`).toBeGreaterThanOrEqual(0);
        for (const m of r.used) used.add(m);
      }
    }
    expect(used.size).toBeGreaterThan(15);
  });
});
