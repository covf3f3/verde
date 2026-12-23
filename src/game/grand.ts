/**
 * Verde · the bigger buildings, drawn in code until Sean's paintings are in (M2w): the Workshop, the Wizard's
 * Tower, each people's palace, what a Town Hall gains at each level, and the timber round a hall that's growing.
 * Each stands on 0,0, like the rest of the town's buildings (scenes.ts).
 */
import type { PeopleId } from './data';

export interface Palette { wall: string; roof: string; trim: string; flag: string; flag2: string }

const shade = (rx: number, ry = 13) => `<ellipse cx="0" cy="4" rx="${rx}" ry="${ry}" fill="#0002"/>`;
const hexAt = (x: number, y: number, r: number, fill: string, trim: string, w = 2.5) => `<path d="M${x - r} ${y}l${r / 2}-${r * 0.87}h${r}l${r / 2} ${r * 0.87}-${r / 2} ${r * 0.87}h-${r}z" fill="${fill}" stroke="${trim}" stroke-width="${w}"/>`;
const flag = (x: number, y: number, h: number, p: Palette, k = 1) => `<path d="M${x} ${y}v-${h}" stroke="${p.trim}" stroke-width="${3 * k}"/><path d="M${x} ${y - h}h${26 * k}l-${7 * k} ${6 * k} ${7 * k} ${6 * k}H${x}z" fill="${p.flag}" stroke="${p.flag2}" stroke-width="1.6"/>`;

/** A long shed with its big doors open: a bench, a saw and gears over the door. */
export function workshop(p: Palette, people: PeopleId): string {
  const gear = (x: number, y: number, r: number, c: string) => `<g transform="translate(${x} ${y})">${[0, 45, 90, 135].map((a) => `<rect x="${-r - 3}" y="-3.4" width="${2 * r + 6}" height="6.8" rx="1.5" fill="${c}" stroke="${p.trim}" stroke-width="1.4" transform="rotate(${a})"/>`).join('')}<circle r="${r}" fill="${c}" stroke="${p.trim}" stroke-width="2"/><circle r="${r * 0.35}" fill="${p.trim}"/></g>`;
  return `<g class="bld workshop">${shade(94)}`
    + `<path d="M46-74v-34h18v40z" fill="#a49c92" stroke="${p.trim}" stroke-width="3"/><path d="M42-108h26v7H42z" fill="#8b8378" stroke="${p.trim}" stroke-width="2.5"/>`
    + `<rect x="-78" y="-58" width="156" height="60" fill="${p.wall}" stroke="${p.trim}" stroke-width="3.5"/><path d="M-78-40h48M30-40h48M-78-20h48M30-20h48" stroke="${p.trim}" stroke-width="1.4" opacity=".5"/>`
    + `<path d="M-90-55l22-36h136l22 36z" fill="${p.roof}" stroke="${p.trim}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-74-66h148M-66-78h132" stroke="${p.trim}" stroke-width="1.6" opacity=".45"/>`
    + `<path d="M-30 2v-46h60v46z" fill="#4a3018" stroke="${p.trim}" stroke-width="3"/><path d="M-30-44l-16 6v42l16-2zM30-44l16 6v42l-16-2z" fill="#b98350" stroke="${p.trim}" stroke-width="2.2" stroke-linejoin="round"/>`
    + `<path d="M-20-12h40v5h-40zM-16-7v9M16-7v9" fill="#d9a66a" stroke="#6b3d1e" stroke-width="2.4"/><path d="M-12-15l18-6 3 6z" fill="#cfd3dc" stroke="#55556a" stroke-width="1.2"/><path d="M6-20q9-2 8 5" fill="none" stroke="#8a5a2a" stroke-width="3"/>`
    + gear(-8, -66, 10, '#f0c23b') + gear(12, -72, 7, '#cfd3dc')
    + (people === 'hive' ? hexAt(-56, -30, 10, '#8fd3ff', p.trim) + hexAt(60, -30, 10, '#8fd3ff', p.trim) : `<path d="M-78-56q16 10 30 2t24 3M36-54q14 8 40 0" stroke="#3f7a30" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="60" cy="-28" r="10" fill="#8fd3ff" stroke="${p.trim}" stroke-width="2.5"/>`)
    + '<path d="M-92 2h26v-9h-26zM-88-7h18v-8h-18z" fill="#c8925a" stroke="#6b3d1e" stroke-width="2"/></g>';
}

