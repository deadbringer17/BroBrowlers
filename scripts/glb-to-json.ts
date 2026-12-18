/**
 * Converte i modelli .glb di dist/models in glTF JSON con i dati incorporati (base64),
 * per gli hosting che non servono file .glb. Uso: VITE_MODEL_EXT=json npm run build && npx tsx scripts/glb-to-json.ts
 */
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.argv[2] ?? 'dist', 'models');
for (const name of readdirSync(dir).filter((n) => n.endsWith('.glb'))) {
  const buf = readFileSync(join(dir, name));
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(name + ': non è un GLB');
  let off = 12;
  let json: Record<string, unknown> | null = null;
  let bin: Buffer | null = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off);
    const type = buf.readUInt32LE(off + 4);
    const chunk = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  if (!json) throw new Error(name + ': manca il JSON');
  const buffers = (json.buffers as Array<Record<string, unknown>>) ?? [];
  if (bin && buffers[0]) buffers[0].uri = 'data:application/octet-stream;base64,' + bin.toString('base64');
  writeFileSync(join(dir, name.replace(/\.glb$/, '.json')), JSON.stringify(json));
  unlinkSync(join(dir, name));
  console.log('convertito', name);
}
