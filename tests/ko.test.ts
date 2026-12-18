import { expect, it } from 'vitest';
import { ROSTER } from '../src/sim/roster';
import { BLAST } from '../src/sim/stage';
import { createGame } from '../src/sim/state';
import { step } from '../src/sim/step';
import type { MoveSlot } from '../src/sim/moves';

/** Percentuale minima (a passi di 5) a cui la mossa, non caricata, manda KO di lato o in alto un lottatore medio. */
function koPercent(kind: number, slot: MoveSlot, startX: number): number {
  for (const off of [700, 500, 300, 900, 150, -300, -500, -700]) {
    for (let pct = 0; pct <= 300; pct += 5) {
      const s = createGame(2, [kind, 0]);
      const a = s.fighters[0];
      const d = s.fighters[1];
      step(s, [0, 0]);
      step(s, [0, 0]);
      a.x = startX;
      d.x = startX + off;
      a.dir = 1;
      d.percent = pct;
      Object.assign(a, { action: 'attack', move: slot, t: 1, hitMask: 0, charge: 0 });
      let hit = false;
      let done = false;
      for (let i = 0; i < 400 && !done; i++) {
        const ev = step(s, [0, 0]);
        if (ev.some((e) => e.kind === 'hit')) hit = true;
        const ko = ev.find((e) => e.kind === 'ko');
        if (ko) {
          if (ko.y > BLAST.bottom + 500) return pct; // KO di lato o in alto (non caduto da solo)
          done = true;
        }
      }
      if (!hit) break; // da questa distanza non colpisce: prova la prossima
    }
  }
  return 999;
}

it('ritmo da genere: gli smash mandano KO tra 90% e 180%, i colpi deboli molto dopo', () => {
  for (let k = 0; k < ROSTER.length; k++) {
    const label = ROSTER[k].id;
    const fs = koPercent(k, 'fsmash', 0);
    expect(fs, `${label} fsmash`).toBeGreaterThanOrEqual(90);
    expect(fs, `${label} fsmash`).toBeLessThanOrEqual(180);
    expect(koPercent(k, 'usmash', 0), `${label} usmash`).toBeLessThanOrEqual(190);
    expect(koPercent(k, 'jab', 0), `${label} jab`).toBeGreaterThan(250);
    expect(koPercent(k, 'ftilt', 0), `${label} ftilt`).toBeGreaterThan(fs);
  }
}, 120_000);
