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
    <div class="stick" id="stick"><div class="knob" id="knob"></div></div>
    <div class="pad">${BUTTONS.map((b) => `<button class="tb ${b.key}" data-k="${b.key}" aria-label="${NAMES[b.key]}">${b.label}<small>${NAMES[b.key]}</small></button>`).join('')}</div>`;

  const show = () => {
    if (active) return;
    active = true;
    document.body.classList.add('touch');
    onShow();
  };
  if (matchMedia('(pointer: coarse)').matches) show();
  window.addEventListener('touchstart', show, { passive: true });

  // Stick: 8 direzioni con zona morta.
  const stick = root.querySelector<HTMLElement>('#stick')!;
  const knob = root.querySelector<HTMLElement>('#knob')!;
  let stickId: number | null = null;
  const setDir = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2;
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
    state.left = state.right = state.up = state.down = false;
  };
  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    setDir(e);
  });
  stick.addEventListener('pointermove', (e) => e.pointerId === stickId && setDir(e));
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stick.addEventListener(ev, (e) => e.pointerId === stickId && clearDir());
  }

  for (const btn of root.querySelectorAll<HTMLElement>('.tb')) {
    const key = btn.dataset.k as ButtonKey;
    const up = () => {
      state[key] = false;
      btn.classList.remove('on');
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      state[key] = true;
      btn.classList.add('on');
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) btn.addEventListener(ev, up);
  }
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}
