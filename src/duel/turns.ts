import './style.css';
import './turns.css';
import { key, toWorld, type Hex } from '../arena/hex';
import { Match, ground, species, slots } from './match';
import { draw, rotate, highlight, effect, pickCell, resetCamera } from './view';
import { moves, empty, field, think, limit, aims, area, routes, resolve, same } from './tactics';

const el = (id: string) => document.getElementById(id)!;
let state: 'home' | 'plan' | 'run' | 'pause' | 'end' = 'home';
let selected = 0,
  practice = false,
  m = new Match(),
  round = 0;
let pos: Hex[] = [],
  plan = empty(),
  cpu = empty(),
  available = new Map<string, Hex[]>();
let outcome: ReturnType<typeof resolve>,
  elapsed = 0,
  hit = false,
  result = '';
let audio: AudioContext | undefined;
function tone(f: number) {
  if (!audio) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.type = 'triangle';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f / 3, t + 0.19);
  g.gain.setValueAtTime(0.13, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(t + 0.23);
}
function select(i: number) {
  selected = i;
  m = new Match(i);
  el('name').textContent = species[i].name;
  el('skill').textContent = moves[i].map((a) => a.name).join(' · ');
}
select(0);
el('next').onclick = el('prev').onclick = () => select(1 - selected);
function place(i: number, h: Hex) {
  Object.assign(m.units[i], toWorld(h, 1), { y: ground(h, 2), moving: false, attack: -1, stun: 0 });
}
function face(i: number, h: Hex) {
  const u = m.units[i],
    p = toWorld(h, 1);
  if (Math.hypot(p.x - u.x, p.z - u.z) > 0.01) {
    u.dx = p.x - u.x;
    u.dz = p.z - u.z;
  }
}
function health() {
  document.querySelectorAll('.status').forEach((bar, i) => {
    const u = m.units[i];
    bar.innerHTML =
      species[u.id].name +
      (i ? (practice ? ' · Prova' : ' · CPU') : '') +
      '<span>' +
      u.hp +
      '</span><div><b style="width:' +
      u.hp +
      '%"></b></div>';
  });
}
function next() {
  state = 'plan';
  round++;
  plan = empty();
  cpu = practice ? empty() : think(pos[1], pos[0], 1 - selected);
  available = routes(pos[0], pos[1]);
  pos.forEach((h, i) => {
    place(i, h);
    face(i, pos[1 - i]);
  });
  ui();
}
function start(training: boolean) {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    void audio.resume();
  }
  practice = training;
  m = new Match(selected);
  resetCamera();
  el('home').hidden = el('overlay').hidden = true;
  el('hud').hidden = false;
  pos = [
    { q: -2, r: 0 },
    { q: 2, r: 0 },
  ];
  round = 0;
  result = '';
  health();
  next();
}
el('start').onclick = () => start(false);
el('train').onclick = () => start(true);
const dest = () => plan.steps.at(-1) ?? pos[0];
function paint() {
  const run = state === 'run';
  for (const h of field) highlight(h, 0x072438, 0.33);
  if (run) {
    for (const h of outcome.zones[1]) highlight(h, 0xff3959, 0.8);
    for (const h of outcome.zones[0])
      highlight(h, outcome.zones[1].some((c) => same(h, c)) ? 0xf283ff : 0xffbf22, 0.85);
    return;
  }
  if (plan.move < 0) {
    for (const h of field) if (available.has(key(h))) highlight(h, 0x23edff, 0.55);
  } else {
    for (const h of aims(dest(), selected, plan.move)) highlight(h, 0xffad39, 0.53);
  }
  for (const h of plan.steps) highlight(h, 0x62fbff, 0.8);
  highlight(dest(), 0xf6ffdb, 0.91);
  for (const h of area(dest(), plan)) highlight(h, 0xff531e, 0.93);
}
function ui() {
  paint();
  m.units[0].route = plan.steps;
  const n = limit(pos[0], pos[1]);
  el('round').textContent = 'Turno ' + round + ' · Passi ' + plan.steps.length + '/' + n;
  const spec = moves[selected][plan.move];
  const hint = !spec
    ? 'Tocca una casella azzurra o scegli subito una mossa.'
    : plan.target
      ? 'Area rossa pronta. Puoi cambiare mira.'
      : 'Tocca il bersaglio in arancio. ' + ['Un esagono.', 'Centro e vicini.', 'Arco fino a tre esagoni.'][plan.move];
  el('message').textContent = (result && !spec && !plan.steps.length ? result + ' ' : '') + hint;
  const list = el('choices');
  list.innerHTML = moves[selected]
    .map(
      (s, i) =>
        `<button class="${i === plan.move ? 'selected' : ''}">${s.name}<small>${s.damage} danni · ${s.range} cas.</small></button>`,
    )
    .join('');
  Array.from(list.children).forEach((b, i) =>
    b.addEventListener('click', () => {
      if (state !== 'plan') return;
      plan.move = plan.move === i ? -1 : i;
      plan.target = null;
      ui();
    }),
  );
  const go = el('go') as HTMLButtonElement;
  go.disabled = !!spec && !plan.target;
  go.textContent = spec ? 'Conferma' : plan.steps.length ? 'Solo passi' : 'Passa turno';
  el('undo').textContent = 'Annulla';
  (el('undo') as HTMLButtonElement).disabled = !spec && !plan.steps.length;
}
el('world').onpointerdown = (e) => {
  if (state !== 'plan') return;
  const h = pickCell(e.clientX, e.clientY);
  if (!h) return;
  if (plan.move < 0) {
    const steps = available.get(key(h));
    if (!steps) {
      el('message').textContent = 'Scegli una casella azzurra oppure una mossa per attaccare.';
      return;
    }
    plan.steps = steps;
  } else {
    if (!aims(dest(), selected, plan.move).some((c) => same(c, h))) {
      el('message').textContent = 'Fuori portata. Tocca una casella arancione.';
      return;
    }
    plan.target = h;
  }
  tone(660);
  ui();
};
el('undo').onclick = () => {
  if (state !== 'plan') return;
  if (plan.move >= 0) {
    plan.move = -1;
    plan.target = null;
  } else plan.steps = [];
  ui();
};
el('go').onclick = () => {
  if (state !== 'plan' || (plan.move >= 0 && !plan.target)) return;
  outcome = resolve(pos, [plan, cpu], [selected, 1 - selected]);
  state = 'run';
  elapsed = 0;
  hit = false;
  m.units[0].route = [];
  paint();
  el('message').textContent =
    'Piani svelati · Tu in giallo, avversario in rosso. ' + (outcome.blocked ? 'Percorsi bloccati!' : '');
  el('choices').innerHTML = [plan, cpu]
    .map(
      (p, i) => `<button disabled>${i ? 'Rivale' : 'Tu'} · ${moves[m.units[i].id][p.move]?.name ?? 'Passo'}</button>`,
    )
    .join('');
  for (const id of ['go', 'undo', 'pause']) (el(id) as HTMLButtonElement).disabled = true;
  tone(400);
};
function animate(dt: number) {
  elapsed += dt;
  const { frames, damage, zones } = outcome;
  const end = frames.at(-1)!;
  const walk = Math.max(0, elapsed - 0.45) / 0.42;
  const k = Math.floor(walk);
  if (k < frames.length - 1) {
    const f = walk - k;
    m.units.forEach((u, i) => {
      const a = frames[k][i],
        b = frames[k + 1][i],
        p = toWorld(a, 1),
        q = toWorld(b, 1);
      u.x = p.x + (q.x - p.x) * f;
      u.z = p.z + (q.z - p.z) * f;
      u.y = ground(a, 2) * (1 - f) + ground(b, 2) * f + 0.12 * Math.sin(Math.PI * f);
      u.moving = !same(a, b);
      if (u.moving) face(i, b);
    });
    return;
  }
  const t = elapsed - 0.45 - (frames.length - 1) * 0.42;
  if (t < 0) return;
  [plan, cpu].forEach((p, i) => {
    const u = m.units[i];
    place(i, end[i]);
    face(i, p.target ?? end[1 - i]);
    if (p.move >= 0) {
      u.attack = p.move;
      const startup = species[u.id].moves[slots[p.move]].startup;
      u.t = Math.max(1, Math.floor(t < 0.49 ? 1 + ((startup - 1) * t) / 0.49 : startup + (t - 0.49) * 22));
    }
    if (t >= 0.61 && damage[1 - i]) {
      u.stun = 1;
      u.attack = -1;
    }
  });
  if (t >= 0.49 && !hit) {
    hit = true;
    m.units.forEach((u, i) => {
      u.hp = Math.max(0, u.hp - damage[1 - i]);
      if (damage[1 - i]) effect({ ...u, type: 'hit' });
      else if (zones[1 - i].length) {
        const h = zones[1 - i][0];
        effect({ ...toWorld(h, 1), y: ground(h, 2), type: 'cast', id: 1 - u.id });
      }
    });
    health();
    result = damage.some(Boolean)
      ? [damage[1] ? 'Tu −' + damage[1] : '', damage[0] ? 'Rivale −' + damage[0] : ''].filter(Boolean).join(' · ') + '.'
      : 'Nessun danno.';
    el('message').textContent = result;
    tone(damage.some(Boolean) ? 145 : 260);
  }
  if (t > 1.45) {
    pos = end;
    (el('pause') as HTMLButtonElement).disabled = false;
    if (m.over) overlay(true);
    else next();
  }
}
function overlay(end: boolean) {
  state = end ? 'end' : 'pause';
  el('hud').hidden = true;
  el('overlay').hidden = false;
  el('title').textContent = end ? (m.units[0].hp ? 'Vittoria!' : m.units[1].hp ? 'Sconfitta' : 'Pareggio') : 'Pausa';
  el('info').textContent = end
    ? 'Turni giocati · ' + round + ' · ' + result
    : 'Muoviti fino a 3 caselle, solo 1 se adiacenti a inizio turno. Scegli una mossa e tocca la zona da colpire. Vi muovete insieme, poi attaccate insieme. Se vi scontrate vi fermate, ma i bersagli restano fissi.';
  el('continue').textContent = end ? 'Rivincita' : 'Riprendi';
}
el('pause').onclick = () => overlay(false);
el('continue').onclick = () => {
  if (state === 'end') start(practice);
  else {
    state = 'plan';
    el('overlay').hidden = true;
    el('hud').hidden = false;
  }
};
el('exit').onclick = () => {
  state = 'home';
  el('overlay').hidden = true;
  el('home').hidden = false;
  select(selected);
};
el('cw').onclick = () => rotate(1);
el('ccw').onclick = () => rotate(-1);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (state === 'plan') overlay(false);
    else if (state === 'pause') el('continue').click();
  }
  if (state === 'plan' && ['KeyQ', 'KeyE'].includes(e.code)) rotate(e.code === 'KeyQ' ? -1 : 1);
});
let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === 'run') animate(dt);
  if (state !== 'pause' && state !== 'end') draw(m, state === 'home', dt, now / 1000, true);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
