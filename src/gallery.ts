/**
 * Galleria di sviluppo (solo con `npm run dev`, apri /gallery.html?f=krag): mostra un lottatore
 * in tutte le sue mosse, ciascuna al frame d'impatto, con le hitbox. Serve a controllare le animazioni.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ROSTER } from './game/characters';
import { Mannequin } from './game/mannequin';
import type { MoveSlot } from './sim/moves';
import { createFighter } from './sim/state';
import { fighterDef } from './sim/roster';
import { hitboxes } from './sim/step';

const params = new URLSearchParams(location.search);
const def = ROSTER.find((c) => c.id === params.get('f')) ?? ROSTER[0];
const extra = ['idle', 'crouch', 'shield', 'ledge', 'holding', 'air', 'hitstun', 'run'];
const moves = Object.keys(fighterDef(def.kind).moves) as MoveSlot[];
const items = [...moves, ...extra];
const cols = 7;
const W = 3.2;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a3350);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(3, 6, 8);
scene.add(sun);
const rows = Math.ceil(items.length / cols);
const cam = new THREE.OrthographicCamera(-0.5 * W, (cols - 0.5) * W, 1.2 * W * 0.85, -(rows - 0.3) * W * 0.85, 0.1, 100);
cam.position.set(0, 0, 30);
const labels = document.getElementById('labels')!;
const mans: Mannequin[] = [];

items.forEach((name, i) => {
  const x = (i % cols) * W;
  const y = -Math.floor(i / cols) * W * 0.85;
  const f = createFighter(0, def.kind);
  f.x = 0;
  f.dir = 1;
  if (moves.includes(name as MoveSlot)) {
    const m = fighterDef(def.kind).moves[name as MoveSlot];
    f.action = 'attack';
    f.move = name as MoveSlot;
    f.t = m.startup;
    for (const h of hitboxes(f, m)) {
      const c = new THREE.Mesh(new THREE.CircleGeometry(h.r / 1000, 20), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.45 }));
      c.position.set(x + h.x / 1000, y + h.y / 1000, 2);
      scene.add(c);
    }
  } else if (name === 'run') {
    f.action = 'idle';
    f.vx = fighterDef(def.kind).stats.run;
  } else f.action = name as typeof f.action;
  const man = new Mannequin(def.rig, def.fallback);
  man.group.position.set(x, y, 0);
  scene.add(man.group);
  for (let k = 0; k < 30; k++) man.update(f, 1 / 60);
  (man as unknown as { f: typeof f }).f = f;
  mans.push(man);
  const hb = new THREE.Mesh(new THREE.PlaneGeometry(fighterDef(def.kind).body.halfWidth / 500, fighterDef(def.kind).body.height / 1000), new THREE.MeshBasicMaterial({ color: 0x3ddc84, wireframe: true }));
  hb.position.set(x, y + fighterDef(def.kind).body.height / 2000, -1);
  scene.add(hb);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.9, 0.02), new THREE.MeshBasicMaterial({ color: 0x888888 }));
  ground.position.set(x, y, -1);
  scene.add(ground);
  const l = document.createElement('div');
  l.textContent = name;
  labels.appendChild(l);
  const p = new THREE.Vector3(x, y - 0.25, 0).project(cam);
  l.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
  l.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
});

new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(def.model, (g) => {
  for (const man of mans) {
    man.useModel(cloneSkinned(g.scene));
    const f = (man as unknown as { f: ReturnType<typeof createFighter> }).f;
    for (let k = 0; k < 30; k++) man.update(f, 1 / 60);
  }
  renderer.render(scene, cam);
  document.title += ' · pronto';
});
renderer.render(scene, cam);
