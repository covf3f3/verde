/**
 * Verde · coded art for the realm: the island map and the town that grows. Placeholder art drawn
 * in SVG until Sean's painted versions arrive (design doc §11a); every picture also has words
 * beside it, so color is never the only signal. Pixel positions here are drawing only, never math
 * a student sees.
 */
import { COLS, ROWS, type Hex, type Island, type Terrain } from './island';
import type { BuildingId, Town } from './realm';
import type { SiteKind } from './island';
import type { PeopleId } from './data';

/* ---------------------------------------------------------------- the island */

export const HEX_R = 22;
const SQ3 = Math.sqrt(3);
const HW = SQ3 * HEX_R;
export const MAP_W = Math.ceil(HW * (COLS + 0.5));
export const MAP_H = Math.ceil(HEX_R * 1.5 * (ROWS - 1) + 2 * HEX_R);

export function hexCenter(h: Hex): [number, number] {
  return [HW * (h.x + 0.5 * (h.y & 1)) + HW / 2, HEX_R * 1.5 * h.y + HEX_R];
}

function corners(r: number): string {
  const pts: string[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k - 90);
    pts.push(`${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}
const HEX = corners(HEX_R - 0.6);
const HEX_IN = corners(HEX_R - 3);

const FILL: Record<Terrain, string> = { water: '#3f86c9', sand: '#f0d98c', grass: '#93d46c', forest: '#67b45a', hills: '#bcc56c', mountain: '#a3a1b4' };
const DECOR: Record<Terrain, string> = {
  water: '<path d="M-9 1q4.5-4 9 0t9 0" stroke="#a9d4f5" stroke-width="2" fill="none" stroke-linecap="round"/>',
  sand: '<circle cx="-6" cy="3" r="1.6" fill="#c9a24e"/><circle cx="4" cy="-4" r="1.6" fill="#c9a24e"/><circle cx="6" cy="6" r="1.6" fill="#c9a24e"/>',
  grass: '<path d="M-8 6l2-6 2 6M3 0l2-6 2 6" stroke="#4f9a3c" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  forest: '<g transform="translate(-6 1)"><rect x="-1.5" y="3" width="3" height="5" fill="#6b3d1e"/><path d="M-7 4L0-10 7 4z" fill="#2f7a3a" stroke="#1d4f25" stroke-width="1.2"/></g>'
    + '<g transform="translate(6 3)"><rect x="-1.5" y="3" width="3" height="5" fill="#6b3d1e"/><path d="M-7 4L0-10 7 4z" fill="#3a8c43" stroke="#1d4f25" stroke-width="1.2"/></g>',
  hills: '<path d="M-13 8q7-14 14 0z" fill="#9aa04a" stroke="#6c7030" stroke-width="1.5"/><path d="M-1 6q7-13 13 0z" fill="#a9ae55" stroke="#6c7030" stroke-width="1.5"/>',
  mountain: '<path d="M-14 10L-3-13 8 10z" fill="#8a8a9a" stroke="#55556a" stroke-width="1.5"/><path d="M-7-5l4-8 4 8-2-2-2 2z" fill="#fff"/><path d="M0 10l7-13 8 13z" fill="#7a7a8c" stroke="#55556a" stroke-width="1.5"/>',
};

const SAWMILL = '<g><circle cx="-4" cy="-4" r="8" fill="#d7dbe4" stroke="#55556a" stroke-width="1.5"/><path d="M-4-12l1.5 3M3-7l-3 1.5M4 1l-3-1.5M-4 4l-1.5-3M-11 1l3-1.5M-12-6l3 1.5" stroke="#55556a" stroke-width="1.5"/>'
  + '<circle cx="-4" cy="-4" r="2" fill="#55556a"/><rect x="-10" y="5" width="20" height="6" rx="3" fill="#d9a66a" stroke="#6b3d1e" stroke-width="1.5"/></g>';
const PIT = '<g><rect x="-11" y="-2" width="10" height="8" fill="#cfcde0" stroke="#55556a" stroke-width="1.5"/><rect x="0" y="-2" width="10" height="8" fill="#cfcde0" stroke="#55556a" stroke-width="1.5"/>'
  + '<rect x="-6" y="-10" width="10" height="8" fill="#dcdbea" stroke="#55556a" stroke-width="1.5"/><path d="M4-13l9 9" stroke="#6b3d1e" stroke-width="2"/><path d="M10-14l5 3-3 2z" fill="#8a8a9a"/></g>';

export const SEEDLING_SVG = '<g class="seedling"><circle r="13" fill="#fff8d8" stroke="#2f6a22" stroke-width="2.5"/>'
  + '<path d="M0 9V-1" stroke="#3f8a2c" stroke-width="3" stroke-linecap="round"/>'
  + '<path d="M0 1c-7 0-10-5-9-9 6 0 9 4 9 9z" fill="#7fd36b" stroke="#2f6a22" stroke-width="1.5"/>'
  + '<path d="M0-2c0-5 4-8 9-8 0 5-3 8-9 8z" fill="#9be07f" stroke="#2f6a22" stroke-width="1.5"/></g>';

const TOWN_TOKEN = (people: PeopleId) => `<g class="towntoken"><path d="M-12 9V-2L0-12 12-2V9z" fill="#f6e7bd" stroke="#5a3418" stroke-width="2"/>`
  + `<path d="M-14-1L0-14 14-1" fill="none" stroke="${people === 'hive' ? '#d98a14' : '#3f7a33'}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`
  + '<rect x="-3" y="1" width="6" height="8" fill="#7a4a08"/><path d="M0-14v-9" stroke="#5a3418" stroke-width="2"/>'
  + `<path d="M0-23h9l-3 3 3 3H0z" fill="${people === 'hive' ? '#ffcf3a' : '#e0425c'}"/></g>`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface MapView {
  island: Island;
  explored: Set<number>;
  reach: Map<number, number>; // hex index → moves it costs
  seedling: Hex | null;
  hero: Hex | null;
  heroSrc?: string; // the ruler's portrait, for the ruler's token
  sites: { kind: SiteKind; x: number; y: number; claimed: boolean }[];
  towns: Town[];
  selected: Hex | null;
  people: PeopleId;
}

/** The island as SVG markup. Each explored hex carries data-i; reachable ones are buttons for the keyboard too. */
export function islandSvg(v: MapView): string {
  const out: string[] = [`<svg viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" class="map" role="group" aria-label="The island">`,
    `<rect width="${MAP_W}" height="${MAP_H}" rx="12" fill="#2b6fae"/>`];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const i = y * COLS + x, [cx, cy] = hexCenter({ x, y }), t = v.island.tiles[i];
    if (!v.explored.has(i)) {
      out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" aria-hidden="true"><polygon points="${HEX}" fill="#2a2350" stroke="#3a3168" stroke-width="1.2"/>`
        + `<circle cx="-5" cy="2" r="5" fill="#332b5e"/><circle cx="4" cy="-1" r="6" fill="#332b5e"/></g>`);
      continue;
    }
    const cost = v.reach.get(i);
    const canGo = cost !== undefined && cost > 0;
    const label = `${t === 'grass' ? 'Meadow' : t === 'sand' ? 'Beach' : t[0].toUpperCase() + t.slice(1)}${canGo ? `, ${cost} ${cost === 1 ? 'move' : 'moves'} away` : ''}`;
    out.push(`<g class="hex ${canGo ? 'walk' : ''}" data-i="${i}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})"${canGo ? ` tabindex="0" role="button" aria-label="${label}"` : ''}>`
      + `<polygon points="${HEX}" fill="${FILL[t]}" stroke="${t === 'water' ? '#2f72b0' : '#4b7d3a'}" stroke-width="1"/>${DECOR[t]}`
      + (canGo ? `<polygon class="reach" points="${HEX_IN}" fill="#fff3" stroke="#fff6c8" stroke-width="2.5" stroke-dasharray="5 3"/>`
        + `<circle cx="0" cy="11" r="7" fill="#fff6c8" stroke="#5a3418" stroke-width="1.2"/><text x="0" y="15" text-anchor="middle" class="cost">${cost}</text>` : '')
      + '</g>');
  }
  for (const st of v.sites) {
    if (!v.explored.has(st.y * COLS + st.x)) continue;
    const [cx, cy] = hexCenter(st);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" pointer-events="none">${st.kind === 'sawmill' ? SAWMILL : PIT}`
      + (st.claimed ? `<path d="M9-4v-16" stroke="#5a3418" stroke-width="2"/><path d="M9-20h10l-3 3 3 3H9z" fill="${v.people === 'hive' ? '#ffcf3a' : '#e0425c'}" stroke="#2a1d05" stroke-width="1"/>` : '')
      + '</g>');
  }
  for (const t of v.towns) {
    const [cx, cy] = hexCenter(t);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" class="townmark" data-i="${t.y * COLS + t.x}">${TOWN_TOKEN(v.people)}`
      + `<text y="27" text-anchor="middle" class="tname">${esc(t.name)}</text></g>`);
  }
  if (v.selected) {
    const [cx, cy] = hexCenter(v.selected);
    out.push(`<polygon points="${corners(HEX_R - 1.5)}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" fill="none" stroke="#fff" stroke-width="4" pointer-events="none"/>`);
  }
  if (v.seedling) {
    const [cx, cy] = hexCenter(v.seedling);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${(cy - 2).toFixed(1)})" pointer-events="none">${SEEDLING_SVG}</g>`);
  }
  if (v.hero) {
    const [cx, cy] = hexCenter(v.hero);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${(cy - 4).toFixed(1)})" pointer-events="none" class="herotoken">`
      + '<defs><clipPath id="heroclip"><circle r="13"/></clipPath></defs><circle r="15.5" fill="#ffd57a" stroke="#7a4a08" stroke-width="2"/>'
      + (v.heroSrc ? `<image href="${v.heroSrc}" x="-20" y="-15" width="40" height="36.5" clip-path="url(#heroclip)" preserveAspectRatio="xMidYMin slice"/>` : '<text y="6" text-anchor="middle" font-size="16">👑</text>')
      + '</g>');
  }
  out.push('</svg>');
  return out.join('');
}

