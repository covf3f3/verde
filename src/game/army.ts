/**
 * Verde · armies, wandering monsters and lairs (design doc §6, §11; Milestone 1's battle seam).
 *
 * The ruler leads the realm's army. Each town has recruits to hire (more sprout every Harvest Day,
 * design doc §6). Every unit eats 1 food a day [Sean 12/18]. Wanderers roam the island and grow on
 * Harvest Day; lairs sit still and guard treasure (Heroes of Might & Magic). Nobody dies in Verde:
 * a beaten side is knocked silly or runs off (design doc §6, cartoon defeats).
 *
 * Strengths are exact tenths, so an army's strength is a decimal: 5 Bee Guards × 1.5 = 7.5.
 * Pure rules with no screen code; battle.ts adds Rusty's scouting call.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import type { PeopleId } from './data';
import { COLS, MOVE_COST, distance, idx, neighbors, terrainAt, type Hex, type Island, type Site } from './island';

export type UnitId = 'bee-guard' | 'thorn-knight' | 'wolf' | 'fairy' | 'newt' | 'golem' | 'mushroom';
export interface UnitInfo {
  name: string; plural: string; icon: string;
  strength: string; // each, in exact tenths
  cost?: string; // gold to hire, for the peoples' own units
  people?: PeopleId;
  away: string; // how they leave a fight they lose: cartoon, nobody hurt
  joins?: boolean; // wanderers that sometimes offer to join a much stronger army
}

export const UNITS: Record<UnitId, UnitInfo> = {
  'bee-guard': { name: 'Bee Guard', plural: 'Bee Guards', icon: '🐝', strength: '1.5', cost: '1.25', people: 'hive', away: 'buzz home, a little dizzy' },
  'thorn-knight': { name: 'Thorn Knight', plural: 'Thorn Knights', icon: '🌿', strength: '1.5', cost: '1.25', people: 'bramble', away: 'roll home like tumbleweeds' },
  wolf: { name: 'Thistle Wolf', plural: 'Thistle Wolves', icon: '🐺', strength: '1.2', away: 'run off with their tails tucked', joins: true },
  fairy: { name: 'Stray Fairy', plural: 'Stray Fairies', icon: '🧚', strength: '0.8', away: 'flutter up and away', joins: true },
  newt: { name: 'Marsh Newt', plural: 'Marsh Newts', icon: '🦎', strength: '1.1', away: 'slither back into the reeds' },
  golem: { name: 'Rock Golem', plural: 'Rock Golems', icon: '🪨', strength: '2.5', away: 'crumble into pebbles' },
  mushroom: { name: 'Grumpy Mushroom', plural: 'Grumpy Mushrooms', icon: '🍄', strength: '0.9', away: 'stomp off, grumbling' },
};

/** What a beaten lair or wanderer leaves behind. */
export interface Treasure { gold?: string; wood?: number; stone?: number; food?: string }

export const LAIRS: { unit: UnitId; name: string; count: number; treasure: Treasure }[] = [
  { unit: 'golem', name: 'Golem Quarry', count: 3, treasure: { gold: '2.75', stone: 3 } },
  { unit: 'newt', name: 'Newt Pond', count: 5, treasure: { gold: '3.5' } },
  { unit: 'mushroom', name: 'Mushroom Ring', count: 6, treasure: { gold: '1.75', food: '6' } },
];
export const WANDERERS: { unit: UnitId; count: number; treasure: Treasure }[] = [
  { unit: 'wolf', count: 3, treasure: { gold: '1.5' } },
  { unit: 'fairy', count: 4, treasure: { gold: '1.25' } },
];

/** A monster stack on the island. A lair stays put and is `done` once beaten; a wanderer roams. */
export interface Monster { id: number; kind: 'lair' | 'wanderer'; unit: UnitId; count: number; x: number; y: number; done?: boolean }

export type Army = Partial<Record<UnitId, number>>;

export const STARTING_RECRUITS = 3;
export const RECRUITS_PER_HARVEST = 2;
export const MAX_RECRUITS = 9;
export const MAX_WANDERERS = 9; // a wandering stack grows by 1 each Harvest Day, up to this

export const armySize = (a: Army): number => (Object.values(a) as number[]).reduce((n, k) => n + (k ?? 0), 0);

/** An army's strength: each kind of unit, count × strength, added up. Exact. */
export function armyStrength(a: Army): Q {
  let s = Q.int(0);
  for (const [u, n] of Object.entries(a) as [UnitId, number][]) s = s.add(Q.dec(UNITS[u].strength).mul(Q.int(n)));
  return s;
}

