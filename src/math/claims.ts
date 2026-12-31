/**
 * Verde · an advisor's finished work, right or wrong (M3a, Insight) [Sean 12/22]: "Catch the advisor's mistake,
 * and say why."
 *
 * Right work is the problem's own worked steps. Wrong work is those same steps with one named mistake in them, so
 * the wording can't give it away: a student has to check the math. Each mistake is one the engine already knows
 * (misconceptions.ts, with its source), the answer it leads to is one of the problem's known wrong answers
 * (`Trap`), and `bad` says which step it happens in. Every step before that one is true.
 *
 * Only problems with typed answers: a student who finds the mistake has to work out the right answer, not pick what's
 * left. Dividing decimals waits until its two unconfirmed mistakes are reviewed after Lesson 17.
 * tools/verify/verify_math.py works every step out again. No screen code.
 */
import { Q, truncTo } from './rational';
import { rng } from './rng';
import { columnSteps, partsByPlace, placeWord } from './generators';
import type { Problem, SkillId } from './problem';

export const CLAIM_SKILLS: SkillId[] = ['pv', 'p10', 'round', 'addsub', 'mulw', 'fadd'];

export interface Claim {
  right: boolean;
  lines: string[]; // the work, step by step
  answer: string; // what the advisor says it comes to
  value: string; // the same, exact
  idea?: string; // wrong work: the mistake in it (misconceptions.ts)
  bad?: number; // wrong work: the step where it goes wrong
  whys?: { text: string; idea: string }[]; // wrong work: what might have gone wrong, one of them true
}

/** What went wrong, after the advisor's name: "Hank lined up the last digits, not the places." */
const SLIPS: Record<string, string> = {
  'face-value': 'used the digit by itself, and forgot its place',
  'place-shift': 'named the wrong place for a digit',
  'ths-mixup': 'missed the “ths”: tenths aren’t tens, and hundredths aren’t hundreds',
  'right-to-left': 'read the number backward, from right to left',
  'short-shift': 'moved the digits one place too few',
  'long-shift': 'moved the digits one place too many',
  'extra-zeros': 'moved the digits one place too many',
  'pow10:short-shift': 'multiplied one 10 too few',
  'pow10:extra-zeros': 'multiplied one 10 too many',
  'wrong-direction': 'moved the digits the wrong way',
  'exponent-times': 'multiplied 10 by its exponent',
  'double-round': 'rounded twice, starting from the right',
  'round-wrong-place': 'rounded to a different place than the problem asks for',
  'round-down-less': 'took 1 away when rounding down',
  'always-up': 'rounded up without checking the next digit',
  'own-digit': 'let the 9 itself decide, instead of the digit after it',
  truncate: 'cut the number off, and ignored the next digit',
  'nine-no-carry': 'turned the 9 into a 0, but gave nothing to the next place',
  'round-both-parts': 'rounded the whole number and the decimal part separately',
  'right-align': 'lined up the last digits, not the places',
  'regroup-skip': 'forgot to regroup 10 into the next place',
  'smaller-from-larger': 'took the smaller digit from the larger one, instead of regrouping',
  'borrow-skip': 'regrouped, but forgot to take 1 from the ones',
  'whole-minus-decimal': 'took away the whole number, but not the decimal part',
  'add:wrong-operation': 'subtracted instead of adding',
  'sub:wrong-operation': 'added instead of subtracting',
  'ignore-point': 'left out the decimal point',
  'point-misplaced': 'got the digits right, but the size of the pieces wrong',
  'times-as-add': 'added instead of multiplying',
  'partial-missing': 'left out part of the area model',
  'parts-separately': 'multiplied only the wholes together and the tenths together',
  'add:add-across': 'added the bottoms too',
  'sub:add-across': 'subtracted the bottoms too',
  'subtract-tops-add-bottoms': 'subtracted the tops, but added the bottoms',
  'keep-one-denominator': 'counted pieces of different sizes as if they matched',
  'multiply-bottoms-only': 'split the pieces, but didn’t change the tops',
  'denominators-cancel': 'lost the bottom number, so pieces turned into wholes',
  'wholes-only': 'left out a fraction part',
  'fraction-smaller-from-larger': 'took the smaller fraction from the larger one, instead of regrouping',
  'upside-down': 'turned a fraction upside down', // never the mistake, only something else it could have been
};
/** What went wrong in this problem's work, in words that follow the advisor's name. */
export const slipOf = (p: Pick<Problem, 'spec'>, idea: string): string => SLIPS[`${p.spec.op}:${idea}`] ?? SLIPS[idea];

