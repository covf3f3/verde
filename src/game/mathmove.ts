/**
 * Verde · math moves: the morning report and Harvest Day taxes.
 *
 * Same realm, different numbers: a problem comes from the student's own rung on that skill
 * (math/ladder), but when the answer feeds the realm (taxes), the game picks a problem whose
 * answer lands in the band the realm needs, so the realm doesn't depend on the student's level.
 *
 * Payouts follow the design doc (§3): a first try pays in full, and so does a right answer after
 * opening help (help is free). A second try pays 9/10. After two misses, the worked example walks
 * through it and still pays half. Amounts are exact and kept to hundredths (copper).
 */
import { Q, truncTo } from '../math/rational';
import { generate } from '../math/generators';
import { newSkillState, record, type Outcome, type SkillState } from '../math/ladder';
import { DEFAULT_PACKS, rungCaps } from '../math/skills';
import type { Problem, SkillId } from '../math/problem';
import type { Realm } from './realm';

export type Advisor = 'hank' | 'rusty' | 'cornelius' | 'bb';
export const ADVISOR_NAME: Record<Advisor, string> = { hank: 'Honest Hank', rusty: 'Rusty', cornelius: 'Cornelius', bb: 'BB' };

/** Who brings each skill's report, and what they say first. The numbers are in the problem itself. */
export const REPORTS: Record<SkillId, { who: Advisor; line: string }> = {
  pv: { who: 'hank', line: 'I count coins all day, friend. Help me with what this digit is worth.' },
  p10: { who: 'cornelius', line: 'The Builder\u2019s Yard needs a bigger order. Powers of ten, if you please.' },
  read: { who: 'bb', line: 'I\u2019m writing a song about the realm, but I need this number just right.' },
  cmp: { who: 'hank', line: 'Two prices, two deals. Which one is which?' },
  round: { who: 'rusty', line: 'My scouts measured the island. Help me round it for the map.' },
  addsub: { who: 'bb', line: 'The festival ledger needs a total. Every coin counts.' },
  mulw: { who: 'hank', line: 'A bulk order! Work out the price for me.' },
  divd: { who: 'rusty', line: 'We have supplies to share out on the trail.' },
  fadd: { who: 'cornelius', line: 'My potion needs exact amounts. Fractions, if you please.' },
  fest: { who: 'cornelius', line: 'Before I brew, tell me roughly how much this makes.' },
};

const SKILL_IDS = Object.keys(REPORTS) as SkillId[];

export function openSkills(packs: string[] = DEFAULT_PACKS): SkillId[] {
  const caps = rungCaps(packs);
  return SKILL_IDS.filter((s) => caps[s] > 0);
}

export function skillState(realm: Realm, s: SkillId): SkillState {
  return realm.skills[s] ?? newSkillState();
}

/** Today's report skill: one of the three least recently practiced open skills, chosen by the day's seed. */
export function reportSkill(realm: Realm, packs: string[] = DEFAULT_PACKS): SkillId {
  const last = (s: SkillId) => skillState(realm, s).history.at(-1)?.at ?? 0;
  const open = openSkills(packs).sort((a, b) => last(a) - last(b) || a.localeCompare(b));
  return open[(realm.seed + realm.day * 31) % Math.min(3, open.length)];
}

export const daySeed = (realm: Realm, salt: number) => (realm.seed ^ Math.imul(realm.day, 2654435761) ^ salt) >>> 0;

export function rungFor(realm: Realm, s: SkillId, packs: string[] = DEFAULT_PACKS): number {
  return Math.max(1, Math.min(skillState(realm, s).rung, rungCaps(packs)[s]));
}

export function reportProblem(realm: Realm, packs: string[] = DEFAULT_PACKS): Problem {
  const s = reportSkill(realm, packs);
  return generate(s, rungFor(realm, s, packs), daySeed(realm, 0x5eed));
}

