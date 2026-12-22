/** Writes generated problems to tools/verify/out/problems.json for the independent Python verifier. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, MISCONCEPTIONS, SKILLS, speakable, twinOf } from '../../src/math';
import type { SkillId } from '../../src/math';
import { realmProblems } from './realm_problems';

const PER_RUNG = Number(process.env.PER_RUNG ?? 400);
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
mkdirSync(out, { recursive: true });

const problems = [];
for (const skill of Object.keys(SKILLS) as SkillId[]) {
  for (const rung of SKILLS[skill].rungs) {
    for (let i = 0; i < PER_RUNG; i++) {
      const p = generate(skill, rung.n, 100003 * i + rung.n * 17 + 1);
      problems.push({ ...p, spoken: [p.ask, p.why, ...p.worked, ...p.choices.map((c) => c.explain), ...(p.traps ?? []).map((t) => t.explain)].map(speakable) });
    }
  }
}
// Problems the realm makes from its own numbers (M2l): Rusty's reports, Hank's orders and Cornelius's potions, on every step.
const before = problems.length;
let stories = 0;
for (const { p, story, near, from, words, twin, twinWords } of realmProblems()) {
  problems.push({ ...p, story, ...(near ? { near } : {}), ...(from === 'event' ? { event: words } : {}), spoken: [p.ask, p.why, story, words?.setup ?? '', ...p.worked, ...p.choices.map((c) => c.explain), ...(p.traps ?? []).map((t) => t.explain)].map(speakable) });
  // An event's win-back problem has its own numbers in the same event's words.
  if (twin && twinWords) { stories += 1; problems.push({ ...twin, story: twinWords.ask ?? twinWords.story!, event: twinWords, spoken: [twinWords.ask ?? twinWords.story!, twin.why].map(speakable) }); }
}
console.log(`with ${problems.length - before} from the realm: Rusty's reports, Hank's orders, Cornelius's potions, and the events (${stories}, each with a win-back)`);
// Win-back twins (M2m): the same kind of problem with new numbers, where the same mistake would show again.
let twins = 0;
for (const p of problems.slice(0, before).filter((_, i) => i % 10 === 0)) {
  const ideas = [...new Set((p.traps ?? p.choices).map((t) => t.misconception).filter((x): x is string => !!x))], idea = ideas[twins % Math.max(1, ideas.length)];
  const q = twinOf(p, idea, twins * 7 + 3);
  problems.push({ ...q, twinOf: { ask: p.ask, answer: p.answer.display, op: p.spec.op, entry: p.entry }, ...(idea ? { idea } : {}), spoken: [q.ask, q.why, ...q.worked].map(speakable) } as (typeof problems)[number]);
  twins += 1;
}
console.log(`with ${twins} win-back twins`);
writeFileSync(join(out, 'problems.json'), JSON.stringify({ misconceptions: Object.keys(MISCONCEPTIONS), problems }));
console.log(`wrote ${problems.length} problems (${PER_RUNG} per rung) to ${join(out, 'problems.json')}`);
