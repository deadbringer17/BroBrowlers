import { writeFileSync } from 'node:fs';
import { bakeHitboxes } from '../src/canon/bake';

const out = new URL('../src/sim/baked-hitboxes.json', import.meta.url);
const data = bakeHitboxes();
writeFileSync(out, JSON.stringify(data, null, 1) + '\n');
for (const [id, m] of Object.entries(data.moves)) {
  const hit = m.frames[m.startup - 1];
  console.log(`${id.padEnd(10)} impatto t=${hit[0]}  x=${hit[1]} y=${hit[2]} z=${hit[3]} r=${hit[4]}`);
}
