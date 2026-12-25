/**
 * Verde · Insight: catch the advisor's mistake, and say why (M3a) [Sean 12/22].
 *
 * Every other day at most, an advisor has "already worked it out": the student checks finished work instead of
 * solving a problem, so the math dose doesn't grow. It's wrong about half the time [Sean], so neither answer is safe
 * to guess. If the student finds a mistake, they work out the right answer and say what went wrong. A card always
 * ends with the right work on screen.
 *
 * Which steps [Sean]: ones the student has passed. Once they catch at least 3 in 4 of the last 8 pieces of wrong work,
 * advisors also bring work from the step the student is on. The ladder never moves here, either way, and these
 * problems are counted apart from the rest (Claude's call): checking someone's work isn't solving a problem.
 *
 * What it earns: 1 Insight for the right call, whichever call that is, so there's no reason to lean one way, and 1
 * more for saying what went wrong. Sharp Ear doubles what a catch earns. What it buys [Sean]: one-time favors from
 * the four advisors, nothing lasting. What's left is always earned − spent, worked out from the counts, never stored.
 *
 * Why [design doc §7e]: middle schoolers who found and fixed mistakes in decimal problems beat plain problem solving
 * a week later (Adams et al. 2014, McLaren et al. 2015). The gate: if the same idea shows up in a student's own
 * answers as often after as before, drop it (`beforeAfter`). Claude's numbers. No screen code.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { CLAIM_SKILLS, makeClaim, type Claim } from '../math/claims';
import { DEFAULT_PACKS, SKILLS, rungCaps } from '../math/skills';
import type { Problem, SkillId } from '../math/problem';
import type { RulerChoice } from './data';
import { distance, idx, packBits, unpackBits, COLS, ROWS, type Hex } from './island';
import { countMove, skillState, stepsPassed, type Advisor } from './mathmove';
import { isOpen } from './opens';
import { magicOf } from './magic';
import { spell } from './spells';
import { festivalProblem, type Realm } from './realm';

/** From one check to the next, at least this many days. */
export const CHECK_GAP = 2;
/** What a favor costs, in Insight. */
export const FAVOR_COST = 3;
/** How many of the latest pieces of wrong work count for the gate, and how many of them have to be caught [Sean 12/22: 3 in 4]. */
export const GATE = { of: 8, caught: 6 };
/** Past the gate, how many checks in 4 come from the step the student is on. The rest stay on steps they've shown they can do [Sean 12/23: "for the most part"]. */
export const NEW_STEP = 1;

/** Today's piece of work: which card it's on, and enough to make it again if the student leaves and comes back. */
export interface CheckToday { day: number; at: string; skill: SkillId; rung: number; salt: number; idea: string | null; call?: Call; done?: true }
export type Call = 'right' | 'wrong';
export interface InsightLog {
  next: number; // the first day another check can come
  today?: CheckToday;
  coins: string; // the last few, r (right work) or w, so neither one runs on
  right: [number, number]; // right work: trusted, doubted
  wrong: [number, number]; // wrong work: caught, trusted
  fixed: [number, number, number]; // caught: put right on the first try (or after 💡), on the second, or not
  why: [number, number]; // what went wrong: named, or not
  last: string; // the latest pieces of wrong work: c (caught) or t (trusted)
  skills: Partial<Record<SkillId, [number, number]>>; // calls that were right, and calls that weren't
  ideas: Record<string, [number, number, number]>; // "skill:idea" the first time an advisor made it: the day, how often the student had, in how many problems
  spent: Partial<Record<Advisor, number>>; // favors, by who gave them
  owed?: Partial<Record<'hank' | 'bb', true>>; // paid for, and waiting for the next trade or festival
}
export const newInsight = (): InsightLog => ({ next: 0, coins: '', right: [0, 0], wrong: [0, 0], fixed: [0, 0, 0], why: [0, 0], last: '', skills: {}, ideas: {}, spent: {} });
const logOf = (r: Realm): InsightLog => r.insight ?? newInsight();
const withLog = (r: Realm, x: Partial<InsightLog>): Realm => ({ ...r, insight: { ...logOf(r), ...x } });

