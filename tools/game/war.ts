/**
 * Verde · war with a neighbor, measured (M3e, src/game/war.ts).
 *
 *   npx tsx tools/game/war.ts           battles in the open, sieges and defenses; then twenty game weeks of a neighbor
 *   npx tsx tools/game/war.ts battles   only the battles
 *
 * In the open, with no ruler casting, the greater strength has to win 3 in 4 fights or more, as everywhere (balance.ts).
 * A wall, and a ruler who casts, tilt that on purpose, and the call screen says so: these tables say by how much.
 * The players are Claude's assumptions, not measured students.
 */
import { pathToFileURL } from 'node:url';
import { Q } from '../../src/math/rational';
import { TRAINS, UNITS, emptySlots, slotsFrom, type UnitId } from '../../src/game/army';
import { autoFight, startFight, type Fight, type FightMagic, type Gate, type RivalRuler } from '../../src/game/fight';
import { HEDGE_THORNS, SHOOTERS } from '../../src/game/halls';
import { newGuide } from '../../src/game/guide';
import * as R from '../../src/game/realm';
import type { RulerChoice } from '../../src/game/data';
import { nextDay } from '../../src/game/events';
import { atGate, raidFight } from '../../src/game/raids';
import { afterMarch, atWar } from '../../src/game/war';
import { CASTING_EACH, CASTING_MOST, CHARM_HIT, RIVALS, citizensOf, metRivals, type RivalId } from '../../src/game/rivals';
import { giftProblem, sendGift, signTreaty, treatyProblem } from '../../src/game/embassy';
import { guardNow } from '../../src/game/rivals';
import { WEEDS, type SpellId } from '../../src/game/spells';
import { casting } from './balance';

const each = (id: UnitId) => Number(UNITS[id].strength);
type Mix = (n: number) => Partial<Record<UnitId, number>>;
const SHOOTERS_FOE = { otto: { foe: 'squirrel', mine: { 'Drone Fighters': (n) => ({ drone: n }), 'Drone Fighters, a third Rhino Beetles': (n) => ({ drone: n - Math.floor(n / 3), beetle: Math.floor(n / 3) }) } },
  bea: { foe: 'drone', mine: { 'Squirrel Shooters': (n) => ({ squirrel: n }), 'Squirrel Shooters, a third Badger Warriors': (n) => ({ squirrel: n - Math.floor(n / 3), badger: Math.floor(n / 3) }) } },
} satisfies Partial<Record<RivalId, { foe: UnitId; mine: Record<string, Mix> }>>;
/** The bolder two train the same troops as their people's first ruler (M3i). */
export const ARMIES: Record<RivalId, { foe: UnitId; mine: Record<string, Mix> }> = { ...SHOOTERS_FOE, antonio: SHOOTERS_FOE.bea, peng: SHOOTERS_FOE.otto };
/** A town of theirs at each stage, and a town of the student's. */
export const wallsOf = (people: 'hive' | 'bramble', side?: 'foe'): Record<string, Gate | undefined> => {
  const g = (towers: boolean): Gate => ({ ...(side ? { side } : {}), wall: true, thorns: people === 'bramble' ? HEDGE_THORNS : null, towers: towers ? SHOOTERS : null, ruler: false });
  const c = RIVALS[people === 'bramble' ? 'otto' : 'bea'].ways, spell: Gate['charm'] = { name: c.casts.charm.name, icon: c.casts.charm.icon, each: CHARM_HIT, word: c.does.charmWord };
  return { open: undefined, [people === 'bramble' ? 'hedge' : 'wall']: g(false), 'and towers': g(true), ...(side ? { [`and ${c.casts.charm.name}`]: { ...g(false), charm: spell } } : {}) }; // their enchantment on the town (M3f)
};
/** The rival ruler, on a day (what they know by then) with this many towns. */
export const rulerOn = (id: RivalId, day: number, towns: number): RivalRuler => ({ name: RIVALS[id].name, icon: RIVALS[id].icon, magic: { known: RIVALS[id].ways.learns.filter((x) => x.day <= day).map((x) => x.spell), casting: Math.min(CASTING_MOST, CASTING_EACH * towns), mana: 40 } });
export interface Row { ratio: number; won: boolean; hits: number }
interface Setup { gate?: Gate; home?: boolean; rival?: RivalRuler | null; magic?: FightMagic; play?: (f: Fight) => Fight; plan?: boolean; seeds?: number }
/** The student's army of 3 to 14 against 3 to 20 of theirs. `home`: the student is the one behind the gate. */
export function warFights(mix: Mix, foe: UnitId, o: Setup = {}): Row[] {
  const out: Row[] = [], towers = (o.gate?.towers ? o.gate.towers.n * Number(o.gate.towers.each) : 0) + Number(o.gate?.charm?.each ?? 0);
  for (let n = 3; n <= 14; n++) for (let count = 3; count <= 20; count++) {
    const a = mix(n), mine = (Object.entries(a) as [UnitId, number][]).reduce((x, [u, k]) => x + each(u) * k, 0) + (o.home ? towers : 0), theirs = each(foe) * count + (o.home ? 0 : towers), ratio = mine / theirs;
    if (ratio < 0.6 || ratio > 2.5) continue;
    for (let s = 0; s < (o.seeds ?? 2); s++) {
      const slots = slotsFrom(a as Record<string, number>).slots;
      const f = (o.play ?? autoFight)(startFight({ seed: n * 7919 + count * 104729 + s * 31 + 1, army: o.home ? emptySlots() : slots, ...(o.home ? { guard: slots } : {}), fights: () => true, monster: { id: 1, kind: 'guard', unit: foe, count, x: 0, y: 0 }, gate: o.gate, plan: o.plan, rival: o.rival ?? null, magic: o.magic ?? null }));
      out.push({ ratio, won: f.over === 'won', hits: f.log.length });
    }
  }
  return out;
}
export const wonShare = (rows: Row[], lo: number, hi: number): number => { const b = rows.filter((r) => r.ratio >= lo && r.ratio < hi); return b.length ? b.filter((r) => r.won).length / b.length : NaN; };
export const BANDS: [string, number, number][] = [['0.6-0.8', 0.6, 0.8], ['0.8-1', 0.8, 1], ['1-1.25', 1.001, 1.25], ['1.25-1.67', 1.25, 1.67], ['1.67-2.5', 1.67, 2.5]];
const pct = (x: number) => (Number.isNaN(x) ? '-' : `${Math.round(x * 100)}%`).padStart(10);

