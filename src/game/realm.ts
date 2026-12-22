/**
 * Verde · the realm: everything a save holds after the ruler is planted, and the rules that change
 * it. Pure functions with no screen code, so the rules can be tested directly.
 *
 * Money is exact (math/rational), held as gold: 1 gold = 10 silver = 100 copper, so the treasury
 * reads as a place-value chart. Wood and stone are whole numbers. Food is exact too (Q), because a
 * worker makes 0.5 food a day [Sean 12/18].
 * The map isn't saved: it's rebuilt from `seed` (island.ts).
 */
import { Q, truncTo } from '../math/rational';
import type { SkillState } from '../math/ladder';
import type { SkillId } from '../math/problem';
import type { RulerChoice, TalentId } from './data';
import { COLS, MOVE_COST, canSettle, distance, idx, inside, makeIsland, neighbors, packBits, pathTo, reachable, seen, sitesOf, terrainAt, unpackBits, type Hex, type Island, type Site, type SiteKind } from './island';
import * as oldIsland from './island_v1';
import { MAX_RECRUITS, OLD_UNITS, RECRUITS_PER_HARVEST, SLOTS, STARTING_RECRUITS, UNITS, addTo, armyEaters, armySize, countsOf, emptySlots, growWanderers, monsterAt, moveWanderers, placeMonsters, slotFor, slotsFrom, stackWords, type Army, type Monster, type Slots, type Stack, type UnitId } from './army';
import { PIECES, POWER_PER_TOWN, SAGE_LORE, spell, type SpellId } from './spells';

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
  { id: 'farm', name: 'Farm', icon: '🌾', text: 'Citizens can farm: a farmer makes 2 food a day instead of 0.5, and does half the work.', cost: { gold: '2.5', wood: 2, stone: 0 }, makes: {} },
  { id: 'lumber', name: 'Lumber Camp', icon: '🪵', text: 'Brings in 2 wood a day. Needs forest next to the town.', cost: { gold: '1.75', wood: 0, stone: 0 }, makes: { wood: 2 }, needs: 'forest' },
  { id: 'quarry', name: 'Quarry', icon: '🪨', text: 'Brings in 1 stone a day. Needs hills next to the town.', cost: { gold: '3.25', wood: 3, stone: 0 }, makes: { stone: 1 }, needs: 'hills' },
  { id: 'market', name: 'Market', icon: '🧺', text: 'Brings in 0.35 gold a day.', cost: { gold: '4.5', wood: 4, stone: 2 }, makes: { gold: '0.35' } },
];
export const building = (id: BuildingId) => BUILDINGS.find((b) => b.id === id)!;

/**
 * The work each building takes [Sean 12/18: citizens' work sets how fast buildings go up, one at a
 * time in each town]. A town of 4 workers does 4 work a day, so a farm takes 2 days.
 */
export const BUILD_WORK: Record<BuildingId, number> = { hall: 0, farm: 7, lumber: 7, quarry: 10, market: 12 };
/** Days to build before M1i: only for upgrading older saves. */
const OLD_BUILD_DAYS: Record<BuildingId, number> = { hall: 0, farm: 2, lumber: 2, quarry: 3, market: 3 };

/**
 * Citizens' jobs [Sean 12/18]. A citizen with no job is a worker: 0.5 food and 1 work a day. Once a
 * town has a farm, tapping a citizen makes them a farmer: 2 food a day, at half the work. Artisans
 * (more work, no food) and entertainers (happiness) come with later buildings. Everyone eats 1 food a day.
 */
export type Job = 'farmer';
export interface JobInfo { name: string; plural: string; icon: string; food: Q; work: Q; needs: BuildingId }
export const WORKER = { name: 'worker', plural: 'workers', icon: '👷', food: Q.dec('0.5'), work: Q.int(1) };
export const JOBS: Record<Job, JobInfo> = { farmer: { name: 'farmer', plural: 'farmers', icon: '🌾', food: Q.int(2), work: Q.dec('0.5'), needs: 'farm' } };
export const EATS = Q.int(1);

/** A building going up in a town: `done` of `need` work so far, and `was` before the last day's work (for the reveal). */
export interface Works { id: BuildingId; town: number; start: number; need: number; done: string; was: string; quick: boolean }
/** A building that opened this morning and hasn't had its moment in the town yet (the reveal and the horn). */
export interface Opened { id: BuildingId; town: number; from: number } // from: how much showed the day before

/** How far along a building is, 0 to 1 (exact). */
export function progress(w: Pick<Works, 'need' | 'done'>): Q {
  const q = Q.fromJSON(w.done).div(Q.int(w.need));
  return q.gt(Q.int(1)) ? Q.int(1) : q;
}

/** Whole percent done, rounded down: 57 for 4 of 7. */
export function percentDone(w: Pick<Works, 'need' | 'done'>): number {
  return progress(w).mul(Q.int(100)).floor();
}

/** How much of a rising building shows: a sprinkle at the start, 9 tenths just before it opens, all of it once open. Drawing only. [Sean 12/18: a gradual reveal] */
export function shownAt(frac: Q): number {
  if (!frac.lt(Q.int(1))) return 1;
  const f = Q.dec('0.15').add(Q.dec('0.75').mul(frac));
  return Math.min(0.9, f.n / f.d);
}

/** Resource spots (island.ts): what each brings in once it's claimed, and the bonus for a right first try. */
export const SITE_INFO: Record<SiteKind, { name: string; icon: string; makes: 'wood' | 'stone'; perDay: number; bonus: number }> = {
  sawmill: { name: 'Sawmill', icon: '🪚', makes: 'wood', perDay: 2, bonus: 4 },
  pit: { name: 'Stone Pit', icon: '⛏️', makes: 'stone', perDay: 1, bonus: 2 },
};

export interface Town {
  name: string; x: number; y: number; founded: number; citizens: number; built: BuildingId[]; jobs: Partial<Record<Job, number>>;
  /** The people's first unit, ready to hire here (its dwelling's growth: more every Harvest Day). */
  recruits: number;
  /** The troops kept in town [Sean 12/19]: 7 slots, as in Heroes of Might & Magic. Hired troops start here. */
  garrison: Slots;
  /** Town enchantments on this town (spells.ts), working while the realm's magic is awake. */
  enchants?: SpellId[];
}

/**
 * The realm's magic (M1p) [Sean 12/18: Master of Magic's research, a Lore Tree, charged casting].
 * `split`: the power bar cut into `n` equal pieces, so many each for Mana, Lore and Casting.
 * `lore`: Lore gathered toward the spell being researched (kept if the choice changes).
 * `charging`: the one spell charging now (like a building), fed by Casting each day.
 * `asleep`: the mana couldn't cover today's upkeep, so enchantments and summons rest until it can.
 */
export interface MagicState {
  split: { n: number; mana: number; lore: number; cast: number };
  mana: number; lore: number;
  research: SpellId | null; known: SpellId[]; fresh: SpellId[]; // fresh: learned, its reveal not seen yet
  charging: { spell: SpellId; town: number; need: number; done: number; was: number; quick: boolean } | null;
  globals: SpellId[]; asleep: boolean; cutscene: SpellId | null; // cutscene: a global just cast, waiting to play
}
export const newMagic = (): MagicState => ({ split: { n: 3, mana: 1, lore: 1, cast: 1 }, mana: 0, lore: 0, research: null, known: [], fresh: [], charging: null, globals: [], asleep: false, cutscene: null });

export interface Realm {
  /** 2: the big continent (M1m). Missing: Milestone 1's 20 × 12 island, moved over when the realm opens. */
  world?: 2;
  seed: number;
  day: number;
  seedling: Hex | null; // until the first town is planted
  /** Seedlings grown by towns (M1o), each walking on its own moves until it plants a new town. */
  seedlings?: Sprout[];
  hero: Hex | null; // the ruler, on the map once a town exists (Sean 12/18: a hero unit, as in Heroes of Might & Magic)
  movesLeft: number; // for whichever of them is on the map
  explored: string;
  towns: Town[];
  works: Works[];
  opened: Opened[];
  lastBuilt: number; // the day a building was last started (before M1i: one a day)
  claimed: number[]; // hex indexes of the resource spots this realm holds
  traded: { day: number; kinds: TradeKind[] }; // Hank's market: what was traded today (each trade once a day)
  gold: string; // exact, as Q JSON
  food: string; // exact, as Q JSON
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
  /** Step rewards (rewards.ts): gifts collected per skill, keepsakes collected, the title worn, and visits to Look What I Can Do. */
  gifts: Partial<Record<SkillId, number>>;
  keepsakes: SkillId[];
  title: SkillId | null;
  visits: number;
  /** The ruler's army in 7 slots (the formation) [Sean 12/19], magic items the ruler carries, and the map's wanderers and lairs (army.ts, battle.ts). */
  army: Slots;
  items?: UnitId[];
  monsters: Monster[];
  report: 'waiting' | 'done' | 'later'; // the morning report, before M1n's events replaced it [Sean 12/18]: now always 'done'
  /** Today's event (events.ts), if one came this morning: waiting to be faced, put off till later, or done. */
  event?: DayEvent | null;
  /** When events last came: the last ordinary event's day, the day the next special is due, and the specials already seen (no repeats). */
  eventLog?: EventLog;
  /** Tonight's work, as a share of a full day's (an event like the sniffles), as Q JSON. Used once, at End Day. */
  workShare?: string;
  /** Math moves on each game day (index = day − 1), for the teacher view's practice dose (a data gate, 12/18). */
  dayMoves?: number[];
  /** Magic (M1p): power split, mana, Lore, the spellbook, the charge and global enchantments. */
  magic?: MagicState;
  /** Old Man Chekhovsky's reading questions (RL.5.1): [right first try, right second try, right after help, missed]. */
  reading?: number[];
  harvest: 'none' | 'waiting' | 'done'; // today's Harvest Day taxes
  news: string[]; // what happened at the last day's end, for the morning screen
}

