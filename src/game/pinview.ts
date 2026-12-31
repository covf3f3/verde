/**
 * Verde · drawing the number line step (M2o, pins.ts): the board a student taps, the small line that
 * stays while they solve, and the finished line with the real spots. A pin is a flag on a pole with its
 * number on it; a real spot is a little house, because that's where the number lives. The green part is
 * "close." Positions on screen are drawing only; every number comes from pins.ts.
 */
import { h, svg } from './dom';
import { linePic } from './art';
import { rich, svgNumber } from './fracs';
import { speaker, testHook } from './ui';
import { PIN_STEPS, CLOSE, allBull, pinAsk, pinClose, pinValue, type PinLine } from './pins';
import { SCENE, flash, lineOn, pathPic, sceneSvg, seed, stake, xOn, type Geo } from './trailview';
import type { Q } from '../math/rational';
import { lessMotion } from './mapview';
import { cue } from './sfx';

const W = 640, X0 = 40, X1 = 600, AXIS = 98, H = 150;
const PLAIN: Geo = { W, H, X0, X1, AXIS };
const INK = '#2a1d05';
/** Each number's flag and roof: the flag also carries its number, so color is never alone. */
const LOOK = [{ flag: '#ffdcae', edge: '#a34e00', roof: '#c65d10' }, { flag: '#c5e3ff', edge: '#1f5f9e', roof: '#1f6fb5' }];

const xAt = (at: number, g: Geo = PLAIN) => g.X0 + ((g.X1 - g.X0) * at) / PIN_STEPS;
/** Where a number sits, in pixels (drawing only). */
const xOf = (l: PinLine, v: Q) => { const s = v.sub(l.lo).div(l.hi.sub(l.lo)); return X0 + ((X1 - X0) * s.n) / s.d; };

