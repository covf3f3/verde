/**
 * Verde · the charge, on the track itself (M5a) [Sean 12/31, 12:24 PM: "Make sure that when something is charging up, there’s a visual indicator on the
 * tempo slider, think like the charging long notes in Guitar Hero with a lightning or flame effect"].
 *
 * - The pause before an answer is a bar between two notes, and it slides in with them, so a student can see the wait coming and how long it is.
 * - When the pause begins, the bar catches fire from the ring: flames along it and lightning running through it, pulled in toward the unit. It burns down
 *   as the answer comes closer, and once the answer waits in the ring, the ring itself burns, and goes on growing for as long as the student thinks.
 * - A power fact's fire is bigger and in its unit's own colors, like the charge on the field above (ultimate.ts).
 * - **It never flickers:** the flames lick and the lightning bends, both at one steady brightness. With less motion it's one still picture.
 *
 * Drawing only, on one small canvas behind the notes. beatview.ts says where things are.
 */
import { h } from './dom';

/** One pause: from the ring (or the note before it) to its answer. `heat`: 0 for one still on its way, up to 1 when the pause is over, and a little more for somebody still thinking. `fade`: 1, down to 0 as it goes out. `hoop`: what's on fire at the end of it, if it isn't the ring (with less motion the ring is hidden, so it's the answer's own note). */
export interface Span { from: number; to: number; heat: number; big: boolean; fade: number; hoop?: number; hue?: readonly [light: string, deep: string] }
export interface LongNote { el: HTMLCanvasElement; draw(t: number, spans: Span[]): void }