/** Other mistakes that could sound right for a skill, and pairs that would both be true, so they never stand side by side. */
const ALSO: Partial<Record<SkillId, string[]>> = {
  pv: ['face-value', 'place-shift', 'ths-mixup', 'right-to-left'],
  p10: ['short-shift', 'long-shift', 'wrong-direction', 'exponent-times', 'times-as-add'],
  round: ['double-round', 'round-wrong-place', 'round-down-less', 'always-up', 'own-digit', 'truncate', 'round-both-parts', 'nine-no-carry'],
  addsub: ['right-align', 'regroup-skip', 'smaller-from-larger', 'borrow-skip', 'whole-minus-decimal', 'wrong-operation', 'ignore-point'],
  mulw: ['ignore-point', 'times-as-add', 'partial-missing', 'point-misplaced', 'parts-separately'],
  fadd: ['add-across', 'keep-one-denominator', 'multiply-bottoms-only', 'wrong-operation', 'wholes-only', 'subtract-tops-add-bottoms', 'denominators-cancel', 'fraction-smaller-from-larger', 'upside-down'],
};
const BOTH_TRUE: [string, string][] = [
  ['place-shift', 'ths-mixup'], ['long-shift', 'extra-zeros'], ['ignore-point', 'point-misplaced'], ['partial-missing', 'parts-separately'],
  ['add-across', 'keep-one-denominator'], ['add-across', 'subtract-tops-add-bottoms'], ['keep-one-denominator', 'subtract-tops-add-bottoms'], ['keep-one-denominator', 'multiply-bottoms-only'], ['keep-one-denominator', 'denominators-cancel'],
  ['truncate', 'nine-no-carry'], ['truncate', 'round-down-less'], ['always-up', 'own-digit'], ['whole-minus-decimal', 'smaller-from-larger'],
];
const clash = (a: string, b: string) => a === b || BOTH_TRUE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** Would this mistake make sense in this problem at all? "Subtracted the bottoms" can't be said of a decimal. */
function sensible(p: Problem, idea: string): boolean {
  const { op, args } = p.spec, mixed = args.some((a) => a.includes(' ')), sub = op === 'sub';
  if (idea === 'ths-mixup') return args[0].includes('.');
  if (idea === 'exponent-times') return /10[⁰¹²³]/.test(p.ask);
  if (idea === 'times-as-add') return op === 'mul';
  if (p.skill === 'p10' && op === 'pow10') return ['short-shift', 'extra-zeros', 'exponent-times'].includes(idea);
  if (idea === 'nine-no-carry') return p.rung === 4;
  if (idea === 'own-digit') return args[1] !== '0' && args[0].split('.')[1]?.[Number(args[1]) - 1] === '9';
  if (idea === 'round-both-parts') return args[1] !== '0';
  if (idea === 'whole-minus-decimal') return sub && !args[0].includes('.');
  if (['smaller-from-larger', 'borrow-skip'].includes(idea)) return sub;
  if (idea === 'regroup-skip') return op === 'add';
  if (idea === 'right-align') return new Set(args.map((a) => (a.split('.')[1] ?? '').length)).size > 1;
  if (idea === 'parts-separately') return p.rung === 5;
  if (idea === 'subtract-tops-add-bottoms') return sub;
  if (idea === 'add-across') return !sub || args[0].split('/')[1] !== args[1].split('/')[1]; // same bottoms, subtracted, would leave a 0
  if (idea === 'denominators-cancel') return sub && args[0].split('/')[1] === args[1].split('/')[1];
  if (idea === 'keep-one-denominator' || idea === 'multiply-bottoms-only') return args[0].split('/')[1] !== args[1].split('/')[1];
  if (idea === 'wholes-only') return mixed;
  if (idea === 'fraction-smaller-from-larger') return sub && mixed;
  return true;
}

/* ---------------------------------------------------------------- the wrong work, mistake by mistake */

