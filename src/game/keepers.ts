/**
 * Verde · the artifacts on the map, and the monsters that guard them (M3o) [Sean 12/25: "Like Heroes, there should be
 * artifacts on the map that are protected by groups of enemies, with stronger enemies protecting stronger items"].
 *
 * Every artifact but the Starsteel Blade is out there from the morning troops open, one of each, in a place of its own.
 * The farther from the first town, the stronger the artifact and its guards. A guard stack stays where it is and never
 * grows, so a student can look at what it's guarding, go away, and come back with a bigger army. It's a `Monster` of kind
 * 'keeper' with its `relic`, and facing it works like facing any stack: Rusty's report, the call, the battle.
 *
 * The first one is close, and three soldiers can take it. The first three things for the hands that make the army hit
 * harder (a club, a banner, a sword) are all fairly near, so the first "which one helps more?" comes early.
 * Pure rules, from the realm's seed. Claude's numbers; tools/game/gear.ts plays them.
 */
import { rng } from '../math/rng';
import { UNITS, monsterStrength, type Monster, type UnitId } from './army';
import { Q } from '../math/rational';
import { GEAR, gear, kitOf, newKit, owned, type GearId, type GearInfo } from './gear';
import { COLS, MOVE_COST, awayFrom, distance, neighbors, standable, terrainAt, type Hex } from './island';
import { ageOf, isOpen } from './opens';
import { islandOf, sites, type Realm } from './realm';
import { rivalSeeds, rivalTowns } from './rivals';

type Rank = GearInfo['rank'];
/** How far from the first town each rank waits, in hexes. */
export const BANDS: Record<Rank, readonly [number, number]> = { 1: [8, 24], 2: [20, 40], 3: [34, 60], 4: [48, 200] };
/** How strong each rank's guards are, in all: the nearest of a rank meets the first number, the farthest the second. */
export const GUARDS: Record<Rank, readonly [string, string]> = { 1: ['4.5', '9'], 2: ['11', '18'], 3: ['23', '32'], 4: ['38', '52'] };
/** The first find: this close, and this strong. Three first soldiers are 4.5. */
export const FIRST_FIND = { near: 5, far: 9, strength: '3.2' };
/** How far apart they are, and how far from a town. */
const APART = 5, CLEAR = 4;

/** Who guards what, by the land it's on. The stronger ranks get sturdier monsters, so their numbers stay readable. */
type Land = 'grass' | 'sand' | 'forest' | 'hills';
const WHO: Record<Land, readonly UnitId[]> = { grass: ['wolf', 'fairy', 'goblin'], sand: ['newt', 'goblin'], forest: ['mushroom', 'wolf'], hills: ['golem', 'goblin'] };
// Rank 2 meets bandits and lost patrols, and ranks 3 and 4 the big ones (M3r) [Sean 12/27]. No pack of the peoples' own shooters, Marauders or slow
// troops: a stronger army of slow troops lost to wild Conjurers nearly every time (tools/game/balance.ts), and Rusty's number has to be a fair guide.
const FINE: Record<Land, readonly UnitId[]> = { grass: ['bandit', 'goblin', 'drone', 'wolf'], sand: ['newt', 'bandit', 'goblin'], forest: ['drone', 'mushroom', 'bandit'], hills: ['golem', 'drone', 'goblin'] };
const RARE: Record<Land, readonly UnitId[]> = { grass: ['hydra', 'golem', 'iron'], sand: ['hydra', 'newt', 'wyrm'], forest: ['hydra', 'mushroom', 'wolf'], hills: ['iron', 'golem', 'wyrm'] };
const GREAT: Record<Land, readonly UnitId[]> = { grass: ['hydra', 'iron'], sand: ['wyrm', 'hydra'], forest: ['hydra', 'wyrm'], hills: ['wyrm', 'iron'] };
const guardsFor = (land: string, rank: Rank, k: number): UnitId => { const all = { 1: WHO, 2: FINE, 3: RARE, 4: GREAT }[rank][land as Land]; return all[k % all.length]; };
/** Who would guard this artifact on that land. */
export const guardedBy = (land: string, relic: GearId, k: number): UnitId => guardsFor(land, gear(relic).rank, k);
/** How many of a unit come nearest to a stack's strength, and never none. */
const howMany = (unit: UnitId, strong: Q): number => Math.max(1, strong.div(Q.dec(UNITS[unit].strength)).add(Q.of(1, 2)).floor());
export const strengthFor = (unit: UnitId, m: Monster): number => howMany(unit, monsterStrength(m));

