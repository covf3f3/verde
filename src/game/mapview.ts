/**
 * Verde · the world map's camera [Sean 12/18: a 144 × 144 map, zoomed in for detail, with the ruler
 * walking hex to hex]. The map box shows part of the map; students drag it, use the arrow buttons
 * or keys, zoom in and out, or tap the overview map in the corner. Only the hexes near the view are
 * drawn (scenes.ts islandSvg), and dragging just moves the SVG's viewBox until it nears the edge of
 * what's drawn. Animations run on clock time (the Chromebook caps at 30 frames a second) and are
 * skipped for anyone who asks their computer for less motion. Pixel positions here are drawing only.
 * Sean's painted land lies on a canvas under the SVG (mapground.ts) and slides with it.
 */
import { h } from './dom';
import { COLS, ROWS, MOVE_COST, idx, type Hex, type Island } from './island';
import { icon } from './icons';
import { HEX_R, MAP_H, MAP_W, TERRAIN_COLOR, hexCenter, islandSvg, type Box, type MapView } from './scenes';
import { groundLayer, hexArtReady, loadHexArt, type GroundLayer } from './mapground';

/**
 * The map box on the stage, in pixels. Bigger since M3v [Sean 12/28: "the world map screen could be a bit larger by reducing the sidebar and
 * bottom bar"]: it was 760 × 418. With the side panel folded away, it takes the whole width.
 */
export const MAP_WIDE = 1008, MAP_BESIDE = 806;
export let VIEW_W = MAP_BESIDE;
export const VIEW_H = 450;
export const mapWidth = (folded: boolean): void => { VIEW_W = folded ? MAP_WIDE : MAP_BESIDE; };
/** Zoom levels: 1× is Milestone 1's hex size; 1.5× is where the map opens. */
export const ZOOMS = [1, 1.5, 2];
export const START_ZOOM = 1;

/** The camera: the map point at the middle of the box (map units), and the zoom level's index. */
export interface Cam { x: number; y: number; z: number }

export function viewOf(c: Cam): Box {
  const s = ZOOMS[c.z], w = VIEW_W / s, hh = VIEW_H / s;
  return { x: c.x - w / 2, y: c.y - hh / 2, w, h: hh };
}

/** Keep the view on the map (with a little sea past the edge). */
export function clampCam(c: Cam): Cam {
  const z = Math.max(0, Math.min(ZOOMS.length - 1, c.z)), v = viewOf({ ...c, z }), pad = HEX_R * 2;
  const x = Math.max(v.w / 2 - pad, Math.min(MAP_W + pad - v.w / 2, c.x)), y = Math.max(v.h / 2 - pad, Math.min(MAP_H + pad - v.h / 2, c.y));
  return { x, y, z };
}

export const camOn = (hex: Hex, z = START_ZOOM): Cam => { const [x, y] = hexCenter(hex); return clampCam({ x, y, z }); };

/** Shift the camera only as far as needed to keep a point in the middle part of the view (`keep`: the share of each side left as a border). */
export function follow(c: Cam, [x, y]: [number, number], keep = 0.25): Cam {
  const v = viewOf(c), bx = v.w * keep, by = v.h * keep;
  const dx = x < v.x + bx ? x - (v.x + bx) : x > v.x + v.w - bx ? x - (v.x + v.w - bx) : 0;
  const dy = y < v.y + by ? y - (v.y + by) : y > v.y + v.h - by ? y - (v.y + v.h - by) : 0;
  return clampCam({ ...c, x: c.x + dx, y: c.y + dy });
}

/** What to draw around a view: a margin on every side, so a drag doesn't redraw at once. */
export function regionFor(v: Box, margin = 0.3): Box {
  return { x: v.x - v.w * margin, y: v.y - v.h * margin, w: v.w * (1 + 2 * margin), h: v.h * (1 + 2 * margin) };
}
const covers = (a: Box, b: Box) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
const union = (a: Box, b: Box): Box => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

/** Milliseconds for each step of a walk: a little longer through forest and hills. */
export function stepTimes(isl: Island, path: Hex[]): number[] {
  return path.slice(1).map((hex) => (MOVE_COST[isl.tiles[idx(hex)]] > 1 ? 360 : 240));
}