interface Work { lines: string[]; bad: number; value: Q; answer?: string }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const plain = (s: string) => s.replace(/,/g, '');
const placesOf = (s: string) => (s.split('.')[1] ?? '').length;
const places = (n: number) => `${n} ${n === 1 ? 'place' : 'places'}`;
const P10 = (e: number) => Q.int(10 ** e);
const TEN = (e: number) => (e >= 0 ? P10(e) : Q.of(1, 10 ** -e));
const EXP: Record<string, number> = { '10': 1, '100': 2, '1000': 3 };

function placeValue(p: Problem, idea: string): Work | null {
  const at = (e: number) => placeWord(e);
  if (p.spec.op === 'digit-value') {
    const digit = Number(p.spec.args[1]), worth = Q.fromJSON(p.spec.expect);
    let e = -3;
    while (e < 7 && !Q.int(digit).mul(TEN(e)).eq(worth)) e++;
    const find = (x: number) => `Find the ${digit}. It is in the ${at(x)} place.`;
    if (idea === 'face-value') return { lines: [find(e), `The digit is ${digit === 8 ? 'an' : 'a'} ${digit}, so it is worth ${digit}.`], bad: 1, value: Q.int(digit) };
    if (idea === 'ths-mixup' && e < 0) return { lines: [find(e), `${digit} ${at(e)} is ${Q.int(digit).mul(TEN(-e)).toDecimal()}.`], bad: 1, value: Q.int(digit).mul(TEN(-e)) };
    if (idea !== 'place-shift') return null;
    const trap = (p.traps ?? []).filter((t) => t.misconception === idea).map((t) => [1, -1].find((d) => Q.fromJSON(t.value).eq(Q.int(digit).mul(TEN(e + d))))).find((d) => d);
    if (!trap || e + trap > 6 || e + trap < -3) return null;
    const v = Q.int(digit).mul(TEN(e + trap));
    return { lines: [find(e + trap), `${digit} ${at(e + trap)} is ${v.toDecimal()}.`], bad: 0, value: v };
  }
  if (p.spec.op !== 'digit-ratio' || idea !== 'place-shift') return null;
  // "The 3 in the ones place is worth 3. The 3 in the hundredths place is worth 0.03." with the small one a place off
  const [num, hi, lo, how] = p.spec.args, digits = plain(num), at0 = digits.indexOf('.') < 0 ? digits.length : digits.indexOf('.');
  const eHi = Math.max(Number(hi), Number(lo)), eLo = Math.min(Number(hi), Number(lo)), digit = digits[eHi >= 0 ? at0 - 1 - eHi : at0 - eHi];
  for (const d of [-1, 1]) {
    const e = eLo + d, gap = eHi - e;
    if (gap < 1 || e < -4 || gap > 4) continue;
    const big = Q.dec(digit).mul(TEN(eHi)), small = Q.dec(digit).mul(TEN(e)), times = P10(gap), v = how === 'fraction' ? Q.of(1, times.n) : times;
    if (!isTrap(p, idea, v)) continue;
    return {
      lines: [`The ${digit} in the ${at(eHi)} place is worth ${big.toDecimal()}. The ${digit} in the ${at(eLo)} place is worth ${small.toDecimal()}.`, `${small.toDecimal()} × ${times.toDecimal()} = ${big.toDecimal()}.`,
        how === 'fraction' ? `So it is worth 1/${plain(times.toDecimal())} as much.` : `So it is worth ${times.toDecimal()} times as much.`],
      bad: 0, value: v,
    };
  }
  return null;
}