/** The order each rank is put out in, nearest first, by the seed: what makes the army hit harder leads, so choices come early. */
function order(g: ReturnType<typeof rng>): GearInfo[] {
  const mix = (xs: GearInfo[]) => { const a = [...xs]; for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(g.next() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const out = GEAR.filter((x) => x.id !== 'starsteel-blade'), hands = (x: GearInfo) => x.rank === 1 && x.fits === 'hand' && (x.strikes || x.each || x.attack), lead = mix(out.filter(hands)), rest = mix(out.filter((x) => x.rank === 1 && !hands(x)));
  // One of the three first, and the others close behind: 1st, 2nd and 4th.
  const first = [lead[0], lead[1], rest[0], lead[2], ...rest.slice(1)];
  return [...first, ...([2, 3, 4] as Rank[]).flatMap((r) => mix(out.filter((x) => x.rank === r)))];
}

/** Put the artifacts and their guards on the map. A realm gets them once (`realm.keepers` marks it), wherever its towns are by then. */
export function layKeepers(r: Realm): Realm {
  const isl = islandOf(r), g = rng((isl.seed ^ 0x6e47a5) >>> 0), home: Hex = r.towns[0] ?? isl.start, spots = sites(r), have = new Set(owned(r));
  const people: Hex[] = [...r.towns, ...rivalTowns(r), ...rivalSeeds(r)], walkers = [r.hero, ...(r.seedlings ?? [])].filter((h): h is Hex => !!h);
  const land: Hex[] = [];
  for (let i = 0; i < isl.tiles.length; i++) { const h = { x: i % COLS, y: Math.floor(i / COLS) }; if (Number.isFinite(MOVE_COST[terrainAt(isl, h)])) land.push(h); }
  for (let k = land.length - 1; k > 0; k--) { const j = Math.floor(g.next() * (k + 1)); [land[k], land[j]] = [land[j], land[k]]; }
  const out: Monster[] = [], id = Math.max(0, ...r.monsters.map((m) => m.id)) + 1;
  // Never in a pass: something standing where the way is one hex wide would shut it.
  const open = (h: Hex) => neighbors(h).filter((n) => Number.isFinite(MOVE_COST[terrainAt(isl, n)])).length >= 5;
  const away = awayFrom(isl, home), free = (h: Hex, apart: number) => open(h) && standable(isl, h) && !spots.some((s) => distance(s, h) < 2) && !people.some((t) => distance(t, h) < CLEAR) && !walkers.some((w) => distance(w, h) < 2)
    && !r.monsters.some((m) => distance(m, h) < 2) && !out.some((m) => distance(m, h) < apart);
  const put = (x: GearInfo, near: number, far: number, strong: (d: number) => Q) => {
    const at = (a: number, b: number, apart: number) => land.find((h) => { const d = away(h); return d >= a && d <= b && free(h, apart); });
    const h = at(near, far, APART) ?? at(near, far, 3) ?? at(near, far + 12, 3) ?? at(CLEAR, 200, 3);
    if (!h) return;
    const unit = guardsFor(terrainAt(isl, h), x.rank, Math.floor(g.next() * 12)), n = howMany(unit, strong(away(h)));
    out.push({ id: id + out.length, kind: 'keeper', unit, count: n, x: h.x, y: h.y, relic: x.id });
  };
  const all = order(g).filter((x) => !have.has(x.id));
  all.forEach((x) => {
    if (x === all[0]) { put(x, FIRST_FIND.near, FIRST_FIND.far, () => Q.dec(FIRST_FIND.strength)); return; }
    const [near, far] = BANDS[x.rank], same = all.filter((y) => y.rank === x.rank), k = same.indexOf(x), [weak, strong] = GUARDS[x.rank].map((s) => Q.dec(s));
    // The ones put out first are the nearer ones: each has its own ring of the band.
    const ring = (far === 200 ? 30 : far - near) / same.length, a = Math.floor(near + ring * k), b = far === 200 ? 200 : Math.ceil(near + ring * (k + 1)) + 3;
    put(x, a, b, () => weak.add(strong.sub(weak).mul(Q.of(k, Math.max(1, same.length - 1)))));
  });
  return { ...r, monsters: [...r.monsters, ...out], gear: kitOf(r) ?? newKit() };
}

/** The artifacts arrive with the first troops, and an older realm gets them when it opens. */
export const keepersDue = (r: Realm): boolean => !r.keepers && r.towns.length > 0 && ageOf(r) > 0 && isOpen(r, 'troops');
export const withKeepers = (r: Realm): Realm => (keepersDue(r) ? { ...layKeepers(r), keepers: true } : r);

/** Every artifact still being guarded on the map. */
export const guarded = (r: Realm): (Monster & { relic: GearId })[] => r.monsters.filter((m): m is Monster & { relic: GearId } => !!m.relic && !m.done);
