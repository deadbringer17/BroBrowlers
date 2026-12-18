import { describe, expect, it } from 'vitest';
import { STOCKS } from '../src/sim/constants';
import { IN } from '../src/sim/input';
import { knockback } from '../src/sim/moves';
import { ROSTER } from '../src/sim/roster';
import { MAIN, PLATFORMS } from '../src/sim/stage';
import { createGame, hashState, type GameState } from '../src/sim/state';
import { step, type GameEvent } from '../src/sim/step';

function run(s: GameState, frames: number, p1: (i: number) => number = () => 0, p2: (i: number) => number = () => 0): GameEvent[] {
  const ev: GameEvent[] = [];
  for (let i = 0; i < frames; i++) ev.push(...step(s, [p1(i), p2(i)]));
  return ev;
}

/** Mette i due lottatori vicini, a terra, uno di fronte all'altro. */
function faceOff(dist = 700): GameState {
  const s = createGame();
  s.fighters[0].x = -dist / 2;
  s.fighters[1].x = dist / 2;
  run(s, 2);
  return s;
}

/** Colpo normale avanti: la direzione è già tenuta da qualche frame (cammina), poi attacco. Un colpo secco sarebbe uno smash. */
const TILT_AT = 4;
const tiltRight = (i: number) => (i < TILT_AT ? IN.RIGHT : i === TILT_AT ? IN.ATTACK | IN.RIGHT : 0);

