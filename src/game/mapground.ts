/**
 * Verde · the world map's painted ground [Sean 12/21: his 18 hexes, three looks for each land]. The
 * map's SVG (scenes.ts islandSvg) keeps every hex a student can tap, the fog, the tokens and the
 * numbers; this canvas lies under it and holds the land. A canvas because a view with its margins is
 * several hundred pictures: they're drawn once, and dragging only slides the finished canvas.
 *
 * Each land is one flat color (hexes.json) with see-through pictures on top (tools/art/process_hexes.py),
 * so neighbors meet with no seam. Trees and peaks reach a little past their hex, drawn from the back
 * row to the front; water, sand, meadow and hills are cut to their hex. Pixel positions are drawing only.
 */
import { art } from './art';
import { h, stageScale } from './dom';
import { COLS, ROWS, type Terrain } from './island';
import { HEX_R, hexCenter, tileLook, type Box, type MapView } from './scenes';

/** Lands whose pictures stand up past their hex. */
const TALL = new Set<Terrain>(['forest', 'mountain']);
const SEA = '#2b6fae'; // beyond the edge of the map
const LINE: Record<'land' | 'water', string> = { land: 'rgba(52,84,34,.24)', water: 'rgba(24,74,128,.24)' };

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

function hexPath(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  g.beginPath();
  for (let k = 0; k < 6; k++) { const a = (Math.PI / 180) * (60 * k - 90); g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  g.closePath();
}

const board = (w: number, hh: number) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

/** The pictures at one size, kept between draws: every look shrunk by halves (so fine detail doesn't shimmer), the flat lands cut to their hex. */
let sized: { k: number; pics: Map<string, HTMLCanvasElement> } | null = null;
function sizedPic(key: string, land: Terrain, k: number): HTMLCanvasElement | null {
  if (sized?.k !== k) sized = { k, pics: new Map() };
  const had = sized.pics.get(key);
  if (had) return had;
  const img = pics?.get(key), meta = art().hexes;
  if (!img || !meta) return null;
  const size = Math.max(1, Math.round((meta.meta.size * HEX_R * k) / meta.meta.radius));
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
  if (!TALL.has(land)) { g.globalCompositeOperation = 'destination-in'; hexPath(g, size / 2, size / 2, HEX_R * k); g.fill(); }
  sized.pics.set(key, out);
  return out;
}

export interface GroundLayer {
  el: HTMLCanvasElement;
  /** Paint the explored land in `region` (map units), at `zoom` stage pixels to a map unit. */
  draw(region: Box, zoom: number): void;
  /** Slide the painted land so `view`'s corner is at the map box's corner. */
  shift(view: Box, zoom: number): void;
}

export function groundLayer(v: MapView): GroundLayer {
  const el = h('canvas', { class: 'ground', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const bare = clearings(v);
  let at: Box | null = null;
  return {
    el,
    draw(region, zoom) {
      at = region;
      const k = zoom * Math.min(2, Math.max(1, stageScale() * (window.devicePixelRatio || 1))); // canvas pixels to a map unit: one for each screen pixel
      el.width = Math.ceil(region.w * k); el.height = Math.ceil(region.h * k);
      el.style.width = `${(el.width / k) * zoom}px`; el.style.height = `${(el.height / k) * zoom}px`;
      const g = el.getContext('2d'), a = art().hexes;
      if (!g || !a) return;
      g.fillStyle = SEA;
      g.fillRect(0, 0, el.width, el.height);
      const y0 = Math.max(0, Math.floor((region.y - 3 * HEX_R) / (1.5 * HEX_R))), y1 = Math.min(ROWS - 1, Math.ceil((region.y + region.h + HEX_R) / (1.5 * HEX_R)));
      const hw = Math.sqrt(3) * HEX_R, x0 = Math.max(0, Math.floor((region.x - 2 * hw) / hw)), x1 = Math.min(COLS - 1, Math.ceil((region.x + region.w + hw) / hw));
      const cells: { i: number; land: Terrain; x: number; y: number }[] = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * COLS + x;
        if (!v.explored.has(i)) continue; // the SVG's fog covers it
        const [cx, cy] = hexCenter({ x, y });
        cells.push({ i, land: v.island.tiles[i], x: (cx - region.x) * k, y: (cy - region.y) * k });
      }
      for (const c of cells) { g.fillStyle = a.meta.ground[c.land]; hexPath(g, c.x, c.y, HEX_R * k + 0.6); g.fill(); }
      g.lineWidth = Math.max(1, 0.7 * k);
      for (const c of cells) { g.strokeStyle = LINE[c.land === 'water' ? 'water' : 'land']; hexPath(g, c.x, c.y, HEX_R * k); g.stroke(); }
      for (const tall of [false, true]) for (const c of cells) {
        if (TALL.has(c.land) !== tall || bare.has(c.i)) continue;
        const p = sizedPic(`${c.land}-${tileLook(c.land, v.island.seed, c.i) + 1}`, c.land, k);
        if (p) g.drawImage(p, Math.round(c.x - p.width / 2), Math.round(c.y - p.height / 2));
      }
    },
    shift(view, zoom) {
      if (at) el.style.transform = `translate(${((at.x - view.x) * zoom).toFixed(2)}px, ${((at.y - view.y) * zoom).toFixed(2)}px)`;
    },
  };
}
