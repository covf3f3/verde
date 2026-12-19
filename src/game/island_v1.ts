/**
 * Verde · THE OLD ISLAND (frozen 12/18/2026; never change this file). Realms started before M1m
 * lived on a 20 × 12 island. When they move to the big continent (realm.ts, upgradeRealm), this
 * rebuilds their old island from the seed, to find which resource spots they had claimed.
 *
 * Verde · the island. A small hex map built from the realm's seed, so it never needs saving:
 * the same seed always gives the same island. 20 columns by 12 rows of pointy-top hexes in
 * "odd-r" rows (every odd row shifts half a hex right), which fits the 1024 × 576 stage.
 */
import { rng } from '../math/rng';

export const COLS = 20, ROWS = 12;
export type Terrain = 'water' | 'sand' | 'grass' | 'forest' | 'hills' | 'mountain';
export interface Hex { x: number; y: number }

export const MOVE_COST: Record<Terrain, number> = { water: Infinity, mountain: Infinity, sand: 1, grass: 1, forest: 2, hills: 2 };
export const TERRAIN_NAME: Record<Terrain, string> = { water: 'water', sand: 'beach', grass: 'meadow', forest: 'forest', hills: 'hills', mountain: 'mountains' };

export const idx = (h: Hex) => h.y * COLS + h.x;
export const inside = (h: Hex) => h.x >= 0 && h.x < COLS && h.y >= 0 && h.y < ROWS;

/** The six neighbors of a hex (odd-r offset layout). */
export function neighbors(h: Hex): Hex[] {
  const odd = h.y & 1;
  const d = odd ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  return d.map(([dx, dy]) => ({ x: h.x + dx, y: h.y + dy })).filter(inside);
}

function toCube(h: Hex): [number, number, number] {
  const q = h.x - (h.y - (h.y & 1)) / 2;
  return [q, h.y, -q - h.y];
}
export function distance(a: Hex, b: Hex): number {
  const [ax, ay, az] = toCube(a), [bx, by, bz] = toCube(b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz));
}

/** Smooth value noise from a seed, for coastlines and patches of forest and hills. */
function noise(seed: number, scale: number): (x: number, y: number) => number {
  const r = rng(seed);
  const grid: number[][] = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => r.next()));
  const at = (i: number, j: number) => grid[((j % 8) + 8) % 8][((i % 8) + 8) % 8];
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / scale, fy = y / scale, i = Math.floor(fx), j = Math.floor(fy), u = s(fx - i), v = s(fy - j);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return a + (b - a) * v;
  };
}

export interface Island { seed: number; tiles: Terrain[]; start: Hex }

export function makeIsland(seed: number): Island {
  for (let attempt = 0; attempt < 50; attempt++) {
    const s = (seed + attempt * 104729) >>> 0;
    const coast = noise(s, 3.2), wood = noise(s ^ 0x9e3779b9, 2.6), rock = noise(s ^ 0x85ebca6b, 2.2);
    const tiles: Terrain[] = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const px = x + (y & 1) * 0.5;
      const dx = (px - (COLS - 1) / 2) / (COLS / 2), dy = (y - (ROWS - 1) / 2) / (ROWS / 2);
      const land = 1 - Math.sqrt(dx * dx + dy * dy) * 1.05 + (coast(px, y) - 0.5) * 0.55;
      if (land < 0.18) { tiles.push('water'); continue; }
      const r = rock(px, y), w = wood(px, y);
      tiles.push(r > 0.78 && land > 0.45 ? 'mountain' : r > 0.62 ? 'hills' : w > 0.58 ? 'forest' : 'grass');
    }
    // Keep only the largest piece of land; any other land becomes water.
    const seen = new Set<number>();
    let best: number[] = [];
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] === 'water' || seen.has(i)) continue;
      const part: number[] = [], todo = [i];
      seen.add(i);
      while (todo.length) {
        const k = todo.pop()!;
        part.push(k);
        for (const n of neighbors({ x: k % COLS, y: Math.floor(k / COLS) })) {
          const j = idx(n);
          if (tiles[j] !== 'water' && !seen.has(j)) { seen.add(j); todo.push(j); }
        }
      }
      if (part.length > best.length) best = part;
    }
    const keep = new Set(best);
    for (let i = 0; i < tiles.length; i++) if (!keep.has(i)) tiles[i] = 'water';
    // Land next to water is beach.
    for (const i of best) {
      const h = { x: i % COLS, y: Math.floor(i / COLS) };
      if (tiles[i] === 'grass' && neighbors(h).some((n) => tiles[idx(n)] === 'water')) tiles[i] = 'sand';
    }
    const kinds = (t: Terrain) => best.filter((i) => tiles[i] === t).length;
    if (best.length < 90 || best.length > 175 || kinds('forest') < 10 || kinds('hills') < 6 || kinds('grass') < 25) continue;
    // Start the Seedling on a meadow near the middle of the island.
    const mid = { x: COLS / 2, y: ROWS / 2 };
    const meadows = best.filter((i) => tiles[i] === 'grass').map((i) => ({ x: i % COLS, y: Math.floor(i / COLS) }));
    meadows.sort((a, b) => distance(a, { x: Math.round(mid.x), y: Math.round(mid.y) }) - distance(b, { x: Math.round(mid.x), y: Math.round(mid.y) }));
    return { seed: s, tiles, start: meadows[0] };
  }
  throw new Error('no island from seed ' + seed);
}

