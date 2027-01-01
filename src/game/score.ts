/**
 * Verde · the drum jam's score (M5b) [Sean 12/31, 3:53 PM: "the battler thing needs to have a scorer. It won't compare the kids to any one, but they should
 * get a cool readout with all the math added up for all the different combos, on beats, etc. Students absolutely love being able to try to get a high score
 * and challenge each other, and it's not something they'll be required to do"]. No screen code: boutview.ts shows it.
 *
 * - **Every line is a multiplication with whole numbers, they're added up, and the rank multiplies the sum** (1.2, 1.5, 2 or 2.5). Every line is a number of
 *   tens, so the last step always comes out whole.
 * - A line is there only if the student earned it, so the readout never lists what didn't happen.
 * - **One score for a whole run (M5e):** every level of it goes into the same tally, and the best rank reached multiplies it.
 * - **It's the student's own:** their top three runs stay in their save, for them to beat. Nobody else's is ever on the screen, it isn't sent
 *   anywhere, and it isn't on a teacher's page. Whether to say one out loud is up to them.
 * - Nothing is for speed. At a pace the teacher set, right is on the beat, as it is everywhere else.
 */
import { Q } from '../math/rational';
import type { Outcome } from './facts';

export interface Tally { right: number; on: number; blocks: number; back: number; strings: number; power: number; run: number; clean: number; won: number }
export const newTally = (): Tally => ({ right: 0, on: 0, blocks: 0, back: 0, strings: 0, power: 0, run: 0, clean: 0, won: 0 }); // clean: levels won without a hit; won: levels won
/** What each thing is worth. Claude's numbers. */
export const POINTS = { fact: 100, on: 50, blocks: 50, back: 100, power: 150, strings: 200, run: 20, clean: 200, won: 500 } as const;
/** What each rank multiplies the sum by: none, A, S, SS, SSS. */
export const TIMES = ['1', '1.2', '1.5', '2', '2.5'].map((x) => Q.dec(x));

/** One fact more. `back`: a riposte, which has a line of its own, and isn't one of the bout's facts. `run`: how many in a row are on the beat now. */
export function tallyUp(t: Tally, out: Outcome, x: { block?: boolean; back?: boolean; power?: boolean; run: number }): Tally {
  const right = out === 'on' || out === 'off', one = (yes: unknown) => (yes ? 1 : 0);
  if (x.back) return { ...t, back: t.back + one(right) };
  return { ...t, right: t.right + one(right), on: t.on + one(out === 'on'), blocks: t.blocks + one(right && x.block), power: t.power + one(right && x.power), run: Math.max(t.run, x.run) };
}
export interface Row { icon: string; label: string; n: number; each: number; total: number }
export function rowsOf(t: Tally, own = false): Row[] { // own: at a pace the teacher set there's no beat, so the words don't mention one
  const row = (icon: string, label: string, n: number, each: number): Row => ({ icon, label, n, each, total: n * each });
  return [
    row('✅', 'Facts right', t.right, POINTS.fact), row('🎵', own ? 'Every number in order' : 'On the beat', t.on, POINTS.on), row('🛡️', 'Blocked', t.blocks, POINTS.blocks), row('⚔️', 'Ripostes', t.back, POINTS.back),
    row('⚡', t.power === 1 ? 'Power fact' : 'Power facts', t.power, POINTS.power), row('🔗', t.strings === 1 ? 'Combo string' : 'Combo strings', t.strings, POINTS.strings), row('🥁', own ? 'Longest run' : 'Longest run on the beat', t.run > 1 ? t.run : 0, POINTS.run),
    row('🍃', t.clean === 1 ? 'Level without a hit' : 'Levels without a hit', t.clean, POINTS.clean), row('🏆', t.won === 1 ? 'Challenger beaten' : 'Challengers beaten', t.won, POINTS.won),
  ].filter((x) => x.n > 0);
}
export interface Score { rows: Row[]; sum: number; times: Q; total: number }
export function scoreOf(t: Tally, tier = 0, own = false): Score {
  const rows = rowsOf(t, own), sum = rows.reduce((n, x) => n + x.total, 0), times = TIMES[tier];
  return { rows, sum, times, total: Q.int(sum).mul(times).floor() }; // whole already: every line is a number of tens
}
/** The readout, to be read aloud. */
export const scoreWords = (s: Score, rank: string): string => `${s.rows.map((r) => (r.n > 1 || r.each < 300 ? `${r.label}: ${r.n} × ${r.each} = ${r.total}.` : `${r.label}: ${r.total} more.`)).join(' ')} Added up: ${s.sum}. ${rank ? `Rank ${rank}: ${s.sum} × ${s.times.toDecimal()} = ${s.total}. ` : ''}Your score is ${s.total}.`;
/** A score with its comma: 2,310. */
export const points = (n: number): string => n.toLocaleString('en-US');
/** How many of their own a student keeps. */
export const KEEPS = 3;
export const keepScore = (was: number[], n: number): number[] => (n ? [...was, n].sort((a, b) => b - a).slice(0, KEEPS) : was);
