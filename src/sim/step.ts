import {
  ARENA_HALF,
  CROUCH_HEIGHT,
  CROUCH_HOLD_FRAMES,
  DIR_ONE,
  HURT_RADIUS,
  INPUT_BUFFER_FRAMES,
  KNOCKBACK_DECAY_DEN,
  KNOCKBACK_DECAY_NUM,
  KO_RESET_FRAMES,
  PUSH_DISTANCE,
  SIDESTEP_FRAMES,
  SIDESTEP_SPEED,
  STAND_HEIGHT,
  WALK_BACK_SPEED,
  WALK_FWD_SPEED,
} from './constants';
import { ATTACK_BUTTONS, IN, type FrameInput } from './input';
import { MOVES, moveForButton, phaseAt, totalFrames, type MoveData } from './moves';
import { createGame, type Fighter, type GameState } from './state';

export interface HitEvent {
  kind: 'hit' | 'block';
  attacker: 0 | 1;
  defender: 0 | 1;
  moveId: string;
  damage: number;
  hitstop: number;
  /** Vantaggio in frame dell'attaccante dopo questo contatto. */
  advantage: number;
  /** Punto d'impatto (centro della hitbox), mm. */
  x: number;
  y: number;
  z: number;
  ko: boolean;
}

/**
 * Avanza la partita di UN frame. Funzione pura sui dati: nessun accesso a tempo,
 * DOM o numeri casuali. Muta `s` e restituisce gli eventi del frame.
 */
export function step(s: GameState, inputs: readonly [FrameInput, FrameInput]): HitEvent[] {
  s.frame++;

  if (s.koTimer > 0) {
    s.koTimer--;
    if (s.koTimer === 0) {
      const fresh = createGame();
      s.fighters = fresh.fighters;
      return [];
    }
  }

  // 1. Registra le pressioni (anche durante l'hitstop: è questo che rende l'input buffer utile).
  for (let i = 0; i < 2; i++) recordPresses(s.fighters[i], inputs[i], s.frame);

  // 2. Logica di ogni lottatore.
  for (let i = 0; i < 2; i++) {
    const f = s.fighters[i];
    if (f.hitstop > 0) {
      f.hitstop--;
      continue;
    }
    updateFighter(f, s.fighters[1 - i], inputs[i], s.frame);
  }

  // 3. Collisioni corpo-corpo e muri.
  resolvePush(s.fighters[0], s.fighters[1]);
  for (const f of s.fighters) clampToArena(f);
  resolvePush(s.fighters[0], s.fighters[1]);

  // 4. Colpi: calcolati entrambi sullo stato attuale, poi applicati (così gli scambi sono simmetrici).
  const pending: Array<{ a: 0 | 1; m: MoveData }> = [];
  for (const a of [0, 1] as const) {
    const m = activeMoveThatConnects(s.fighters[a], s.fighters[1 - a]);
    if (m) pending.push({ a, m });
  }
  const events: HitEvent[] = [];
  for (const { a, m } of pending) {
    const d = (1 - a) as 0 | 1;
    events.push(applyContact(s, a, d, m, inputs[d]));
  }
  return events;
}

function recordPresses(f: Fighter, input: FrameInput, frame: number): void {
  const pressed = input & ~f.prevInput;
  for (let b = 0; b < ATTACK_BUTTONS.length; b++) {
    if (pressed & ATTACK_BUTTONS[b]) f.pressFrame[b] = frame;
  }
  if (pressed & (IN.UP | IN.DOWN)) f.depthPressFrame = frame;
  f.prevInput = input;
}

/** Il pulsante d'attacco più recente ancora dentro la finestra del buffer, poi lo consuma. */
function takeBufferedAttack(f: Fighter, frame: number): MoveData | undefined {
  let best = -1;
  for (let b = 0; b < ATTACK_BUTTONS.length; b++) {
    const pf = f.pressFrame[b];
    if (pf >= 0 && frame - pf < INPUT_BUFFER_FRAMES && (best < 0 || pf >= f.pressFrame[best])) best = b;
  }
  if (best < 0) return undefined;
  f.pressFrame[best] = -1;
  return moveForButton(ATTACK_BUTTONS[best]);
}

function setState(f: Fighter, state: Fighter['state']): void {
  f.state = state;
  f.t = 1;
}

function faceOpponent(f: Fighter, o: Fighter): void {
  const d = dirTo(f.x, f.z, o.x, o.z);
  if (d) {
    f.fx = d[0];
    f.fz = d[1];
  }
}

