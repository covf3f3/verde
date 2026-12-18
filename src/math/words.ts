/**
 * Number names, for the screen and for read-aloud.
 * Decimals are always read by place ("three and five tenths"), never "three point five",
 * so every spoken number rehearses place value.
 */
import { Q } from './rational';

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function under1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} hundred`);
  if (r) {
    if (r < 20) parts.push(ONES[r]);
    else parts.push(TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : ''));
  }
  return parts.join(' ');
}

/** 0 to 999,999,999 in words. */
export function intWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999) throw new Error(`intWords: ${n}`);
  if (n === 0) return 'zero';
  const parts: string[] = [];
  const m = Math.floor(n / 1_000_000);
  const t = Math.floor((n % 1_000_000) / 1000);
  const r = n % 1000;
  if (m) parts.push(`${under1000(m)} million`);
  if (t) parts.push(`${under1000(t)} thousand`);
  if (r) parts.push(under1000(r));
  return parts.join(' ');
}

const PLACE = ['', 'tenth', 'hundredth', 'thousandth', 'ten-thousandth'];

/** 347.392 -> "three hundred forty-seven and three hundred ninety-two thousandths". */
export function decimalWords(q: Q, placesOverride?: number): string {
  const k = placesOverride ?? q.places();
  if (k === null || k > 4) throw new Error(`decimalWords: ${q.toFraction()} is not a decimal to ten-thousandths`);
  const whole = q.floor();
  if (k === 0) return intWords(whole);
  const fracUnits = q.sub(Q.int(whole)).mul(Q.int(10 ** k));
  const f = fracUnits.n; // an integer, because k places are exact
  const fracPart = `${intWords(f)} ${PLACE[k]}${f === 1 ? '' : 's'}`;
  return whole === 0 ? fracPart : `${intWords(whole)} and ${fracPart}`;
}

const DENOM: Record<number, [string, string]> = {
  2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['fourth', 'fourths'], 5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'],
  10: ['tenth', 'tenths'], 12: ['twelfth', 'twelfths'], 100: ['hundredth', 'hundredths'], 1000: ['thousandth', 'thousandths'],
};

const ORDINAL_LAST: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

/** Names for pieces of a whole: pieceNames(4) -> ['fourth', 'fourths']; pieceNames(24) -> ['twenty-fourth', 'twenty-fourths']. */
export function pieceNames(d: number): [string, string] {
  if (DENOM[d]) return DENOM[d];
  if (!Number.isInteger(d) || d < 2) throw new Error(`pieceNames: ${d}`);
  const words = intWords(d);
  const m = /([a-z]+)$/.exec(words)!;
  const last = m[1];
  const ord = ORDINAL_LAST[last] ?? (last.endsWith('y') ? last.slice(0, -1) + 'ieth' : last + 'th');
  const one = words.slice(0, words.length - last.length) + ord;
  return [one, one + 's'];
}

function properFractionWords(n: number, d: number): string {
  const name = pieceNames(d);
  return `${intWords(n)} ${n === 1 ? name[0] : name[1]}`;
}

/** Read a fraction exactly as written, without reducing: "2 6/18" -> "two and six eighteenths". */
export function literalFractionWords(label: string): string {
  const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(label.trim());
  if (!m) return label;
  if (Number(m[3]) === 1) return intWords(Number(m[2]) + Number(m[1] ?? 0));
  const frac = properFractionWords(Number(m[2]), Number(m[3]));
  return m[1] ? `${intWords(Number(m[1]))} and ${frac}` : frac;
}

/** 9/4 -> "nine fourths"; mixed: "two and one fourth". */
export function fractionWords(q: Q, mixed = true): string {
  if (q.d === 1) return intWords(q.n);
  if (!mixed || q.n < q.d) return properFractionWords(q.n, q.d);
  const w = q.floor();
  const r = q.sub(Q.int(w));
  return `${intWords(w)} and ${properFractionWords(r.n, r.d)}`;
}

/** Same value, written as the student would see it: decimals stay decimals, fractions stay fractions. */
export function say(q: Q, as: 'decimal' | 'fraction' | 'mixed', places?: number): string {
  if (as === 'decimal') return decimalWords(q, places);
  return fractionWords(q, as === 'mixed');
}

/** 304.68 -> "300 + 4 + 0.6 + 0.08" (zero digits are left out). */
export function expandedForm(q: Q): string {
  const k = q.places();
  if (k === null) throw new Error('expandedForm: not a decimal');
  const s = q.toDecimal().replace(/,/g, '');
  const [w, f = ''] = s.split('.');
  const parts: string[] = [];
  for (let i = 0; i < w.length; i++) {
    const digit = w[i];
    if (digit !== '0') parts.push(digit + '0'.repeat(w.length - 1 - i));
  }
  for (let i = 0; i < f.length; i++) {
    if (f[i] !== '0') parts.push('0.' + '0'.repeat(i) + f[i]);
  }
  return parts.length ? parts.map((p) => Q.dec(p).toDecimal()).join(' + ') : '0';
}

/** Read an expanded form aloud: "three hundred plus four plus six tenths plus eight hundredths". */
export function expandedWords(expanded: string): string {
  return expanded.split(' + ').map((p) => decimalWords(Q.dec(p.replace(/,/g, '')))).join(' plus ');
}

const SUPER: Record<string, number> = { '\u00b9': 1, '\u00b2': 2, '\u00b3': 3 };
const POWER_NAME = ['', 'first', 'second', 'third'];

/**
 * Turn any on-screen line into words for read-aloud, so a browser voice never reads "3/5" as a date
 * or "4.75" as "four point seven five". Decimals are read by place, fractions as written.
 */
export function speakable(text: string): string {
  let s = text;
  s = s.replace(/(\d+)([\u00b9\u00b2\u00b3])/g, (_, b, sup) => `${intWords(Number(b))} to the ${POWER_NAME[SUPER[sup]]} power`);
  s = s.replace(/\b(\d+)s\b/g, (_, n) => { const w = intWords(Number(n)); return w.endsWith('x') ? w + 'es' : w + 's'; });
  s = s.replace(/\b(\d+) (\d+)\/(\d+)\b/g, (m) => literalFractionWords(m));
  s = s.replace(/\b(\d+)\/(\d+)\b/g, (m) => literalFractionWords(m));
  s = s.replace(/\$?\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|\$?\b\d+\.\d+\b|\$?\b\d+\b/g, (m) => {
    const raw = m.replace(/^\$/, '').replace(/,/g, '');
    const k = raw.includes('.') ? raw.split('.')[1].length : 0;
    try {
      return k <= 4 ? decimalWords(Q.dec(raw), k) : raw.split('').map((c) => (c === '.' ? 'point' : intWords(Number(c)))).join(' ');
    } catch {
      return m;
    }
  });
  s = s
    .replace(/ \+ /g, ' plus ')
    .replace(/ [\u2212-] /g, ' minus ')
    .replace(/ \u00d7 /g, ' times ')
    .replace(/ \u00f7 /g, ' divided by ')
    .replace(/ = /g, ' equals ')
    .replace(/ < /g, ' is less than ')
    .replace(/ > /g, ' is greater than ')
    .replace(/\u2192/g, ' becomes ');
  return s;
}
