/**
 * Verde · what the ruler's gear does (M3o) [Sean 12/25: artifacts "protected by groups of enemies, with stronger enemies
 * protecting stronger items… that RPG sense of progression"].
 *
 * 1. How far each artifact tilts a fight, on the real battle rules (Auto-battle): the wins of an army a little weaker and a
 *    little stronger than the monsters, with nothing on, with each thing alone, and with the best of each rank.
 * 2. What a student finds, and when, over 12 game weeks on 40 maps. The player is Claude's assumption, not a measured
 *    student: an army as strong as tools/game/halls.ts measured, and a ruler who walks to the nearest guards the army
 *    clearly beats, five days in seven.
 * 3. How often two finds make the army hit harder in the same place, so the student gets to guess.
 *
 * Run:  npx tsx tools/game/gear.ts [fights | finds]
 */
import { pathToFileURL } from 'node:url';
import { Q } from '../../src/math/rational';
import type { RulerChoice } from '../../src/game/data';
import { UNITS, monsterStrength, slotsFrom, type UnitId } from '../../src/game/army';
import { kitBrings } from '../../src/game/battle';
import { GEAR, compareAt, countGuess, found, lookAgain, gear, kitOf, newKit, placesFor, putOn, withOn, type GearId, type Kit } from '../../src/game/gear';
import { guarded, withKeepers } from '../../src/game/keepers';
import { distance, reachable } from '../../src/game/island';
import { foundTown, islandOf, newRealm, type Realm } from '../../src/game/realm';
import { FAR, FAR_FOES, FOES, NEAR, PEOPLES, fights } from './balance';

const nobody: Pick<RulerChoice, 'talents'> = { talents: [] };
export const wearing = (...ids: GearId[]): Kit => ids.reduce<Kit>((k, id) => withOn({ ...k, bag: [id] }, id, placesFor(k, id)[0], 0), newKit());
const share = (rows: { won: boolean }[]) => (rows.length ? rows.filter((r) => r.won).length / rows.length : NaN);
/** How often an army wins with this on, a little weaker than the monsters (0.8 to 1 of their strength) and a little stronger (1 to 1.25). Strikes count in its strength, as in the game. */
export function tilt(ids: GearId[], far = false, seeds = 2): { weaker: number; stronger: number } {
  const x = kitBrings(wearing(...ids), nobody), add = ids.reduce((n, id) => n + Number(gear(id).strikes ? UNITS[gear(id).strikes!].strength : 0), 0);
  const rows = Object.values(PEOPLES).flatMap((mix) => (far ? FAR_FOES : FOES).flatMap((foe) => fights(mix, foe, x, seeds, undefined, () => add, far ? FAR : NEAR, far ? 2 : 1)));
  return { weaker: share(rows.filter((r) => r.ratio >= 0.8 && r.ratio < 1)), stronger: share(rows.filter((r) => r.ratio > 1 && r.ratio <= 1.25)) };
}
const pct = (x: number) => (Number.isNaN(x) ? '  –' : `${Math.round(x * 100)}%`).padStart(4);

