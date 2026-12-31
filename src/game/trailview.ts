/**
 * Verde · drawing the lines that lie in the world (M4c, trail.ts): Rusty's trail through the mist, the building site, Cornelius's
 * shelf, and a building or a spell on its way. All of it is paintings the game already has, plus a little coded drawing; pinview.ts
 * draws the flags and asks for the tap. Every number comes from pins.ts and trail.ts; where things sit in pixels is drawing only.
 *
 * Nothing blurs or filters: a school Chromebook draws 30 pictures a second, and animated filters stall it. Mist is soft circles that slide.
 */
import { art, buildingPic, linePic, unitFrame } from './art';
import { esc, svgNumber } from './fracs';
import type { Landmark, PinLine, PinScene } from './pins';
import type { Q } from '../math/rational';
import type { UnitId } from './army';
import type { PicId } from './scenes';

export interface Geo { W: number; H: number; X0: number; X1: number; AXIS: number }
export const SCENE: Geo = { W: 960, H: 258, X0: 70, X1: 890, AXIS: 180 };
const INK = '#2a1d05', n1 = (x: number) => Math.round(x * 10) / 10;
/** Where a number sits, in pixels (drawing only). */
export const xOn = (g: Geo, l: PinLine, v: Q): number => { const s = v.sub(l.lo).div(l.hi.sub(l.lo)); return g.X0 + ((g.X1 - g.X0) * s.n) / s.d; };
const part = (l: PinLine, v: Q): number => { const s = v.sub(l.lo).div(l.hi.sub(l.lo)); return Math.max(0, Math.min(1, s.n / s.d)); };

/* ---- Sean's paintings for the line (M4d): the path it lies on, pegs, posts, and the flashes */

export type PathId = 'rod' | 'dirt' | 'stone' | 'shelf';
const pathOf = (s: PinScene): PathId => (s.kind === 'scout' ? 'dirt' : s.kind === 'shelf' || (s.kind === 'lot' && !s.building) ? 'shelf' : 'stone');
/** The path from one end of the line to the other, its caps a little past both ends. */
export function pathPic(g: Geo, id: PathId): string {
  const p = linePic(id);
  return p ? `<image href="${p.src}" x="${n1((g.X0 + g.X1 - p.w) / 2)}" y="${n1(g.AXIS - p.at)}" width="${p.w}" height="${p.h}"/>` : '';
}
/** Something standing on the line at x: a peg for a mark, a post for an end. Its foot is on the line, and its middle is on the number. */
export function stake(name: string, x: number, y: number, tall?: number): string {
  const p = linePic(name);
  if (!p) return '';
  const k = tall ? tall / p.h : 1;
  return `<image href="${p.src}" x="${n1(x - p.x * k)}" y="${n1(y - p.h * k)}" width="${n1(p.w * k)}" height="${n1(p.h * k)}"/>`;
}
/** A short film from a strip of frames, in a square round (x, y). It plays once, on clock time (style.css); with less motion it shows its best frame, or nothing. */
export function flash(name: 'bullseye' | 'leaves' | 'puff', x: number, y: number, size: number): string {
  const p = linePic(name);
  if (!p) return name === 'bullseye' ? rings(x, y) : '';
  return `<svg class="flashbox" x="${n1(x - size / 2)}" y="${n1(y - size / 2)}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><image class="flash ${name}" style="--c:${size}px" href="${p.src}" width="${size * p.n}" height="${size}" preserveAspectRatio="none"/></svg>`;
}
/** Rings and sparkles round a bull's-eye, until its painting has loaded. */
const rings = (x: number, y: number): string => `<g class="pbull" transform="translate(${n1(x)} ${n1(y)})">${[30, 20, 10].map((r, i) => `<circle r="${r}" fill="none" stroke="${['#ffd45e', '#fff3c4', '#ffb01f'][i]}" stroke-width="4"/>`).join('')}${Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * 2 * i) / 10; return `<path class="pspark" d="M${n1(Math.cos(a) * 38)} ${n1(Math.sin(a) * 38)}L${n1(Math.cos(a) * 58)} ${n1(Math.sin(a) * 58)}" stroke="#ffe48a" stroke-width="5" stroke-linecap="round"/>`; }).join('')}</g>`;
/** The seed that glows where a number really is. */
export const seed = (x: number, y: number, tall = 30): string => { const p = linePic('seed'); return p ? `<image href="${p.src}" x="${n1(x - (p.w / p.h) * tall / 2)}" y="${n1(y - tall / 2)}" width="${n1((p.w / p.h) * tall)}" height="${tall}"/>` : `<circle cx="${n1(x)}" cy="${y}" r="7" fill="#2f8a2c" stroke="#fff" stroke-width="2.5"/>`; };
/** The line itself, over its path: dark round light, so it shows on wood, dirt and stone. */
export const lineOn = (x0: number, x1: number, y: number, wide = 1): string => `<path d="M${x0} ${y}H${x1}" stroke="${INK}" stroke-width="${7 * wide}" stroke-linecap="round"/><path d="M${x0} ${y}H${x1}" stroke="#fff3d6" stroke-width="${3 * wide}" stroke-linecap="round"/>`;

