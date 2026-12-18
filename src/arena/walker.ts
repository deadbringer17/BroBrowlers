/**
 * Un personaggio sulla scacchiera: segue un percorso casella per casella, si gira nella direzione
 * di marcia e usa le pose del manichino (camminata/corsa e guardia).
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { CharacterDef } from '../game/characters';
import { Mannequin } from '../game/mannequin';
import { loadModel } from '../game/models';
import { fighterDef } from '../sim/roster';
import { createFighter, type Fighter } from '../sim/state';
import { HEX_SIZE } from './board';
import { toWorld, type Hex } from './hex';

/** Caselle al secondo. */
const SPEED = 3.2;
const TURN = 12;

export class Walker {
  pose(dt: number, move: Fighter['move'], frame: number, action: Fighter['action'], moving: boolean, vy = 0): void {
    const diff = this.heading - this.group.rotation.y;
    this.group.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (move ? 1 : Math.min(1, dt * TURN));
    this.man.setFlash(action === 'hitstun' ? 0xff753a : null, 0.6);
    this.f.action = move ? 'attack' : action;
    this.f.move = move;
    this.f.t = frame;
    this.f.vy = Math.round(vy * 1000);
    this.f.vx = moving ? fighterDef(this.f.kind).stats.run : 0;
    this.man.update(this.f, dt);
  }

  readonly group = new THREE.Group();
  hex: Hex;
  private man: Mannequin;
  private f: Fighter;
  private queue: Hex[] = [];
  private heading: number;

  constructor(readonly def: CharacterDef, at: Hex, facing = 0) {
    this.hex = at;
    this.heading = facing;
    this.man = new Mannequin(def.rig, def.fallback);
    this.group.add(this.man.group);
    this.f = createFighter(0, def.kind);
    this.f.dir = 1;
    const w = toWorld(at, HEX_SIZE);
    this.group.position.set(w.x, 0, w.z);
    this.group.rotation.y = facing;
    void loadModel(def.model).then((g) => g && this.man.useModel(cloneSkinned(g)));
  }

  get moving(): boolean {
    return this.queue.length > 0;
  }

  /** Casella su cui finirà il movimento in corso (per calcolare il prossimo percorso). */
  get destination(): Hex {
    return this.queue.at(-1) ?? this.hex;
  }

  go(steps: Hex[]): void {
    // la casella verso cui sta già andando resta: il nuovo percorso parte da lì
    this.queue = this.queue.length ? [this.queue[0], ...steps] : steps;
  }

  /** Punta verso un punto del piano (x, z). */
  face(x: number, z: number): void {
    this.heading = Math.atan2(-(z - this.group.position.z), x - this.group.position.x);
  }

  update(dt: number): void {
    const next = this.queue[0];
    if (next) {
      const w = toWorld(next, HEX_SIZE);
      const dx = w.x - this.group.position.x;
      const dz = w.z - this.group.position.z;
      const d = Math.hypot(dx, dz);
      const stepLen = SPEED * HEX_SIZE * Math.sqrt(3) * dt;
      this.face(w.x, w.z);
      if (d <= stepLen) {
        this.group.position.set(w.x, 0, w.z);
        this.hex = next;
        this.queue.shift();
      } else {
        this.group.position.x += (dx / d) * stepLen;
        this.group.position.z += (dz / d) * stepLen;
      }
    }
    this.pose(dt, null, 0, 'idle', this.moving);
  }
}
