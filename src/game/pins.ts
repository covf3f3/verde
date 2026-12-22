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
 * No screen code here: pinview.ts draws it. tools/verify/verify_math.py works out every line and spot again.
 */
import { Q, truncTo } from '../math/rational';
import type { Problem, SkillId } from '../math/problem';
import type { RulerChoice } from './data';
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
}

/** A pin sits on one of these many steps along the line. */
export const PIN_STEPS = 100;
/** Close: within a tenth of the line's length. */
export const CLOSE = Q.of(1, 10);
const ZERO = Q.int(0), ONE = Q.int(1);
const gap = (a: Q, b: Q) => (a.gt(b) ? a.sub(b) : b.sub(a));
const plain = (s: string) => s.replace(/,/g, '');

/** Ten equal parts of a decimal line, each with its number. */
const tenParts = (lo: Q, hi: Q, places: number) => Array.from({ length: 11 }, (_, k) => { const v = lo.add(hi.sub(lo).mul(Q.of(k, 10))); return { v, label: v.toDecimal(k === 0 || k === 10 ? 0 : places) }; });

const decimalLine = (skill: SkillId, lo: Q, hi: Q, labels: string[], facts: string[]): PinLine => {
  const marks = tenParts(lo, hi, (hi.sub(lo).div(Q.int(10))).places() ?? 0);
  return { skill, lo, hi, ends: [lo.toDecimal(), hi.toDecimal()], targets: labels.map((s) => ({ label: s, name: s, v: Q.dec(plain(s)), exact: s })), marks, facts, decimal: true };
};

