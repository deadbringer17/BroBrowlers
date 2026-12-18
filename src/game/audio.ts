import type { GameState } from '../sim/state';
import type { GameEvent } from '../sim/step';

/**
 * Effetti sonori sintetizzati con Web Audio: nessun file, tutto generato al volo.
 * Ogni suono è fatto di pochi "strati" (rumore filtrato, oscillatori con inviluppo) e varia
 * un poco di tono a ogni colpo, così non stanca. Il suono segue la posizione sullo schermo (stereo).
 *
 * Due ingressi:
 * - playEvents(events): colpi, parate, prese, KO, proiettili, contrattacchi (eventi della simulazione);
 * - watchState(state): salti, atterraggi, scatti, fendenti, scudo, bordo, rientro (dai cambi di stato).
 */
let ctx: AudioContext | null = null;
let white: AudioBuffer | null = null;
let master: GainNode | null = null;
let echo: GainNode | null = null; // mandata verso una piccola eco, solo per i suoni grandi

const SIDE = 12000; // mm: a questa distanza dal centro il suono è tutto a destra o a sinistra

/** I browser accendono l'audio solo dopo un gesto dell'utente: lo sblocchiamo al primo tocco o tasto. */
export function installAudioUnlock(): void {
  const unlock = () => {
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
      if (!white) setup(ctx);
    } catch {
      ctx = null; // niente audio: il gioco funziona lo stesso
    }
  };
  for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) window.addEventListener(ev, unlock, { passive: true });
}

function setup(ac: AudioContext): void {
  white = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = white.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Compressore finale: tanti colpi insieme non gracchiano.
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  comp.attack.value = 0.002;
  comp.release.value = 0.15;
  comp.connect(ac.destination);
  master = ac.createGain();
  master.gain.value = 0.75;
  master.connect(comp);
  // Eco corta con feedback: dà "spazio" a KO e colpi pesanti.
  echo = ac.createGain();
  echo.gain.value = 1;
  const delay = ac.createDelay(1);
  delay.delayTime.value = 0.11;
  const fb = ac.createGain();
  fb.gain.value = 0.35;
  const damp = ac.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2200;
  echo.connect(delay).connect(damp).connect(fb).connect(delay);
  damp.connect(master);
}

const ready = (): AudioContext | null => (ctx && white && master && ctx.state === 'running' ? ctx : null);
const vary = (amount = 0.08) => 1 + (Math.random() * 2 - 1) * amount;

// ---------------------------------------------------------------- strati

interface Out {
  node: AudioNode;
  send: number; // quanto va nell'eco
}

/** Uscita con posizione stereo (x in mm) e mandata all'eco. */
function out(ac: AudioContext, x: number, send = 0): Out {
  const pan = ac.createStereoPanner();
  pan.pan.value = Math.max(-0.8, Math.min(0.8, x / SIDE));
  pan.connect(master!);
  if (send > 0) {
    const s = ac.createGain();
    s.gain.value = send;
    pan.connect(s).connect(echo!);
  }
  return { node: pan, send };
}

/** Rumore filtrato con inviluppo attacco/decadimento; il filtro può scorrere da f0 a f1. */
function noise(ac: AudioContext, o: Out, opt: { type: BiquadFilterType; f0: number; f1?: number; q?: number; gain: number; attack?: number; dur: number; delay?: number }): void {
  const t = ac.currentTime + (opt.delay ?? 0);
  const src = ac.createBufferSource();
  src.buffer = white;
  src.playbackRate.value = vary(0.1);
  const f = ac.createBiquadFilter();
  f.type = opt.type;
  f.Q.value = opt.q ?? 0.8;
  f.frequency.setValueAtTime(opt.f0, t);
  if (opt.f1) f.frequency.exponentialRampToValueAtTime(opt.f1, t + opt.dur);
  const g = ac.createGain();
  const a = opt.attack ?? 0.002;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opt.gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + opt.dur);
  src.connect(f).connect(g).connect(o.node);
  src.start(t, Math.random() * 0.5);
  src.stop(t + a + opt.dur + 0.02);
}

