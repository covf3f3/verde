/**
 * Verde · how a neighbor's realm grows (M3d). Rules only: who they are, and each one's ways, are in rivals.ts.
 *
 * [Sean 12/23, 8:56 PM] Rivals should "expand their realms by creating seedlings and their own towns," with a trait
 * "that can be tweaked leader to leader. My thought is Queen Bea should be more expansionist (fits with the whole Hive
 * vibe of being natural builders) while King Otto prefers to build up his towns/armies more first before establishing
 * new outposts."
 *
 * They play by the student's rules: a Seedling takes 2 citizens from a town, walks 8 moves a day, and plants a town of
 * 2 at least TOWN_SPACING hexes from every other one. New soldiers come on Harvest Day. It happens from day 1, under
 * the fog, whether or not the two have met; the news tells about it only once they have. A neighbor also keeps
 * KEEP_OFF hexes away from the student's towns, so nobody gets boxed in.
 *
 * The same day always grows the same way (the game works tomorrow out early to load its pictures).
 * Measure with tools/game/neighbors.ts before changing a number.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import { armySize, joined, strengthSum, troopsIn, UNITS, type Army, type UnitId } from './army';
import { MOVE_COST, canSettle, distance, hexAt, idx, pathTo, reachable, terrainAt, type Hex } from './island';
import { TOWN_SPACING, isHarvestDay, islandOf, sites, type Realm } from './realm';
import { MAP_SIGHT, RIVALS, SEED_CITIZENS, atPeace, change, citizensOf, friendlyAt, guardMost, guardNow, hexOn, lift, nextElite, rival, rivalSeedAt, rivalTownAt, rivalTowns, troopsAt, troopsHome, type Rival, type RivalId, type RivalTown } from './rivals';
import { num, plain, sum, sumText, type Sum } from './sums';

/** A neighbor's Seedling walks this many moves a day, like the student's. */
export const SEED_MOVES = 8;
/** A neighbor plants no town closer than this to one of the student's (a town only needs 8). */
export const KEEP_OFF = 12;
/** How far from the town that grew it a Seedling looks for land, in hexes. */
const LOOK = [TOWN_SPACING, 15] as const;

/** What a neighbor's Seedling can't walk onto. */
const blocked = (r: Realm, id: RivalId) => (h: Hex): boolean => !!rivalTownAt(r, h) || r.towns.some((t) => t.x === h.x && t.y === h.y) || (r.monsters ?? []).some((m) => !m.done && m.x === h.x && m.y === h.y)
  || (!!r.hero && r.hero.x === h.x && r.hero.y === h.y) || (r.seedlings ?? []).some((s) => s.x === h.x && s.y === h.y) || (rivalSeedAt(r, h)?.rival ?? id) !== id;

/** Whether a neighbor could plant a town here today. */
export const goodLand = (r: Realm): ((h: Hex) => boolean) => {
  const isl = islandOf(r), spots = sites(r), stacks = (r.monsters ?? []).filter((m) => !m.done), theirs = [...rivalTowns(r), ...(r.seedlings ?? []), ...(r.seedling ? [r.seedling] : [])];
  return (h) => canSettle(isl, h) && r.towns.every((t) => distance(t, h) >= KEEP_OFF) && theirs.every((t) => distance(t, h) >= TOWN_SPACING)
    && spots.every((s) => distance(s, h) >= 2) && stacks.every((m) => distance(m, h) >= 3) && !(r.hero && r.hero.x === h.x && r.hero.y === h.y);
};

/** Where a Seedling heads: the far side of the land it can reach, or close to the neighbor's first town, by the ruler's ways. */
export function pickLand(r: Realm, v: Rival, from: Hex): Hex | null {
  const isl = islandOf(r), home: Hex = v.towns[0] ?? from, good = goodLand(r), out = RIVALS[v.id].ways.spreads ? -1 : 1, near = reachable(isl, from, LOOK[1] * 2, blocked(r, v.id));
  const all = [...near.keys()].map(hexAt).filter((h) => { const d = distance(from, h); return d >= LOOK[0] && d <= LOOK[1] && good(h); })
    .sort((a, b) => out * (distance(a, home) - distance(b, home)) || idx(a) - idx(b));
  if (!all.length) return null;
  const g = rng((r.seed ^ Math.imul(r.day, 0x2f6b) ^ (v.id.charCodeAt(0) * 0x3d1)) >>> 0 || 1);
  return all[Math.floor(g.next() * Math.min(12, all.length))];
}

