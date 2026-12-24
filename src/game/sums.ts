/**
 * Verde · sums the screen shows [Sean 12/21: "No math should be hidden in Verde," and "I want it
 * shown but not ostentatiously. The lore tree is a great execution of this"]. A sum is its parts
 * (3 workers × 0.5, 1 from the Town Hall) and their total, exact. The same sum is written on screen
 * ("👷 3 × 0.5 + 🏛️ 1 = 2.5") and in words for read-aloud, so the two never disagree.
 *
 * No screen code here: ui.ts draws a sum with each part in its own chip, so 3 × 0.5 + 2 × 2 is read
 * a part at a time. tools/math/check_sums.cjs finds every "… = …" in the game's text and works it
 * out again; the unit tests and the end-to-end test both use it.
 */
import { Q } from '../math/rational';

/** One part: `n` of something at `each`, or a plain amount. `what` says it in words ("3 workers"). */
export interface Part { icon: string; what: string; v: Q; n?: Q; each?: Q; places?: number; names?: [string, string]; worked?: true; less?: true } // worked: `what` ends in the math itself ("12 − 8"). less: taken away, so it comes last (M3f)
export interface Sum { parts: Part[]; total: Q; unit: string; places?: number }

/** Written the way the game writes it: strengths keep their tenths (9.0), everything else as short as it is exact. A number with no exact decimal (a third of the way, in an old save) is a mixed number. */
export function num(q: Q, places?: number): string {
  try { return q.toDecimal(places); } catch { return q.toMixed(); }
}

export const times = (icon: string, what: string, n: number, each: string | Q, places?: number): Part => {
  const N = Q.int(n), E = typeof each === 'string' ? Q.dec(each) : each;
  return { icon, what, n: N, each: E, v: N.mul(E), places };
};
export const plain = (icon: string, what: string, v: Q | number | string, places?: number): Part => ({ icon, what, v: typeof v === 'number' ? Q.int(v) : typeof v === 'string' ? Q.dec(v) : v, places });

/** So many of a thing at so much each: "3 workers" at 0.5. Knows its names, so towns' parts can be counted together (`together`). */
export const count = (icon: string, names: [string, string], n: number, each: string | Q, places?: number): Part => ({ ...times(icon, `${n} ${names[n === 1 ? 0 : 1]}`, n, each, places), names });

/** The same things from different towns, counted together: 3 workers and 2 workers at 0.5 are 5 workers. */
export function together(parts: Part[]): Part[] {
  const out: Part[] = [];
  for (const p of parts) {
    const k = p.names ? out.findIndex((x) => x.names?.[0] === p.names![0] && x.each!.eq(p.each!)) : -1;
    if (k < 0) out.push(p); else out[k] = count(p.icon, p.names!, out[k].n!.add(p.n!).floor(), p.each!, p.places);
  }
  return out;
}

/** The parts that come to something, added up. */
export function sum(parts: Part[], unit: string, places?: number): Sum {
  const some = parts.filter((p) => p.v.gt(Q.int(0)));
  return { parts: some, total: some.reduce((a, p) => (p.less ? a.sub(p.v) : a.add(p.v)), Q.int(0)), unit, places };
}
/** The sign a part goes after: "3 + 2 − 1". */
export const signOf = (p: Part): string => (p.less ? ' − ' : ' + ');
const joined = (parts: Part[], text: (p: Part) => string): string => parts.map((p, i) => (i ? signOf(p) : '') + text(p)).join('');

/** One part as written: "👷 3 × 0.5". */
export const partText = (p: Part): string => `${p.icon ? `${p.icon} ` : ''}${p.n && p.each ? `${num(p.n)} × ${num(p.each, p.places)}` : num(p.v, p.places)}`;

/** The same part with its words: "👥 16 citizens × 1", "🏘️ Fern Gap 9.5". */
export const partNamed = (p: Part): string => `${p.icon ? `${p.icon} ` : ''}${p.n && p.each ? `${p.what} × ${num(p.each, p.places)}` : `${p.what} ${num(p.v, p.places)}`}`;

