/**
 * Verde · "Where does it live?" (M2o) [Sean 12/22: "go ahead with the number line"]: before solving, the
 * student taps where a number lives on a line with only its ends labeled, the way the class warm-up does.
 * After solving, the real spot drops onto the same line. Comparing, rounding and estimating fractions.
 *
 * Why: number lines are the best-supported tool Verde didn't have (design doc §7e). A number line game by
 * itself didn't carry over to comparing or computing, so the tap always belongs to a real problem.
 *
 * - The real spot never shows before the problem is settled, and the line's ends never give the answer:
 *   a rounding line is one place bigger than the place asked for (2.38 to the nearest tenth sits on 2 to 3).
 * - A tap costs nothing. Landing close (within a tenth of the line; two numbers, in the right order) earns a silver; Keen Eye doubles it.
 * - Taps are whole hundredths of the line, so where a pin sits and how far off it is are exact numbers.
 * - Two mix-ups shape it, both from Illustrative Mathematics' curated notes on KY.3.NF.2 (Learning Commons,
 *   pulled 12/22): using the whole 0-to-2 line as one whole, and counting tick marks instead of equal parts.
 *
 * M4c [Sean 12/29, 9:27 PM: "the number line stuff is currently some of the best math, and I would like to highlight it more, along
 * with expanding that pre work step of thinking about what a reasonable answer would look like… I would also like them tied into the
 * game's concrete elements more"]:
 *
 * - `landLine`: "About where will the answer land?", for the skills whose answer is worked out. Only where the game has something to
 *   stand on the line (scouting, a building's jobs, a potion): pinview.ts and pinscene.ts. Its landmarks sit in the same places
 *   whatever the answer is, so where they stand never gives it away.
 * - `partLine`: how far along a building or a spell is, from 0 to 1.
 * - A bull's-eye (within 2 hundredths of the line) pays two silvers.
 * - Lines with landmarks are easier, so their misses are counted apart (`land`): the first ten against the latest ten, and the paper
 *   number line, are about lines with only their ends labeled.
 *
 * No screen code here: pinview.ts draws it. tools/verify/verify_math.py works out every line and spot again.
 */
import { Q, truncTo } from '../math/rational';
import type { Problem, SkillId } from '../math/problem';
import { rng } from '../math/rng';
import type { RulerChoice } from './data';
import type { UnitId } from './army';
import { earn, storesText, type PinCounts, type PinRec, type Realm } from './realm';

export interface PinTarget {
  label: string; // on its flag: "2.38", "3/8", or "sum"
  name: string; // in a sentence: "2.38", "3/5 + 1/2"
  v: Q;
  exact: string; // the real spot's label: "1 1/10"
}
export interface PinLine {
  skill: SkillId;
  lo: Q;
  hi: Q;
  ends: [string, string];
  targets: PinTarget[];
  marks: { v: Q; label: string }[]; // equal parts, shown only with the real spots
  facts: string[]; // what the finished line shows
  decimal: boolean;
  land?: boolean; // a guess at where an answer will land, not a number to place
  scene?: PinScene;
}
/** Where the line lies: Rusty's trail, the building site, Cornelius's shelf, or a building or spell on its way (M4c). */
export type SceneKind = 'scout' | 'yard' | 'shelf' | 'lot';
/** Something standing at a number the student can count on: so many of the same monsters, the army, a slab of stone, a plank. */
export interface Landmark { v: Q; label: string; note: string; pic: 'pack' | 'army' | 'pad' | 'plank'; unit?: UnitId; n?: number }
export interface PinScene { kind: SceneKind; marks: Landmark[]; field?: string; who?: { pic: 'foe' | 'army'; unit: UnitId; n: number; name: string }[]; unit?: string; ends?: [string, string]; people?: 'hive' | 'bramble'; building?: string; now?: 1 | 2 | 3 | null }