/** Oscillatore con scivolata di tono (f0 → f1) e inviluppo. */
function tone(ac: AudioContext, o: Out, opt: { type: OscillatorType; f0: number; f1?: number; gain: number; attack?: number; dur: number; delay?: number }): void {
  const t = ac.currentTime + (opt.delay ?? 0);
  const osc = ac.createOscillator();
  osc.type = opt.type;
  osc.frequency.setValueAtTime(opt.f0, t);
  if (opt.f1) osc.frequency.exponentialRampToValueAtTime(opt.f1, t + opt.dur);
  const g = ac.createGain();
  const a = opt.attack ?? 0.002;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opt.gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + opt.dur);
  osc.connect(g).connect(o.node);
  osc.start(t);
  osc.stop(t + a + opt.dur + 0.02);
}

// ---------------------------------------------------------------- suoni

/** Tre forze di colpo. Il knockback è la velocità di lancio in mm/frame. */
function hit(ac: AudioContext, e: GameEvent): void {
  const kb = e.knockback;
  const p = vary();
  if (kb < 220) {
    // Leggero: schiaffo secco e breve.
    const o = out(ac, e.x);
    noise(ac, o, { type: 'bandpass', f0: 2600 * p, q: 1.2, gain: 0.7, dur: 0.06 });
    tone(ac, o, { type: 'triangle', f0: 260 * p, f1: 90, gain: 0.45, dur: 0.07 });
  } else if (kb < 420) {
    // Medio: pugno pieno, con una botta grave e uno schiocco.
    const o = out(ac, e.x, 0.15);
    noise(ac, o, { type: 'bandpass', f0: 1800 * p, f1: 500, q: 0.9, gain: 0.85, dur: 0.12 });
    noise(ac, o, { type: 'highpass', f0: 4500, gain: 0.35, dur: 0.03 });
    tone(ac, o, { type: 'sine', f0: 170 * p, f1: 45, gain: 0.85, dur: 0.16 });
  } else {
    // Pesante (probabile KO): colpo di mazza, "crack" acuto e coda che rimbomba.
    const o = out(ac, e.x, 0.45);
    noise(ac, o, { type: 'highpass', f0: 3000, gain: 0.7, dur: 0.05 });
    noise(ac, o, { type: 'bandpass', f0: 1200 * p, f1: 180, q: 0.7, gain: 1, dur: 0.35 });
    tone(ac, o, { type: 'sine', f0: 120 * p, f1: 32, gain: 1, dur: 0.45 });
    tone(ac, o, { type: 'square', f0: 1760 * p, f1: 1500, gain: 0.08, dur: 0.4, delay: 0.01 }); // "ting" metallico del colpo critico
  }
}

function shieldHit(ac: AudioContext, e: GameEvent): void {
  // Colpo sullo scudo: rintocco vetroso, niente botta.
  const o = out(ac, e.x, 0.1);
  const p = vary(0.05);
  tone(ac, o, { type: 'sine', f0: 1320 * p, f1: 1180 * p, gain: 0.3, dur: 0.18 });
  tone(ac, o, { type: 'sine', f0: 1980 * p, gain: 0.12, dur: 0.12 });
  noise(ac, o, { type: 'highpass', f0: 5000, gain: 0.25, dur: 0.04 });
}

function grab(ac: AudioContext, e: GameEvent): void {
  // Presa: fruscio di stoffa e un colpo sordo.
  const o = out(ac, e.x);
  noise(ac, o, { type: 'bandpass', f0: 900, f1: 400, q: 1.5, gain: 0.5, attack: 0.01, dur: 0.12 });
  tone(ac, o, { type: 'sine', f0: 140, f1: 70, gain: 0.4, dur: 0.08 });
}

