import { HALF_WIDTH } from '../sim/constants';
import { IN } from '../sim/input';
import { MOVES, phaseAt } from '../sim/moves';
import { MAIN } from '../sim/stage';
import type { GameState } from '../sim/state';

export type CpuLevel = 1 | 2 | 3;

/**
 * Avversario CPU per il picchiaduro a piattaforme. Non fa parte della simulazione:
 * produce input come un giocatore (riproducibili dato il seme), quindi la partita resta deterministica.
 */
export class Cpu {
  private seed: number;
  private plan = 0;
  private planFrames = 0;
  private cooldown = 40;
  private reactedTo = -1;
  private readonly aggro: number;
  private readonly defense: number;
  private readonly reactDelay: number;

  constructor(seed = 0x9e3779b9, level: CpuLevel = 2) {
    this.seed = seed >>> 0 || 1;
    this.aggro = [0, 0.3, 0.55, 0.85][level];
    this.defense = [0, 0.15, 0.35, 0.6][level];
    this.reactDelay = [0, 12, 7, 3][level];
  }

  private rnd(): number {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 0x100000000;
  }

  private hold(bits: number, frames: number): void {
    this.plan = bits;
    this.planFrames = frames;
  }

  next(s: GameState, me: number): number {
    const f = s.fighters[me];
    const o = s.fighters[1 - me];
    if (this.cooldown > 0) this.cooldown--;
    if (f.action === 'dead' || s.winner >= 0) return 0;

    const toward = (x: number) => (x > f.x ? IN.RIGHT : IN.LEFT);

    // 1. Recupero: fuori dalla piattaforma principale si torna verso il centro.
    const offstage = f.x < MAIN.left - HALF_WIDTH || f.x > MAIN.right + HALF_WIDTH || f.y < MAIN.top;
    if (offstage && !f.grounded) {
      // Sotto lo stage si va prima verso il bordo più vicino (salire dritti = sbattere contro il fondo).
      const under = f.y < MAIN.top && f.x + HALF_WIDTH > MAIN.left && f.x - HALF_WIDTH < MAIN.right;
      const dir = under ? (f.x > 0 ? IN.RIGHT : IN.LEFT) : toward(0);
      this.planFrames = 0;
      if (f.action === 'air' && f.vy < 0) {
        if (f.jumpsLeft > 0 && !(f.prevInput & IN.JUMP)) return dir | IN.JUMP;
        if (!f.upSpecialUsed && f.jumpsLeft === 0 && f.y < 1500 && !(f.prevInput & IN.SPECIAL)) return dir | IN.UP | IN.SPECIAL;
      }
      return dir;
    }

    // Tiene un piano per qualche frame (sembra meno robotico).
    if (this.planFrames > 0) {
      this.planFrames--;
      return this.plan;
    }

    const dx = o.x - f.x;
    const dy = o.y - f.y;
    const adx = Math.abs(dx);

    // 2. Difesa: un attacco in arrivo, vicino → scudo o capriola.
    if (o.action === 'attack' && o.move && f.grounded && adx < 1500 && (f.action === 'idle' || f.action === 'crouch')) {
      const m = MOVES[o.move];
      const attackId = s.frame - o.t;
      if (phaseAt(m, o.t) === 'startup' && o.t >= Math.min(this.reactDelay, m.startup - 1) && attackId !== this.reactedTo) {
        this.reactedTo = attackId;
        const r = this.rnd();
        if (r < this.defense) {
          this.hold(IN.SHIELD, m.startup + m.active + 2);
          return IN.SHIELD;
        }
        if (r < this.defense * 1.3) {
          this.hold(0, 20);
          return IN.SHIELD | (dx > 0 ? IN.LEFT : IN.RIGHT);
        }
      }
    }
    const actionable = f.action === 'idle' || f.action === 'crouch' || f.action === 'air';
    if (!actionable) return f.action === 'shield' ? IN.SHIELD : 0;

    // 3. Attacco quando è a tiro.
    if (this.cooldown === 0 && adx < 1100 && Math.abs(dy) < 1400 && this.rnd() < this.aggro) {
      this.cooldown = 18 + Math.floor(this.rnd() * 30);
      const face = toward(o.x);
      this.hold(0, 3);
      if (!f.grounded) {
        const facing = (dx > 0) === (f.dir > 0);
        const dir = dy > 700 ? IN.UP : dy < -700 ? IN.DOWN : facing ? face : face === IN.LEFT ? IN.RIGHT : IN.LEFT;
        return dir | IN.ATTACK;
      }
      if (dy > 900) return IN.UP | IN.ATTACK;
      const r = this.rnd();
      if (r < 0.3) return IN.ATTACK;
      if (r < 0.65) return face | IN.ATTACK;
      if (r < 0.8) return IN.DOWN | IN.ATTACK;
      this.hold(face, 10); // salto verso l'avversario, l'aereo arriva dopo
      return face | IN.JUMP;
    }

    // 4. Avvicinamento, senza buttarsi giù dal bordo.
    if (adx > 800) {
      const dir = toward(o.x);
      const edgeAhead = (dir === IN.LEFT && f.x < MAIN.left + 600) || (dir === IN.RIGHT && f.x > MAIN.right - 600);
      if (edgeAhead && f.grounded) return 0;
      if (dy > 1200 && f.grounded && this.rnd() < 0.06) {
        this.hold(dir, 6);
        return dir | IN.JUMP;
      }
      this.hold(dir, 4 + Math.floor(this.rnd() * 6));
      return dir;
    }
    // Avversario sotto, su un'altra piattaforma: si scende attraverso quella morbida.
    if (f.grounded && f.y > MAIN.top && dy < -1000 && f.action === 'idle' && this.rnd() < 0.1) {
      this.hold(0, 2);
      return IN.DOWN;
    }
    if (this.rnd() < 0.02) {
      this.hold(dx > 0 ? IN.LEFT : IN.RIGHT, 8);
    }
    return 0;
  }
}