describe('simulazione a piattaforme', () => {
  it('è deterministica e usa solo interi', () => {
    let seed = 7;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0);
    const inputs: number[][] = Array.from({ length: 4000 }, () => [rnd() & 0xff, rnd() & 0xff]);
    const a = createGame();
    const b = createGame();
    for (const i of inputs) step(a, i);
    for (const i of inputs) step(b, i);
    expect(hashState(a)).toBe(hashState(b));
    for (const f of a.fighters) for (const v of [f.x, f.y, f.vx, f.vy, f.lx, f.ly, f.percent]) expect(Number.isInteger(v)).toBe(true);
  });

  it('due lottatori a terra non restano sovrapposti e la spinta non li butta giù', () => {
    const s = faceOff(0);
    run(s, 60);
    expect(Math.abs(s.fighters[1].x - s.fighters[0].x)).toBeGreaterThanOrEqual(400);
    const e = createGame();
    e.fighters[0].x = MAIN.right - 10;
    e.fighters[1].x = MAIN.right - 20;
    run(e, 60);
    for (const f of e.fighters) expect(f.x).toBeLessThanOrEqual(MAIN.right);
    expect(e.fighters.every((f) => f.y === 0)).toBe(true);
  });

  it('il salto pieno arriva a più di due altezze del lottatore e si riatterra', () => {
    const s = createGame();
    let maxY = 0;
    for (let i = 0; i < 120; i++) {
      step(s, [i < 10 ? IN.JUMP : 0, 0]);
      maxY = Math.max(maxY, s.fighters[0].y);
    }
    const { fullHop, gravity } = ROSTER[0].stats;
    const expected = (fullHop * fullHop) / (2 * gravity);
    expect(expected).toBeGreaterThan(2 * ROSTER[0].body.height);
    expect(maxY).toBeGreaterThan(expected * 0.9);
    expect(maxY).toBeLessThan(expected * 1.1);
    expect(s.fighters[0].grounded).toBe(true);
  });

  it('il salto breve è più basso del salto pieno', () => {
    const s = createGame();
    let maxY = 0;
    for (let i = 0; i < 100; i++) {
      step(s, [i === 0 ? IN.JUMP : 0, 0]);
      maxY = Math.max(maxY, s.fighters[0].y);
    }
    expect(maxY).toBeLessThan(ROSTER[0].body.height * 1.2);
    expect(maxY).toBeGreaterThan(ROSTER[0].body.height * 0.8);
  });

  it('doppio salto: uno solo in aria', () => {
    const s = createGame();
    const jumps = [0, 30, 40, 50];
    run(s, 25, (i) => (jumps.includes(i) ? IN.JUMP : 0));
    const before = s.fighters[0].jumpsLeft;
    run(s, 30, (i) => (i === 5 || i === 15 ? IN.JUMP : 0));
    expect(before).toBe(1);
    expect(s.fighters[0].jumpsLeft).toBe(0);
  });

  it('si atterra sulle piattaforme e si scende tenendo giù', () => {
    const s = createGame();
    const p = PLATFORMS[0];
    s.fighters[0].x = (p.left + p.right) / 2;
    s.fighters[0].y = p.y + 500;
    s.fighters[0].grounded = false;
    s.fighters[0].action = 'air';
    run(s, 60);
    expect(s.fighters[0].y).toBe(p.y);
    expect(s.fighters[0].grounded).toBe(true);
    run(s, 40, (i) => (i < 2 ? IN.DOWN : 0));
    expect(s.fighters[0].y).toBe(MAIN.top);
  });

  it('un colpo aumenta la percentuale, e più percentuale = lancio più lungo', () => {
    const fly = (startPercent: number) => {
      const s = faceOff(1000);
      s.fighters[1].percent = startPercent;
      const ev = run(s, TILT_AT + 5, tiltRight);
      run(s, 60);
      return { ev, s, x: s.fighters[1].x };
    };
    const low = fly(0);
    expect(low.ev.some((e) => e.kind === 'hit')).toBe(false); // il calcio avanti ha 9 frame di startup
    const a = faceOff(1000);
    const ev = run(a, TILT_AT + 15, tiltRight);
    const hit = ev.find((e) => e.kind === 'hit')!;
    expect(hit.moveId).toBe('ftilt');
    const ftilt = ROSTER[0].moves.ftilt;
    expect(a.fighters[1].percent).toBe(ftilt.damage);
    expect(knockback(ftilt.kbBase, ftilt.kbGrowth, 120)).toBeGreaterThan(knockback(ftilt.kbBase, ftilt.kbGrowth, 10));

    const far = (pct: number) => {
      const s = faceOff(1000);
      s.fighters[1].percent = pct;
      run(s, TILT_AT + 15, tiltRight);
      run(s, 40);
      return s.fighters[1].x;
    };
    expect(far(100)).toBeGreaterThan(far(0) + 1000);
  });

  it('fuori dallo schermo si perde una vita e si rientra a 0%', () => {
    const s = createGame();
    const f = s.fighters[1];
    f.percent = 80;
    f.x = 30000;
    const ev = run(s, 1);
    expect(ev.some((e) => e.kind === 'ko' && e.defender === 1)).toBe(true);
    expect(f.stocks).toBe(STOCKS - 1);
    run(s, 70);
    expect(f.action).not.toBe('dead');
    expect(f.percent).toBe(0);
  });

  it('chi perde tutte le vite perde la partita', () => {
    const s = createGame();
    s.fighters[1].stocks = 1;
    s.fighters[1].x = -30000;
    run(s, 1);
    expect(s.winner).toBe(0);
  });

  it('lo scudo blocca il colpo: niente percentuale', () => {
    const s = faceOff();
    const ev = run(s, 20, (i) => (i === 4 ? IN.ATTACK : 0), () => IN.SHIELD);
    expect(ev.find((e) => e.attacker === 0)?.kind).toBe('shield');
    expect(s.fighters[1].percent).toBe(0);
  });

  it('la capriola rende intoccabili per qualche frame', () => {
    const s = faceOff();
    // P2 alza lo scudo e rotola mentre P1 fa il jab
    const ev = run(s, 20, (i) => (i === 1 ? IN.ATTACK : 0), (i) => (i < 1 ? IN.SHIELD : IN.SHIELD | IN.RIGHT));
    expect(ev.filter((e) => e.kind === 'hit')).toHaveLength(0);
  });

  it('il pestone in aria schiaccia verso il basso', () => {
    const s = createGame();
    const [a, d] = s.fighters;
    Object.assign(a, { x: 0, y: 3000, grounded: false, action: 'air' });
    Object.assign(d, { x: 200, y: 1400, grounded: false, action: 'air' });
    // tienili sospesi: niente gravità per il test, si guarda solo il primo contatto
    const ev: GameEvent[] = [];
    for (let i = 0; i < 20 && !ev.length; i++) {
      a.y = 3000; a.vy = 0; d.y = 1400 + 200; d.vy = 0;
      ev.push(...step(s, [i === 0 ? IN.ATTACK | IN.DOWN : 0, 0]));
    }
    expect(ev[0]?.moveId).toBe('dair');
    expect(d.ly).toBeLessThan(0);
  });
  it('chi cammina oltre il bordo cade di lato, senza finire sotto lo stage', () => {
    for (const side of [1, -1]) {
      const s = createGame();
      const f = s.fighters[0];
      s.fighters[1].x = -side * 2000;
      f.x = side > 0 ? MAIN.right - 100 : MAIN.left + 100;
      let prevY = 0;
      for (let i = 0; i < 40; i++) {
        step(s, [side > 0 ? IN.RIGHT : IN.LEFT, 0]);
        expect(prevY - f.y).toBeLessThanOrEqual(300); // nessun salto verso il basso
        prevY = f.y;
      }
      expect(f.grounded).toBe(false);
      expect(side * f.x).toBeGreaterThanOrEqual(MAIN.right + 280); // cade di lato (e magari si aggrappa al bordo)
    }
  });

  it('si atterra sul bordo anche con il centro appena fuori (punta dei piedi)', () => {
    const s = createGame();
    const f = s.fighters[0];
    Object.assign(f, { x: MAIN.right + 200, y: 600, grounded: false, action: 'air' });
    run(s, 40);
    expect(f.grounded).toBe(true);
    expect(f.y).toBe(MAIN.top);
  });

  it('chi sale da sotto il bordo viene respinto di lato, non attraverso lo stage', () => {
    const s = createGame();
    const f = s.fighters[0];
    Object.assign(f, { x: MAIN.right + 400, y: -1200, grounded: false, action: 'air', vy: 60 });
    run(s, 10, () => IN.LEFT);
    expect(f.x).toBeGreaterThanOrEqual(MAIN.right + 280);
  });

  it('direzione già tenuta + attacco = colpo normale, anche tenendo premuto a lungo', () => {
    const s = faceOff(1000);
    // cammina verso destra, poi attacco tenuto 20 frame: niente smash
    const ev = run(s, 60, (i) => (i < TILT_AT ? IN.RIGHT : i < TILT_AT + 20 ? IN.RIGHT | IN.ATTACK : 0));
    const hit = ev.find((e) => e.kind === 'hit')!;
    expect(hit.moveId).toBe('ftilt');
  });

  it('colpo secco di direzione + attacco tenuto carica uno smash più forte del colpo normale', () => {
    const tilt = faceOff(1000);
    const evT = run(tilt, 40, tiltRight);
    const smash = faceOff(900);
    const evS = run(smash, 90, (i) => (i < 40 ? IN.ATTACK | IN.RIGHT : 0));
    const t = evT.find((e) => e.kind === 'hit')!;
    const sm = evS.find((e) => e.kind === 'hit')!;
    expect(t.moveId).toBe('ftilt');
    expect(sm.moveId).toBe('fsmash');
    expect(sm.damage).toBeGreaterThan(ROSTER[0].moves.fsmash.damage); // la carica aggiunge danno
    expect(sm.knockback).toBeGreaterThan(t.knockback);
  });

  it('su (tap-jump) fa saltare; su + attacco insieme fa lo smash in alto, non il salto', () => {
    const s = createGame();
    run(s, 30, (i) => (i < 3 ? IN.UP : 0));
    expect(s.fighters[0].y).toBeGreaterThan(500);
    const u = createGame();
    run(u, 3, (i) => (i === 0 ? IN.UP | IN.ATTACK : IN.UP | IN.ATTACK));
    expect(u.fighters[0].grounded).toBe(true);
    expect(u.fighters[0].move).toBe('usmash');
  });

  it('su e poi speciale durante lo stacco: parte lo speciale su da terra', () => {
    const s = createGame();
    run(s, 2, (i) => (i === 0 ? IN.UP : IN.UP | IN.SPECIAL));
    expect(s.fighters[0].move).toBe('upB');
  });

  it('dopo un KO si rientra su una piattaforma, invulnerabili, e si scende toccando un comando', () => {
    const s = createGame();
    const f = s.fighters[1];
    f.x = 30000;
    run(s, 80);
    expect(f.action).toBe('respawn');
    const y = f.y;
    run(s, 60);
    expect(f.y).toBe(y); // resta ferma
    expect(f.invuln).toBeGreaterThan(0);
    run(s, 20, () => 0, () => IN.LEFT);
    expect(f.action).not.toBe('respawn');
    expect(f.y).toBeLessThan(y);
  });

  it('premere attacco più volte fa la combo del jab (tre colpi)', () => {
    const s = faceOff(650);
    const ev = run(s, 70, (i) => (i % 6 === 0 && i < 40 ? IN.ATTACK : 0));
    const ids = ev.filter((e) => e.kind === 'hit').map((e) => e.moveId);
    expect(ids.slice(0, 3)).toEqual(['jab', 'jab2', 'jab3']);
  });

  it('presa e lancio: scudo + attacco afferra, poi una direzione lancia', () => {
    const s = faceOff(650);
    const ev = run(s, 30, (i) => (i === 0 ? IN.SHIELD | IN.ATTACK : 0));
    expect(ev.some((e) => e.kind === 'grab')).toBe(true);
    expect(s.fighters[0].action).toBe('holding');
    expect(s.fighters[1].action).toBe('held');
    const ev2 = run(s, 40, (i) => (i === 0 ? IN.LEFT : 0)); // lancio all'indietro (guarda a destra)
    const hit = ev2.find((e) => e.kind === 'hit')!;
    expect(hit.moveId).toBe('bthrow');
    expect(s.fighters[1].x).toBeLessThan(s.fighters[0].x);
    expect(s.fighters[1].heldBy).toBe(-1);
  });

  it('la presa passa attraverso lo scudo', () => {
    const s = faceOff(650);
    const ev = run(s, 30, (i) => (i === 0 ? IN.SHIELD | IN.ATTACK : 0), () => IN.SHIELD);
    expect(ev.some((e) => e.kind === 'grab')).toBe(true);
  });

  it('cadendo vicino al bordo ci si aggrappa, poi su per risalire', () => {
    const s = createGame();
    const f = s.fighters[0];
    s.fighters[1].x = 0;
    Object.assign(f, { x: MAIN.right + 400, y: 300, grounded: false, action: 'air', vy: 0, vx: 0 });
    run(s, 40);
    expect(f.action).toBe('ledge');
    expect(f.x).toBe(MAIN.right + ROSTER[0].body.halfWidth);
    run(s, 10);
    run(s, 30, (i) => (i < 2 ? IN.UP : 0));
    expect(f.grounded).toBe(true);
    expect(f.x).toBeLessThan(MAIN.right);
  });

  it('la speciale a distanza colpisce da lontano', () => {
    const s = createGame(2, [1, 0]); // Volt: sfera elettrica
    s.fighters[0].x = -2500;
    s.fighters[1].x = 1000;
    run(s, 2);
    const ev = run(s, 120, (i) => (i === 0 ? IN.SPECIAL : 0));
    expect(s.projectiles.length).toBe(0);
    const hit = ev.find((e) => e.kind === 'hit')!;
    expect(hit.moveId).toBe('neutralB');
    expect(s.fighters[1].percent).toBeGreaterThan(0);
  });

  it('il contrattacco para il colpo e risponde', () => {
    const s = faceOff(700); // Brace contro Volt
    const ev = run(s, 60, (i) => (i === 0 ? IN.SPECIAL | IN.DOWN : 0), (i) => (i === 4 ? IN.ATTACK | IN.LEFT : 0));
    expect(ev.some((e) => e.kind === 'counter')).toBe(true);
    expect(s.fighters[0].percent).toBe(0);
    expect(s.fighters[1].percent).toBeGreaterThan(0);
  });

  it('pesi diversi: a parità di colpo il dinosauro vola meno del lupo', () => {
    const fly = (kind: number) => {
      const s = createGame(2, [0, kind]);
      s.fighters[0].x = -350;
      s.fighters[1].x = 350 + ROSTER[kind].body.halfWidth - 280;
      s.fighters[1].percent = 80;
      run(s, 2);
      run(s, 15, (i) => (i === 0 ? IN.ATTACK | IN.RIGHT : 0));
      run(s, 40);
      return s.fighters[1].x;
    };
    expect(fly(3)).toBeGreaterThan(fly(2) + 400);
  });

  it('ogni lottatore ha corsa, smash, speciali e lanci che funzionano', () => {
    for (let k = 0; k < ROSTER.length; k++) {
      for (const [input, slot] of [[IN.SPECIAL, 'neutralB'], [IN.SPECIAL | IN.RIGHT, 'sideB'], [IN.SPECIAL | IN.UP, 'upB'], [IN.SPECIAL | IN.DOWN, 'downB']] as const) {
        const s = createGame(2, [k, 0]);
        s.fighters[1].x = 3000;
        run(s, 2);
        step(s, [input, 0]);
        expect(s.fighters[0].move, `${ROSTER[k].id} ${slot}`).toBe(slot);
        run(s, 120);
        expect(s.fighters[0].stocks, `${ROSTER[k].id} ${slot}`).toBe(3);
      }
    }
  });
  it('attacchi, scudo e capriole si fermano sul bordo invece di cadere', () => {
    const cases: Array<[string, (i: number) => number]> = [
      ['calcio avanti', (i) => (i === 0 ? IN.ATTACK | IN.RIGHT : 0)],
      ['capriola', (i) => (i < 2 ? IN.SHIELD : i < 4 ? IN.SHIELD | IN.RIGHT : 0)],
    ];
    for (const [name, inp] of cases) {
      const s = createGame();
      const f = s.fighters[0];
      s.fighters[1].x = MAIN.left + 1000;
      f.x = MAIN.right - 60;
      f.vx = 200; // arriva di corsa
      run(s, 50, inp);
      expect(f.grounded, name).toBe(true);
      expect(f.y, name).toBe(MAIN.top);
    }
  });

});
