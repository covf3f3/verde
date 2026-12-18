/**
 * Verde · the realm: everything a save holds after the ruler is planted, and the rules that change
 * it. Pure functions with no screen code, so the rules can be tested directly.
 *
 * Money is exact (math/rational), held as gold: 1 gold = 10 silver = 100 copper, so the treasury
 * reads as a place-value chart. Goods (food, wood, stone) are whole numbers.
 * The island isn't saved: it's rebuilt from `seed` (island.ts).
 */
import { Q, truncTo } from '../math/rational';
import type { SkillState } from '../math/ladder';
import type { SkillId } from '../math/problem';
import type { RulerChoice, TalentId } from './data';
import { canSettle, distance, idx, makeIsland, neighbors, packBits, reachable, seen, sitesOf, terrainAt, unpackBits, type Hex, type Island, type Site, type SiteKind } from './island';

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

/** Days to build, before a right foundation or Master Builder takes one off (never less than 1). [Sean 12/18: builds faster] */
export const BUILD_DAYS: Record<BuildingId, number> = { hall: 0, farm: 2, lumber: 2, quarry: 3, market: 3 };

/** A building going up: it opens on the morning of `ready`. */
export interface Works { id: BuildingId; town: number; start: number; ready: number; quick: boolean }
/** A building that opened this morning and hasn't had its moment in the town yet (the reveal and the horn). */
export interface Opened { id: BuildingId; town: number; from: number } // from: how much showed the day before

/** How much of a building shows on `day` while it goes up: a sprinkle on the day it starts, all of it when it opens. [Sean 12/18: a gradual reveal] */
export function shownOn(w: Pick<Works, 'start' | 'ready'>, day: number): number {
  if (day >= w.ready) return 1;
  const span = Math.max(1, w.ready - w.start);
  return Math.min(0.9, 0.15 + (0.75 * Math.max(0, day - w.start)) / span);
}

/** Resource spots (island.ts): what each brings in once it's claimed, and the bonus for a right first try. */
export const SITE_INFO: Record<SiteKind, { name: string; icon: string; makes: 'wood' | 'stone'; perDay: number; bonus: number }> = {
  sawmill: { name: 'Sawmill', icon: '🪚', makes: 'wood', perDay: 2, bonus: 4 },
  pit: { name: 'Stone Pit', icon: '⛏️', makes: 'stone', perDay: 1, bonus: 2 },
};

export interface Town { name: string; x: number; y: number; founded: number; citizens: number; built: BuildingId[] }

export interface Realm {
  seed: number;
  day: number;
  seedling: Hex | null; // until the first town is planted
  hero: Hex | null; // the ruler, on the map once a town exists (Sean 12/18: a hero unit, as in Heroes of Might & Magic)
  movesLeft: number; // for whichever of them is on the map
  explored: string;
  towns: Town[];
  works: Works[];
  opened: Opened[];
  lastBuilt: number; // the day a building was last started: one a day [Sean 12/18]
  claimed: number[]; // hex indexes of the resource spots this realm holds
  traded: { day: number; kinds: TradeKind[] }; // Hank's market: what was traded today (each trade once a day)
  gold: string; // exact, as Q JSON
  food: number;
  wood: number;
  stone: number;
  skills: Partial<Record<SkillId, SkillState>>;
  /**
   * Every math move ever, counted by skill and rung: [right first try, right second try, right after
   * help, missed]. The ladder's history keeps only the last 40 per skill; this keeps the totals for
   * the teacher's view (Sean 12/18: hard numbers like accuracy per standard). It stays in the save.
   */
  tally: Partial<Record<SkillId, number[][]>>; // rows: [first, second, helped, missed, with the calculator on]
  /** When each step (rung) was first passed: ms since 1970, 0 if not known. For "Look what I can do". */
  steps: Partial<Record<SkillId, number[]>>;
  /** The teacher code's settings for this save (design doc §9). Packs are changes from the defaults. */
  teacher: TeacherSettings;
  report: 'waiting' | 'done' | 'later'; // today's morning report
  harvest: 'none' | 'waiting' | 'done'; // today's Harvest Day taxes
  news: string[]; // what happened at the last day's end, for the morning screen
}

