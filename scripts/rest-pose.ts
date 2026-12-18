import { writeFileSync } from 'node:fs';
import { solvePose } from '../src/canon/pose';
import { RIGS } from '../src/canon/rigs';

/** Scrive le articolazioni a riposo di ogni corporatura: Blender ci costruisce sopra i pezzi dei lottatori. */
for (const rig of Object.values(RIGS)) {
  const rest = solvePose(rig.bones, {});
  const out = rig.bones.map((b) => ({ name: b.name, ...(rig.id === 'chibi' ? { parent: b.parent } : {}), joint: rest[b.name].joint, end: rest[b.name].end, radius: b.radius }));
  writeFileSync(new URL(`./blender/rest-${rig.id}.json`, import.meta.url), JSON.stringify(out, null, 1) + '\n');
  console.log(`${rig.id}: ${out.length} ossa`);
}
