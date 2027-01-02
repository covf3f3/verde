/**
 * Verde · the realm: everything a save holds after the ruler is planted, and the rules that change
 * it. Pure functions with no screen code, so the rules can be tested directly.
 *
 * Money is exact (math/rational), held as gold: 1 gold = 10 silver = 100 copper, so the treasury
 * reads as a place-value chart. Wood and stone are whole numbers. Food is exact too (Q), because a
 * worker makes 0.5 food a day [Sean 12/18].
 * The map isn't saved: it's rebuilt from `seed` (island.ts).
 */
import { factsProblem, type FactLog } from './facts';
import { songsProblem, type SongLog } from './songs';
import { arenaProblem, type ArenaLog } from './arena';
import type { PlantId } from './steps';
import { Q, truncTo } from '../math/rational';
import type { SkillState } from '../math/ladder';
import type { SkillId } from '../math/problem';
import type { PeopleId, RulerChoice, TalentId } from './data';
import { makeContinent } from './continent';
import { COLS, ROWS, MOVE_COST, canSettle, distance, idx, inside, makeIsland, neighbors, packBits, pathTo, reachable, seen, sitesOf, terrainAt, unpackBits, type Hex, type Island, type Site, type SiteKind, type Terrain } from './island';
import * as oldIsland from './island_v1';
import { changeText, count, num, plain, sum, times, together, type Part, type Sum } from './sums';
import { FIRST_UNITS, MAX_RECRUITS, OLD_UNITS, RECRUITS_PER_HARVEST, SECOND_RECRUITS, SECOND_UNIT, RECRUITS, TRAINS, levelOf, type UnitLevel, SLOTS, STARTING_RECRUITS, UNITS, addTo, armyEaters, armySize, comeClose, countsOf, emptySlots, growWanderers, monsterAt, moveWanderers, placeMonsters, slotFor, slotsFrom, stackWords, type Army, type Monster, type Slots, type Stack, type UnitId } from './army';
import { OPENINGS, buildingOpen, isOpen, openedToday, type Guide } from './opens';
import { easyLand, gearLore, gearMana, gearMoves, gearSight, isGear, kitProblem, newKit, owned, working, type Kit } from './gear';
import { insightProblem, newInsight, type InsightLog } from './insight';
import { classOk, type MyClass } from './myclass';
import { linkOk, movesSoFar, type MathLink } from './player';
import { castFor, HEX_WORK, elitesOk, hexOn, MIST, NECTAR, RIVALS, TOLL, WINTER, placeRivals, rivalSeedAt, rivalTownAt, rivalTowns, rivalsProblem, skyOver, type Lasting, type Rival, type RivalId } from './rivals';
import { MAGPIES, OLD_PIECES, PIECES, POWER_PER_TOWN, SAGE_LORE, SUMMER, spell, type Spell, type SpellId } from './spells';
import { BENCHES, CAPITAL_NEEDS, GRAND, HEDGE_THORNS, SHOOTERS, TOWERED, WALLS, nestLevel, rebuildWork, wallLevel, HALLS, LEVEL_FOR, OPENED_BY, PALACES, PARTS, TOWER_CHARGE, benches, hallLevel, isBig, nextLevel, partDue, partWork, roomFor, type BigPart, type Level } from './halls';
import type { PlanState } from './plans';
import { CONTENT, FEST_CROWD, FEST_HIGH, FEST_NIGHTS, FEST_REST, MOODS, SHOWS, TAX_EACH, cheerNeeded, moodOf, nightsLeft, taxQuarter, usualTax, type Cheer, type Festival, type Mood } from './mood';

export type BuildingId = 'hall' | 'farm' | 'lumber' | 'quarry' | 'market' | 'dwelling' | 'stage' | 'workshop' | 'tower' | 'palace' | 'wall';
export interface Cost { gold: string; wood: number; stone: number }
export interface Building {
  id: BuildingId; name: string; icon: string; text: string; cost: Cost;
  makes: { food?: number; wood?: number; stone?: number; gold?: string };
  needs?: 'forest' | 'hills';
}

/**
 * The Milestone 1 buildings. Costs are exact gold amounts; the hall comes with every town.
 *
 * Wood and stone [Sean 12/22: "Lumber and stone are too easy to come by right now"; "some combination of
 * reducing the output of lumber/stone as well as making the building costs higher"]: in a simulation on the
 * real rules, a realm that claimed two spots had 108 wood and 72 stone on day 42, and had used 14 and 2.
 * Now a lumber camp and a sawmill bring 1 wood (they brought 2), the quarry takes 6 wood (3) and the market
 * 8 wood and 6 stone (4 and 2), and Hank buys what's spare. The farm, the lumber camp and the dwelling stay
 * cheap: a new student's first two weeks need them. Measure with `npx tsx tools/game/economy.ts`.
 */
export const BUILDINGS: Building[] = [
  { id: 'hall', name: 'Town Hall', icon: '🏛️', text: 'The heart of the town. Brings in 1 food a day.', cost: { gold: '0', wood: 0, stone: 0 }, makes: { food: 1 } },
  { id: 'farm', name: 'Farm', icon: '🌾', text: 'Citizens can farm: 2 food a day instead of 0.5, for half the work.', cost: { gold: '2.5', wood: 2, stone: 0 }, makes: {} },
  { id: 'lumber', name: 'Lumber Camp', icon: '🪵', text: 'Brings in 1 wood a day. Needs forest next to the town.', cost: { gold: '1.75', wood: 0, stone: 0 }, makes: { wood: 1 }, needs: 'forest' },
  { id: 'quarry', name: 'Quarry', icon: '🪨', text: 'Brings in 1 stone a day. Needs hills next to the town.', cost: { gold: '3.25', wood: 6, stone: 0 }, makes: { stone: 1 }, needs: 'hills' },
  { id: 'market', name: 'Market', icon: '🧺', text: 'Brings in 0.35 gold a day.', cost: { gold: '4.5', wood: 8, stone: 6 }, makes: { gold: '0.35' } },
  // The home of a people's first troops, built like the rest [Sean 12/21: "these should be constructions the students build"]; `buildingFor` gives its people's name.
  { id: 'dwelling', name: 'Dwelling', icon: '🏡', text: 'Trains your people’s first troops.', cost: { gold: '0.75', wood: 1, stone: 0 }, makes: {} },
  // Where the entertainers perform (M2v): the Hive's Dance Floor, the Bramble's Bandstand. No stone, so a gloomy town can always fix itself.
  { id: 'stage', name: 'Stage', icon: '🎭', text: 'Makes 2 cheer a day, and citizens can be entertainers: 3 cheer each.', cost: { gold: '3', wood: 4, stone: 0 }, makes: {} },
  // The bigger buildings, which a higher Town Hall opens (M2w, halls.ts) [Sean 12/22 and 12/23].
  { id: 'workshop', name: 'Workshop', icon: '🧰', text: `Citizens can be laborers: 2 work a day, but no food. It has ${BENCHES} workbenches for each Town Hall level.`, cost: { gold: '5', wood: 6, stone: 4 }, makes: {} },
  { id: 'tower', name: 'Wizard’s Tower', icon: '🔮', text: `Spells charge faster: ${TOWER_CHARGE} more every night. The Lore Tree can grow its biggest spells.`, cost: { gold: '10', wood: 6, stone: 10 }, makes: {} },
  { id: 'palace', name: 'Palace', icon: '👑', text: `Only for your Capital. Makes ${POWER_PER_TOWN} Power a day, like a whole town.`, cost: { gold: '60', wood: 30, stone: 30 }, makes: {} },
  // Across the front of the town (M2z, halls.ts) [Sean 12/23]; free for the Bramble. Its second level adds shooter towers. Mostly wood: a town with no hills can buy 3 stone from Hank in one trade.
  { id: 'wall', name: 'Wall', icon: '🧱', text: 'Raiders must come through its gate, and their hits are 2 tenths weaker until they do.', cost: { gold: '3', wood: 7, stone: 3 }, makes: {} },
];
export const building = (id: BuildingId) => BUILDINGS.find((b) => b.id === id)!;
/** The order they stand in the Builder's Yard. */
export const YARD: BuildingId[] = ['farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage', 'wall', 'workshop', 'tower', 'palace'];

/** Each people's first unit [Sean 12/19]: Drone Fighters for the Hive, Squirrel Shooters for the Bramble. */
export const firstUnit = (people: PeopleId): UnitId => (people === 'hive' ? 'drone' : 'squirrel');

/** A building as a people knows it: the dwelling is the Hive's Drone Nest and the Bramble's Acorn Drey, and the stage is a Dance Floor or a Bandstand. */
export function buildingFor(id: BuildingId, people?: PeopleId): Building {
  const b = building(id);
  if (id === 'stage' && people) { const s = SHOWS[people]; return { ...b, name: s.stage, text: `Makes 2 cheer a day, and citizens can be ${s.many}: 3 cheer each.` }; }
  if (id === 'palace' && people) return { ...b, ...PALACES[people] };
  if (id === 'wall' && people) return { ...b, name: WALLS[people].name, icon: WALLS[people].icon, ...(people === 'bramble' ? { text: `${b.text} Raiders who hit up close get ${HEDGE_THORNS} back from its thorns.` } : {}) };
  if (id !== 'dwelling' || !people) return b;
  const u = UNITS[firstUnit(people)];
  return { ...b, name: u.home!, icon: u.icon, text: `Trains ${u.plural}. ${STARTING_RECRUITS} recruits move in, and ${RECRUITS_PER_HARVEST} more come every Harvest Day.` };
}

/** A building's name inside a sentence: "the lumber camp", but "the Town Hall", "the Wizard’s Tower" and "the Great Abbey". */
export const inWords = (id: BuildingId, people?: PeopleId): string => { const n = buildingFor(id, people).name; return id === 'hall' || id === 'tower' || id === 'palace' ? n : n.toLowerCase(); };

/**
 * The work each building takes [Sean 12/18: citizens' work sets how fast buildings go up, one at a
 * time in each town]. A town of 4 workers does 4 work a day, so a farm takes 2 days.
 */
export const BUILD_WORK: Record<BuildingId, number> = { hall: 0, farm: 7, lumber: 7, quarry: 10, market: 12, dwelling: 6, stage: 8, workshop: 12, tower: 20, palace: 150, wall: 22 };
/** Days to build before M1i: only for upgrading older saves. */
const OLD_BUILD_DAYS: Record<BuildingId, number> = { hall: 0, farm: 2, lumber: 2, quarry: 3, market: 3, dwelling: 2, stage: 2, workshop: 3, tower: 3, palace: 3, wall: 3 };

/**
 * Citizens' jobs [Sean 12/18]. A citizen with no job is a worker: 0.5 food and 1 work a day. Once a
 * town has a farm, tapping a citizen makes them a farmer: 2 food a day, at half the work. With a stage, one
 * can be an entertainer (M2v): no food and no work, but 3 cheer (mood.ts). At a Workshop's bench, one can be a
 * laborer (M2w): 2 work and no food (halls.ts).
 * Everyone eats 1 food a day.
 */
export type Job = 'farmer' | 'laborer' | 'entertainer';
export interface JobInfo { name: string; plural: string; icon: string; food: Q; work: Q; needs: BuildingId }
export const WORKER = { name: 'worker', plural: 'workers', icon: '👷', food: Q.dec('0.5'), work: Q.int(1) };
export const JOBS: Record<Job, JobInfo> = { farmer: { name: 'farmer', plural: 'farmers', icon: '👒', food: Q.int(2), work: Q.dec('0.5'), needs: 'farm' },
  laborer: { name: 'laborer', plural: 'laborers', icon: '🧰', food: Q.int(0), work: Q.int(2), needs: 'workshop' },
  entertainer: { name: 'entertainer', plural: 'entertainers', icon: '🎭', food: Q.int(0), work: Q.int(0), needs: 'stage' } };
export const EATS = Q.int(1);

/**
 * A building going up in a town: `done` of `need` work so far, and `was` before the last day's work (for the reveal).
 * A Town Hall says which `level` it's growing to. A big build (halls.ts) keeps the `parts` whose problems the student
 * has worked, and the day of the last one.
 */
export interface Works { id: BuildingId; town: number; start: number; need: number; done: string; was: string; quick: boolean; level?: number; parts?: BigPart[]; partDay?: number }
/**
 * Troops in training [Sean 12/21: "normal units need to be constructed and require a wait time just
 * like summons or buildings"]: how many are in line in a town's dwelling, and the work done on the
 * one being trained now (each takes `UNITS[unit].work`). `next`: other kinds of unit in line after them (M2y).
 */
export interface Training { unit: UnitId; n: number; done: string; next?: { unit: UnitId; n: number }[] }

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
  sawmill: { name: 'Sawmill', icon: '🪚', makes: 'wood', perDay: 1, bonus: 2 },
  pit: { name: 'Stone Pit', icon: '⛏️', makes: 'stone', perDay: 1, bonus: 2 },
};

export interface Town {
  name: string; x: number; y: number; founded: number; citizens: number; built: BuildingId[]; jobs: Partial<Record<Job, number>>;
  /** Its people. A town keeps its own when a ruler of the other people takes it (M3e) [Sean 12/23]. Missing: the ruler's (`peopleOf`). */
  people?: PeopleId;
  /** The Town Hall's level, 1 to 4 (M2w, halls.ts). Missing only in saves from before M2w: 1. */
  hall?: number;
  /** Recruits living in the dwelling, ready to train as the people's first unit: 3 when it opens, 2 more every Harvest Day, up to 9. */
  recruits: number;
  /** The dwelling's level (M2y, halls.ts): 2 once it's the Grand Nest or the Grand Drey. Missing: 1. */
  nest?: number;
  /** The wall's level (M2z, halls.ts): 2 once shooter towers stand at its gate. Missing: 1, for a town that has one. */
  wall?: number;
  /** Buildings raiders wrecked, to build again on the same foundation (M2z, raids.ts). */
  wrecked?: BuildingId[];
  /** Recruits for the people's second unit, once the dwelling has grown: 2 move in, 1 more every Harvest Day, up to 4. */
  elites?: number;
  /** Recruits for the third unit, from the morning its Wizard's Tower stands, and for the fourth, from a level 4 Town Hall with a Workshop (M3r). Missing: nobody has moved in yet. */
  third?: number; fourth?: number;
  /** The troops kept in town [Sean 12/19]: 7 slots, as in Heroes of Might & Magic. Trained troops start here. */
  garrison: Slots;
  /** Troops in training, or null. Missing only in saves from before M2i, whose towns came with a dwelling. */
  training?: Training | null;
  /** The work this morning's citizens can do today, set at dawn, so changing jobs for a moment can't rush a unit [Sean 12/21]. */
  dawn?: string;
  /** Work already done today: a City trained a unit at once. Tonight's work is that much less. */
  used?: string;
  /** The mood the town woke up in (M2v). Harvest Day's taxes follow it, so putting everyone on stage for a moment earns nothing extra. */
  mood?: Mood;
  /** Town enchantments on this town (spells.ts), working while the realm's magic is awake. */
  enchants?: SpellId[];
  /** A neighbor's spell on it, in a war (M3f, across.ts): whose, since when, and the day of the last try at breaking it. */
  hex?: Lasting & { by: RivalId };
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
  charging: { spell: SpellId; town: number; need: number; done: number; was: number; quick: boolean; on?: Hex } | null; // on: the rival's town a hex is for (M3g)
  globals: SpellId[]; asleep: boolean; cutscene: SpellId | null; // cutscene: a global just cast, waiting to play
  sent?: true; // an Olive Branch is on its way: the morning delivers it (M3f, embassy.ts)
  hexed?: { spell: SpellId; on: Hex }; // a hex is on its way to a rival's town (M3g, across.ts)
  v?: 2; // its numbers are from M5 on: 20 Power a town. Missing: 12 a town, and `mended` brings it up as the realm opens
  locks?: [number, number]; // rivals' spells the student has tried to break, and the ones that broke (M3f): the one math gate's own count
}
/** What a spell takes to grow (M4e): its own Lore, and 5 more for every spell already in the book (3 before M5), so a big realm doesn't bloom one a night [Sean 12/30: "Magic gets researched too fast as is"]. The 5 is Claude's. */
export const LORE_STEP = 5;
export const loreFor = (m: Pick<MagicState, 'known'> | undefined, s: Spell): number => s.lore + LORE_STEP * (m?.known.filter((x) => x !== s.id).length ?? 0);
export const newMagic = (): MagicState => ({ v: 2, split: { n: 10, mana: 4, lore: 3, cast: 3 }, mana: 0, lore: 0, research: null, known: [], fresh: [], charging: null, globals: [], asleep: false, cutscene: null });
/**
 * Magic from before M5, when a town made 12 Power and the bar was cut in thirds, sixths or twelfths, brought up to 20 a town: each share goes to the nearest
 * twentieth, and the mana, the Lore and the charge so far grow as much as the costs did, so nothing a student had is worth less.
 */
export function mended(m: MagicState): MagicState {
  if (m.v === 2) return m;
  const was = m.split, keys = ['mana', 'lore', 'cast'] as const, n = (PIECES as readonly number[]).includes(was.n) ? was.n : 20;
  const exact = keys.map((k) => (was[k] * n) / was.n), got = exact.map(Math.floor), short = n - got.reduce((a, b) => a + b, 0);
  exact.map((x, i) => ({ i, left: x - got[i] })).sort((a, b) => b.left - a.left || a.i - b.i).slice(0, short).forEach(({ i }) => { got[i]++; });
  const c = m.charging, need = c ? spell(c.spell)?.charge ?? c.need : 0;
  return { ...m, v: 2, split: { n, mana: got[0], lore: got[1], cast: got[2] }, mana: Math.ceil(m.mana * 1.75), lore: Math.ceil(m.lore * 1.5),
    charging: c ? { ...c, need, done: Math.floor((c.done * need) / c.need), was: Math.floor((c.was * need) / c.need) } : null };
}