function counter(ac: AudioContext, e: GameEvent): void {
  // Contrattacco: lampo metallico e risposta di colpo pesante.
  const o = out(ac, e.x, 0.4);
  tone(ac, o, { type: 'triangle', f0: 2400, f1: 3200, gain: 0.25, dur: 0.15 });
  tone(ac, o, { type: 'sine', f0: 3600, gain: 0.12, dur: 0.3, delay: 0.02 });
  hit(ac, { ...e, knockback: Math.max(e.knockback, 300) });
}

function spawn(ac: AudioContext, e: GameEvent): void {
  // Proiettile: "zap" che scende di tono.
  const o = out(ac, e.x, 0.15);
  const p = vary(0.06);
  tone(ac, o, { type: 'sawtooth', f0: 900 * p, f1: 220, gain: 0.12, dur: 0.18 });
  tone(ac, o, { type: 'square', f0: 1800 * p, f1: 440, gain: 0.05, dur: 0.12 });
  noise(ac, o, { type: 'bandpass', f0: 3000, f1: 800, gain: 0.2, dur: 0.15 });
}

function ko(ac: AudioContext, e: GameEvent): void {
  // KO: esplosione grave, scia che sale e un lampo lontano (con eco).
  const o = out(ac, e.x, 0.6);
  noise(ac, o, { type: 'lowpass', f0: 4000, f1: 150, gain: 1, dur: 1.3 });
  tone(ac, o, { type: 'sine', f0: 110, f1: 26, gain: 1, dur: 1.1 });
  tone(ac, o, { type: 'sawtooth', f0: 200, f1: 1600, gain: 0.08, attack: 0.05, dur: 0.6 });
  noise(ac, o, { type: 'highpass', f0: 6000, gain: 0.4, dur: 0.6, delay: 0.05 });
}

function whoosh(ac: AudioContext, x: number, strength: number): void {
  // Fendente: rumore che "passa" dal grave all'acuto, più lungo per i colpi forti.
  const o = out(ac, x);
  const p = vary(0.12);
  noise(ac, o, { type: 'bandpass', f0: 500 * p, f1: (2200 + strength * 1500) * p, q: 1.6, gain: 0.18 + strength * 0.25, attack: 0.03, dur: 0.08 + strength * 0.14 });
}

function jump(ac: AudioContext, x: number, air: boolean): void {
  const o = out(ac, x);
  const p = vary(0.05);
  tone(ac, o, { type: 'sine', f0: (air ? 420 : 300) * p, f1: (air ? 900 : 650) * p, gain: 0.12, dur: 0.1 });
  noise(ac, o, { type: 'bandpass', f0: 800, f1: 2400, q: 1, gain: 0.12, attack: 0.01, dur: 0.08 });
}

function land(ac: AudioContext, x: number, heavy: boolean): void {
  const o = out(ac, x);
  tone(ac, o, { type: 'sine', f0: heavy ? 110 : 150, f1: 50, gain: heavy ? 0.45 : 0.25, dur: 0.08 });
  noise(ac, o, { type: 'lowpass', f0: 1200, gain: 0.2, dur: 0.06 });
}

function dash(ac: AudioContext, x: number): void {
  const o = out(ac, x);
  noise(ac, o, { type: 'bandpass', f0: 1500, f1: 600, q: 1.2, gain: 0.2, dur: 0.12 });
  tone(ac, o, { type: 'sine', f0: 180, f1: 90, gain: 0.15, dur: 0.06 });
}

function shieldUp(ac: AudioContext, x: number): void {
  const o = out(ac, x);
  tone(ac, o, { type: 'sine', f0: 520, f1: 780, gain: 0.08, attack: 0.02, dur: 0.12 });
}

function ledge(ac: AudioContext, x: number): void {
  const o = out(ac, x);
  noise(ac, o, { type: 'bandpass', f0: 2200, q: 2, gain: 0.3, dur: 0.04 });
  tone(ac, o, { type: 'triangle', f0: 330, f1: 220, gain: 0.15, dur: 0.06 });
}

