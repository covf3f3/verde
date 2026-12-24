/**
 * Verde · a town's wall and its shooter towers (M2z) [Sean 12/23: "a wall that appears at the front of the town
 * image and a subsequent upgrade adds shooter towers"]. Sean painted the ten pieces the same evening; the drawings
 * in code stay for a build without them.
 *
 * In the town, the wall runs along the bottom edge in a strip of its own: the scene behind it moves up by WALL_RISE,
 * so it covers no building, name or citizen. Its towers stand in the gaps between the front names. On the
 * battlefield (fightview.ts), each hex of the wall is a block, with the open gate in the middle row and a tower
 * standing on two of the blocks. The Hive builds with wax, and the Bramble grows a hedge with thorns and roses.
 */
import type { PeopleId } from './data';
import type { Pic } from './scenes';

/** A people's painted pieces (art.ts wallPics), or null for one that has none. */
export type WallPics = (piece: 'block' | 'tower' | 'section' | 'gate' | 'post') => Pic | null;
const n1 = (x: number) => Math.round(x * 10) / 10;
/** A painted piece standing on x,y, `k` times its size. */
const put = (p: Pic, x: number, y: number, k = 1): string => `<image href="${p.src}" x="${n1(x - p.ax * k)}" y="${n1(y - p.ay * k)}" width="${n1(p.w * k)}" height="${n1(p.h * k)}"/>`;

/** How far a walled town's scene moves up, in scene pixels: the sky gives up the room. */
export const WALL_RISE = 32;
/** The scene's size, where the wall's top is, and where its towers stand. */
const W = 1024, H = 418, TOP = 393, ROAD = 512;
export const TOWER_X = [221, 799];
const GATE_X = [446, 578];

const hexPath = (x: number, y: number, r: number) => `M${x - r} ${y}l${r / 2}-${(r * 0.87).toFixed(1)}h${r}l${r / 2} ${(r * 0.87).toFixed(1)}-${r / 2} ${(r * 0.87).toFixed(1)}h-${r}z`;
const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, k) => a + k * step);

/** Wax blocks: a row of honeycomb, a brown rail, and a cap on every other cell. */
function waxRun(a: number, b: number): string {
  const cells = range(a + 9, b - 5, 18).map((x, k) => hexPath(x, H - 9 - (k % 2) * 5, 8)).join('');
  const caps = range(a + 14, b - 10, 36).map((x) => `M${x - 10} ${TOP + 3}v-6h20v6z`).join('');
  return `<path d="M${a} ${H + 4}V${TOP + 2}H${b}V${H + 4}z" fill="#f0b83c" stroke="#7a4a08" stroke-width="2.5"/>`
    + `<path d="${cells}" fill="#ffe08a" stroke="#c98a16" stroke-width="1.5"/><path d="${caps}" fill="#ffd257" stroke="#7a4a08" stroke-width="2.2" stroke-linejoin="round"/><path d="M${a} ${TOP + 6}H${b}" stroke="#7a4a08" stroke-width="2.4"/>`;
}

/** A living hedge: rounded bushes, thorns along the top, and roses. */
function hedgeRun(a: number, b: number): string {
  const back = range(a + 6, b - 4, 22).map((x, k) => `<ellipse cx="${x}" cy="${TOP + 9 + (k % 2) * 2}" rx="16" ry="11"/>`).join('');
  const front = range(a + 12, b - 8, 22).map((x, k) => `<ellipse cx="${x}" cy="${TOP + 17 - (k % 2) * 2}" rx="15" ry="9"/>`).join('');
  const thorns = range(a + 8, b - 8, 22).map((x, k) => `M${x - 3} ${TOP + 1 + (k % 2) * 2}l${k % 2 ? 5 : 1}-9 ${k % 2 ? 1 : 5} 9z`).join('');
  const roses = range(a + 26, b - 14, 66).map((x, k) => `<circle cx="${x}" cy="${TOP + 12 + (k % 2) * 5}" r="4.6" fill="#e0425c" stroke="#7a1428" stroke-width="1.4"/><circle cx="${x}" cy="${TOP + 12 + (k % 2) * 5}" r="1.7" fill="#ffd1da"/>`).join('');
  return `<path d="M${a} ${H + 4}V${TOP + 10}H${b}V${H + 4}z" fill="#2c6330"/><path d="${thorns}" fill="#5a3418"/><g fill="#377a3a" stroke="#1c4722" stroke-width="2">${back}</g><g fill="#4f9a48" stroke="#1c4722" stroke-width="1.6">${front}</g>${roses}`;
}

