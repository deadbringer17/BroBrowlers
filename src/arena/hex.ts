/**
 * Matematica della scacchiera esagonale (coordinate assiali q, r; esagoni "a punta in su").
 * Solo funzioni pure: nessun import da three o dal DOM, così si testa da sola.
 */
export interface Hex {
  q: number;
  r: number;
}

/** Le sei direzioni assiali, in senso antiorario a partire da destra. */
export const DIRS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export const key = (h: Hex): string => `${h.q},${h.r}`;
export const add = (a: Hex, b: Hex): Hex => ({ q: a.q + b.q, r: a.r + b.r });
export const neighbors = (h: Hex): Hex[] => DIRS.map((d) => add(h, d));

export function distance(a: Hex, b: Hex): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** Tutti gli esagoni entro `radius` dal centro (una scacchiera a forma di grande esagono). */
export function board(radius: number): Hex[] {
  const out: Hex[] = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) out.push({ q, r });
  }
  return out;
}

/** Centro dell'esagono sul piano (x, z) per esagoni di raggio `size`. */
export function toWorld(h: Hex, size: number): { x: number; z: number } {
  return { x: size * Math.sqrt(3) * (h.q + h.r / 2), z: size * 1.5 * h.r };
}

/** Esagono che contiene il punto (x, z). */
export function fromWorld(x: number, z: number, size: number): Hex {
  const q = ((Math.sqrt(3) / 3) * x - z / 3) / size;
  const r = ((2 / 3) * z) / size;
  return round(q, r);
}

function round(qf: number, rf: number): Hex {
  const sf = -qf - rf;
  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);
  const dq = Math.abs(q - qf);
  const dr = Math.abs(r - rf);
  const ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q: q + 0, r: r + 0 }; // +0 toglie gli zeri negativi
}

/** Colore della casella: tre colori, mai uguali tra vicini (la "scacchiera" esagonale). */
export const shade = (h: Hex): number => (((h.q - h.r) % 3) + 3) % 3;

/**
 * Percorso più breve da `from` a `to` passando solo per caselle percorribili (ricerca in ampiezza).
 * Restituisce le caselle dopo `from`, fino a `to` compresa; vuoto se irraggiungibile.
 */
export function path(from: Hex, to: Hex, walkable: (h: Hex) => boolean): Hex[] {
  if (!walkable(to)) return [];
  const prev = new Map<string, Hex | null>([[key(from), null]]);
  const queue: Hex[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (cur.q === to.q && cur.r === to.r) break;
    for (const n of neighbors(cur)) {
      const k = key(n);
      if (!prev.has(k) && walkable(n)) {
        prev.set(k, cur);
        queue.push(n);
      }
    }
  }
  if (!prev.has(key(to))) return [];
  const out: Hex[] = [];
  for (let h: Hex | null = to; h && key(h) !== key(from); h = prev.get(key(h)) ?? null) out.unshift(h);
  return out;
}
