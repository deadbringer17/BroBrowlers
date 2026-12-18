/**
 * Converte i modelli .glb di dist/models in glTF JSON con i dati incorporati (base64),
 * per gli hosting che non servono file .glb. Uso: VITE_MODEL_EXT=json npm run build && npx tsx scripts/glb-to-json.ts
 *
 * Toglie anche la compressione meshopt: il suo decoder è WebAssembly, che alcuni hosting
 * (come gli artifact di Claude) bloccano con la Content Security Policy. Senza decoder il
 * modello non si carica e il gioco ripiega sul manichino a capsule. La quantizzazione
 * (KHR_mesh_quantization) resta: non serve WebAssembly e tiene il file piccolo.
 */
import { readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const dir = join(process.argv[2] ?? 'dist', 'models');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

for (const name of readdirSync(dir).filter((n) => n.endsWith('.glb'))) {
  const path = join(dir, name);
  const doc = await io.read(path);
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    if (ext.extensionName === 'EXT_meshopt_compression') ext.dispose();
  }
  // un solo buffer: il JSON lo porta incorporato come data URI
  const buffers = doc.getRoot().listBuffers();
  for (const b of buffers.slice(1)) {
    for (const v of doc.getRoot().listAccessors()) if (v.getBuffer() === b) v.setBuffer(buffers[0]);
    b.dispose();
  }
  const { json, resources } = await io.writeJSON(doc);
  for (const buf of json.buffers ?? []) {
    const data = buf.uri ? resources[buf.uri] : undefined;
    if (data) buf.uri = 'data:application/octet-stream;base64,' + Buffer.from(data).toString('base64');
  }
  writeFileSync(path.replace(/\.glb$/, '.json'), JSON.stringify(json));
  unlinkSync(path);
  console.log('convertito', name);
}
