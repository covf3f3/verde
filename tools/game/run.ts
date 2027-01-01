/**
 * Verde · how far a run in the endless arena goes (M5e, challengers.ts), for made-up students. What each one can do is Claude's guess: how often a number is right,
 * how often a right one is on the beat (a little less as the beat gets faster), and the same for a block, which has a clock.
 *
 *   npx tsx tools/game/run.ts [runs]
 */
import { levelAt, meet, spell } from '../../src/game/challengers';
import { riposteBout, strikeBout, wonBout } from '../../src/game/arena';
import type { Outcome } from '../../src/game/facts';
import { rng } from '../../src/math/rng';

export interface Player { right: number; beat: number; block: number; own?: true }
export const PLAYERS: Record<string, Player> = {
  'just starting': { right: 0.75, beat: 0.3, block: 0.35 },
  'a typical student': { right: 0.87, beat: 0.5, block: 0.6 },
  'a strong one, no practice here': { right: 0.94, beat: 0.62, block: 0.75 },
  'practiced': { right: 0.97, beat: 0.82, block: 0.9 },
  'very practiced': { right: 0.99, beat: 0.93, block: 0.97 },
  'own pace, typical': { right: 0.87, beat: 1, block: 0.87, own: true },
};
export function runOf(p: Player, seed: number, from = 1): number {
  const g = rng(seed), hit = (x: number) => g.int(0, 9999) < x * 10000;
  for (let n = from; n < 200; n++) {
    const L = levelAt(n, !!p.own), on = p.own ? 1 : Math.max(0.1, p.beat - 0.015 * L.beat), play = (right: number): Outcome => (!hit(right) ? 'flub' : hit(on) ? 'on' : 'off');
    let b = meet(L);
    for (const c of spell(L.lines)) { if (c === 'f') { const o = play(p.block); b = strikeBout(b, o, true); if (o === 'on' || o === 'off') b = riposteBout(b, play(p.right)); } else b = strikeBout(b, play(p.right)); }
    if (!wonBout(b)) return n - 1;
  }
  return 200;
}
export const cleared = (p: Player, runs: number, seed = 1): number[] => Array.from({ length: runs }, (_, i) => runOf(p, (seed + i) * 7919)).sort((a, b) => a - b);
if (process.argv[1]?.endsWith('run.ts')) {
  const runs = Number(process.argv[2] ?? 4000), at = (xs: number[], q: number) => xs[Math.min(xs.length - 1, Math.floor(xs.length * q))];
  for (let n = 1; n <= 14; n++) { const L = levelAt(n); console.log(`level ${n}: ${L.name}, ${L.facts} facts, ${L.blocks} to block, health ${L.foeMax} (all off the beat but one missed: ${3 * (L.facts - L.blocks - 1)}), yours ${L.meMax}`); }
  for (const [name, p] of Object.entries(PLAYERS)) {
    const xs = cleared(p, runs), ten = Array.from({ length: Math.floor(runs / 10) }, (_, i) => Math.max(...Array.from({ length: 10 }, (_x, k) => runOf(p, (i * 10 + k + 900001) * 104729)))).sort((a, b) => a - b);
    console.log(`${name}: levels cleared in a run, middle ${at(xs, 0.5)}, one run in ten ${at(xs, 0.9)} or more; best of ten runs, middle ${at(ten, 0.5)}, one student in ten ${at(ten, 0.9)} or more; clears level 1 ${(100 * xs.filter((x) => x >= 1).length / xs.length).toFixed(0)}%, gets past the Hydra ${(100 * xs.filter((x) => x >= 9).length / xs.length).toFixed(1)}%`);
  }
}
