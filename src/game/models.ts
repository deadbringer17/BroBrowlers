/**
 * Caricamento dei modelli Blender (.glb), condiviso da combattimento, arena e galleria.
 * Alcuni hosting non servono .glb: con VITE_MODEL_EXT=json si usano copie glTF in JSON (scripts/glb-to-json.ts).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** I modelli possono essere compressi con meshopt (scripts: models:compress): il decoder è JavaScript, niente file extra. */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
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

export function loadModel(path: string): Promise<THREE.Group | null> {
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

