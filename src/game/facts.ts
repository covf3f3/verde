/**
 * Verde · math facts, for the rhythm in battle (M5) [Sean 12/30, 10:28 PM: "I've overlooked fact fluency, which is a core component that any math
 * teacher will be looking for… songs and rhythm are excellent tools to connect with this, and the battle system is ripe for an expansion"].
 * KY.3.OA.7, "fluently multiply and divide within 100", which 5th grade leans on every day. No screen code: beatview.ts plays it, and beat.ts keeps the time.
 *
 * - A play is one fact in three beats: a factor, a factor, the product. Three drums hold numbers, and the student hits the right one on each beat.
 * - **A new fact is an echo** (Sean's design): the student sees it whole, "3 × 9 = 27", and plays it back. **Once it's been played back well twice, the
 *   product is hidden,** and on the last beat the drums hold three products (27, 24 and 36). With only 3, 9 and 27 to pick from, the biggest is always last,
 *   so nobody would ever need the fact (the same kind of pattern Sean caught in rounding). A miss brings the whole fact back for one play.
 * - The wrong products are neighbors in the table, because those are the mistakes real students make: one row or one column off. Which of the three is
 *   biggest, middle or smallest is even, so no place is a better guess than another.
 * - A few new facts at a time, mixed in with ones the student knows (`nextFact`). Easy ones first: 2s and 5s, then 3s and 4s, then 9s, then 6s, 7s and 8s.
 * - After a miss, the card shows a fact that helps (`helper`): "10 × 9 = 90. Take away one 9." Curated Illustrative Mathematics for KY.3.OA.7 (pulled 12/30)
 *   asks just that: "Is there a multiplication fact you know that could help you with this fact?" FCPS's framework calls these derived facts.
 *
 * Claude's numbers. Say "comes back right away", never "mastered".
 */
import { rng } from '../math/rng';
import type { Rng } from '../math/rng';

/** Drums, left to right: A, W and D on the keyboard, and a quick, a high and a wide attack. */
export type Drum = 0 | 1 | 2;
export type FactMode = 'echo' | 'recall';
export interface FactCard {
  key: string; a: number; b: number; product: number; mode: FactMode;
  /** What the drums hold for the two factors, and for the product. An echo's drums stay as they are. */
  first: [number, number, number]; last: [number, number, number];
  /** The drum to hit on each beat. */
  hits: [Drum, Drum, Drum];
}
/** One fact's record: 0 echo or 1 recall; how many right in a row at that; echoes right and missed; recalled right and missed; the last day. */
export type FactLine = [stage: 0 | 1, run: number, echoed: number, echoMissed: number, right: number, missed: number, day: number];
export interface FactLog {
  by: Record<string, FactLine>;
  /** The last few facts played, so none comes straight back; and the last ten recalls, 1 for right. */
  last: string[]; recent: number[];
  /** Plays by how they came out: on the beat, off it, flubbed, let pass. The same for a student playing at their own pace. */
  beat: [on: number, off: number, flub: number, pass: number]; own: [right: number, flub: number, pass: number];
  /** The student's own choice, when the teacher hasn't made it: with the beat, or at their own pace. */
  pace?: 'beat' | 'own';
  /** How fast (beat.ts), how many on the beat in a row, and how late this Chromebook's sound comes, in ms. */
  tempo: number; run: number; lag: number;
}
export const newFacts = (): FactLog => ({ by: {}, last: [], recent: [], beat: [0, 0, 0, 0], own: [0, 0, 0], tempo: 0, run: 0, lag: 0 });

export const keyOf = (a: number, b: number): string => (a <= b ? `${a}x${b}` : `${b}x${a}`);
const pairs = (keep: (a: number, b: number) => boolean): string[] => { const out: string[] = []; for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) if (keep(a, b)) out.push(`${a}x${b}`); return out; };
const has = (a: number, b: number, n: number) => a === n || b === n;
/** The 36 facts from 2 × 2 to 9 × 9, in the order they come up. */
export const FACT_GROUPS: { name: string; keys: string[] }[] = [
  { name: '2s and 5s', keys: pairs((a, b) => has(a, b, 2) || has(a, b, 5)) },
  { name: '3s and 4s', keys: pairs((a, b) => !has(a, b, 2) && !has(a, b, 5) && !has(a, b, 9) && (has(a, b, 3) || has(a, b, 4))) },
  { name: '9s', keys: pairs((a, b) => has(a, b, 9) && !has(a, b, 2) && !has(a, b, 5)) },
  { name: '6s, 7s and 8s', keys: pairs((a, b) => a >= 6 && b <= 8) },
];
export const FACTS: string[] = FACT_GROUPS.flatMap((g) => g.keys);