/** A pin sits on one of these many steps along the line. */
export const PIN_STEPS = 100;
/** Close: within a tenth of the line's length. */
export const CLOSE = Q.of(1, 10);
/** A bull's-eye: within 2 hundredths of it. */
export const BULL = Q.of(1, 50);
const ZERO = Q.int(0), ONE = Q.int(1);
const gap = (a: Q, b: Q) => (a.gt(b) ? a.sub(b) : b.sub(a));
const plain = (s: string) => s.replace(/,/g, '');

/** Ten equal parts of a decimal line, each with its number. */
const tenParts = (lo: Q, hi: Q, places: number) => Array.from({ length: 11 }, (_, k) => { const v = lo.add(hi.sub(lo).mul(Q.of(k, 10))); return { v, label: v.toDecimal(k === 0 || k === 10 ? 0 : places) }; });

const decimalLine = (skill: SkillId, lo: Q, hi: Q, labels: string[], facts: string[]): PinLine => {
  const marks = tenParts(lo, hi, (hi.sub(lo).div(Q.int(10))).places() ?? 0);
  return { skill, lo, hi, ends: [lo.toDecimal(), hi.toDecimal()], targets: labels.map((s) => ({ label: s, name: s, v: Q.dec(plain(s)), exact: s })), marks, facts, decimal: true };
};

/**
 * Rounding: a line one place bigger than the place asked for, so its ends don't answer the problem.
 *
 * On step 4 (numbers with a 9 in them) that wasn't enough: 2.495 on a line from 2.4 to 2.5 has its answer, 2.50, written at the end, and every
 * problem did (M4f) [Sean 12/30]. So a line whose end would be the answer slides along until it isn't, and on step 4 most of the others slide too,
 * or a line from 2.43 to 2.53 would give away that something carries.
 */
function roundLine(p: Problem): PinLine | null {
  const [vStr, pStr] = p.spec.args, places = Number(pStr), v = Q.dec(plain(vStr));
  const long = places === 0 ? Q.int(10) : Q.scaled(1, places - 1), base = places === 0 ? Q.int(Math.floor(v.floor() / 10) * 10) : truncTo(v, places - 1), r = rng(Number(p.id.split('.').pop()) ^ 0x9119), ans = Q.fromJSON(p.answer.value!);
  const from = (slide: number) => (!slide ? base : base.add(long.mul(Q.of(v.sub(base).div(long).lt(Q.of(slide, 10)) ? slide - 10 : slide, 10)))), clear = (slide: number) => !from(slide).lt(ZERO) && !ans.eq(from(slide)) && !ans.eq(from(slide).add(long));
  const slides = (p.rung === 4 ? (clear(0) && r.chance(0.3) ? [0] : r.shuffle([3, 5, 7])) : [0, 5]).filter(clear), lo = from(slides[0] ?? 0), hi = lo.add(long); // (in tenths of the line)
  const { lo: a, hi: b } = p.model.data as { lo: string; hi: string }, da = gap(v, Q.dec(plain(a))), db = gap(v, Q.dec(plain(b)));
  const where = da.eq(db) ? `exactly halfway, and halfway rounds up to ${b}` : `closer to ${da.lt(db) ? a : b}`;
  return decimalLine('round', lo, hi, [vStr], [`${vStr} lives between ${a} and ${b}, ${where}.`]);
}

