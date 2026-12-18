import * as THREE from 'three';
import { ATTACK_ANIMS, GUARD, GUARD_ROOT, STATE_POSES } from '../canon/anims';
import { sampleKeys, solvePose, type Pose, type Vec3 } from '../canon/pose';
import { SKELETON, type BoneName } from '../canon/skeleton';
import type { Fighter } from '../sim/state';

const MM = 0.001;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Il manichino ufficiale disegnato con un segmento per osso.
 * Solo grafica: legge lo stato della simulazione e sceglie la posa, non la influenza mai.
 */
export class Mannequin {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  private segs = new Map<BoneName, { mesh: THREE.Mesh; len: number }>();
  private pose: Pose = { ...GUARD };
  private root: Vec3 = [...GUARD_ROOT];
  private walkPhase = 0;
  private lastX = 0;
  private lastZ = 0;
  private koTilt = 0;

  constructor(color: number) {
    this.material = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const rest = solvePose({});
    for (const b of SKELETON) {
      const w = rest[b.name];
      const len = Math.hypot(w.end[0] - w.joint[0], w.end[1] - w.joint[1], w.end[2] - w.joint[2]) * MM;
      const r = b.radius * MM;
      const geo =
        b.name === 'head' ? new THREE.SphereGeometry(r * 1.15, 16, 12) : new THREE.CapsuleGeometry(r, Math.max(0.001, len - r), 6, 12);
      const mesh = new THREE.Mesh(geo, this.material);
      this.group.add(mesh);
      this.segs.set(b.name, { mesh, len });
    }
  }

  /** Aggiorna la posa leggendo lo stato del lottatore. Chiamata a ogni frame di rendering. */
  update(f: Fighter, dt: number): void {
    const moved = Math.hypot(f.x - this.lastX, f.z - this.lastZ);
    this.lastX = f.x;
    this.lastZ = f.z;

    let target: Pose = GUARD;
    let root: Vec3 = GUARD_ROOT;
    let blend = 1 - Math.pow(0.0005, dt); // transizioni morbide tra gli stati

    switch (f.state) {
      case 'attack': {
        const s = sampleKeys(ATTACK_ANIMS[f.moveId!].keys, f.t);
        target = s.pose;
        root = s.root;
        blend = 1; // gli attacchi seguono i frame esatti: è quello che conta per leggere i frame data
        break;
      }
      case 'crouch':
        ({ pose: target, root } = STATE_POSES.crouch);
        break;
      case 'hitstun':
      case 'ko':
        ({ pose: target, root } = STATE_POSES.hitstun);
        break;
      case 'blockstun':
        ({ pose: target, root } = f.low ? STATE_POSES.crouch : STATE_POSES.blockstun);
        break;
      case 'sidestep':
        target = { ...GUARD, spine: [5, 0, -12 * f.ssSign], head: [0, 0, 8 * f.ssSign] };
        break;
      case 'idle': {
        if (moved > 5) {
          // Camminata: le gambe oscillano in proporzione alla strada fatta.
          this.walkPhase += moved * 0.012;
          const s = Math.sin(this.walkPhase);
          target = {
            ...GUARD,
            thighL: [-18 + s * 22, 0, 0],
            shinL: [22 + Math.max(0, -s) * 30, 0, 0],
            thighR: [12 - s * 22, 0, 0],
            shinR: [14 + Math.max(0, s) * 30, 0, 0],
          };
        } else {
          const breath = Math.sin(performance.now() * 0.003) * 8;
          root = [0, GUARD_ROOT[1] + breath, 0];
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

    // KO: il manichino cade all'indietro.
    const koTarget = f.state === 'ko' ? 1 : 0;
    this.koTilt += (koTarget - this.koTilt) * Math.min(1, dt * 6);
    this.group.rotation.x = -this.koTilt * (Math.PI / 2) * 0.95;
    this.group.position.y = this.koTilt * 0.12;

    const solved = solvePose(this.pose, this.root);
    const a = new THREE.Vector3();
    const e = new THREE.Vector3();
    const dir = new THREE.Vector3();
    for (const b of SKELETON) {
      const w = solved[b.name];
      const seg = this.segs.get(b.name)!;
      a.set(w.joint[0] * MM, w.joint[1] * MM, w.joint[2] * MM);
      e.set(w.end[0] * MM, w.end[1] * MM, w.end[2] * MM);
      if (b.name === 'head') {
        seg.mesh.position.copy(a).lerp(e, 0.55);
        continue;
      }
      seg.mesh.position.copy(a).lerp(e, 0.5);
      dir.subVectors(e, a);
      if (dir.lengthSq() > 1e-9) seg.mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    }
  }
}
