/**
 * Verde · the realm: everything a save holds after the ruler is planted, and the rules that change
 * it. Pure functions with no screen code, so the rules can be tested directly.
 *
 * Money is exact (math/rational), held as gold: 1 gold = 10 silver = 100 copper, so the treasury
 * reads as a place-value chart. Goods (food, wood, stone) are whole numbers.
 * The island isn't saved: it's rebuilt from `seed` (island.ts).
 */
import { Q } from '../math/rational';
import type { SkillState } from '../math/ladder';
import type { SkillId } from '../math/problem';
import type { RulerChoice, TalentId } from './data';
import { canSettle, distance, idx, makeIsland, neighbors, packBits, reachable, seen, terrainAt, unpackBits, type Hex, type Island } from './island';

export type BuildingId = 'hall' | 'farm' | 'lumber' | 'quarry' | 'market';
export interface Cost { gold: string; wood: number; stone: number }
export interface Building {
  id: BuildingId; name: string; icon: string; text: string; cost: Cost;
  makes: { food?: number; wood?: number; stone?: number; gold?: string };
  needs?: 'forest' | 'hills';
}

/** The Milestone 1 buildings. Costs are exact gold amounts; the hall comes with every town. */
export const BUILDINGS: Building[] = [
  { id: 'hall', name: 'Town Hall', icon: '🏛️', text: 'The heart of the town. Brings in 1 food a day.', cost: { gold: '0', wood: 0, stone: 0 }, makes: { food: 1 } },
  { id: 'farm', name: 'Farm', icon: '🌾', text: 'Brings in 3 food a day.', cost: { gold: '2.5', wood: 2, stone: 0 }, makes: { food: 3 } },
  { id: 'lumber', name: 'Lumber Camp', icon: '🪵', text: 'Brings in 2 wood a day. Needs forest next to the town.', cost: { gold: '1.75', wood: 0, stone: 0 }, makes: { wood: 2 }, needs: 'forest' },
  { id: 'quarry', name: 'Quarry', icon: '🪨', text: 'Brings in 1 stone a day. Needs hills next to the town.', cost: { gold: '3.25', wood: 3, stone: 0 }, makes: { stone: 1 }, needs: 'hills' },
  { id: 'market', name: 'Market', icon: '🧺', text: 'Brings in 0.35 gold a day.', cost: { gold: '4.5', wood: 4, stone: 2 }, makes: { gold: '0.35' } },
];
export const building = (id: BuildingId) => BUILDINGS.find((b) => b.id === id)!;

export interface Town { name: string; x: number; y: number; founded: number; citizens: number; built: BuildingId[] }

export interface Realm {
  seed: number;
  day: number;
  seedling: Hex | null;
  movesLeft: number;
  explored: string;
  towns: Town[];
  gold: string; // exact, as Q JSON
  food: number;
  wood: number;
  stone: number;
  skills: Partial<Record<SkillId, SkillState>>;
  report: 'waiting' | 'done' | 'later'; // today's morning report
  harvest: 'none' | 'waiting' | 'done'; // today's Harvest Day taxes
  news: string[]; // what happened at the last day's end, for the morning screen
}

export const HARVEST_EVERY = 7;
export const isHarvestDay = (day: number) => day % HARVEST_EVERY === 0;
export const daysToHarvest = (day: number) => (HARVEST_EVERY - (day % HARVEST_EVERY)) % HARVEST_EVERY;

const has = (t: TalentId[], id: TalentId) => t.includes(id);
export const movesPerDay = (r: RulerChoice) => 3 + (has(r.talents, 'wayfinder') ? 1 : 0);
export const sight = (r: RulerChoice) => 2 + (has(r.talents, 'wayfinder') ? 1 : 0);

const islands = new Map<number, Island>();
export function islandOf(realm: Realm): Island {
  if (!islands.has(realm.seed)) islands.set(realm.seed, makeIsland(realm.seed));
  return islands.get(realm.seed)!;
}

export function goldOf(realm: Realm): Q {
  return Q.fromJSON(realm.gold);
}

/** The treasury as coins: gold, silver (tenths) and copper (hundredths). */
export function coins(q: Q): { gold: number; silver: number; copper: number } {
  const [w, f = ''] = q.toDecimal(2).replace(/,/g, '').split('.');
  return { gold: Number(w), silver: Number(f[0] ?? 0), copper: Number(f[1] ?? 0) };
}