/** Comparing: both numbers on one line. A pair too close to tell apart by eye gets no line. */
function compareLine(p: Problem): PinLine | null {
  const [A, B] = p.spec.args, a = Q.dec(plain(A)), b = Q.dec(plain(B)), low = a.lt(b) ? a : b, high = a.lt(b) ? b : a;
  const apart = (lo: Q, hi: Q) => !high.sub(low).div(hi.sub(lo)).lt(Q.of(3, 100));
  const facts = a.eq(b) ? [`${A} and ${B} live in the same spot, so they’re equal.`] : [`Farther right is greater: ${a.gt(b) ? A : B} is to the right of ${a.gt(b) ? B : A}.`];
  const whole = Q.int(low.floor()), next = whole.add(ONE);
  if (a.eq(b) || (!high.gt(next) && apart(whole, next))) return decimalLine('cmp', whole, next, [A, B], facts);
  const tenth = truncTo(low, 1), after = tenth.add(Q.scaled(1, 1));
  if (!high.gt(after) && apart(tenth, after)) return decimalLine('cmp', tenth, after, [A, B], facts);
  const ten = Q.int(Math.floor(low.floor() / 10) * 10), more = ten.add(Q.int(10));
  return !high.gt(next) || high.gt(more) || !apart(ten, more) ? null : decimalLine('cmp', ten, more, [A, B], facts);
}

const HALVES = [ZERO, Q.of(1, 2), ONE, Q.of(3, 2), Q.int(2)];

/** Estimating: one fraction from 0 to 1, or a sum from 0 to 2. */
function estimateLine(p: Problem): PinLine | null {
  if (p.rung === 1) {
    const f = p.spec.args[0], [n, d] = f.split('/').map(Number);
    return {
      skill: 'fest', lo: ZERO, hi: ONE, ends: ['0', '1'], decimal: false,
      targets: [{ label: f, name: f, v: Q.of(n, d), exact: f }],
      marks: Array.from({ length: d + 1 }, (_, k) => ({ v: Q.of(k, d), label: k === 0 ? '0' : k === d ? '1' : `${k}/${d}` })),
      facts: [`Cut the line from 0 to 1 into ${d} equal parts. ${f} is ${n} ${n === 1 ? 'part' : 'parts'} from 0.`],
    };
  }
  const [s1, s2] = p.spec.args, sum = Q.parse(s1)!.add(Q.parse(s2)!), name = `${s1} + ${s2}`;
  if (!sum.lt(Q.int(2))) return null;
  const at = HALVES.find((m) => m.eq(sum)), under = HALVES.filter((m) => m.lt(sum)).at(-1)!, over = HALVES.find((m) => m.gt(sum))!;
  return {
    skill: 'fest', lo: ZERO, hi: Q.int(2), ends: ['0', '2'], decimal: false,
    targets: [{ label: 'sum', name, v: sum, exact: sum.toMixed() }],
    marks: HALVES.map((v) => ({ v, label: v.toMixed() })),
    facts: [at ? `${name} = ${sum.toMixed()}.` : `${name} = ${sum.toMixed()}, between ${under.toMixed()} and ${over.toMixed()}.`],
  };
}

/** The line for a problem, or null when it doesn't have one. */
export function pinLine(p: Problem): PinLine | null {
  try {
    return p.skill === 'round' ? roundLine(p) : p.skill === 'cmp' ? compareLine(p) : p.skill === 'fest' ? estimateLine(p) : null;
  } catch {
    return null; // a line must never stop the math
  }
}

/* ---------------------------------------------------------------- about where will the answer land? (M4c) */

const ENDS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
/** Where a guess's line ends: the first round number with room past the answer, or, a third of the time, the next one, so answers don't always sit on the right. `also`: the army, when it fits. */
function endFor(v: Q, seed: number, also?: Q): number | null {
  const fits = (n: number, x: Q) => !x.gt(Q.of(9 * n, 10)), k = ENDS.findIndex((n) => fits(n, v));
  if (k < 0 || k + 1 >= ENDS.length) return null;
  if (also) { if (fits(ENDS[k], also)) return ENDS[k]; if (fits(ENDS[k + 1], also)) return ENDS[k + 1]; }
  return seed % 3 === 0 ? ENDS[k + 1] : ENDS[k];
}
const hash = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h; };
const SIGN: Record<string, string> = { add: '+', sub: '−', mul: '×', div: '÷' };
const work = (a: Q, b: Q, op: string): Q => (op === 'add' ? a.add(b) : op === 'sub' ? a.sub(b) : op === 'mul' ? a.mul(b) : a.div(b));
const nearest = (q: Q, unit: Q): Q => Q.int(q.div(unit).add(Q.of(1, 2)).floor()).mul(unit);

