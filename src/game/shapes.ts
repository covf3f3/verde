/**
 * Verde · the shape each operation makes (M4e) [Sean 12/30, 12:53 PM: "The helps should emphasize the connection between the operations and the
 * shapes of the problems"]. The same eight pictures as a story's plan (planview.ts), small and bold, in the class chart's color for their sign:
 * adding puts two bars end to end, taking away has a piece leaving, multiplying is equal groups under one brace, and dividing is one whole amount
 * cut up. A question mark stands where the answer goes. No numbers and no words, so a shape can sit under a sign without saying what any story is.
 */
import { h } from './dom';
import { OP_COLOR } from './models';
import { KINDS, OP_WORD, type KindId } from './plans';

const INK = '#2a1d05', PALE = '#fffaf0', S = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"`, GONE = 'stroke-dasharray="4 3.4"';
const box = (x: number, y: number, w: number, hh: number, fill: string, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="3" fill="${fill}" ${S} ${more}/>`;
const ask = (x: number, y: number) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="17" font-weight="700" fill="${INK}">?</text>`;
const brace = (x: number, y: number, w: number) => `<path d="M${x} ${y}v5h${w}v-5" fill="none" ${S}/>`;
const arrow = (d: string, tip: string) => `<path d="${d}" fill="none" stroke="#a34e00" stroke-width="3" stroke-linecap="round"/><path d="${tip}" fill="#a34e00"/>`;
const DRAW: Record<KindId, (c: string) => string> = {
  join: (c) => box(3, 9, 50, 22, c) + box(56, 9, 41, 22, c) + brace(3, 35, 94) + ask(50, 58),
  take: (c) => box(3, 23, 58, 26, c) + ask(32, 42) + box(61, 23, 36, 26, PALE, GONE) + arrow('M72 18Q76 6 90 7', 'M88 1l9 6.500l-10 5z'),
  comp: (c) => box(3, 7, 94, 20, c) + box(3, 34, 56, 20, c) + box(59, 34, 38, 20, PALE, GONE) + ask(78, 50),
  group: (c) => [3, 27, 51, 75].map((x) => box(x, 11, 22, 21, c)).join('') + brace(3, 36, 94) + ask(50, 59),
  part: (c) => box(3, 24, 94, 25, PALE) + box(3, 24, 56, 25, c) + ask(31, 43) + `<path d="M3 19v-5h56v5" fill="none" ${S}/>`,
  fit: (c) => box(3, 5, 22, 20, c) + `<path d="M3 27v7M25 27v7" ${S} ${GONE}/>` + box(3, 36, 94, 20, c) + arrow('M31 15H46', 'M44 9.500l9 5.500l-9 5.500z') + ask(62, 21) + arrow('M71 15H86', 'M84 9.500l9 5.500l-9 5.500z'),
  share: (c) => box(3, 4, 94, 20, c) + `<rect x="3" y="4" width="23.500" height="20" rx="3" fill="${PALE}" ${S} ${GONE}/><path d="M50 4v20M73.500 4v20" ${S}/>` + arrow('M14.700 17V31', 'M9 29h11.500l-5.750 7z') + box(3, 38, 23.5, 19, c) + ask(14.7, 53.5),
  area: (c) => box(12, 5, 66, 42, c) + ask(45, 32) + `<path d="M12 54h66M86 5v42" fill="none" ${S}/>`,
};
/** One shape: 100 by 62, in its operation's color, or in a plain one where the color would give the answer away. */
export const shapeSvg = (kind: KindId, color = OP_COLOR[KINDS[kind].op]): string => `<svg class="shapepic" viewBox="0 0 100 62" aria-hidden="true" font-family="Andika,Verdana,sans-serif">${DRAW[kind](color)}</svg>`;
/** A shape with its name under it. */
export function shapeEl(kind: KindId, cls = ''): HTMLElement {
  const e = h('span', { class: `shape ${cls}`, role: 'img', 'aria-label': `${OP_WORD[KINDS[kind].op]}: ${KINDS[kind].name}. ${KINDS[kind].line}` });
  e.innerHTML = shapeSvg(kind);
  e.append(h('small', null, KINDS[kind].name));
  return e;
}
