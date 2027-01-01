/**
 * Verde · the world map's painted ground [Sean 12/21: his 18 hexes, three looks for each land]. The
 * map's SVG (scenes.ts islandSvg) keeps every hex a student can tap, the fog, the tokens and the
 * numbers; this canvas lies under it and holds the land. A canvas because a view with its margins is
 * several hundred pictures: they're drawn once, and dragging only slides the finished canvas.
 *
 * **One world, not a board of tiles (M5d)** [Sean 12/31, 6:00 PM: "the hexes don't quite blend into each other and make it look like a contiguous world. I think we
 * need some kind of border hexes for places where two types of terrain meet"]. Every border is worked out here, so any two lands meet, at any angle, with no art for it:
 * the line between two lands wanders (`side`), the higher land in `RANK` spills over the lower one, and the sea gets a beach, shallows and foam. Two forest hexes share a
 * clump of trees on the line between them, two mountains a lower peak, so a wood is a wood and a range is a range. Pixel positions are drawing only.
 */
import { art } from './art';
import { h, stageScale } from './dom';
import { COLS, ROWS, hash, hexAt, idx, neighbors, type Island, type Terrain } from './island';
import { HEX_R, hexCenter, tileLook, type Box, type MapView } from './scenes';

/** Lands whose pictures stand up past their hex, and which land spills over which where they meet. */
const TALL = new Set<Terrain>(['forest', 'mountain']);
const RANK: Record<Terrain, number> = { water: 0, sand: 1, grass: 2, hills: 3, forest: 4, mountain: 5 };
const LANDS: Terrain[] = ['sand', 'grass', 'hills', 'forest', 'mountain'];
const SEA = '#2b6fae', DEEP = '#397bb8', SHALLOW = '#86c9e4', BEACH = '#efd78d', FOG = '#2a2350'; // beyond the edge of the map; far from land; close to it; where any land meets the water; the SVG's fog

let pics: Map<string, HTMLImageElement> | null = null, loading: Promise<boolean> | null = null;

/** Whether the painted hexes are decoded and ready to draw. */
export const hexArtReady = (): boolean => pics !== null;

/** Decode the painted hexes, once. False (and the coded map stays) if they aren't there or won't load. */
export function loadHexArt(): Promise<boolean> {
  const a = art().hexes;
  if (!a || typeof Image === 'undefined') return Promise.resolve(false);
  return (loading ??= (async () => {
    try {
      const got = await Promise.all(Object.entries(a.images).map(async ([k, src]) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return [k, img] as const;
      }));
      pics = new Map(got);
      return true;
    } catch { return false; }
  })());
}

/** The hexes that stay bare ground: a town, a resource spot, a lair or an artifact stands there, and it must be easy to see. */
export function clearings(v: Pick<MapView, 'towns' | 'sites' | 'monsters'>): Set<number> {
  return new Set([...v.towns, ...v.sites, ...v.monsters.filter((m) => m.kind === 'lair' || m.kind === 'keeper')].map((p) => p.y * COLS + p.x));
}

/* ---------------------------------------------------------------- where two lands meet */

type P = [number, number];
/** The hex across each side, clockwise from the upper right: side k runs from corner k to corner k + 1, and corner 0 is the top one. */
const ACROSS = [[[0, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1]], [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 0], [0, -1]]];
const CORNER = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]], HALF = (Math.sqrt(3) * HEX_R) / 2;
const mix = (seed: number, a: number, b: number, c: number) => hash(seed ^ Math.imul(c + 1, 0x5bd1e995), a, b);
/** A corner in half-hexes, whole numbers, so the three hexes that share it work out the same one. */
const cornerAt = (x: number, y: number, k: number): P => [2 * x + (y & 1) + 1 + CORNER[k][0], 3 * y + 2 + CORNER[k][1]];

