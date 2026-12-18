import {
  AERIAL_LANDING_LAG, AIR_ACCEL, AIR_FRICTION, AIR_MAX, AIRDODGE_FRAMES, AIRDODGE_INVULN, CROUCH_HEIGHT,
  DOUBLE_JUMP, FAST_FALL, FULL_HOP, GAME_OVER_RESET_FRAMES, GRAVITY, GROUND_FRICTION, HALF_WIDTH, PUSH_SPEED,
  HITSTUN_PERCENT, INPUT_BUFFER_FRAMES, JUMPSQUAT_FRAMES, LANDING_LAG, LAUNCH_DECAY, MAX_FALL, MAX_HITSTOP,
  RESPAWN_FRAMES, RESPAWN_INVULN, ROLL_FRAMES, ROLL_INVULN, ROLL_SPEED, SHIELD_BREAK_FRAMES,
  SHIELD_DAMAGE_MULT, SHIELD_DRAIN, SHIELD_DROP_FRAMES, SHIELD_MAX, SHIELD_REGEN, SHORT_HOP,
  SPOTDODGE_FRAMES, SPOTDODGE_INVULN, STAND_HEIGHT, UPSPECIAL_LIFT, WALK_ACCEL, WALK_MAX,
} from './constants';
import { BUFFERED, IN, type FrameInput } from './input';
import { MOVES, knockback, phaseAt, totalFrames, type MoveData, type MoveSlot } from './moves';
import { BLAST, MAIN, PLATFORMS, RESPAWN_POINT } from './stage';
import { createGame, type Action, type Fighter, type GameState } from './state';

export interface GameEvent {
  kind: 'hit' | 'shield' | 'ko';
  attacker: number; // -1 = nessuno
  defender: number;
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

/**
 * Avanza la partita di UN frame. Funzione pura sui dati: nessun accesso a tempo,
 * DOM o numeri casuali. Muta `s` e restituisce gli eventi del frame.
 */
export function step(s: GameState, inputs: readonly FrameInput[]): GameEvent[] {
  s.frame++;
  if (s.resetTimer > 0) {
    s.resetTimer--;
    if (s.resetTimer === 0) Object.assign(s, createGame(s.fighters.length), { frame: s.frame });
    return [];
  }

  const fs = s.fighters;
  for (let i = 0; i < fs.length; i++) recordPresses(fs[i], inputs[i] ?? 0, s.frame);

  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (f.hitstop > 0) {
      f.hitstop--;
      continue;
    }
    update(f, inputs[i] ?? 0, s.frame);
    if (f.action !== 'dead') physics(f);
  }

  pushApart(fs);

  // Colpi: prima si raccolgono tutti, poi si applicano (gli scambi sono simmetrici).
  const contacts: Array<[number, number, MoveData]> = [];
  for (let a = 0; a < fs.length; a++) {
    const m = activeMove(fs[a]);
    if (!m) continue;
    for (let d = 0; d < fs.length; d++) {
      if (d !== a && !(fs[a].hitMask & (1 << d)) && touches(fs[a], m, fs[d])) contacts.push([a, d, m]);
    }
  }
  const events: GameEvent[] = [];
  for (const [a, d, m] of contacts) {
    fs[a].hitMask |= 1 << d;
    events.push(applyContact(fs, a, d, m));
  }