/* ---------------------------------------------------------------- the town */

export const SCENE_W = 1024, SCENE_H = 418;

/** Where each building stands in the town scene (its base, in scene pixels). */
export const PLOTS: Record<BuildingId, [number, number]> = { hall: [512, 262], farm: [196, 372], lumber: [190, 236], quarry: [832, 236], market: [828, 372] };

interface Palette { wall: string; roof: string; trim: string; flag: string; flag2: string }
const PALETTE: Record<PeopleId, Palette> = {
  hive: { wall: '#f6d98a', roof: '#e09a2a', trim: '#7a4a08', flag: '#ffcf3a', flag2: '#2a1d05' },
  bramble: { wall: '#d6ad74', roof: '#4f8a3c', trim: '#5a3418', flag: '#e0425c', flag2: '#7a1428' },
};

function hall(p: Palette, people: PeopleId): string {
  const windows = people === 'hive'
    ? [-48, 48].map((x) => `<path d="M${x - 11} -78l5.5-9.5h11l5.5 9.5-5.5 9.5h-11z" fill="#8fd3ff" stroke="${p.trim}" stroke-width="3"/>`).join('')
    : [-48, 48].map((x) => `<rect x="${x - 10}" y="-90" width="20" height="22" rx="10" fill="#8fd3ff" stroke="${p.trim}" stroke-width="3"/>`).join('');
  // Bramble roofs carry thorns along both slopes.
  const roofTrim = people === 'bramble'
    ? '<g fill="#5a3418">' + [-78, -52, -26, 26, 52, 78].map((x) => {
      const y = -108 - ((104 - Math.abs(x)) * 68) / 104;
      return `<path d="M${x - 5} ${y + 2}l${x < 0 ? -4 : 4} -11 ${x < 0 ? 12 : -2} 6z"/>`;
    }).join('') + '</g>'
    : '';
  return `<g class="bld hall">`
    + `<ellipse cx="0" cy="4" rx="112" ry="16" fill="#0002"/>`
    + `<rect x="-96" y="-22" width="192" height="24" rx="4" fill="#b9a88a" stroke="#6d6250" stroke-width="3"/>`
    + `<rect x="-84" y="-112" width="168" height="92" fill="${p.wall}" stroke="${p.trim}" stroke-width="4"/>`
    + (people === 'bramble' ? '<path d="M-84-90h168M-84-66h168M-84-42h168" stroke="#a9824f" stroke-width="2"/>' : '<path d="M-84-90h168M-84-60h168" stroke="#e0b65a" stroke-width="2"/>')
    + windows
    + `<path d="M-20 -22v-34a20 20 0 0 1 40 0v34z" fill="${p.trim}"/><circle cx="10" cy="-40" r="2.5" fill="#ffd57a"/>`
    + `<path d="M-104 -108L0 -176 104 -108z" fill="${p.roof}" stroke="${p.trim}" stroke-width="4" stroke-linejoin="round"/>`
    + roofTrim
    + `<path d="M0 -176v-42" stroke="${p.trim}" stroke-width="4"/><path d="M0 -218h34l-9 8 9 8H0z" fill="${p.flag}" stroke="${p.flag2}" stroke-width="2"/>`
    + `<circle cx="0" cy="-134" r="14" fill="#fff8d8" stroke="${p.trim}" stroke-width="3"/>`
    + `<path d="M0 -127v-9M0 -136c-5 0-7-3-6-6 4 0 6 2 6 6zM0 -137c0-4 3-6 6-6 0 4-2 6-6 6z" stroke="#3f8a2c" stroke-width="2" fill="#7fd36b"/>`
    + `</g>`;
}

