/**
 * Verde · the continent, closed off (M5d) [Sean 12/31, 6:00 PM: "the map needs to be generally more closed off/labyrinthine using mountain ranges or inland
 * seas, so there end up being strategic spots to possess and it's not just a clear shot in one direction across the entire continent"].
 *
 * The land is a couple of dozen countries, with a mountain range or an inland sea along most of the lines between them. Every country can be reached, but only
 * through its passes: two or three hexes wide, hilly, and worth holding (stone pits like to be in them). Some neighbors share a second way, a narrow one
 * with a lair in it (`gates`): beat the monsters, and it's a shortcut. **Nobody has to fight to get anywhere,** because the open passes reach every country.
 *
 * Built from the seed, like island.ts's `makeIsland`, which made every realm before M5d and still does for those: **never change that one.** A realm says
 * which it's on (`world`: 2 or 3), so a student's land never moves under them. The numbers are Claude's; `npx tsx tools/game/see_world.ts` draws and measures it.
 */
import { rng } from '../math/rng';
import { COLS, MOVE_COST, ROWS, distance, fbm, hash, hexAt, idx, inside, neighbors, type Hex, type Island, type Terrain } from './island';

/** How far apart the countries' middles are; how thick a range and a sea are; how much of the square is sea all around. */
const APART = 17, RANGE = 2.7, SEA = 5.2, OCEAN = 0.4;
const walkable = (t: Terrain) => Number.isFinite(MOVE_COST[t]);
type Biome = 'mixed' | 'woods' | 'downs' | 'plains';

export function makeContinent(seed: number): Island {
  for (let attempt = 0; attempt < 60; attempt++) { const isl = tryContinent((seed + attempt * 104729) >>> 0); if (isl) return { ...isl, seed: (seed + attempt * 104729) >>> 0 }; }
  throw new Error('no continent from seed ' + seed);
}

