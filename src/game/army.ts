/**
 * Verde · armies, wandering monsters and lairs (design doc §6, §11; Milestone 1's battle seam).
 *
 * The ruler leads the realm's army. Each town has recruits to hire (more sprout every Harvest Day,
 * design doc §6). Every unit eats 1 food a day [Sean 12/18]. Wanderers roam the land and grow on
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

export type UnitId = 'bee-guard' | 'thorn-knight' | 'wolf' | 'fairy' | 'newt' | 'golem' | 'mushroom' | 'goblin' | 'dragonling' | 'starsteel' | 'pixie' | 'spirit-bear' | 'treant';
export interface UnitInfo {
  name: string; plural: string; icon: string;
  strength: string; // each, in exact tenths
  cost?: string; // gold to hire, for the peoples' own units
  people?: PeopleId;
  away: string; // how they leave a fight they lose: cartoon, nobody hurt
  joins?: boolean; // wanderers that sometimes offer to join a much stronger army
  item?: boolean; // a magic item carried by the army: it adds strength, but it isn't a soldier and doesn't eat
  summoned?: boolean; // a summoned unit (spells.ts): mana upkeep instead of food; asleep when the mana runs short
}

export const UNITS: Record<UnitId, UnitInfo> = {
  'bee-guard': { name: 'Bee Guard', plural: 'Bee Guards', icon: '🐝', strength: '1.5', cost: '1.25', people: 'hive', away: 'buzz home, a little dizzy' },
  'thorn-knight': { name: 'Thorn Knight', plural: 'Thorn Knights', icon: '🌿', strength: '1.5', cost: '1.25', people: 'bramble', away: 'roll home like tumbleweeds' },
  wolf: { name: 'Thistle Wolf', plural: 'Thistle Wolves', icon: '🐺', strength: '1.2', away: 'run off with their tails tucked', joins: true },
  fairy: { name: 'Stray Fairy', plural: 'Stray Fairies', icon: '🧚', strength: '0.8', away: 'flutter up and away', joins: true },
  newt: { name: 'Marsh Newt', plural: 'Marsh Newts', icon: '🦎', strength: '1.1', away: 'slither back into the reeds' },
  golem: { name: 'Rock Golem', plural: 'Rock Golems', icon: '🪨', strength: '2.5', away: 'crumble into pebbles' },
  mushroom: { name: 'Grumpy Mushroom', plural: 'Grumpy Mushrooms', icon: '🍄', strength: '0.9', away: 'stomp off, grumbling' },
  // From events (events.ts):
  goblin: { name: 'Goblin', plural: 'Goblins', icon: '👺', strength: '1.3', away: 'scatter, shouting for their king' },
  dragonling: { name: 'Dragonling', plural: 'Dragonlings', icon: '🐉', strength: '3.0', away: 'flap home, sulking' },
  starsteel: { name: 'Starsteel Blade', plural: 'Starsteel Blades', icon: '🗡️', strength: '2.0', away: 'is carried home, still shining', item: true },
  // Summoned by spells (M1p): they cost mana a day, not food.
  pixie: { name: 'Pixie', plural: 'Pixies', icon: '🧚', strength: '0.8', away: 'zip home, giggling', summoned: true },
  'spirit-bear': { name: 'Spirit Bear', plural: 'Spirit Bears', icon: '🐻', strength: '4.0', away: 'fade back into the forest', summoned: true },
  treant: { name: 'Elder Treant', plural: 'Elder Treants', icon: '🌳', strength: '6.0', away: 'stroll home, creaking', summoned: true },
};

/** What a beaten lair or wanderer leaves behind. */
export interface Treasure { gold?: string; wood?: number; stone?: number; food?: string }

export const LAIRS: { unit: UnitId; name: string; count: number; treasure: Treasure; event?: boolean }[] = [
  { unit: 'golem', name: 'Golem Quarry', count: 3, treasure: { gold: '2.75', stone: 3 } },
  { unit: 'newt', name: 'Newt Pond', count: 5, treasure: { gold: '3.5' } },
  { unit: 'mushroom', name: 'Mushroom Ring', count: 6, treasure: { gold: '1.75', food: '6' } },
  { unit: 'goblin', name: 'Goblin King’s Camp', count: 6, treasure: { gold: '7.5', stone: 3 }, event: true }, // only from the Rise of the Goblin King
];
const PLACED_LAIRS = LAIRS.filter((l) => !l.event);
export const WANDERERS: { unit: UnitId; count: number; treasure: Treasure }[] = [
  { unit: 'wolf', count: 3, treasure: { gold: '1.5' } },
  { unit: 'fairy', count: 4, treasure: { gold: '1.25' } },
];

/**
 * A monster stack on the map. A lair stays put and is `done` once beaten; a wanderer roams.
 * `tier` (1 to 4, from how far from home it started): its count and treasure are that many times a
 * near one's, and a wandering band grows up to that many times 9.
 */
export interface Monster {
  id: number; kind: 'lair' | 'wanderer'; unit: UnitId; count: number; x: number; y: number; done?: boolean; tier?: number;
  /** Rusty's reading, kept when the student solved the comparison and backed off [Sean 12/18]: shown on the map. */
  scouted?: { text: string; day: number };
}

export type Army = Partial<Record<UnitId, number>>;

