/**
 * Verde · keeping time (M5) [Sean 12/30, 10:28 PM: "a 3-step pattern of factor and product (say 3x9=27) rendered in varying tempos (e.g., a 1… 2-3 or
 * 1..2..3)… Getting the numbers in the right order but wrong tempo would add 0.1 to the base attack, getting them in the correct order with the proper
 * tempo would add 0.2 to the base attack. Flubbing it would drop the base attack by 0.9" (× 0.9, a tenth less, as Drillmaster's blocks read)]. No screen code.
 *
 * - The drummer plays the rhythm once (the call), and the notes slide in to the same rhythm (the answer). The call is also time to think.
 * - Everything is on clock time, in ms. A Chromebook's sound comes a little late, and a different amount on each one, so `lag` follows how late
 *   the student's right hits land, and "on the beat" is measured from there.
 * - It starts slow. Four in a row on the beat, and it's a step faster; two in a row off it, and it's a step slower.
 */
import type { FactCard, FactLog, Outcome } from './facts';
import { rng } from '../math/rng';

/** Ms from beat to beat, slowest first. */
export const TEMPOS = [950, 830, 730, 640] as const;
/** The rhythms: how long from the first beat to the second, and to the third, in beats. */
export const RHYTHMS = { even: [1, 1], 'long-short': [1.5, 0.75], 'short-long': [0.75, 1.5] } as const;
export type Rhythm = keyof typeof RHYTHMS;
export const RHYTHM_SAYS: Record<Rhythm, string> = { even: 'one, two, three', 'long-short': 'one … two, three', 'short-long': 'one, two … three' };
/** This close to the beat counts, in ms; and a hidden product never comes sooner than this after the second beat. */
export const WINDOW = 170, THINK = 600;

export interface Beats {
  rhythm: Rhythm; ms: number;
  /** When the drummer plays each beat, and when each note reaches the ring, in ms from the start. */
  call: [number, number, number]; due: [number, number, number];
  /** With nothing played by now, the attack just goes ahead; and a play that's been started is over by the end. */
  quit: number; end: number;
}
export function beatsFor(log: Pick<FactLog, 'tempo'>, card: Pick<FactCard, 'mode'>, seed: number): Beats {
  const g = rng(seed ^ 0x5bea7), ms = TEMPOS[Math.min(log.tempo, TEMPOS.length - 1)], rhythm = g.pick(Object.keys(RHYTHMS) as Rhythm[]), [x, y] = RHYTHMS[rhythm];
  const one = Math.round(x * ms), two = Math.max(Math.round(y * ms), card.mode === 'recall' ? THINK : 0), lead = 500; // the panel is up before anything sounds
  const call: Beats['call'] = [lead, lead + one, lead + one + two], start = call[2] + Math.round(1.4 * ms), due: Beats['due'] = [start, start + one, start + one + two];
  return { rhythm, ms, call, due, quit: due[2] + 800, end: due[2] + 2600 };
}

/** One hit: which drum, and when (ms from the start). */
export interface Tap { drum: number; at: number }
export interface Judged { out: Outcome; at?: number; offs: number[] } // at: the beat that went wrong; offs: how far each hit was from its beat, in ms (late is more than 0)
/** How a play came out. At the student's own pace there's no beat to be off, so right is right. */
export function judge(card: FactCard, b: Beats, taps: Tap[], lag: number, own = false): Judged {
  const wrong = taps.findIndex((t, k) => k < 3 && t.drum !== card.hits[k]), offs = taps.slice(0, 3).map((t, k) => Math.round(t.at - b.due[k]));
  if (wrong >= 0) return { out: 'flub', at: wrong, offs: offs.slice(0, wrong) };
  if (!taps.length) return { out: 'pass', offs };
  if (taps.length < 3) return { out: 'flub', at: taps.length, offs }; // started, and stopped partway
  return { out: own || offs.every((x) => Math.abs(x - lag) <= WINDOW) ? 'on' : 'off', offs };
}
/** The tempo and the lag after a play. Only plays with the beat change them. */
export function settleTempo(log: FactLog, j: Judged): FactLog {
  if (j.out === 'pass' || j.out === 'flub') return log;
  const near = j.offs.filter((x) => Math.abs(x) < 380).sort((a, b) => a - b), mid = near.length ? near[Math.floor(near.length / 2)] : log.lag;
  const lag = Math.max(0, Math.min(200, Math.round(log.lag + (mid - log.lag) * 0.25)));
  if (j.out === 'on') return log.run >= 3 ? { ...log, lag, run: 0, tempo: Math.min(TEMPOS.length - 1, log.tempo + 1) } : { ...log, lag, run: Math.max(log.run, 0) + 1 };
  return { ...log, lag, run: 0, tempo: log.run === 0 && log.beat[1] % 2 === 0 ? Math.max(0, log.tempo - 1) : log.tempo };
}
/** Tenths a play adds to the hit, or takes off it. */
export const TENTHS: Record<Outcome, number> = { on: 2, off: 1, flub: -1, pass: 0 };