/* ---------------------------------------------------------------- which work, and when */

/**
 * The student has caught enough of the latest mistakes to check work from the step they're on [Sean 12/22]. A student
 * who calls everything wrong would catch them all, so they also have to trust right work more often than not (Claude's call).
 */
export const sharpEnough = (r: Realm): boolean => {
  const { last, right: [trusted, doubted] } = logOf(r), l = last.slice(-GATE.of);
  return l.length === GATE.of && [...l].filter((c) => c === 'c').length >= GATE.caught && trusted > doubted;
};

/** The steps an advisor's work can come from: ones this student has passed and isn't practicing again, and later the one they're on. */
export function checkRungs(r: Realm, s: SkillId, packs: string[] = DEFAULT_PACKS): number[] {
  const cap = Math.min(rungCaps(packs)[s], SKILLS[s].rungs.length), now = skillState(r, s).rung, passed = stepsPassed(r, s), out: number[] = [];
  for (let n = 1; n <= Math.min(passed, cap); n++) if (n < now || passed >= SKILLS[s].rungs.length) out.push(n);
  if (sharpEnough(r) && now <= cap && !out.includes(now)) out.push(now);
  return out;
}

const seedOf = (r: Realm, at: string): number => { let k = (r.seed ^ Math.imul(r.day, 0x2f6b)) >>> 0; for (const c of at) k = Math.imul(k ^ c.charCodeAt(0), 0x01000193) >>> 0; return k || 1; };

/** Mistakes this student's own answers have fit, in one skill: an advisor makes those more often than the others. */
const ownIdeas = (r: Realm, s: SkillId): string[] => Object.keys(r.ideas ?? {}).filter((k) => k.startsWith(`${s}:`) && !k.endsWith('?')).map((k) => k.slice(s.length + 1));

/**
 * The advisor's work for a card, if this is the card that has some today. `make` builds the card's problem on a step,
 * with different numbers for each salt, or gives null when they don't fit. The same card gives the same work all day.
 */
export function checkFor<T extends { problem: Problem }>(r: Realm, at: string, skill: SkillId, make: (rung: number, salt: number) => T | null, packs: string[] = DEFAULT_PACKS): { realm: Realm; made: T; claim: Claim } | null {
  if (!isOpen(r, 'insight') || !CLAIM_SKILLS.includes(skill)) return null;
  const log = logOf(r), t = log.today, build = (rung: number, salt: number, idea: string | null | undefined): { made: T; claim: Claim } | null => {
    const made = make(rung, salt);
    if (!made || made.problem.skill !== skill || made.problem.rung !== rung) return null;
    const claim = makeClaim(made.problem, idea !== null, (seedOf(r, at) + salt * 7919) >>> 0, ownIdeas(r, skill), idea ?? undefined);
    return claim && { made, claim };
  };
  if (t?.day === r.day) {
    if (t.at !== at || t.done || t.skill !== skill) return null;
    const x = build(t.rung, t.salt, t.idea);
    return x && { realm: r, ...x };
  }
  if (r.day < log.next) return null;
  const rungs = checkRungs(r, skill, packs);
  if (!rungs.length) return null;
  const g = rng(seedOf(r, at)), known = rungs.filter((n) => n <= stepsPassed(r, skill)), fresh = known.length < rungs.length && g.int(1, 4) <= NEW_STEP;
  if (!fresh && !known.length) return null; // nothing here they've shown they can do
  const rung = fresh ? Math.max(...rungs) : g.chance(0.5) ? Math.max(...known) : g.pick(known), run = /(.)\1\1$/.exec(log.coins)?.[1];
  const wrong = run ? run === 'r' : g.chance(0.5); // never four in a row
  for (let salt = 0; salt < 60; salt++) {
    const x = build(rung, salt, wrong ? undefined : null);
    if (!x) continue;
    return { ...x, realm: withLog(r, { next: r.day + CHECK_GAP, today: { day: r.day, at, skill, rung, salt, idea: x.claim.idea ?? null } }) };
  }
  return null;
}

