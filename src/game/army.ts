/**
 * Verde · armies, wandering monsters and lairs (design doc §6, §11; Milestone 1's battle seam).
 *
 * Troops stand in stacks, as in Heroes of Might & Magic [Sean 12/19]: an army or a town's garrison
 * has 7 slots, each one kind of unit and how many, and the order is the formation. A town builds its
 * people's dwelling (Drone Nest, Acorn Drey) and trains their first unit there with its citizens'
 * work [Sean 12/21]; trained troops wait in its garrison, and the ruler takes them along by standing
 * in the town. More recruits come every Harvest Day (design doc §6). Every unit eats 1 food a day [Sean 12/18]. Wanderers roam the land and grow on
 * Harvest Day; lairs sit still and guard treasure (Heroes of Might & Magic). Nobody dies in Verde:
 * a beaten side is knocked silly or runs off (design doc §6, cartoon defeats).
 *
 * Strengths are exact tenths, so an army's strength is a decimal: 5 Drone Fighters × 1.5 = 7.5.
 * Pure rules with no screen code; battle.ts adds Rusty's scouting call.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import type { PeopleId } from './data';
import type { RivalId } from './rivals';
import type { GearId } from './gear';
import { plain, sum, times, type Sum } from './sums';
import { COLS, MOVE_COST, distance, idx, neighbors, terrainAt, type Hex, type Island, type Site } from './island';

export type UnitId = 'drone' | 'squirrel' | 'beetle' | 'badger' | 'wolf' | 'fairy' | 'newt' | 'golem' | 'mushroom' | 'goblin' | 'dragonling' | 'starsteel' | 'hickory' | 'oakheart' | 'pixie' | 'spirit-bear' | 'treant';
export interface UnitInfo {
  name: string; plural: string; icon: string;
  strength: string; // each, in exact tenths
  cost?: string; // gold to train one, for the peoples' own units
  work?: number; // the town's work it takes to train one [Sean 12/21]: a day in a town of 6, 2 in a town just planted
  people?: PeopleId;
  away: string; // how they leave a fight they lose: cartoon, nobody hurt
  joins?: boolean; // wanderers that sometimes offer to join a much stronger army
  item?: boolean; // a magic item carried by the army: it adds strength, but it isn't a soldier and doesn't eat
  summoned?: boolean; // a summoned unit (spells.ts): mana upkeep instead of food; asleep when the mana runs short
  traits?: string[]; // what it does in a fight, in words, for the training card
  home?: string; // the dwelling its people build, where it trains
  /** In battle (fight.ts, M2a): damage per unit is its strength; health per unit, hexes a turn, and how it fights. */
  hp?: number; speed?: number; flies?: boolean; ranged?: boolean;
  /** Its trick in battle (M2y) [Sean 12/22]: a hit that goes on through to an enemy right behind the first, or hitting back every time it's struck. */
  trick?: 'through' | 'stubborn' | 'roots';
  pack?: number; // as monsters, about how many stand together on a hex (3 unless it says)
}

/*
 * Health and speed are set so that Rusty's strengths tell a student what to expect [Sean 12/22: "Rusty's
 * reports should be a fair indicator of the player's expected chance of success"]: the side with the greater
 * strength wins at least 3 in 4 fights, whichever side it is. `npx tsx tools/game/balance.ts` measures it, and
 * tests/balance.test.ts fails if a change to a unit breaks it.
 */