const setTown = (r: Realm, id: RivalId, i: number, t: Partial<RivalTown>): Realm => change(r, id, { towns: rival(r, id).towns.map((x, k) => (k === i ? { ...x, ...t } : x)) });
/** Citizens leave a town with a Seedling, or come home with one. */
const moveCitizens = (r: Realm, id: RivalId, i: number, n: number): Realm => { const t = rival(r, id).towns[i], since = t.since ?? 0; return setTown(r, id, i, { start: Math.max(0, citizensOf(t, r.day) + n) - Math.floor((r.day - since) / 8), since }); };

/** Droopy Petals (M3g): on a morning somebody new would have moved in, nobody does. */
function droop(r: Realm, id: RivalId): Realm {
  const v = rival(r, id), held = v.towns.map((t) => hexOn(r, t, 'droopy-petals') && citizensOf(t, r.day) > citizensOf(t, r.day - 1));
  return held.some(Boolean) ? change(r, id, { towns: v.towns.map((t, i) => (held[i] ? { ...t, start: t.start - 1, since: t.since ?? 0 } : t)) }) : r;
}

/**
 * Harvest Day: every town trains a few soldiers, up to what its people can feed. None in a town with Butterfingers (M3g).
 * One of them is of the strongest kind the town has a home and a bed for (M3s); in a town that's full, a soldier of the
 * first kind goes home to garden and makes room.
 */
function harvestGuards(r: Realm, id: RivalId): Realm {
  const v = rival(r, id), w = RIVALS[id].ways;
  return change(r, id, { towns: v.towns.map((t, i) => { const now = guardNow(id, t, r.day - 1), stuck = hexOn(r, t, 'butterfingers'), guard = Math.max(now, Math.min(guardMost(id, citizensOf(t, r.day), i === 0), now + (stuck ? 0 : w.trains))), u = stuck || (Math.floor(r.day / 7) + i) % w.drills ? null : nextElite(id, t, r.day); return { ...t, guard, ...(u && armySize(t.elites ?? {}) < guard ? { elites: { ...t.elites, [u]: (t.elites?.[u] ?? 0) + 1 } } : {}) }; }) });
}

/** The town a Seedling would leave from today, or null: is it time, is there a town big enough, and (for a ruler who builds up first) is every town well guarded? */
export function sender(r: Realm, id: RivalId): number | null {
  const v = rival(r, id), w = RIVALS[id].ways;
  if (v.seed || v.towns.length >= w.most || r.day < Math.max(w.first, v.rest ?? 0)) return null;
  if (w.guardsFirst && v.towns.some((t, i) => guardNow(id, t, r.day) < guardMost(id, citizensOf(t, r.day), i === 0))) return null;
  const big = v.towns.map((t, i) => ({ i, n: citizensOf(t, r.day) })).sort((a, b) => b.n - a.n || a.i - b.i)[0];
  return big && big.n >= w.seedlingAt ? big.i : null;
}

function setOut(r: Realm, id: RivalId): Realm {
  const i = sender(r, id);
  if (i === null) return r;
  const v = rival(r, id), t = v.towns[i], to = pickLand(r, v, t);
  if (!to) return change(r, id, { rest: r.day + 7 });
  return moveCitizens(change(r, id, { seed: { x: t.x, y: t.y, to, from: i }, rest: r.day + RIVALS[id].ways.rest }), id, i, -SEED_CITIZENS);
}

/** A Seedling's day: 8 moves toward its land, a new plan when somebody else got there first, and a new town when it arrives. */
function walk(r0: Realm, id: RivalId): { realm: Realm; planted?: RivalTown } {
  let r = r0;
  const v = rival(r, id), s = v.seed;
  if (!s) return { realm: r };
  const to = goodLand(r)(s.to) ? s.to : pickLand(r, v, s), isl = islandOf(r);
  const { seed: _s, ...rest } = v, without = (x: Realm): Realm => ({ ...x, rivals: x.rivals!.map((y) => (y.id === id ? { ...rest, towns: y.towns } : y)) });
  if (!to) return { realm: v.towns.length ? moveCitizens(without(r), id, Math.min(s.from, v.towns.length - 1), SEED_CITIZENS) : without(r) }; // nowhere left: they go home
  let at: Hex = { x: s.x, y: s.y }, moves = SEED_MOVES;
  for (const h of pathTo(isl, at, to, LOOK[1] * 3, blocked(r, id)).slice(1)) { const c = MOVE_COST[terrainAt(isl, h)]; if (c > moves) break; moves -= c; at = h; }
  if (at.x !== to.x || at.y !== to.y) return { realm: change(r, id, { seed: { ...s, ...at, to } }) };
  const def = RIVALS[id], name = def.towns.find((n) => !v.towns.some((t) => t.name === n)) ?? `New ${def.towns[0]}`, town: RivalTown = { name, x: at.x, y: at.y, start: SEED_CITIZENS, since: r.day, guard: 0 };
  r = without(r);
  r = change(r, id, { towns: [...v.towns, town] });
  if (v.towns.length === 0) r = change(r, id, { note: undefined }); // a ruler with no towns starts over here (M3e)
  return { realm: atPeace(r, rival(r, id)) ? lift(r, [town], MAP_SIGHT) : r, planted: town };
}