/** The student's call, kept if they step away from the card. */
export const keepCall = (r: Realm, call: Call): Realm => { const t = logOf(r).today; return t?.day === r.day ? withLog(r, { today: { ...t, call } }) : r; };

/* ---------------------------------------------------------------- how it went */

/** `fix`: how putting it right went, when the student had to. `named`: they said what went wrong. */
export interface Checked { call: Call; right: boolean; fix?: 'first' | 'second' | 'missed'; named?: boolean }
/** The student made the right call: trusted right work, or caught wrong work. */
export const goodCall = (c: Checked): boolean => (c.call === 'right') === c.right;

/** Problems this student has done in a skill, away from Insight. */
const done = (r: Realm, s: SkillId): number => (r.tally[s] ?? []).reduce((n, row) => n + row[0] + row[1] + row[2] + row[3], 0);

/** Count how a check went. It's one math move; the ladder and the tally stay as they were. */
export function noteCheck(r0: Realm, s: SkillId, c: Checked, idea?: string): Realm {
  const r = countMove(r0), log = logOf(r), good = goodCall(c), up = <T extends number[]>(x: T, i: number): T => x.map((n, k) => n + (k === i ? 1 : 0)) as T;
  const key = `${s}:${idea}`, row = log.skills[s] ?? [0, 0];
  return withLog(r, {
    coins: (log.coins + (c.right ? 'r' : 'w')).slice(-3),
    ...(c.right ? { right: up(log.right, good ? 0 : 1) } : { wrong: up(log.wrong, good ? 0 : 1), last: (log.last + (good ? 'c' : 't')).slice(-GATE.of) }),
    ...(!c.right && good && c.fix ? { fixed: up(log.fixed, ['first', 'second', 'missed'].indexOf(c.fix)) } : {}),
    ...(c.named === undefined ? {} : { why: up(log.why, c.named ? 0 : 1) }),
    skills: { ...log.skills, [s]: up(row as [number, number], good ? 0 : 1) },
    ...(idea && !log.ideas[key] ? { ideas: { ...log.ideas, [key]: [r.day, r.ideas?.[key]?.[0] ?? 0, done(r, s)] } } : {}),
    ...(log.today?.day === r.day ? { today: { ...log.today, done: true } } : {}),
  });
}

/** What one check earns, and how to say it. */
export function earned(c: Checked, ruler: RulerChoice): { n: number; parts: string[]; double: boolean } {
  const parts = [...(goodCall(c) ? [c.right ? 'for checking good work' : 'for catching the mistake'] : []), ...(c.named ? ['for saying what went wrong'] : [])], double = !c.right && ruler.talents.includes('sharp-ear') && parts.length > 0;
  return { n: parts.length * (double ? 2 : 1), parts, double };
}
/** "👁️ 1 for catching the mistake + 1 for saying what went wrong = 2 Insight." Then what the student has now. */
export function earnedLine(c: Checked, ruler: RulerChoice, had: number): string {
  const e = earned(c, ruler);
  if (!e.n) return '';
  const sum = e.parts.length > 1 ? `1 ${e.parts[0]} and 1 ${e.parts[1]}: 1 + 1 = 2 Insight.` : `1 Insight ${e.parts[0]}.`;
  return `${sum}${e.double ? ` Sharp Ear doubles it: ${e.parts.length} × 2 = ${e.n}.` : ''} You have ${had} + ${e.n} = ${had + e.n}.`;
}

/* ---------------------------------------------------------------- what's left, and what it buys */

export interface Earnings { trusted: number; caught: number; named: number; times: number; total: number; favors: number; left: number }
/** Everything earned and spent so far. A right call on right work earns 1; a catch and naming its mistake earn 1 each, doubled by Sharp Ear. */
export function insightOf(r: Realm, ruler: RulerChoice): Earnings {
  const l = logOf(r), times = ruler.talents.includes('sharp-ear') ? 2 : 1, favors = Object.values(l.spent).reduce((a, b) => a + (b ?? 0), 0), total = l.right[0] + times * (l.wrong[0] + l.why[0]);
  return { trusted: l.right[0], caught: l.wrong[0], named: l.why[0], times, total, favors, left: Math.max(0, total - favors * FAVOR_COST) };
}

