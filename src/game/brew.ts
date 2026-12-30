/**
 * Verde · Cornelius's potion room: the story with its parts marked (M4e; no screen code: brewview.ts draws it).
 *
 * The idea is a friend of Sean's, Cody, who's in the Credits for game design support [12/30, 1:10 PM: "Thought about doing a potion mixing /
 * spell research / enchantment angle with it?"; "make carving up the sentence the core mechanic. Flag important bits… then find the right recipe
 * and plug them into it"]. Before a spell is cast, its story is written on the parchment. The student taps the parts the potion needs: the two
 * amounts, and **the whole phrase that tells what happens**. One more part doesn't belong. Then one crystal, + − × or ÷, goes between the two
 * ingredients, and it all pours in.
 *
 * **Never a key word** [Sean 12/30, 1:12 PM: "Agreed on avoiding keyword habit, and making it whole phrases could help scaffold the skill"].
 * "More" can add or subtract; "the same amount in each" next to "into 4 vials" can only be sharing. So the violet part is always a phrase.
 *
 * A line's marks: [a …] and [b …] hold the problem's two numbers, [h …] what happens, and [x] a sentence that doesn't matter, from EXTRAS.
 * Everything outside the marks is there to read, and can't be tapped.
 */
import type { Problem, SkillId } from '../math/problem';
import { generate, twinOf } from '../math/generators';
import { rng } from '../math/rng';
import { DEFAULT_PACKS } from '../math/skills';
import { castingProblem, daySeed, leastPracticed, openSkills, rungFor, salted, type At } from './mathmove';
import type { Realm } from './realm';
import { PIECES_AT } from './fractales';
import { STORY_OPERATION, sortOfTale, storied, tellFrom, wordsFrom, written, type Tale, type Words } from './tales';

export const JARS = ['moonwater', 'starlight', 'dew', 'honey', 'juice', 'firefly', 'rain', 'petals', 'powder', 'sand', 'vials', 'cup'] as const;
export type JarId = (typeof JARS)[number];
export const JAR_NAME: Record<JarId, string> = {
  moonwater: 'moonwater', starlight: 'starlight', dew: 'morning dew', honey: 'honey', juice: 'berry juice', firefly: 'firefly light', rain: 'rainwater', petals: 'rose petals',
  powder: 'mushroom powder', sand: 'silver sand', vials: 'glass vials', cup: 'a measuring cup',
};
export interface BrewLine extends Tale { jars: [JarId, JarId] } // what stands on the shelf for {a} and for {b}
export type Role = 'a' | 'b' | 'h' | 'x';
/** A piece of the story. `num`: a number in it, which waits under a leaf on the early steps. */
export interface Part { role: Role | null; bits: (string | { num: string })[] }
export interface Brew { parts: Part[]; jars: [JarId, JarId] }

const line = (on: string, kind: Tale['kind'], jars: [JarId, JarId], text: string, unit: string, when?: Tale['when']): BrewLine => ({ on, kind, jars, text, unit, when });
const STAR = { whole: 'the starlight', unit: 'cup', it: 'it' };

