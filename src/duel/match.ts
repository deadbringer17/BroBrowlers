import { fromWorld, toWorld, path, key, type Hex } from '../arena/hex';
import { ROSTER } from '../sim/roster';
import { totalFrames } from '../sim/moves';

export const species = ['ember', 'fang'].map((id) => ROSTER.find((c) => c.id === id)!);
export const slots = ['jab', 'neutralB', 'sideB'] as const;
export const costs = [0, 24, 36];
export type Command = { x: number; z: number; jump?: boolean; grab?: boolean; attack?: number };
type Point = { x: number; z: number; y: number };
type Planar = Pick<Point, 'x' | 'z'>;
const dist = (a: Planar, b: Planar) => Math.hypot(a.x - b.x, a.z - b.z);
export const cells: Hex[] = [];
for (let r = -5; r <= 5; r++) for (let q = -9; q <= 9; q++) if (Math.abs(q + r / 2) <= 6.5) cells.push({ q, r });
// Le celle delimitano il percorso. Il movimento tra i centri rimane continuo.
const valid = new Set(cells.map(key));
export const rocks = [
  { q: -3, r: -2, h: 1.55 },
  { q: -2, r: -2, h: 1.55 },
  { q: -3, r: -3, h: 2.65 },
  { q: 3, r: 2, h: 1.55 },
  { q: 2, r: 2, h: 1.55 },
  { q: 3, r: 3, h: 2.65 },
  { q: 5, r: -3, h: 2.5 },
  { q: -5, r: 3, h: 2.5 },
  { q: -4, r: 0, h: 1.1 },
  { q: 4, r: 0, h: 1.1 },
];
export const trees = [
  { q: -5, r: 1, h: 3.1 },
  { q: 5, r: -1, h: 3.1 },
];
const heights = new Map([...rocks, ...trees].map((o) => [key(o), o.h]));
export const river = (h: Hex) => Math.abs(h.q + h.r / 2) <= 0.5;
export const ground = (h: Hex, bridge: number) =>
  !valid.has(key(h)) ? Infinity : river(h) ? (!h.r && bridge ? 0.16 : -0.32) : (heights.get(key(h)) ?? 0);
