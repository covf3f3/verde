/**
 * Verde · the demo realm (M5) [Sean 12/30, 11:29 PM: "I basically want the perfect save file to pull up to showcase the mechanics of the game for a
 * teacher, ideally even a walkthrough of steps"]. Writes one save code. Everything in it is made up; no student's work is in it.
 *
 * What it holds, on day 103: six towns, from a Hamlet to a Capital with its palace, one of them the other people's; an army of both peoples' second,
 * third and fourth units, and the one Dragonling; six groups of monsters near the ruler, each stronger than the last; a war with Count Antonio, a treaty with King Otto, and
 * Emperor Peng in between; every spell but Doom Bolt, which blooms tonight, the same night Endless Summer takes hold; and a Wizard's Tower that's a
 * little wood short in Fern Gap.
 *
 * Run:  npx tsx tools/game/demo_realm.ts <file.txt>        then tools/game/demo_walk.ts plays the walkthrough on it
 */
import { writeFileSync } from 'node:fs';
import { Q } from '../../src/math/rational';
import { setToday, type SkillId } from '../../src/math';
import type { RulerChoice } from '../../src/game/data';
import { UNITS, armyStrength, countsOf, emptySlots, monsterStrength, slotsFrom, type Army, type Monster, type Slots, type UnitId } from '../../src/game/army';
import { distance, idx, neighbors, packBits, seen, terrainAt, unpackBits, type Hex } from '../../src/game/island';
import { foundTown, foundingProblem, islandOf, loreFor, newRealm, powerDay, realmProblem, sites, upgradeRealm, walkerMoves, type BuildingId, type Realm, type Town } from '../../src/game/realm';
import { playedBefore } from '../../src/game/guide';
import { fromCode, toCode, type SaveData } from '../../src/game/save';
import { change, rival } from '../../src/game/rivals';
import { growRivals } from '../../src/game/growing';
import { SPELLS, spell } from '../../src/game/spells';
import { TROPHIES } from '../../src/game/trophies';
import { nextDay } from '../../src/game/events';
import { KEEPSAKES, giftsWaiting } from '../../src/game/rewards';
import { drummed, meet, planned, play } from './madeup';
import type { FactLine } from '../../src/game/facts';

const DAY = 103, WHEN = Date.UTC(2026, 11, 31, 15);
export const RULER: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'drillmaster'] };
const NAMES = ['Clover Hollow', 'Fern Gap', 'Duskfield', 'Willowmere', 'Sandy Nook', 'Larkspur'];

/** A map whose first town has forest, hills and sea beside it, and room for six towns. */
function start(): { realm: Realm; spots: Hex[] } {
  for (let k = 0; k < 60; k++) {
    const r0 = newRealm(RULER, WHEN + k * 1000), isl = islandOf(r0), all = Array.from({ length: 144 * 144 }, (_, i) => ({ x: i % 144, y: Math.floor(i / 144) }));
    const near = (h: Hex, t: string) => neighbors(h).some((n) => terrainAt(isl, n) === t), home = r0.seedling!;
    const first = all.filter((h) => distance(h, home) <= 8 && !foundingProblem(r0, h) && near(h, 'forest') && near(h, 'hills')).sort((a, b) => distance(a, home) - distance(b, home))[0];
    if (!first) continue;
    const r1 = foundTown({ ...r0, seedling: first }, RULER, NAMES[0]), spots = [first];
    let r = r1;
    for (let n = 1; n < 6; n++) {
      const want = [['forest', 'hills'], ['forest'], ['hills'], ['forest'], []][n - 1], h = all.filter((x) => distance(x, first) <= 30 && want.every((t) => near(x, t)) && !foundingProblem(r, x)).sort((a, b) => distance(a, first) - distance(b, first))[0];
      if (!h) break;
      spots.push(h); r = { ...r, towns: [...r.towns, { ...r1.towns[0], ...h, name: NAMES[n] }] };
    }
    if (spots.length === 6) return { realm: r1, spots };
  }
  throw new Error('No map fits.');
}

