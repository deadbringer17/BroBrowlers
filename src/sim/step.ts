import {
  AERIAL_LANDING_LAG, AIR_FRICTION, AIRDODGE_FRAMES, AIRDODGE_INVULN, GAME_OVER_RESET_FRAMES, GETUP_FRAMES,
  GRAB_HOLD_BASE, GROUND_FRICTION, HITSTUN_PERCENT, INPUT_BUFFER_FRAMES, JUMPSQUAT_FRAMES, LANDING_LAG,
  LAUNCH_DECAY, LEDGE_ACT_AFTER, LEDGE_INVULN, LEDGE_MAX_FRAMES, LEDGE_REGRAB_COOLDOWN, MAX_HITSTOP,
  PUMMEL_COOLDOWN, PUMMEL_DAMAGE, PUSH_SPEED, RESPAWN_FRAMES, RESPAWN_INVULN, RESPAWN_PLATFORM_FRAMES, ROLL_FRAMES, ROLL_INVULN,
  ROLL_SPEED, RUN_AFTER, SHIELD_BREAK_FRAMES, SHIELD_DAMAGE_MULT, SHIELD_DRAIN, SHIELD_DROP_FRAMES,
  SHIELD_MAX, SHIELD_REGEN, SMASH_CHARGE_MAX, SMASH_WINDOW, SPOTDODGE_FRAMES, SPOTDODGE_INVULN, WALK_ACCEL,
} from './constants';
import { BUFFERED, IN, type FrameInput } from './input';
import { THROW_SLOTS, chargedDamage, knockback, phaseAt, totalFrames, type MoveData, type MoveSlot } from './moves';
import { fighterDef } from './roster';
import { BLAST, MAIN, PLATFORMS, RESPAWN_POINT } from './stage';
import { createGame, type Action, type Fighter, type GameState } from './state';

export type EventKind = 'hit' | 'shield' | 'ko' | 'grab' | 'counter' | 'spawn';

export interface GameEvent {
  kind: EventKind;
  attacker: number; // -1 = nessuno
  defender: number; // -1 = nessuno
  moveId: MoveSlot | null;
  damage: number;
  hitstop: number;
  knockback: number;
  /** Punto dell'evento (impatto o uscita dallo schermo), mm. */
  x: number;
  y: number;
}

const B_ATTACK = 0;
const B_SPECIAL = 1;
const B_JUMP = 2;
const B_SHIELD = 3;

const def = (f: Fighter) => fighterDef(f.kind);
const stats = (f: Fighter) => def(f).stats;
const body = (f: Fighter) => def(f).body;
export const moveOf = (f: Fighter): MoveData | null => (f.move ? def(f).moves[f.move] : null);

/** Eventi raccolti durante il frame (anche da dentro le azioni). */
let events: GameEvent[] = [];
const ev = (kind: EventKind, attacker: number, defender: number, x: number, y: number, extra: Partial<GameEvent> = {}): void => {
  events.push({ kind, attacker, defender, moveId: null, damage: 0, hitstop: 0, knockback: 0, x, y, ...extra });
};

/**
 * Avanza la partita di UN frame. Funzione pura sui dati: nessun accesso a tempo,
 * DOM o numeri casuali. Muta `s` e restituisce gli eventi del frame.
 */
export function step(s: GameState, inputs: readonly FrameInput[]): GameEvent[] {
  s.frame++;
  if (s.resetTimer > 0) {
    s.resetTimer--;
    if (s.resetTimer === 0) Object.assign(s, createGame(s.fighters.length, s.fighters.map((f) => f.kind)), { frame: s.frame });
    return [];
  }
  events = [];
  const fs = s.fighters;
  for (let i = 0; i < fs.length; i++) recordPresses(fs[i], inputs[i] ?? 0, s.frame);

  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (f.hitstop > 0) {
      f.hitstop--;
      continue;
    }
    update(s, i, inputs[i] ?? 0);
    if (f.action !== 'dead' && f.action !== 'ledge' && f.action !== 'held' && f.action !== 'respawn') physics(f);
  }

  // Chi è preso segue chi lo tiene (se chi tiene ha smesso, per esempio cadendo da un bordo, lo lascia).
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (f.holding < 0) continue;
    if (f.action !== 'holding' && f.action !== 'attack') {
      releaseHold(fs, i, true);
      continue;
    }
    const v = fs[f.holding];
    v.x = f.x + f.dir * (body(f).halfWidth + body(v).halfWidth - 80);
    v.y = f.y;
    v.grounded = f.grounded;
    v.vx = v.vy = v.lx = v.ly = 0;
    v.dir = -f.dir as 1 | -1;
  }

  for (const f of fs) tryLedge(fs, f);
  pushApart(fs);
  stepProjectiles(s);

  // Colpi: prima si raccolgono tutti, poi si applicano (gli scambi sono simmetrici).
  const contacts: Array<[number, number, MoveData]> = [];
  for (let a = 0; a < fs.length; a++) {
    const m = activeMove(fs[a]);
    if (!m) continue;
    for (let d = 0; d < fs.length; d++) {
      if (d !== a && !(fs[a].hitMask & (1 << d)) && touches(fs[a], m, fs[d])) contacts.push([a, d, m]);
    }
  }
  for (const [a, d, m] of contacts) {
    if (fs[a].heldBy >= 0) continue; // preso nello stesso frame: il colpo non parte
    fs[a].hitMask |= 1 << d;
    if (m.id === 'grab') startHold(fs, a, d);
    else if (isCountering(fs[d])) counter(fs, d, a);
    else applyHit(fs, a, d, m, fs[a].dir, hitboxes(fs[a], m)[0], true);
  }

  // Zone di esplosione: fuori = una vita in meno.
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (f.action === 'dead') continue;
    if (f.x < BLAST.left || f.x > BLAST.right || f.y > BLAST.top || f.y < BLAST.bottom) {
      ev('ko', f.lastHitBy, i, f.x, f.y);
      releaseHolds(fs, i);
      f.stocks--;
      setAction(f, 'dead');
      f.timer = RESPAWN_FRAMES;
      f.vx = f.vy = f.lx = f.ly = 0;
      f.hitstop = 0;
      f.ledge = -1;
    }
  }

  const alive = fs.map((f, i) => (f.stocks > 0 ? i : -1)).filter((i) => i >= 0);
  if (alive.length <= 1 && s.winner < 0) {
    s.winner = alive[0] ?? -1;
    s.resetTimer = GAME_OVER_RESET_FRAMES;
  }
  return events;
}