function farm(p: Palette): string {
  const rows = [0, 1, 2, 3].map((r) => {
    const y = -46 + r * 13, x0 = -104 + r * 8;
    return `<path d="M${x0} ${y}h104" stroke="#8a6a2a" stroke-width="3"/>` + [0, 1, 2, 3, 4, 5, 6].map((k) =>
      `<path d="M${x0 + 8 + k * 14} ${y}l-3-9M${x0 + 8 + k * 14} ${y}l0-11M${x0 + 8 + k * 14} ${y}l3-9" stroke="#d9a520" stroke-width="2.2" stroke-linecap="round"/>`).join('');
  }).join('');
  return `<g class="bld farm"><ellipse cx="-10" cy="4" rx="118" ry="14" fill="#0002"/>`
    + `<path d="M-112 2l18-62h118l-18 62z" fill="#c99a52" stroke="#8a6a2a" stroke-width="3"/>${rows}`
    + `<rect x="30" y="-56" width="66" height="58" fill="#c0503a" stroke="${p.trim}" stroke-width="3"/>`
    + `<path d="M24 -54L63 -86 102 -54z" fill="#7a2f22" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M50 2v-30h26v30z" fill="#fff1d6" stroke="${p.trim}" stroke-width="2.5"/><path d="M50-28l26 30M76-28L50 2" stroke="${p.trim}" stroke-width="2"/></g>`;
}

