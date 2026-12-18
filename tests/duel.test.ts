import { it, expect } from 'vitest';
import { Match, ground, rocks, trees, river, cells, type Command } from '../src/duel/match';
import { toWorld } from '../src/arena/hex';
const idle = { x: 0, z: 0 };
function run(m: Match, n: number, c: Command = idle) {
  for (let i = 0; i < n; i++) m.step(c, idle);
}
it('aggira i rilievi usando la scacchiera', () => {
  const m = new Match(),
    u = m.units[0];
  const target = { q: -5, r: -1 };
  const route = m.route(u, target);
  expect(route.length).toBeGreaterThan(0);
  expect(route.every((h) => ground(h, 2) <= 0.2)).toBe(true);
  run(m, 190);
  const p = toWorld(target, 1);
  expect(Math.hypot(u.x - p.x, u.z - p.z)).toBeLessThan(0.12);
});
it('si aggrappa a tronchi e sporgenze e sale col salto', () => {
  for (const h of [trees[0], rocks[0]]) {
    const m = new Match(),
      u = m.units[0];
    const p = toWorld(h, 1);
    u.x = p.x;
    u.z = p.z + 1.4;
    run(m, 1, { ...idle, grab: true });
    expect(u.hang).toEqual(h);
    run(m, 1, { ...idle, jump: true });
    expect(u.y).toBe(h.h);
    expect(u.hang).toBeNull();
  }
});
it('il ponte cede alla seconda carica e il guado rallenta', () => {
  const m = new Match(),
    u = m.units[0];
  for (const hp of [1, 0]) {
    u.x = -2.3;
    u.z = 0;
    u.energy = 100;
    run(m, 1, { ...idle, attack: 2 });
    run(m, 45);
    expect(m.bridge).toBe(hp);
  }
  expect(ground({ q: 0, r: 0 }, m.bridge)).toBeLessThan(0);
  u.x = 0;
  u.y = -0.32;
  run(m, 1, { x: 1, z: 0 });
  expect(u.x).toBeLessThan(0.06);
  expect(cells.filter(river).length).toBeGreaterThan(10);
});
it('i proiettili consumano energia e si fermano davanti alla roccia', () => {
  for (const id of [0, 1]) {
    const m = new Match(id),
      [a, b] = m.units;
    run(m, 1, { ...idle, attack: 1 });
    expect(a.energy).toBe(76);
    run(m, 60);
    expect(b.hp).toBe(89);
    a.x = -9;
    b.x = -4;
    a.z = b.z = 0;
    run(m, 1, { ...idle, attack: 1 });
    run(m, 60);
    expect(b.hp).toBe(89);
    a.energy = 0;
    run(m, 1, { ...idle, attack: 1 });
    expect(a.attack).toBe(-1);
  }
});
it('la CPU conclude il duello e il risultato resta fermo dopo il KO', () => {
  for (const id of [0, 1]) {
    const m = new Match(id);
    for (let i = 0; i < 2400 && !m.over; i++) m.step(idle);
    expect(m.units[0].hp).toBe(0);
    const frame = m.frame;
    m.step(idle);
    expect(m.frame).toBe(frame);
  }
});
it('la stessa sequenza di comandi riproduce il duello', () => {
  const fight = () => {
    const m = new Match();
    for (let n = 0; n < 1500; n++) {
      m.step({
        x: Math.cos(n / 70),
        z: Math.sin(n / 70),
        jump: n % 80 === 0,
        grab: n % 50 === 0,
        attack: n % 18 === 0 ? (n % 5) % 3 : undefined,
      });
      for (const u of m.units) if (!Number.isFinite(m.floor(u) + u.y)) throw Error('uscita dal terreno');
    }
    return m;
  };
  expect(fight()).toEqual(fight());
});