/** An army's strength by day, for a player who trains one (tools/game/halls.ts, 12/23): first units, then the second ones. */
const ARMY: [number, number, number][] = [[8, 0, 0], [10, 1, 0], [13, 3, 0], [20, 5, 0], [28, 7, 0], [35, 9, 0], [42, 10, 1], [56, 10, 4], [70, 12, 6], [84, 14, 8], [112, 16, 12]];
export function armyOn(day: number): { drone: number; beetle: number } {
  const k = Math.max(0, ARMY.findIndex(([d]) => d > day) - 1), a = ARMY[day >= 112 ? ARMY.length - 1 : k], b = ARMY[Math.min(ARMY.length - 1, k + 1)], t = b[0] > a[0] ? Math.min(1, (day - a[0]) / (b[0] - a[0])) : 0;
  return { drone: Math.round(a[1] + (b[1] - a[1]) * t), beetle: Math.round(a[2] + (b[2] - a[2]) * t) };
}
export interface Find { day: number; id: GearId; guess: boolean; again?: true }
export let flips = 0;
/** One student's finds over `days`, on a map. */
export function play(seed: number, days = 84): Find[] {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['keen-eye', 'sage', 'green-thumb'] };
  let r: Realm = withKeepers(foundTown(newRealm(ruler, seed), ruler, 'Clover Hollow'));
  const isl = islandOf(r), home = r.towns[0], out: Find[] = [];
  let at = { x: home.x, y: home.y }, going: number | null = null, left = 0;
  for (let day = 10; day <= days; day++) {
    if (day % 7 === 0 || day % 7 === 3) { if (going === null) at = { x: home.x, y: home.y }; continue; } // home for Harvest Day, and for new soldiers
    const a = armyOn(day), army = slotsFrom({ drone: a.drone, ...(a.beetle ? { beetle: a.beetle } : {}) }).slots, mine = Q.dec('1.5').mul(Q.int(a.drone)).add(Q.dec('4.5').mul(Q.int(a.beetle)));
    r = { ...r, day, army };
    const units = { drone: a.drone, beetle: a.beetle } as Record<UnitId, number>, again = lookAgain(r, units); // the army changed: is it still the best pick?
    if (again) { const c = compareAt(r, units, again.id, again.at)!; r = countGuess(r, true, units); if (c.answer === 'new') { r = putOn(r, again.id, again.at); flips++; } out.push({ day, id: again.id, guess: true, again: true }); }
    if (going === null || !r.monsters.some((m) => m.id === going)) {
      const can = guarded(r).filter((m) => !mine.lt(monsterStrength(m).mul(Q.dec('1.15')))); // a clear lead
      const next = can.sort((x, y) => distance(x, at) - distance(y, at))[0];
      if (!next) continue;
      going = next.id;
      left = reachable(isl, at, Infinity).get(next.y * 144 + next.x) ?? 99;
    }
    left -= 8;
    if (left > 0) continue;
    const m = guarded(r).find((x) => x.id === going)!, id: GearId = m.relic;
    r = found({ ...r, monsters: r.monsters.filter((x) => x.id !== m.id) }, id);
    const k = kitOf(r), places = placesFor(k, id), free = places.find((p) => !k.on[p]);
    const cs = free ? [] : places.map((p) => ({ p, c: compareAt(r, units, id, p) })).filter((x) => x.c);
    if (free) r = putOn(r, id, free); else if (cs.length) { const best = cs.find((x) => x.c!.answer === 'new'); if (best) r = putOn(r, id, best.p); }
    if (cs.length) r = countGuess(r, true, units);
    out.push({ day, id, guess: cs.length > 0 });
    at = { x: m.x, y: m.y }; going = null;
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const what = process.argv[2] ?? '';
  if (what !== 'finds') {
    const line = (name: string, ids: GearId[], far = false) => { const t = tilt(ids, far); console.log(`${name.padEnd(44)}${pct(t.weaker)}   ${pct(t.stronger)}`); };
    console.log(`How often the army wins\n${''.padEnd(42)}weaker  stronger  (0.8 to 1, and 1 to 1.25 of the monsters’ strength)`);
    line('nothing on', []);
    for (const g of GEAR.filter((x) => x.rank < 3 && (x.strikes || x.attack || x.defense || x.each || x.thorns || x.lucky || x.steady))) line(`${g.rank} ${g.name}`, [g.id]);
    line('rank 1, the most: banner, sword, beads, vine', ['dandelion-banner', 'briar-sword', 'berry-beads', 'vine-ring']);
    console.log('far from home, armies of 12 to 32'); line('nothing on', [], true);
    for (const g of GEAR.filter((x) => x.rank > 2 && (x.strikes || x.attack || x.defense || x.each))) line(`${g.rank} ${g.name}`, [g.id], true);
    line('rank 3: spear, shield, helm, heart, vine', ['thornwood-spear', 'sunflower-shield', 'thistle-helm', 'amber-heart', 'vine-ring'], true);
    line('the most: spear, banner, crown, tear, seasons', ['thornwood-spear', 'dandelion-banner', 'oak-crown', 'dragons-tear', 'four-seasons'], true);
  }
  if (what !== 'fights') {
    const all = Array.from({ length: 40 }, (_, k) => play(1766070000000 + k * 86413)), by = (d: number) => all.map((f) => f.filter((x) => x.day <= d)), finds = (f: Find[]) => f.filter((x) => !x.again);
    const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
    console.log(`\nThe first find: day ${avg(all.map((f) => f[0]?.day ?? 99))} (latest ${Math.max(...all.map((f) => f[0]?.day ?? 99))}). The first guess: day ${avg(all.map((f) => f.find((x) => x.guess)?.day ?? 99))} (latest ${Math.max(...all.map((f) => f.find((x) => x.guess)?.day ?? 99))})`);
    for (const d of [14, 21, 28, 42, 56, 84]) console.log(`by day ${d}: ${avg(by(d).map((f) => finds(f).length))} artifacts (${Math.min(...by(d).map((f) => finds(f).length))} to ${Math.max(...by(d).map((f) => finds(f).length))}), by rank ${[1, 2, 3, 4].map((k) => avg(by(d).map((f) => finds(f).filter((x) => gear(x.id).rank === k).length))).join(' · ')}, guesses ${avg(by(d).map((f) => f.filter((x) => x.guess).length))}, of them because the army changed ${avg(by(d).map((f) => f.filter((x) => x.again).length))}`);
    console.log(`the answer had moved in ${flips} of ${all.reduce((n, f) => n + f.filter((x) => x.again).length, 0)} second looks`);
  }
}