/** A tall thin tower with a crooked hat of a roof and a glowing orb over it. */
export function tower(p: Palette, people: PeopleId): string {
  const star = (x: number, y: number, r: number) => `<path d="M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}z" fill="#ffe9a0"/>`;
  const wall = people === 'hive' ? '#f3e2b4' : '#c9c4b4';
  return `<g class="bld tower">${shade(46, 9)}`
    + `<path d="M-30 2l6-20h48l6 20z" fill="#a49c92" stroke="${p.trim}" stroke-width="3"/>`
    + `<path d="M-23-16l4-102h38l4 102z" fill="${wall}" stroke="${p.trim}" stroke-width="3.5"/><path d="M-20-44h14M2-60h16M-18-82h14M4-100h12M-4-30h18" stroke="${p.trim}" stroke-width="1.6" opacity=".45"/>`
    + `<path d="M-32-114h64l-6-15h-52z" fill="${p.roof}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M-27-129h54q-12-26-20-38t4-26q-14 4-20 22t-18 42z" fill="#5a3f96" stroke="#2c1d55" stroke-width="3" stroke-linejoin="round"/>${star(-6, -146, 6)}${star(9, -139, 4.5)}${star(1, -164, 4)}`
    + `<circle cx="13" cy="-203" r="17" fill="#b48cff" opacity=".28"/><circle cx="13" cy="-203" r="9.5" fill="#d9c4ff" stroke="#7a4fb0" stroke-width="2.4"/><circle cx="10" cy="-206" r="3" fill="#fff"/>`
    + `<path d="M-7-88a7 7 0 0 1 14 0v13h-14zM-8-54a7 7 0 0 1 14 0v11h-14z" fill="#ffe08a" stroke="${p.trim}" stroke-width="2.4"/><path d="M-9 2v-15a9 9 0 0 1 18 0V2z" fill="${p.trim}"/>`
    + (people === 'bramble' ? '<path d="M-24-8q8-18 3-34t7-32M22-10q-6-16-1-28" stroke="#3f7a30" stroke-width="4.5" fill="none" stroke-linecap="round"/><g fill="#5fa84f"><circle cx="-21" cy="-30" r="4.5"/><circle cx="-16" cy="-58" r="4.5"/><circle cx="21" cy="-26" r="4.5"/></g>' : '') + '</g>';
}

/** The Hive's Golden Hive: three golden domes of comb, with the crown on the tallest. */
function honeycomb(p: Palette): string {
  const dome = (x: number, w: number, h: number) => `<path d="M${x - w} 0q-8-${h * 0.62} ${w}-${h} ${w + 8} ${h * 0.38} ${w} ${h}z" fill="#f7bd3c" stroke="${p.trim}" stroke-width="4" stroke-linejoin="round"/>`;
  const comb = (cx: number, top: number, rows: number[]) => rows.map((n, r) => Array.from({ length: n }, (_, k) => hexAt(cx + (k - (n - 1) / 2) * 21, top + r * 18.5, 11.4, (k + r) % 3 ? '#ffd766' : '#ffe9a6', '#c98a16', 1.8)).join('')).join('');
  return `<g class="bld palace">${shade(126, 17)}${dome(-76, 44, 118)}${dome(76, 44, 118)}${comb(-76, -78, [1, 2, 3])}${comb(76, -78, [1, 2, 3])}`
    + `${dome(0, 62, 184)}${comb(0, -140, [1, 2, 3, 4, 4])}`
    + `<path d="M-122 2v-22h244v22z" fill="#d9c69a" stroke="${p.trim}" stroke-width="3.5"/><path d="M-96-20v22M-70-20v22M70-20v22M96-20v22" stroke="${p.trim}" stroke-width="1.8" opacity=".5"/>`
    + `<path d="M-24 2v-42a24 24 0 0 1 48 0V2z" fill="#7a4fb0" stroke="${p.trim}" stroke-width="4"/><path d="M-24-20h48M0-64v66" stroke="#4d2f78" stroke-width="2.4"/><circle cx="-6" cy="-24" r="2.6" fill="#ffd57a"/><circle cx="6" cy="-24" r="2.6" fill="#ffd57a"/>`
    + `<path d="M-19-182l-5-27 12 10 12-18 12 18 12-10-5 27z" fill="#ffd24d" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><circle cx="0" cy="-190" r="4.4" fill="#d6365c" stroke="${p.trim}" stroke-width="1.4"/><circle cx="-12" cy="-188" r="2.6" fill="#8fd3ff"/><circle cx="12" cy="-188" r="2.6" fill="#8fd3ff"/>`
    + `${flag(-76, -114, 30, p)}${flag(76, -114, 30, p)}</g>`;
}

