/**
 * La scacchiera esagonale disegnata: caselle a tre colori (InstancedMesh, una sola chiamata di disegno),
 * base di roccia sospesa, colonne sulle caselle bloccate e gli indicatori (cursore, percorso).
 * Solo grafica: le regole di movimento stanno in hex.ts.
 */
import * as THREE from 'three';
import { board, key, shade, toWorld, type Hex } from './hex';

export const HEX_SIZE = 1;
export const BOARD_RADIUS = 8;
const TILE_H = 0.3;
const TILE_COLORS = [0xefe6d2, 0xc9b896, 0x5e6f86];

export class Board {
  readonly group = new THREE.Group();
  readonly tiles: Hex[] = board(BOARD_RADIUS);
  private index = new Map<string, number>();
  private blocked = new Set<string>();
  readonly pick: THREE.InstancedMesh;
  private cursor: THREE.Mesh;
  private dots: THREE.InstancedMesh;

  constructor(blocked: Hex[]) {
    for (const h of blocked) this.blocked.add(key(h));
    const geo = new THREE.CylinderGeometry(HEX_SIZE * 0.95, HEX_SIZE * 0.95, TILE_H, 6);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05 });
    const mesh = new THREE.InstancedMesh(geo, mat, this.tiles.length);
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    this.tiles.forEach((h, i) => {
      const w = toWorld(h, HEX_SIZE);
      m.makeTranslation(w.x, -TILE_H / 2, w.z);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHex(TILE_COLORS[shade(h)]));
      this.index.set(key(h), i);
    });
    mesh.receiveShadow = true;
    this.pick = mesh;
    this.group.add(mesh);

    // base: un grande esagono di roccia che si stringe verso il basso
    const span = HEX_SIZE * Math.sqrt(3) * (BOARD_RADIUS + 0.75);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(span, span * 0.55, 3.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b4552, roughness: 0.95, flatShading: true }),
    );
    base.rotation.y = Math.PI / 6;
    base.position.y = -TILE_H - 1.6;
    base.receiveShadow = true;
    this.group.add(base);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(span * 1.01, span * 1.01, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: 0xd4a94a, roughness: 0.4, metalness: 0.6 }),
    );
    rim.rotation.y = Math.PI / 6;
    rim.position.y = -TILE_H - 0.05;
    this.group.add(rim);

    for (const h of blocked) this.group.add(pillar(h));

    this.cursor = new THREE.Mesh(
      new THREE.RingGeometry(HEX_SIZE * 0.72, HEX_SIZE * 0.92, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
    );
    this.cursor.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    this.cursor.visible = false;
    this.group.add(this.cursor);

    this.dots = new THREE.InstancedMesh(
      new THREE.CircleGeometry(HEX_SIZE * 0.16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd23a }),
      64,
    );
    this.dots.count = 0;
    this.group.add(this.dots);
  }

  walkable = (h: Hex): boolean => this.index.has(key(h)) && !this.blocked.has(key(h));

  hexAt(instance: number): Hex {
    return this.tiles[instance];
  }

  showCursor(h: Hex | null, ok = true): void {
    this.cursor.visible = !!h;
    if (!h) return;
    const w = toWorld(h, HEX_SIZE);
    this.cursor.position.set(w.x, 0.02, w.z);
    (this.cursor.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0xffffff : 0xff5a4a);
  }

  showPath(steps: Hex[]): void {
    const m = new THREE.Matrix4();
    const r = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    this.dots.count = Math.min(steps.length, 64);
    for (let i = 0; i < this.dots.count; i++) {
      const w = toWorld(steps[i], HEX_SIZE);
      m.makeTranslation(w.x, 0.03, w.z).multiply(r);
      this.dots.setMatrixAt(i, m);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }
}

/** Colonna di pietra con capitello d'oro: rende la casella non percorribile. */
function pillar(h: Hex): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0xd9d1c0, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4a94a, roughness: 0.35, metalness: 0.7 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.7, 10), stone);
  shaft.position.y = 0.85;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.28, 6), gold);
  cap.position.y = 1.8;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.25, 6), stone);
  foot.position.y = 0.12;
  for (const p of [shaft, cap, foot]) {
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  }
  const w = toWorld(h, HEX_SIZE);
  g.position.set(w.x, 0, w.z);
  return g;
}