export function newRealm(ruler: RulerChoice, createdAt: number): Realm {
  const isl = makeIsland((createdAt % 2147483647) >>> 0);
  return {
    seed: isl.seed, day: 1, seedling: isl.start, movesLeft: movesPerDay(ruler),
    explored: packBits(seen([isl.start], sight(ruler))),
    towns: [], gold: Q.int(6).toJSON(), food: 4, wood: 3, stone: 0, skills: {},
    report: 'later', harvest: 'none', news: [], // day 1 starts on the island; the report waits behind its button
  };
}

/* ---------------------------------------------------------------- the island */

const townAt = (realm: Realm, h: Hex) => realm.towns.find((t) => t.x === h.x && t.y === h.y);

export function seedlingMoves(realm: Realm): Map<number, number> {
  if (!realm.seedling) return new Map();
  return reachable(islandOf(realm), realm.seedling, realm.movesLeft, (h) => !!townAt(realm, h));
}

export function moveSeedling(realm: Realm, ruler: RulerChoice, to: Hex): Realm {
  const cost = seedlingMoves(realm).get(idx(to));
  if (cost === undefined || !realm.seedling) throw new Error('The Seedling can\u2019t reach that hex today.');
  const explored = unpackBits(realm.explored);
  for (const i of seen([to], sight(ruler))) explored.add(i);
  return { ...realm, seedling: to, movesLeft: realm.movesLeft - cost, explored: packBits(explored) };
}

/** Why a town can't go here, or null if it can. */
export function foundingProblem(realm: Realm, h: Hex): string | null {
  const isl = islandOf(realm);
  if (!canSettle(isl, h)) return 'A town can\u2019t be planted on water or mountains.';
  if (realm.towns.some((t) => distance(t, h) < 3)) return 'That is too close to another town. Leave at least two hexes between towns.';
  return null;
}

export function foundTown(realm: Realm, ruler: RulerChoice, name: string): Realm {
  const h = realm.seedling;
  if (!h) throw new Error('There is no Seedling to plant.');
  const problem = foundingProblem(realm, h);
  if (problem) throw new Error(problem);
  const explored = unpackBits(realm.explored);
  for (const i of seen([h], sight(ruler) + 1)) explored.add(i);
  const town: Town = { name, x: h.x, y: h.y, founded: realm.day, citizens: 4 + (has(ruler.talents, 'beloved') ? 1 : 0), built: ['hall'] };
  return { ...realm, seedling: null, movesLeft: 0, towns: [...realm.towns, town], explored: packBits(explored) };
}

/* ---------------------------------------------------------------- building */

export function nextTo(realm: Realm, town: Town, kind: 'forest' | 'hills'): boolean {
  const isl = islandOf(realm);
  return neighbors(town).some((n) => terrainAt(isl, n) === kind);
}

/** Why this can't be built right now, or null if it can. */
export function buildProblem(realm: Realm, town: Town, b: Building): string | null {
  if (town.built.includes(b.id)) return 'Already built.';
  if (b.needs && !nextTo(realm, town, b.needs)) return `Needs ${b.needs} next to the town.`;
  const short: string[] = [];
  if (goldOf(realm).lt(Q.dec(b.cost.gold))) short.push('gold');
  if (realm.wood < b.cost.wood) short.push('wood');
  if (realm.stone < b.cost.stone) short.push('stone');
  return short.length ? `Not enough ${short.join(' or ')} yet.` : null;
}

export function build(realm: Realm, townIndex: number, id: BuildingId): Realm {
  const town = realm.towns[townIndex], b = building(id);
  const problem = buildProblem(realm, town, b);
  if (problem) throw new Error(problem);
  const towns = realm.towns.map((t, i) => (i === townIndex ? { ...t, built: [...t.built, id] } : t));
  return { ...realm, towns, gold: goldOf(realm).sub(Q.dec(b.cost.gold)).toJSON(), wood: realm.wood - b.cost.wood, stone: realm.stone - b.cost.stone };
}

/* ---------------------------------------------------------------- the day */