/** Two clean echoes and the product is hidden; three right in a row after that, and it only comes back now and then. */
export const ECHOES = 2, STEADY = 3;
/** How many facts a student is working on at once. */
const WORKING = 4;
export const steady = (f: FactLine | undefined): boolean => !!f && f[0] === 1 && f[1] >= STEADY;
const factors = (key: string): [number, number] => key.split('x').map(Number) as [number, number];
/** A student who's been getting nearly every hidden product starts new facts with it hidden, too. */
export const quick = (log: FactLog): boolean => log.recent.length >= 8 && log.recent.slice(-8).filter(Boolean).length >= 7;

/** Which fact comes next: one being learned, one that's steady (about 1 in 3), or a new one when there's room. */
export function nextFact(log: FactLog, g: Rng): string {
  const seen = Object.keys(log.by), learning = seen.filter((k) => !steady(log.by[k])), known = seen.filter((k) => steady(log.by[k])), fresh = FACTS.filter((k) => !log.by[k]);
  const rested = (ks: string[], n = 2) => { const out = ks.filter((k) => !log.last.slice(-n).includes(k)); return out.length ? out : ks.filter((k) => k !== log.last.at(-1)); };
  const oldest = (ks: string[]) => [...ks].sort((x, y) => log.last.lastIndexOf(x) - log.last.lastIndexOf(y) || log.by[x][6] - log.by[y][6])[0];
  const add = () => { const group = FACT_GROUPS.find((x) => x.keys.some((k) => !log.by[k]))!; return g.pick(group.keys.filter((k) => !log.by[k])); };
  const L = rested(learning), K = rested(known, 6);
  if (fresh.length && learning.length < WORKING && (!L.length || g.chance(0.5))) return add();
  if (K.length && (!L.length || g.chance(0.34))) return oldest(K);
  if (L.length) return oldest(L);
  return fresh.length ? add() : g.pick(FACTS.filter((k) => k !== log.last.at(-1)));
}

/** Neighbors in the table, nearest first: one group more or fewer, then two. */
function neighbors(a: number, b: number): number[] {
  const p = a * b, near = [a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b], far = [a * (b - 2), a * (b + 2), (a - 2) * b, (a + 2) * b, (a - 1) * (b + 1), (a + 1) * (b - 1)];
  return [...new Set([...near, ...far])].filter((n) => n > 0 && n !== p);
}
/** Three products, the right one the smallest, the middle or the biggest equally often. */
export function choices(a: number, b: number, g: Rng): number[] {
  const p = a * b, all = neighbors(a, b), low = all.filter((n) => n < p), high = all.filter((n) => n > p);
  const under = Math.min(low.length, g.int(0, 2)), take = (xs: number[], n: number) => g.shuffle(xs.slice(0, Math.max(n, 3))).slice(0, n);
  return [...take(low, under), p, ...take(high, 2 - under)];
}

export function factCard(log: FactLog, seed: number): FactCard {
  const g = rng(seed), key = nextFact(log, g), line = log.by[key], [x, y] = factors(key), [a, b] = g.chance(0.5) ? [x, y] : [y, x], product = a * b;
  const mode: FactMode = line ? (line[0] ? 'recall' : 'echo') : quick(log) ? 'recall' : 'echo';
  const spare = (no: number[]) => g.pick([a + 1, b + 1, a - 1, b - 1, a + 2].filter((n) => n > 1 && !no.includes(n))); // a drum with nothing to do still holds a number
  const two = [...new Set([a, b])], first = g.shuffle(mode === 'echo' ? (two.length === 2 ? [a, b, product] : [a, product, g.pick(neighbors(a, b).filter((n) => n !== a))]) : two.length === 2 ? [a, b, spare([a, b])] : (() => { const s = spare([a]); return [a, s, spare([a, s])]; })()) as [number, number, number];
  const last = (mode === 'echo' ? [...first] : g.shuffle(choices(a, b, g))) as [number, number, number];
  const at = (xs: number[], n: number) => xs.indexOf(n) as Drum;
  return { key, a, b, product, mode, first, last, hits: [at(first, a), at(first, b), at(last, product)] };
}

