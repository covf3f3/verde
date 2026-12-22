/**
 * Verde · drawing the number line step (M2o, pins.ts): the board a student taps, the small line that
 * stays while they solve, and the finished line with the real spots. A pin is a flag on a pole with its
 * number on it; a real spot is a little house, because that's where the number lives. The green part is
 * "close." Positions on screen are drawing only; every number comes from pins.ts.
 */
import { h, svg } from './dom';
import { rich, svgNumber } from './fracs';
import { speaker, testHook } from './ui';
import { PIN_STEPS, CLOSE, pinAsk, pinValue, type PinLine } from './pins';
import type { Q } from '../math/rational';

const W = 640, X0 = 40, X1 = 600, AXIS = 98, H = 138;
const INK = '#2a1d05';
/** Each number's flag and roof: the flag also carries its number, so color is never alone. */
const LOOK = [{ flag: '#ffdcae', edge: '#a34e00', roof: '#c65d10' }, { flag: '#c5e3ff', edge: '#1f5f9e', roof: '#1f6fb5' }];

const xAt = (at: number) => X0 + ((X1 - X0) * at) / PIN_STEPS;
/** Where a number sits, in pixels (drawing only). */
const xOf = (l: PinLine, v: Q) => { const s = v.sub(l.lo).div(l.hi.sub(l.lo)); return X0 + ((X1 - X0) * s.n) / s.d; };

const axis = (l: PinLine, marks = false): string => {
  let s = `<path d="M${X0 - 12} ${AXIS}H${X1 + 12}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  for (const x of [X0, X1]) s += `<path d="M${x} ${AXIS - 11}v22" stroke="${INK}" stroke-width="3"/>`;
  if (marks) for (const m of l.marks.slice(1, -1)) s += `<path d="M${xOf(l, m.v)} ${AXIS - 6}v12" stroke="${INK}" stroke-width="1.6"/>${svgNumber(xOf(l, m.v), AXIS + (m.label.includes('/') ? 22 : 24), m.label, 14)}`;
  return s + `<g font-weight="700">${svgNumber(X0, AXIS + 24, l.ends[0], 20)}${svgNumber(X1, AXIS + 24, l.ends[1], 20)}</g>`;
};

/** How wide a flag is for its number (drawing only). */
const flagWidth = (label: string) => (label.includes('/') ? 40 : 20 + label.length * 10);
/** A flag on a pole at x, its cloth from `a`, with the notch on the side it flies toward. */
function flag(k: number, label: string, x: number, a: number, side: 1 | -1, cls = ''): string {
  const frac = label.includes('/'), w = flagWidth(label), top = AXIS - 92, hgt = frac ? 36 : 28, L = LOOK[k], from = side > 0 ? a : a + w;
  return `<g class="pinflag ${cls}"><path d="M${x} ${AXIS}V${top}H${from}" fill="none" stroke="${L.edge}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M${from} ${top}h${side * w}l${side * -7} ${hgt / 2}l${side * 7} ${hgt / 2}h${side * -w}z" fill="${L.flag}" stroke="${L.edge}" stroke-width="2" stroke-linejoin="round"/>`
    + `<g font-weight="700">${svgNumber(from + (side * (w - 5)) / 2, top + hgt / 2, label, frac ? 16 : 17)}</g>`
    + `<circle cx="${x}" cy="${AXIS}" r="5" fill="${L.edge}"/></g>`;
}
/** Every flag up so far. Two fly away from each other, and none leaves the picture or covers the other. */
function flags(l: PinLine, ats: (number | null)[], cls = ''): string {
  const up = ats.flatMap((at, k) => (at === null ? [] : [{ k, x: xAt(at), w: flagWidth(l.targets[k].label) }])).sort((p, q) => p.x - q.x || p.k - q.k);
  if (up.length < 2) return up.map((f) => { const left = f.x + f.w > W - 6; return flag(f.k, l.targets[f.k].label, f.x, left ? f.x - f.w : f.x, left ? -1 : 1, cls); }).join('');
  const [p, q] = up;
  let pa = Math.max(6, p.x - p.w), qa = Math.min(W - 6 - q.w, q.x);
  if (pa + p.w + 5 > qa) { if (p.x < W / 2) qa = pa + p.w + 5; else pa = qa - p.w - 5; }
  return flag(p.k, l.targets[p.k].label, p.x, pa, -1, cls) + flag(q.k, l.targets[q.k].label, q.x, qa, 1, cls);
}

/** A little house over a number's real spot, with the number above it. Close ones move apart, each with a line to its own spot. */
function houses(l: PinLine): string {
  const at = l.targets.map((t, k) => ({ k, t, x: xOf(l, t.v), hx: xOf(l, t.v) })).sort((a, b) => a.x - b.x || a.k - b.k);
  if (at.length > 1 && at[1].hx - at[0].hx < 52) { const mid = (at[0].x + at[1].x) / 2; at[0].hx = mid - 26; at[1].hx = mid + 26; }
  return at.map(({ k, t, x, hx }) => {
    const y = AXIS - 9, L = LOOK[k];
    return `<g class="pinhouse"><path d="M${hx} ${y}L${x} ${AXIS}" stroke="${INK}" stroke-width="2"/>`
      + `<rect x="${hx - 11}" y="${y - 15}" width="22" height="15" fill="#fff3d6" stroke="${INK}" stroke-width="1.6"/><rect x="${hx - 3.5}" y="${y - 9}" width="7" height="9" fill="#8a5a2b"/>`
      + `<path d="M${hx - 15} ${y - 14}L${hx} ${y - 27}L${hx + 15} ${y - 14}z" fill="${L.roof}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`
      + `<circle cx="${x}" cy="${AXIS}" r="5" fill="#2f8a2c" stroke="${INK}" stroke-width="1.4"/>`
      + `<g font-weight="700" class="halo">${svgNumber(hx, y - (t.exact.includes('/') ? 43 : 36), t.exact, 17)}</g></g>`;
  }).join('');
}
const greens = (l: PinLine): string => l.targets.map((t) => {
  const x = xOf(l, t.v), r = ((X1 - X0) * CLOSE.n) / CLOSE.d, a = Math.max(X0, x - r), b = Math.min(X1, x + r);
  return `<rect class="pingreen" x="${a}" y="${AXIS - 13}" width="${b - a}" height="26" rx="6" fill="#a9dd97" fill-opacity=".75"/>`;
}).join('');

