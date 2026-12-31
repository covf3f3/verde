/**
 * Verde · the ruler's gear (M3o) [Sean 12/25: "an inventory for the ruler (two hand items, hat, necklace, ring,
 * boots)… artifacts on the map that are protected by groups of enemies, with stronger enemies protecting stronger
 * items. This allows us to build in that RPG sense of progression without having to do a whole leveling system"].
 *
 * There are 36 artifacts, one of each in a realm. 35 wait on the map from the day troops open, each with monsters
 * guarding it (keepers.ts); the Starsteel Blade falls from the sky (events.ts). What the ruler finds goes into the
 * bag, and the ruler wears what the student picks: one thing in each hand, a hat, a necklace, a ring and boots.
 *
 * Two kinds of help. What helps in battle works the moment it's on. What helps the realm (moves, gold, food, wood,
 * mana, Lore, sight) starts the morning after it's put on, so changing rings before bed earns nothing [Sean 12/21,
 * about jobs: no switching trick]. Taking a ring off for a battle costs that night's gold.
 *
 * The math is in choosing. A club hits for the same 1.0 whatever the army; a banner adds 0.2 for each soldier; a sword
 * makes every hit × 1.1. Which one helps most depends on the army, so the student guesses, then sees both worked out
 * (`roundOf`) [Sean 12/25]. Pure rules, exact numbers, no screen code; gearview.ts draws it. Names are Sean's list
 * of 12/25 and the numbers are Claude's: tools/game/gear.ts measures them.
 */
import { Q } from '../math/rational';
import { UNITS, type Army, type UnitId } from './army';
import type { Realm } from './realm';

export type GearId = 'hickory-club' | 'briar-sword' | 'starsteel-blade' | 'thornwood-spear' | 'oakheart-hammer' | 'moonpetal-staff'
  | 'barkwood-buckler' | 'burr-shield' | 'sunflower-shield' | 'sprout-wand' | 'dandelion-banner' | 'firefly-lantern'
  | 'acorn-cap' | 'straw-hat' | 'stargazer-hat' | 'captains-plume' | 'thistle-helm' | 'oak-crown'
  | 'clover-charm' | 'berry-beads' | 'honey-locket' | 'dewdrop-pendant' | 'amber-heart' | 'dragons-tear'
  | 'copper-band' | 'vine-ring' | 'honeycomb-ring' | 'ladybug-ring' | 'moonstone-ring' | 'four-seasons'
  | 'puddle-boots' | 'moss-slippers' | 'goat-boots' | 'fern-striders' | 'windleaf-boots' | 'cloudhopper-boots';

/** Where something is worn. Anything for the hands fits either one. */
export type Place = 'left' | 'right' | 'hat' | 'neck' | 'ring' | 'boots';
export type Fits = 'hand' | 'hat' | 'neck' | 'ring' | 'boots';
export const PLACES: readonly Place[] = ['hat', 'neck', 'left', 'right', 'ring', 'boots'];
export const PLACE_NAME: Record<Place, string> = { left: 'left hand', right: 'right hand', hat: 'hat', neck: 'necklace', ring: 'ring', boots: 'boots' };

export interface GearInfo {
  id: GearId; name: string; icon: string; fits: Fits;
  rank: 1 | 2 | 3 | 4; // how strong: 1 is guarded by a few monsters near home, 4 by a crowd at the edge of the map
  text: string; // what it does, one short sentence
  /* In battle, as soon as it's on: */
  strikes?: UnitId; // hits by itself at the start of each round. It counts in the army's strength, as the Starsteel Blade always has
  attack?: number; defense?: number; // points of the ruler's skill, a tenth each (fight.ts `Skill`)
  each?: string; // every soldier hits this much harder
  thorns?: string; // back at monsters that hit up close
  lucky?: number; // more of the army's hits are lucky, in twelfths
  steady?: true; // none of the army's hits are unlucky
  casting?: number; // more Casting in a battle
  mend?: number; // knocked-out soldiers who get back up when the army wins
  /* For the realm, from the next morning: */
  gold?: string; wood?: number; food?: string; mana?: number; lore?: number; // each day
  moves?: number; sight?: number; easy?: 'hills' | 'forest'; // on the map; `easy`: that land costs 1 move, not 2
}

