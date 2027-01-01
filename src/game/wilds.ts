/**
 * Verde · the monsters who live farther out (M3r) [Sean 12/27: iron golems, fire wyrms, hydras and bandits, and "I am cool
 * with Hive/Bramble units being used in random encounters like defending artifacts, wandering monsters, etc. to get enough
 * variety in the combats"].
 *
 * They come the morning troops open, or when an older realm opens (`realm.wilds` marks it), and wander like the wolves and
 * the fairies. How far out a kind starts, how many bands it has and how much they grow is its row in `WILDS` (army.ts). The
 * ones near home stay what they were, so a new student's first weeks don't change. In an older realm, an artifact's guards
 * that nobody has seen or scouted yet are picked again, with the new kinds among them and the same strength.
 * Pure rules, from the realm's seed.
 */
import { rng } from '../math/rng';
import { WILDS, tierAt, type Monster } from './army';
import { COLS, MOVE_COST, awayFrom, distance, idx, neighbors, terrainAt, type Hex } from './island';
import { guardedBy, keepersDue, strengthFor, withKeepers } from './keepers';
import { exploredSet, islandOf, sites, type Realm } from './realm';
import { rivalSeeds, rivalTowns } from './rivals';
import { ageOf, isOpen } from './opens';

/** How far apart two of these bands start, and how far from anybody's town. */
const APART = 6, CLEAR = 7;

/** Put the far-off bands on the map. */
export function layWilds(r: Realm): Realm {
  const isl = islandOf(r), g = rng((isl.seed ^ 0x3b91d7) >>> 0), home: Hex = r.towns[0] ?? isl.start, spots = sites(r), known = exploredSet(r);
  const people: Hex[] = [...r.towns, ...rivalTowns(r), ...rivalSeeds(r)], walkers = [r.hero, ...(r.seedlings ?? [])].filter((h): h is Hex => !!h);
  const land: Hex[] = [];
  for (let i = 0; i < isl.tiles.length; i++) { const h = { x: i % COLS, y: Math.floor(i / COLS) }; if (Number.isFinite(MOVE_COST[terrainAt(isl, h)])) land.push(h); }
  for (let k = land.length - 1; k > 0; k--) { const j = Math.floor(g.next() * (k + 1)); [land[k], land[j]] = [land[j], land[k]]; }
  const out: Monster[] = [], id = Math.max(0, ...r.monsters.map((m) => m.id)) + 1, there = r.monsters.filter((m) => !m.done);
  const open = (h: Hex) => neighbors(h).filter((n) => Number.isFinite(MOVE_COST[terrainAt(isl, n)])).length >= 4;
  // Never where the student is already looking: a band steps out of the fog, it doesn't pop up.
  const away = awayFrom(isl, home), free = (h: Hex, apart: number) => !known.has(idx(h)) && open(h) && !spots.some((s) => distance(s, h) < 2) && !people.some((t) => distance(t, h) < CLEAR) && !walkers.some((w) => distance(w, h) < 6)
    && !there.some((m) => distance(m, h) < 3) && !out.some((m) => distance(m, h) < apart);
  for (const w of WILDS) for (let k = 0; k < w.bands; k++) {
    // The first band of a kind is within 10 hexes of where its land begins; the rest are anywhere beyond it.
    const at = (far: number, apart: number) => land.find((h) => { const d = away(h); return d >= w.from && d <= far && free(h, apart); });
    const h = (k ? null : at(w.from + 10, APART)) ?? at(200, APART) ?? at(200, 3);
    if (!h) continue;
    const tier = tierAt(away(h));
    out.push({ id: id + out.length, kind: 'wanderer', unit: w.unit, count: w.count * tier, x: h.x, y: h.y, ...(tier > 1 ? { tier } : {}) });
  }
  return { ...r, monsters: [...r.monsters, ...out] };
}

/** An older realm's guards, picked again where the student hasn't seen them: the same strength, as near as whole monsters come. */
function newGuards(r: Realm): Realm {
  const isl = islandOf(r), g = rng((isl.seed ^ 0x51c3f5) >>> 0), known = exploredSet(r);
  return { ...r, monsters: r.monsters.map((m) => {
    if (m.kind !== 'keeper' || !m.relic || m.done || m.scouted || m.asked || known.has(idx(m))) return m;
    const unit = guardedBy(terrainAt(isl, m), m.relic, Math.floor(g.next() * 12));
    return { ...m, unit, count: strengthFor(unit, m) };
  }) };
}

export const wildsDue = (r: Realm): boolean => !r.wilds && r.towns.length > 0 && ageOf(r) > 0 && isOpen(r, 'troops');
/** The artifacts and their guards, and the far-off bands: each comes once. */
export function withWilds(r0: Realm): Realm {
  const fresh = keepersDue(r0), r = withKeepers(r0);
  return wildsDue(r) ? { ...layWilds(fresh ? r : newGuards(r)), wilds: true } : r;
}