const wrap = (body: string, cls: string) => `<svg viewBox="0 0 ${W} ${H}" class="msvg ${cls}" aria-hidden="true"><rect width="${W}" height="${H}" rx="10" fill="#fffdf5"/>${body}</svg>`;

/** The student's own pins, small, while they solve. */
export function pinStrip(l: PinLine, ats: number[]): HTMLElement {
  return h('div', { class: 'pinstrip' }, h('small', null, `📍 Your ${ats.length > 1 ? 'pins' : 'pin'}`), svg(wrap(axis(l) + flags(l, ats), 'pinsvg')) as unknown as Node);
}

/** The finished line: equal parts, the green, the real spots and the student's pins. */
export const pinFigure = (l: PinLine, ats: number[], cls = ''): HTMLElement =>
  h('div', { class: `pinfigure ${cls}` }, svg(wrap(greens(l) + flags(l, ats, 'was') + axis(l, true) + houses(l), 'pinsvg')) as unknown as Node);

/** The board: tap (or use the arrow keys) to put each flag up, then pin it. `extra` sits beside the button ("Not now"). */
export function pinBoard(l: PinLine, on: { done: (ats: number[]) => void; extra?: HTMLElement | null }): { el: HTMLElement; focus(): void; words: string } {
  const ats: (number | null)[] = l.targets.map(() => null), two = l.targets.length > 1, ask = pinAsk(l);
  let now = 0, ghost: number | null = null;
  const hook = testHook();
  if (hook) hook.pins = { ends: l.ends, right: l.targets.map((t) => { const s = t.v.sub(l.lo).div(l.hi.sub(l.lo)); return Math.round((s.n * PIN_STEPS) / s.d); }) };
  const board = h('div', { class: 'pinboard', role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': PIN_STEPS, 'aria-label': `Number line from ${l.ends[0]} to ${l.ends[1]}` });
  const chips = two ? l.targets.map((t, k) => h('button', { type: 'button', class: `pinchip k${k}`, on: { click: () => { now = k; draw(); board.focus(); } } }, ...rich(t.name))) : [];
  const go = h('button', { type: 'button', class: 'go big', on: { click: () => finish() } }, two ? '📍 Pin them ▶' : '📍 Pin it ▶');

  function finish(): void {
    if (ats.some((a) => a === null)) return;
    on.done(ats as number[]);
  }
  function draw(): void {
    const ghosted = ghost !== null && ats[now] === null ? `<g opacity=".4">${flags(l, l.targets.map((_, k) => (k === now ? ghost : null)))}</g>` : '';
    board.innerHTML = wrap(axis(l) + ghosted + flags(l, ats), 'pinsvg');
    go.disabled = ats.some((a) => a === null);
    chips.forEach((c, k) => { c.classList.toggle('on', k === now); c.classList.toggle('set', ats[k] !== null); c.setAttribute('aria-pressed', String(k === now)); });
    const at = ats[now], v = at === null ? null : pinValue(l, at);
    board.setAttribute('aria-valuenow', String(at ?? PIN_STEPS / 2));
    board.setAttribute('aria-valuetext', `${l.targets[now].name}: ${v === null ? 'not placed yet' : l.decimal ? v.toDecimal() : `${at} hundredths of the way along`}`);
  }
  const put = (at: number) => { ats[now] = Math.max(0, Math.min(PIN_STEPS, at)); ghost = null; draw(); };
  const stepAt = (e: PointerEvent) => { const b = board.querySelector('svg')!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W; return Math.max(0, Math.min(PIN_STEPS, Math.round(((x - X0) / (X1 - X0)) * PIN_STEPS))); };
  let held = false;
  board.addEventListener('pointerdown', (e) => { held = true; try { board.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in tests */ } put(stepAt(e)); });
  board.addEventListener('pointermove', (e) => { if (held) put(stepAt(e)); else if (ats[now] === null) { ghost = stepAt(e); draw(); } });
  board.addEventListener('pointerleave', () => { if (ghost !== null) { ghost = null; draw(); } });
  const release = () => { if (!held) return; held = false; const next = ats.findIndex((a) => a === null); if (next >= 0) { now = next; draw(); } }; // the next number's turn
  board.addEventListener('pointerup', release);
  board.addEventListener('pointercancel', release);
  board.addEventListener('keydown', (e) => {
    const from = ats[now] ?? PIN_STEPS / 2, by: Record<string, number> = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, PageDown: from - 10, PageUp: from + 10, Home: 0, End: PIN_STEPS };
    if (e.key in by) { e.preventDefault(); put(by[e.key]); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (ats[now] === null) put(PIN_STEPS / 2);
    const next = ats.findIndex((a) => a === null);
    if (next >= 0) { now = next; draw(); } else if (e.key === 'Enter') go.focus();
  });
  draw();
  const words = `${ask} It’s a best guess: you’ll see the real spot after you solve it. The line goes from ${l.ends[0]} to ${l.ends[1]}.`;
  const el = h('div', { class: 'pinbox' },
    h('div', { class: 'pinhead' }, h('p', null, '📍 ', ...rich(two ? 'Where do they live? Tap a spot for each.' : ask)), two ? h('div', { class: 'pinchips', role: 'group', 'aria-label': 'Which number to place' }, ...chips) : null, speaker(() => words, 'Read this aloud')),
    board,
    h('div', { class: 'cardbtns' }, go, on.extra ?? null, h('p', { class: 'note' }, 'Best guess. You’ll see the real spot after you solve it.')));
  return { el, focus: () => board.focus(), words };
}