/** What each rank is called on screen. */
export const RANKS: Record<1 | 2 | 3 | 4, string> = { 1: 'Handy', 2: 'Fine', 3: 'Rare', 4: 'Legendary' };

const G = (id: GearId, icon: string, name: string, fits: Fits, rank: 1 | 2 | 3 | 4, text: string, does: Partial<GearInfo>): GearInfo => ({ id, icon, name, fits, rank, text, ...does });
export const GEAR: readonly GearInfo[] = [
  // Hands. A flat hit, more for each soldier, and more for every hit all turn up at rank 1, so the first real choice comes early.
  G('hickory-club', '🏏', 'Hickory Club', 'hand', 1, 'Hits the strongest group for 1.0 at the start of each round.', { strikes: 'hickory' }),
  G('dandelion-banner', '🚩', 'Dandelion Banner', 'hand', 1, 'Every soldier hits 0.2 harder.', { each: '0.2' }),
  G('briar-sword', '🗡️', 'Briar Sword', 'hand', 1, 'Your army’s hits are × 1.1.', { attack: 1 }),
  G('barkwood-buckler', '🛡️', 'Barkwood Buckler', 'hand', 1, 'Hits on your army are × 0.9.', { defense: 1 }),
  G('sprout-wand', '🌱', 'Sprout Wand', 'hand', 2, 'Adds 5 to your Casting in every battle.', { casting: 5 }),
  G('burr-shield', '🦔', 'Burr Shield', 'hand', 2, 'Anyone who hits your army up close gets 0.5 back.', { thorns: '0.5' }),
  G('firefly-lantern', '🏮', 'Firefly Lantern', 'hand', 2, 'Your ruler sees 2 hexes farther.', { sight: 2 }),
  G('thornwood-spear', '🔱', 'Thornwood Spear', 'hand', 3, 'Your army’s hits are × 1.2.', { attack: 2 }),
  G('starsteel-blade', '🌠', 'Starsteel Blade', 'hand', 3, 'Hits the strongest group for 5.0 at the start of each round.', { strikes: 'starsteel' }), // 5.0 since M3v: more than a × 1.1 sword brings until an army is past 50.0 [Sean 12/28]
  G('sunflower-shield', '🌻', 'Sunflower Shield', 'hand', 3, 'Hits on your army are × 0.8.', { defense: 2 }),
  G('oakheart-hammer', '🔨', 'Oakheart Hammer', 'hand', 4, 'Hits the strongest group for 10.0 at the start of each round.', { strikes: 'oakheart' }),
  G('moonpetal-staff', '🌙', 'Moonpetal Staff', 'hand', 4, 'Adds 12 to your Casting in every battle.', { casting: 12 }),
  // Hats.
  G('acorn-cap', '🌰', 'Acorn Cap', 'hat', 1, 'Brings in 1 wood a day.', { wood: 1 }),
  G('straw-hat', '👒', 'Harvest Straw Hat', 'hat', 1, 'Grows 2 more food a day.', { food: '2' }),
  G('stargazer-hat', '🔭', 'Stargazer Hat', 'hat', 2, 'Adds 5 Lore a day.', { lore: 5 }),
  G('captains-plume', '🪶', 'Captain’s Plume', 'hat', 2, 'Your army’s hits are × 1.1.', { attack: 1 }),
  G('thistle-helm', '🪖', 'Thistle Helm', 'hat', 3, 'Every soldier hits 0.3 harder.', { each: '0.3' }),
  G('oak-crown', '👑', 'Crown of the Oak King', 'hat', 4, 'Your army’s hits are × 1.3.', { attack: 3 }),
  // Necklaces.
  G('clover-charm', '🍀', 'Clover Charm', 'neck', 1, 'Lucky hits come twice as often: 2 in 12, not 1 in 12.', { lucky: 1 }),
  G('berry-beads', '🫐', 'Berry Beads', 'neck', 1, 'Every soldier hits 0.1 harder.', { each: '0.1' }),
  G('honey-locket', '🍯', 'Honey Locket', 'neck', 2, 'When you win, 1 knocked-out soldier gets back up.', { mend: 1 }),
  G('dewdrop-pendant', '💧', 'Dewdrop Pendant', 'neck', 2, 'Adds 4 mana a day.', { mana: 4 }),
  G('amber-heart', '🧡', 'Amber Heart', 'neck', 3, 'Your army’s hits are × 1.2.', { attack: 2 }),
  G('dragons-tear', '🐲', 'Dragon’s Tear', 'neck', 4, 'Every soldier hits 0.5 harder.', { each: '0.5' }),
  // Rings.
  G('copper-band', '🪙', 'Copper Band', 'ring', 1, 'Brings in 0.25 gold a day.', { gold: '0.25' }),
  G('vine-ring', '🌿', 'Vine Ring', 'ring', 1, 'Every soldier hits 0.1 harder.', { each: '0.1' }),
  G('honeycomb-ring', '🔶', 'Honeycomb Ring', 'ring', 2, 'Brings in 0.5 gold a day.', { gold: '0.5' }),
  G('ladybug-ring', '🐞', 'Ladybug Ring', 'ring', 2, 'Your army never has an unlucky hit.', { steady: true }),
  G('moonstone-ring', '🌕', 'Moonstone Ring', 'ring', 3, 'Adds 8 mana a day.', { mana: 8 }),
  G('four-seasons', '🍂', 'Ring of Four Seasons', 'ring', 4, 'Every soldier hits 0.4 harder.', { each: '0.4' }),
  // Boots.
  G('puddle-boots', '💦', 'Puddle Boots', 'boots', 1, 'Your ruler walks 1 more move a day.', { moves: 1 }),
  G('moss-slippers', '🌾', 'Moss Slippers', 'boots', 1, 'Your ruler sees 1 hex farther.', { sight: 1 }),
  G('goat-boots', '🐐', 'Goat Boots', 'boots', 2, 'Hills cost your ruler 1 move, not 2.', { easy: 'hills' }),
  G('fern-striders', '🌲', 'Fern Striders', 'boots', 2, 'Forests cost your ruler 1 move, not 2.', { easy: 'forest' }),
  G('windleaf-boots', '🍃', 'Windleaf Boots', 'boots', 3, 'Your ruler walks 2 more moves a day.', { moves: 2 }),
  G('cloudhopper-boots', '☁️', 'Cloudhopper Boots', 'boots', 4, 'Your ruler walks 4 more moves a day.', { moves: 4 }),
];
const BY_ID = new Map(GEAR.map((g) => [g.id, g]));
export const gear = (id: GearId): GearInfo => BY_ID.get(id)!;