/** Spinta morbida: due lottatori a terra non restano uno dentro l'altro. */
function pushApart(fs: Fighter[]): void {
  for (let a = 0; a < fs.length; a++) {
    for (let b = a + 1; b < fs.length; b++) {
      const fa = fs[a];
      const fb = fs[b];
      if (!fa.grounded || !fb.grounded || fa.y !== fb.y) continue;
      if (fa.action === 'dead' || fb.action === 'dead' || fa.holding === b || fb.holding === a) continue;
      const minGap = Math.trunc(((body(fa).halfWidth + body(fb).halfWidth) * 3) / 4);
      const dx = fb.x - fa.x;
      if (Math.abs(dx) >= minGap) continue;
      const push = Math.min(PUSH_SPEED, (minGap - Math.abs(dx) + 1) >> 1);
      const sg = dx > 0 ? 1 : dx < 0 ? -1 : 1; // a pari posizione decide l'indice: deterministico
      fa.x = clampToFloor(fa, fa.x - sg * push);
      fb.x = clampToFloor(fb, fb.x + sg * push);
    }
  }
}

/** La spinta non fa mai cadere da un bordo (e non tira indietro chi ci sta già in punta di piedi). */
function clampToFloor(f: Fighter, x: number): number {
  if (f.y === MAIN.top) return Math.max(Math.min(MAIN.left, f.x), Math.min(Math.max(MAIN.right, f.x), x));
  for (const p of PLATFORMS) if (f.y === p.y && f.x >= p.left && f.x <= p.right) return Math.max(p.left, Math.min(p.right, x));
  return x;
}

// ---------------------------------------------------------------- input

function recordPresses(f: Fighter, input: FrameInput, frame: number): void {
  const pressed = input & ~f.prevInput;
  for (let b = 0; b < BUFFERED.length; b++) if (pressed & BUFFERED[b]) f.pressFrame[b] = frame;
  if (pressed & IN.DOWN) f.downPressFrame = frame;
  if (pressed & (IN.LEFT | IN.RIGHT | IN.UP | IN.DOWN)) f.dirPressFrame = frame;
  if (pressed & IN.ATTACK) f.smashInput = f.dirPressFrame >= 0 && frame - f.dirPressFrame <= SMASH_WINDOW ? 1 : 0;
  // Salto con "su" (tap-jump, come nel genere): su appena premuto senza attacco o speciale nello stesso frame.
  // Al bordo "su" resta la risalita normale.
  if (pressed & IN.UP && !(input & (IN.ATTACK | IN.SPECIAL)) && f.action !== 'ledge') f.pressFrame[B_JUMP] = frame;
  f.prevInput = input;
}

let nowFrame = 0;
/** Il pulsante è stato premuto negli ultimi frame? Se sì lo consuma. */
function take(f: Fighter, b: number): boolean {
  const pf = f.pressFrame[b];
  if (pf < 0 || nowFrame - pf >= INPUT_BUFFER_FRAMES) return false;
  f.pressFrame[b] = -1;
  return true;
}

const dirX = (input: FrameInput) => (input & IN.RIGHT ? 1 : 0) - (input & IN.LEFT ? 1 : 0);

// ---------------------------------------------------------------- azioni

function setAction(f: Fighter, a: Action): void {
  f.action = a;
  f.t = 1;
}

function startAttack(f: Fighter, slot: MoveSlot, charge = 0): void {
  setAction(f, 'attack');
  f.move = slot;
  f.hitMask = 0;
  f.charge = charge;
}

const SMASH_OF: Partial<Record<MoveSlot, MoveSlot>> = { ftilt: 'fsmash', utilt: 'usmash', dtilt: 'dsmash' };

