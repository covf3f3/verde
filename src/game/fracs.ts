/**
 * Verde · fractions set up vertically, the way they're written in class (Sean, 12/18): 3/4 shows as
 * 3 over 4 with a bar, and 2 1/6 as 2 with 1 over 6 beside it. The text a fraction comes from is
 * unchanged, so read-aloud (speakable) still reads "three fourths".
 */
import { h } from './dom';

/** A whole number and a fraction (2 1/6), or a fraction alone (3/4). */
const FRACTION = /(?:(\d+) )?(\d+)\/(\d+)/g;

export function stacked(num: string, den: string): HTMLElement {
  return h('span', { class: 'frac', role: 'img', 'aria-label': `${num} over ${den}` }, h('span', { class: 'num' }, num), h('span', { class: 'den' }, den));
}

/** Text with every fraction stacked. Returns nodes to put inside any element. */
export function rich(text: string): (Node | string)[] {
  const out: (Node | string)[] = [];
  let last = 0;
  for (const m of text.matchAll(FRACTION)) {
    const at = m.index!;
    if (at > last) out.push(text.slice(last, at));
    const end = /^[.,;:?!)”’]+/.exec(text.slice(at + m[0].length))?.[0] ?? '', it = h('span', { class: 'mixed' }, m[1] ? h('span', { class: 'whole' }, m[1]) : null, stacked(m[2], m[3]));
    out.push(end ? h('span', { class: 'nb' }, it, end) : it); // its period stays on the same line
    last = at + m[0].length + end.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * A line with its math set out [Sean 12/21: "shown but not ostentatiously"]: fractions stacked, and
 * each times (👷 3 × 0.5) in a quiet chip of its own with its picture, so 3 × 0.5 + 2 × 2 is read a
 * part at a time and never from left to right.
 */
const PRODUCT = /(?:\p{Extended_Pictographic}\uFE0F? )?\d[\d,]*(?:\.\d+)?(?:\/\d+)? × \d[\d,]*(?:\.\d+)?(?: \d+\/\d+|\/\d+)?/gu;
export function mathText(text: string): (Node | string)[] {
  const out: (Node | string)[] = [];
  let last = 0;
  for (const m of text.matchAll(PRODUCT)) {
    if (m.index! > last) out.push(...rich(text.slice(last, m.index!)));
    out.push(h('span', { class: 'px' }, ...rich(m[0])));
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(...rich(text.slice(last)));
  return out;
}

/** Does this text have a fraction in it? */
export const hasFraction = (text: string) => /\d+\/\d+/.test(text);

/* ---------------------------------------------------------------- in SVG */

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * A number for an SVG label, centered at (x, y). Fractions stack: the bar sits at y.
 * `size` is the font size of a plain number; stacked digits are a little smaller.
 */
export function svgNumber(x: number, y: number, text: string, size = 14, cls = 'mlabel'): string {
  const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
  if (!m) return `<text x="${x}" y="${y + size * 0.35}" text-anchor="middle" font-size="${size}" class="${cls}">${esc(text)}</text>`;
  const s = Math.round(size * 0.85), w = Math.max(m[2].length, m[3].length) * s * 0.62 + 4;
  const wholeW = m[1] ? m[1].length * size * 0.62 + 3 : 0;
  const cx = x + wholeW / 2;
  return (m[1] ? `<text x="${cx - w / 2 - 2}" y="${y + size * 0.35}" text-anchor="end" font-size="${size}" class="${cls}">${m[1]}</text>` : '')
    + `<text x="${cx}" y="${y - 3}" text-anchor="middle" font-size="${s}" class="${cls}">${m[2]}</text>`
    + `<path d="M${cx - w / 2} ${y}h${w}" class="fbar"/>`
    + `<text x="${cx}" y="${y + s * 0.85 + 1}" text-anchor="middle" font-size="${s}" class="${cls}">${m[3]}</text>`;
}