function updateFighter(f: Fighter, o: Fighter, input: FrameInput, frame: number): void {
  applyKnockback(f);

  switch (f.state) {
    case 'idle':
    case 'crouch': {
      faceOpponent(f, o);
      const move = takeBufferedAttack(f, frame);
      if (move) {
        startAttack(f, move);
        return;
      }
      const freshDepth = f.depthPressFrame === frame;
      // Su/giù puri = sidestep. In diagonale (giù+indietro) si va subito in guardia bassa.
      const diagonal = (input & (IN.FWD | IN.BACK)) !== 0;
      if (freshDepth && !diagonal && f.state === 'idle' && input & (IN.UP | IN.DOWN)) {
        startSidestep(f, input);
        return;
      }
      if (input & IN.DOWN) {
        if (f.state !== 'crouch') setState(f, 'crouch');
        else f.t++;
        f.low = true;
        return;
      }
      if (f.state === 'crouch') setState(f, 'idle');
      else f.t++;
      f.low = false;
      if (input & IN.FWD) moveAlong(f, f.fx, f.fz, WALK_FWD_SPEED);
      else if (input & IN.BACK) moveAlong(f, f.fx, f.fz, -WALK_BACK_SPEED);
      return;
    }

    case 'sidestep': {
      // Dal sidestep si può attaccare: è il modo di punire chi ha mancato il colpo.
      const move = f.t > 1 ? takeBufferedAttack(f, frame) : undefined;
      if (move) {
        faceOpponent(f, o);
        startAttack(f, move);
        return;
      }
      // Laterale = perpendicolare allo sguardo. Sinistra di (fx,fz) è (fz,-fx).
      moveAlong(f, f.fz, -f.fx, SIDESTEP_SPEED * f.ssSign);
      f.t++;
      if (input & IN.DOWN && f.t > CROUCH_HOLD_FRAMES && isForegroundStep(f, input)) {
        setState(f, 'crouch');
        f.low = true;
        return;
      }
      if (f.t > SIDESTEP_FRAMES) setState(f, 'idle');
      return;
    }

    case 'attack': {
      const m = MOVES[f.moveId!];
      f.t++;
      if (f.t > totalFrames(m)) {
        f.moveId = null;
        setState(f, 'idle');
      }
      return;
    }

    case 'hitstun':
    case 'blockstun': {
      f.stun--;
      f.t++;
      if (f.stun <= 0) {
        const stayLow = f.low && (input & IN.DOWN) !== 0;
        setState(f, stayLow ? 'crouch' : 'idle');
        f.low = stayLow;
      }
      return;
    }

    case 'ko':
      f.t++;
      return;
  }
}

function startAttack(f: Fighter, m: MoveData): void {
  setState(f, 'attack');
  f.moveId = m.id;
  f.hasHit = false;
  f.low = false;
}

/** Il segno che porta "verso lo sfondo" (UP) o "verso la camera" (DOWN). */
function depthSign(input: FrameInput, wantUp: boolean): number {
  const flip = (input & IN.FLIP_DEPTH) !== 0;
  const towardBackground = flip ? -1 : 1; // +1 = sinistra del lottatore
  return wantUp ? towardBackground : -towardBackground;
}

function startSidestep(f: Fighter, input: FrameInput): void {
  const up = (input & IN.UP) !== 0;
  setState(f, 'sidestep');
  f.ssSign = depthSign(input, up);
  f.low = false;
}

function isForegroundStep(f: Fighter, input: FrameInput): boolean {
  return f.ssSign === depthSign(input, false);
}

function moveAlong(f: Fighter, dx: number, dz: number, speed: number): void {
  f.x += Math.trunc((dx * speed) / DIR_ONE);
  f.z += Math.trunc((dz * speed) / DIR_ONE);
}

function applyKnockback(f: Fighter): void {
  if (f.vx === 0 && f.vz === 0) return;
  f.x += f.vx;
  f.z += f.vz;
  f.vx = Math.trunc((f.vx * KNOCKBACK_DECAY_NUM) / KNOCKBACK_DECAY_DEN);
  f.vz = Math.trunc((f.vz * KNOCKBACK_DECAY_NUM) / KNOCKBACK_DECAY_DEN);
}

/** Direzione intera (scalata di DIR_ONE) da A verso B, o null se coincidono. */
export function dirTo(ax: number, az: number, bx: number, bz: number): [number, number] | null {
  const dx = bx - ax;
  const dz = bz - az;
  // Math.sqrt è arrotondato correttamente per specifica: deterministico su ogni motore JS.
  const len = Math.floor(Math.sqrt(dx * dx + dz * dz));
  if (len === 0) return null;
  return [Math.trunc((dx * DIR_ONE) / len), Math.trunc((dz * DIR_ONE) / len)];
}

