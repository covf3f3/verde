/**
 * Verde · drawing story plans (M4d, plans.ts): the pictures and sentences a student picks from, the spots the story's numbers go in, and
 * Hank's market stall. The pieces are wooden, and they're dragged into place (puzzle.ts).
 *
 * [Sean 12/30, 10:00 AM: "Have the game provide the visuals to pair with the story math. Even better if we can use concrete game assets to
 * represent different things and help students form those mental connections in that way"]. So a story about logs is drawn with logs, a
 * share always has someone taking one part of it, and equal groups always come in crates.
 *
 * **A picture never says the answer.** "How many fit" shows the whole amount uncut, with one group beside it, because drawing the pieces in
 * would be counting them for the student. Before the numbers are in, a split is drawn in four, or in the story's own whole number once that's
 * showing (in the wrong choices, too, so it gives nothing away). Too many to draw is said in words, "and 53 more". No filters or blurs.
 */
import { art, courtPortrait, folkPic, silverLeaf, unitFrame } from './art';
import type { Advisor } from './mathmove';
import { H as STAGE_H, h, stageScale } from './dom';
import { rich, svgNumber } from './fracs';
import { speaker, testHook } from './ui';
import { Q } from '../math/rational';
import type { PeopleId } from './data';
import { CARGO_NAME, cargoOf, cargoPic, stallOf, stallSvg, type CargoId, type Rect } from './cargo';
import { puzzle, type Puzzle } from './puzzle';
import { flash } from './trailview';
import { bigEquation, flashEquation } from './bigeq';
import { opHit } from './kit';
import { shapeEl, shapeSvg } from './shapes';
import { KINDS, OPS, OP_WORD, outcomeOf, placedRight, shapesOf, type Built, type Carts, type Form, type KindId, type Op, type PlanAsk, type Stuff, type Told } from './plans';

const INK = '#2a1d05', n1 = (x: number) => Math.round(x * 10) / 10;
/** The class chart's own colors for the four operations (models.ts). */
const OPC: Record<Op, string> = { '+': '#ff9a76', '−': '#b3abff', '×': '#ffe27a', '÷': '#86ead9' };
const val = (x: string): number => { const q = Q.parse(x); return q ? q.n / q.d : 1; }; // drawing only

/* ---------------------------------------------------------------- the goods */