/** How a play came out: right on the beat, right off the beat, a wrong drum, or not played at all. */
export type Outcome = 'on' | 'off' | 'flub' | 'pass';
/**
 * Put a play in the record. `at`: the beat that went wrong. Only the last beat is about the fact; a slip on a factor is a slip of the hand, so it
 * changes nothing about the fact. `own`: played at the student's own pace, where there's no beat to be off.
 */
export function recordFact(log: FactLog, c: FactCard, out: Outcome, o: { at?: number; own?: boolean; day: number }): FactLog {
  const was: FactLine = log.by[c.key] ?? [c.mode === 'recall' ? 1 : 0, 0, 0, 0, 0, 0, o.day], f = [...was] as FactLine, right = out === 'on' || out === 'off', wrong = out === 'flub' && o.at === 2;
  let recent = log.recent;
  if (right || wrong) {
    f[6] = o.day;
    if (c.mode === 'echo') {
      f[right ? 2 : 3]++;
      f[1] = right ? f[1] + 1 : 0;
      if (f[0] === 0 && f[1] >= ECHOES) { f[0] = 1; f[1] = 0; }
    } else {
      f[right ? 4 : 5]++;
      recent = [...recent, right ? 1 : 0].slice(-10);
      if (right) { f[0] = 1; f[1]++; } else { f[0] = 0; f[1] = ECHOES - 1; } // the whole fact comes back once
    }
  }
  const beat = [...log.beat] as FactLog['beat'], own = [...log.own] as FactLog['own'];
  if (o.own) own[right ? 0 : out === 'flub' ? 1 : 2]++; else beat[{ on: 0, off: 1, flub: 2, pass: 3 }[out]]++;
  return { ...log, by: { ...log.by, [c.key]: f }, last: [...log.last, c.key].slice(-8), recent, beat, own };
}

/** A fact that helps with this one, worked out. The easiest way in first: doubles, tens, then one more or one fewer group. */
export function helper(a: number, b: number): string {
  const [n, m] = ([2, 5, 9, 4, 3, 6, 8, 7] as number[]).includes(a) && [2, 5, 9, 4, 3, 6, 8, 7].indexOf(a) <= [2, 5, 9, 4, 3, 6, 8, 7].indexOf(b) ? [a, b] : [b, a], p = n * m;
  if (n === 2) return `Double ${m}: ${m} + ${m} = ${p}.`;
  if (n === 5) return `10 × ${m} = ${10 * m}, and half of that is ${p}.`;
  if (n === 9) return `10 × ${m} = ${10 * m}. Take away one ${m}: ${10 * m} − ${m} = ${p}.`;
  if (n === 4) return `2 × ${m} = ${2 * m}. Double it: ${2 * m} + ${2 * m} = ${p}.`;
  if (n === 3) return `2 × ${m} = ${2 * m}. One more ${m}: ${2 * m} + ${m} = ${p}.`;
  if (n === 6) return `5 × ${m} = ${5 * m}. One more ${m}: ${5 * m} + ${m} = ${p}.`;
  if (n === 8) return `4 × ${m} = ${4 * m}. Double it: ${4 * m} + ${4 * m} = ${p}.`;
  return `5 × ${m} = ${5 * m}, and 2 × ${m} = ${2 * m}: ${5 * m} + ${2 * m} = ${p}.`;
}

/** What a save's facts have to look like. */
export function factsProblem(v: unknown): boolean {
  const x = v as FactLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0, all = (xs: unknown, n: number) => Array.isArray(xs) && xs.length === n && xs.every(whole);
  return !(x && typeof x === 'object' && x.by && typeof x.by === 'object' && Object.entries(x.by).every(([k, f]) => FACTS.includes(k) && all(f, 7) && f[0] <= 1)
    && Array.isArray(x.last) && x.last.length <= 8 && x.last.every((k) => FACTS.includes(k)) && Array.isArray(x.recent) && x.recent.length <= 10 && x.recent.every((n) => n === 0 || n === 1)
    && all(x.beat, 4) && all(x.own, 3) && (x.pace === undefined || x.pace === 'beat' || x.pace === 'own') && whole(x.tempo) && x.tempo < 6 && whole(x.run) && whole(x.lag) && x.lag <= 250);
}