function groundAttack(f: Fighter, input: FrameInput): void {
  const dx = dirX(input);
  if (input & IN.SHIELD) return startAttack(f, 'grab');
  if (f.runFrames > RUN_AFTER && Math.abs(f.vx) > stats(f).walk) return startAttack(f, 'dashAttack');
  let tilt: MoveSlot | null = null;
  if (input & IN.UP) tilt = 'utilt';
  else if (input & IN.DOWN) tilt = 'dtilt';
  else if (dx !== 0) {
    f.dir = dx as 1 | -1;
    tilt = 'ftilt';
  }
  if (!tilt) return startAttack(f, 'jab');
  // Direzione già tenuta = colpo normale; colpo secco di direzione + attacco = smash (tenendo premuto si carica).
  if (!f.smashInput) return startAttack(f, tilt);
  f.smashInput = 0;
  setAction(f, 'charge');
  f.move = SMASH_OF[tilt]!;
  f.charge = 0;
}

function special(f: Fighter, input: FrameInput): MoveSlot | null {
  const dx = dirX(input);
  if (input & IN.UP) return f.upSpecialUsed ? null : 'upB';
  if (input & IN.DOWN) return 'downB';
  if (dx !== 0) {
    if (f.sideSpecialUsed) return null;
    f.dir = dx as 1 | -1;
    return 'sideB';
  }
  return 'neutralB';
}

function aerialAttack(f: Fighter, input: FrameInput): MoveSlot {
  const dx = dirX(input);
  if (input & IN.UP) return 'uair';
  if (input & IN.DOWN) return 'dair';
  if (dx === f.dir) return 'fair';
  if (dx === -f.dir) return 'bair';
  return 'nair';
}

function startJumpsquat(f: Fighter): void {
  setAction(f, 'jumpsquat');
  f.timer = JUMPSQUAT_FRAMES;
}

/** Azioni da fermo a terra (anche dall'accovacciata). true se ne ha iniziata una. */
function groundOptions(f: Fighter, input: FrameInput): boolean {
  if (take(f, B_JUMP)) {
    startJumpsquat(f);
    return true;
  }
  if (take(f, B_SPECIAL)) {
    const sp = special(f, input);
    if (sp) {
      startAttack(f, sp);
      return true;
    }
  }
  if (take(f, B_ATTACK)) {
    groundAttack(f, input);
    return true;
  }
  if (input & IN.SHIELD) {
    f.pressFrame[B_SHIELD] = -1;
    setAction(f, 'shield');
    return true;
  }
  return false;
}

