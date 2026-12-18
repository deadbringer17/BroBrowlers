import { expect, it } from 'vitest';
import { ROSTER, fighterDef } from '../src/sim/roster';
import { MAIN } from '../src/sim/stage';
import { createGame, hashState } from '../src/sim/state';
import { step } from '../src/sim/step';

it('fuzz: invarianti con input casuali (20.000 frame per coppia)', () => {
  const issues = new Map<string, string>();
  for (let a = 0; a < ROSTER.length; a++) for (let b = 0; b < ROSTER.length; b++) {
    let seed = a * 31 + b * 7 + 1;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0);
    const s = createGame(2, [a, b]);
    // input "a raffica" che cambiano ogni pochi frame, come un giocatore
    let cur = [0, 0];
    for (let fr = 0; fr < 20000; fr++) {
      if (rnd() % 6 === 0) cur = [rnd() & 0xff, rnd() & 0xff];
      step(s, cur);
      s.fighters.forEach((f, i) => {
        const tag = `${ROSTER[a].id}-${ROSTER[b].id} P${i}`;
        for (const v of [f.x, f.y, f.vx, f.vy, f.lx, f.ly, f.percent]) if (!Number.isInteger(v)) issues.set('nonint ' + tag, `${f.action}`);
        if (f.action === 'held' && f.heldBy < 0) issues.set('held-orphan ' + tag, '');
        if (f.heldBy >= 0 && s.fighters[f.heldBy].holding !== i) issues.set('held-mismatch ' + tag, `${f.action} holder=${s.fighters[f.heldBy].action}`);
        if (f.holding >= 0 && s.fighters[f.holding].heldBy !== i) issues.set('holding-mismatch ' + tag, f.action);
        const hw = fighterDef(f.kind).body.halfWidth;
        if (f.action !== 'dead' && f.action !== 'ledge' && f.y < MAIN.top - 5 && f.y > MAIN.bottom + 5 && f.x - hw > MAIN.left + 5 && f.x + hw < MAIN.right - 5)
          issues.set('inside-stage ' + tag, `${f.action} x=${f.x} y=${f.y}`);
        if (f.action === 'attack' && !f.move) issues.set('attack-nomove ' + tag, '');
        if (f.t > 5000 && !['idle', 'crouch', 'dead', 'shield', 'ledge', 'air', 'helpless'].includes(f.action)) issues.set('stuck ' + tag, `${f.action} t=${f.t}`);
      });
      if (s.projectiles.length > 50) issues.set('proj-leak', String(s.projectiles.length));
    }
    // determinismo
    hashState(s);
  }
  expect([...issues].map(([k, v]) => k + ' ' + v)).toEqual([]);
}, 120_000);