export interface Realm {
  /** 2: the big continent (M1m). Missing: Milestone 1's 20 × 12 island, moved over when the realm opens. */
  world?: 2 | 3; // which maker made its map (M5d): 2 is island.ts's open continent, 3 continent.ts's, closed off. A realm keeps the one it was planted on.
  seed: number;
  day: number;
  seedling: Hex | null; // until the first town is planted
  /** Seedlings grown by towns (M1o), each walking on its own moves until it plants a new town. */
  seedlings?: Sprout[];
  goal?: Hex; // where the ruler is headed, a few days away (M3v)
  hero: Hex | null; // the ruler, on the map once a town exists (Sean 12/18: a hero unit, as in Heroes of Might & Magic)
  movesLeft: number; // for whichever of them is on the map
  explored: string;
  towns: Town[];
  works: Works[];
  opened: Opened[];
  lastBuilt: number; // the day a building was last started (before M1i: one a day)
  claimed: number[]; // hex indexes of the resource spots this realm holds
  asks?: { day: number; by: Record<string, SkillId> }; // what today's taxes, festival and first jobs ask for, once their cards have been opened (M4b, mathmove.ts)
  traded: { day: number; kinds: Good[]; asks?: Partial<Record<Good, SkillId>> }; // Hank's market today: the goods traded (each once a day, bought or sold), and the skill each one asks for (orders.ts)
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
  gifts: Partial<Record<PlantId, number>>;
  keepsakes: PlantId[];
  title: PlantId | null;
  visits: number;
  /** The ruler's army in 7 slots (the formation) [Sean 12/19], magic items the ruler carries, and the map's wanderers and lairs (army.ts, battle.ts). */
  army: Slots;
  /** Trained soldiers knocked out before any town has a home for them (M5h): they catch up with the ruler in the morning, so a lost fight in the first week costs a day, never the army. */
  dizzy?: Army;
  items?: UnitId[]; // until M3o; now it's in `gear`
  /** What the ruler wears and what's in the bag (M3o, gear.ts). None until the first artifact, or in saves from before M3o. */
  gear?: Kit;
  /** The artifacts and their guards are on the map (M3o, keepers.ts). */
  keepers?: true;
  /** And the monsters who live farther out (M3r, wilds.ts). */
  wilds?: true;
  /** How often the student opened a number's working (M3q): how many times, on how many days, and the last day. The teacher view asks whether anyone does. */
  looks?: [number, number, number];
  monsters: Monster[];
  report: 'waiting' | 'done' | 'later'; // the morning report, before M1n's events replaced it [Sean 12/18]: now always 'done'
  /** Today's event (events.ts), if one came this morning: waiting to be faced, put off till later, or done. */
  event?: DayEvent | null;
  /** The last event's day and which it was, and the specials that have come (each comes once). `special` was the next special's day until M3k: it stays so an older copy of the game can open the save. */
  eventLog?: EventLog;
  /** Tonight's work, as a share of a full day's (an event like the sniffles), as Q JSON. Used once, at End Day. */
  workShare?: string;
  /** Math moves on each of the last few game days, for the teacher view's practice dose (a data gate, 12/18). */
  dayMoves?: number[];
  /** All of this realm's math moves, for the average since day 1. The tally can't say: since M3t it follows the student from realm to realm. */
  mathMoves?: number;
  /** The game day of dayMoves[0]; none means day 1. */
  dayMovesFrom?: number;
  /** Magic (M1p): power split, mana, Lore, the spellbook, the charge and global enchantments. */
  magic?: MagicState;
  /** BB's latest festival, or null before the first (M2v, mood.ts). Missing only in saves from before moods. */
  festival?: Festival | null;
  /** Old Man Chekhovsky's reading questions (RL.5.1): [right first try, right second try, right after help, missed]. */
  reading?: number[];
  /** Today's math cards already started, so leaving a card and coming back keeps its miss and its help (M2k). */
  tried?: { day: number; cards: Record<string, Tried> };
  /** Win-backs (M2m), by skill: twins solved, missed, and skipped. */
  wins?: Partial<Record<SkillId, number[]>>;
  /** Wrong answers by the idea they fit, "skill:idea" ("skill:?" when none fits): how many, and the last day (M2m). */
  ideas?: Record<string, number[]>;
  /** The latest typed answers that fit no known idea, for the teacher view (M2m). They stay in this save. */
  strange?: Strange[];
  /** The counts from before M2m, when a second try didn't come with its first steps: a changed condition starts a new series. */
  before?: { day: number; tally: Partial<Record<SkillId, number[][]>> };
  /** Event problems counted apart from the rest, for the teacher view's Events tab (M2n, eventcount.ts). */
  eventCounts?: EventCounts;
  /** Story plans: which operation a story needs, on a ladder of its own (M4d, plans.ts). None until the first one. */
  plans?: PlanState;
  /** How fraction stories and little pieces start: the operation, apart from the working out (M3k). None until the first one. */
  stories?: StoryCounts;
  /** What asked for each problem in this realm, by place and skill, since the day this count began (M4b, eventcount.ts). */
  places?: PlaceCounts;
  /** Checks on resting skills (math/rest.ts), by skill: [first check right on the first try, not; later checks right on the first try, not]. */
  reviews?: Partial<Record<SkillId, number[]>>;
  /** "Where does it live?" pins, for the teacher view's Number line tab (M2o, pins.ts). None until the first pin. */
  pins?: PinCounts;
  sits?: { last: number; from: number[]; list: number[][]; drums?: number[][] }; // sittings of play (M4c, sittings.ts), and each one's time on the drums (M5h)
  howFar?: number; // the day of the last "How far along?" guess: one a day (M4c, trail.ts)
  forms?: number[]; // right fraction answers, by how they got to simplest form (M3v): already there, after the reminder, with the hint, shown
  /** Raids so far (M2z, raids.ts): how many came, how many were held and lost, and the day the next one sets out. None until raids open. */
  raids?: RaidLog;
  /** Checking the advisors' work, and the favors it buys (M3a, insight.ts). None until it opens. */
  insight?: InsightLog;
  /** Trophies (M3u, trophies.ts), by id: when each was earned (ms since 1970), and 1 once its pop-up has shown. They're the student's, like the math. */
  trophies?: Record<string, [number, number]>;
  /** The keepsake statues the student has seen appear in town (M3u). */
  unveiled?: PlantId[];
  /** Moments that leave nothing else behind to count, for the trophies. */
  feats?: Partial<Record<Feat, number>>;
  /** Whose math this is, and when it last changed (player.ts). None until the realm opens with it. */
  math?: MathLink;
  /** The math facts played in battle, and how each one is coming along (M5, facts.ts). None until the first play. */
  facts?: FactLog;
  /** Rounds played in the practice arena (M5, arena.ts). None until the first. */
  arena?: ArenaLog;
  /** The rhythm games outside of battle (M5c, songs.ts): the crew's, the wand's, the harvest's and a neighbor's. None until the first. */
  songs?: SongLog;
  /**
   * A realm made up to show the game to somebody (M5, tools/game/demo_realm.ts), and the day it's always played on, so the same walkthrough asks the same
   * problems in any month. Its math is nobody's: it's never shared with another realm or sent to a class, and loading its code again starts it over.
   */
  demo?: string;
  /** The class this student joined with a teacher's code, if any (M3l, classlink.ts). */
  myClass?: MyClass;
  /** The neighbors: who they are, where their towns stand, and how much they trust the student (M3b, rivals.ts). */
  rivals?: Rival[];
  /** What's open, and the just-in-time tips already met (M2q, opens.ts and guide.ts). Missing: everything is open. */
  guide?: Guide;
  harvest: 'none' | 'waiting' | 'done'; // today's Harvest Day taxes
  news: string[]; // what happened at the last day's end, for the morning screen
}

/** Battles won, stronger monsters left alone after working out Rusty's report, and battles won against a greater strength (M3u). */
export type Feat = 'won' | 'wise' | 'odds' | 'unhurt'; // unhurt: a battle won without a hit landing on anyone (M5b)
export interface RaidLog { n: number; held: number; lost: number; next: number }

/**
 * Event problems since `day`: `by` event ([first try, second try, with help, missed, won back, win-back missed,
 * put off, never faced]), by skill ([first, second, helped, missed]), and the `first` answers to story questions
 * ([right, right operation or unknown but wrong, a different operation]). `base` is the tally when counting began.
 */
export interface EventCounts { day: number; base: Partial<Record<SkillId, number[]>>; by: Record<string, number[]>; skills: Partial<Record<SkillId, number[]>>; first: number[] }

/**
 * Number line pins since `day` (M2o): how many, how many landed close, the misses of the first ten and the latest ten (in
 * thousandths of the line), by skill [pins, sum of misses, close], comparisons [pinned, in the wrong order], estimates that
 * fit using the whole 0-to-2 line as 1, and the latest ten pins themselves.
 */
export interface PinCounts { day: number; n: number; close: number; early: number[]; late: number[]; by: Partial<Record<SkillId, number[]>>; order: number[]; whole: number; recent: PinRec[]; bull?: number; land?: Partial<Record<'scout' | 'yard' | 'shelf' | 'lot', number[]>> } // `bull`: bull's-eyes; `land`: guesses at an answer by where they were made [how many, misses added up, close, bull's-eyes] (M4c)
/** One pin: the skill, what it was for, the line's ends, where it landed (hundredths of the line), how far off (thousandths), and the day. */
export interface PinRec { s: SkillId; t: string; lo: string; hi: string; at: number; miss: number; day: number }

/** Each skill's [first, second, helped, missed], over all its steps. */
export function tallyTotals(tally: Realm['tally']): Partial<Record<SkillId, number[]>> {
  const out: Partial<Record<SkillId, number[]>> = {};
  for (const [s, rows] of Object.entries(tally) as [SkillId, number[][]][]) out[s] = rows.reduce((sum, row) => sum.map((n, k) => n + (row[k] ?? 0)), [0, 0, 0, 0]);
  return out;
}
export const newEventCounts = (day: number, tally: Realm['tally']): EventCounts => ({ day, base: tallyTotals(tally), by: {}, skills: {}, first: [0, 0, 0] });

/** What already happened on one of today's cards: misses so far, whether help was opened, the answer given, whether it's settled, and its number line pins (`shown`: their real spots were shown, and counted). */
export interface Tried { misses: number; helped: boolean; said?: string; idea?: string; done?: boolean; skill?: SkillId; rung?: number; pins?: number[]; shown?: boolean; plan?: { m: number; r: number; f?: number; done?: boolean; h?: boolean } } // plan: misses while building the story's plan, the plan step it was asked on, and the first pick (0 to 3: + − × ÷) (M4d)

/** A wrong answer the game has no name for yet: the skill, its step, the problem, what was typed, and the day. */
export interface Strange { s: SkillId; r: number; ask: string; said: string; day: number }

/** A Seedling a town grew: where it stands, its moves left today, the town it came from, and that town's people if it has its own. */
export interface Sprout { x: number; y: number; moves: number; from: number; people?: PeopleId; goal?: Hex } // goal: where it's headed, a few days away (M3v)
/** A town's people: its own, or the ruler's. */
export const peopleOf = (t: Pick<Town, 'people'> | undefined, ruler: Pick<RulerChoice, 'people'>): PeopleId => t?.people ?? ruler.people;

export interface DayEvent { id: string; state: 'waiting' | 'later' | 'done'; skill?: SkillId; put?: boolean } // skill: the problem it brought, once the card has been opened; put: it was put off once
export interface EventLog { last: number; special: number; seen: string[]; prev?: string; read?: string[] } // read: Old Man Chekhovsky's stories this realm has had (reading.ts)

export interface TeacherSettings { open: string[]; closed: string[]; calculator: boolean; autoRead: boolean; noPins?: boolean; noChecks?: boolean; noRest?: boolean; noPlans?: boolean; pace?: 'beat' | 'own' } // turned off for this realm: the number line step, advisors' work to check (M3a), and resting skills (M3k)
/** Fraction stories and little pieces, counted by what they need (eventcount.ts): [right, right operation but a slip, a different operation]; the flowchart's taps: [right, wrong]; and `out`, the ones the Events tab doesn't count. */
export interface PlaceCounts { day: number; by: Record<string, Partial<Record<SkillId, number>>> }
export interface StoryCounts { day: number; by: Record<string, number[]>; asks: Partial<Record<'of' | 'total' | 'equal', number[]>>; out: number[] }
export const NO_TEACHER_SETTINGS: TeacherSettings = { open: [], closed: [], calculator: false, autoRead: false };

export const HARVEST_EVERY = 7;
export const isHarvestDay = (day: number) => day % HARVEST_EVERY === 0;
export const daysToHarvest = (day: number) => (HARVEST_EVERY - (day % HARVEST_EVERY)) % HARVEST_EVERY;

const has = (t: TalentId[], id: TalentId) => t.includes(id);
/** A day's moves and how far the walker sees, on the big map (M1m): 8 moves and 3 hexes; Wayfinder adds 2 moves and 1 hex. */
export const BASE_MOVES = 8, BASE_SIGHT = 3;
export const movesPerDay = (r: RulerChoice) => BASE_MOVES + (has(r.talents, 'wayfinder') ? 2 : 0);
export const sight = (r: RulerChoice) => BASE_SIGHT + (has(r.talents, 'wayfinder') ? 1 : 0);

const islands = new Map<string, Island>();
/** The map for a seed, built once (about 100 ms). */
function mapFor(seed: number, world: 2 | 3): Island {
  const key = `${world}:${seed}`;
  if (!islands.has(key)) { const isl = world === 3 ? makeContinent(seed) : makeIsland(seed); islands.set(key, isl); islands.set(`${world}:${isl.seed}`, isl); }
  return islands.get(key)!;
}
export const islandOf = (realm: Pick<Realm, 'seed' | 'world'>): Island => mapFor(realm.seed, realm.world === 3 ? 3 : 2);

/** A map's monsters as they start, placed once per map; each realm gets its own copy. */
const starting = new Map<Island, Monster[]>();
function startingMonsters(isl: Island): Monster[] {
  if (!starting.has(isl)) starting.set(isl, placeMonsters(isl, sitesOf(isl)));
  return starting.get(isl)!.map((m) => ({ ...m }));
}

export function goldOf(realm: Realm): Q {
  return Q.fromJSON(realm.gold);
}

/**
 * The treasury as coins, one for each place: platinum (tens), gold (ones), silver (tenths) and copper (hundredths) [Sean 12/30, 3:30 PM: "Why not
 * have a platinum coin that's worth 10 gold"]. Ten of any coin make one of the next. The digits of 14.25 are its coins: 1, 4, 2 and 5.
 */
export type Coin = 'platinum' | 'gold' | 'silver' | 'copper';
export const COIN_WORTH: Record<Coin, string> = { platinum: '10', gold: '1', silver: '0.1', copper: '0.01' };
export function coins(q: Q): Record<Coin, number> {
  const [w, f = ''] = q.toDecimal(2).replace(/,/g, '').split('.');
  return { platinum: Number(w.slice(0, -1) || 0), gold: Number(w.slice(-1)), silver: Number(f[0] ?? 0), copper: Number(f[1] ?? 0) };
}
/** The coins worth showing: gold and silver always, platinum once there are ten gold, and copper only when there is some ("basically the penny of Verde"). */
export const purse = (q: Q): [Coin, number][] => (Object.entries(coins(q)) as [Coin, number][]).filter(([c, n]) => n || c === 'gold' || c === 'silver');

/** The first special event comes between day 10 and day 16, from the seed. */
export const firstSpecialDay = (seed: number) => 10 + (((seed >>> 3) ^ 0x2c1b) % 7);

/** A new realm on day 1. `guide`: how it opens up (guide.ts); without one, everything is open. */
/**
 * Food in the stores on day 1, and the lunch that comes with the first soldiers (M5h) [Sean 1/1/2027, 8:37 PM: "give their ruler an army of 3 level 1 units, a slight
 * boost to starting food to accommodate"]: 3 soldiers × 6 nights = 18, just what they eat before the first Harvest Day, so the town's first week is the one that was playtested.
 * Measured for a student who builds the farm on day 1 and follows its tip: with none of it, two or three hungry nights; with 9, none, but the town can miss its first new
 * citizen; with 18, every town grows on the first Harvest Day. `guide`: every student's realm has one; the rules' own tests build theirs without.
 */