/** A Seedling a town grew: where it stands, its moves left today, and the town it came from. */
export interface Sprout { x: number; y: number; moves: number; from: number }

export interface DayEvent { id: string; state: 'waiting' | 'later' | 'done' }
export interface EventLog { last: number; special: number; seen: string[] }

export interface TeacherSettings { open: string[]; closed: string[]; calculator: boolean; autoRead: boolean }
export const NO_TEACHER_SETTINGS: TeacherSettings = { open: [], closed: [], calculator: false, autoRead: false };

export const HARVEST_EVERY = 7;
export const isHarvestDay = (day: number) => day % HARVEST_EVERY === 0;
export const daysToHarvest = (day: number) => (HARVEST_EVERY - (day % HARVEST_EVERY)) % HARVEST_EVERY;

const has = (t: TalentId[], id: TalentId) => t.includes(id);
/** A day's moves and how far the walker sees, on the big map (M1m): 8 moves and 3 hexes; Wayfinder adds 2 moves and 1 hex. */
export const BASE_MOVES = 8, BASE_SIGHT = 3;
export const movesPerDay = (r: RulerChoice) => BASE_MOVES + (has(r.talents, 'wayfinder') ? 2 : 0);
export const sight = (r: RulerChoice) => BASE_SIGHT + (has(r.talents, 'wayfinder') ? 1 : 0);

const islands = new Map<number, Island>();
/** The map for a seed, built once (30 to 100 ms on the big map). */
function mapFor(seed: number): Island {
  if (!islands.has(seed)) { const isl = makeIsland(seed); islands.set(seed, isl); islands.set(isl.seed, isl); }
  return islands.get(seed)!;
}
export const islandOf = (realm: Realm): Island => mapFor(realm.seed);

/** A map's monsters as they start, placed once per map; each realm gets its own copy. */
const starting = new Map<number, Monster[]>();
function startingMonsters(isl: Island): Monster[] {
  if (!starting.has(isl.seed)) starting.set(isl.seed, placeMonsters(isl, sitesOf(isl)));
  return starting.get(isl.seed)!.map((m) => ({ ...m }));
}

export function goldOf(realm: Realm): Q {
  return Q.fromJSON(realm.gold);
}

/** The treasury as coins: gold, silver (tenths) and copper (hundredths). */
export function coins(q: Q): { gold: number; silver: number; copper: number } {
  const [w, f = ''] = q.toDecimal(2).replace(/,/g, '').split('.');
  return { gold: Number(w), silver: Number(f[0] ?? 0), copper: Number(f[1] ?? 0) };
}

/** The first special event comes between day 10 and day 16, from the seed. */
export const firstSpecialDay = (seed: number) => 10 + (((seed >>> 3) ^ 0x2c1b) % 7);

export function newRealm(ruler: RulerChoice, createdAt: number): Realm {
  const isl = mapFor((createdAt % 2147483647) >>> 0);
  return {
    world: 2, seed: isl.seed, day: 1, seedling: isl.start, hero: null, movesLeft: movesPerDay(ruler),
    explored: packBits(seen([isl.start], sight(ruler))),
    towns: [], works: [], opened: [], lastBuilt: 0, claimed: [], traded: { day: 0, kinds: [] }, tally: {}, steps: {}, teacher: NO_TEACHER_SETTINGS, gifts: {}, keepsakes: [], title: null, visits: 0, army: emptySlots(), items: [], monsters: startingMonsters(isl), gold: Q.int(6).toJSON(), food: Q.int(5).toJSON(), wood: 3, stone: 0, skills: {},
    report: 'done', harvest: 'none', news: [], // day 1 starts on the map; events start on day 2 (events.ts)
    event: null, eventLog: { last: 1, special: firstSpecialDay(isl.seed), seen: [] }, dayMoves: [], reading: [0, 0, 0, 0], seedlings: [], magic: newMagic(),
  };
}

/* ---------------------------------------------------------------- the map */

const townAt = (realm: Realm, h: Hex) => realm.towns.find((t) => t.x === h.x && t.y === h.y);

/** A save's works, in any version: before M1i a building opened on a set day (`ready`). */
type OldWorks = Works & { ready?: number };

/**
 * Realms from Milestone 1's 20 × 12 island move to the big continent [Sean 12/18: "Move to a big
 * map"]. The towns (with their buildings, citizens and works), the treasury and the army come along:
 * each town goes to a good spot near the new start (next to forest if it has a lumber camp, hills if
 * it has a quarry, at least 5 hexes apart), each claimed sawmill or stone pit becomes the nearest one
 * of its kind, and the fog comes back. The monsters start fresh, away from the towns. The ruler
 * tells the student when the realm opens (city.ts, MOVED_NOTE).
 */
function moveToBigMap(r: Realm, ruler?: RulerChoice): Realm {
  const old = oldIsland.makeIsland(r.seed), oldSites = oldIsland.sitesOf(old);
  const isl = mapFor(r.seed), all = sitesOf(isl);
  // Spots near the start, closest first (the same order every time).
  const near: Hex[] = [];
  for (let y = isl.start.y - 30; y <= isl.start.y + 30; y++) for (let x = isl.start.x - 31; x <= isl.start.x + 31; x++) {
    const h = { x, y };
    if (inside(h) && distance(h, isl.start) <= 30 && canSettle(isl, h)) near.push(h);
  }
  near.sort((a, b) => distance(a, isl.start) - distance(b, isl.start) || idx(a) - idx(b));
  const placed: Hex[] = [];
  const towns = r.towns.map((t, k) => {
    const has = (id: BuildingId) => t.built.includes(id) || (r.works ?? []).some((w) => w.town === k && w.id === id);
    const ok = (h: Hex, picky: boolean) => !all.some((s) => s.x === h.x && s.y === h.y) && placed.every((p) => distance(p, h) >= TOWN_SPACING)
      && (!picky || ((!has('lumber') || neighbors(h).some((n) => terrainAt(isl, n) === 'forest')) && (!has('quarry') || neighbors(h).some((n) => terrainAt(isl, n) === 'hills'))));
    const h = near.find((x) => ok(x, true)) ?? near.find((x) => ok(x, false)) ?? isl.start;
    placed.push(h);
    return { ...t, x: h.x, y: h.y };
  });
  // Claimed spots: the same kinds, nearest to home.
  const home = towns[0] ?? isl.start, claimed: number[] = [];
  for (const i of r.claimed ?? []) {
    const was = oldSites.find((s) => oldIsland.idx(s) === i);
    if (!was) continue;
    const next = all.filter((s) => s.kind === was.kind && !claimed.includes(idx(s))).sort((a, b) => distance(a, home) - distance(b, home))[0];
    if (next) claimed.push(idx(next));
  }
  const hero = towns.length ? { x: towns[0].x, y: towns[0].y } : null, seedling = r.seedling ? isl.start : null;
  const eyes = ruler ? sight(ruler) : BASE_SIGHT;
  const explored = seen(towns, eyes + 1);
  for (const i of seen([hero ?? seedling ?? isl.start], eyes)) explored.add(i);
  for (const i of claimed) for (const j of seen([{ x: i % COLS, y: Math.floor(i / COLS) }], 1)) explored.add(j);
  const busy = [...towns, ...(hero ? [hero] : []), ...(seedling ? [seedling] : [])];
  const monsters = startingMonsters(isl).filter((m) => busy.every((b) => distance(b, m) >= 3));
  return { ...r, world: 2, seed: isl.seed, towns, hero, seedling, claimed, explored: packBits(explored), monsters, movesLeft: ruler ? movesPerDay(ruler) : BASE_MOVES };
}

/**
 * Saves from before the newer fields get them. Before M1i: food was a whole number, buildings took
 * set days, and a farm brought in 3 food a day. Old works keep their share of the way done, and a
 * town with a farm starts with enough farmers to feed itself, so nobody opens a save to an empty larder.
 * Before M1m: the realm moves to the big continent (moveToBigMap). `ruler`, when known, sets the day's moves after the move.
 */