/** The skills whose answer is a number the student works out. Tiny pieces (a tile, a shared unit fraction) all land beside 0, so they have no line. */
const LANDS: Partial<Record<SkillId, (rung: number) => boolean>> = {
  mulw: () => true, addsub: () => true, divd: (r) => r < 5, fadd: () => true, fmul: (r) => r !== 4, farea: (r) => r !== 2, fword: () => true, share: (r) => r < 5, udiv: (r) => r === 1 || r === 4, read: () => true,
};

/** Why the answer is a reasonable one: a quick guess with rounder numbers, two whole-number problems it lies between, or more or less than a number it started with. */
export function senseOf(p: Problem, size: Q): string | null {
  const op = p.spec.op, sign = SIGN[op], [A, B] = p.spec.args, v = Q.fromJSON(p.answer.value!);
  if (p.skill === 'read') { const w = v.floor(); return v.isInt() ? null : `${p.answer.display} lives between ${Q.int(w).toDecimal()} and ${Q.int(w + 1).toDecimal()}.`; }
  const a = Q.parse(A), b = Q.parse(B);
  if (!sign || !a || !b) return null;
  const frac = /\//.test(A + B), show = (q: Q) => (frac ? (q.eq(a) ? A : q.eq(b) ? B : q.toMixed()) : q.toDecimal()), said = `${show(a)} ${sign} ${show(b)}`; // a number it started with is written the way the problem writes it
  const guess = (x: Q, y: Q): string | null => {
    if ((x.eq(a) && y.eq(b)) || !y.gt(ZERO) || !x.gt(ZERO)) return null;
    const e = work(x, y, op);
    return e.lt(ZERO) || gap(e, v).gt(size.mul(CLOSE)) ? null : `A quick guess: ${said} is about ${show(x)} ${sign} ${show(y)} = ${show(e)}.`;
  };
  if (op === 'add' || op === 'sub') { const u = frac ? Q.of(1, 2) : ONE; return guess(nearest(a, u), nearest(b, u)); }
  if (op === 'div') {
    if (p.skill === 'share') return a.eq(b) || v.isInt() ? null : `It makes sense: ${A} is ${a.gt(b) ? 'more' : 'less'} than ${B}, so each share is ${a.gt(b) ? 'more' : 'less'} than 1.`;
    if (b.gt(ONE) && !v.lt(ONE)) { const g = guess(b.mul(nearest(v, ONE)), b); if (g) return g; }
    if (v.lt(ONE)) return `It makes sense: ${said} is less than 1, because ${show(a)} is less than ${show(b)}.`;
    return b.eq(ONE) ? null : `It makes sense: ${said} is ${b.lt(ONE) ? 'more' : 'less'} than ${show(a)}, because ${show(b)} is ${b.lt(ONE) ? 'less' : 'more'} than 1.`;
  }
  if (!frac) {
    const round = (q: Q) => (!q.lt(Q.int(15)) ? nearest(q, Q.int(10)) : q.gt(ONE) ? nearest(q, ONE) : q.lt(Q.of(1, 10)) ? q : nearest(q, Q.of(1, 10)));
    const g = guess(round(a), round(b)) ?? guess(round(a), b) ?? guess(a, round(b));
    if (g) return g;
  } else if (a.gt(ONE) && b.gt(ONE)) {
    const up = (q: Q) => (q.isInt() ? q : Q.int(q.floor() + 1)), down = (q: Q) => Q.int(q.floor()), lo = down(a).mul(down(b)), hi = up(a).mul(up(b));
    if (!lo.eq(hi)) return `It makes sense: ${said} is between ${show(down(a))} × ${show(down(b))} = ${show(lo)} and ${show(up(a))} × ${show(up(b))} = ${show(hi)}.`;
  }
  const [small, other] = a.lt(ONE) ? [a, b] : b.lt(ONE) ? [b, a] : [null, null];
  return small ? `It makes sense: ${said} is less than ${show(other!)}, because ${show(small)} is less than 1.` : null;
}