export const START_FOOD = 5, FIRST_LUNCH = 18;
export function newRealm(ruler: RulerChoice, createdAt: number, guide?: Guide, world: 2 | 3 = 3): Realm {
  const isl = mapFor((createdAt % 2147483647) >>> 0, world);
  return {
    world, seed: isl.seed, day: 1, seedling: isl.start, hero: null, movesLeft: movesPerDay(ruler),
    explored: packBits(seen([isl.start], sight(ruler))),
    towns: [], works: [], opened: [], lastBuilt: 0, claimed: [], traded: { day: 0, kinds: [] }, tally: {}, steps: {}, teacher: NO_TEACHER_SETTINGS, gifts: {}, keepsakes: [], title: null, visits: 0, army: guide ? slotsFrom({ [TRAINS[ruler.people][0]]: FIRST_UNITS }).slots : emptySlots(), items: [], monsters: comeClose(isl, sitesOf(isl), startingMonsters(isl)), gold: Q.int(6).toJSON(), food: Q.int(START_FOOD + (guide ? FIRST_LUNCH : 0)).toJSON(), wood: 3, stone: 0, skills: {},
    report: 'done', harvest: 'none', news: [], // day 1 starts on the map; events start on day 2 (events.ts)
    ...(guide ? { guide } : {}),
    event: null, eventLog: { last: 1, special: firstSpecialDay(isl.seed), seen: [] }, dayMoves: [], mathMoves: 0, wins: {}, ideas: {}, strange: [], reading: [0, 0, 0, 0], seedlings: [], magic: newMagic(), festival: null, eventCounts: newEventCounts(1, {}), insight: newInsight(), rivals: placeRivals(isl, castFor(ruler), [], startingMonsters(isl)),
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
  const isl = mapFor(r.seed, 2), all = sitesOf(isl);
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
  const r = r0.world === 2 || r0.world === 3 ? r0 : moveToBigMap(r0, ruler);
  const t = r.towns[0], news = [...(r.news ?? [])];
  const before = typeof (r.food as unknown) === 'number';
  const towns = r.towns.map((x) => {
    if (x.jobs) return x;
    const farmers = x.built.includes('farm') ? Math.max(0, Math.ceil((x.citizens - 2) / 3)) : 0;
    return { ...x, jobs: farmers ? { farmer: Math.min(farmers, x.citizens) } : {} };
  }).map((x) => (x.recruits === undefined ? { ...x, recruits: STARTING_RECRUITS } : x))
    .map((x) => (Array.isArray(x.garrison) ? x : { ...x, garrison: emptySlots() }))
    // Before M2i every town came with its people's dwelling, so those towns keep theirs.
    .map((x) => (x.training !== undefined ? x : { ...x, training: null, built: x.built.includes('dwelling') ? x.built : [...x.built, 'dwelling' as BuildingId] }));
  // Before M2w halls had no levels, and towns grew without end. Nobody leaves: a town that's past its hall's room just stops growing until the hall catches up, and the ruler says why.
  const crowded = isOpen(r, 'halls') ? towns.filter((x) => x.hall === undefined && x.citizens >= HALLS[1].room!).map((x) => x.name) : [];
  if (crowded.length) news.push(`🏛️ New: Town Halls can grow! ${crowded.length === 1 ? `${crowded[0]} has` : `${crowded.slice(0, -1).join(', ')} and ${crowded.at(-1)} have`} outgrown a level 1 hall. Tap the Town Hall to build it bigger, and new citizens can move in again.`);
  // Before M3a advisors never showed their own work: a realm where everything is open hears about it now, and a newer one on its day.
  if (!r.insight && towns.length && isOpen(r, 'insight')) news.push(OPENINGS.insight.news);
  for (const [i, x] of towns.entries()) if (x.hall === undefined) towns[i] = { ...x, hall: 1 };
  // Before M1q: the army was counts of each unit. Now it stands in 7 slots [Sean 12/19]; Bee Guards
  // and Thorn Knights became Drone Fighters and Squirrel Shooters; the Starsteel Blade is carried.
  let army = r.army as unknown, items = r.items ?? [], kit = r.gear;
  if (!Array.isArray(army)) {
    const old = (army ?? {}) as Record<string, number>, o = slotsFrom(old);
    army = o.slots;
    items = [...items, ...o.items];
    for (const [u, n] of Object.entries(o.extra) as [UnitId, number][]) { const g = towns[0] && addTo(towns[0].garrison, u, n); if (g) towns[0] = { ...towns[0], garrison: g }; }
    if (towns.length) {
      const renamed = Object.keys(old).filter((k) => OLD_UNITS[k] && old[k] > 0).map((k) => `Your ${k === 'bee-guard' ? 'Bee Guards' : 'Thorn Knights'} are ${UNITS[OLD_UNITS[k]].plural} now.`);
      news.push(['🛡️ New: troops stand in stacks, like an army’s formation. Each town has a garrison: train troops on its 🛡️ Troops screen, and walk the ruler into town to take them along.', ...renamed].join(' '));
    }
  }
  // Before M3o the Starsteel Blade was the only thing a ruler could carry. It stays in the ruler's hand.
  if (items.includes('starsteel') && !owned({ gear: kit }).includes('starsteel-blade')) kit = { ...(kit ?? newKit()), on: { ...kit?.on, right: 'starsteel-blade' }, since: { ...kit?.since, right: r.day } };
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
  if (r.magic && r.magic.v !== 2 && isOpen(r, 'lore')) news.push(`🔮 Your towns make ${POWER_PER_TOWN} Power a day now, and the Lore Tree has a battery for each share. Spells cost more to match, and your mana grew to match, too.`);
  return {
    ...r, hero: r.hero !== undefined ? r.hero : t ? { x: t.x, y: t.y } : null, towns, works, news, monsters, army: army as Slots, items: [], ...(kit ? { gear: kit } : {}),
    food: before ? Q.int(r.food as unknown as number).toJSON() : r.food,
    opened: r.opened ?? [], lastBuilt: r.lastBuilt ?? 0, claimed: r.claimed ?? [], traded: r.traded ?? { day: 0, kinds: [] }, tally: r.tally ?? {}, steps: r.steps ?? {}, teacher: { ...NO_TEACHER_SETTINGS, ...r.teacher },
    gifts: r.gifts ?? {}, keepsakes: r.keepsakes ?? [], title: r.title ?? null, visits: r.visits ?? 0,
    // Before M2m, a second try came with no steps showing, so its counts are kept apart from the new ones.
    ...(r.wins ? {} : { wins: {}, ideas: {}, strange: [], ...(Object.keys(r.tally ?? {}).length ? { before: { day: r.day, tally: r.tally } } : {}) }),
    // Before M2n, event problems weren't counted apart, and they weren't about their events: start counting now.
    eventCounts: r.eventCounts ?? newEventCounts(r.day, r.tally ?? {}),
    // Before M1n: the morning report instead of events. Events start tomorrow; a report left waiting is set aside.
    report: 'done', event: r.event ?? null, eventLog: r.eventLog ?? { last: r.day, special: Math.max(r.day + 5, firstSpecialDay(r.seed)), seen: [] },
    mathMoves: r.mathMoves ?? movesSoFar(r),
    // Until 12/22, every move after day 400 was counted on day 400, so the last 7 days read far too high. Those days can't be told apart now: start the count again.
    ...(r.dayMovesFrom === undefined && r.day > 400 && r.dayMoves?.length === 400 ? { dayMoves: [], dayMovesFrom: r.day } : { dayMoves: r.dayMoves ?? [] }), reading: r.reading ?? [0, 0, 0, 0], seedlings: r.seedlings ?? [], magic: r.magic ? mended(r.magic.lore && !r.magic.research ? { ...r.magic, lore: 0 } : r.magic) : newMagic(), insight: r.insight ?? newInsight(),
    // Before M3b there were no neighbors, and before M3i there was only the first: the ones missing move in, well away from the student's towns.
    ...(!ruler || (r.rivals && castFor(ruler).every((id) => r.rivals!.some((v) => v.id === id))) ? {} : { rivals: placeRivals(islandOf(r), castFor(ruler), [...towns, ...(r.seedlings ?? []), ...(r.hero ? [r.hero] : [])], monsters, r.rivals ?? [], unpackBits(r.explored)) }),
    // Before M2v, towns had no moods. A realm whose towns are already past the 8th citizen gets BB's first festival free, with time to build a stage.
    festival: r.festival !== undefined ? r.festival : isOpen(r, 'cheer') && towns.some((x) => x.citizens > CONTENT) ? { from: r.day, until: r.day + GIFT_NIGHTS, gift: true } : null,
  };
}
/** How long BB's welcome festival lasts in a realm from before moods. */
export const GIFT_NIGHTS = 7;

export const foodOf = (realm: Realm): Q => Q.fromJSON(realm.food);

/** One store that changed: "3.5 − 2.5", and what it holds now. */
export interface StoreMove { icon: string; name: string; left: string; now: Q }
/** Every store that changed between two moments, gold first. */
export function storesMoved(was: Realm, now: Realm): StoreMove[] {
  const mana = (r: Realm) => Q.int(r.magic?.mana ?? 0);
  return ([['🪙', goldOf(was), goldOf(now), 'gold'], ['🍞', foodOf(was), foodOf(now), 'food'], ['🪵', Q.int(was.wood), Q.int(now.wood), 'wood'],
    ['🪨', Q.int(was.stone), Q.int(now.stone), 'stone'], ['🔮', mana(was), mana(now), 'mana']] as [string, Q, Q, string][])
    .flatMap(([icon, a, b, name]) => { const c = changeText(a, b); return c ? [{ icon, name, left: c.slice(0, c.lastIndexOf(' = ')), now: b }] : []; });
}
/** How the stores changed between two moments, worked out for the student: "🪙 3.5 − 2.5 = 1 gold · 🪵 3 − 2 = 1 wood". */
export const storesText = (was: Realm, now: Realm): string => storesMoved(was, now).map((x) => `${x.icon} ${x.left} = ${num(x.now)} ${x.name}`).join(' · ');

/** The student opened a number to see where it comes from (M3q). */
export function noteLook(r: Realm): Realm {
  const [n, days, last] = r.looks ?? [0, 0, 0];
  return { ...r, looks: [n + 1, days + Number(last !== r.day), r.day] };
}

/** Who walks the map today: the Seedling before the first town, the ruler after. */
export const walker = (realm: Realm): Hex | null => realm.seedling ?? realm.hero;

/** What stops the walker: monster stacks, a neighbor's towns (guards at the gate), and towns for the Seedling (the ruler can walk into towns). */
function blockedFor(realm: Realm): (h: Hex) => boolean {
  const stack = (h: Hex) => !!monsterAt(realm.monsters ?? [], h) || !!rivalTownAt(realm, h) || !!rivalSeedAt(realm, h);
  return realm.seedling ? (h) => !!townAt(realm, h) || stack(h) : stack;
}

/** Every hex the walker can reach this day, with the moves it would cost. The Seedling can't enter a town; the ruler can. */
export function walkerMoves(realm: Realm): Map<number, number> {
  const from = walker(realm);
  if (!from) return new Map();
  return reachable(islandOf(realm), from, realm.movesLeft, blockedFor(realm), stepCosts(realm));
}
/** What a step onto each land costs the ruler: Goat Boots make hills easy, and Fern Striders forests (M3o). A Seedling has no boots. */
export function stepCosts(realm: Realm): Record<Terrain, number> {
  const easy = realm.seedling ? null : easyLand(realm);
  return easy ? { ...MOVE_COST, [easy]: 1 } : MOVE_COST;
}

/** The way the walker goes to a hex it can reach today, hex by hex (for the walk on screen). */
export function walkerPath(realm: Realm, to: Hex): Hex[] {
  const from = walker(realm);
  return from ? pathTo(islandOf(realm), from, to, realm.movesLeft, blockedFor(realm), stepCosts(realm)) : [];
}

/**
 * Monster stacks the ruler can reach today: a stack blocks the way, but the ruler can walk up next
 * to it (`via`) and face it, as long as there are moves left to step onto its hex. Heroes of Might & Magic.
 */
export const monsterMoves = (realm: Realm): Map<number, { cost: number; via: Hex }> => walkUps(realm, realm.monsters.filter((m) => !m.done));
/** Where the ruler would stand to face each of these places today, and what it costs: a place that blocks the way (monsters, a neighbor's town). */
export function walkUps(realm: Realm, places: Hex[]): Map<number, { cost: number; via: Hex }> {
  const out = new Map<number, { cost: number; via: Hex }>();
  if (!realm.hero) return out;
  const isl = islandOf(realm), near = walkerMoves(realm), costs = stepCosts(realm);
  near.set(idx(realm.hero), 0);
  for (const m of places) {
    const step = costs[terrainAt(isl, m)];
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
  for (const i of seen([to], sight(ruler) + (realm.seedling ? 0 : gearSight(realm)))) explored.add(i);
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
  const far = rivalTowns(realm).map((t) => distance(t, h)).sort((a, b) => a - b)[0];
  if (far !== undefined && far < TOWN_SPACING) return `Somebody else already farms this land. Their town is ${far} ${far === 1 ? 'hex' : 'hexes'} away, and a new one needs ${TOWN_SPACING}.`;
  return null;
}

/* ---------------------------------------------------------------- Seedlings from towns [Sean 12/18: "A town grows one"] */

/** A town needs this many citizens to grow a Seedling, which takes 2 of them and some food. A new town starts with those 2. */
export const SEEDLING_NEEDS = 6;

/* ---------------------------------------------------------------- town titles [Sean 12/19] */

/**
 * A town's title follows its citizens, up or down [Sean 12/19: "hamlet, then holdfast, then village,
 * then town, then city, then capitol (if it's your starting town) or megalopolis"]. Since 12/23 there are five,
 * with no Village, one for each of Sean's map pictures [Sean: "5 is plenty"]. The numbers are Claude's: a town
 * grows about one citizen a Harvest Day, so a new title every four or five weeks. A
 * Holdfast at 6 is when a town can grow a Seedling, and a Town at 10 needs only a level 1 hall. The top title is
 * the Capital for the first town.
 */
export const TOWN_TITLES: { min: number; name: string; icon: string }[] = [
  { min: 0, name: 'Hamlet', icon: '🛖' },
  { min: 6, name: 'Holdfast', icon: '🏘️' },
  { min: 10, name: 'Town', icon: '🏰' },
  { min: 15, name: 'City', icon: '🏙️' },
  { min: 20, name: 'Megalopolis', icon: '🌆' },
];
const CAPITAL = { min: 20, name: 'Capital', icon: '👑' };

/** A town's rank from its citizens: 0 (Hamlet) to 4 (Capital or Megalopolis). */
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

/** News when towns change title between two moments of the realm: "Clover Hollow grew into a Town!" */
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
    const citizens = t.citizens - SEEDLING_COST.citizens;
    return { ...t, citizens, jobs: fitJobs(t.jobs, citizens) };
  });
  const t = realm.towns[townIndex];
  const sprout: Sprout = { x: t.x, y: t.y, moves: dayMoves(realm, ruler), from: townIndex, ...(t.people ? { people: t.people } : {}) };
  return { ...realm, towns, food: foodOf(realm).sub(Q.dec(SEEDLING_COST.food)).toJSON(), seedlings: [...(realm.seedlings ?? []), sprout] };
}

/** What stops a Seedling: towns (it can leave its own, but not walk into one) and monster stacks. */
const sproutBlocked = (realm: Realm) => (h: Hex) => !!townAt(realm, h) || !!monsterAt(realm.monsters ?? [], h) || !!rivalTownAt(realm, h) || !!rivalSeedAt(realm, h);

/** A walk to a hex that's too far for today: the moves each day takes, today first. `beside`: the walk ends next to it, because something stands there. */
export interface Trek { days: number[]; beside: boolean; today: Hex } // today: where today's moves end
/**
 * How long the ruler (or a grown Seedling, by number) would take to walk to a hex (M3k) [Sean 12/24, 7:08 PM: "show you how many turns
 * it would take for your ruler to get there"], or null when the student hasn't seen a way there. It's worked out on the real rules:
 * only over land out of the fog, with every day's moves, and a day ends early when the next hex costs more than what's left. The
 * search finds the fewest days, and on the last one the fewest moves.
 */
export function trekTo(realm: Realm, ruler: RulerChoice, to: Hex, sprout?: number): Trek | null {
  const isl = islandOf(realm), s = sprout === undefined ? null : realm.seedlings?.[sprout], from = s ?? walker(realm);
  if (!from) return null;
  const known = exploredSet(realm), blocked = s ? sproutBlocked(realm) : blockedFor(realm), today = s ? s.moves : realm.movesLeft, all = s ? dayMoves(realm, ruler) : rulerMoves(realm, ruler), costs = s ? MOVE_COST : stepCosts(realm), M = Math.max(today, all) + 1;
  const best = new Map<number, number>([[idx(from), 0]]), back = new Map<number, number>(), at: Hex[][] = [[from]]; // a hex's key: days × M + the moves used that day
  for (let k = 0; k < at.length; k++) for (const h of at[k] ?? []) {
    if (best.get(idx(h))! < k) continue;
    const day = Math.floor(k / M), used = k % M;
    for (const n of neighbors(h)) {
      const c = costs[terrainAt(isl, n)], key = used + c <= (day ? all : today) ? k + c : c <= all ? (day + 1) * M + c : Infinity;
      if (!Number.isFinite(key) || key >= (best.get(idx(n)) ?? Infinity) || !known.has(idx(n)) || blocked(n)) continue;
      best.set(idx(n), key); back.set(idx(n), idx(h)); (at[key] ??= []).push(n);
    }
  }
  const beside = !best.has(idx(to)), end = beside ? neighbors(to).filter((n) => best.has(idx(n))).sort((a, b) => best.get(idx(a))! - best.get(idx(b))!)[0] : to;
  if (!end) return null;
  const days: number[] = Array.from({ length: Math.floor(best.get(idx(end))! / M) + 1 }, () => 0);
  let stop = idx(from);
  for (let k: number | undefined = idx(end); k !== undefined; k = back.get(k)) { const key = best.get(k)!, d = Math.floor(key / M); if (!d && key > best.get(stop)!) stop = k; days[d] = Math.max(days[d], key % M); }
  return { days, beside, today: { x: stop % COLS, y: Math.floor(stop / COLS) } };
}

/**
 * A walk that takes more than one day [Sean 12/28: "a planned move to a distant location with your ruler so they move automatically as far
 * towards that as possible each turn until they get there or the player cancels the move. Similar to Heroes movement"]. The place is kept on
 * the ruler (`Realm.goal`) or on a grown Seedling, and every morning's moves go toward it, over whatever way is best by then.
 */
export const goalOf = (realm: Realm, sprout?: number): Hex | undefined => (sprout === undefined ? realm.goal : realm.seedlings?.[sprout]?.goal);
export function setGoal(realm: Realm, to: Hex | null, sprout?: number): Realm {
  const goal = to ? { x: to.x, y: to.y } : undefined;
  return sprout === undefined ? { ...realm, goal } : { ...realm, seedlings: realm.seedlings?.map((s, k) => (k === sprout ? { ...s, goal } : s)) };
}
/** One day's part of that walk: where it ends today, and how many more days are left. `end`: there, next to it (something stands on it), still going, or no way left. */
export interface March { to: Hex; moves: number; left: number; end: 'there' | 'beside' | 'going' | 'stuck' }
export function marchToday(realm: Realm, ruler: RulerChoice, sprout?: number): March | null {
  const goal = goalOf(realm, sprout), from = sprout === undefined ? walker(realm) : realm.seedlings?.[sprout];
  if (!goal || !from || (sprout === undefined && !realm.hero)) return null;
  const t = trekTo(realm, ruler, goal, sprout), here = { x: from.x, y: from.y };
  if (!t) return { to: here, moves: 0, left: 0, end: 'stuck' };
  const left = t.days.length - 1;
  return { to: t.today, moves: t.days[0], left, end: left ? 'going' : t.beside ? 'beside' : 'there' };
}
/** Whether a walk has moves to use now. One that has arrived, or has no way left, needs a last word too. */
export const marchReady = (m: March | null): m is March => !!m && (m.end !== 'going' || m.moves > 0);
/** Walk today's part. The goal goes once it's reached, or once there's no way there. */
export function march(realm: Realm, ruler: RulerChoice, sprout?: number): { realm: Realm; march: March } {
  const m = marchToday(realm, ruler, sprout);
  if (!m) throw new Error('Nobody is on the way anywhere.');
  const moved = m.moves ? (sprout === undefined ? moveWalker(realm, ruler, m.to) : moveSprout(realm, ruler, sprout, m.to)) : realm;
  return { realm: m.end === 'going' ? moved : setGoal(moved, null, sprout), march: m };
}
/** That walk in words, with its sum: "It takes 2 more days to walk here: 8 + 8 + 5 = 21 moves." */
export function trekWords(t: Trek, day: number, who: string): string[] {
  const more = t.days.length - 1, walked = t.days.filter((n) => n > 0), total = walked.reduce((a, b) => a + b, 0), one = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (!more) return [];
  return [`🚶 It takes ${one(more, 'more day')} to walk ${t.beside ? 'up to it' : 'here'}: ${walked.length > 1 ? `${walked.join(' + ')} = ` : ''}${one(total, 'move')}${t.days[0] ? '' : ', starting tomorrow'}.`, `📅 ${who} would get there on day ${day + more}.`];
}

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
  const town: Town = { name, x: s.x, y: s.y, founded: realm.day, citizens: SEEDLING_COST.citizens + (has(ruler.talents, 'beloved') ? 1 : 0), built: ['hall'], hall: 1, jobs: {}, recruits: 0, garrison: emptySlots(), training: null, ...(s.people ? { people: s.people } : {}) };
  return freeWalls({ ...realm, towns: [...realm.towns, town], seedlings: realm.seedlings!.filter((_, i) => i !== k), explored: packBits(explored) }, ruler);
}

