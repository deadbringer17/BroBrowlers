import { describe, expect, it } from 'vitest';
import { IN } from '../src/sim/input';
import { MOVES, frameAdvantage, totalFrames } from '../src/sim/moves';
import { createGame, hashState, type GameState } from '../src/sim/state';
import { step, type HitEvent } from '../src/sim/step';

/** Porta i due lottatori a distanza ravvicinata (entrambi camminano avanti). */
function closeIn(s: GameState): void {
  for (let i = 0; i < 20; i++) step(s, [IN.FWD, IN.FWD]);
  for (let i = 0; i < 5; i++) step(s, [0, 0]);
}

/** Preme un pulsante per un frame e poi lascia scorrere, raccogliendo gli eventi. */
function press(s: GameState, p1: number, p2Hold = 0, frames = 60): { events: HitEvent[]; at: number[] } {
  const events: HitEvent[] = [];
  const at: number[] = [];
  for (let i = 0; i < frames; i++) {
    const ev = step(s, [i === 0 ? p1 : 0, p2Hold]);
    for (const e of ev) {
      events.push(e);
      at.push(i + 1);
    }
  }
  return { events, at };
}

describe('simulazione', () => {
  it('è deterministica: stessi input, stesso stato', () => {
    let seed = 12345;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0);
    const inputs: Array<[number, number]> = [];
    for (let i = 0; i < 3000; i++) inputs.push([rnd() & 0x1ff, rnd() & 0x1ff]);

    const a = createGame();
    const b = createGame();
    for (const inp of inputs) step(a, inp);
    for (const inp of inputs) step(b, inp);
    expect(hashState(a)).toBe(hashState(b));
    // E nello stato ci sono solo interi.
    for (const f of a.fighters) {
      for (const v of [f.x, f.z, f.fx, f.fz, f.hp, f.vx, f.vz]) expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('il jab colpisce esattamente al suo frame di startup', () => {
    const s = createGame();
    closeIn(s);
    const { events, at } = press(s, IN.P1);
    expect(events).toHaveLength(1);
    expect(events[0].kind).toBe('hit');
    expect(at[0]).toBe(MOVES.jab.startup);
    expect(events[0].advantage).toBe(frameAdvantage(MOVES.jab, false));
    expect(s.fighters[1].hp).toBe(1000 - MOVES.jab.damage);
  });

  it("l'hitstop congela entrambi i lottatori", () => {
    const s = createGame();
    closeIn(s);
    for (let i = 0; i < MOVES.jab.startup; i++) step(s, [i === 0 ? IN.P1 : 0, 0]);
    const [a, d] = s.fighters;
    expect(a.hitstop).toBe(MOVES.jab.hitstop);
    const tA = a.t;
    const stun = d.stun;
    step(s, [0, 0]);
    expect(a.t).toBe(tA);
    expect(d.stun).toBe(stun);
    for (let i = 0; i < MOVES.jab.hitstop; i++) step(s, [0, 0]);
    expect(a.t).toBe(tA + 1);
  });

  it('la guardia in piedi para alti e medi ma non i bassi', () => {
    for (const [btn, expected] of [
      [IN.P1, 'block'],
      [IN.P2, 'block'],
      [IN.K1, 'hit'],
    ] as const) {
      const s = createGame();
      closeIn(s);
      const { events } = press(s, btn, IN.BACK);
      expect(events[0]?.kind).toBe(expected);
    }
  });

  it('la guardia bassa para i bassi, prende i medi e gli alti passano sopra', () => {
    const s1 = createGame();
    closeIn(s1);
    expect(press(s1, IN.K1, IN.BACK | IN.DOWN).events[0]?.kind).toBe('block');

    const s2 = createGame();
    closeIn(s2);
    expect(press(s2, IN.P2, IN.BACK | IN.DOWN).events[0]?.kind).toBe('hit');

    const s3 = createGame();
    closeIn(s3);
    expect(press(s3, IN.P1, IN.DOWN | IN.BACK).events).toHaveLength(0);
  });

  it('un input premuto durante il recovery entra nel buffer', () => {
    const s = createGame();
    closeIn(s);
    const total = totalFrames(MOVES.jab) + MOVES.jab.hitstop;
    const events: HitEvent[] = [];
    for (let i = 0; i < 80; i++) {
      // Secondo jab premuto 3 frame prima che il primo finisca.
      const inp = i === 0 || i === total - 3 ? IN.P1 : 0;
      events.push(...step(s, [inp, 0]));
    }
    expect(events.filter((e) => e.moveId === 'jab')).toHaveLength(2);
  });

  it('il sidestep schiva un colpo lineare', () => {
    const control = createGame();
    closeIn(control);
    expect(press(control, IN.K2).events[0]?.kind).toBe('hit');

    const s = createGame();
    closeIn(s);
    const events: HitEvent[] = [];
    for (let i = 0; i < 40; i++) {
      events.push(...step(s, [i === 0 ? IN.K2 : 0, i === 0 ? IN.UP : 0]));
    }
    expect(events).toHaveLength(0);
  });

  it('i muri contengono i lottatori', () => {
    const s = createGame();
    for (let i = 0; i < 600; i++) step(s, [IN.BACK, IN.BACK]);
    for (const f of s.fighters) expect(Math.abs(f.x)).toBeLessThanOrEqual(4700);
  });

  it('KO e reset del round', () => {
    const s = createGame();
    s.fighters[1].hp = 10;
    closeIn(s);
    const { events } = press(s, IN.P1, 0, 30);
    expect(events[0].ko).toBe(true);
    expect(s.fighters[1].state).toBe('ko');
    for (let i = 0; i < 200; i++) step(s, [0, 0]);
    expect(s.fighters[1].hp).toBe(1000);
  });
});
