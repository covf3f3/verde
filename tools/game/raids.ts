/**
 * Verde · raids and town defenses, measured (M2z, src/game/raids.ts).
 *
 *   npx tsx tools/game/raids.ts           who holds the gate, by strength; then sixteen game weeks of raids
 *
 * First table: the garrison's strength (with its towers, as Rusty counts it) next to the raiders', for each way a
 * town can be built. "Defenders win" at 1 to 1.25 has to be 3 in 4 or more, as everywhere else (balance.ts); below
 * 1, a wall may win fights the strengths say it wouldn't: that's what it's for.
 * Second table: the raids one town meets by day 112, for players who guard it in different ways. The guards are
 * Claude's assumption, not measured students: `first` soldiers when raids open and `more` for every raid after it.
 */
import { pathToFileURL } from 'node:url';
import { Q } from '../../src/math/rational';
import { UNITS, emptySlots, slotsFrom, type UnitId } from '../../src/game/army';
import { autoFight, startFight, type Gate } from '../../src/game/fight';
import { SHOOTERS, HEDGE_THORNS } from '../../src/game/halls';
import { newGuide } from '../../src/game/guide';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay } from '../../src/game/events';
import { afterRaid, atGate, defenders, raidBand, raidFight, stayIndoors, type RaidEnd } from '../../src/game/raids';

const each = (id: UnitId) => Number(UNITS[id].strength);
export const RAIDERS: UnitId[] = ['goblin', 'wolf'];
export const GATES = { open: undefined, wall: { wall: true, thorns: null, towers: null, ruler: false }, hedge: { wall: true, thorns: HEDGE_THORNS, towers: null, ruler: false },
  'wall and towers': { wall: true, thorns: null, towers: SHOOTERS, ruler: false }, 'hedge and towers': { wall: true, thorns: HEDGE_THORNS, towers: SHOOTERS, ruler: false } } satisfies Record<string, Gate | undefined>;
export type Guard = (n: number) => Partial<Record<UnitId, number>>;
export const GUARDS: Record<'hive' | 'bramble', Record<string, Guard>> = {
  hive: { 'Drone Fighters': (n) => ({ drone: n }), 'Drone Fighters and a Rhino Beetle': (n) => ({ drone: n, beetle: 1 }) },
  bramble: { 'Squirrel Shooters': (n) => ({ squirrel: n }), 'Squirrel Shooters and a Badger Warrior': (n) => ({ squirrel: n, badger: 1 }) },
};
export interface Row { ratio: number; held: boolean; left: number; hits: number }
/** Every guard of 1 to `most` against every band of 3 to 16 whose strengths are within reach. */
export function gateFights(guard: Guard, foe: UnitId, gate: Gate | undefined, plan = false, seeds = 3, most = 10): Row[] {
  const out: Row[] = [];
  for (let n = 1; n <= most; n++) for (let count = 3; count <= 16; count++) for (let s = 0; s < seeds; s++) {
    const a = guard(n), towers = gate?.towers ? gate.towers.n * Number(gate.towers.each) : 0;
    const ratio = ((Object.entries(a) as [UnitId, number][]).reduce((x, [u, k]) => x + each(u) * k, 0) + towers) / (each(foe) * count);
    if (ratio < 0.4 || ratio > 1.67) continue;
    const f = autoFight(startFight({ seed: n * 7919 + count * 104729 + s * 31 + 1, army: emptySlots(), guard: slotsFrom(a as Record<string, number>).slots, fights: () => true, monster: { id: 1, kind: 'raider', unit: foe, count, x: 0, y: 0 }, gate, plan }));
    out.push({ ratio, held: f.over === 'won', left: f.fighters.filter((x) => x.side === 'foe').reduce((k, x) => k + x.count, 0), hits: f.log.length });
  }
  return out;
}
export const heldShare = (rows: Row[], lo: number, hi: number) => { const b = rows.filter((r) => r.ratio >= lo && r.ratio < hi); return b.length ? b.filter((r) => r.held).length / b.length : NaN; };

