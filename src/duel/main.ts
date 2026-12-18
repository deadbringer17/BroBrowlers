import './style.css';
import { Match, costs, species, type Burst, type Command } from './match';
import { angle, draw, rotate, effect, point, resetCamera } from './view';
import { fromWorld } from '../arena/hex';
const el = (id: string) => document.getElementById(id)!;
const keys = new Set<string>();
let match = new Match(),
  selected = 0,
  practice = false;
let state: 'home' | 'play' | 'pause' | 'end' = 'home';
let audio: AudioContext | undefined;
function sound(type: Burst['type']) {
  if (!audio) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  const t = audio.currentTime;
  const freq = { hit: 135, jump: 290, wood: 98, cast: 490, grab: 210 }[type];
  osc.type = type === 'hit' ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(type === 'jump' ? 540 : freq * 0.28, t + 0.15);
  gain.gain.setValueAtTime(0.052, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(t + 0.23);
}
const moves = [
  ['Artiglio', 'Soffio', 'Carica'],
  ['Morso', 'Ululato', 'Balzo'],
];
function select(i: number) {
  selected = i;
  match = new Match(i);
  el('name').textContent = species[i].name;
  el('skill').textContent = moves[i].join(' · ');
}
select(0);
el('next').onclick = el('prev').onclick = () => select(1 - selected);
let joyX = 0,
  joyZ = 0,
  stickId = -1;
let buffered = -1,
  expires = 0;
let queued: Command = { x: 0, z: 0 };
function release() {
  buffered = -1;
  keys.clear();
  joyX = joyZ = 0;
  stickId = -1;
  queued = { x: 0, z: 0 };
  el('stick').children[0].setAttribute('style', '');
}
const codes = ['KeyJ', 'KeyK', 'KeyL', 'Space', 'KeyF'];
function action(i: number) {
  if (state !== 'play') return;
  if (i === 3) queued.jump = true;
  else if (i === 4) queued.grab = true;
  else if (match.units[0].energy >= costs[i]) {
    buffered = i;
    expires = match.frame + 10;
  } else notice('Energia insufficiente');
}
let until = 0;
function notice(msg: string) {
  el('notice').textContent = msg;
  until = performance.now() + 1900;
}
function start(training: boolean) {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    void audio.resume();
  }
  practice = training;
  state = 'play';
  release();
  resetCamera();
  match = new Match(selected);
  el('home').hidden = el('overlay').hidden = true;
  el('hud').hidden = false;
  el('actions').innerHTML = [...moves[selected], 'Salta', 'Presa']
    .map(
      (name, i) =>
        `<button aria-label="${name}"><b>${['J', 'K', 'L', '␣', 'F'][i]}</b>${name}${costs[i] ? '<em>ϟ ' + costs[i] + '</em>' : ''}</button>`,
    )
    .join('');
  Array.from(el('actions').children).forEach((btn, i) => btn.addEventListener('pointerdown', () => action(i)));
  document.querySelectorAll('.status').forEach((b, i) => {
    b.innerHTML = `${species[match.units[i].id].name} ${i ? (training ? ' · Prova' : ' · CPU') : ''}<span></span><div><b></b></div><div><b></b></div>`;
  });
  notice(training ? 'Allenamento · Avversario fermo' : 'Duello · Via!');
  hud();
}
function hud() {
  document.querySelectorAll('.status').forEach((bar, i) => {
    const u = match.units[i];
    bar.querySelector('span')!.textContent = String(u.hp);
    const bars = bar.querySelectorAll('b');
    bars[0].style.width = u.hp + '%';
    bars[1].style.width = u.energy + '%';
  });
  const a = match.units[0];
  for (let i = 0; i < 3; i++) (el('actions').children[i] as HTMLButtonElement).disabled = a.energy < costs[i];
  if (a.hang) notice('Salta per salire');
  else if (el('notice').textContent === 'Salta per salire') el('notice').textContent = '';
  if (performance.now() > until) el('notice').textContent = '';
}
function overlay(end: boolean) {
  release();
  state = end ? 'end' : 'pause';
  el('overlay').hidden = false;
  el('hud').hidden = true;
  el('title').textContent = end
    ? practice
      ? 'Prova finita'
      : match.units[0].hp
        ? 'Vittoria!'
        : match.units[1].hp
          ? 'Sconfitta'
          : 'Pareggio'
    : 'Pausa';
  el('info').textContent = end
    ? `${Math.ceil(match.frame / 60)} secondi · ${match.units[0].hp} vita rimasta`
    : 'Tocca una casella o usa il joystick. Gli attacchi mirano al rivale. Usa Presa vicino a un albero o una roccia e salta per salire. Due cariche spezzano il ponte. L’acqua rallenta.';
  el('continue').textContent = end ? 'Rivincita' : 'Riprendi';
}
el('start').onclick = () => start(false);
el('train').onclick = () => start(true);
el('pause').onclick = () => overlay(false);
el('continue').onclick = () => {
  if (state === 'end') start(practice);
  else {
    state = 'play';
    el('overlay').hidden = true;
    el('hud').hidden = false;
  }
};
el('exit').onclick = () => {
  state = 'home';
  el('home').hidden = false;
  el('overlay').hidden = true;
  select(selected);
};
el('cw').onclick = () => rotate(1);
el('ccw').onclick = () => rotate(-1);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (state === 'play') overlay(false);
    else if (state === 'pause') el('continue').click();
    return;
  }
  if (state !== 'play') return;
  if (e.code === 'Space') e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyQ' || e.code === 'KeyE') rotate(e.code === 'KeyQ' ? -1 : 1);
  const i = codes.indexOf(e.code);
  if (i >= 0) action(i);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  if (state === 'play') overlay(false);
});
el('world').onpointerdown = (e) => {
  if (state !== 'play') return;
  const p = point(e.clientX, e.clientY);
  if (!p) return;
  const target = fromWorld(p.x, p.z, 1),
    a = match.units[0],
    from = fromWorld(a.x, a.z, 1);
  if (!match.route(a, target).length && (target.q !== from.q || target.r !== from.r))
    notice('Avvicinati e usa Presa per salire');
};
const stick = el('stick');
function steer(e: PointerEvent) {
  if (stickId !== e.pointerId) return;
  const r = stick.getBoundingClientRect();
  const x = e.clientX - r.left - r.width / 2,
    z = e.clientY - r.top - r.height / 2,
    d = Math.hypot(x, z);
  joyX = d > 8 ? x / d : 0;
  joyZ = d > 8 ? z / d : 0;
  stick.children[0].setAttribute('style', `transform:translate(${joyX * 32}px,${joyZ * 32}px)`);
}
stick.onpointerdown = (e) => {
  stickId = e.pointerId;
  stick.setPointerCapture(stickId);
  steer(e);
};
stick.onpointermove = steer;
stick.onlostpointercapture = (e) => {
  if (e.pointerId === stickId) {
    stickId = -1;
    joyX = joyZ = 0;
    stick.children[0].setAttribute('style', '');
  }
};
function tick() {
  const held = (s: string) => Number(keys.has(s));
  const x = joyX + held('KeyD') - held('KeyA'),
    z = joyZ + held('KeyS') - held('KeyW');
  queued.x = x * Math.cos(angle) + z * Math.sin(angle);
  queued.z = z * Math.cos(angle) - x * Math.sin(angle);
  const a = match.units[0];
  if (buffered >= 0 && match.frame <= expires && a.attack < 0 && !a.stun && !a.cd && !a.hang) {
    queued.attack = buffered;
    buffered = -1;
  } else if (keys.has('KeyJ')) queued.attack = 0;
  match.step(queued, practice ? { x: 0, z: 0 } : undefined);
  queued = { x: 0, z: 0 };
  for (const e of match.events) {
    effect(e);
    sound(e.type);
    if (e.type === 'wood') notice(match.bridge ? 'Ponte incrinato!' : 'Ponte crollato!');
  }
  match.events.length = 0;
  if (match.over) overlay(true);
}
let last = performance.now(),
  acc = 0,
  time = 0;
function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === 'play') {
    acc += dt;
    while (acc >= 1 / 60 && state === 'play') {
      tick();
      acc -= 1 / 60;
    }
    hud();
  }
  if (state === 'play' || state === 'home') {
    time += dt;
    draw(match, state === 'home', dt, time);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