function update(s: GameState, idx: number, input: FrameInput): void {
  nowFrame = s.frame;
  const f = s.fighters[idx];
  const st = stats(f);
  if (f.action === 'dead') {
    if (f.stocks > 0 && --f.timer <= 0) {
      Object.assign(f, {
        x: 0, y: RESPAWN_POINT.y, vx: 0, vy: 0, lx: 0, ly: 0, grounded: false, percent: 0, lastHitBy: -1,
        invuln: RESPAWN_INVULN, jumpsLeft: st.airJumps, upSpecialUsed: false, sideSpecialUsed: false,
        fastFalling: false, shield: SHIELD_MAX, holding: -1, heldBy: -1, ledge: -1,
      });
      setAction(f, 'respawn');
      f.timer = RESPAWN_PLATFORM_FRAMES;
    }
    return;
  }
  if (f.action === 'respawn') {
    // Fermo sulla piattaforma (invulnerabile) finché non tocca un comando o finisce il tempo.
    f.invuln = RESPAWN_INVULN;
    f.t++;
    if (--f.timer <= 0 || (f.t > 10 && input !== 0)) setAction(f, 'air');
    return;
  }
  if (f.invuln > 0) f.invuln--;
  if (f.ledgeCooldown > 0) f.ledgeCooldown--;
  if (f.action !== 'shield') f.shield = Math.min(SHIELD_MAX, f.shield + SHIELD_REGEN);
  f.t++;
  const dx = dirX(input);

  switch (f.action) {
    case 'idle':
    case 'crouch': {
      if (groundOptions(f, input)) return;
      if (input & IN.DOWN) {
        f.runFrames = 0;
        if (f.action !== 'crouch') setAction(f, 'crouch');
        // Giù appena premuto su una piattaforma morbida: ci si lascia cadere.
        const p = softPlatformUnder(f);
        if (p >= 0 && f.downPressFrame === s.frame) {
          f.dropThrough = p;
          f.grounded = false;
          f.y -= 1;
          f.vy = 0;
          setAction(f, 'air');
        }
        f.vx = approach(f.vx, 0, GROUND_FRICTION);
        return;
      }
      if (f.action === 'crouch') setAction(f, 'idle');
      if (dx !== 0) {
        f.runFrames = dx === f.dir ? f.runFrames + 1 : 1;
        f.dir = dx as 1 | -1;
        const max = f.runFrames > RUN_AFTER ? st.run : st.walk;
        f.vx = approach(f.vx, dx * max, WALK_ACCEL + (f.runFrames > RUN_AFTER ? 4 : 0));
      } else {
        f.runFrames = 0;
        f.vx = approach(f.vx, 0, GROUND_FRICTION);
      }
      return;
    }

    case 'charge':
      f.vx = approach(f.vx, 0, GROUND_FRICTION);
      f.charge++;
      if (!(input & IN.ATTACK) || f.charge >= SMASH_CHARGE_MAX) startAttack(f, f.move!, f.charge);
      return;

    case 'jumpsquat':
      // Su + attacco o su + speciale durante lo stacco: smash in alto / speciale su da terra (come nel genere).
      if (input & IN.UP) {
        if (take(f, B_SPECIAL)) {
          const sp = special(f, input);
          if (sp) return startAttack(f, sp);
        }
        if (take(f, B_ATTACK)) return groundAttack(f, input);
      }
      if (--f.timer <= 0) {
        f.grounded = false;
        f.shortHop = !(input & (IN.JUMP | IN.UP));
        f.vy = f.shortHop ? st.shortHop : st.fullHop;
        f.vx = dx !== 0 ? dx * st.airMax : Math.trunc(f.vx / 2);
        f.runFrames = 0;
        setAction(f, 'air');
      }
      return;

    case 'air': {
      if (f.jumpsLeft > 0 && take(f, B_JUMP)) {
        f.jumpsLeft--;
        f.vy = st.doubleJump;
        f.vx = dx * st.airMax;
        f.fastFalling = false;
        f.t = 1;
        return;
      }
      if (take(f, B_SPECIAL)) {
        const sp = special(f, input);
        if (sp) return startAttack(f, sp);
      }
      if (take(f, B_ATTACK)) return startAttack(f, aerialAttack(f, input));
      if (take(f, B_SHIELD)) {
        setAction(f, 'airdodge');
        f.timer = AIRDODGE_FRAMES;
        return;
      }
      airControl(f, input, s.frame);
      return;
    }

    case 'attack':
      return attackFrame(s, idx, input);

    case 'holding': {
      f.vx = approach(f.vx, 0, GROUND_FRICTION);
      const v = s.fighters[f.holding];
      if (!v || v.heldBy !== idx) {
        f.holding = -1;
        return setAction(f, 'idle');
      }
      if (f.charge > 0) f.charge--;
      if (take(f, B_ATTACK) && f.charge === 0) {
        v.percent = Math.min(999, v.percent + PUMMEL_DAMAGE);
        f.charge = PUMMEL_COOLDOWN;
        f.hitstop = v.hitstop = 3;
        ev('hit', idx, f.holding, v.x, v.y + Math.trunc(body(v).height / 2), { damage: PUMMEL_DAMAGE, hitstop: 3 });
        return;
      }
      const thr: MoveSlot | null =
        input & IN.UP ? 'uthrow' : input & IN.DOWN ? 'dthrow' : dx === f.dir ? 'fthrow' : dx === -f.dir ? 'bthrow' : null;
      if (thr) return startAttack(f, thr);
      if (--f.timer <= 0) releaseHold(s.fighters, idx, true);
      return;
    }

    case 'held':
      if (f.heldBy < 0) setAction(f, f.grounded ? 'idle' : 'air');
      return;

    case 'ledge': {
      const toStage = f.ledge === 0 ? 1 : -1;
      if (--f.timer <= 0) return dropLedge(f);
      if (f.t <= LEDGE_ACT_AFTER) return;
      if (take(f, B_JUMP)) {
        f.ledge = -1;
        f.ledgeCooldown = LEDGE_REGRAB_COOLDOWN;
        f.vy = st.fullHop;
        f.vx = toStage * Math.trunc(st.airMax / 2);
        return setAction(f, 'air');
      }
      if (take(f, B_ATTACK)) {
        getUp(f, 0);
        return startAttack(f, 'ftilt');
      }
      if (input & IN.SHIELD) return getUp(f, 600);
      if (input & IN.UP || dx === toStage) return getUp(f, 0);
      if (input & IN.DOWN || dx === -toStage) return dropLedge(f);
      return;
    }

    case 'helpless':
      airControl(f, input, s.frame);
      return;

    case 'airdodge':
      f.vx = approach(f.vx, 0, AIR_FRICTION);
      if (--f.timer <= 0) setAction(f, 'helpless');
      return;

    case 'hitstun':
      if (--f.timer <= 0) setAction(f, f.grounded ? 'idle' : 'air');
      return;

    case 'shield': {
      f.vx = approach(f.vx, 0, GROUND_FRICTION);
      f.shield -= SHIELD_DRAIN;
      if (f.shield <= 0) return breakShield(f);
      if (take(f, B_JUMP)) return startJumpsquat(f);
      if (take(f, B_ATTACK)) return startAttack(f, 'grab');
      if (dx !== 0) {
        setAction(f, 'roll');
        f.timer = ROLL_FRAMES;
        f.dir = -dx as 1 | -1; // si rotola e si finisce girati verso dove si era
        return;
      }
      if (input & IN.DOWN) {
        setAction(f, 'spotdodge');
        f.timer = SPOTDODGE_FRAMES;
        return;
      }
      if (!(input & IN.SHIELD)) {
        setAction(f, 'shieldDrop');
        f.timer = SHIELD_DROP_FRAMES;
      }
      return;
    }

    case 'roll':
      f.vx = f.t <= ROLL_INVULN[1] + 2 ? -f.dir * ROLL_SPEED : approach(f.vx, 0, GROUND_FRICTION);
      if (--f.timer <= 0) setAction(f, 'idle');
      return;

    case 'shieldBreak':
      f.vx = approach(f.vx, 0, GROUND_FRICTION);
      if (--f.timer <= 0) {
        f.shield = SHIELD_MAX / 2;
        setAction(f, 'idle');
      }
      return;

    case 'landing':
    case 'shieldDrop':
    case 'shieldStun':
    case 'spotdodge':
      f.vx = approach(f.vx, 0, GROUND_FRICTION);
      if (--f.timer <= 0) setAction(f, f.action === 'shieldStun' && input & IN.SHIELD ? 'shield' : 'idle');
      return;
  }
}

