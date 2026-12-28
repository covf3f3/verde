/**
 * Verde · how the neighbors' realms grow, and how much land they leave the student (M3d).
 *
 *   npx tsx tools/game/neighbors.ts [realms, 40]
 *
 * [Sean 12/23, 8:56 PM] Queen Bea "more expansionist," King Otto "prefers to build up his towns/armies more first before
 * establishing new outposts." Run this after changing a ruler's `ways` (rivals.ts), or when adding a ruler. The student
 * here plants a second town on day 22 and a third on day 50, as near home as the rules allow (Claude's assumption).
 */
import type { PeopleId, RulerChoice } from '../../src/game/data';
import { distance, hexAt, idx, reachable, type Hex } from '../../src/game/island';
import { TOWN_SPACING, foundTown, foundingProblem, islandOf, newRealm, type Realm } from '../../src/game/realm';
import { RIVALS, citizensOf, rivalFor, rivalTowns, type RivalId } from '../../src/game/rivals';
import { KEEP_OFF, growRivals, guardSum } from '../../src/game/growing';

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
/** Towns the student could still plant within `most` hexes of the first one, without crowding each other. */
export function room(r: Realm, most = 26): number {
  const home = r.towns[0], near = [...reachable(islandOf(r), home, most * 2).keys()].map(hexAt).filter((h) => distance(h, home) <= most && !foundingProblem(r, h)).sort((a, b) => distance(a, home) - distance(b, home) || idx(a) - idx(b));
  const got: Hex[] = [];
  for (const h of near) if (got.every((g) => distance(g, h) >= TOWN_SPACING)) got.push(h);
  return got.length;
}

export interface Look { day: number; towns: number; citizens: number; soldiers: number; strength: number; biggest: number; reach: number; closest: number; room: number }
/** One realm, looked at on some days. `grow: false`: the neighbor stays as it was before M3d. */
export function oneRealm(k: number, id: RivalId, days: number[], grow = true, alone = true): { looks: Look[]; planted: number[]; news: number; slowest: number; realm: Realm } {
  const people: PeopleId = RIVALS[id].people === 'bramble' ? 'hive' : 'bramble', ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['green-thumb', 'keen-eye', 'wayfinder'] };
  let r = foundTown(newRealm(ruler, 1766070000000 + k * 86413), ruler, 'Clover Hollow'), slowest = 0, news = 0;
  r = { ...r, rivals: [...r.rivals!.filter((v) => v.id === id), ...(alone ? [] : r.rivals!.filter((v) => v.id !== id))] }; // this one first, and by itself unless the others are asked for (M3i)
  const looks: Look[] = [], planted: number[] = [], had = () => r.rivals![0].towns.length;
  for (let d = 2; d <= days.at(-1)!; d++) {
    r = { ...r, day: d };
    if (d === 22 || d === 50) { // the student's own Seedlings
      const home = r.towns[0], h = [...reachable(islandOf(r), home, 40).keys()].map(hexAt).filter((x) => !foundingProblem(r, x)).sort((a, b) => distance(a, home) - distance(b, home) || idx(a) - idx(b))[0];
      if (h) r = { ...r, towns: [...r.towns, { ...r.towns[0], ...h, name: `Town ${r.towns.length + 1}` }] };
    }
    if (grow) { const n = had(), at = performance.now(), x = growRivals(r); slowest = Math.max(slowest, performance.now() - at); r = x.realm; news += x.news.length; if (had() > n) planted.push(d); }
    if (days.includes(d)) {
      const v = r.rivals![0], s = guardSum(r, id);
      looks.push({ day: d, towns: v.towns.length, citizens: v.towns.reduce((a, t) => a + citizensOf(t, d), 0), soldiers: s.parts.reduce((x, p) => x + (p.n ? p.n.floor() : 0), 0), strength: Number(s.total.toDecimal(1)),
        biggest: Math.max(...v.towns.map((t) => citizensOf(t, d))), reach: Math.max(...v.towns.map((t) => distance(t, v.towns[0]))), closest: Math.min(...rivalTowns(r).flatMap((t) => r.towns.map((m) => distance(m, t)))), room: room(r) });
    }
  }
  return { looks, planted, news, slowest, realm: r };
}

if (process.argv[1]?.endsWith('neighbors.ts')) {
  const n = Number(process.argv[2] ?? 40), days = [28, 41, 56, 70, 84, 112];
  for (const alone of [true, false]) for (const id of ['bea', 'otto', 'antonio', 'peng'] as RivalId[]) {
    const all = Array.from({ length: n }, (_, k) => oneRealm(k, id, days, true, alone)), still = Array.from({ length: n }, (_, k) => oneRealm(k, id, days, false, alone)), w = RIVALS[id].ways;
    console.log(`\n${RIVALS[id].name}: ${w.icon} ${w.name}. ${n} realms, ${alone ? 'this ruler alone' : 'with all three rulers growing'}.`);
    console.log('  day | towns | citizens | biggest | soldiers | strength | farthest from home | closest to a student town | towns the student could still plant (with no growing)');
    days.forEach((d, i) => { const at = all.map((x) => x.looks[i]), m = (f: (l: Look) => number) => mean(at.map(f)).toFixed(1); console.log(`  ${String(d).padStart(3)} | ${m((l) => l.towns).padStart(5)} | ${m((l) => l.citizens).padStart(8)} | ${m((l) => l.biggest).padStart(7)} | ${m((l) => l.soldiers).padStart(8)} | ${m((l) => l.strength).padStart(8)} | ${m((l) => l.reach).padStart(6)} | ${m((l) => l.closest)} (never under ${Math.min(...at.map((l) => l.closest))}) | ${m((l) => l.room)} (${mean(still.map((x) => x.looks[i].room)).toFixed(1)}), at least ${Math.min(...at.map((l) => l.room))}`); });
    const each = [0, 1, 2, 3].map((k) => all.map((x) => x.planted[k]).filter((x) => x !== undefined));
    console.log(`  new towns planted about day ${each.filter((x) => x.length).map((x) => `${mean(x).toFixed(0)} (${x.length} of ${n})`).join(', ')}. Slowest night: ${Math.max(...all.map((x) => x.slowest)).toFixed(0)} ms. Kept off by ${KEEP_OFF}.`);
  }
}