function tens(p: Problem, idea: string): Work | null {
  const SUP: Record<number, string> = { 1: '¹', 2: '²', 3: '³', 4: '⁴' };
  if (p.spec.op === 'pow10') {
    const k = Number(p.spec.args[0]), up = `10${SUP[k]}`;
    if (idea === 'exponent-times') return { lines: [`${up} means 10 × ${k}.`, `10 × ${k} = ${10 * k}.`], bad: 0, value: Q.int(10 * k) };
    const n = idea === 'extra-zeros' ? k + 1 : idea === 'short-shift' ? k - 1 : 0;
    if (n < 2) return null;
    const all = Array(n).fill('10').join(' × ');
    return { lines: [`${up} means ${all}.`, `${all} = ${P10(n).toDecimal()}.`], bad: 0, value: P10(n) };
  }
  const [aStr, ten] = p.spec.args, a = Q.dec(aStr), k = EXP[plain(ten)], times = p.spec.op === 'mul', p10 = P10(k).toDecimal(), powered = p.worked.length > 2 ? [p.worked[0]] : [];
  if (!k) return null;
  if (idea === 'exponent-times') {
    if (!powered.length || k < 2) return null;
    const v = a.mul(Q.int(10 * k));
    return { lines: [`10${SUP[k]} is 10 × ${k} = ${10 * k}.`, `${aStr} × ${10 * k} = ${v.toDecimal()}.`], bad: 0, value: v };
  }
  const to = idea === 'short-shift' ? k - 1 : idea === 'long-shift' || idea === 'extra-zeros' ? k + 1 : idea === 'wrong-direction' ? -k : 0;
  if (!to) return null;
  const by = times ? to : -to, v = a.mul(TEN(by)), left = by > 0;
  if ((v.places() ?? 9) > 4) return null;
  const head = times ? `Times ${p10}, each digit is worth ${p10} times as much, so each digit moves` : `Divided by ${p10}, each digit is worth 1/${plain(p10)} as much, so each digit moves`;
  const last = /ones become/.test(p.worked.at(-1)!) ? `${aStr} ones become ${aStr} ${placeWord(by)}: ${v.toDecimal()}.` : `${aStr} becomes ${v.toDecimal()}.`;
  return { lines: [...powered, `${head} ${places(Math.abs(by))} to the ${left ? 'left' : 'right'}.`, last], bad: powered.length, value: v };
}

function rounding(p: Problem, idea: string): Work | null {
  const [x, at] = p.spec.args, k = Number(at), v = Q.dec(x), step = Q.of(1, 10 ** k), lo = truncTo(v, k), hi = lo.add(step), f = x.split('.')[1] ?? '';
  const s = (q: Q, n = k) => q.toDecimal(n), between = `${x} is between ${s(lo)} and ${s(hi)}.`, next = placeWord(-(k + 1)), digit = Number(f[k]), look = `Look at the ${next} digit: ${digit}.`;
  const done = (lines: string[], bad: number, value: Q, n = k): Work => ({ lines, bad, value, answer: s(value, n) });
  if (idea === 'own-digit') return digit < 5 && f[k - 1] === '9' ? done([between, `${look} But the 9 is big, so round up to ${s(hi)}.`], 1, hi) : null;
  if (idea === 'always-up') return digit < 5 && !(f[k - 1] === '9' && k > 0) ? done([between, `${look} Round up to ${s(hi)}.`], 1, hi) : null;
  if (idea === 'truncate') return digit >= 5 ? done([between, `${look} Leave it off, and that makes ${s(lo)}.`], 1, lo) : null;
  if (idea === 'round-down-less') { const less = lo.sub(step); return digit < 5 && less.gt(Q.int(0)) ? done([between, `${look} It is less than 5, so round down and take 1 away: ${s(less)}.`], 1, less) : null; }
  if (idea === 'double-round') {
    if (digit !== 4 || f.length !== k + 2 || Number(f[k + 1]) < 5) return null;
    const mid = lo.add(Q.of(5, 10 ** (k + 1)));
    return done([between, `Start at the end: ${x} rounds to ${s(mid, k + 1)}.`, `Now the ${next} digit is 5, so round up to ${s(hi)}.`], 1, hi);
  }
  if (idea === 'nine-no-carry') {
    if (digit < 5 || k < 1 || f[k - 1] !== '9') return null;
    const flat = lo.sub(Q.of(9, 10 ** k));
    return done([between, `${look} It is 5 or more, so the 9 rounds up to 0: ${s(flat)}.`], 1, flat);
  }
  if (idea === 'round-both-parts') {
    const w = v.floor(), ans = digit >= 5 ? hi : lo, part = ans.sub(Q.int(w));
    if (k < 1 || Number(f[0]) < 5 || !part.lt(Q.int(1)) || !part.gt(Q.int(0))) return null; // both parts have to change into something you can still write side by side
    const all = Q.int(w + 1).add(part);
    return done([between, `Round the whole number: ${w} becomes ${w + 1}. Round the decimal part: 0.${f} becomes ${s(part)}.`, `Put them together: ${s(all)}.`], 1, all);
  }
  if (idea !== 'round-wrong-place') return null;
  const n = k === 0 ? 1 : k - 1;
  if (f.length <= n) return null;
  const l2 = truncTo(v, n), h2 = l2.add(Q.of(1, 10 ** n)), d2 = Number(f[n]), to = d2 >= 5 ? h2 : l2;
  if (to.eq(v)) return null;
  return done([`${x} is between ${s(l2, n)} and ${s(h2, n)}.`, `Look at the ${placeWord(-(n + 1))} digit: ${d2}. It is ${d2 >= 5 ? '5 or more, so round up' : 'less than 5, so round down'} to ${s(to, n)}.`], 0, to, n);
}

