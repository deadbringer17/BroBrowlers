import { IN } from '../sim/input';
import { readTouch } from './touch';

/** Comandi di un giocatore in termini di schermo. La sim è in vista laterale: corrispondono 1:1. */
export interface RawControls {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  attack: boolean;
  special: boolean;
  jump: boolean;
  shield: boolean;
}

export const EMPTY_CONTROLS: RawControls = {
  left: false, right: false, up: false, down: false, attack: false, special: false, jump: false, shield: false,
};

type KeyMap = Record<keyof RawControls, string[]>;

export const KEYMAPS: [KeyMap, KeyMap] = [
  {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    attack: ['KeyJ'], special: ['KeyK'], jump: ['Space', 'KeyI'], shield: ['KeyL', 'ShiftLeft'],
  },
  {
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    attack: ['Numpad1', 'Comma'], special: ['Numpad2', 'Period'], jump: ['Numpad0', 'Slash'], shield: ['Numpad3', 'ShiftRight'],
  },
];

const held = new Set<string>();
const ALL_GAME_KEYS = new Set(KEYMAPS.flatMap((m) => Object.values(m).flat()));

export function installKeyboard(onKey: (code: string) => void): void {
  window.addEventListener('keydown', (e) => {
    if (ALL_GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) onKey(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
}

function fromKeyboard(map: KeyMap): RawControls {
  const out = { ...EMPTY_CONTROLS };
  for (const k of Object.keys(map) as Array<keyof RawControls>) out[k] = map[k].some((c) => held.has(c));
  return out;
}

/** Mappatura standard: croce/stick, A/Y = salto, X = attacco, B = speciale, dorsali = scudo. */
function fromGamepad(gp: Gamepad | null): RawControls {
  if (!gp) return EMPTY_CONTROLS;
  const b = (i: number) => !!gp.buttons[i]?.pressed;
  const ax = gp.axes[0] ?? 0;
  const ay = gp.axes[1] ?? 0;
  return {
    left: b(14) || ax < -0.5, right: b(15) || ax > 0.5, up: b(12) || ay < -0.5, down: b(13) || ay > 0.5,
    attack: b(2), special: b(1), jump: b(0) || b(3), shield: b(4) || b(5) || b(6) || b(7),
  };
}

function merge(a: RawControls, b: RawControls): RawControls {
  const out = { ...a };
  for (const k of Object.keys(b) as Array<keyof RawControls>) out[k] = a[k] || b[k];
  return out;
}

export function readControls(player: 0 | 1): RawControls {
  const pads = (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g);
  const c = merge(fromKeyboard(KEYMAPS[player]), fromGamepad(pads[player] ?? null));
  return player === 0 ? merge(c, readTouch()) : c;
}

/** Tasti premuti in questo istante (per navigare i menu con tastiera, gamepad o touch). */
export function anyControls(): RawControls {
  return merge(readControls(0), readControls(1));
}

export function toSimInput(c: RawControls): number {
  let v = 0;
  if (c.left && !c.right) v |= IN.LEFT;
  if (c.right && !c.left) v |= IN.RIGHT;
  if (c.up && !c.down) v |= IN.UP;
  if (c.down && !c.up) v |= IN.DOWN;
  if (c.attack) v |= IN.ATTACK;
  if (c.special) v |= IN.SPECIAL;
  if (c.jump) v |= IN.JUMP;
  if (c.shield) v |= IN.SHIELD;
  return v;
}
