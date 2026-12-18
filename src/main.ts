import './style.css';
import { DUMMY_MODES, dummyInput, installKeyboard, readControls, toSimInput, type DummyMode } from './game/controls';
import { installAudioUnlock, playHits } from './game/audio';
import { Cpu } from './game/cpu';
import { Hud } from './game/hud';
import { installTouch } from './game/touch';
import { IN } from './sim/input';
import { Renderer } from './game/render';
import { FPS } from './sim/constants';
import { createGame } from './sim/state';
import { step } from './sim/step';

const STEP_MS = 1000 / FPS;
const MAX_STEPS_PER_FRAME = 8; // se il tab resta indietro non proviamo a recuperare all'infinito

let game = createGame();
const renderer = new Renderer(document.getElementById('app')!);
const hud = new Hud(document.getElementById('hud')!);

let paused = false;
let stepOnce = false;
/** Di default P2 è la CPU: si può giocare subito da soli. T (o il tasto in alto) cambia modalità. */
let dummy: DummyMode = 'CPU';
let cpu = new Cpu();
/** Tutti gli input della partita: è già un replay. */
let replay: Array<[number, number]> = [];

const actions: Record<string, () => void> = {
  hitbox: () => (renderer.showBoxes = !renderer.showBoxes),
  pause: () => (paused = !paused),
  step: () => (stepOnce = true),
  p2: () => (dummy = DUMMY_MODES[(DUMMY_MODES.indexOf(dummy) + 1) % DUMMY_MODES.length]),
  reset: () => {
    game = createGame();
    cpu = new Cpu();
    replay = [];
  },
};
const KEY_ACTIONS: Record<string, string> = { KeyH: 'hitbox', KeyP: 'pause', KeyN: 'step', KeyT: 'p2', KeyR: 'reset' };
installKeyboard((code) => actions[KEY_ACTIONS[code]]?.());
hud.onAction((name) => actions[name]?.());
installTouch(document.getElementById('touch')!, () => renderer.resize());
installAudioUnlock();

/** Un frame di simulazione a 60 Hz esatti, indipendente dal refresh dello schermo. */
function tick(): void {
  const frames = renderer.screenFrames(game);
  const p1 = toSimInput(readControls(0), frames[0]);
  const flip2 = frames[1].flipDepth ? IN.FLIP_DEPTH : 0;
  const p2 =
    dummy === 'CPU'
      ? cpu.next(game, 1) | flip2
      : (dummyInput(dummy, frames[1]) ?? toSimInput(readControls(1), frames[1]));
  const inputs: [number, number] = [p1, p2];
  replay.push(inputs);
  const events = step(game, inputs);
  renderer.onEvents(events);
  playHits(events);
  renderer.tickEffects();
  hud.onEvents(events);
}

let last = performance.now();
let acc = 0;
function loop(now: number): void {
  acc += Math.min(now - last, 250);
  last = now;
  let steps = 0;
  while (acc >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
    acc -= STEP_MS;
    steps++;
    if (!paused) tick();
    else if (stepOnce) {
      tick();
      stepOnce = false;
    }
  }
  if (steps === MAX_STEPS_PER_FRAME) acc = 0;
  renderer.render(game);
  hud.update(game, paused, dummy);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Per il debug da console: window.bro.replay, window.bro.game
Object.assign(window, { bro: { get game() { return game; }, get replay() { return replay; } } });
