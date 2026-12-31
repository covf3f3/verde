/**
 * Verde · the power fact and its finish (M5a) [Sean 12/31, 10:48 AM: "The charge up and finishing thing for the end of a combo string or maybe the last
 * “power fact” should be ludicrous if possible. Reference Dragon Ball Z and Marvel vs Capcom ultimate moves"].
 *
 * - **Which facts:** the last one of a combo string, the last one of a bout in the arena, and in a battle every fourth in a row on the beat, so a student
 *   on the first level sees it, too. It's worth exactly what the fact is worth: this is only for show.
 * - **The charge** begins in the pause before the answer and covers everything above the drums: the light goes, a burning glow and small bolts gather round
 *   the unit, pebbles lift off the ground, and it shakes. It goes on growing for as long as the student thinks.
 * - **The finish** comes with a right answer, on the beat or not: a close-up on a slanted band with the move's name, then one of three attacks (a beam, a
 *   barrage from every side, or a crash landing), and one big explosion. A miss lets the air out of it, like a balloon.
 * - Nobody is hurt: whoever it lands on sails off into the sky with a twinkle, and is back, a little dizzy.
 * - **It never flickers.** The lines stream, the glow swells, and there's one soft burst of light in the whole thing (no more than three flashes a second is
 *   the rule for screens; this has one). A tap, Enter or the space bar hurries it. With less motion there's only the close-up, standing still.
 *
 * Everything here is drawn in code, on a canvas at half size (soft, and quick on a Chromebook), with the units' own pictures. A painted close-up
 * (`ultPic`) takes the place of the enlarged one when there is one.
 */
import { h } from './dom';
import { beatPic, hasFrame, ultPic, unitFrame, type UnitFrame } from './art';
import { UNITS, type UnitId } from './army';
import { rng } from '../math/rng';
import { hitSound, letGoCue, swingSound, ultCue } from './sfx';

export type Style = 'beam' | 'barrage' | 'crash';
interface Move { name: string; style: Style; hue?: [string, string] }
const GOLD: [string, string] = ['#ffd75a', '#ff8a1e'], GREEN: [string, string] = ['#b4ff7a', '#1fc48a'], ROSE: [string, string] = ['#ff9ae0', '#8a4cff'], FIRE: [string, string] = ['#ffc05a', '#ff4a1e'], ICE: [string, string] = ['#c8f4ff', '#4a8cff'];
/** Every unit's move. A new unit needs one (a test checks). */
export const MOVES: Record<Exclude<UnitId, 'starsteel' | 'hickory' | 'oakheart'>, Move> = {
  drone: { name: 'A Thousand Tiny Stings', style: 'barrage' }, beetle: { name: 'Meteor Beetle Boom', style: 'crash' }, conjurer: { name: 'Polka Dot Kaboom', style: 'beam', hue: ['#ff9a8a', '#ff2e4a'] }, hornet: { name: 'Hypersonic Honey Comet', style: 'crash' },
  squirrel: { name: 'Acorn Avalanche', style: 'beam', hue: ['#ffcf7a', '#c8701e'] }, badger: { name: 'Super Grumpy Thunder Stomp', style: 'crash' }, incantor: { name: 'Carrot Beam of Destiny', style: 'beam', hue: ['#ffc46a', '#ff6a1e'] }, marauder: { name: 'Midnight Snack Tornado', style: 'barrage', hue: ROSE },
  wolf: { name: 'Howl of a Hundred Thistles', style: 'barrage', hue: ROSE }, fairy: { name: 'Glitter Catastrophe', style: 'beam', hue: ROSE }, newt: { name: 'Swamp Splash Supreme', style: 'crash', hue: GREEN }, golem: { name: 'Rock and Roll', style: 'crash', hue: ICE }, mushroom: { name: 'Extremely Grumpy Spores', style: 'beam', hue: ['#ffb0a0', '#d8402e'] },
  iron: { name: 'Heavy Metal Finale', style: 'crash', hue: ICE }, hydra: { name: 'Every Head at Once', style: 'beam', hue: GREEN }, wyrm: { name: 'The Really Big Breath', style: 'beam', hue: FIRE }, bandit: { name: 'Way Too Many Arrows', style: 'barrage', hue: ICE }, goblin: { name: 'Sneaky Sneaky Boom Boom', style: 'barrage', hue: FIRE },
  dragonling: { name: 'Baby’s First Fireball', style: 'beam', hue: FIRE }, pixie: { name: 'The Giggle Blast', style: 'beam', hue: ROSE }, 'spirit-bear': { name: 'Bear Hug From Space', style: 'crash', hue: ICE }, treant: { name: 'Timber', style: 'crash', hue: GREEN },
};
export const moveOf = (unit: UnitId): Move => (MOVES as Record<string, Move>)[unit] ?? { name: 'The Grand Finale', style: 'beam' };
const hueOf = (unit: UnitId): [string, string] => moveOf(unit).hue ?? (UNITS[unit].people === 'bramble' ? GREEN : GOLD);