function lumber(p: Palette): string {
  const logs = [[-60, -14], [-36, -14], [-12, -14], [-48, -36], [-24, -36], [-36, -58]].map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="12" fill="#d9a66a" stroke="#6b3d1e" stroke-width="3"/><circle cx="${x}" cy="${y}" r="5" fill="none" stroke="#a8743c" stroke-width="2"/>`).join('');
  return `<g class="bld lumber"><ellipse cx="0" cy="4" rx="92" ry="12" fill="#0002"/>`
    + `<rect x="10" y="-62" width="70" height="62" fill="#a8743c" stroke="${p.trim}" stroke-width="3"/>`
    + `<path d="M4 -60L45 -92 86 -60z" fill="${p.roof}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M36 0v-28h20v28z" fill="${p.trim}"/>${logs}`
    + `<path d="M-84 0h20v-10h-20z" fill="#8a5a2a"/><path d="M-74 -10l14-22" stroke="#8a8a9a" stroke-width="4"/><path d="M-62 -34l8 4-3 7z" fill="#cfd3dc"/></g>`;
}

function quarry(p: Palette): string {
  return `<g class="bld quarry"><ellipse cx="0" cy="4" rx="100" ry="12" fill="#0002"/>`
    + `<path d="M-96 2l22-74 40-18 38 22 30-6 40 76z" fill="#a3a1b4" stroke="#55556a" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M-70-40l20 8M-20-58l14 16M34-36l18 6" stroke="#6f6e82" stroke-width="3"/>`
    + `<rect x="-58" y="-22" width="26" height="20" fill="#cfcde0" stroke="#55556a" stroke-width="2.5"/><rect x="-28" y="-22" width="26" height="20" fill="#cfcde0" stroke="#55556a" stroke-width="2.5"/>`
    + `<rect x="-43" y="-42" width="26" height="20" fill="#dcdbea" stroke="#55556a" stroke-width="2.5"/>`
    + `<path d="M40 0v-78h6v78zM43-76l50 20" stroke="${p.trim}" stroke-width="5" stroke-linecap="round"/><path d="M90-56v18" stroke="#444" stroke-width="2"/>`
    + `<rect x="82" y="-40" width="16" height="12" fill="#cfcde0" stroke="#55556a" stroke-width="2"/></g>`;
}