export const UNITS: Record<UnitId, UnitInfo> = {
  // Each people's first unit [Sean 12/19]. A town builds its dwelling, then trains them there [Sean 12/21].
  drone: { name: 'Drone Fighter', plural: 'Drone Fighters', icon: '🐝', strength: '1.5', cost: '1.25', work: 4, people: 'hive', away: 'buzz home, a little dizzy',
    traits: ['🪽 Flies over anything in the way', '🔱 Fights up close with a spear'], home: 'Drone Nest', hp: 6, speed: 6, flies: true },
  squirrel: { name: 'Squirrel Shooter', plural: 'Squirrel Shooters', icon: '🐿️', strength: '1.5', cost: '1.25', work: 4, people: 'bramble', away: 'scamper home, cheeks full of acorns',
    traits: ['🌰 Shoots acorns with a slingshot, from far away', '🌳 Quick on its feet'], home: 'Acorn Drey', hp: 6, speed: 6, ranged: true },
  // Each people's second unit (M2y) [Sean 12/22: "an armored rhinoceros beetle" and "a tough badger warrior"], from the upgraded dwelling [Sean 12/23].
  beetle: { name: 'Rhino Beetle', plural: 'Rhino Beetles', icon: '🪲', strength: '4.5', cost: '3.75', work: 10, people: 'hive', away: 'trundle home, polishing their shells',
    traits: ['🛡️ Slow and sturdy', '🦏 Its horn hits two enemies lined up'], home: 'Grand Nest', hp: 12, speed: 4, trick: 'through' },
  badger: { name: 'Badger Warrior', plural: 'Badger Warriors', icon: '🦡', strength: '4.5', cost: '3.75', work: 10, people: 'bramble', away: 'march home, grumbling',
    traits: ['🛡️ Tough, and stands its ground', '💢 Hits back every time it’s hit'], home: 'Grand Drey', hp: 10, speed: 5, trick: 'stubborn' },
  wolf: { name: 'Thistle Wolf', plural: 'Thistle Wolves', icon: '🐺', strength: '1.2', away: 'run off with their tails tucked', joins: true, hp: 7, speed: 6 },
  fairy: { name: 'Stray Fairy', plural: 'Stray Fairies', icon: '🧚', strength: '0.8', away: 'flutter up and away', joins: true, hp: 5, speed: 6, flies: true },
  newt: { name: 'Marsh Newt', plural: 'Marsh Newts', icon: '🦎', strength: '1.1', away: 'slither back into the reeds', hp: 7, speed: 5 },
  golem: { name: 'Rock Golem', plural: 'Rock Golems', icon: '🪨', strength: '2.5', away: 'crumble into pebbles', hp: 15, speed: 5, pack: 1 },
  mushroom: { name: 'Grumpy Mushroom', plural: 'Grumpy Mushrooms', icon: '🍄', strength: '0.9', away: 'stomp off, grumbling', hp: 6, speed: 5 },
  // From events (events.ts):
  goblin: { name: 'Goblin', plural: 'Goblins', icon: '👺', strength: '1.3', away: 'scatter, shouting for their king', hp: 8, speed: 5 },
  dragonling: { name: 'Dragonling', plural: 'Dragonlings', icon: '🐉', strength: '3.0', away: 'flap home, sulking', hp: 14, speed: 6, flies: true },
  // What the ruler carries that hits by itself (gear.ts, M3o). It counts in the army's strength, and nobody can knock it out.
  starsteel: { name: 'Starsteel Blade', plural: 'Starsteel Blades', icon: '🌠', strength: '2.0', away: 'is carried home, still shining', item: true },
  hickory: { name: 'Hickory Club', plural: 'Hickory Clubs', icon: '🏏', strength: '1.0', away: 'is carried home', item: true },
  oakheart: { name: 'Oakheart Hammer', plural: 'Oakheart Hammers', icon: '🔨', strength: '5.0', away: 'is carried home', item: true },
  // Summoned by spells (M1p): they cost mana a day, not food.
  pixie: { name: 'Pixie', plural: 'Pixies', icon: '🧚', strength: '0.8', away: 'zip home, giggling', summoned: true, hp: 4, speed: 7, flies: true },
  'spirit-bear': { name: 'Spirit Bear', plural: 'Spirit Bears', icon: '🐻', strength: '4.0', away: 'fade back into the forest', summoned: true, hp: 18, speed: 5 },
  treant: { name: 'Elder Treant', plural: 'Elder Treants', icon: '🌳', strength: '6.0', away: 'stroll home, creaking', summoned: true, hp: 28, speed: 2, trick: 'roots' },
};

