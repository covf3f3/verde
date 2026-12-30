/** Verde · the words the class dashboard shows (M4a): the game's own names for skills, steps, standards and mistakes, so the two never disagree. */
import { PACKS, SKILLS, SKILL_UNIT } from '../../src/math/skills';
import type { SkillId } from '../../src/math/problem';
import { schoolYear } from '../../src/math/calendar';
import { MISCONCEPTIONS, WATCH, watchFor, type Source } from '../../src/math/misconceptions';
import { STEPS } from '../../src/game/steps';
import { SKILL_ORDER } from '../../src/game/log';
import { KINDS, KIND_IDS, OPS, PLAN_STEPS } from '../../src/game/plans';
import type { Names } from '../../launcher/class-book/dash/model';

/** What to call each standard. Claude's short names; the code is Kentucky's. */
const STANDARDS: Record<string, string> = {
  'NBT.1': 'Place value', 'NBT.2': 'Powers of 10', 'NBT.3a': 'Reading and writing decimals', 'NBT.3b': 'Comparing decimals', 'NBT.4': 'Rounding decimals', 'NBT.7': 'Computing with decimals',
  'NF.1': 'Adding and subtracting fractions', 'NF.2b': 'Estimating with fractions', 'NF.3': 'Fractions as division', 'NF.4a': 'Fraction of a number', 'NF.4b': 'Area with fractions', 'NF.5': 'Scaling', 'NF.6': 'Fraction stories', 'NF.7': 'Dividing with unit fractions',
};
/** What teachers call the skills with a game name of their own ("Little pieces"). */
const TEACHER: Partial<Record<SkillId, string>> = { pv: 'Place value', p10: 'Powers of 10', share: 'Fractions as division', fmul: 'Fraction of a number', farea: 'Area with fractions', scale: 'Scaling', fword: 'Fraction stories', udiv: 'Dividing with unit fractions' };
/** KY.5.NBT.3.a as NBT.3a. */
export const shortCode = (standard: string): string => standard.replace(/^KY\.5\./, '').replace(/\s*\(.*\)$/, '').replace(/(\d)\.([a-z])$/, '$1$2');
const FROM: Record<Source, string> = { framework: 'the FCPS framework', im: 'Illustrative Mathematics', eedi: 'Eedi’s list', teacher: 'student work you’ve seen', claude: 'Claude’s guess, not confirmed yet' };

export function dashNames(day: string): Names {
  const year = schoolYear(day), first = (s: SkillId) => PACKS.filter((p) => s in p.skills).map((p) => year.opens[p.id] ?? year.starts).sort()[0];
  const skills: Names['skills'] = Object.fromEntries(SKILL_ORDER.map((s) => [s, { name: TEACHER[s] ?? STEPS[s].name, steps: SKILLS[s].rungs.length, standard: shortCode(SKILLS[s].standard), unit: SKILL_UNIT[s], opens: first(s), lines: STEPS[s].steps }]));
  const standards = Object.fromEntries([...new Set(Object.values(skills).map((k) => k.standard))].map((c) => { if (!STANDARDS[c]) throw new Error(`the dashboard has no name for ${c}`); return [c, STANDARDS[c]]; }));
  const ideas: Names['ideas'] = Object.fromEntries(Object.values(MISCONCEPTIONS).map((m) => [m.id, { label: m.label, from: m.source.map((x) => FROM[x]).join(' and '), watch: WATCH[m.id] ?? '' }]));
  for (const s of SKILL_ORDER) for (const id of Object.keys(MISCONCEPTIONS)) { const own = watchFor(s, id); if (own && own !== WATCH[id]) ideas[`${s}:${id}`] = { ...ideas[id], watch: own }; }
  return { units: year.units.map(({ n, name, to }) => ({ n, name, to })), order: SKILL_ORDER, skills, standards, ideas, kinds: Object.fromEntries(KIND_IDS.map((k) => [k, { name: KINDS[k].name, line: KINDS[k].line, op: OPS.indexOf(KINDS[k].op) }])), plans: PLAN_STEPS.map((s) => s.name) };
}
