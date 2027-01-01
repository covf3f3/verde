/**
 * Verde · the drum jam's score (M5b) [Sean 12/31, 3:53 PM: "the battler thing needs to have a scorer. It won't compare the kids to any one, but they should
 * get a cool readout with all the math added up for all the different combos, on beats, etc. Students absolutely love being able to try to get a high score
 * and challenge each other, and it's not something they'll be required to do"]. No screen code: boutview.ts shows it.
 *
 * - **The rank is the multiplier, and it's live (M5f) [Sean 1/1, 9:12 AM: "The scoring looks good but do the flash up math on the battler arena screen with
 *   combo multiplier X4 or whatever in colorful lettering like you'd get in an arcade game"].** Every hit is worked out on the stage as it lands: 150 × 4 = 600
 *   (`flashOf`). None is × 1, then A × 2, S × 3, SS × 4 and SSS × 5. Until M5f the best rank multiplied everything once, at the end, where nobody saw it work.
 * - **At the end, every line is a multiplication with whole numbers,** then what the multipliers added, each by itself, and it all adds up to the score that
 *   was on the stage.
 * - A line is there only if the student earned it, so the readout never lists what didn't happen.
 * - **One score for a whole run (M5e):** every level of it goes into the same tally.
 * - **It's the student's own:** their top three runs stay in their save, for them to beat. Nobody else's is ever on the screen, it isn't sent
 *   anywhere, and it isn't on a teacher's page. Whether to say one out loud is up to them.
 * - Nothing is for speed. At a pace the teacher set, right is on the beat, as it is everywhere else.
 */
import type { Outcome } from './facts';

export interface Tally { right: number; on: number; blocks: number; back: number; strings: number; power: number; clean: number; won: number; more: number[] }
export const newTally = (): Tally => ({ right: 0, on: 0, blocks: 0, back: 0, strings: 0, power: 0, clean: 0, won: 0, more: TIMES.map(() => 0) }); // clean: levels won without a hit; won: levels won; more: what each rank's multiplier has added
/** What each thing is worth. Claude's numbers. */
export const POINTS = { fact: 100, on: 50, blocks: 50, back: 100, power: 150, strings: 200, clean: 200, won: 500 } as const;
/** What each rank multiplies a hit by: none, A, S, SS, SSS. */
export const TIMES = [1, 2, 3, 4, 5] as const;

/** What one fact came to: a riposte is a line of its own, and isn't one of the bout's facts. */
interface Hit { block?: boolean; back?: boolean; power?: boolean }
const partsOf = (out: Outcome, x: Hit): number[] => (out !== 'on' && out !== 'off' ? [] : x.back ? [POINTS.back] : [POINTS.fact, ...(out === 'on' ? [POINTS.on] : []), ...(x.block ? [POINTS.blocks] : []), ...(x.power ? [POINTS.power] : [])]);
const sumOf = (xs: readonly number[]): number => xs.reduce((n, x) => n + x, 0);
/** One fact more. `tier`: the rank it was hit at, this one in it. */
export function tallyUp(t: Tally, out: Outcome, x: Hit & { tier: number }): Tally {
  const right = out === 'on' || out === 'off', one = (yes: unknown) => (yes ? 1 : 0), more = t.more.map((n, k) => (k === x.tier ? n + sumOf(partsOf(out, x)) * (TIMES[k] - 1) : n));
  if (x.back) return { ...t, back: t.back + one(right), more };
  return { ...t, right: t.right + one(right), on: t.on + one(out === 'on'), blocks: t.blocks + one(right && x.block), power: t.power + one(right && x.power), more };
}
/** A hit's own math, for the stage: what it's made of until there's a multiplier (100 + 50 = 150), and then the multiplying (150 × 4 = 600). */
export function flashOf(out: Outcome, x: Hit & { tier: number }): { from: string; by: string; total: number } {
  const parts = partsOf(out, x), base = sumOf(parts), n = TIMES[x.tier];
  return n > 1 ? { from: points(base), by: `× ${n}`, total: base * n } : { from: parts.length > 1 ? parts.join(' + ') : '', by: '', total: base };
}
export interface Row { icon: string; label: string; n: number; each: number; total: number }
export function rowsOf(t: Tally, own = false): Row[] { // own: at a pace the teacher set there's no beat, so the words don't mention one
  const row = (icon: string, label: string, n: number, each: number): Row => ({ icon, label, n, each, total: n * each });
  return [
    row('✅', 'Facts right', t.right, POINTS.fact), row('🎵', own ? 'Every number in order' : 'On the beat', t.on, POINTS.on), row('🛡️', 'Blocked', t.blocks, POINTS.blocks), row('⚔️', 'Ripostes', t.back, POINTS.back),
    row('⚡', t.power === 1 ? 'Power fact' : 'Power facts', t.power, POINTS.power), row('🔗', t.strings === 1 ? 'Combo string' : 'Combo strings', t.strings, POINTS.strings),
    row('🍃', t.clean === 1 ? 'Level without a hit' : 'Levels without a hit', t.clean, POINTS.clean), row('🏆', t.won === 1 ? 'Challenger beaten' : 'Challengers beaten', t.won, POINTS.won),
  ].filter((x) => x.n > 0);
}
/** `sum`: the lines added up; `more`: what each multiplier added, the ones that added something. */
export interface Score { rows: Row[]; sum: number; more: { times: number; n: number; tier: number }[]; total: number }
export function scoreOf(t: Tally, own = false): Score {
  const rows = rowsOf(t, own), sum = sumOf(rows.map((x) => x.total)), more = t.more.map((n, tier) => ({ times: TIMES[tier], n, tier })).filter((x) => x.n > 0);
  return { rows, sum, more, total: sum + sumOf(more.map((x) => x.n)) };
}
/** The readout, to be read aloud. */
export const scoreWords = (s: Score): string => `${s.rows.map((r) => (r.n > 1 || r.each < 300 ? `${r.label}: ${r.n} × ${r.each} = ${r.total}.` : `${r.label}: ${r.total} more.`)).join(' ')} Added up: ${s.sum}. ${s.more.map((m) => `Times ${m.times} added ${m.n}.`).join(' ')} Your score is ${s.total}.`;
/** A score with its comma: 2,310. */
export const points = (n: number): string => n.toLocaleString('en-US');
/** How many of their own a student keeps. */
export const KEEPS = 3;
export const keepScore = (was: number[], n: number): number[] => (n ? [...was, n].sort((a, b) => b - a).slice(0, KEEPS) : was);