const pic = (name: string): string | undefined => art().icons?.[name];
const ICON: Partial<Record<Stuff, string>> = { wood: 'wood', stone: 'stone', coin: 'gold', food: 'food', time: 'sun' };
/** The little thing that says what a bar is made of. */
function token(stuff: Stuff, x: number, y: number, s: number): string {
  if (stuff === 'troops') { const f = unitFrame('squirrel', 'stand'); if (f) { const k = Math.min(s / f.h, s / f.w) * 1.15; return `<image href="${f.src}" x="${n1(x + (s - f.w * k) / 2)}" y="${n1(y + s - f.h * k)}" width="${n1(f.w * k)}" height="${n1(f.h * k)}"/>`; } }
  const src = ICON[stuff] && pic(ICON[stuff]!);
  if (src) return `<image href="${src}" x="${n1(x)}" y="${n1(y)}" width="${s}" height="${s}"/>`;
  if (stuff === 'drink') return `<path d="M${n1(x + s * 0.36)} ${n1(y + 1)}h${n1(s * 0.28)}v${n1(s * 0.3)}l${n1(s * 0.24)} ${n1(s * 0.5)}q${n1(s * 0.04)} ${n1(s * 0.16)} ${n1(-s * 0.14)} ${n1(s * 0.16)}h${n1(-s * 0.48)}q${n1(-s * 0.18)} 0 ${n1(-s * 0.14)} ${n1(-s * 0.16)}l${n1(s * 0.24)} ${n1(-s * 0.5)}z" fill="#b98cf0" stroke="${INK}" stroke-width="1.6"/>`;
  return '';
}
const FACE: Record<Stuff, [string, string]> = { wood: ['#d39a57', '#8a5a2b'], stone: ['#c9c4b8', '#7d776a'], coin: ['#ffd766', '#b07c12'], food: ['#efcf98', '#a9793a'], drink: ['#cfa8f5', '#7a4bb8'], rope: ['#e0b979', '#96692c'], troops: ['#a9d59a', '#3f7d43'], time: ['#9cc4ee', '#3f6ea8'], plain: ['#f0dfb4', '#a5803a'] };
/** A bar of the story's goods. Its length is an amount; nothing on it can be counted. */
function bar(x: number, y: number, w: number, hh: number, stuff: Stuff, o: { gone?: boolean; pale?: boolean; icon?: boolean } = {}): string {
  const [a, b] = FACE[stuff];
  if (o.gone) return `<rect x="${n1(x)}" y="${y}" width="${n1(w)}" height="${hh}" rx="5" fill="#fffaf0" stroke="${INK}" stroke-width="2.2" stroke-dasharray="6 5"/>`;
  let s = `<rect x="${n1(x)}" y="${y}" width="${n1(w)}" height="${hh}" rx="5" fill="${o.pale ? '#fbf2dc' : a}" stroke="${INK}" stroke-width="2.2"/>`;
  if (!o.pale) {
    s += `<path d="M${n1(x + 4)} ${y + 5}h${n1(Math.max(0, w - 8))}" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>`;
    if (stuff === 'wood') s += `<path d="M${n1(x + 8)} ${y + hh * 0.42}h${n1(w * 0.42)}M${n1(x + w * 0.4)} ${n1(y + hh * 0.72)}h${n1(w * 0.45)}" stroke="${b}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
    else if (stuff === 'rope') s += `<path d="M${n1(x + 5)} ${n1(y + hh * 0.33)}q${n1(w / 4)} -5 ${n1((w - 10) / 2)} 0t${n1((w - 10) / 2)} 0M${n1(x + 5)} ${n1(y + hh * 0.7)}q${n1(w / 4)} 5 ${n1((w - 10) / 2)} 0t${n1((w - 10) / 2)} 0" stroke="${b}" stroke-width="2" fill="none"/>`;
    else if (stuff === 'drink') s += `<path d="M${n1(x + 3)} ${n1(y + hh - 8)}q${n1(w / 4)} -5 ${n1((w - 6) / 2)} 0t${n1((w - 6) / 2)} 0" stroke="${b}" stroke-width="2" fill="none"/>`;
    else s += `<path d="M${n1(x + 4)} ${y + hh - 5}h${n1(Math.max(0, w - 8))}" stroke="${b}" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>`;
    if (o.icon && w > 96) s += token(stuff, x + 7, y + hh / 2 - 12, 24);
  }
  return s;
}

/* ---------------------------------------------------------------- one picture */

export interface Look {
  stuff: Stuff; people?: PeopleId;
  put?: [string | null, string | null]; // what's in each spot
  live?: boolean; // the spots can be tapped, and say what goes in them
  scale?: boolean; // the numbers are in: draw it to scale
  answer?: string; // in place of the question mark
  small?: boolean; // on a wagon's side: its words are bigger, so they can still be read
  n?: number; // how many equal parts to draw before the numbers are in: the story's own whole number, once it's showing, in every picture alike
}
const W = 340, H = 154, X = 16, L = 308;

/** What goes in an empty spot, on two lines when it's a narrow one. */
function named(full: string, cx: number, cy: number, w: number): string {
  const name = w < 56 ? full.replace(/^how much /, '') : full, words = name.split(' '), two = name.length * 5.6 > w - 8 && words.length > 1, half = Math.ceil(words.length / 2);
  return (two ? [words.slice(0, half), words.slice(half)] : [words]).map((l, i) => `<text x="${n1(cx)}" y="${n1(cy + (two ? -2.4 + i * 11.4 : 3.8))}" text-anchor="middle" font-size="${two ? 10.4 : 11}" font-weight="700" fill="#3a2208">${l.join(' ')}</text>`).join('');
}
/** A spot for a number: dashed and empty, or with the number in it. */
function spot(o: Look, k: 0 | 1, name: string, cx: number, cy: number, w = 62): string {
  const hh = 32, x = n1(cx - w / 2), y = n1(cy - hh / 2), v = o.put?.[k], frac = !!v?.includes('/');
  const inside = v ? `<rect x="${x}" y="${y}" width="${n1(w)}" height="${hh}" rx="6" fill="#ffe9a8" stroke="${INK}" stroke-width="2"/><g font-weight="700">${svgNumber(n1(cx), n1(cy), v, frac ? 15 : Math.min(18, (w * 1.5) / Math.max(4, v.length)))}</g>`
    : o.live ? `<rect x="${x}" y="${y}" width="${n1(w)}" height="${hh}" rx="8" fill="#c79a5f" stroke="#7a4c20" stroke-width="2"/><path d="M${n1(x + 5)} ${n1(y + 4)}h${n1(w - 10)}" stroke="#7a4c20" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>${named(name, cx, cy + 1, w)}`
      : `<rect x="${x}" y="${y}" width="${n1(w)}" height="${hh}" rx="6" fill="#fffdf4" stroke="#8a5a00" stroke-width="2" stroke-dasharray="5 4"/>`;
  return `<g class="pspot ${v ? 'full' : ''}" ${o.live && !v ? `data-spot="${k}" data-slot="s${k}" role="button" tabindex="0" aria-label="Empty spot: ${name}"` : ''}>${inside}</g>${o.live && v ? `<g class="snapburst2">${flash('leaves', cx, cy, 110)}</g>` : ''}`;
}
/** What the story asks for: a question mark, or the answer once it's known. */
const what = (o: Look, cx: number, cy: number, s = 24): string => {
  const a = o.answer;
  if (!a) return `<text x="${n1(cx)}" y="${n1(cy + s * 0.35)}" text-anchor="middle" font-size="${s}" font-weight="700">?</text>`;
  const f = a.includes('/'), z = f ? 16 : Math.min(20, 100 / Math.max(5, a.length)), w = Math.max(30, (f ? 3 : a.length) * z * 0.62 + 12);
  return `<rect x="${n1(cx - w / 2)}" y="${n1(cy - 16)}" width="${n1(w)}" height="32" rx="6" fill="#d5f0c4" stroke="#1d6b2f" stroke-width="2"/><g font-weight="700" fill="#14532d">${svgNumber(n1(cx), n1(cy), a, z)}</g>`;
};
/** A bracket under the row (or over it), for all of something. */
const brace = (x: number, w: number, y: number, up = false): string => `<path d="M${n1(x)} ${y}v${up ? -7 : 7}h${n1(w)}v${up ? 7 : -7}" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
const dots = (cx: number, cy: number): string => [-11, 0, 11].map((d) => `<circle cx="${n1(cx + d)}" cy="${cy}" r="3" fill="${INK}"/>`).join('');
/** A crate round a group: the same slats every time, so equal groups always look like crates. */
const crate = (x: number, y: number, w: number, hh: number): string => [y - 4, y + hh + 4].map((at) => `<path d="M${n1(x + 1)} ${at}h${n1(Math.max(1, w - 2))}" stroke="#6b431c" stroke-width="6" stroke-linecap="round"/><path d="M${n1(x + 1)} ${at}h${n1(Math.max(1, w - 2))}" stroke="#b9803f" stroke-width="2.6" stroke-linecap="round"/>`).join('');
/** Someone to share with, standing over a share. */
function person(cx: number, y: number, people: PeopleId): string {
  const f = folkPic(people, null), tall = 30;
  if (!f) return `<circle cx="${n1(cx)}" cy="${y + 7}" r="6" fill="${INK}"/><path d="M${n1(cx - 9)} ${y + 28}c0 -16 18 -16 18 0z" fill="${INK}"/>`;
  const k = tall / f.h;
  return `<image href="${f.src[0]}" x="${n1(cx - (f.w * k) / 2)}" y="${y}" width="${n1(f.w * k)}" height="${tall}"/>`;
}

/** What's in a group, in the middle of it: one picture, never a count of anything. */
const inIt = (s: Stuff, x: number, y: number, w: number, hh: number): string => (w >= 30 ? token(s, x + w / 2 - 14, y + hh / 2 - 14, 28) : '');
/** How many equal parts to draw when the story's own number isn't in yet: the picture is about being equal, so this is only a few of them. */
const SOME = 4;
/** "and 53 more", in the stretch where they'd be: too many to draw is said in words, never in dots [Sean 12/30, 10:58 AM: "Those ellipsis dots don't make sense"]. */
const more = (x: number, w: number, y: number, n: Q): string => `<text x="${n1(x + w / 2)}" y="${y}" text-anchor="middle" font-size="16" font-weight="700">and ${n.toMixed().includes('/') ? n.toDecimal() : n.toMixed()} more</text>`;

export function framePic(kind: KindId, o: Look): string {
  const K = KINDS[kind], s = o.stuff, p = o.put ?? [null, null], A = o.scale && p[0] ? val(p[0]) : 0, B = o.scale && p[1] ? val(p[1]) : 0;
  const y = 54, hh = 44, mid = y + hh / 2, low = 127, bare = (k: 0 | 1) => o.live && !p[k], S = (k: 0 | 1, x: number, at: number, w?: number) => spot(o, k, K.spots[k], x, at, w ?? (bare(k) ? 104 : 62));
  const room = (k: 0 | 1, w: number) => Math.max(34, Math.min(w - 8, bare(k) ? 92 : 62)); // a spot on a bar never sticks out of it
  const draw: Record<KindId, () => string> = {
    join: () => { const w = A ? Math.max(76, Math.min(L - 84, ((L - 8) * A) / (A + B))) : 168, v = L - w - 8, off = (x: number) => (x > 120 ? 14 : 0);
      return bar(X, y, w, hh, s, { icon: w > 120 }) + bar(X + w + 8, y, v, hh, s, { icon: v > 120 }) + S(0, X + w / 2 + off(w), mid, room(0, w - 2 * off(w))) + S(1, X + w + 8 + v / 2 + off(v), mid, room(1, v - 2 * off(v))) + brace(X, L, y + hh + 6) + what(o, W / 2, low); },
    take: () => { const g = A ? Math.max(76, Math.min(L - 84, (L * B) / A)) : 116, w = L - g, c = X + w + g / 2;
      return bar(X, y, w, hh, s, { icon: true }) + bar(X + w, y, g, hh, s, { gone: true }) + what(o, X + w / 2 + (w > 120 ? 12 : 0), mid) + S(1, c, mid, room(1, g)) + `<path d="M${n1(c - 18)} ${y - 8}q12 -26 40 -27" fill="none" stroke="#a34e00" stroke-width="3.4"/><path d="M${n1(c + 20)} ${y - 43}l14 8l-13 9z" fill="#a34e00"/>` + brace(X, L, y + hh + 6) + S(0, W / 2, low); },
    comp: () => { const w = A ? Math.max(70, Math.min(L - 62, (L * B) / A)) : 196;
      return bar(X, 24, L, 42, s, { icon: true }) + bar(X, 84, w, 42, s, { icon: w > 130 }) + bar(X + w, 84, L - w, 42, s, { gone: true }) + S(0, X + L / 2, 45) + S(1, X + w / 2 + (w > 130 ? 12 : 0), 105, room(1, w - (w > 130 ? 24 : 0))) + what(o, X + w + (L - w) / 2, 105); },
    group: () => { // crates, all alike: every one of them when they fit
      const n = A || o.n || SOME, all = n <= 8, k = all ? Math.floor(n + 1e-9) : 3, part = all ? n - k : 0, gap = 8, w = all ? (L - gap * (Math.ceil(n - 1e-9) - 1)) / n : 58, at = Array.from({ length: k }, (_, i) => X + i * (w + gap)), last = w * part, end = X + 3 * (w + gap), one = k ? w : L;
      return at.map((x, i) => crate(x, y, w, hh) + bar(x, y, w, hh, s) + (i ? inIt(s, x, y, w, hh) : '')).join('') + (last > 1 ? crate(X + L - last, y, last, hh) + bar(X + L - last, y, last, hh, s) : '')
        + (all ? '' : `<rect x="${n1(end)}" y="${y}" width="${n1(X + L - end)}" height="${hh}" rx="5" fill="#fbf2dc" stroke="${INK}" stroke-width="2" stroke-dasharray="6 5"/>` + more(end, X + L - end, mid + 6, Q.parse(p[0]!)!.sub(Q.int(3))))
        + brace(X, L, y - 11, true) + S(0, W / 2, 20) + S(1, X + one / 2, mid, room(1, one)) + brace(X, L, y + hh + 11) + what(o, W / 2, low + 5); },
    part: () => { const f = p[0]?.match(/^(\d+)\/(\d+)$/), n = f ? Number(f[1]) : 2, d = f ? Number(f[2]) : 3, w = o.scale && f ? (L * n) / d : L * 0.6, c = X + w / 2;
      let t = bar(X, y, L, hh, s, { pale: true }) + bar(X, y, w, hh, s);
      if (o.scale && f && d <= 12) for (let i = 1; i < d; i++) t += `<path d="M${n1(X + (L * i) / d)} ${y}v${hh}" stroke="${INK}" stroke-width="1.6" stroke-opacity=".6"/>`;
      return t + (w > 130 ? token(s, X + 7, y + hh / 2 - 12, 24) : '') + brace(X, w, y - 5, true) + S(0, X + Math.max(w / 2, 31), 26, bare(0) ? 78 : 62) + (o.answer || w < 38 ? '' : `<rect x="${n1(c - 15)}" y="${mid - 15}" width="30" height="30" rx="6" fill="#fffdf4"/>`) + (w < 38 ? `<path d="M${n1(X + w + 14)} ${mid}h-9" stroke="${INK}" stroke-width="2.4"/>` + what(o, X + w + 30, mid) : what(o, c, mid)) + brace(X, L, y + hh + 6) + S(1, W / 2, low); },
    fit: () => { // the whole amount, uncut, and 1 group beside it: drawing the pieces in would be saying how many
      const w = A && B ? Math.min(L - 130, (L * B) / A) : 84, tiny = w < 42, top = 8, tall = 38, at = 80, m = top + tall / 2, from = X + w + (tiny ? 74 : 8); // a tiny group is drawn as tiny as it is, with its number beside it
      return bar(X, top, w, tall, s) + (tiny ? S(1, X + w + 37, m, 58) : S(1, X + w / 2, m, room(1, w))) + `<path d="M${n1(X)} ${top + tall + 4}V${at - 3}M${n1(X + w)} ${top + tall + 4}V${at - 3}" stroke="${INK}" stroke-width="1.8" stroke-dasharray="4 4"/>`
        + `<path d="M${n1(from)} ${m + 14}H${X + L - 10}" stroke="#a34e00" stroke-width="3.2"/><path d="M${X + L - 12} ${m + 6}l13 8l-13 8z" fill="#a34e00"/>` + (o.answer ? what(o, (from + X + L) / 2, m - 6) : `<text x="${n1((from + X + L) / 2)}" y="${m + 2}" text-anchor="middle" font-size="${o.small ? 24 : 18}" font-weight="700">how many fit?</text>`)
        + bar(X, at, L, 32, s, { icon: true }) + brace(X, L, at + 36) + S(0, W / 2, at + 56); },
    share: () => { // one whole amount, cut into equal parts, and one part comes out [Sean 12/30, 10:58 AM: "It needs to show something split into equal parts and it's like we're just taking one of those parts"]
      const n = B || o.n || SOME, all = n <= 12, k = all ? n : 3, w = all ? L / n : 60, at = 42, tall = 38, down = 100, end = X + 3 * w;
      return S(0, W / 2, 17) + brace(X, L, at - 4, true) + bar(X, at, L, tall, s) + (all ? '' : `<rect x="${n1(end)}" y="${at}" width="${n1(X + L - end)}" height="${tall}" rx="5" fill="#fbf2dc" stroke="${INK}" stroke-width="2.2"/>` + more(end, X + L - end, at + tall / 2 + 6, Q.int(n - 3)))
        + `<rect x="${X}" y="${at}" width="${n1(w)}" height="${tall}" rx="3" fill="#fffdf5" stroke="${INK}" stroke-width="2" stroke-dasharray="5 4"/>` + Array.from({ length: k - 1 }, (_, i) => `<path d="M${n1(X + w * (i + 1))} ${at}v${tall}" stroke="${INK}" stroke-width="2.2"/>` + (i < k - 1 && w >= 34 ? token(s, X + w * (i + 1.5) - 11, at + tall / 2 - 11, 22) : '')).join('')
        + `<path d="M${n1(X + w / 2)} ${at + 14}V${down - 11}" stroke="#a34e00" stroke-width="3.2"/><path d="M${n1(X + w / 2 - 8)} ${down - 13}h16l-8 10z" fill="#a34e00"/>` + bar(X, down, w, tall, s) + what(o, X + w / 2, down + tall / 2) + person(X + w + 20, down + 6, o.people ?? 'hive')
        + S(1, 198, down + tall / 2, bare(1) ? 66 : 54) + (o.small ? ['equal', 'groups'].map((t, i) => `<text x="${W - 12}" y="${down + tall / 2 - 3 + i * 21}" text-anchor="end" font-size="22" font-weight="700">${t}</text>`).join('') : `<text x="${W - 12}" y="${down + tall / 2 + 5}" text-anchor="end" font-size="15" font-weight="700">equal groups</text>`); },
    area: () => { const r = A && B ? A / B : 1.7, tall = Math.max(46, Math.min(96, 190 / Math.max(r, 1 / r))), w = Math.max(70, Math.min(196, tall * r)), x = W / 2 - w / 2 - 24, at = 8 + (96 - tall) / 2;
      return `<rect x="${n1(x)}" y="${n1(at)}" width="${n1(w)}" height="${n1(tall)}" fill="${s === 'plain' ? '#a9d076' : FACE[s][0]}" stroke="${INK}" stroke-width="2.4"/>` + (s === 'plain' ? `<path d="M${n1(x + 8)} ${n1(at + tall - 8)}l4 -9l4 9M${n1(x + w - 22)} ${n1(at + 18)}l4 -9l4 9" stroke="#4f8a34" stroke-width="2.4" fill="none"/>` : '')
        + [[x, at], [x + w, at], [x, at + tall], [x + w, at + tall]].map(([a, b]) => `<circle cx="${n1(a)}" cy="${n1(b)}" r="4.5" fill="#8a5a2b"/>`).join('') + what(o, x + w / 2, at + tall / 2, 28)
        + `<path d="M${n1(x)} ${n1(at + tall + 8)}h${n1(w)}M${n1(x + w + 9)} ${n1(at)}v${n1(tall)}" stroke="${INK}" stroke-width="2"/>` + S(0, x + w / 2, Math.min(131, at + tall + 28), bare(0) ? 84 : 62) + S(1, Math.min(W - 46, x + w + 58), at + tall / 2, bare(1) ? 88 : 62); },
  };
  return `<svg viewBox="0 0 ${W} ${H}" class="planpic" ${o.live ? '' : 'aria-hidden="true"'} font-family="Andika,Verdana,sans-serif" fill="${INK}">${draw[kind]()}</svg>`;
}

/** How many equal parts a story's pictures are cut into while its spots are empty: its own number of groups, or any small whole number it has. */
function partsOf(kind: KindId, vals: [string, string]): number | undefined {
  const fits = (v: string) => /^\d+$/.test(v) && Number(v) >= 2 && Number(v) <= 8, own = kind === 'share' ? vals[1] : kind === 'group' ? vals[0] : null;
  if (own) return fits(own) ? Number(own) : undefined;
  const v = vals.find(fits);
  return v ? Number(v) : undefined;
}

/* ---------------------------------------------------------------- a sentence with two spots */

function stemEl(kind: KindId, put: [string | null, string | null], live = false): HTMLElement {
  const K = KINDS[kind];
  const glued = (k: number) => typeof K.stem[k] === 'number' && /^[.,]/.test(String(K.stem[k + 1] ?? '')); // a full stop never starts a line by itself
  return h('p', { class: 'planstem' }, ...K.stem.map((x, k) => {
    if (typeof x === 'string') return glued(k - 1) ? x.slice(1) : x;
    const v = put[x], el = v ? h('span', { class: `stemspot full ${live ? 'snapped' : ''}` }, ...rich(v), live ? burst() : null)
      : live ? h('button', { type: 'button', class: 'stemspot live', 'data-spot': String(x), 'data-slot': `s${x}`, 'aria-label': `Empty spot: ${K.spots[x]}` }, K.spots[x])
      : h('span', { class: 'stemspot' }, '\u00a0');
    return glued(k) ? h('span', { class: 'glued' }, el, String(K.stem[k + 1])[0]) : el;
  }));
}
const stemWords = (kind: KindId): string => KINDS[kind].stem.map((x) => (typeof x === 'string' ? x : 'blank')).join('');

/** The story: its two numbers under leaves, plain, or cut from wood and ready to lift out. */
function storyEl(told: Told, how: 'hide' | 'show' | 'live', gone = false): HTMLElement {
  return h('p', { class: 'planstory' }, ...told.bits.flatMap((b): (string | Node)[] => {
    if (typeof b === 'string') return rich(b);
    if (how === 'hide') return [h('span', { class: 'leafnum', role: 'img', 'aria-label': 'some number' })];
    if (how === 'show') return [h('b', { class: 'chipnum' }, ...rich(told.vals[b]))];
    return [h('span', { class: 'chipnest' }, gone ? h('span', { class: 'chipnum gone' }, ...rich(told.vals[b])) : h('button', { type: 'button', class: 'chipnum live', 'data-num': String(b), 'data-piece': `n${b}`, 'aria-pressed': 'false', 'aria-label': `The number ${told.vals[b]}` }, ...rich(told.vals[b])))];
  }));
}
const saidStory = (told: Told, hide: boolean): string => told.bits.map((b) => (typeof b === 'string' ? b : hide ? 'some number' : told.vals[b])).join('');

/* ---------------------------------------------------------------- the wooden pieces */

/** A story's piece: something from it, cut from wood. `live` says it can be picked up. */
function pieceEl(id: CargoId, o: { live?: string; n?: number; snapped?: boolean } = {}): HTMLElement {
  const p = cargoPic(id), cls = `wpiece ${p.hole ? 'painted' : ''} ${o.snapped ? 'snapped' : ''}`, face = h('span', { class: 'pieceart', 'aria-hidden': 'true' }), badge = o.n ? h('b', { class: 'ordern' }, String(o.n)) : null;
  face.innerHTML = p.html;
  return o.live === undefined ? h('span', { class: cls }, face, badge) : h('button', { type: 'button', class: cls, 'data-piece': o.live, 'aria-pressed': 'false', 'aria-label': `${o.n ? `Order ${o.n}’s piece` : 'The wooden piece'}: ${CARGO_NAME[id]}` }, face, badge);
}
/** Leaves fly out round a piece that just fit. */
const burst = (): HTMLElement => { const b = h('span', { class: 'snapburst', 'aria-hidden': 'true' }); b.innerHTML = `<svg viewBox="0 0 150 150">${flash('leaves', 75, 75, 150)}</svg>`; return b; };
/** Where a piece belongs: a cut-out in the wood, in the piece's own shape, or a plain one with the piece's picture faint in it once it has left. */
function recess(piece: HTMLElement | null, id?: CargoId, left = false): HTMLElement {
  const p = id ? cargoPic(id) : null, r = h('span', { class: `recess ${piece ? 'full' : ''} ${p?.hole ? 'shaped' : ''}` }, p?.hole ? h('img', { class: 'holeart', src: p.hole, alt: '', draggable: 'false' }) : null, piece);
  if (!piece && left && p && !p.hole) { const f = h('span', { class: 'pieceart ghost', 'aria-hidden': 'true' }); f.innerHTML = p.html; r.append(f); }
  if (piece?.classList.contains('snapped')) r.append(burst());
  return r;
}
const TAP_HINT = 'Press the wooden piece and drag it. Or tap the piece, and then tap where it goes.';

/* ---------------------------------------------------------------- the board */

export interface PlanBoard { el: HTMLElement; words: () => string; focus(): void }
/**
 * Building a story's plan, in the card's own place: fit the story's piece into the board that tells it, then lift the numbers out of the story and
 * into their spots. Two tries at each; after that the game does that part and says why. `built` is called once, when the numbers are in; `done`
 * when the student goes on.
 */
export function planBoard(a: PlanAsk, o: { people: PeopleId; who?: Advisor; misses: number; first?: Op; shown?: boolean; extra?: HTMLElement | null; note: (misses: number, first?: Op, shown?: boolean) => void; built: (b: Built) => string; done: () => void }): PlanBoard {
  const K = KINDS[a.kind], parts = partsOf(a.kind, a.vals), cargo = cargoOf(saidStory(a.told, false)), right = a.sign ? OPS.indexOf(K.op) : a.picks.findIndex((x) => x.kind === a.kind);
  let pickMisses = Math.min(2, o.misses), spotMisses = 0, first: Op | null = o.first ?? null, form: Form = 'words', put: [0 | 1 | null, 0 | 1 | null] = [null, null], phase: 'pick' | 'fitted' | 'spots' | 'set' | 'done' = 'pick', line = '', bad = false, off: number[] = [], payLine = '', shown = !!o.shown, shapes = shown || (a.sign && pickMisses > 0); // shown: the student asked for the shapes before the first pick
  const el = h('div', { class: 'planboard' }), hook = testHook();
  if (hook) hook.plan = a;
  const vals = (): [string | null, string | null] => put.map((k) => (k === null ? null : a.told.vals[k])) as [string | null, string | null];
  const ask = () => (phase === 'pick' || phase === 'fitted' ? (a.sign ? 'Which operation finishes the equation? Drag its sign into the gap.' : 'Which board tells this story? Drag the piece into it.') : phase === 'done' ? '' : 'Drag each number out of the story and into its spot.');
  const gap = () => { const v = (k: 0 | 1) => (a.hide && phase === 'pick' ? 'some number' : a.vals[k]); return a.step === 5 ? '' : `The equation is: ${v(0)}, then a gap for the sign, then ${v(1)}, equals what?`; };
  const shapesSaid = () => (shapes ? `The shapes: ${OPS.map((op) => `${OP_WORD[op]}: ${shapesOf(op, a.rung).map((k) => `${KINDS[k].name}. ${KINDS[k].line}`).join(' Or ')}`).join(' ')}` : '');
  const words = () => [saidStory(a.told, phase === 'pick' && a.hide), ask(), phase === 'pick' && a.sign ? gap() : '', line, phase === 'pick' && a.sign ? shapesSaid() : '', phase === 'pick' && a.picks.length ? `The choices are: ${a.picks.filter((_, i) => !off.includes(i)).map((x) => (x.form === 'pic' ? `a picture: ${KINDS[x.kind].line}` : stemWords(x.kind))).join(' Or: ')}` : ''].filter(Boolean).join(' ');
  const say = () => speaker(words, 'Read this aloud');
  const tell = (text: string, wrong = false) => { line = text; bad = wrong; };
  const later = (ms: number, then: () => void) => setTimeout(() => { if (el.isConnected) then(); }, ms);
  const opAt = (i: number): Op => (a.sign ? OPS[i] : KINDS[a.picks[i].kind].op);
  /** The numbers as they'd be with this one here: the other one has only one spot left. */
  const both = (piece: string, slot: string): [0 | 1, 0 | 1] => { const n = Number(piece[1]) as 0 | 1, k = Number(slot[1]) as 0 | 1; return k === n ? [0, 1] : [1, 0]; };
  const set = (p: [0 | 1, 0 | 1]) => placedRight(a, [a.told.vals[p[0]], a.told.vals[p[1]]]);

  const game: Puzzle = puzzle(el, {
    can: (piece, slot) => (piece === 'story' ? slot[0] === 'b' : piece[0] === 'o' ? slot === 'g' : slot[0] === 's'),
    fits: (piece, slot) => (piece === 'story' ? opAt(Number(slot.slice(1))) === K.op : piece[0] === 'o' ? OPS[Number(piece[1])] === K.op : set(both(piece, slot))),
    put: (piece, slot, fits) => (piece === 'story' ? picked(Number(slot.slice(1)), fits) : piece[0] === 'o' ? picked(Number(piece[1]), fits) : numbered(piece, slot, fits)),
    tapped: () => { tell(phase === 'pick' ? (a.sign ? 'Press a sign and drag it into the gap. Or tap the sign, and then tap the gap.' : TAP_HINT) : 'Drag a number out of the story first. Or tap it, and then tap its spot.'); showLine(); return null; },
  });
  function picked(i: number, fits: boolean): void {
    first ??= opAt(i); if (a.sign || fits) opHit(opAt(i)); // a sign sounds like itself (kit.ts), and a story does once its shape is found
    if (fits) { fit(i, ''); return; }
    pickMisses += 1;
    off = [...off, i];
    shapes = shapes || a.sign;
    o.note(pickMisses + spotMisses, first, shown);
    if (pickMisses >= 2) { fit(right, `It’s this one. ${K.name}: ${K.line} So ${OP_WORD[K.op].toLowerCase()}.`); return; }
    tell(a.sign ? wrongOp(OPS[i], shapesOf(OPS[i], a.rung).length) : KINDS[a.picks[i].kind].miss, true);
    draw();
  }
  /** The piece is in its board: a moment to see it there, and then the numbers. */
  function fit(i: number, why: string): void {
    form = a.picks[i]?.form ?? 'words';
    tell(why);
    phase = 'fitted';
    draw();
    later(why ? 1500 : 750, () => {
      if (a.sign && a.step < 5) { put = a.vals[0] === a.told.vals[0] ? [0, 1] : [1, 0]; finish(); return; } // the numbers were in their places already
      phase = 'spots'; draw(); el.querySelector<HTMLElement>('.chipnum.live')?.focus({ preventScroll: true }); });
  }
  function numbered(piece: string, slot: string, fits: boolean): void {
    const p = both(piece, slot);
    if (fits) { put = p; tell(''); set1(); return; }
    spotMisses += 1;
    o.note(pickMisses + spotMisses, first ?? K.op, shown);
    if (spotMisses >= 2) { put = p[0] ? [0, 1] : [1, 0]; tell(`They go the other way round. ${cap(K.spots[0])} is ${a.vals[0]}, and ${K.spots[1]} is ${a.vals[1]}.`); set1(); return; }
    tell(`You put ${a.told.vals[p[0]]} for ${K.spots[0]}. ${K.swap ?? ''}`, true);
    draw();
  }
  function set1(): void { phase = 'set'; draw(); later(line ? 1200 : 650, finish); }
  function finish(): void {
    phase = 'done';
    payLine = o.built({ first: first ?? K.op, pickMisses, spotMisses, ...(a.sign && a.step < 5 ? { given: true } : {}), ...(shown ? { shown: true } : {}) });
    draw();
  }
  const lineEl = () => (line ? h('p', { class: `planline ${bad ? 'miss' : ''}`, role: 'status' }, ...rich(line)) : null);
  const showLine = () => { const was = el.querySelector('.planline'), now = lineEl(); if (now) { if (was) was.replaceWith(now); else el.querySelector('.planhead')?.after(now); } fitBoard(el); };
  function draw(): void {
    const picking = phase === 'pick' || phase === 'fitted', here = phase === 'fitted' ? right : -1;
    const slot = (i: number, kids: (Node | null)[], attrs: Record<string, string>, cls: string) => h('button', { type: 'button', class: `${cls} ${here === i ? 'fitted' : ''}`, 'data-slot': `b${i}`, disabled: off.includes(i) || here >= 0, ...attrs }, recess(here === i ? pieceEl(cargo, { snapped: true }) : null, cargo), ...kids);
    // the equation with its gap, and the four signs under it; with the help open, each sign stands over the shapes it makes
    const signEl = (op: Op, live: boolean) => h(live ? 'button' : 'span', { class: `signpiece ${live ? '' : 'snapped'}`, style: `--op:${OPC[op]}`, 'data-op': op, ...(live ? { type: 'button', 'data-piece': `o${OPS.indexOf(op)}`, 'aria-pressed': 'false', 'aria-label': `The sign for ${OP_WORD[op].toLowerCase()}` } : {}) }, h('b', null, op), h('small', null, OP_WORD[op]));
    const num = (k: 0 | 1) => (a.step === 5 ? h('span', { class: 'signnum later' }) : a.hide && phase === 'pick' ? h('span', { class: 'signnum' }, h('span', { class: 'leafnum', role: 'img', 'aria-label': 'some number' })) : h('b', { class: 'signnum' }, ...rich(a.vals[k])));
    const gapEl = () => (phase === 'pick' ? h('button', { type: 'button', class: 'signgap', 'data-slot': 'g', 'aria-label': 'The gap for the sign' }, h('span', { class: 'recess' })) : h('span', { class: 'signgap' }, h('span', { class: 'recess full' }, signEl(K.op, false), burst())));
    const eqn = () => h('div', { class: 'spotboard eqboard' }, num(0), gapEl(), num(1), h('b', { class: 'eqask' }, '= ?'));
    const tray = () => h('div', { class: `signtray ${shapes ? 'open' : ''}` }, ...OPS.map((op, i) => { const gone = off.includes(i), used = phase === 'fitted' && op === K.op; return h('div', { class: `signcol ${gone || (phase === 'fitted' && !used) ? 'dim' : ''}`, style: `--op:${OPC[op]}` }, h('span', { class: 'recess' }, used ? null : signEl(op, phase === 'pick' && !gone)), shapes ? h('span', { class: 'shapes' }, ...shapesOf(op, a.rung).map((k) => shapeEl(k, used && k === a.kind ? 'mine' : ''))) : null); }));
    const help = () => (a.sign && phase === 'pick' && !shapes ? h('button', { type: 'button', class: 'quiet shapesbtn', on: { click: () => { shapes = true; if (first === null) shown = true; o.note(pickMisses + spotMisses, first ?? undefined, shown); draw(); el.querySelector<HTMLElement>('[data-piece]')?.focus({ preventScroll: true }); } } }, '💡 Show the shapes') : null);
    const cards = () => h('div', { class: 'planpicks' }, ...a.picks.map((x, i) => {
      const face = h('span', { class: `boardface ${x.form}` });
      if (x.form === 'pic') face.innerHTML = framePic(x.kind, { stuff: a.stuff, people: o.people, n: a.hide ? undefined : parts }); else face.append(stemEl(x.kind, [null, null]));
      return slot(i, [face], { 'data-kind': x.kind, 'aria-label': x.form === 'pic' ? `A picture. ${KINDS[x.kind].line}` : stemWords(x.kind) }, `planpick ${x.form}`);
    }));
    const tale = (how: 'hide' | 'show' | 'live') => h('div', { class: 'planteller' }, o.who ? courtPortrait(o.who, 84, '') : null, storyEl(a.told, how, phase === 'set'), picking && !a.sign ? recess(phase === 'pick' ? pieceEl(cargo, { live: 'story' }) : null, cargo, true) : null);
    const head = () => h('div', { class: 'planhead' }, h('p', { class: 'planask' }, '🧩 ', ask()), say(), help(), o.extra);
    const kids = (...x: (HTMLElement | null | '')[]) => { el.className = `planboard ${phase}`; el.replaceChildren(...x.filter((y): y is HTMLElement => !!y)); game.refresh(); fitBoard(el); };
    if (picking && a.sign) { kids(tale(a.hide && phase === 'pick' ? 'hide' : 'show'), head(), lineEl(), eqn(), tray()); return; }
    if (picking) { kids(tale(a.hide ? 'hide' : 'show'), head(), lineEl(), cards()); return; }
    const art1 = (scale: boolean): HTMLElement => { const f = h('div', { class: `planart ${scale ? 'pop' : 'live'} ${phase === 'set' ? 'set' : ''}` }); f.innerHTML = framePic(a.kind, { stuff: a.stuff, people: o.people, put: vals(), live: !scale, scale, n: parts }); return f; };
    const eq = (): HTMLElement => { const v = vals(), box = (k: 0 | 1) => (v[k] ? h('b', { class: 'eqnum snapped' }, ...rich(v[k]!), burst()) : h('button', { type: 'button', class: 'stemspot live', 'data-spot': String(k), 'data-slot': `s${k}`, 'aria-label': k ? 'Empty spot: the second number' : 'Empty spot: the first number' }, '\u00a0')); return h('p', { class: 'planeq', style: `--op:${OPC[K.op]}` }, box(0), h('b', { class: 'eqop' }, K.op), box(1), h('b', null, '= ?')); };
    const name = h('p', { class: 'planname', style: `--op:${OPC[K.op]}` }, h('b', null, `${K.op} ${K.name}`), ' ', K.line); // the sign and the shape's name, always together
    if (phase !== 'done') {
      kids(tale('live'), head(), lineEl(), name, h('div', { class: 'spotboard' }, a.step === 5 ? eq() : form === 'pic' ? art1(false) : stemEl(a.kind, vals(), true)));
      return;
    }
    const go = h('button', { type: 'button', class: 'go big plango', on: { click: () => o.done() } }, 'Now solve it ▶');
    kids(tale('show'), lineEl(), h('div', { class: 'plandone' }, art1(true), h('div', { class: 'plansum' }, name, bigEquation(a.kind, vals() as [string, string], { cls: 'inline' }), payLine ? h('p', { class: 'pay planpay' }, silverLeaf(), payLine) : '', h('div', { class: 'cardbtns' }, go, speaker(() => [K.name, K.line, `${vals()[0]} ${K.op} ${vals()[1]}.`, line, payLine].filter(Boolean).join(' '), 'Read this aloud')))));
    setTimeout(() => go.focus(), 0);
  }
  if (pickMisses >= 2) { form = a.picks[right]?.form ?? 'words'; phase = 'spots'; }
  draw();
  return { el, words, focus: () => { fitBoard(el); (el.querySelector<HTMLElement>('[data-piece], .plango') ?? el).focus(); } };
}
/** A long story and a long line can push a board past the bottom of the card: then the story's words and the pictures get smaller, one step at a time. */
function fitBoard(el: HTMLElement): void {
  if (!el.isConnected) return;
  const box = el.closest<HTMLElement>('.main, .cardwrap2') ?? el.parentElement!, stage = document.getElementById('stage')?.getBoundingClientRect(), sizes = ['snug', 'snugger', 'snuggest'];
  // The frame's vines lie over the last few pixels of the stage, so a board stops above them.
  const over = () => box.scrollHeight > box.clientHeight + 1 || (!!stage && ((el.lastElementChild ?? el).getBoundingClientRect().bottom - stage.top) / stageScale() > STAGE_H - 11);
  for (const c of sizes) el.classList.remove(c);
  for (const c of sizes) { if (!over()) return; el.classList.add(c); }
}
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
/** A wrong sign, by what was picked: what that operation does, and its shape. */
const wrongOp = (op: Op, shapes: number): string => { const [does, asks] = WRONG_OP[op]; return `${does} Look at ${shapes > 1 ? 'its shapes' : 'its shape'} below. ${asks}`; };
const WRONG_OP: Record<Op, [string, string]> = {
  '+': ['Adding puts groups together.', 'Does anything get put together in this story?'], '−': ['Subtracting finds what’s left, or how far apart two amounts are.', 'Does this story look like that?'],
  '×': ['Multiplying finds the total of equal groups, or a part of something.', 'Does this story look like that?'], '÷': ['Dividing splits a total into equal groups.', 'Is a total split up in this story?'],
};
export const outcomeWords = outcomeOf;

/** The finished plan, small, while the student solves: the picture with its numbers, and the equation when the card's own question is the story. */
export function planStrip(a: PlanAsk, people: PeopleId, equation: boolean): HTMLElement {
  const f = h('div', { class: 'planstrip' }), p = h('div', { class: 'planart' });
  p.innerHTML = framePic(a.kind, { stuff: a.stuff, people, put: a.vals, scale: true });
  f.append(p);
  if (equation) f.append(h('p', { class: 'planeq small', style: `--op:${OPC[KINDS[a.kind].op]}` }, ...rich(`${a.equation} = ?`)));
  return f;
}

/** Under a long story, the finished plan gets smaller, so it still ends above the frame's vines. */
export function fitStrip(strip: HTMLElement): void {
  const stage = document.getElementById('stage')?.getBoundingClientRect(), pic = strip.querySelector<HTMLElement>('.planart');
  if (!stage || !pic || !strip.isConnected || strip.hidden) return;
  for (const w of [290, 260, 230, 200, 170]) { pic.style.width = `${w}px`; if ((strip.getBoundingClientRect().bottom - stage.top) / stageScale() <= STAGE_H - 11) return; }
}

/* ---------------------------------------------------------------- Hank's stall */

/**
 * Setting up Hank's stall: three orders come out of the back of his wagon, one at a time, and there are four trays. Drag each order's goods into the
 * tray whose sign tells its story. It's checked as it lands, and the sign's operation gets its name; after two wrong trays, Hank puts that one out.
 * One tray stays empty, so the last order isn't a free guess. Set up, the stall opens for business. One story at a time keeps it quick, like the
 * number lines [Sean 12/30, 1:12 PM: "These games are intended to be pretty quick and satisfying"], and the painting in view.
 */
export function cartBoard(c: Carts, o: { people: PeopleId; title: HTMLElement; face: HTMLElement | string; extra: (misses: number) => HTMLElement | null; done: (misses: number, line: string) => HTMLElement }): PlanBoard {
  const at: (number | null)[] = c.orders.map(() => null), tries = c.orders.map(() => 0), cargo = c.orders.map((x) => cargoOf(saidStory(x.told, false)));
  let line = '', bad = false, over = false, just = -1, last = '', end: HTMLElement | null = null;
  const stall = stallOf(), el = h('div', { class: 'cartboard' }), misses = () => (tries.some((n) => n >= 2) ? 2 : tries.some((n) => n) ? 1 : 0);
  const back = h('div', { class: 'stallpic', 'aria-hidden': 'true' }), open = stall.open ? h('div', { class: 'stallpic opened', 'aria-hidden': 'true', style: `background-image:url(${stall.open})` }) : null;
  if (stall.src) back.style.backgroundImage = `url(${stall.src})`; else back.innerHTML = stallSvg();
  const put = (e: HTMLElement, [x, y, w, hh]: Rect, [ox, oy]: [number, number] = [0, 0]) => { Object.assign(e.style, { left: `${x - ox}px`, top: `${y - oy}px`, width: `${w}px`, height: `${hh}px` }); return e; };
  const now = () => at.indexOf(null), ask = () => (over ? '' : at.every((k) => k === null) ? 'Help me set up, friend! Put these in the tray whose sign tells their story. No math yet.' : now() >= 0 ? 'Thank you! Here’s the next one.' : 'That’s everything!');
  const words = () => [now() >= 0 ? `Order ${now() + 1} of ${c.orders.length}. ${saidStory(c.orders[now()].told, c.hide)}` : '', `The trays: ${c.carts.map((x, i) => `Tray ${i + 1}: ${x.form === 'pic' ? KINDS[x.kind].line : stemWords(x.kind)}`).join(' ')}`, ask(), line].filter(Boolean).join(' ');
  const mine = (i: number) => c.carts.findIndex((w) => w.kind === c.orders[i].kind);
  const game: Puzzle = puzzle(el, {
    fits: (piece, slot) => mine(Number(piece)) === Number(slot.slice(1)),
    put: (piece, slot, fits) => {
      const i = Number(piece), w = Number(slot.slice(1));
      line = ''; bad = false;
      if (!fits) {
        tries[i] += 1;
        if (tries[i] < 2) { line = `Order ${i + 1}: ${KINDS[c.carts[w].kind].miss}`; bad = true; just = -1; draw(); return; }
        line = last = `Hank put out order ${i + 1}. ${KINDS[c.orders[i].kind].name}: ${KINDS[c.orders[i].kind].line}`;
      }
      at[i] = just = mine(i);
      if (fits) opHit(KINDS[c.orders[i].kind].op); // the student's own drop, so its operation sounds (kit.ts); one Hank puts out doesn't
      draw();
      { const x = c.orders[i], S = stall.trays[just], B = stall.signs[just], pop = bigEquation(x.kind, x.told.vals, { bare: true, cls: 'atstall' }); pop.style.left = `${Math.max(200, Math.min(824, S[0] + S[2] / 2))}px`; pop.style.top = `${B[1] - 12}px`; flashEquation(el, pop, 1150); } // the order's own numbers around its sign, big, for a moment
      if (at.every((k) => k !== null)) setTimeout(() => { if (!el.isConnected) return; over = true; just = -1; end = o.done(misses(), last); draw(); }, 1200); // a moment to see all three in their places
      else el.querySelector<HTMLElement>('[data-piece]')?.focus({ preventScroll: true });
    },
    tapped: () => { line = TAP_HINT; bad = false; just = -1; const was = el.querySelector('.carthead'); if (was) was.replaceWith(head()); return null; },
  });
  const head = () => h('div', { class: 'planhead carthead' }, o.title, o.face, end ?? (line ? h('p', { class: `planline ${bad ? 'miss' : ''}`, role: 'status' }, line) : h('p', { class: 'planask' }, `“${ask()}”`)), end ? null : speaker(words, 'Read the orders and the trays aloud'), end ? null : o.extra(misses()));
  function draw(): void {
    const n = now(), x = c.orders[n], waiting = c.orders.map((_x, i) => i).filter((i) => at[i] === null && i !== n);
    const orders = h('div', { class: `cartorders ${n === 0 && just < 0 ? '' : 'next'}` }, ...waiting.map((i, k) => h('span', { class: `waiting w${k}`, 'aria-hidden': 'true' }, pieceEl(cargo[i], {}))),
      x ? h('span', { class: 'outfront' }, recess(pieceEl(cargo[n], { live: String(n) }))) : null,
      x ? h('div', { class: 'cartorder', 'data-order': x.kind }, h('small', null, `Order ${n + 1} of ${c.orders.length}`), storyEl(x.told, c.hide && !over ? 'hide' : 'show')) : null);
    const bays = c.carts.map((x, w) => {
      const plan = h('span', { class: `bayboard ${x.form}` }), i = at.indexOf(w), S = stall.trays[w], B = stall.signs[w], F = stall.rails[w], K = KINDS[x.kind];
      if (x.form === 'pic') plan.innerHTML = shapeSvg(x.kind, '#f3d9a8'); else plan.append(stemEl(x.kind, [null, null])); // one plain color: the class chart's colors would name the operation
      const box: Rect = [Math.min(S[0], B[0]), Math.min(S[1], B[1]), Math.max(S[0] + S[2], B[0] + B[2]) - Math.min(S[0], B[0]), Math.max(S[1] + S[3], B[1] + B[3]) - Math.min(S[1], B[1])];
      return put(h('button', { type: 'button', class: `bay ${i >= 0 ? 'full' : ''} ${just === w ? 'bump' : ''}`, 'data-cart': x.kind, 'data-slot': `w${w}`, disabled: over || i >= 0, 'aria-label': `Tray ${w + 1}: ${x.form === 'pic' ? K.line : stemWords(x.kind)}${i >= 0 ? ` It holds order ${i + 1}.` : ''}` },
        put(h('span', { class: 'bayslot' }, recess(i >= 0 ? pieceEl(cargo[i], { n: i + 1, snapped: just === w }) : null), i >= 0 || over ? h('b', { class: 'cartname', style: `--op:${OPC[K.op]}` }, `${K.op} ${K.name}`) : null), S, [box[0], box[1]]),
        i >= 0 && F ? put(h('span', { class: 'bayrail', style: `background-image:url(${stall.src});background-position:${-F[0]}px ${-F[1]}px` }), F, [box[0], box[1]]) : null, put(plan, B, [box[0], box[1]])), box);
    });
    el.className = `cartboard ${stall.src ? 'painted' : ''} ${over && open ? 'opened' : ''}`;
    if (!back.isConnected) el.append(back, ...(open ? [open] : []));
    for (const x of Array.from(el.children)) if (!x.classList.contains('stallpic') && !x.classList.contains('eqpop')) x.remove(); // the pictures stay, so one can fade into the other
    el.append(head(), orders, ...bays);
    game.refresh();
  }
  draw();
  return { el, words, focus: () => (el.querySelector<HTMLElement>('[data-piece]') ?? el).focus() };
}