/** "About where will the answer land?": a line from 0 to a round number, or null when there's nothing to guess. `also`: the army's strength, to be on it if it can. */
export function landLine(p: Problem, also?: Q): PinLine | null {
  try {
    if (!LANDS[p.skill]?.(p.rung) || !p.answer.value || p.sort || p.entry === 'choice') return null;
    const v = Q.fromJSON(p.answer.value), n = endFor(v, hash(`${p.spec.op}:${p.spec.args.join(':')}`), also);
    if (!v.gt(ZERO) || n === null) return null;
    const hi = Q.int(n), decimal = !/\//.test(p.spec.args.join('') + p.answer.display), sense = senseOf(p, hi);
    return {
      skill: p.skill, lo: ZERO, hi, ends: ['0', hi.toDecimal()], targets: [{ label: 'my guess', name: 'the answer', v, exact: p.answer.display }],
      marks: [0, 1, 2].map((k) => { const m = hi.mul(Q.of(k, 2)); return { v: m, label: decimal ? m.toDecimal() : m.toMixed() }; }), facts: sense ? [sense] : [], decimal, land: true,
    };
  } catch {
    return null; // a line must never stop the math
  }
}

/** How far along something is: `done` of `need`, on a line from 0 to 1. Null before it starts and once it's finished. */
export function partLine(done: Q, need: Q): PinLine | null {
  const v = done.div(need), whole = done.isInt() && need.isInt(), d = need.n;
  if (!v.gt(ZERO) || !v.lt(ONE)) return null;
  const few = whole && d <= 12, half = Q.of(1, 2), text = whole ? `${done.n}/${d}` : v.toMixed();
  return {
    skill: 'fest', lo: ZERO, hi: ONE, ends: ['0', '1'], decimal: false, targets: [{ label: text, name: text, v, exact: text }],
    marks: few ? Array.from({ length: d + 1 }, (_, k) => ({ v: Q.of(k, d), label: k === 0 ? '0' : k === d ? '1' : `${k}/${d}` })) : [ZERO, half, ONE].map((m) => ({ v: m, label: m.toMixed() })),
    facts: [few ? `Cut the line from 0 to 1 into ${d} equal parts. ${text} is ${done.n} ${done.n === 1 ? 'part' : 'parts'} from 0.`
      : v.eq(half) ? `Half of ${need.toDecimal()} is ${need.mul(half).toDecimal()}, so ${text} is 1/2 of the way.` : `Half of ${need.toDecimal()} is ${need.mul(half).toDecimal()}, so ${text} is ${v.gt(half) ? 'more' : 'less'} than 1/2.`],
  };
}

export const pinAsk = (l: PinLine): string => (l.land ? (l.scene?.kind === 'scout' ? 'About how strong are they? Tap a spot on the trail.' : 'About where will the answer land? Tap the spot.') : l.targets.length > 1 ? `Where do ${l.targets[0].name} and ${l.targets[1].name} live? Tap a spot for each.` : `${l.decimal || l.hi.eq(ONE) ? 'Where' : 'About where'} does ${l.targets[0].name} live? Tap the spot.`);

/* ---------------------------------------------------------------- where a pin landed */

/** The number a pin sits on. */
export const pinValue = (l: PinLine, at: number): Q => l.lo.add(l.hi.sub(l.lo).mul(Q.of(at, PIN_STEPS)));
/** How far off, as a part of the line's length: the class probe's measure (percent absolute error), before the × 100. */
export const pinMiss = (l: PinLine, k: number, at: number): Q => gap(l.targets[k].v, pinValue(l, at)).div(l.hi.sub(l.lo));
export const pinClose = (l: PinLine, k: number, at: number): boolean => !pinMiss(l, k, at).gt(CLOSE);
export const pinBull = (l: PinLine, k: number, at: number): boolean => !pinMiss(l, k, at).gt(BULL);
export const allBull = (l: PinLine, ats: number[]): boolean => l.targets.every((_, k) => pinBull(l, k, ats[k]));
export const allClose = (l: PinLine, ats: number[]): boolean => l.targets.every((_, k) => pinClose(l, k, ats[k]));