/** Every line makes sense with every number its step makes (0.4 of an ounce to 49 jars), and is read aloud with real numbers in it before it goes in. */
export const BREWS: Partial<Record<SkillId, BrewLine[]>> = {
  addsub: [
    line('add', 'join', ['moonwater', 'starlight'], 'Cornelius starts with [a {a} ounces of moonwater]. [x] [h Then he pours in] [b {b} ounces of starlight]. How many ounces are in the pot?', 'ounces'),
    line('add', 'join', ['dew', 'rain'], 'The pot caught [a {a} ounces of dew] last night. Then [b {b} ounces of rain] [h fell in on top of it]. [x] How many ounces are in the pot now?', 'ounces'),
    line('sub', 'part', ['juice', 'cup'], 'The pot holds [a {a} ounces of berry juice]. [x] While Cornelius reads, [b {b} ounces] [h boil away into steam]. How many ounces are left?', 'ounces'),
    line('sub', 'compare', ['dew', 'honey'], 'Cornelius has [a {a} ounces of dew] and [b {b} ounces of honey]. [h He compares the two jars]. [x] How many more ounces of dew does he have?', 'ounces'),
  ],
  fadd: [
    line('add', 'join', ['moonwater', 'starlight'], 'Cornelius starts with [a {a:cup} of moonwater]. [x] [h Then he stirs in] [b {b:cup} of starlight]. How many cups are in the pot?', 'cups'),
    line('add', 'join', ['juice', 'honey'], '[x] The pot has [a {a:cup} of berry juice] in it, and [b {b:cup} of honey] [h slides in to join it]. How many cups are in the pot now?', 'cups'),
    line('sub', 'part', ['starlight', 'cup'], 'The bottle holds [a {a:cup} of starlight]. [x] [h The spell uses up] [b {b:cup}]. How many cups are left in the bottle?', 'cups'),
    line('sub', 'compare', ['honey', 'juice'], 'Cornelius has [a {a:cup} of honey] and [b {b:cup} of juice]. [h He compares the two jars]. [x] How many more cups of honey does he have?', 'cups'),
  ],
  mulw: [
    line('groups', 'groups', ['vials', 'dew'], 'Cornelius empties [a {a} vials] into the pot. [h Each vial holds the same amount], [b {b} ounces of dew]. [x] How many ounces of dew is that?', 'ounces'),
    line('groups', 'groups', ['cup', 'petals'], 'A potion takes [a {a} scoops of petals]. [x] [h Every scoop weighs the same], [b {b} ounces]. How many ounces of petals does it take?', 'ounces'),
    line('by', 'groups', ['cup', 'honey'], 'Cornelius brews [a {a} quarts of potion]. [h Every quart takes the same amount], [b {b} ounces of honey]. [x] How many ounces of honey does he need?', 'ounces'),
  ],
  divd: [
    line('packs', 'split', ['firefly', 'vials'], 'Cornelius catches [a {a} sparks of firefly light]. [h He shares them equally] among [b {b} vials]. [x] How many sparks go in each vial?', 'sparks'),
    line('share', 'split', ['moonwater', 'vials'], 'Cornelius pours [a {a} ounces of moonwater] into [b {b} vials], [h the same amount in every one]. [x] How many ounces go in each vial?', 'ounces'),
    line('share', 'split', ['sand', 'cup'], '[x] Cornelius has [a {a} ounces of silver sand]. [h He splits it into equal piles], [b {b} piles] in all. How many ounces are in each pile?', 'ounces'),
    line('fit', 'split', ['rain', 'vials'], 'Cornelius has [a {a} ounces of rainwater]. [h He fills as many vials as he can], with [b {b} ounces in each vial]. [x] How many vials does he fill?', 'vials'),
  ],
  share: [
    line('fair', 'split', ['honey', 'cup'], 'Cornelius has [a {a} cups of honey]. [x] [h He pours it equally] into [b {b} pots]. How many cups of honey go in each pot?', 'cups'),
    line('fair', 'split', ['powder', 'vials'], 'Cornelius puts [a {a} cups of mushroom powder] into [b {b} jars], [h the same amount in every one]. [x] How many cups go in each jar?', 'cups'),
  ],
  fmul: [
    line('times', 'groups', ['cup', 'petals'], 'Cornelius drops [a {a} scoops of petals] into the pot. [h Each scoop is the same size], [b {b:cup}]. [x] How many cups of petals is that?', 'cups'),
    ...['some', 'much', 'piece'].map((on) => line(on, 'of', ['cup', 'starlight'], 'Cornelius has [b {b:cup} of starlight]. [x] [h The spell takes only a part]: [a {a} of it]. How many cups does the spell take?', 'cups')),
  ],
  fword: [
    { ...line('of', 'of', ['cup', 'starlight'], 'Cornelius has [b {b:cup} of starlight]. [x] [h The spell takes only a part]: [a {a} of it]. How many cups does the spell take?', 'cups'), about: STAR },
    { ...line('left', 'part', ['starlight', 'cup'], 'Cornelius has [a {a:cup} of starlight]. [x] [h The spell uses up] [b {b:cup}]. How many cups are left?', 'cups'), about: STAR },
    line('join', 'join', ['moonwater', 'dew'], 'Cornelius starts with [a {a:cup} of moonwater]. [x] [h Then he stirs in] [b {b:cup} of dew]. How many cups are in the pot?', 'cups'),
    line('each', 'groups', ['cup', 'honey'], 'Cornelius brews [a {a} pots of potion]. [h Every pot takes the same amount], [b {b:cup} of honey]. [x] How many cups of honey does he need?', 'cups'),
  ],
  udiv: [
    line('fit', 'split', ['dew', 'vials'], 'Cornelius has [a {a:cup} of dew]. [h He fills as many vials as he can], with [b {b:cup} in each vial]. [x] How many vials does he fill?', 'vials'),
    line('deal', 'split', ['moonwater', 'vials'], 'There’s just [a {a:cup} of moonwater] left. [h Cornelius pours it equally] into [b {b} vials]. [x] How many cups go in each vial?', 'cups'),
    line('each', 'groups', ['vials', 'juice'], 'Cornelius fills [a {a} vials]. [x] [h Every vial takes the same amount], [b {b:cup} of juice]. How many cups of juice does he use?', 'cups'),
  ],
};
/** Fair shares told backward (step 5) have no plan, so they're only read. */
const BACKWARD: Tale[] = [
  { on: 'who', text: 'Cornelius pours {a} cups of honey equally into some pots, and each pot gets {b:cup}. How many pots are there?', unit: 'pots' },
  { on: 'what', text: 'Cornelius pours some honey equally into {a} pots, and each pot gets {b:cup}. How many cups of honey did he start with?', unit: 'cups' }];

