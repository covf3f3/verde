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
 * - **It grows with the student [Sean 12/31, 1:38 AM: "should build in complexity over time and adapt to student performance"].** A fact goes: whole on the
 *   screen; product hidden, with wrong choices far off, then close ones; and last its division partner, 27 ÷ 3 (`op`), whole the first time and then with
 *   the answer hidden. **No dividing until every one of the 66 has come back right away at least once (`divides`) [Sean 1/1, 4:05 PM: "Make sure that a student
 *   goes through all of the multiplication facts before they see any division ones in the fluency minigames"];** then six at a time, in the same order
 *   (`turning`). The standard is both, and division as a missing factor is KY.3.OA.6: curated Illustrative Mathematics
 *   (pulled 12/31, 3 rows) asks for both equations from one picture. **Doing well** (`quick`): new facts skip the echo, need two right instead of three,
 *   and more are open at once. **Having a hard time** (`struggling`): no new facts, only three in practice, and half the plays are ones that are known.
 *   beat.ts does the same for the rhythm.
 * - A few new facts at a time, mixed in with ones the student knows (`nextFact`). **All of them, 0 × 0 to 10 × 10 [Sean 12/31, 2:28 AM: "Keep track of all facts
 *   they have from 0x0 to 10x10"].** The helpers come first (2s, then 5s and 10s), then 0s and 1s, then 3s and 4s, 9s, and 6s to 8s: "Knowing foundational facts
 *   must precede derived facts" (Kentucky Center for Mathematics, citing Bay-Williams & Kling 2019; checked 12/31). A fact with a 0 or a 1 is a rule, not
 *   something to memorize, so one right answer is enough (`rule`), and it's hidden from the start.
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
  /** The three beats: 3, 9, 27, or for a division partner 27, 3, 9 (a is what it's divided by, b the answer). */
  op: '×' | '÷'; nums: [number, number, number];
  /** What the drums hold for the first two beats, and for the last. An echo's drums stay as they are. */
  first: [number, number, number]; last: [number, number, number];
  /** The drum to hit on each beat. */
  hits: [Drum, Drum, Drum];
  /** It comes back right away already, this way round (beat.ts: only then can the signs join in with the answer hidden). */
  sure: boolean;
}
/** One fact's record: 0 echo or 1 recall; how many right in a row at that; echoes right and missed; recalled right and missed; the last day. Then its division partner's: hidden yet, how many in a row, right and missed with the answer hidden. Last, whether each has ever come back right away: a star, once earned, stays. */
export type FactLine = [stage: 0 | 1, run: number, echoed: number, echoMissed: number, right: number, missed: number, day: number, dStage: 0 | 1, dRun: number, dRight: number, dMissed: number, got: 0 | 1, dGot: 0 | 1];
export interface FactLog {
  by: Record<string, FactLine>;
  /** The last few facts played, so none comes straight back; and the last ten recalls, 1 for right. */
  last: string[]; recent: number[];
  /** Plays by how they came out: on the beat, off it, flubbed, let pass. The same for a student playing at their own pace. */
  beat: [on: number, off: number, flub: number, pass: number]; own: [right: number, flub: number, pass: number];
  /** Power facts played: right, and missed with the answer hidden. The gate for `weakest`: missed more than half the time over 20, and the pick needs rethinking (design doc §11w). */
  power?: [right: number, missed: number];
  /** Blocks (M5b, block.ts): right on the beat, right off it, wrong, and let go. Counted apart, because they're on a clock: they say nothing about a fact. */
  guard?: [on: number, off: number, flub: number, pass: number];
  /** Ripostes (M5d, block.ts): right on the beat, right off it, and wrong. Counted apart as well, until Sean says whether they're evidence. */
  back?: [on: number, off: number, flub: number];
  /** The cricket's lessons (M5d, coach.ts): facts he's shown at the ring, times he's said a note waits, and the hardest rhythm he's shown. */
  taught?: [shown: number, waits: number, level: number];
  /** Whole combo strings played on the beat (M5b, for a trophy). */
  strings?: number;
  /** What a student picked in M5. Nothing reads it since M5a: only a teacher sets a pace [Sean 12/31, 9:54 AM]. */
  pace?: 'beat' | 'own';
  /** How hard the rhythm is (beat.ts's LEVELS), how many on the beat in a row, how many rough plays since the last good one, and how late this Chromebook's sound comes, in ms. */
  level: number; run: number; rough: number; lag: number;
  /** The day (ms) each step of the Math facts plant was passed (`FACT_STEPS`). */
  steps: number[];
}
export const newFacts = (): FactLog => ({ by: {}, last: [], recent: [], beat: [0, 0, 0, 0], own: [0, 0, 0], level: 0, run: 0, rough: 0, lag: 0, steps: [] });

export const keyOf = (a: number, b: number): string => (a <= b ? `${a}x${b}` : `${b}x${a}`);
/** The biggest factor. */
export const TOP = 10;
const pairs = (keep: (a: number, b: number) => boolean): string[] => { const out: string[] = []; for (let a = 0; a <= TOP; a++) for (let b = a; b <= TOP; b++) if (keep(a, b)) out.push(`${a}x${b}`); return out; };
const has = (a: number, b: number, n: number) => a === n || b === n;
/** The facts from 0 × 0 to 10 × 10, in the order they come up. 3 × 9 and 9 × 3 are one fact here, and come up both ways; on the table they fill two squares (`squares`). */
const small = (a: number) => a < 2, basic = (a: number, b: number, ns: number[]) => !ns.some((n) => has(a, b, n));
export const FACT_GROUPS: { name: string; keys: string[] }[] = [
  { name: '2s', keys: pairs((a, b) => has(a, b, 2) && !small(a)) },
  { name: '5s and 10s', keys: pairs((a, b) => (has(a, b, 5) || has(a, b, 10)) && !small(a) && !has(a, b, 2)) },
  { name: '0s and 1s', keys: pairs((a) => small(a)) },
  { name: '3s and 4s', keys: pairs((a, b) => !small(a) && basic(a, b, [2, 5, 9, 10]) && (has(a, b, 3) || has(a, b, 4))) },
  { name: '9s', keys: pairs((a, b) => has(a, b, 9) && !small(a) && basic(a, b, [2, 5, 10])) },
  { name: '6s, 7s and 8s', keys: pairs((a, b) => a >= 6 && b <= 8) },
];
export const FACTS: string[] = FACT_GROUPS.flatMap((g) => g.keys);
/** How many squares of the 0-to-10 table a fact fills: two, or one for a double. The table has 121. */
export const squares = (key: string): 1 | 2 => { const [a, b] = key.split('x'); return a === b ? 1 : 2; };
export const TABLE = (TOP + 1) * (TOP + 1);
const count = (keys: string[]) => keys.reduce((n, k) => n + squares(k), 0);

/** Two clean echoes and the product is hidden; three right in a row after that, and it only comes back now and then. */
export const ECHOES = 2, STEADY = 3;
export const steady = (f: FactLine | undefined): boolean => !!f && f[0] === 1 && f[1] >= STEADY;
/** Its division partner comes back right away, too. */
export const steadyBoth = (f: FactLine | undefined): boolean => steady(f) && f![7] === 1 && f![8] >= STEADY;
/** Every multiplication fact has come back right away at least once, so dividing can begin. A star stays, so once it's begun it never stops. */
export const divides = (log: FactLog): boolean => FACTS.every((k) => log.by[k]?.[11] === 1);
/** The facts being turned around now: the first six, in the order they were learned, that don't come back right away divided yet. Nothing is divided by 0. */
export const turning = (log: FactLog): string[] => (divides(log) ? FACTS.filter((k) => k !== '0x0' && !steadyBoth(log.by[k])).slice(0, 6) : []);
/** A fact with a 0 or a 1 in it. */
export const rule = (key: string): boolean => key.startsWith('0x') || key.startsWith('1x');
const factors = (key: string): [number, number] => key.split('x').map(Number) as [number, number];
/** A student who's been getting nearly every hidden product starts new facts with it hidden, too. */
export const quick = (log: FactLog): boolean => log.recent.length >= 8 && log.recent.slice(-8).filter(Boolean).length >= 7;
/** Three or more of the last six hidden answers missed. */
export const struggling = (log: FactLog): boolean => log.recent.length >= 6 && log.recent.slice(-6).filter(Boolean).length <= 3;
/** How many facts a student is working on at once. */
const working = (log: FactLog) => (struggling(log) ? 2 : quick(log) ? 6 : 4);

/** Which fact comes next: one being learned, one that's steady (from 1 in 4 to 1 in 2 as they add up, and half when it's been hard), or a new one when there's room. */
export function nextFact(log: FactLog, g: Rng): string {
  const hard = struggling(log), seen = Object.keys(log.by), open = FACTS.filter((k) => log.by[k] && !steady(log.by[k])), learning = hard ? open.slice(0, 3) : open, known = seen.filter((k) => steady(log.by[k])), fresh = FACTS.filter((k) => !log.by[k]);
  const rested = (ks: string[], n = 2) => { const out = ks.filter((k) => !log.last.slice(-n).includes(k)); return out.length ? out : ks.filter((k) => k !== log.last.at(-1)); };
  const oldest = (ks: string[]) => [...ks].sort((x, y) => log.last.lastIndexOf(x) - log.last.lastIndexOf(y) || log.by[x][6] - log.by[y][6])[0];
  const add = () => { const group = FACT_GROUPS.find((x) => x.keys.some((k) => !log.by[k]))!; return g.pick(group.keys.filter((k) => !log.by[k])); };
  const L = rested(learning), K = rested(known, 6);
  if (fresh.length && learning.length < working(log) && (!L.length || g.chance(0.5))) return add();
  // The ones that are known: once dividing has begun, most of the time one of the six being turned around, and otherwise the one that's rested longest.
  const turn = turning(log), partners = K.filter((k) => turn.includes(k));
  if (K.length && (!L.length || g.chance(hard ? 0.5 : Math.min(0.5, 0.25 + known.length / 100)))) return partners.length && g.chance(0.67) ? oldest(partners) : oldest(K);
  if (L.length) return oldest(L);
  return fresh.length ? add() : g.pick(FACTS.filter((k) => k !== log.last.at(-1)));
}

/** Neighbors in the table, nearest first: one group more or fewer, then two. */
function neighbors(a: number, b: number): number[] {
  const p = a * b, near = [a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b], far = [a * (b - 2), a * (b + 2), (a - 2) * b, (a + 2) * b, (a - 1) * (b + 1), (a + 1) * (b - 1)];
  return [...new Set([...near, ...far, ...(p < 3 ? [1, 2, 3] : [])])].filter((n) => (n > 0 || (n === 0 && Math.min(a, b) === 1)) && n !== p);
}
/** Three answers, the right one the smallest, the middle or the biggest equally often. `wide`: the first time it's hidden, the wrong ones are farther off. */
function three(right: number, near: number[], far: number[], wide: boolean, g: Rng): number[] {
  const side = (below: boolean) => { const on = (xs: number[]) => xs.filter((n) => (below ? n < right : n > right)), [mine, rest] = wide ? [on(far), on(near)] : [on(near), on(far)]; return { all: mine.length + rest.length, take: (n: number) => [...g.shuffle(mine), ...rest].slice(0, n) }; };
  const low = side(true), high = side(false), under = g.int(0, Math.min(2, low.all));
  return [...low.take(under), right, ...high.take(2 - under)];
}
export function choices(a: number, b: number, g: Rng, wide = false): number[] {
  const all = neighbors(a, b), near = [a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b];
  return three(a * b, all.filter((n) => near.includes(n)), all.filter((n) => !near.includes(n)), wide, g);
}
/** The same for a division partner: a group or two more, or fewer. */
export const shares = (q: number, g: Rng, wide = false): number[] => three(q, [q - 1, q + 1].filter((n) => n > 0 || (n === 0 && q === 1)), [q - 2, q + 2, ...(q < 2 ? [q + 3] : [])].filter((n) => n > 0), wide, g); // 7 ÷ 7 = 0 is a mistake students make, so 0 is there for 1

/** Three different numbers for the drums: the ones needed, and others near them for the drums with nothing to do. `not`: a number that would give the answer away. */
function drums(need: number[], not: number[], near: number[], g: Rng): FactCard['first'] {
  const out = [...new Set(need)], spare = [...g.shuffle(near), ...Array.from({ length: 12 }, (_, k) => k + 1)].filter((n) => n >= 0 && !not.includes(n));
  for (const n of spare) if (out.length < 3 && !out.includes(n)) out.push(n);
  return g.shuffle(out) as FactCard['first'];
}
/** `pick`: this fact, and this way round, in place of the one that's next. Every card in the game comes from here, so none of them divides before `divides` says so. */
export function factCard(log: FactLog, seed: number, pick?: { key: string; op: '×' | '÷' }): FactCard {
  const g = rng(seed), key = pick?.key ?? nextFact(log, g), line = log.by[key], [x, y] = factors(key), sharp = quick(log);
  // One that's being turned around comes back as its division partner most of the time, and half the time once that's steady, too. Nothing is divided by 0.
  const may = divides(log) && steady(line) && key !== '0x0', op = pick ? (divides(log) ? pick.op : '×') : may && (steadyBoth(line) ? g.chance(0.5) : turning(log).includes(key) && g.chance(0.75)) ? '÷' : '×', turn = g.chance(0.5), [a, b] = turn || (op === '÷' && x === 0) ? [y, x] : [x, y], product = a * b;
  const nums: FactCard['nums'] = op === '×' ? [a, b, product] : [product, a, b], easy = rule(key);
  const hidden = op === '×' ? !!line?.[0] || (easy && !line?.[5]) : !!line?.[7] || (easy && !line?.[10]), mode: FactMode = hidden || sharp ? 'recall' : 'echo', wide = !sharp && !(op === '×' ? line?.[1] : line?.[8]);
  const beside = neighbors(a, b), tell = mode === 'recall' && nums[2] !== nums[0] && nums[2] !== nums[1] ? [nums[2]] : [];
  const first = drums(mode === 'echo' ? nums : [nums[0], nums[1]], tell, op === '÷' || mode === 'echo' ? beside : [a + 1, b + 1, a - 1, b - 1, a + 2], g);
  const last = mode === 'echo' ? ([...first] as FactCard['last']) : (g.shuffle(op === '×' ? choices(a, b, g, wide) : shares(b, g, wide)) as FactCard['last']);
  const at = (xs: number[], n: number) => xs.indexOf(n) as Drum;
  return { key, a, b, product, mode, op, nums, first, last, hits: [at(first, nums[0]), at(first, nums[1]), at(last, nums[2])], sure: op === '×' ? steady(line) : steadyBoth(line) };
}
/**
 * The fact a student misses most, of those that don't come back right away yet, and the way round they miss it. The power facts are made of these
 * [Sean 12/31, 12:24 PM: "I like using the power fact to focus on weak ones, so it will adapt to draw player focus to the fact they are missing the most"].
 *
 * - **How it's picked:** misses with the answer hidden, times the share of them missed, so 5 of 8 comes before 2 of 3, and 2 of 3 before 2 of 12. A tie
 *   goes to the one that's rested longest. The same misses make the teacher's stars (`tricky`), so the two agree.
 * - It stays the power fact until it comes back right away three times in a row, and then the next one takes its place. Never the one just played.
 * - Why here: a power fact waits for as long as a student thinks, pays the same, and is the best thing on the screen when it's right. After a miss it's
 *   played whole once (`recordFact`), so the next try starts from the answer. Nothing ever tells a student it's their weakest.
 */
export function weakest(log: FactLog): { key: string; op: '×' | '÷' } | undefined {
  const worth = (right: number, missed: number) => (missed ? (missed * missed) / (right + missed) : 0);
  const both = divides(log), all = Object.entries(log.by).filter(([k]) => k !== log.last.at(-1)).flatMap(([key, f]) => [{ key, op: '×' as const, w: steady(f) ? 0 : worth(f[4], f[5]), f }, { key, op: '÷' as const, w: both && steady(f) && !steadyBoth(f) ? worth(f[9], f[10]) : 0, f }]).filter((x) => x.w > 0);
  const top = all.sort((x, y) => y.w - x.w || log.last.lastIndexOf(x.key) - log.last.lastIndexOf(y.key) || x.f[6] - y.f[6] || FACTS.indexOf(x.key) - FACTS.indexOf(y.key))[0];
  return top && { key: top.key, op: top.op };
}
/**
 * Three facts for a combo string (beat.ts): ones that already come back right away, the longest rested first, no two alike. Turned round to division only
 * when that's steady, too. The last one is the power fact, so it's the fact they miss most, when there is one. An empty list if there aren't enough yet.
 */
export function stringOf(log: FactLog, seed: number, n = 3): FactCard[] {
  const weak = weakest(log), most = weak ? n - 1 : n, g = rng(seed ^ 0x3c0b), have = Object.keys(log.by).filter((k) => k !== '0x0' && k !== weak?.key && steady(log.by[k]) && !log.last.slice(-3).includes(k)), easy = have.filter(rule), hard = have.filter((k) => !rule(k));
  const pool = [...hard].sort((x, y) => log.by[x][6] - log.by[y][6] || log.last.lastIndexOf(x) - log.last.lastIndexOf(y)).slice(0, 9);
  if (pool.length < n - 1 || pool.length + easy.length < n) return [];
  const keys = [...g.shuffle(pool), ...g.shuffle(easy)].slice(0, most), card = (pick: { key: string; op: '×' | '÷' }, i: number) => factCard(log, (seed ^ Math.imul(i + 1, 0x2545f491)) >>> 0, pick);
  return [...g.shuffle(keys).map((key, i) => card({ key, op: steadyBoth(log.by[key]) && g.chance(0.5) ? '÷' : '×' }, i)), ...(weak ? [card(weak, n - 1)] : [])];
}
/** The fact, written out. */
export const factText = (c: Pick<FactCard, 'nums' | 'op'>): string => `${c.nums[0]} ${c.op} ${c.nums[1]} = ${c.nums[2]}`;

/** How a play came out: right on the beat, right off the beat, a wrong drum, or not played at all. */
export type Outcome = 'on' | 'off' | 'flub' | 'pass';
/**
 * Put a play in the record. `at`: the beat that went wrong. Only the last beat is about the fact; a slip on the first two is a slip of the hand, so it
 * changes nothing about the fact. `own`: played at the student's own pace, where there's no beat to be off. `power`: it was a power fact.
 */
export function recordFact(log: FactLog, c: FactCard, out: Outcome, o: { at?: number; own?: boolean; day: number; power?: boolean }): FactLog {
  const was: FactLine = log.by[c.key] ?? [c.mode === 'recall' ? 1 : 0, 0, 0, 0, 0, 0, o.day, 0, 0, 0, 0, 0, 0], f = [...was] as FactLine, right = out === 'on' || out === 'off', wrong = out === 'flub' && o.at === 2;
  let recent = log.recent;
  if (right || wrong) {
    f[6] = o.day;
    const up = rule(c.key) ? STEADY : quick(log) ? 2 : 1; // a student who's getting nearly every one needs two right, not three; a rule (0s and 1s) needs one
    if (c.op === '÷') {
      if (c.mode === 'echo') { f[7] = right ? 1 : 0; f[8] = 0; }
      else { f[right ? 9 : 10]++; recent = [...recent, right ? 1 : 0].slice(-10); f[7] = right ? 1 : 0; f[8] = right ? f[8] + up : 0; } // a miss: the whole of it comes back once
    } else if (c.mode === 'echo') {
      f[right ? 2 : 3]++;
      f[1] = right ? f[1] + 1 : 0;
      if (f[0] === 0 && f[1] >= ECHOES) { f[0] = 1; f[1] = 0; }
    } else {
      f[right ? 4 : 5]++;
      recent = [...recent, right ? 1 : 0].slice(-10);
      if (right) { f[0] = 1; f[1] += up; } else { f[0] = 0; f[1] = ECHOES - 1; } // the whole fact comes back once
    }
  }
  if (steady(f)) f[11] = 1;
  if (steadyBoth(f)) f[12] = 1;
  const beat = [...log.beat] as FactLog['beat'], own = [...log.own] as FactLog['own'];
  if (o.own) own[right ? 0 : out === 'flub' ? 1 : 2]++; else beat[{ on: 0, off: 1, flub: 2, pass: 3 }[out]]++;
  const power = o.power && (right || (wrong && c.mode === 'recall')) ? { power: [(log.power?.[0] ?? 0) + (right ? 1 : 0), (log.power?.[1] ?? 0) + (right ? 0 : 1)] as FactLog['power'] } : {};
  const by = { ...log.by, [c.key]: f }, zero = by['0x0']; if (zero && !zero[12] && divides({ ...log, by })) by['0x0'] = [...zero.slice(0, 7), 1, STEADY, 0, 0, 1, 1] as unknown as FactLine; // nothing is divided by 0, so this one has no partner: it's done the day dividing begins
  return { ...log, by, last: [...log.last, c.key].slice(-8), recent, beat, own, ...power };
}

/**
 * The Math facts plant [Sean 12/31, 1:58 AM: "I also heartily approve the growth of the drums with the student. Assign it a random plant, ladder, trophies,
 * the works"]: a step for each group of facts, and the last for turning them around. A fact counts once it's come back right away, at any pace; the
 * rhythm is never on the ladder, so a student who plays at their own pace can earn all of it.
 */
export const FACT_STEPS = FACT_GROUPS.length + 1;
/** How many of a step's facts have come back right away, out of how many, counted as squares of the table. */
export function stepFacts(log: FactLog | undefined, step: number): [got: number, of: number] {
  const keys = FACT_GROUPS[step - 1]?.keys ?? FACTS, k = step > FACT_GROUPS.length ? 12 : 11;
  return [count(keys.filter((x) => log?.by[x]?.[k])), count(keys)];
}
/** Squares of the table that have come back right away: out of 121 (`TABLE`). */
export const factsGot = (log: FactLog | undefined): number => count(FACTS.filter((k) => log?.by[k]?.[11]));
export const factsDivided = (log: FactLog | undefined): number => count(FACTS.filter((k) => log?.by[k]?.[12]));
/** Where one fact is now: back right away both ways, back right away, product hidden, still played whole, or not met. */
export type FactState = 'both' | 'steady' | 'coming' | 'echo' | 'new';
export const factState = (log: FactLog | undefined, key: string): FactState => { const f = log?.by[key]; return !f || !(f[2] + f[3] + f[4] + f[5]) ? 'new' : steadyBoth(f) ? 'both' : steady(f) ? 'steady' : f[0] ? 'coming' : 'echo'; };
/** A star means "tricky, worth reviewing" on every teacher's page (`tricky`), so knowing a fact is a check mark everywhere. */
export const FACT_MARK: Record<FactState, string> = { both: '✓÷', steady: '✓', coming: '◆', echo: '○', new: '' };

/* ---------------------------------------------------------------- what a teacher sees, and what's sent (M5a) */
/** One fact, the way a teacher's page needs it: where it is now, and how the hidden answers went, multiplied and divided. */
export interface FactSeen { state: FactState; right: number; missed: number; dRight: number; dMissed: number }
export const seenFact = (log: FactLog | undefined, key: string): FactSeen => { const f = log?.by[key]; return { state: factState(log, key), right: f?.[4] ?? 0, missed: f?.[5] ?? 0, dRight: f?.[9] ?? 0, dMissed: f?.[10] ?? 0 }; };
/**
 * Especially tricky, so worth a teacher's minute [Sean 12/31, 9:26 AM: "with especially tricky ones starred so it's easy to see at a glance what I should
 * review with my students"]: missed twice or more with the answer hidden, at least 1 time in 3, and it still doesn't come back right away. With three
 * drums to pick from, a guess misses 2 in 3. Claude's numbers. 'x': multiplied, 'd': divided.
 */
export function tricky(f: FactSeen): '' | 'x' | 'd' | 'xd' {
  const hard = (right: number, missed: number) => missed >= 2 && missed * 3 >= right + missed;
  return `${f.state !== 'steady' && f.state !== 'both' && hard(f.right, f.missed) ? 'x' : ''}${f.state !== 'both' && hard(f.dRight, f.dMissed) ? 'd' : ''}` as '' | 'x' | 'd' | 'xd';
}
/** Every fact, 0 × 0 to 10 × 10, in the table's own order. What's sent counts on this order, so it never follows the order they're taught in. */
export const ALL_FACTS: string[] = pairs(() => true);
const LETTER: Record<FactState, string> = { new: '0', echo: 'e', coming: 'c', steady: 's', both: 'b' }, up = (n: number) => Math.min(35, n).toString(36);
/** All 66 as one word of letters and digits: `0` for one not played yet, or a letter, right and missed (0 to z is 0 to 35), and with a capital letter the same two for dividing. */
export const packFacts = (log: FactLog): string => ALL_FACTS.map((k) => { const f = seenFact(log, k), l = LETTER[f.state], divided = f.dRight + f.dMissed > 0; return f.state === 'new' ? '0' : `${divided ? l.toUpperCase() : l}${up(f.right)}${up(f.missed)}${divided ? up(f.dRight) + up(f.dMissed) : ''}`; }).join('');
/** The same, read back. Null for anything that isn't a whole one. */
export function readFacts(text: string | undefined): Record<string, FactSeen> | null {
  if (!text || !/^[0-9a-zA-Z]+$/.test(text)) return null;
  const out: Record<string, FactSeen> = {}; let i = 0;
  const num = () => parseInt(text[i++] ?? '0', 36);
  for (const k of ALL_FACTS) {
    const c = text[i++], state = (Object.keys(LETTER) as FactState[]).find((s) => LETTER[s] === c?.toLowerCase());
    if (!state) return null;
    out[k] = { state, right: 0, missed: 0, dRight: 0, dMissed: 0 };
    if (state === 'new') continue;
    out[k].right = num(); out[k].missed = num();
    if (c !== c.toLowerCase()) { out[k].dRight = num(); out[k].dMissed = num(); }
  }
  return i === text.length ? out : null;
}
/** The record with any step that's just been passed, dated. The steps go in order, like every plant's. */
export function markSteps(log: FactLog, now: number): FactLog {
  let n = log.steps.length;
  while (n < FACT_STEPS && ((a) => a[0] === a[1])(stepFacts(log, n + 1))) n++;
  return n > log.steps.length ? { ...log, steps: [...log.steps, ...Array(n - log.steps.length).fill(now)] } : log;
}
/** What a student reads in the battle when one is passed. The steps go in order, so with the last group every fact has come back, and dividing begins (`divides`). */
export const stepWords = (step: number): string => (step > FACT_GROUPS.length ? 'You can turn every fact around!' : step === FACT_GROUPS.length ? `All ${TABLE} facts come back right away! Next, turn them around and divide.` : `Your ${FACT_GROUPS[step - 1].name} come back right away!`);
/** The first time a fact is turned around: what it asks. (0 × 0 has no partner, and its record says so: it never counts.) */
export const firstTurn = (log: FactLog, c: FactCard): string | null => (c.op === '÷' && !Object.entries(log.by).some(([k, l]) => k !== '0x0' && (l[7] || l[9] || l[10])) ? `The same fact, turned around: how many ${c.a}s make ${c.product}?` : null);

/** A fact that helps with this one, worked out. The easiest way in first: doubles, tens, then one more or one fewer group. */
export function helper(a: number, b: number): string {
  const EASY = [0, 1, 2, 10, 5, 9, 4, 3, 6, 8, 7], [n, m] = EASY.indexOf(a) <= EASY.indexOf(b) ? [a, b] : [b, a], p = n * m;
  if (n === 0) return m === 0 ? 'Zero groups of nothing is still 0.' : `${m} ${m === 1 ? 'group' : 'groups'} with nothing in ${m === 1 ? 'it' : 'them'} is 0.`;
  if (n === 1) return m === 1 ? 'One group with 1 in it is 1.' : `One group of ${m} is just ${m}.`;
  if (n === 2) return `Double ${m}: ${m} + ${m} = ${p}.`;
  if (n === 10) return `10 groups of ${m} is ${m} tens, and ${m} tens is ${p}.`;
  if (n === 5) return `10 × ${m} = ${10 * m}, and half of that is ${p}.`;
  if (n === 9) return `10 × ${m} = ${10 * m}. Take away one ${m}: ${10 * m} − ${m} = ${p}.`;
  if (n === 4) return `2 × ${m} = ${2 * m}. Double it: ${2 * m} + ${2 * m} = ${p}.`;
  if (n === 3) return `2 × ${m} = ${2 * m}. One more ${m}: ${2 * m} + ${m} = ${p}.`;
  if (n === 6) return `5 × ${m} = ${5 * m}. One more ${m}: ${5 * m} + ${m} = ${p}.`;
  if (n === 8) return `4 × ${m} = ${4 * m}. Double it: ${4 * m} + ${4 * m} = ${p}.`;
  return `5 × ${m} = ${5 * m}, and 2 × ${m} = ${2 * m}: ${5 * m} + ${2 * m} = ${p}.`;
}

/** What helps after a miss: a fact that leads to the product, or for division the multiplication it goes with. */
export const factHelp = (c: Pick<FactCard, 'a' | 'b' | 'product' | 'op'>): string => (c.op === '×' ? helper(c.a, c.b) : `${c.a} × ${c.b} = ${c.product}, so ${c.product} ÷ ${c.a} = ${c.b}.`);

/** What helps with a fact a teacher is about to review: how to work it out, or, when only dividing is tricky, the multiplication it goes with. */
export const reviewHelp = (key: string, how: ReturnType<typeof tricky>): string => { const [x, y] = factors(key), [a, b] = x === 0 ? [y, x] : [x, y]; return how === 'd' ? factHelp({ a, b, product: a * b, op: '÷' }) : helper(x, y); };

/** What a save's facts have to look like. */
export function factsProblem(v: unknown): boolean {
  const x = v as FactLog, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0, all = (xs: unknown, n: number) => Array.isArray(xs) && xs.length === n && xs.every(whole);
  return !(x && typeof x === 'object' && x.by && typeof x.by === 'object' && Object.entries(x.by).every(([k, f]) => FACTS.includes(k) && all(f, 13) && [0, 7, 11, 12].every((k) => f[k] <= 1))
    && Array.isArray(x.last) && x.last.length <= 8 && x.last.every((k) => FACTS.includes(k)) && Array.isArray(x.recent) && x.recent.length <= 10 && x.recent.every((n) => n === 0 || n === 1)
    && all(x.beat, 4) && all(x.own, 3) && (x.power === undefined || all(x.power, 2)) && (x.guard === undefined || all(x.guard, 4)) && (x.back === undefined || all(x.back, 3)) && (x.taught === undefined || all(x.taught, 3)) && (x.strings === undefined || whole(x.strings)) && (x.pace === undefined || x.pace === 'beat' || x.pace === 'own') && whole(x.level) && x.level < 7 && whole(x.run) && whole(x.rough) && whole(x.lag) && x.lag <= 250 && Array.isArray(x.steps) && x.steps.length <= FACT_STEPS && x.steps.every(whole));
}
