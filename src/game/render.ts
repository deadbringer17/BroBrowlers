import * as THREE from 'three';
import { ARENA_HALF, CROUCH_HEIGHT, DIR_ONE, HURT_RADIUS, STAND_HEIGHT } from '../sim/constants';
import { MOVES, phaseAt } from '../sim/moves';
import type { Fighter, GameState } from '../sim/state';
import { hitboxCenter, hurtHeight, type HitEvent } from '../sim/step';
import type { ScreenFrame } from './controls';

const MM = 0.001; // la sim lavora in millimetri, Three.js in metri

const COLORS = {
  body: [0xd9774f, 0x4f86d9], // P1 arancione, P2 blu
  hitFlash: 0xffffff,
  blockFlash: 0x6fb7ff,
  hurt: 0x3ddc84,
  hurtLow: 0xffd23f,
  hitActive: 0xff3b3b,
  hitStartup: 0x777777,
};

interface FighterView {
  root: THREE.Group;
  body: THREE.Mesh<THREE.CapsuleGeometry, THREE.MeshStandardMaterial>;
  nose: THREE.Mesh;
  hurt: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  hit: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  flash: number; // frame di flash rimanenti
  flashColor: number;
}

interface Spark {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  life: number;
  max: number;
}

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  private views: [FighterView, FighterView];
  private sparks: Spark[] = [];
  private shake = 0;
  /** Direzione (sul pavimento) da cui guarda la camera, mantenuta continua tra un frame e l'altro. */
  private camDir = new THREE.Vector2(0, 1);
  private camTarget = new THREE.Vector3();
  showBoxes = true;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x1b1d22);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x303038, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(3, 8, 5);
    this.scene.add(sun);

    const size = ARENA_HALF * 2 * MM;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    const grid = new THREE.GridHelper(size, size, 0x454a55, 0x353943);
    grid.position.y = 0.001;
    this.scene.add(grid);
    this.addWalls(size);

    this.views = [this.makeFighter(0), this.makeFighter(1)];
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private addWalls(size: number): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x3a3f4b, transparent: true, opacity: 0.35 });
    const h = 1.2;
    for (const [x, z, ry] of [
      [0, -size / 2, 0],
      [0, size / 2, 0],
      [-size / 2, 0, Math.PI / 2],
      [size / 2, 0, Math.PI / 2],
    ]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(size, h, 0.05), mat);
      wall.position.set(x, h / 2, z);
      wall.rotation.y = ry;
      this.scene.add(wall);
    }
  }

  private makeFighter(i: 0 | 1): FighterView {
    const root = new THREE.Group();
    const r = HURT_RADIUS * MM;
    const h = STAND_HEIGHT * MM;
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(r, h - 2 * r, 8, 16),
      new THREE.MeshStandardMaterial({ color: COLORS.body[i], roughness: 0.7 }),
    );
    root.add(body);

    // "Naso": dice da che parte guarda la capsula.
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.2),
      new THREE.MeshStandardMaterial({ color: i === 0 ? 0xff7a59 : 0x59a8ff }),
    );
    root.add(nose);

    const hurt = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 1, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: COLORS.hurt, wireframe: true, transparent: true, opacity: 0.35 }),
    );
    root.add(hurt);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: COLORS.hitActive, wireframe: true }),
    );
    hit.visible = false;
    this.scene.add(hit); // in coordinate di mondo

    this.scene.add(root);
    return { root, body, nose, hurt, hit, flash: 0, flashColor: COLORS.hitFlash };
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Chiamato a ogni frame di simulazione con gli eventi di colpo. */
  onEvents(events: HitEvent[]): void {
    for (const e of events) {
      const v = this.views[e.defender];
      v.flash = Math.max(3, e.hitstop);
      v.flashColor = e.kind === 'hit' ? COLORS.hitFlash : COLORS.blockFlash;
      this.shake = Math.max(this.shake, e.kind === 'hit' ? e.hitstop * 0.008 : e.hitstop * 0.003);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(1, 12, 8),
        new THREE.MeshBasicMaterial({
          color: e.kind === 'hit' ? 0xffe08a : 0x9fd3ff,
          transparent: true,
          opacity: 0.9,
        }),
      );
      mesh.position.set(e.x * MM, e.y * MM, e.z * MM);
      this.scene.add(mesh);
      const max = 6 + Math.floor(e.hitstop / 2);
      this.sparks.push({ mesh, life: max, max });
    }
  }

  /** Avanza gli effetti puramente visivi di un frame (60 Hz, come la sim). */
  tickEffects(): void {
    for (const v of this.views) if (v.flash > 0) v.flash--;
    this.shake *= 0.82;
    if (this.shake < 0.001) this.shake = 0;
    for (const s of this.sparks) {
      s.life--;
      const k = 1 - s.life / s.max;
      s.mesh.scale.setScalar(0.05 + k * 0.3);
      s.mesh.material.opacity = 0.9 * (1 - k);
    }
    for (const s of this.sparks.filter((x) => x.life <= 0)) {
      this.scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mesh.material.dispose();
    }
    this.sparks = this.sparks.filter((x) => x.life > 0);
  }

  /** Sinistra/destra dello schermo e verso dello "sfondo" per ogni lottatore. */
  screenFrames(s: GameState): [ScreenFrame, ScreenFrame] {
    const [a, b] = s.fighters;
    const midX = (a.x + b.x) / 2;
    const midZ = (a.z + b.z) / 2;
    // La camera guarda lungo -camDir: la destra dello schermo è (camDir.y, -camDir.x).
    const rightX = this.camDir.y;
    const rightZ = -this.camDir.x;
    return s.fighters.map((f: Fighter) => {
      const onLeft = (f.x - midX) * rightX + (f.z - midZ) * rightZ < 0;
      // Sinistra del lottatore nella sim è (fz, -fx); lo sfondo è -camDir.
      const leftDotBg = f.fz * -this.camDir.x + -f.fx * -this.camDir.y;
      return { onLeft, flipDepth: leftDotBg < 0 };
    }) as [ScreenFrame, ScreenFrame];
  }

  render(s: GameState): void {
    for (let i = 0; i < 2; i++) this.drawFighter(this.views[i], s.fighters[i]);
    this.updateCamera(s);
    this.renderer.render(this.scene, this.camera);
  }

  private drawFighter(v: FighterView, f: Fighter): void {
    const fx = f.fx / DIR_ONE;
    const fz = f.fz / DIR_ONE;
    v.root.position.set(f.x * MM, 0, f.z * MM);
    v.root.rotation.y = Math.atan2(fx, fz); // solo grafica: la sim non usa trigonometria

    const height = hurtHeight(f) * MM;
    const squash = f.state === 'ko' ? 0.25 : height / (STAND_HEIGHT * MM);
    v.body.scale.set(1, squash, 1);
    v.body.position.y = (STAND_HEIGHT * MM * squash) / 2;
    v.nose.position.set(0, height - 0.35, HURT_RADIUS * MM);

    const mat = v.body.material;
    if (v.flash > 0) mat.emissive.setHex(v.flashColor), (mat.emissiveIntensity = 0.9);
    else mat.emissive.setHex(0x000000);

    v.hurt.visible = this.showBoxes;
    v.hurt.scale.set(1, height, 1);
    v.hurt.position.y = height / 2;
    v.hurt.material.color.setHex(height < STAND_HEIGHT * MM ? COLORS.hurtLow : COLORS.hurt);

    v.hit.visible = false;
    if (this.showBoxes && f.state === 'attack' && f.moveId) {
      const m = MOVES[f.moveId];
      const phase = phaseAt(m, f.t);
      if (phase !== 'recovery') {
        const c = hitboxCenter(f, m);
        v.hit.visible = true;
        v.hit.position.set(c.x * MM, c.y * MM, c.z * MM);
        v.hit.scale.setScalar(m.radius * MM);
        v.hit.material.color.setHex(phase === 'active' && !f.hasHit ? COLORS.hitActive : COLORS.hitStartup);
      }
    }
  }

  private updateCamera(s: GameState): void {
    const [a, b] = s.fighters;
    const ax = a.x * MM, az = a.z * MM, bx = b.x * MM, bz = b.z * MM;
    const lx = bx - ax;
    const lz = bz - az;
    const dist = Math.hypot(lx, lz);
    if (dist > 1e-6) {
      // Perpendicolare alla linea tra i due, dal lato già usato (niente salti di camera).
      const n = new THREE.Vector2(-lz / dist, lx / dist);
      if (n.dot(this.camDir) < 0) n.negate();
      this.camDir.lerp(n, 0.15).normalize();
    }
    const back = Math.max(4.8, dist * 0.8 + 3.6);
    const target = new THREE.Vector3((ax + bx) / 2, CROUCH_HEIGHT * MM * 0.8, (az + bz) / 2);
    this.camTarget.lerp(target, 0.2);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    this.camera.position.set(
      this.camTarget.x + this.camDir.x * back + sx,
      1.9 + sy,
      this.camTarget.z + this.camDir.y * back,
    );
    this.camera.lookAt(this.camTarget);
  }
}
