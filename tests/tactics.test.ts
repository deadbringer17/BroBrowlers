import { it, expect } from 'vitest';
import { distance, key } from '../src/arena/hex';
import { area, aims, empty, field, limit, resolve, routes, think } from '../src/duel/tactics';
const at = (q: number, r = 0) => ({ q, r });
const hit = (q: number) => ({ steps: [], target: at(q), move: 0 });
it('blocca il budget a inizio turno per entrambe le creature', () => {
  for (const a of field)
    for (const b of field) {
      if (!distance(a, b)) continue;
      const n = distance(a, b) === 1 ? 1 : 3;
      expect(limit(a, b)).toBe(n);
      const choices = routes(a, b);
      expect(choices.has(key(b))).toBe(false);
      for (const steps of choices.values()) if (steps.length > n) throw Error('Percorso troppo lungo');
    }
  expect(routes(at(-2), at(2)).get(key(at(1)))).toHaveLength(3);
});
it('schivare lascia vuoto il bersaglio senza spostare la mira', () => {
  const r = resolve([at(0), at(1)], [hit(1), { ...empty(), steps: [at(2)] }], [0, 1]);
  expect(r.damage).toEqual([0, 0]);
  expect(r.zones[0]).toEqual([at(1)]);
});
it('colpisce chi entra nella casella prevista e risolve anche un doppio KO', () => {
  const r = resolve(
    [at(-2), at(2)],
    [
      { ...hit(1), steps: [at(-1), at(0)] },
      { ...hit(0), steps: [at(1)] },
    ],
    [0, 1],
  );
  expect(r.damage).toEqual([40, 44]);
  expect(r.frames.at(-1)).toEqual([at(0), at(1)]);
});
it('ferma entrambi se convergono o si scambiano le posizioni', () => {
  for (const b of [at(1), at(0)]) {
    const r = resolve(
      [at(-1), b],
      [
        { ...empty(), steps: [at(0)] },
        { ...empty(), steps: [b.q ? at(0) : at(-1)] },
      ],
      [0, 1],
    );
    expect(r.blocked).toBe(true);
    expect(r.frames).toHaveLength(1);
  }
});
it('le tre mosse coprono aree diverse', () => {
  const start = at(-2);
  expect(area(start, { ...hit(0), move: 1 })).toHaveLength(7);
  expect(area(start, { ...hit(0), move: 2 })).toHaveLength(3);
  expect(aims(start, 0, 0)).not.toContainEqual(at(0));
});
it('la CPU usa solo percorsi e mosse legali anche agli angoli', () => {
  for (const a of field)
    for (const b of [at(-3), at(3), at(0)]) {
      if (!distance(a, b)) continue;
      for (const id of [0, 1]) {
        const p = think(a, b, id, () => 0.93);
        expect(p.steps.length).toBeLessThanOrEqual(limit(a, b));
        expect(aims(p.steps.at(-1) ?? a, id, p.move)).toContainEqual(p.target);
      }
    }
});
