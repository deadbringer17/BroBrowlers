import { describe, expect, it } from 'vitest';
import { Cpu } from '../src/game/cpu';
import { createGame, hashState } from '../src/sim/state';
import { step } from '../src/sim/step';

function fight(frames: number) {
  const s = createGame();
  const a = new Cpu(1);
  const b = new Cpu(2);
  let contacts = 0;
  for (let i = 0; i < frames; i++) contacts += step(s, [a.next(s, 0), b.next(s, 1)]).length;
  return { s, contacts };
}

describe('CPU', () => {
  it('combatte davvero: si avvicina e si scambia colpi', () => {
    const { s, contacts } = fight(3600);
    expect(contacts).toBeGreaterThan(10);
    expect(s.fighters.some((f) => f.hp < 1000) || s.koTimer > 0 || contacts > 0).toBe(true);
  });

  it('a parità di seme, due partite CPU contro CPU sono identiche', () => {
    expect(hashState(fight(3600).s)).toBe(hashState(fight(3600).s));
  });
});