function addSub(p: Problem, idea: string): Work | null {
  const [aStr, bStr] = p.spec.args.map(plain), add = p.spec.op === 'add', sym = add ? '+' : '−', a = Q.dec(aStr), b = Q.dec(bStr), k = Math.max(placesOf(aStr), placesOf(bStr));
  const A = a.toDecimal(k), B = b.toDecimal(k), end = (v: Q) => `${aStr} ${sym} ${bStr} = ${v.toDecimal()}.`, right = p.worked[0];
  const cols = Array.from({ length: k }, (_, i) => ({ name: cap(placeWord(-(k - i))), x: Number(plain(A)[plain(A).length - 1 - i]), y: Number(plain(B)[plain(B).length - 1 - i]) }));
  if (idea === 'wrong-operation') {
    const [s, t] = add && a.lt(b) ? [bStr, aStr] : [aStr, bStr], v = add ? Q.dec(s).sub(Q.dec(t)) : a.add(b);
    return { lines: [...columnSteps(s, t, add ? 'sub' : 'add'), `${s} ${add ? '−' : '+'} ${t} = ${v.toDecimal()}.`], bad: 0, value: v };
  }
  if (idea === 'right-align' && placesOf(aStr) !== placesOf(bStr)) {
    const m = Number(aStr.replace('.', '')), n = Number(bStr.replace('.', ''));
    if (!add && m < n) return null;
    const t = add ? m + n : m - n, v = Q.scaled(t, k), both = `${Q.int(m).toDecimal()} ${sym} ${Q.int(n).toDecimal()}`;
    return { lines: [`Line up the last digits: ${both}.`, `${both} = ${Q.int(t).toDecimal()}.`, end(v)], bad: 0, value: v };
  }
  if (idea === 'ignore-point' && placesOf(aStr) === placesOf(bStr) && k) {
    const m = Number(aStr.replace('.', '')), n = Number(bStr.replace('.', '')), t = Q.int(add ? m + n : m - n);
    return { lines: [`${Q.int(m).toDecimal()} ${sym} ${Q.int(n).toDecimal()} = ${t.toDecimal()}.`, `So ${end(t)}`], bad: 1, value: t };
  }
  if (idea === 'regroup-skip' && add) {
    const wa = a.floor(), wb = b.floor();
    if (p.rung === 2) { // 11 tenths written after the point
      const t = cols[0].x + cols[0].y, v = Q.int(wa + wb).add(Q.scaled(t, 2));
      return t < 10 ? null : { lines: [right, `Tenths: ${cols[0].x} + ${cols[0].y} = ${t}.`, `Whole numbers: ${wa} + ${wb} = ${wa + wb}.`, end(v)], bad: 3, value: v };
    }
    if (wa + wb > 9 || !cols.some((c) => c.x + c.y > 9)) return null; // the whole numbers don't lose anything, so it isn't silly
    const lines = cols.map((c) => { const t = c.x + c.y; return `${c.name}: ${c.x} + ${c.y} = ${t}.${t > 9 ? ` Write the ${t - 10}.` : ''}`; });
    const v = Q.int(wa + wb).add(Q.scaled(Number(cols.map((c) => String((c.x + c.y) % 10)).reverse().join('')), k));
    return { lines: [right, ...lines, `Whole numbers: ${wa} + ${wb} = ${wa + wb}.`, end(v)], bad: 1 + cols.findIndex((c) => c.x + c.y > 9), value: v };
  }
  if (add) return null;
  const wa = a.floor(), wb = b.floor();
  if (idea === 'smaller-from-larger') {
    const digits = (w: number) => String(w).padStart(2, '0').split('').map(Number), [x, y] = [digits(wa), digits(wb)], w = x.reduce((t, d, i) => t * 10 + Math.abs(d - y[i]), 0);
    if (!cols.some((c) => c.x < c.y) || (w !== wa - wb)) return null; // the mistake stays in the decimal places, where the step shows it
    const v = Q.int(w).add(Q.scaled(Number(cols.map((c) => String(Math.abs(c.x - c.y))).reverse().join('')), k));
    return { lines: [right, ...cols.map((c) => `${c.name}: ${Math.max(c.x, c.y)} − ${Math.min(c.x, c.y)} = ${Math.abs(c.x - c.y)}.`), `Whole numbers: ${wa} − ${wb} = ${w}.`, end(v)], bad: 1 + cols.findIndex((c) => c.x < c.y), value: v };
  }
  if (idea === 'borrow-skip') {
    const at = p.worked.findIndex((l) => l.includes('becomes')), v = a.sub(b).add(Q.int(1)), wLine = p.worked.findIndex((l) => l.startsWith('Whole numbers:'));
    if (at < 0 || !/becomes \d+ ones?/.test(p.worked[at])) return null;
    const less = Number(/becomes (\d+) ones?/.exec(p.worked[at])![1]);
    if (less !== wa - 1) return null; // nothing came from the ones
    const lines = p.worked.map((l, i) => (i === at ? l.replace(/becomes \d+ ones?/, `becomes ${wa} ${wa === 1 ? 'one' : 'ones'}`) : i === wLine ? `Whole numbers: ${wa} − ${wb} = ${wa - wb}.` : l));
    lines[lines.length - 1] = end(v);
    return { lines, bad: at, value: v };
  }
  if (idea === 'whole-minus-decimal' && placesOf(aStr) === 0) {
    const part = b.sub(Q.int(wb)), v = Q.int(wa - wb).add(part);
    return { lines: [`Whole numbers: ${wa} − ${wb} = ${wa - wb}.`, `Then there’s the ${part.toDecimal()}: ${wa - wb} + ${part.toDecimal()} = ${v.toDecimal()}.`, end(v)], bad: 1, value: v };
  }
  return null;
}

