import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SHIELD_MAX } from '../sim/constants';
import { phaseAt } from '../sim/moves';
import { BLAST, MAIN, PLATFORMS } from '../sim/stage';
import type { Fighter, GameState } from '../sim/state';
import { halfWidthOf, hitboxes, hurtHeight, isIntangible, moveOf, type GameEvent } from '../sim/step';
import type { CharacterDef } from './characters';
import { Mannequin } from './mannequin';

const MM = 0.001; // la sim lavora in millimetri, Three.js in metri

interface FighterView {
  def: CharacterDef;
  man: Mannequin;
  shield: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  hurt: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  hit: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  marker: THREE.Mesh;
  flash: number;
  flashColor: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  max: number;
  grow: number;
}

const loader = new GLTFLoader();
const RING_GEO = new THREE.RingGeometry(0.6, 1, 24);
const TMP = new THREE.Vector3();
const SPARK_GEO = new THREE.SphereGeometry(1, 6, 4);
const modelCache = new Map<string, Promise<THREE.Group | null>>();
/** Alcuni hosting non servono .glb: con VITE_MODEL_EXT=json si usano copie glTF in JSON (scripts/glb-to-json.ts). */
const MODEL_EXT = (import.meta.env.VITE_MODEL_EXT as string | undefined) ?? 'glb';
function loadModel(path: string): Promise<THREE.Group | null> {
  const url = path.replace(/\.glb$/, '.' + MODEL_EXT);
  if (!modelCache.has(url)) {
    modelCache.set(
      url,
      loader.loadAsync(url).then(
        (g) => g.scene,
        () => null, // se il file manca il gioco resta giocabile con la grafica di riserva
      ),
    );
  }
  return modelCache.get(url)!;
}

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
  private views: FighterView[] = [];
  private particles: Particle[] = [];
  private shake = 0;
  private camPos = new THREE.Vector3(0, 3, 22);
  private camLook = new THREE.Vector3(0, 1.5, 0);
  private stageFallback = new THREE.Group();
  private lastRender = performance.now();
  showBoxes = false;
  private shots: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[] = [];

  constructor(container: HTMLElement) {
    // Sui telefoni (schermo touch) si risparmia GPU: meno pixel e ombre più leggere.
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !mobile || window.devicePixelRatio < 2, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene.background = skyTexture();
    this.scene.fog = new THREE.Fog(0xa9c6e8, 60, 220);
    this.scene.add(new THREE.HemisphereLight(0xdbe9ff, 0x5a4a3a, 1.3));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    sun.position.set(-8, 16, 12);
    sun.castShadow = true;
    const shadowSize = mobile ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    const sc = sun.shadow.camera;
    sc.left = -12;
    sc.right = 12;
    sc.top = 10;
    sc.bottom = -6;
    sc.near = 1;
    sc.far = 60;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 0.8);
    rim.position.set(6, 5, -10);
    this.scene.add(rim);

    this.buildFallbackStage();
    void loadModel('models/stage.glb').then((g) => {
      if (!g) return;
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.receiveShadow = true;
          m.castShadow = !/^bg_|^sky_|^cloud/i.test(m.name);
        }
      });
      this.scene.add(g);
      this.stageFallback.visible = false;
    });

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** Piattaforme semplici, visibili finché il modello Blender dello stage non è caricato. */
  private buildFallbackStage(): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x6b7d5a });
    const w = (MAIN.right - MAIN.left) * MM;
    const h = (MAIN.top - MAIN.bottom) * MM;
    const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), mat);
    main.position.set(0, -h / 2, 0);
    main.receiveShadow = true;
    this.stageFallback.add(main);
    for (const p of PLATFORMS) {
      const m = new THREE.Mesh(new THREE.BoxGeometry((p.right - p.left) * MM, 0.15, 2), mat);
      m.position.set(((p.left + p.right) / 2) * MM, p.y * MM - 0.075, 0);
      m.receiveShadow = true;
      this.stageFallback.add(m);
    }
    this.scene.add(this.stageFallback);
  }

  /** Prepara i lottatori della partita (si chiama a ogni nuova partita). */
  setFighters(defs: CharacterDef[]): void {
    for (const v of this.views) {
      this.scene.remove(v.man.group, v.shield, v.hurt, v.hit, v.marker);
    }
    this.views = defs.map((def) => this.makeView(def));
  }

  private makeView(def: CharacterDef): FighterView {
    const man = new Mannequin(def.rig, def.fallback);
    this.scene.add(man.group);
    void loadModel(def.model).then((g) => g && man.useModel(g.clone(true)));

    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.6, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    shield.visible = false;
    this.scene.add(shield);

    const hurt = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0.25, depthWrite: false }));
    hurt.visible = false;
    this.scene.add(hurt);
    const hit = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.55, depthWrite: false }));
    hit.visible = false;
    this.scene.add(hit);

    // Freccia colorata sopra la testa: si capisce subito chi è chi.
    const marker = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 3), new THREE.MeshBasicMaterial({ color: def.color }));
    marker.rotation.x = Math.PI;
    this.scene.add(marker);
    return { def, man, shield, hurt, hit, marker, flash: 0, flashColor: 0xffffff };
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Chiamato a ogni frame di simulazione con gli eventi. */
  onEvents(events: GameEvent[]): void {
    for (const e of events) {
      const at = new THREE.Vector3(e.x * MM, e.y * MM, 0.3);
      if (e.kind === 'ko') {
        const v = this.views[e.defender];
        this.shake = Math.max(this.shake, 0.6);
        // Colonna di luce che parte dal punto di uscita verso il centro dell'arena.
        const clamped = new THREE.Vector3(
          THREE.MathUtils.clamp(e.x, BLAST.left, BLAST.right) * MM * 0.92,
          THREE.MathUtils.clamp(e.y, BLAST.bottom, BLAST.top) * MM * 0.92,
          0.5,
        );
        for (let i = 0; i < 40; i++) {
          const dir = new THREE.Vector3(-clamped.x, -clamped.y, 0).normalize().multiplyScalar(0.35 + Math.random() * 0.5);
          dir.x += (Math.random() - 0.5) * 0.25;
          dir.y += (Math.random() - 0.5) * 0.25;
          this.spawn(clamped, dir, v?.def.color ?? 0xffffff, 0.35, 40, 0.02);
        }
        continue;
      }
      const v = this.views[e.defender];
      if (!v) continue;
      v.flash = Math.max(4, e.hitstop);
      v.flashColor = e.kind === 'hit' ? 0xffffff : 0x9fd3ff;
      const power = e.kind === 'hit' ? Math.min(1, e.knockback / 220) : 0.2;
      this.shake = Math.max(this.shake, 0.04 + power * 0.25);
      const color = e.kind === 'hit' ? (power > 0.6 ? 0xff5533 : 0xffd24a) : 0x9fd3ff;
      // Anello d'urto + scintille.
      this.spawn(at, new THREE.Vector3(), color, 0.25, 8 + e.hitstop, 0.12, true);
      const n = e.kind === 'hit' ? 8 + Math.round(power * 14) : 5;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.06 + Math.random() * 0.12 * (1 + power);
        this.spawn(at, new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp, 0), color, 0.06, 14 + Math.random() * 10, -0.002);
      }
    }
  }

  private spawn(pos: THREE.Vector3, vel: THREE.Vector3, color: number, size: number, life: number, grow: number, ring = false): void {
    const geo = ring ? RING_GEO : SPARK_GEO; // geometrie condivise: niente allocazioni per ogni scintilla
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide }));
    mesh.position.copy(pos);
    mesh.scale.setScalar(size);
    this.scene.add(mesh);
    this.particles.push({ mesh, vel, life, max: life, grow });
  }

  /** Avanza gli effetti visivi di un frame (60 Hz, come la sim). */
  tickEffects(): void {
    for (const v of this.views) if (v.flash > 0) v.flash--;
    this.shake *= 0.85;
    if (this.shake < 0.002) this.shake = 0;
    for (const p of this.particles) {
      p.life--;
      p.mesh.position.add(p.vel);
      p.vel.multiplyScalar(0.93);
      p.mesh.scale.addScalar(p.grow);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.max);
    }
    let n = 0;
    for (const p of this.particles) {
      if (p.life > 0) this.particles[n++] = p;
      else {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose(); // la geometria è condivisa: resta
      }
    }
    this.particles.length = n;
  }

  render(s: GameState): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastRender) / 1000);
    this.lastRender = now;
    s.fighters.forEach((f, i) => this.views[i] && this.drawFighter(this.views[i], f, dt));
    this.drawProjectiles(s);
    this.updateCamera(s, dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Proiettili: sfere luminose del colore di chi le ha lanciate, che pulsano. */
  private drawProjectiles(s: GameState): void {
    while (this.shots.length < s.projectiles.length) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(1, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissiveIntensity: 2.2, transparent: true, opacity: 0.75, depthWrite: false }),
      );
      this.scene.add(m);
      this.shots.push(m);
    }
    this.shots.forEach((m, i) => {
      const p = s.projectiles[i];
      m.visible = !!p;
      if (!p) return;
      const c = this.views[p.owner]?.def.color ?? 0xffffff;
      m.material.color.setHex(c);
      m.material.emissive.setHex(c);
      m.position.set(p.x * MM, p.y * MM, 0.2);
      m.scale.setScalar(p.r * MM * (0.85 + Math.sin(performance.now() * 0.03 + i) * 0.12));
      m.material.opacity = Math.min(0.8, p.life / 10);
    });
  }

  private drawFighter(v: FighterView, f: Fighter, dt: number): void {
    v.man.group.position.set(f.x * MM, f.y * MM, 0);
    v.man.update(f, dt);
    v.man.setFlash(v.flash > 0 ? v.flashColor : null);
    const blink = isIntangible(f) && f.action !== 'dead' && Math.floor(performance.now() / 60) % 2 === 0;
    v.man.setOpacity(blink ? 0.45 : 1);

    v.marker.visible = f.action !== 'dead';
    v.marker.position.set(f.x * MM, f.y * MM + hurtHeight(f) * MM + 0.45 + Math.sin(performance.now() * 0.005) * 0.05, 0);

    const shielding = f.action === 'shield' || f.action === 'shieldStun';
    v.shield.visible = shielding;
    if (shielding) {
      const size = Math.max(hurtHeight(f), halfWidthOf(f) * 2) * MM * 0.6;
      const k = (0.45 + 0.65 * (f.shield / SHIELD_MAX)) * size;
      v.shield.scale.setScalar(k);
      v.shield.position.set(f.x * MM, f.y * MM + hurtHeight(f) * MM * 0.47, 0);
    }

    v.hurt.visible = this.showBoxes && f.action !== 'dead';
    if (v.hurt.visible) {
      const h = hurtHeight(f) * MM;
      v.hurt.scale.set(halfWidthOf(f) * 2 * MM, h, 1);
      v.hurt.position.set(f.x * MM, f.y * MM + h / 2, 0.9);
      v.hurt.material.color.setHex(isIntangible(f) ? 0x5ab0ff : 0x3ddc84);
    }
    v.hit.visible = false;
    if (this.showBoxes && f.action === 'attack' && f.move) {
      const m = moveOf(f)!;
      const phase = phaseAt(m, f.t);
      const c = hitboxes(f, m)[0];
      if (phase !== 'recovery' && c) {
        v.hit.visible = true;
        v.hit.position.set(c.x * MM, c.y * MM, 1);
        v.hit.scale.setScalar(c.r * MM);
        v.hit.material.color.setHex(phase === 'active' ? 0xff3b3b : 0x888888);
      }
    }
  }

  /** Inquadra tutti i lottatori in gioco, con un minimo di zoom e senza uscire troppo dall'arena. */
  private updateCamera(s: GameState, dt: number): void {
    const alive = s.fighters.filter((f) => f.action !== 'dead');
    let minX = -3, maxX = 3, minY = 0, maxY = 2.5;
    if (alive.length) {
      minX = Math.min(...alive.map((f) => f.x * MM)) - 1.6;
      maxX = Math.max(...alive.map((f) => f.x * MM)) + 1.6;
      minY = Math.min(0, Math.min(...alive.map((f) => f.y * MM)) - 1);
      maxY = Math.max(...alive.map((f) => f.y * MM)) + 2.6;
    }
    // Non si guarda troppo oltre le zone di esplosione.
    minX = Math.max(minX, BLAST.left * MM * 0.8);
    maxX = Math.min(maxX, BLAST.right * MM * 0.8);
    maxY = Math.min(maxY, BLAST.top * MM * 0.8);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const needH = Math.max(maxY - minY, (maxX - minX) / this.camera.aspect, 5.5);
    const dist = THREE.MathUtils.clamp(needH / 2 / Math.tan(vfov / 2), 11, 42);
    const k = 1 - Math.pow(0.02, dt);
    this.camLook.lerp(TMP.set(cx, cy, 0), k);
    this.camPos.lerp(TMP.set(cx * 0.9, cy + dist * 0.12, dist), k);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook.x + sx * 0.5, this.camLook.y + sy * 0.5, this.camLook.z);
  }
}

/** Cielo a gradiente disegnato su una texture (niente immagini esterne). */
function skyTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3a6fc4');
  grad.addColorStop(0.55, '#8fb9ea');
  grad.addColorStop(1, '#f6d7b0');
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