/** The gate: two wooden doors between posts, over the road. */
function gate(people: PeopleId): string {
  const [a, b] = GATE_X, mid = (a + b) / 2, hive = people === 'hive';
  const boards = range(a + 14, b - 10, 12).map((x) => `M${x} ${TOP + 4}V${H}`).join('');
  const post = (x: number) => (hive
    ? `<path d="M${x - 8} ${H + 4}V${TOP - 1}h16V${H + 4}z" fill="#ffd257" stroke="#7a4a08" stroke-width="2.4"/><path d="${hexPath(x, TOP - 6, 8)}" fill="#ffb52e" stroke="#7a4a08" stroke-width="2.2"/>`
    : `<path d="M${x - 6} ${H + 4}q-3-14 0-${H - TOP + 4}h12q3 14 0 ${H - TOP + 4}z" fill="#7a5230" stroke="#3f2611" stroke-width="2.4"/><circle cx="${x}" cy="${TOP - 4}" r="7" fill="#4f9a48" stroke="#1c4722" stroke-width="2"/><circle cx="${x}" cy="${TOP - 4}" r="3.4" fill="#e0425c" stroke="#7a1428" stroke-width="1.2"/>`);
  return `<path d="M${a} ${H + 4}V${TOP + 5}Q${mid} ${TOP - 3} ${b} ${TOP + 5}V${H + 4}z" fill="#a8743c" stroke="#5a3418" stroke-width="2.6"/><path d="${boards}" stroke="#6b3d1e" stroke-width="1.4"/>`
    + `<path d="M${a} ${TOP + 11}H${b}M${a} ${H - 5}H${b}" stroke="${hive ? '#7a4a08' : '#3f6b2a'}" stroke-width="3.4"/><path d="M${mid} ${TOP + 1}V${H}" stroke="#3f2611" stroke-width="3"/><circle cx="${mid - 7}" cy="${TOP + 16}" r="2.4" fill="#ffd57a"/><circle cx="${mid + 7}" cy="${TOP + 16}" r="2.4" fill="#ffd57a"/>${post(a)}${post(b)}`;
}

/** The painted wall: its long section again and again from the gate out to both edges, and the gate in front, over the road. */
function paintedStrip(section: Pic, gatePic: Pic): string {
  const lap = 3, k = 0.86, half = (gatePic.w / 2) * k - 6, // the gate stays below the citizens on the road behind it
    step = section.w - lap, out: string[] = [];
  for (let x = ROAD + half; x < W + 4; x += step) out.push(put(section, x + section.w / 2, H + 2), put(section, 2 * ROAD - x - section.w / 2, H + 2));
  return `<g class="rampart">${out.reverse().join('')}${put(gatePic, ROAD, H + 2, k)}</g>`;
}

/** The wall along the bottom of the town scene. */
export const wallStrip = (people: PeopleId, pics?: WallPics | null): string => { const s = pics?.('section'), g = pics?.('gate'); if (s && g) return paintedStrip(s, g); const run = people === 'hive' ? waxRun : hedgeRun; return `<g class="rampart">${run(-4, GATE_X[0])}${run(GATE_X[1], W + 4)}${gate(people)}</g>`; };

/** Someone up on a tower: the people's first unit, painted or drawn by the caller, about 34 wide and standing on 0,0. */
export type Shooter = string;