/** A painted unit standing on (x, y), or its little picture. */
function stand(unit: UnitId, x: number, y: number, tall: number, icon = '❔'): string {
  const f = unitFrame(unit, 'stand');
  if (!f) return `<text x="${n1(x)}" y="${n1(y - 4)}" text-anchor="middle" font-size="${Math.round(tall * 0.7)}">${icon}</text>`;
  const k = Math.min(tall / f.h, (tall * 1.35) / f.w);
  return `<image href="${f.src}" x="${n1(x - f.ax * k)}" y="${n1(y - f.ay * k)}" width="${n1(f.w * k)}" height="${n1(f.h * k)}"/>`;
}
/** So many of one unit, close together: more of them make a bigger crowd, up to six drawn. The number is always written under it. */
export function pack(unit: UnitId, n: number, x: number, y: number, tall: number): string {
  const k = Math.max(1, Math.min(6, n)), t = tall * (k > 3 ? 0.8 : k > 1 ? 0.88 : 1), step = t * 0.42;
  const front = Math.ceil(k / 2), back = k - front;
  const row = (many: number, dy: number, off: number) => Array.from({ length: many }, (_, i) => stand(unit, x + (i - (many - 1) / 2) * step * 1.5 + off, y + dy, t)).join('');
  return row(back, -t * 0.24, back === front ? step * 0.6 : 0) + row(front, 0, 0);
}

/**
 * A slab of stone or a blueprint square whose area is its number: four times the number, twice the side. No squares are ruled on it,
 * because a student would count them, and 16 squares over "10 square yards" would be wrong.
 */
const slab = (x: number, y: number, side: number, real: boolean): string => {
  const e = Math.min(5, side * 0.12), inner = side - 2 * e, dark = real ? '#8f8573' : '#9fc0e8';
  return `<g transform="translate(${n1(x - side / 2)} ${n1(y - side)})"><rect width="${n1(side)}" height="${n1(side)}" rx="3" fill="${real ? '#cfc6b4' : '#2f5f9e'}" stroke="${real ? '#5d5344' : '#d8e8fb'}" stroke-width="2.5"/>`
    + (real ? `<path d="M${n1(e)} ${n1(side - e)}V${n1(e)}H${n1(side - e)}" stroke="#efe8da" stroke-width="2" fill="none"/><path d="M${n1(side * 0.3)} ${n1(side * 0.42)}l${n1(side * 0.16)} ${n1(side * 0.1)}M${n1(side * 0.58)} ${n1(side * 0.7)}l${n1(side * 0.2)} ${n1(-side * 0.06)}" stroke="${dark}" stroke-width="1.6"/>`
      : `<rect x="${n1(e)}" y="${n1(e)}" width="${n1(inner)}" height="${n1(inner)}" stroke="${dark}" stroke-width="1.4" stroke-dasharray="5 4" fill="none"/>`) + '</g>';
};
/** A plank laid along the line from 0 to its number: its length is the number. */
const plank = (g: Geo, x: number, real: boolean, y = g.AXIS - 40): string =>
  `<g><rect x="${g.X0}" y="${y}" width="${n1(x - g.X0)}" height="22" rx="3" fill="${real ? '#c98f4c' : '#8fb0d8'}" stroke="${real ? '#6b4318' : '#2f5f9e'}" stroke-width="2.5"/><path d="M${g.X0 + 8} ${y + 7}H${n1(x - 10)}M${g.X0 + 16} ${y + 14}H${n1(x - 18)}" stroke="${real ? '#96632b' : '#5d86bb'}" stroke-width="1.4"/><path d="M${n1(x)} ${y + 22}V${g.AXIS}" stroke="${INK}" stroke-width="1.6" stroke-dasharray="4 4"/></g>`;