function tryContinent(s: number): Island | null {
  const n = COLS * ROWS, g = rng(s ^ 0x3c6ef372), height = new Float64Array(n), X = (h: Hex) => h.x + (h.y & 1) * 0.5, Y = (h: Hex) => h.y * 0.866; // where a hex really is, in hexes
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = x + (y & 1) * 0.5, dx = (px - (COLS - 1) / 2) / (COLS / 2), dy = (y - (ROWS - 1) / 2) / (ROWS / 2), edge = Math.max(0, Math.max(Math.abs(dx), Math.abs(dy)) - 0.6 - 0.36 * fbm(s ^ 0x4cf5ad, px, y, 15, 3)); // bays and headlands, not a straight cut
    height[y * COLS + x] = Math.min(x, y, COLS - 1 - x, ROWS - 1 - y) < 2 ? -9 : fbm(s, px, y, 46, 5) - Math.sqrt(dx * dx + dy * dy) * 0.55 - edge * 4;
  }
  const sea = Array.from(height).sort((a, b) => a - b)[Math.floor(OCEAN * n)], tiles: Terrain[] = Array.from(height, (v) => (v >= sea ? 'grass' : 'water'));

  // the countries: their middles spread evenly, the first one where the realm starts, and wobbly lines between them
  const mid: Hex = { x: COLS / 2, y: ROWS / 2 }, homes: Hex[] = [mid], far = (h: Hex) => homes.every((o) => (X(h) - X(o)) ** 2 + (Y(h) - Y(o)) ** 2 >= APART * APART);
  if (tiles[idx(mid)] === 'water') return null;
  for (let k = 0; k < 6000; k++) { const h = { x: Math.floor(g.next() * COLS), y: Math.floor(g.next() * ROWS) }; if (tiles[idx(h)] !== 'water' && far(h)) homes.push(h); }
  const N = homes.length, biome: Biome[] = homes.map((_, k) => (k ? (['mixed', 'woods', 'downs', 'plains'] as const)[Math.floor(g.next() * 4)] : 'mixed'));
  const lake = homes.map((h, k) => k > 0 && distance(h, mid) > APART * 1.5 && g.chance(0.12)); // a country that's all water: an inland sea
  const own = new Int16Array(n).fill(-1), other = new Int16Array(n).fill(-1), gap = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (tiles[i] === 'water') continue;
    const h = hexAt(i), wx = X(h) + (fbm(s ^ 0x51ed27, h.x, h.y, 13, 3) - 0.5) * 13, wy = Y(h) + (fbm(s ^ 0x7a3b19, h.x, h.y, 13, 3) - 0.5) * 13; let a = -1, b = -1, da = Infinity, db = Infinity;
    for (let k = 0; k < N; k++) { const d = Math.hypot(wx - X(homes[k]), wy - Y(homes[k])); if (d < da) { b = a; db = da; a = k; da = d; } else if (d < db) { b = k; db = d; } }
    own[i] = a; other[i] = b; gap[i] = db - da;
  }
  // what's along each line: a range in one part of the world, water in another, and here and there nothing at all
  const key = (a: number, b: number) => (a < b ? a * N + b : b * N + a), open = new Map<number, boolean>();
  const wall = new Uint8Array(n); // 1: a range, 2: water
  for (let i = 0; i < n; i++) {
    if (own[i] < 0) continue;
    if (lake[own[i]] && gap[i] > 1.2) { wall[i] = 2; continue; }
    const k = key(own[i], other[i]); if (!open.has(k)) open.set(k, hash(s ^ 0x1b56c4, k, 7) < 0.1);
    const h = hexAt(i), wet = fbm(s ^ 0x2f8a11, h.x, h.y, 26, 2) > 0.6, thick = (wet ? SEA : RANGE) * (0.62 + 0.76 * fbm(s ^ 0x66d1a3, h.x, h.y, 7, 2));
    if (!open.get(k) && gap[i] < thick) wall[i] = wet ? 2 : 1;
  }
  for (let i = 0; i < n; i++) if (wall[i]) tiles[i] = wall[i] === 2 ? 'water' : 'mountain';

  // who borders whom, and where
  const borders = new Map<number, number[]>();
  for (let i = 0; i < n; i++) if (own[i] >= 0 && gap[i] < 1.4 && !lake[own[i]] && !lake[other[i]]) { const k = key(own[i], other[i]); (borders.get(k) ?? borders.set(k, []).get(k)!).push(i); }
  const lines = [...borders].filter(([, c]) => c.length >= 5).map(([k, c]) => ({ k, a: Math.floor(k / N), b: k % N, cells: c, w: g.next() })).sort((p, q) => p.w - q.w);
  // a way into every country: the fewest passes that reach them all, a few more so there's a choice, and three out of the first one
  const root = homes.map((_, k) => k), find = (k: number): number => (root[k] === k ? k : (root[k] = find(root[k]))), ways = new Set<number>(), gates: Hex[] = [], passes: Hex[] = [];
  for (const l of lines) if (find(l.a) !== find(l.b)) { root[find(l.a)] = find(l.b); ways.add(l.k); }
  for (const l of lines) if (!ways.has(l.k) && l.w > 0.5 && g.chance(0.3)) ways.add(l.k);
  for (const l of lines) if ((!l.a || !l.b) && [...ways].filter((k) => !Math.floor(k / N) || !(k % N)).length < 3) ways.add(l.k);
  /** The shortest way through a wall between two countries, by a hex on the line between them. */
  const through = (l: (typeof lines)[number], at: number): number[] | null => {
    const from = (side: number): number[] | null => { const back = new Map<number, number>([[at, -1]]), todo = [at]; for (let q = 0; q < todo.length && q < 900; q++) { const i = todo[q]; if (own[i] === side && !wall[i]) { const out: number[] = []; for (let k = i; k >= 0; k = back.get(k)!) out.push(k); return out; } for (const m of neighbors(hexAt(i))) { const j = idx(m); if (!back.has(j) && (own[j] === l.a || own[j] === l.b)) { back.set(j, i); todo.push(j); } } } return null; };
    const one = from(l.a), two = from(l.b); return one && two ? [...new Set([...one, ...two])] : null;
  };
  const carve = (l: (typeof lines)[number], wide: number): Hex | null => {
    // near the middle of the line, where three countries don't meet
    const spots = [...l.cells].sort((p, q) => hash(s, p, 3) - hash(s, q, 3)).slice(0, 14).map((i) => ({ i, way: through(l, i) })).filter((x) => x.way && x.way.length < 15).sort((p, q) => p.way!.length - q.way!.length), best = spots[Math.floor(spots.length / 3)];
    if (!best) return null;
    for (const i of best.way!) for (const m of wide > 1 ? [hexAt(i), ...neighbors(hexAt(i)).filter((_, k) => wide > 2 || k % 2 === 0)] : [hexAt(i)]) { const j = idx(m); if (wall[j] || tiles[j] === 'mountain') { tiles[j] = wall[j] === 2 ? 'sand' : 'hills'; wall[j] = 0; } }
    return hexAt(best.i);
  };
  for (const l of lines) {
    if (open.get(l.k)) continue;
    if (ways.has(l.k)) { const p = carve(l, l.cells.length > 24 ? 3 : 2); if (p) passes.push(p); }
    else if (hash(s ^ 0x77, l.k, 1) < 0.34) { const p = carve(l, 1); if (p) gates.push(p); }
  }

  // the land itself: each country has its own look, with foothills under every range
  for (let i = 0; i < n; i++) {
    if (tiles[i] !== 'grass') continue;
    const h = hexAt(i), b = biome[own[i]], wetness = fbm(s ^ 0x9e3779b9, h.x, h.y, 15, 4), rough = fbm(s ^ 0x85ebca6b, h.x, h.y, 11, 3), edgeOf = neighbors(h).filter((m) => tiles[idx(m)] === 'mountain').length;
    if (edgeOf ? hash(s ^ 0x0f00, h.x, h.y) < 0.3 + 0.14 * edgeOf : rough > (b === 'downs' ? 0.55 : b === 'mixed' ? 0.665 : 0.72)) tiles[i] = 'hills';
    else if (wetness > (b === 'woods' ? 0.42 : b === 'mixed' ? 0.505 : b === 'downs' ? 0.55 : 0.61)) tiles[i] = 'forest';
  }

  // a meadow near the middle to start on, with a forest and hills not far off
  const near = (h: Hex, t: Terrain, r: number) => { for (let y = h.y - r; y <= h.y + r; y++) for (let x = h.x - r; x <= h.x + r; x++) { const m = { x, y }; if (inside(m) && distance(h, m) <= r && tiles[idx(m)] === t) return true; } return false; };
  let start: Hex | null = null, best = Infinity;
  for (let y = mid.y - 12; y <= mid.y + 12; y++) for (let x = mid.x - 12; x <= mid.x + 12; x++) { const h = { x, y }, d = distance(h, mid); if (d < best && tiles[idx(h)] === 'grass' && own[idx(h)] === 0 && near(h, 'forest', 3) && near(h, 'hills', 4)) { start = h; best = d; } }
  if (!start) return null;

  // one land: a small valley nobody can walk to joins the range around it, and a big one fills with water
  const flood = (from: number, ok: (i: number) => boolean, seen: Uint8Array) => { const out = [from]; seen[from] = 1; for (let k = 0; k < out.length; k++) for (const m of neighbors(hexAt(out[k]))) { const j = idx(m); if (!seen[j] && ok(j)) { seen[j] = 1; out.push(j); } } return out; };
  const reached = new Uint8Array(n), walk = flood(idx(start), (i) => walkable(tiles[i]), reached), looked = Uint8Array.from(reached);
  for (let i = 0; i < n; i++) if (!looked[i] && walkable(tiles[i])) { const part = flood(i, (j) => walkable(tiles[j]), looked), as: Terrain = part.length < 30 ? 'mountain' : 'water'; for (const j of part) tiles[j] = as; }
  if (walk.length < 0.36 * n) return null;
  // room to begin in: enough land within a couple of days' walk, and enough for five towns or more within a week's
  const step = new Int16Array(n).fill(-1), days = [idx(start)]; step[days[0]] = 0;
  for (let k = 0; k < days.length; k++) for (const m of neighbors(hexAt(days[k]))) { const j = idx(m); if (step[j] < 0 && walkable(tiles[j])) { step[j] = step[days[k]] + 1; days.push(j); } }
  if (days.filter((i) => step[i] <= 14).length < 300 || days.filter((i) => step[i] <= 26).length < 920) return null;
  // wood and stone for a first town, on this side of any mountains
  if ((['forest', 'hills'] as const).some((t) => days.filter((i) => tiles[i] === t && step[i] >= 2 && step[i] <= 7).length < 4)) return null;
  // and no clear shot: the road to the far lands is at least a tenth longer than the crow's
  const distant = days.filter((i) => distance(hexAt(i), start!) >= 30);
  if (distant.reduce((t, i) => t + step[i] / distance(hexAt(i), start!), 0) < 1.1 * distant.length) return null;
  // a narrow way is a shortcut, never the only way: one that's all there is becomes a pass
  for (;;) {
    const shut = new Set(gates.map(idx)), open = new Uint8Array(n); flood(idx(start), (i) => walkable(tiles[i]) && !shut.has(i), open);
    const need = gates.findIndex((h) => neighbors(h).some((m) => walkable(tiles[idx(m)]) && !shut.has(idx(m)) && !open[idx(m)]) && neighbors(h).some((m) => open[idx(m)]));
    if (need < 0) break;
    passes.push(...gates.splice(need, 1));
  }
  // a range is only as thick as the land it guards (none stand out at sea), and a beach lies wherever a meadow meets the water
  const close = new Int8Array(n).fill(99), ring = [...walk]; for (const i of walk) close[i] = 0;
  for (let k = 0; k < ring.length; k++) if (close[ring[k]] < 3) for (const m of neighbors(hexAt(ring[k]))) { const j = idx(m); if (close[j] === 99 && tiles[j] === 'mountain') { close[j] = close[ring[k]] + 1; ring.push(j); } }
  for (let i = 0; i < n; i++) if (tiles[i] === 'mountain' && close[i] === 99) tiles[i] = 'water';
  for (let i = 0; i < n; i++) if (tiles[i] === 'grass' && neighbors(hexAt(i)).some((m) => tiles[idx(m)] === 'water')) tiles[i] = 'sand';
  const ok = (h: Hex) => reached[idx(h)] && walkable(tiles[idx(h)]);
  return { seed: s, tiles, start, world: 3, passes: passes.filter(ok), gates: gates.filter(ok) };
}

