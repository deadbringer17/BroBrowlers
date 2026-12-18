import { board, distance, key, neighbors, path, type Hex } from '../arena/hex';

export const field = board(3);
const inside = (h: Hex) => distance({ q: 0, r: 0 }, h) <= 3;
export const same = (a: Hex, b: Hex) => key(a) === key(b);
export const limit = (a: Hex, b: Hex) => (distance(a, b) <= 1 ? 1 : 3);
export const moves = [
  [
    { name: 'Artiglio', range: 1, damage: 40 },
    { name: 'Soffio', range: 4, damage: 16 },
    { name: 'Eruzione', range: 3, damage: 26 },
  ],
  [
    { name: 'Morso', range: 1, damage: 44 },
    { name: 'Ululato', range: 3, damage: 18 },
    { name: 'Balzo', range: 4, damage: 24 },
  ],
];
export type Plan = { steps: Hex[]; move: number; target: Hex | null };
export const empty = (): Plan => ({ steps: [], move: -1, target: null });
export function routes(a: Hex, b: Hex) {
  const options = new Map<string, Hex[]>([[key(a), []]]);
  for (const h of field) {
    if (distance(a, h) > limit(a, b)) continue;
    const steps = path(a, h, (c) => inside(c) && !same(c, b));
    if (steps.length && steps.length <= limit(a, b)) options.set(key(h), steps);
  }
  return options;
}
export function aims(origin: Hex, id: number, move: number) {
  const spec = moves[id][move];
  return spec ? field.filter((h) => distance(origin, h) > 0 && distance(origin, h) <= spec.range) : [];
}
export function area(origin: Hex, p: Plan) {
  const h = p.target;
  if (!h) return [];
  if (p.move === 0) return [h];
  if (p.move === 1) return [h, ...neighbors(h)].filter((c) => inside(c) && !same(c, origin));
  // Tre caselle sulla stessa fila esagonale, orientata verso il bersaglio.
  const d = distance(origin, h);
  return [h, ...neighbors(h).filter((c) => inside(c) && distance(origin, c) === d)];
}
export function resolve(start: Hex[], plans: Plan[], ids: number[]) {
  const zones = plans.map((p, i) => area(p.steps.at(-1) ?? start[i], p));
  const frames = [start];
  let blocked = false;
  for (let k = 0; k < Math.max(...plans.map((p) => p.steps.length)); k++) {
    const prev = frames.at(-1)!;
    const next = plans.map((p, i) => p.steps[k] ?? prev[i]);
    if (same(next[0], next[1]) || (same(next[0], prev[1]) && same(next[1], prev[0]))) {
      blocked = true;
      break;
    }
    frames.push(next);
  }
  const end = frames.at(-1)!;
  // Calcolo su una fotografia condivisa prima di modificare i punti vita.
  const damage = plans.map((p, i) => (zones[i].some((h) => same(h, end[1 - i])) ? moves[ids[i]][p.move].damage : 0));
  return { frames, zones, damage, blocked };
}
// La CPU decide prima che il giocatore inizi a pianificare.
export function think(a: Hex, b: Hex, id: number, random = Math.random): Plan {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  const choices = [...routes(a, b).values()].filter((s) => distance(s.at(-1) ?? a, b) <= Math.min(3, distance(a, b)));
  const steps = pick(
    choices.length
      ? choices
      : [...routes(a, b).values()].sort((s, t) => distance(s.at(-1) ?? a, b) - distance(t.at(-1) ?? a, b)).slice(0, 2),
  );
  const origin = steps.at(-1) ?? a;
  const move = distance(origin, b) === 1 && random() < 0.37 ? 0 : random() < 0.55 ? 1 : 2;
  const targets = aims(origin, id, move);
  const near = targets.filter((t) => distance(t, b) <= 1);
  const target = targets.find((t) => same(t, b));
  return { steps, move, target: target && random() < 0.6 ? target : pick(near.length ? near : targets) };
}
