/**
 * Verde · simplest form (M3v) [Sean 12/28, 10:30 AM: "Fraction problems should prompt for an answer in simplest terms and mixed numbers instead of
 * improper fractions. When a player inputs an answer that isn't in the best format, the game will tell them they're right but need that further
 * step (with hints available to get started on simplifying correctly)."]
 *
 * The amount is what's graded: 10/8 is right for 1 1/4, and the ladder counts it that way (the Unit 3 test's own key takes either). Writing it
 * another way is a step of its own, which costs nothing. No screen code, so tests reach it; mathcard.ts asks.
 *
 * Learning Commons for KY.4.NF.1 (pulled 12/28) had only the Eedi fallback, 50 rows. The ones that fit: takes the same number away from the top
 * and the bottom, changes only one of them, and simplifies only when told to. KY.4.NF.3's three Illustrative Mathematics notes were off topic.
 */
import { Q } from './rational';

export interface Written { w: number; n: number; d: number } // 1 2/8 is { w: 1, n: 2, d: 8 }; a whole number has n 0 and d 1
/** How an answer was typed: "1 2/8", "10/8" or "3". Null when it isn't a whole number or a fraction. */
export function written(text: string): Written | null {
  const m = /^(?:(\d+)(?:\s+(?=\d+\s*\/)|$))?(?:(\d+)\s*\/\s*(\d+))?$/.exec(text.trim());
  if (!m || (m[1] === undefined && m[2] === undefined) || Number(m[3] ?? 1) === 0) return null;
  return { w: Number(m[1] ?? 0), n: Number(m[2] ?? 0), d: Number(m[3] ?? 1) };
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const show = (x: Written): string => (x.d === 1 && !x.n ? String(x.w) : `${x.w ? `${x.w} ` : ''}${x.n}/${x.d}`);

/** What it still needs: the wholes taken out of a fraction that's 1 or more, or a top and bottom that share a factor. Null: it's as simple as it gets. */
export type Need = 'whole' | 'simplest';
export function needOf(text: string): Need | null {
  const x = written(text);
  if (!x || x.d === 1 && !x.n) return null;
  return x.n >= x.d || x.n === 0 ? 'whole' : gcd(x.n, x.d) > 1 ? 'simplest' : null;
}
/** The same amount the way it should be written: 1 1/4. */
export const simplestOf = (text: string): string => Q.parse(text)!.toMixed();

/** A number that goes into both, the easiest one to spot: 2, then 5, then 10, 3, 4, 6… up to the greatest. */
export function shared(n: number, d: number): number {
  const g = gcd(n, d);
  return [2, 5, 3, 7, 11, 13].find((k) => g % k === 0) ?? g;
}
const PIECE: Record<number, string> = { 2: 'halves', 3: 'thirds', 4: 'fourths', 5: 'fifths', 6: 'sixths', 7: 'sevenths', 8: 'eighths', 9: 'ninths', 10: 'tenths', 12: 'twelfths', 100: 'hundredths' };
const isMixed = (x: Written): boolean => x.n % x.d !== 0;

/** "10/8 is right. One more step: it's more than 1, so write it as a mixed number." `closer`: it was already asked once, and this is nearer. */
export function askFor(text: string, closer = false): string {
  const x = written(text)!, need = needOf(text)!;
  const head = closer ? `${show(x)} is closer, and still right.` : `${show(x)} is right. One more step:`;
  if (need === 'simplest') return `${head} ${closer ? 'A number still goes into both' : 'write it in simplest form. A number goes into both'} ${x.n} and ${x.d}.`;
  if (x.n === 0) return `${head} the fraction part is 0, so write only the whole number.`;
  if (!isMixed(x)) return `${head} write it as a whole number.`;
  return `${head} ${x.w ? `${x.n}/${x.d} is more than 1, so take out the whole` : 'it’s more than 1, so write it as a mixed number'}.`;
}

/** How to start: every step but the last. */
export function startOn(text: string): string[] {
  const x = written(text)!;
  if (needOf(text) === 'simplest') {
    const k = shared(x.n, x.d);
    const why = k === 2 ? `${x.n} and ${x.d} are both even, so 2 goes into both.` : k === 5 ? `${x.n} and ${x.d} both end in 0 or 5, so 5 goes into both.` : `${k} goes into both ${x.n} and ${x.d}. Count by ${k}s to check.`;
    return [why, `Divide the top and the bottom by ${k}. The pieces get bigger, and there are fewer of them, so the amount stays the same.`];
  }
  if (x.n === 0) return [`0/${x.d} is no pieces at all.`];
  const p = PIECE[x.d] ?? `pieces of 1/${x.d}`;
  return [`${x.d}/${x.d} makes 1 whole.`, isMixed(x) ? `How many wholes are in ${x.n}/${x.d}? The pieces left over stay ${p}.${x.w ? ` Then add the ${x.w} you already have.` : ''}` : `How many wholes are in ${x.n}/${x.d}? Nothing is left over.`];
}

/** The whole step worked out, after two misses: "10 ÷ 8 is 1, with 2 left over, so 10/8 = 1 2/8. Then 2 ÷ 2 = 1, 8 ÷ 2 = 4, so 1 2/8 = 1 1/4." */
export function workedOutOf(text: string): string {
  const x = written(text)!, out: string[] = [];
  let { w, n } = x; const { d } = x;
  if (n >= d || (n === 0 && d > 1)) {
    const was = show(x), k = Math.floor(n / d), left = n % d;
    const how = !n ? `0/${d} is no pieces at all` : `${n} ÷ ${d} ${left ? `is ${k}, with ${left} left over` : `= ${k}`}`;
    w += k; n = left;
    out.push(`${how}, so ${was} = ${n ? show({ w, n, d }) : w}.`);
  }
  const g = n ? gcd(n, d) : 1;
  if (g > 1) { const say = `${n} ÷ ${g} = ${n / g}, ${d} ÷ ${g} = ${d / g}, so ${show({ w, n, d })} = ${show({ w, n: n / g, d: d / g })}.`; out.push(out.length ? `Then ${say}` : say); }
  return out.join(' ');
}

/** A try at the step that isn't the same amount: what it did, when that shows, and what keeps the amount the same. */
export function notSame(from: string, tried: string): string {
  const a = written(from)!, b = written(tried), need = needOf(from);
  const fix = need === 'simplest' ? 'Divide the top and the bottom by the same number.' : `${a.d}/${a.d} makes 1 whole.`;
  if (!b) return `That isn’t the same amount as ${show(a)}. ${fix}`;
  const said = show(b);
  if (need === 'simplest' && a.w === b.w && b.n > 0) {
    if (a.n - b.n > 0 && a.n - b.n === a.d - b.d) return `${said} takes ${a.n - b.n} away from the top and the bottom, and that changes the amount. ${fix}`;
    if (a.d === b.d) return `Only the top changed, so ${said} isn’t the same amount as ${show(a)}. ${fix}`;
    if (a.n === b.n) return `Only the bottom changed, so ${said} isn’t the same amount as ${show(a)}. ${fix}`;
  }
  return `${said} isn’t the same amount as ${show(a)}. ${fix}`;
}

/** The picture beside the hint: the amount in bars of 1 whole, cut the way it was typed. For simplest form, thick lines group the pieces. Null when it wouldn't fit. */
export function amountBars(text: string): string | null {
  const x = written(text)!, need = needOf(text), { n, d } = x;
  if (d < 2 || d > 40 || n > 100 || !n) return null;
  const wholes = need === 'simplest' ? 1 : Math.ceil(n / d);
  if (wholes > 5) return null;
  const W = 264, bh = wholes > 2 ? 22 : 30, gap = 8, cw = W / d, k = need === 'simplest' ? shared(n, d) : 0, H = wholes * (bh + gap) + 8;
  let s = '';
  for (let r = 0; r < wholes; r++) {
    const y = 6 + r * (bh + gap);
    for (let c = 0; c < d; c++) s += `<rect x="${(8 + c * cw).toFixed(2)}" y="${y}" width="${cw.toFixed(2)}" height="${bh}" fill="${r * d + c < n ? '#4fc1b8' : '#fff'}" stroke="#2a1d05" stroke-width="1"/>`;
    s += `<rect x="8" y="${y}" width="${W}" height="${bh}" fill="none" stroke="#2a1d05" stroke-width="2.5"/>`;
    if (k) for (let c = k; c < d; c += k) s += `<path d="M${(8 + c * cw).toFixed(2)} ${y - 4}V${y + bh + 4}" stroke="#8a2be2" stroke-width="4"/>`;
  }
  return `<svg viewBox="0 0 280 ${H}" width="280" height="${H}" role="img" aria-label="${n} pieces of 1/${d}, in ${wholes === 1 ? 'a bar' : 'bars'} of 1 whole${k ? `, with lines around every ${k} pieces` : ''}">${s}</svg>`;
}