/** A flask on the shelf, filled as far along as its number. */
export function flask(x: number, y: number, full: number, tall = 92): string {
  const k = tall / 92, top = -20 - 46 * full, w = 20 + 10 * (full > 0.1 ? 1 : 0);
  return `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(k * 100) / 100})">${full > 0.02 ? `<circle cx="0" cy="-32" r="${n1(34 + 20 * full)}" fill="url(#pglow)" opacity="${n1(0.25 + 0.65 * full)}"/>` : ''}`
    + `<path d="M-9 -88h18v26c0 8 24 22 24 44c0 14 -9 18 -20 18h-26c-11 0 -20 -4 -20 -18c0 -22 24 -36 24 -44z" fill="#f2f6ff" fill-opacity=".28" stroke="#f4f0ff" stroke-width="3"/>`
    + (full > 0.02 ? `<clipPath id="fl${Math.round(x)}"><path d="M-7 -86h14v26c0 8 24 22 24 42c0 12 -8 16 -18 16h-26c-10 0 -18 -4 -18 -16c0 -20 24 -34 24 -42z"/></clipPath><g clip-path="url(#fl${Math.round(x)})"><rect x="-40" y="${n1(top)}" width="80" height="90" fill="#8f5bff"/><ellipse cx="0" cy="${n1(top)}" rx="${w}" ry="4.5" fill="#c7a6ff"/></g>` : '')
    + `<path d="M-12 -88h24" stroke="#f4f0ff" stroke-width="5" stroke-linecap="round"/><path d="M-17 -30c1 -8 5 -13 9 -18" stroke="#fff" stroke-opacity=".7" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
}
/** A spell gathering: a dim ball at 0, and a blazing one once it's charged. */
const orb = (x: number, y: number, full: number): string => `<g transform="translate(${n1(x)} ${n1(y)})"><circle r="${n1(30 + 34 * full)}" cy="-44" fill="url(#pglow)" opacity="${n1(0.1 + 0.9 * full)}"/><circle r="27" cy="-44" fill="url(#porb)" opacity="${n1(0.35 + 0.65 * full)}" stroke="#e9dcff" stroke-width="2"/><path d="M-20 -4h40l-7 -12h-26z" fill="#c9962f" stroke="#6b4a12" stroke-width="2"/></g>`;

/** An empty lot, staked out with rope. */
const stakes = (x: number, y: number): string => `<g stroke-linecap="round" fill="none"><path d="M${x - 40} ${y - 8}v-22M${x + 40} ${y - 8}v-22M${x - 26} ${y - 34}v-20M${x + 26} ${y - 34}v-20" stroke="#7a4f22" stroke-width="5"/><path d="M${x - 40} ${y - 26}H${x + 40}L${x + 26} ${y - 50}H${x - 26}Z" stroke="#f3e6c2" stroke-width="2.5"/></g>`;
/** A people's building as it looks with this much done, standing on (x, y). */
function house(s: PinScene, x: number, y: number, tall: number, stage?: 1 | 2 | 3): string {
  const p = s.people && s.building ? buildingPic(s.people, s.building as PicId, stage) ?? buildingPic(s.people, s.building as PicId) : null;
  if (!p) return `<text x="${x}" y="${y - 8}" text-anchor="middle" font-size="${Math.round(tall * 0.7)}">${stage ? '🔨' : '🏠'}</text>`;
  const k = Math.min(tall / p.h, (tall * 1.5) / p.w);
  return `<image href="${p.src}" x="${n1(x - (p.w * k) / 2)}" y="${n1(y - p.h * k)}" width="${n1(p.w * k)}" height="${n1(p.h * k)}"/>`;
}

/** A landmark's number, and what it is: under a decimal, or beside a fraction, past its whole number if it has one. */
const sign = (x: number, y: number, text: string, note: string, size: number, look = ''): string => svgNumber(x, y, text, size, `mlabel halo ${look}`) + (note ? `<text x="${n1(x + (text.includes('/') ? size * (0.8 + (text.includes(' ') ? 0.1 + 0.3 * text.indexOf(' ') : 0)) : 0))}" y="${n1(y + size * (text.includes('/') ? 0.25 : 1.1))}" text-anchor="${text.includes('/') ? 'start' : 'middle'}" font-size="${Math.round(size * 0.74)}" class="mlabel halo">${esc(note)}</text>` : '');

/** What a landmark, or the real answer, looks like at its number. */
function thing(g: Geo, l: PinLine, s: PinScene, m: { v: Q; pic: Landmark['pic']; unit?: UnitId; n?: number }, real: boolean): string {
  const x = xOn(g, l, m.v), y = g.AXIS - 7;
  if (m.pic === 'pad') return slab(x, y, 118 * Math.sqrt(Math.max(0.004, part(l, m.v))), real);
  if (m.pic === 'plank') return plank(g, x, real, real ? g.AXIS - 74 : g.AXIS - 40);
  return pack(m.unit!, m.n ?? 1, x, y, real ? 84 : 66);
}

/** The painting (or the coded ground) the line lies on. */
function ground(g: Geo, s: PinScene): string {
  if (s.kind === 'shelf' || (s.kind === 'lot' && !s.building)) {
    const stars = [[80, 40], [190, 84], [300, 30], [420, 70], [560, 36], [660, 90], [760, 44], [880, 78], [500, 110], [130, 120]];
    return `<rect width="${g.W}" height="${g.H}" fill="#2a1a4d"/><rect width="${g.W}" height="${g.AXIS}" fill="url(#pstudy)"/>${stars.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.8 : 2.8}" fill="#ffe9a8" opacity=".8"/>`).join('')}`
      + (linePic('shelf') ? `<rect x="0" y="${g.AXIS + 14}" width="${g.W}" height="${g.H}" fill="#1c1136"/>` : `<rect x="0" y="${g.AXIS - 6}" width="${g.W}" height="20" fill="#8a5a2b"/><rect x="0" y="${g.AXIS - 6}" width="${g.W}" height="5" fill="#b27a3f"/><rect x="0" y="${g.AXIS + 14}" width="${g.W}" height="${g.H}" fill="#1c1136"/>`);
  }
  const src = s.kind === 'scout' ? art().battle?.[s.field ?? 'meadow'] ?? art().battle?.meadow : s.people ? art().towns?.[s.people] : undefined;
  const wide = s.kind === 'scout' ? 1196 : 1536, high = s.kind === 'scout' ? 660 : 627, tall = (g.W * high) / wide;
  return `<rect width="${g.W}" height="${g.H}" fill="#8db34a"/><rect width="${g.W}" height="70" fill="#bfe0ec"/>${src ? `<image href="${src}" x="0" y="${s.kind === 'scout' ? 0 : n1(g.H - tall + 60)}" width="${g.W}" height="${n1(tall)}" preserveAspectRatio="none"/>` : ''}`;
}
/** The path the numbers lie on, and the line itself. */
const path = (g: Geo, s: PinScene): string => pathPic(g, pathOf(s)) || (s.kind === 'shelf' || (s.kind === 'lot' && !s.building) ? '' : `<path d="M-10 ${g.AXIS + 2}C200 ${g.AXIS - 5} 420 ${g.AXIS + 8} 620 ${g.AXIS + 1}S900 ${g.AXIS - 2} ${g.W + 10} ${g.AXIS + 3}" stroke="#9a7440" stroke-width="30" fill="none" opacity=".9"/><path d="M-10 ${g.AXIS + 1}C200 ${g.AXIS - 6} 420 ${g.AXIS + 7} 620 ${g.AXIS}S900 ${g.AXIS - 3} ${g.W + 10} ${g.AXIS + 2}" stroke="#d9b478" stroke-width="22" fill="none"/>`);

