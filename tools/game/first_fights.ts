/**
 * Verde · the first fights (M5h) [Sean 1/1/2027, 8:37 PM: "give their ruler an army of 3 level 1 units… and balance some early encounters around the player being
 * able to win if they get their estimate/ drum facts/strategy correct, or a bit of luck"]. The army every ruler starts with, against each stack near home at its
 * real size, for a student who does none of it, one part of it, or all of it. In a new student's very first battle the drums join from the second attack, and the other side doesn't fight in step (M5j), so it's a little easier than the rows with drums.
 *
 * Run:  npx tsx tools/game/first_fights.ts [seeds]
 */
import { pathToFileURL } from 'node:url';
import { FIRST_UNITS, UNITS, armyStrength, slotsFrom, type Monster, type UnitId } from '../../src/game/army';
import { autoFight, startFight, type Fight } from '../../src/game/fight';
import { BLOCKERS, DRUMMERS, careful, drumming } from './balance';

export const NEAR_HOME: [UnitId, number][] = [['fairy', 3], ['wolf', 3], ['wolf', 4], ['fairy', 4], ['fairy', 5], ['mushroom', 4], ['mushroom', 5], ['mushroom', 6], ['newt', 4], ['newt', 5], ['golem', 2], ['golem', 3]];
export const STUDENTS: Record<string, { plan: boolean; play: (f: Fight) => Fight }> = {
  'Auto-battle, report skipped': { plan: false, play: autoFight }, 'the report right, then Auto-battle': { plan: true, play: autoFight }, 'the report right, and good tactics': { plan: true, play: careful },
  'typical drumming, report skipped': { plan: false, play: drumming(DRUMMERS.typical, BLOCKERS.typical) }, 'the report right, and typical drumming': { plan: true, play: drumming(DRUMMERS.typical, BLOCKERS.typical) }, 'the report right, and strong drumming': { plan: true, play: drumming(DRUMMERS.strong, BLOCKERS.strong) },
};
/** How often this army wins, out of `seeds`, and how many soldiers it has left when it does. */
export function odds(unit: UnitId, foe: UnitId, count: number, s: { plan: boolean; play: (f: Fight) => Fight }, seeds = 60, n = FIRST_UNITS): { won: number; left: number } {
  let won = 0, left = 0;
  for (let k = 0; k < seeds; k++) {
    const monster: Monster = { id: 1 + (k % 9), kind: 'lair', unit: foe, count, x: 0, y: 0 };
    const f = s.play(startFight({ seed: 7919 * (k + 1) + count * 104729, army: slotsFrom({ [unit]: n }).slots, fights: () => true, monster, plan: s.plan }));
    if (f.over === 'won') { won++; left += f.fighters.filter((x) => x.side === 'army').reduce((t, x) => t + x.count, 0); }
  }
  return { won: won / seeds, left: won ? left / won : 0 };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const seeds = Number(process.argv[2] ?? 60), pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
  for (const unit of ['drone', 'squirrel'] as const) {
    const mine = armyStrength({ [unit]: FIRST_UNITS }).toDecimal(1);
    console.log(`\n${FIRST_UNITS} ${UNITS[unit].plural} (${mine}): wins, and soldiers left\n${''.padEnd(42)}${NEAR_HOME.map(([f, c]) => `${c} ${f} ${armyStrength({ [f]: c }).toDecimal(1)}`.padEnd(16)).join('')}`);
    for (const [name, s] of Object.entries(STUDENTS)) console.log(name.padEnd(42) + NEAR_HOME.map(([f, c]) => { const o = odds(unit, f, c, s, s.play === careful ? Math.min(seeds, 24) : seeds); return `${pct(o.won)}  ${o.left.toFixed(1)}`.padEnd(16); }).join(''));
  }
}