/** Hank's favor on one trade, BB's off one festival, how far Rusty's scouts go from the spot the student picks, and what Cornelius adds to a charge. */
export const FAVOR = { hank: Q.of(1, 2), bb: Q.int(1), rusty: 8, cornelius: 6 };
export const FAVORS: Record<Advisor, { icon: string; what: string; short: string; where: string }> = {
  hank: { icon: '🧺', what: '0.5 gold better on your next trade', short: '0.5 gold better, next trade', where: 'at Hank’s market' },
  rusty: { icon: '🗺️', what: `his scouts clear the fog ${FAVOR.rusty} hexes out from any spot you pick`, short: 'Clear fog anywhere', where: 'on the map' },
  bb: { icon: '🎪', what: '1 gold off your next festival', short: '1 gold off, next festival', where: 'where you tap a town’s mood' },
  cornelius: { icon: '✨', what: `${FAVOR.cornelius} more charge for the spell you’re casting, right now`, short: `${FAVOR.cornelius} more charge now`, where: 'at the Lore Tree' },
};

/** The hexes of fog Rusty's scouts would clear from a spot on the map (M3k) [Sean 12/24: "targeted on the map rather than around the ruler"]. */
export const fogAt = (r: Realm, h: Hex): number[] => {
  const seen = unpackBits(r.explored), out: number[] = [];
  for (let y = Math.max(0, h.y - FAVOR.rusty); y <= Math.min(ROWS - 1, h.y + FAVOR.rusty); y++) for (let x = Math.max(0, h.x - FAVOR.rusty); x <= Math.min(COLS - 1, h.x + FAVOR.rusty); x++) if (distance(h, { x, y }) <= FAVOR.rusty && !seen.has(idx({ x, y }))) out.push(idx({ x, y }));
  return out;
};

/** Why this advisor can't do a favor now, or null. */
export function favorProblem(r: Realm, ruler: RulerChoice, who: Advisor): string | null {
  if (!isOpen(r, 'insight')) return 'Not yet.';
  if ((who === 'hank' || who === 'bb') && logOf(r).owed?.[who]) return who === 'hank' ? 'Hank already owes you one.' : 'BB already owes you one.';
  if (who === 'rusty' && unpackBits(r.explored).size >= COLS * ROWS) return 'There’s no fog left to clear.';
  if (who === 'cornelius' && !magicOf(r).charging) return 'No spell is charging.';
  if (who === 'cornelius' && magicOf(r).charging!.done >= magicOf(r).charging!.need) return 'This spell is ready already. It takes hold tonight.';
  if (who === 'bb' && festivalProblem(r)) return festivalProblem(r);
  const left = insightOf(r, ruler).left;
  return left < FAVOR_COST ? `A favor takes ${FAVOR_COST} Insight, and you have ${left}.` : null;
}