function respawn(ac: AudioContext): void {
  // Rientro: arpeggio luminoso.
  const o = out(ac, 0, 0.3);
  [523, 659, 784, 1047].forEach((f, i) => tone(ac, o, { type: 'triangle', f0: f, gain: 0.1, dur: 0.18, delay: i * 0.06 }));
}

function charge(ac: AudioContext, x: number, amount: number): void {
  // Carica dello smash: un breve "ronzio" che sale con la carica (suonato a intervalli).
  const o = out(ac, x);
  tone(ac, o, { type: 'sawtooth', f0: 140 + amount * 6, gain: 0.035, attack: 0.01, dur: 0.07 });
}

// ---------------------------------------------------------------- ingressi

export function playEvents(events: GameEvent[]): void {
  const ac = ready();
  if (!ac) return;
  for (const e of events) {
    if (e.kind === 'hit') hit(ac, e);
    else if (e.kind === 'shield') shieldHit(ac, e);
    else if (e.kind === 'grab') grab(ac, e);
    else if (e.kind === 'counter') counter(ac, e);
    else if (e.kind === 'spawn') spawn(ac, e);
    else if (e.kind === 'ko') ko(ac, e);
  }
}

interface Seen {
  action: string;
  move: string | null;
  grounded: boolean;
  jumps: number;
  run: boolean;
}
let seen: Seen[] = [];

/** Suoni che nascono dai cambi di stato dei lottatori (da chiamare una volta per frame di simulazione). */
export function watchState(s: GameState): void {
  const ac = ready();
  s.fighters.forEach((f, i) => {
    const before = seen[i];
    const now: Seen = { action: f.action, move: f.move, grounded: f.grounded, jumps: f.jumpsLeft, run: f.runFrames > 10 };
    seen[i] = now;
    if (!ac || !before || f.hitstop > 0) return;
    const x = f.x;
    if (before.action === 'jumpsquat' && f.action === 'air') jump(ac, x, false);
    else if (!f.grounded && now.jumps < before.jumps) jump(ac, x, true);
    if (!before.grounded && f.grounded && f.action !== 'dead') land(ac, x, before.action === 'hitstun' || f.action === 'landing');
    if (now.run && !before.run) dash(ac, x);
    if (f.action === 'attack' && f.move && f.move !== before.move && f.move !== 'grab') {
      const strong = /smash|B$|Throw|throw/.test(f.move) ? 1 : /air|tilt|dash/.test(f.move) ? 0.5 : 0.25;
      whoosh(ac, x, strong);
    }
    if (f.action === 'charge' && f.t % 6 === 0) charge(ac, x, f.charge);
    if (f.action === 'shield' && before.action !== 'shield' && before.action !== 'shieldStun') shieldUp(ac, x);
    if ((f.action === 'roll' || f.action === 'spotdodge' || f.action === 'airdodge') && before.action !== f.action) whoosh(ac, x, 0.3);
    if (f.action === 'ledge' && before.action !== 'ledge') ledge(ac, x);
    if (f.action === 'respawn' && before.action !== 'respawn') respawn(ac);
  });
}

/** Da chiamare a ogni nuova partita: nessun suono "fantasma" dal confronto con la partita prima. */
export function resetAudioState(): void {
  seen = [];
}

/** Bip del conto alla rovescia: tre bip uguali, poi uno più acuto e lungo sul VIA. */
export function playCountdown(go: boolean): void {
  const ac = ready();
  if (!ac) return;
  const o = out(ac, 0, go ? 0.3 : 0);
  tone(ac, o, { type: 'square', f0: go ? 880 : 440, gain: 0.16, attack: 0.005, dur: go ? 0.5 : 0.16 });
  if (go) tone(ac, o, { type: 'square', f0: 1320, gain: 0.08, attack: 0.005, dur: 0.45 });
}
