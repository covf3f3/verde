/**
 * Verde · math moves: which skill comes next (an event picks from its own: tales.ts), Harvest Day taxes, foundations, claims and Hank's deals.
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
import { newSkillState, record, upNeeds, type Outcome, type SkillState, type WinBack } from '../math/ladder';
import { rng } from '../math/rng';
import { DEFAULT_PACKS, LATER_SKILLS, PACKS, SKILLS, SKILL_UNIT, currentUnit, packsBy, rungCaps, today } from '../math/skills';
import { restOf, type Rest } from '../math/rest';
import type { Problem, SkillId } from '../math/problem';
import { TAX_EACH, FEST_EACH, FEST_HIGH, FEST_LOW } from './mood';
import { TRADES, realmCitizens, type Realm, type TradeId, type Tried } from './realm';
import { movesSoFar } from './player';

export type Advisor = 'hank' | 'rusty' | 'cornelius' | 'bb';
export const ADVISOR_NAME: Record<Advisor, string> = { hank: 'Honest Hank', rusty: 'Rusty', cornelius: 'Cornelius', bb: 'BB' };

/** Who brings each skill's report, and what they say first. The numbers are in the problem itself. */
export const REPORTS: Record<SkillId, { who: Advisor; line: string }> = {
  pv: { who: 'hank', line: 'I count coins all day, friend. Help me with what this digit is worth.' },
  p10: { who: 'cornelius', line: 'The Builder\u2019s Yard needs a bigger order. Powers of ten, if you please.' },
  read: { who: 'bb', line: 'I\u2019m writing a song about the realm, but I need this number just right.' },
  cmp: { who: 'hank', line: 'Two prices, two deals. Which one is which?' },
  round: { who: 'rusty', line: 'My scouts measured the land. Help me round it for the map.' },
  addsub: { who: 'bb', line: 'The festival ledger needs a total. Every coin counts.' },
  mulw: { who: 'hank', line: 'A bulk order! Work out the price for me.' },
  divd: { who: 'rusty', line: 'We have supplies to share out on the trail.' },
  fadd: { who: 'cornelius', line: 'My potion needs exact amounts. Fractions, if you please.' },
  fest: { who: 'cornelius', line: 'Before I brew, tell me roughly how much this makes.' },
  share: { who: 'bb', line: 'Everybody gets the same. That’s how a party stays a party!' },
  fmul: { who: 'cornelius', line: 'I need only part of it. A very exact part, if you please.' },
  farea: { who: 'rusty', line: 'Tiles, tiles, everywhere! Count them with me.' },
  scale: { who: 'cornelius', line: 'Some things stretch, and some things shrink. Which is which?' },
  fword: { who: 'bb', line: 'Every story needs its numbers. What’s this one asking?' },
  udiv: { who: 'rusty', line: 'Little pieces, and lots of them. Help me keep count.' },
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

/** Whether a skill is resting today (math/rest.ts): steady work on the highest step open, and its next check is a while off. */
export function restNow(realm: Realm, s: SkillId, packs: string[] = packsOf(realm)): Rest {
  const top = realm.teacher?.noRest ? 0 : Math.min(rungCaps(packs)[s], SKILLS[s].rungs.length);
  return top ? restOf(skillState(realm, s), top, today()) : { state: 'awake', checks: 0 };
}

/** A skill whose lesson just began comes first until it's been practiced this many times (M3b), but never twice in a row. */
export const NEW_SKILL = 6;
/**
 * These skills, in the order they should come up. Every card that has a choice of math asks this.
 *   1. A skill whose lesson just began, until it's been practiced NEW_SKILL times, never twice in a row (M3b).
 *   2. A resting skill whose check is due (M3k).
 *   3. The rest that are awake. Two times in three, the unit the class is in comes first, and the third time the older units
 *      do [Sean 12/24, 4:27 PM: "the more frequent focus on the current unit"]. Inside each group, the one practiced longest
 *      ago comes first, and the one practiced last waits behind the other group, so nothing comes up twice in a row.
 *   4. Skills that are resting, when there's nothing else to ask.
 * Ones tied (never practiced) come in an order from the seed and the day.
 */
export function leastPracticed(realm: Realm, skills: SkillId[], salt: number): SkillId[] {
  const at = (s: SkillId) => skillState(realm, s).history.at(-1)?.at ?? 0, latest = Math.max(...SKILL_IDS.map(at));
  const packs = packsOf(realm), unit = currentUnit(openSkills(packs)), newest = rng(daySeed(realm, salt * 0x35d7 + 0x3a1)).next() < 2 / 3;
  const place = (s: SkillId): number => {
    if (LATER_SKILLS.includes(s) && skillState(realm, s).seen < NEW_SKILL && at(s) < latest) return 0;
    const rest = restNow(realm, s, packs).state;
    if (rest !== 'awake') return rest === 'due' ? 1 : 5;
    return (SKILL_UNIT[s] === unit) !== newest ? 3 : at(s) && at(s) === latest ? 4 : 2;
  };
  const order = new Map(skills.map((s) => [s, place(s)]));
  const tie = (s: SkillId) => daySeed(realm, salt * 0x9e37 + SKILL_IDS.indexOf(s) * 0x1f3d) % 9973;
  return [...skills].sort((a, b) => order.get(a)! - order.get(b)! || at(a) - at(b) || tie(a) - tie(b));
}

export const daySeed = (realm: Realm, salt: number) => (realm.seed ^ Math.imul(realm.day, 2654435761) ^ salt) >>> 0;

export function rungFor(realm: Realm, s: SkillId, packs: string[] = DEFAULT_PACKS): number {
  return Math.max(1, Math.min(skillState(realm, s).rung, rungCaps(packs)[s]));
}

/** Another step than the student's own, and other numbers: for an advisor's work to check (M3a, insight.ts). */
export interface At { rung: number; salt: number }
const salted = (seed: number, at?: At): number => (seed + (at?.salt ?? 0) * 977) >>> 0;

/**
 * Cornelius's channeling problem when a spell starts to charge (M1p). Since M2l a spell is a potion, so
 * the problem is about what goes in the pot: fractions of a cup to add, take away or estimate
 * (KY.5.NF.1, NF.2a, NF.2b), or, as their lessons begin, potions that stretch and shrink things (KY.5.NF.5), part of a recipe (NF.6) and little vials to fill (NF.7). With the fractions pack closed, the
 * events' rotation. Its own seed per spell.
 */
export function castingProblem(realm: Realm, spellIndex: number, packs: string[] = DEFAULT_PACKS, at?: At): { skill: SkillId; problem: Problem } {
  const potions = leastPracticed(realm, (['fadd', 'fest', 'scale', 'fword', 'udiv'] as SkillId[]).filter((s) => openSkills(packs).includes(s)), 0xca57);
  const skill = potions[0] ?? reportSkill(realm, packs);
  return { skill, problem: generate(skill, at?.rung ?? rungFor(realm, skill, packs), salted(daySeed(realm, 0xca57 + spellIndex * 41), at)) };
}

/** What's in the pot, with the problem's own fractions. Every amount is a part of the same whole: a cup. */
export function potionStory(p: Problem): string {
  const [a, b] = p.spec.args, cups = (x: string) => (x.includes(' ') ? `${x} cups` : `${x} of a cup`);
  if (p.skill === 'fadd') {
    return p.spec.op === 'add' ? `The recipe takes ${cups(a)} of moonwater and ${cups(b)} of starlight. How many cups go in the pot?`
      : `Cornelius has ${cups(a)} of moonwater, and the recipe uses ${cups(b)}. How many cups are left?`;
  }
  if (p.skill !== 'fest') return '';
  if (p.rung === 1) return `The spell works only with more than half a cup of moonwater. Cornelius poured ${a} of a cup.`;
  if (p.rung === 2) return `In go ${a} of a cup of moonwater and ${b} of a cup of starlight. The little pot holds just 1 cup. Will it spill?`;
  if (p.rung === 3) return `In go ${a} of a cup of moonwater and ${b} of a cup of starlight. No need to be exact: about how many cups is that?`;
  return `Cornelius mixed ${a} of a cup of moonwater with ${b} of a cup of starlight. He’s in a hurry, so check his sum before the pot bubbles over!`;
}

/** The taxes this Harvest Day should come to, about 0.8 gold for each citizen (0.75 before M2v: a quarter of 0.8 is a whole number of copper). */
export function taxBand(realm: Realm): [Q, Q] {
  const citizens = realm.towns.reduce((n, t) => n + t.citizens, 0);
  const target = TAX_EACH.mul(Q.int(citizens));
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

/**
 * The taxes from the rest of the realm. A first multiplying step stops at 9 × 0.9 = 8.1, so a big realm's taxes
 * used to stop there too, and a student on a later step got more gold for the same towns. Whatever the problem
 * can't reach comes in beside it, so the taxes are the same realm for everyone (M2v).
 */
export function restOfTaxes(realm: Realm, answer: Q): Q {
  const [lo, hi] = taxBand(realm), usual = lo.add(hi).div(Q.int(2));
  return answer.lt(lo) ? usual.sub(answer) : Q.int(0);
}

/** The story line for a tax problem, using its own numbers (a × b). */
export function taxStory(p: Problem): string {
  const [a, b] = p.spec.args;
  return a.includes('.')
    ? `The farms cover ${a} acres, and each acre pays ${b} gold in tax.`
    : `${a} market stalls each pay ${b} gold in tax.`;
}

/**
 * What BB's festival costs (M2v): a multiplying problem from the student's rung whose answer is the price, about
 * 0.2 to 0.3 gold for each citizen in the realm, and never more than 0.3. A realm too big for the rung's numbers
 * gets the dearest one that fits, so a festival is a bargain there.
 */
export function festivalPrice(realm: Realm, packs: string[] = DEFAULT_PACKS): Problem {
  const rung = rungFor(realm, 'mulw', packs), n = Q.int(realmCitizens(realm)), lo = FEST_LOW.mul(n), hi = FEST_HIGH.mul(n), base = daySeed(realm, 0xfe57);
  let under: Problem | null = null, least: Problem | null = null;
  const v = (p: Problem) => Q.fromJSON(p.answer.value!);
  for (let i = 0; i < 1500; i++) {
    const p = generate('mulw', rung, base + i * 977);
    if (v(p).gt(hi)) { if (!least || v(p).lt(v(least))) least = p; continue; }
    if (!v(p).lt(lo)) return p;
    if (!under || v(p).gt(v(under))) under = p;
  }
  return under ?? least!;
}

/**
 * What BB asks for a festival [Sean 12/22]: the snacks' price (multiplying), or, once Lesson 18 has begun, pies to share
 * out fairly (KY.5.NF.3), punch recipes to size up (KY.5.NF.5), or punch to measure out (KY.5.NF.6 and NF.7). Those don't set the price, so it's 0.25 gold a citizen then,
 * the middle of what the snacks come to.
 */
export function festivalAsks(realm: Realm, packs: string[] = DEFAULT_PACKS): { skill: SkillId; problem: Problem; price: Q } {
  const open = openSkills(packs), skill = leastPracticed(realm, (['mulw', 'share', 'scale', 'fword', 'udiv'] as SkillId[]).filter((s) => open.includes(s)), 0xfe57)[0] ?? 'mulw';
  if (skill === 'mulw') { const problem = festivalPrice(realm, packs); return { skill, problem, price: Q.fromJSON(problem.answer.value!) }; }
  return { skill, problem: generate(skill, rungFor(realm, skill, packs), daySeed(realm, 0xfe58)), price: FEST_EACH.mul(Q.int(realmCitizens(realm))) };
}

/** The festival's shopping, with the problem's own numbers (a × b). */
export function festivalStory(p: Problem): string {
  const [a, b] = p.spec.args, [many, one] = Number(a) > 9 ? ['plates', 'plate'] : ['trays', 'tray'];
  return a.includes('.') ? `BB needs ${a} barrels of berry punch for the whole realm. A barrel costs ${b} gold.`
    : `BB needs ${a} ${many} of honey cakes for the whole realm. Each ${one} costs ${b} gold.`;
}

/** What a move pays, given how it went. Exact, kept to hundredths. */
export function payout(full: Q, outcome: Outcome): Q {
  const share = outcome === 'first' || outcome === 'helped' ? Q.int(1) : outcome === 'second' ? Q.of(9, 10) : Q.of(1, 2);
  return truncTo(full.mul(share), 2);
}

export const REPORT_REWARD = Q.dec('0.25');

/** Record how a move went on the student's ladder. History is kept short so saves stay small. */
/** The skill packs open for this save today: the ones taught so far, with the teacher code's changes (design doc §9). */
export function packsOf(realm: Realm): string[] {
  const t = realm.teacher;
  const known = new Set(PACKS.map((p) => p.id));
  return [...new Set([...packsBy(), ...(t?.open ?? [])])].filter((p) => known.has(p) && !(t?.closed ?? []).includes(p));
}

/** What recording a move did to the ladder: moved up or down a step, back onto the step the student had dropped from, and how many steps below that one they are now. */
export interface Moved { realm: Realm; moved: 'up' | 'down' | null; returned?: boolean; away?: number }

export function recordMove(realm: Realm, s: SkillId, outcome: Outcome, misconception?: string, packs: string[] = packsOf(realm), won?: WinBack): Moved {
  const before = skillState(realm, s), cap = Math.min(rungCaps(packs)[s], SKILLS[s].rungs.length);
  const r = record(s, before, outcome, cap, Date.now(), misconception, won);
  const state = { ...r.state, history: r.state.history.slice(-40) }, rest = restNow(realm, s, packs);
  if (rest.state === 'due') { // a resting skill's check (M3k): counted for the teacher view, the first one apart
    const row = [...(realm.reviews?.[s] ?? [0, 0, 0, 0])];
    row[(row[0] + row[1] ? 2 : 0) + (outcome === 'first' ? 0 : 1)] += 1;
    realm = { ...realm, reviews: { ...realm.reviews, [s]: row } };
  }
  let next = tallyMove({ ...realm, skills: { ...realm.skills, [s]: state } }, s, before.rung, outcome);
  // A step is passed when the student moves up from it, or (on the top step, where there's no higher one) gets enough right in a row.
  const need = upNeeds(state);
  if (r.moved === 'up' || (outcome === 'first' && before.rung === cap && cap === SKILLS[s].rungs.length && state.upStreak >= need)) next = passStep(next, s, before.rung);
  const away = state.back === undefined ? 0 : state.back - state.rung;
  return { realm: next, moved: r.moved, ...(r.returned ? { returned: true } : {}), ...(away > 0 ? { away } : {}) };
}

/**
 * Today's cards remember themselves (M2k, 12/21). Before, leaving a card wiped its miss and its help, so
 * a student could miss, step out, come back and have the same problem count as right on the first try;
 * and scouting one stack over and over counted the same comparison every time.
 */
export const cardKey = (id: string, ask: string): string => {
  let k = 0x811c9dc5;
  for (const c of `${id}|${ask}`) k = Math.imul(k ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return k.toString(36);
};
export const triedToday = (realm: Realm, key: string): Tried | undefined => (realm.tried?.day === realm.day ? realm.tried.cards[key] : undefined);
export function noteTried(realm: Realm, key: string, t: Tried): Realm {
  return { ...realm, tried: { day: realm.day, cards: { ...(realm.tried?.day === realm.day ? realm.tried.cards : {}), [key]: t } } };
}

/** Mark a step passed, keeping the first date it happened. */
export function passStep(realm: Realm, s: SkillId, rung: number, at = Date.now()): Realm {
  const dates = [...(realm.steps[s] ?? [])];
  while (dates.length < rung) dates.push(0);
  if (!dates[rung - 1]) dates[rung - 1] = at;
  return { ...realm, steps: { ...realm.steps, [s]: dates } };
}

/**
 * How many steps of a skill the student has passed since starting: a star, once earned, stays
 * (growth is measured from the student's own start, design doc §2). A step below the current one
 * counts even with no date (saves from before M1h); the top step counts once it's marked.
 */
export function stepsPassed(realm: Realm, s: SkillId): number {
  const st = skillState(realm, s), top = SKILLS[s].rungs.length, dates = realm.steps[s] ?? [];
  const dated = dates.reduce((m, d, i) => (d > 0 ? i + 1 : m), 0);
  return Math.min(top, Math.max(st.rung - 1, dated));
}

/** The step the student is working on now, or null once every step is passed and the student is on the top one. */
export function stepNow(realm: Realm, s: SkillId): number | null {
  const st = skillState(realm, s), top = SKILLS[s].rungs.length;
  return st.rung === top && stepsPassed(realm, s) >= top ? null : st.rung;
}

const TALLY: Record<Outcome, number> = { first: 0, second: 1, helped: 2, missed: 3 };

/** Count one move for the teacher's view, by skill and the rung of the problem; the 5th count is moves made with the calculator on. */
export function tallyMove(realm: Realm, s: SkillId, rung: number, outcome: Outcome): Realm {
  const rows = (realm.tally[s] ?? []).map((row) => [...row, 0].slice(0, 5));
  while (rows.length < rung) rows.push([0, 0, 0, 0, 0]);
  rows[rung - 1][TALLY[outcome]] += 1;
  if (realm.teacher?.calculator) rows[rung - 1][4] += 1;
  return countMove({ ...realm, tally: { ...realm.tally, [s]: rows } });
}

/** One more math move today. */
export function countMove(realm: Realm): Realm {
  // Math moves per game day, for the teacher view's practice dose (a data gate on events replacing the report, 12/18).
  // Only the last few weeks are kept, so a long game's save stays small. The total is this realm's own (M3t): the tally follows the student.
  const days = [...(realm.dayMoves ?? [])], from = realm.dayMovesFrom ?? 1;
  while (days.length <= realm.day - from) days.push(0);
  days[realm.day - from] += 1;
  const old = Math.max(0, days.length - DAYS_KEPT);
  return { ...realm, ...(realm.mathMoves === undefined ? {} : { mathMoves: realm.mathMoves + 1 }), dayMoves: days.slice(old), ...(from + old > 1 ? { dayMovesFrom: from + old } : {}) };
}
const DAYS_KEPT = 28;

/* ---------------------------------------------------------------- mistakes, and winning them back (M2m) [Sean 12/22] */

const STRANGE_KEPT = 12;
/** A wrong answer, counted by the idea it fits. A typed one that fits none is kept word for word, so a teacher can say what it was. */
export function noteMiss(realm: Realm, p: Problem, said: string, idea?: string): Realm {
  const key = `${p.skill}:${idea ?? '?'}`, n = realm.ideas?.[key]?.[0] ?? 0;
  const next: Realm = { ...realm, ideas: { ...realm.ideas, [key]: [n + 1, realm.day] } };
  if (idea || p.entry === 'choice') return next;
  return { ...next, strange: [...(realm.strange ?? []), { s: p.skill, r: p.rung, ask: p.sort?.brief ?? p.ask, said: p.sort ? said : said.slice(0, 20), day: realm.day }].slice(-STRANGE_KEPT) };
}

const WON: Record<WinBack, number> = { right: 0, missed: 1, skipped: 2 };
/** How a win-back went. A twin that was tried is a math move of its own. */
export function noteWin(realm: Realm, s: SkillId, won: WinBack): Realm {
  const row = [...(realm.wins?.[s] ?? [0, 0, 0])];
  row[WON[won]] += 1;
  const next = { ...realm, wins: { ...realm.wins, [s]: row } };
  return won === 'skipped' ? next : countMove(next);
}

/** A right fraction answer, and how it got to simplest form (M3v): counted apart, and the ladder never sees it. */
export const FORM_STEPS = ['already', 'alone', 'hinted', 'shown'] as const;
export const countForm = (realm: Realm, how: (typeof FORM_STEPS)[number]): Realm => ({ ...realm, forms: FORM_STEPS.map((x, k) => (realm.forms?.[k] ?? 0) + (x === how ? 1 : 0)) });

/** The day ends with a win-back still on offer: the problem counts as missed, and its twin as skipped. */
export function closeTried(realm: Realm, packs: string[] = packsOf(realm)): Realm {
  if (realm.tried?.day !== realm.day) return realm;
  let r = realm;
  const cards = { ...realm.tried.cards };
  for (const [key, t] of Object.entries(cards)) {
    if (t.done || t.misses < 2 || !t.skill || !t.rung) continue;
    r = t.rung === rungFor(r, t.skill, packs) ? recordMove(r, t.skill, 'missed', t.idea, packs, 'skipped').realm : tallyMove(r, t.skill, t.rung, 'missed');
    r = noteWin(r, t.skill, 'skipped');
    cards[key] = { ...t, done: true };
  }
  return r === realm ? realm : { ...r, tried: { day: realm.day, cards } };
}

/** Mistakes the student has fixed: right on the second try, or won back. */
export function mistakesFixed(realm: Realm): number {
  return Object.values(realm.tally).flat().reduce((n, row) => n + row[1], 0) + Object.values(realm.wins ?? {}).reduce((n, w) => n + (w?.[0] ?? 0), 0);
}

/**
 * Math moves a game day, to the nearest tenth: the average over the last 7 full days (or as many as were
 * counted: `days`, 0 when the count starts today), and since day 1. A day with no math counts as a day.
 */
export function mathPace(realm: Realm): { week: Q; all: Q; days: number } {
  const from = realm.dayMovesFrom ?? 1, past = realm.day - 1; // today isn't over yet
  const on = (day: number) => realm.dayMoves?.[day - from] ?? 0;
  const total = realm.mathMoves ?? movesSoFar(realm);
  const days = Math.max(0, Math.min(7, realm.day - from));
  let week = 0;
  for (let d = realm.day - days; d < realm.day; d++) week += on(d);
  const tenth = (n: number, k: number) => Q.of(Math.floor((20 * n + k) / (2 * k)), 10); // n ÷ k, rounded to tenths, in whole numbers only
  return { week: tenth(week, Math.max(1, days)), all: past ? tenth(total - on(realm.day), past) : tenth(total, 1), days };
}

/* ---------------------------------------------------------------- foundations and claims */

/** A foundation (design doc §3, §11a): a multiplying problem from the student's own rung. The area model is the build plan. */
export function foundationProblem(realm: Realm, buildingIndex: number, packs: string[] = DEFAULT_PACKS, at?: At): Problem {
  return generate('mulw', at?.rung ?? rungFor(realm, 'mulw', packs), salted(daySeed(realm, 0xf0d + buildingIndex * 131), at));
}

/**
 * A foundation's skill: decimals (mulw), or, once Lesson 20 has begun, fractional sides (farea, KY.5.NF.4b), whichever was
 * practiced longest ago [Sean 12/23, 7:30 PM: "a sensible skill to incorporate into building problems since those typically
 * do an area problem for the foundation"].
 */
export function foundationAsks(realm: Realm, buildingIndex: number, packs: string[] = DEFAULT_PACKS, at?: At): { skill: SkillId; problem: Problem } {
  const open = openSkills(packs), skill = leastPracticed(realm, (['mulw', 'farea'] as SkillId[]).filter((s) => open.includes(s)), 0xf0d)[0] ?? 'mulw';
  if (skill === 'mulw') return { skill, problem: foundationProblem(realm, buildingIndex, packs, at) };
  return { skill, problem: generate(skill, at?.rung ?? rungFor(realm, skill, packs), salted(daySeed(realm, 0xf0a + buildingIndex * 131), at)) };
}

/** The story line for a foundation, using the problem's own numbers (a × b). */
export function foundationStory(p: Problem, name: string): string {
  const [a, b] = p.spec.args;
  return a.includes('.') || !b.includes('.')
    ? `The ${name}’s foundation is ${a} yards by ${b} yards. What is its area in square yards?`
    : `The crew lays the ${name}’s foundation in ${a} sections. Each section covers ${b} square yards. How many square yards in all?`;
}

/**
 * A big build's beams and roof (M2w) [Sean 12/23]: adding or taking away fractions for the beams (KY.5.NF.1), and
 * decimals for the roof (KY.5.NBT.7), at the student's own step. Since M3k, once their lessons begin, the beams also bring
 * fraction stories (NF.6) and the roof rows of little tiles (NF.7), because these parts used to ask only Unit 2's math. The
 * wall's towers still count stone in decimals. With a pack closed, that part multiplies instead.
 */
export function partProblem(realm: Realm, part: 'beams' | 'roof' | 'towers', packs: string[] = DEFAULT_PACKS, at?: At): { skill: SkillId; problem: Problem } {
  const open = openSkills(packs), want: SkillId[] = part === 'beams' ? ['fadd', 'fword'] : part === 'roof' ? ['addsub', 'udiv'] : ['addsub'], skill = leastPracticed(realm, want.filter((s) => open.includes(s)), part === 'beams' ? 0xbea3 : 0x400f)[0] ?? 'mulw';
  return { skill, problem: generate(skill, at?.rung ?? rungFor(realm, skill, packs), salted(daySeed(realm, part === 'beams' ? 0xbea3 : 0x400f), at)) };
}

/** What the crew is doing with those numbers. Beams are short of a yard on the early steps, and a few yards on the later ones. */
export function partStory(p: Problem, part: 'beams' | 'roof' | 'towers', name: string): string {
  const [a, b] = p.spec.args, yards = (x: string) => (x.includes('/') && !x.includes(' ') ? `${x} of a yard` : `${x} yards`);
  if (p.skill === 'mulw') return foundationStory(p, name).replace('foundation', part === 'beams' ? 'floor' : part === 'towers' ? 'stonework' : part);
  if (part === 'towers') { // the wall's second level (M2z)
    return p.spec.op === 'add' ? `The first tower takes ${a} tons of stone, and the second takes ${b} tons. How many tons do both towers take?`
      : `The towers take ${a} tons of stone, and ${b} tons are here already. How many tons still have to come?`;
  }
  if (part === 'beams') {
    return p.spec.op === 'add' ? `The crew joins two pieces of wood end to end: ${yards(a)} and ${yards(b)}. How long is the beam they make?`
      : `A piece of wood is ${yards(a)} long. The crew saws off ${yards(b)}. How long is the beam that’s left?`;
  }
  return p.spec.op === 'add' ? `One cart brings ${a} tons of roof tiles, and another cart brings ${b} tons. How many tons of tiles did they bring?`
    : `The roof takes ${a} tons of tiles, and ${b} tons are up already. How many tons still have to go up?`;
}

/**
 * Claiming a resource spot: the numbers a scout brings back from a sawmill or a stone pit (a trail to
 * round, a tally to read, stacks of 10 or 100 to count, loads to share, land to measure), the least recently practiced
 * first. Its story: claimStory (orders.ts).
 */
export function claimProblem(realm: Realm, spot: number, packs: string[] = DEFAULT_PACKS, at?: At): { skill: SkillId; problem: Problem } {
  const open = openSkills(packs), skill = leastPracticed(realm, (['round', 'pv', 'p10', 'divd', 'share', 'farea', 'scale', 'fword', 'udiv'] as SkillId[]).filter((s) => open.includes(s)), 0xc1a)[0] ?? 'round';
  return { skill, problem: generate(skill, at?.rung ?? rungFor(realm, skill, packs), salted(daySeed(realm, 0xc1a + spot * 37), at)) };
}

/* ---------------------------------------------------------------- Hank's offers */

/**
 * Two offers for a trade: a comparing problem (KY.5.NBT.3b) from the student's own rung, chosen so
 * both offers land in the trade's band (2.something gold for wood, and so on), with "less" for
 * buying and "greater" for selling. Money stops at copper, so a student on the thousandths rung
 * compares hundredths here; thousandths stay in the morning reports.
 */
export function dealProblem(realm: Realm, kind: TradeId, packs: string[] = DEFAULT_PACKS): Problem {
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
export function offers(p: Problem, kind: TradeId): { a: Q; b: Q; better: Q; worse: Q } {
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
export function hankPitch(realm: Realm, kind: TradeId, p: Problem): { line: string; tricky: boolean } {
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
