/**
 * Verde · how many monsters come to a practice battle (M5, arena.ts), for each fighter at each level: played by Auto-battle, thousands of times, on the real
 * rules. The most that the band still beats often enough: nearly always at level 1 (and then a few fewer), 9 in 10 at 2, 3 in 4 at 3, more than half at 4.
 * Run it again after changing a unit, and then the tests.
 *
 * Run:  npx tsx tools/game/arena_foes.ts            (about ten minutes; writes src/game/arenafoes.ts)
 */
import { writeFileSync } from 'node:fs';
import { FIGHTERS, RANKS, bandOf, type Rank } from '../../src/game/arena';
import { UNITS, type Slots, type UnitId } from '../../src/game/army';
import { autoFight, startFight } from '../../src/game/fight';

const LEAST = [0.98, 0.88, 0.74, 0.56], N = 50, str = (u: UnitId) => Number(UNITS[u].strength);
function rate(unit: UnitId, many: number, foe: UnitId, count: number, least: number): boolean {
  const left = Math.ceil(many / 2), army: Slots = [null, null, { unit, count: left }, null, many - left ? { unit, count: many - left } : null, null, null];
  let won = 0;
  for (let k = 1; k <= N; k++) { if (autoFight(startFight({ seed: k * 7717, army, monster: { id: 1, kind: 'lair', unit: foe, count, x: 0, y: 0 }, fights: () => true })).over === 'won') won++; if (won + (N - k) < least * N) return false; }
  return won >= least * N;
}
const rows = FIGHTERS.map((unit) => {
  const levels = ([1, 2, 3, 4] as Rank[]).map((lv) => RANKS[lv - 1].foes.map((foe) => {
    const many = bandOf(unit, lv), top = Math.max(2, Math.ceil((many * str(unit) * 2.4) / str(foe)));
    let lo = 1, hi = top; // the most that still loses often enough
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (rate(unit, many, foe, mid, LEAST[lv - 1])) lo = mid; else hi = mid - 1; }
    return lv === 1 ? Math.max(1, Math.floor(lo * 0.9)) : lo;
  }));
  console.log(unit, JSON.stringify(levels)); return `  ${unit}: ${JSON.stringify(levels).replace(/,/g, ', ')},`;
});
writeFileSync('src/game/arenafoes.ts', `/** Written by tools/game/arena_foes.ts: how many monsters come at each level, for every fighter. Don't edit it by hand. */
import type { UnitId } from './army';
export const FOE_COUNTS: Partial<Record<UnitId, [number, number, number][]>> = {
${rows.join('\n')}
};
`);