/** One tower on 0,0, about 34 wide and 56 tall to its deck: a comb of wax, or a post of living wood. */
/** Where a tower's deck is, as a share of its painting's height: the shooter stands there. */
const DECK: Record<PeopleId, number> = { hive: 0.765, bramble: 0.725 };
/** A painted tower on 0,0, `tall` pixels high, with its shooter up on the deck. */
export const paintedTower = (people: PeopleId, pic: Pic, shooter: Shooter, tall: number): string => `${put(pic, 0, 0, tall / pic.h)}<g transform="translate(0 ${n1(-tall * DECK[people])})">${shooter}</g>`;

export function tower(people: PeopleId, shooter: Shooter): string {
  const deck = (c: string, t: string) => `<path d="M-20-54h40v9h-40z" fill="${c}" stroke="${t}" stroke-width="2.4"/><path d="M-20-54v-7h8v7M-4-54v-7h8v7M12-54v-7h8v7" fill="${c}" stroke="${t}" stroke-width="2.2"/>`;
  return people === 'hive'
    ? `<path d="M-14 4l2-49h24l2 49z" fill="#f0b83c" stroke="#7a4a08" stroke-width="2.6"/><path d="${hexPath(0, -30, 7)}" fill="#5a3418" stroke="#7a4a08" stroke-width="2"/><path d="${hexPath(-6, -13, 5)}${hexPath(6, -13, 5)}" fill="#ffe08a" stroke="#c98a16" stroke-width="1.5"/><g transform="translate(0 -52)">${shooter}</g>${deck('#ffd257', '#7a4a08')}`
    : `<path d="M-11 4q4-26 0-49h22q-4 24 0 49z" fill="#7a5230" stroke="#3f2611" stroke-width="2.6"/><path d="M-4-2q3-18 0-38M4-2q-2-16 1-38" stroke="#3f2611" stroke-width="1.4" fill="none"/><circle cx="0" cy="-28" r="5.5" fill="#2b1a0c" stroke="#3f2611" stroke-width="2"/><g transform="translate(0 -52)">${shooter}</g>${deck('#9a6b3f', '#3f2611')}<g fill="#4f9a48" stroke="#1c4722" stroke-width="1.4"><ellipse cx="-17" cy="-43" rx="8" ry="4.5"/><ellipse cx="2" cy="-42" rx="9" ry="4.5"/><ellipse cx="17" cy="-43" rx="8" ry="4.5"/></g>`;
}
/** Both towers, in the gaps between the front names. */
export const wallTowers = (people: PeopleId, shooter: Shooter, pics?: WallPics | null): string => { const p = pics?.('tower'); return TOWER_X.map((x) => `<g transform="translate(${x} ${p ? H + 2 : H - 2})">${p ? paintedTower(people, p, shooter, 86) : tower(people, shooter)}</g>`).join(''); };

/** What raiders leave of a building they wreck, on 0,0: its foundation, tumbled stones and broken boards. It goes back up from here. */
export const rubble = (): string => '<g class="bld wreck"><ellipse cx="0" cy="2" rx="80" ry="12" fill="#0002"/><path d="M-70-2l10-12h118l12 12-10 6H-60z" fill="#b9a88a" stroke="#6d6250" stroke-width="2.5" stroke-linejoin="round"/>'
  + '<path d="M-52-12l52-30 6 8-48 28zM10-12l-26-34 9-5 28 38zM24-10l44-22 5 9-42 18z" fill="#a8743c" stroke="#5a3418" stroke-width="2.4" stroke-linejoin="round"/>'
  + '<g fill="#cfc4ad" stroke="#6d6250" stroke-width="2"><rect x="-64" y="-16" width="20" height="13" rx="3"/><rect x="-14" y="-15" width="24" height="14" rx="3"/><rect x="44" y="-14" width="18" height="12" rx="3"/><rect x="-36" y="-9" width="17" height="11" rx="3"/></g></g>';

