import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shade, toWorld } from '../arena/hex';
import { cells, river, rocks, trees } from './match';

const rock = new T.DodecahedronGeometry(1, 0);
const cube = new T.BoxGeometry();
const hex = new T.CylinderGeometry(1, 1, 1, 6);
const cone = new T.ConeGeometry(1, 1, 5);
export function island(scene: T.Scene) {
  let seed = 127;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const parts: T.BufferGeometry[] = [];
  const mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true });
  function shape(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    rz = 0,
    ry = 0,
  ) {
    const p = g.index ? g.toNonIndexed() : g.clone();
    p.deleteAttribute('uv');
    p.scale(a, b, c);
    p.rotateZ(rz);
    p.rotateY(ry);
    p.translate(x, y, z);
    const rgb = new T.Color(color);
    const arr = new Float32Array(p.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) rgb.toArray(arr, i);
    p.setAttribute('color', new T.BufferAttribute(arr, 3));
    parts.push(p);
  }
  function build() {
    const m = new T.Mesh(mergeGeometries(parts), mat);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    for (const p of parts) p.dispose();
    parts.length = 0;
    return m;
  }
  function grass(x: number, y: number, z: number) {
    for (let i = -1; i <= 1; i++)
      shape(cone, i ? 0x80b930 : 0xd9ec60, x + i * 0.067, y + 0.09, z, 0.048, 0.15 + rand() * 0.21, 0.05, -i * 0.47);
    if (rand() < 0.24) shape(rock, rand() < 0.5 ? 0xffbe28 : 0xff7857, x, y + 0.31, z, 0.079, 0.075, 0.075);
  }
  for (const h of cells) {
    const { x, z } = toWorld(h, 1);
    const wet = river(h);
    const y = wet ? -0.32 : 0;
    shape(hex, 0x354158, x, y - 1.6, z, 1, 2.85 + rand() * 0.32, 1);
    shape(hex, wet ? 0x126a84 : 0x326c54, x, y - 0.25, z, 0.998, 0.33, 0.998);
    shape(
      hex,
      wet ? [0x18b9cc, 0x159dc2, 0x24cabc][shade(h)] : [0x76b95b, 0x93c861, 0x69ae62][shade(h)],
      x,
      y - 0.084,
      z,
      0.984,
      0.168,
      0.984,
    );
    if (!wet) {
      for (let i = 0; i < 3; i++) {
        const a = rand() * 6.28;
        if (rand() < 0.54) grass(x + 0.72 * Math.cos(a), 0, z + 0.72 * Math.sin(a));
        else shape(rock, 0xb1d66c, x + 0.55 * Math.cos(a), 0.002, z + 0.55 * Math.sin(a), 0.065, 0.01, 0.09);
      }
      if (Math.abs(x) > 9 || Math.abs(z) > 7) {
        shape(rock, 0x31564f, x, -0.05, z, 0.5, 0.5, 0.48);
        shape(rock, rand() > 0.5 ? 0x31866a : 0x4ea352, x + 0.25, 0.32, z, 0.55, 0.42, 0.48);
      }
    }
  }
  for (const h of [...rocks, ...trees]) {
    const { x, z } = toWorld(h, 1);
    if (trees.includes(h)) {
      shape(hex, 0x663730, x, 1.38, z, 0.38, 2.8, 0.4);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        shape(hex, 0x834139, x + 0.43 * Math.cos(a), 1.85, z - 0.43 * Math.sin(a), 0.165, 1.7, 0.16, -0.72, a);
        shape(
          rock,
          [0xef6252, 0xff8844, 0xd64638][i % 3],
          x + 0.83 * Math.cos(a),
          2.37,
          z - 0.83 * Math.sin(a),
          0.95,
          0.68,
          0.94,
        );
      }
      shape(hex, 0xffaf52, x, 2.94, z, 0.96, 0.32, 0.96);
    } else {
      shape(hex, 0x45546b, x, h.h / 2, z, 0.988, h.h, 0.988);
      shape(hex, 0x63758a, x, h.h * 0.59, z, 1, h.h * 0.49, 1);
      shape(hex, 0x30445e, x, h.h - 0.22, z, 1.015, 0.15, 1.015);
      shape(hex, 0xf5bd54, x, h.h - 0.15, z, 1.015, 0.048, 1.015);
      shape(hex, 0x96a6a4, x, h.h - 0.065, z, 1.02, 0.13, 1.02);
      shape(hex, 0x748688, x, h.h - 0.001, z, 0.81, 0.01, 0.81);
      for (let i = 0; i < 4; i++) grass(x + rand() - 0.5, h.h, z - 0.6);
    }
  }
  // Falesia e cascata
  for (let i = -2; i <= 2; i++) {
    const height = 3.1 + rand() * 2.9;
    shape(hex, 0x44567b, i * 1.6, height / 2 - 2, -9.4, 0.99, height + 4, 0.99);
    shape(hex, 0x549762, i * 1.6, height - 0.09, -9.4, 1, 0.2, 1);
  }
  for (let i = -3; i <= 3; i++) {
    shape(cube, i % 2 ? 0x65e5ff : 0x3ec7ee, i * 0.34, 1.25, -8.32 + rand() * 0.14, 0.38, 3.54, 0.34);
    shape(cube, i % 2 ? 0x65e5ff : 0x3ec7ee, i * 0.34, -3.3, 8.05 + rand() * 0.18, 0.36, 6, 0.45);
  }
  for (let i = 0; i < 36; i++)
    shape(rock, 0xb2f7ff, rand() * 2.55 - 1.28, -0.24, -7.95 + rand() * 0.53, 0.32, 0.26 * rand(), 0.28);
  build();
  // Arcipelago lontano
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4,
      r = 22 + rand() * 32,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = rand() * 8 - 5;
    shape(hex, 0x477594, x, y - 7, z, 3, 14, 3);
    shape(hex, 0x418776, x, y, z, 3, 0.6, 3);
    for (let j = 0; j < 4; j++)
      shape(cone, 0x34766b, x + rand() * 3 - 1.5, y + 1, z + rand() * 3 - 1.5, 1.1, 3 + rand() * 3, 1);
    shape(rock, 0xf3ffff, x, -6, z, 7, 2, 6);
  }
  build().castShadow = false;
  const bridge: T.Mesh[] = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < 6; i++) {
      const x = (side ? 1 : -1) * (0.105 + i * 0.21);
      shape(cube, i % 2 ? 0xce803e : 0xe49d51, x, 0.09, 0, 0.196, 0.14, 1.54);
      for (const z of [-0.56, 0.56]) shape(hex, 0x653a2a, x, 0.16, z, 0.032, 0.025, 0.032);
    }
    for (const z of [-0.73, 0.73]) {
      shape(cube, 0x86412a, side ? 0.63 : -0.63, -0.03, z, 1.26, 0.15, 0.13);
      const x = side ? 1.18 : -1.18;
      shape(hex, 0x683328, x, 0.21, z, 0.119, 0.66, 0.119);
      shape(hex, 0xf7ba4e, x, 0.46, z, 0.128, 0.077, 0.128);
    }
    bridge.push(build());
  }
  const lines = new T.InstancedMesh(
    cube,
    new T.MeshBasicMaterial({ color: 0xbdfaff, transparent: true, opacity: 0.72 }),
    105,
  );
  scene.add(lines);
  lines.frustumCulled = false;
  const m = new T.Matrix4();
  return (time: number, hp: number) => {
    bridge[0].visible = hp > 0;
    bridge[1].visible = hp > 0;
    bridge[1].rotation.z = hp === 1 ? -0.22 : 0;
    for (let i = 0; i < 105; i++) {
      const fall = i > 67,
        phase = (time * (fall ? 1.3 : 0.105) + i * 0.376) % 1;
      m.makeScale(fall ? 0.04 : 0.06 + 0.21 * phase, fall ? 0.55 : 0.01, 0.032);
      m.setPosition(
        Math.sin(i * 17) * (fall ? 1.08 : 0.69),
        fall ? 2.85 - phase * 3.1 : -0.303,
        fall ? -8.07 : phase * 15.8 - 7.9,
      );
      lines.setMatrixAt(i, m);
    }
    lines.instanceMatrix.needsUpdate = true;
  };
}
