import { writeFileSync } from 'node:fs';
import { solvePose } from '../src/canon/pose';
import { SKELETON } from '../src/canon/skeleton';

/** Scrive le articolazioni del manichino a riposo: Blender ci costruisce sopra i pezzi dei lottatori. */
const rest = solvePose({});
const out = SKELETON.map((b) => ({ name: b.name, joint: rest[b.name].joint, end: rest[b.name].end, radius: b.radius }));
writeFileSync(new URL('./blender/rest-pose.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`${out.length} ossa scritte`);
