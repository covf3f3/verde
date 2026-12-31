/**
 * Verde · can a student get this right without the math? (M4f) [Sean 12/30, 6:16 PM: "it becomes a pattern where the correct answer is almost always
 * the next whole number"].
 *
 * Every step of every skill, answered by shortcuts that never look at the math: the next whole number, the end of the number line, the same answer
 * every time, always rounding up, the biggest or the last number in the problem. It prints how often each one would be right, worst first.
 *
 *   npx tsx tools/math/patterns.ts [problems a step] [skill]
 */
import { generate } from '../../src/math/generators';
import type { Problem, SkillId } from '../../src/math/problem';
import { Q } from '../../src/math/rational';
import { SKILLS } from '../../src/math/skills';
import { pinLine } from '../../src/game/pins';

const N = Number(process.argv[2] ?? 600), ONLY = process.argv[3];
const value = (p: Problem) => (p.answer.value ? Q.parse(p.answer.value) : null);
const args = (p: Problem) => (p.spec.args ?? []).map((x) => { try { return Q.dec(String(x).replace(/,/g, '')); } catch { return null; } }).filter((x): x is Q => !!x);
/** The shortcuts: each says yes when it would land on the right answer. */
export const SHORTCUTS: Record<string, (p: Problem) => boolean> = {
  'the next whole number': (p) => p.skill === 'round' && value(p)!.eq(Q.int(args(p)[0].floor() + 1)),
  'always round up': (p) => p.skill === 'round' && value(p)!.gt(args(p)[0]),
  'always round down': (p) => p.skill === 'round' && value(p)!.lt(args(p)[0]),
  'an end of its number line': (p) => { const l = p.skill === 'round' ? pinLine(p) : null; return !!l && (value(p)!.eq(l.lo) || value(p)!.eq(l.hi)); },
};
const rows: [string, string, number][] = [];
for (const s of Object.values(SKILLS)) for (const rung of s.rungs.map((_, i) => i + 1)) {
  if (ONLY && s.id !== ONLY) continue;
  const ps = Array.from({ length: N }, (_, i) => generate(s.id as SkillId, rung, 5000 + i * 104729)), step = `${s.id} ${rung}`;
  for (const [name, hits] of Object.entries(SHORTCUTS)) { const n = ps.filter(hits).length; if (n) rows.push([step, name, n / N]); }
  const same = new Map<string, number>();
  for (const p of ps) { const k = p.sort ? p.sort.brief.split(' → ').pop()! : p.answer.display; same.set(k, (same.get(k) ?? 0) + 1); }
  const [ans, n] = [...same].sort((a, b) => b[1] - a[1])[0];
  rows.push([step, `always “${ans}”${ps[0].entry === 'choice' ? ` (a choice of ${ps[0].choices.length})` : ''}`, n / N]);
}
for (const [step, name, share] of rows.sort((a, b) => b[2] - a[2])) if (share >= 0.2) console.log(`${step.padEnd(9)} ${String(Math.round(share * 100)).padStart(3)}%  ${name}`);