/* ---------------------------------------------------------------- the ruler's kit */

/** What the ruler wears, the day each thing went on, and what's in the bag. `fresh`: found, and not looked at yet. `guesses`: how many "which one hits harder?" guesses, and how many were right. `saw`: the army at the last of them (`armySign`). */
export interface Kit { on: Partial<Record<Place, GearId>>; since: Partial<Record<Place, number>>; bag: GearId[]; fresh?: GearId[]; guesses?: [number, number]; saw?: string }
export const newKit = (): Kit => ({ on: {}, since: {}, bag: [] });
type Wearer = Pick<Realm, 'gear' | 'day'>;
export const kitOf = (r: Pick<Realm, 'gear'>): Kit => r.gear ?? newKit();
export const wornIn = (k: Kit): GearInfo[] => PLACES.flatMap((p) => (k.on[p] ? [gear(k.on[p]!)] : []));
/** Everything the ruler has found, worn or in the bag. */
export const owned = (r: Pick<Realm, 'gear'>): GearId[] => { const k = kitOf(r); return [...PLACES.flatMap((p) => (k.on[p] ? [k.on[p]!] : [])), ...k.bag]; };
/** The ruler's gear screen comes with the first find [Sean 12/25]. */
export const hasGear = (r: Pick<Realm, 'gear'>): boolean => owned(r).length > 0;