/* ---------------------------------------------------------------- on the battlefield */

/** One hex of the wall, standing on 0,0 (the hex's middle), about 72 wide and 58 tall. */
export function block(people: PeopleId, pics?: WallPics | null): string {
  const p = pics?.('block');
  if (p) return `<ellipse cx="0" cy="20" rx="38" ry="9" fill="#0003"/>${put(p, 0, 30)}`;
  return people === 'hive'
    ? '<ellipse cx="0" cy="18" rx="36" ry="10" fill="#0003"/><path d="M-35 16V-24l10-8h50l10 8V16l-10 8h-50z" fill="#f0b83c" stroke="#7a4a08" stroke-width="2.6" stroke-linejoin="round"/><path d="M-35-24l10 7h50l10-7" fill="none" stroke="#7a4a08" stroke-width="2"/>'
      + `<path d="${[[-20, -4], [0, -4], [20, -4], [-10, 11], [10, 11]].map(([x, y]) => hexPath(x, y, 9)).join('')}" fill="#ffe08a" stroke="#c98a16" stroke-width="1.6"/><path d="M-32-24v-10h14v7M-7-32v-9h14v9M18-27v-7h14v10" fill="#ffd257" stroke="#7a4a08" stroke-width="2.4" stroke-linejoin="round"/>`
    : '<ellipse cx="0" cy="18" rx="38" ry="10" fill="#0003"/><g fill="#5a3418"><path d="M-26-26l-3-13 9 9z"/><path d="M-3-33l3-13 6 12z"/><path d="M22-26l7-12 1 13z"/><path d="M-37-4l-9-6 10-2z"/><path d="M37-4l9-6-10-2z"/></g><g fill="#377a3a" stroke="#1c4722" stroke-width="2.4"><ellipse cx="-18" cy="-14" rx="20" ry="17"/><ellipse cx="17" cy="-14" rx="21" ry="17"/><ellipse cx="0" cy="-21" rx="18" ry="14"/></g>'
      + '<g fill="#4f9a48" stroke="#1c4722" stroke-width="2"><ellipse cx="-19" cy="7" rx="19" ry="15"/><ellipse cx="19" cy="7" rx="19" ry="15"/><ellipse cx="0" cy="3" rx="17" ry="14"/></g><g fill="#e0425c" stroke="#7a1428" stroke-width="1.6"><circle cx="-13" cy="-10" r="5"/><circle cx="20" cy="1" r="5"/><circle cx="-24" cy="9" r="4.4"/></g><g fill="#ffd1da"><circle cx="-13" cy="-10" r="1.9"/><circle cx="20" cy="1" r="1.9"/><circle cx="-24" cy="9" r="1.7"/></g>';
}
/** A sunflower on its stem, its foot on 0,0. */
const flower = (x: number, y: number, k: number, lean = 0): string => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${k})"><path d="M0 0q-3-12 0-24" stroke="#2f6b2a" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M-1-9q-10-1-11-8 9-1 11 6zM1-12q9-2 9-9-8 0-9 7z" fill="#4f9a48" stroke="#1c4722" stroke-width="1.3"/>`
  + `<g fill="#ffd23f" stroke="#a8640c" stroke-width="1.3">${Array.from({ length: 8 }, (_, n) => `<ellipse cx="0" cy="-8.5" rx="3.6" ry="5.6" transform="translate(0 -29) rotate(${n * 45})"/>`).join('')}</g><circle cx="0" cy="-29" r="5.2" fill="#7a4a1c" stroke="#4a2a0c" stroke-width="1.5"/></g>`;