export function upgradeRealm(r0: Realm, ruler?: RulerChoice): Realm {
  const r = r0.world === 2 ? r0 : moveToBigMap(r0, ruler);
  const t = r.towns[0], news = [...(r.news ?? [])];
  const before = typeof (r.food as unknown) === 'number';
  const towns = r.towns.map((x) => {
    if (x.jobs) return x;
    const farmers = x.built.includes('farm') ? Math.max(0, Math.ceil((x.citizens - 2) / 3)) : 0;
    return { ...x, jobs: farmers ? { farmer: Math.min(farmers, x.citizens) } : {} };
  }).map((x) => (x.recruits === undefined ? { ...x, recruits: STARTING_RECRUITS } : x))
    .map((x) => (Array.isArray(x.garrison) ? x : { ...x, garrison: emptySlots() }));
  // Before M1q: the army was counts of each unit. Now it stands in 7 slots [Sean 12/19]; Bee Guards
  // and Thorn Knights became Drone Fighters and Squirrel Shooters; the Starsteel Blade is carried.
  let army = r.army as unknown, items = r.items ?? [];
  if (!Array.isArray(army)) {
    const old = (army ?? {}) as Record<string, number>, o = slotsFrom(old);
    army = o.slots;
    items = [...items, ...o.items];
    for (const [u, n] of Object.entries(o.extra) as [UnitId, number][]) { const g = towns[0] && addTo(towns[0].garrison, u, n); if (g) towns[0] = { ...towns[0], garrison: g }; }
    if (towns.length) {
      const renamed = Object.keys(old).filter((k) => OLD_UNITS[k] && old[k] > 0).map((k) => `Your ${k === 'bee-guard' ? 'Bee Guards' : 'Thorn Knights'} are ${UNITS[OLD_UNITS[k]].plural} now.`);
      news.push(['🛡️ New: troops stand in stacks, like an army’s formation. Each town has a garrison: hire troops on its 🛡️ Troops screen, and walk the ruler into town to take them along.', ...renamed].join(' '));
    }
  }
  // Saves from before M1k get the map's monsters, kept off the ruler, the Seedling and the towns.
  const taken = (m: Monster) => [r.hero, r.seedling, ...r.towns].some((h) => h && distance(h, m) < 2);
  const monsters = r.monsters ?? startingMonsters(islandOf(r)).filter((m) => !taken(m));
  if (before && towns.some((x) => x.jobs.farmer)) news.push('New: citizens can work as farmers. Tap a citizen in town to change their job.');
  const works = (r.works ?? []).map((w0) => {
    const w = w0 as OldWorks;
    if (typeof w.done === 'string') return w;
    const ready = w.ready ?? r.day + 1, start = w.start ?? Math.max(1, ready - OLD_BUILD_DAYS[w.id]);
    const span = Math.max(1, ready - start), gone = Math.min(span, Math.max(0, r.day - start));
    const done = Q.int(BUILD_WORK[w.id]).mul(Q.of(gone, span)).toJSON();
    return { id: w.id, town: w.town, start, need: BUILD_WORK[w.id], done, was: done, quick: !!w.quick };
  });
  return {
    ...r, hero: r.hero !== undefined ? r.hero : t ? { x: t.x, y: t.y } : null, towns, works, news, monsters, army: army as Slots, items,
    food: before ? Q.int(r.food as unknown as number).toJSON() : r.food,
    opened: r.opened ?? [], lastBuilt: r.lastBuilt ?? 0, claimed: r.claimed ?? [], traded: r.traded ?? { day: 0, kinds: [] }, tally: r.tally ?? {}, steps: r.steps ?? {}, teacher: { ...NO_TEACHER_SETTINGS, ...r.teacher },
    gifts: r.gifts ?? {}, keepsakes: r.keepsakes ?? [], title: r.title ?? null, visits: r.visits ?? 0,
    // Before M1n: the morning report instead of events. Events start tomorrow; a report left waiting is set aside.
    report: 'done', event: r.event ?? null, eventLog: r.eventLog ?? { last: r.day, special: Math.max(r.day + 5, firstSpecialDay(r.seed)), seen: [] },
    dayMoves: r.dayMoves ?? [], reading: r.reading ?? [0, 0, 0, 0], seedlings: r.seedlings ?? [], magic: r.magic ?? newMagic(),
  };
}

export const foodOf = (realm: Realm): Q => Q.fromJSON(realm.food);

/** Who walks the map today: the Seedling before the first town, the ruler after. */
export const walker = (realm: Realm): Hex | null => realm.seedling ?? realm.hero;

/** What stops the walker: monster stacks, and towns for the Seedling (the ruler can walk into towns). */
function blockedFor(realm: Realm): (h: Hex) => boolean {
  const stack = (h: Hex) => !!monsterAt(realm.monsters ?? [], h);
  return realm.seedling ? (h) => !!townAt(realm, h) || stack(h) : stack;
}

/** Every hex the walker can reach this day, with the moves it would cost. The Seedling can't enter a town; the ruler can. */
export function walkerMoves(realm: Realm): Map<number, number> {
  const from = walker(realm);
  if (!from) return new Map();
  return reachable(islandOf(realm), from, realm.movesLeft, blockedFor(realm));
}

/** The way the walker goes to a hex it can reach today, hex by hex (for the walk on screen). */
export function walkerPath(realm: Realm, to: Hex): Hex[] {
  const from = walker(realm);
  return from ? pathTo(islandOf(realm), from, to, realm.movesLeft, blockedFor(realm)) : [];
}

/**
 * Monster stacks the ruler can reach today: a stack blocks the way, but the ruler can walk up next
 * to it (`via`) and face it, as long as there are moves left to step onto its hex. Heroes of Might & Magic.
 */
