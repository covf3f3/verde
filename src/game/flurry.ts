/**
 * Verde · the flurry (M5f) [Sean 1/1, 4:11 PM: "don't overuse the ultimate moves. Have some combos just end in flurries of attacks with special effects"].
 *
 * What a combo or a power fact ends in when it isn't a finishing move (finishers.ts's `special` says which): the fighter is gone from its place and strikes from
 * every side at once, one blow after another, quicker than anybody can follow, and then it's back for the last one. About a second, where a finishing move takes
 * over the whole screen for four. Nobody has to wait for it, and nothing covers the fact.
 *
 * Three kinds, by the unit's own style: slashes at every angle, darts from everywhere, or stomps from above. The colors are the unit's, and no two come out alike.
 * **It never flashes:** every mark is a thin stroke that fades while the next one is drawn, in a small part of the screen. Clock time. With less motion it's one
 * mark, standing still.
 *
 * Screen only. `strike` is told about each blow, so whoever it lands on can shake, and it can have its sound.
 */
import { h } from './dom';
import { hasFrame, unitFrame, type UnitFrame } from './art';
import { hueOf, moveOf, type Style } from './finishers';
import type { UnitId } from './army';

/** How many blows, how long from one to the next, and how long the last of it takes to fade. */
export const FLURRY: Record<Style, { n: number; gap: number }> = { barrage: { n: 8, gap: 84 }, beam: { n: 8, gap: 84 }, crash: { n: 5, gap: 130 } };
const TAIL = 260, LIFE = 250, K = 0.75;
/** `long`: after a whole combo, half as many again. */
export const blowsIn = (style: Style, long: boolean): number => Math.round(FLURRY[style].n * (long ? 1.5 : 1));
export const flurryMs = (style: Style, long: boolean): number => (blowsIn(style, long) - 1) * FLURRY[style].gap + TAIL;

