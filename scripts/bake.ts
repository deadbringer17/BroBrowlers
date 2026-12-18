import { writeFileSync } from 'node:fs';
import { bakeHitboxes } from '../src/canon/bake';

const out = new URL('../src/sim/baked-hitboxes.json', import.meta.url);
const data = bakeHitboxes();
writeFileSync(out, JSON.stringify(data) + '\n');
for (const [rig, r] of Object.entries(data.rigs)) {
  console.log(`— ${rig}`);
  for (const [id, m] of Object.entries(r.anims)) {
    const hit = m.frames[m.startup - 1];
    const boxes = [];
    for (let i = 1; i < hit.length; i += 4) boxes.push(`(y=${hit[i + 1]} z=${hit[i + 2]} r=${hit[i + 3]})`);
    console.log(`  ${id.padEnd(15)} t=${hit[0]} ${boxes.join(' ') || '(nessuna hitbox)'}`);
  }
}