/** Spend the Insight. Rusty and Cornelius do theirs at once; Hank and BB owe one until the next trade or festival. `at`: where Rusty's scouts look. */
export function askFavor(r: Realm, ruler: RulerChoice, who: Advisor, at?: Hex): { realm: Realm; line: string } {
  const problem = favorProblem(r, ruler, who) ?? (who === 'rusty' && !(at && fogAt(r, at).length) ? 'There’s no fog there. Pick a darker spot.' : null);
  if (problem) throw new Error(problem);
  const had = insightOf(r, ruler).left, log = logOf(r), left = `👁️ ${had} − ${FAVOR_COST} = ${had - FAVOR_COST} Insight left.`;
  const paid = withLog(r, { spent: { ...log.spent, [who]: (log.spent[who] ?? 0) + 1 }, ...(who === 'hank' || who === 'bb' ? { owed: { ...log.owed, [who]: true } } : {}) });
  if (who === 'rusty') {
    const fog = fogAt(r, at!), seen = unpackBits(r.explored);
    for (const i of fog) seen.add(i);
    return { realm: { ...paid, explored: packBits(seen) }, line: `🗺️ Rusty’s scouts cleared the fog from ${fog.length} ${fog.length === 1 ? 'hex' : 'hexes'}. ${left}` };
  }
  if (who === 'cornelius') {
    const m = magicOf(r), c = m.charging!, to = Math.min(c.need, c.done + FAVOR.cornelius), s = spell(c.spell)!;
    return { realm: { ...paid, magic: { ...m, charging: { ...c, done: to } } }, line: `✨ Cornelius lends a hand with ${s.name}: ${c.done} + ${to - c.done} = ${to} of ${c.need} charged.${to >= c.need ? ' It takes hold tonight.' : ''} ${left}` };
  }
  return { realm: paid, line: who === 'hank' ? `🧺 Hank owes you one: your next trade comes out 0.5 gold better. ${left}` : `🎪 BB owes you one: your next festival costs 1 gold less. ${left}` };
}

/** Hank or BB owes the student one. */
export const isOwed = (r: Realm, who: 'hank' | 'bb'): boolean => !!logOf(r).owed?.[who];
/** The favor has been used. */
export function useOwed(r: Realm, who: 'hank' | 'bb'): Realm {
  const owed = { ...logOf(r).owed };
  delete owed[who];
  return withLog(r, { owed: Object.keys(owed).length ? owed : undefined });
}

/* ---------------------------------------------------------------- for the teacher view */

/** Did seeing a mistake help? For each one an advisor has made: how often the student's own answers fit it, before the first time and since, out of how many problems in that skill. */
export function beforeAfter(r: Realm): { skill: SkillId; idea: string; day: number; before: [number, number]; since: [number, number] }[] {
  return Object.entries(logOf(r).ideas).map(([key, [day, had, of]]) => {
    const [skill, idea] = key.split(':') as [SkillId, string];
    return { skill, idea, day, before: [had, of] as [number, number], since: [Math.max(0, (r.ideas?.[key]?.[0] ?? 0) - had), Math.max(0, done(r, skill) - of)] as [number, number] };
  }).sort((a, b) => b.before[0] + b.since[0] - a.before[0] - a.since[0]);
}

/** Is this what a save's Insight should look like? */
export function insightProblem(v: unknown): boolean {
  const l = v as InsightLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0, row = (x: unknown, n: number) => Array.isArray(x) && x.length === n && x.every(whole);
  const skill = (k: string) => k in SKILLS, who = ['hank', 'rusty', 'bb', 'cornelius'];
  if (!l || typeof l !== 'object' || !whole(l.next) || !/^[rw]{0,3}$/.test(l.coins) || !/^[ct]{0,8}$/.test(l.last)) return true;
  if (!row(l.right, 2) || !row(l.wrong, 2) || !row(l.fixed, 3) || !row(l.why, 2)) return true;
  if (!l.skills || !Object.entries(l.skills).every(([k, x]) => skill(k) && row(x, 2)) || !l.ideas || !Object.entries(l.ideas).every(([k, x]) => /^[a-z0-9]+:[a-z0-9-]+$/.test(k) && skill(k.split(':')[0]) && row(x, 3))) return true;
  if (!l.spent || !Object.entries(l.spent).every(([k, n]) => who.includes(k) && whole(n)) || (l.owed !== undefined && !Object.entries(l.owed).every(([k, y]) => (k === 'hank' || k === 'bb') && y === true))) return true;
  const t = l.today;
  return t !== undefined && !(t && whole(t.day) && typeof t.at === 'string' && /^[a-z0-9:-]{1,40}$/.test(t.at) && skill(t.skill) && whole(t.rung) && t.rung >= 1 && t.rung <= 5 && whole(t.salt) && (t.idea === null || /^[a-z0-9-]{1,40}$/.test(t.idea)) && (t.call === undefined || t.call === 'right' || t.call === 'wrong') && (t.done === undefined || t.done === true));
}