export const terrainAt = (isl: Island, h: Hex): Terrain => (inside(h) ? isl.tiles[idx(h)] : 'water');

/** Every hex the Seedling can reach this day, with the moves it would cost. */
export function reachable(isl: Island, from: Hex, moves: number, blocked: (h: Hex) => boolean = () => false): Map<number, number> {
  const cost = new Map<number, number>([[idx(from), 0]]);
  const todo: Hex[] = [from];
  while (todo.length) {
    todo.sort((a, b) => cost.get(idx(a))! - cost.get(idx(b))!);
    const h = todo.shift()!;
    for (const n of neighbors(h)) {
      const c = cost.get(idx(h))! + MOVE_COST[terrainAt(isl, n)];
      if (c > moves || blocked(n)) continue;
      if (c < (cost.get(idx(n)) ?? Infinity)) { cost.set(idx(n), c); todo.push(n); }
    }
  }
  return cost;
}

/** What surrounds a spot: the land a town there could farm, cut and quarry. */
export function siteOf(isl: Island, h: Hex) {
  const around = neighbors(h).map((n) => terrainAt(isl, n));
  return {
    here: terrainAt(isl, h),
    meadow: around.filter((t) => t === 'grass' || t === 'sand').length,
    forest: around.filter((t) => t === 'forest').length,
    hills: around.filter((t) => t === 'hills').length,
    coast: around.includes('water'),
  };
}

export const canSettle = (isl: Island, h: Hex) => {
  const t = terrainAt(isl, h);
  return t !== 'water' && t !== 'mountain';
};

/** Hexes the realm can see: within `radius` of any of `eyes`. */
export function seen(eyes: Hex[], radius: number): Set<number> {
  const out = new Set<number>();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const h = { x, y };
    if (eyes.some((e) => distance(e, h) <= radius)) out.add(idx(h));
  }
  return out;
}

/** The explored map, packed into a short string for the save (one bit per hex). */
export function packBits(set: Set<number>): string {
  let s = '';
  for (let i = 0; i < COLS * ROWS; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) if (set.has(i + b)) v |= 1 << b;
    s += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[v];
  }
  return s;
}
export function unpackBits(s: string): Set<number> {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const out = new Set<number>();
  for (let c = 0; c < s.length; c++) {
    const v = abc.indexOf(s[c]);
    for (let b = 0; b < 6; b++) if (v & (1 << b)) out.add(c * 6 + b);
  }
  return out;
}

/* ---------------------------------------------------------------- resource spots */

export type SiteKind = 'sawmill' | 'pit';
export interface Site { kind: SiteKind; x: number; y: number }

const SITES = new Map<number, Site[]>();

/**
 * The island's resource spots, like the mines in Heroes of Might & Magic: sawmills in forests and
 * stone pits in hills, away from the start and from each other. Rebuilt from the seed, like the island.
 */
export function sitesOf(isl: Island): Site[] {
  if (SITES.has(isl.seed)) return SITES.get(isl.seed)!;
  const r = rng(isl.seed ^ 0x51735);
  const out: Site[] = [];
  for (const [kind, terrain, want] of [['sawmill', 'forest', 2], ['pit', 'hills', 2]] as const) {
    const spots: Hex[] = [];
    for (let i = 0; i < isl.tiles.length; i++) if (isl.tiles[i] === terrain) spots.push({ x: i % COLS, y: Math.floor(i / COLS) });
    for (let k = spots.length - 1; k > 0; k--) { const j = Math.floor(r.next() * (k + 1)); [spots[k], spots[j]] = [spots[j], spots[k]]; }
    let placed = 0;
    for (const h of spots) {
      if (placed >= want) break;
      if (distance(h, isl.start) < 3 || out.some((s) => distance(s, h) < 3)) continue;
      out.push({ kind, x: h.x, y: h.y });
      placed++;
    }
  }
  SITES.set(isl.seed, out);
  return out;
}