/** The flowers Wallflowers grows on a section, over the block while it still stands (M3g). */
export const sprouts = (): string => `${flower(-22, 14, 0.8, -14)}${flower(20, 12, 0.85, 12)}${flower(-2, -14, 1)}`;
/** A section of wall that has come down: chunks of its own block, tumbled about, with flowers growing between them (M3g). */
export function gap(people: PeopleId, pics?: WallPics | null): string {
  const p = pics?.('block');
  // a piece of the painted block, cut from it and tipped over
  const chunk = (x: number, y: number, turn: number, [cx, cy, w, hh]: number[], k = 0.8): string => (p ? `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})"><svg x="${n1((-w * p.w) / 2)}" y="${n1((-hh * p.h) / 2)}" width="${n1(w * p.w)}" height="${n1(hh * p.h)}" viewBox="${n1(cx * p.w)} ${n1(cy * p.h)} ${n1(w * p.w)} ${n1(hh * p.h)}"><image href="${p.src}" x="0" y="0" width="${n1(p.w)}" height="${n1(p.h)}"/></svg></g>` : '');
  const lump = (x: number, y: number, turn: number, w: number): string => `<rect x="${-w / 2}" y="-7" width="${w}" height="14" rx="4" transform="translate(${x} ${y}) rotate(${turn})" fill="${people === 'hive' ? '#f0b83c' : '#4f9a48'}" stroke="${people === 'hive' ? '#7a4a08' : '#1c4722'}" stroke-width="2.2"/>`;
  const bits = p ? chunk(-20, 16, -24, [0.08, 0.42, 0.42, 0.34]) + chunk(21, 18, 17, [0.5, 0.42, 0.42, 0.34]) + chunk(1, 25, 6, [0.28, 0.5, 0.44, 0.3], 0.7) : lump(-20, 16, -20, 26) + lump(20, 18, 15, 28) + lump(0, 25, 4, 24);
  return `<ellipse cx="0" cy="22" rx="38" ry="9" fill="#0003"/>${flower(-6, 14, 0.62, -8)}${bits}${flower(-33, 22, 0.55, -12)}${flower(33, 24, 0.6, 14)}`;
}
/**
 * The open gate, on its hex's middle: raiders come through sideways, so one short post stands behind them, against the
 * wall there, and one in front. A worn road runs between.
 */
const gatePost = (people: PeopleId, flag: boolean, pic?: Pic | null): string => (pic ? put(pic, 0, 6, 0.62) : people === 'hive'
  ? `<path d="M-9 5V-24h18V5z" fill="#ffd257" stroke="#7a4a08" stroke-width="2.6"/><path d="${hexPath(0, -30, 11)}" fill="#ffb52e" stroke="#7a4a08" stroke-width="2.4"/>${flag ? '<path d="M0-38v-22" stroke="#7a4a08" stroke-width="3"/><path d="M0-60h22l-6 7 6 7H0z" fill="#ffcf3a" stroke="#2a1d05" stroke-width="1.8"/>' : ''}`
  : `<path d="M-8 5q-4-14 0-30h16q4 16 0 30z" fill="#7a5230" stroke="#3f2611" stroke-width="2.6"/><circle cx="0" cy="-29" r="10" fill="#4f9a48" stroke="#1c4722" stroke-width="2.2"/><circle cx="0" cy="-29" r="4.8" fill="#e0425c" stroke="#7a1428" stroke-width="1.5"/>${flag ? '<path d="M0-38v-22" stroke="#3f2611" stroke-width="3"/><path d="M0-60h22l-6 7 6 7H0z" fill="#e0425c" stroke="#7a1428" stroke-width="1.8"/>' : ''}`);
export const openGate = (people: PeopleId, pics?: WallPics | null): { far: string; near: string } => ({
  far: `<ellipse cx="0" cy="8" rx="58" ry="15" fill="#d9b67c" stroke="#a8834a" stroke-width="2" opacity=".85"/><path d="M-34 5h16M-8 12h18M20 4h14" stroke="#a8834a" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><g transform="translate(2 -21)">${gatePost(people, true, pics?.('post'))}</g>`,
  near: `<g transform="translate(2 36)">${gatePost(people, false, pics?.('post'))}</g>`,
});