/**
 * How each unit sounds in battle [Sean 12/19]. `step`: its own footstep (a file in art/sfx, from
 * Kenney's RPG Audio, CC0) and how fast it plays (slower is heavier): one footstep per kind of
 * unit, so each always sounds the same. Fliers have `wings` instead, made in code. `swing`: its
 * attack. `body`: what a hit on it sounds like [Sean]: stone (the mining clink, "anything made of
 * rock or stone like the rock golems"), wood (the wooden bonk, slowed), armor (the metal pots and
 * the plate: "anything armored being hit"); anything else gets a soft thump.
 */
export type Swing = 'spear' | 'sling' | 'bite' | 'pollen' | 'tongue' | 'slam' | 'bonk' | 'club' | 'flame' | 'zap' | 'paw' | 'branch' | 'blade';
export interface UnitSound { step?: { file: string; rate: number }; wings?: 'buzz' | 'flutter' | 'flap'; swing: Swing; body?: 'stone' | 'wood' | 'armor' }
export const UNIT_SOUNDS: Record<UnitId, UnitSound> = {
  drone: { wings: 'buzz', swing: 'spear' }, // steel: the knife slices [Sean]
  squirrel: { step: { file: 'footstep_carpet_000', rate: 1.1 }, swing: 'sling' }, // "an even softer paw" [Sean]
  beetle: { step: { file: 'footstep06', rate: 0.7 }, swing: 'slam', body: 'armor' },
  badger: { step: { file: 'footstep08', rate: 0.9 }, swing: 'club', body: 'armor' },
  wolf: { step: { file: 'footstep05', rate: 1 }, swing: 'bite' }, // the softest, closest to a paw [Sean]
  fairy: { wings: 'flutter', swing: 'pollen' },
  newt: { step: { file: 'footstep04', rate: 1.2 }, swing: 'tongue' },
  golem: { step: { file: 'footstep01', rate: 0.55 }, swing: 'slam', body: 'stone' },
  mushroom: { step: { file: 'footstep07', rate: 0.9 }, swing: 'bonk' },
  goblin: { step: { file: 'footstep00', rate: 1.1 }, swing: 'club', body: 'armor' }, // a dented pot-lid shield
  dragonling: { wings: 'flap', swing: 'flame' },
  starsteel: { swing: 'blade' }, // the ruler's blade: chop, steel [Sean]
  hickory: { swing: 'club' }, oakheart: { swing: 'slam' },
  pixie: { wings: 'flutter', swing: 'zap' },
  'spirit-bear': { step: { file: 'footstep09', rate: 0.8 }, swing: 'paw' },
  treant: { step: { file: 'footstep03', rate: 0.6 }, swing: 'branch', body: 'wood' },
};

/** What a beaten lair or wanderer leaves behind. */
export interface Treasure { gold?: string; wood?: number; stone?: number; food?: string }

export const LAIRS: { unit: UnitId; name: string; count: number; treasure: Treasure; event?: boolean }[] = [
  { unit: 'golem', name: 'Golem Quarry', count: 3, treasure: { gold: '3.5', stone: 3 } },
  { unit: 'newt', name: 'Newt Pond', count: 5, treasure: { gold: '4.5' } },
  { unit: 'mushroom', name: 'Mushroom Ring', count: 6, treasure: { gold: '3', food: '6' } },
  { unit: 'goblin', name: 'Goblin King’s Camp', count: 6, treasure: { gold: '7.5', stone: 3 }, event: true }, // only from the Rise of the Goblin King
];
const PLACED_LAIRS = LAIRS.filter((l) => !l.event);
export const WANDERERS: { unit: UnitId; count: number; treasure: Treasure }[] = [
  { unit: 'wolf', count: 3, treasure: { gold: '2' } },
  { unit: 'fairy', count: 3, treasure: { gold: '1.75' } },
];

/**
 * A monster stack on the map. A lair stays put and is `done` once beaten; a wanderer roams.
 * `tier` (1 to 4, from how far from home it started): its count and treasure are that many times a
 * near one's, and a wandering band grows up to that many times 9.
 */
