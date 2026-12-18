import { describe, expect, it } from 'vitest';
import { board, distance, fromWorld, key, neighbors, path, shade, toWorld } from '../src/arena/hex';

describe('scacchiera esagonale', () => {
  it('ha 3r(r+1)+1 caselle', () => {
    expect(board(0)).toHaveLength(1);
    expect(board(7)).toHaveLength(169);
  });

  it('centro -> esagono -> centro torna uguale', () => {
    for (const h of board(6)) {
      const w = toWorld(h, 1.3);
      expect(fromWorld(w.x + 0.2, w.z - 0.2, 1.3)).toEqual(h);
    }
  });

  it('i vicini sono a distanza 1 e mai dello stesso colore', () => {
    const h = { q: 2, r: -1 };
    for (const n of neighbors(h)) {
      expect(distance(h, n)).toBe(1);
      expect(shade(n)).not.toBe(shade(h));
    }
  });

  it('il percorso è il più corto e aggira gli ostacoli', () => {
    const tiles = new Set(board(5).map(key));
    const wall = new Set(['1,0', '1,-1', '0,1']);
    const ok = (h: { q: number; r: number }) => tiles.has(key(h)) && !wall.has(key(h));
    const p = path({ q: 0, r: 0 }, { q: 3, r: 0 }, ok);
    expect(p.at(-1)).toEqual({ q: 3, r: 0 });
    expect(p.some((h) => wall.has(key(h)))).toBe(false);
    for (let i = 1; i < p.length; i++) expect(distance(p[i - 1], p[i])).toBe(1);
    expect(path({ q: 0, r: 0 }, { q: 9, r: 0 }, ok)).toEqual([]);
  });
});
