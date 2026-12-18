import * as THREE from 'three';
import { ATTACK_ANIMS, GUARD, GUARD_ROOT, STATE_POSES } from '../canon/anims';
import { sampleKeys, solvePose, type Pose, type Vec3 } from '../canon/pose';
import { SKELETON, type BoneName } from '../canon/skeleton';
import { MOVES } from '../sim/moves';
import type { Fighter } from '../sim/state';

const MM = 0.001;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Il lottatore disegnato: un pezzo rigido per osso del manichino ufficiale.
 * I pezzi arrivano dal modello Blender del personaggio (un oggetto per osso, modellato in posa di riposo
 * con l'origine sull'articolazione). Finché il modello non è caricato si vedono capsule semplici.
 * Solo grafica: legge lo stato della simulazione e sceglie la posa, non la influenza mai.
 */
export class Mannequin {
  readonly group = new THREE.Group();
  /** Ruota il personaggio verso destra/sinistra e lo fa cadere al KO. */
  private body = new THREE.Group();
  private parts = new Map<BoneName, THREE.Object3D>();
  private fallback = true;
  private materials: THREE.MeshStandardMaterial[] = [];
  private pose: Pose = { ...GUARD };
  private root: Vec3 = [...GUARD_ROOT];
  private walkPhase = 0;
  private yaw = Math.PI / 2;
  private tumble = 0;

  constructor(color: number) {
    this.group.add(this.body);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    this.materials.push(mat);
    const rest = solvePose({});
    for (const b of SKELETON) {
      const w = rest[b.name];
      const len = Math.hypot(w.end[0] - w.joint[0], w.end[1] - w.joint[1], w.end[2] - w.joint[2]) * MM;
      const r = b.radius * MM;
      const geo = b.name === 'head' ? new THREE.SphereGeometry(r * 1.15, 16, 12) : new THREE.CapsuleGeometry(r, Math.max(0.001, len - r), 6, 12);
      // Il pezzo di riserva è orientato lungo l'osso a riposo, con l'origine sull'articolazione.
      const mesh = new THREE.Mesh(geo, mat);
      const dir = new THREE.Vector3(...(b.tip as Vec3)).normalize();
      mesh.quaternion.setFromUnitVectors(UP, dir);
      mesh.position.copy(dir).multiplyScalar(b.name === 'head' ? len * 0.55 : len / 2);
      mesh.castShadow = true;
      const holder = new THREE.Group();
      holder.add(mesh);
      this.body.add(holder);
      this.parts.set(b.name, holder);
    }
  }

  /** Sostituisce le capsule con i pezzi del modello Blender (nodi con il nome delle ossa). */
  private baseEmissive = new Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>();