const axis = (l: PinLine, marks = false): string => {
  const rod = pathPic(PLAIN, 'rod'), at = rod ? 40 : 24;
  let s = rod ? rod + lineOn(X0 - 8, X1 + 8, AXIS, 0.75) : `<path d="M${X0 - 12} ${AXIS}H${X1 + 12}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  for (const x of [X0, X1]) s += rod ? stake('post-rod', x, AXIS + 7, 62) : `<path d="M${x} ${AXIS - 11}v22" stroke="${INK}" stroke-width="3"/>`;
  if (marks) for (const m of l.marks.slice(1, -1)) s += `${rod ? stake('peg-rod', xOf(l, m.v), AXIS + 6, 26) : `<path d="M${xOf(l, m.v)} ${AXIS - 6}v12" stroke="${INK}" stroke-width="1.6"/>`}${svgNumber(xOf(l, m.v), AXIS + (rod ? 38 : m.label.includes('/') ? 22 : 24), m.label, 14)}`;
  return s + `<g font-weight="700">${svgNumber(X0, AXIS + at, l.ends[0], 20)}${svgNumber(X1, AXIS + at, l.ends[1], 20)}</g>`;
};

/** How wide a flag is for its number (drawing only). */
const flagWidth = (label: string, g: Geo = PLAIN) => { const w = g === PLAIN ? (label.includes('/') ? 40 : 20 + label.length * 10) : label.includes('/') ? 58 : 26 + label.length * 12.5; return linePic('cloth-0') ? w * 1.16 + (g === PLAIN ? 6 : 10) : w; }; // the painted cloth keeps its notch clear of the number
/** A flag on a pole at x, its cloth from `a`, with the notch on the side it flies toward. */
function flag(k: number, label: string, x: number, a: number, side: 1 | -1, cls = '', g: Geo = PLAIN): string {
  const wide = g !== PLAIN, frac = label.includes('/'), w = flagWidth(label, g), tall = wide ? 160 : cls === 'was' ? 106 : 92, top = g.AXIS - tall, hgt = wide ? (frac ? 52 : 40) : frac ? 36 : 28, L = LOOK[k], from = side > 0 ? a : a + w, pole = linePic('pole'), cloth = linePic(`cloth-${k}`);
  const number = (cx: number, cy: number) => `<g font-weight="700">${svgNumber(cx, cy, label, wide ? (frac ? 24 : 23) : frac ? 16 : 17)}</g>`;
  if (pole && cloth) { // the painted flag: its cloth is as wide as its number, and it hangs from an arm when two flags would touch
    const s = tall / pole.h, ch = hgt * (wide ? 1.42 : 1.3), cy = top + pole.top * s + (wide ? 2 : 1), arm = Math.abs(from - x) > 3;
    return `<g class="pinflag ${cls}">${arm ? `<path d="M${x} ${top + 9}H${from}" stroke="#6b431c" stroke-width="${wide ? 7 : 4.5}" stroke-linecap="round"/>` : ''}<image href="${pole.src}" x="${x - pole.x * s}" y="${top + (wide ? 8 : 5)}" width="${pole.w * s}" height="${tall}"/>`
      + `<image href="${cloth.src}" width="${w}" height="${ch}" preserveAspectRatio="none" transform="translate(${from + side * (wide ? 3 : 2)} ${cy + (arm ? -2 : 4)}) scale(${side} 1)"/>${number(from + side * w * 0.45, cy + (arm ? -2 : 4) + ch * 0.51)}</g>`;
  }
  return `<g class="pinflag ${cls}"><path d="M${x} ${g.AXIS}V${top}H${from}" fill="none" stroke="${L.edge}" stroke-width="${wide ? 5 : 3}" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M${from} ${top}h${side * w}l${side * -7} ${hgt / 2}l${side * 7} ${hgt / 2}h${side * -w}z" fill="${L.flag}" stroke="${L.edge}" stroke-width="2" stroke-linejoin="round"/>`
    + `${number(from + (side * (w - 5)) / 2, top + hgt / 2)}<circle cx="${x}" cy="${g.AXIS}" r="${wide ? 8 : 5}" fill="${L.edge}"/></g>`;
}
/** Every flag up so far. Two fly away from each other, and none leaves the picture or covers the other. */
function flags(l: PinLine, ats: (number | null)[], cls = '', g: Geo = PLAIN): string {
  const W = g.W, up = ats.flatMap((at, k) => (at === null ? [] : [{ k, x: xAt(at, g), w: flagWidth(l.targets[k].label, g) }])).sort((p, q) => p.x - q.x || p.k - q.k);
  if (up.length < 2) return up.map((f) => { const left = f.x + f.w > W - 6; return flag(f.k, l.targets[f.k].label, f.x, left ? f.x - f.w : f.x, left ? -1 : 1, cls, g); }).join('');
  const [p, q] = up;
  let pa = Math.max(6, p.x - p.w), qa = Math.min(W - 6 - q.w, q.x);
  if (pa + p.w + 5 > qa) { if (p.x < W / 2) qa = pa + p.w + 5; else pa = qa - p.w - 5; }
  return flag(p.k, l.targets[p.k].label, p.x, pa, -1, cls, g) + flag(q.k, l.targets[q.k].label, q.x, qa, 1, cls, g);
}

