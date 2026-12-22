/* Verde · checks every sum the game shows [Sean 12/21: "No math should be hidden in Verde"].
 *
 * checkSums(text) finds each "… = …" in a piece of the game's text and works it out again with its
 * own exact arithmetic (whole-number fractions in BigInt, nothing shared with the game's code).
 * Returns what's wrong, or an empty list. The unit tests run it over the news, the ledger and the
 * cards; the end-to-end test runs it over every screen it opens.
 *
 * It reads "6 × 1.5 + 2.0 = 11.0", "1/3 of 24 = 8" and "4.8 + 4.5 = 9.3 of 12 work", skipping words
 * and pictures. A chain like "8 + 3 = 11 + 2 = 13" is wrong: both sides of every = have to match.
 */
const gcd = (a, b) => (b ? gcd(b, a % b) : a < 0n ? -a : a);
const frac = (n, d = 1n) => { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; };
function number(s) {
  const mixed = /^(\d+) (\d+)\/(\d+)$/.exec(s);
  if (mixed) return frac(BigInt(mixed[1]) * BigInt(mixed[3]) + BigInt(mixed[2]), BigInt(mixed[3]));
  const f = /^(\d+)\/(\d+)$/.exec(s);
  if (f) return frac(BigInt(f[1]), BigInt(f[2]));
  const [w, p = ''] = s.replace(/,/g, '').split('.');
  return frac(BigInt(w + p), 10n ** BigInt(p.length));
}
const OPS = {
  '+': (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d), '−': (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d),
  '×': (a, b) => frac(a.n * b.n, a.d * b.d), '÷': (a, b) => (b.n ? frac(a.n * b.d, a.d * b.n) : null),
};
const NUM = String.raw`\d+ \d+\/\d+|\d+\/\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`;

/** One side of an equation, × and ÷ first. Null when it isn't a sum this can read. */
function side(s) {
  const t = s.match(new RegExp(`${NUM}|[+−×÷]`, 'g')) || [];
  if (!t.length || t.length % 2 === 0) return null;
  if (t.some((x, i) => (i % 2 ? !OPS[x] : !!OPS[x]))) return null;
  const vals = [number(t[0])], ops = [];
  for (let i = 1; i < t.length; i += 2) {
    const v = number(t[i + 1]);
    if (t[i] === '×' || t[i] === '÷') { const r = OPS[t[i]](vals.pop(), v); if (!r) return null; vals.push(r); } else { ops.push(t[i]); vals.push(v); }
  }
  return vals.slice(1).reduce((a, v, i) => OPS[ops[i]](a, v), vals[0]);
}

function checkSums(text) {
  const wrong = [];
  for (const line of String(text).split('\n')) {
    if (!line.includes('=')) continue;
    const plain = line.replace(/[\u2212-](?=\s)/g, '−').replace(/＋/g, '+').replace(/(\d+\/\d+) of (?=\d)/g, '$1 × ').replace(/ of (?:its )?\d[\d.,]*\d*(?= work| ·|\.|$|:| )/g, ' ');
    for (const part of plain.split(/[:;·()“”]|,\s|[.!?]\s|[.!]$/)) {
      if (!part.includes('=') || /[?_]/.test(part)) continue;
      const sides = part.split('=').map((s) => side(s.replace(/[^\d.,/+−×÷ ]/g, ' ').replace(/[.,](?!\d)/g, ' ').replace(/\s+/g, ' ').trim()));
      if (sides.some((v) => !v)) { wrong.push(`can’t read: ${part.trim()}`); continue; }
      if (sides.some((v) => v.n * sides[0].d !== sides[0].n * v.d)) wrong.push(`not equal: ${part.trim()}`);
      if (sides.some((v) => v.n < 0n)) wrong.push(`below zero: ${part.trim()}`);
    }
  }
  return wrong;
}
/** How many sums it can find, so a test can tell "all true" from "none there". */
const countSums = (text) => (String(text).match(/=/g) || []).length;
module.exports = { checkSums, countSums };