/** What the borders need to know: the land, the seed, and which hexes are in view (the fog's edge stays straight, or the sea would show through). */
export interface Lay { seed: number; land: (x: number, y: number) => Terrain | null }
export const across = (x: number, y: number, k: number): P => [x + ACROSS[y & 1][k][0], y + ACROSS[y & 1][k][1]];
/** Where a corner lies, in map units, moved a little from where a hex would have it. */
function corner(l: Lay, x: number, y: number, k: number): P {
  const [a, b] = cornerAt(x, y, k), still = [k, (k + 5) % 6].some((s) => l.land(...across(x, y, s)) === null) || l.land(x, y) === null, r = still ? 0 : HEX_R * 0.17 * Math.sqrt(mix(l.seed, a, b, 1)), t = 6.283 * mix(l.seed, a, b, 2);
  return [a * HALF + r * Math.cos(t), (b * HEX_R) / 2 + r * Math.sin(t)];
}
/** One side of a hex, from its corner k to the next. Between two lands it wanders, the same way whichever hex asks. */
export function side(l: Lay, x: number, y: number, k: number): P[] {
  const p = corner(l, x, y, k), q = corner(l, x, y, (k + 1) % 6), here = l.land(x, y), there = l.land(...across(x, y, k));
  if (!there || here === there) return [p, q];
  const [a, b] = cornerAt(x, y, k), [c, d] = cornerAt(x, y, (k + 1) % 6), turn = a < c || (a === c && b < d) ? 1 : -1, m = (n: number) => 2 * mix(l.seed, a + c, b + d, n) - 1; // the same line whichever end it starts from
  const dx = (q[0] - p[0]) * turn, dy = (q[1] - p[1]) * turn, len = Math.hypot(dx, dy) || 1, w1 = m(3), w2 = m(4), w3 = m(5), out: P[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, u = turn > 0 ? t : 1 - t, bow = HEX_R * Math.sin(Math.PI * u) * (0.13 * w1 + 0.13 * w2 * Math.cos(Math.PI * u) + 0.07 * w3 * Math.sin(5 * Math.PI * u + 6 * w1));
    out.push([p[0] + (q[0] - p[0]) * t - (dy / len) * bow, p[1] + (q[1] - p[1]) * t + (dx / len) * bow]);
  }
  return out;
}
/** Which hexes of the sea are three or more from any land: the deep water. */
const deeps = new Map<string, Uint8Array>();
function deepOf(isl: Island): Uint8Array {
  const id = `${isl.world ?? 2}:${isl.seed}`, had = deeps.get(id);
  if (had) return had;
  const by = new Uint8Array(isl.tiles.length).fill(9), ring: number[] = [];
  isl.tiles.forEach((t, i) => { if (t !== 'water') { by[i] = 0; ring.push(i); } });
  for (let k = 0; k < ring.length; k++) if (by[ring[k]] < 3) for (const m of neighbors(hexAt(ring[k]))) { const j = idx(m); if (by[j] === 9) { by[j] = by[ring[k]] + 1; ring.push(j); } }
  if (deeps.size > 3) deeps.clear();
  deeps.set(id, by.map((d) => (d >= 3 ? 1 : 0)));
  return deeps.get(id)!;
}

/** Soft light and dark patches, bigger than a hex, so a meadow isn't one flat color. */
let patches: HTMLCanvasElement | null = null;
function mottle(): HTMLCanvasElement {
  if (patches) return patches;
  const N = 128, c = board(N, N), g = c.getContext('2d')!, d = g.createImageData(N, N), at = (s: number, x: number, y: number, n: number) => { const f = (x * n) / N, r = (y * n) / N, i = Math.floor(f), j = Math.floor(r), u = f - i, v = r - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), q = (a: number, b: number) => hash(s, a % n, b % n); return (q(i, j) * (1 - su) + q(i + 1, j) * su) * (1 - sv) + (q(i, j + 1) * (1 - su) + q(i + 1, j + 1) * su) * sv; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = 0.6 * at(11, x, y, 4) + 0.3 * at(12, x, y, 9) + 0.1 * at(13, x, y, 32) - 0.5, i = 4 * (y * N + x), light = v > 0 ? 255 : 0; d.data[i] = light; d.data[i + 1] = light; d.data[i + 2] = light ? 210 : 40; d.data[i + 3] = Math.min(34, Math.abs(v) * 150); }
  g.putImageData(d, 0, 0);
  return (patches = c);
}

