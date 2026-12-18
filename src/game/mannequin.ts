import * as THREE from 'three';
import { sampleKeys, solvePose } from '../canon/pose';
import type { Pose, PoseRoot, Rig, StatePoseName, Vec3 } from '../canon/rig';
import { fighterDef } from '../sim/roster';
import type { Fighter } from '../sim/state';

const MM = 0.001;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Il lottatore disegnato: un pezzo rigido per osso della sua corporatura (umano, dinosauro, quadrupede).
 * I pezzi arrivano dal modello Blender del personaggio (un oggetto per osso, modellato in posa di riposo
 * con l'origine sull'articolazione). Finché il modello non è caricato si vedono capsule semplici.
 * Solo grafica: legge lo stato della simulazione e sceglie la posa, non la influenza mai.
 */
export class Mannequin {
  readonly group = new THREE.Group();
  /** Ruota il personaggio verso destra/sinistra e lo fa cadere al KO. */
  private body = new THREE.Group();
  private parts = new Map<string, THREE.Object3D>();
  private fallback = true;
  private materials: THREE.MeshStandardMaterial[] = [];
  private baseEmissive = new Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>();
  private pose: Pose;
  private root: Vec3;
  private walkPhase = 0;
  private yaw = Math.PI / 2;
  private tumble = 0;

  constructor(private rig: Rig, color: number) {
    this.group.add(this.body);
    this.pose = { ...rig.states.guard.pose };
    this.root = [...rig.states.guard.root];
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    this.materials.push(mat);
    for (const b of rig.bones) {
      const len = Math.hypot(...b.tip) * MM;
      const r = b.radius * MM;
      const geo = new THREE.CapsuleGeometry(r, Math.max(0.001, len - r), 6, 12);
      // Il pezzo di riserva è orientato lungo l'osso a riposo, con l'origine sull'articolazione.
      const mesh = new THREE.Mesh(geo, mat);
      const dir = new THREE.Vector3(...b.tip).normalize();
      mesh.quaternion.setFromUnitVectors(UP, dir);
      mesh.position.copy(dir).multiplyScalar(len / 2);
      mesh.castShadow = true;
      const holder = new THREE.Group();
      holder.add(mesh);
      this.body.add(holder);
      this.parts.set(b.name, holder);
    }
  }