export interface Monster {
  id: number; kind: 'lair' | 'wanderer' | 'raider' | 'guard' | 'keeper'; // guard: a neighbor's town's soldiers, facing a siege (M3e), never on the map. keeper: they stay put, guarding an artifact (M3o, keepers.ts)
  unit: UnitId; count: number; x: number; y: number; done?: boolean; tier?: number;
  /** Rusty's reading, kept when the student solved the comparison and backed off [Sean 12/18]: shown on the map. */
  scouted?: { text: string; day: number };
  /** The skill Rusty's report asked for today (reports.ts), so it stays the same if the student walks away and comes back. */
  asked?: { day: number; skill: string };
  /** Raiders (M2z, raids.ts): the town they're walking to, and the morning they reach its gate. */
  raid?: { town: number; day: number; from?: RivalId }; // `from`: a neighbor's army on the march (M3e, war.ts)
  /** What a keeper's stack is guarding (M3o). */
  relic?: GearId;
}

/** How many of each kind: the counts behind an army's strength (worked out from its slots). */
export type Army = Partial<Record<UnitId, number>>;

/** Units from before M1q, in old saves: they became the peoples' first units. */
export const OLD_UNITS: Record<string, UnitId> = { 'bee-guard': 'drone', 'thorn-knight': 'squirrel' };

/* ---------------------------------------------------------------- stacks and slots [Sean 12/19] */

/** One stack: a kind of unit and how many. */
export interface Stack { unit: UnitId; count: number }
/** An army or a garrison: 7 slots in order (the formation), each a stack or empty. */
export type Slots = (Stack | null)[];
export const SLOTS = 7;
export const emptySlots = (): Slots => Array<Stack | null>(SLOTS).fill(null);
export const stacksOf = (s: Slots): Stack[] => s.filter((x): x is Stack => !!x && x.count > 0);

/** The counts behind some slots, for strength and food. */
export function countsOf(...all: Slots[]): Army {
  const a: Army = {};
  for (const s of all) for (const x of stacksOf(s)) a[x.unit] = (a[x.unit] ?? 0) + x.count;
  return a;
}

/** Where n of a unit would go: the first stack of that unit, or else the first empty slot (-1: no room). */
export function slotFor(s: Slots, unit: UnitId): number {
  const same = s.findIndex((x) => x?.unit === unit);
  return same >= 0 ? same : s.findIndex((x) => !x);
}

/** Add n of a unit: onto its stack, or into the first empty slot. Null when there's no room. */
export function addTo(s: Slots, unit: UnitId, n: number): Slots | null {
  if (n <= 0) return s;
  const i = slotFor(s, unit);
  if (i < 0) return null;
  return s.map((x, k) => (k === i ? { unit, count: (x?.count ?? 0) + n } : x));
}

/** Take n of a unit away, from the last stacks first. Throws when there aren't that many. */
export function takeFrom(s: Slots, unit: UnitId, n: number): Slots {
  if ((countsOf(s)[unit] ?? 0) < n) throw new Error(`Not ${n} ${UNITS[unit].plural} there.`);
  const out = [...s];
  for (let k = out.length - 1; k >= 0 && n > 0; k--) {
    const x = out[k];
    if (x?.unit !== unit) continue;
    const t = Math.min(n, x.count);
    out[k] = x.count - t ? { unit, count: x.count - t } : null;
    n -= t;
  }
  return out;
}

/** Old saves kept counts: the same troops, set in slots in the order of the unit list. What doesn't fit comes back in `extra`. */
export function slotsFrom(a: Record<string, number>): { slots: Slots; extra: Army; items: UnitId[] } {
  let slots = emptySlots();
  const extra: Army = {}, items: UnitId[] = [];
  for (const [k, n] of Object.entries(a)) {
    const unit = (OLD_UNITS[k] ?? k) as UnitId;
    if (!UNITS[unit] || !(n > 0)) continue;
    if (UNITS[unit].item) { for (let j = 0; j < n; j++) items.push(unit); continue; }
    const next = addTo(slots, unit, n);
    if (next) slots = next;
    else extra[unit] = (extra[unit] ?? 0) + n;
  }
  return { slots, extra, items };
}

