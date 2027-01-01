/**
 * Verde · the world map: one big continent, 144 × 144 hexes [Sean 12/18], built from the realm's
 * seed, so it never needs saving: the same seed always gives the same map. Pointy-top hexes in
 * "odd-r" rows (every odd row shifts half a hex right). All the land is connected and every
 * walkable hex can be reached on foot: mountain ranges get passes. Islands come later, with boats.
 *
 * (The name "island" stayed from Milestone 1's 20 × 12 island; island_v1.ts keeps that old map,
 * frozen, for realms that moved here.)
 */
import { rng } from '../math/rng';

export const COLS = 144, ROWS = 144;
export type Terrain = 'water' | 'sand' | 'grass' | 'forest' | 'hills' | 'mountain';
export interface Hex { x: number; y: number }

export const MOVE_COST: Record<Terrain, number> = { water: Infinity, mountain: Infinity, sand: 1, grass: 1, forest: 2, hills: 2 };
export const TERRAIN_NAME: Record<Terrain, string> = { water: 'water', sand: 'beach', grass: 'meadow', forest: 'forest', hills: 'hills', mountain: 'mountains' };

export const idx = (h: Hex) => h.y * COLS + h.x;
export const hexAt = (i: number): Hex => ({ x: i % COLS, y: Math.floor(i / COLS) });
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

/* ---------------------------------------------------------------- making the continent */

/** A number in [0, 1) for a lattice point, the same every time for the same seed. */
export function hash(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1], several octaves: big shapes with smaller wiggles on them. */
export function fbm(seed: number, x: number, y: number, scale: number, octaves: number): number {
  let sum = 0, amp = 1, total = 0, s = scale;
  for (let o = 0; o < octaves; o++) {
    const fx = x / s, fy = y / s, i = Math.floor(fx), j = Math.floor(fy);
    const u = fx - i, v = fy - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const k = seed + o * 1013;
    const a = hash(k, i, j), b = hash(k, i + 1, j), c = hash(k, i, j + 1), d = hash(k, i + 1, j + 1);
    sum += amp * (a + (b - a) * su + (c - a + (d - c - b + a) * su) * sv);
    total += amp; amp *= 0.5; s /= 2;
  }
  return sum / total;
}

/** `world`: which maker (3: continent.ts). `passes`: its open ways between countries; `gates`: the narrow ones, each with a lair in it. */
export interface Island { seed: number; tiles: Terrain[]; start: Hex; world?: 3; passes?: Hex[]; gates?: Hex[] }

const walkable = (t: Terrain) => Number.isFinite(MOVE_COST[t]);

/** The hexes of the biggest connected piece where `ok` holds. */
function biggestPiece(tiles: Terrain[], ok: (t: Terrain) => boolean): Set<number> {
  const seenAt = new Uint8Array(tiles.length);
  let best: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (!ok(tiles[i]) || seenAt[i]) continue;
    const part: number[] = [], todo = [i];
    seenAt[i] = 1;
    while (todo.length) {
      const k = todo.pop()!;
      part.push(k);
      for (const n of neighbors(hexAt(k))) { const j = idx(n); if (ok(tiles[j]) && !seenAt[j]) { seenAt[j] = 1; todo.push(j); } }
    }
    if (part.length > best.length) best = part;
  }
  return new Set(best);
}

/**
 * Make sure every walkable hex can be reached from `from`: where a mountain range closes off a
 * valley, cut a pass (the fewest mountain hexes become hills).
 */