/** On a 0-to-2 line, a pin where the number would sit if the whole line were 1 (IM, KY.3.NF.2). */
export const wholeLineAsOne = (l: PinLine, ats: number[]): boolean =>
  !l.land && !l.decimal && l.hi.eq(Q.int(2)) && !l.targets[0].v.gt(ONE) && !pinClose(l, 0, ats[0]) && !gap(l.targets[0].v, Q.of(ats[0], PIN_STEPS)).gt(Q.of(1, 20));
/** Two numbers pinned in the wrong order, or equal ones pinned apart. */
export function wrongOrder(l: PinLine, ats: number[]): boolean {
  if (l.targets.length < 2) return false;
  const [a, b] = l.targets.map((t) => t.v);
  return a.eq(b) ? Math.abs(ats[0] - ats[1]) > 5 : a.lt(b) ? ats[0] >= ats[1] : ats[0] <= ats[1];
}

/** What the finished line shows, then where the pins were: decimals with the distance worked out; fractions, and pins finer than the problem's own numbers, in words. */
export function pinLines(l: PinLine, ats: number[]): string[] {
  const mine = l.targets.map((t, k) => {
    const v = pinValue(l, ats[k]), who = l.targets.length > 1 ? `Your pin for ${t.name}` : l.land ? 'Your guess' : 'Your pin';
    if (v.eq(t.v)) return `${who} was right on its spot.`;
    if (!l.decimal || (v.places() ?? 9) > Math.max(2, t.v.places() ?? 0)) return pinBull(l, k, ats[k]) ? `${who} was almost exactly on it.` : pinClose(l, k, ats[k]) ? `${who} was close.` : `${who} was too far ${v.gt(t.v) ? 'right' : 'left'}.`;
    const [big, small] = v.gt(t.v) ? [v.toDecimal(), t.exact] : [t.exact, v.toDecimal()];
    return `${who} was at ${v.toDecimal()}: ${big} − ${small} = ${gap(v, t.v).toDecimal()} away.`;
  });
  const spotOn = mine.length > 1 && l.targets.every((t, k) => pinValue(l, ats[k]).eq(t.v));
  return [...l.facts, ...(spotOn ? ['Both pins were right on their spots.'] : mine), ...(wholeLineAsOne(l, ats) ? ['This line goes to 2, so 1 is in the middle.'] : [])];
}

/**
 * A wrong answer that a good guess argues with: "Look at your guess: 84 is off the end of the line!" Nothing when the guess was off too, or when
 * the answer lands near it, so the student hears it only when looking back at the guess would help (M4c).
 */
export function guessSays(l: PinLine, ats: number[], answer: string): string | null {
  if (!l.land || !allClose(l, ats)) return null;
  const x = Q.parse(answer);
  if (!x) return null;
  if (x.gt(l.hi)) return `Look at your guess: ${answer} is off the end of the line!`;
  const g = pinValue(l, ats[0]);
  return gap(x, g).gt(l.hi.sub(l.lo).mul(Q.of(1, 5))) ? `Look at your guess: ${answer} is far to the ${x.gt(g) ? 'right' : 'left'} of it.` : null;
}

/* ---------------------------------------------------------------- the reward and the counts */

/** A silver for landing close, two for a bull's-eye; Keen Eye doubles both ("A good estimate earns double"). */
export const pinPay = (ruler: Pick<RulerChoice, 'talents'>, bull = false): Q => Q.of((bull ? 2 : 1) * (ruler.talents.includes('keen-eye') ? 2 : 1), 10);

