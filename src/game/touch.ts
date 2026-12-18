import type { RawControls } from './controls';

/**
 * Controlli touch per il giocatore 1: stick a sinistra, 4 tasti a destra
 * (Attacco, Speciale, Salto, Scudo). Compaiono al primo tocco.
 */
const state: RawControls = { left: false, right: false, up: false, down: false, attack: false, special: false, jump: false, shield: false };
let active = false;

export function touchActive(): boolean {
  return active;
}

export function readTouch(): RawControls {
  return state;
}

type ButtonKey = 'attack' | 'special' | 'jump' | 'shield';
const BUTTONS: Array<{ key: ButtonKey; label: string }> = [
  { key: 'special', label: 'B' },
  { key: 'jump', label: '⤒' },
  { key: 'attack', label: 'A' },
  { key: 'shield', label: '◯' },
];
const NAMES: Record<ButtonKey, string> = { attack: 'attacco', special: 'speciale', jump: 'salto', shield: 'scudo' };

export function installTouch(root: HTMLElement, onShow: () => void): void {
  root.innerHTML = `
    <div class="stickzone" id="stickzone"><div class="stick" id="stick"><div class="knob" id="knob"></div></div></div>
    <div class="pad">${BUTTONS.map((b) => `<button class="tb ${b.key}" data-k="${b.key}" aria-label="${NAMES[b.key]}">${b.label}<small>${NAMES[b.key]}</small></button>`).join('')}</div>`;

  const show = () => {
    if (active) return;
    active = true;
    document.body.classList.add('touch');
    onShow();
  };
  if (matchMedia('(pointer: coarse)').matches) show();
  window.addEventListener('touchstart', show, { passive: true });

  // Stick "flottante": si appoggia il pollice ovunque nella metà sinistra e lo stick si centra lì.
  // (Sul telefono il pollice non trova mai il cerchio esatto senza guardare.)
  const zone = root.querySelector<HTMLElement>('#stickzone')!;
  const stick = root.querySelector<HTMLElement>('#stick')!;
  const knob = root.querySelector<HTMLElement>('#knob')!;
  let stickId: number | null = null;
  let cx = 0;
  let cy = 0;
  const setDir = (e: PointerEvent) => {
    const max = stick.offsetWidth / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    const k = len > max ? max / len : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const dead = max * 0.3;
    const t = len * 0.38; // ~22,5°: le diagonali scattano solo se l'altra componente è abbastanza grande
    state.left = len > dead && dx < -t;
    state.right = len > dead && dx > t;
    state.up = len > dead && dy < -t;
    state.down = len > dead && dy > t;
  };
  const clearDir = () => {
    stickId = null;
    knob.style.transform = '';
    stick.style.left = stick.style.top = '';
    stick.classList.remove('float');
    state.left = state.right = state.up = state.down = false;
  };
  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    e.preventDefault();
    stickId = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    const r = stick.getBoundingClientRect();
    const inside = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) <= r.width / 2;
    if (inside) {
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
    } else {
      cx = e.clientX;
      cy = e.clientY;
      const zr = zone.getBoundingClientRect();
      stick.classList.add('float');
      stick.style.left = `${cx - zr.left - r.width / 2}px`;
      stick.style.top = `${cy - zr.top - r.height / 2}px`;
    }
    setDir(e);
  });
  zone.addEventListener('pointermove', (e) => e.pointerId === stickId && setDir(e));
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    zone.addEventListener(ev, (e) => e.pointerId === stickId && clearDir());
  }

  // Tasti: ogni dito tiene premuto il tasto su cui si trova, e può scivolare su un altro
  // (es. da A al salto) senza staccarsi dallo schermo.
  const pad = root.querySelector<HTMLElement>('.pad')!;
  const fingers = new Map<number, ButtonKey | null>();
  const buttons = [...root.querySelectorAll<HTMLElement>('.tb')];
  const refresh = () => {
    const held = new Set(fingers.values());
    for (const btn of buttons) {
      const key = btn.dataset.k as ButtonKey;
      state[key] = held.has(key);
      btn.classList.toggle('on', state[key]);
    }
  };
  const keyAt = (x: number, y: number): ButtonKey | null => {
    // Tolleranza di qualche pixel attorno a ogni tasto: il pollice è largo.
    let best: ButtonKey | null = null;
    let bestD = Infinity;
    for (const btn of buttons) {
      const r = btn.getBoundingClientRect();
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        best = btn.dataset.k as ButtonKey;
      }
    }
    return bestD <= 14 ? best : null;
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, keyAt(e.clientX, e.clientY));
    refresh();
  });
  pad.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const k = keyAt(e.clientX, e.clientY);
    if (k !== fingers.get(e.pointerId)) {
      fingers.set(e.pointerId, k);
      refresh();
    }
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    pad.addEventListener(ev, (e) => {
      if (fingers.delete(e.pointerId)) refresh();
    });
  }

  // Se l'app va in secondo piano mentre un dito è giù, nessun tasto resta "incastrato".
  const releaseAll = () => {
    fingers.clear();
    refresh();
    clearDir();
  };
  document.addEventListener('visibilitychange', () => document.hidden && releaseAll());
  window.addEventListener('blur', releaseAll);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}