/** Sentences that are true and don't matter. {x} is a number that isn't in the problem. */
export const EXTRAS: [text: string, xs: string[]][] = [
  ['Cornelius is {x} years old.', ['214', '197', '305']], ['The moon has been up for {x} hours.', ['2', '3', '4', '5']], ['His wooden spoon is {x} inches long.', ['14', '16', '18']], ['There are {x} books on the table.', ['7', '11', '15', '23']],
  ['The cauldron is {x} years old.', ['80', '125', '310']], ['His cat knocked over {x} candles.', ['2', '3', '5']], ['A mouse watches from the shelf.', []], ['The fire smells like cinnamon.', []], ['Cornelius hums his favorite song.', []],
];
/** On steps 1 and 2 about half have a number in them; after that nearly all do. */
function extraFor(p: Problem, seed: number): string {
  const r = rng((seed ^ 0xb4e3) >>> 0 || 1), its = p.spec.args.map(written), pool = EXTRAS.filter(([, xs]) => (xs.length > 0) === r.chance(0.75)), [text, xs] = r.pick(pool.length ? pool : EXTRAS), can = xs.filter((x) => !its.includes(x));
  return xs.length ? text.replace('{x}', r.pick(can)) : text;
}

const MARK = /\[([abhx])(?: ([^\]]*))?\]/g;
const plain = (marked: string): string => marked.replace(MARK, (_m, _k, t: string | undefined) => t ?? '').replace(/ {2,}/g, ' ').trim();
/** Its numbers, lifted out: the problem's own in [a] and [b], and whatever number an extra has. */
function bitsOf(text: string, role: Role | null, num: string | null): Part['bits'] {
  const n = num ?? (role === 'x' ? text.match(/\d[\d,]*/)?.[0] : null);
  const i = n ? text.indexOf(n) : -1;
  return i < 0 ? [text] : [text.slice(0, i), { num: n! }, text.slice(i + n!.length)].filter((x) => x !== '');
}

/** The line for this problem, filled in, with its marks still on. */
function told(p: Problem, seed: number): { words: Words; marked: string; line: BrewLine } | null {
  const on = sortOfTale(p), [a, b] = p.spec.args.map(rough), can = (BREWS[p.skill] ?? []).filter((t) => t.on === on && (!t.when || t.when(a, b)));
  if (!can.length) return null;
  const line = can[seed % can.length], text = line.text.replace('[x]', () => `[x ${extraFor(p, seed)}]`), words = tellFrom({ [p.skill]: [{ ...line, text }] }, p);
  return words?.ask ? { words, marked: words.ask, line } : null;
}
const rough = (x: string): number => { const m = x.match(/^(?:(\d+) )?(\d+)\/(\d+)$/); return m ? Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]) : Number(x); }; // only to choose a line

