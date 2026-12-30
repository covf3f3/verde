/**
 * Verde · sparkles for the title screen and making a ruler [Sean 12/19: "animated green sparkles
 * coming off the Verde title... have the on-screen cursor have little sparkles while you're
 * selecting and during the character creation process. Do not add this extra visual effect
 * during normal gameplay"].
 *
 * One canvas over the screen (pointer-events: none, so it never blocks a tap), drawn from the
 * painted sparkle sheet (art/title/sparkles.png, tools/art/process_scenes.py: the art's own
 * pixels, so they're drawn with nearest-neighbor scaling and stay crisp). Particles rise from the
 * VERDE lettering, brighten, then fade; the cursor leaves a few small ones, and a tap or a
 * keyboard focus gives a little burst. Everything runs on clock time (the Chromebook caps at
 * 30 fps). The layer lives inside its screen, so it ends when the screen changes: gameplay
 * screens never get one. Less motion: no particles at all.
 *
 * An exception, since M3t [Sean 12/27: the keepsake statues should "have a little particle sparkly effect like we did with
 * the title screen cursor"]: each statue in town twinkles now and then, and the cursor near one leaves the title's sparkles, with
 * a burst for a tap. These are the same painted sprites, moved by CSS on clock time, so a town keeps no drawing loop running.
 *
 * The other is the potion room (M4e) [Sean 12/30: "Some particle effects with the potion ingredients"], which has its own (brewfx.ts).
 */
import { art } from './art';
import { lessMotion } from './mapview';

type Rect = [number, number, number, number];
interface Spark { x: number; y: number; vx: number; vy: number; born: number; life: number; r: Rect; s: number }

/** Where the VERDE lettering is on the title painting (stage pixels): sparkles rise from here. */
const TITLE_BAND = { x0: 318, x1: 712, y0: 34, y1: 118 };
const TITLE_SPRITES = ['tiny-twinkle', 'small-mote', 'medium-star', 'medium-mote', 'gold-mint-glint', 'glitter-cluster', 'sprout', 'leaf-left', 'leaf-right', 'rising-trail'];
const ACCENTS = ['large-star', 'eight-point-burst', 'asymmetric-burst', 'pixie-spiral'];
const CURSOR_SPRITES = ['tiny-twinkle', 'small-mote', 'medium-star', 'gold-mint-glint'];
const MAX = 40;

let sheet: HTMLImageElement | null = null;