export function foundTown(realm: Realm, ruler: RulerChoice, name: string): Realm {
  const h = realm.seedling;
  if (!h) throw new Error('There is no Seedling to plant.');
  const problem = foundingProblem(realm, h);
  if (problem) throw new Error(problem);
  const explored = unpackBits(realm.explored);
  for (const i of seen([h], sight(ruler) + 1)) explored.add(i);
  const town: Town = { name, x: h.x, y: h.y, founded: realm.day, citizens: 4 + (has(ruler.talents, 'beloved') ? 1 : 0), built: ['hall'], hall: 1, jobs: {}, recruits: 0, garrison: emptySlots(), training: null };
  // The ruler steps out of the new town with a full day's moves.
  return { ...realm, seedling: null, hero: { x: h.x, y: h.y }, movesLeft: movesPerDay(ruler), towns: [...realm.towns, town], explored: packBits(explored) };
}

/** Every Bramble town has its hedge, once walls have opened (M2z). */
export const freeWalls = (realm: Realm, ruler: RulerChoice): Realm => {
  const bare = (t: Town | undefined) => !!t && peopleOf(t, ruler) === 'bramble' && !t.built.includes('wall');
  return !isOpen(realm, 'walls') || !realm.towns.some(bare) ? realm
    : { ...realm, towns: realm.towns.map((t) => (bare(t) ? { ...t, built: [...t.built, 'wall' as BuildingId], wall: 1 } : t)), works: realm.works.filter((w) => w.id !== 'wall' || !bare(realm.towns[w.town])) };
};

/* ---------------------------------------------------------------- magic in the economy (spells.ts) */

/**
 * What's at work on every town today: magic, awake or asleep, with its global enchantments (town enchantments
 * live on the towns), and moods once they've opened (M2v), with the nights BB's festival has left.
 */
/** `mist`, `nectar`: a neighbor's spell over the whole world (M3f). They work whether or not the student's own magic is awake. */
export interface MagicView { awake: boolean; globals: SpellId[]; cheer?: Cheer; mist?: true; nectar?: true }
export const NO_MAGIC: MagicView = { awake: false, globals: [] };
export const magicView = (realm: Realm): MagicView => ({
  ...(realm.magic ? { awake: !realm.magic.asleep, globals: realm.magic.globals } : NO_MAGIC),
  ...(realm.towns.length && isOpen(realm, 'cheer') ? { cheer: { nights: nightsLeft(realm.festival, realm.day) } } : {}),
  ...(skyOver(realm, 'mist') ? { mist: true } : {}), ...(skyOver(realm, 'nectar') ? { nectar: true } : {}),
});
/** A town enchantment working in this town today. */
export const enchanted = (t: Town, id: SpellId, m: MagicView): boolean => m.awake && !!t.enchants?.includes(id);
/** A global enchantment working today. */
export const globalOn = (m: MagicView, id: SpellId): boolean => m.awake && m.globals.includes(id);
/** A day's moves for the ruler and Seedlings: Moonlit Roads doubles them (2 more until M5). */
export const dayMoves = (realm: Realm, ruler: RulerChoice): number => { const m = magicView(realm); return movesPerDay(ruler) * (globalOn(m, 'moonlit-roads') ? 2 : 1) - (m.mist ? MIST : 0); };

/** The ruler's own moves a day: everyone's, and what the ruler's boots add (M3o). */
export const rulerMoves = (realm: Realm, ruler: RulerChoice): number => dayMoves(realm, ruler) + (realm.seedling ? 0 : gearMoves(realm));

/** The Capital's palace makes Power like a whole town (M2w): 1 with one, 0 without. */
export const palaces = (realm: Realm): number => realm.towns.filter((t) => t.built.includes('palace')).length;
/** What the realm's Wizard's Towers add to a night's charging (M2w). They need some Casting to work with. */
export const towerCharge = (realm: Realm): number => TOWER_CHARGE * realm.towns.filter((t) => t.built.includes('tower')).length;
/**
 * Each town's Power a day, and the realm's split of it into Mana, Lore and Casting. Whole numbers: 20 a town divides
 * by every piece size. `rest`: the Lore share when no spell is growing, which makes mana instead. Until M3w it piled up out of sight, so a new
 * spell could start nearly grown [Sean 12/28: "the bar immediately filled to 27"]. `charge`: what a night puts into the spell that's charging, the Casting and what the towers add.
 */
/**
 * Room for summons (M3w) [Sean 12/28: "a player can rapidly amass an overpowering army of pixies or spirit bears off three towns of output…
 * balance the magic progression to be more in line with the town progression"]: each town keeps two summoning circles for every level of its Town Hall. A circle holds one casting: three Pixies, a bear or a Treant.
 * Measured with tools/game/magic.ts.
 */
export const CIRCLES = 2;
export const circles = (realm: Realm): number => realm.towns.reduce((n, t) => n + CIRCLES * hallLevel(t), 0);
/** Castings of each summon that are out now: 4 Pixies are two. */
export const summonsOut = (realm: Realm): Map<SpellId, number> => new Map((Object.entries(realmTroops(realm)) as [UnitId, number][]).flatMap(([unit, n]) => { const s = UNITS[unit].summoned ? SPELL_FOR_UNIT[unit] : undefined; return s && n ? [[s, Math.ceil(n / (spell(s)!.count ?? 1))] as const] : []; }));
export const circlesUsed = (realm: Realm): number => [...summonsOut(realm).values()].reduce((a, b) => a + b, 0);
export function powerDay(realm: Realm, ruler?: RulerChoice): { power: number; mana: number; lore: number; cast: number; charge: number; worn: { mana: number; lore: number }; sage: number; rest: number } {
  const m = realm.magic ?? newMagic(), power = POWER_PER_TOWN * (realm.towns.length + palaces(realm)), n = m.split.n;
  const sage = ruler && has(ruler.talents, 'sage') && realm.towns.length ? SAGE_LORE : 0, cast = (power * m.split.cast) / n;
  const worn = realm.towns.length ? { mana: gearMana(realm), lore: gearLore(realm) } : { mana: 0, lore: 0 }; // a ring or a hat with some of its own (M3o)
  const lore = (power * m.split.lore) / n, rest = m.research ? 0 : lore; // with nothing growing, the Lore Tree rests, and its share makes mana (M3w)
  return { power, rest, mana: (power * m.split.mana) / n + worn.mana + rest, lore: m.research ? lore + sage + worn.lore : 0, cast, charge: cast ? cast + towerCharge(realm) : 0, worn, sage };
}

/** The mana a day that enchantments and summons need, spell by spell. A summon's upkeep is for each full set it brings (3 Pixies). */
export function upkeepSum(realm: Realm): Sum {
  const on = new Map<SpellId, number>();
  for (const t of realm.towns) for (const id of t.enchants ?? []) on.set(id, (on.get(id) ?? 0) + 1);
  for (const id of realm.magic?.globals ?? []) on.set(id, (on.get(id) ?? 0) + 1);
  for (const v of realm.rivals ?? []) for (const t of v.towns) for (const id of t.hexes ?? []) on.set(id, (on.get(id) ?? 0) + 1); // the student's hexes (M3g)
  for (const [s, n] of summonsOut(realm)) on.set(s, (on.get(s) ?? 0) + n);
  return sum([...on].map(([id, n]) => { const s = spell(id)!, u = s.upkeep ?? 0; return n === 1 ? plain(s.icon, s.name, u) : times(s.icon, `${n} ${s.name} spells`, n, Q.int(u)); }), 'mana');
}
export const upkeepOf = (realm: Realm): number => upkeepSum(realm).total.floor();
const SPELL_FOR_UNIT: Partial<Record<UnitId, SpellId>> = { pixie: 'pixies', 'spirit-bear': 'spirit-bear', treant: 'treant' };

/* ---------------------------------------------------------------- citizens, food and work */

/** How many citizens of a town have each job; the rest are workers. */
export const jobCount = (t: Town, j: Job): number => t.jobs?.[j] ?? 0;
export const workers = (t: Town): number => t.citizens - (Object.values(t.jobs ?? {}) as number[]).reduce((a, b) => a + b, 0);

const jobParts = (t: Town, of: (j: JobInfo | typeof WORKER) => Q): Part[] => [
  count(WORKER.icon, [WORKER.name, WORKER.plural], workers(t), of(WORKER)),
  ...(Object.keys(JOBS) as Job[]).map((j) => count(JOBS[j].icon, [JOBS[j].name, JOBS[j].plural], jobCount(t, j), of(JOBS[j]))),
];

/** The work a town's citizens do in a day, worked out: each worker 1, each farmer 0.5; Busy Hands adds 2. Its mood scales the total (`townWork`). */
export function workSum(t: Town, m: MagicView = NO_MAGIC): Sum {
  const s = spell('busy-hands')!, all = sum([...jobParts(t, (j) => j.work), ...(enchanted(t, 'busy-hands', m) ? [plain(s.icon, `${s.name} spell`, 2)] : [])], 'work');
  if (!t.hex) return all;
  const c = RIVALS[t.hex.by].ways.casts.hex, less = Q.int(HEX_WORK).gt(all.total) ? all.total : Q.int(HEX_WORK); // a neighbor's hex takes 2 away, and never more than there is (M3f)
  return sum([...all.parts, { ...plain(c.icon, c.name, less), less: true }], 'work');
}
/** A town's mood on the `k`th night from now (0: tonight), or null before moods have opened. */
export const moodIn = (t: Town, m: MagicView, k = 0): Mood | null => (m.cheer ? moodOf(t, m.cheer, k) : null);
/** What a town's mood does to its work: × 1 1/4, × 1 or × 3/4 (mood.ts). */
export const moodTimes = (t: Town, m: MagicView, k = 0): Q => { const x = moodIn(t, m, k); return x ? MOODS[x].times : Q.int(1); };
/** The work a town does in a day, in its mood. A hungry town does half, and nobody there is in the mood for a show. `k`: that many nights from now. */
export const townWork = (t: Town, hungry = false, m: MagicView = NO_MAGIC, k = 0): Q => (hungry ? workSum(t, m).total.div(Q.int(2)) : workSum(t, m).total.mul(moodTimes(t, m, k)));

/** The food a town makes in a day, worked out: workers, farmers (Bountiful Earth gives every farmer 1 more, and Endless Summer 2) and the Town Hall. */
export function foodSum(t: Town, m: MagicView = NO_MAGIC): Sum {
  const extra = Q.int((enchanted(t, 'bountiful-earth', m) ? 1 : 0) + (globalOn(m, 'endless-summer') ? SUMMER : 0)).sub(m.nectar ? Q.dec(NECTAR) : Q.int(0)); // never below 1.5 a farmer
  const made = t.built.map((id) => building(id)).filter((b) => b.makes.food);
  return sum([...jobParts(t, (j) => (j === JOBS.farmer ? j.food.add(extra) : j.food)), ...made.map((b) => plain(b.icon, b.name, b.makes.food!))], 'food');
}
/** The food a town's citizens eat in a day: 1 each. */
export const mealSum = (t: Town): Sum => sum([count('👥', ['citizen', 'citizens'], t.citizens, EATS)], 'food');
export const townFood = (t: Town, m: MagicView = NO_MAGIC): { makes: Q; eats: Q } => ({ makes: foodSum(t, m).total, eats: mealSum(t).total });

/** The whole realm's meal, worked out: the citizens and the troops (summons drink mana instead) [Sean 12/18]. */
export function realmMeal(realm: Realm): Sum {
  const n = realm.towns.reduce((a, t) => a + t.citizens, 0), k = armyEaters(realmTroops(realm));
  const soup = skyOver(realm, 'winter') ? realm.towns.length : 0; // Emperor Peng's Long Winter (M3i)
  return sum([count('👥', ['citizen', 'citizens'], n, EATS), count('🛡️', ['soldier', 'soldiers'], k, EATS), ...(soup ? [count('🍲', ['town’s hot soup', 'towns’ hot soup'], soup, Q.int(WINTER))] : [])], 'food');
}
/** The whole realm's food made in a day, every town's workers and farmers counted together. */
export function realmMakes(realm: Realm): Sum {
  const m = magicView(realm), halls = realm.towns.length, hat = halls ? working(realm).filter((g) => g.food).map((g) => plain(g.icon, g.name, g.food!)) : []; // the Harvest Straw Hat grows some, too (M3o)
  if (halls === 1 && !hat.length) return foodSum(realm.towns[0], m);
  if (halls === 1) return sum([...foodSum(realm.towns[0], m).parts, ...hat], 'food');
  return sum([...together(realm.towns.flatMap((t) => foodSum(t, m).parts.map((p) => (p.names ? p : count(p.icon, [p.what, `${p.what}s`], 1, p.v))))), ...hat], 'food');
}

/** The whole realm's food in a day: what it makes and eats. The difference can go either way. */
export const foodDay = (realm: Realm): { makes: Q; eats: Q } => ({ makes: realmMakes(realm).total, eats: realmMeal(realm).total });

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
  if (change > 0 && job === 'laborer' && jobCount(t, job) >= benches(t)) return `Every workbench is taken: ${BENCHES} × level ${hallLevel(t)} = ${benches(t)}.${nextLevel(t) ? ' A higher Town Hall has more.' : ''}`;
  if (change < 0 && jobCount(t, job) < 1) return `${t.name} has no ${info.plural}.`;
  return null;
}