/** The taxes this Harvest Day should come to, about 0.75 gold for each citizen. */
export function taxBand(realm: Realm): [Q, Q] {
  const citizens = realm.towns.reduce((n, t) => n + t.citizens, 0);
  const target = Q.of(3 * citizens, 4);
  return [target.mul(Q.of(4, 5)), target.mul(Q.of(6, 5))];
}

/** A multiplying problem from the student's rung whose answer lands in the tax band. */
export function taxProblem(realm: Realm, packs: string[] = DEFAULT_PACKS): Problem {
  const rung = rungFor(realm, 'mulw', packs);
  const [lo, hi] = taxBand(realm);
  const base = daySeed(realm, 0x7a5);
  let nearest: Problem | null = null, gap = Infinity;
  for (let i = 0; i < 400; i++) {
    const p = generate('mulw', rung, base + i * 977);
    const v = Q.fromJSON(p.answer.value!);
    if (!v.lt(lo) && !v.gt(hi)) return p;
    const g = Math.abs(Number(v.sub(lo.add(hi).div(Q.int(2))).toDecimal(2).replace(/,/g, '')));
    if (g < gap) { gap = g; nearest = p; }
  }
  return nearest!;
}

/** The story line for a tax problem, using its own numbers (a × b). */
export function taxStory(p: Problem): string {
  const [a, b] = p.spec.args;
  return a.includes('.')
    ? `The farms cover ${a} acres, and each acre pays ${b} gold in tax.`
    : `${a} market stalls each pay ${b} gold in tax.`;
}

/** What a move pays, given how it went. Exact, kept to hundredths. */
export function payout(full: Q, outcome: Outcome): Q {
  const share = outcome === 'first' || outcome === 'helped' ? Q.int(1) : outcome === 'second' ? Q.of(9, 10) : Q.of(1, 2);
  return truncTo(full.mul(share), 2);
}

export const REPORT_REWARD = Q.dec('0.25');

/** Record how a move went on the student's ladder. History is kept short so saves stay small. */
export function recordMove(realm: Realm, s: SkillId, outcome: Outcome, misconception?: string, packs: string[] = DEFAULT_PACKS): { realm: Realm; moved: 'up' | 'down' | null } {
  const r = record(s, skillState(realm, s), outcome, rungCaps(packs)[s], Date.now(), misconception);
  const state = { ...r.state, history: r.state.history.slice(-40) };
  return { realm: { ...realm, skills: { ...realm.skills, [s]: state } }, moved: r.moved };
}

/* ---------------------------------------------------------------- foundations and claims */

/** A foundation (design doc §3, §11a): a multiplying problem from the student's own rung. The area model is the build plan. */
export function foundationProblem(realm: Realm, buildingIndex: number, packs: string[] = DEFAULT_PACKS): Problem {
  return generate('mulw', rungFor(realm, 'mulw', packs), daySeed(realm, 0xf0d + buildingIndex * 131));
}

/** The story line for a foundation, using the problem's own numbers (a × b). */
export function foundationStory(p: Problem, name: string): string {
  const [a, b] = p.spec.args;
  return a.includes('.') || !b.includes('.')
    ? `The ${name}’s foundation is ${a} yards by ${b} yards. What is its area in square yards?`
    : `The crew lays the ${name}’s foundation in ${a} sections. Each section covers ${b} square yards. How many square yards in all?`;
}

/** Claiming a resource spot: one of Rusty's skills, the least recently practiced. */
export function claimProblem(realm: Realm, spot: number, packs: string[] = DEFAULT_PACKS): { skill: SkillId; problem: Problem } {
  const last = (s: SkillId) => skillState(realm, s).history.at(-1)?.at ?? 0;
  const mine = openSkills(packs).filter((s) => REPORTS[s].who === 'rusty').sort((a, b) => last(a) - last(b));
  const skill = mine[0] ?? 'round';
  return { skill, problem: generate(skill, rungFor(realm, skill, packs), daySeed(realm, 0xc1a + spot * 37)) };
}