/** `x`, `floor`: where the one it lands on stands. `big`: 1 on the battlefield, 2.5 in the arena. `mine`: the fighter's own picture, gone while it's everywhere. */
export function flurry(host: HTMLElement, o: { x: number; floor: number; big: number; dir: 1 | -1; unit: UnitId; still: boolean; long?: boolean; mine?: HTMLElement | null; strike: (k: number, last: boolean) => void }): Promise<void> {
  const style = moveOf(o.unit).style, [light, deep] = hueOf(o.unit), { gap } = FLURRY[style], n = blowsIn(style, !!o.long), S = 120 * o.big + 40, C = S / 2, r = (a: number, b: number) => a + Math.random() * (b - a), chest = 34 * o.big;
  const canvas = h('canvas', { class: 'flurry', width: S * K, height: S * K, style: `left:${o.x - C}px;top:${o.floor - chest - C}px;width:${S}px;height:${S}px`, 'aria-hidden': 'true' }) as HTMLCanvasElement, c = canvas.getContext('2d')!;
  interface Mark { at: number; a: number; x: number; y: number; len: number; w: number }
  const marks: Mark[] = Array.from({ length: n }, (_, k) => ({ at: k * gap, a: k * 2.4 + r(-0.3, 0.3), x: r(-0.1, 0.1) * S, y: r(-0.1, 0.1) * S, len: r(0.34, 0.45) * S, w: r(0.065, 0.085) * S }));
  const sparks: { x: number; y: number; vx: number; vy: number; t: number; r: number }[] = [];
  /** A stroke that's thick in the middle, from `p` to `q`, with a white heart. */
  const stroke = (px: number, py: number, qx: number, qy: number, w: number, bend: number, a: number): void => {
    const nx = -(qy - py), ny = qx - px, d = Math.hypot(nx, ny) || 1, mx = (px + qx) / 2 + (nx / d) * bend, my = (py + qy) / 2 + (ny / d) * bend;
    for (const [k, col] of [[1, deep], [0.62, light], [0.28, '#fffdf2']] as const) { const ox = (nx / d) * w * k, oy = (ny / d) * w * k; c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(mx + ox, my + oy, qx, qy); c.quadraticCurveTo(mx - ox, my - oy, px, py); c.fill(); }
  };
  const ring = (x: number, y: number, rx: number, ry: number, w: number, a: number): void => { c.globalAlpha = a; for (const [k, col] of [[2.2, deep], [1, light]] as const) { c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke(); } };
  /** Where a blow lands: a star with uneven points, which opens and is gone. */
  const star = (x: number, y: number, size: number, turn: number, a: number): void => { c.globalAlpha = a; for (const [k, col] of [[1, deep], [0.74, light], [0.44, '#fffdf2']] as const) { c.fillStyle = col; c.beginPath(); for (let p = 0; p < 16; p++) { const q = turn + (p * Math.PI) / 8, d = size * k * (p % 2 ? 0.42 : p % 4 ? 0.78 : 1); c.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } c.closePath(); c.fill(); } };
  const land = C + chest * 0.9;
  /** Where each blow lands: on the one it's hitting, or on the ground around its feet. */
  const spotOf = (m: Mark): [number, number] => (style === 'crash' ? [C + m.x * 2.4, land] : [C + m.x, C + m.y]);
  function draw(t: number): void {
    c.setTransform(K, 0, 0, K, 0, 0); c.clearRect(0, 0, S, S);
    for (const m of marks) {
      const age = t - m.at; if (age < 0 || age > LIFE) continue;
      const head = Math.min(1, age / 75), tail = Math.max(0, (age - 90) / (LIFE - 90)) ** 1.5, a = 1 - tail * 0.7, [x, y] = spotOf(m), ux = Math.cos(m.a), uy = Math.sin(m.a);
      if (style === 'barrage') { const from = -m.len + 2 * m.len * tail, to = -m.len + 2 * m.len * head; stroke(x + ux * from, y + uy * from, x + ux * to, y + uy * to, m.w, m.len * 0.3, a); }
      else if (style === 'beam') { const near = C * 0.98 * (1 - head), far = C * 0.98 * (1 - tail); stroke(x + ux * far, y + uy * far, x + ux * near, y + uy * near, m.w * 1.1, 0, a); }
      else { const lean = -o.dir * 0.3 * (land - 4), x0 = x + lean, y0 = 4, go = (q: number): [number, number] => [x0 + (x - x0) * q, y0 + (y - y0) * q], [ax, ay] = go(tail), [bx, by] = go(head); stroke(ax, ay, bx, by, m.w * 1.9, 0, a); }
      if (age <= 50) continue;
      const q = (age - 50) / (LIFE - 50), fade = Math.sqrt(1 - q);
      if (style === 'crash') ring(x, land, (0.12 + 0.3 * q) * S, (0.035 + 0.085 * q) * S, 3 * (1 - q) * o.big ** 0.6 + 0.6, fade);
      star(x, y, m.w * (style === 'crash' ? 3.4 : 2.9) * (0.5 + 0.5 * Math.min(1, q * 3)) * (1 - 0.35 * q), m.a, fade);
    }
    for (const s of sparks) { const q = (t - s.t) / 420; if (q < 0 || q > 1) continue; const x = s.x + s.vx * q, y = s.y + s.vy * q + 54 * o.big * q * q, z = s.r * (1 - q); c.globalAlpha = 1 - q * q; for (const [k, col] of [[1.7, deep], [1, q < 0.5 ? '#fffdf2' : light]] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - z * 2 * k); c.lineTo(x + z * k, y); c.lineTo(x, y + z * 2 * k); c.lineTo(x - z * k, y); c.fill(); } }
    c.globalAlpha = 1;
  }
  /** The fighter itself, for a moment, somewhere round the one it's hitting. */
  const ghosts = new Set<HTMLElement>();
  function appear(k: number): void {
    const f = (['high2', 'wide2', 'strike'] as UnitFrame[])[k % 3], fr = unitFrame(o.unit, hasFrame(o.unit, f) ? f : 'strike') ?? unitFrame(o.unit, 'stand'); if (!fr) return;
    const q = o.big / fr.scale, side = ([-1, 1, 0] as const)[k % 3] * o.dir, turn = side > 0 ? -1 : side < 0 ? 1 : o.dir, x = o.x + side * 44 * o.big + (side ? 0 : -o.dir * 14 * o.big), y = o.floor - (side ? 0 : 40 * o.big);
    const el = h('span', { class: 'fghost', style: `left:${x}px;top:${y}px`, 'aria-hidden': 'true' }, h('img', { src: fr.src, alt: '', draggable: 'false', style: `width:${fr.w * q}px;left:${-fr.ax * q}px;top:${-fr.ay * q}px` }));
    host.append(el); ghosts.add(el);
    const flip = turn, go = (side || -o.dir * 0.3) * -26 * o.big, drop = side ? 0 : 30 * o.big;
    el.animate([{ transform: `translate(0,0) scaleX(${flip})`, opacity: 0.95, easing: 'cubic-bezier(.2,.7,.4,1)' }, { offset: 0.5, transform: `translate(${go}px,${drop}px) scaleX(${flip})`, opacity: 0.9 }, { transform: `translate(${go * 1.15}px,${drop}px) scaleX(${flip})`, opacity: 0 }], { duration: gap * 2.4, fill: 'forwards' });
    setTimeout(() => { el.remove(); ghosts.delete(el); }, gap * 2.4);
  }
  host.append(canvas);
  return new Promise((ok) => {
    const was = o.mine?.style.opacity ?? '', end = () => { canvas.remove(); ghosts.forEach((g) => g.remove()); if (o.mine) o.mine.style.opacity = was; ok(); };
    if (o.still) { marks.splice(0, n, ...marks.slice(0, 2).map((m) => ({ ...m, at: 0 }))); draw(85); o.strike(0, true); setTimeout(end, 420); return; }
    const t0 = performance.now(), ms = (n - 1) * gap + TAIL; let next = 0;
    if (o.mine) o.mine.style.opacity = '0';
    const tick = (): void => {
      const t = performance.now() - t0;
      while (next < n && t >= marks[next].at) { const m = marks[next]; for (let s = 0; s < (next === n - 1 ? 16 : 5); s++) { const a = r(0, 6.28), v = r(0.16, 0.42) * S; const [sx, sy] = spotOf(m); sparks.push({ x: sx, y: sy, vx: Math.cos(a) * v, vy: (style === 'crash' ? -Math.abs(Math.sin(a)) : Math.sin(a)) * v - 24 * o.big, t: m.at + 30, r: r(2, 3.6) * Math.sqrt(o.big) }); } appear(next); o.strike(next, next === n - 1); next++; }
      if (!canvas.isConnected || t >= ms) { end(); return; }
      draw(t); requestAnimationFrame(tick);
    };
    tick();
  });
}