function multiply(p: Problem, idea: string): Work | null {
  const [aStr, bStr] = p.spec.args.map(plain), a = Q.dec(aStr), b = Q.dec(bStr), ka = placesOf(aStr), kb = placesOf(bStr), so = (v: Q) => `So ${aStr} × ${bStr} = ${v.toDecimal()}.`;
  if (idea === 'times-as-add') { const v = a.add(b); return { lines: [`${aStr} × ${bStr} puts ${aStr} and ${bStr} together.`, `${aStr} + ${bStr} = ${v.toDecimal()}.`], bad: 0, value: v }; }
  if (idea === 'ignore-point') {
    const m = Number(aStr.replace('.', '')), n = Number(bStr.replace('.', '')), v = Q.int(m * n);
    return { lines: [`${m} × ${n} = ${v.toDecimal()}.`, so(v)], bad: 1, value: v };
  }
  if (idea === 'point-misplaced' && p.rung <= 2 && ka === 0) { // the right digits, counted in a smaller piece
    const n = Number(bStr.replace('.', '')), t = Number(aStr) * n, v = Q.scaled(t, kb + 1), one = (x: number, w: string) => (x === 1 ? w.replace(/s$/, '') : w);
    return { lines: [p.worked[0], `${aStr} × ${n} ${one(n, placeWord(-kb))} = ${t} ${one(t, placeWord(-kb - 1))} = ${v.toDecimal()}.`], bad: 1, value: v };
  }
  if (p.rung < 3) return null;
  const xs = partsByPlace(aStr), ys = partsByPlace(bStr), all = xs.flatMap((x) => ys.map((y) => ({ x, y, v: x.mul(y) }))), head = p.worked[0], show = (l: typeof all) => l.map((q) => `${q.x.toDecimal()} × ${q.y.toDecimal()} = ${q.v.toDecimal()}`).join('; ');
  const parts = (keep: typeof all): Work | null => {
    const v = keep.reduce((t, q) => t.add(q.v), Q.int(0));
    return keep.length < 1 || keep.length === all.length ? null : { lines: [head, `Multiply the parts: ${show(keep)}.`, keep.length > 1 ? `Add the parts: ${keep.map((q) => q.v.toDecimal()).join(' + ')} = ${v.toDecimal()}.` : so(v)], bad: 1, value: v };
  };
  if (idea === 'parts-separately' && p.rung === 5) return parts(all.filter((q) => (q.x.isInt() && q.y.isInt()) || (!q.x.isInt() && !q.y.isInt())));
  if (idea !== 'partial-missing') return null;
  // One part left out: the last one that still makes a wrong answer the engine knows (losing the biggest part would be silly).
  for (const drop of [...all].sort((s, t) => s.v.cmp(t.v))) { const w = parts(all.filter((q) => q !== drop)); if (w && isTrap(p, idea, w.value)) return w; }
  return null;
}