const light = (s: PinScene) => s.kind === 'shelf' || (s.kind === 'lot' && !s.building);
export const inkOf = (s: PinScene): string => (light(s) ? '#fff3d6' : INK);

const DEFS = `<defs><radialGradient id="pmist"><stop offset="0" stop-color="#fff" stop-opacity=".97"/><stop offset=".55" stop-color="#f4f8fb" stop-opacity=".82"/><stop offset="1" stop-color="#eef4f8" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="pglow"><stop offset="0" stop-color="#e2c8ff" stop-opacity=".95"/><stop offset=".5" stop-color="#a873ff" stop-opacity=".5"/><stop offset="1" stop-color="#a873ff" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="porb" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#c79bff"/><stop offset="1" stop-color="#5a2fb0"/></radialGradient>`
  + `<linearGradient id="pstudy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241442"/><stop offset="1" stop-color="#4a2f7d"/></linearGradient></defs>`;
/** The mist over the trail: soft circles that drift. It covers the whole line, so where it's thick says nothing. */
export const mist = (g: Geo, clearing: boolean): string => `<g class="pmist ${clearing ? 'clearing' : ''}">${[[90, 112, 190], [260, 92, 210], [430, 122, 200], [600, 96, 215], [770, 118, 205], [900, 98, 180]].map(([x, y, r], i) => `<ellipse class="pm${i % 2}" cx="${x}" cy="${y}" rx="${r}" ry="${n1(r * 0.36)}" fill="url(#pmist)"/>`).join('')}</g>`;

