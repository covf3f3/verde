/** The continent, closed off (M5d) [Sean 12/31, 6:00 PM]: countries behind mountains and water, passes worth holding, and every older realm's map just as it was. */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { makeContinent, wayAt, waysOf } from '../src/game/continent';
import { MOVE_COST, distance, hexAt, idx, makeIsland, neighbors, roomy, sitesOf, stepsOver, terrainAt, type Hex, type Island } from '../src/game/island';
import { monsterAt, placeMonsters } from '../src/game/army';
import { placeRivals } from '../src/game/rivals';
import { across, side, type Lay } from '../src/game/mapground';
import { islandSvg } from '../src/game/scenes';

const maps = Array.from({ length: 24 }, (_, k) => makeContinent(1766070000 + k * 7919));
const walk = (isl: Island, i: number) => Number.isFinite(MOVE_COST[isl.tiles[i]]);
const lands = (isl: Island) => isl.tiles.map((_, i) => i).filter((i) => walk(isl, i));
/** Everywhere you can get to from the start without going through `shut`. */
const openTo = (isl: Island, shut: Set<number>) => { const at = new Set([idx(isl.start)]), q = [...at]; for (const i of q) for (const m of neighbors(hexAt(i))) { const j = idx(m); if (!at.has(j) && !shut.has(j) && walk(isl, j)) { at.add(j); q.push(j); } } return at; };

describe('a closed-off continent', () => {
  it('is the same every time for a seed, and never the one before it', () => {
    expect(makeContinent(42)).toEqual(makeContinent(42));
    expect(makeContinent(42).tiles).not.toEqual(makeIsland(42).tiles);
    expect([makeContinent(42).world, makeIsland(42).world]).toEqual([3, undefined]);
  });
  it('is land with a sea all round, a start on a meadow near forest and hills, and a way to every hex that can be walked', () => {
    for (const isl of maps) {
      const land = isl.tiles.filter((t) => t !== 'water').length / isl.tiles.length, rock = isl.tiles.filter((t) => t === 'mountain').length / isl.tiles.length;
      expect(land).toBeGreaterThan(0.4); expect(land).toBeLessThan(0.62); expect(rock).toBeGreaterThan(0.03); expect(rock).toBeLessThan(0.13);
      for (let k = 0; k < 144; k++) for (const h of [{ x: k, y: 0 }, { x: k, y: 143 }, { x: 0, y: k }, { x: 143, y: k }]) expect(terrainAt(isl, h)).toBe('water');
      expect(terrainAt(isl, isl.start)).toBe('grass');
      const near = (t: string, r: number) => isl.tiles.some((x, i) => x === t && distance(hexAt(i), isl.start) <= r);
      expect([near('forest', 3), near('hills', 4)]).toEqual([true, true]);
      const d = stepsOver(isl, isl.start);
      expect(lands(isl).every((i) => d[i] >= 0)).toBe(true);
    }
  });
  it('is no clear shot: the road goes round, on every map, where it used to run straight', () => {
    const bend = (isl: Island) => { const d = stepsOver(isl, isl.start), far = lands(isl).filter((i) => distance(hexAt(i), isl.start) >= 30); return far.reduce((s, i) => s + d[i] / distance(hexAt(i), isl.start), 0) / far.length; };
    const now = maps.map(bend);
    expect(Math.min(...now)).toBeGreaterThan(1.09);
    expect(now.reduce((a, b) => a + b, 0) / now.length).toBeGreaterThan(1.16);
    expect(bend(makeIsland(1766070000))).toBeLessThan(1.05);
  });
  it('has passes that matter: closing them all cuts most of the world off', () => {
    for (const isl of maps) {
      expect(isl.passes!.length).toBeGreaterThanOrEqual(15);
      const shut = new Set([...isl.passes!, ...isl.gates!].flatMap((p) => lands(isl).filter((i) => distance(hexAt(i), p) <= 2)));
      shut.delete(idx(isl.start));
      expect(openTo(isl, shut).size / lands(isl).length).toBeLessThan(0.5);
    }
  });
  it('never makes a student fight to get somewhere: with every lair, guard and rival town in place, the open passes still reach every land', () => {
    for (const isl of maps) {
      const sites = sitesOf(isl), monsters = placeMonsters(isl, sites), rivals = placeRivals(isl, ['otto', 'antonio', 'peng'], [], monsters);
      const shut = new Set([...monsters.filter((m) => m.kind === 'lair'), ...rivals.flatMap((v) => v.towns)].map(idx)), open = openTo(isl, shut);
      expect(open.size + shut.size, `map ${isl.seed}`).toBeGreaterThan(lands(isl).length * 0.985); // the few left are the ends of a narrow way
      for (const v of rivals) for (const t of v.towns) { expect(roomy(isl, t)).toBe(true); expect(neighbors(t).some((n) => open.has(idx(n)))).toBe(true); }
    }
  });
  it('puts a lair in the narrow ways, and one of everything near home by road, not behind a mountain', () => {
    let gates = 0, held = 0;
    for (const isl of maps) {
      const sites = sitesOf(isl), monsters = placeMonsters(isl, sites), d = stepsOver(isl, isl.start), by = (h: Hex) => d[idx(h)];
      gates += isl.gates!.length; held += isl.gates!.filter((g) => monsterAt(monsters, g)?.kind === 'lair').length;
      for (const k of ['sawmill', 'pit']) expect(Math.min(...sites.filter((s) => s.kind === k).map(by)), `${k} on ${isl.seed}`).toBeLessThanOrEqual(12);
      expect(monsters.filter((m) => m.kind === 'lair' && by(m) <= 12).length).toBeGreaterThanOrEqual(2);
      expect(monsters.filter((m) => m.kind === 'wanderer' && by(m) <= 12).length).toBeGreaterThanOrEqual(2);
    }
    expect(held / gates).toBeGreaterThan(0.85);
  });
  it('names every way once, and says whether it crosses mountains or water', () => {
    for (const isl of maps) {
      const ways = waysOf(isl);
      expect(new Set(ways.map((w) => w.name)).size).toBe(ways.length);
      expect(ways.length).toBeGreaterThanOrEqual(isl.passes!.length * 0.9);
      expect(wayAt(isl, ways[0])).toBeDefined();
    }
    expect(waysOf(makeIsland(7))).toEqual([]);
  });
});

