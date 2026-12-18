/** Writes generated problems to tools/verify/out/problems.json for the independent Python verifier. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, MISCONCEPTIONS, SKILLS, speakable } from '../../src/math';
import type { SkillId } from '../../src/math';

const PER_RUNG = Number(process.env.PER_RUNG ?? 400);
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });

const problems = [];
for (const skill of Object.keys(SKILLS) as SkillId[]) {
  for (const rung of SKILLS[skill].rungs) {
    for (let i = 0; i < PER_RUNG; i++) {
      const p = generate(skill, rung.n, 100003 * i + rung.n * 17 + 1);
      problems.push({ ...p, spoken: [p.ask, p.why, ...p.worked, ...p.choices.map((c) => c.explain)].map(speakable) });
    }
  }
}
writeFileSync(join(out, 'problems.json'), JSON.stringify({ misconceptions: Object.keys(MISCONCEPTIONS), problems }));
console.log(`wrote ${problems.length} problems (${PER_RUNG} per rung) to ${join(out, 'problems.json')}`);