function market(p: Palette): string {
  const stall = (x: number, a: string, b: string) => `<g transform="translate(${x} 0)">`
    + `<rect x="-30" y="-34" width="60" height="34" fill="#c99a52" stroke="${p.trim}" stroke-width="3"/>`
    + `<path d="M-30-34v-30M30-34v-30" stroke="${p.trim}" stroke-width="4"/>`
    + `<path d="M-38-60h76l-6 16h-64z" fill="${a}" stroke="${p.trim}" stroke-width="2.5"/>`
    + `<path d="M-26-60l-4 16M-8-60l-2 16M10-60v16M28-60l2 16" stroke="${b}" stroke-width="7"/>`
    + `<circle cx="-14" cy="-38" r="6" fill="#e0425c"/><circle cx="0" cy="-38" r="6" fill="#ffcf3a"/><circle cx="14" cy="-38" r="6" fill="#7fd36b"/></g>`;
  return `<g class="bld market"><ellipse cx="0" cy="4" rx="104" ry="12" fill="#0002"/>${stall(-48, '#fff', '#d94a4a')}${stall(48, '#fff', '#3f86c9')}`
    + `<circle cx="0" cy="-86" r="14" fill="#ffd57a" stroke="#8a5d0e" stroke-width="3"/><text x="0" y="-80" text-anchor="middle" class="coinmark">G</text></g>`;
}

const DRAW: Record<BuildingId, (p: Palette, people: PeopleId) => string> = { hall, farm, lumber, quarry, market };

function plot(): string {
  return '<g class="plot"><ellipse cx="0" cy="-16" rx="86" ry="26" fill="#ffffff2a" stroke="#fff8" stroke-width="3" stroke-dasharray="10 7"/></g>';
}

const COTTAGES: [number, number][] = [[352, 250], [672, 250], [392, 318], [632, 318], [300, 300], [724, 300], [440, 214], [584, 214]];