export interface TeacherSettings { open: string[]; closed: string[]; calculator: boolean; autoRead: boolean }
export const NO_TEACHER_SETTINGS: TeacherSettings = { open: [], closed: [], calculator: false, autoRead: false };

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
    seed: isl.seed, day: 1, seedling: isl.start, hero: null, movesLeft: movesPerDay(ruler),
    explored: packBits(seen([isl.start], sight(ruler))),
    towns: [], works: [], opened: [], lastBuilt: 0, claimed: [], traded: { day: 0, kinds: [] }, tally: {}, steps: {}, teacher: NO_TEACHER_SETTINGS, gold: Q.int(6).toJSON(), food: 4, wood: 3, stone: 0, skills: {},
    report: 'later', harvest: 'none', news: [], // day 1 starts on the island; the report waits behind its button
  };
}

/* ---------------------------------------------------------------- the island */

const townAt = (realm: Realm, h: Hex) => realm.towns.find((t) => t.x === h.x && t.y === h.y);

/** Saves from before the ruler walked the map (M1d) get the newer fields. */
export function upgradeRealm(r: Realm): Realm {
  const t = r.towns[0];
  return {
    ...r, hero: r.hero !== undefined ? r.hero : t ? { x: t.x, y: t.y } : null,
    works: (r.works ?? []).map((w) => ({ ...w, start: w.start ?? Math.max(1, w.ready - BUILD_DAYS[w.id]) })), opened: r.opened ?? [], lastBuilt: r.lastBuilt ?? 0, claimed: r.claimed ?? [], traded: r.traded ?? { day: 0, kinds: [] }, tally: r.tally ?? {}, steps: r.steps ?? {}, teacher: { ...NO_TEACHER_SETTINGS, ...r.teacher },
  };
}

/** Who walks the map today: the Seedling before the first town, the ruler after. */
export const walker = (realm: Realm): Hex | null => realm.seedling ?? realm.hero;

/** Every hex the walker can reach this day, with the moves it would cost. The Seedling can't enter a town; the ruler can. */
export function walkerMoves(realm: Realm): Map<number, number> {
  const from = walker(realm);
  if (!from) return new Map();
  return reachable(islandOf(realm), from, realm.movesLeft, realm.seedling ? (h) => !!townAt(realm, h) : () => false);
}
export const seedlingMoves = walkerMoves;

export function moveWalker(realm: Realm, ruler: RulerChoice, to: Hex): Realm {
  const cost = walkerMoves(realm).get(idx(to));
  if (cost === undefined || !walker(realm)) throw new Error('That hex is too far for today.');
  const explored = unpackBits(realm.explored);
  for (const i of seen([to], sight(ruler))) explored.add(i);
  const at = realm.seedling ? { seedling: to } : { hero: to };
  return { ...realm, ...at, movesLeft: realm.movesLeft - cost, explored: packBits(explored) };
}
export const moveSeedling = moveWalker;

/* ---------------------------------------------------------------- resource spots */

export function sites(realm: Realm): Site[] {
  return sitesOf(islandOf(realm));
}

export function siteAt(realm: Realm, h: Hex): Site | undefined {
  return sites(realm).find((s) => s.x === h.x && s.y === h.y);
}

export const isClaimed = (realm: Realm, s: Site) => realm.claimed.includes(idx(s));

/** Claim the spot the ruler stands on. Any answer claims it; a right first try (or after help) adds the bonus. */
export function claimSite(realm: Realm, bonus: boolean): { realm: Realm; got: number } {
  const h = realm.hero, s = h && siteAt(realm, h);
  if (!s || isClaimed(realm, s)) throw new Error('There is no spot to claim here.');
  const info = SITE_INFO[s.kind], got = bonus ? info.bonus : 0;
  return { realm: { ...realm, claimed: [...realm.claimed, idx(s)], [info.makes]: realm[info.makes] + got }, got };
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
  // The ruler steps out of the new town with a full day's moves.
  return { ...realm, seedling: null, hero: { x: h.x, y: h.y }, movesLeft: movesPerDay(ruler), towns: [...realm.towns, town], explored: packBits(explored) };
}

/* ---------------------------------------------------------------- building */