export const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface MapBox {
  el: HTMLElement;
  /** Move the camera; draws more of the map when needed. */
  move(c: Cam): void;
  /** Walk the walker along a path, hex to hex, with the camera following. Resolves when done (at once with less motion; a tap or key finishes it). */
  walk(path: Hex[], ms: number[]): Promise<void>;
}

export interface MapOpts {
  view: MapView; cam: Cam;
  onCam: (c: Cam) => void;
  onPick: (i: number, key: boolean) => void;
  find: { label: string; hex: Hex | null }; // 🎯: back to the walker (or the first town)
  fold?: { folded: boolean; turn: () => void }; // the side panel, folded away or not (M3v)
  gear?: { open: () => void; again: boolean }; // 🎒: the ruler's gear, once there is some (M3o); `again`: the army has changed since the student last compared
}

/** Only one map box is on the stage at a time; the arrow keys go to it. */
let active: { el: HTMLElement; key: (e: KeyboardEvent) => void } | null = null;
let keysBound = false;
function bindKeys(): void {
  if (keysBound || typeof document === 'undefined') return;
  keysBound = true;
  document.addEventListener('keydown', (e) => {
    if (!active || !active.el.isConnected) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (document.querySelector('.soundpop, .cardwrap2')) return; // a card or panel is open
    active.key(e);
  });
}