function cottage(p: Palette, x: number, y: number): string {
  return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="2" rx="24" ry="6" fill="#0002"/><rect x="-16" y="-24" width="32" height="24" fill="${p.wall}" stroke="${p.trim}" stroke-width="2.5"/>`
    + `<path d="M-21-22L0-40 21-22z" fill="${p.roof}" stroke="${p.trim}" stroke-width="2.5" stroke-linejoin="round"/><rect x="-4" y="-12" width="8" height="12" fill="${p.trim}"/></g>`;
}

function citizen(people: PeopleId, x: number, y: number, k: number): string {
  const body = people === 'hive'
    ? '<ellipse cx="-5" cy="-14" rx="6" ry="4" fill="#eaf6ff" stroke="#5a7a90" stroke-width="1.5"/><ellipse cx="5" cy="-14" rx="6" ry="4" fill="#eaf6ff" stroke="#5a7a90" stroke-width="1.5"/>'
      + '<ellipse cx="0" cy="-6" rx="7" ry="9" fill="#ffcf3a" stroke="#2a1d05" stroke-width="2"/><path d="M-7-7h14M-6-2h12" stroke="#2a1d05" stroke-width="2.5"/><circle cx="0" cy="-16" r="4.5" fill="#2a1d05"/>'
    : '<path d="M0-24c6 2 8 6 6 10-3-1-6-4-6-10z" fill="#7fd36b" stroke="#2f6a22" stroke-width="1.5"/><circle cx="0" cy="-8" r="9" fill="#5fa84f" stroke="#2f6a22" stroke-width="2"/>'
      + '<circle cx="-3" cy="-9" r="1.8" fill="#1d2a12"/><circle cx="3" cy="-9" r="1.8" fill="#1d2a12"/><path d="M-3-4q3 2 6 0" stroke="#1d2a12" stroke-width="1.5" fill="none"/>';
  return `<g transform="translate(${x} ${y})"><g class="bob" style="animation-delay:${(k * 0.37) % 2}s">${body}</g></g>`;
}

const WALKERS: [number, number][] = [[470, 330], [556, 352], [500, 392], [430, 372], [600, 300], [420, 290], [540, 300], [362, 360], [660, 360], [580, 404], [450, 410], [690, 408]];

export interface TownView { town: Town; people: PeopleId; forest: boolean; hills: boolean; coast: boolean; works: BuildingId[] }

/** A building going up: its foundation laid out, with scaffolding. */
function scaffold(): string {
  return '<g class="bld works"><ellipse cx="0" cy="2" rx="96" ry="12" fill="#0002"/><rect x="-80" y="-12" width="160" height="14" fill="#b9a88a" stroke="#6d6250" stroke-width="2.5"/>'
    + '<path d="M-74-12v-70M-26-12v-86M26-12v-86M74-12v-70M-78-46h156M-78-76h156" stroke="#a8743c" stroke-width="5" stroke-linecap="round"/>'
    + '<path d="M-74-46L-26-76M26-76l48 30" stroke="#8a5a2a" stroke-width="3"/><rect x="-20" y="-30" width="40" height="18" fill="#d9a66a" stroke="#6b3d1e" stroke-width="2"/></g>';
}

/** The town scene: sky, land and every building that's been built. Empty plots are dashed outlines. */
export function townSvg(v: TownView): string {
  const p = PALETTE[v.people];
  const trees = v.forest ? [30, 70, 110, 150, 190, 230, 270, 320].map((x, k) => {
    const y = 176 + (k % 3) * 6, s = 0.8 + (k % 2) * 0.3;
    return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="-4" width="6" height="14" fill="#6b3d1e"/><path d="M-16 0L0-44 16 0z" fill="${k % 2 ? '#2f7a3a' : '#3a8c43'}" stroke="#1d4f25" stroke-width="2"/></g>`;
  }).join('') : '';
  const hills = v.hills ? '<path d="M660 196q60-80 120-40t110-50 134 40v60z" fill="#b59a6a" stroke="#7d6a46" stroke-width="3"/><path d="M720 150l20 10M840 120l16 14M930 118l18 8" stroke="#7d6a46" stroke-width="3"/>' : '';
  const sea = v.coast ? '<path d="M0 182h1024v14H0z" fill="#5aa7e0"/><path d="M40 188q10-5 20 0t20 0M420 188q10-5 20 0t20 0M820 188q10-5 20 0t20 0" stroke="#d6efff" stroke-width="2" fill="none"/>' : '';
  const built = new Set(v.town.built);
  const order: BuildingId[] = ['lumber', 'quarry', 'hall', 'farm', 'market'];
  const parts = order.map((id) => {
    const [x, y] = PLOTS[id];
    return `<g transform="translate(${x} ${y})">${built.has(id) ? DRAW[id](p, v.people) : v.works.includes(id) ? scaffold() : plot()}</g>`;
  }).join('');
  const homes = COTTAGES.slice(0, Math.max(0, Math.min(COTTAGES.length, v.town.citizens - 3))).map(([x, y]) => cottage(p, x, y)).join('');
  const folk = WALKERS.slice(0, Math.min(WALKERS.length, v.town.citizens)).map(([x, y], k) => citizen(v.people, x, y, k)).join('');
  return `<svg viewBox="0 0 ${SCENE_W} ${SCENE_H}" width="${SCENE_W}" height="${SCENE_H}" class="townscene" aria-hidden="true">`
    + '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6f5"/><stop offset="1" stop-color="#dff3ff"/></linearGradient>'
    + '<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#97d872"/><stop offset="1" stop-color="#6cbb52"/></linearGradient></defs>'
    + `<rect width="${SCENE_W}" height="${SCENE_H}" fill="url(#sky)"/>`
    + '<circle cx="930" cy="58" r="32" fill="#ffe680"/><g fill="#fff" opacity=".9"><ellipse cx="160" cy="60" rx="46" ry="14"/><ellipse cx="190" cy="50" rx="30" ry="14"/><ellipse cx="610" cy="44" rx="40" ry="12"/></g>'
    + '<path d="M0 190q140-70 300-30t320-20 404 10v80H0z" fill="#8cc96c"/>' + sea + hills
    + `<rect x="0" y="196" width="${SCENE_W}" height="${SCENE_H - 196}" fill="url(#ground)"/>` + trees
    + '<path d="M470 418q20-60 30-110t12-46h0q2 0 12 46t30 110z" fill="#e8d39a" stroke="#c4a865" stroke-width="3"/>'
    + homes + parts + folk + '</svg>';
}