/** All of a ruler's soldiers, at home and on the march. */
export const everyone = (r: Realm, id: RivalId): Army => { const m = (r.monsters ?? []).find((x) => x.raid?.from === id); return joined(troopsHome(r, id), m ? troopsIn(m) : {}); };

/** One morning for every neighbor. The news is only about the ones the student has met. */
export function growRivals(r0: Realm): { realm: Realm; news: string[] } {
  let r = r0;
  const news: string[] = [];
  for (const { id } of r0.rivals ?? []) {
    r = droop(r, id);
    if (isHarvestDay(r.day)) {
      const was = everyone(r, id);
      r = harvestGuards(r, id);
      const fresh = (Object.keys(everyone(r, id)) as UnitId[]).filter((u) => !was[u]);
      if (rival(r, id).met !== undefined && armySize(was)) for (const u of fresh) news.push(`${UNITS[u].icon} ${RIVALS[id].name}’s towns train ${UNITS[u].plural} now.`); // so nobody meets one at a gate by surprise (M3s)
      r = setOut(r, id);
    }
    const x = walk(r, id), v = rival(x.realm, id);
    r = x.realm;
    if (x.planted && v.met !== undefined) news.push(`🌱 ${RIVALS[id].name} planted a new town, ${x.planted.name}: “${RIVALS[id].says.planted}” Their towns: ${v.towns.length - 1} + 1 = ${v.towns.length}.${atPeace(r, v) ? ' It’s on your map.' : ''}`);
  }
  return { realm: r, news };
}

/* ---------------------------------------------------------------- how strong they are, and who gets to know */

/** From Friendly on, they tell the student their exact numbers. Before that, it's Rusty's count, to the nearest ten. */
export const TELLS_ALL = 6; // the first neighbors'
export const tellsAll = (v: Rival): boolean => v.trust >= friendlyAt(v.id);

/** The soldiers in one town, or in all of them, and their strength. */
export function guardSum(r: Realm, id: RivalId, town?: number): Sum {
  return strengthSum(town === undefined ? troopsHome(r, id) : troopsAt(id, rival(r, id).towns[town], r.day));
}
/** To the nearest ten, exactly (a 5 rounds up). */
export const nearestTen = (q: Q): number => 10 * q.div(Q.int(10)).add(Q.of(1, 2)).floor();

/** "about 20 strong, to the nearest ten", or a friend's own count: "14 × 1.5 = 21.0 strong". */
export function guardWords(r: Realm, id: RivalId, town?: number): string {
  const s = guardSum(r, id, town);
  if (s.total.eq(Q.int(0))) return 'no soldiers yet';
  if (tellsAll(rival(r, id))) return `${sumText(s)} strong`;
  return s.total.lt(Q.int(5)) ? 'fewer than 5 strong' : `about ${nearestTen(s.total)} strong, to the nearest ten`;
}
/** The stronger kinds among them, for the town's panel: no counts, because Rusty's number is the math (M3s). */
export function guardKinds(r: Realm, id: RivalId, town?: number): string {
  const v = rival(r, id), all = town === undefined ? troopsHome(r, id) : troopsAt(id, v.towns[town], r.day), more = (Object.keys(all) as UnitId[]).slice(1).map((u) => UNITS[u].plural);
  return tellsAll(v) || !more.length ? '' : ` There are ${more.length < 2 ? more[0] : `${more.slice(0, -1).join(', ')} and ${more[more.length - 1]}`} among them.`;
}
/** "13 + 9 + 4 = 26 citizens". */
export function citizensWords(r: Realm, id: RivalId): string {
  const s = sum(rival(r, id).towns.map((t) => plain('', t.name, citizensOf(t, r.day))), 'citizens');
  return `${s.parts.length > 1 ? sumText(s) : num(s.total)} citizens`;
}