function fractions(p: Problem, idea: string): Work | null {
  const read = (s: string) => { const [w, f] = s.includes(' ') ? s.split(' ') : ['0', s], [n, d] = f.split('/').map(Number); return { w: Number(w), n, d, f: Q.of(n, d) }; };
  const [aS, bS] = p.spec.args, x = read(aS), y = read(bS), add = p.spec.op === 'add', sym = add ? '+' : '−', verb = add ? 'Add' : 'Subtract', mixed = x.w > 0, same = x.d === y.d;
  const W = add ? x.w + y.w : x.w - y.w, wholes = `Wholes: ${x.w} ${sym} ${y.w} = ${W}.`, top = add ? x.n + y.n : x.n - y.n, topSum = `${x.n} ${sym} ${y.n} = ${top}`;
  const low = (n: number, d: number) => { const m = Q.of(n, d).toMixed(); return m === `${n}/${d}` ? '' : ` = ${m}`; };
  /** Two fractions put together the wrong way, then the wholes, if there are any. */
  const put = (first: string[], n: number, d: number, bad: number): Work => {
    const v = Q.int(W).add(Q.of(n, d));
    return { lines: [...first, mixed ? `That makes ${n}/${d}${low(n, d)}. ${wholes}` : `That makes ${n}/${d}${low(n, d)}.`, ...(mixed ? [`Together: ${v.toMixed()}.`] : [])], bad, value: v };
  };
  if (idea === 'add-across') {
    const d = add ? x.d + y.d : x.d - y.d;
    return top > 0 && d > 1 ? put([`${verb} the tops: ${topSum}.`, `${verb} the bottoms: ${x.d} ${sym} ${y.d} = ${d}.`], top, d, 1) : null;
  }
  if (idea === 'subtract-tops-add-bottoms') return !add && top > 0 ? put([`Subtract the tops: ${topSum}.`, `Add the bottoms: ${x.d} + ${y.d} = ${x.d + y.d}.`], top, x.d + y.d, 1) : null;
  if (idea === 'keep-one-denominator') { const d = Math.max(x.d, y.d); return !same && top > 0 ? put([`${verb} the tops: ${topSum}.`, `Keep the ${d} on the bottom.`], top, d, 0) : null; }
  if (idea === 'denominators-cancel') return !add && same && !mixed ? { lines: [`The bottoms are both ${x.d}, so they cancel out.`, `${topSum}.`], bad: 0, value: Q.int(top) } : null;
  const L = Number(/^\d+\/(\d+)/.exec(p.worked.find((l) => /\d+\/\d+ [+−] \d+\/\d+/.test(l))?.match(/\d+\/\d+ [+−]/)?.[0] ?? '')?.[1] ?? 0);
  if (!L) return null;
  const nx = x.n * (L / x.d), ny = y.n * (L / y.d);
  if (idea === 'multiply-bottoms-only') {
    if (same || top <= 0 || x.d === L || y.d === L) return null; // with one bottom already right, only one top is wrong: a different answer
    const v = Q.int(W).add(Q.of(top, L)), sumUp = `${x.n}/${L} ${sym} ${y.n}/${L} = ${top}/${L}${mixed ? '' : low(top, L)}.`;
    return { lines: [`Split every piece the same way so the pieces match: ${aS.split(' ').pop()} = ${x.n}/${L}, and ${bS.split(' ').pop()} = ${y.n}/${L}.`, mixed ? `Fractions: ${sumUp} ${wholes}` : sumUp, ...(mixed ? [`Together: ${v.toMixed()}.`] : [])], bad: 0, value: v };
  }
  if (idea === 'wrong-operation') {
    if (mixed) return null;
    const [s, t] = add && nx < ny ? [ny, nx] : [nx, ny], n = add ? s - t : s + t;
    return n > 0 ? { lines: [p.worked[0].replace(/so add the/, 'so subtract the').replace(/so subtract the(?= number)/, add ? 'so subtract the' : 'so add the'), `${s}/${L} ${add ? '−' : '+'} ${t}/${L} = ${n}/${L}${low(n, L)}.`], bad: same ? 0 : 1, value: Q.of(n, L) } : null;
  }
  if (!mixed) return null;
  if (idea === 'wholes-only') { const v = Q.int(W).add(x.f); return { lines: [wholes, `Then the fraction: ${x.n}/${x.d}.`, `Together: ${v.toMixed()}.`], bad: 1, value: v }; }
  if (idea === 'fraction-smaller-from-larger' && !add && nx < ny) {
    const v = Q.int(W).add(Q.of(ny - nx, L));
    return { lines: [p.worked[0], `Fractions: ${ny}/${L} − ${nx}/${L} = ${ny - nx}/${L}. ${wholes}`, `Together: ${v.toMixed()}.`], bad: 1, value: v };
  }
  return null;
}