export const STARTING_RECRUITS = 3;
export const RECRUITS_PER_HARVEST = 2;
export const MAX_RECRUITS = 9;
export const MAX_WANDERERS = 9; // a wandering stack grows by 1 each Harvest Day, up to this

/** How many soldiers: magic items don't count (or eat). */
export const armySize = (a: Army): number => (Object.entries(a) as [UnitId, number][]).reduce((n, [u, k]) => n + (UNITS[u].item ? 0 : k ?? 0), 0);
/** How many soldiers eat food: summoned units drink mana instead. */
export const armyEaters = (a: Army): number => (Object.entries(a) as [UnitId, number][]).reduce((n, [u, k]) => n + (UNITS[u].item || UNITS[u].summoned ? 0 : k ?? 0), 0);
/** The army without its summoned units (when the magic is asleep, they don't fight). */
export const withoutSummons = (a: Army): Army => Object.fromEntries((Object.entries(a) as [UnitId, number][]).filter(([u]) => !UNITS[u].summoned)) as Army;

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
/** What beating a stack brings: a far stack (tier 2 to 4) guards that many times a near one's treasure. Exact. */
export function treasureOf(m: Monster): Treasure {
  const t = m.kind === 'lair' ? LAIRS.find((l) => l.unit === m.unit)!.treasure : WANDERERS.find((w) => w.unit === m.unit)!.treasure;
  const k = m.tier ?? 1;
  if (k === 1) return t;
  const times = (s?: string) => s && Q.dec(s).mul(Q.int(k)).toDecimal();
  return { gold: times(t.gold), wood: t.wood && t.wood * k, stone: t.stone && t.stone * k, food: times(t.food) };
}

export function treasureWords(t: Treasure): string {
  const parts = [t.gold && `${t.gold} gold`, t.wood && `${t.wood} wood`, t.stone && `${t.stone} stone`, t.food && `${t.food} food`].filter(Boolean) as string[];
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

const walkable = (isl: Island, h: Hex) => Number.isFinite(MOVE_COST[terrainAt(isl, h)]);

/** How far from home a stack starts sets its tier: 1 near home, up to 4 at the far edges. */
export const tierAt = (d: number) => Math.min(4, 1 + Math.floor(d / 20));

/** Where each lair likes to be: golems in hills, newts by the water, mushrooms in the woods. */
const HOME: Partial<Record<UnitId, (isl: Island, h: Hex) => boolean>> = {
  golem: (isl, h) => terrainAt(isl, h) === 'hills',
  newt: (isl, h) => terrainAt(isl, h) === 'sand' || neighbors(h).some((n) => terrainAt(isl, n) === 'water'),
  mushroom: (isl, h) => terrainAt(isl, h) === 'forest',
};

/**
 * Where the monsters start, the same every time for a map: one of each lair and wanderer not far
 * from the start (4 to 12 hexes, out of its first sight), then more spread over the whole land:
 * about a lair per 300 land hexes and a wandering band per 600. The farther from the start, the
 * bigger the stack and its treasure (`tier`). Clear of the resource spots and of each other.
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
  const free = (h: Hex, near: number, far: number, gap: number) => {
    const d = distance(h, isl.start);
    return d >= near && d <= far && !sites.some((s) => distance(s, h) < 2) && !out.some((m) => distance(m, h) < gap);
  };
  const put = (kind: Monster['kind'], unit: UnitId, count: number, near: number, far: number, gap: number) => {
    const likes = HOME[unit];
    const h = (likes && land.find((x) => likes(isl, x) && free(x, near, far, gap))) || land.find((x) => free(x, near, far, gap)) || land.find((x) => free(x, 3, Infinity, 3));
    if (!h) return;
    const tier = tierAt(distance(h, isl.start));
    out.push({ id: out.length + 1, kind, unit, count: count * tier, x: h.x, y: h.y, ...(tier > 1 ? { tier } : {}) });
  };
  // One of each close to home, as on Milestone 1's island.
  for (const l of PLACED_LAIRS) put('lair', l.unit, l.count, 4, 12, 3);
  for (const w of WANDERERS) put('wanderer', w.unit, w.count, 5, 12, 3);
  // The rest, spread out.
  const lairs = Math.round(land.length / 300), bands = Math.round(land.length / 600);
  for (let k = PLACED_LAIRS.length; k < lairs; k++) { const l = PLACED_LAIRS[k % PLACED_LAIRS.length]; put('lair', l.unit, l.count, 10, Infinity, 7); }
  for (let k = WANDERERS.length; k < bands; k++) { const w = WANDERERS[k % WANDERERS.length]; put('wanderer', w.unit, w.count, 10, Infinity, 7); }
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

/** Harvest Day: wandering stacks grow by one (Heroes of Might & Magic's weekly growth), up to 9 times their tier. */
export function growWanderers(monsters: Monster[]): Monster[] {
  return monsters.map((m) => {
    if (m.kind !== 'wanderer' || m.done) return m;
    const count = Math.max(m.count, Math.min(MAX_WANDERERS * (m.tier ?? 1), m.count + 1));
    const { scouted: _old, ...rest } = m; // a bigger band: the old reading no longer holds
    return count === m.count ? m : { ...rest, count };
  });
}

export const hexIndex = idx;