export const newPins = (day: number): PinCounts => ({ day, n: 0, close: 0, early: [], late: [], by: {}, order: [0, 0], whole: 0, recent: [] });
/** Thousandths of the line, rounded half up: enough for an average to a tenth of a percent. */
const thousandths = (q: Q): number => q.mul(Q.int(1000)).add(Q.of(1, 2)).floor();
const cap = (l: PinLine, k: number, at: number, day: number): PinRec => ({ s: l.skill, t: l.targets[k].name, lo: l.ends[0], hi: l.ends[1], at, miss: thousandths(pinMiss(l, k, at)), day });

/** Count this card's pins and pay for close ones. The line says what landed, for the card. */
export function settlePins(r: Realm, ruler: Pick<RulerChoice, 'talents'>, l: PinLine, ats: number[]): { realm: Realm; line: string } {
  const c = r.pins ?? newPins(r.day), recs = l.targets.map((_, k) => cap(l, k, ats[k], r.day)), close = l.targets.filter((_, k) => pinClose(l, k, ats[k])).length;
  const row = c.by[l.skill] ?? [0, 0, 0], misses = recs.map((x) => x.miss), all = close === l.targets.length;
  const bull = allBull(l, ats), bulls = (c.bull ?? 0) + (bull ? 1 : 0);
  // A guess at an answer, or at how far along something is, is counted by where the line lies. The first ten pins and the latest ten stay about comparing, rounding and estimating, so a different mix can't look like growth.
  const place = l.scene?.kind ?? 'yard', old = c.land?.[place] ?? [0, 0, 0, 0];
  const pins: PinCounts = l.land || l.scene?.kind === 'lot' ? { ...c, bull: bulls, land: { ...c.land, [place]: [old[0] + 1, old[1] + misses[0], old[2] + close, old[3] + (bull ? 1 : 0)] } } : {
    ...c, bull: bulls, n: c.n + recs.length, close: c.close + close,
    early: [...c.early, ...misses].slice(0, 10), late: [...c.late, ...misses].slice(-10),
    by: { ...c.by, [l.skill]: [row[0] + recs.length, row[1] + misses.reduce((a, b) => a + b, 0), row[2] + close] },
    order: l.targets.length > 1 ? [c.order[0] + 1, c.order[1] + (wrongOrder(l, ats) ? 1 : 0)] : c.order,
    whole: c.whole + (wholeLineAsOne(l, ats) ? 1 : 0), recent: [...c.recent, ...recs].slice(-10),
  };
  const counted = { ...r, pins };
  const two = l.targets.length > 1, crossed = wrongOrder(l, ats) && !l.targets[0].v.eq(l.targets[1].v);
  if (!all || crossed) return { realm: counted, line: l.land ? 'Land your guess in the green for a silver.' : two ? `Land both pins in the green${crossed ? ', in the right order,' : ''} for a silver.` : 'Land your pin in the green for a silver.' };
  const paid = earn(counted, pinPay(ruler, bull));
  const eye = ruler.talents.includes('keen-eye') ? `Keen Eye doubles it: 2 × ${bull ? '0.2 = 0.4' : '0.1 = 0.2'}. ` : '';
  return { realm: paid, line: `${bull ? `Bull’s-eye! ${two ? 'Both pins are' : l.land ? 'Your guess is' : 'Your pin is'} right on the spot: two silvers.` : `${two ? 'Both pins landed' : l.land ? 'Your guess landed' : 'Your pin landed'} in the green: a silver.`} ${eye}${storesText(counted, paid)}.` };
}

/** The average miss, in percent of the line, to a tenth: "8.4". */
export const averageMiss = (sum: number, n: number): string => (n ? Q.of(Math.floor((2 * sum + n) / (2 * n)), 10).toDecimal(1) : '—');
export const averageOf = (xs: number[]): string => averageMiss(xs.reduce((a, b) => a + b, 0), xs.length);