/** One student's twenty weeks: how a neighbor treats them, or all three of them (`who`). `treaties`: gifts, but never a treaty. */
function weeks(id: RivalId, seed: number, days: number, gifts: 'weekly' | 'treaties' | 'never', guard: (day: number) => number | number[], who: RivalId[] = [id], towns = 2) { // a guard of so many of the first unit, or of each of the four kinds (M3s)
  const people = RIVALS[id].people === 'bramble' ? 'hive' as const : 'bramble' as const;
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['green-thumb', 'keen-eye', 'coin-keeper'] };
  let r = R.foundTown(R.newRealm(ruler, 1766070000000 + seed * 86413, newGuide()), ruler, 'Clover Hollow');
  r = { ...r, rivals: r.rivals!.filter((v) => who.includes(v.id)).sort((a, b) => who.indexOf(a.id) - who.indexOf(b.id)) };
  const log = { letters: [] as number[], marches: [] as string[], held: 0, lost: 0, calm: 0, strong: 0, max: 0, towns: 0 };
  const home = r.towns[0], far = R.islandOf(r);
  for (let d = 2; d <= days; d++) {
    if (d >= 30 && (d - 30) % 14 === 0 && r.towns.length < towns && !log.lost) { // a second town, eight hexes or more away, and more every two weeks
      const spot = Array.from({ length: far.tiles.length }, (_, i) => ({ x: i % 144, y: Math.floor(i / 144) })).find((h) => !R.foundingProblem(r, h) && Math.abs(h.x - home.x) < 8 + 6 * r.towns.length && Math.abs(h.y - home.y) < 8 + 6 * r.towns.length);
      if (spot) r = { ...r, towns: [...r.towns, { ...home, name: r.towns.length > 1 ? `Fernhollow ${r.towns.length}` : 'Fernhollow', x: spot.x, y: spot.y, founded: d, citizens: 4 }] };
    }
    const g = guard(d), keep = Object.fromEntries((typeof g === 'number' ? [g] : g).map((n, k) => [TRAINS[people][k], n] as const).filter(([, n]) => n > 0)), any = Object.keys(keep).length > 0;
    r = { ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, event: null, gold: Q.int(60).toJSON(), food: Q.int(400).toJSON(), hero: { x: home.x, y: home.y },
      towns: r.towns.map((t) => ({ ...t, citizens: Math.min(20, 5 + Math.floor((d - t.founded) / 8)), garrison: any ? slotsFrom(keep as Record<string, number>).slots : emptySlots(), wall: d > 40 ? 1 : undefined, built: [...new Set([...t.built.filter((b) => b !== 'wall'), 'farm', 'dwelling', ...(d > 40 ? ['wall'] : [])])] as R.BuildingId[] })) };
    if (gifts !== 'never') for (const { id: x } of metRivals(r)) { if (!giftProblem(r, x, 'food')) r = sendGift(r, x, 'food', true).realm; if (gifts === 'weekly' && !treatyProblem(r, x)) r = signTreaty(r, x, true).realm; }
    const m = atGate(r);
    if (m?.raid?.from) {
      const o = afterMarch(r, ruler, autoFight(raidFight(r, ruler, m, true)), m);
      r = o.realm; if (o.end === 'held') log.held++; else log.lost++;
    } else if (m) r = { ...r, monsters: r.monsters.filter((x) => x !== m) };
    const next = nextDay(r, ruler, 'none').realm;
    r.rivals!.forEach((was, k) => {
      const now = next.rivals![k];
      if (now.warning && !was.warning) log.letters.push(d);
      if (now.out && !was.out) { const a = next.monsters.find((x) => x.raid?.from)!; log.marches.push(`day ${d}: ${a.count}${who.length > 1 ? ` (${RIVALS[was.id].name})` : ''}`); log.max = Math.max(log.max, a.count); }
      if (now.note === 'calm' && was.note !== 'calm') log.calm++;
      if (now.note === 'strong' && was.note !== 'strong') log.strong++;
    });
    r = { ...next, rivals: next.rivals!.map((x) => ({ ...x, note: undefined, hello: undefined })) };
  }
  log.towns = r.towns.length;
  return { log, war: atWar(r.rivals![0]), soldiers: r.rivals![0].towns.reduce((a, t) => a + guardNow(id, t, r.day), 0), theirs: r.rivals![0].towns.map((t) => citizensOf(t, r.day)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const known: Record<'otto' | 'bea', SpellId[]> = { otto: ['thornskin', 'roots'], bea: ['thornskin', 'roots'] };
  const line = (name: string, rows: Row[]) => console.log(`${name.padEnd(74)}${BANDS.map(([, lo, hi]) => pct(wonShare(rows, lo, hi))).join('')}${(rows.reduce((a, r) => a + r.hits, 0) / rows.length).toFixed(0).padStart(7)}`);
  // The bolder two (M3i): the same troops as their people's first ruler, with their own spells.
  if (process.argv[2] !== 'weeks') for (const id of ['antonio', 'peng'] as const) {
    const { foe, mine } = ARMIES[id], towns = id === 'antonio' ? 5 : 3, ours = RIVALS[id].people === 'hive' ? 'bramble' as const : 'hive' as const;
    console.log(`\nAgainst ${RIVALS[id].name}’s ${UNITS[foe].plural}: how often the student wins, by strength ÷ theirs\n${''.padEnd(74)}${BANDS.map(([b]) => b.padStart(10)).join('')}   hits`);
    for (const [name, mix] of Object.entries(mine)) for (const day of [90, 110]) {
      line(`In the open: ${name}, their ruler casts (day ${day})`, warFights(mix, foe, { rival: rulerOn(id, day, towns) }));
      for (const [w, gate] of Object.entries(wallsOf(ours))) line(`  Defending, ${w}`, warFights(mix, foe, { gate, home: true, rival: rulerOn(id, day, towns) }));
    }
  }
  if (process.argv[2] === 'bold') process.exit(0);
  if (process.argv[2] !== 'weeks') for (const id of ['otto', 'bea'] as const) {
    const { foe, mine } = ARMIES[id], theirs = RIVALS[id].people, ours = theirs === 'hive' ? 'bramble' as const : 'hive' as const, towns = id === 'otto' ? 3 : 5;
    console.log(`\nAgainst ${RIVALS[id].name}’s ${UNITS[foe].plural}: how often the student wins, by strength ÷ theirs (towers counted)\n${''.padEnd(74)}${BANDS.map(([b]) => b.padStart(10)).join('')}   hits`);
    for (const [name, mix] of Object.entries(mine)) {
      line(`In the open: ${name}`, warFights(mix, foe));
      line(`  their ruler casts (day 52)`, warFights(mix, foe, { rival: rulerOn(id, 52, towns) }));
      line(`  their ruler casts (day 90)`, warFights(mix, foe, { rival: rulerOn(id, 90, towns) }));
      const magic: FightMagic = { known: known[id], casting: 13, mana: 70 };
      line(`  their ruler casts (day 90), and so does the student (13 Casting)`, warFights(mix, foe, { rival: rulerOn(id, 90, towns), magic, play: casting(known[id]) }));
      for (const [w, gate] of Object.entries(wallsOf(theirs, 'foe'))) if (gate) { line(`Attacking: ${name}, ${w}`, warFights(mix, foe, { gate })); if (w === 'and towers') line('  their ruler is home (day 90)', warFights(mix, foe, { gate, rival: rulerOn(id, 90, towns) })); }
      // The student's own ways past a wall (M3g): Wallflowers once or twice, and what two hexes do to the town before the army comes.
      for (const [w, gate] of Object.entries(wallsOf(theirs, 'foe')).filter(([w]) => w !== 'open').slice(0, 2)) for (const [what, x] of [
        ['Wallflowers once', { magic: { known: ['wallflowers'], casting: 6, mana: 70 }, play: casting(['wallflowers']) }], ['Wallflowers twice', { magic: { known: ['wallflowers'], casting: 12, mana: 70 }, play: casting(['wallflowers']) }],
        ['Lightning Bolt twice, to compare', { magic: { known: ['lightning'], casting: 18, mana: 70 }, play: casting(['lightning']) }], ['Stubborn Weeds', { gate: { ...gate!, weeds: WEEDS } }]] as [string, Setup][]) line(`  ${w}, with ${what}`, warFights(mix, foe, { gate, ...x }));
      for (const [w, gate] of Object.entries(wallsOf(ours))) if (gate) line(`Defending: ${name}, ${w}, their ruler casts (day 60)`, warFights(mix, foe, { gate, home: true, rival: rulerOn(id, 60, towns) }));
    }
  }
  if (process.argv[2] !== 'battles') {
    const REALMS = 15, DAYS = 140;
    console.log(`\nTwenty game weeks beside a neighbor (${REALMS} realms each)`);
    const slow = (d: number) => 6 + Math.floor(Math.max(0, d - 52) / 14);
    const said = (name: string, all: ReturnType<typeof weeks>[]) => {
      const sumOf = (f: (x: (typeof all)[number]) => number) => (all.reduce((a, x) => a + f(x), 0) / REALMS).toFixed(1);
      console.log(`${name.padEnd(76)} letters ${sumOf((x) => x.log.letters.length)} (first day ${Math.min(...all.flatMap((x) => x.log.letters), 999)}), marches ${sumOf((x) => x.log.marches.length)}, held ${sumOf((x) => x.log.held)}, lost ${sumOf((x) => x.log.lost)}, kept home by a guard ${sumOf((x) => x.log.strong)}, most soldiers ${Math.max(...all.map((x) => x.log.max))}, towns left ${sumOf((x) => x.log.towns)}, e.g. ${all[0].log.marches.join('; ')}`);
    };
    /** A guard that grows the way a neighbor's does: 6 of the first unit, then one stronger soldier every two weeks in each town, from day 45 (M3s). */
    const grows = (d: number): number[] => { const n = d < 45 ? 0 : 1 + Math.floor((d - 45) / 14), third = d < 84 ? 0 : 1 + Math.floor((d - 84) / 14), fourth = d < 112 ? 0 : 1; return [6, Math.min(4, Math.max(0, n - third)), Math.min(3, Math.max(0, third - fourth)), fourth]; };
    const PLANS = [['a gift a week, and treaties', 'weekly', () => 0], ['a gift a week, and no treaty; nobody on guard', 'treaties', () => 0], ['no gifts; 6 soldiers in each town, 1 more every 2 weeks', 'never', slow], ['no gifts; 16 soldiers in each town', 'never', () => 16], ['no gifts; nobody on guard', 'never', () => 0]] as [string, 'weekly' | 'treaties' | 'never', (d: number) => number | number[]][];
    if (process.argv[3] !== 'few') for (const id of ['otto', 'bea', 'antonio', 'peng'] as const) for (const [who, gifts, guard] of PLANS) said(`${RIVALS[id].name}: ${who}`, Array.from({ length: REALMS }, (_, k) => weeks(id, k, DAYS, gifts, guard)));
    for (const id of ['otto', 'bea', 'antonio', 'peng'] as const) for (const [who, gifts, guard] of [['no gifts; five towns, 6 soldiers in each, 1 more every 2 weeks', 'never', slow], ['no gifts; five towns, 12 soldiers in each', 'never', () => 12], ['no gifts; five towns, 6 soldiers and a stronger one every 2 weeks in each', 'never', grows]] as typeof PLANS) said(`${RIVALS[id].name}: ${who}`, Array.from({ length: REALMS }, (_, k) => weeks(id, k, DAYS, gifts, guard, [id], 5)));
    for (const [who, gifts, guard] of [['no gifts; five towns, 6 soldiers in each, 1 more every 2 weeks', 'never', slow], ['no gifts; five towns, 12 soldiers in each', 'never', () => 12]] as typeof PLANS) said(`All three, with King Otto first: ${who}`, Array.from({ length: REALMS }, (_, k) => weeks('otto', k, DAYS, gifts, guard, ['otto', 'antonio', 'peng'], 5)));
    if (process.argv[3] !== 'few') for (const id of ['otto', 'bea'] as const) for (const [who, gifts, guard] of PLANS) said(`All three, with ${RIVALS[id].name} first: ${who}`, Array.from({ length: REALMS }, (_, k) => weeks(id, k, DAYS, gifts, guard, [id, 'antonio', 'peng'])));
  }
}
