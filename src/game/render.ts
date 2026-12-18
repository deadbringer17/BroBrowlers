import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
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
  /** Piattaforma luminosa sotto chi rientra dopo un KO. */
  halo: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  flash: number;
  flashColor: number;
  /** Stato del frame prima: per la polvere di salto, atterraggio e scatto. */
  prevAction: string;
  prevGrounded: boolean;
  prevRun: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  max: number;
  grow: number;
}

/** I modelli possono essere compressi con meshopt (scripts: models:compress): il decoder è JavaScript, niente file extra. */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const RING_GEO = new THREE.RingGeometry(0.6, 1, 24);
const TMP = new THREE.Vector3();
const SPARK_GEO = new THREE.SphereGeometry(1, 6, 4);
const modelCache = new Map<string, Promise<THREE.Group | null>>();
/** Alcuni hosting non servono .glb: con VITE_MODEL_EXT=json si usano copie glTF in JSON (scripts/glb-to-json.ts). */
const MODEL_EXT = (import.meta.env.VITE_MODEL_EXT as string | undefined) ?? 'glb';
/**
 * Legge un glTF JSON con il buffer incorporato (data URI) e lo ricompone in GLB in memoria.
 * Alcuni hosting (gli artifact) vietano fetch() verso i data URI con la Content Security
 * Policy: così il GLTFLoader non deve mai scaricarli.
 */
async function fetchEmbeddedGltf(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ': ' + res.status);
  const json = (await res.json()) as { buffers?: { uri?: string; byteLength: number }[] };
  const b0 = json.buffers?.[0];
  let bin = new Uint8Array(0);
  if (b0?.uri?.startsWith('data:')) {
    const raw = atob(b0.uri.slice(b0.uri.indexOf(',') + 1));
    bin = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
    delete b0.uri;
  }
  const pad4 = (n: number): number => (n + 3) & ~3;
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = pad4(jsonBytes.length);
  const binLen = pad4(bin.length);
  const total = 12 + 8 + jsonLen + (bin.length ? 8 + binLen : 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); // 'glTF'
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true);
  dv.setUint32(16, 0x4e4f534a, true); // 'JSON'
  out.fill(0x20, 20, 20 + jsonLen);
  out.set(jsonBytes, 20);
  if (bin.length) {
    const o = 20 + jsonLen;
    dv.setUint32(o, binLen, true);
    dv.setUint32(o + 4, 0x004e4942, true); // 'BIN'
    out.set(bin, o + 8);
  }
  return out.buffer;
}