/** It helps the realm, not the battle: it starts the morning after it's put on. */
export const forRealm = (g: GearInfo): boolean => !!(g.gold || g.wood || g.food || g.mana || g.lore || g.moves || g.sight || g.easy);
/** It changes how hard the army hits: a club, a banner, a sword. Two of these can be compared, exactly. */
/** It changes a battle in a way the army's strength doesn't show: everything for battle but a club or a blade, which count in it. */
export const tilts = (g: GearInfo): boolean => !forRealm(g) && !g.strikes;
export const forHits = (g: GearInfo): boolean => !!(g.strikes || g.attack || g.each);
/** What helps the realm today: worn since before this morning. */
export const working = (r: Wearer): GearInfo[] => { const k = kitOf(r); return PLACES.flatMap((p) => (k.on[p] && forRealm(gear(k.on[p]!)) && (k.since[p] ?? 0) < r.day ? [gear(k.on[p]!)] : [])); };
/** Something for the realm that only went on today. */
export const startsTomorrow = (r: Wearer, p: Place): boolean => { const k = kitOf(r), id = k.on[p]; return !!id && forRealm(gear(id)) && (k.since[p] ?? 0) >= r.day; };

const total = (gs: GearInfo[], f: (g: GearInfo) => number | undefined): number => gs.reduce((n, g) => n + (f(g) ?? 0), 0);
export const gearMoves = (r: Wearer): number => total(working(r), (g) => g.moves);
export const gearSight = (r: Wearer): number => total(working(r), (g) => g.sight);
export const gearMana = (r: Wearer): number => total(working(r), (g) => g.mana);
export const gearLore = (r: Wearer): number => total(working(r), (g) => g.lore);
/** The land the ruler's boots make easy: it costs 1 move. */
export const easyLand = (r: Wearer): 'hills' | 'forest' | null => working(r).find((g) => g.easy)?.easy ?? null;

/** Found something: into the bag, and its own screen comes next. There's only one of each. */
export function found<R extends Pick<Realm, 'gear'>>(r: R, id: GearId): R {
  if (owned(r).includes(id)) return r;
  const k = kitOf(r);
  return { ...r, gear: { ...k, bag: [...k.bag, id], fresh: [...(k.fresh ?? []), id] } };
}
/** The student has seen what they found. */
export function seenFind<R extends Pick<Realm, 'gear'>>(r: R, id: GearId): R {
  const { fresh, ...k } = kitOf(r), rest = (fresh ?? []).filter((x) => x !== id);
  return { ...r, gear: { ...k, ...(rest.length ? { fresh: rest } : {}) } };
}

/** The places something could go: either hand, or its own. An empty one first. */
export function placesFor(k: Kit, id: GearId): Place[] {
  const f = gear(id).fits;
  return f !== 'hand' ? [f] : (['right', 'left'] as Place[]).sort((a, b) => Number(!!k.on[a]) - Number(!!k.on[b]));
}
/** The kit with something from the bag put on, and what was there back in the bag. */
export function withOn(k: Kit, id: GearId, at: Place, day: number): Kit {
  const was = k.on[at];
  return { ...k, on: { ...k.on, [at]: id }, since: { ...k.since, [at]: day }, bag: [...k.bag.filter((x) => x !== id), ...(was ? [was] : [])] };
}
export function putOn<R extends Wearer>(r: R, id: GearId, at: Place = placesFor(kitOf(r), id)[0]): R {
  const k = kitOf(r);
  if (!k.bag.includes(id)) throw new Error('That isn’t in the bag.');
  if (!placesFor(k, id).includes(at)) throw new Error(`The ${gear(id).name} doesn’t go there.`);
  return seenFind({ ...r, gear: withOn(k, id, at, r.day) }, id);
}
export function takeOff<R extends Pick<Realm, 'gear'>>(r: R, at: Place): R {
  const k = kitOf(r), id = k.on[at];
  if (!id) return r;
  const { [at]: _on, ...on } = k.on, { [at]: _since, ...since } = k.since;
  return { ...r, gear: { ...k, on, since, bag: [...k.bag, id] } };
}

/* ---------------------------------------------------------------- in battle */

