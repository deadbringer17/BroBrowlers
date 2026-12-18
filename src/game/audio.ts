import type { HitEvent } from '../sim/step';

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

export function playHits(events: HitEvent[]): void {
  if (!ctx || !noise || !master || ctx.state !== 'running') return;
  for (const e of events) (e.kind === 'hit' ? hit : block)(ctx, noise, master, e);
}

function hit(ac: AudioContext, buf: AudioBuffer, out: AudioNode, e: HitEvent): void {
  const t = ac.currentTime;
  const weight = Math.min(1, e.hitstop / 14); // 0 = jab, 1 = calcio pesante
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

  if (e.ko) {
    // KO: un colpo di riverbero grave in più.
    const k = ac.createOscillator();
    k.type = 'triangle';
    k.frequency.setValueAtTime(90, t + 0.05);
    k.frequency.exponentialRampToValueAtTime(30, t + 0.8);
    const kg = ac.createGain();
    kg.gain.setValueAtTime(0.5, t + 0.05);
    kg.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    k.connect(kg).connect(out);
    k.start(t + 0.05);
    k.stop(t + 0.85);
  }
}

function block(ac: AudioContext, buf: AudioBuffer, out: AudioNode, _e: HitEvent): void {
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