export interface DayEnd { realm: Realm; news: string[] }

/** End the day: every building brings in its goods, the Seedling rests, and the next day begins. */
export function endDay(realm: Realm, ruler: RulerChoice): DayEnd {
  let food = 0, wood = 0, stone = 0, gold = Q.int(0);
  for (const t of realm.towns) for (const id of t.built) {
    const m = building(id).makes;
    food += m.food ?? 0; wood += m.wood ?? 0; stone += m.stone ?? 0;
    if (m.gold) gold = gold.add(Q.dec(m.gold));
  }
  const news: string[] = [];
  const parts = [food && `${food} food`, wood && `${wood} wood`, stone && `${stone} stone`, gold.gt(Q.int(0)) && `${gold.toDecimal()} gold`].filter(Boolean);
  if (parts.length) news.push(`Your town brought in ${parts.join(', ')}.`);
  const day = realm.day + 1;
  const next: Realm = {
    ...realm, day, food: realm.food + food, wood: realm.wood + wood, stone: realm.stone + stone,
    gold: goldOf(realm).add(gold).toJSON(), movesLeft: realm.seedling ? movesPerDay(ruler) : 0,
    report: 'waiting', harvest: isHarvestDay(day) && realm.towns.length ? 'waiting' : 'none', news,
  };
  if (next.harvest === 'waiting') news.push('Today is Harvest Day. Taxes are ready to collect.');
  return { realm: { ...next, news }, news };
}

/** Harvest Day, after the taxes: talents pay out, and well-fed towns grow. */
export function harvest(realm: Realm, ruler: RulerChoice, taxes: Q): DayEnd {
  const news = [`The tax collectors brought in ${taxes.toDecimal()} gold.`];
  let gold = goldOf(realm).add(taxes), food = realm.food;
  if (has(ruler.talents, 'green-thumb')) { food += 3; news.push('Green Thumb: your farms brought in 3 extra food.'); }
  if (has(ruler.talents, 'coin-keeper')) { gold = gold.add(Q.dec('0.5')); news.push('Coin Keeper: your treasury earned 0.5 extra gold.'); }
  const towns = realm.towns.map((t) => ({ ...t }));
  for (const t of towns) {
    const need = t.citizens * 2;
    if (food >= need) { food -= t.citizens; t.citizens += 1; news.push(`${t.name} grew to ${t.citizens} citizens.`); }
    else news.push(`${t.name} needs ${need} food in the stores to grow. It has ${food}.`);
  }
  return { realm: { ...realm, gold: gold.toJSON(), food, towns, harvest: 'done' }, news };
}

/** Pay a reward (or a share of one) into the treasury. */
export function earn(realm: Realm, amount: Q): Realm {
  return { ...realm, gold: goldOf(realm).add(amount).toJSON() };
}

export function exploredSet(realm: Realm): Set<number> {
  return unpackBits(realm.explored);
}

/** Why a realm read back from a save code can't be used, or null if it can. */
export function realmProblem(r: unknown): string | null {
  const x = r as Realm;
  if (!x || typeof x !== 'object') return 'not a realm';
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  if (![x.seed, x.day, x.movesLeft, x.food, x.wood, x.stone].every(whole) || x.day < 1) return 'numbers';
  if (typeof x.explored !== 'string' || !/^[A-Za-z0-9_-]*$/.test(x.explored)) return 'map';
  try { if (Q.fromJSON(x.gold).lt(Q.int(0))) return 'gold'; } catch { return 'gold'; }
  const okTown = (t: Town) => t && typeof t.name === 'string' && whole(t.x) && whole(t.y) && whole(t.citizens) && whole(t.founded)
    && Array.isArray(t.built) && t.built.every((b) => BUILDINGS.some((B) => B.id === b));
  if (!Array.isArray(x.towns) || !x.towns.every(okTown)) return 'towns';
  if (x.seedling !== null && !(x.seedling && whole(x.seedling.x) && whole(x.seedling.y))) return 'seedling';
  if (!['waiting', 'done', 'later'].includes(x.report) || !['none', 'waiting', 'done'].includes(x.harvest)) return 'day';
  if (!x.skills || typeof x.skills !== 'object' || !Array.isArray(x.news)) return 'skills';
  return null;
}