/** What Cornelius says for this problem, or null when he has no line for it. */
export function brewWords(p: Problem, seed: number): Words | null {
  const t = told(p, seed);
  if (t) return { ...t.words, ask: plain(t.marked) };
  if (p.skill === 'udiv') return wordsFrom(PIECES_AT.potion, p); // backward, and three stories to match
  return p.skill === 'share' ? wordsFrom(BACKWARD, p) : null;
}
/** The same story cut into its parts, for the parchment. */
export function brewOf(p: Problem, seed: number): Brew | null {
  const t = told(p, seed);
  if (!t) return null;
  const parts: Part[] = [], [a, b] = p.spec.args.map(written);
  let at = 0;
  for (const m of t.marked.matchAll(MARK)) {
    if (m.index! > at) parts.push({ role: null, bits: [t.marked.slice(at, m.index)] });
    const role = m[1] as Role;
    parts.push({ role, bits: bitsOf(m[2], role, role === 'a' ? a : role === 'b' ? b : null) });
    at = m.index! + m[0].length;
  }
  if (at < t.marked.length) parts.push({ role: null, bits: [t.marked.slice(at)] });
  return { parts, jars: t.line.jars };
}
export const partText = (x: Part): string => x.bits.map((b) => (typeof b === 'string' ? b : b.num)).join('');

/* ---------------------------------------------------------------- the casting card's problem */

/** What Cornelius's potions ask: whatever's been waiting longest of these, so his room sees all four operations from the first day [Sean 12/30, 10:00 AM: "live from the get go"]. */
export const POTIONS: SkillId[] = ['fadd', 'fest', 'scale', 'fword', 'udiv', 'addsub', 'mulw', 'divd', 'share', 'fmul'];
/** Estimating and scaling have no story to cut up, and few other places to come up, so one potion in three goes to them; once plans have begun, a student's first potion is a story. */
const NUMBERS: SkillId[] = ['fest', 'scale'];
function potionSkill(realm: Realm, packs: string[]): SkillId | undefined {
  const order = leastPracticed(realm, POTIONS.filter((s) => openSkills(packs).includes(s)), 0xca57), first = realm.plans && !realm.plans.read;
  return !first && order[0] && !NUMBERS.includes(order[0]) && rng(daySeed(realm, 0x9071) || 1).chance(1 / 3) ? order.find((s) => NUMBERS.includes(s)) ?? order[0] : order[0];
}
export interface Casting { skill: SkillId; problem: Problem; words?: (q: Problem) => Words | null; brew?: Brew | null; twin?: (idea: string | undefined, seed: number) => Problem }
export function castingAsk(realm: Realm, spellIndex: number, packs: string[] = DEFAULT_PACKS, at?: At): Casting {
  const skill = potionSkill(realm, packs);
  if (!skill || !BREWS[skill]) return castingProblem(realm, spellIndex, packs, at);
  const seed = salted(daySeed(realm, 0xca57 + spellIndex * 41), at), rung = at?.rung ?? rungFor(realm, skill, packs), words = (q: Problem) => brewWords(q, seed);
  let problem = generate(skill, rung, seed);
  for (let i = 1; i < 300 && !brewOf(problem, seed) && !(i > 40 && words(problem)); i++) problem = generate(skill, rung, (seed + i * 613) >>> 0);
  const twin = (idea: string | undefined, s: number): Problem => {
    const same = idea === STORY_OPERATION ? undefined : idea;
    let q = twinOf(problem, same, s);
    for (let i = 1; i < 40 && !words(q); i++) q = twinOf(problem, same, (s + i * 7919) >>> 0);
    return storied(q);
  };
  return { skill, problem: storied(problem), words, brew: brewOf(problem, seed), twin };
}