const board = (w: number, hh: number) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

/** The pictures at one size, kept between draws: every look shrunk by halves (so fine detail doesn't shimmer), the flat lands fading out at their hex's edge. */
let sized: { k: number; pics: Map<string, HTMLCanvasElement> } | null = null;
function sizedPic(land: Terrain, look: number, k: number, by = 1): HTMLCanvasElement | null {
  if (sized?.k !== k) sized = { k, pics: new Map() };
  const key = `${land}-${look + 1}`, had = sized.pics.get(key + by);
  if (had) return had;
  const img = pics?.get(key), meta = art().hexes;
  if (!img || !meta) return null;
  const size = Math.max(1, Math.round((meta.meta.size * HEX_R * k * by) / meta.meta.radius));
  let from: CanvasImageSource = img, w = meta.meta.size;
  while (w / 2 > size) {
    const half = board(w / 2, w / 2), hg = half.getContext('2d')!;
    hg.imageSmoothingQuality = 'high';
    hg.drawImage(from, 0, 0, w / 2, w / 2);
    from = half; w /= 2;
  }
  const out = board(size, size), g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, 0, 0, size, size);
  if (!TALL.has(land)) { const c = size / 2, r = HEX_R * k * by, fade = g.createRadialGradient(c, c, r * 0.72, c, c, r * 1.02); fade.addColorStop(0, '#000'); fade.addColorStop(1, '#0000'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, size, size); }
  sized.pics.set(key + by, out);
  return out;
}

export interface GroundLayer {
  el: HTMLCanvasElement;
  /** Paint the explored land in `region` (map units), at `zoom` stage pixels to a map unit: the part in `now` at once, and the rest just after. */
  draw(region: Box, zoom: number, now?: Box): void;
  /** Slide the painted land so `view`'s corner is at the map box's corner. */
  shift(view: Box, zoom: number): void;
}

/**
 * The painted land is kept in pieces, 6 hexes by 6, so dragging paints only what comes into view, and coming back to the map after a day in town paints only
 * what changed. What's in view is painted at once and the margin a piece at a time after it. A piece is known by the map, the zoom, and which of its hexes are explored or bare.
 */
const PIECE_W = 12 * HALF, PIECE_H = 9 * HEX_R, KEPT = 140, pieces = new Map<string, HTMLCanvasElement>();
function piece(v: MapView, bare: Set<number>, color: Record<Terrain, string>, k: number, px: number, py: number): HTMLCanvasElement {
  let seen = 0;
  for (let y = py * 6 - 4; y < py * 6 + 11; y++) for (let x = px * 6 - 4; x < px * 6 + 10; x++) { const i = y * COLS + x, on = x >= 0 && y >= 0 && x < COLS && y < ROWS; seen = Math.imul(seen, 31) + (on && v.explored.has(i) ? 1 : 0) + (on && bare.has(i) ? 2 : 0) | 0; }
  const key = [v.island.world ?? 2, v.island.seed, k, px, py, seen].join(), had = pieces.get(key);
  if (had) { pieces.delete(key); pieces.set(key, had); return had; } // the ones used last are kept longest
  const x0 = Math.round(px * PIECE_W * k), y0 = Math.round(py * PIECE_H * k), w = Math.round((px + 1) * PIECE_W * k) - x0, hh = Math.round((py + 1) * PIECE_H * k) - y0, c = board(w, hh), g = c.getContext('2d');
  if (g) paintLand(g, v, bare, color, { x: x0 / k, y: y0 / k, w: w / k, h: hh / k }, k);
  pieces.set(key, c);
  if (pieces.size > KEPT) pieces.delete(pieces.keys().next().value!);
  return c;
}