/* ---------------------------------------------------------------- what the ways are called */

const OVER = 'Foxglove Pass|Marigold Gap|Thistle Pass|Juniper Notch|Sparrow Pass|Old Boot Pass|Whistling Gap|Hobnail Pass|Acorn Gap|Moonseed Pass|Yarrow Pass|Kettle Gap|Snowdrop Pass|Lantern Pass|Pinecone Gap|Button Pass|Clover Notch|Goat Stair Pass|Echo Gap|Bluebell Pass|Wool Sock Pass|Hazel Gap|Raven Pass|Honeycomb Pass|Teapot Gap|Mossy Pass|Buttercup Gap|Windy Hat Pass|Primrose Pass|Badger Gap|Fern Stair Pass|Copper Kettle Pass|Larkspur Gap|Turnip Pass|Nutmeg Notch|Heather Pass'.split('|');
const BESIDE = 'Heron Crossing|Cattail Crossing|Pebble Crossing|Minnow Crossing|Driftwood Way|Sandal Crossing|Dragonfly Way|Lily Crossing|Otter Crossing|Silver Reed Way|Duckling Crossing|Seashell Way|Willow Crossing|Barefoot Crossing|Starfish Way|Turtle Crossing|Splash Crossing|Mist Crossing|Kingfisher Way|Lost Oar Crossing|Skipping Stone Way|Frog Crossing|Marsh Light Way|Paper Boat Crossing'.split('|');
const NARROW = 'Hidden Narrows|Crooked Narrows|Shiver Narrows|Whisper Narrows|Pocket Narrows|Needle Narrows|Creaky Narrows|Tiptoe Narrows|Sideways Narrows|Shadow Narrows|Rumbly Narrows|Keyhole Narrows|Sneezing Narrows|Bramble Narrows|Forgotten Narrows|Elbow Narrows'.split('|');
/** A way from one country to the next: a pass through the mountains, a crossing over the water, or a narrow one with a lair in it (`gate`). */
export interface Way { name: string; x: number; y: number; wet: boolean; gate: boolean }
const named = new Map<Island, Way[]>();
export function waysOf(isl: Island): Way[] {
  if (!isl.passes) return [];
  const had = named.get(isl); if (had) return had;
  const g = rng(isl.seed ^ 0x2545f491), deal = (xs: string[]) => { const a = [...xs]; for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(g.next() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; }, over = deal(OVER), beside = deal(BESIDE), narrow = deal(NARROW);
  const wetAt = (h: Hex) => { let sea = 0, rock = 0; for (let y = h.y - 3; y <= h.y + 3; y++) for (let x = h.x - 3; x <= h.x + 3; x++) { const m = { x, y }; if (inside(m) && distance(h, m) <= 3) { const t = isl.tiles[idx(m)]; if (t === 'water') sea++; else if (t === 'mountain') rock++; } } return sea > rock; };
  const out: Way[] = [...isl.passes.map((h) => { const wet = wetAt(h); return { name: (wet ? beside : over).pop() ?? '', ...h, wet, gate: false }; }), ...(isl.gates ?? []).map((h) => ({ name: narrow.pop() ?? '', ...h, wet: wetAt(h), gate: true }))].filter((w) => w.name);
  named.set(isl, out);
  return out;
}
/** The way that runs through this hex, or right beside it. */
export const wayAt = (isl: Island, h: Hex): Way | undefined => waysOf(isl).find((w) => distance(w, h) <= 1);
