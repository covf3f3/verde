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
