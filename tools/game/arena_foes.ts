/**
 * Verde · how many monsters come to a practice battle (M5, arena.ts), for each fighter at each level: played by Auto-battle, thousands of times, on the real
 * rules. The count whose win rate comes closest to the level's own (`AIM`): a sure thing at level 1, 93 in 100 at 2, 80 at 3 and 62 at 4.
 * Run it again after changing a unit, and then the tests.
 *
 * Run:  npx tsx tools/game/arena_foes.ts            (about two minutes; writes src/game/arenafoes.ts)
 */
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { FIGHTERS, RANKS, bandOf, type Rank } from '../../src/game/arena';
import { UNITS, type Slots, type UnitId } from '../../src/game/army';
import { autoFight, startFight } from '../../src/game/fight';

const AIM = [0.98, 0.93, 0.8, 0.62], N = 60, HALVES = 2, str = (u: UnitId) => Number(UNITS[u].strength);
function rate(unit: UnitId, many: number, foe: UnitId, count: number): number {
  const left = Math.ceil(many / 2), army: Slots = [null, null, { unit, count: left }, null, many - left ? { unit, count: many - left } : null, null, null];
  let won = 0;
  for (let k = 1; k <= N; k++) if (autoFight(startFight({ seed: k * 7717, army, monster: { id: 1, kind: 'lair', unit: foe, count, x: 0, y: 0 }, fights: () => true })).over === 'won') won++;
  return won / N;
}
function counts(unit: UnitId): number[][] {
  return ([1, 2, 3, 4] as Rank[]).map((lv) => RANKS[lv - 1].foes.map((foe) => {
    const many = bandOf(unit, lv), aim = AIM[lv - 1], seen = new Map<number, number>(), at = (n: number) => { if (!seen.has(n)) seen.set(n, rate(unit, many, foe, n)); return seen.get(n)!; };
    let lo = 1, hi = Math.max(2, Math.ceil((many * str(unit) * 2.6) / str(foe))); // the most they still beat that often
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (at(mid) >= aim) lo = mid; else hi = mid - 1; }
    if (lv === 1) return Math.max(1, Math.floor(lo * 0.9));
    return Math.abs(at(lo + 1) - aim) < Math.abs(at(lo) - aim) ? lo + 1 : lo;
  }));
}
if (process.argv[2]) { const h = Number(process.argv[2]); for (const [k, u] of FIGHTERS.entries()) if (k % HALVES === h) console.log(JSON.stringify([u, counts(u)])); process.exit(0); }
const parts = await Promise.all(Array.from({ length: HALVES }, (_, h) => new Promise<string>((ok, no) => { execFile('npx', ['tsx', 'tools/game/arena_foes.ts', String(h)], { maxBuffer: 1e7 }, (e, out) => (e ? no(e) : ok(out))); })));
const all = new Map(parts.flatMap((p) => p.trim().split('\n').map((l) => JSON.parse(l) as [UnitId, number[][]])));
writeFileSync('src/game/arenafoes.ts', `/** Written by tools/game/arena_foes.ts: how many monsters come at each level, for every fighter. Don't edit it by hand. */
import type { UnitId } from './army';
export const FOE_COUNTS: Partial<Record<UnitId, [number, number, number][]>> = {
${FIGHTERS.map((u) => `  ${/-/.test(u) ? `'${u}'` : u}: ${JSON.stringify(all.get(u)).replace(/,/g, ', ')},`).join('\n')}
};
`);
console.log(`${all.size} fighters measured`);