export interface Look { done: boolean; big?: boolean; bull?: boolean; now?: 1 | 2 | 3 | null } // bull: the sunflower is open on the spot, so nothing else stands on it
/** The whole scene but the flags: the ground, the line, what stands on it, and, once it's settled, what was really there. */
export function sceneSvg(g: Geo, l: PinLine, s: PinScene, flagsSvg: string, look: Look, greens = '', rings = ''): string {
  const ink = inkOf(s), size = look.big ? 30 : 25, id = pathOf(s), painted = !!linePic(id), y = g.AXIS + (painted ? 38 : look.big ? 32 : 30), scout = s.kind === 'scout';
  let axis = painted ? lineOn(g.X0 - 10, g.X1 + 10, g.AXIS) : `<path d="M${g.X0 - 16} ${g.AXIS}H${g.X1 + 16}" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`;
  for (const x of [g.X0, g.X1]) axis += painted && (scout || s.kind === 'yard') ? stake(`post-${id}`, x, g.AXIS + 5) : painted ? stake(`peg-${id}`, x, g.AXIS + 6, 26) : `<path d="M${x} ${g.AXIS - 13}v26" stroke="${ink}" stroke-width="4"/>`;
  const taken: number[] = [g.X0, g.X1, ...(look.done ? l.targets.map((t) => xOn(g, l, t.v)) : [])];
  const near = (x: number, d: number) => taken.some((t) => Math.abs(t - x) < d);
  if (look.done && !s.marks.length) for (const m of l.marks.slice(1, -1)) { const x = xOn(g, l, m.v); axis += `${painted ? stake(`peg-${id}`, x, g.AXIS + 6) : `<path d="M${n1(x)} ${g.AXIS - 7}v14" stroke="${ink}" stroke-width="2"/>`}${near(x, look.big ? 64 : 46) || (l.marks.length > 9 && m.label.includes('/')) ? '' : sign(x, y - 2, m.label, '', size * 0.74, light(s) ? 'pale' : '')}`; }
  for (const m of s.marks) { const x = xOn(g, l, m.v); axis += `<path d="M${n1(x)} ${g.AXIS - 10}v20" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M${n1(x)} ${g.AXIS - 10}v20" stroke="#fff3d6" stroke-width="4" stroke-linecap="round"/>`; }
  const labels = [[g.X0, l.ends[0]], [g.X1, l.ends[1]]].map(([x, t]) => sign(x as number, y, t as string, '', size, light(s) ? 'pale' : '')).join('')
    + s.marks.map((m) => { const x = xOn(g, l, m.v), hidden = look.done && l.targets.some((t) => Math.abs(xOn(g, l, t.v) - x) < (look.big ? 118 : 88)); return hidden ? '' : sign(x, y, m.label, m.note, size * 0.88, m.pic === 'army' ? 'armylab' : ''); }).join('');
  // the ends of a shelf or a lot show what 0 and all of it look like
  const candles = painted && id === 'shelf' ? stake('post-shelf', 15, g.AXIS + 2, 84) + stake('post-shelf', g.W - 15, g.AXIS + 2, 84) : '';
  const ends = candles + (s.kind === 'shelf' ? flask(g.X0, g.AXIS - 5, 0) + flask(g.X1, g.AXIS - 5, 1) : s.kind !== 'lot' ? '' : s.building ? stakes(g.X0 + 6, g.AXIS - 6) + house(s, g.X1 - 12, g.AXIS - 4, 126) : orb(g.X0, g.AXIS - 5, 0) + orb(g.X1, g.AXIS - 5, 1));
  const stood = s.marks.map((m) => { const over = look.done && l.targets.some((t) => Math.abs(xOn(g, l, t.v) - xOn(g, l, m.v)) < 70) && m.pic !== 'army'; return `<g class="pmark" ${over ? 'opacity=".35"' : ''}>${thing(g, l, s, m, false)}</g>`; }).join('');
  const real = !look.done ? '' : l.targets.map((t, k) => {
    const x = xOn(g, l, t.v), w = s.who?.[k], up = l.targets.length > 1 && Math.abs(xOn(g, l, l.targets[0].v) - xOn(g, l, l.targets[1].v)) < 96 ? (t.v.lt(l.targets[1 - k].v) || (t.v.eq(l.targets[1 - k].v) && !k) ? -46 : 46) : 0;
    const body = scout && w ? pack(w.unit, w.n, x + up, g.AXIS - 7, 84)
      : s.kind === 'shelf' ? flask(x, g.AXIS - 5, part(l, t.v), 108) : s.kind === 'lot' ? (s.building ? house(s, x, g.AXIS - 4, 104, look.now ?? 1) : orb(x, g.AXIS - 5, part(l, t.v)))
        : s.unit ? thing(g, l, s, { v: t.v, pic: s.unit === 'area' ? 'pad' : 'plank' }, true) : look.bull ? '' : linePic('cottage') ? stake('cottage', x + up, g.AXIS - 4, 70) : `<g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M${n1(x - 19)} ${g.AXIS - 34}h38v26h-38z" fill="#fff3d6"/><path d="M${n1(x - 6)} ${g.AXIS - 24}h12v16h-12z" fill="#8a5a2b"/><path d="M${n1(x - 27)} ${g.AXIS - 33}L${n1(x)} ${g.AXIS - 58}L${n1(x + 27)} ${g.AXIS - 33}z" fill="#c65d10"/></g>`;
    const lab = `<g class="plab">${svgNumber(x + up, y + (t.exact.includes('/') ? 6 : 2), t.exact, size * 1.12, `mlabel halo reallab ${light(s) ? 'pale' : ''}`)}</g>`;
    return `<g class="preal" style="--k:${k}">${body}${up ? `<path d="M${n1(x + up)} ${g.AXIS + 14}L${n1(x)} ${g.AXIS}" stroke="${ink}" stroke-width="2"/>` : ''}${seed(x, g.AXIS)}${lab}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${g.W} ${g.H}" class="msvg pscene ${s.kind} ${light(s) ? 'dusk' : ''}" aria-hidden="true">${DEFS}${ground(g, s)}${path(g, s)}${scout && !look.done ? mist(g, false) : ''}${greens}${ends}${stood}${axis}${labels}${scout && look.done ? mist(g, true) : ''}${rings}${real}${flagsSvg}</svg>`;
}
