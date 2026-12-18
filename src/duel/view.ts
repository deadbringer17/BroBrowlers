import * as T from 'three';
import { Walker } from '../arena/walker';
import { ROSTER } from '../game/characters';
import { type Hex, key, toWorld } from '../arena/hex';
import { island } from './island';
import { ground, species, slots, type Burst, type Match } from './match';

const canvas = document.querySelector('canvas')!;
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene();
scene.background = new T.Color(0x9cdbef);
const fog = new T.Fog(0x92d0ea, 9, 38);
scene.fog = fog;
const camera = new T.PerspectiveCamera(39, 1, 0.08, 120);
function resize() {
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);
const sun = new T.DirectionalLight(0xffedc4, 2.25);
sun.position.set(6, 14, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 0.1, far: 45 });
sun.shadow.normalBias = 0.023;
scene.add(sun, new T.HemisphereLight(0xfffaf0, 0x9395c5, 1.72));
const updateIsland = island(scene);
const actors = species.map((s) => {
  const w = new Walker(
    ROSTER.find((c) => c.id === s.id)!,
    { q: 0, r: 0 },
  );
  scene.add(w.group);
  return w;
});
function ring(color: number) {
  const m = new T.Mesh(new T.RingGeometry(0.65, 0.72, 48), new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  scene.add(m);
  return m;
}
const warnings = [ring(0xffe128), ring(0xff4b26)];
const markers = [ring(0xffff9a), ring(0xff5151)];
const ball = new T.IcosahedronGeometry(1, 1);
function dots(n: number, color: number) {
  return Array.from({ length: n }, () => {
    const o = new T.Mesh(ball, new T.MeshBasicMaterial({ color }));
    scene.add(o);
    o.visible = false;
    return o;
  });
}
const trail = dots(32, 0xffffa2),
  shots = dots(10, 0xffffff),
  sparks = dots(90, 0xffae33);
const flies = dots(42, 0xfff498);
const particles = sparks.map((o) => ({ o, v: new T.Vector3(), life: 0 }));
let shake = 0,
  index = 0;
export function effect(e: Burst) {
  if (e.type === 'hit') shake = 0.16;
  for (let i = 0; i < 14; i++) {
    const p = particles[index++ % particles.length];
    p.o.position.set(e.x, e.y + (e.type === 'jump' ? 0 : 0.6), e.z);
    p.o.material.color.setHex(i % 3 === 0 ? 0xfff8bf : e.type === 'wood' ? 0xa45b27 : e.id ? 0x79dfff : 0xff6e1d);
    p.v.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(5);
    p.life = 0.27 + Math.random() * 0.22;
  }
}
const focus = new T.Vector3();
let distance = 12;
export let angle = 0;
export let targetAngle = 0;
export function rotate(d: number) {
  targetAngle += (d * Math.PI) / 3;
}
export function resetCamera() {
  targetAngle = angle = camera.aspect < 1 ? Math.PI / 2 : 0;
  distance = camera.aspect < 1 ? 21 : 13;
  focus.set(0, 0.6, 0);
  particles.forEach((p) => (p.life = 0));
}
export function point(x: number, y: number) {
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
}
const highlights = new Map<string, T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial>>();
const plate = new T.CylinderGeometry(0.935, 0.935, 0.035, 6);
export function highlight(h: Hex, color: number, opacity: number) {
  let tile = highlights.get(key(h));
  if (!tile) {
    tile = new T.Mesh(plate, new T.MeshBasicMaterial({ transparent: true }));
    const w = toWorld(h, 1);
    tile.position.set(w.x, ground(h, 2) + 0.04, w.z);
    tile.userData.cell = h;
    highlights.set(key(h), tile);
    scene.add(tile);
  }
  tile.material.color.setHex(color);
  tile.material.opacity = opacity;
}
export function pickCell(x: number, y: number): Hex | undefined {
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  const hit = ray.intersectObjects([...highlights.values()])[0];
  if (!hit) return;
  // Consenti il tocco sul corpo della creatura anche sopra il centro della casella.
  const actor = ray.intersectObjects(
    actors.map((a) => a.group),
    true,
  )[0];
  if (actor && actor.distance < hit.distance) {
    for (const a of actors)
      if (a.group.getObjectById(actor.object.id)) {
        const p = a.group.position;
        return [...highlights.values()].find((c) => Math.hypot(c.position.x - p.x, c.position.z - p.z) < 0.2)?.userData
          .cell;
      }
  }
  return hit.object.userData.cell;
}
export function draw(m: Match, home: boolean, dt: number, time: number, tactical = false) {
  const portrait = camera.aspect < 1;
  for (const tile of highlights.values()) tile.visible = tactical && !home;
  fog.near = home ? 7 : distance + 4;
  fog.far = fog.near + 29;
  updateIsland(time, m.bridge);
  const [a, b] = m.units;
  m.units.forEach((u, i) => {
    const actor = actors[u.id];
    actor.group.visible = !home || !i;
    markers[i].visible = !home;
    const windup = u.attack >= 0 && u.t < species[u.id].moves[slots[u.attack]].startup;
    warnings[i].visible = !home && windup;
    if (windup) {
      const f = u.t / species[u.id].moves[slots[u.attack]].startup;
      warnings[i].scale.setScalar(1.95 - f * 0.9);
      warnings[i].position.set(u.x, u.y + 0.052, u.z);
    }
    if (home) {
      actor.group.position.set(-2.2, 0, 2.77);
      actor.update(dt);
      actor.group.rotation.y = -2.52 + 0.09 * Math.sin(time);
    } else {
      actor.group.position.set(u.x, u.y, u.z);
      actor.face(u.x + u.dx, u.z + u.dz);
      actor.pose(
        dt,
        u.attack >= 0 ? slots[u.attack] : null,
        u.t,
        u.hang ? 'ledge' : u.stun ? 'hitstun' : u.air ? 'air' : 'idle',
        u.moving,
        u.vy,
      );
      markers[i].position.set(u.x, m.floor(u) + (tactical ? 0.095 : 0.027), u.z);
    }
  });
  trail.forEach((p, i) => {
    const h = a.route[i];
    p.visible = !!h && !home;
    if (h) {
      const w = toWorld(h, 1);
      p.position.set(w.x, 0.22, w.z);
      p.scale.setScalar(0.095);
    }
  });
  shots.forEach((o, i) => {
    const s = m.shots[Math.floor(i / 5)];
    o.visible = !!s && !home;
    if (s) {
      const j = i % 5;
      o.position.set(s.x - s.vx * j, s.y - s.vy * j, s.z - s.vz * j);
      o.scale.setScalar(0.32 - j * 0.054);
      o.material.color.setHex(s.owner.id ? (j ? 0x34adff : 0xdbffff) : j ? 0xff531e : 0xffee62);
    }
  });
  particles.forEach((p) => {
    p.life -= dt;
    p.o.visible = p.life > 0 && !home;
    if (p.life > 0) {
      p.v.y -= 12 * dt;
      p.o.position.addScaledVector(p.v, dt);
      p.o.scale.setScalar(p.life * 0.22);
    }
  });
  flies.forEach((p, i) => {
    p.visible = true;
    p.scale.setScalar(0.019 + 0.013 * Math.sin(i + time * 2));
    p.position.set(
      Math.sin(i * 37) * 7 + Math.sin(time + i),
      0.34 + (i % 7) * 0.38 + 0.3 * Math.cos(time + i),
      Math.cos(i * 13) * 6,
    );
  });
  if (home) {
    const d = portrait ? Math.max(4.5, 2.55 / camera.aspect) : 3.74;
    camera.position.set(-2.2 - 0.39 * d, 1.38 + Math.sin(time * 0.6) * 0.07, 2.77 + d * 0.92);
    camera.lookAt(-2.2, 0.79, 2.77);
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      portrait ? 0 : -innerWidth * 0.195,
      portrait ? innerHeight * 0.118 : 0,
      innerWidth,
      innerHeight,
    );
  } else {
    if (camera.view?.enabled) camera.clearViewOffset();
    angle += (targetAngle - angle) * Math.min(1, dt * 7);
    const sn = Math.sin(angle),
      cs = Math.cos(angle);
    const x = a.x - b.x,
      z = a.z - b.z;
    const w = Math.abs(x * cs - z * sn),
      h = Math.abs(x * sn + z * cs);
    const size = Math.max(
      9.6,
      ((w + (portrait ? 3.5 : 4.4)) * (portrait ? 1.58 : 1.83)) / camera.aspect,
      (h * 0.8 + Math.abs(a.y - b.y) + 4.8) * 2.12,
    );
    distance += (size - distance) * Math.min(1, dt * 6);
    focus.lerp(new T.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.68, (a.z + b.z) / 2), Math.min(1, dt * 9));
    shake *= Math.exp(-dt * 17);
    camera.position.set(
      focus.x + sn * distance * 0.69,
      focus.y + distance * 0.724 + shake * Math.sin(time * 200),
      focus.z + cs * distance * 0.69,
    );
    camera.lookAt(focus);
    if (tactical) {
      const panel = document.getElementById('panel')!.getBoundingClientRect();
      const side = innerWidth > innerHeight;
      const w = innerWidth - (side ? panel.width + 24 : 0);
      const top = side ? (innerHeight < 480 ? 56 : 78) : 128;
      const h = innerHeight - top - (side ? 0 : panel.height + 18);
      const d = Math.max((12.6 * innerHeight) / w, (12.8 * innerHeight) / h) / 0.71;
      camera.position.set(sn * d * 0.51, d * 0.86, cs * d * 0.51);
      camera.lookAt(0, 0, 0);
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        (innerWidth - w) / 2,
        (innerHeight - h) / 2 - top,
        innerWidth,
        innerHeight,
      );
      fog.near = d + 7;
      fog.far = d + 30;
    }
  }
  renderer.render(scene, camera);
}