export function monsterMoves(realm: Realm): Map<number, { cost: number; via: Hex }> {
  const out = new Map<number, { cost: number; via: Hex }>();
  if (!realm.hero) return out;
  const isl = islandOf(realm), near = walkerMoves(realm);
  near.set(idx(realm.hero), 0);
  for (const m of realm.monsters) {
    if (m.done) continue;
    const step = MOVE_COST[terrainAt(isl, m)];
    for (const n of neighbors(m)) {
      const c = near.get(idx(n));
      if (c === undefined || c + step > realm.movesLeft) continue;
      const best = out.get(idx(m));
      if (!best || c + step < best.cost) out.set(idx(m), { cost: c + step, via: n });
    }
  }
  return out;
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
/** How far apart towns must be [Sean 12/18: "substantially far from any other town"]: a full day's walk across meadows. */
export const TOWN_SPACING = 8;

/** The town nearest a hex, and how far it is. */
export function nearestTown(realm: Realm, h: Hex): { town: Town; d: number } | null {
  let best: { town: Town; d: number } | null = null;
  for (const t of realm.towns) { const d = distance(t, h); if (!best || d < best.d) best = { town: t, d }; }
  return best;
}

export function foundingProblem(realm: Realm, h: Hex): string | null {
  const isl = islandOf(realm);
  if (!canSettle(isl, h)) return 'A town can\u2019t be planted on water or mountains.';
  const near = nearestTown(realm, h);
  if (near && near.d < TOWN_SPACING) return `That is too close to ${near.town.name}, ${near.d} ${near.d === 1 ? 'hex' : 'hexes'} away. A new town needs to be at least ${TOWN_SPACING} hexes from your other towns.`;
  if (siteAt(realm, h)) return 'A town can\u2019t be planted on a sawmill or a stone pit.';
  return null;
}

/* ---------------------------------------------------------------- Seedlings from towns [Sean 12/18: "A town grows one"] */

/** A town needs this many citizens to grow a Seedling, which takes 2 of them and some food. A new town starts with those 2. */
export const SEEDLING_NEEDS = 6;

/* ---------------------------------------------------------------- town titles [Sean 12/19] */

/**
 * A town's title follows its citizens, up or down [Sean 12/19: "hamlet, then holdfast, then village,
 * then town, then city, then capitol (if it's your starting town) or megalopolis"]. The numbers are
 * Claude's: a town grows about one citizen a Harvest Day, so a title every few weeks; a Holdfast at
 * 6 is when a town can grow a Seedling. The top title is the Capital for the first town.
 */
export const TOWN_TITLES: { min: number; name: string; icon: string }[] = [
  { min: 0, name: 'Hamlet', icon: '🛖' },
  { min: 6, name: 'Holdfast', icon: '🧱' },
  { min: 8, name: 'Village', icon: '🏘️' },
  { min: 11, name: 'Town', icon: '🏰' },
  { min: 15, name: 'City', icon: '🏙️' },
  { min: 20, name: 'Megalopolis', icon: '🌆' },
];
const CAPITAL = { min: 20, name: 'Capital', icon: '👑' };

/** A town's rank from its citizens: 0 (Hamlet) to 5 (Capital or Megalopolis). */
export function townRank(citizens: number): number {
  let k = 0;
  while (k + 1 < TOWN_TITLES.length && citizens >= TOWN_TITLES[k + 1].min) k++;
  return k;
}

/** A town's title now; `next`: the title it grows into, and how many more citizens that takes. */
export function townTitle(realm: Realm, townIndex: number): { name: string; icon: string; next: { name: string; more: number } | null } {
  const t = realm.towns[townIndex], first = townIndex === 0;
  const pick = (k: number) => (k === TOWN_TITLES.length - 1 && first ? CAPITAL : TOWN_TITLES[k]);
  const k = townRank(t.citizens);
  const now = pick(k), up = k + 1 < TOWN_TITLES.length ? pick(k + 1) : null;
  return { name: now.name, icon: now.icon, next: up ? { name: up.name, more: up.min - t.citizens } : null };
}

/** News when towns change title between two moments of the realm: "Clover Hollow grew into a Village!" */
export function titleNews(before: Realm, after: Realm): string[] {
  const out: string[] = [];
  after.towns.forEach((t, i) => {
    if (!before.towns[i]) return;
    const a = townTitle(before, i), b = townTitle(after, i);
    if (a.name === b.name) return;
    out.push(t.citizens > before.towns[i].citizens ? `${b.icon} ${t.name} grew into a ${b.name}!` : `${b.icon} ${t.name} is a ${b.name} again, with ${t.citizens} citizens.`);
  });
  return out;
}
export const SEEDLING_COST = { citizens: 2, food: '6' };

export function seedlingProblem(realm: Realm, townIndex: number): string | null {
  const t = realm.towns[townIndex];
  if (!t) return 'There is no town there.';
  if (t.citizens < SEEDLING_NEEDS) return `${t.name} needs ${SEEDLING_NEEDS} citizens to grow a Seedling. It has ${t.citizens}.`;
  if (foodOf(realm).lt(Q.dec(SEEDLING_COST.food))) return `A Seedling needs ${SEEDLING_COST.food} food from the stores. They have ${foodOf(realm).toDecimal()}.`;
  return null;
}

/** Grow a Seedling: 2 citizens and 6 food. It starts in its town with a full day's moves. Farmers leave first only if there aren't enough workers. */
export function growSeedling(realm: Realm, ruler: RulerChoice, townIndex: number): Realm {
  const problem = seedlingProblem(realm, townIndex);
  if (problem) throw new Error(problem);
  const towns = realm.towns.map((t, i) => {
    if (i !== townIndex) return t;
    const citizens = t.citizens - SEEDLING_COST.citizens, farmer = Math.min(t.jobs?.farmer ?? 0, citizens);
    return { ...t, citizens, jobs: farmer ? { ...t.jobs, farmer } : {} };
  });
  const t = realm.towns[townIndex];
  const sprout: Sprout = { x: t.x, y: t.y, moves: dayMoves(realm, ruler), from: townIndex };
  return { ...realm, towns, food: foodOf(realm).sub(Q.dec(SEEDLING_COST.food)).toJSON(), seedlings: [...(realm.seedlings ?? []), sprout] };
}

/** What stops a Seedling: towns (it can leave its own, but not walk into one) and monster stacks. */
const sproutBlocked = (realm: Realm) => (h: Hex) => !!townAt(realm, h) || !!monsterAt(realm.monsters ?? [], h);

export function sproutMoves(realm: Realm, k: number): Map<number, number> {
  const s = realm.seedlings?.[k];
  return s ? reachable(islandOf(realm), s, s.moves, sproutBlocked(realm)) : new Map();
}

export function sproutPath(realm: Realm, k: number, to: Hex): Hex[] {
  const s = realm.seedlings?.[k];
  return s ? pathTo(islandOf(realm), s, to, s.moves, sproutBlocked(realm)) : [];
}

export function moveSprout(realm: Realm, ruler: RulerChoice, k: number, to: Hex): Realm {
  const cost = sproutMoves(realm, k).get(idx(to));
  if (cost === undefined || cost === 0) throw new Error('That hex is too far for today.');
  const explored = unpackBits(realm.explored);
  for (const i of seen([to], sight(ruler))) explored.add(i);
  const seedlings = realm.seedlings!.map((s, i) => (i === k ? { ...s, x: to.x, y: to.y, moves: s.moves - cost } : s));
  return { ...realm, seedlings, explored: packBits(explored) };
}

/** Plant a Seedling where it stands: a new town of 2 citizens (3 with Beloved), with a Town Hall. */
export function plantSprout(realm: Realm, ruler: RulerChoice, k: number, name: string): Realm {
  const s = realm.seedlings?.[k];
  if (!s) throw new Error('There is no Seedling to plant.');
  const problem = foundingProblem(realm, s);
  if (problem) throw new Error(problem);
  const explored = unpackBits(realm.explored);
  for (const i of seen([s], sight(ruler) + 1)) explored.add(i);
  const town: Town = { name, x: s.x, y: s.y, founded: realm.day, citizens: SEEDLING_COST.citizens + (has(ruler.talents, 'beloved') ? 1 : 0), built: ['hall'], jobs: {}, recruits: STARTING_RECRUITS, garrison: emptySlots() };
  return { ...realm, towns: [...realm.towns, town], seedlings: realm.seedlings!.filter((_, i) => i !== k), explored: packBits(explored) };
}

export function foundTown(realm: Realm, ruler: RulerChoice, name: string): Realm {
  const h = realm.seedling;
  if (!h) throw new Error('There is no Seedling to plant.');
  const problem = foundingProblem(realm, h);
  if (problem) throw new Error(problem);
  const explored = unpackBits(realm.explored);
  for (const i of seen([h], sight(ruler) + 1)) explored.add(i);
  const town: Town = { name, x: h.x, y: h.y, founded: realm.day, citizens: 4 + (has(ruler.talents, 'beloved') ? 1 : 0), built: ['hall'], jobs: {}, recruits: STARTING_RECRUITS, garrison: emptySlots() };
  // The ruler steps out of the new town with a full day's moves.
  return { ...realm, seedling: null, hero: { x: h.x, y: h.y }, movesLeft: movesPerDay(ruler), towns: [...realm.towns, town], explored: packBits(explored) };
}

/* ---------------------------------------------------------------- magic in the economy (spells.ts) */

/** What the realm's magic does today: awake or asleep, and the global enchantments. Town enchantments live on the towns. */
export interface MagicView { awake: boolean; globals: SpellId[] }
export const NO_MAGIC: MagicView = { awake: false, globals: [] };
export const magicView = (realm: Realm): MagicView => (realm.magic ? { awake: !realm.magic.asleep, globals: realm.magic.globals } : NO_MAGIC);
/** A town enchantment working in this town today. */
export const enchanted = (t: Town, id: SpellId, m: MagicView): boolean => m.awake && !!t.enchants?.includes(id);
/** A global enchantment working today. */
export const globalOn = (m: MagicView, id: SpellId): boolean => m.awake && m.globals.includes(id);
/** A day's moves for the ruler and Seedlings: Moonlit Roads adds 2. */
export const dayMoves = (realm: Realm, ruler: RulerChoice): number => movesPerDay(ruler) + (globalOn(magicView(realm), 'moonlit-roads') ? 2 : 0);

/** Each town's Power a day, and the realm's split of it into Mana, Lore and Casting. Whole numbers: 12 a town divides by every piece size. */
export function powerDay(realm: Realm, ruler?: RulerChoice): { power: number; mana: number; lore: number; cast: number } {
  const m = realm.magic ?? newMagic(), power = POWER_PER_TOWN * realm.towns.length, n = m.split.n;
  const sage = ruler && has(ruler.talents, 'sage') && realm.towns.length ? SAGE_LORE : 0;
  return { power, mana: (power * m.split.mana) / n, lore: (power * m.split.lore) / n + sage, cast: (power * m.split.cast) / n };
}

/** The mana a day that enchantments and summons need. */
export function upkeepOf(realm: Realm): number {
  let u = 0;
  for (const t of realm.towns) for (const id of t.enchants ?? []) u += spell(id)?.upkeep ?? 0;
  for (const id of realm.magic?.globals ?? []) u += spell(id)?.upkeep ?? 0;
  for (const [unit, n] of Object.entries(realmTroops(realm)) as [UnitId, number][]) {
    if (!UNITS[unit].summoned) continue;
    const s = SPELL_FOR_UNIT[unit];
    if (s) u += (spell(s)!.upkeep ?? 0) * Math.ceil(n / (spell(s)!.count ?? 1));
  }
  return u;
}
const SPELL_FOR_UNIT: Partial<Record<UnitId, SpellId>> = { pixie: 'pixies', 'spirit-bear': 'spirit-bear', treant: 'treant' };

/* ---------------------------------------------------------------- citizens, food and work */

/** How many citizens of a town have each job; the rest are workers. */
export const jobCount = (t: Town, j: Job): number => t.jobs?.[j] ?? 0;
export const workers = (t: Town): number => t.citizens - (Object.values(t.jobs ?? {}) as number[]).reduce((a, b) => a + b, 0);

/** The work a town does in a day. A hungry town does half. Busy Hands adds 2 (before a hungry town halves it). */
export function townWork(t: Town, hungry = false, m: MagicView = NO_MAGIC): Q {
  let w = WORKER.work.mul(Q.int(workers(t)));
  for (const j of Object.keys(JOBS) as Job[]) w = w.add(JOBS[j].work.mul(Q.int(jobCount(t, j))));
  if (enchanted(t, 'busy-hands', m)) w = w.add(Q.int(2));
  return hungry ? w.div(Q.int(2)) : w;
}

/** The food a town makes and eats in a day. Bountiful Earth and Endless Summer each give every farmer 1 more. */
export function townFood(t: Town, m: MagicView = NO_MAGIC): { makes: Q; eats: Q } {
  let makes = WORKER.food.mul(Q.int(workers(t)));
  for (const j of Object.keys(JOBS) as Job[]) makes = makes.add(JOBS[j].food.mul(Q.int(jobCount(t, j))));
  const extra = (enchanted(t, 'bountiful-earth', m) ? 1 : 0) + (globalOn(m, 'endless-summer') ? 1 : 0);
  makes = makes.add(Q.int(extra * jobCount(t, 'farmer')));
  for (const id of t.built) makes = makes.add(Q.int(building(id).makes.food ?? 0));
  return { makes, eats: EATS.mul(Q.int(t.citizens)) };
}

/** The whole realm's food in a day: what it makes and eats. The difference can go either way. */
export function foodDay(realm: Realm): { makes: Q; eats: Q } {
  let makes = Q.int(0), eats = Q.int(0);
  const m = magicView(realm);
  for (const t of realm.towns) { const f = townFood(t, m); makes = makes.add(f.makes); eats = eats.add(f.eats); }
  return { makes, eats: eats.add(EATS.mul(Q.int(armyEaters(realmTroops(realm))))) }; // every soldier eats 1 food a day [Sean 12/18], in the army or a garrison; summons drink mana instead
}

/** True when tonight's meal will empty the stores: tomorrow the towns are hungry and do half their work. */
export function runsOutTonight(realm: Realm): boolean {
  const f = foodDay(realm);
  return foodOf(realm).add(f.makes).lt(f.eats);
}

/** Why this citizen's job can't change that way, or null if it can. */
export function jobProblem(realm: Realm, townIndex: number, job: Job, change: 1 | -1): string | null {
  const t = realm.towns[townIndex], info = JOBS[job];
  if (!t) return 'There is no town there.';
  if (change > 0 && !t.built.includes(info.needs)) return `Build a ${building(info.needs).name.toLowerCase()} first. Then citizens can work as ${info.plural}.`;
  if (change > 0 && workers(t) < 1) return `Every citizen in ${t.name} is already working at a job.`;
  if (change < 0 && jobCount(t, job) < 1) return `${t.name} has no ${info.plural}.`;
  return null;
}

/** Move one citizen into (or out of) a job. */
export function setJob(realm: Realm, townIndex: number, job: Job, change: 1 | -1): Realm {
  const problem = jobProblem(realm, townIndex, job, change);
  if (problem) throw new Error(problem);
  const towns = realm.towns.map((t, i) => (i === townIndex ? { ...t, jobs: { ...t.jobs, [job]: jobCount(t, job) + change } } : t));
  return { ...realm, towns };
}

/* ---------------------------------------------------------------- building */

export function nextTo(realm: Realm, town: Town, kind: 'forest' | 'hills'): boolean {
  const isl = islandOf(realm);
  return neighbors(town).some((n) => terrainAt(isl, n) === kind);
}

/** A day's head start of the town's work, for a right foundation and for Master Builder [Sean 12/18: builds faster]. */
export function headStart(ruler: RulerChoice, t: Town, quick: boolean, m: MagicView = NO_MAGIC): Q {
  const days = (quick ? 1 : 0) + (has(ruler.talents, 'master-builder') ? 1 : 0);
  return townWork(t, false, m).mul(Q.int(days));
}

/**
 * The morning a building should open at the town's pace today, or null if nobody is working on it.
 * The work of each day's end counts, so a building always takes at least one night.
 */
export function opensOn(realm: Realm, w: Works): number | null {
  const per = townWork(realm.towns[w.town], false, magicView(realm)), left = Q.int(w.need).sub(Q.fromJSON(w.done));
  if (!left.gt(Q.int(0))) return realm.day + 1;
  if (!per.gt(Q.int(0))) return null;
  const q = left.div(per), nights = q.isInt() ? q.floor() : q.floor() + 1;
  return realm.day + Math.max(1, nights);
}

/** Days a building would take in this town, starting today: an estimate for the Builder's Yard. */
export function daysToBuild(ruler: RulerChoice, t: Town, id: BuildingId, quick: boolean, m: MagicView = NO_MAGIC): number | null {
  const per = townWork(t, false, m);
  if (!per.gt(Q.int(0))) return null;
  const left = Q.int(BUILD_WORK[id]).sub(headStart(ruler, t, quick, m));
  if (!left.gt(Q.int(0))) return 1;
  const q = left.div(per);
  return Math.max(1, q.isInt() ? q.floor() : q.floor() + 1);
}

/** Why this can't be started right now, or null if it can. One building at a time in each town [Sean 12/18]. */
export function buildProblem(realm: Realm, town: Town, b: Building): string | null {
  if (town.built.includes(b.id)) return 'Already built.';
  const ti = realm.towns.indexOf(town);
  const going = realm.works.find((w) => ti < 0 || w.town === ti);
  if (going && going.id === b.id) return `Being built: ${percentDone(going)}% done.`;
  if (going) return `The ${building(going.id).name.toLowerCase()} is being built. Each town builds one at a time.`;
  if (b.needs && !nextTo(realm, town, b.needs)) return `Needs ${b.needs} next to the town.`;
  const short: string[] = [];
  if (goldOf(realm).lt(Q.dec(b.cost.gold))) short.push('gold');
  if (realm.wood < b.cost.wood) short.push('wood');
  if (realm.stone < b.cost.stone) short.push('stone');
  return short.length ? `Not enough ${short.join(' or ')} yet.` : null;
}

/** Start a building: pay for it now, and the town's work builds it. `quick`: the foundation was right. */
export function build(realm: Realm, ruler: RulerChoice, townIndex: number, id: BuildingId, quick: boolean): Realm {
  const town = realm.towns[townIndex], b = building(id);
  const problem = buildProblem(realm, town, b);
  if (problem) throw new Error(problem);
  const works: Works = { id, town: townIndex, start: realm.day, need: BUILD_WORK[id], done: headStart(ruler, town, quick, magicView(realm)).toJSON(), was: Q.int(0).toJSON(), quick };
  return {
    ...realm, works: [...realm.works, works], lastBuilt: realm.day,
    gold: goldOf(realm).sub(Q.dec(b.cost.gold)).toJSON(), wood: realm.wood - b.cost.wood, stone: realm.stone - b.cost.stone,
  };
}

/* ---------------------------------------------------------------- recruits */

/** The unit every town of a people can hire [Sean 12/19]: Drone Fighters for the Hive, Squirrel Shooters for the Bramble. */
export const recruitUnit = (ruler: RulerChoice): UnitId => (ruler.people === 'hive' ? 'drone' : 'squirrel');

/** Every stack in the realm: the ruler's army, then each town's garrison. */
export const allSlots = (r: Realm): Slots[] => [r.army, ...r.towns.map((t) => t.garrison)];
/** How many of each unit the realm has, in the army and every garrison (for food and upkeep). */
export const realmTroops = (r: Realm): Army => countsOf(...allSlots(r));
/** The town the ruler stands in, or -1 when the ruler is out on the map [Sean 12/19: the ruler goes to a town to move troops]. */
export const rulerTown = (r: Realm): number => (r.hero ? r.towns.findIndex((t) => t.x === r.hero!.x && t.y === r.hero!.y) : -1);

/** Where hired troops go: the town's garrison, or the ruler's army when the garrison is full and the ruler is there. */
export function hireInto(realm: Realm, ruler: RulerChoice, townIndex: number): Place | null {
  const t = realm.towns[townIndex], id = recruitUnit(ruler);
  if (!t) return null;
  if (slotFor(t.garrison, id) >= 0) return 'garrison';
  return rulerTown(realm) === townIndex && slotFor(realm.army, id) >= 0 ? 'army' : null;
}

export function hireProblem(realm: Realm, ruler: RulerChoice, townIndex: number, n: number): string | null {
  const t = realm.towns[townIndex], u = UNITS[recruitUnit(ruler)];
  if (!t) return 'There is no town there.';
  if (!Number.isInteger(n) || n < 1 || t.recruits < n) return `The ${u.home} in ${t.name} has ${t.recruits} ${t.recruits === 1 ? u.name : u.plural} ready. More are ready every Harvest Day.`;
  if (goldOf(realm).lt(Q.dec(u.cost!).mul(Q.int(n)))) return `Not enough gold: each ${u.name} costs ${u.cost} gold.`;
  if (!hireInto(realm, ruler, townIndex)) return `${t.name}’s garrison has no room for ${u.plural}: all ${SLOTS} slots hold other troops. Move a stack to the ruler’s army, or send one home.`;
  return null;
}

/** Hire troops into the town's garrison (HoMM). Each one eats 1 food a day from then on. */
export function hire(realm: Realm, ruler: RulerChoice, townIndex: number, n: number): Realm {
  const problem = hireProblem(realm, ruler, townIndex, n);
  if (problem) throw new Error(problem);
  const id = recruitUnit(ruler), u = UNITS[id], into = hireInto(realm, ruler, townIndex)!;
  const gold = goldOf(realm).sub(Q.dec(u.cost!).mul(Q.int(n))).toJSON();
  const towns = realm.towns.map((t, i) => (i === townIndex ? { ...t, recruits: t.recruits - n, garrison: into === 'garrison' ? addTo(t.garrison, id, n)! : t.garrison } : t));
  return { ...realm, towns, army: into === 'army' ? addTo(realm.army, id, n)! : realm.army, gold };
}

/**
 * A unit that comes to the realm (the Dragonling from its egg): into the ruler's army, or, with no
 * room there, the garrison of the town the ruler is in, else the nearest town with room. `where`
 * says which ('' for the army); null when no slot anywhere could take it.
 */
export function welcome(r: Realm, unit: UnitId, n: number): { realm: Realm; where: string | null } {
  const a = addTo(r.army, unit, n);
  if (a) return { realm: { ...r, army: a }, where: '' };
  const from = r.hero ?? r.towns[0];
  const order = r.towns.map((t, i) => ({ t, i })).sort((p, q) => (from ? distance(p.t, from) - distance(q.t, from) : 0));
  for (const { t, i } of order) {
    const g = addTo(t.garrison, unit, n);
    if (g) return { realm: { ...r, towns: r.towns.map((x, k) => (k === i ? { ...x, garrison: g } : x)) }, where: t.name };
  }
  return { realm: r, where: null };
}

/* ---------------------------------------------------------------- moving troops [Sean 12/19] */

/** The ruler's army, or a town's garrison. */
export type Place = 'army' | 'garrison';
export interface SlotRef { place: Place; slot: number }
export const slotsAt = (r: Realm, townIndex: number, place: Place): Slots => (place === 'army' ? r.army : r.towns[townIndex]?.garrison ?? emptySlots());
function withSlots(r: Realm, townIndex: number, place: Place, s: Slots): Realm {
  return place === 'army' ? { ...r, army: s } : { ...r, towns: r.towns.map((t, i) => (i === townIndex ? { ...t, garrison: s } : t)) };
}

/**
 * Moving n troops from one slot to another: into an empty slot, onto a stack of the same unit, or
 * swapping two whole stacks. Between the army and a garrison only while the ruler stands in that town.
 */
export function moveProblem(r: Realm, townIndex: number, from: SlotRef, to: SlotRef, n: number): string | null {
  const t = r.towns[townIndex];
  if ((from.place === 'garrison' || to.place === 'garrison') && !t) return 'There is no town there.';
  if (from.place !== to.place && rulerTown(r) !== townIndex) return `The ruler has to be in ${t.name} to move troops between the army and the garrison. Walk the ruler into town on the map.`;
  if (![from.slot, to.slot].every((k) => Number.isInteger(k) && k >= 0 && k < SLOTS)) return 'There is no slot there.';
  if (from.place === to.place && from.slot === to.slot) return 'Pick a different slot to move them to.';
  const a = slotsAt(r, townIndex, from.place)[from.slot], b = slotsAt(r, townIndex, to.place)[to.slot];
  if (!a) return 'That slot is empty.';
  if (!Number.isInteger(n) || n < 1 || n > a.count) return `That stack has ${stackWords(a)}.`;
  if (b && b.unit !== a.unit && n < a.count) return `That slot holds ${stackWords(b)}. Move the whole stack of ${UNITS[a.unit].plural} to swap them, or pick an empty slot.`;
  return null;
}

export function moveTroops(r: Realm, townIndex: number, from: SlotRef, to: SlotRef, n: number): Realm {
  const problem = moveProblem(r, townIndex, from, to, n);
  if (problem) throw new Error(problem);
  const a = slotsAt(r, townIndex, from.place)[from.slot]!, b = slotsAt(r, townIndex, to.place)[to.slot];
  let put: Stack | null, left: Stack | null;
  if (b && b.unit !== a.unit) { put = a; left = b; } // swap whole stacks
  else { put = { unit: a.unit, count: (b?.count ?? 0) + n }; left = a.count - n ? { unit: a.unit, count: a.count - n } : null; }
  let src = [...slotsAt(r, townIndex, from.place)];
  src[from.slot] = left;
  let next = withSlots(r, townIndex, from.place, src);
  const dst = [...slotsAt(next, townIndex, to.place)];
  dst[to.slot] = put;
  next = withSlots(next, townIndex, to.place, dst);
  return next;
}

/* ---------------------------------------------------------------- sending soldiers home */

/**
 * Sending soldiers home [Sean 12/18: too many troops could lock a realm out of food for Seedlings and
 * growth]. Hired soldiers give back half of what they cost, kept to copper, and go back to the
 * nearest town's recruits (up to 9), so they can be hired again. Wanderers who joined, and event
 * units, go back to the wild for good. Magic items stay with the army; summons end with their spell.
 */
export const canSendHome = (id: UnitId): boolean => !UNITS[id].item && !UNITS[id].summoned;

/** What sending n home gives back: half of what they cost, kept to copper (0 for units nobody paid for). */
export function sendHomeRefund(id: UnitId, n: number): { paid: Q; refund: Q } {
  const cost = UNITS[id].cost;
  if (!cost) return { paid: Q.int(0), refund: Q.int(0) };
  const paid = Q.dec(cost).mul(Q.int(n));
  return { paid, refund: truncTo(paid.mul(Q.of(1, 2)), 2) };
}

export function sendHomeProblem(realm: Realm, townIndex: number, at: SlotRef, n: number): string | null {
  const x = slotsAt(realm, townIndex, at.place)[at.slot];
  if (!x) return 'That slot is empty.';
  const u = UNITS[x.unit];
  if (!canSendHome(x.unit)) return u.item ? `The ${u.name} isn’t a soldier: it stays with your army.` : `${u.plural} go home when their spell ends, in the spellbook.`;
  if (!Number.isInteger(n) || n < 1 || n > x.count) return `That stack has ${stackWords(x)}.`;
  return null;
}

/**
 * Send n troops of a stack home. Hired ones go back to the recruits of the garrison's town (or, from
 * the army, the town the ruler is in, else the nearest), up to 9; `town` is null if that was full.
 */
export function sendHome(realm: Realm, townIndex: number, at: SlotRef, n: number): { realm: Realm; refund: Q; paid: Q; town: string | null } {
  const problem = sendHomeProblem(realm, townIndex, at, n);
  if (problem) throw new Error(problem);
  const x = slotsAt(realm, townIndex, at.place)[at.slot]!, id = x.unit;
  const { paid, refund } = sendHomeRefund(id, n);
  const left = [...slotsAt(realm, townIndex, at.place)];
  left[at.slot] = x.count - n ? { unit: id, count: x.count - n } : null;
  const next = withSlots(realm, townIndex, at.place, left);
  let towns = next.towns, town: string | null = null;
  const inTown = at.place === 'garrison' ? townIndex : rulerTown(realm);
  const home = !UNITS[id].cost || !realm.towns.length ? null
    : inTown >= 0 ? realm.towns[inTown] : (realm.hero ? nearestTown(realm, realm.hero)?.town : null) ?? realm.towns[0];
  const hi = home ? realm.towns.indexOf(home) : -1;
  if (hi >= 0 && towns[hi].recruits < MAX_RECRUITS) {
    town = towns[hi].name;
    towns = towns.map((t, i) => (i === hi ? { ...t, recruits: Math.min(MAX_RECRUITS, t.recruits + n) } : t));
  }
  return { realm: { ...next, towns, gold: goldOf(realm).add(refund).toJSON() }, refund, paid, town };
}

/* ---------------------------------------------------------------- magic at night */

/**
 * The night's magic [Sean 12/18]: Power becomes Mana, Lore and Casting by the split. Mana pays the
 * upkeep; when it can't, enchantments and summons fall asleep until it can (nothing is lost). Lore
 * grows the spell being researched; a learned spell waits in `fresh` for its reveal. Casting fills
 * the charge; a charged spell takes effect: a town enchantment, summoned units, or a global
 * enchantment (with its cutscene waiting in `cutscene`). With nothing charging, Casting goes unused.
 */
export function magicNight(realm: Realm, ruler: RulerChoice): { magic: MagicState; towns: Town[]; army: Slots; news: string[] } {
  const m0 = realm.magic ?? newMagic(), news: string[] = [];
  let towns = realm.towns, army = realm.army;
  if (!realm.towns.length) return { magic: m0, towns, army, news };
  const p = powerDay(realm, ruler);
  const m: MagicState = { ...m0, known: [...m0.known], fresh: [...m0.fresh], globals: [...m0.globals] };
  m.mana += p.mana;
  const up = upkeepOf(realm);
  if (up > 0) {
    if (m.mana >= up) {
      m.mana -= up;
      if (m0.asleep) news.push(`🔮 Your magic woke up: the mana covers its ${up} a day again.`);
      m.asleep = false;
    } else {
      if (!m0.asleep) news.push(`🔮 Your magic fell asleep: it needs ${up} mana a day, and the stores had ${m.mana}. It wakes when the mana can cover it.`);
      m.asleep = true;
    }
  } else m.asleep = false;
  // Lore grows the spell being researched; with nothing chosen it's kept for the next one.
  m.lore += p.lore;
  const r = m.research ? spell(m.research) : undefined;
  if (r && m.lore >= r.lore) {
    m.lore -= r.lore;
    m.known.push(r.id);
    m.fresh.push(r.id);
    m.research = null;
    news.push(`🌳 The Lore Tree bloomed! ${r.name} is waiting in your spellbook.`);
  }
  // Casting fills the charge.
  const c = m.charging;
  if (c) {
    const done = c.done + p.cast;
    if (done < c.need) m.charging = { ...c, was: c.done, done };
    else {
      const s = spell(c.spell)!;
      m.charging = null;
      if (s.kind === 'town') {
        towns = towns.map((t, i) => (i === c.town && !t.enchants?.includes(s.id) ? { ...t, enchants: [...(t.enchants ?? []), s.id] } : t));
        news.push(`${s.icon} ${s.name} is cast on ${towns[c.town]?.name}.`);
      } else if (s.kind === 'summon' && s.unit) {
        // Into the army; with no room there, into the casting town's garrison; with no room anywhere, they wait.
        const n = s.count ?? 1, who = n === 1 ? `a ${UNITS[s.unit].name}` : `${n} ${UNITS[s.unit].plural}`, t = towns[c.town];
        const inArmy = addTo(army, s.unit, n), inTown = !inArmy && t ? addTo(t.garrison, s.unit, n) : null;
        if (inArmy) { army = inArmy; news.push(`${s.icon} ${s.name}: ${who} joined your army.`); }
        else if (inTown) { towns = towns.map((x, i) => (i === c.town ? { ...x, garrison: inTown } : x)); news.push(`${s.icon} ${s.name}: ${who} came to ${t.name}’s garrison, since your army had no room.`); }
        else { m.charging = { ...c, was: c.done, done: c.need }; news.push(`${s.icon} ${s.name} is ready, but your army and ${t?.name ?? 'the town'}’s garrison have no room. Free a slot, and ${who} will come tonight.`); }
      } else if (s.kind === 'global' && !m.globals.includes(s.id)) {
        m.globals.push(s.id);
        m.cutscene = s.id;
        news.push(`${s.icon} ${s.name} spreads across the whole world!`);
      }
    }
  }
  return { magic: m, towns, army, news };
}

/* ---------------------------------------------------------------- the day */

export interface DayEnd { realm: Realm; news: string[] }

/**
 * End the day: the towns eat, every building and spot brings in its goods, the towns' work goes
 * into their buildings, the ruler rests, and the next day begins. If the stores can't cover the
 * meal, they empty and the towns were hungry: they did half their work today. Nobody leaves [Sean 12/18].
 */
/**
 * What the realm brings in each day besides food, exactly: from buildings and spells (`built`), and
 * in all with the claimed spots. End Day adds this, and the top bar shows it as ▲ [Sean 12/19].
 */
export function goodsDay(realm: Realm): { gold: Q; wood: number; stone: number; built: { gold: Q; wood: number; stone: number } } {
  let wood = 0, stone = 0, gold = Q.int(0);
  const mv = magicView(realm);
  for (const t of realm.towns) {
    for (const id of t.built) {
      const m = building(id).makes;
      wood += m.wood ?? 0; stone += m.stone ?? 0;
      if (m.gold) gold = gold.add(Q.dec(m.gold));
    }
    if (enchanted(t, 'golden-pollen', mv)) gold = gold.add(Q.dec('0.5'));
    if (enchanted(t, 'stonesong', mv)) { wood += 1; stone += 1; }
  }
  const built = { gold, wood, stone };
  for (const s of sites(realm).filter((x) => isClaimed(realm, x))) {
    const info = SITE_INFO[s.kind];
    if (info.makes === 'wood') wood += info.perDay; else stone += info.perDay;
  }
  return { gold, wood, stone, built };
}

/** The mana a day: what the power split makes, and what enchantments and summons use. */
export const manaDay = (realm: Realm, ruler: RulerChoice): { makes: number; uses: number } => ({ makes: powerDay(realm, ruler).mana, uses: upkeepOf(realm) });

export function endDay(realm: Realm, ruler: RulerChoice): DayEnd {
  const g = goodsDay(realm), { wood, stone, gold } = g;
  const mv = magicView(realm);
  const news: string[] = [];
  const share = realm.workShare ? Q.fromJSON(realm.workShare) : Q.int(1); // an event can slow tonight's work
  const meal = foodDay(realm), after = foodOf(realm).add(meal.makes);
  const hungry = after.lt(meal.eats);
  const food = hungry ? Q.int(0) : after.sub(meal.eats);
  if (realm.towns.length) news.push(`Your ${realm.towns.length === 1 ? 'town' : 'towns'} made ${meal.makes.toDecimal()} food and ate ${meal.eats.toDecimal()}.`);
  if (hungry) news.push('The food ran out, so hungry towns did half their work.');
  const b = g.built, parts = [b.wood && `${b.wood} wood`, b.stone && `${b.stone} stone`, b.gold.gt(Q.int(0)) && `${b.gold.toDecimal()} gold`].filter(Boolean);
  if (parts.length) news.push(`Your buildings${realm.towns.some((t) => t.enchants?.length) && mv.awake ? ' and spells' : ''} brought in ${parts.join(', ')}.`);
  for (const s of sites(realm).filter((x) => isClaimed(realm, x))) {
    const info = SITE_INFO[s.kind];
    news.push(`Your ${info.name.toLowerCase()} brought in ${info.perDay} ${info.makes}.`);
  }
  const day = realm.day + 1;
  // The towns' work goes into their buildings; a building with all its work done opens this morning.
  const towns = realm.towns.map((t) => ({ ...t, built: [...t.built] }));
  const opened: Opened[] = [...realm.opened];
  const works: Works[] = [];
  for (const w of realm.works) {
    const was = Q.fromJSON(w.done), done = was.add(townWork(realm.towns[w.town], hungry, mv).mul(share));
    if (done.lt(Q.int(w.need))) { works.push({ ...w, was: w.done, done: done.toJSON() }); continue; }
    towns[w.town].built.push(w.id);
    opened.push({ id: w.id, town: w.town, from: shownAt(progress(w)) });
    news.push(`The ${building(w.id).name.toLowerCase()} in ${towns[w.town].name} is finished.`);
  }
  const isl = islandOf(realm), siteHexes = sites(realm);
  const sprouts = realm.seedlings ?? [];
  const ward = globalOn(mv, 'aurora-ward'); // wanderers never step next to your towns or Seedlings
  const near = (h: Hex, p: Hex) => ward ? distance(h, p) <= 1 : h.x === p.x && h.y === p.y;
  const monsters = moveWanderers(isl, realm.monsters, day, (h) => realm.towns.some((t) => near(h, t)) || (!!realm.hero && realm.hero.x === h.x && realm.hero.y === h.y) || siteHexes.some((x) => x.x === h.x && x.y === h.y) || sprouts.some((s) => near(h, s)));
  // Magic: power becomes mana, Lore and Casting; upkeep; research; the charge.
  const night = magicNight({ ...realm, towns }, ruler);
  news.push(...night.news);
  const moves = dayMoves({ ...realm, magic: night.magic }, ruler);
  const next: Realm = {
    ...realm, day, towns: night.towns, works, opened, monsters, food: food.toJSON(), wood: realm.wood + wood, stone: realm.stone + stone,
    gold: goldOf(realm).add(gold).toJSON(), movesLeft: walker(realm) ? moves : 0, workShare: undefined,
    seedlings: sprouts.map((s) => ({ ...s, moves })), magic: night.magic, army: night.army,
    report: 'done', harvest: isHarvestDay(day) && realm.towns.length ? 'waiting' : 'none', news,
  };
  if (!hungry && runsOutTonight(next)) news.push('Food runs low: tonight’s meal will empty the stores.');
  if (next.harvest === 'waiting') news.push('Today is Harvest Day. Taxes are ready to collect.');
  return { realm: { ...next, news }, news };
}

/** Harvest Day, after the taxes: talents pay out, and well-fed towns grow. */
export function harvest(realm: Realm, ruler: RulerChoice, taxes: Q): DayEnd {
  const news = [`The tax collectors brought in ${taxes.toDecimal()} gold.`];
  let gold = goldOf(realm).add(taxes), food = foodOf(realm);
  if (has(ruler.talents, 'green-thumb')) { food = food.add(Q.int(3)); news.push('Green Thumb: your farms brought in 3 extra food.'); }
  if (has(ruler.talents, 'coin-keeper')) { gold = gold.add(Q.dec('0.5')); news.push('Coin Keeper: your treasury earned 0.5 extra gold.'); }
  const towns = realm.towns.map((t) => ({ ...t, recruits: Math.min(MAX_RECRUITS, t.recruits + RECRUITS_PER_HARVEST) }));
  if (towns.length) news.push(`New recruits sprouted: ${towns.map((t) => `${t.name} has ${t.recruits} ready to hire`).join('; ')}.`);
  const mv = magicView(realm), ward = globalOn(mv, 'aurora-ward');
  if (realm.monsters.some((m) => m.kind === 'wanderer' && !m.done)) news.push(ward ? 'Aurora Ward: the wandering bands didn’t grow.' : 'The wandering monsters grew bolder: each band has one more.');
  for (const t of towns) {
    const need = Q.int(t.citizens * (enchanted(t, 'blossom-festival', mv) ? 1 : 2)); // Blossom Festival: half the usual food
    if (!food.lt(need)) { food = food.sub(Q.int(t.citizens)); t.citizens += 1; news.push(`${t.name} grew to ${t.citizens} citizens.`); }
    else news.push(`${t.name} needs ${need.toDecimal()} food in the stores to grow. It has ${food.toDecimal()}.`);
  }
  const grown: Realm = { ...realm, gold: gold.toJSON(), food: food.toJSON(), towns, monsters: ward ? realm.monsters : growWanderers(realm.monsters), harvest: 'done' };
  return { realm: grown, news: [...news, ...titleNews(realm, grown)] };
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
  if (t.verb === 'sell' && foodOf(realm).lt(Q.int(t.amount))) return `Hank wants ${t.amount} food. The stores have ${foodOf(realm).toDecimal()}.`;
  return null;
}

/** Make the trade at the offer taken. */
export function trade(realm: Realm, ruler: RulerChoice, kind: TradeKind, offer: Q): Realm {
  const t = TRADES[kind];
  const traded = { day: realm.day, kinds: [...(realm.traded.day === realm.day ? realm.traded.kinds : []), kind] };
  if (t.verb === 'buy') {
    return { ...realm, traded, gold: goldOf(realm).sub(pricePaid(ruler, offer)).toJSON(), [kind]: realm[kind as 'wood' | 'stone'] + t.amount };
  }
  return { ...realm, traded, food: foodOf(realm).sub(Q.int(t.amount)).toJSON(), gold: goldOf(realm).add(offer).toJSON() };
}

export function earn(realm: Realm, amount: Q): Realm {
  return { ...realm, gold: goldOf(realm).add(amount).toJSON() };
}

export function exploredSet(realm: Realm): Set<number> {
  return unpackBits(realm.explored);
}

/** Why a save's magic can't be used, or null. */
function magicProblem(m: MagicState, towns: number): string | null {
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  const ids = (a: unknown) => Array.isArray(a) && a.every((id) => !!spell(id));
  if (!m || typeof m !== 'object' || !m.split) return 'magic';
  const { n, mana, lore, cast } = m.split;
  if (!(PIECES as readonly number[]).includes(n) || ![mana, lore, cast].every(whole) || mana + lore + cast !== n) return 'split';
  if (![m.mana, m.lore].every(whole) || !ids(m.known) || !ids(m.fresh) || !ids(m.globals) || typeof m.asleep !== 'boolean') return 'magic';
  if (m.research !== null && !spell(m.research)) return 'magic';
  if (m.cutscene !== null && m.cutscene !== undefined && spell(m.cutscene)?.kind !== 'global') return 'magic';
  const c = m.charging;
  if (c !== null && !(c && spell(c.spell) && whole(c.need) && whole(c.done) && whole(c.was) && whole(c.town) && (c.town < towns || towns === 0) && typeof c.quick === 'boolean')) return 'charge';
  return null;
}

/** Why a realm read back from a save code can't be used, or null if it can. */
export function realmProblem(r: unknown): string | null {
  const x = r as Realm;
  if (!x || typeof x !== 'object') return 'not a realm';
  if (x.world !== undefined && x.world !== 2) return 'world';
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  if (![x.seed, x.day, x.movesLeft, x.wood, x.stone].every(whole) || x.day < 1) return 'numbers';
  const q = (v: unknown) => { try { return typeof v === 'string' && !Q.fromJSON(v).lt(Q.int(0)); } catch { return false; } };
  if (!(whole(x.food) || q(x.food))) return 'food'; // a whole number before M1i
  if (typeof x.explored !== 'string' || !/^[A-Za-z0-9_-]*$/.test(x.explored)) return 'map';
  try { if (Q.fromJSON(x.gold).lt(Q.int(0))) return 'gold'; } catch { return 'gold'; }
  const okJobs = (t: Town) => t.jobs === undefined || (!!t.jobs && typeof t.jobs === 'object' && Object.entries(t.jobs).every(([j, n]) => j in JOBS && whole(n))
    && (Object.values(t.jobs) as number[]).reduce((a, b) => a + b, 0) <= t.citizens);
  const okTown = (t: Town) => t && typeof t.name === 'string' && whole(t.x) && whole(t.y) && whole(t.citizens) && whole(t.founded)
    && Array.isArray(t.built) && t.built.every((b) => BUILDINGS.some((B) => B.id === b)) && okJobs(t);
  if (!Array.isArray(x.towns) || !x.towns.every(okTown)) return 'towns';
  const okHex = (h: unknown) => h === null || h === undefined || (!!h && whole((h as Hex).x) && whole((h as Hex).y));
  if (!okHex(x.seedling) || x.seedling === undefined || !okHex(x.hero)) return 'seedling';
  const okWorks = (w: OldWorks) => w && whole(w.town) && w.town < x.towns.length && BUILDINGS.some((B) => B.id === w.id)
    && (typeof w.done === 'string' ? q(w.done) && q(w.was) && whole(w.need) && w.need > 0 && whole(w.start) : whole(w.ready)); // `ready` before M1i
  if (x.works !== undefined && (!Array.isArray(x.works) || !x.works.every(okWorks))) return 'works';
  if (x.opened !== undefined && (!Array.isArray(x.opened) || !x.opened.every((o) => o && whole(o.town) && o.town < x.towns.length && BUILDINGS.some((B) => B.id === o.id)))) return 'opened';
  if (x.claimed !== undefined && (!Array.isArray(x.claimed) || !x.claimed.every(whole))) return 'claimed';
  if (x.tally !== undefined && !(x.tally && typeof x.tally === 'object' && Object.values(x.tally).every((rows) => Array.isArray(rows) && rows.every((row) => Array.isArray(row) && (row.length === 4 || row.length === 5) && row.every(whole))))) return 'tally';
  if (x.steps !== undefined && !(x.steps && typeof x.steps === 'object' && Object.values(x.steps).every((v) => Array.isArray(v) && v.every(whole)))) return 'steps';
  const skillIds = Object.keys(x.skills ?? {}).concat(['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest']);
  if (x.gifts !== undefined && !(x.gifts && typeof x.gifts === 'object' && Object.entries(x.gifts).every(([k, n]) => skillIds.includes(k) && whole(n)))) return 'gifts';
  if (x.keepsakes !== undefined && !(Array.isArray(x.keepsakes) && x.keepsakes.every((k) => skillIds.includes(k)))) return 'keepsakes';
  if (x.title !== undefined && x.title !== null && !(x.keepsakes ?? []).includes(x.title)) return 'title';
  if (x.visits !== undefined && !whole(x.visits)) return 'visits';
  const okSlots = (v: unknown) => Array.isArray(v) && v.length === SLOTS && v.every((k: Stack | null) => k === null || (!!k && k.unit in UNITS && !UNITS[k.unit].item && whole(k.count) && k.count > 0));
  const oldArmy = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([u, n]) => (u in UNITS || u in OLD_UNITS) && whole(n)); // before M1q
  if (x.army !== undefined && !(okSlots(x.army) || oldArmy(x.army))) return 'army';
  if (x.items !== undefined && !(Array.isArray(x.items) && x.items.length <= 20 && x.items.every((u) => u in UNITS && UNITS[u].item))) return 'army';
  if (!x.towns.every((t) => t.garrison === undefined || okSlots(t.garrison))) return 'towns';
  const okMonster = (m: Monster) => m && whole(m.id) && (m.kind === 'lair' || m.kind === 'wanderer') && m.unit in UNITS && whole(m.count) && m.count > 0 && whole(m.x) && whole(m.y) && (m.done === undefined || typeof m.done === 'boolean')
    && (m.tier === undefined || (whole(m.tier) && m.tier >= 1 && m.tier <= 4))
    && (m.scouted === undefined || (!!m.scouted && typeof m.scouted.text === 'string' && /^\d{1,4}(\.\d{1,3})?$/.test(m.scouted.text) && whole(m.scouted.day)));
  if (x.monsters !== undefined && !(Array.isArray(x.monsters) && x.monsters.every(okMonster))) return 'monsters';
  if (!x.towns.every((t) => t.recruits === undefined || whole(t.recruits))) return 'towns';
  const T = x.teacher;
  if (T !== undefined && !(T && Array.isArray(T.open) && Array.isArray(T.closed) && [...T.open, ...T.closed].every((p) => typeof p === 'string') && typeof T.calculator === 'boolean' && typeof T.autoRead === 'boolean')) return 'teacher';
  if (x.traded !== undefined && !(x.traded && whole(x.traded.day) && Array.isArray(x.traded.kinds) && x.traded.kinds.every((k) => k in TRADES))) return 'traded';
  if (!['waiting', 'done', 'later'].includes(x.report) || !['none', 'waiting', 'done'].includes(x.harvest)) return 'day';
  if (x.event !== undefined && x.event !== null && !(typeof x.event.id === 'string' && /^[a-z-]{1,30}$/.test(x.event.id) && ['waiting', 'later', 'done'].includes(x.event.state))) return 'event';
  const L = x.eventLog;
  if (L !== undefined && !(L && whole(L.last) && whole(L.special) && Array.isArray(L.seen) && L.seen.every((id) => typeof id === 'string' && /^[a-z-]{1,30}$/.test(id)))) return 'event';
  if (x.workShare !== undefined && !q(x.workShare)) return 'event';
  if (x.magic !== undefined && magicProblem(x.magic, x.towns.length)) return 'magic';
  if (!x.towns.every((t) => t.enchants === undefined || (Array.isArray(t.enchants) && t.enchants.every((id) => spell(id)?.kind === 'town')))) return 'magic';
  if (x.seedlings !== undefined && !(Array.isArray(x.seedlings) && x.seedlings.length <= 20 && x.seedlings.every((s) => s && whole(s.x) && whole(s.y) && whole(s.moves) && whole(s.from)))) return 'seedling';
  if (x.dayMoves !== undefined && !(Array.isArray(x.dayMoves) && x.dayMoves.length <= 400 && x.dayMoves.every(whole))) return 'tally';
  if (x.reading !== undefined && !(Array.isArray(x.reading) && x.reading.length === 4 && x.reading.every(whole))) return 'tally';
  if (!x.skills || typeof x.skills !== 'object' || !Array.isArray(x.news)) return 'skills';
  return null;
}