/** Un frame di attacco: movimento delle speciali, combo del jab, lanci, fine della mossa. */
function attackFrame(s: GameState, idx: number, input: FrameInput): void {
  const f = s.fighters[idx];
  const m = moveOf(f)!;
  const dx = dirX(input);
  const sp = m.special;
  let moved = false;

  if (m.id === 'upB') f.upSpecialUsed = true;
  if (m.id === 'sideB') f.sideSpecialUsed = true;

  // Combo del jab: attacco premuto di nuovo (senza direzione) dopo che il colpo è uscito.
  if ((m.id === 'jab' || m.id === 'jab2') && f.t >= m.startup + m.active && dx === 0 && !(input & (IN.UP | IN.DOWN)) && take(f, B_ATTACK)) {
    return startAttack(f, m.id === 'jab' ? 'jab2' : 'jab3');
  }

  if (sp) {
    const activeNow = f.t >= m.startup && f.t < m.startup + m.active;
    switch (sp.kind) {
      case 'recovery':
        if (f.t === m.startup) {
          f.grounded = false;
          f.vy = sp.lift;
          f.vx = dx * sp.drift;
          f.fastFalling = false;
        }
        break;
      case 'lunge':
        if (sp.hover && !f.grounded && f.t < m.startup + m.active) {
          f.vy = 0;
          f.fastFalling = false;
        }
        if (activeNow) {
          f.vx = f.dir * sp.speed;
          moved = true;
        }
        break;
      case 'pound':
        if (f.t === 1 && f.grounded) {
          f.grounded = false;
          f.vy = 120;
        }
        if (activeNow) {
          f.vy = -sp.speed;
          f.vx = Math.trunc((f.dir * sp.speed) / 4);
          f.fastFalling = false;
          moved = true;
        }
        break;
      case 'projectile':
        if (f.t === m.startup) {
          s.projectiles.push({
            owner: idx, move: m.id, x: f.x + f.dir * (body(f).halfWidth + 120), y: f.y + sp.height,
            vx: f.dir * sp.speed, vy: 0, r: sp.radius, life: sp.life, gravity: sp.gravity ?? 0,
          });
          ev('spawn', idx, -1, f.x + f.dir * body(f).halfWidth, f.y + sp.height, { moveId: m.id });
        }
        break;
      case 'counter':
        break;
    }
  }

  if (THROW_SLOTS.includes(m.id) && f.t === m.release && f.holding >= 0) {
    const vi = f.holding;
    const v = s.fighters[vi];
    releaseHold(s.fighters, idx, false);
    // Lancio all'indietro: la vittima è stata fatta girare dietro chi lancia.
    if (m.id === 'bthrow') v.x = f.x - (v.x - f.x);
    applyHit(s.fighters, idx, vi, m, f.dir, { x: v.x, y: v.y + Math.trunc(body(v).height / 2) }, false);
  }

  if (!moved) {
    if (f.grounded) f.vx = approach(f.vx, 0, GROUND_FRICTION);
    else if (sp?.kind !== 'pound') airControl(f, input, s.frame);
  }

  if (f.t > totalFrames(m)) {
    if (f.holding >= 0) releaseHold(s.fighters, idx, true);
    f.move = null;
    f.charge = 0;
    setAction(f, m.id === 'upB' && !f.grounded ? 'helpless' : f.grounded ? 'idle' : 'air');
  }
}

function breakShield(f: Fighter): void {
  f.shield = 0;
  setAction(f, 'shieldBreak');
  f.timer = SHIELD_BREAK_FRAMES;
}

function airControl(f: Fighter, input: FrameInput, frame: number): void {
  const st = stats(f);
  const dx = dirX(input);
  f.vx = dx !== 0 ? approach(f.vx, dx * st.airMax, st.airAccel) : approach(f.vx, 0, AIR_FRICTION);
  // Caduta rapida: giù premuto mentre si scende.
  if (f.downPressFrame === frame && f.vy <= 0 && !f.grounded) f.fastFalling = true;
}

function approach(v: number, target: number, amount: number): number {
  if (v < target) return Math.min(target, v + amount);
  if (v > target) return Math.max(target, v - amount);
  return v;
}

export function isIntangible(f: Fighter): boolean {
  if (f.invuln > 0 || f.action === 'dead') return true;
  const win =
    f.action === 'roll' ? ROLL_INVULN : f.action === 'spotdodge' ? SPOTDODGE_INVULN : f.action === 'airdodge' ? AIRDODGE_INVULN : null;
  return !!win && f.t >= win[0] && f.t <= win[1];
}

// ---------------------------------------------------------------- prese