/** A stack in words: "4 Drone Fighters". */
export const stackWords = (x: Stack): string => `${x.count} ${x.count === 1 ? UNITS[x.unit].name : UNITS[x.unit].plural}`;

export const STARTING_RECRUITS = 3;
export const RECRUITS_PER_HARVEST = 2;
export const MAX_RECRUITS = 9;
/** The second units are three times as strong, so fewer come: 2 when the dwelling grows, 1 more every Harvest Day, up to 4 (M2y, Claude's numbers). */
export const SECOND_RECRUITS = { first: 2, week: 1, most: 4 };
/** Each people's second unit [Sean 12/22], from the dwelling's second level [Sean 12/23]. */
export const SECOND_UNIT: Record<PeopleId, UnitId> = { hive: 'beetle', bramble: 'badger' };
export const isSecond = (id: UnitId): boolean => id === SECOND_UNIT.hive || id === SECOND_UNIT.bramble;
export const MAX_WANDERERS = 9; // a wandering stack grows by 1 each Harvest Day, up to this

/** How many soldiers: magic items don't count (or eat). */
export const armySize = (a: Army): number => (Object.entries(a) as [UnitId, number][]).reduce((n, [u, k]) => n + (UNITS[u].item ? 0 : k ?? 0), 0);
/** How many soldiers eat food: summoned units drink mana instead. */
export const armyEaters = (a: Army): number => (Object.entries(a) as [UnitId, number][]).reduce((n, [u, k]) => n + (UNITS[u].item || UNITS[u].summoned ? 0 : k ?? 0), 0);
/** The army without its summoned units (when the magic is asleep, they don't fight). */
export const withoutSummons = (a: Army): Army => Object.fromEntries((Object.entries(a) as [UnitId, number][]).filter(([u]) => !UNITS[u].summoned)) as Army;

/** An army's strength, worked out: each kind of unit, count × strength, added up. Exact tenths. A carried item adds its own. */
export function strengthSum(a: Army): Sum {
  return sum((Object.entries(a) as [UnitId, number][]).filter(([, n]) => n > 0).map(([u, n]) => (UNITS[u].item && n === 1 ? plain(UNITS[u].icon, UNITS[u].name, UNITS[u].strength, 1)
    : times(UNITS[u].icon, `${n} ${n === 1 ? UNITS[u].name : UNITS[u].plural}`, n, UNITS[u].strength, 1))), 'strength', 1);
}
export const armyStrength = (a: Army): Q => strengthSum(a).total;

/** The army's strength worked out, for the battle receipt: "5 Bee Guards × 1.5 = 7.5". */
export function armyLines(a: Army): string[] {
  return (Object.entries(a) as [UnitId, number][]).filter(([, n]) => n > 0)
    .map(([u, n]) => `${UNITS[u].icon} ${n} ${n === 1 ? UNITS[u].name : UNITS[u].plural} × ${UNITS[u].strength} = ${Q.dec(UNITS[u].strength).mul(Q.int(n)).toDecimal(1)}`); // 6 × 1.5 = 9.0, as the card writes it
}

/** The gold in each raider's bag: what each one drops when it's beaten, and what each one carries off when it isn't (raids.ts). */
export const RAIDER_GOLD = '0.75';

export const monsterStrength = (m: Monster): Q => Q.dec(UNITS[m.unit].strength).mul(Q.int(m.count));
export const monsterName = (m: Monster): string => (m.raid?.from ? UNITS[m.unit].plural : m.kind === 'raider' ? `${UNITS[m.unit].name} raiders` : m.kind === 'lair' ? LAIRS.find((l) => l.unit === m.unit)!.name : UNITS[m.unit].plural);
/** What beating a stack brings: a far stack (tier 2 to 4) guards that many times a near one's treasure. Exact. */
export function treasureOf(m: Monster): Treasure {
  if (m.kind === 'raider') return { gold: Q.dec(RAIDER_GOLD).mul(Q.int(m.count)).toDecimal() }; // each one drops its bag
  if (m.kind === 'keeper') return {}; // the artifact is the treasure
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