describe('realms from before it', () => {
  it('keep the very same land, spots, monsters and neighbors', () => {
    const h = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 12);
    const all = [7, 1028, 1766070000].map((seed) => { const isl = makeIsland(seed), sites = sitesOf(isl), m = placeMonsters(isl, sites); return [h(isl.tiles), h(sites), h(m), h(placeRivals(isl, ['otto', 'antonio', 'peng'], [], m))].join(' '); });
    expect(all).toEqual(['8e40bc9d275b 5241d586662e 5d5d3c1ba5cd a1fe7bf1cc4f', '56572bb2a449 7b5db0c6bd3a 13d1aa10e088 c26daa5bd39a', 'e4361042a65b a6510bb17f24 0c5b58a45428 d4e4ddc59d42']); // worked out on M5c's code
  });
});

describe('a way on the map', () => {
  it('has its name there once its hex has been seen, and not before', () => {
    const isl = maps[1], w = waysOf(isl)[0], view = (explored: Set<number>) => islandSvg({ island: isl, explored, reach: new Map(), seedling: null, hero: null, sites: [], monsters: [], towns: [], ways: waysOf(isl), selected: null, people: 'hive' }, { x: 0, y: 0, w: 1e4, h: 1e4 }, [760, 418], { x: 0, y: 0, w: 1e4, h: 1e4 }, true);
    expect(view(new Set([idx(w)]))).toContain(`class="wayname" pointer-events="none">${w.name}</text>`); expect(view(new Set([idx(isl.start)]))).not.toContain('wayname');
  });
});

describe('where two lands meet (mapground.ts)', () => {
  const isl = maps[0], all: Lay = { seed: isl.seed, land: (x, y) => (x >= 0 && y >= 0 && x < 144 && y < 144 ? isl.tiles[y * 144 + x] : null) }, round = (p: number[][]) => p.map(([x, y]) => [Math.round(x * 100), Math.round(y * 100)]);
  it('both hexes draw the same line, so nothing gaps or overlaps', () => {
    let bent = 0;
    for (let i = 60 * 144 + 50; i < 60 * 144 + 90; i++) { const { x, y } = hexAt(i); for (let k = 0; k < 6; k++) { const [nx, ny] = across(x, y, k), here = side(all, x, y, k); expect(round(side(all, nx, ny, (k + 3) % 6)).reverse()).toEqual(round(here)); if (here.length > 2) bent++; } }
    expect(bent).toBeGreaterThan(5);
  });
  it('the line stays inside the two hexes, and lies exactly on the hex beside the fog', () => {
    const lit: Lay = { ...all, land: (x, y) => (x === 72 && y === 72 ? 'grass' : null) };
    for (let k = 0; k < 6; k++) { const s = side(lit, 72, 72, k); expect(s).toHaveLength(2); const cx = Math.sqrt(3) * 22 * 72.5, cy = 33 * 72 + 22; for (const [x, y] of s) expect(Math.hypot(x - cx, y - cy)).toBeCloseTo(22, 5); }
  });
});