function startHold(fs: Fighter[], ai: number, di: number): void {
  const a = fs[ai];
  const d = fs[di];
  if (d.heldBy >= 0 || d.holding >= 0 || isIntangible(d) || d.action === 'ledge') return;
  a.move = null;
  setAction(a, 'holding');
  a.holding = di;
  a.timer = GRAB_HOLD_BASE + Math.trunc(d.percent / 2);
  a.charge = 0;
  a.vx = 0;
  d.heldBy = ai;
  d.move = null;
  setAction(d, 'held');
  d.vx = d.vy = d.lx = d.ly = 0;
  a.hitstop = d.hitstop = 4;
  ev('grab', ai, di, d.x, d.y + Math.trunc(body(d).height / 2));
}

/** Rilascia la presa di `ai`. Con `push` la vittima si libera con una piccola spinta. */
function releaseHold(fs: Fighter[], ai: number, push: boolean): void {
  const a = fs[ai];
  const v = fs[a.holding];
  a.holding = -1;
  if (!v) return;
  v.heldBy = -1;
  if (push) {
    v.lx = a.dir * 40;
    setAction(v, v.grounded ? 'idle' : 'air');
    if (a.action === 'holding') setAction(a, 'idle');
    a.lx = -a.dir * 25;
  }
}

function releaseHolds(fs: Fighter[], i: number): void {
  const f = fs[i];
  if (f.holding >= 0) releaseHold(fs, i, true);
  if (f.heldBy >= 0) releaseHold(fs, f.heldBy, true);
}

// ---------------------------------------------------------------- contrattacco

function isCountering(f: Fighter): boolean {
  const m = moveOf(f);
  return f.action === 'attack' && m?.special?.kind === 'counter' && phaseAt(m, f.t) === 'active';
}

function counter(fs: Fighter[], di: number, ai: number): void {
  const d = fs[di];
  const a = fs[ai];
  d.dir = (a.x > d.x ? 1 : -1) as 1 | -1;
  startAttack(d, 'counterHit');
  d.invuln = Math.max(d.invuln, 12);
  a.hitstop = 14;
  ev('counter', di, ai, d.x + d.dir * body(d).halfWidth, d.y + Math.trunc(body(d).height / 2), { hitstop: 14 });
}

// ---------------------------------------------------------------- bordo

function tryLedge(fs: Fighter[], f: Fighter): void {
  if (f.grounded || f.ledgeCooldown > 0 || f.vy + f.ly > 0) return;
  const canGrab = f.action === 'air' || f.action === 'helpless' || (f.action === 'attack' && f.move === 'upB');
  if (!canGrab) return;
  const { halfWidth: hw, height: h } = body(f);
  const top = f.y + h;
  if (top < MAIN.top - 150 || top > MAIN.top + 250) return;
  let side = -1;
  if (f.x + hw >= MAIN.left - 220 && f.x + hw <= MAIN.left + 120) side = 0;
  else if (f.x - hw <= MAIN.right + 220 && f.x - hw >= MAIN.right - 120) side = 1;
  if (side < 0 || fs.some((o) => o !== f && o.ledge === side)) return;
  f.ledge = side;
  f.dir = side === 0 ? 1 : -1;
  f.x = side === 0 ? MAIN.left - hw : MAIN.right + hw;
  f.y = MAIN.top - h;
  f.vx = f.vy = f.lx = f.ly = 0;
  f.move = null;
  f.fastFalling = false;
  f.jumpsLeft = stats(f).airJumps;
  f.upSpecialUsed = false;
  f.sideSpecialUsed = false;
  f.invuln = Math.max(f.invuln, LEDGE_INVULN);
  setAction(f, 'ledge');
  f.timer = LEDGE_MAX_FRAMES;
}

function dropLedge(f: Fighter): void {
  f.ledge = -1;
  f.ledgeCooldown = LEDGE_REGRAB_COOLDOWN;
  f.vy = 0;
  setAction(f, 'air');
}

/** Risale sullo stage (più `extra` mm verso l'interno: rotolata). */
function getUp(f: Fighter, extra: number): void {
  const hw = body(f).halfWidth;
  f.x = f.ledge === 0 ? MAIN.left + hw + extra : MAIN.right - hw - extra;
  f.y = MAIN.top;
  f.grounded = true;
  f.ledge = -1;
  f.ledgeCooldown = LEDGE_REGRAB_COOLDOWN;
  f.vx = f.vy = 0;
  setAction(f, 'landing');
  f.timer = GETUP_FRAMES;
  f.invuln = Math.max(f.invuln, GETUP_FRAMES);
}

// ---------------------------------------------------------------- fisica

/** Indice della piattaforma morbida su cui poggia il lottatore, -1 = nessuna. */
function softPlatformUnder(f: Fighter): number {
  for (let i = 0; i < PLATFORMS.length; i++) {
    const p = PLATFORMS[i];
    if (f.y === p.y && f.x >= p.left && f.x <= p.right) return i;
  }
  return -1;
}

/** Il corpo sta sopra la piattaforma principale? Basta la punta dei piedi. */
function overMain(x: number, hw: number): boolean {
  return x + hw >= MAIN.left && x - hw <= MAIN.right;
}

const GROUND_ACTIONS: Action[] = ['idle', 'crouch', 'landing', 'shield', 'shieldDrop', 'shieldStun', 'roll', 'spotdodge', 'jumpsquat', 'shieldBreak', 'charge', 'holding'];

/**
 * Azioni che si fermano sul bordo invece di cadere (come nel genere): attacchi, scudo, schivate,
 * atterraggi. Si cade solo camminando/correndo, se lanciati o con le speciali che si buttano avanti.
 */
