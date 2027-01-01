/**
 * Verde · the endless arena (M5e) [Sean 12/31, 8:46 PM: "have it be like a continuous arena kind of presentation where you take your unit up against
 * progressively stronger units (like mushroom first up to hydra) with progressively more complex combos and block/riposte strings required to win. Make it be kind
 * of endless, but the highest anyone could reasonably get without dedicated practice would be like level 9ish"]. Who comes at each level, what they play, and how
 * tough they are. No screen code; arenaview.ts runs it, and a bout is still arena.ts's `Bout`.
 *
 * - **Nine challengers, weakest first, the Hydra ninth,** and then they come around again as champions, for as long as the student keeps winning. One run ends at
 *   the first bout that gets away.
 * - **What a level asks for is in its lines** (lineup.ts's letters): three slow beats at first, then more rhythms, combo strings at level 6, strings with their
 *   facts mixed in at 8, and after the Hydra whole strings of blocks and ripostes. The beat gets to the drummer's fastest at level 9 and never goes past it.
 * - **The wall is in their health (`share`)**, not in a clock or harder facts: it's a share of what a student would take off them playing everything on the beat with
 *   one miss. So with the rest on the beat, **one miss never ends a run, at any level** [Sean 12/31, 3:07 PM], and through level 7 that's so at any speed. The facts
 *   still come from the student's own record. At first, right at any speed is plenty. Later it takes the beat, and the blocks and ripostes that build the rank.
 *   Measured with made-up students (tools/game/run.ts, and a test).
 */
import { UNITS, type UnitId } from './army';
import { BLOW, riposteBout, strikeBout, type Bout } from './arena';

/** By strength, but for the Hydra, who comes last because Sean said so (a Fire Wyrm is 9.6 to its 7.2). */
export const CHALLENGERS: UnitId[] = ['mushroom', 'newt', 'wolf', 'goblin', 'bandit', 'golem', 'iron', 'wyrm', 'hydra'];
/** The first nine: the rhythm (one of beat.ts's LEVELS), and the lines. */
const FIRST: { beat: number; lines: string[] }[] = [
  { beat: 0, lines: ['m', 'mfm', 'M'] }, // 5 facts, 1 of them theirs
  { beat: 0, lines: ['mfm', 'mm', 'M'] }, // 6, 1
  { beat: 1, lines: ['mfm', 'mfm', 'M'] }, // 7, 2
  { beat: 2, lines: ['mfm', 'mfm', 'mM'] }, // 8, 2
  { beat: 3, lines: ['mfm', 'mfmfm', 'mM'] }, // 10, 3
  { beat: 3, lines: ['mfmfm', 's', 'fM'] }, // 10, 3: the first combo string
  { beat: 4, lines: ['mfmfm', 'fs', 'mfM'] }, // 12, 4
  { beat: 5, lines: ['mfmfm', 'mfs', 'fs'] }, // 14, 4
  { beat: 6, lines: ['mfmfm', 'fs', 'fm', 'fs'] }, // 15, 5: the Hydra
];
/** After the Hydra, three lines each, longer and with more to block. */
const LATER: string[][] = [['mfmfm', 'fs', 'fmfs'], ['fmfm', 'mfs', 'fmfs'], ['fmfmfm', 'fs', 'fmfs'], ['fmfmfm', 'fmfs', 'fmfs'], ['fmfmfmfm', 'fmfs', 'fmfs']]; // 15 facts and 5 blocks, up to 20 and 8
const LAPS = ['', 'Champion', 'Grand Champion', 'Legendary'];
export interface Level { n: number; foe: UnitId; name: string; lap: number; beat: number; lines: string[]; facts: number; blocks: number; foeMax: number; meMax: number }

/** A line's letters, one for each fact: a string is two of the student's and a power fact. */
export const spell = (lines: string[]): string[] => [...lines.join('').replace(/s/g, 'mmM')];
/** What everything on the beat takes off them, blocks and ripostes too, but for the one own fact that's missed: the least it comes to, wherever the miss is. */
export function onBeatButOne(lines: string[]): number {
  const turns = spell(lines), full: Bout = { foe: 1e6, foeMax: 1e6, me: 1e6, meMax: 1e6, run: 0, heat: 0, ready: false, top: 0 };
  const go = (miss: number) => full.foe - turns.reduce((b, c, i) => (c === 'f' ? riposteBout(strikeBout(b, 'on', true), 'on') : strikeBout(b, i === miss ? 'flub' : 'on')), full).foe;
  return Math.min(...turns.flatMap((c, i) => (c === 'f' ? [] : [go(i)])));
}
/** How much of that they have for health. Claude's numbers, from tools/game/run.ts. At a pace the teacher set, right is on the beat, so it's a little more, and only a miss or two can spoil it. */
export const share = (n: number, own = false): number => Math.min(0.97, (n <= 9 ? [0.5, 0.52, 0.54, 0.56, 0.58, 0.6, 0.61, 0.66, 0.7][n - 1] : 0.72 + 0.025 * (n - 9)) + (own ? 0.03 * Math.min(8, n) : 0));
/** How many of their blows can get through before it's over, besides two misses: all of them at first, and under half of them by the Hydra. */
const loose = (n: number): number => Math.max(0.3, 1 - 0.08 * (n - 1));
export function levelAt(n: number, own = false): Level {
  const k = (n - 1) % 9, lap = Math.floor((n - 1) / 9), { beat, lines } = n <= 9 ? FIRST[n - 1] : { beat: 6, lines: LATER[Math.min(LATER.length - 1, Math.floor((n - 10) / 2))] };
  const turns = spell(lines), blocks = turns.filter((c) => c === 'f').length, foe = CHALLENGERS[k], tag = LAPS[Math.min(LAPS.length - 1, lap)];
  return { n, foe, name: `${tag ? `${tag} ` : ''}${UNITS[foe].name}`, lap, beat, lines, facts: turns.length, blocks, foeMax: Math.max(BLOW.off, Math.round(onBeatButOne(lines) * share(n, own))), meMax: 2 + Math.ceil(blocks * loose(n)) };
}
/** A bout at a level. */
export const meet = (L: Level): Bout => ({ foe: L.foeMax, foeMax: L.foeMax, me: L.meMax, meMax: L.meMax, run: 0, heat: 0, ready: false, top: 0 });
/** Places a run can start once the level before has been won: 1, then every third one. */
export const startsFor = (far: number): number[] => Array.from({ length: Math.floor(far / 3) + 1 }, (_, i) => 1 + 3 * i);