const W = 1024, H = 576, UP = 96, K = 0.5; // the stage; how far the scene comes down when it has the whole stage (the canvases reach that much higher); and how big the canvases are beside it
const ME = 322, FOE = 742, FLOOR = 286, BIG = 2.5;
type G = CanvasRenderingContext2D;
interface Mote { x: number; y: number; vx: number; vy: number; r: number; t: number; life: number; kind: 'pebble' | 'spark' | 'chunk'; spin: number; c: string }
const ease = (t: number) => 1 - (1 - t) ** 3, clamp = (t: number) => Math.max(0, Math.min(1, t));

export interface Power {
  /** The pause began: gather for `ms`, and go on until it's let go. */
  charge(ms: number): void;
  /** The answer was right: the close-up, the attack and the explosion. `words`, if there are any, come up at the end. */
  release(words: string): Promise<void>;
  /** It wasn't. */
  fizzle(): void;
  close(): void;
  on: boolean;
}

/** How far down the stage something begins, in the stage's own pixels: the charge stops there, so the drums stay in view. */
export function topOf(el: HTMLElement): number { const s = document.getElementById('stage')!.getBoundingClientRect(); return Math.round(((el.getBoundingClientRect().top - s.top) / s.height) * H); }
/** Is the next fact in a battle a power fact? Every fourth in a row on the beat, or every fourth right at a pace a teacher set. */
export const powerNext = (log: { run: number; own: [number, number, number] | number[] }, own: boolean): boolean => (own ? log.own[0] : log.run) % 4 === 3;
/** `host` is the whole stage. `below`: how far down the charge may reach, so the drums stay in view. `dir` -1: the one on the right does it. */
export function power(host: HTMLElement, o: { unit: UnitId; foe: UnitId; still: boolean; below: number; dir?: 1 | -1 }): Power {
  const { unit, foe, still } = o, dir = o.dir ?? 1, move = moveOf(unit), [light, deep] = hueOf(unit), g = rng((Date.now() ^ 0x71c) >>> 0), r = (a: number, b: number) => a + (g.int(0, 1000) / 1000) * (b - a);
  const back = h('canvas', { width: W * K, height: (H + UP) * K, class: 'uback' }) as HTMLCanvasElement, front = h('canvas', { width: W * K, height: (H + UP) * K, class: 'ufront' }) as HTMLCanvasElement;
  const sprite = (u: UnitId, x: number, turn: 1 | -1) => {
    const img = h('img', { alt: '', draggable: 'false' }) as HTMLImageElement, body = h('span', { class: 'ubody' }, img), el = h('div', { class: `usprite ${turn > 0 ? 'lit' : ''}`, style: `left:${x}px;top:${FLOOR}px` }, body);
    const pose = (f: UnitFrame) => { const fr = unitFrame(u, hasFrame(u, f) ? f : f === 'high1' ? 'step' : f === 'high2' ? 'strike' : f); if (!fr) return; const k = BIG / fr.scale; img.src = fr.src; img.style.cssText = `width:${fr.w * k}px;left:${-fr.ax * k}px;top:${-fr.ay * k}px`; body.style.transform = turn < 0 ? 'scaleX(-1)' : ''; };
    pose('stand'); return { el, body, pose };
  };
  const me = sprite(unit, ME, 1), them = sprite(foe, FOE, -1), scene = h('div', { class: 'uscene' }, back, them.el, me.el, front), flip = h('div', { class: `uflip ${dir < 0 ? 'left' : ''}` }, scene);
  const words = h('div', { class: 'uwords', role: 'status' }), el = h('div', { class: `ult ${still ? 'still' : ''}`, style: `--light:${light};--deep:${deep};clip-path:inset(0 0 ${H - o.below}px 0)` }, h('div', { class: 'ubg' }), flip, words);
  const fr = unitFrame(unit, 'stand'), tall = Math.min(230, fr ? (fr.h / fr.scale) * BIG : 190), wide = Math.min(200, fr ? (fr.w / fr.scale) * BIG : 170);
  const theirs = unitFrame(foe, 'stand'), high = theirs ? (theirs.ay / theirs.scale) * BIG : 180;
  const bg = back.getContext('2d')!, fg = front.getContext('2d')!;
  let t0 = 0, grow = 900, raf = 0, last = 0, on = false, phase: 'charge' | 'cut' | 'go' | 'boom' | 'gone' = 'charge', since = 0, motes: Mote[] = [], bolts: { pts: [number, number][]; until: number }[] = [], rings: { t: number; x: number; y: number; big: number }[] = [], nextRing = 0, nextBolt = 0, hurry = false, thick = 0, trail: [number, number][] = [];
  const spikes = Array.from({ length: 11 }, () => ({ s: r(0.7, 1.4), p: r(0, 7), up: r(0.6, 1.25) })), blobs = Array.from({ length: 34 }, () => ({ x: r(-1, 1), at: r(0, 1), s: r(0.6, 1.3), r: r(0.6, 1.25) })), streams = Array.from({ length: 34 }, () => ({ a: r(0, Math.PI * 2), d: r(0, 1), s: r(0.5, 1.1), w: r(1, 3.4) }));
  const now = () => performance.now();
  /** How strong it is: 1 when the pause is up, and more for somebody still thinking. */
  const level = (t: number) => (t < grow ? 0.12 + 0.88 * (t / grow) ** 1.4 : 1 + 0.55 * (1 - Math.exp(-(t - grow) / 2600)));

  function glow(c: G, x: number, y: number, rad: number, a: number, inner = '#fffbe8'): void { const q = c.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, inner); q.addColorStop(0.3, light); q.addColorStop(0.65, deep); q.addColorStop(1, '#0000'); c.globalAlpha = a; c.fillStyle = q; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); c.globalAlpha = 1; }
  /** One flame-shaped outline round the unit: rounded at its feet, and spikes along the top that lick upward, each at its own pace. */
  function flame(c: G, x: number, y: number, rx: number, ry: number, up: number, t: number, n: number): void {
    const N = spikes.length, top = (k: number): [number, number] => { const a = Math.PI + ((k + 0.5) / N) * Math.PI; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry * 0.82]; };
    c.beginPath(); c.moveTo(x - rx, y); 
    for (let k = 0; k < N; k++) {
      const q = spikes[k], [vx, vy] = k ? top(k - 0.5) : [x - rx, y], [nx, ny] = k < N - 1 ? top(k + 0.5) : [x + rx, y], mid = 1 - Math.abs((k + 0.5) / N - 0.5) * 1.1, lick = 0.62 + 0.38 * Math.sin((t / 85) * q.s + q.p + n), sway = Math.sin(t / 130 + q.p + n) * 7;
      const px = (vx + nx) / 2 + sway + ((k + 0.5) / N - 0.5) * up * 0.5, py = Math.min(vy, ny) - up * q.up * mid * lick;
      c.quadraticCurveTo(vx + (px - vx) * 0.12, vy - (vy - py) * 0.55, px, py); c.quadraticCurveTo(nx + (px - nx) * 0.12, ny - (ny - py) * 0.55, nx, ny);
    }
    c.bezierCurveTo(x + rx * 1.02, y + ry * 0.75, x + rx * 0.5, y + ry, x, y + ry); c.bezierCurveTo(x - rx * 0.5, y + ry, x - rx * 1.02, y + ry * 0.75, x - rx, y); c.closePath();
  }
  /** The burning glow round the unit: soft light rising off it, and the flame in three layers. */
  function aura(c: G, x: number, y: number, L: number, t: number): void {
    const cy = y - tall * 0.42, up = tall * (0.2 + 0.62 * L);
    glow(c, x, cy, tall * (0.7 + 0.35 * L), 0.42 * Math.min(1.15, L), light);
    for (const q of blobs) { const go = (q.at + (t / 900) * q.s) % 1, rad = tall * 0.2 * q.r * (1 - go * 0.75) * (0.6 + 0.5 * L); glow(c, x + q.x * wide * 0.52 * (1 - go * 0.45), y - go * (tall * 0.75 + up), rad, 0.3 * Math.sin(go * Math.PI) * Math.min(1, L), light); }
    for (const [n, col, size, a] of [[0, deep, 1.12, 0.5], [2, light, 0.94, 0.42], [4, '#fff6d8', 0.74, 0.3]] as const) { c.globalAlpha = a * Math.min(1, 0.25 + L); c.fillStyle = col; flame(c, x, cy + tall * 0.06, wide * 0.62 * size, tall * 0.52 * size, up * size, t, n); c.fill(); }
    c.globalAlpha = 1;
  }
  /** Lines of light streaming in to the unit, or out from it. They slide; they never blink. */
  function lines(c: G, x: number, y: number, L: number, t: number, out = false): void {
    c.lineCap = 'round';
    for (const q of streams) {
      const go = (q.d + (t / 1000) * q.s * (0.7 + L)) % 1, d = out ? 70 + go * 700 : 90 + (1 - go) * 620, len = 60 + 120 * L * q.s, a = Math.sin(go * Math.PI) * 0.5 * Math.min(1, L);
      c.globalAlpha = a; c.strokeStyle = light; c.lineWidth = q.w * (0.8 + d / 400); c.beginPath(); c.moveTo(x + Math.cos(q.a) * d, y + Math.sin(q.a) * d); c.lineTo(x + Math.cos(q.a) * (d + len), y + Math.sin(q.a) * (d + len)); c.stroke();
    }
    c.globalAlpha = 1;
  }
  function bolt(c: G, x0: number, y0: number, x1: number, y1: number): [number, number][] { void c; const pts: [number, number][] = [[x0, y0]]; for (let k = 1; k < 7; k++) { const u = k / 7; pts.push([x0 + (x1 - x0) * u + r(-15, 15), y0 + (y1 - y0) * u + r(-11, 11)]); } return [...pts, [x1, y1]]; }
  const strike = (c: G, pts: [number, number][], w: number, a: number) => { for (const [lw, col, al] of [[w * 4, deep, 0.35], [w * 1.8, light, 0.8], [w * 0.7, '#fffdf0', 1]] as const) { c.globalAlpha = al * a; c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } c.globalAlpha = 1; };
  const spray = (n: number, x: number, y: number, fast: number, kind: Mote['kind']) => { for (let k = 0; k < n && motes.length < 170; k++) { const a = r(0, Math.PI * 2), v = r(0.25, 1) * fast; motes.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fast * 0.25, r: kind === 'chunk' ? r(5, 15) : r(2, 5), t: 0, life: r(500, 1100), kind, spin: r(-8, 8), c: kind === 'chunk' ? ['#6b4a2e', '#8a6844', '#57606e'][g.int(0, 2)] : [light, deep, '#fffbe0'][g.int(0, 2)] }); } };
  function specks(c: G, dt: number): void {
    motes = motes.filter((m) => (m.t += dt) < m.life);
    for (const m of motes) {
      m.x += (m.vx * dt) / 1000; m.y += (m.vy * dt) / 1000; if (m.kind === 'chunk') m.vy += 0.9 * dt; const left = 1 - m.t / m.life;
      c.save(); c.translate(m.x, m.y); c.rotate((m.spin * m.t) / 1000);
      if (m.kind === 'spark') { c.globalCompositeOperation = 'lighter'; c.globalAlpha = left; c.fillStyle = m.c; c.beginPath(); c.arc(0, 0, m.r * (0.4 + left), 0, 7); c.fill(); }
      else { c.globalAlpha = Math.min(1, left * 3); c.fillStyle = m.c; c.beginPath(); c.moveTo(-m.r, m.r * 0.5); c.lineTo(-m.r * 0.5, -m.r * 0.8); c.lineTo(m.r * 0.6, -m.r * 0.7); c.lineTo(m.r, m.r * 0.4); c.lineTo(0, m.r); c.closePath(); c.fill(); c.globalAlpha *= 0.6; c.fillStyle = light; c.beginPath(); c.moveTo(-m.r * 0.5, -m.r * 0.8); c.lineTo(m.r * 0.6, -m.r * 0.7); c.lineTo(0, -m.r * 0.2); c.closePath(); c.fill(); }
      c.restore();
    }
  }
  function waves(c: G, dt: number): void { rings = rings.filter((q) => (q.t += dt) < 760); c.globalCompositeOperation = 'lighter'; for (const q of rings) { if (q.t < 0) continue; const u = q.t / 760; c.globalAlpha = (1 - u) * 0.75; c.strokeStyle = light; c.lineWidth = 9 * (1 - u) + 1; c.beginPath(); c.ellipse(q.x, q.y, q.big * ease(u), q.big * ease(u) * 0.24, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; }
  /** The beam: a wide, wobbling river of light from the unit to the edge of the screen. */
  function beam(c: G, t: number, w: number): void {
    const y = FLOOR - tall * 0.42, x0 = ME + wide * 0.34; if (w < 2) return;
    for (const [k, col, a] of [[1.35, deep, 0.45], [1, light, 0.75], [0.52, '#fffbe6', 0.95]] as const) {
      c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(x0, y);
      for (let x = x0; x <= W + 40; x += 28) { const swell = Math.min(1, (x - x0) / 150) ** 0.6; c.lineTo(x, y - (w * k * swell) / 2 - Math.sin(x / 44 - t / 42) * 6 * swell); }
      for (let x = W + 40; x >= x0; x -= 28) { const swell = Math.min(1, (x - x0) / 150) ** 0.6; c.lineTo(x, y + (w * k * swell) / 2 + Math.sin(x / 38 - t / 36 + 2) * 6 * swell); }
      c.closePath(); c.fill();
    }
    c.lineWidth = 6; c.strokeStyle = '#fffbe6'; c.globalAlpha = 0.7;
    for (const p of [0, Math.PI]) { c.beginPath(); for (let x = x0; x <= W; x += 14) { const yy = y + Math.sin(x / 52 - t / 60 + p) * w * 0.62 * Math.min(1, (x - x0) / 200); if (x === x0) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); }
    c.globalAlpha = 1; glow(c, x0 + 8, y, w * 0.62, 0.95);
  }
  /** One burst: it swells, and thins out as it goes. */
  function boom(c: G, x: number, y: number, u: number): void {
    const rad = 70 + 470 * ease(u), a = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
    c.globalAlpha = a * 0.9; const q = c.createRadialGradient(x, y, rad * 0.1, x, y, rad); q.addColorStop(0, '#fff7da'); q.addColorStop(0.35, light); q.addColorStop(0.72, deep); q.addColorStop(1, '#0000'); c.fillStyle = q; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
    c.fillStyle = light; for (let k = 0; k < 14; k++) { const an = (k / 14) * Math.PI * 2 + 0.2, len = rad * (1.15 + 0.35 * ((k * 7) % 3)), w = 0.045; c.globalAlpha = a * 0.55; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(an - w) * len, y + Math.sin(an - w) * len); c.lineTo(x + Math.cos(an + w) * len, y + Math.sin(an + w) * len); c.closePath(); c.fill(); }
    for (const [k, w] of [[1.05, 14], [0.78, 8]] as const) { c.globalAlpha = a * 0.8; c.strokeStyle = '#fff3cf'; c.lineWidth = w * (1 - u) + 1; c.beginPath(); c.arc(x, y, rad * k, 0, 7); c.stroke(); }
    c.globalAlpha = 1;
  }

  let paint: ((c: G, t: number, dt: number) => void) | null = null, shake = 0;
  function frame(): void {
    if (!el.isConnected) { on = false; return; }
    const t = now(), dt = Math.min(60, t - last), L = level(t - t0); last = t;
    for (const c of [bg, fg]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W * K, (H + UP) * K); c.setTransform(K, 0, 0, K, 0, UP * K); }
    if (phase === 'charge') {
      bg.globalCompositeOperation = 'lighter'; lines(bg, ME, FLOOR - tall * 0.45, L, t); aura(bg, ME, FLOOR, L, t);
      if (t > nextRing) { rings.push({ t: 0, x: ME, y: FLOOR + 2, big: 130 + 150 * L }); nextRing = t + 620 - 220 * Math.min(1, L); }
      if (L > 0.35 && t > nextBolt) { const a = r(0, Math.PI * 2); bolts.push({ pts: bolt(fg, ME + Math.cos(a) * wide * 0.3, FLOOR - tall * 0.5 + Math.sin(a) * tall * 0.3, ME + Math.cos(a) * r(130, 190), FLOOR - tall * 0.45 + Math.sin(a) * r(80, 130)), until: t + 150 }); nextBolt = t + 420 - 180 * Math.min(1.4, L); }
      if (motes.filter((m) => m.kind === 'pebble').length < 4 + 12 * L) motes.push({ x: ME + r(-260, 260), y: FLOOR + r(-4, 12), vx: r(-6, 6), vy: -r(26, 70) * (0.6 + L), r: r(3, 9), t: 0, life: r(1300, 2300), kind: 'pebble', spin: r(-3, 3), c: ['#7a6a58', '#57606e', '#8a6844'][g.int(0, 2)] });
      if (L > 0.5 && motes.length < 60) spray(1, ME + r(-60, 60), FLOOR - r(10, tall), 60, 'spark');
      me.el.style.transform = `translateY(${-16 * Math.min(1.3, L)}px) scale(${1 + 0.13 * L})`; shake = 1 + 3.4 * L;
    }
    waves(bg, dt); paint?.(fg, t, dt);
    fg.globalCompositeOperation = 'lighter'; bolts = bolts.filter((b) => b.until > t); for (const b of bolts) strike(fg, b.pts, 2.4, clamp((b.until - t) / 90)); fg.globalCompositeOperation = 'source-over'; specks(fg, dt);
    scene.style.translate = shake ? `${Math.round(Math.sin(t / 19) * shake * 10) / 10}px ${Math.round(Math.cos(t / 23) * shake * 8) / 10}px` : '';
    raf = requestAnimationFrame(frame);
  }
  const nap = (ms: number) => new Promise<void>((ok) => { const s = now(), tick = () => (now() - s >= (hurry ? Math.min(ms, 60) : ms) || !el.isConnected ? ok() : void setTimeout(tick, 16)); tick(); });
  const go = (e: Event) => { if (phase === 'charge' || (e instanceof KeyboardEvent && !['Enter', ' '].includes(e.key))) return; e.preventDefault(); hurry = true; };

  /** The close-up on its slanted band, and the name coming down a letter at a time. */
  function cutIn(): HTMLElement {
    const art = ultPic(unit), f = unitFrame(unit, hasFrame(unit, 'high1') ? 'high1' : 'strike') ?? fr, k = f ? Math.max(330 / f.w, 430 / f.h) : 1;
    const face = art ? h('img', { class: 'uface painted', src: art, alt: '', draggable: 'false' }) : f ? h('img', { class: 'uface', src: f.src, alt: '', draggable: 'false', style: `width:${Math.round(f.w * k)}px` }) : h('span', { class: 'uface' }, UNITS[unit].icon);
    let n = 0; const name = `${move.name}!`, letters = name.split(' ').map((w) => h('span', { class: 'uword' }, ...Array.from(w).map((c) => h('i', { style: `--n:${n++}` }, c))));
    return h('div', { class: `ucut ${dir < 0 ? 'left' : ''}` }, h('div', { class: 'uband' }, h('div', { class: 'ulines', 'aria-hidden': 'true' }), face), h('div', { class: 'uname', 'aria-label': name }, h('small', null, UNITS[unit].name), h('b', { 'aria-hidden': 'true' }, ...letters)));
  }
  const slash = (x: number, y: number, turn: number, n: number) => { const pic = beatPic(`slash${n % 3}`), m = h('div', { class: `fslash uslash s${n % 3} ${pic ? 'painted' : ''}`, style: `left:${x}px;top:${y}px;--turn:${turn};--lean:${(n * 47) % 360}deg${pic ? `;background-image:url("${pic}")` : ''}` }); scene.append(m); setTimeout(() => m.remove(), 340); };

  async function attack(): Promise<void> {
    const cx = FOE, cy = FLOOR - 78;
    if (move.style === 'beam') {
      me.pose('strike'); swingSound(unit, 'shot'); ultCue('beam'); shake = 7; const s = now();
      paint = (c, t) => { thick = 150 * ease(clamp((t - s) / 260)) * (1 + 0.08 * Math.sin(t / 30)); c.globalCompositeOperation = 'lighter'; beam(c, t, thick); c.globalCompositeOperation = 'source-over'; };
      await nap(170); them.pose('hit'); them.el.style.transition = 'translate .8s ease-out'; them.el.style.translate = '92px 0'; const spit = setInterval(() => spray(5, FOE + 30, cy, 520, 'spark'), 70); await nap(760); clearInterval(spit);
    } else if (move.style === 'barrage') {
      them.pose('hit'); shake = 4; me.el.style.transition = 'none';
      for (let k = 0; k < 15 && !hurry; k++) { // from every side at once
        const a = (k * 137.5 * Math.PI) / 180, side = Math.cos(a) > 0 ? 1 : -1, x = FOE + side * (88 + (k % 3) * 14), y = FLOOR - Math.max(0, Math.sin(a)) * 96, ghost = me.el.cloneNode(true) as HTMLElement; ghost.classList.add('ughost'); scene.insertBefore(ghost, me.el); setTimeout(() => ghost.remove(), 260);
        me.pose((['strike', 'high2', 'wide2'] as const)[k % 3]); me.el.style.left = `${x}px`; me.el.style.top = `${y}px`; me.el.style.transform = `scale(${-side},1)`; slash(FOE + r(-34, 34), cy + r(-44, 44), side, k); spray(5, FOE, cy, 380, 'spark'); if (k % 3 === 0) swingSound(unit, 'melee');
        them.body.animate([{ translate: '0 0' }, { translate: `${-side * 12}px ${r(-6, 6)}px` }, { translate: '0 0' }], { duration: 90 }); await nap(Math.max(34, 84 - k * 4));
      }
      me.el.style.left = `${ME + 150}px`; me.el.style.top = `${FLOOR}px`; me.el.style.transform = ''; me.pose('high1'); await nap(170); me.el.style.transition = 'left .1s ease-in'; me.el.style.left = `${FOE - 92}px`; me.pose('high2'); await nap(100);
    } else {
      me.pose('high1'); swingSound(unit, 'melee'); rings.push({ t: 0, x: ME, y: FLOOR + 2, big: 240 }); me.el.style.transition = 'translate .22s cubic-bezier(.3,0,.8,.4)'; me.el.style.translate = '110px -560px'; await nap(250); shake = 0;
      const s = now(), puzzled = h('span', { class: 'uhuh', style: `left:${FOE}px;top:${FLOOR - high - 72}px` }, '?'); them.pose('stand'); scene.append(puzzled); // nothing at all. Then a ring of light on the ground, closing in
      paint = (c, t) => { const u = clamp((t - s) / 560); c.globalCompositeOperation = 'lighter'; for (const n of [0, 1]) { c.globalAlpha = 0.25 + 0.6 * u; c.strokeStyle = n ? light : deep; c.lineWidth = n ? 4 : 11; const k = 190 - 90 * u; c.beginPath(); c.ellipse(FOE, FLOOR + 3, k, k * 0.24, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
      await nap(560); puzzled.textContent = '!'; await nap(150); puzzled.remove(); me.pose('high2'); ultCue('fall'); const f0 = now(); me.el.style.transition = 'none';
      paint = (c, t) => { const u = clamp((t - f0) / 230), x = 330 + (FOE - 24 - 330) * u, y = -230 + (FLOOR + 230) * u; me.el.style.translate = `${x - ME}px ${y - FLOOR}px`; trail = [...trail.slice(-9), [x, y - 70]]; c.globalCompositeOperation = 'lighter'; trail.forEach(([tx, ty], k) => glow(c, tx, ty, 40 + k * 11, 0.16 + k * 0.05)); c.globalCompositeOperation = 'source-over'; };
      await nap(235);
    }
    // and the end of it
    phase = 'boom'; since = now(); const away = move.style === 'crash' ? FOE - ME - 24 : 0; hitSound(foe, null, true); ultCue('blast'); shake = 13; them.pose('hit'); spray(34, cx, cy, 620, 'chunk'); spray(46, cx, cy, 760, 'spark'); rings.push({ t: 0, x: cx, y: FLOOR + 2, big: 420 }, { t: -140, x: cx, y: FLOOR + 2, big: 560 });
    if (away) me.el.style.translate = `${away}px 0`;
    const s = since, fade = thick; paint = (c, t) => { c.globalCompositeOperation = 'lighter'; if (fade && t - s < 200) beam(c, t, fade * (1 - (t - s) / 200)); const u = (t - s) / 900; if (u < 1) boom(c, cx, cy, u); c.globalCompositeOperation = 'source-over'; shake = Math.max(0, 13 * (1 - (t - s) / 700)); };
    them.el.style.transition = 'none'; them.el.style.translate = '';
    const fly = them.el.animate([{ translate: '0 0', scale: '1', rotate: '0deg', easing: 'cubic-bezier(.2,.6,.6,1)' }, { translate: '190px -470px', scale: '.12', rotate: '1080deg' }], { duration: 760, fill: 'forwards' }); // off into the sky it goes
    await Promise.race([fly.finished, nap(760)]).catch(() => undefined);
    them.el.style.visibility = 'hidden'; if (!hurry) { ultCue('ting'); const tw = h('span', { class: 'utwinkle' }, '✦'); scene.append(tw); }
    me.el.style.transition = 'none'; me.pose('cheer');
  }

  return {
    get on() { return on; },
    charge(ms) {
      host.append(el); on = true; grow = ms; t0 = last = now(); nextRing = t0; nextBolt = t0 + 200;
      words.replaceChildren(h('span', { class: 'upow' }, '⚡ Power fact!'));
      me.pose(hasFrame(unit, 'high1') ? 'high1' : 'step');
      if (!still) raf = requestAnimationFrame(frame);
    },
    async release(said) {
      if (!on || !el.isConnected) return;
      phase = 'cut'; document.addEventListener('keydown', go, true); el.addEventListener('pointerdown', go);
      el.classList.add('open'); el.style.clipPath = 'inset(0 0 0 0)'; words.replaceChildren(); letGoCue();
      me.el.style.transform = ''; const mine = cutIn(); shake = 0;
      if (still) { el.append(mine); await nap(1500); me.pose('strike'); them.pose('hit'); mine.remove(); if (said) words.replaceChildren(h('b', { class: 'uend' }, said)); await nap(said ? 900 : 500); }
      else {
        motes = []; paint = (c, t) => { c.globalCompositeOperation = 'lighter'; lines(c, ME, FLOOR - 90, 1, t); c.globalCompositeOperation = 'source-over'; };
        await nap(120); el.append(mine); ultCue('cut'); await nap(860); mine.classList.add('off'); setTimeout(() => mine.remove(), 200); paint = null; await nap(110);
        phase = 'go'; await attack(); if (said) { words.classList.add((move.style === 'beam') === (dir > 0) ? 'right' : 'left'); words.replaceChildren(h('b', { class: 'uend' }, said)); } await nap(said ? 780 : 260);
      }
      this.close();
    },
    fizzle() {
      if (!on) return;
      phase = 'gone'; shake = 0; words.replaceChildren(); me.pose('hit'); ultCue('fizzle');
      if (!still) { spray(16, ME, FLOOR - 80, 200, 'spark'); me.body.animate([{ transform: 'scale(1.2,1.1)' }, { transform: 'scale(.86,1.12) rotate(-9deg)' }, { transform: 'scale(1.1,.9) rotate(7deg)' }, { transform: 'none' }], { duration: 520 }); }
      el.classList.add('shut'); setTimeout(() => this.close(), still ? 0 : 420);
    },
    close() { if (!on) return; on = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', go, true); el.classList.add('shut'); setTimeout(() => el.remove(), still ? 0 : 240); },
  };
}