const EDGE_STOP_ACTIONS: Action[] = ['attack', 'charge', 'landing', 'shield', 'shieldDrop', 'shieldStun', 'shieldBreak', 'roll', 'spotdodge', 'jumpsquat', 'holding'];

function stopsAtEdge(f: Fighter): boolean {
  if (f.ly > 0 || !EDGE_STOP_ACTIONS.includes(f.action)) return false; // in hitstun (lanciati) invece si vola via
  // Le speciali laterale/giù/su possono portare fuori dal bordo apposta (recupero, tuffo); l'attacco in corsa no.
  return !(f.action === 'attack' && (f.move === 'sideB' || f.move === 'downB' || f.move === 'upB'));
}

/** Tiene `f` sulla superficie su cui stava al frame prima (x precedente `px`). */
function clampToEdge(f: Fighter, px: number, hw: number): number {
  let lo = -Infinity;
  let hi = Infinity;
  if (f.y === MAIN.top && overMain(px, hw)) {
    lo = MAIN.left - hw;
    hi = MAIN.right + hw;
  } else {
    for (const p of PLATFORMS) if (f.y === p.y && px >= p.left && px <= p.right) (lo = p.left), (hi = p.right);
  }
  const x = Math.max(lo, Math.min(hi, f.x));
  if (x !== f.x) f.vx = 0;
  return x;
}

function physics(f: Fighter): void {
  const st = stats(f);
  const { halfWidth: hw, height: h } = body(f);
  const px = f.x;
  const py = f.y;

  // Velocità di lancio: decade nel tempo (in verticale la frena anche la gravità sotto).
  f.lx = approach(f.lx, 0, LAUNCH_DECAY);
  f.ly = approach(f.ly, 0, LAUNCH_DECAY);

  if (f.grounded) {
    f.x += f.vx + f.lx;
    if (stopsAtEdge(f)) f.x = clampToEdge(f, px, hw);
    if (f.ly > 0) f.grounded = false; // un colpo verso l'alto stacca da terra
    else if (!(f.y === MAIN.top && overMain(f.x, hw)) && softPlatformUnder(f) < 0) f.grounded = false; // oltre il bordo
    if (f.grounded) return;
    f.vy = 0;
    if (GROUND_ACTIONS.includes(f.action)) setAction(f, 'air');
  } else {
    f.vy = f.fastFalling ? -st.fastFall : Math.max(f.vy - st.gravity, -st.maxFall);
    f.x += f.vx + f.lx;
    f.y += f.vy + f.ly;
  }

  const descending = f.vy + f.ly <= 0;
  // Atterraggio sulla piattaforma principale (dall'alto).
  if (descending && py >= MAIN.top && f.y <= MAIN.top && overMain(f.x, hw)) return land(f, MAIN.top);
  // Piattaforme morbide: solo dall'alto, e non quella da cui si sta scendendo.
  if (descending) {
    for (let i = 0; i < PLATFORMS.length; i++) {
      const p = PLATFORMS[i];
      if (i !== f.dropThrough && py >= p.y && f.y <= p.y && f.x >= p.left && f.x <= p.right) return land(f, p.y);
    }
  }
  if (f.dropThrough >= 0 && f.y < PLATFORMS[f.dropThrough].y - 200) f.dropThrough = -1;

  // Fianchi e fondo della piattaforma principale: è solida.
  if (f.y < MAIN.top && f.y + h > MAIN.bottom && f.x + hw > MAIN.left && f.x - hw < MAIN.right) {
    if (px + hw <= MAIN.left) {
      f.x = MAIN.left - hw;
      f.vx = Math.min(f.vx, 0);
      f.lx = Math.min(f.lx, 0);
    } else if (px - hw >= MAIN.right) {
      f.x = MAIN.right + hw;
      f.vx = Math.max(f.vx, 0);
      f.lx = Math.max(f.lx, 0);
    } else {
      f.y = MAIN.bottom - h;
      f.vy = Math.min(f.vy, 0);
      f.ly = Math.min(f.ly, 0);
    }
  }
}

function land(f: Fighter, y: number): void {
  f.y = y;
  f.grounded = true;
  f.vy = 0;
  f.ly = 0;
  f.jumpsLeft = stats(f).airJumps;
  f.upSpecialUsed = false;
  f.sideSpecialUsed = false;
  f.fastFalling = false;
  f.dropThrough = -1;
  switch (f.action) {
    case 'attack': {
      const m = moveOf(f)!;
      if (m.aerial || m.special?.kind === 'pound') {
        f.move = null;
        setAction(f, 'landing');
        f.timer = m.special?.kind === 'pound' ? AERIAL_LANDING_LAG + 8 : AERIAL_LANDING_LAG;
      }
      return;
    }
    case 'hitstun':
    case 'held':
    case 'holding':
      return;
    case 'helpless':
    case 'airdodge':
      setAction(f, 'landing');
      f.timer = AERIAL_LANDING_LAG;
      return;
    default:
      setAction(f, 'landing');
      f.timer = LANDING_LAG;
  }
}

// ---------------------------------------------------------------- colpi