/** The whole sum: "👷 3 × 0.5 + 🌾 2 × 2 = 5.5". A single plain amount is just itself. */
export function sumText(s: Sum): string {
  const total = num(s.total, s.places);
  if (!s.parts.length) return total;
  const left = joined(s.parts, partText);
  return s.parts.length === 1 && !s.parts[0].n ? left : `${left} = ${total}`;
}

/** The sum in words, each part worked out first: "3 workers, 0.5 each: 1.5. Town Hall: 1. 1.5 + 1 = 2.5 food." */
export function sumWords(s: Sum): string {
  const total = `${num(s.total, s.places)} ${s.unit}`.trim();
  if (!s.parts.length) return `${total}.`;
  const each = s.parts.map((p) => (p.n && p.each ? `${p.what}, ${num(p.each, p.places)} each: ${num(p.v, p.places)}.` : `${p.what}: ${num(p.v, p.places)}${p.less ? ' less' : ''}.`));
  if (s.parts.length === 1) return each[0].replace(/\.$/, ` ${s.unit}.`);
  return `${each.join(' ')} ${joined(s.parts, (p) => num(p.v, p.places))} = ${total}.`;
}
/** Each part's own total, added up (and taken away): "1.5 + 4 − 2 = 3.5". Empty for one part. */
export const totalsText = (s: Sum): string => (s.parts.length > 1 ? `${joined(s.parts, (p) => num(p.v, p.places))} = ${num(s.total, s.places)}` : '');

/**
 * Work added night by night until it's done: "5 + 2 = 7". Many nights the same are written as a
 * times: "6 × 2 = 12". `head`: work done before the first night (a foundation's head start).
 */
export function addUp(head: Q, nights: Q[]): string {
  const all = [...(head.gt(Q.int(0)) ? [head] : []), ...nights], total = all.reduce((a, q) => a.add(q), Q.int(0));
  if (all.length === 1) return num(all[0]);
  if (all.length <= 4) return `${all.map((q) => num(q)).join(' + ')} = ${num(total)}`;
  // Runs of the same amount: 2 + 2 + 2 + 2 + 1 is 4 × 2 + 1.
  const runs: { q: Q; n: number }[] = [];
  for (const q of all) { const last = runs.at(-1); if (last && last.q.eq(q)) last.n++; else runs.push({ q, n: 1 }); }
  return `${runs.map((r) => (r.n > 1 ? `${r.n} × ${num(r.q)}` : num(r.q))).join(' + ')} = ${num(total)}`;
}

/** The nights it takes to gather `left` at `per` a night: 5 at 2 a night is 2, 2 and 1. Null when nothing is coming in. */
export function nightsFor(left: Q, per: Q): Q[] | null {
  if (!left.gt(Q.int(0))) return [];
  if (!per.gt(Q.int(0))) return null;
  const out: Q[] = [];
  for (let l = left; l.gt(Q.int(0)); l = l.sub(per)) out.push(l.lt(per) ? l : per);
  return out;
}

/** A share of something, worked out: "3/4 × 3.5 = 2.625, kept to copper: 2.62". `kept`: what was really paid, when it was cut to copper or to whole ones. */
export function shareText(share: Q, of: Q, kept: Q, why = 'kept to copper'): string {
  const exact = of.mul(share);
  return `${share.toFraction()} × ${num(of)} = ${num(exact)}${exact.eq(kept) ? '' : `, ${why}: ${num(kept)}`}`;
}

/** What a store did: "3.5 + 1 = 4.5", or "3.5 − 0.37 = 3.13". Null when it didn't change. */
export function changeText(was: Q, now: Q): string | null {
  if (was.eq(now)) return null;
  return now.gt(was) ? `${num(was)} + ${num(now.sub(was))} = ${num(now)}` : `${num(was)} − ${num(was.sub(now))} = ${num(now)}`;
}
