import type { GameEvent } from '../sim/step';

/**
 * Suoni d'impatto sintetizzati con Web Audio: nessun file audio, solo rumore filtrato + un "thump" grave.
 * Più lungo è l'hitstop del colpo, più il suono è grave e pieno. Provvisori: servono a giudicare il game feel.
 */
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let master: GainNode | null = null;

/** I browser accendono l'audio solo dopo un gesto dell'utente: lo sblocchiamo al primo tocco o tasto. */
export function installAudioUnlock(): void {
  const unlock = () => {
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
      if (!noise) {
        noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        master = ctx.createGain();
        master.gain.value = 0.7;
        master.connect(ctx.destination);
      }
    } catch {
      ctx = null; // niente audio: il gioco funziona lo stesso
    }
  };
  for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) window.addEventListener(ev, unlock, { passive: true });
}

export function playEvents(events: GameEvent[]): void {
  if (!ctx || !noise || !master || ctx.state !== 'running') return;
  for (const e of events) (e.kind === 'hit' || e.kind === 'counter' ? hit : e.kind === 'ko' ? ko : block)(ctx, noise, master, e);
}

function ko(ac: AudioContext, buf: AudioBuffer, out: AudioNode): void {
  // Esplosione: rumore filtrato lungo + rimbombo grave.
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3000, t);
  lp.frequency.exponentialRampToValueAtTime(200, t + 1.2);
  const g = ac.createGain();
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
  src.connect(lp).connect(g).connect(out);
  src.start(t);
  src.stop(t + 1.35);
  const k = ac.createOscillator();
  k.type = 'sine';
  k.frequency.setValueAtTime(110, t);
  k.frequency.exponentialRampToValueAtTime(28, t + 1);
  const kg = ac.createGain();
  kg.gain.setValueAtTime(0.9, t);
  kg.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
  k.connect(kg).connect(out);
  k.start(t);
  k.stop(t + 1.15);
}

function hit(ac: AudioContext, buf: AudioBuffer, out: AudioNode, e: GameEvent): void {
  const t = ac.currentTime;
  const weight = Math.min(1, e.knockback / 200); // più forte il lancio, più pieno il suono
  const dur = 0.08 + weight * 0.14;

  // Schiocco: rumore filtrato passa-banda, più grave per i colpi pesanti.
  const src = ac.createBufferSource();
  src.buffer = buf;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400 - weight * 1500;
  bp.Q.value = 0.9;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(bp).connect(g).connect(out);
  src.start(t);
  src.stop(t + dur);

  // Botta: sinusoide che scende di frequenza.
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(160 - weight * 60, t);
  osc.frequency.exponentialRampToValueAtTime(40, t + dur * 1.4);
  const og = ac.createGain();
  og.gain.setValueAtTime(0.6 + weight * 0.4, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + dur * 1.4);
  osc.connect(og).connect(out);
  osc.start(t);
  osc.stop(t + dur * 1.5);


}

function block(ac: AudioContext, buf: AudioBuffer, out: AudioNode): void {
  // Parata: click secco e acuto, corto, senza botta grave.
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3500;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  src.connect(hp).connect(g).connect(out);
  src.start(t);
  src.stop(t + 0.06);
}

/** Bip del conto alla rovescia: tre bip uguali, poi uno più acuto e lungo sul VIA. */
export function playCountdown(go: boolean): void {
  if (!ctx || !master || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = go ? 880 : 440;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (go ? 0.5 : 0.18));
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + (go ? 0.55 : 0.2));
}