export function nextTo(realm: Realm, town: Town, kind: 'forest' | 'hills'): boolean {
  const isl = islandOf(realm);
  return neighbors(town).some((n) => terrainAt(isl, n) === kind);
}

/** Days this building takes, with a right foundation (`quick`) and Master Builder each taking one off. */
export function buildDays(ruler: RulerChoice, id: BuildingId, quick: boolean): number {
  return Math.max(1, BUILD_DAYS[id] - (quick ? 1 : 0) - (has(ruler.talents, 'master-builder') ? 1 : 0));
}

/** Why this can't be started right now, or null if it can. */
export function buildProblem(realm: Realm, town: Town, b: Building): string | null {
  if (town.built.includes(b.id)) return 'Already built.';
  const ti = realm.towns.indexOf(town);
  const going = realm.works.find((w) => w.id === b.id && (ti < 0 || w.town === ti));
  if (going) return `Being built. It opens on day ${going.ready}.`;
  if (b.needs && !nextTo(realm, town, b.needs)) return `Needs ${b.needs} next to the town.`;
  if (realm.lastBuilt === realm.day) return 'One new building a day. Start another tomorrow.';
  const short: string[] = [];
  if (goldOf(realm).lt(Q.dec(b.cost.gold))) short.push('gold');
  if (realm.wood < b.cost.wood) short.push('wood');
  if (realm.stone < b.cost.stone) short.push('stone');
  return short.length ? `Not enough ${short.join(' or ')} yet.` : null;
}