function unit(id: number, x: number) {
  return {
    id,
    x,
    z: 0,
    y: 0,
    dx: -Math.sign(x),
    dz: 0,
    vy: 0,
    kx: 0,
    kz: 0,
    hp: 100,
    energy: 100,
    attack: -1,
    t: 0,
    hit: false,
    stun: 0,
    cd: 0,
    air: false,
    moving: false,
    hang: null as Hex | null,
    route: [] as Hex[],
  };
}
export type Unit = ReturnType<typeof unit>;
export type Burst = Point & { type: 'hit' | 'cast' | 'jump' | 'wood' | 'grab'; id: number };
type Shot = Point & { vx: number; vz: number; vy: number; owner: Unit; life: number };
const hex = (p: Point) => fromWorld(p.x, p.z, 1);
/** Passo fisso di 1/60 s. Coordinate in metri e velocità in metri per passo. */
export class Match {
  units: Unit[];
  shots: Shot[] = [];
  events: Burst[] = [];
  bridge = 2;
  frame = 0;
  constructor(id = 0) {
    this.units = [unit(id, -3.3), unit(1 - id, 3.3)];
  }
  get over() {
    return this.units.some((u) => u.hp <= 0);
  }
  floor(p: Point) {
    return ground(hex(p), this.bridge);
  }
  route(u: Unit, h: Hex) {
    const from = hex(u);
    const steps = path(from, h, (c) => ground(c, this.bridge) <= 0.2 || key(c) === key(from));
    u.route = steps;
    return steps;
  }
  private cpu(u: Unit, v: Unit): Command {
    const d = dist(u, v),
      n = this.frame;
    if (n < 94) return { x: 0, z: 0 };
    if (n % 22 === 0) this.route(u, hex(v));
    const high = v.y > u.y + 0.8;
    const evade = n % 210 > 168 && d < 4;
    const attack =
      n % 30 === 0 && n % 150 >= 45 && !u.stun && !evade
        ? d < 1.6 && !high
          ? 0
          : d > 2 && d < 9 && n % 120 < 32
            ? 1
            : d < 5.3 && d > 1.6 && n % 96 < 40
              ? 2
              : undefined
        : undefined;
    const direct = (high && d < 3) || d < 2 || !u.route.length;
    return {
      attack,
      grab: !!u.hang || (high && d < 2),
      jump: (high && d < 2.8) || n % 260 === 0,
      x: evade ? u.z - v.z : direct ? v.x - u.x : 0,
      z: evade ? v.x - u.x : direct ? v.z - u.z : 0,
    };
  }
  private emit(u: Unit, type: Burst['type']) {
    this.events.push({ x: u.x, y: u.y, z: u.z, id: u.id, type });
  }
  private damage(u: Unit, v: Unit, amount: number, push: number, dx: number, dz: number) {
    v.hp = Math.max(0, v.hp - amount);
    v.kx = dx * push;
    v.kz = dz * push;
    v.vy = 0.086;
    v.air = true;
    v.stun = 12;
    v.attack = -1;
    v.hang = null;
    this.emit(v, 'hit');
    u.energy = Math.min(100, u.energy + 4);
  }
  private move(u: Unit, x: number, z: number) {
    for (const axis of ['x', 'z'] as const) {
      const old = u[axis];
      u[axis] += axis === 'x' ? x : z;
      const h = this.floor(u);
      if (h > u.y + 0.51) u[axis] = old;
      else if (h > u.y) {
        u.y = h;
        u.vy = 0;
        u.air = false;
      }
    }
  }
  private act(u: Unit, v: Unit, c: Command) {
    u.moving = false;
    if (u.cd) u.cd--;
    if (u.stun) {
      u.stun--;
      c = { x: 0, z: 0 };
    }
    if (u.hang) {
      if (c.jump || c.grab) {
        const p = toWorld(u.hang, 1);
        u.x = p.x;
        u.z = p.z;
        u.y = ground(u.hang, this.bridge);
        u.hang = null;
        u.vy = 0;
        u.air = false;
        this.emit(u, 'jump');
      }
      return;
    }
    if (c.grab && u.attack < 0) {
      const near = [...trees, ...rocks]
        .filter((h) => h.h > u.y + 0.51 && dist(u, toWorld(h, 1)) < 1.88)
        .sort((a, b) => dist(u, toWorld(a, 1)) - dist(u, toWorld(b, 1)))[0];
      if (near) {
        const p = toWorld(near, 1),
          d = Math.hypot(p.x - u.x, p.z - u.z) || 1;
        u.dx = (p.x - u.x) / d;
        u.dz = (p.z - u.z) / d;
        u.x = p.x - u.dx * 1.04;
        u.z = p.z - u.dz * 1.04;
        u.y = Math.max(this.floor(u), near.h - 1);
        u.hang = near;
        u.route = [];
        this.emit(u, 'grab');
        return;
      }
    }
    if (c.jump && !u.air && !u.stun && u.attack < 0) {
      u.vy = u.id ? 0.245 : 0.211;
      u.air = true;
      this.emit(u, 'jump');
    }
    if (u.attack < 0) {
      u.energy = Math.min(100, u.energy + 0.32);
      let { x, z } = c;
      if (x || z) u.route = [];
      else if (u.route.length) {
        const p = toWorld(u.route[0], 1);
        x = p.x - u.x;
        z = p.z - u.z;
        if (Math.hypot(x, z) < 0.115) {
          u.route.shift();
          x = z = 0;
        }
      }
      const len = Math.hypot(x, z),
        d = dist(u, v);
      if (len && !u.stun) {
        u.dx = x / len;
        u.dz = z / len;
        u.moving = true;
        const speed = (u.id ? 0.106 : 0.093) * (this.floor(u) < 0 && !u.air ? 0.52 : 1);
        this.move(u, u.dx * speed, u.dz * speed);
      }
      if (c.attack !== undefined && !u.cd && u.energy >= costs[c.attack]) {
        u.attack = c.attack;
        u.t = 0;
        u.hit = false;
        u.energy -= costs[u.attack];
        u.route = [];
      }
      if ((!len || u.attack >= 0) && d > 0.01) {
        const l = dist(u, v) || 1;
        u.dx = (v.x - u.x) / l;
        u.dz = (v.z - u.z) / l;
      }
    }
    u.vy -= 0.012;
    u.y += u.vy;
    const floor = this.floor(u);
    if (u.y <= floor) {
      u.y = floor;
      u.vy = 0;
      u.air = false;
    } else u.air = true;
    this.move(u, u.kx, u.kz);
    u.kx *= 0.82;
    u.kz *= 0.82;
    if (u.attack < 0) return;
    const spec = species[u.id].moves[slots[u.attack]];
    u.t++;
    if (u.t === spec.startup) {
      this.emit(u, 'cast');
      if (u.attack === 1) {
        const speed = u.id ? 0.22 : 0.26;
        this.shots.push({
          owner: u,
          x: u.x,
          z: u.z,
          y: u.y + 0.93,
          vx: u.dx * speed,
          vz: u.dz * speed,
          vy: Math.max(-0.12, Math.min(0.12, ((v.y - u.y) * speed) / Math.max(1, dist(u, v)))),
          life: 47,
        });
      }
    }
    if (u.t >= spec.startup && u.t < spec.startup + spec.active && u.attack !== 1) {
      const rush = u.attack === 2;
      if (rush) {
        this.move(u, u.dx * 0.48, u.dz * 0.48);
        if (this.bridge && u.y < 0.85 && Math.abs(u.x) < 1.1 && Math.abs(u.z) < 0.83 && u.cd === 0) {
          this.bridge--;
          u.cd = 14;
          this.events.push({ type: 'wood', x: 0, y: 0.2, z: 0, id: u.id });
        }
      }
      // Proietta le sfere canoniche lungo la direzione bloccata all’avvio del colpo.
      const row = spec.hitboxes[u.t - 1];
      for (let i = 1; i < row.length && !u.hit; i += 4) {
        const reach = row[i + 2] / 1000,
          y = u.y + row[i + 1] / 1000,
          r = row[i + 3] / 1000 + 0.68;
        if (Math.hypot(u.x + u.dx * reach - v.x, u.z + u.dz * reach - v.z, Math.max(0, v.y - y, y - v.y - 1.42)) < r) {
          this.damage(u, v, rush ? 17 : 7, rush ? 0.35 : 0.105, u.dx, u.dz);
          u.hit = true;
        }
      }
    }
    if (u.t >= totalFrames(spec)) {
      u.attack = -1;
      u.cd = 5;
    }
  }
  step(input: Command, other?: Command) {
    this.events.length = 0;
    if (this.over) return;
    this.frame++;
    const [a, b] = this.units;
    const ai = other ?? this.cpu(b, a);
    for (const i of [this.frame % 2, 1 - (this.frame % 2)]) this.act(this.units[i], this.units[1 - i], i ? ai : input);
    const d = dist(a, b);
    if (d < 1.02 && Math.abs(a.y - b.y) < 1 && !a.hang && !b.hang) {
      const x = ((d ? (a.x - b.x) / d : 1) * (1.02 - d)) / 2,
        z = ((d ? (a.z - b.z) / d : 0) * (1.02 - d)) / 2;
      this.move(a, x, z);
      this.move(b, -x, -z);
    }
    this.shots = this.shots.filter((s) => {
      s.x += s.vx;
      s.z += s.vz;
      s.y += s.vy;
      if (--s.life <= 0 || s.y < this.floor(s)) return false;
      const v = s.owner === a ? b : a;
      if (dist(s, v) < 0.86 && Math.abs(s.y - v.y - 0.8) < 0.94) {
        this.damage(s.owner, v, 11, 0.18, s.vx * 4, s.vz * 4);
        return false;
      }
      return true;
    });
  }
}
