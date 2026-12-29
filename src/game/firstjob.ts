/**
 * Verde · what a building asks before its crew starts (M4b).
 *
 * [Sean 12/29, 8:11 AM: "my one playtester has seen 216 problems for NBT.7 multiplying decimals. The next highest is 79… My
 * suspicion is that this is because building structures calls up area multiplication problems a lot… it's an opportunity to
 * balance out some of our problem types."] He was right about a player with many towns (tools/game/mix.ts): until M4b every
 * building began with its foundation, an area to multiply.
 *
 * Now the crew's first job can be any of five, and the student's own practice decides which (mathmove.ts, leastPracticed):
 *
 *   - the foundation, an area model: decimals or fractional sides      (KY.5.NBT.7, NF.4b)
 *   - the beams: wood to join, saw or size up                          (KY.5.NF.1, NF.2b, NF.6)
 *   - the plan: sides to add up, take away, round or read              (KY.5.NBT.7, NBT.4, NBT.3a)
 *   - the supplies: boxes by the 10s, nails to pack, loads to share     (KY.5.NBT.2, NBT.7 ÷, NF.3)
 *   - the roof: rows of little tiles                                   (KY.5.NF.7)
 *
 * A realm's very first building is always its foundation, and so is the first part of a big build (halls.ts): its beams and
 * roof have problems of their own. What a right answer earns hasn't changed: a day's head start.
 */
import { generate } from '../math/generators';
import { Q } from '../math/rational';
import type { Problem, SkillId } from '../math/problem';
import { DEFAULT_PACKS } from '../math/skills';
import { BUILDINGS, type BuildingId, type Realm } from './realm';
import { isBig } from './halls';
import { askedToday, daySeed, foundationProblem, foundationStory, leastPracticed, openSkills, partStory, rungFor, type Advisor, type At } from './mathmove';
import { SHARED, foundationWords, shareWords, tenIn, wordsFrom, type Words } from './tales';
import { AMOUNTS_AT, PIECES_AT } from './fractales';

export type JobKind = 'foundation' | 'beams' | 'plan' | 'supplies' | 'roof';
export interface JobWords { icon: string; name: string; many?: boolean; who: Advisor; line: string; again: string }
export const FIRST_JOBS: Record<JobKind, JobWords> = {
  foundation: { icon: '🔨', name: 'foundation', who: 'cornelius', line: 'Every foundation is an area model. Work out its area, and the crew can start.', again: 'checks the foundation' },
  beams: { icon: '🪚', name: 'beams', many: true, who: 'rusty', line: 'I picked this wood out myself! Measure it right, and the crew can start.', again: 'measures the beams again' },
  plan: { icon: '📜', name: 'plan', who: 'cornelius', line: 'A wizard checks the plan before anybody lifts a hammer. Get this right, and the crew can start.', again: 'checks the plan again' },
  supplies: { icon: '📦', name: 'supplies', many: true, who: 'hank', line: 'Boxes, boards and nails, friend! Help me count, and the crew can start.', again: 'counts the supplies again' },
  roof: { icon: '🏠', name: 'roof', who: 'bb', line: 'I’ll sing, you count the tiles, and the crew can start!', again: 'measures the roof again' },
};

const KIND: Partial<Record<SkillId, JobKind>> = {
  mulw: 'foundation', farea: 'foundation', fadd: 'beams', fest: 'beams', fword: 'beams', addsub: 'plan', round: 'plan', read: 'plan', p10: 'supplies', divd: 'supplies', share: 'supplies', udiv: 'roof',
};
/** What a first job is about. */
export const jobKind = (skill: SkillId): JobKind => KIND[skill] ?? 'foundation';

/** A wall has no beams or roof, and nothing under the open sky has a roof. */
const NO_ROOF: BuildingId[] = ['farm', 'quarry', 'stage', 'wall'];
export function jobSkills(realm: Realm, id: BuildingId): SkillId[] {
  const first = realm.towns.length === 1 && !realm.works.length && realm.towns[0].built.every((b) => b === 'hall');
  if (first || isBig(id)) return ['mulw', 'farea'];
  return (Object.keys(KIND) as SkillId[]).filter((s) => (KIND[s] !== 'roof' || !NO_ROOF.includes(id)) && (KIND[s] !== 'beams' || id !== 'wall'));
}