/** A little house over a number's real spot, with the number above it. Close ones move apart, each with a line to its own spot. */
function houses(l: PinLine, bull = false): string {
  const at = l.targets.map((t, k) => ({ k, t, x: xOf(l, t.v), hx: xOf(l, t.v) })).sort((a, b) => a.x - b.x || a.k - b.k);
  if (at.length > 1 && at[1].hx - at[0].hx < 52) { const mid = (at[0].x + at[1].x) / 2; at[0].hx = mid - 26; at[1].hx = mid + 26; }
  return at.map(({ k, t, x, hx }) => {
    const y = AXIS - 9, L = LOOK[k];
    // On a bull's-eye the sunflower has the spot to itself [Sean 12/30: "I don't know why some times the number line has a little mushroom house on the bullseye"]:
    // the student's own flag names the number, or, when it says "my guess", the number stands on the pole's other side.
    const own = bull && t.label === t.exact, left = hx + flagWidth(t.label) <= W - 6, up = AXIS - (t.exact.includes('/') ? 56 : 48);
    const name = own ? '' : `<g font-weight="700" class="halo">${svgNumber(bull ? hx + (left ? -1 : 1) * (12 + t.exact.length * 5) : hx, bull ? up - 14 : up, t.exact, 17)}</g>`;
    if (linePic('cottage')) return `<g class="pinhouse">${bull ? '' : stake('cottage', hx, AXIS - 6, 34)}${hx === x ? '' : `<path d="M${hx} ${AXIS - 6}L${x} ${AXIS}" stroke="${INK}" stroke-width="2"/>`}${seed(x, AXIS, 20)}${name}</g>`;
    return `<g class="pinhouse"><path d="M${hx} ${y}L${x} ${AXIS}" stroke="${INK}" stroke-width="2"/>`
      + `<rect x="${hx - 11}" y="${y - 15}" width="22" height="15" fill="#fff3d6" stroke="${INK}" stroke-width="1.6"/><rect x="${hx - 3.5}" y="${y - 9}" width="7" height="9" fill="#8a5a2b"/>`
      + `<path d="M${hx - 15} ${y - 14}L${hx} ${y - 27}L${hx + 15} ${y - 14}z" fill="${L.roof}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`
      + `<circle cx="${x}" cy="${AXIS}" r="5" fill="#2f8a2c" stroke="${INK}" stroke-width="1.4"/>`
      + `<g font-weight="700" class="halo">${svgNumber(hx, y - (t.exact.includes('/') ? 43 : 36), t.exact, 17)}</g></g>`;
  }).join('');
}
const greens = (l: PinLine, g: Geo = PLAIN): string => l.targets.map((t) => {
  const x = xOn(g, l, t.v), r = ((g.X1 - g.X0) * CLOSE.n) / CLOSE.d, a = Math.max(g.X0, x - r), b = Math.min(g.X1, x + r);
  return `<rect class="pingreen" x="${a}" y="${g.AXIS - 13}" width="${b - a}" height="26" rx="6" fill="#a9dd97" fill-opacity=".75"/>`;
}).join('');

/** `up`: more room above, for taller poles over the real spots. */
const wrap = (body: string, cls: string, up = 0) => `<svg viewBox="0 ${-up} ${W} ${H + up}" class="msvg ${cls}" aria-hidden="true"><rect y="${-up}" width="${W}" height="${H + up}" rx="10" fill="#fffdf5"/>${body}</svg>`;

/** The student's own pins, small, while they solve. The scenery stays behind: at this size its numbers would be too small to read. */
export function pinStrip(l: PinLine, ats: number[]): HTMLElement {
  return h('div', { class: 'pinstrip' }, h('small', null, `📍 Your ${l.land ? 'guess' : ats.length > 1 ? 'pins' : 'pin'}`), svg(wrap(axis(l) + flags(l, ats), 'pinsvg')) as unknown as Node);
}

/** What happens on each real spot: the sunflower opens for a bull's-eye, and a ring of leaves for a close guess. */
const flashes = (l: PinLine, ats: number[], g: Geo): string => { const bull = allBull(l, ats), big = g !== PLAIN; return l.targets.map((t, k) => { const x = xOn(g, l, t.v); return bull ? flash('bullseye', x, g.AXIS, big ? 156 : 92) : pinClose(l, k, ats[k]) ? flash('leaves', x, g.AXIS, big ? 160 : 100) : ''; }).join(''); };

/** The real spot is showing: a bull's-eye and a good pin each have a sound, and a far one is quiet [Sean 12/30, 6:16 PM]. */
export function pinCheer(l: PinLine, ats: number[]): void {
  const id = allBull(l, ats) ? 'bull' : l.targets.some((_, k) => pinClose(l, k, ats[k])) ? 'close' : null;
  if (id) setTimeout(() => cue(id), lessMotion() ? 0 : l.scene ? 800 : 320); // as the flower opens
}

