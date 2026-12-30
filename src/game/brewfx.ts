/**
 * Verde · the potion room's particles (M4e) [Sean 12/30, 2:12 PM: "Some particle effects with the potion ingredients would also be appreciated"].
 *
 * Every ingredient sheds its own: moonwater drips and leaves little moons, starlight drifts up as stars, petals flutter down, sand glitters.
 * They trail behind an ingredient as it hops to the shelf, come off it now and then while it waits, and pour into the pot with it. (Sean's 12/19
 * rule keeps the title's sparkles out of play; this room is where he asked for some.)
 *
 * One canvas over the scene that never takes a tap, drawn with plain shapes and no blurs. Everything moves by the clock, the count has a limit, and
 * the loop stops when nothing's moving. Less motion: none at all.
 */
import { lessMotion } from './mapview';
import type { JarId } from './brew';

type Shape = 'drop' | 'star' | 'petal' | 'mote' | 'dust' | 'moon' | 'puff' | 'leaf';
interface Kind { shapes: Shape[]; colors: string[]; g: number; size: [number, number]; life: [number, number]; sway?: number } // g: how fast it falls (below 0, it rises)
const JAR: Record<JarId, Kind> = {
  moonwater: { shapes: ['drop', 'drop', 'moon'], colors: ['#bfe4ff', '#8cc8ff', '#ffffff'], g: 110, size: [4, 9], life: [500, 1000] },
  starlight: { shapes: ['star'], colors: ['#ffe27a', '#fff6cf', '#ffc93c'], g: -26, size: [6, 12], life: [700, 1500], sway: 10 },
  dew: { shapes: ['drop'], colors: ['#a9f0a0', '#e6ffdf', '#62d46a'], g: 150, size: [4, 9], life: [450, 900] },
  honey: { shapes: ['drop'], colors: ['#ffb733', '#ffd98a', '#e08a12'], g: 80, size: [6, 10], life: [700, 1300] },
  juice: { shapes: ['drop'], colors: ['#ff4d6d', '#ff97a8', '#c21f3e'], g: 150, size: [4, 9], life: [450, 900] },
  firefly: { shapes: ['mote'], colors: ['#eaff6a', '#c9ff4a', '#fbffc4'], g: -8, size: [4, 9], life: [1100, 2200], sway: 26 },
  rain: { shapes: ['drop'], colors: ['#8fc1f0', '#c4e0fa', '#5b94cf'], g: 190, size: [4, 9], life: [400, 800] },
  petals: { shapes: ['petal'], colors: ['#ff9ec4', '#ffc7dc', '#f06fa4'], g: 34, size: [8, 14], life: [900, 1800], sway: 24 },
  powder: { shapes: ['dust', 'dust', 'star'], colors: ['#c79bff', '#9a5fe0', '#e7d3ff'], g: 24, size: [3, 8], life: [600, 1300], sway: 12 },
  sand: { shapes: ['dust', 'dust', 'star'], colors: ['#eceef6', '#b9bccb', '#ffffff'], g: 90, size: [3, 6], life: [450, 950] },
  vials: { shapes: ['star'], colors: ['#dff4ff', '#ffffff'], g: -6, size: [4, 9], life: [500, 1000] },
  cup: { shapes: ['star'], colors: ['#ffc79a', '#ffe6cf', '#ffffff'], g: -6, size: [4, 9], life: [500, 1000] },
};
const SMOKE: Kind = { shapes: ['puff'], colors: ['#b9aecb', '#cfc6dc', '#8f86a3'], g: -46, size: [9, 20], life: [500, 900], sway: 14 }, VIOLET: Kind = { shapes: ['mote', 'star'], colors: ['#d9a2ff', '#a65cf0', '#f3ddff'], g: 0, size: [4, 9], life: [500, 1000] };
const READY: Kind = { shapes: ['star', 'mote', 'leaf', 'star'], colors: ['#ffe27a', '#c8ff8a', '#7fe08a', '#fff6cf'], g: 120, size: [6, 14], life: [900, 1700], sway: 10 };
const spark = (color: string): Kind => ({ shapes: ['star', 'mote'], colors: [color, '#ffffff', color], g: 60, size: [4, 10], life: [400, 850] });