export interface FirstJob { skill: SkillId; kind: JobKind; problem: Problem }
export const jobKey = (id: BuildingId, town: number): string => `found:${id}:${town}`;
/** The skill a building's first job asks for today: the same all day once its card has been opened. */
export function jobSkill(realm: Realm, town: number, id: BuildingId, packs: string[] = DEFAULT_PACKS): SkillId {
  const open = openSkills(packs), can = jobSkills(realm, id).filter((s) => open.includes(s)), kept = askedToday(realm, jobKey(id, town));
  return kept && can.includes(kept) ? kept : leastPracticed(realm, can, 0xf0d + town * 17)[0] ?? 'mulw';
}
export function firstJob(realm: Realm, town: number, id: BuildingId, packs: string[] = DEFAULT_PACKS, at?: At): FirstJob {
  const skill = jobSkill(realm, town, id, packs), k = BUILDINGS.findIndex((b) => b.id === id) + town * 16, rung = at?.rung ?? rungFor(realm, skill, packs);
  const problem = skill === 'mulw' ? foundationProblem(realm, k, packs, at) : generate(skill, rung, (daySeed(realm, 0xf0a + k * 131) + (at?.salt ?? 0) * 977) >>> 0);
  return { skill, kind: jobKind(skill), problem };
}

/** The question told as a story, for the skills whose stories ask it themselves. */
export function jobWords(p: Problem, name: string): Words | null {
  return p.skill === 'farea' ? foundationWords(p, name) : p.skill === 'fword' ? wordsFrom(AMOUNTS_AT.beams, p) : p.skill === 'udiv' ? wordsFrom(PIECES_AT.roof, p) : p.skill === 'share' ? shareWords(SHARED.yard, p) : null;
}

/** A line that sets up the numbers, with the problem's own. `name`: the building, in a sentence. */
export function jobStory(p: Problem, name: string): string {
  const [a, b] = p.spec.args, op = p.spec.op, of = (x: string) => `${x} of a yard`, pounds = a === '1' ? '1 pound' : `${a} pounds`;
  switch (p.skill) {
    case 'mulw': return foundationStory(p, name);
    case 'fadd': return partStory(p, 'beams', name);
    case 'fest':
      if (p.rung === 1) return `The board over the ${name}’s door has to be more than half a yard long. The crew found one that’s ${of(a)}.`;
      if (p.rung === 2) return `The ${name}’s door is 1 yard wide. The crew has two boards, ${of(a)} and ${of(b)} long. Laid end to end, will they reach across?`;
      if (p.rung === 3) return `The crew lays two boards end to end. One is ${of(a)} long, and the other is ${of(b)}. No need to be exact: about how many yards is that?`;
      return `A helper measured two boards, ${of(a)} and ${of(b)} long, and added them up. Check that sum before anybody saws!`;
    case 'addsub':
      return op === 'add' ? `The crew marks two sides of the ${name} with rope. One side takes ${a} yards, and the other takes ${b} yards. How many yards of rope is that?`
        : `The crew has ${a} yards of rope, and marking the ${name}’s corners takes ${b} yards. How many yards of rope are left?`;
    case 'round': return `The plan says one side of the ${name} is ${a} yards long. The crew measures to the nearest ${['whole number', 'tenth', 'hundredth'][Number(b)]}.`;
    case 'read': return op === 'expanded' ? `The oldest pages of the ${name}’s plan write every number in pieces.` : `Cornelius reads the ${name}’s plan out loud, and the crew writes down every number.`;
    case 'p10': {
      const ten = tenIn(p);
      return op === 'pow10' ? `The crew’s biggest crate is marked ${ten} nails. How many nails is that?`
        : op === 'div' ? `The crew packs ${a} pounds of nails equally into ${ten} boxes. How many pounds go in each box?`
          : p.rung === 1 ? `The crew opens ${a} boxes, with ${ten} nails in each one. How many nails is that?`
            : `Each board weighs ${a} pounds, and the crew needs ${ten} of them. How many pounds is that?`;
    }
    case 'divd':
      if (op !== 'div') return `The crew has ${pounds} of nails, and each bag holds ${b} pounds.`;
      return b.includes('.') ? `The crew has ${pounds} of nails, and each bag holds ${b} pounds. How many bags do they fill?`
        : p.rung > 1 ? `The crew shares ${pounds} of nails equally among ${b} buckets. How many pounds go in each bucket?`
          : `The crew shares ${Q.dec(a).toDecimal()} nails equally among ${b} buckets. How many nails go in each bucket?`;
    default: return '';
  }
}