export function sparkleLayer(host: HTMLElement, opts: { title?: boolean } = {}): void {
  const t = art().title;
  if (!t || lessMotion()) return;
  if (!sheet) { sheet = new Image(); sheet.src = t.sparkles; }
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 576;
  canvas.className = 'sparkfx';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const g = canvas.getContext('2d');
  if (!g) return;
  const sparks: Spark[] = [];
  const rect = (name: string): Rect => t.rects[name];
  const add = (x: number, y: number, names: string[], o: Partial<Spark> = {}) => {
    if (sparks.length >= MAX) return;
    const r = rect(names[Math.floor(Math.random() * names.length)]);
    if (!r) return;
    sparks.push({ x, y, vx: (Math.random() - 0.5) * 16, vy: -14 - Math.random() * 14, born: performance.now(), life: 1400 + Math.random() * 1000, r, s: r[2] > 24 ? 0.5 : 1, ...o });
  };
  // The stage is scaled to fit the window: turn a pointer's place into stage pixels.
  const toStage = (cx: number, cy: number) => {
    const b = canvas.getBoundingClientRect(), k = b.width / 1024 || 1;
    return { x: (cx - b.left) / k, y: (cy - b.top) / k };
  };
  let lastTrail = 0;
  host.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - lastTrail < 70) return;
    lastTrail = now;
    const p = toStage(e.clientX, e.clientY);
    add(p.x + 6, p.y + 8, CURSOR_SPRITES, { vy: 10 + Math.random() * 10, life: 600 + Math.random() * 300, s: 0.5 });
  });
  host.addEventListener('pointerdown', (e) => {
    const p = toStage(e.clientX, e.clientY);
    for (let k = 0; k < 6; k++) add(p.x, p.y, CURSOR_SPRITES, { vx: Math.cos(k) * 40, vy: Math.sin(k) * 40 - 10, life: 700, s: 0.5 });
  });
  host.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (!el?.matches?.(':focus-visible')) return; // keyboard focus only; taps already burst
    const b = el.getBoundingClientRect(), p = toStage(b.left + b.width / 2, b.top);
    for (let k = 0; k < 4; k++) add(p.x + (k - 1.5) * 14, p.y, CURSOR_SPRITES, { vy: -20, life: 700, s: 0.5 });
  });
  let nextTitle = performance.now();
  const frame = (now: number) => {
    if (!canvas.isConnected) return; // the screen changed: the layer ends with it
    if (opts.title && now >= nextTitle) {
      const accent = Math.random() < 0.12;
      add(TITLE_BAND.x0 + Math.random() * (TITLE_BAND.x1 - TITLE_BAND.x0), TITLE_BAND.y0 + Math.random() * (TITLE_BAND.y1 - TITLE_BAND.y0), accent ? ACCENTS : TITLE_SPRITES, accent ? { s: 0.5, life: 1100 } : {});
      nextTitle = now + 260 + Math.random() * 260;
    }
    g.clearRect(0, 0, 1024, 576);
    g.imageSmoothingEnabled = false;
    for (let k = sparks.length - 1; k >= 0; k--) {
      const p = sparks[k], age = (now - p.born) / p.life;
      if (age >= 1) { sparks.splice(k, 1); continue; }
      const dt = (now - p.born) / 1000;
      // in quickly, a moment of full brightness, then a slow fade
      const alpha = age < 0.15 ? age / 0.15 : age < 0.35 ? 1 : 1 - (age - 0.35) / 0.65;
      const s = p.s * (age > 0.15 && age < 0.3 ? 1.25 : 1);
      const [sx, sy, sw, sh] = p.r, w = Math.round(sw * s), hgt = Math.round(sh * s);
      g.globalAlpha = Math.max(0, alpha);
      if (sheet?.complete) g.drawImage(sheet, sx, sy, sw, sh, Math.round(p.x + p.vx * dt - w / 2), Math.round(p.y + p.vy * dt - hgt / 2), w, hgt);
    }
    g.globalAlpha = 1;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* ---------------------------------------------------------------- the keepsake statues (M3t) */

const GLINTS = ['tiny-twinkle', 'gold-mint-glint', 'small-mote', 'medium-star'];
/** One sparkle at (x, y) inside `host`: it rises, brightens and fades (style.css, .glint). Null with less motion, or no sprites. */
function glint(host: HTMLElement, x: number, y: number, o: { dx: number; dy: number; life: number; late?: number; again?: number; size?: number }): HTMLElement | null {
  const t = art().title;
  if (!t || lessMotion()) return null;
  const r = t.rects[GLINTS[Math.floor(Math.random() * GLINTS.length)]];
  if (!r) return null;
  const el = document.createElement('i'), k = (o.size ?? 0.5) * (r[2] > 24 ? 0.6 : 1); // the bigger stars would hide a small statue
  el.className = o.again ? 'glint again' : 'glint';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `left:${Math.round(x - r[2] / 2)}px;top:${Math.round(y - r[3] / 2)}px;width:${r[2]}px;height:${r[3]}px;background:url("${t.sparkles}") -${r[0]}px -${r[1]}px no-repeat;--k:${k};--dx:${Math.round(o.dx)}px;--dy:${Math.round(o.dy)}px;--life:${o.again ?? o.life}ms;--late:${Math.round(o.late ?? 0)}ms`;
  if (!o.again) el.addEventListener('animationend', () => el.remove());
  host.append(el);
  return el;
}
/** A few sparkles that keep coming and going over a picture `w` by `h` in the middle of `host` (the keepsake as it's collected). */
export function glints(host: HTMLElement, n: number, { w, h }: { w: number; h: number }): void {
  const box = document.createElement('span');
  box.className = 'glintbox';
  box.style.cssText = `width:${w}px;height:${h}px;margin-left:${-w / 2}px`;
  for (let k = 0; k < n; k++) glint(box, w * (0.12 + 0.76 * Math.random()), h * (0.1 + 0.6 * Math.random()), { dx: (Math.random() - 0.5) * 14, dy: -18, life: 0, again: 2600 + Math.random() * 1200, late: -4000 * Math.random(), size: 1 });
  host.append(box);
}
/** A burst of `n` sparkles from one spot (M3u: a statue lands, a trophy's cup). */
export function burst(host: HTMLElement, x: number, y: number, n = 10, reach = 44): void {
  for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n; glint(host, x, y, { dx: Math.cos(a) * reach, dy: Math.sin(a) * reach - 6, life: 900, size: reach > 100 ? 1.2 : 0.8 }); }
}
/**
 * The statues in town. `at`: where each one stands (its foot, in the town picture's own pixels). Each gets two sparkles of its own
 * that come round every few seconds, never all at once; a cursor within reach of one leaves more, and a tap there makes a burst.
 */
export function statueSparkles(host: HTMLElement, at: [number, number][]): void {
  if (!at.length || !art().title || lessMotion()) return;
  for (const [x, y] of at) for (let k = 0; k < 2; k++) glint(host, x + (k ? 9 : -9) + (Math.random() - 0.5) * 8, y - 18 - Math.random() * 20, { dx: (Math.random() - 0.5) * 8, dy: -13, life: 0, again: 4200 + Math.random() * 2600, late: -7000 * Math.random(), size: 0.75 });
  const near = (e: PointerEvent): [number, number] | null => {
    const b = host.getBoundingClientRect(), k = b.width / host.offsetWidth || 1, x = (e.clientX - b.left) / k, y = (e.clientY - b.top) / k;
    return at.some(([sx, sy]) => Math.abs(x - sx) < 26 && y > sy - 60 && y < sy + 12) ? [x, y] : null;
  };
  let last = 0;
  host.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - last < 70) return;
    last = now;
    const p = near(e);
    if (p) glint(host, p[0] + 6, p[1] + 8, { dx: (Math.random() - 0.5) * 12, dy: 10, life: 700 });
  });
  host.addEventListener('pointerdown', (e) => {
    const p = near(e);
    if (p) for (let k = 0; k < 6; k++) glint(host, p[0], p[1], { dx: Math.cos(k) * 26, dy: Math.sin(k) * 26 - 8, life: 700 });
  });
}