const built = (s: string) => s.split(' ') as BuildingId[];
function towns(r: Realm, spots: Hex[]): Town[] {
  const base = r.towns[0], t = (k: number, over: Partial<Town>): Town => ({ ...base, ...spots[k], name: NAMES[k], founded: 1 + k * 13, recruits: 0, garrison: emptySlots(), training: null, mood: 'content', ...over });
  return [
    t(0, { citizens: 22, hall: 4, nest: 2, wall: 2, built: built('hall farm dwelling lumber quarry market stage workshop tower wall palace'), jobs: { farmer: 9, laborer: 4, entertainer: 5 }, recruits: 9, elites: 4, third: 3, fourth: 2, garrison: slotsFrom({ drone: 6, beetle: 2 }).slots, enchants: ['bountiful-earth', 'busy-hands'] }),
    t(1, { citizens: 16, hall: 3, nest: 2, wall: 1, built: built('hall farm dwelling lumber quarry stage workshop wall'), jobs: { farmer: 7, laborer: 3, entertainer: 2 }, recruits: 6, elites: 3, garrison: slotsFrom({ drone: 5 }).slots, enchants: ['golden-pollen'] }),
    t(2, { people: 'bramble', citizens: 12, hall: 2, nest: 2, wall: 1, built: built('hall farm dwelling lumber market stage wall'), jobs: { farmer: 6, entertainer: 1 }, recruits: 7, elites: 4, garrison: slotsFrom({ squirrel: 6, badger: 1 }).slots }),
    t(3, { citizens: 9, hall: 2, built: built('hall farm dwelling quarry'), jobs: { farmer: 4 }, recruits: 5, garrison: slotsFrom({ drone: 4 }).slots }),
    t(4, { citizens: 6, hall: 1, built: built('hall farm dwelling'), jobs: { farmer: 3 }, recruits: 3, garrison: slotsFrom({ drone: 3 }).slots }),
    t(5, { citizens: 3, hall: 1, built: built('hall farm'), jobs: { farmer: 2 }, garrison: slotsFrom({ drone: 2 }).slots }),
  ];
}
const ARMY: [UnitId, number][] = [['beetle', 4], ['badger', 4], ['conjurer', 3], ['incantor', 3], ['hornet', 2], ['marauder', 2], ['dragonling', 1]];
/** The groups near the ruler, from one hit to one to walk away from. */
const FOES: [UnitId, number, Partial<Monster>][] = [['wolf', 5, {}], ['bandit', 14, {}], ['golem', 18, { kind: 'keeper', relic: 'oakheart-hammer' }], ['iron', 13, {}], ['hydra', 16, { kind: 'keeper', relic: 'dragons-tear' }], ['wyrm', 21, {}]];

const demoFacts = () => { const f = drummed(130, DAY - 33); return { ...f, by: { ...f.by, '9x10': [1, 3, 2, 0, 5, 1, DAY - 2, 0, 0, 1, 3, 1, 0] as FactLine, '6x10': [1, 3, 2, 1, 4, 1, DAY - 2, 0, 0, 2, 2, 1, 0] as FactLine }, // two that are tricky to divide, so the teacher's table has stars to show (M5a)
   pace: undefined, level: 1, run: 3, rough: 0, steps: f.steps.map((_, k) => WHEN - (12 - 3 * k) * 86400000), last: f.last }; };