const isTrap = (p: Problem, idea: string, v: Q) => (p.traps ?? []).some((t) => t.misconception === idea && Q.fromJSON(t.value).eq(v));

/** The work an advisor would show who made this mistake, or null when these numbers don't fit it. */
export function wrongWork(p: Problem, idea: string): Work | null {
  const make = { pv: placeValue, p10: tens, round: rounding, addsub: addSub, mulw: multiply, fadd: fractions }[p.skill as 'pv'];
  const w = make?.(p, idea) ?? null;
  return w && isTrap(p, idea, w.value) ? w : null; // the work has to end where the engine says this mistake ends
}

/**
 * An advisor's finished work on this problem. Null when it should be wrong and none of its known mistakes makes work
 * worth showing (the caller tries other numbers). `prefer`: mistakes this student has made before come up more often.
 * `only`: this mistake and no other, to make the same work again.
 */
export function makeClaim(p: Problem, wrong: boolean, seed: number, prefer: string[] = [], only?: string): Claim | null {
  if (!CLAIM_SKILLS.includes(p.skill) || p.entry === 'choice') return null;
  if (!wrong) return { right: true, lines: p.worked, answer: p.answer.display, value: p.answer.value! };
  const pick = rng(seed || 1), r = rng((seed ^ 0x5bd1) >>> 0 || 1), made = [...new Set((p.traps ?? []).map((t) => t.misconception))].filter((x) => !only || x === only).map((idea) => ({ idea, w: wrongWork(p, idea) })).filter((x): x is { idea: string; w: Work } => !!x.w);
  if (!made.length) return null;
  const own = made.filter((x) => prefer.includes(x.idea)), { idea, w } = pick.pick(own.length && pick.chance(0.6) ? own : made);
  const others: string[] = [];
  for (const o of r.shuffle([...new Set([...(ALSO[p.skill] ?? []), ...(p.traps ?? []).map((t) => t.misconception)])])) {
    const slip = slipOf(p, o);
    if (others.length < 2 && slip && sensible(p, o) && ![idea, ...others].some((x) => clash(x, o) || slipOf(p, x) === slip)) others.push(o);
  }
  const answer = w.answer ?? (p.entry === 'fraction' ? w.value.toMixed() : w.value.toDecimal());
  return { right: false, lines: w.lines, answer, value: w.value.toJSON(), idea, bad: w.bad, whys: r.shuffle([idea, ...others]).map((x) => ({ text: `${cap(slipOf(p, x))}.`, idea: x })) };
}