  // Zone di esplosione: fuori = una vita in meno.
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    if (f.action === 'dead') continue;
    if (f.x < BLAST.left || f.x > BLAST.right || f.y > BLAST.top || f.y < BLAST.bottom) {
      events.push({ kind: 'ko', attacker: f.lastHitBy, defender: i, moveId: null, damage: 0, hitstop: 0, knockback: 0, x: f.x, y: f.y });
      f.stocks--;
      setAction(f, 'dead');
      f.timer = RESPAWN_FRAMES;
      f.vx = f.vy = f.lx = f.ly = 0;
      f.hitstop = 0;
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
  const minGap = HALF_WIDTH + HALF_WIDTH / 2;
  for (let a = 0; a < fs.length; a++) {
    for (let b = a + 1; b < fs.length; b++) {
      const fa = fs[a];
      const fb = fs[b];
      if (!fa.grounded || !fb.grounded || fa.y !== fb.y) continue;
      if (fa.action === 'dead' || fb.action === 'dead') continue;
      const dx = fb.x - fa.x;
      if (Math.abs(dx) >= minGap) continue;
      const push = Math.min(PUSH_SPEED, (minGap - Math.abs(dx) + 1) >> 1);
      const s = dx > 0 ? 1 : dx < 0 ? -1 : 1; // a pari posizione decide l'indice: deterministico
      fa.x = clampToFloor(fa, fa.x - s * push);
      fb.x = clampToFloor(fb, fb.x + s * push);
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
  f.prevInput = input;
}

/** Il pulsante è stato premuto negli ultimi frame? Se sì lo consuma. */
function take(f: Fighter, b: number, frame: number): boolean {
  const pf = f.pressFrame[b];
  if (pf < 0 || frame - pf >= INPUT_BUFFER_FRAMES) return false;
  f.pressFrame[b] = -1;
  return true;
}

const dirX = (input: FrameInput) => (input & IN.RIGHT ? 1 : 0) - (input & IN.LEFT ? 1 : 0);

// ---------------------------------------------------------------- azioni

function setAction(f: Fighter, a: Action): void {
  f.action = a;
  f.t = 1;
}

function startAttack(f: Fighter, slot: MoveSlot): void {
  setAction(f, 'attack');
  f.move = slot;
  f.hitMask = 0;
}

function groundAttack(f: Fighter, input: FrameInput): MoveSlot {
  const dx = dirX(input);
  if (input & IN.UP) return 'utilt';
  if (input & IN.DOWN) return 'dtilt';
  if (dx !== 0) {
    f.dir = dx as 1 | -1;
    return 'ftilt';
  }
  return 'jab';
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
function groundOptions(f: Fighter, input: FrameInput, frame: number): boolean {
  if (take(f, B_JUMP, frame)) {
    startJumpsquat(f);
    return true;
  }
  if (input & IN.UP && take(f, B_SPECIAL, frame)) {
    startAttack(f, 'upSpecial');
    return true;
  }
  if (take(f, B_ATTACK, frame)) {
    startAttack(f, groundAttack(f, input));
    return true;
  }
  if (input & IN.SHIELD) {
    f.pressFrame[B_SHIELD] = -1;
    setAction(f, 'shield');
    return true;
  }
  return false;
}

function update(f: Fighter, input: FrameInput, frame: number): void {
  if (f.action === 'dead') {
    if (f.stocks > 0 && --f.timer <= 0) {
      Object.assign(f, {
        x: 0, y: RESPAWN_POINT.y, vx: 0, vy: 0, lx: 0, ly: 0, grounded: false, percent: 0, lastHitBy: -1,
        invuln: RESPAWN_INVULN, jumpsLeft: 1, upSpecialUsed: false, fastFalling: false, shield: SHIELD_MAX,
      });
      setAction(f, 'air');
    }
    return;
  }
  if (f.invuln > 0) f.invuln--;
  if (f.action !== 'shield') f.shield = Math.min(SHIELD_MAX, f.shield + SHIELD_REGEN);
  f.t++;
  const dx = dirX(input);

  switch (f.action) {
    case 'idle':
    case 'crouch': {
      if (groundOptions(f, input, frame)) return;
      if (input & IN.DOWN) {
        if (f.action !== 'crouch') setAction(f, 'crouch');
        // Giù appena premuto su una piattaforma morbida: ci si lascia cadere.
        const p = softPlatformUnder(f);
        if (p >= 0 && f.downPressFrame === frame) {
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
        f.dir = dx as 1 | -1;
        f.vx = approach(f.vx, dx * WALK_MAX, WALK_ACCEL);
      } else {
        f.vx = approach(f.vx, 0, GROUND_FRICTION);
      }
      return;
    }

    case 'jumpsquat':
      if (--f.timer <= 0) {
        f.grounded = false;
        f.shortHop = !(input & IN.JUMP);
        f.vy = f.shortHop ? SHORT_HOP : FULL_HOP;
        f.vx = dx !== 0 ? dx * AIR_MAX : Math.trunc(f.vx / 2);
        setAction(f, 'air');
      }
      return;

    case 'air': {
      if (f.jumpsLeft > 0 && take(f, B_JUMP, frame)) {
        f.jumpsLeft--;
        f.vy = DOUBLE_JUMP;
        f.vx = dx * AIR_MAX;
        f.fastFalling = false;
        f.t = 1;
        return;
      }
      if (input & IN.UP && !f.upSpecialUsed && take(f, B_SPECIAL, frame)) {
        startAttack(f, 'upSpecial');
        return;
      }
      if (take(f, B_ATTACK, frame)) {
        startAttack(f, aerialAttack(f, input));
        return;
      }
      if (take(f, B_SHIELD, frame)) {
        setAction(f, 'airdodge');
        f.timer = AIRDODGE_FRAMES;
        return;
      }
      airControl(f, input, frame);
      return;
    }

    case 'attack': {
      const m = MOVES[f.move!];
      if (m.id === 'upSpecial') {
        f.upSpecialUsed = true;
        if (f.t === m.startup) {
          f.grounded = false;
          f.vy = UPSPECIAL_LIFT;
          f.vx = dx * 25;
          f.fastFalling = false;
        }
      }
      if (f.grounded) f.vx = approach(f.vx, 0, GROUND_FRICTION);
      else airControl(f, input, frame);
      if (f.t > totalFrames(m)) {
        f.move = null;
        setAction(f, m.id === 'upSpecial' && !f.grounded ? 'helpless' : f.grounded ? 'idle' : 'air');
      }
      return;
    }

    case 'helpless':
      airControl(f, input, frame);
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
      if (take(f, B_JUMP, frame)) return startJumpsquat(f);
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

function breakShield(f: Fighter): void {
  f.shield = 0;
  setAction(f, 'shieldBreak');
  f.timer = SHIELD_BREAK_FRAMES;
}

function airControl(f: Fighter, input: FrameInput, frame: number): void {
  const dx = dirX(input);
  f.vx = dx !== 0 ? approach(f.vx, dx * AIR_MAX, AIR_ACCEL) : approach(f.vx, 0, AIR_FRICTION);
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

// ---------------------------------------------------------------- fisica

/** Indice della piattaforma morbida su cui poggia il lottatore, -1 = nessuna. */
function softPlatformUnder(f: Fighter): number {
  for (let i = 0; i < PLATFORMS.length; i++) {
    const p = PLATFORMS[i];
    if (f.y === p.y && f.x >= p.left && f.x <= p.right) return i;
  }
  return -1;
}

/** Il corpo (largo 2 × HALF_WIDTH) sta sopra la piattaforma principale? Basta la punta dei piedi. */
function overMain(x: number): boolean {
  return x + HALF_WIDTH >= MAIN.left && x - HALF_WIDTH <= MAIN.right;
}

function onMainTop(f: Fighter): boolean {
  return f.y === MAIN.top && overMain(f.x);
}

const GROUND_ACTIONS: Action[] = ['idle', 'crouch', 'landing', 'shield', 'shieldDrop', 'shieldStun', 'roll', 'spotdodge', 'jumpsquat', 'shieldBreak'];

function physics(f: Fighter): void {
  const px = f.x;
  const py = f.y;

  // Velocità di lancio: decade nel tempo (in verticale la frena anche la gravità sotto).
  f.lx = approach(f.lx, 0, LAUNCH_DECAY);
  f.ly = approach(f.ly, 0, LAUNCH_DECAY);

  if (f.grounded) {
    f.x += f.vx + f.lx;
    if (f.ly > 0) f.grounded = false; // un colpo verso l'alto stacca da terra
    else if (!onMainTop(f) && softPlatformUnder(f) < 0) f.grounded = false; // oltre il bordo
    if (f.grounded) return;
    f.vy = 0;
    if (GROUND_ACTIONS.includes(f.action)) setAction(f, 'air');
  } else {
    f.vy = f.fastFalling ? -FAST_FALL : Math.max(f.vy - GRAVITY, -MAX_FALL);
    f.x += f.vx + f.lx;
    f.y += f.vy + f.ly;
  }

  const descending = f.vy + f.ly <= 0;
  // Atterraggio sulla piattaforma principale (dall'alto).
  if (descending && py >= MAIN.top && f.y <= MAIN.top && overMain(f.x)) return land(f, MAIN.top);
  // Piattaforme morbide: solo dall'alto, e non quella da cui si sta scendendo.
  if (descending) {
    for (let i = 0; i < PLATFORMS.length; i++) {
      const p = PLATFORMS[i];
      if (i !== f.dropThrough && py >= p.y && f.y <= p.y && f.x >= p.left && f.x <= p.right) return land(f, p.y);
    }
  }
  if (f.dropThrough >= 0 && f.y < PLATFORMS[f.dropThrough].y - 200) f.dropThrough = -1;

  // Fianchi e fondo della piattaforma principale: è solida.
  // (Dall'alto non si arriva qui: chi tocca il bordo superiore con il corpo ci atterra sopra.)
  const h = STAND_HEIGHT;
  if (f.y < MAIN.top && f.y + h > MAIN.bottom && f.x + HALF_WIDTH > MAIN.left && f.x - HALF_WIDTH < MAIN.right) {
    if (px + HALF_WIDTH <= MAIN.left) {
      f.x = MAIN.left - HALF_WIDTH;
      f.vx = Math.min(f.vx, 0);
      f.lx = Math.min(f.lx, 0);
    } else if (px - HALF_WIDTH >= MAIN.right) {
      f.x = MAIN.right + HALF_WIDTH;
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
  f.jumpsLeft = 1;
  f.upSpecialUsed = false;
  f.fastFalling = false;
  f.dropThrough = -1;
  switch (f.action) {
    case 'attack':
      if (MOVES[f.move!].aerial) {
        f.move = null;
        setAction(f, 'landing');
        f.timer = AERIAL_LANDING_LAG;
      }
      return;
    case 'hitstun':
      return; // si atterra ancora in stun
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
  const m = MOVES[f.move!];
  return phaseAt(m, f.t) === 'active' ? m : null;
}

export function hurtHeight(f: Fighter): number {
  return f.action === 'crouch' ? CROUCH_HEIGHT : STAND_HEIGHT;
}

/** Centro e raggio della hitbox al frame corrente dell'attacco, in coordinate di mondo (mm). */
export function hitboxCenter(f: Fighter, m: MoveData): { x: number; y: number; r: number } {
  const row = m.hitboxes[Math.min(f.t, m.hitboxes.length) - 1];
  return { x: f.x + f.dir * row[3], y: f.y + row[2], r: row[4] };
}

function touches(a: Fighter, m: MoveData, d: Fighter): boolean {
  if (isIntangible(d)) return false;
  const c = hitboxCenter(a, m);
  // Cerchio contro il rettangolo dell'hurtbox.
  const nx = Math.max(d.x - HALF_WIDTH, Math.min(c.x, d.x + HALF_WIDTH));
  const ny = Math.max(d.y, Math.min(c.y, d.y + hurtHeight(d)));
  const dx = c.x - nx;
  const dy = c.y - ny;
  return dx * dx + dy * dy <= c.r * c.r;
}

function applyContact(fs: Fighter[], ai: number, di: number, m: MoveData): GameEvent {
  const a = fs[ai];
  const d = fs[di];
  const c = hitboxCenter(a, m);
  const hitstop = Math.min(MAX_HITSTOP, 3 + Math.trunc(m.damage / 2));
  a.hitstop = hitstop;
  d.hitstop = hitstop;

  if (d.action === 'shield' || d.action === 'shieldStun') {
    d.shield -= m.damage * SHIELD_DAMAGE_MULT;
    d.lx = a.dir * (8 + m.damage * 2);
    if (d.shield <= 0) breakShield(d);
    else {
      setAction(d, 'shieldStun');
      d.timer = 3 + Math.trunc(m.damage / 2);
    }
    return { kind: 'shield', attacker: ai, defender: di, moveId: m.id, damage: 0, hitstop, knockback: 0, x: c.x, y: c.y };
  }

  d.percent = Math.min(999, d.percent + m.damage);
  const kb = knockback(m, d.percent);
  d.lx = Math.trunc((a.dir * m.angle[0] * kb) / 1024);
  d.ly = Math.trunc((m.angle[1] * kb) / 1024);
  if (d.grounded && d.ly < 0) d.ly = Math.trunc(-d.ly / 2); // schiacciato a terra: rimbalza
  d.vx = 0;
  d.vy = 0;
  d.move = null;
  d.fastFalling = false;
  d.lastHitBy = ai;
  d.dir = (a.x > d.x ? 1 : -1) as 1 | -1;
  setAction(d, 'hitstun');
  d.timer = Math.max(8, Math.trunc((kb * HITSTUN_PERCENT) / 100));
  return { kind: 'hit', attacker: ai, defender: di, moveId: m.id, damage: m.damage, hitstop, knockback: kb, x: c.x, y: c.y };
}