export function demo(): SaveData {
  let clock = Date.UTC(2026, 9, 26, 15);
  const now = Date.now;
  Date.now = () => clock;
  const later = (hours: number) => { clock += hours * 3600000; setToday(new Date(Math.min(clock, WHEN)).toISOString().slice(0, 10)); };
  const { realm: r1, spots } = start();
  // The math: about nine weeks of a made-up student.
  let m = play(r1, 60, 3, RULER, later);
  m = planned(meet(m, 50, 5));
  Date.now = now; setToday('2026-12-31');
  let r: Realm = { ...m, day: 1, towns: towns(r1, spots), hero: null, event: null };
  for (let d = 2; d <= DAY; d++) r = growRivals({ ...r, day: d }).realm;
  // The rulers: friends with King Otto, at war with Count Antonio, and Emperor Peng could go either way.
  r = change(r, 'otto', { met: 45, how: 'found', trust: 8, gifts: 6, gift: DAY - 5, treaties: 2, peace: { from: DAY - 9, until: DAY + 19 }, helped: true, next: 999 });
  r = change(r, 'antonio', { met: 80, how: 'letter', trust: 0, gifts: 1, gift: 81, treaties: 0, war: 96, next: 999 });
  r = change(r, 'peng', { met: 87, how: 'letter', trust: 3, gifts: 2, gift: DAY - 8, treaties: 0, next: 999 });
  // What's been seen: the land round the towns, and the way to everybody's.
  const fog = unpackBits(r.explored);
  for (const i of seen(r.towns, 7)) fog.add(i);
  for (const v of r.rivals!) { for (const i of seen(v.towns, 4)) fog.add(i); const a = v.towns[0], b = r.towns[0], n = distance(a, b); for (let k = 0; k <= n; k++) for (const i of seen([{ x: Math.round(a.x + ((b.x - a.x) * k) / n), y: Math.round(a.y + ((b.y - a.y) * k) / n) }], 3)) fog.add(i); }
  r = { ...r, explored: packBits(fog) };
  // The ruler, on open land beside the first town, and the monsters in a ring round them.
  const isl = islandOf(r), t0 = r.towns[0], land = (h: Hex) => !['water', 'mountain'].includes(terrainAt(isl, h)) && !r.towns.some((t) => distance(t, h) < 2) && !sites(r).some((s) => s.x === h.x && s.y === h.y);
  const ring = Array.from({ length: 144 * 144 }, (_, i) => ({ x: i % 144, y: Math.floor(i / 144) })).filter((h) => land(h) && distance(h, t0) <= 9);
  const army: Slots = ARMY.map(([unit, count]) => ({ unit, count })).concat([]) as Slots; while (army.length < 7) army.push(null);
  const far = r.monsters.filter((x) => distance(x, t0) > 9 && r.towns.every((t) => distance(x, t) > 3));
  const place = (hero: Hex): Monster[] | null => {
    const put: Monster[] = [], open = { ...r, hero, movesLeft: 10, army, monsters: far };
    const reach = walkerMoves(open);
    for (const [k, [unit, count, more]] of FOES.entries()) {
      const at = ring.filter((h) => (reach.get(idx(h)) ?? 99) <= 4 + Math.floor(k / 2) && distance(h, hero) >= 2 && put.every((p) => distance(p, h) >= 3)).sort((a, b) => distance(a, hero) - distance(b, hero) || idx(a) - idx(b))[0];
      if (!at) return null;
      put.push({ id: 9000 + k, kind: 'wanderer', unit, count, ...at, tier: 1 + Math.floor(k / 2), ...more });
    }
    return put;
  };
  const hero = ring.filter((h) => distance(h, t0) === 2).map((h) => ({ h, put: place(h) })).find((x) => x.put);
  if (!hero) throw new Error('Nowhere for the monsters.');
  const known = SPELLS.map((s) => s.id).filter((id) => id !== 'doom-bolt'), claimed = sites(r).filter((s) => distance(s, t0) <= 8).slice(0, 3).map((s) => idx(s));
  const gear: Realm['gear'] = { on: { hat: 'captains-plume', neck: 'honey-locket', left: 'sprout-wand', ring: 'ladybug-ring', boots: 'windleaf-boots' }, since: { hat: 60, neck: 60, left: 60, ring: 60, boots: 60 }, bag: ['hickory-club', 'firefly-lantern', 'straw-hat', 'moonstone-ring'] };
  r = {
    ...r, hero: hero.h, movesLeft: 10, monsters: [...hero.put!, ...far], army, gear, claimed,
    gold: Q.dec('38.4').toJSON(), food: Q.int(120).toJSON(), wood: 3, stone: 24, harvest: 'done', event: null, eventLog: { ...r.eventLog!, last: DAY - 2 } as Realm['eventLog'],
    traded: { day: 0, kinds: [] }, raids: { n: 3, held: 3, lost: 0, next: DAY + 40 }, festival: { from: DAY - 20, until: DAY - 17 }, feats: { won: 11, wise: 3, odds: 1 },
    magic: { ...r.magic!, v: 2, split: { n: 20, mana: 8, lore: 6, cast: 6 }, mana: 260, lore: 0, known, fresh: [], research: 'doom-bolt', charging: null, globals: [], asleep: false, cutscene: null, locks: [1, 1] },
    insight: { ...r.insight!, next: DAY, coins: 'rrr' }, plans: { ...r.plans!, cart: undefined }, // Hank's stall wants setting up, and his work today has a mistake to find
    arena: { n: { jam: 9, battle: 4, potion: 2, stall: 1, pins: 3 }, best: [[8, 0], [9, 0], [10, 0], [12, 0]], rights: [8, 10, 11, 13], level: 1, top: 4, days: 5, last: '2026-12-30', any: true, far: [9, 0], high: [41750, 22300, 12600], rank: 4, sweet: [1, 2], clean: 4 }, // every arena trophy, so the Fire Wyrm can take the stage
    demo: '2026-12-31', guide: playedBefore(), facts: demoFacts(), // some drumming behind it, so My facts and the plant have something to show
    visits: 4, news: [], tried: undefined, asks: undefined, works: [], opened: [],
  } as Realm;
  // Tonight: Doom Bolt's last Lore, and Endless Summer's last charge.
  const p = powerDay(r, RULER), need = spell('endless-summer')!.charge!, doom = spell('doom-bolt')!;
  r = { ...r, magic: { ...r.magic!, lore: loreFor(r.magic, doom) - p.lore + 6, charging: { spell: 'endless-summer', town: 0, need, done: need - p.charge + 9, was: need - 2 * p.charge + 9, quick: true } } };
  // Every keepsake and trophy the realm has earned by now has had its moment.
  r = { ...r, keepsakes: Object.keys(KEEPSAKES).filter((s) => (r.steps as Record<string, number[]>)[s]?.length >= 5) as Realm['keepsakes'] };
  let spare = 2; // two gifts are still waiting to be picked, to show how that works
  r = { ...r, unveiled: r.keepsakes, gifts: { facts: r.facts!.steps.length, ...Object.fromEntries((Object.keys(r.steps) as SkillId[]).map((s) => { const n = giftsWaiting({ ...r, gifts: {} }, s), keep = n > 1 && spare > 0 ? 1 : 0; spare -= keep; return [s, n - keep]; })) } };
  const up = upgradeRealm(r, RULER);
  r = { ...up, news: [], trophies: Object.fromEntries(TROPHIES.filter((t) => t.count(up) >= t.need).map((t) => [t.id, [WHEN - 86400000, 1]])) as Realm['trophies'] };
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(`The save isn't whole: ${bad}`);
  return { v: 1, seq: 1, slot: 'realm-1', createdAt: WHEN - 60 * 86400000, savedAt: WHEN, ruler: RULER, day: r.day, realm: r } as SaveData;
}

if (process.argv[2]) {
  const data = demo(), r = data.realm!, code = await toCode(data), ours = armyStrength(countsOf(r.army) as Army), t = nextDay(r, RULER);
  await fromCode(code);
  writeFileSync(process.argv[2], code);
  console.log(`${code.length} characters · day ${r.day} · army ${ours.toDecimal(1)}`);
  for (const x of r.monsters.slice(0, FOES.length)) console.log(`  ${x.count} ${UNITS[x.unit].plural}: ${monsterStrength(x).toDecimal(1)}, ${distance(x, r.hero!)} hexes away${x.relic ? `, guarding ${x.relic}` : ''}`);
  for (const v of r.rivals!) console.log(`  ${v.id}: ${v.towns.length} towns, the closest ${Math.min(...v.towns.map((a) => Math.min(...r.towns.map((b) => distance(a, b)))))} hexes off, trust ${rival(r, v.id).trust}${v.war ? ', at war' : v.peace ? ', treaty' : ''}`);
  console.log('tomorrow:', t.realm.magic!.cutscene, t.realm.magic!.fresh, t.realm.event?.id ?? 'no event', t.realm.harvest, t.news);
}