/** Rounding: a line one place bigger than the place asked for, so its ends don't answer the problem. */
function roundLine(p: Problem): PinLine | null {
  const [vStr, pStr] = p.spec.args, places = Number(pStr), v = Q.dec(plain(vStr));
  const lo = places === 0 ? Q.int(Math.floor(v.floor() / 10) * 10) : truncTo(v, places - 1), hi = lo.add(places === 0 ? Q.int(10) : Q.scaled(1, places - 1));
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

export const pinAsk = (l: PinLine): string => (l.targets.length > 1 ? `Where do ${l.targets[0].name} and ${l.targets[1].name} live? Tap a spot for each.` : `${l.decimal || l.hi.eq(ONE) ? 'Where' : 'About where'} does ${l.targets[0].name} live? Tap the spot.`);

/* ---------------------------------------------------------------- where a pin landed */

/** The number a pin sits on. */
export const pinValue = (l: PinLine, at: number): Q => l.lo.add(l.hi.sub(l.lo).mul(Q.of(at, PIN_STEPS)));
/** How far off, as a part of the line's length: the class probe's measure (percent absolute error), before the × 100. */
export const pinMiss = (l: PinLine, k: number, at: number): Q => gap(l.targets[k].v, pinValue(l, at)).div(l.hi.sub(l.lo));
export const pinClose = (l: PinLine, k: number, at: number): boolean => !pinMiss(l, k, at).gt(CLOSE);
export const allClose = (l: PinLine, ats: number[]): boolean => l.targets.every((_, k) => pinClose(l, k, ats[k]));

/** On a 0-to-2 line, a pin where the number would sit if the whole line were 1 (IM, KY.3.NF.2). */
export const wholeLineAsOne = (l: PinLine, ats: number[]): boolean =>
  !l.decimal && l.hi.eq(Q.int(2)) && !l.targets[0].v.gt(ONE) && !pinClose(l, 0, ats[0]) && !gap(l.targets[0].v, Q.of(ats[0], PIN_STEPS)).gt(Q.of(1, 20));
/** Two numbers pinned in the wrong order, or equal ones pinned apart. */
export function wrongOrder(l: PinLine, ats: number[]): boolean {
  if (l.targets.length < 2) return false;
  const [a, b] = l.targets.map((t) => t.v);
  return a.eq(b) ? Math.abs(ats[0] - ats[1]) > 5 : a.lt(b) ? ats[0] >= ats[1] : ats[0] <= ats[1];
}

/** What the finished line shows, then where the pins were: decimals with the distance worked out; fractions, and pins finer than the problem's own numbers, in words. */
export function pinLines(l: PinLine, ats: number[]): string[] {
  const mine = l.targets.map((t, k) => {
    const v = pinValue(l, ats[k]), who = l.targets.length > 1 ? `Your pin for ${t.name}` : 'Your pin';
    if (v.eq(t.v)) return `${who} was right on its spot.`;
    if (!l.decimal || (v.places() ?? 9) > Math.max(2, t.v.places() ?? 0)) return pinClose(l, k, ats[k]) ? `${who} was close.` : `${who} was too far ${v.gt(t.v) ? 'right' : 'left'}.`;
    const [big, small] = v.gt(t.v) ? [v.toDecimal(), t.exact] : [t.exact, v.toDecimal()];
    return `${who} was at ${v.toDecimal()}: ${big} − ${small} = ${gap(v, t.v).toDecimal()} away.`;
  });
  const spotOn = mine.length > 1 && l.targets.every((t, k) => pinValue(l, ats[k]).eq(t.v));
  return [...l.facts, ...(spotOn ? ['Both pins were right on their spots.'] : mine), ...(wholeLineAsOne(l, ats) ? ['This line goes to 2, so 1 is in the middle.'] : [])];
}

/* ---------------------------------------------------------------- the reward and the counts */

/** A silver for landing close; Keen Eye doubles it ("A good estimate earns double"). */
export const pinPay = (ruler: Pick<RulerChoice, 'talents'>): Q => (ruler.talents.includes('keen-eye') ? Q.of(2, 10) : Q.of(1, 10));

export const newPins = (day: number): PinCounts => ({ day, n: 0, close: 0, early: [], late: [], by: {}, order: [0, 0], whole: 0, recent: [] });
/** Thousandths of the line, rounded half up: enough for an average to a tenth of a percent. */
const thousandths = (q: Q): number => q.mul(Q.int(1000)).add(Q.of(1, 2)).floor();
const cap = (l: PinLine, k: number, at: number, day: number): PinRec => ({ s: l.skill, t: l.targets[k].name, lo: l.ends[0], hi: l.ends[1], at, miss: thousandths(pinMiss(l, k, at)), day });

/** Count this card's pins and pay for close ones. The line says what landed, for the card. */
export function settlePins(r: Realm, ruler: Pick<RulerChoice, 'talents'>, l: PinLine, ats: number[]): { realm: Realm; line: string } {
  const c = r.pins ?? newPins(r.day), recs = l.targets.map((_, k) => cap(l, k, ats[k], r.day)), close = l.targets.filter((_, k) => pinClose(l, k, ats[k])).length;
  const row = c.by[l.skill] ?? [0, 0, 0], misses = recs.map((x) => x.miss), all = close === l.targets.length;
  const pins: PinCounts = {
    ...c, n: c.n + recs.length, close: c.close + close,
    early: [...c.early, ...misses].slice(0, 10), late: [...c.late, ...misses].slice(-10),
    by: { ...c.by, [l.skill]: [row[0] + recs.length, row[1] + misses.reduce((a, b) => a + b, 0), row[2] + close] },
    order: l.targets.length > 1 ? [c.order[0] + 1, c.order[1] + (wrongOrder(l, ats) ? 1 : 0)] : c.order,
    whole: c.whole + (wholeLineAsOne(l, ats) ? 1 : 0), recent: [...c.recent, ...recs].slice(-10),
  };
  const counted = { ...r, pins };
  const two = l.targets.length > 1, crossed = wrongOrder(l, ats) && !l.targets[0].v.eq(l.targets[1].v);
  if (!all || crossed) return { realm: counted, line: two ? `Land both pins in the green${crossed ? ', in the right order,' : ''} for a silver.` : 'Land your pin in the green for a silver.' };
  const paid = earn(counted, pinPay(ruler));
  const eye = ruler.talents.includes('keen-eye') ? 'Keen Eye doubles it: 2 × 0.1 = 0.2. ' : '';
  return { realm: paid, line: `${two ? 'Both pins landed' : 'Your pin landed'} in the green: a silver. ${eye}${storesText(counted, paid)}.` };
}

/** The average miss, in percent of the line, to a tenth: "8.4". */
export const averageMiss = (sum: number, n: number): string => (n ? Q.of(Math.floor((2 * sum + n) / (2 * n)), 10).toDecimal(1) : '—');
export const averageOf = (xs: number[]): string => averageMiss(xs.reduce((a, b) => a + b, 0), xs.length);