/** What the ruler's gear does in a battle. The ruler has to be there. */
export interface BattleGear { attack: number; defense: number; each: Q; thorns: Q; lucky: number; steady: boolean; casting: number; mend: number; strikes: UnitId[] }
export function battleGear(k: Kit): BattleGear {
  const w = wornIn(k), q = (f: (g: GearInfo) => string | undefined) => w.reduce((s, g) => s.add(Q.dec(f(g) ?? '0')), Q.int(0));
  return { attack: total(w, (g) => g.attack), defense: total(w, (g) => g.defense), each: q((g) => g.each), thorns: q((g) => g.thorns), lucky: total(w, (g) => g.lucky), steady: w.some((g) => g.steady), casting: total(w, (g) => g.casting), mend: total(w, (g) => g.mend), strikes: w.flatMap((g) => (g.strikes ? [g.strikes] : [])) };
}

const tenths = (q: Q) => q.toDecimal(1);
/**
 * One round of the army's hits, worked out a step at a time: every group hits once, with no luck. `army` is the
 * soldiers (no items); `drill` is the attack from talents. With no gear it's the army's strength. `groups`: how many of
 * the steps are one group's own, before they're added up.
 */
export function roundOf(army: Army, k: Kit, drill = 0): { total: Q; steps: string[]; groups: number } {
  const b = battleGear(k), steps: string[] = [], groups = (Object.entries(army) as [UnitId, number][]).filter(([u, n]) => n > 0 && !UNITS[u].item);
  const parts = groups.map(([u, n]) => {
    const own = Q.dec(UNITS[u].strength), each = own.add(b.each), v = each.mul(Q.int(n));
    if (b.each.gt(Q.int(0))) steps.push(`${UNITS[u].icon} ${tenths(own)} + ${tenths(b.each)} = ${tenths(each)}`);
    steps.push(`${UNITS[u].icon} ${n} × ${tenths(each)} = ${tenths(v)}`);
    return v;
  });
  let all = parts.reduce((s, v) => s.add(v), Q.int(0));
  const own = steps.length;
  if (parts.length > 1) steps.push(`${parts.map(tenths).join(' + ')} = ${tenths(all)}`);
  const up = b.attack + drill, by = [...(drill ? [['🥁', drill] as const] : []), ...wornIn(k).filter((g) => g.attack).map((g) => [g.icon, g.attack!] as const)];
  if (up && groups.length) { const t = Q.int(1).add(Q.of(up, 10)), v = all.mul(t); if (by.length > 1) steps.push(`1${by.map(([icon, n]) => ` + ${icon} ${tenths(Q.of(n, 10))}`).join('')} = ${tenths(t)}`); steps.push(`${tenths(all)} × ${tenths(t)}${by.length > 1 ? '' : ` ${by[0][0]}`} = ${tenths(v)}`); all = v; }
  for (const u of b.strikes) { const v = all.add(Q.dec(UNITS[u].strength)); steps.push(`${tenths(all)} + ${UNITS[u].icon} ${UNITS[u].strength} = ${tenths(v)}`); all = v; }
  for (const [u, n] of groups) if (UNITS[u].spits) { const hot = Q.dec(UNITS[u].spits!).mul(Q.int(n)), v = all.add(hot); steps.push(`${tenths(all)} + 🔥 ${tenths(hot)} = ${tenths(v)}`); all = v; } // nothing the ruler wears changes a fireball (M5)
  return { total: all, steps, groups: own };
}

/** Those steps for a tight spot: with more than a few, the groups' own ones stay on the gear screen, and this starts where they're added up. */
export const shortSteps = (x: { steps: string[]; groups: number }): string => (x.steps.length > 6 ? x.steps.slice(x.groups) : x.steps).join(' · ');