interface Bit { x: number; y: number; vx: number; vy: number; born: number; life: number; s: number; turn: number; spin: number; shape: Shape; color: string; g: number; sway: number }
export type FxKind = JarId | 'smoke' | 'violet' | 'ready' | `#${string}`;
export interface BrewFx {
  canvas: HTMLCanvasElement;
  burst(x: number, y: number, kind: FxKind, n: number, speed?: number): void; // out from one spot
  stream(from: [number, number], to: [number, number], kind: FxKind, ms: number, n: number, hop?: number): void; // along a way, over some time
  drip(key: string, x: number, y: number, w: number, kind: FxKind, each: number): void; // now and then, until `still`
  still(key?: string): void;
}
const MOST = 220, W = 1024, H = 516;
export function brewFx(): BrewFx | null {
  if (lessMotion()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H; canvas.className = 'brewfx';
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d');
  if (!g) return null;
  const bits: Bit[] = [], drips = new Map<string, { x: number; y: number; w: number; kind: FxKind; each: number; next: number }>(), jobs: { at: number; go: () => void }[] = [];
  const rnd = (a: number, b: number) => a + Math.random() * (b - a), one = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
  const kindOf = (k: FxKind): Kind => (k === 'smoke' ? SMOKE : k === 'violet' ? VIOLET : k === 'ready' ? READY : k[0] === '#' ? spark(k) : JAR[k as JarId]);
  const add = (x: number, y: number, k: FxKind, vx: number, vy: number) => { if (bits.length >= MOST) return; const d = kindOf(k); bits.push({ x, y, vx, vy, born: performance.now(), life: rnd(...d.life), s: rnd(...d.size), turn: rnd(0, 6.3), spin: rnd(-3, 3), shape: one(d.shapes), color: one(d.colors), g: d.g, sway: d.sway ?? 0 }); };
  function shape(b: Bit, fade: number): void {
    const s = b.s;
    g!.save(); g!.translate(b.x, b.y); g!.globalAlpha = fade; g!.fillStyle = b.color;
    if (b.shape === 'drop') { g!.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2); g!.beginPath(); g!.moveTo(0, -s * 1.25); g!.quadraticCurveTo(s * 0.8, 0, 0, s * 0.75); g!.quadraticCurveTo(-s * 0.8, 0, 0, -s * 1.25); g!.fill(); g!.fillStyle = '#ffffffcc'; g!.fillRect(-s * 0.18, -s * 0.15, s * 0.28, s * 0.28); }
    else if (b.shape === 'star') { g!.rotate(b.turn * 0.25); g!.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s * 0.26 : s, a = (k * Math.PI) / 4; g!.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g!.closePath(); g!.fill(); }
    else if (b.shape === 'petal' || b.shape === 'leaf') { g!.rotate(b.turn); g!.beginPath(); g!.ellipse(0, 0, s, s * (0.3 + 0.25 * Math.abs(Math.sin(b.turn))), 0, 0, 6.3); g!.fill(); }
    else if (b.shape === 'moon') { g!.rotate(b.turn * 0.2); g!.beginPath(); g!.arc(0, 0, s, 0.6, 5.1); g!.quadraticCurveTo(-s * 0.35, 0, Math.cos(0.6) * s, Math.sin(0.6) * s); g!.fill(); }
    else if (b.shape === 'mote') { g!.globalAlpha = fade * 0.35; g!.beginPath(); g!.arc(0, 0, s * 1.5, 0, 6.3); g!.fill(); g!.globalAlpha = fade; g!.beginPath(); g!.arc(0, 0, s * 0.6, 0, 6.3); g!.fill(); }
    else if (b.shape === 'puff') { g!.globalAlpha = fade * 0.6; g!.beginPath(); g!.arc(0, 0, s * (1.8 - fade * 0.8), 0, 6.3); g!.fill(); }
    else g!.fillRect(-s / 2, -s / 2, s, s);
    g!.restore();
  }
  let last = 0, on = false;
  function frame(now: number): void {
    if (!canvas.isConnected) { on = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].at <= now) { jobs[i].go(); jobs.splice(i, 1); }
    for (const d of drips.values()) if (d.next <= now) { add(d.x + rnd(-d.w / 2, d.w / 2), d.y + rnd(-8, 8), d.kind, rnd(-8, 8), rnd(-14, 6)); d.next = now + d.each * rnd(0.6, 1.4); }
    g!.clearRect(0, 0, W, H);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i], age = (now - b.born) / b.life;
      if (age >= 1) { bits.splice(i, 1); continue; }
      b.vy += b.g * dt; b.x += (b.vx + (b.sway ? Math.sin(now / 260 + b.turn * 3) * b.sway : 0)) * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      shape(b, age < 0.12 ? age / 0.12 : 1 - (age - 0.12) / 0.88);
    }
    if (bits.length || drips.size || jobs.length) requestAnimationFrame(frame); else on = false;
  }
  const start = () => { if (!on) { on = true; last = performance.now(); requestAnimationFrame(frame); } };
  return {
    canvas,
    burst(x, y, kind, n, speed = 120) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(0.25, 1) * speed; add(x, y, kind, Math.cos(a) * v, Math.sin(a) * v - speed * 0.25); } start(); },
    stream(from, to, kind, ms, n, hop = 0) {
      const t0 = performance.now();
      for (let i = 0; i < n; i++) { const p = i / Math.max(1, n - 1); jobs.push({ at: t0 + p * ms, go: () => add(from[0] + (to[0] - from[0]) * p + rnd(-7, 7), from[1] + (to[1] - from[1]) * p - hop * 4 * p * (1 - p) + rnd(-7, 7), kind, rnd(-22, 22), rnd(-26, 14)) }); }
      start();
    },
    drip(key, x, y, w, kind, each) { drips.set(key, { x, y, w, kind, each, next: performance.now() + 200 }); start(); },
    still(key) { if (key) drips.delete(key); else drips.clear(); },
  };
}