function cutPasses(tiles: Terrain[], from: number): void {
  for (let round = 0; round < 400; round++) {
    // Reach everything walkable from the start.
    const reached = new Uint8Array(tiles.length), todo = [from];
    reached[from] = 1;
    while (todo.length) {
      const k = todo.pop()!;
      for (const n of neighbors(hexAt(k))) { const j = idx(n); if (!reached[j] && walkable(tiles[j])) { reached[j] = 1; todo.push(j); } }
    }
    if (!tiles.some((t, i) => walkable(t) && !reached[i])) return;
    // Cross mountains as cheaply as possible (0-1 search) to the nearest walkable hex not yet reached.
    const cost = new Int32Array(tiles.length).fill(-1), back = new Int32Array(tiles.length).fill(-1);
    const dq: number[] = [];
    for (let i = 0; i < tiles.length; i++) if (reached[i]) { cost[i] = 0; dq.push(i); }
    let head = 0, found = -1;
    const deque: number[] = dq;
    while (head < deque.length) {
      const k = deque[head++];
      if (walkable(tiles[k]) && !reached[k]) { found = k; break; }
      for (const n of neighbors(hexAt(k))) {
        const j = idx(n), t = tiles[j];
        if (t === 'water' || cost[j] !== -1) continue;
        cost[j] = cost[k] + (t === 'mountain' ? 1 : 0); back[j] = k;
        if (t === 'mountain') deque.push(j); else deque.splice(head, 0, j);
      }
    }
    if (found < 0) return;
    for (let k = back[found]; k >= 0 && !reached[k]; k = back[k]) if (tiles[k] === 'mountain') tiles[k] = 'hills';
  }
}

export function makeIsland(seed: number): Island {
  for (let attempt = 0; attempt < 50; attempt++) {
    const s = (seed + attempt * 104729) >>> 0;
    const n = COLS * ROWS, height = new Float64Array(n), ridge = new Float64Array(n), wet = new Float64Array(n);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const px = x + (y & 1) * 0.5, i = y * COLS + x;
      const dx = (px - (COLS - 1) / 2) / (COLS / 2), dy = (y - (ROWS - 1) / 2) / (ROWS / 2);
      const edge = Math.max(0, Math.max(Math.abs(dx), Math.abs(dy)) - 0.78); // sea all around the edges
      height[i] = fbm(s, px, y, 46, 5) - Math.sqrt(dx * dx + dy * dy) * 0.55 - edge * 4;
      ridge[i] = Math.abs(2 * fbm(s ^ 0x85ebca6b, px, y, 34, 4) - 1); // near 0 along ridge lines
      wet[i] = fbm(s ^ 0x9e3779b9, px, y, 20, 4);
    }
    // Cut-offs from this map's own spread, so every map has about the same mix.
    const cut = (vals: number[], share: number) => vals.sort((a, b) => a - b)[Math.min(vals.length - 1, Math.floor(share * vals.length))];
    const sea = cut(Array.from(height), 0.45);
    const landAt: number[] = [];
    for (let i = 0; i < n; i++) if (height[i] >= sea) landAt.push(i);
    const peak = cut(landAt.map((i) => ridge[i]), 0.035), knoll = cut(landAt.map((i) => ridge[i]), 0.11);
    const high = cut(landAt.map((i) => height[i]), 0.97);
    const tiles: Terrain[] = new Array(n).fill('water');
    for (const i of landAt) tiles[i] = ridge[i] <= peak ? 'mountain' : ridge[i] <= knoll || height[i] >= high ? 'hills' : 'grass';
    const greens = landAt.filter((i) => tiles[i] === 'grass');
    const woods = cut(greens.map((i) => wet[i]), 0.6);
    for (const i of greens) if (wet[i] >= woods) tiles[i] = 'forest';
    // One continent: any other land becomes sea. (Lakes stay.)
    const keep = biggestPiece(tiles, (t) => t !== 'water');
    for (let i = 0; i < tiles.length; i++) if (!keep.has(i)) tiles[i] = 'water';
    // Land next to water is beach.
    for (const i of keep) if (tiles[i] === 'grass' && neighbors(hexAt(i)).some((n) => tiles[idx(n)] === 'water')) tiles[i] = 'sand';
    const count = (t: Terrain) => tiles.filter((x) => x === t).length;
    const landN = keep.size;
    if (landN < 0.4 * COLS * ROWS || landN > 0.7 * COLS * ROWS) continue;
    if (count('forest') < 0.15 * landN || count('hills') < 0.05 * landN || count('mountain') > 0.08 * landN || count('grass') < 0.3 * landN) continue;
    // Start on a meadow near the middle, with forest and hills not far off.
    const mid = { x: COLS / 2, y: ROWS / 2 };
    const near = (h: Hex, t: Terrain, r: number) => {
      for (let y = h.y - r; y <= h.y + r; y++) for (let x = h.x - r; x <= h.x + r; x++) {
        const n = { x, y };
        if (inside(n) && distance(h, n) <= r && tiles[idx(n)] === t) return true;
      }
      return false;
    };
    let start: Hex | null = null, best = Infinity;
    for (let y = 40; y < ROWS - 40; y++) for (let x = 40; x < COLS - 40; x++) {
      const h = { x, y }, d = distance(h, mid);
      if (d >= best || tiles[idx(h)] !== 'grass' || !near(h, 'forest', 3) || !near(h, 'hills', 4)) continue;
      start = h; best = d;
    }
    if (!start) continue;
    cutPasses(tiles, idx(start));
    return { seed: s, tiles, start };
  }
  throw new Error('no map from seed ' + seed);
}

