import './style.css';
import { installAudioUnlock, playCountdown, playEvents, resetAudioState, watchState } from './game/audio';
import { ROSTER } from './game/characters';
import { installKeyboard, readControls, readPadNav, toSimInput } from './game/controls';
import { Cpu } from './game/cpu';
import { Hud } from './game/hud';
import { Menu, type MatchSetup } from './game/menu';
import { Renderer } from './game/render';
import { installTouch } from './game/touch';
import { FPS } from './sim/constants';
import { createGame, type GameState } from './sim/state';
import { step } from './sim/step';

const STEP_MS = 1000 / FPS;
const MAX_STEPS_PER_FRAME = 8;
/** Dopo l'ultimo KO si lascia vedere l'esplosione prima della schermata dei risultati. */
const RESULTS_DELAY = 90;
/** Conto alla rovescia 3, 2, 1, VIA! prima di ogni partita (frame per numero). */
const COUNT_STEP = 45;

const renderer = new Renderer(document.getElementById('app')!);
const hud = new Hud(document.getElementById('hud')!);
const menu = new Menu(document.getElementById('menu')!, startMatch);

let game: GameState = createGame();
let setup: MatchSetup | null = null;
let cpu: Cpu | null = null;
let running = false;
let paused = false;
let endTimer = 0;
let countdown = 0;
/** Tutti gli input della partita: è già un replay. */
let replay: number[][] = [];

function startMatch(s: MatchSetup): void {
  setup = s;
  game = createGame(2, [s.p1.kind, s.p2.kind]);
  cpu = s.versusCpu ? new Cpu((Date.now() & 0xffffff) | 1, s.cpuLevel) : null;
  replay = [];
  renderer.setFighters([s.p1, s.p2]);
  hud.setFighters([s.p1, s.p2], ['P1', s.versusCpu ? 'CPU' : 'P2']);
  document.body.classList.add('playing');
  running = true;
  paused = false;
  endTimer = 0;
  countdown = COUNT_STEP * 3;
  resetAudioState();
}

/** Durante il conto alla rovescia la partita è ferma: si vedono i lottatori, nessuno si muove. */
function tickCountdown(): void {
  if (countdown % COUNT_STEP === 0) {
    hud.show(String(countdown / COUNT_STEP), COUNT_STEP);
    playCountdown(false);
  }
  if (--countdown === 0) {
    hud.show('VIA!', 50);
    playCountdown(true);
  }
  renderer.tickEffects(game);
  hud.tick();
}

function quitToTitle(): void {
  running = false;
  paused = false;
  document.body.classList.remove('playing');
  attractMode(); // dietro al titolo riparte la partita dimostrativa
}

function openPause(): void {
  if (!running || endTimer > 0 || countdown > 0) return;
  paused = true;
  menu.pause({
    resume: () => (paused = false),
    restart: () => setup && startMatch(setup),
    quit: quitToTitle,
    boxes: () => (renderer.showBoxes = !renderer.showBoxes),
  });
}

installKeyboard((code) => {
  if (code === 'Escape' || code === 'KeyP') {
    if (paused && menu.visible) {
      menu.hide();
      paused = false;
    } else openPause();
  }
  if (code === 'KeyH') renderer.showBoxes = !renderer.showBoxes;
});
hud.onPause(openPause);
// Telefono: se si cambia app o arriva una chiamata la partita va in pausa da sola.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running && !paused) openPause();
});
installTouch(document.getElementById('touch')!, () => renderer.resize());
installAudioUnlock();

/** Un frame di simulazione a 60 Hz esatti, indipendente dal refresh dello schermo. */
function tick(): void {
  const p1 = toSimInput(readControls(0));
  const p2 = cpu ? cpu.next(game, 1) : toSimInput(readControls(1));
  const inputs = [p1, p2];
  replay.push(inputs);
  const events = step(game, inputs);
  renderer.onEvents(events);
  playEvents(events);
  watchState(game);
  for (const e of events) if (e.kind === 'ko') hud.show(game.fighters[e.defender].stocks > 0 ? 'K.O.!' : 'GAME!', 70);
  renderer.tickEffects(game);
  hud.tick();

  if (game.winner >= 0 && endTimer === 0) endTimer = RESULTS_DELAY;
  if (endTimer > 0 && --endTimer === 0 && setup) {
    running = false;
    const w = game.winner;
    const winnerDef = w === 0 ? setup.p1 : w === 1 ? setup.p2 : null;
    const label = w === 0 ? 'P1' : w === 1 ? (setup.versusCpu ? 'la CPU' : 'P2') : '';
    menu.results(winnerDef, label ? `Ha vinto ${label}` : '', { rematch: () => setup && startMatch(setup), quit: quitToTitle });
  }
}

/** Gamepad fuori dalla partita: Start = pausa, croce = sposta il focus, A = conferma, B = indietro. */
function padNavigation(): void {
  for (const n of readPadNav()) {
    if (n === 'start') {
      if (paused && menu.visible) {
        menu.hide();
        paused = false;
      } else openPause();
      continue;
    }
    if (!menu.visible) continue;
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('#menu button')];
    if (!buttons.length) continue;
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (n === 'up' || n === 'left') buttons[(i - 1 + buttons.length) % buttons.length].focus();
    else if (n === 'down' || n === 'right') buttons[(i + 1) % buttons.length].focus();
    else if (n === 'confirm') (buttons[i] ?? buttons[0]).click();
    else if (n === 'back') buttons.find((b) => /back|quit|resume/.test(b.dataset.go ?? ''))?.click();
  }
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
    if (running && !paused) {
      if (countdown > 0) tickCountdown();
      else tick();
    } else renderer.tickEffects(game);
  }
  if (steps === MAX_STEPS_PER_FRAME) acc = 0;
  padNavigation();
  renderer.render(game);
  hud.update(game);
  requestAnimationFrame(loop);
}

// Dietro al titolo gira già una partita tra due CPU: si vede subito il gioco.
let demoId = 0;
function attractMode(): void {
  const id = ++demoId;
  const a = new Cpu(11, 2);
  const b = new Cpu(29, 2);
  const pa = ROSTER[Math.floor(Math.random() * ROSTER.length)];
  const pb = ROSTER[Math.floor(Math.random() * ROSTER.length)];
  game = createGame(2, [pa.kind, pb.kind]);
  renderer.setFighters([pa, pb]);
  const demo = () => {
    if (running || id !== demoId) return;
    renderer.onEvents(step(game, [a.next(game, 0), b.next(game, 1)]));
    if (game.winner >= 0 && game.resetTimer === 1) game = createGame(2, [pa.kind, pb.kind]);
    setTimeout(demo, STEP_MS);
  };
  demo();
}

menu.title();
attractMode();
requestAnimationFrame(loop);

// Per il debug da console: window.bro.game, window.bro.replay
Object.assign(window, { bro: { get game() { return game; }, get replay() { return replay; }, renderer } });
