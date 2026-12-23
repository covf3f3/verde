/**
 * Verde · Town Hall levels, big builds and the Workshop (M2w) [Sean 12/22 and 12/23].
 *
 * - A higher Town Hall "opens bigger buildings" and has "room for more citizens": a town stops growing
 *   until its hall catches up. Every town can reach the top level.
 * - The Workshop (level 2) turns citizens into laborers: 2 work a day, no food. It has 2 workbenches for
 *   each Town Hall level [Sean 12/23], because with no limit there was no choice to make: a town of 12
 *   would go from 10 work a day to 15 and still make the same 13 food.
 * - The Wizard's Tower (level 3) charges spells faster.
 * - The palace (level 4) is one of a kind: only the Capital can build it [Sean 12/23].
 * - A big build (each hall level, and the palace) goes up in three parts, each with its own problem on its
 *   own day [Sean 12/23]: the foundation (multiplying), the beams (adding fractions) and the roof (adding
 *   and subtracting decimals). Each right answer does 1/6 of the work, so all three do half of it.
 *
 * The numbers are Claude's: measure with tools/game/halls.ts. Types only from realm.ts, which reads this file.
 */
import { Q } from '../math/rational';
import type { PeopleId } from './data';
import type { BuildingId, Cost, Town, Works } from './realm';

export interface HallLevel {
  /** The citizens a town needs before it can build this level: the title it has to grow into first. */
  citizens: number;
  /** How many citizens it has room for, or null for as many as the town can feed. */
  room: number | null;
  cost: Cost; work: number;
}
export const HALLS: Record<1 | 2 | 3 | 4, HallLevel> = {
  1: { citizens: 0, room: 10, cost: { gold: '0', wood: 0, stone: 0 }, work: 0 },
  2: { citizens: 8, room: 14, cost: { gold: '8', wood: 10, stone: 8 }, work: 30 }, // a Village
  3: { citizens: 11, room: 19, cost: { gold: '18', wood: 16, stone: 14 }, work: 60 }, // a Town
  4: { citizens: 15, room: null, cost: { gold: '36', wood: 24, stone: 22 }, work: 108 }, // a City
};
export type Level = keyof typeof HALLS;
export const TOP_LEVEL = 4;

export const hallLevel = (t: Pick<Town, 'hall'>): Level => (t.hall ?? 1) as Level;
/** The level a town's hall could grow to next, or null at the top. */
export const nextLevel = (t: Pick<Town, 'hall'>): Level | null => (hallLevel(t) < TOP_LEVEL ? ((hallLevel(t) + 1) as Level) : null);
/** The citizens a town's hall has room for, or null for no limit. */
export const roomFor = (t: Pick<Town, 'hall'>): number | null => HALLS[hallLevel(t)].room;

/** The hall level each of the bigger buildings waits for. */
export const LEVEL_FOR: Partial<Record<BuildingId, Level>> = { workshop: 2, tower: 3, palace: 4 };
/** The building each level opens. */
export const OPENED_BY: Partial<Record<Level, BuildingId>> = { 2: 'workshop', 3: 'tower', 4: 'palace' };

/** Workbenches for each Town Hall level, and what a town's Workshop has now. */
export const BENCHES = 2;
export const benches = (t: Pick<Town, 'hall' | 'built'>): number => (t.built.includes('workshop') ? BENCHES * hallLevel(t) : 0);

/** What each Wizard's Tower adds to a night's charging. It doesn't add to Casting, so a battle's spells stay as they were. */
export const TOWER_CHARGE = 4;

/** The citizens the first town needs to be the Capital, and what its palace is called. It makes as much Power as a whole town. */
export const CAPITAL_NEEDS = 20;
export const PALACES: Record<PeopleId, { name: string; icon: string }> = { hive: { name: 'Golden Hive', icon: '👑' }, bramble: { name: 'Great Abbey', icon: '👑' } };

/* ---------------------------------------------------------------- the dwelling's second level (M2y) */

/**
 * The Drone Nest and the Acorn Drey grow bigger, as dwellings do in Heroes of Might & Magic [Sean 12/23: "using
 * building upgrades to conserve town footprint. Upgrading the starter military building… to access the level 2
 * units"], and the people's second unit moves in. A third unit can come with the Wizard's Tower later [Sean 12/23].
 */
export const GRAND: { name: Record<PeopleId, string>; cost: Cost; work: number } = { name: { hive: 'Grand Nest', bramble: 'Grand Drey' }, cost: { gold: '5', wood: 6, stone: 4 }, work: 14 };
export const nestLevel = (t: Pick<Town, 'built' | 'nest'>): number => (t.built.includes('dwelling') ? t.nest ?? 1 : 0);

/* ---------------------------------------------------------------- the wall, and its towers (M2z) */

/**
 * A town's wall [Sean 12/23: "Towers and walls should be additional buildings (except Bramble towns get walls for
 * free)… a wall that appears at the front of the town image and a subsequent upgrade adds shooter towers"]. Its
 * gate is the one way in (fight.ts), and the Bramble's hedge has thorns [Sean 12/22]. Level 2 puts two shooter
 * towers at the gate: every round they hit raiders for towers × strength. Claude's numbers: tools/game/raids.ts.
 */
export const WALLS: Record<PeopleId, { name: string; icon: string; grand: string }> = { hive: { name: 'Wax Wall', icon: '🧱', grand: 'Stinger Gate' }, bramble: { name: 'Thorn Hedge', icon: '🌿', grand: 'Acorn Gate' } };
export const HEDGE_THORNS = '1.0';
export const SHOOTERS = { n: 2, each: '2.5' };
export const TOWERED: { cost: Cost; work: number } = { cost: { gold: '6', wood: 8, stone: 6 }, work: 28 };
export const wallLevel = (t: Pick<Town, 'built' | 'wall'>): number => (t.built.includes('wall') ? t.wall ?? 1 : 0);

/** A building raiders wrecked goes back up on the foundation it still has: half the work, and no gold or goods. */
export const rebuildWork = (need: number): number => Math.ceil(need / 2);

/* ---------------------------------------------------------------- big builds, in three parts */

export type BigPart = 'foundation' | 'beams' | 'roof';
export const PARTS: Record<BigPart, { icon: string; name: string; go: string }> = {
  foundation: { icon: '📐', name: 'foundation', go: 'Lay the foundation' },
  beams: { icon: '🪚', name: 'beams', go: 'Set the beams' },
  roof: { icon: '🏠', name: 'roof', go: 'Raise the roof' },
};
export const isBig = (id: BuildingId): boolean => id === 'hall' || id === 'palace';
/** What a right answer on one part does: 1/6 of the build's work. */
export const PART_SHARE = Q.of(1, 6);
export const partWork = (need: number): Q => Q.int(need).mul(PART_SHARE);

/**
 * The part whose problem is waiting, or null: the beams once a third of the work is done, the roof once two
 * thirds is. One part a day, and a part left alone too long is done without the student: the crew never waits.
 */
export function partDue(w: Pick<Works, 'id' | 'need' | 'done' | 'parts' | 'partDay'>, day: number): 'beams' | 'roof' | null {
  if (!isBig(w.id) || w.partDay === day) return null;
  const thirds = Q.fromJSON(w.done).mul(Q.int(3)), need = Q.int(w.need); // three times the work done, next to 1, 2 and 3 times what it needs
  if (thirds.lt(need) || !thirds.lt(need.mul(Q.int(3)))) return null;
  const part = thirds.lt(need.mul(Q.int(2))) ? 'beams' : 'roof';
  return (w.parts ?? []).includes(part) ? null : part;
}