function activeMove(f: Fighter): MoveData | null {
  if (f.action !== 'attack' || f.hitstop > 0) return null;
  const m = moveOf(f)!;
  return phaseAt(m, f.t) === 'active' && m.hitboxes[0].length > 1 ? m : null;
}

export function hurtHeight(f: Fighter): number {
  const b = body(f);
  return f.action === 'crouch' ? b.crouchHeight : b.height;
}

export function halfWidthOf(f: Fighter): number {
  return body(f).halfWidth;
}

/** Hitbox del frame corrente dell'attacco, in coordinate di mondo (mm). */
export function hitboxes(f: Fighter, m: MoveData): Array<{ x: number; y: number; r: number }> {
  const row = m.hitboxes[Math.min(Math.max(f.t, 1), m.hitboxes.length) - 1];
  const out = [];
  for (let i = 1; i + 3 < row.length; i += 4) out.push({ x: f.x + f.dir * row[i + 2], y: f.y + row[i + 1], r: row[i + 3] });
  return out;
}

function circleHitsBody(c: { x: number; y: number; r: number }, d: Fighter): boolean {
  const hw = body(d).halfWidth;
  const nx = Math.max(d.x - hw, Math.min(c.x, d.x + hw));
  const ny = Math.max(d.y, Math.min(c.y, d.y + hurtHeight(d)));
  const dx = c.x - nx;
  const dy = c.y - ny;
  return dx * dx + dy * dy <= c.r * c.r;
}

function touches(a: Fighter, m: MoveData, d: Fighter): boolean {
  if (isIntangible(d) || (m.id === 'grab' && d.heldBy >= 0)) return false;
  return hitboxes(a, m).some((c) => circleHitsBody(c, d));
}

interface HitLike {
  id: MoveSlot;
  damage: number;
  kbBase: number;
  kbGrowth: number;
  angle: readonly [number, number];
}

function applyHit(fs: Fighter[], ai: number, di: number, m: HitLike, dirSign: number, at: { x: number; y: number }, blockable: boolean): void {
  const a = fs[ai];
  const d = fs[di];
  const damage = chargedDamage(m.damage, a.move === m.id ? a.charge : 0);
  const hitstop = Math.min(MAX_HITSTOP, 3 + Math.trunc(damage / 2));
  a.hitstop = hitstop;
  d.hitstop = hitstop;

  if (blockable && (d.action === 'shield' || d.action === 'shieldStun')) {
    d.shield -= damage * SHIELD_DAMAGE_MULT;
    d.lx = dirSign * (8 + damage * 2);
    if (d.shield <= 0) breakShield(d);
    else {
      setAction(d, 'shieldStun');
      d.timer = 3 + Math.trunc(damage / 2);
    }
    ev('shield', ai, di, at.x, at.y, { moveId: m.id, hitstop });
    return;
  }

  if (d.holding >= 0) releaseHold(fs, di, true);
  d.ledge = -1;
  d.percent = Math.min(999, d.percent + damage);
  const kb = knockback(m.kbBase, m.kbGrowth, d.percent, stats(d).weight);
  d.lx = Math.trunc((dirSign * m.angle[0] * kb) / 1024);
  d.ly = Math.trunc((m.angle[1] * kb) / 1024);
  if (d.grounded && d.ly < 0) d.ly = Math.trunc(-d.ly / 2); // schiacciato a terra: rimbalza
  d.vx = 0;
  d.vy = 0;
  d.move = null;
  d.charge = 0;
  d.fastFalling = false;
  d.lastHitBy = ai;
  d.dir = (dirSign > 0 ? -1 : 1) as 1 | -1;
  setAction(d, 'hitstun');
  d.timer = Math.max(8, Math.trunc((kb * HITSTUN_PERCENT) / 100));
  ev('hit', ai, di, at.x, at.y, { moveId: m.id, damage, hitstop, knockback: kb });
}

// ---------------------------------------------------------------- proiettili

function stepProjectiles(s: GameState): void {
  const fs = s.fighters;
  const keep = [];
  for (const p of s.projectiles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy -= p.gravity;
    p.life--;
    const insideStage = p.y < MAIN.top && p.y > MAIN.bottom && p.x > MAIN.left && p.x < MAIN.right;
    if (p.life <= 0 || insideStage) continue;
    let used = false;
    for (let d = 0; d < fs.length && !used; d++) {
      const f = fs[d];
      if (d === p.owner || isIntangible(f) || f.heldBy >= 0) continue;
      if (!circleHitsBody(p, f)) continue;
      used = true;
      const m = fighterDef(fs[p.owner].kind).moves[p.move];
      applyHit(fs, p.owner, d, m, p.vx >= 0 ? 1 : -1, p, true);
      fs[p.owner].hitstop = 0; // chi spara non si ferma quando il colpo arriva lontano
    }
    if (!used) keep.push(p);
  }
  // Due proiettili di giocatori diversi che si toccano si annullano.
  for (let i = 0; i < keep.length; i++) {
    for (let j = i + 1; j < keep.length; j++) {
      const a = keep[i];
      const b = keep[j];
      if (a.owner === b.owner || a.life <= 0 || b.life <= 0) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (dx * dx + dy * dy <= (a.r + b.r) * (a.r + b.r)) a.life = b.life = 0;
    }
  }
  s.projectiles = keep.filter((p) => p.life > 0);
}