const OVER = 26; // how far the flames may reach above the lane
/** `ends`: how far in from each side of the lane the bars stop, where its frame begins. */
export function longNote(w: number, tall: number, mid: number, ends: number, light0: string, deep0: string): LongNote {
  let light = light0, deep = deep0; // each pause can have colors of its own: the student's and the other side's can share a line (M5b)
  const el = h('canvas', { class: 'blong', width: w, height: tall + OVER, 'aria-hidden': 'true', style: `width:${w}px;height:${tall + OVER}px;top:${-OVER}px` }) as HTMLCanvasElement, c = el.getContext('2d')!, y = mid + OVER;
  const dot = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  /** A number between -1 and 1 for this place that wanders smoothly from one to the next. */
  const bend = (k: number, t: number, p: number) => { const u = t / 105 + p * 0.41, n = Math.floor(u), f = u - n, e = f * f * (3 - 2 * f); return dot(k * 7.3 + n * 3.1 + p * 17) * (1 - e) + dot(k * 7.3 + (n + 1) * 3.1 + p * 17) * e; };
  let sparks: { x: number; y: number; vx: number; vy: number; born: number; r: number }[] = [], was = 0, owed = 0;

  /** The bar before it's lit: a rail with a bright core. */
  function rail(a: number, b: number, big: boolean, alpha: number): void {
    if (b - a < 6) return;
    const half = big ? 10 : 7; c.globalCompositeOperation = 'source-over';
    c.globalAlpha = alpha * 0.8; c.fillStyle = '#1a0d2e'; c.beginPath(); c.roundRect(a, y - half - 3, b - a, half * 2 + 6, half + 3); c.fill();
    c.globalAlpha = alpha * 0.6; c.fillStyle = deep; c.beginPath(); c.roundRect(a, y - half, b - a, half * 2, half); c.fill();
    c.globalAlpha = alpha * 0.9; c.fillStyle = light; c.beginPath(); c.roundRect(a, y - half * 0.32, b - a, half * 0.64, half * 0.32); c.fill();
  }
  /** Flames along the bar: tongues that lean back toward the answer and run in toward the unit, taller at the ring. */
  function flames(a: number, b: number, size: number, t: number, p: number): void {
    const STEP = 15, n = Math.max(1, Math.ceil((b - a) / STEP)), from = Math.floor(-t / 5.2 / STEP), slide = (((-t / 5.2) % STEP) + STEP) % STEP; // each tongue keeps its own shape as it runs along
    const half = (x: number) => (3.5 + size * 0.24) * Math.min(1, (b - x) / 40 + 0.1);
    for (const up of [1, -0.6]) {
      c.beginPath(); c.moveTo(a, y);
      for (let k = -1; k <= n; k++) {
        const x0 = a + k * STEP + slide, x1 = x0 + STEP, id = k - from, tall2 = size * (0.5 + 0.5 * dot(id + p)) * (0.78 + 0.22 * Math.sin(t / 90 + id * 2.1 + p)) * (1 + 0.45 * Math.exp(-(x0 - a) / 60)) * Math.min(1, (b - x0) / 60 + 0.1);
        const l = Math.max(a, Math.min(b, x0)), r = Math.max(a, Math.min(b, x1)); if (r <= l) continue;
        c.lineTo(l, y - up * half(l)); const tx = Math.min(b, l + STEP * 1.25), ty = y - up * (half(l) + Math.max(0, tall2));
        c.quadraticCurveTo(l + STEP * 0.2, y - up * (half(l) + tall2 * 0.62), tx, ty); c.quadraticCurveTo(l + STEP * 0.95, y - up * (half(r) + tall2 * 0.35), r, y - up * half(r));
      }
      c.lineTo(b, y); c.closePath(); c.fill();
    }
  }
  /** Lightning running through it, with a dark edge, so it shows on the flames as well as off them. */
  function bolt(a: number, b: number, wide: number, t: number, p: number, alpha: number): void {
    const n = Math.max(2, Math.round((b - a) / 19)), pts = Array.from({ length: n + 1 }, (_, k): [number, number] => [a + ((b - a) * k) / n, y + bend(k, t, p) * wide * Math.min(1, Math.min(k, n - k) / 1.4)]);
    c.lineJoin = 'round';
    for (const [lw, col, al] of [[6.5, '#2a0d3a', 0.55], [4, light, 0.95], [1.8, '#ffffff', 1]] as const) { c.globalAlpha = al * alpha; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); pts.forEach(([x, yy], k) => (k ? c.lineTo(x, yy) : c.moveTo(x, yy))); c.stroke(); }
  }
  /** The ring on fire. */
  function hoop(x: number, heat: number, big: boolean, t: number, alpha: number): void {
    const N = 15, R = 42, up = (big ? 32 : 21) * heat;
    const q = c.createRadialGradient(x, y, 12, x, y, R + 34 + up); q.addColorStop(0, light); q.addColorStop(0.5, deep); q.addColorStop(1, '#0000'); c.globalAlpha = 0.5 * alpha * Math.min(1, 0.35 + heat); c.fillStyle = q; c.beginPath(); c.arc(x, y, R + 34 + up, 0, 7); c.fill();
    for (const [size, col, al] of [[1.12, deep, 0.75], [0.8, light, 0.8], [0.45, '#fff6d8', 0.75]] as const) {
      c.globalAlpha = al * alpha; c.fillStyle = col; c.beginPath();
      for (let k = 0; k < N; k++) {
        const at = (k / N) * Math.PI * 2, mid2 = at + Math.PI / N, next = at + (Math.PI * 2) / N, lick = (0.8 + 0.42 * dot(k + 3)) * (0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t / (66 + (k % 4) * 13) + k * 2.4))), rise = Math.max(0, -Math.sin(mid2)), len = (7 + up * (0.55 + 0.85 * rise)) * lick * size;
        const tip: [number, number] = [x + Math.cos(mid2) * (R + len), y + Math.sin(mid2) * (R + len) - up * 0.35 * size];
        if (!k) c.moveTo(x + Math.cos(at) * R, y + Math.sin(at) * R);
        c.quadraticCurveTo(x + Math.cos(at + 0.08) * (R + len * 0.45), y + Math.sin(at + 0.08) * (R + len * 0.45), ...tip); c.quadraticCurveTo(x + Math.cos(next - 0.08) * (R + len * 0.45), y + Math.sin(next - 0.08) * (R + len * 0.45), x + Math.cos(next) * R, y + Math.sin(next) * R);
      }
      c.arc(x, y, R - 7, 0, Math.PI * 2, true); c.fill('evenodd');
    }
  }
  return {
    el,
    draw(t, spans) {
      const dt = Math.min(60, t - was); was = t; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, tall + OVER);
      c.save(); c.beginPath(); c.rect(ends, 0, w - ends * 2, tall + OVER); c.clip();
      for (const s of spans) {
        if (s.from > w - ends || s.fade <= 0) continue;
        [light, deep] = s.hue ?? [light0, deep0];
        if (!s.heat) { rail(s.from, s.to, s.big, s.fade); continue; }
        const size = (s.big ? 38 : 25) * (0.4 + 0.7 * s.heat), a = s.from + (s.hoop === undefined ? 36 : 0); // it starts at the ring's edge, so what's in the ring stays easy to read
        if (s.to - a > 10) {
          const q = c.createLinearGradient(0, y - 40, 0, y + 40); q.addColorStop(0, '#0000'); q.addColorStop(0.5, deep); q.addColorStop(1, '#0000'); c.globalAlpha = 0.45 * s.fade * Math.min(1, s.heat + 0.2); c.fillStyle = q; c.fillRect(a, y - 40, s.to - a, 80);
          for (const [k, col, al] of [[1, deep, 0.95], [0.62, light, 0.95], [0.26, '#fff6d8', 0.95]] as const) { c.globalAlpha = al * s.fade; c.fillStyle = col; flames(a, s.to, size * k, t, 1); }
          for (let k = 0; k < (s.big ? 3 : 2); k++) bolt(a, s.to, (s.big ? 36 : 25) * (0.65 + 0.35 * Math.min(1, s.heat)), t, k * 3 + 1, s.fade);
        }
        hoop(s.hoop ?? s.from, s.heat, s.big, t, s.fade);
        owed += (dt / 1000) * (s.big ? 34 : 16) * s.heat * s.fade;
        for (; owed >= 1 && sparks.length < 40; owed--) { const k = sparks.length + Math.floor(t); sparks.push({ x: s.from + dot(k) * 34, y: y + dot(k + 5) * 20, vx: dot(k + 9) * 38, vy: -60 - 55 * (dot(k + 3) + 1), born: t, r: 1.6 + (dot(k + 7) + 1) * 1.2 }); }
        owed = Math.min(owed, 1);
      }
      c.restore(); c.globalCompositeOperation = 'lighter'; sparks = sparks.filter((q) => t - q.born < 560); c.fillStyle = light;
      for (const q of sparks) { const u = (t - q.born) / 1000; c.globalAlpha = 1 - u / 0.56; c.beginPath(); c.arc(q.x + q.vx * u, q.y + q.vy * u, q.r, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    },
  };
}