/** The jobs of a town with fewer citizens now: workers go first, then laborers, then farmers, then entertainers. */
export function fitJobs(jobs: Town['jobs'] | undefined, citizens: number): Town['jobs'] {
  const entertainer = Math.min(jobs?.entertainer ?? 0, citizens), farmer = Math.min(jobs?.farmer ?? 0, citizens - entertainer), laborer = Math.min(jobs?.laborer ?? 0, citizens - entertainer - farmer);
  return { ...(farmer ? { farmer } : {}), ...(laborer ? { laborer } : {}), ...(entertainer ? { entertainer } : {}) };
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

/**
 * The head start for a right foundation, and for Master Builder [Sean 12/18: builds faster]: a day of the town's work
 * each. On a big build (a Town Hall level, the palace), a right foundation does 1/6 of the work instead (M2w).
 */
export function headStart(ruler: RulerChoice, t: Town, quick: boolean, m: MagicView = NO_MAGIC, id?: BuildingId): Q {
  const day = townWork(t, false, m), start = !quick ? Q.int(0) : id && isBig(id) ? partWork(workFor(t, id)) : day;
  return has(ruler.talents, 'master-builder') ? start.add(day) : start;
}

/* ---------------------------------------------------------------- Town Hall levels (M2w, halls.ts) */

/** The Town Hall's next level, as something to build: what it costs, the room it has, and what it opens. */
export function hallUp(t: Town, people?: PeopleId): Building | null {
  const up = nextLevel(t);
  if (!up) return null;
  const { room, cost } = HALLS[up], opens = buildingFor(OPENED_BY[up]!, people).name;
  return { ...building('hall'), cost, text: `${room === null ? 'Room for all the citizens you can feed' : `Room for ${room} citizens`}. ${up === TOP ? `In the Capital, it opens the ${opens}` : `Opens the ${opens}`}.` };
}
const TOP = 4 as Level;
/** The dwelling's second level (M2y): the same spot, a bigger home, and the people's second unit. */
export function grandNest(people?: PeopleId): Building {
  const u = people && UNITS[SECOND_UNIT[people]];
  return { ...building('dwelling'), name: people ? GRAND.name[people] : 'Grand dwelling', icon: u ? u.icon : '🏡', cost: GRAND.cost,
    text: `Trains ${u ? u.plural : 'stronger troops'}, too: ${SECOND_RECRUITS.first} move in, and ${SECOND_RECRUITS.week} more each Harvest Day.` };
}
/** A town's dwelling by name: the Drone Nest, or the Grand Nest once it has grown. */
export const nestName = (t: Town, people: PeopleId): string => (nestLevel(t) > 1 ? GRAND.name[people] : UNITS[firstUnit(people)].home!);
/** The wall's second level (M2z): two shooter towers at its gate. */
export function toweredWall(people?: PeopleId): Building {
  const { n, each } = SHOOTERS;
  return { ...building('wall'), name: people ? WALLS[people].grand : 'Towers', icon: '🏹', cost: TOWERED.cost, text: `Two shooter towers at the gate. They hit raiders every round: ${n} × ${each} = ${Q.dec(each).mul(Q.int(n)).toDecimal(1)}.` };
}
/** A town's wall by name: the Wax Wall, or the Stinger Gate once it has towers. */
export const wallName = (t: Town, people: PeopleId): string => (wallLevel(t) > 1 ? WALLS[people].grand : WALLS[people].name);
/** This building stands here already, and starting it again builds its second level: the dwelling (M2y) or the wall (M2z). */
export const isSecondLevel = (t: Town, id: BuildingId): boolean => (id === 'dwelling' ? hasDwelling(t) : id === 'wall' && wallLevel(t) > 0);
/** Raiders wrecked it, and it isn't back up yet. */
export const isWrecked = (t: Town, id: BuildingId): boolean => !!t.wrecked?.includes(id);
/** What's built when `id` is started in this town: the hall's next level, the dwelling's or the wall's, a wrecked building again, or the building itself. */
export const toBuild = (t: Town, id: BuildingId, people?: PeopleId): Building => (id === 'hall' ? hallUp(t, people) ?? building('hall') : isSecondLevel(t, id) ? (id === 'wall' ? toweredWall(people) : grandNest(people))
  : isWrecked(t, id) ? { ...buildingFor(id, people), cost: { gold: '0', wood: 0, stone: 0 }, text: 'Raiders wrecked it. The foundation still stands, so it’s half the work, and free.' } : buildingFor(id, people));
/** The work it takes: a bigger hall takes more each level. */
export const workFor = (t: Town, id: BuildingId): number => (id === 'hall' ? HALLS[nextLevel(t) ?? TOP].work : isSecondLevel(t, id) ? (id === 'wall' ? TOWERED : GRAND).work : isWrecked(t, id) ? rebuildWork(BUILD_WORK[id]) : BUILD_WORK[id]);
/** The dwelling here can grow: it stands, it hasn't grown, and its day has come. */
export const canGrowNest = (realm: Realm, t: Town): boolean => nestLevel(t) === 1 && isOpen(realm, 'grand');

/** This town's dwelling or wall can go up a level now. */
export const canGrow = (realm: Realm, t: Town, id: BuildingId): boolean => (id === 'dwelling' ? canGrowNest(realm, t) : id === 'wall' && wallLevel(t) === 1 && isOpen(realm, 'walls'));

/** The first town, once it has the citizens to be the Capital. */
export const isCapital = (realm: Realm, townIndex: number): boolean => townIndex === 0 && (realm.towns[0]?.citizens ?? 0) >= CAPITAL_NEEDS;
/** A building this town could have: open by now, and big enough a Town Hall. Only the first town is ever offered the palace. */
export const offered = (realm: Realm, townIndex: number, id: BuildingId, people?: PeopleId): boolean => {
  const t = realm.towns[townIndex], level = LEVEL_FOR[id];
  if (!t || t.built.includes(id)) return !!t;
  if (id === 'wall' && people === 'bramble') return false; // their hedge grows on its own, tonight at the latest: never sell it to them
  return buildingOpen(realm, id) && (!level || hallLevel(t) >= level) && (id !== 'palace' || townIndex === 0);
};

/** True when a town's hall has no room for one more citizen. Until bigger halls open, every hall has room. */
export const isFull = (realm: Realm, t: Town): boolean => { const room = roomFor(t); return isOpen(realm, 'halls') && room !== null && t.citizens >= room; };

/** The big build in this town with a part waiting for the student, if there is one. */
export function partWaiting(realm: Realm, townIndex: number): { w: Works; part: 'beams' | 'roof' } | null {
  for (const w of realm.works) { const part = w.town === townIndex ? partDue(w, realm.day) : null; if (part) return { w, part }; }
  return null;
}

/** The student worked a part's problem. Right: the crew jumps ahead by 1/6 of the work. Either way, that part is done. */
export function facePart(realm: Realm, townIndex: number, right: boolean): Realm {
  const x = partWaiting(realm, townIndex);
  if (!x) throw new Error('No part of a building is waiting here.');
  return { ...realm, works: realm.works.map((w) => {
    if (w !== x.w) return w;
    const need = Q.int(w.need), done = Q.fromJSON(w.done).add(right ? partWork(w.need) : Q.int(0));
    return { ...w, done: (done.gt(need) ? need : done).toJSON(), parts: [...(w.parts ?? []), x.part], partDay: realm.day };
  }) };
}

/* ---------------------------------------------------------------- a night's work [Sean 12/21: one way of making everything] */

/** What a unit in training takes, for the units a dwelling trains. */
export const trainWork = (id: UnitId): Q => Q.int(UNITS[id].work ?? 0);

/** How one night's work is shared out, and what it leaves. */
export interface NightShare {
  /** Work that went to troops, to the building, and what nobody needed. */
  troops: Q; building: Q; spare: Q;
  /** Troops finished tonight (how many, and which), the line after them, and the building's work so far. */
  ready: number; made: Stack[]; training: Training | null; done: Q | null;
}

/**
 * Share out a night's work. The unit in training goes first, one a night while a building is going
 * up, so the troops never stall the crew; then the building; then the next units in line. With no
 * building, all of it goes to the troops. `room`: whether the garrison has a slot for a unit; without one, training waits.
 */
export function shareWork(work: Q, training: Training | null | undefined, w: Pick<Works, 'need' | 'done'> | null, room: (u: UnitId) => boolean = () => true): NightShare {
  const zero = Q.int(0), line = queueOf(training).map((x) => ({ ...x })), made: Stack[] = [];
  let left = work, part = training ? Q.fromJSON(training.done) : zero, ready = 0, troops = zero, building = zero;
  const least = (a: Q, b: Q) => (a.lt(b) ? a : b);
  const feed = (most: number) => {
    while (line.length && room(line[0].unit) && most > 0 && left.gt(zero)) {
      const each = trainWork(line[0].unit), give = least(left, each.sub(part));
      left = left.sub(give); troops = troops.add(give); part = part.add(give);
      if (part.lt(each)) return;
      const same = made.find((x) => x.unit === line[0].unit);
      if (same) same.count++; else made.push({ unit: line[0].unit, count: 1 });
      ready++; most--; part = zero;
      if (!--line[0].n) line.shift();
    }
  };
  feed(w ? 1 : Infinity);
  let done: Q | null = null;
  if (w) {
    const have = Q.fromJSON(w.done), want = Q.int(w.need).sub(have);
    building = want.gt(zero) ? least(left, want) : zero;
    left = left.sub(building);
    done = have.add(building);
    feed(Infinity);
  }
  return { troops, building, spare: left, ready, made, training: lineOf(line, part), done };
}
/** Everyone in line, in order: the kind being trained now, then the others. */
export const queueOf = (t: Training | null | undefined): { unit: UnitId; n: number }[] => (t ? [{ unit: t.unit, n: t.n }, ...(t.next ?? [])] : []);
/** A line from its groups, with the work done on the first one. */
const lineOf = ([first, ...next]: { unit: UnitId; n: number }[], done: Q): Training | null => (first ? { ...first, done: done.toJSON(), ...(next.length ? { next } : {}) } : null);

/** The work a town will do tonight: a full day's, halved when hungry, slowed by an event, less what a City already used today. */
export function nightWork(realm: Realm, townIndex: number, hungry = false): Q {
  const t = realm.towns[townIndex], share = realm.workShare ? Q.fromJSON(realm.workShare) : Q.int(1);
  const w = townWork(t, hungry, magicView(realm)).mul(share), used = t.used ? Q.fromJSON(t.used) : Q.int(0);
  return w.gt(used) ? w.sub(used) : Q.int(0);
}

/** The building's share of each night's work until it's done, or null if it never will be (or not within `most` nights). */
function buildNights(night: (k: number) => Q, training: Training | null | undefined, w: Pick<Works, 'need' | 'done'>, most = 200): Q[] | null {
  const out: Q[] = [];
  let line = training, now = { need: w.need, done: w.done };
  for (let k = 0; k < most; k++) {
    const s = shareWork(night(k), line, now);
    out.push(s.building);
    if (!s.done!.lt(Q.int(w.need))) return out;
    if (!night(k + 1).gt(Q.int(0))) return null;
    line = s.training; now = { need: w.need, done: s.done!.toJSON() };
  }
  return null;
}

/**
 * The morning a building should open at the town's pace today (and the end of a festival, if one is on), or null if nobody is working on it.
 * The work of each day's end counts, so a building always takes at least one night.
 */
export function opensOn(realm: Realm, w: Works): number | null {
  const t = realm.towns[w.town], m = magicView(realm), n = buildNights((k) => (k ? townWork(t, false, m, k) : nightWork(realm, w.town)), t.training, w);
  return n ? realm.day + n.length : null;
}

/** The mornings the troops in line should be ready, at the town's pace today. */
export function troopsReady(realm: Realm, townIndex: number): number[] {
  const t = realm.towns[townIndex], m = magicView(realm), out: number[] = [];
  const going = realm.works.find((w) => w.town === townIndex);
  let line = t.training, w: Pick<Works, 'need' | 'done'> | null = going ?? null;
  for (let k = 0; line && k < 200; k++) {
    const after = townWork(t, false, m, k), s = shareWork(k ? after : nightWork(realm, townIndex), line, w);
    for (let j = 0; j < s.ready; j++) out.push(realm.day + k + 1);
    if (k && !after.gt(Q.int(0))) break;
    line = s.training;
    w = w && s.done && s.done.lt(Q.int(w.need)) ? { need: w.need, done: s.done.toJSON() } : null;
  }
  return out;
}

/**
 * What a building would take in this town, starting today: its head start, then its share of each
 * night's work until it's done (null: nobody is free to build). An estimate for the Builder's Yard.
 */
export function buildPlan(ruler: RulerChoice, t: Town, id: BuildingId, quick: boolean, m: MagicView = NO_MAGIC): { head: Q; nights: Q[] } | null {
  const per = (k: number) => townWork(t, false, m, k), need = Q.int(workFor(t, id)), start = headStart(ruler, t, quick, m, id), head = start.gt(need) ? need : start;
  if (!per(0).gt(Q.int(0))) return null;
  const nights = buildNights(per, t.training, { need: workFor(t, id), done: head.toJSON() });
  return nights && { head, nights };
}
export const daysToBuild = (ruler: RulerChoice, t: Town, id: BuildingId, quick: boolean, m: MagicView = NO_MAGIC): number | null => buildPlan(ruler, t, id, quick, m)?.nights.length ?? null;

/** Why this can't be started right now, or null if it can. One building at a time in each town [Sean 12/18]. */
export function buildProblem(realm: Realm, town: Town, b: Building, people?: PeopleId): string | null {
  const ti = realm.towns.indexOf(town), up = nextLevel(town), level = LEVEL_FOR[b.id];
  if (b.id === 'hall' ? !up : isSecondLevel(town, b.id) ? !canGrow(realm, town, b.id) : town.built.includes(b.id)) return b.id === 'hall' ? 'This is the grandest Town Hall there is.' : 'Already built.';
  const going = realm.works.find((w) => ti < 0 || w.town === ti);
  if (going && going.id === b.id) return `Being built: ${percentDone(going)}% done.`;
  if (going) return `The ${goingWords(town, going, people)} is being built. Each town builds one at a time.`;
  if (b.needs && !nextTo(realm, town, b.needs)) return `Needs ${b.needs} next to the town.`;
  if (level && hallLevel(town) < level) return `Needs a level ${level} Town Hall.`;
  const crowd = b.id === 'hall' ? HALLS[up!].citizens : b.id === 'palace' ? CAPITAL_NEEDS : 0;
  if (b.id === 'palace' && ti > 0) return 'Only the Capital can build it.';
  if (town.citizens < crowd) return `Needs ${crowd} citizens: ${crowd} − ${town.citizens} = ${crowd - town.citizens} more.`;
  const short: string[] = [], gold = goldOf(realm), cost = Q.dec(b.cost.gold);
  if (gold.lt(cost)) short.push(`${num(cost)} − ${num(gold)} = ${num(cost.sub(gold))} more gold`);
  if (realm.wood < b.cost.wood) short.push(`${b.cost.wood} − ${realm.wood} = ${b.cost.wood - realm.wood} more wood`);
  if (realm.stone < b.cost.stone) short.push(`${b.cost.stone} − ${realm.stone} = ${b.cost.stone - realm.stone} more stone`);
  return short.length ? `Not enough yet: ${short.length > 1 ? `${short.slice(0, -1).join(', ')}, and ${short.at(-1)}` : short[0]}.` : null;
}

/** Start a building: pay for it now, and the town's work builds it. `quick`: the foundation was right. */
export function build(realm: Realm, ruler: RulerChoice, townIndex: number, id: BuildingId, quick: boolean): Realm {
  const town = realm.towns[townIndex], b = toBuild(town, id, peopleOf(town, ruler));
  const problem = buildProblem(realm, town, b);
  if (problem) throw new Error(problem);
  const need = workFor(town, id), head = headStart(ruler, town, quick, magicView(realm), id);
  const works: Works = { id, town: townIndex, start: realm.day, need, done: head.toJSON(), was: Q.int(0).toJSON(), quick,
    ...(id === 'hall' ? { level: nextLevel(town)! } : isSecondLevel(town, id) ? { level: 2 } : {}), ...(isBig(id) ? { parts: ['foundation' as BigPart], partDay: realm.day } : {}) };
  return {
    ...realm, works: [...realm.works, works], lastBuilt: realm.day,
    gold: goldOf(realm).sub(Q.dec(b.cost.gold)).toJSON(), wood: realm.wood - b.cost.wood, stone: realm.stone - b.cost.stone,
  };
}

/** What's going up, inside a sentence: "the farm", or "the grand nest" while the dwelling grows. */
export const goingWords = (t: Town, w: Pick<Works, 'id'>, people?: PeopleId): string => (w.id === 'dwelling' || w.id === 'wall' ? toBuild(t, w.id, people).name.toLowerCase() : inWords(w.id, people));

/* ---------------------------------------------------------------- recruits and training */

/** The unit a ruler's people train first [Sean 12/19], or a town's own people (M3e). */
export const recruitUnit = (ruler: RulerChoice, t?: Town): UnitId => firstUnit(peopleOf(t, ruler));
/** The people a trained unit comes from. */
const unitPeople = (id: UnitId): PeopleId => UNITS[id].people ?? 'hive';

/** Every stack in the realm: the ruler's army, then each town's garrison. */
export const allSlots = (r: Realm): Slots[] => [r.army, ...r.towns.map((t) => t.garrison)];
/** How many of each unit the realm has, in the army and every garrison (for food and upkeep). */
export const realmTroops = (r: Realm): Army => countsOf(...allSlots(r));
/** The town the ruler stands in, or -1 when the ruler is out on the map [Sean 12/19: the ruler goes to a town to move troops]. */
export const rulerTown = (r: Realm): number => (r.hero ? r.towns.findIndex((t) => t.x === r.hero!.x && t.y === r.hero!.y) : -1);
export const hasDwelling = (t: Town): boolean => t.built.includes('dwelling');
/** This town has a home for its people's unit of that level: the dwelling, the dwelling grown (M2y), a Wizard's Tower, and a level 4 Town Hall (M3r). */
const housed = (t: Town, level: UnitLevel): boolean => hasDwelling(t) && (level === 1 || (level === 2 ? nestLevel(t) > 1 : level === 3 ? t.built.includes('tower') : hallLevel(t) >= 4));
/** And it can train them: the fourth unit's gear is made at a Workshop [Sean 12/27]. */
export const trainsLevel = (t: Town, level: UnitLevel): boolean => housed(t, level) && (level < 4 || t.built.includes('workshop'));
/** The units this town can train, first to fourth. */
export const trainees = (t: Town, people: PeopleId): UnitId[] => TRAINS[people].filter((_u, k) => trainsLevel(t, (k + 1) as UnitLevel));
/** What a unit's home is called in this town, for its recruits: the Drone Nest, the Grand Nest, the Wizard's Tower or the Workshop. */
export const homeName = (t: Town, people: PeopleId, unit: UnitId): string => (levelOf(unit) > 2 ? UNITS[unit].home! : nestName(t, people));
/** Recruits ready for a unit, the most a dwelling has beds for, and the town with some more (or fewer) of them. */
const POOL = { 2: 'elites', 3: 'third', 4: 'fourth' } as const;
const levelFor = (unit: UnitId): UnitLevel => levelOf(unit) || 1;
export const recruitsOf = (t: Town, unit: UnitId): number => { const l = levelFor(unit); return l === 1 ? t.recruits : t[POOL[l]] ?? 0; };
export const bedsFor = (unit: UnitId): number => RECRUITS[levelFor(unit)].most;
export const withRecruits = (t: Town, unit: UnitId, n: number): Town => { const l = levelFor(unit), k = Math.min(bedsFor(unit), n); return l === 1 ? { ...t, recruits: k } : { ...t, [POOL[l]]: k }; };
/** The nearest town with a dwelling, where a trained unit's bed is (-1: no town has one). A second unit's bed is in one that has grown. */
export function nearestDwelling(r: Realm, h: Hex, unit?: UnitId, not = -1): number { // `not`: a town that has just fallen (M3e)
  let best = -1;
  const own = (t: Town) => !unit || !t.people || t.people === unitPeople(unit); // (towns are marked with their people once the realm has two)
  r.towns.forEach((t, i) => { if (i !== not && own(t) && housed(t, unit ? levelFor(unit) : 1) && (best < 0 || distance(t, h) < distance(r.towns[best], h))) best = i; });
  return best;
}

/** Where trained troops go: the town's garrison, or the ruler's army when the garrison is full and the ruler is there. */
export function trainInto(realm: Realm, ruler: RulerChoice, townIndex: number, id: UnitId = recruitUnit(ruler, realm.towns[townIndex])): Place | null {
  const t = realm.towns[townIndex];
  if (!t) return null;
  if (slotFor(t.garrison, id) >= 0) return 'garrison';
  return rulerTown(realm) === townIndex && slotFor(realm.army, id) >= 0 ? 'army' : null;
}

/** Whether a town has a slot waiting for each kind in its line. */
export const roomIn = (realm: Realm, ruler: RulerChoice, townIndex: number) => (u: UnitId): boolean => !!trainInto(realm, ruler, townIndex, u);

/**
 * A City with enough building power trains its first unit of the day at once, and starts the next
 * for tomorrow [Sean 12/21]: rank City or higher, and this morning's citizens can do two units'
 * work. The work counts from `dawn`, so turning everyone into workers for a moment does nothing.
 * Only the people's first unit ("a low-level unit"), with nobody else ahead in the line.
 */
export const CITY_RANK = 3;
export function trainsAtOnce(realm: Realm, ruler: RulerChoice, townIndex: number): boolean {
  const t = realm.towns[townIndex];
  if (!t || townRank(t.citizens) < CITY_RANK || !t.dawn || t.used || queueOf(t.training).some((x) => x.unit !== recruitUnit(ruler, t))) return false;
  const share = realm.workShare ? Q.fromJSON(realm.workShare) : Q.int(1);
  return !Q.fromJSON(t.dawn).mul(share).lt(trainWork(recruitUnit(ruler, t)).mul(Q.int(2)));
}

export function trainProblem(realm: Realm, ruler: RulerChoice, townIndex: number, n: number, id: UnitId = recruitUnit(ruler, realm.towns[townIndex])): string | null {
  const t = realm.towns[townIndex], u = UNITS[id];
  if (!t) return 'There is no town there.';
  if (levelOf(id) === 4 && hasDwelling(t) && !trainees(t, peopleOf(t, ruler)).includes(id)) return `${t.name} needs a level 4 Town Hall and a Workshop to train ${u.plural}.`;
  if (!trainees(t, peopleOf(t, ruler)).includes(id)) return `${t.name} needs ${/^[AEIOU]/.test(u.home!) ? 'an' : 'a'} ${u.home} first. Build one in the Builder’s Yard.`;
  const beds = recruitsOf(t, id);
  if (!Number.isInteger(n) || n < 1 || beds < n) return `The ${homeName(t, peopleOf(t, ruler), id)} in ${t.name} has ${beds} ${beds === 1 ? 'recruit' : 'recruits'} ready. More come every Harvest Day.`;
  const cost = Q.dec(u.cost!).mul(Q.int(n)), gold = goldOf(realm);
  if (gold.lt(cost)) return `Not enough gold: ${n} × ${u.cost} = ${num(cost, 2)}, and the treasury has ${num(gold)}.`;
  if (!trainInto(realm, ruler, townIndex, id)) return `${t.name}’s garrison has no room for ${u.plural}: all ${SLOTS} slots hold other troops. Move a stack to the ruler’s army, or send one home.`;
  return null;
}

/** Trained troops take their place. */
function seat(realm: Realm, ruler: RulerChoice, townIndex: number, n: number, id: UnitId): Realm {
  const into = trainInto(realm, ruler, townIndex, id);
  if (!into || n < 1) return realm;
  if (into === 'army') return { ...realm, army: addTo(realm.army, id, n)! };
  return { ...realm, towns: realm.towns.map((t, i) => (i === townIndex ? { ...t, garrison: addTo(t.garrison, id, n)! } : t)) };
}

/** Put recruits in line to train: paid for now, then the town's work trains them, one after another. `atOnce`: a City had the first one ready right away. */
export function train(realm: Realm, ruler: RulerChoice, townIndex: number, n: number, id: UnitId = recruitUnit(ruler, realm.towns[townIndex])): { realm: Realm; atOnce: boolean } {
  const problem = trainProblem(realm, ruler, townIndex, n, id);
  if (problem) throw new Error(problem);
  const atOnce = id === recruitUnit(ruler, realm.towns[townIndex]) && trainsAtOnce(realm, ruler, townIndex);
  const gold = goldOf(realm).sub(Q.dec(UNITS[id].cost!).mul(Q.int(n))).toJSON();
  let used: string | undefined;
  const towns = realm.towns.map((t, i) => {
    if (i !== townIndex) return t;
    const line = queueOf(t.training).map((x) => ({ ...x })), last = line.at(-1), done = t.training ? Q.fromJSON(t.training.done) : Q.int(0), x = withRecruits(t, id, recruitsOf(t, id) - n);
    if (last?.unit === id) last.n += n; else line.push({ unit: id, n }); // first come, first trained
    if (!atOnce) return { ...x, training: lineOf(line, done) };
    used = trainWork(id).sub(done).toJSON();
    return { ...x, used, training: line[0].n > 1 ? lineOf([{ ...line[0], n: line[0].n - 1 }], Q.int(0)) : null };
  });
  const next: Realm = { ...realm, gold, towns };
  return { realm: atOnce ? seat(next, ruler, townIndex, 1, id) : next, atOnce };
}

/** Take the last one out of line: all its gold back, and it's a recruit again. (The only one in line loses the work done on it.) */
export function untrain(realm: Realm, ruler: RulerChoice, townIndex: number): Realm {
  const t = realm.towns[townIndex];
  if (!t?.training) throw new Error('Nobody is in training there.');
  const line = queueOf(t.training).map((x) => ({ ...x })), last = line.at(-1)!, unit = last.unit;
  void ruler;
  if (!--last.n) line.pop();
  return {
    ...realm, gold: goldOf(realm).add(Q.dec(UNITS[unit].cost!)).toJSON(),
    towns: realm.towns.map((x, i) => (i === townIndex ? { ...withRecruits(x, unit, recruitsOf(x, unit) + 1), training: lineOf(line, Q.fromJSON(t.training!.done)) } : x)),
  };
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
 * growth]. Trained soldiers give back half of what they cost, kept to copper, and go back to the
 * nearest dwelling's recruits (up to 9), so they can train again. Wanderers who joined, and event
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
 * Send n troops of a stack home. Trained ones go back to the recruits of the nearest town with a
 * dwelling (the garrison's own town, if it has one), up to 9; `town` is null if that was full.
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
  const from = at.place === 'garrison' ? realm.towns[townIndex] : realm.hero ?? realm.towns[0];
  const hi = UNITS[id].cost && from ? nearestDwelling(realm, from, id) : -1;
  if (hi >= 0 && recruitsOf(towns[hi], id) < bedsFor(id)) {
    town = towns[hi].name;
    towns = towns.map((t, i) => (i === hi ? withRecruits(t, id, recruitsOf(t, id) + n) : t));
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
  if (!realm.towns.length || !isOpen(realm, 'lore')) return { magic: m0, towns, army, news }; // no Power until the Lore Tree sprouts (M2q)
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
  // Lore grows the spell being researched. Nothing is left over when it blooms: the next one starts at 0 (M4e) [Sean 12/30: "leftover lore is still saved; cut that entirely"].
  m.lore += p.lore;
  const r = m.research ? spell(m.research) : undefined;
  if (r && m.lore >= loreFor(m, r)) {
    m.lore = 0;
    m.known.push(r.id);
    m.fresh.push(r.id);
    m.research = null;
    news.push(`🌳 The Lore Tree bloomed! ${r.name} is waiting in your spellbook.`);
  }
  // Casting fills the charge.
  const c = m.charging;
  if (c) {
    const done = c.done + p.charge;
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
      } else if (s.kind === 'across') m.sent = true;
      else if (s.kind === 'hex') m.hexed = { spell: s.id, on: c.on! };
      else if (s.kind === 'global' && !m.globals.includes(s.id)) {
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
 * Day 4's news names only what the first town's land can have, and where else the wood or stone comes from (M3v) [Sean 12/28: "what happens
 * if a player's starting town has access to only one or neither of those options?"]. Measured on 300 maps at the suggested spot: 1 in 5
 * has neither, half have just one, and a sawmill is in view on day 1 on 298 of them.
 */
export function goodsNews(realm: Realm): string {
  const t = realm.towns[0], forest = nextTo(realm, t, 'forest'), hills = nextTo(realm, t, 'hills');
  if (forest && hills) return OPENINGS.goods.news;
  if (forest) return '✨ New in the Builder’s Yard: the lumber camp. A quarry needs hills next door, so claim a stone pit on the map instead.';
  if (hills) return '✨ New in the Builder’s Yard: the quarry. A lumber camp needs forest next door, so claim a sawmill on the map instead.';
  return `✨ Now you can gather wood and stone. No forest or hills touch ${t.name}, so claim a sawmill and a stone pit on the map.`;
}

/**
 * What brings in gold, wood and stone each day, source by source: buildings, spells and claimed
 * spots. End Day adds the totals, the top bar shows them as ▲ [Sean 12/19], and the ledger shows
 * the sums themselves, so all three always agree.
 */
export function goodsSums(realm: Realm): { gold: Sum; wood: Sum; stone: Sum } {
  const mv = magicView(realm), parts: Record<'gold' | 'wood' | 'stone', Part[]> = { gold: [], wood: [], stone: [] };
  const add = (good: 'gold' | 'wood' | 'stone', icon: string, n: number, each: string, one: string, many: string) => {
    if (n) parts[good].push(n === 1 ? plain(icon, one, each) : times(icon, `${n} ${many}`, n, each));
  };
  for (const b of BUILDINGS) {
    const n = realm.towns.filter((t) => t.built.includes(b.id)).length, name = b.name.toLowerCase();
    for (const good of ['gold', 'wood', 'stone'] as const) if (b.makes[good]) add(good, b.icon, n, String(b.makes[good]), name, `${name}s`.replace('quarrys', 'quarries'));
  }
  const pollen = realm.towns.filter((t) => enchanted(t, 'golden-pollen', mv)).length, song = realm.towns.filter((t) => enchanted(t, 'stonesong', mv)).length;
  add('gold', spell('golden-pollen')!.icon, pollen, '0.5', 'Golden Pollen spell', 'Golden Pollen spells');
  add('gold', spell('magpie-moon')!.icon, (realm.rivals ?? []).reduce((n, v) => n + v.towns.filter((t) => hexOn(realm, t, 'magpie-moon')).length, 0), MAGPIES, 'Magpie Moon hex', 'Magpie Moon hexes'); // from rivals' towns (M3g)
  add('wood', spell('stonesong')!.icon, song, '1', 'Stonesong spell', 'Stonesong spells');
  add('stone', spell('stonesong')!.icon, song, '1', 'Stonesong spell', 'Stonesong spells');
  const mine = sites(realm).filter((x) => isClaimed(realm, x));
  for (const kind of Object.keys(SITE_INFO) as SiteKind[]) {
    const i = SITE_INFO[kind];
    add(i.makes, i.icon, mine.filter((x) => x.kind === kind).length, String(i.perDay), i.name.toLowerCase(), `${i.name.toLowerCase()}s`);
  }
  for (const g of working(realm)) for (const good of ['gold', 'wood'] as const) if (g[good]) add(good, g.icon, 1, String(g[good]), g.name, g.name); // what the ruler wears (M3o)
  // Count Antonio's toll (M3i) comes out of the day's gold, and there's none on a realm that makes less than that.
  if (skyOver(realm, 'toll') && !sum(parts.gold, 'gold').total.lt(Q.dec(TOLL))) parts.gold.push({ ...plain('🎩', 'the Count’s toll', TOLL), less: true });
  return { gold: sum(parts.gold, 'gold'), wood: sum(parts.wood, 'wood'), stone: sum(parts.stone, 'stone') };
}

/** What the realm brings in each day besides food, exactly. */
export function goodsDay(realm: Realm): { gold: Q; wood: number; stone: number } {
  const g = goodsSums(realm);
  return { gold: g.gold.total, wood: g.wood.total.floor(), stone: g.stone.total.floor() };
}

/** The mana a day: what the power split makes, and what enchantments and summons use. */
export const manaDay = (realm: Realm, ruler: RulerChoice): { makes: number; uses: number } => ({ makes: powerDay(realm, ruler).mana, uses: upkeepOf(realm) });

/** What a night's goods did to the stores, worked out: "🪵 Wood: 3 + 2 from the lumber camp = 5." */
function storeNews(icon: string, name: string, had: Q, got: Sum): string | null {
  if (!got.total.gt(Q.int(0))) return null;
  const from = got.parts.map((p) => (p.n && p.each ? `${p.what} × ${num(p.each)}` : `${num(p.v)} from the ${p.what}`));
  return `${icon} ${name}: ${num(had)} + ${from.join(' + ')} = ${num(had.add(got.total))}.`;
}

/**
 * End the day: the towns eat, every building and spot brings in its goods, the towns' work goes
 * into their troops and buildings, the ruler rests, and the next day begins. If the stores can't
 * cover the meal, they empty and the towns were hungry: they did half their work today. Nobody
 * leaves [Sean 12/18]. The news shows each sum [Sean 12/21].
 */
export function endDay(realm: Realm, ruler: RulerChoice): DayEnd {
  const goods = goodsSums(realm), mv = magicView(realm), news: string[] = [];
  const share = realm.workShare ? Q.fromJSON(realm.workShare) : Q.int(1); // an event can slow tonight's work
  const meal = foodDay(realm), had = foodOf(realm), after = had.add(meal.makes);
  const hungry = after.lt(meal.eats);
  const food = hungry ? Q.int(0) : after.sub(meal.eats);
  if (realm.towns.length) news.push(hungry
    ? `🍞 Food: ${num(had)} + ${num(meal.makes)} made = ${num(after)}, and everyone eats ${num(meal.eats)}. The food ran out, so hungry towns did half their work.`
    : `🍞 Food: ${num(had)} + ${num(meal.makes)} made − ${num(meal.eats)} eaten = ${num(food)}.`);
  news.push(...[storeNews('🪙', 'Gold', goldOf(realm), goods.gold), storeNews('🪵', 'Wood', Q.int(realm.wood), goods.wood), storeNews('🪨', 'Stone', Q.int(realm.stone), goods.stone)].filter((x): x is string => !!x));
  const day = realm.day + 1;
  // Each town's work goes into the troops in training and its building; what has all its work is ready this morning.
  let next: Realm = { ...realm, towns: realm.towns.map((t) => ({ ...t, built: [...t.built] })) };
  const opened: Opened[] = [...realm.opened], works: Works[] = [];
  realm.towns.forEach((t, i) => {
    const mine = realm.works.filter((w) => w.town === i), w = mine[0] ?? null;
    works.push(...mine.slice(1)); // (only saves from before M1i could have two going up)
    if (!w && !t.training) return;
    const work = nightWork(realm, i, hungry), full = townWork(t, false, mv);
    const s = shareWork(work, t.training, w, roomIn(realm, ruler, i));
    const slow = hungry ? share.mul(Q.of(1, 2)) : share;
    const usual = hungry ? workSum(t, mv).total : full; // a hungry town does half of its citizens' work, whatever its mood
    if (slow.lt(Q.int(1))) news.push(`🔨 ${t.name} did ${slow.toFraction()} of its work: ${slow.toFraction()} × ${num(usual)} = ${num(usual.mul(slow))}.`);
    const u = UNITS[t.training?.unit ?? recruitUnit(ruler, t)], what = w ? goingWords(t, w, peopleOf(t, ruler)) : '';
    if (w && s.troops.gt(Q.int(0)) && s.building.gt(Q.int(0))) news.push(`🔨 ${t.name}’s work: ${num(s.troops)} for training + ${num(s.building)} for the ${what} = ${num(s.troops.add(s.building))}.`);
    if (t.training) {
      const was = Q.fromJSON(t.training.done), each = trainWork(t.training.unit);
      next.towns[i].training = s.training;
      const stuck = s.training && !trainInto(realm, ruler, i, s.training.unit) ? UNITS[s.training.unit] : null;
      if (stuck) news.push(`${stuck.icon} Training waits in ${t.name}: its garrison has no slot for a ${stuck.name}.`);
      s.made.forEach(({ unit, count }, k) => {
        const m = UNITS[unit], one = trainWork(unit), had = k ? Q.int(0) : was; // only the first in line had a start
        const into = trainInto(next, ruler, i, unit) === 'army' ? 'the ruler’s army' : `${t.name}’s garrison`;
        next = seat(next, ruler, i, count, unit);
        news.push(count === 1 ? `${m.icon} A ${m.name} is ready in ${into}: ${num(had)} + ${num(one.sub(had))} = ${num(one)} of ${num(one)} work.`
          : `${m.icon} ${count} ${m.plural} are ready in ${into}: ${count} × ${num(one)} = ${num(one.mul(Q.int(count)))} work.`);
      });
      if (!s.ready && s.troops.gt(Q.int(0))) news.push(`${u.icon} A ${u.name} in training in ${t.name}: ${num(was)} + ${num(s.troops)} = ${num(was.add(s.troops))} of ${num(each)} work.`);
    }
    if (w) {
      const was = Q.fromJSON(w.done), done = s.done!, most = Q.int(w.need), so = done.gt(most) ? most : done;
      // A part's right answer (or Madam Bo) can finish the work before the night does.
      const line = s.building.gt(Q.int(0)) ? `🔨 The ${what} in ${t.name}: ${num(so.sub(s.building))} + ${num(s.building)} = ${num(so)} of ${w.need} work` : `🔨 The ${what} in ${t.name} has all ${w.need} of its work done`;
      if (done.lt(most)) { works.push({ ...w, was: was.toJSON(), done: done.toJSON() }); if (s.building.gt(Q.int(0))) news.push(`${line}.`); return; }
      const grew = isSecondLevel(t, w.id); // the dwelling's second level (M2y), or the wall's (M2z)
      if (isWrecked(t, w.id)) next.towns[i].wrecked = t.wrecked!.filter((b) => b !== w.id); // back up again
      if (w.id === 'hall') next.towns[i].hall = w.level ?? hallLevel(t) + 1; else if (grew && w.id === 'wall') next.towns[i].wall = 2; else if (grew) Object.assign(next.towns[i], { nest: 2, elites: Math.min(SECOND_RECRUITS.most, (t.elites ?? 0) + SECOND_RECRUITS.first) }); else next.towns[i].built.push(w.id);
      if (w.id === 'dwelling' && !grew) next.towns[i].recruits = Math.min(MAX_RECRUITS, next.towns[i].recruits + STARTING_RECRUITS); // its first recruits move in
      opened.push({ id: w.id, town: i, from: shownAt(progress(w)) });
      news.push(`${line}. ${w.id === 'hall' ? `It’s level ${next.towns[i].hall} now!` : 'It’s finished!'}`);
    }
  });
  const isl = islandOf(realm), siteHexes = sites(realm);
  const sprouts = realm.seedlings ?? [];
  const ward = globalOn(mv, 'aurora-ward'); // wanderers never step next to your towns or Seedlings
  const near = (h: Hex, p: Hex) => ward ? distance(h, p) <= 1 : h.x === p.x && h.y === p.y;
  const monsters = moveWanderers(isl, realm.monsters, day, (h) => realm.towns.some((t) => near(h, t)) || !!rivalTownAt(realm, h) || !!rivalSeedAt(realm, h) || (!!realm.hero && realm.hero.x === h.x && realm.hero.y === h.y) || siteHexes.some((x) => x.x === h.x && x.y === h.y) || sprouts.some((s) => near(h, s)));
  // Magic: power becomes mana, Lore and Casting; upkeep; research; the charge.
  const night = magicNight(next, ruler);
  news.push(...night.news);
  const moves = dayMoves({ ...realm, magic: night.magic }, ruler), boots = gearMoves({ ...realm, day }); // (what went on today counts from this morning)
  next = {
    ...next, day, towns: night.towns, works, opened, monsters, food: food.toJSON(), wood: realm.wood + goods.wood.total.floor(), stone: realm.stone + goods.stone.total.floor(),
    gold: goldOf(realm).add(goods.gold.total).toJSON(), movesLeft: walker(realm) ? moves + (realm.seedling ? 0 : boots) : 0, workShare: undefined,
    seedlings: sprouts.map((s) => ({ ...s, moves })), magic: night.magic, army: night.army,
    report: 'done', harvest: isHarvestDay(day) && realm.towns.length ? 'waiting' : 'none', news,
  };
  // Soldiers who were knocked silly with no bed to go to (M5h) are back on their feet.
  const still: Army = {};
  for (const [id, n] of Object.entries(realm.dizzy ?? {}) as [UnitId, number][]) {
    const had = countsOf(next.army)[id] ?? 0, into = addTo(next.army, id, n), u = UNITS[id];
    if (!into) { still[id] = n; continue; }
    next.army = into;
    news.push(`${u.icon} Back on their feet: ${had} + ${n} = ${had + n} ${had + n === 1 ? u.name : u.plural} in your army.`);
  }
  if (realm.dizzy) next.dizzy = Object.keys(still).length ? still : undefined;
  // A Wizard's Tower brings the people's third unit, and a level 4 Town Hall with a Workshop the fourth (M3r) [Sean 12/27].
  next.towns = next.towns.map((t) => {
    let x = t;
    for (const level of [3, 4] as const) {
      if (!trainsLevel(t, level) || t[POOL[level]] !== undefined) continue;
      const u = UNITS[TRAINS[peopleOf(t, ruler)][level - 1]], n = RECRUITS[level].first;
      x = { ...x, [POOL[level]]: n };
      news.push(`${u.icon} ${n === 1 ? `A ${u.name}` : `${n} ${u.plural}`} moved into ${t.name}, ready to train.`);
    }
    return x;
  });
  // Something new this morning (M2q): its own line, first.
  const fresh = openedToday(realm, next), gift = fresh.reduce((q, f) => q.add(Q.dec(OPENINGS[f].gold ?? '0')), Q.int(0)), had2 = goldOf(next);
  if (gift.gt(Q.int(0))) next.gold = had2.add(gift).toJSON();
  news.unshift(...fresh.map((f) => (f === 'goods' ? goodsNews(next) : (f === 'antonio' || f === 'peng') && !next.rivals?.some((v) => v.id === f) ? '✨ A new flag is flying, far away. Another ruler is out there!' : OPENINGS[f].news)), ...(gift.gt(Q.int(0)) ? [`🪙 Rusty chips in for them: ${num(had2)} + ${num(gift)} = ${num(goldOf(next))} gold.`] : []));
  // A Bramble town's thorn hedge grows on its own [Sean 12/23: "Bramble towns get walls for free"].
  const hedged = freeWalls(next, ruler);
  hedged.towns.forEach((t, i) => { if (t !== next.towns[i]) opened.push({ id: 'wall', town: i, from: 0 }), news.push(`🌿 A thorn hedge grew across the front of ${t.name} overnight, all on its own.`); });
  next.towns = hedged.towns;
  // Dawn: what each town's citizens can do today, counted before anyone changes jobs [Sean 12/21: no switching trick].
  const morning = magicView(next);
  next.towns = next.towns.map((t) => { const mood = moodIn(t, morning); return { ...t, dawn: townWork(t, false, morning).toJSON(), used: undefined, ...(mood ? { mood } : {}) }; });
  if (mv.cheer && !morning.cheer?.nights && mv.cheer.nights) news.push('🎪 BB’s festival is over. What a party!');
  news.push(...moodNews(realm.towns.map((t) => t.mood ?? moodIn(t, mv)), next, morning));
  if (!hungry && runsOutTonight(next)) news.push('Food runs low: tonight’s meal will empty the stores.');
  if (next.harvest === 'waiting') news.push('Today is Harvest Day. Taxes are ready to collect.');
  return { realm: { ...next, news }, news };
}

/** A whole extra day of work in every town, right now (the time bubble). A building with all its work opens in the morning, as always. */
export function extraDay(realm: Realm, ruler: RulerChoice): DayEnd {
  let next: Realm = { ...realm, towns: realm.towns.map((t) => ({ ...t })), works: realm.works.map((w) => ({ ...w })) };
  const news: string[] = [];
  realm.towns.forEach((t, i) => {
    const w = next.works.find((x) => x.town === i) ?? null;
    if (!w && !t.training) return;
    const s = shareWork(townWork(t, false, magicView(realm)), t.training, w, roomIn(realm, ruler, i));
    if (w) w.done = s.done!.toJSON();
    if (!t.training) return;
    next.towns[i].training = s.training;
    for (const { unit, count } of s.made) {
      const u = UNITS[unit];
      next = seat(next, ruler, i, count, unit);
      news.push(`${u.icon} ${count === 1 ? `A ${u.name} is` : `${count} ${u.plural} are`} ready in ${t.name}.`);
    }
  });
  return { realm: next, news };
}

/** Harvest Day, after the taxes: talents pay out, and well-fed towns grow. */
export function harvest(realm: Realm, ruler: RulerChoice, taxes: Q): DayEnd {
  const had = goldOf(realm), news = [`🪙 The tax collectors: ${num(had)} + ${num(taxes)} = ${num(had.add(taxes))} gold.`];
  let gold = had.add(taxes), food = foodOf(realm);
  for (const t of realm.towns) { // the mood each town woke up in scales what its citizens usually pay (M2v)
    const mood = isOpen(realm, 'cheer') ? t.mood ?? moodIn(t, magicView(realm)) : null;
    if (mood !== 'joyful' && mood !== 'gloomy') continue;
    const part = taxQuarter(t), up = mood === 'joyful', after = up ? gold.add(part) : gold.sub(part);
    news.push(`${MOODS[mood].icon} ${t.name} woke up ${mood}. Its taxes are usually ${t.citizens} × ${num(TAX_EACH)} = ${num(usualTax(t))}, and 1/4 × ${num(usualTax(t))} = ${num(part)} ${up ? 'more came in' : 'stayed home'}: ${num(gold)} ${up ? '+' : '−'} ${num(part)} = ${num(after)} gold.`);
    gold = after;
  }
  if (has(ruler.talents, 'coin-keeper')) { news.push(`🪙 Coin Keeper: ${num(gold)} + 0.5 = ${num(gold.add(Q.dec('0.5')))} gold.`); gold = gold.add(Q.dec('0.5')); }
  if (has(ruler.talents, 'green-thumb')) { news.push(`🌾 Green Thumb: ${num(food)} + 3 = ${num(food.add(Q.int(3)))} food.`); food = food.add(Q.int(3)); }
  const towns = realm.towns.map((t) => ({ ...t, recruits: hasDwelling(t) ? Math.min(MAX_RECRUITS, t.recruits + RECRUITS_PER_HARVEST) : t.recruits, ...Object.fromEntries(([2, 3, 4] as const).filter((l) => (l === 2 ? nestLevel(t) > 1 : t[POOL[l]] !== undefined && trainsLevel(t, l))).map((l) => [POOL[l], Math.min(RECRUITS[l].most, (t[POOL[l]] ?? 0) + RECRUITS[l].week)])) }));
  for (const people of [ruler.people, ruler.people === 'hive' ? 'bramble' : 'hive'] as const) { // a line for each people's troops: a captured town keeps training its own (M3e)
    TRAINS[people].forEach((id, k) => {
      const at = towns.map((t, i) => ({ t, was: recruitsOf(realm.towns[i], id), now: recruitsOf(t, id) })).filter((x) => peopleOf(x.t, ruler) === people && (k < 2 ? trainsLevel(x.t, (k + 1) as UnitLevel) : x.now > 0));
      if (at.length) news.push(`${UNITS[id].icon} New recruits: ${at.map(({ t, was, now }) => (now > was ? `${was} + ${now - was} = ${now} in ${t.name}` : k ? `${t.name} has all it has beds for, ${was}` : `${t.name}’s ${nestName(t, people)} is full, with ${was}`)).join('; ')}.`);
    });
  }
  const mv = magicView(realm), ward = globalOn(mv, 'aurora-ward');
  if (realm.monsters.some((m) => m.kind === 'wanderer' && !m.done)) news.push(ward ? 'Aurora Ward: the wandering bands didn’t grow.' : 'The wandering monsters grew bolder: each band has one more.');
  for (const t of towns) {
    if (isFull(realm, t)) { // the hall has to catch up first (M2w)
      const up = nextLevel(t)!, more = HALLS[up].room;
      news.push(`🏛️ ${t.name} is full: its level ${hallLevel(t)} Town Hall has room for ${roomFor(t)} citizens. Level ${up} has room for ${more === null ? 'all you can feed' : more}.`);
      continue;
    }
    const fest = enchanted(t, 'blossom-festival', mv), need = Q.int(t.citizens * (fest ? 1 : 2)); // Blossom Festival: half the usual food
    const rule = `${t.name} needs ${t.citizens} citizens × ${fest ? 1 : 2} = ${num(need)} food in the stores to grow`;
    if (!food.lt(need)) {
      const eaten = Q.int(t.citizens);
      news.push(`👥 ${t.name} grew: ${t.citizens} + 1 = ${t.citizens + 1} citizens. The welcome feast: ${num(food)} − ${num(eaten)} = ${num(food.sub(eaten))} food.`);
      food = food.sub(eaten); t.citizens += 1;
    } else news.push(`👥 ${rule}. They have ${num(food)}: ${num(need)} − ${num(food)} = ${num(need.sub(food))} more to go.`);
  }
  if (isOpen(realm, 'cheer')) for (const [i, t] of towns.entries()) if (t.citizens === CONTENT + 1 && realm.towns[i].citizens === CONTENT) news.push(`🎭 ${t.name} has ${t.citizens} citizens now, and the first ${CONTENT} are content on their own: ${t.citizens} − ${CONTENT} = ${t.citizens - CONTENT} needs cheering up.`);
  const grown: Realm = { ...realm, gold: gold.toJSON(), food: food.toJSON(), towns, monsters: ward ? realm.monsters : growWanderers(realm.monsters), harvest: 'done' };
  return { realm: grown, news: [...news, ...titleNews(realm, grown)] };
}

/** Pay a reward (or a share of one) into the treasury. */
/* ---------------------------------------------------------------- moods and BB's festivals (M2v, mood.ts) */

/** News when a town's mood changed overnight. */
function moodNews(was: (Mood | null)[], now: Realm, m: MagicView): string[] {
  return now.towns.flatMap((t, i) => {
    const a = was[i], b = moodIn(t, m);
    if (!b || !a || a === b) return [];
    const { icon } = MOODS[b], need = cheerNeeded(t);
    return [b === 'gloomy' ? `${icon} ${t.name} is gloomy: ${need} of its citizens ${need === 1 ? 'needs' : 'need'} cheering up, and it isn’t making enough cheer.` : `${icon} ${t.name} is ${b} today.`];
  });
}

/** Everyone a festival has to entertain. */
export const realmCitizens = (realm: Realm): number => realm.towns.reduce((n, t) => n + t.citizens, 0);
/** The most a festival can cost: 0.3 gold for each citizen. */
export const festivalMost = (realm: Realm): Q => FEST_HIGH.mul(Q.int(realmCitizens(realm)));

/** Why BB can't throw a festival now, or null. One at a time, and a week from one to the next. */
export function festivalProblem(realm: Realm): string | null {
  if (!realm.towns.length || !isOpen(realm, 'festival')) return 'BB isn’t ready for a festival yet.';
  const f = realm.festival, most = festivalMost(realm), gold = goldOf(realm), crowd = realmCitizens(realm);
  if (nightsLeft(f, realm.day)) return `BB’s festival is on until day ${f!.until}.`;
  if (f && !f.gift && realm.day < f.from + FEST_REST) return `BB is resting that big voice. The next festival can start on day ${f.from + FEST_REST}.`;
  if (crowd < FEST_CROWD) return `BB needs a crowd of ${FEST_CROWD} citizens, and the realm has ${crowd}.`;
  if (gold.lt(most)) return `Not enough gold yet. It can cost up to ${crowd} × ${num(FEST_HIGH)} = ${num(most)}: ${num(most)} − ${num(gold)} = ${num(most.sub(gold))} more.`;
  return null;
}

/** Pay for a festival: every town dances tonight and for the next two nights. */
export function holdFestival(realm: Realm, price: Q): Realm {
  const problem = festivalProblem(realm);
  if (problem) throw new Error(problem);
  return { ...realm, gold: goldOf(realm).sub(price).toJSON(), festival: { from: realm.day, until: realm.day + FEST_NIGHTS } };
}

/* ---------------------------------------------------------------- Hank's market */

/**
 * Hank's market (design doc §3, §8): one trade a day in each good, wood, stone and food. He sells wood and
 * stone and, since M2s, buys them too [Sean 12/22: "The caravan should also allow the sale of stone/lumber
 * instead of only allowing the purchase of those two resources"]; food he only buys. One trade a good a day
 * keeps the day's three trades, and their three different skills, as they were. He always pays less for a
 * piece than he asks for one, so buying to sell again never pays (a test checks).
 * Hank's caravan comes every Harvest Day; a town with a Market can trade every day.
 */
export type Good = 'wood' | 'stone' | 'food';
export type TradeId = 'wood' | 'stone' | 'sell-wood' | 'sell-stone' | 'food';
export interface Trade { good: Good; verb: 'buy' | 'sell'; amount: number; icon: string; band: string }
export const TRADES: Record<TradeId, Trade> = {
  wood: { good: 'wood', verb: 'buy', amount: 4, icon: '🪵', band: '2' }, // offers come to 2.something gold
  'sell-wood': { good: 'wood', verb: 'sell', amount: 5, icon: '🪵', band: '1' },
  stone: { good: 'stone', verb: 'buy', amount: 3, icon: '🪨', band: '3' },
  'sell-stone': { good: 'stone', verb: 'sell', amount: 4, icon: '🪨', band: '1' },
  food: { good: 'food', verb: 'sell', amount: 6, icon: '🍞', band: '1' },
};
export const GOODS_TRADED: Good[] = ['wood', 'stone', 'food'];
/** The trades in one good: buying it, selling it, or both. */
export const tradesIn = (good: Good): TradeId[] => (Object.keys(TRADES) as TradeId[]).filter((k) => TRADES[k].good === good);

export const marketOpen = (realm: Realm): boolean =>
  realm.towns.length > 0 && (isHarvestDay(realm.day) || realm.towns.some((t) => t.built.includes('market')));

export const tradedToday = (realm: Realm, good: Good) => realm.traded.day === realm.day && realm.traded.kinds.includes(good);

/** What the stores hold of a good, exactly. */
export const stored = (realm: Realm, good: Good): Q => (good === 'food' ? foodOf(realm) : Q.int(realm[good]));

/** Why this trade can't happen now, or null. `dearest`: the higher of Hank's two offers (a miss pays it). */
export function tradeProblem(realm: Realm, _ruler: RulerChoice, id: TradeId, dearest: Q): string | null {
  const t = TRADES[id];
  if (!marketOpen(realm)) return 'Hank’s caravan comes on Harvest Day. A town with a Market can trade every day.';
  if (tradedToday(realm, t.good)) return 'Already traded today. Hank has more tomorrow.';
  if (t.verb === 'buy' && goldOf(realm).lt(dearest)) return 'Not enough gold for this trade yet.';
  if (t.verb === 'sell' && stored(realm, t.good).lt(Q.int(t.amount))) return `Hank wants ${t.amount} ${t.good}. The stores have ${stored(realm, t.good).toDecimal()}.`;
  return null;
}

/** Make the trade at the offer taken. */
export function trade(realm: Realm, _ruler: RulerChoice, id: TradeId, offer: Q): Realm {
  const t = TRADES[id], today = realm.traded.day === realm.day;
  const traded = { day: realm.day, kinds: [...(today ? realm.traded.kinds : []), t.good], ...(today && realm.traded.asks ? { asks: realm.traded.asks } : {}) };
  const gold = (t.verb === 'buy' ? goldOf(realm).sub(offer) : goldOf(realm).add(offer)).toJSON();
  if (t.good === 'food') return { ...realm, traded, gold, food: foodOf(realm).sub(Q.int(t.amount)).toJSON() };
  return { ...realm, traded, gold, [t.good]: realm[t.good] + (t.verb === 'buy' ? t.amount : -t.amount) };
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
  if (m.v !== undefined && m.v !== 2) return 'magic';
  if (!((m.v === 2 ? PIECES : OLD_PIECES) as readonly number[]).includes(n) || ![mana, lore, cast].every(whole) || mana + lore + cast !== n) return 'split';
  if (![m.mana, m.lore].every(whole) || !ids(m.known) || !ids(m.fresh) || !ids(m.globals) || typeof m.asleep !== 'boolean') return 'magic';
  if (m.research !== null && !spell(m.research)) return 'magic';
  if (m.cutscene !== null && m.cutscene !== undefined && spell(m.cutscene)?.kind !== 'global') return 'magic';
  if ((m.sent !== undefined && m.sent !== true) || (m.locks !== undefined && !(Array.isArray(m.locks) && m.locks.length === 2 && m.locks.every(whole)))) return 'magic';
  const c = m.charging;
  if (c !== null && !(c && spell(c.spell) && whole(c.need) && whole(c.done) && whole(c.was) && whole(c.town) && (c.town < towns || towns === 0) && typeof c.quick === 'boolean' && (spell(c.spell)!.kind === 'hex') === !!c.on && (!c.on || (whole(c.on.x) && whole(c.on.y))))) return 'charge';
  if (m.hexed !== undefined && !(!!m.hexed && spell(m.hexed.spell)?.kind === 'hex' && !!m.hexed.on && whole(m.hexed.on.x) && whole(m.hexed.on.y))) return 'charge';
  return null;
}

/** Why a realm read back from a save code can't be used, or null if it can. */
export function realmProblem(r: unknown): string | null {
  const x = r as Realm;
  if (!x || typeof x !== 'object') return 'not a realm';
  if (x.world !== undefined && x.world !== 2 && x.world !== 3) return 'world';
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  const onMap = (g: unknown) => !!g && whole((g as Hex).x) && whole((g as Hex).y) && (g as Hex).x < COLS && (g as Hex).y < ROWS;
  if (![x.seed, x.day, x.movesLeft, x.wood, x.stone].every(whole) || x.day < 1) return 'numbers';
  const q = (v: unknown) => { try { return typeof v === 'string' && !Q.fromJSON(v).lt(Q.int(0)); } catch { return false; } };
  if (!(whole(x.food) || q(x.food))) return 'food'; // a whole number before M1i
  if (typeof x.explored !== 'string' || !/^[A-Za-z0-9_-]*$/.test(x.explored)) return 'map';
  try { if (Q.fromJSON(x.gold).lt(Q.int(0))) return 'gold'; } catch { return 'gold'; }
  const okJobs = (t: Town) => t.jobs === undefined || (!!t.jobs && typeof t.jobs === 'object' && Object.entries(t.jobs).every(([j, n]) => j in JOBS && whole(n))
    && (Object.values(t.jobs) as number[]).reduce((a, b) => a + b, 0) <= t.citizens);
  const okTown = (t: Town) => t && typeof t.name === 'string' && whole(t.x) && whole(t.y) && whole(t.citizens) && whole(t.founded)
    && Array.isArray(t.built) && t.built.every((b) => BUILDINGS.some((B) => B.id === b)) && okJobs(t) && (t.hall === undefined || (whole(t.hall) && t.hall >= 1 && t.hall <= TOP)) && (t.nest === undefined || t.nest === 1 || t.nest === 2) && (t.elites === undefined || (whole(t.elites) && t.elites <= SECOND_RECRUITS.most)) && (t.third === undefined || (whole(t.third) && t.third <= RECRUITS[3].most)) && (t.fourth === undefined || (whole(t.fourth) && t.fourth <= RECRUITS[4].most))
    && (t.wall === undefined || t.wall === 1 || t.wall === 2) && (t.wrecked === undefined || (Array.isArray(t.wrecked) && t.wrecked.every((b) => BUILDINGS.some((B) => B.id === b) && !t.built.includes(b))));
  if (!Array.isArray(x.towns)) return 'towns';
  if (x.rivals !== undefined && rivalsProblem(x.rivals)) return 'rivals';
  const all = [...x.towns, ...(x.rivals ?? []).flatMap((v) => v.towns.flatMap((t) => (t.held === undefined ? [] : [t.held])))]; // and the ones a neighbor holds (M3e)
  if (!all.every((t) => okTown(t) && (t.people === undefined || t.people === 'hive' || t.people === 'bramble'))) return 'towns';
  const okTraining = (v: unknown) => v === undefined || v === null || (typeof v === 'object' && !!UNITS[(v as Training).unit]?.work && whole((v as Training).n) && (v as Training).n > 0 && q((v as Training).done)
    && ((v as Training).next === undefined || (Array.isArray((v as Training).next) && (v as Training).next!.length <= 20 && (v as Training).next!.every((x) => !!x && !!UNITS[x.unit]?.work && whole(x.n) && x.n > 0))));
  if (!all.every((t) => okTraining(t.training) && (t.dawn === undefined || q(t.dawn)) && (t.used === undefined || q(t.used)))) return 'training';
  const okHex = (h: unknown) => h === null || h === undefined || (!!h && whole((h as Hex).x) && whole((h as Hex).y));
  if (!okHex(x.seedling) || x.seedling === undefined || !okHex(x.hero)) return 'seedling';
  const okWorks = (w: OldWorks) => w && whole(w.town) && w.town < x.towns.length && BUILDINGS.some((B) => B.id === w.id)
    && (typeof w.done === 'string' ? q(w.done) && q(w.was) && whole(w.need) && w.need > 0 && whole(w.start) : whole(w.ready)) // `ready` before M1i
    && (w.level === undefined || (whole(w.level) && w.level >= 2 && w.level <= TOP)) && (w.partDay === undefined || whole(w.partDay)) && (w.parts === undefined || (Array.isArray(w.parts) && w.parts.length <= 3 && w.parts.every((k) => k in PARTS)));
  if (x.works !== undefined && (!Array.isArray(x.works) || !x.works.every(okWorks))) return 'works';
  if (x.opened !== undefined && (!Array.isArray(x.opened) || !x.opened.every((o) => o && whole(o.town) && o.town < x.towns.length && BUILDINGS.some((B) => B.id === o.id)))) return 'opened';
  if (x.claimed !== undefined && (!Array.isArray(x.claimed) || !x.claimed.every(whole))) return 'claimed';
  const okTally = (t: unknown) => !!t && typeof t === 'object' && Object.values(t).every((rows) => Array.isArray(rows) && rows.every((row) => Array.isArray(row) && (row.length === 4 || row.length === 5) && row.every(whole)));
  if (x.tally !== undefined && !okTally(x.tally)) return 'tally';
  if (x.steps !== undefined && !(x.steps && typeof x.steps === 'object' && Object.values(x.steps).every((v) => Array.isArray(v) && v.every(whole)))) return 'steps';
  const skillIds = Object.keys(x.skills ?? {}).concat(['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv', 'facts']);
  if (x.gifts !== undefined && !(x.gifts && typeof x.gifts === 'object' && Object.entries(x.gifts).every(([k, n]) => skillIds.includes(k) && whole(n)))) return 'gifts';
  if (x.keepsakes !== undefined && !(Array.isArray(x.keepsakes) && x.keepsakes.every((k) => skillIds.includes(k)))) return 'keepsakes';
  if (x.title !== undefined && x.title !== null && !(x.keepsakes ?? []).includes(x.title)) return 'title';
  if (x.visits !== undefined && !whole(x.visits)) return 'visits';
  const okSlots = (v: unknown) => Array.isArray(v) && v.length === SLOTS && v.every((k: Stack | null) => k === null || (!!k && k.unit in UNITS && !UNITS[k.unit].item && whole(k.count) && k.count > 0));
  const oldArmy = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([u, n]) => (u in UNITS || u in OLD_UNITS) && whole(n)); // before M1q
  if (x.army !== undefined && !(okSlots(x.army) || oldArmy(x.army))) return 'army';
  if (x.dizzy !== undefined && !(x.dizzy && typeof x.dizzy === 'object' && Object.entries(x.dizzy).every(([k, n]) => k in UNITS && whole(n)))) return 'army';
  if (x.items !== undefined && !(Array.isArray(x.items) && x.items.length <= 20 && x.items.every((u) => u in UNITS && UNITS[u].item))) return 'army';
  if (x.gear !== undefined && kitProblem(x.gear)) return 'gear';
  if ((x.keepers !== undefined && x.keepers !== true) || (x.wilds !== undefined && x.wilds !== true)) return 'gear';
  if (x.looks !== undefined && !(Array.isArray(x.looks) && x.looks.length === 3 && x.looks.every((n: unknown) => Number.isInteger(n) && (n as number) >= 0) && x.looks[1] <= x.looks[0])) return 'looks';
  if (!all.every((t) => t.garrison === undefined || okSlots(t.garrison))) return 'towns';
  const okMonster = (m: Monster) => m && whole(m.id) && (m.kind === 'lair' || m.kind === 'wanderer' || (m.kind === 'keeper' && isGear(m.relic)) || (m.kind === 'raider' && !!m.raid && whole(m.raid.town) && m.raid.town < x.towns.length && whole(m.raid.day) && (m.raid.from === undefined || (x.rivals ?? []).some((v) => v.id === m.raid!.from)))) && m.unit in UNITS && whole(m.count) && m.count > 0 && (m.elites === undefined || (!!m.raid?.from && elitesOk(m.raid.from, m.elites, m.count))) && whole(m.x) && whole(m.y) && (m.done === undefined || typeof m.done === 'boolean')
    && (m.tier === undefined || (whole(m.tier) && m.tier >= 1 && m.tier <= 4))
    && (m.scouted === undefined || (!!m.scouted && typeof m.scouted.text === 'string' && /^\d{1,4}(\.\d{1,3})?$/.test(m.scouted.text) && whole(m.scouted.day)))
    && (m.asked === undefined || (!!m.asked && whole(m.asked.day) && ['cmp', 'read', 'addsub', 'round', 'scale', 'fword'].includes(m.asked.skill)));
  if (x.monsters !== undefined && !(Array.isArray(x.monsters) && x.monsters.every(okMonster))) return 'monsters';
  if (!all.every((t) => t.recruits === undefined || whole(t.recruits))) return 'towns';
  const T = x.teacher;
  if (T !== undefined && !(T && Array.isArray(T.open) && Array.isArray(T.closed) && [...T.open, ...T.closed].every((p) => typeof p === 'string') && typeof T.calculator === 'boolean' && typeof T.autoRead === 'boolean' && (T.noPins === undefined || typeof T.noPins === 'boolean') && (T.noChecks === undefined || typeof T.noChecks === 'boolean') && (T.noRest === undefined || typeof T.noRest === 'boolean') && (T.noPlans === undefined || typeof T.noPlans === 'boolean') && (T.pace === undefined || T.pace === 'beat' || T.pace === 'own'))) return 'teacher';
  if (x.traded !== undefined && !(x.traded && whole(x.traded.day) && Array.isArray(x.traded.kinds) && x.traded.kinds.every((k) => GOODS_TRADED.includes(k)) && (x.traded.asks === undefined || (!!x.traded.asks && Object.entries(x.traded.asks).every(([k, s]) => GOODS_TRADED.includes(k as Good) && ['cmp', 'p10', 'pv', 'addsub', 'read', 'round', 'share', 'fmul', 'farea', 'divd', 'scale', 'fword', 'udiv'].includes(s))))))
    return 'traded';
  if (x.asks !== undefined && !(x.asks && whole(x.asks.day) && x.asks.by && Object.entries(x.asks.by).every(([k, s]) => /^[a-z:0-9]{1,30}$/.test(k) && skillIds.includes(s)))) return 'tally';
  if (!['waiting', 'done', 'later'].includes(x.report) || !['none', 'waiting', 'done'].includes(x.harvest)) return 'day';
  if (x.event !== undefined && x.event !== null && !(typeof x.event.id === 'string' && /^[a-z-]{1,30}$/.test(x.event.id) && ['waiting', 'later', 'done'].includes(x.event.state) && (x.event.skill === undefined || skillIds.includes(x.event.skill)))) return 'event';
  const L = x.eventLog;
  if (L !== undefined && !(L && whole(L.last) && whole(L.special) && Array.isArray(L.seen) && (L.read === undefined || Array.isArray(L.read)) && [...L.seen, L.prev ?? 'none', ...(L.read ?? [])].every((id) => typeof id === 'string' && /^[a-z-]{1,30}$/.test(id)))) return 'event';
  if (x.workShare !== undefined && !q(x.workShare)) return 'event';
  if (x.magic !== undefined && magicProblem(x.magic, x.towns.length)) return 'magic';
  if (!all.every((t) => t.hex === undefined || (!!t.hex && t.hex.by in RIVALS && whole(t.hex.since) && (t.hex.tried === undefined || whole(t.hex.tried))))) return 'magic';
  if (!all.every((t) => t.enchants === undefined || (Array.isArray(t.enchants) && t.enchants.every((id) => spell(id)?.kind === 'town')))) return 'magic';
  if (!all.every((t) => t.mood === undefined || t.mood in MOODS)) return 'mood';
  if (x.festival !== undefined && x.festival !== null && !(whole(x.festival.from) && whole(x.festival.until) && x.festival.until >= x.festival.from && x.festival.until <= x.festival.from + GIFT_NIGHTS && (x.festival.gift === undefined || x.festival.gift === true))) return 'mood';
  if (x.seedlings !== undefined && !(Array.isArray(x.seedlings) && x.seedlings.length <= 20 && x.seedlings.every((s) => s && whole(s.x) && whole(s.y) && whole(s.moves) && whole(s.from) && (s.goal === undefined || onMap(s.goal)) && (s.people === undefined || s.people === 'hive' || s.people === 'bramble')))) return 'seedling';
  if (x.dayMoves !== undefined && !(Array.isArray(x.dayMoves) && x.dayMoves.length <= 400 && x.dayMoves.every(whole))) return 'tally';
  if (x.mathMoves !== undefined && !whole(x.mathMoves)) return 'tally';
  if (x.math !== undefined && !linkOk(x.math)) return 'tally';
  if (x.dayMovesFrom !== undefined && !(whole(x.dayMovesFrom) && x.dayMovesFrom >= 1 && x.dayMovesFrom <= x.day)) return 'tally';
  if (x.reading !== undefined && !(Array.isArray(x.reading) && x.reading.length === 4 && x.reading.every(whole))) return 'tally';
  const okTried = (t: Tried) => !!t && whole(t.misses) && t.misses <= 2 && typeof t.helped === 'boolean' && (t.said === undefined || (typeof t.said === 'string' && t.said.length <= 200)) && (t.idea === undefined || typeof t.idea === 'string')
    && (t.skill === undefined || (skillIds.includes(t.skill) && whole(t.rung)))
    && (t.pins === undefined || (Array.isArray(t.pins) && t.pins.length >= 1 && t.pins.length <= 2 && t.pins.every((n) => whole(n) && n <= 100))) && (t.shown === undefined || typeof t.shown === 'boolean') && (t.plan === undefined || (!!t.plan && whole(t.plan.m) && t.plan.m <= 4 && whole(t.plan.r) && t.plan.r <= 5 && (t.plan.f === undefined || (whole(t.plan.f) && t.plan.f <= 3)) && (t.plan.done === undefined || t.plan.done === true) && (t.plan.h === undefined || t.plan.h === true)));
  if (x.tried !== undefined && !(x.tried && whole(x.tried.day) && !!x.tried.cards && typeof x.tried.cards === 'object' && Object.values(x.tried.cards).every(okTried))) return 'tally';
  if (x.forms !== undefined && !(Array.isArray(x.forms) && x.forms.length === 4 && x.forms.every(whole))) return 'tally';
  if (x.wins !== undefined && !(x.wins && typeof x.wins === 'object' && Object.entries(x.wins).every(([k, v]) => skillIds.includes(k) && Array.isArray(v) && v.length === 3 && v.every(whole)))) return 'tally';
  if (x.ideas !== undefined && !(x.ideas && typeof x.ideas === 'object' && Object.entries(x.ideas).every(([k, v]) => /^[a-z0-9]+:([a-z0-9-]+|\?)$/.test(k) && Array.isArray(v) && v.length === 2 && v.every(whole)))) return 'tally';
  if (x.insight !== undefined && insightProblem(x.insight)) return 'insight';
  if (x.strange !== undefined && !(Array.isArray(x.strange) && x.strange.length <= 12 && x.strange.every((g) => g && skillIds.includes(g.s) && whole(g.r) && whole(g.day) && typeof g.ask === 'string' && g.ask.length <= 200 && typeof g.said === 'string' && (/^[0-9., /]{1,20}$/.test(g.said) || /^(less|the same|more|× [0-9. /]{1,9})(, (less|the same|more|× [0-9. /]{1,9})){2}$/.test(g.said) || /^[0-9 ÷×/,]{1,70}$/.test(g.said))))) return 'tally';
  if (x.before !== undefined && !(x.before && whole(x.before.day) && okTally(x.before.tally))) return 'tally';
  const C = x.eventCounts, rowsOf = (o: unknown, n: number, key: (k: string) => boolean) => !!o && typeof o === 'object' && Object.entries(o).every(([k, v]) => key(k) && Array.isArray(v) && v.length === n && v.every(whole));
  if (C !== undefined && !(C && whole(C.day) && rowsOf(C.base, 4, (k) => skillIds.includes(k)) && rowsOf(C.skills, 4, (k) => skillIds.includes(k)) && rowsOf(C.by, 8, (k) => /^[a-z-]{1,30}$/.test(k)) && Array.isArray(C.first) && C.first.length === 3 && C.first.every(whole))) return 'tally';
  if (x.myClass !== undefined && !classOk(x.myClass)) return 'class';
  const S = x.stories;
  if (S !== undefined && !(S && whole(S.day) && rowsOf(S.by, 3, (k) => ['mul', 'add', 'sub', 'div', 'match'].includes(k)) && rowsOf(S.asks, 2, (k) => ['of', 'total', 'equal'].includes(k)) && Array.isArray(S.out) && S.out.length === 3 && S.out.every(whole))) return 'tally';
  const W = x.places;
  if (W !== undefined && !(W && whole(W.day) && !!W.by && typeof W.by === 'object' && Object.entries(W.by).every(([k, row]) => /^[a-z]{1,20}$/.test(k) && !!row && typeof row === 'object' && Object.entries(row).every(([s, n]) => skillIds.includes(s) && whole(n))))) return 'tally';
  if (x.reviews !== undefined && !rowsOf(x.reviews, 4, (k) => skillIds.includes(k))) return 'tally';
  const P = x.pins, misses = (v: unknown) => Array.isArray(v) && v.length <= 10 && v.every((n) => whole(n) && n <= 1000);
  const okPin = (g: PinRec) => !!g && skillIds.includes(g.s) && [g.at, g.miss, g.day].every(whole) && g.at <= 100 && g.miss <= 1000 && [g.t, g.lo, g.hi].every((t) => typeof t === 'string' && /^[0-9., /+]{1,30}$/.test(t));
  if (P !== undefined && !(P && whole(P.day) && whole(P.n) && whole(P.close) && whole(P.whole) && misses(P.early) && misses(P.late) && rowsOf(P.by, 3, (k) => skillIds.includes(k)) && Array.isArray(P.order) && P.order.length === 2 && P.order.every(whole) && Array.isArray(P.recent) && P.recent.length <= 10 && P.recent.every(okPin) && (P.bull === undefined || whole(P.bull)) && (P.land === undefined || rowsOf(P.land, 4, (k) => ['scout', 'yard', 'shelf', 'lot'].includes(k))))) return 'tally';
  if (x.howFar !== undefined && !whole(x.howFar)) return 'tally';
  const Y = x.plans, bits = (v: unknown) => Array.isArray(v) && v.length <= 10 && v.every((n) => n === 0 || n === 1), trio = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(whole);
  if (Y !== undefined && !(Y && !!Y.skill && [Y.skill.upStreak, Y.skill.missStreak, Y.skill.seen, Y.skill.onRung, Y.golden].every(whole) && whole(Y.skill.rung) && Y.skill.rung >= 1 && Y.skill.rung <= 5 && Array.isArray(Y.skill.history) && Y.skill.history.length <= 40
    && Array.isArray(Y.tally) && Y.tally.length <= 5 && Y.tally.every(trio) && Array.isArray(Y.steps) && Y.steps.length <= 5 && Y.steps.every(whole) && rowsOf(Y.by, 4, (k) => ['join', 'take', 'comp', 'group', 'part', 'fit', 'share', 'area'].includes(k))
    && Array.isArray(Y.spots) && Y.spots.length === 2 && Y.spots.every(whole) && bits(Y.early) && bits(Y.late) && (Y.shown === undefined || whole(Y.shown)) && (Y.read === undefined || (Array.isArray(Y.read) && Y.read.length === 2 && Y.read.every(whole))) && trio(Y.carts) && (Y.cart === undefined || (!!Y.cart && whole(Y.cart.day) && typeof Y.cart.gold === 'boolean')))) return 'tally';
  const N = x.sits, wholes = (v: unknown, k: number) => Array.isArray(v) && v.length === k && v.every(whole);
  if (N !== undefined && !(N && whole(N.last) && wholes(N.from, 6) && Array.isArray(N.list) && N.list.length <= 60 && N.list.every((s) => wholes(s, 8)) && (N.drums === undefined || (Array.isArray(N.drums) && N.drums.length <= 60 && N.drums.every((s) => wholes(s, 3)))))) return 'tally';
  if (x.raids !== undefined && !(x.raids && [x.raids.n, x.raids.held, x.raids.lost, x.raids.next].every(whole))) return 'raids';
  if (x.goal !== undefined && !onMap(x.goal)) return 'goal';
  if (x.trophies !== undefined && !rowsOf(x.trophies, 2, (k) => /^[a-z-]{1,30}$/.test(k))) return 'trophies';
  if (x.unveiled !== undefined && !(Array.isArray(x.unveiled) && x.unveiled.every((k) => skillIds.includes(k)))) return 'unveiled';
  if (x.facts !== undefined && factsProblem(x.facts)) return 'facts';
  if (x.arena !== undefined && arenaProblem(x.arena)) return 'arena';
  if (x.songs !== undefined && songsProblem(x.songs)) return 'songs';
  if (x.demo !== undefined && !(typeof x.demo === 'string' && /^20\d\d-\d\d-\d\d$/.test(x.demo))) return 'demo';
  if (x.feats !== undefined && !(x.feats && typeof x.feats === 'object' && Object.values(x.feats).every(whole))) return 'feats';
  const G = x.guide;
  if (G !== undefined && !(G && (G.all === undefined || G.all === true) && (G.from === undefined || whole(G.from)) && rowsOf(G.seen, 2, (k) => /^[a-z-]{1,30}$/.test(k)))) return 'guide';
  if (!x.skills || typeof x.skills !== 'object' || !Array.isArray(x.news)) return 'skills';
  return null;
}
