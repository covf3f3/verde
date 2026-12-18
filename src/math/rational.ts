/**
 * Exact numbers for Verde.
 *
 * Every fraction and decimal a student sees is a Q: a fraction of two safe integers kept in
 * lowest terms. Nothing a student sees or is graded on ever passes through floating-point
 * arithmetic (in plain JavaScript, 0.1 + 0.2 is 0.30000000000000004).
 */

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

function safe(x: number, what: string): number {
  if (!Number.isSafeInteger(x)) throw new Error(`Q: ${what} is not a safe integer (${x})`);
  return x;
}

const POW10 = [1, 10, 100, 1000, 10000, 100000, 1000000];

export class Q {
  readonly n: number;
  readonly d: number;

  private constructor(n: number, d: number) {
    this.n = n;
    this.d = d;
  }

  /** n/d in lowest terms, with a positive denominator. */
  static of(n: number, d = 1): Q {
    safe(n, 'numerator');
    safe(d, 'denominator');
    if (d === 0) throw new Error('Q: denominator is zero');
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d);
    return new Q(n / g, d / g);
  }

  static int(n: number): Q {
    return Q.of(n, 1);
  }

  /** From a decimal string such as "3.25", "0.4", "12" or ".5". */
  static dec(s: string): Q {
    const q = Q.parse(s);
    if (!q) throw new Error(`Q.dec: not a number: ${s}`);
    return q;
  }

  /** From an integer count of a decimal place: Q.scaled(325, 2) is 3.25. */
  static scaled(units: number, places: number): Q {
    return Q.of(units, POW10[places]);
  }

  add(o: Q): Q {
    return Q.of(safe(this.n * o.d + o.n * this.d, 'sum'), safe(this.d * o.d, 'denominator'));
  }
  sub(o: Q): Q {
    return Q.of(safe(this.n * o.d - o.n * this.d, 'difference'), safe(this.d * o.d, 'denominator'));
  }
  mul(o: Q): Q {
    return Q.of(safe(this.n * o.n, 'product'), safe(this.d * o.d, 'denominator'));
  }
  div(o: Q): Q {
    if (o.n === 0) throw new Error('Q: division by zero');
    return Q.of(safe(this.n * o.d, 'quotient'), safe(this.d * o.n, 'denominator'));
  }
  cmp(o: Q): -1 | 0 | 1 {
    const a = safe(this.n * o.d, 'compare');
    const b = safe(o.n * this.d, 'compare');
    return a < b ? -1 : a > b ? 1 : 0;
  }
  eq(o: Q): boolean {
    return this.n === o.n && this.d === o.d;
  }
  lt(o: Q): boolean {
    return this.cmp(o) < 0;
  }
  gt(o: Q): boolean {
    return this.cmp(o) > 0;
  }
  isInt(): boolean {
    return this.d === 1;
  }
  /** The whole number at or below this value. */
  floor(): number {
    const r = ((this.n % this.d) + this.d) % this.d;
    return (this.n - r) / this.d;
  }
  /** Fewest decimal places (up to 6) that write this value exactly, or null if it doesn't terminate. */
  places(): number | null {
    for (let k = 0; k < POW10.length; k++) if (POW10[k] % this.d === 0) return k;
    return null;
  }

  /** "4.75", "0.4", "12". minPlaces pads (money: 2). Throws if the value doesn't terminate within 6 places. */
  toDecimal(minPlaces = 0): string {
    const k0 = this.places();
    if (k0 === null) throw new Error(`Q: ${this.toFraction()} has no exact decimal`);
    const k = Math.max(k0, minPlaces);
    const units = safe((this.n * POW10[k]) / this.d, 'decimal units');
    const neg = units < 0;
    const digits = String(Math.abs(units)).padStart(k + 1, '0');
    const whole = digits.slice(0, digits.length - k);
    const frac = digits.slice(digits.length - k);
    return (neg ? '-' : '') + groupThousands(whole) + (k ? '.' + frac : '');
  }

  /** "3/4", "5/4", "7". */
  toFraction(): string {
    return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`;
  }

  /** "2 1/4", "3/4", "7". */
  toMixed(): string {
    if (this.d === 1) return String(this.n);
    const w = this.floor();
    const r = this.sub(Q.int(w));
    return w === 0 ? r.toFraction() : `${w} ${r.toFraction()}`;
  }

  /** Machine form for saves and the verifier: "n/d". */
  toJSON(): string {
    return `${this.n}/${this.d}`;
  }

  static fromJSON(s: string): Q {
    const m = /^(-?\d+)\/(\d+)$/.exec(s);
    if (!m) throw new Error(`Q.fromJSON: ${s}`);
    return Q.of(Number(m[1]), Number(m[2]));
  }

  /**
   * Read what a student typed: 12, 3,600, 4.75, .5, $2.50, 3/4, 2 1/4. Returns null if it isn't a number.
   * Values are kept exactly; "2.50" and "2.5" are the same value.
   */
  static parse(raw: string): Q | null {
    let s = String(raw).trim().replace(/\s+/g, ' ').replace(/^\$/, '');
    if (s === '') return null;
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    let m: RegExpExecArray | null;
    if ((m = /^(\d+)$/.exec(s))) return Q.int(Number(m[1]));
    if ((m = /^(\d*)\.(\d+)$/.exec(s)) || (m = /^(\d+)\.()$/.exec(s))) {
      const whole = m[1] === '' ? 0 : Number(m[1]);
      const frac = m[2];
      if (frac.length > 6) return null;
      return Q.int(whole).add(Q.scaled(frac === '' ? 0 : Number(frac), frac.length));
    }
    if ((m = /^(\d+)\s?\/\s?(\d+)$/.exec(s))) {
      if (Number(m[2]) === 0) return null;
      return Q.of(Number(m[1]), Number(m[2]));
    }
    if ((m = /^(\d+)\s(\d+)\s?\/\s?(\d+)$/.exec(s))) {
      if (Number(m[3]) === 0) return null;
      return Q.int(Number(m[1])).add(Q.of(Number(m[2]), Number(m[3])));
    }
    return null;
  }
}

function groupThousands(whole: string): string {
  // 3600 -> 3,600. Four-digit numbers get a comma too, as in the FCPS materials.
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Round half up to a number of decimal places (0 = whole number). */
export function roundTo(q: Q, places: number): Q {
  const scaled = q.mul(Q.int(POW10[places]));
  const twice = scaled.mul(Q.int(2));
  // floor(x + 1/2) == floor((2x + 1) / 2)
  const r = twice.add(Q.int(1)).div(Q.int(2)).floor();
  return Q.scaled(r, places);
}

/** Cut off (no rounding) at a number of decimal places. */
export function truncTo(q: Q, places: number): Q {
  return Q.scaled(q.mul(Q.int(POW10[places])).floor(), places);
}

export const ZERO = Q.int(0);
export const ONE = Q.int(1);
export const HALF = Q.of(1, 2);