/** Start a building: pay for it now, and it opens after its days are up. `quick`: the foundation was right. */
export function build(realm: Realm, ruler: RulerChoice, townIndex: number, id: BuildingId, quick: boolean): Realm {
  const town = realm.towns[townIndex], b = building(id);
  const problem = buildProblem(realm, town, b);
  if (problem) throw new Error(problem);
  const works: Works = { id, town: townIndex, start: realm.day, ready: realm.day + buildDays(ruler, id, quick), quick };
  return {
    ...realm, works: [...realm.works, works], lastBuilt: realm.day,
    gold: goldOf(realm).sub(Q.dec(b.cost.gold)).toJSON(), wood: realm.wood - b.cost.wood, stone: realm.stone - b.cost.stone,
  };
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
  for (const s of sites(realm).filter((x) => isClaimed(realm, x))) {
    const info = SITE_INFO[s.kind];
    if (info.makes === 'wood') wood += info.perDay; else stone += info.perDay;
    news.push(`Your ${info.name.toLowerCase()} brought in ${info.perDay} ${info.makes}.`);
  }
  const day = realm.day + 1;
  // Buildings whose days are up open this morning.
  const towns = realm.towns.map((t) => ({ ...t, built: [...t.built] }));
  const opened: Opened[] = [...realm.opened];
  const works = realm.works.filter((w) => {
    if (w.ready > day) return true;
    towns[w.town].built.push(w.id);
    opened.push({ id: w.id, town: w.town, from: shownOn(w, day - 1) });
    news.push(`The ${building(w.id).name.toLowerCase()} in ${towns[w.town].name} is finished.`);
    return false;
  });
  const next: Realm = {
    ...realm, day, towns, works, opened, food: realm.food + food, wood: realm.wood + wood, stone: realm.stone + stone,
    gold: goldOf(realm).add(gold).toJSON(), movesLeft: walker(realm) ? movesPerDay(ruler) : 0,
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
/* ---------------------------------------------------------------- Hank's market */

/**
 * Hank's market (design doc §3, §8): each day Hank sells a bundle of wood and of stone and buys a
 * load of food, always with two offers to compare (KY.5.NBT.3b). Each trade happens once a day.
 * Hank's caravan comes every Harvest Day; a town with a Market can trade every day.
 */
export type TradeKind = 'wood' | 'stone' | 'food';
export interface Trade { kind: TradeKind; verb: 'buy' | 'sell'; amount: number; icon: string; band: string }
export const TRADES: Record<TradeKind, Trade> = {
  wood: { kind: 'wood', verb: 'buy', amount: 3, icon: '🪵', band: '2' }, // offers come to 2.something gold
  stone: { kind: 'stone', verb: 'buy', amount: 2, icon: '🪨', band: '3' },
  food: { kind: 'food', verb: 'sell', amount: 6, icon: '🍞', band: '1' },
};

export const marketOpen = (realm: Realm): boolean =>
  realm.towns.length > 0 && (isHarvestDay(realm.day) || realm.towns.some((t) => t.built.includes('market')));

export const tradedToday = (realm: Realm, kind: TradeKind) => realm.traded.day === realm.day && realm.traded.kinds.includes(kind);

/** What a buyer pays for an offer: Silver Tongue takes a tenth off, kept to copper. */
export function pricePaid(ruler: RulerChoice, offer: Q): Q {
  return has(ruler.talents, 'silver-tongue') ? truncTo(offer.mul(Q.of(9, 10)), 2) : offer;
}

/** Why this trade can't happen now, or null. `dearest`: the higher of Hank's two offers (a miss pays it). */
export function tradeProblem(realm: Realm, ruler: RulerChoice, kind: TradeKind, dearest: Q): string | null {
  const t = TRADES[kind];
  if (!marketOpen(realm)) return 'Hank’s caravan comes on Harvest Day. A town with a Market can trade every day.';
  if (tradedToday(realm, kind)) return 'Already traded today. Hank has more tomorrow.';
  if (t.verb === 'buy' && goldOf(realm).lt(pricePaid(ruler, dearest))) return 'Not enough gold for this trade yet.';
  if (t.verb === 'sell' && realm.food < t.amount) return `Hank wants ${t.amount} food. The stores have ${realm.food}.`;
  return null;
}

/** Make the trade at the offer taken. */
export function trade(realm: Realm, ruler: RulerChoice, kind: TradeKind, offer: Q): Realm {
  const t = TRADES[kind];
  const traded = { day: realm.day, kinds: [...(realm.traded.day === realm.day ? realm.traded.kinds : []), kind] };
  if (t.verb === 'buy') {
    return { ...realm, traded, gold: goldOf(realm).sub(pricePaid(ruler, offer)).toJSON(), [kind]: realm[kind as 'wood' | 'stone'] + t.amount };
  }
  return { ...realm, traded, food: realm.food - t.amount, gold: goldOf(realm).add(offer).toJSON() };
}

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
  const okHex = (h: unknown) => h === null || h === undefined || (!!h && whole((h as Hex).x) && whole((h as Hex).y));
  if (!okHex(x.seedling) || x.seedling === undefined || !okHex(x.hero)) return 'seedling';
  if (x.works !== undefined && (!Array.isArray(x.works) || !x.works.every((w) => w && whole(w.town) && w.town < x.towns.length && whole(w.ready) && BUILDINGS.some((B) => B.id === w.id)))) return 'works';
  if (x.opened !== undefined && (!Array.isArray(x.opened) || !x.opened.every((o) => o && whole(o.town) && o.town < x.towns.length && BUILDINGS.some((B) => B.id === o.id)))) return 'opened';
  if (x.claimed !== undefined && (!Array.isArray(x.claimed) || !x.claimed.every(whole))) return 'claimed';
  if (x.tally !== undefined && !(x.tally && typeof x.tally === 'object' && Object.values(x.tally).every((rows) => Array.isArray(rows) && rows.every((row) => Array.isArray(row) && (row.length === 4 || row.length === 5) && row.every(whole))))) return 'tally';
  if (x.steps !== undefined && !(x.steps && typeof x.steps === 'object' && Object.values(x.steps).every((v) => Array.isArray(v) && v.every(whole)))) return 'steps';
  const T = x.teacher;
  if (T !== undefined && !(T && Array.isArray(T.open) && Array.isArray(T.closed) && [...T.open, ...T.closed].every((p) => typeof p === 'string') && typeof T.calculator === 'boolean' && typeof T.autoRead === 'boolean')) return 'teacher';
  if (x.traded !== undefined && !(x.traded && whole(x.traded.day) && Array.isArray(x.traded.kinds) && x.traded.kinds.every((k) => k in TRADES))) return 'traded';
  if (!['waiting', 'done', 'later'].includes(x.report) || !['none', 'waiting', 'done'].includes(x.harvest)) return 'day';
  if (!x.skills || typeof x.skills !== 'object' || !Array.isArray(x.news)) return 'skills';
  return null;
}
