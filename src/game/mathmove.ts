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
import { TRADES, type Realm, type TradeKind } from './realm';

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
  const before = skillState(realm, s);
  const r = record(s, before, outcome, rungCaps(packs)[s], Date.now(), misconception);
  const state = { ...r.state, history: r.state.history.slice(-40) };
  return { realm: tallyMove({ ...realm, skills: { ...realm.skills, [s]: state } }, s, before.rung, outcome), moved: r.moved };
}

const TALLY: Record<Outcome, number> = { first: 0, second: 1, helped: 2, missed: 3 };

/** Count one move for the teacher's view, by skill and the rung of the problem. */
export function tallyMove(realm: Realm, s: SkillId, rung: number, outcome: Outcome): Realm {
  const rows = (realm.tally[s] ?? []).map((row) => [...row]);
  while (rows.length < rung) rows.push([0, 0, 0, 0]);
  rows[rung - 1][TALLY[outcome]] += 1;
  return { ...realm, tally: { ...realm.tally, [s]: rows } };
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

/* ---------------------------------------------------------------- Hank's offers */

/**
 * Two offers for a trade: a comparing problem (KY.5.NBT.3b) from the student's own rung, chosen so
 * both offers land in the trade's band (2.something gold for wood, and so on), with "less" for
 * buying and "greater" for selling. Money stops at copper, so a student on the thousandths rung
 * compares hundredths here; thousandths stay in the morning reports.
 */
export function dealProblem(realm: Realm, kind: TradeKind, packs: string[] = DEFAULT_PACKS): Problem {
  const t = TRADES[kind], rung = Math.min(4, rungFor(realm, 'cmp', packs));
  const want = t.verb === 'buy' ? 'less' : 'greater';
  const base = daySeed(realm, 0xdea1 + kind.length * 101);
  let fallback: Problem | null = null;
  for (let i = 0; i < 600; i++) {
    const p = generate('cmp', rung, base + i * 613);
    const [a, b, q] = p.spec.args;
    if (q !== want) continue;
    const wa = a.split('.')[0], wb = b.split('.')[0];
    if (wa === t.band && wb === t.band) return p;
    if (!fallback && wa === wb && Number(wa) >= 1 && Number(wa) <= 4) fallback = p;
  }
  return fallback ?? generate('cmp', rung, base);
}

/** The two offers in a deal problem, and which is the better one for the student. */
export function offers(p: Problem, kind: TradeKind): { a: Q; b: Q; better: Q; worse: Q } {
  const [a, b] = p.spec.args.slice(0, 2).map((x) => Q.dec(x));
  const buy = TRADES[kind].verb === 'buy';
  const [lo, hi] = a.lt(b) ? [a, b] : [b, a];
  return { a, b, better: buy ? lo : hi, worse: buy ? hi : lo };
}

/**
 * Hank's pitch. Advisors can be wrong (design doc §2, §8): half the time, when the offers have
 * different lengths, Hank pushes the wrong one with the length trap from the Unit 2 framework
 * (a longer decimal is greater, or the reverse). Otherwise he's honest.
 */
export function hankPitch(realm: Realm, kind: TradeKind, p: Problem): { line: string; tricky: boolean } {
  const [a, b] = p.spec.args;
  const right = p.choices[p.answer.index!];
  const lens = (x: string) => (x.split('.')[1] ?? '').length;
  const trickChoice = p.choices.find((c) => !c.correct && (c.misconception === 'longer-is-larger' || c.misconception === 'shorter-is-larger'));
  const coin = (daySeed(realm, 0x4a7c + kind.length * 7) >>> 3) % 2 === 0;
  if (trickChoice && lens(a) !== lens(b) && coin) {
    const long = lens(a) > lens(b) ? a : b;
    const place = lens(long) === 2 ? 'hundredths' : 'thousandths';
    const why = trickChoice.misconception === 'longer-is-larger'
      ? `${long} has more digits, so it’s the bigger number.`
      : `${long} goes out to the ${place}, and those are tiny pieces, so it’s the smaller number.`;
    const pick = trickChoice.label === 'They are equal' ? 'either one' : `the ${trickChoice.label} offer`;
    return { line: `${why} Take ${pick}, friend!`, tricky: true };
  }
  return { line: right.label === 'They are equal' ? 'Between you and me, both offers come to the same.' : `Between you and me, the ${right.label} offer is the better deal.`, tricky: false };
}