/** The finished line: equal parts, the green, the real spots and the student's pins. */
export const pinFigure = (l: PinLine, ats: number[], cls = ''): HTMLElement => {
  const s = l.scene, bull = allBull(l, ats);
  if (s && cls !== 'small') return h('div', { class: `pinfigure scened ${cls} ${bull ? 'bull' : ''}` }, svg(sceneSvg(SCENE, l, s, flags(l, ats, 'was', SCENE), { done: true, big: true, now: s.now, bull }, greens(l, SCENE), flashes(l, ats, SCENE))) as unknown as Node);
  return h('div', { class: `pinfigure ${cls} ${bull ? 'bull' : ''}` }, svg(wrap(axis(l, true) + greens(l) + flags(l, ats, 'was') + flashes(l, ats, PLAIN) + houses(l, bull), 'pinsvg', 12)) as unknown as Node);
};

/** The board: tap (or use the arrow keys) to put each flag up, then pin it. `extra` sits beside the button ("Not now"). */
export function pinBoard(l: PinLine, on: { done: (ats: number[]) => void; extra?: HTMLElement | null; ask?: string; note?: string }): { el: HTMLElement; focus(): void; words: string; fit(box: HTMLElement): void } {
  const ats: (number | null)[] = l.targets.map(() => null), two = l.targets.length > 1, ask = on.ask ?? pinAsk(l), scene = l.scene, g = scene ? SCENE : PLAIN;
  let now = 0, ghost: number | null = null;
  const hook = testHook();
  if (hook) hook.pins = { ends: l.ends, from: g.X0 / g.W, to: g.X1 / g.W, scene: scene?.kind, land: !!l.land, right: l.targets.map((t) => { const s = t.v.sub(l.lo).div(l.hi.sub(l.lo)); return Math.round((s.n * PIN_STEPS) / s.d); }) };
  const board = h('div', { class: 'pinboard', role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': PIN_STEPS, 'aria-label': `Number line from ${l.ends[0]} to ${l.ends[1]}` });
  const chips = two ? l.targets.map((t, k) => h('button', { type: 'button', class: `pinchip k${k}`, on: { click: () => { now = k; draw(); board.focus(); } } }, ...rich(t.name))) : [];
  const go = h('button', { type: 'button', class: 'go big', on: { click: () => finish() } }, scene?.kind === 'scout' ? '🧭 Plant the flag ▶' : two ? '📍 Pin them ▶' : '📍 Pin it ▶');

  function finish(): void {
    if (ats.some((a) => a === null)) return;
    on.done(ats as number[]);
  }
  function draw(): void {
    const ghosted = ghost !== null && ats[now] === null ? `<g opacity=".45">${flags(l, l.targets.map((_, k) => (k === now ? ghost : null)), '', g)}</g>` : '';
    if (!scene) board.innerHTML = wrap(axis(l) + ghosted + flags(l, ats), 'pinsvg');
    else { // the scene is drawn once; only the flags are drawn again as the student looks for the spot
      if (!board.firstElementChild) board.innerHTML = sceneSvg(SCENE, l, scene, '<g class="flagsup"></g>', { done: false });
      board.querySelector('.flagsup')!.innerHTML = ghosted + flags(l, ats, '', g);
    }
    go.disabled = ats.some((a) => a === null);
    chips.forEach((c, k) => { c.classList.toggle('on', k === now); c.classList.toggle('set', ats[k] !== null); c.setAttribute('aria-pressed', String(k === now)); });
    const at = ats[now], v = at === null ? null : pinValue(l, at);
    board.setAttribute('aria-valuenow', String(at ?? PIN_STEPS / 2));
    board.setAttribute('aria-valuetext', `${l.targets[now].name}: ${v === null ? 'not placed yet' : l.decimal ? v.toDecimal() : `${at} hundredths of the way along`}`);
  }
  const put = (at: number) => { ats[now] = Math.max(0, Math.min(PIN_STEPS, at)); ghost = null; draw(); };
  const stepAt = (e: PointerEvent) => { const b = board.querySelector('svg')!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * g.W; return Math.max(0, Math.min(PIN_STEPS, Math.round(((x - g.X0) / (g.X1 - g.X0)) * PIN_STEPS))); };
  let held = false;
  board.addEventListener('pointerdown', (e) => { held = true; try { board.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in tests */ } put(stepAt(e)); });
  board.addEventListener('pointermove', (e) => { if (held) put(stepAt(e)); else if (ats[now] === null) { ghost = stepAt(e); draw(); } });
  board.addEventListener('pointerleave', () => { if (ghost !== null) { ghost = null; draw(); } });
  /** Dust where the flag went in. */
  const puff = (at: number) => { const s = board.querySelector('svg'); s?.querySelector('.flashbox')?.remove(); s?.insertAdjacentHTML('beforeend', flash('puff', xAt(at, g), g.AXIS - (scene ? 14 : 9), scene ? 120 : 78)); };
  const release = () => { if (!held) return; held = false; const at = ats[now]; if (at !== null) cue('pin', now + 1); const next = ats.findIndex((a) => a === null); if (next >= 0) { now = next; draw(); } if (at !== null) puff(at); }; // the next number's turn
  board.addEventListener('pointerup', release);
  board.addEventListener('pointercancel', release);
  board.addEventListener('keydown', (e) => {
    const from = ats[now] ?? PIN_STEPS / 2, by: Record<string, number> = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, PageDown: from - 10, PageUp: from + 10, Home: 0, End: PIN_STEPS };
    if (e.key in by) { e.preventDefault(); put(by[e.key]); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (ats[now] === null) put(PIN_STEPS / 2);
    cue('pin', now + 1);
    const next = ats.findIndex((a) => a === null);
    if (next >= 0) { now = next; draw(); } else if (e.key === 'Enter') go.focus();
  });
  draw();
  const stands = (scene?.marks ?? []).map((m) => (m.pic === 'pad' || m.pic === 'plank' ? `There’s a mark at ${m.label} ${m.note}.` : `${m.note} ${m.pic === 'pack' && m.n !== 1 ? 'are' : 'is'} at ${m.label}.`)).join(' ');
  const words = `${ask} ${on.note ?? (scene?.kind === 'lot' ? '' : 'It’s a best guess: you’ll see the real spot after you solve it. ')} The line goes from ${l.ends[0]} to ${l.ends[1]}. ${stands}`.trim();
  const el = h('div', { class: `pinbox ${scene ? 'scened' : ''}` },
    h('div', { class: 'pinhead' }, h('p', null, '📍 ', ...rich(two ? 'Where do they live? Tap a spot for each.' : ask)), two ? h('div', { class: 'pinchips', role: 'group', 'aria-label': 'Which number to place' }, ...chips) : null, speaker(() => words, 'Read this aloud'), scene ? h('div', { class: 'pingo' }, on.extra ?? null, go) : null),
    scene && scene.kind !== 'lot' ? h('p', { class: 'note' }, `Best guess. ${scene.kind === 'scout' ? 'The mist lifts' : 'You’ll see the real spot'} after you solve it.`) : null,
    board,
    scene ? null : h('div', { class: 'cardbtns' }, go, on.extra ?? null, h('p', { class: 'note' }, on.note ?? 'Best guess. You’ll see the real spot after you solve it.')));
  /** A long story leaves the scene less room: it gets smaller all over, so its numbers and taps still line up. */
  const fit = (box: HTMLElement) => { const over = box.scrollHeight - box.clientHeight, b = board.getBoundingClientRect(), tall = board.offsetHeight; if (scene && over > 1 && tall && b.height) board.style.width = `${Math.max(60, Math.floor((100 * (tall - over)) / tall))}%`; };
  return { el, focus: () => board.focus(), words, fit };
}