function loadModel(path: string): Promise<THREE.Group | null> {
  const url = path.replace(/\.glb$/, '.' + MODEL_EXT);
  if (!modelCache.has(url)) {
    modelCache.set(
      url,
      (MODEL_EXT === 'json' ? fetchEmbeddedGltf(url).then((buf) => loader.parseAsync(buf, '')) : loader.loadAsync(url)).then(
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
  private camera = new THREE.PerspectiveCamera(32, 1, 0.5, 800);
  private views: FighterView[] = [];
  private particles: Particle[] = [];
  private shake = 0;
  /** Colpo da KO: la camera stringe per un attimo su chi vola (come nel genere). */
  private punch = 0;
  private punchAt = new THREE.Vector3();
  private camPos = new THREE.Vector3(0, 5, 40);
  private camLook = new THREE.Vector3(0, 2.5, 0);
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
    this.scene.fog = new THREE.Fog(0xa9c6e8, 110, 420);
    this.scene.add(new THREE.HemisphereLight(0xdbe9ff, 0x5a4a3a, 1.3));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    sun.position.set(-12, 24, 18);
    sun.castShadow = true;
    const shadowSize = mobile ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    const sc = sun.shadow.camera;
    sc.left = -20;
    sc.right = 20;
    sc.top = 16;
    sc.bottom = -8;
    sc.near = 1;
    sc.far = 80;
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
      this.scene.remove(v.man.group, v.shield, v.hurt, v.hit, v.marker, v.halo);
    }
    this.views = defs.map((def) => this.makeView(def));
  }

  private makeView(def: CharacterDef): FighterView {
    const man = new Mannequin(def.rig, def.fallback);
    this.scene.add(man.group);
    void loadModel(def.model).then((g) => g && man.useModel(cloneSkinned(g)));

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
    const halo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.6, 0.18, 32),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 1.4, transparent: true, opacity: 0.85 }),
    );
    halo.visible = false;
    this.scene.add(halo);
    return { def, man, shield, hurt, hit, marker, halo, flash: 0, flashColor: 0xffffff, prevAction: 'idle', prevGrounded: true, prevRun: false };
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
        this.shake = Math.max(this.shake, 1.4);
        this.koBeam(e.x, e.y, v?.def.color ?? 0xffffff);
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
      const power = e.kind === 'hit' ? Math.min(1, e.knockback / 450) : 0.2;
      this.shake = Math.max(this.shake, 0.05 + power * 0.45);
      // Colpo che probabilmente manda KO: zoom rapido sulla vittima.
      if (e.kind === 'hit' && e.knockback >= 420) {
        this.punch = 26;
        this.punchAt.set(e.x * MM, e.y * MM, 0);
      }
      const color = e.kind === 'hit' ? (power > 0.75 ? 0xff3322 : power > 0.4 ? 0xff8a2a : 0xffd24a) : 0x9fd3ff;
      // Anello d'urto + scintille.
      this.spawn(at, new THREE.Vector3(), color, 0.3 + power * 0.3, 8 + e.hitstop, 0.14 + power * 0.1, true);
      if (power > 0.4) this.spawn(at, new THREE.Vector3(), 0xffffff, 0.2, 10, 0.25, true);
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

  /** Raggio di luce dal punto di uscita verso il centro: l'esplosione da KO. */
  private koBeam(x: number, y: number, color: number): void {
    const from = new THREE.Vector3(
      THREE.MathUtils.clamp(x, BLAST.left, BLAST.right) * MM * 0.95,
      THREE.MathUtils.clamp(y, BLAST.bottom, BLAST.top) * MM * 0.95,
      0.5,
    );
    const len = 28;
    const dir = new THREE.Vector3(-from.x, 3 - from.y, 0).normalize();
    for (const [w, c] of [[2.6, color], [1.1, 0xffffff]] as const) {
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(len, w),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      );
      beam.position.copy(from).addScaledVector(dir, len / 2);
      beam.rotation.z = Math.atan2(dir.y, dir.x);
      this.scene.add(beam);
      this.particles.push({ mesh: beam, vel: new THREE.Vector3(), life: 45, max: 45, grow: 0 });
    }
  }

  /** Polvere a terra (salto, atterraggio, scatto) e scia di fumo di chi vola via. */
  private fighterEffects(s: GameState): void {
    s.fighters.forEach((f, i) => {
      const v = this.views[i];
      if (!v) return;
      const feet = TMP.set(f.x * MM, f.y * MM + 0.05, 0.3).clone();
      const run = f.grounded && f.runFrames === 11;
      if ((v.prevAction === 'jumpsquat' && f.action === 'air') || (!v.prevGrounded && f.grounded && f.action !== 'dead')) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 5) * Math.PI;
          this.spawn(feet, new THREE.Vector3(Math.cos(a) * 0.08, Math.sin(a) * 0.015, 0), 0xe8e2d4, 0.18, 22, 0.012);
        }
      }
      if (run && !v.prevRun) for (let k = 0; k < 4; k++) this.spawn(feet, new THREE.Vector3(-f.dir * (0.04 + k * 0.02), 0.01, 0), 0xe8e2d4, 0.2, 24, 0.01);
      // Scia di lancio: puff ogni 2 frame finché la velocità di lancio è alta.
      const speed = Math.hypot(f.lx, f.ly);
      if (f.action === 'hitstun' && speed > 150 && s.frame % 2 === 0) {
        const c = speed > 330 ? 0xffd9a0 : 0xd8d8d8;
        this.spawn(TMP.set(f.x * MM, (f.y + hurtHeight(f) / 2) * MM, 0.2).clone(), new THREE.Vector3(), c, 0.22 + Math.min(0.3, speed / 1500), 26, 0.015);
      }
      v.prevAction = f.action;
      v.prevGrounded = f.grounded;
      v.prevRun = f.runFrames > 10;
    });
  }

  /** Avanza gli effetti visivi di un frame (60 Hz, come la sim). */
  tickEffects(s?: GameState): void {
    if (s) this.fighterEffects(s);
    if (this.punch > 0) this.punch--;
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
    // Durante l'hitstop chi viene colpito vibra (si sente la forza del colpo).
    const jitter = f.hitstop > 0 && f.action === 'hitstun' ? (Math.random() - 0.5) * 0.12 : 0;
    v.man.group.position.set(f.x * MM + jitter, f.y * MM, 0);
    v.halo.visible = f.action === 'respawn';
    if (v.halo.visible) {
      v.halo.position.set(f.x * MM, f.y * MM - 0.1, 0);
      v.halo.rotation.y += dt * 2;
      v.halo.material.opacity = 0.6 + Math.sin(performance.now() * 0.01) * 0.25;
    }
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
    // Come nel genere: si inquadrano tutti con margine, senza mai stringere troppo,
    // e l'inquadratura resta "agganciata" allo stage (si vede sempre dove si è rispetto ai bordi).
    let minX = MAIN.left * MM * 0.6, maxX = MAIN.right * MM * 0.6, minY = -4, maxY = 4;
    if (alive.length) {
      minX = Math.min(...alive.map((f) => f.x * MM)) - 3;
      maxX = Math.max(...alive.map((f) => f.x * MM)) + 3;
      minY = Math.min(-3, Math.min(...alive.map((f) => f.y * MM)) - 2.5);
      maxY = Math.max(...alive.map((f) => f.y * MM)) + 3.5;
    }
    minX = Math.max(minX, BLAST.left * MM * 0.75);
    maxX = Math.min(maxX, BLAST.right * MM * 0.75);
    maxY = Math.min(maxY, BLAST.top * MM * 0.8);
    minY = Math.max(minY, BLAST.bottom * MM * 0.7);
    // Centro tirato verso il centro dello stage: la camera non insegue tutto.
    const cx = ((minX + maxX) / 2) * 0.8;
    const cy = (minY + maxY) / 2 * 0.85 + 1;
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const needH = Math.max(maxY - minY, (maxX - minX) / this.camera.aspect, 7.5);
    let dist = THREE.MathUtils.clamp(needH / 2 / Math.tan(vfov / 2), 18, 75);
    let lookX = cx;
    let lookY = cy;
    if (this.punch > 0) {
      // Zoom sul colpo forte: veloce dentro, poi si rilascia.
      const p = Math.sin((this.punch / 26) * Math.PI) * 0.45;
      dist *= 1 - p;
      lookX += (this.punchAt.x - lookX) * p * 1.6;
      lookY += (this.punchAt.y + 1 - lookY) * p * 1.6;
    }
    const k = 1 - Math.pow(this.punch > 0 ? 0.0005 : 0.03, dt);
    this.camLook.lerp(TMP.set(lookX, lookY, 0), k);
    this.camPos.lerp(TMP.set(lookX * 0.92, lookY + dist * 0.1, dist), k);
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
