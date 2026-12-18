import { IN } from '../sim/input';
import { MOVES, phaseAt } from '../sim/moves';
import type { GameState } from '../sim/state';

/**
 * Avversario CPU molto semplice, per provare il gioco da soli (anche da telefono).
 * Non fa parte della simulazione: produce input come farebbe un giocatore,
 * quindi la partita resta deterministica dato il suo flusso di input (che finisce nel replay).
 */
export class Cpu {
  private seed: number;
  private plan = 0;
  private planFrames = 0;
  private cooldown = 30;
  /** Ultimo frame in cui ha reagito a un attacco avversario: non reagisce due volte allo stesso. */
  private reactedTo = -1;
  /** Pulsante da premere subito dopo un sidestep (contrattacco), 0 = nessuno. */
  private afterTap = 0;

  constructor(seed = 0x9e3779b9) {
    this.seed = seed >>> 0 || 1;
  }

  private rnd(): number {
    // xorshift32: numeri pseudo-casuali riproducibili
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

  /** Input relativo (senza FLIP_DEPTH, lo aggiunge il chiamante) per il lottatore `me`. */
  next(s: GameState, me: 0 | 1): number {
    const f = s.fighters[me];
    const o = s.fighters[1 - me];
    if (this.cooldown > 0) this.cooldown--;

    const dist = Math.hypot(o.x - f.x, o.z - f.z);
    const actionable = f.state === 'idle' || f.state === 'crouch';

    // Reazione a un attacco in arrivo: para (leggendo alto/basso, a volte sbagliando) o fa sidestep.
    if (o.state === 'attack' && o.moveId && phaseAt(MOVES[o.moveId], o.t) === 'startup' && dist < 1400) {
      const attackId = s.frame - o.t; // frame d'inizio dell'attacco
      if (attackId !== this.reactedTo && o.t >= 4) {
        this.reactedTo = attackId;
        const r = this.rnd();
        const m = MOVES[o.moveId];
        if (r < 0.45) {
          const readsLow = this.rnd() < 0.6 ? m.level === 'low' : this.rnd() < 0.5;
          this.hold(readsLow ? IN.BACK | IN.DOWN : IN.BACK, m.startup + m.active + 4);
        } else if (r < 0.6) {
          this.hold(IN.UP, 1);
          this.afterTap = this.rnd() < 0.5 ? IN.P2 : 0;
        }
        // altrimenti: non reagisce (e probabilmente prende il colpo)
      }
    }

    if (this.planFrames > 0) {
      this.planFrames--;
      return this.plan;
    }
    if (this.afterTap) {
      // contrattacco dopo il sidestep
      const b = this.afterTap;
      this.afterTap = 0;
      this.hold(0, 10);
      return b;
    }
    if (!actionable) return f.state === 'blockstun' ? IN.BACK : 0;

    if (dist > 1150) {
      // Avvicinati, ogni tanto con un passo laterale.
      if (this.rnd() < 0.01) {
        this.hold(0, 2);
        return this.rnd() < 0.5 ? IN.UP : IN.DOWN;
      }
      this.hold(IN.FWD, 6 + Math.floor(this.rnd() * 10));
      return IN.FWD;
    }

    if (this.cooldown === 0) {
      this.cooldown = 18 + Math.floor(this.rnd() * 40);
      const r = this.rnd();
      const btn = r < 0.35 ? IN.P1 : r < 0.6 ? IN.P2 : r < 0.8 ? IN.K1 : IN.K2;
      this.hold(0, 2); // rilascia dopo la pressione, così il tasto risulta "premuto" una volta
      return btn;
    }

    const r = this.rnd();
    if (r < 0.03) this.hold(IN.BACK, 8 + Math.floor(this.rnd() * 12));
    else if (r < 0.05) this.hold(IN.BACK | IN.DOWN, 12);
    return 0;
  }

}
