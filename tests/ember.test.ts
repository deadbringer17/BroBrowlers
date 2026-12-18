import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CHIBI } from '../src/canon/rigs/chibi';

it('Emberback conserva lo scheletro canonico e la fiamma segue solo la coda', async () => {
  const bytes = readFileSync('public/models/ember.glb');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  const mesh = scene.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
  const names = mesh.skeleton.bones.map(b => b.name);
  expect(names.slice().sort()).toEqual(CHIBI.bones.map(b => b.name).sort());
  const { position, skinIndex, skinWeight, color } = mesh.geometry.attributes;
  expect(color.count).toBe(position.count);
  const point = new Vector3();
  let flame = 0;
  let stray = 0;
  for (let i = 0; i < position.count; i++) {
    mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
    if (point.z > -.64) continue;
    flame++;
    for (let j = 0; j < 4; j++) {
      if (skinWeight.getComponent(i, j) > 0 && !names[skinIndex.getComponent(i, j)].startsWith('tail')) stray++;
    }
  }
  expect(flame).toBeGreaterThan(100);
  expect(stray).toBe(0);
});
