/**
 * Arena 3D a esagoni (prima prova della nuova direzione): una grande scacchiera esagonale sospesa,
 * vista dall'alto in diagonale. Tocca o clicca una casella e il personaggio ci cammina, aggirando
 * le colonne. Tastiera: Q W E A S D per un passo nelle sei direzioni.
 */
import * as THREE from 'three';
import { ROSTER } from '../game/characters';
import { Board } from './board';
import { add, DIRS, key, path, type Hex } from './hex';
import { Walker } from './walker';

const PILLARS: Hex[] = [
  { q: 3, r: -1 }, { q: -3, r: 1 }, { q: 1, r: 3 }, { q: -1, r: -3 },
  { q: 5, r: -5 }, { q: -5, r: 5 }, { q: 0, r: 6 }, { q: 0, r: -6 },
];
/** Camera: inclinata, né dall'alto né di lato. */
const CAM_PITCH = THREE.MathUtils.degToRad(52);
const CAM_DIST = 13;

const app = document.getElementById('app')!;
const mobile = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = skyTexture();
scene.fog = new THREE.Fog(0xbcd3ee, 30, 70);
scene.add(new THREE.HemisphereLight(0xdbe9ff, 0x5a4a3a, 1.3));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.position.set(8, 16, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 50 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const boardView = new Board(PILLARS);
scene.add(boardView.group);
addClouds();

const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
let camYaw = 0;
let camYawTarget = 0;
const camLook = new THREE.Vector3();

let player = spawn(ROSTER.findIndex((c) => c.id === 'ember'));
const rival = new Walker(ROSTER[0], { q: 0, r: -3 }, -Math.PI / 2);
scene.add(rival.group);
const occupied = (h: Hex) => key(h) === key(rival.hex);

function spawn(i: number, at: Hex = { q: 0, r: 2 }): Walker {
  const w = new Walker(ROSTER[Math.max(0, i)], at, Math.PI / 2);
  scene.add(w.group);
  return w;
}

function moveTo(target: Hex): void {
  const ok = (h: Hex) => boardView.walkable(h) && !occupied(h);
  const steps = path(player.destination, target, ok);
  boardView.showCursor(target, steps.length > 0 || key(target) === key(player.destination));
  if (steps.length) {
    player.go(steps);
    boardView.showPath(steps);
  }
}

// --- input: tocco/clic su una casella ---
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function hexUnder(ev: PointerEvent): Hex | null {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(boardView.pick)[0];
  return hit?.instanceId !== undefined ? boardView.hexAt(hit.instanceId) : null;
}
renderer.domElement.addEventListener('pointerdown', (ev) => {
  const h = hexUnder(ev);
  if (h) moveTo(h);
});
if (!mobile) {
  renderer.domElement.addEventListener('pointermove', (ev) => {
    if (!player.moving) boardView.showCursor(hexUnder(ev), true);
  });
}

// tastiera: sei direzioni relative alla camera non servono, si usano le assiali (W su, S giù)
const KEY_DIR: Record<string, number> = { KeyD: 0, KeyE: 1, KeyW: 2, KeyQ: 2, KeyA: 3, KeyZ: 4, KeyS: 5, KeyX: 5 };
addEventListener('keydown', (ev) => {
  const d = KEY_DIR[ev.code];
  if (d === undefined || ev.repeat) return;
  moveTo(add(player.destination, DIRS[d]));
});

// --- interfaccia: scelta del personaggio e rotazione della vista ---
const ui = document.getElementById('ui')!;
ui.innerHTML =
  `<div class="pick">${ROSTER.map((c, i) => `<button data-i="${i}" style="--c:#${c.color.toString(16).padStart(6, '0')}">${c.name}</button>`).join('')}</div>` +
  `<div class="rot"><button data-r="-1" aria-label="Ruota a sinistra">⟲</button><button data-r="1" aria-label="Ruota a destra">⟳</button></div>` +
  `<div class="hint">Tocca una casella per muoverti</div>`;
ui.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest('button');
  if (!b) return;
  if (b.dataset.i !== undefined) {
    scene.remove(player.group);
    player = spawn(Number(b.dataset.i), player.hex);
    boardView.showPath([]);
  } else camYawTarget += (Math.PI / 3) * Number(b.dataset.r);
});

function resize(): void {
  const w = app.clientWidth;
  const h = app.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // in verticale si allarga il campo per vedere più caselle
  camera.fov = w < h ? 55 : 40;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  player.update(dt);
  rival.update(dt);
  if (!player.moving) boardView.showPath([]);
  // la camera segue il personaggio con un po' di ritardo
  const k = Math.min(1, dt * 4);
  camLook.lerp(new THREE.Vector3(player.group.position.x * 0.7, 0.6, player.group.position.z * 0.7), k);
  camYaw += (camYawTarget - camYaw) * Math.min(1, dt * 6);
  const horiz = Math.cos(CAM_PITCH) * CAM_DIST;
  camera.position.set(camLook.x + Math.sin(camYaw) * horiz, camLook.y + Math.sin(CAM_PITCH) * CAM_DIST, camLook.z + Math.cos(camYaw) * horiz);
  camera.lookAt(camLook);
  sun.position.set(camLook.x + 8, 16, camLook.z + 6);
  sun.target.position.copy(camLook);
  sun.target.updateMatrixWorld();
  renderer.render(scene, camera);
});

function skyTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#4f86d6');
  grad.addColorStop(0.6, '#a9c8ee');
  grad.addColorStop(1, '#f3dcc0');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Nuvole basse attorno alla scacchiera sospesa. */
function addClouds(): void {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = 22 + (i % 5) * 3;
    const puff = new THREE.Mesh(geo, mat);
    puff.position.set(Math.cos(a) * r, -4 - (i % 3) * 1.5, Math.sin(a) * r);
    puff.scale.set(3 + (i % 4), 1.4 + (i % 3) * 0.5, 2.5 + (i % 3));
    scene.add(puff);
  }
}