  useModel(model: THREE.Object3D): void {
    const found = new Map<BoneName, THREE.Object3D>();
    model.traverse((o) => {
      if (this.parts.has(o.name as BoneName) && !found.has(o.name as BoneName)) found.set(o.name as BoneName, o);
    });
    if (found.size < SKELETON.length) return; // modello incompleto: si tengono le capsule
    for (const b of SKELETON) {
      const holder = this.parts.get(b.name)!;
      holder.clear();
      const node = found.get(b.name)!;
      node.position.set(0, 0, 0);
      node.quaternion.identity();
      node.scale.set(1, 1, 1);
      node.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          // materiali propri per ogni lottatore (stesso personaggio scelto da entrambi = lampi separati)
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          m.material = mat;
          this.baseEmissive.set(mat, { color: mat.emissive.getHex(), intensity: mat.emissiveIntensity });
          this.materials.push(mat);
        }
      });
      holder.add(node);
    }
    this.fallback = false;
  }

  get usingFallback(): boolean {
    return this.fallback;
  }

  setFlash(color: number | null, intensity = 0.9): void {
    for (const m of this.materials) {
      if (color === null) {
        const base = this.baseEmissive.get(m);
        m.emissive.setHex(base?.color ?? 0x000000);
        m.emissiveIntensity = base?.intensity ?? 1;
      } else {
        m.emissive.setHex(color);
        m.emissiveIntensity = intensity;
      }
    }
  }

  setOpacity(alpha: number): void {
    for (const m of this.materials) {
      m.transparent = alpha < 1;
      m.opacity = alpha;
    }
  }

  update(f: Fighter, dt: number): void {
    this.group.visible = f.action !== 'dead';
    let target: Pose = GUARD;
    let root: Vec3 = GUARD_ROOT;
    let blend = 1 - Math.pow(0.0002, dt); // transizioni morbide tra gli stati
    const sp = STATE_POSES;

    switch (f.action) {
      case 'attack': {
        const s = sampleKeys(ATTACK_ANIMS[MOVES[f.move!].anim].keys, f.t);
        target = s.pose;
        root = s.root;
        blend = 1; // gli attacchi seguono i frame esatti
        break;
      }
      case 'crouch':
        ({ pose: target, root } = sp.crouch);
        break;
      case 'jumpsquat':
      case 'landing':
        ({ pose: target, root } = sp.jumpsquat);
        blend = Math.max(blend, 0.6);
        break;
      case 'air':
        ({ pose: target, root } = f.vy > 40 ? sp.air : { pose: GUARD, root: [0, 60, 0] as Vec3 });
        break;
      case 'helpless':
        ({ pose: target, root } = sp.helpless);
        break;
      case 'hitstun':
      case 'shieldBreak':
        ({ pose: target, root } = sp.hitstun);
        blend = Math.max(blend, 0.5);
        break;
      case 'shield':
      case 'shieldStun':
      case 'shieldDrop':
        ({ pose: target, root } = sp.shield);
        break;
      case 'roll':
      case 'spotdodge':
      case 'airdodge':
        ({ pose: target, root } = sp.dodge);
        break;
      case 'idle': {
        if (Math.abs(f.vx) > 5) {
          this.walkPhase += Math.abs(f.vx) * dt * 0.75;
          const s = Math.sin(this.walkPhase);
          target = {
            ...GUARD,
            thighL: [-18 + s * 28, 0, 0],
            shinL: [22 + Math.max(0, -s) * 40, 0, 0],
            thighR: [12 - s * 28, 0, 0],
            shinR: [14 + Math.max(0, s) * 40, 0, 0],
            upperArmL: [-45 - s * 10, 0, -10],
            upperArmR: [-35 + s * 10, 0, 10],
          };
          root = [0, GUARD_ROOT[1] - Math.abs(s) * 25, 0];
        } else {
          root = [0, GUARD_ROOT[1] + Math.sin(performance.now() * 0.004) * 10, 0];
        }
        break;
      }
    }

    for (const b of SKELETON) {
      const from = this.pose[b.name] ?? [0, 0, 0];
      const to = target[b.name] ?? [0, 0, 0];
      this.pose[b.name] = [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * blend) as Vec3;
    }
    this.root = [0, 1, 2].map((i) => this.root[i] + (root[i] - this.root[i]) * blend) as Vec3;

    // Si gira verso la direzione in cui guarda (vista laterale: +x o -x).
    const yawTarget = f.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.yaw += (yawTarget - this.yaw) * Math.min(1, dt * 18);
    this.body.rotation.y = this.yaw;
    // Lanci forti: il lottatore ruota su se stesso.
    const spinning = f.action === 'hitstun' && Math.hypot(f.lx, f.ly) > 90;
    this.tumble = spinning ? this.tumble + dt * 14 : this.tumble * Math.max(0, 1 - dt * 10);
    this.body.rotation.z = this.tumble * -f.dir;
    this.body.position.y = spinning ? 0.9 : 0;

    const solved = solvePose(this.pose, this.root);
    const m4 = new THREE.Matrix4();
    for (const b of SKELETON) {
      const w = solved[b.name];
      const part = this.parts.get(b.name)!;
      const r = w.rot;
      m4.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1);
      part.quaternion.setFromRotationMatrix(m4);
      part.position.set(w.joint[0] * MM, w.joint[1] * MM - (spinning ? 0.9 : 0), w.joint[2] * MM);
    }
  }
}