/** Two ways to dress, side by side: which makes a round of the army's hits bigger? */
export type Harder = 'now' | 'new' | 'same';
export interface Compare { now: { total: Q; steps: string[] }; new: { total: Q; steps: string[] }; answer: Harder }
/** What's worn at a place against something from the bag there, or null when they can't be compared as hits (or there's no army to hit with). */
export function compareAt(r: Wearer, army: Army, id: GearId, at: Place, drill = 0): Compare | null {
  const k = kitOf(r), was = k.on[at];
  if (!was || !forHits(gear(was)) || !forHits(gear(id)) || !(Object.entries(army) as [UnitId, number][]).some(([u, n]) => n > 0 && !UNITS[u].item)) return null;
  const a = roundOf(army, k, drill), b = roundOf(army, withOn(k, id, at, r.day), drill), c = a.total.cmp(b.total);
  return { now: a, new: b, answer: c > 0 ? 'now' : c < 0 ? 'new' : 'same' };
}
/** The same question about two things that don't get in each other's way: a round of hits with only the one on, and with only the other. */
export function compareAlone(army: Army, a: GearId, b: GearId, drill = 0): Compare | null {
  if (a === b || !forHits(gear(a)) || !forHits(gear(b)) || !(Object.entries(army) as [UnitId, number][]).some(([u, n]) => n > 0 && !UNITS[u].item)) return null;
  const only = (id: GearId) => roundOf(army, withOn(newKit(), id, placesFor(newKit(), id)[0], 0), drill), x = only(a), y = only(b), c = x.total.cmp(y.total);
  return { now: x, new: y, answer: c > 0 ? 'now' : c < 0 ? 'new' : 'same' };
}
/** Count a guess: how many, and how many were right. It isn't graded, and no step moves. */
export function countGuess<R extends Pick<Realm, 'gear'>>(r: R, right: boolean, army: Army): R {
  const k = kitOf(r), [n, y] = k.guesses ?? [0, 0];
  return { ...r, gear: { ...k, guesses: [n + 1, y + Number(right)], saw: armySign(army) } };
}
/** An army in a few letters, to tell later whether it has changed: "drone8,beetle2". */
export const armySign = (a: Army): string => (Object.entries(a) as [UnitId, number][]).filter(([u, n]) => n > 0 && !UNITS[u].item).map(([u, n]) => `${u}${n}`).join(',');
/**
 * Something in the bag that could beat what's on, for an army that has changed since the student last chose: a new kind of
 * soldier, or half as many again (or half as many). A sword does more for strong soldiers and a banner for many, so the
 * answer may have moved. This never says that it has. Null when there's nothing to look at again.
 */
export function lookAgain(r: Wearer, army: Army): { id: GearId; at: Place } | null {
  const k = kitOf(r), now = armySign(army);
  if (!k.saw || !now || now === k.saw) return null;
  const read = (s: string) => new Map(s.split(',').map((x) => [x.replace(/\d+$/, ''), Number(/\d+$/.exec(x)![0])])), was = read(k.saw), is = read(now), size = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const kinds = [...is.keys()].some((u) => !was.has(u)) || [...was.keys()].some((u) => !is.has(u)), grew = size(is) * 2 >= size(was) * 3 || size(is) * 2 <= size(was);
  if (!kinds && !grew) return null;
  for (const id of k.bag) if (forHits(gear(id))) for (const at of placesFor(k, id)) if (k.on[at] && forHits(gear(k.on[at]!)) && compareAt(r, army, id, at)) return { id, at };
  return null;
}

export const isGear = (v: unknown): v is GearId => typeof v === 'string' && BY_ID.has(v as GearId);
/** What's wrong with a kit read from a save code, or null. */
export function kitProblem(k: unknown): string | null {
  const x = k as Kit, id = isGear, whole = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0;
  if (!x || typeof x !== 'object' || !x.on || !x.since || typeof x.on !== 'object' || typeof x.since !== 'object' || !Array.isArray(x.bag)) return 'gear';
  for (const [p, v] of Object.entries(x.on)) if (!PLACES.includes(p as Place) || !id(v) || !placesFor(newKit(), v).includes(p as Place)) return 'gear';
  if (!Object.entries(x.since).every(([p, v]) => PLACES.includes(p as Place) && whole(v))) return 'gear';
  const all = [...Object.values(x.on), ...x.bag];
  if (!all.every(id) || new Set(all).size !== all.length) return 'gear';
  if (x.fresh !== undefined && !(Array.isArray(x.fresh) && x.fresh.every((v) => x.bag.includes(v)))) return 'gear';
  if (x.guesses !== undefined && !(Array.isArray(x.guesses) && x.guesses.length === 2 && x.guesses.every(whole) && x.guesses[1] <= x.guesses[0])) return 'gear';
  if (x.saw !== undefined && !(typeof x.saw === 'string' && /^([a-z-]+\d{1,6}(,|$)){0,20}$/.test(x.saw))) return 'gear';
  return null;
}