  /** Sostituisce le capsule con i pezzi del modello Blender (nodi con il nome delle ossa). */
  useModel(model: THREE.Object3D): void {
    if (this.useSkin(model)) return;
    const found = new Map<string, THREE.Object3D>();
    model.traverse((o) => {
      if (this.parts.has(o.name) && !found.has(o.name)) found.set(o.name, o);
    });
    if (found.size < this.rig.bones.length) return; // modello incompleto: si tengono le capsule
    // Ogni pezzo è modellato con l'origine sul giunto a riposo: lo si porta all'origine del suo supporto.
    // Si tolgono solo la posizione del giunto: rotazione e scala restano (i modelli compressi con
    // meshopt/quantizzazione mettono lì la scala che decodifica le coordinate).
    const rest = solvePose(this.rig.bones, {});
    for (const b of this.rig.bones) {
      const holder = this.parts.get(b.name)!;
      holder.clear();
      const node = found.get(b.name)!;
      const j = rest[b.name].joint;
      node.position.set(node.position.x - j[0] * MM, node.position.y - j[1] * MM, node.position.z - j[2] * MM);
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

  /**
   * Modello con pelle unica (SkinnedMesh) e ossa chiamate come quelle della corporatura: le ossa
   * del file vengono sostituite dai supporti del manichino, così la pelle si piega ai giunti
   * senza buchi. Le matrici inverse tengono conto della posa di riposo e della quantizzazione.
   */
  private useSkin(model: THREE.Object3D): boolean {
    let skinned: THREE.SkinnedMesh | null = null;
    model.traverse((o) => {
      if (!skinned && (o as THREE.SkinnedMesh).isSkinnedMesh) skinned = o as THREE.SkinnedMesh;
    });
    const mesh = skinned as THREE.SkinnedMesh | null;
    if (!mesh) return false;
    const orig = mesh.skeleton;
    if (!orig.bones.every((b) => this.parts.has(b.name))) return false;

    model.updateMatrixWorld(true);
    const rest = solvePose(this.rig.bones, {});
    const m4 = new THREE.Matrix4();
    const bones: THREE.Bone[] = [];
    const inverses: THREE.Matrix4[] = [];
    orig.bones.forEach((ob, i) => {
      // posizione di riposo del vertice nello spazio del modello = ossoRiposo * inversa * bind
      const restSpace = ob.matrixWorld.clone().multiply(orig.boneInverses[i]).multiply(mesh.bindMatrix);
      const w = rest[ob.name];
      const r = w.rot;
      m4.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1);
      m4.setPosition(w.joint[0] * MM, w.joint[1] * MM, w.joint[2] * MM);
      inverses.push(m4.clone().invert().multiply(restSpace));
      const bone = new THREE.Bone();
      bone.name = ob.name;
      this.parts.get(ob.name)!.add(bone);
      bones.push(bone);
    });
    for (const holder of this.parts.values()) for (const c of [...holder.children]) if (!(c as THREE.Bone).isBone) holder.remove(c);
    mesh.removeFromParent();
    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
    mesh.scale.set(1, 1, 1);
    mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
    mesh.frustumCulled = false; // i limiti della geometria di riposo non seguono la posa
    mesh.castShadow = true;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    mesh.material = mat;
    this.baseEmissive.set(mat, { color: mat.emissive.getHex(), intensity: mat.emissiveIntensity });
    this.materials.push(mat);
    this.body.add(mesh);
    this.fallback = false;
    return true;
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

  private state(name: StatePoseName): PoseRoot {
    return this.rig.states[name];
  }

  update(f: Fighter, dt: number): void {
    this.group.visible = f.action !== 'dead';
    let { pose: target, root } = this.state('guard');
    let blend = 1 - Math.pow(0.0002, dt); // transizioni morbide tra gli stati
    const set = (p: PoseRoot) => ({ pose: target, root } = p);
    const moves = fighterDef(f.kind).moves;

    switch (f.action) {
      case 'attack': {
        const anim = this.rig.attacks[moves[f.move!].anim];
        set(sampleKeys(anim.keys, f.t));
        blend = 1; // gli attacchi seguono i frame esatti
        break;
      }
      case 'charge': {
        const m = moves[f.move!];
        const s = sampleKeys(this.rig.attacks[m.anim].keys, Math.max(1, m.startup - 3));
        // trema mentre carica
        const j = Math.sin(performance.now() * 0.08) * 12;
        set({ pose: s.pose, root: [s.root[0] + j, s.root[1], s.root[2]] });
        blend = Math.max(blend, 0.5);
        break;
      }
      case 'crouch':
        set(this.state('crouch'));
        break;
      case 'jumpsquat':
      case 'landing':
        set(this.state('jumpsquat'));
        blend = Math.max(blend, 0.6);
        break;
      case 'air':
        set(f.vy > 40 ? this.state('air') : this.state('fall'));
        break;
      case 'helpless':
        set(this.state('helpless'));
        break;
      case 'hitstun':
      case 'shieldBreak':
        set(this.state('hitstun'));
        blend = Math.max(blend, 0.5);
        break;
      case 'shield':
      case 'shieldStun':
      case 'shieldDrop':
        set(this.state('shield'));
        break;
      case 'roll':
      case 'spotdodge':
      case 'airdodge':
        set(this.state('dodge'));
        break;
      case 'ledge':
        set(this.state('ledge'));
        blend = Math.max(blend, 0.5);
        break;
      case 'holding':
        set(this.state('holding'));
        break;
      case 'held':
        set(this.state('held'));
        break;
      case 'idle': {
        if (Math.abs(f.vx) > 5) {
          const st = fighterDef(f.kind).stats;
          const run = Math.max(0, Math.min(1, (Math.abs(f.vx) - st.walk) / Math.max(1, st.run - st.walk)));
          this.walkPhase += Math.abs(f.vx) * dt * (0.75 - run * 0.2);
          set(this.rig.walk(this.walkPhase, run));
        } else {
          const g = this.state('guard');
          set({ pose: g.pose, root: [0, g.root[1] + Math.sin(performance.now() * 0.004) * 10, 0] });
        }
        break;
      }
    }

    for (const b of this.rig.bones) {
      const from = this.pose[b.name] ?? [0, 0, 0];
      const to = target[b.name] ?? [0, 0, 0];
      // Dopo una trottola, raccorda la posa per la via breve anche se il colpo viene interrotto.
      this.pose[b.name] = [0, 1, 2].map((i) => {
        if (blend === 1) return to[i];
        const delta = to[i] - from[i];
        return from[i] + (delta - 360 * Math.round(delta / 360)) * blend;
      }) as Vec3;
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
    const lift = spinning ? fighterDef(f.kind).body.height * MM * 0.5 : 0;
    this.body.position.y = lift;

    const solved = solvePose(this.rig.bones, this.pose, this.root);
    const m4 = new THREE.Matrix4();
    for (const b of this.rig.bones) {
      const w = solved[b.name];
      const part = this.parts.get(b.name)!;
      const r = w.rot;
      m4.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1);
      part.quaternion.setFromRotationMatrix(m4);
      part.position.set(w.joint[0] * MM, w.joint[1] * MM - lift, w.joint[2] * MM);
    }
  }
}