export function groundLayer(v: MapView): GroundLayer {
  const el = h('canvas', { class: 'ground', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const bare = clearings(v);
  let at: Box | null = null;
  return {
    el,
    draw(region, zoom, now = region) {
      const k = zoom * Math.min(2, Math.max(1, stageScale() * (window.devicePixelRatio || 1))), x0 = Math.round(region.x * k), y0 = Math.round(region.y * k); // canvas pixels to a map unit: one for each screen pixel
      at = { ...region, x: x0 / k, y: y0 / k };
      el.width = Math.ceil(region.w * k); el.height = Math.ceil(region.h * k);
      el.style.width = `${(el.width / k) * zoom}px`; el.style.height = `${(el.height / k) * zoom}px`;
      const g = el.getContext('2d'), a = art().hexes;
      if (!g || !a) return;
      const mine = at, later: (() => void)[] = [];
      for (let py = Math.floor(at.y / PIECE_H); py * PIECE_H < at.y + region.h; py++) for (let px = Math.floor(at.x / PIECE_W); px * PIECE_W < at.x + region.w; px++) {
        const paint = () => g.drawImage(piece(v, bare, a.meta.ground, k, px, py), Math.round(px * PIECE_W * k) - x0, Math.round(py * PIECE_H * k) - y0), seen = (px + 1) * PIECE_W > now.x && px * PIECE_W < now.x + now.w && (py + 1) * PIECE_H > now.y && py * PIECE_H < now.y + now.h;
        if (seen) paint(); else later.push(paint);
      }
      const next = () => { if (at !== mine || !el.isConnected) return; later.shift()?.(); if (later.length) setTimeout(next, 30); };
      if (later.length) setTimeout(next, 120);
    },
    shift(view, zoom) {
      if (at) el.style.transform = `translate(${((at.x - view.x) * zoom).toFixed(2)}px, ${((at.y - view.y) * zoom).toFixed(2)}px)`;
    },
  };
}

/** The explored land in `region`, at `k` canvas pixels to a map unit. */
function paintLand(g: CanvasRenderingContext2D, v: MapView, bare: Set<number>, color: Record<Terrain, string>, region: Box, k: number): void {
  const { tiles, seed } = v.island, deep = deepOf(v.island), HW = 2 * HALF;
  const y0 = Math.max(0, Math.floor((region.y - 3 * HEX_R) / (1.5 * HEX_R))), y1 = Math.min(ROWS - 1, Math.ceil((region.y + region.h + 2 * HEX_R) / (1.5 * HEX_R)));
  const x0 = Math.max(0, Math.floor((region.x - 2 * HW) / HW)), x1 = Math.min(COLS - 1, Math.ceil((region.x + region.w + HW) / HW));
  const l: Lay = { seed, land: (x, y) => (x >= 0 && y >= 0 && x < COLS && y < ROWS && v.explored.has(y * COLS + x) ? tiles[y * COLS + x] : null) }; // the SVG's fog covers the rest
  const walls = new Map<Terrain | 'deep', Map<number, { pts: P[]; to: number }>>(), round = (t: Terrain | 'deep') => walls.get(t) ?? walls.set(t, new Map()).get(t)!, spill = new Map<Terrain, Path2D>(), tufts = new Map<Terrain, Path2D>(), get = (m: Map<Terrain, Path2D>, t: Terrain) => m.get(t) ?? m.set(t, new Path2D()).get(t)!;
  const coast = new Path2D(), shallow = new Path2D(), foam = new Path2D(), foam2 = new Path2D(), deepEdge = new Path2D(), mist = new Path2D();
  const stand: { y: number; pic: HTMLCanvasElement; x: number; tall: boolean }[] = [], put = (land: Terrain, look: number, x: number, y: number, by = 1) => { const pic = sizedPic(land, look, k, by); if (pic) stand.push({ pic, x, y, tall: TALL.has(land) }); };
  const line = (p: Path2D, pts: P[]) => { p.moveTo(...pts[0]); for (const q of pts.slice(1)) p.lineTo(...q); };
  const clear = (x: number, y: number) => !bare.has(y * COLS + x);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * COLS + x, land = l.land(x, y);
    if (!land) continue;
    const [cx, cy] = hexCenter({ x, y }), out = x === x0 || x === x1 || y === y0 || y === y1, toward = (pts: P[], d: number): P[] => pts.map(([a, b]) => { const u = cx - a, w = cy - b, r = Math.hypot(u, w) || 1; return [a + (u / r) * d, b + (w / r) * d]; }), sides = [0, 1, 2, 3, 4, 5].map((s) => side(l, x, y, s));
    for (let s = 0; s < 6; s++) {
      const [nx, ny] = across(x, y, s), there = l.land(nx, ny), pts = sides[s], m = (n: number) => mix(seed, i, s, n);
      const [a, b] = cornerAt(x, y, s), [c, d] = cornerAt(x, y, (s + 1) % 6), edge = out && (nx < x0 || nx > x1 || ny < y0 || ny > y1), wall = { pts, to: c * 1e4 + d };
      if (edge || there !== land) round(land).set(a * 1e4 + b, wall);
      if (land === 'water' && deep[i] && (edge || there !== 'water' || !deep[ny * COLS + nx])) round('deep').set(a * 1e4 + b, wall);
      if (!there) { line(mist, pts); continue; }
      if (land === 'water') {
        if (there !== 'water') { line(coast, pts); line(shallow, toward(pts, 5)); line(foam, toward(pts, 2.6)); line(foam2, toward(pts, 7.5)); }
        else if (deep[i] && !deep[ny * COLS + nx]) line(deepEdge, pts);
      } else if (there !== 'water' && RANK[land] > RANK[there]) { // this land spills over the line, thinner the farther it goes, with a few tufts of it beyond
        line(get(spill, land), pts);
        const t = get(tufts, land), out: P = [hexCenter({ x: nx, y: ny })[0] - cx, hexCenter({ x: nx, y: ny })[1] - cy], len = Math.hypot(...out);
        for (let n = 0; n < 5; n++) { const [px, py] = pts[Math.floor(m(10 + n) * pts.length)], d = 2 + 8 * m(20 + n), r = 0.8 + 1.9 * m(30 + n) * (1 - d / 14), tx = px + (out[0] / len) * d + 4 * (m(40 + n) - 0.5), ty = py + (out[1] / len) * d; t.moveTo(tx + r * 1.4, ty); t.ellipse(tx, ty, r * 1.4, r, 0, 0, 6.3); }
        if (land === 'forest' && clear(nx, ny) && m(50) < 0.16) { const [px, py] = pts[3]; put('forest', 2, px + (out[0] / len) * 5, py + (out[1] / len) * 5, 0.42); } // a lone oak at the wood's edge
      }
      // the hexes of one wood, one range or one line of hills grow together across the side between them
      if (land === there && s >= 1 && s <= 3 && clear(x, y) && clear(nx, ny)) {
        const [ax, ay] = hexCenter({ x: nx, y: ny }), mx = (cx + ax) / 2 + 5 * (m(60) - 0.5), my = (cy + ay) / 2 + 4 * (m(61) - 0.5);
        if (land === 'forest' && m(62) < 0.85) put('forest', m(63) < 0.55 ? 0 : 1, mx, my, 0.72);
        else if (land === 'mountain' && (s > 1 || m(62) < 0.7)) put('mountain', m(63) < 0.6 ? 0 : 1, mx, my + 1, s > 1 ? 0.92 : 0.78);
        else if (land === 'sand') put('sand', m(63) < 0.5 ? 0 : 2, mx, my, 0.8);
        else if (land === 'hills' && m(62) < 0.5) put('hills', m(63) < 0.5 ? 0 : 2, mx, my, 0.62);
      }
    }
    // The heart of a range stands highest, so a wall of mountains has a skyline.
    const heart = land === 'mountain' && [0, 1, 2, 3, 4, 5].every((s) => (l.land(...across(x, y, s)) ?? land) === land), by = !heart ? 1 : mix(seed, x, y, 72) < 0.45 ? 1.45 : 1.15;
    const loose = land === 'grass' ? 13 : land === 'water' ? 9 : 3; // rocks and flowers don't stand in rows
    if (clear(x, y)) put(land, tileLook(land, seed, i), cx + loose * (mix(seed, x, y, 70) - 0.5), cy + loose * 0.8 * (mix(seed, x, y, 71) - 0.5), by);
  }
  g.fillStyle = SEA; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.save(); g.setTransform(k, 0, 0, k, -region.x * k, -region.y * k); g.lineJoin = g.lineCap = 'round';
  const stroke = (p: Path2D, c: string, w: number, a = 1) => { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(p); g.globalAlpha = 1; };
  /** Fill everything of one land at once: the sides around it, joined end to end (three hexes meet at a corner, so only one side of a land can leave it). No line inside a land to show. */
  const lay = (t: Terrain | 'deep', c: string) => {
    const left = walls.get(t), p = new Path2D(); if (!left) return;
    for (const [from, first] of left) { let at: { pts: P[]; to: number } | undefined = first; p.moveTo(...first.pts[0]); left.delete(from); while (at) { for (let n = 1; n < at.pts.length; n++) p.lineTo(...at.pts[n]); const to: number = at.to; at = left.get(to); left.delete(to); } p.closePath(); }
    g.fillStyle = c; g.fill(p);
  };
  for (const t of LANDS) {
    const s = spill.get(t);
    if (s) { stroke(s, color[t], 15, 0.2); stroke(s, color[t], 9, 0.32); stroke(s, color[t], 4.5, 0.55); g.fillStyle = color[t]; g.globalAlpha = 0.85; g.fill(tufts.get(t)!); g.globalAlpha = 1; }
    lay(t, color[t]);
  }
  stroke(coast, BEACH, 13, 0.4); stroke(coast, BEACH, 9);
  if (walls.has('water')) {
    lay('water', color.water);
    stroke(deepEdge, DEEP, 22, 0.2); stroke(deepEdge, DEEP, 13, 0.3); stroke(deepEdge, DEEP, 6, 0.4); lay('deep', DEEP);
    stroke(shallow, SHALLOW, 15, 0.22); stroke(shallow, SHALLOW, 9, 0.34); stroke(foam, '#fff', 1.7, 0.75);
    g.setLineDash([6, 5, 2, 7]); stroke(foam2, '#fff', 1.1, 0.42); g.setLineDash([]);
  }
  const tone = g.createPattern(mottle(), 'repeat');
  if (tone) { tone.setTransform(new DOMMatrix([3.2, 0, 0, 3.2, 0, 0])); g.fillStyle = tone; g.fillRect(region.x, region.y, region.w, region.h); }
  g.restore();
  for (const p of stand.sort((a, b) => Number(a.tall) - Number(b.tall) || a.y - b.y)) g.drawImage(p.pic, Math.round((p.x - region.x) * k - p.pic.width / 2), Math.round((p.y - region.y) * k - p.pic.height / 2));
  g.save(); g.setTransform(k, 0, 0, k, -region.x * k, -region.y * k); g.lineJoin = g.lineCap = 'round';
  stroke(mist, FOG, 20, 0.22); stroke(mist, FOG, 13, 0.3); stroke(mist, FOG, 7, 0.45); // the fog creeps in over the last hexes anyone has seen
  g.restore();
}