const pct = (x: number) => (Number.isNaN(x) ? '-' : `${Math.round(x * 100)}%`).padStart(5);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const BANDS: [string, number, number][] = [['0.4-0.6', 0.4, 0.6], ['0.6-0.8', 0.6, 0.8], ['0.8-1', 0.8, 1], ['1-1.25', 1, 1.25], ['1.25-1.67', 1.25, 1.67]];
  console.log(`How often the gate holds, by the defenders' strength (towers counted) next to the raiders'\n${''.padEnd(62)}${BANDS.map(([b]) => b.padStart(10)).join('')}   hits`);
  for (const people of ['hive', 'bramble'] as const) for (const [name, guard] of Object.entries(GUARDS[people])) for (const [g, gate] of Object.entries(GATES)) {
    if (g.startsWith('hedge') !== (people === 'bramble') && g !== 'open') continue;
    for (const plan of g === 'open' ? [false] : [false, true]) { const rows = RAIDERS.flatMap((foe) => gateFights(guard, foe, gate, plan)); console.log(`${`${name}, ${g}${plan ? ', plan' : ''}`.padEnd(62)}${BANDS.map(([, lo, hi]) => pct(heldShare(rows, lo, hi)).padStart(10)).join('')}${avg(rows.map((r) => r.hits)).toFixed(0).padStart(7)}`); }
  }

  const REALMS = 40, DAYS = 112;
  console.log(`\nSixteen game weeks of raids on one town (${REALMS} realms each). Bands: ${Array.from({ length: 5 }, (_, n) => { const b = raidBand(n); return `${b.count} ${UNITS[b.unit].plural} (${(b.count * each(b.unit)).toFixed(1)})`; }).join(', ')}`);
  for (const [who, first, more, wall, faces] of [['no soldiers, no wall, never faces it', 0, 0, 0, false], ['no soldiers, wall and towers', 0, 0, 2, true], ['no soldiers, stays indoors', 0, 0, 0, true], ['3 soldiers, 1 more each raid, no wall', 3, 1, 0, true], ['the same, with a wall', 3, 1, 1, true], ['the same, with towers too', 3, 1, 2, true], ['the same, but never faces it', 3, 1, 2, false], ['4 soldiers, 2 more each raid, no wall', 4, 2, 0, true], ['the same, with a wall', 4, 2, 1, true]] as [string, number, number, number, boolean][]) for (const people of ['hive', 'bramble'] as const) {
    const ends: Record<number, RaidEnd[]> = {}, days: number[][] = [];
    let gold = 0, food = 0, wrecked = 0, fled = 0;
    for (let k = 0; k < REALMS; k++) {
      const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['green-thumb', 'keen-eye', 'coin-keeper'] };
      let r = R.foundTown(R.newRealm(ruler, 1766070000000 + k * 86413, newGuide()), ruler, 'Clover Hollow'), seen = 0;
      const mine: number[] = [];
      for (let d = 1; d <= DAYS; d++) {
        const t = r.towns[0], n = r.raids?.n ?? 0, unit: UnitId = people === 'hive' ? 'drone' : 'squirrel', keep = first + more * Math.max(0, n - 1);
        const level = d < 38 ? (people === 'bramble' && d >= 34 ? 1 : 0) : Math.max(wall, people === 'bramble' ? 1 : 0);
        r = { ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, event: null, gold: Q.int(60).toJSON(), food: Q.int(400).toJSON(), hero: { x: t.x + 1, y: t.y },
          towns: [{ ...t, citizens: Math.min(20, 5 + Math.floor(d / 7)), garrison: keep ? slotsFrom({ [unit]: keep }).slots : emptySlots(), wrecked: undefined, wall: level || undefined,
            built: [...new Set([...t.built.filter((b) => b !== 'wall'), 'farm', 'lumber', 'quarry', 'market', 'stage', 'dwelling', ...(level ? ['wall'] : [])])] as R.BuildingId[] }] };
        const m = atGate(r), had = { g: R.goldOf(r), f: R.foodOf(r) };
        if ((r.raids?.n ?? 0) > seen) { seen = r.raids!.n; mine.push(d); }
        if (m && faces) {
          const D = defenders(r, ruler, 0), o = D.soldiers || D.gate.towers ? afterRaid(r, ruler, autoFight(raidFight(r, ruler, m, true)), m) : stayIndoors(r, ruler, m);
          (ends[seen] ??= []).push(o.end); if (o.wrecked) wrecked++; fled += o.fled ?? 0;
          const g = had.g.sub(R.goldOf(o.realm)), f = had.f.sub(R.foodOf(o.realm)); gold += g.n / g.d; food += f.n / f.d;
          r = o.realm;
        }
        const lost = r.raids?.lost ?? 0, held = r.raids?.held ?? 0;
        const next = nextDay(r, ruler, 'none').realm;
        if (m && !faces) { (ends[seen] ??= []).push((next.raids!.lost > lost ? 'lost' : next.raids!.held > held ? 'held' : 'indoors') as RaidEnd); if (next.towns[0].wrecked?.length) wrecked++; }
        r = next;
      }
      days.push(mine);
    }
    const raids = Object.keys(ends).map(Number).sort((a, b) => a - b);
    console.log(`  ${`${people}: ${who}`.padEnd(58)} held ${raids.map((k) => `${pct(ends[k].filter((e) => e === 'held').length / ends[k].length)}`).join(' ')}   ${faces ? `gold ${(gold / REALMS).toFixed(1)}, food ${(food / REALMS).toFixed(0)}, fled ${(fled / REALMS).toFixed(1)}` : 'goods and citizens not counted'}, wrecked ${(wrecked / REALMS).toFixed(1)}, sets out about day ${Array.from({ length: 5 }, (_, k) => avg(days.map((x) => x[k]).filter(Boolean)).toFixed(0)).join(', ')}`);
  }
}