/** The Bramble's Great Abbey: old stone and ivy, a flower window, a golden acorn on the roof, and a bell tower on each side. Leaves, flowers and acorns only: no religious symbols in a school game. */
function abbey(p: Palette): string {
  const stone = '#cbbfa4', slate = '#6b5a86';
  const belfry = (x: number) => `<rect x="${x - 24}" y="-150" width="48" height="152" fill="${stone}" stroke="${p.trim}" stroke-width="3.5"/><path d="M${x - 24}-104h48M${x - 24}-52h48" stroke="${p.trim}" stroke-width="2" opacity=".5"/>`
    + `<path d="M${x - 11}-112v-18a11 11 0 0 1 22 0v18z" fill="#4a3018" stroke="${p.trim}" stroke-width="2.5"/><path d="M${x - 6}-114q0-13 6-14t6 14z" fill="#f0c23b" stroke="#8a5d0e" stroke-width="1.6"/>`
    + `<path d="M${x - 30}-148L${x}-200l30 52z" fill="${slate}" stroke="${p.trim}" stroke-width="3.5" stroke-linejoin="round"/><path d="M${x - 7}-66v-17a7 7 0 0 1 14 0v17zM${x - 7}-20v-17a7 7 0 0 1 14 0v17z" fill="#8fd3ff" stroke="${p.trim}" stroke-width="2.4"/>`;
  const rose = [0, 45, 90, 135, 180, 225, 270, 315].map((a, k) => `<path d="M0 0q-6-10 0-19 6 9 0 19z" fill="${['#e0425c', '#f2c94c', '#6fa8dc', '#7fd36b'][k % 4]}" stroke="${p.trim}" stroke-width="1.2" transform="rotate(${a})"/>`).join('');
  return `<g class="bld palace">${shade(126, 17)}${belfry(-86)}${belfry(86)}`
    + `<rect x="-64" y="-98" width="128" height="100" fill="#d8ceb6" stroke="${p.trim}" stroke-width="3.5"/><path d="M-72-96L0-168 72-96z" fill="${slate}" stroke="${p.trim}" stroke-width="4" stroke-linejoin="round"/><path d="M-46-112h92M-28-130h56" stroke="#4b3e63" stroke-width="2"/>`
    + `<g transform="translate(0 -72)"><circle r="23" fill="#fff3d6" stroke="${p.trim}" stroke-width="3.5"/>${rose}<circle r="4" fill="#fff8d8" stroke="${p.trim}" stroke-width="1.4"/></g>`
    + `<path d="M-20 2v-28a20 20 0 0 1 40 0V2z" fill="#8a5a2a" stroke="${p.trim}" stroke-width="3.5"/><path d="M0-46V2M-20-14h40" stroke="${p.trim}" stroke-width="2"/>`
    + `<path d="M-52-8v-24a7 7 0 0 1 14 0v24zM38-8v-24a7 7 0 0 1 14 0v24z" fill="#8fd3ff" stroke="${p.trim}" stroke-width="2.4"/>`
    + `<path d="M-9-184q0 15 9 19 9-4 9-19z" fill="#f0c23b" stroke="${p.trim}" stroke-width="2.4" stroke-linejoin="round"/><path d="M-12-183q0-9 12-9t12 9z" fill="#b07a2a" stroke="${p.trim}" stroke-width="2.4" stroke-linejoin="round"/><path d="M0-192v-6" stroke="${p.trim}" stroke-width="3" stroke-linecap="round"/>${flag(-86, -198, 24, p, 0.9)}${flag(86, -198, 24, p, 0.9)}`
    + '<path d="M-110-2q4-30-2-52t8-40M-64-4q8-24 2-44t8-30M108-4q-6-26 1-46M62-6q-8-20-1-36" stroke="#3f7a30" stroke-width="5.5" fill="none" stroke-linecap="round"/>'
    + '<g fill="#5fa84f" stroke="#2f6a22" stroke-width="1"><circle cx="-111" cy="-34" r="6"/><circle cx="-107" cy="-72" r="6"/><circle cx="-60" cy="-30" r="6"/><circle cx="-57" cy="-62" r="5"/><circle cx="107" cy="-30" r="6"/><circle cx="59" cy="-26" r="6"/></g></g>';
}
export const palace = (p: Palette, people: PeopleId): string => (people === 'hive' ? honeycomb(p) : abbey(p));