function resolvePush(a: Fighter, b: Fighter): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.floor(Math.sqrt(dx * dx + dz * dz));
  if (dist >= PUSH_DISTANCE) return;
  const overlap = PUSH_DISTANCE - dist;
  const [nx, nz] = dist === 0 ? [DIR_ONE, 0] : [Math.trunc((dx * DIR_ONE) / dist), Math.trunc((dz * DIR_ONE) / dist)];
  const half = Math.ceil(overlap / 2);
  a.x -= Math.trunc((nx * half) / DIR_ONE);
  a.z -= Math.trunc((nz * half) / DIR_ONE);
  b.x += Math.trunc((nx * half) / DIR_ONE);
  b.z += Math.trunc((nz * half) / DIR_ONE);
}

function clampToArena(f: Fighter): void {
  const lim = ARENA_HALF - HURT_RADIUS;
  f.x = Math.max(-lim, Math.min(lim, f.x));
  f.z = Math.max(-lim, Math.min(lim, f.z));
}

export function hurtHeight(f: Fighter): number {
  const lowState = f.state === 'crouch' || ((f.state === 'blockstun' || f.state === 'hitstun') && f.low);
  return lowState ? CROUCH_HEIGHT : STAND_HEIGHT;
}

/** Centro e raggio della hitbox al frame corrente dell'attacco, in coordinate di mondo (mm). */
export function hitboxCenter(f: Fighter, m: MoveData): { x: number; y: number; z: number; r: number } {
  const row = m.hitboxes[Math.min(f.t, m.hitboxes.length) - 1];
  const [, lx, ly, lz, r] = row;
  // avanti = (fx, fz), sinistra = (fz, -fx), tutto scalato di DIR_ONE
  return {
    x: f.x + Math.trunc((f.fx * lz + f.fz * lx) / DIR_ONE),
    y: ly,
    z: f.z + Math.trunc((f.fz * lz - f.fx * lx) / DIR_ONE),
    r,
  };
}

/** Restituisce la mossa se l'attaccante è nei frame attivi e la sua hitbox tocca l'hurtbox del difensore. */
function activeMoveThatConnects(a: Fighter, d: Fighter): MoveData | null {
  if (a.state !== 'attack' || a.hasHit || a.hitstop > 0 || d.state === 'ko') return null;
  const m = MOVES[a.moveId!];
  if (phaseAt(m, a.t) !== 'active') return null;
  const c = hitboxCenter(a, m);
  // Sfera contro cilindro verticale.
  const dx = c.x - d.x;
  const dz = c.z - d.z;
  const reach = c.r + HURT_RADIUS;
  if (dx * dx + dz * dz > reach * reach) return null;
  if (c.y - c.r > hurtHeight(d) || c.y + c.r < 0) return null;
  return m;
}

function canBlock(d: Fighter, input: FrameInput, m: MoveData): boolean {
  const guardState = d.state === 'idle' || d.state === 'crouch' || d.state === 'blockstun';
  if (!guardState || !(input & IN.BACK)) return false;
  const lowGuard = (input & IN.DOWN) !== 0;
  if (m.level === 'low') return lowGuard;
  if (m.level === 'mid') return !lowGuard;
  return true; // gli alti: in piedi si parano, accovacciati passano sopra (lo decide l'altezza dell'hurtbox)
}

function applyContact(s: GameState, ai: 0 | 1, di: 0 | 1, m: MoveData, defInput: FrameInput): HitEvent {
  const a = s.fighters[ai];
  const d = s.fighters[di];
  const c = hitboxCenter(a, m);
  a.hasHit = true;
  const blocked = canBlock(d, defInput, m);
  const remaining = totalFrames(m) - a.t;
  const kbScale = blocked ? 2 : 1;
  d.vx = Math.trunc((a.fx * m.knockback) / DIR_ONE / kbScale);
  d.vz = Math.trunc((a.fz * m.knockback) / DIR_ONE / kbScale);
  const hitstop = blocked ? Math.trunc((m.hitstop * 2) / 3) : m.hitstop;
  a.hitstop = hitstop;
  d.hitstop = hitstop;
  d.moveId = null;
  let ko = false;

  if (blocked) {
    d.low = (defInput & IN.DOWN) !== 0;
    setState(d, 'blockstun');
    d.stun = m.blockstun;
  } else {
    d.hp = Math.max(0, d.hp - m.damage);
    d.low = false;
    if (d.hp === 0) {
      setState(d, 'ko');
      d.stun = 0;
      s.koTimer = KO_RESET_FRAMES;
      ko = true;
    } else {
      setState(d, 'hitstun');
      d.stun = m.hitstun;
    }
  }

  return {
    kind: blocked ? 'block' : 'hit',
    attacker: ai,
    defender: di,
    moveId: m.id,
    damage: blocked ? 0 : m.damage,
    hitstop,
    advantage: (blocked ? m.blockstun : m.hitstun) - remaining,
    x: c.x,
    y: c.y,
    z: c.z,
    ko,
  };
}