export const terrainAt = (isl: Island, h: Hex): Terrain => (inside(h) ? isl.tiles[idx(h)] : 'water');

/** Every hex a walker can reach this day, with the moves it would cost. */
export function reachable(isl: Island, from: Hex, moves: number, blocked: (h: Hex) => boolean = () => false, costs = MOVE_COST): Map<number, number> {
  return search(isl, from, moves, blocked, costs).cost;
}

function search(isl: Island, from: Hex, moves: number, blocked: (h: Hex) => boolean, costs: Record<Terrain, number>) {
  const cost = new Map<number, number>([[idx(from), 0]]), back = new Map<number, number>();
  const at: Hex[][] = [[from]]; // the hexes to look from, by what they cost: a neighbor's Seedling looks at 2,000 of them (M3d), and sorting them each time took 90 ms
  for (let k = 0; k < at.length; k++) for (const h of at[k] ?? []) {
    if (cost.get(idx(h))! < k) continue; // a cheaper way here turned up
    for (const n of neighbors(h)) {
      const c = k + costs[terrainAt(isl, n)];
      if (c > moves || c >= (cost.get(idx(n)) ?? Infinity) || blocked(n)) continue;
      cost.set(idx(n), c); back.set(idx(n), idx(h)); (at[c] ??= []).push(n);
    }
  }
  return { cost, back };
}

/** The cheapest way to a reachable hex, step by step (the first hex is where the walker stands). */
export function pathTo(isl: Island, from: Hex, to: Hex, moves: number, blocked: (h: Hex) => boolean = () => false, costs = MOVE_COST): Hex[] {
  const { back } = search(isl, from, moves, blocked, costs);
  const out: Hex[] = [to];
  for (let k = idx(to); back.has(k); k = back.get(k)!) out.unshift(hexAt(back.get(k)!));
  return out[0].x === from.x && out[0].y === from.y ? out : [from];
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
  for (const e of eyes) for (let y = e.y - radius; y <= e.y + radius; y++) for (let x = e.x - radius - 1; x <= e.x + radius + 1; x++) {
    const h = { x, y };
    if (inside(h) && distance(e, h) <= radius) out.add(idx(h));
  }
  return out;
}

/** The explored map, packed into a string for the save (one bit per hex; deflate shrinks the long runs). */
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

/* ---------------------------------------------------------------- how far it is on foot (M5d) */