export function mapBox(o: MapOpts): MapBox {
  let cam = clampCam(o.cam), region = regionFor(viewOf(cam)), walking: (() => void) | null = null;
  const hexes = h('div', { class: 'maphexes' }), area = h('div', { class: 'maparea' }, hexes);
  // The painted land: drawn once for the view and a margin, at this zoom, then slid along with the camera.
  let ground: GroundLayer | null = null, painted: { region: Box; z: number } | null = null;
  function layGround(v: Box, need: Box = v): void {
    if (!ground) return;
    if (!painted || painted.z !== cam.z || !covers(painted.region, need)) {
      painted = { region: regionFor(need, need === v ? 0.3 : 0.1), z: cam.z };
      ground.draw(painted.region, ZOOMS[cam.z], need);
    }
    ground.shift(v, ZOOMS[cam.z]);
  }
  function useGround(): void { ground = groundLayer(o.view); area.prepend(ground.el); }
  if (hexArtReady()) useGround();
  else void loadHexArt().then((ok) => { if (ok && !ground && el.isConnected) { useGround(); layGround(viewOf(cam)); draw(); } }); // still decoding: the coded map until then
  const mini = h('canvas', { class: 'minimap', width: 256, height: 220, role: 'button', tabindex: '0', 'aria-label': 'Overview map: tap a place to look there' }) as HTMLCanvasElement;
  const btn = (cls: string, label: string, text: string | Node, fn: () => void) =>
    h('button', { class: `mapbtn ${cls}`, type: 'button', 'aria-label': label, on: { click: (e: Event) => { e.stopPropagation(); fn(); } } }, text);
  const step = (dx: number, dy: number) => { const v = viewOf(cam); move({ ...cam, x: cam.x + dx * v.w * 0.35, y: cam.y + dy * v.h * 0.35 }); };
  const zoom = (dz: number) => move({ ...cam, z: cam.z + dz });
  const el = h('div', { class: 'mapbox', style: `width:${VIEW_W}px;height:${VIEW_H}px` }, area, mini,
    // Looking around is all in one corner, on a solid panel, so no arrow lies half over a hex's number [Sean 12/28: "Watch out for overlap"].
    h('div', { class: 'mappad' },
      btn('pan up', 'Look north', '▲', () => step(0, -1)), btn('pan left', 'Look west', '◀', () => step(-1, 0)),
      o.find.hex ? btn('find', `Show ${o.find.label}`, icon('find', '🎯'), () => move(camOn(o.find.hex!, cam.z))) : null,
      btn('pan right', 'Look east', '▶', () => step(1, 0)), btn('pan down', 'Look south', '▼', () => step(0, 1))),
    h('div', { class: 'mapzoom' },
      o.fold ? btn('fold', o.fold.folded ? 'Show the panel' : 'Fold the panel away, for a bigger map', o.fold.folded ? '◧' : '◨', o.fold.turn) : null,
      btn('zin', 'Zoom in', '＋', () => zoom(1)), btn('zout', 'Zoom out', '－', () => zoom(-1)),
      o.gear ? btn('gear', o.gear.again ? 'The ruler’s gear. Your army has changed since you last looked' : 'The ruler’s gear', '🎒', o.gear.open) : null));

  function draw(): void {
    hexes.innerHTML = islandSvg(o.view, viewOf(cam), [VIEW_W, VIEW_H], region, !!ground);
    drawMini();
  }
  function move(c: Cam): void {
    cam = clampCam(c);
    const v = viewOf(cam);
    layGround(v);
    if (!covers(region, v)) { region = regionFor(v); draw(); }
    else { area.querySelector('svg')?.setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`); drawMini(); }
    el.querySelector<HTMLButtonElement>('.zin')!.disabled = cam.z >= ZOOMS.length - 1;
    el.querySelector<HTMLButtonElement>('.zout')!.disabled = cam.z <= 0;
    o.onCam(cam);
  }

  // The overview map: every explored hex in its terrain's color, the towns, the walker, and the view.
  let base: HTMLCanvasElement | null = null;
  function drawMini(): void {
    const g = mini.getContext?.('2d');
    if (!g) return;
    if (!base) {
      base = document.createElement('canvas');
      base.width = 2 * COLS + 1; base.height = ROWS;
      const bg = base.getContext('2d');
      if (!bg) return;
      const img = bg.createImageData(base.width, base.height), fog = [42, 35, 80];
      const rgb = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
      const colors = Object.fromEntries(Object.entries(TERRAIN_COLOR).map(([t, c]) => [t, rgb(c)]));
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x, c = o.view.explored.has(i) ? colors[o.view.island.tiles[i]] : fog;
        for (const px of [2 * x + (y & 1), 2 * x + (y & 1) + 1]) { const k = 4 * (y * base.width + px); img.data.set([c[0], c[1], c[2], 255], k); }
      }
      bg.putImageData(img, 0, 0);
    }
    g.imageSmoothingEnabled = false;
    g.drawImage(base, 0, 0, mini.width, mini.height);
    const sx = mini.width / MAP_W, sy = mini.height / MAP_H;
    const dot = (hex: Hex, r: number, fill: string) => { const [x, y] = hexCenter(hex); g.beginPath(); g.arc(x * sx, y * sy, r, 0, 2 * Math.PI); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = '#2a1d05'; g.stroke(); };
    for (const t of o.view.towns) dot(t, 6, '#fff6c8');
    for (const t of o.view.neighbors ?? []) if (o.view.explored.has(t.y * COLS + t.x)) dot(t, 6, '#c98ad9');
    for (const m of o.view.monsters) if (m.relic && !m.done && o.view.explored.has(m.y * COLS + m.x)) dot(m, 4, '#7ef0ff'); // artifacts still being guarded (M3o)
    const w = o.view.hero ?? o.view.seedling;
    if (w) dot(w, 5, o.view.hero ? '#ffd57a' : '#7fd36b');
    const v = viewOf(cam);
    g.lineWidth = 3; g.strokeStyle = '#fff';
    g.strokeRect(v.x * sx, v.y * sy, v.w * sx, v.h * sy);
  }
  const miniJump = (e: MouseEvent) => {
    const r = mini.getBoundingClientRect();
    move({ ...cam, x: ((e.clientX - r.left) / r.width) * MAP_W, y: ((e.clientY - r.top) / r.height) * MAP_H });
  };
  mini.addEventListener('click', (e) => { e.stopPropagation(); miniJump(e as MouseEvent); });
  mini.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' && o.find.hex) { e.preventDefault(); move(camOn(o.find.hex, cam.z)); } });

  // Dragging: a press that moves more than a few pixels drags the map instead of tapping a hex.
  let press: { x: number; y: number; cam: Cam; id: number } | null = null, dragged = false, swallow = false;
  const scale = () => { const r = el.getBoundingClientRect(); return (r.width / VIEW_W) * ZOOMS[cam.z]; }; // screen pixels per map unit
  area.addEventListener('pointerdown', (e) => {
    if (walking) { walking(); swallow = true; return; } // a tap finishes the walk, and picks nothing
    press = { x: e.clientX, y: e.clientY, cam, id: e.pointerId }; dragged = false;
  });
  area.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (!dragged && Math.hypot(dx, dy) < 8) return;
    if (!dragged) { dragged = true; area.setPointerCapture?.(e.pointerId); el.classList.add('dragging'); }
    const k = scale();
    move({ ...press.cam, x: press.cam.x - dx / k, y: press.cam.y - dy / k });
  });
  const release = () => { press = null; el.classList.remove('dragging'); };
  area.addEventListener('pointerup', release);
  area.addEventListener('pointercancel', release);
  area.addEventListener('click', (e) => {
    if (dragged || swallow) { dragged = false; swallow = false; e.stopPropagation(); return; }
    const g = (e.target as Element).closest('[data-i]');
    if (g && !walking) o.onPick(Number(g.getAttribute('data-i')), false);
  });
  area.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key;
    if (k !== 'Enter' && k !== ' ') return;
    const g = (e.target as Element).closest('[data-i]');
    if (g && !walking) { e.preventDefault(); o.onPick(Number(g.getAttribute('data-i')), true); }
  });
  // A hex reached with Tab comes into view. Not one tapped (12/19): a tap focuses its hex too, and
  // moving the map mid-tap put the press and the release on different hexes, so the tap was lost.
  area.addEventListener('focusin', (e) => {
    const g = (e.target as Element).closest('[data-i]');
    if (!g || press) return;
    const i = Number(g.getAttribute('data-i'));
    move(follow(cam, hexCenter({ x: i % COLS, y: Math.floor(i / COLS) }), 0.12));
  });
  // A touchpad's two-finger scroll moves the map; a pinch (the wheel with Ctrl) zooms.
  area.addEventListener('wheel', (e) => {
    const w = e as WheelEvent;
    w.preventDefault();
    if (w.ctrlKey) { if (Math.abs(w.deltaY) > 2) zoom(w.deltaY < 0 ? 1 : -1); return; }
    const k = scale();
    move({ ...cam, x: cam.x + w.deltaX / k, y: cam.y + w.deltaY / k });
  }, { passive: false });

  bindKeys();
  active = {
    el,
    key: (e) => {
      const d: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (d[e.key]) { e.preventDefault(); step(...d[e.key]); }
      else if (e.key === '+' || e.key === '=') zoom(1);
      else if (e.key === '-' || e.key === '_') zoom(-1);
    },
  };

  draw();
  move(cam);

  async function walk(path: Hex[], ms: number[]): Promise<void> {
    if (path.length < 2) return;
    // Draw enough of the map for the whole walk first, then just move the viewBox.
    let c = cam, need = viewOf(cam);
    for (const hex of path) { c = follow(c, hexCenter(hex)); need = union(need, viewOf(c)); }
    if (!covers(region, need)) { region = regionFor(need, 0.1); draw(); }
    layGround(viewOf(cam), need);
    const svg = area.querySelector('svg')!, tok = svg.querySelector<SVGGElement>('.walker');
    if (!tok || lessMotion()) return;
    svg.classList.add('moving');
    const lift = Number(tok.getAttribute('data-lift') ?? 0), pts = path.map(hexCenter);
    const total = ms.reduce((a, b) => a + b, 0), t0 = performance.now();
    await new Promise<void>((done) => {
      const finish = () => { walking = null; done(); };
      walking = finish;
      const frame = (now: number) => {
        if (!walking) return;
        let t = now - t0;
        if (t >= total || !el.isConnected) { finish(); return; }
        let k = 0;
        while (t > ms[k]) { t -= ms[k]; k++; }
        const f = t / ms[k], [ax, ay] = pts[k], [bx, by] = pts[k + 1];
        const x = ax + (bx - ax) * f, y = ay + (by - ay) * f - lift - Math.sin(Math.PI * f) * 5; // a little hop each step
        tok.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        move(follow(cam, [x, y]));
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  return { el, move, walk };
}
