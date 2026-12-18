import { IN } from '../sim/input';
import { readTouch } from './touch';

/**
 * Comandi "grezzi" di un giocatore, in termini di schermo (sinistra/destra/su/giù).
 * La traduzione in avanti/indietro relativi al lottatore la fa `toSimInput`.
 */
export interface RawControls {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  p1: boolean;
  p2: boolean;
  k1: boolean;
  k2: boolean;
}

const EMPTY: RawControls = { left: false, right: false, up: false, down: false, p1: false, p2: false, k1: false, k2: false };

interface KeyMap {
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  p1: string[];
  p2: string[];
  k1: string[];
  k2: string[];
}

export const KEYMAPS: [KeyMap, KeyMap] = [
  {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    p1: ['KeyU'], p2: ['KeyI'], k1: ['KeyJ'], k2: ['KeyK'],
  },
  {
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    p1: ['Numpad4'], p2: ['Numpad5'], k1: ['Numpad1'], k2: ['Numpad2'],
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
  const any = (codes: string[]) => codes.some((c) => held.has(c));
  return {
    left: any(map.left), right: any(map.right), up: any(map.up), down: any(map.down),
    p1: any(map.p1), p2: any(map.p2), k1: any(map.k1), k2: any(map.k2),
  };
}

/** Mappatura "standard" dei gamepad: croce 12-15, X/Y/A/B = 2/3/0/1 (su Xbox; posizioni uguali su PlayStation). */
function fromGamepad(gp: Gamepad | null): RawControls {
  if (!gp) return EMPTY;
  const b = (i: number) => !!gp.buttons[i]?.pressed;
  const ax = gp.axes[0] ?? 0;
  const ay = gp.axes[1] ?? 0;
  return {
    left: b(14) || ax < -0.5, right: b(15) || ax > 0.5, up: b(12) || ay < -0.5, down: b(13) || ay > 0.5,
    p1: b(2), p2: b(3), k1: b(0), k2: b(1),
  };
}

function merge(a: RawControls, b: RawControls): RawControls {
  return {
    left: a.left || b.left, right: a.right || b.right, up: a.up || b.up, down: a.down || b.down,
    p1: a.p1 || b.p1, p2: a.p2 || b.p2, k1: a.k1 || b.k1, k2: a.k2 || b.k2,
  };
}

export function readControls(player: 0 | 1): RawControls {
  const pads = (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g);
  const c = merge(fromKeyboard(KEYMAPS[player]), fromGamepad(pads[player] ?? null));
  return player === 0 ? merge(c, readTouch()) : c;
}

/** Informazioni sulla camera che servono per tradurre lo schermo in direzioni relative. */
export interface ScreenFrame {
  /** Il lottatore sta nella metà sinistra dello schermo. */
  onLeft: boolean;
  /** "Verso lo sfondo" è alla destra del lottatore (vedi IN.FLIP_DEPTH). */
  flipDepth: boolean;
}

export function toSimInput(c: RawControls, sf: ScreenFrame): number {
  let v = 0;
  const toward = sf.onLeft ? c.right : c.left;
  const away = sf.onLeft ? c.left : c.right;
  if (toward && !away) v |= IN.FWD;
  if (away && !toward) v |= IN.BACK;
  if (c.up && !c.down) v |= IN.UP;
  if (c.down && !c.up) v |= IN.DOWN;
  if (c.p1) v |= IN.P1;
  if (c.p2) v |= IN.P2;
  if (c.k1) v |= IN.K1;
  if (c.k2) v |= IN.K2;
  if (sf.flipDepth) v |= IN.FLIP_DEPTH;
  return v;
}

/** Manichino per allenarsi da soli: il giocatore 2 fa sempre la stessa cosa. */
export type DummyMode = 'CPU' | 'umano' | 'fermo' | 'guardia alta' | 'guardia bassa';
export const DUMMY_MODES: DummyMode[] = ['CPU', 'umano', 'fermo', 'guardia alta', 'guardia bassa'];

export function dummyInput(mode: DummyMode, sf: ScreenFrame): number | null {
  const flip = sf.flipDepth ? IN.FLIP_DEPTH : 0;
  switch (mode) {
    case 'umano':
    case 'CPU':
      return null;
    case 'fermo':
      return flip;
    case 'guardia alta':
      return IN.BACK | flip;
    case 'guardia bassa':
      return IN.BACK | IN.DOWN | flip;
  }
}