const roads = new Map<string, Int32Array>();
/** Steps over land from a hex to every other (-1: no way there), whatever stands on the road. */
export function stepsOver(isl: Island, from: Hex): Int32Array {
  const key = `${isl.world ?? 2}:${isl.seed}:${idx(from)}`, had = roads.get(key);
  if (had) return had;
  const d = new Int32Array(isl.tiles.length).fill(-1), q = [idx(from)];
  d[q[0]] = 0;
  for (let k = 0; k < q.length; k++) for (const m of neighbors(hexAt(q[k]))) { const j = idx(m); if (d[j] < 0 && walkable(isl.tiles[j])) { d[j] = d[q[k]] + 1; q.push(j); } }
  if (roads.size >= 40) roads.delete(roads.keys().next().value!);
  roads.set(key, d);
  return d;
}
/** How far a place is from `from`: on foot on a continent with walls (a lair 6 hexes off behind a mountain range isn't near), as the crow flies on the open maps before it. */
export function awayFrom(isl: Island, from: Hex): (h: Hex) => number {
  if (isl.world !== 3) return (h) => distance(h, from);
  const d = stepsOver(isl, from);
  return (h) => (d[idx(h)] < 0 ? 9999 : d[idx(h)]);
}
/** Room to walk round something that stands here: it can never close a pass. */
export const roomy = (isl: Island, h: Hex): boolean => neighbors(h).filter((n) => walkable(terrainAt(isl, n))).length >= 5;
/** Room for a lair, a neighbor's town or an artifact's guard. (On the maps before M5d they stood anywhere, and still do.) */
export const standable = (isl: Island, h: Hex): boolean => isl.world !== 3 || (roomy(isl, h) && ![...(isl.passes ?? []), ...(isl.gates ?? [])].some((p) => distance(p, h) < 3));

/* ---------------------------------------------------------------- resource spots */

export type SiteKind = 'sawmill' | 'pit';
export interface Site { kind: SiteKind; x: number; y: number }

const SITES = new Map<number, Site[]>();

/**
 * The map's resource spots, like the mines in Heroes of Might & Magic: sawmills in forests and
 * stone pits in hills, spread over the whole continent (about one of each per 400 land hexes),
 * with one of each not far from the start. Rebuilt from the seed, like the map.
 */
export function sitesOf(isl: Island): Site[] {
  const id = isl.seed + (isl.world === 3 ? 0.5 : 0);
  if (SITES.has(id)) return SITES.get(id)!;
  const r = rng(isl.seed ^ 0x51735), away = awayFrom(isl, isl.start);
  const land = isl.tiles.filter((t) => t !== 'water').length;
  const out: Site[] = [];
  const free = (h: Hex, gap: number) => away(h) >= 3 && away(h) < 9999 && !out.some((s) => distance(s, h) < gap);
  for (const [kind, terrain] of [['sawmill', 'forest'], ['pit', 'hills']] as const) {
    const spots: Hex[] = [];
    for (let i = 0; i < isl.tiles.length; i++) if (isl.tiles[i] === terrain) spots.push(hexAt(i));
    // One close to home first (3 to 9 hexes from the start), then the rest anywhere.
    const homey = spots.filter((h) => away(h) <= 9).sort((a, b) => away(a) - away(b)).find((h) => free(h, 4));
    if (homey) out.push({ kind, x: homey.x, y: homey.y });
    for (let k = spots.length - 1; k > 0; k--) { const j = Math.floor(r.next() * (k + 1)); [spots[k], spots[j]] = [spots[j], spots[k]]; }
    const want = Math.max(2, Math.round(land / 400)), held = kind === 'pit' ? (isl.passes ?? []) : []; // stone comes out of the passes, so they're worth holding (M5d)
    for (const p of held.filter((_, k) => k % 2 === 0)) { const h = spots.find((s) => distance(s, p) <= 2 && free(s, 5)); if (h && out.filter((s) => s.kind === kind).length < want) out.push({ kind, x: h.x, y: h.y }); }
    for (const h of spots) {
      if (out.filter((s) => s.kind === kind).length >= want) break;
      if (free(h, 5)) out.push({ kind, x: h.x, y: h.y });
    }
  }
  // About 1 map in 200 came out with no sawmill or no stone pit near the start (M3v). They get one more, last, so every other spot stays where it was in realms already growing.
  for (const [kind, terrain] of [['sawmill', 'forest'], ['pit', 'hills']] as const) {
    if (out.some((s) => s.kind === kind && away(s) <= 9)) continue;
    const near = isl.tiles.flatMap((t, i) => (t === terrain && away(hexAt(i)) >= 2 && !out.some((s) => distance(s, hexAt(i)) < 2) ? [hexAt(i)] : [])).sort((a, b) => away(a) - away(b))[0];
    if (near) out.push({ kind, x: near.x, y: near.y });
  }
  SITES.set(id, out);
  return out;
}