/* ---------------------------------------------------------------- the Town Hall, level by level */

/** How much bigger a hall is drawn at each level, until each level has its own painting. */
export const HALL_SIZE = [1, 1, 1.05, 1.1, 1.16];

/** What a hall gains: banners at level 2, lamps at 3, and a string of pennants with gold stars on the poles at 4. `half`: half the hall's width. */
export function hallTrim(p: Palette, level: number, half: number): string {
  if (level < 2) return '';
  const banner = (x: number) => `<path d="M${x} 6v-92" stroke="${p.trim}" stroke-width="4.5" stroke-linecap="round"/><circle cx="${x}" cy="-88" r="4.5" fill="#ffd24d" stroke="${p.trim}" stroke-width="1.6"/><path d="M${x - 13}-80h26v44l-13-9-13 9z" fill="${p.flag}" stroke="${p.flag2}" stroke-width="2.2"/><path d="M${x} -70c-6 0-8-3-7-7 5 0 7 3 7 7zM${x}-71c0-5 3-7 7-7 0 5-2 7-7 7zM${x}-56v-15" fill="#7fd36b" stroke="#2f6a22" stroke-width="1.6"/>`;
  const lamp = (x: number) => `<path d="M${x} 8v-44" stroke="${p.trim}" stroke-width="3.6"/><circle cx="${x}" cy="-44" r="15" fill="#ffe9a0" opacity=".35"/><path d="M${x - 7}-36h14l-2-15h-10z" fill="#ffe08a" stroke="${p.trim}" stroke-width="2"/><path d="M${x - 9}-51h18l-9-8z" fill="${p.trim}"/>`;
  const string = (a: number, b: number, y: number) => { const n = 7; return `<path d="M${a} ${y}Q${(a + b) / 2} ${y + 34} ${b} ${y}" fill="none" stroke="${p.trim}" stroke-width="2"/>` + Array.from({ length: n }, (_, k) => { const t = (k + 0.5) / n, x = a + (b - a) * t, yy = y + 68 * t * (1 - t); return `<path d="M${x - 6} ${yy}h12l-6 11z" fill="${[p.flag, '#fff3d6', '#7a4fb0'][k % 3]}" stroke="${p.trim}" stroke-width="1.2"/>`; }).join(''); };
  const star = (at: number) => `<path d="M${at}-112l5.5 11.4 12.5 1.7-9.1 8.8 2.2 12.4L${at}-83.6l-11.1 5.9 2.2-12.4-9.1-8.8 12.5-1.7z" fill="#ffd24d" stroke="${p.trim}" stroke-width="2.4" stroke-linejoin="round"/>`;
  const x = half + 12, out = half + 36;
  return `<g class="halltrim">${banner(-x)}${banner(x)}${level >= 3 ? lamp(-out) + lamp(out) : ''}${level >= 4 ? string(-x, x, -88) + star(-x) + star(x) : ''}</g>`;
}

/** Timber round a hall that's growing: stone footings, then poles and beams, then a hoist over the roof. `stage`: 1 to 3 (scenes.ts, stageAt). */
export function hallTimber(half: number, top: number, stage: number): string {
  const pole = (x: number, h: number) => `<path d="M${x} 6v-${h}" stroke="#a8743c" stroke-width="6" stroke-linecap="round"/>`, bar = (x0: number, x1: number, y: number) => `<path d="M${x0} ${y}H${x1}" stroke="#c8925a" stroke-width="5" stroke-linecap="round"/>`;
  const side = (s: 1 | -1) => { const a = s * (half - 6), b = s * (half + 26);
    return pole(a, 104) + pole(b, 104) + bar(a, b, -34) + bar(a, b, -70) + bar(a, b, -100) + `<path d="M${a}-34L${b}-70M${b}-70L${a}-100" stroke="#8a5a2a" stroke-width="3"/>`; };
  return '<g class="halltimber">'
    + [half - 22, -half - 36].map((x) => `<rect x="${x}" y="-5" width="58" height="13" fill="#b9a88a" stroke="#6d6250" stroke-width="2.6"/><path d="M${x + 19}-5v13M${x + 39}-5v13" stroke="#6d6250" stroke-width="1.8"/>`).join('')
    + (stage >= 2 ? side(-1) + side(1) : '')
    + (stage >= 3 ? `<path d="M${-half - 26}-98L${-half * 0.4}-${top + 6}M${half + 26}-98L${half * 0.4}-${top + 6}M${-half * 0.4}-${top + 6}h${half * 0.8}" stroke="#a8743c" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M${half * 0.4}-${top + 6}v34" stroke="#444" stroke-width="2"/><rect x="${half * 0.4 - 12}" y="-${top - 28}" width="24" height="9" fill="#d9a66a" stroke="#6b3d1e" stroke-width="2"/>` : '')
    + '</g>';
}