/** The army's strength worked out, for the battle receipt: "5 Bee Guards × 1.5 = 7.5". */
export function armyLines(a: Army): string[] {
  return (Object.entries(a) as [UnitId, number][]).filter(([, n]) => n > 0)
    .map(([u, n]) => `${UNITS[u].icon} ${n} ${n === 1 ? UNITS[u].name : UNITS[u].plural} × ${UNITS[u].strength} = ${Q.dec(UNITS[u].strength).mul(Q.int(n)).toDecimal(1)}`); // 6 × 1.5 = 9.0, as the card writes it
}

export const monsterStrength = (m: Monster): Q => Q.dec(UNITS[m.unit].strength).mul(Q.int(m.count));
export const monsterName = (m: Monster): string => (m.kind === 'lair' ? LAIRS.find((l) => l.unit === m.unit)!.name : UNITS[m.unit].plural);
export const treasureOf = (m: Monster): Treasure => (m.kind === 'lair' ? LAIRS.find((l) => l.unit === m.unit)!.treasure : WANDERERS.find((w) => w.unit === m.unit)!.treasure);

export function treasureWords(t: Treasure): string {
  const parts = [t.gold && `${t.gold} gold`, t.wood && `${t.wood} wood`, t.stone && `${t.stone} stone`, t.food && `${t.food} food`].filter(Boolean) as string[];
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

const walkable = (isl: Island, h: Hex) => Number.isFinite(MOVE_COST[terrainAt(isl, h)]);

/**
 * Where the monsters start, the same every time for an island: three lairs and two wanderers, out
 * of sight of the start (4 or more hexes away), clear of the resource spots and of each other.
 */
export function placeMonsters(isl: Island, sites: Site[]): Monster[] {
  const r = rng(isl.seed ^ 0x6d0a57);
  const land: Hex[] = [];
  for (let i = 0; i < isl.tiles.length; i++) {
    const h = { x: i % COLS, y: Math.floor(i / COLS) };
    if (walkable(isl, h)) land.push(h);
  }
  for (let k = land.length - 1; k > 0; k--) { const j = Math.floor(r.next() * (k + 1)); [land[k], land[j]] = [land[j], land[k]]; }
  const out: Monster[] = [];
  const free = (h: Hex, far: number) => distance(h, isl.start) >= far && !sites.some((s) => distance(s, h) < 2) && !out.some((m) => distance(m, h) < 3);
  const plan: [Monster['kind'], UnitId, number, number][] = [
    ...LAIRS.map((l) => ['lair', l.unit, l.count, 4] as [Monster['kind'], UnitId, number, number]),
    ...WANDERERS.map((w) => ['wanderer', w.unit, w.count, 5] as [Monster['kind'], UnitId, number, number]),
  ];
  for (const [kind, unit, count, far] of plan) {
    const h = land.find((x) => free(x, far)) ?? land.find((x) => free(x, 3));
    if (h) out.push({ id: out.length + 1, kind, unit, count, x: h.x, y: h.y });
  }
  return out;
}

/** The stack standing on a hex (a beaten lair no longer counts). */
export function monsterAt(monsters: Monster[], h: Hex): Monster | undefined {
  return monsters.find((m) => !m.done && m.x === h.x && m.y === h.y);
}

/**
 * Each night every wanderer takes one step to a random walkable neighbor: never onto a town, the
 * ruler, a resource spot or another stack. The same island and day always give the same steps.
 */
export function moveWanderers(isl: Island, monsters: Monster[], day: number, avoid: (h: Hex) => boolean): Monster[] {
  const out = monsters.map((m) => ({ ...m }));
  for (const m of out) {
    if (m.kind !== 'wanderer' || m.done) continue;
    const r = rng((isl.seed ^ (m.id * 0x9e37) ^ (day * 0x85eb)) >>> 0);
    const options = neighbors(m).filter((n) => walkable(isl, n) && !avoid(n) && !out.some((o) => o !== m && !o.done && o.x === n.x && o.y === n.y));
    if (!options.length) continue;
    const to = options[Math.floor(r.next() * options.length)];
    m.x = to.x; m.y = to.y;
  }
  return out;
}

/** Harvest Day: wandering stacks grow by one (Heroes of Might & Magic's weekly growth). */
export function growWanderers(monsters: Monster[]): Monster[] {
  return monsters.map((m) => (m.kind === 'wanderer' && !m.done ? { ...m, count: Math.min(MAX_WANDERERS, m.count + 1) } : m));
}

export const hexIndex = idx;