/* ---------------------------------------------------------------- the dwelling, once it has grown (M2y) */

/** How much bigger the Drone Nest or the Acorn Drey is drawn at level 2, until its own painting is in. */
export const NEST_SIZE = [1, 1, 1.1];

/** What it gains: a door for the second unit at its foot (a stone stall under a great horn, or a badger's round door in a grassy bank), and a flag on top. `half` and `top`: the picture's own size. */
export function nestTrim(p: Palette, people: PeopleId, half: number, top: number): string {
  const x = -half * 0.62, flagpole = `<path d="M0-${top - 6}v-26" stroke="${p.trim}" stroke-width="3.4" stroke-linecap="round"/><path d="M1-${top + 19}h22l-6 7 6 7H1z" fill="${p.flag}" stroke="${p.flag2}" stroke-width="1.8"/>`;
  const door = people === 'hive'
    ? '<path d="M-34 8v-26q0-26 34-26t34 26V8z" fill="#d8b878" stroke="#6b4a1c" stroke-width="3" stroke-linejoin="round"/><path d="M-34-14h11M-30-30l11 6M30-30l-11 6M34-14H23M-34 0h11M34 0H23" stroke="#6b4a1c" stroke-width="2"/>'
      + '<path d="M-42-18Q-40-52 0-54 40-52 42-18 34-34 0-36-34-34-42-18z" fill="#e8a93a" stroke="#6b4a1c" stroke-width="3" stroke-linejoin="round"/><path d="M-26-44q-6 8-8 16M-9-52q-3 7-3 15M9-52q3 7 3 15M26-44q6 8 8 16" stroke="#b5761a" stroke-width="2" fill="none" stroke-linecap="round"/>'
      + '<path d="M-21 8v-20q0-16 21-16t21 16V8z" fill="#5a3418" stroke="#3a2412" stroke-width="2.6"/><path d="M-7 8v-34M7 8v-34" stroke="#7a5230" stroke-width="2"/><circle cx="12" cy="-8" r="2.4" fill="#ffd24d"/>'
      + '<path d="M-9-55Q-3-62 4-63 12-66 11-78 22-68 14-58 9-53 1-52z" fill="#fff1d0" stroke="#8a6a3a" stroke-width="2.2" stroke-linejoin="round"/>'
    : '<path d="M-44 9Q-42-40 0-42 42-40 44 9z" fill="#6aa84a" stroke="#33601f" stroke-width="3" stroke-linejoin="round"/><path d="M-36-8q6-3 9-8M27-24q6 3 10 9M-15-36q5-1 8-5" stroke="#33601f" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
      + '<circle cx="0" cy="-9" r="22" fill="#5a3418"/><circle cx="0" cy="-9" r="18" fill="#a8743c" stroke="#3a2412" stroke-width="2.4"/><path d="M-6-26V8M6-26V8" stroke="#7a5230" stroke-width="2"/><circle cx="11" cy="-8" r="2.4" fill="#ffd24d" stroke="#3a2412" stroke-width="1"/><path d="M-22 9h44" stroke="#5a3418" stroke-width="4" stroke-linecap="round"/>'
      + '<circle cx="0" cy="-44" r="11" fill="#c48f52" stroke="#4e3018" stroke-width="2.4"/><path d="M-5-45q5-5 10 0z" fill="#6b4426"/><path d="M-4-44q0 6 4 8 4-2 4-8z" fill="#f2c24e" stroke="#7a4d0c" stroke-width="1"/>';
  return `<g class="nesttrim">${flagpole}<g transform="translate(${Math.round(x)} 2) scale(.8)">${door}</g></g>`;
}
