/**
 * Verde · coded art for the realm: the island map and the town that grows. Placeholder art drawn
 * in SVG until Sean's painted versions arrive (design doc §11a); every picture also has words
 * beside it, so color is never the only signal. Pixel positions here are drawing only, never math
 * a student sees.
 */
import { distance, COLS, ROWS, neighbors, type Hex, type Island, type Terrain } from './island';
import { townRank, type BuildingId, type Job, type Town } from './realm';
import type { SiteKind } from './island';
import { rng } from '../math/rng';
import type { PeopleId } from './data';
import { HALL_SIZE, NEST_SIZE, hallTimber, hallTrim, nestTrim, palace, tower, workshop, type Palette } from './grand';
import { hallLevel, nestLevel, wallLevel } from './halls';
import { WALL_RISE, rubble, wallStrip, wallTowers, type WallPics } from './ramparts';

/* ---------------------------------------------------------------- the map */

/** Map units: a hex's radius is 22 of them. The camera (mapview.ts) shows part of the map at 1×, 1.5× or 2×. */
export const HEX_R = 22;
const SQ3 = Math.sqrt(3);
const HW = SQ3 * HEX_R;
export const MAP_W = Math.ceil(HW * (COLS + 0.5));
export const MAP_H = Math.ceil(HEX_R * 1.5 * (ROWS - 1) + 2 * HEX_R);

export function hexCenter(h: Hex): [number, number] {
  return [HW * (h.x + 0.5 * (h.y & 1)) + HW / 2, HEX_R * 1.5 * h.y + HEX_R];
}

/** A rectangle in map units. */
export interface Box { x: number; y: number; w: number; h: number }
const near = (b: Box, h: Hex) => { const [x, y] = hexCenter(h); return x > b.x - HW && x < b.x + b.w + HW && y > b.y - 2 * HEX_R && y < b.y + b.h + 2 * HEX_R; };

function corners(r: number): string {
  const pts: string[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k - 90);
    pts.push(`${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}
const HEX = corners(HEX_R - 0.6);
const HEX_IN = corners(HEX_R - 3), HEX_OUT = corners(HEX_R + 0.4);

/**
 * Each terrain comes in three looks, picked by `tileVariant`, so the map isn't a repeating pattern.
 * These are the coded looks; the painted hexes use `tileLook`, below.
 */
export const VARIANTS = 3;
export const tileVariant = (seed: number, i: number) => (((Math.imul(i + 1, 2654435761) ^ seed) >>> 0) % 997) % VARIANTS;

/**
 * Sean's painted hexes come in three looks a land too [Sean 12/21]. How many of every 100 hexes show
 * each: plain ones most often, so a buoy, a jumping fish, a butterfly or a waterfall is a small find
 * instead of a pattern. The pick is well mixed, so the same look doesn't run in rows.
 */
export const LOOKS: Record<Terrain, [number, number, number]> = {
  water: [88, 4, 8], // ripples · lilies and a buoy · a fish
  sand: [45, 25, 30], // a shell · shells and driftwood · a starfish
  grass: [42, 16, 42], // wildflowers · clover and a butterfly · a rock
  forest: [42, 36, 22], // a grove · pines · an old oak
  hills: [38, 24, 38], // two hills · a path · three hills and a boulder
  mountain: [44, 36, 20], // a peak · two peaks · a waterfall
};
export function tileLook(t: Terrain, seed: number, i: number): 0 | 1 | 2 {
  let m = Math.imul(i + 1, 0x9e3779b1) ^ seed;
  m = Math.imul(m ^ (m >>> 16), 0x85ebca6b);
  m = Math.imul(m ^ (m >>> 13), 0xc2b2ae35);
  const k = ((m ^ (m >>> 16)) >>> 0) % 100, [a, b] = LOOKS[t];
  return k < a ? 0 : k < a + b ? 1 : 2;
}

const FILL: Record<Terrain, string[]> = {
  water: ['#3f86c9', '#3b82c4', '#4389cc'], sand: ['#f0d98c', '#f2dc94', '#ecd384'], grass: ['#93d46c', '#8ccf66', '#99d873'],
  forest: ['#67b45a', '#62ad55', '#6cb95e'], hills: ['#bcc56c', '#b6c066', '#c2ca72'], mountain: ['#a3a1b4', '#9d9bae', '#a8a6b9'],
};
/** One color per terrain, for the overview map. */
export const TERRAIN_COLOR = Object.fromEntries(Object.entries(FILL).map(([t, c]) => [t, c[0]])) as Record<Terrain, string>;
const tree = (x: number, y: number, s = 1, c = '#2f7a3a') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-1.5" y="3" width="3" height="5" fill="#6b3d1e"/><path d="M-7 4L0-10 7 4z" fill="${c}" stroke="#1d4f25" stroke-width="1.2"/></g>`;
const round = (x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-1.5" y="2" width="3" height="6" fill="#6b3d1e"/><circle r="6.5" fill="#3a8c43" stroke="#1d4f25" stroke-width="1.2"/></g>`;
const DECOR: Record<Terrain, string[]> = {
  water: [
    '<path d="M-9 1q4.5-4 9 0t9 0" stroke="#a9d4f5" stroke-width="2" fill="none" stroke-linecap="round"/>',
    '<path d="M-11-4q3-3 6 0t6 0M0 6q3-3 6 0t6 0" stroke="#a9d4f5" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    '<path d="M-8 3q4-4 8 0t8 0" stroke="#a9d4f5" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4-7l1.5 3 3 1.5-3 1.5L4 2 2.5-1-.5-2.5l3-1.5z" fill="#e6f4ff"/>',
  ],
  sand: [
    '<circle cx="-6" cy="3" r="1.6" fill="#c9a24e"/><circle cx="4" cy="-4" r="1.6" fill="#c9a24e"/><circle cx="6" cy="6" r="1.6" fill="#c9a24e"/>',
    '<circle cx="-3" cy="-5" r="1.5" fill="#c9a24e"/><circle cx="7" cy="1" r="1.5" fill="#c9a24e"/><circle cx="-8" cy="5" r="1.5" fill="#c9a24e"/><circle cx="1" cy="7" r="1.5" fill="#c9a24e"/>',
    '<path d="M-4 4a5 5 0 0 1 10 0z" fill="#f7c9b0" stroke="#c98a6a" stroke-width="1.2"/><path d="M1 4V0M-1.5 4l1-3.5M3.5 4l-1-3.5" stroke="#c98a6a"/><circle cx="-8" cy="-4" r="1.5" fill="#c9a24e"/>',
  ],
  grass: [
    '<path d="M-8 6l2-6 2 6M3 0l2-6 2 6" stroke="#4f9a3c" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M-3-3l2-6 2 6M5 7l2-6 2 6M-10 8l2-5 2 5" stroke="#4f9a3c" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M-7 5l2-6 2 6" stroke="#4f9a3c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M5 6V0" stroke="#4f9a3c" stroke-width="1.5"/><circle cx="5" cy="-1" r="2.6" fill="#ffd24a"/><circle cx="5" cy="-1" r="1" fill="#e07a2a"/>',
  ],
  forest: [
    tree(-6, 1) + tree(6, 3, 1, '#3a8c43'),
    tree(-8, 3, 0.8) + tree(0, -4, 0.85, '#3a8c43') + tree(8, 4, 0.8),
    round(-5, 1, 1.05) + tree(7, 3, 0.9, '#3a8c43'),
  ],
  hills: [
    '<path d="M-13 8q7-14 14 0z" fill="#9aa04a" stroke="#6c7030" stroke-width="1.5"/><path d="M-1 6q7-13 13 0z" fill="#a9ae55" stroke="#6c7030" stroke-width="1.5"/>',
    '<path d="M-14 7q5-10 10 0zM-5 2q5-10 10 0zM4 8q5-10 10 0z" fill="#a9ae55" stroke="#6c7030" stroke-width="1.5"/>',
    '<path d="M-12 8q9-18 18 0z" fill="#9aa04a" stroke="#6c7030" stroke-width="1.5"/><path d="M6 6l3-3 4 1 1 4z" fill="#b9b8c8" stroke="#55556a"/>',
  ],
  mountain: [
    '<path d="M-14 10L-3-13 8 10z" fill="#8a8a9a" stroke="#55556a" stroke-width="1.5"/><path d="M-7-5l4-8 4 8-2-2-2 2z" fill="#fff"/><path d="M0 10l7-13 8 13z" fill="#7a7a8c" stroke="#55556a" stroke-width="1.5"/>',
    '<path d="M-13 10L0-15 13 10z" fill="#8a8a9a" stroke="#55556a" stroke-width="1.5"/><path d="M-5-5L0-15l5 10-2.5-2.5L0-4l-2.5-3z" fill="#fff"/>',
    '<path d="M-15 10l9-17 9 17z" fill="#7a7a8c" stroke="#55556a" stroke-width="1.5"/><path d="M-2 10l8-14 9 14z" fill="#8a8a9a" stroke="#55556a" stroke-width="1.5"/><path d="M3-1l3-3 3 3-1.5 0-1.5-1-1.5 1z" fill="#fff"/>',
  ],
};

/** An artifact's mossy pedestal, glowing (M3o): Sean's painting (`pic`), or this drawing, with the artifact floating over it. Its guards stand in front, a little to the right. */
function relicSpot(relic: { icon: string; src?: string }, pic: string | null): string {
  const stone = pic ? `<g transform="translate(-8 -2) scale(.86)">${pic}</g>`
    : '<ellipse cx="-8" cy="8" rx="9" ry="3" fill="#0003"/><path d="M-15 8l1.5-3h11L-1 8zM-13 5v-7h10v7z" fill="#a9b19c" stroke="#3b4733" stroke-width="1.2" stroke-linejoin="round"/><path d="M-14.5-2q1-3 3.5-2.4 3-1.6 5 0 3-.4 3.4 2.4-2 2.4-4 .8-2 2.6-4 .4-2.4 1.4-3.9-1.2z" fill="#6fae4a" stroke="#3b6b2c" stroke-width="1"/>';
  const glow = '<circle class="relicglow" cx="-8" cy="-12" r="9.5" fill="#ffe98a" opacity=".55"/>';
  return `<g class="relic">${glow}${stone}${relic.src ? `<image href="${relic.src}" x="-16" y="-20" width="16" height="16"/>` : `<text x="-8" y="-7.5" text-anchor="middle" font-size="12.5">${relic.icon}</text>`}</g>`;
}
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

/**
 * A small pill with a sword and a strength, under a token: gold for the ruler's army, red for Rusty's
 * reading of a stack. Up to 4 characters, it fits inside one hex's width, so pills on neighboring hexes never overlap.
 */
function strengthPill(text: string, y: number, edge: string, cls: string): string {
  const w = 14 + 5.4 * text.length, x0 = -w / 2;
  const sword = `<path d="M${(x0 + 4).toFixed(1)} 4l6-6.5M${(x0 + 7.5).toFixed(1)} -4l2.5 2.5M${(x0 + 3).toFixed(1)} 1.5l2.5 2.5" stroke="${edge}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
  return `<g class="strength ${cls}" transform="translate(0 ${y})"><rect x="${x0.toFixed(1)}" y="-7.5" width="${w.toFixed(1)}" height="15" rx="7.5" fill="#2a1d05" stroke="${edge}" stroke-width="1.5"/>`
    + `${sword}<text x="${(w / 2 - 4).toFixed(1)}" y="3.6" text-anchor="end" class="pilltxt">${text}</text></g>`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface MapView {
  island: Island;
  explored: Set<number>;
  reach: Map<number, number>; // hex index → moves it costs
  seedling: Hex | null;
  hero: Hex | null;
  heroSrc?: string; // the ruler's portrait, for the ruler's token
  heroStrength?: string; // the army's strength, on a pill under the ruler's token [Sean 12/18: at a glance]
  sprouts?: Hex[]; // Seedlings grown by towns (M1o)
  active?: number | null; // which Seedling walks now; null: the ruler (or the first Seedling)
  sites: { kind: SiteKind; x: number; y: number; claimed: boolean }[];
  monsters: { x: number; y: number; kind: 'lair' | 'wanderer' | 'raider' | 'guard' | 'keeper'; icon: string; count: number; name: string; done?: boolean; scouted?: string; thing?: string; days?: string; relic?: { icon: string; src?: string } }[]; // army.ts; scouted: Rusty's reading; thing: its painting; days: raiders' time to the gate (M2z); relic: the artifact they're guarding (M3o)
  towns: Town[];
  selected: Hex | null;
  trek?: string; // over the selected hex: how many more days it takes to walk there (M3k)
  goals?: Hex[]; // where the ruler and the Seedlings are headed, a few days away: a red flag stands there (M3v)
  aim?: { at: Hex; r: number }; // picking a spot for Rusty's scouts: every hex takes a tap, and the ones they'd reach light up (M3k)
  people: PeopleId;
  rivalSeeds?: { x: number; y: number; icon: string }[]; // other rulers' Seedlings on the way to plant a town (M3d)
  ways?: { name: string; x: number; y: number }[]; // the passes and crossings, by name (M5d), shown once their hex is seen
  neighbors?: { name: string; x: number; y: number; citizens: number; people: PeopleId; icon?: string }[]; // other rulers' towns (M3b), shown once their hex is seen; the icon, once they've met
  things?: Record<string, Thing>; // the paintings (art.ts mapThings); without one, the coded drawing
}

/** A painting that stands on the map, in map units (a hex is 38 wide). */
export interface Thing { src: string; w: number; h: number }
const FOOT = 15; // it stands this far below its hex's middle
/** How big a town is drawn at each rank, Hamlet to Capital. */
const TOWN_SIZE = [0.78, 0.9, 1.02, 1.12, 1.22];

/** The painting for a town's rank (0 to 4): its own, or the nearest rank's that has one [Sean 12/21: "so the megalopolis/capitol looks different than a hamlet"]. */
export function townThing(things: Record<string, Thing> | undefined, people: PeopleId, rank: number): string | null {
  for (let d = 0; d < TOWN_SIZE.length; d++) for (const k of [rank - d, rank + d]) if (things?.[`town-${people}-${k + 1}`]) return `town-${people}-${k + 1}`;
  return null;
}

/**
 * Part of the map as SVG markup: the hexes in `region` (map units), shown through `view` at `px`
 * pixels. Only the hexes near the view are drawn, so a 144 × 144 map stays quick on a Chromebook.
 * Each explored hex carries data-i (and the fog does too, while the student picks a spot in it); reachable ones are buttons for the keyboard too. With `painted`,
 * the land is on the canvas underneath (mapground.ts), so the hexes here are see-through.
 */
export function islandSvg(v: MapView, view: Box, px: [number, number], region: Box, painted = false): string {
  const f = (n: number) => n.toFixed(1);
  const out: string[] = [`<svg viewBox="${f(view.x)} ${f(view.y)} ${f(view.w)} ${f(view.h)}" width="${px[0]}" height="${px[1]}" class="map" role="group" aria-label="The map">`,
    painted ? '' : `<rect x="${f(region.x - 2 * HW)}" y="${f(region.y - 3 * HEX_R)}" width="${f(region.w + 4 * HW)}" height="${f(region.h + 6 * HEX_R)}" fill="#2b6fae"/>`];
  // Each painting is given once and placed by name, so a picture used ten times is in the page once.
  const used = new Set<string>();
  const thing = (id: string | null | undefined, k = 1): string | null => {
    const t = id ? v.things?.[id] : undefined;
    if (!t) return null;
    used.add(id!);
    return `<g class="thing" pointer-events="none" transform="translate(0 ${FOOT}) scale(${k})"><ellipse cx="0" cy="-2.5" rx="${f(t.w * 0.42)}" ry="4" fill="#0003"/><use href="#th-${id}"/></g>`;
  };
  const at = (p: Hex) => p.y * COLS + p.x;
  const others = (v.neighbors ?? []).filter((t) => v.explored.has(at(t)));
  const stood = new Set(v.things ? [...v.sites, ...v.towns, ...others, ...v.monsters].map(at) : []);
  const late: string[] = []; // the moves to a hex with a painting on it, drawn over the painting
  const behind = new Set(v.things ? [...v.towns, ...others].flatMap((t) => neighbors(t).filter((n) => n.y === t.y - 1).map(at)) : []); // a City's towers reach up over these two, so their moves go over the painting as well
  const y0 = Math.max(0, Math.floor((region.y - 2 * HEX_R) / (1.5 * HEX_R))), y1 = Math.min(ROWS - 1, Math.ceil((region.y + region.h) / (1.5 * HEX_R)));
  const x0 = Math.max(0, Math.floor((region.x - 1.5 * HW) / HW)), x1 = Math.min(COLS - 1, Math.ceil((region.x + region.w) / HW));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * COLS + x, [cx, cy] = hexCenter({ x, y }), t = v.island.tiles[i];
    if (!v.explored.has(i)) {
      // Over the painted land the fog is one bank of cloud, with no lines in it (M5d).
      const puff = (n: number) => ((Math.imul(i + 7 * n, 2654435761) ^ v.island.seed) >>> 0) % 13 - 6;
      out.push(`<g${v.aim ? ` data-i="${i}"` : ''} transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" aria-hidden="true"><polygon points="${painted ? HEX_OUT : HEX}" fill="#2a2350"${painted ? '' : ' stroke="#3a3168" stroke-width="1.2"'}/>`
        + (painted ? (puff(1) > -2 ? `<ellipse cx="${puff(2)}" cy="${puff(3)}" rx="${9 + puff(4) / 2}" ry="${5 + puff(5) / 4}" fill="#332b5e" opacity=".55"/><ellipse cx="${puff(6) + 5}" cy="${puff(3) - 3}" rx="7" ry="4.5" fill="#3b3269" opacity=".45"/>` : '') : '<circle cx="-5" cy="2" r="5" fill="#332b5e"/><circle cx="4" cy="-1" r="6" fill="#332b5e"/>') + '</g>');
      continue;
    }
    const badge = (n: number) => `<circle cx="0" cy="11" r="7" fill="#fff6c8" stroke="#5a3418" stroke-width="1.2"/><text x="0" y="15" text-anchor="middle" class="cost">${n}</text>`;
    const cost = v.reach.get(i), vr = tileVariant(v.island.seed, i);
    const canGo = cost !== undefined && cost > 0;
    const foe = v.monsters.find((m) => !m.done && m.x === x && m.y === y);
    const label = `${t === 'grass' ? 'Meadow' : t === 'sand' ? 'Beach' : t[0].toUpperCase() + t.slice(1)}${foe ? `, ${foe.name}` : ''}${canGo ? `, ${cost} ${cost === 1 ? 'move' : 'moves'} away` : ''}`;
    out.push(`<g class="hex ${canGo ? 'walk' : ''}" data-i="${i}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})"${canGo ? ` tabindex="0" role="button" aria-label="${label}"` : ''}>`
      + (painted ? `<polygon points="${HEX}" fill="transparent"/>`
        : `<polygon points="${HEX}" fill="${FILL[t][vr]}" stroke="${t === 'water' ? '#2f72b0' : '#4b7d3a'}" stroke-width="1"/>${DECOR[t][vr]}`)
      // On the painted land a veil over every hex in reach would wash the pictures out: a thin outline and the number mark it.
      + (canGo ? `<polygon class="reach" points="${HEX_IN}" ${painted ? 'fill="transparent" stroke="#fff6c8" stroke-opacity=".6" stroke-width="1.3"' : 'fill="#fff3" stroke="#fff6c8" stroke-width="2.5"'} stroke-dasharray="5 3"/>`
        + (stood.has(i) || behind.has(i) ? '' : badge(cost)) : '')
      + '</g>');
    if (canGo && behind.has(i) && !stood.has(i)) late.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" pointer-events="none">${badge(cost)}</g>`);
    if (canGo && stood.has(i)) { const [bx, by] = foe?.relic ? [-18, -8] : foe ? [-14, -23] : [13, 3]; // (an artifact shows clear of its number)
      late.push(`<g transform="translate(${(cx + bx).toFixed(1)} ${(cy + by).toFixed(1)})" pointer-events="none">${badge(cost)}</g>`); } // a stack's count and scouted strength have the other corners
  }
  for (const w of v.ways ?? []) { // an atlas's lettering, under everything that stands there
    if (!v.explored.has(at(w)) || !near(region, w)) continue;
    const [cx, cy] = hexCenter(w);
    out.push(`<text x="${cx.toFixed(1)}" y="${(cy - 9).toFixed(1)}" text-anchor="middle" class="wayname" pointer-events="none">${esc(w.name)}</text>`);
  }
  // The selected hex's outline goes under the tokens and their strength pills.
  if (v.selected) {
    const [cx, cy] = hexCenter(v.selected);
    out.push(`<polygon points="${corners(HEX_R - 1.5)}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" fill="none" stroke="#fff" stroke-width="4" pointer-events="none"/>`);
  }
  for (const st of v.sites) {
    if (!v.explored.has(st.y * COLS + st.x) || !near(region, st)) continue;
    const [cx, cy] = hexCenter(st);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" pointer-events="none">${thing(st.kind) ?? (st.kind === 'sawmill' ? SAWMILL : PIT)}`
      + (st.claimed ? `<g${v.things?.[st.kind] ? ' transform="translate(5 -3)"' : ''}><path d="M9-4v-16" stroke="#5a3418" stroke-width="2"/><path d="M9-20h10l-3 3 3 3H9z" fill="${v.people === 'hive' ? '#ffcf3a' : '#e0425c'}" stroke="#2a1d05" stroke-width="1"/></g>` : '')
      + '</g>');
  }
  for (const m of v.monsters) {
    if (!v.explored.has(m.y * COLS + m.x) || !near(region, m)) continue;
    const [cx, cy] = hexCenter(m), pic = thing(m.thing);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" pointer-events="none" class="foe ${m.kind}${m.done ? ' done' : ''}">`
      + (m.relic ? relicSpot(m.relic, thing('artifact')) : '')
      + (pic ? (m.kind === 'lair' ? pic : m.kind === 'keeper' ? `<g transform="translate(8 3) scale(.8)">${pic}</g>` : `<ellipse cx="0" cy="${FOOT - 3}" rx="14" ry="5" fill="#a33a2a66" stroke="#a33a2a" stroke-width="2"/>${pic}`)
        + (m.done ? '<circle cx="0" cy="-2" r="9" fill="#3f6e48" stroke="#e8ffe0" stroke-width="1.5"/><path d="M-4-2l3 3 6-7" stroke="#e8ffe0" stroke-width="2.5" fill="none" stroke-linecap="round"/>' : '')
        : m.kind === 'keeper' ? `<g transform="translate(9 5)"><circle r="9.5" fill="#fff6e8" stroke="#a33a2a" stroke-width="2"/><text y="4" text-anchor="middle" font-size="11">${m.icon}</text></g>`
        : m.kind === 'lair'
        ? `<path d="M-15 9q0-22 15-22t15 22z" fill="${m.done ? '#9a9284' : '#6b5442'}" stroke="#2a1d05" stroke-width="1.5"/><path d="M-6 9q0-9 6-9t6 9z" fill="${m.done ? '#6d665a' : '#1d140c'}"/>`
          + (m.done ? '<path d="M-4-9l3 3 6-7" stroke="#e8ffe0" stroke-width="2.5" fill="none" stroke-linecap="round"/>' : `<text y="-6" text-anchor="middle" font-size="13">${m.icon}</text>`)
        : `<circle r="12.5" fill="#fff6e8" stroke="#a33a2a" stroke-width="2.2"/><text y="5" text-anchor="middle" font-size="15">${m.icon}</text>`)
      + (m.done ? '' : `<g${pic ? ' transform="translate(3 -4)"' : ''}><circle cx="12" cy="-10" r="7.5" fill="#a33a2a" stroke="#fff" stroke-width="1"/><text x="12" y="-6.4" text-anchor="middle" class="mcount">${m.count}</text></g>`)
      + (m.scouted && !m.done ? strengthPill(m.scouted, 15, '#ff8a75', 'scouted') : '')
      + (m.days ? `<g class="raiddays"><rect x="-19" y="-31" width="38" height="12.5" rx="6" fill="#8a1d3a" stroke="#ffd57a" stroke-width="1.4"/><text y="-21.4" text-anchor="middle" class="rdays">${esc(m.days)}</text></g>` : '')
      + '</g>');
  }
  for (const t of v.towns) {
    if (!near(region, t)) continue;
    const [cx, cy] = hexCenter(t), rank = townRank(t.citizens), pic = thing(townThing(v.things, t.people ?? v.people, rank), TOWN_SIZE[rank]);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" class="townmark" data-i="${t.y * COLS + t.x}">${pic ? `<polygon points="${HEX}" fill="transparent"/>${pic}` : TOWN_TOKEN(v.people)}`
      + `<text y="27" text-anchor="middle" class="tname">${esc(t.name)}</text></g>`);
  }
  for (const t of others) {
    if (!near(region, t)) continue;
    const [cx, cy] = hexCenter(t), rank = townRank(t.citizens), pic = thing(townThing(v.things, t.people, rank), TOWN_SIZE[rank]);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" class="townmark nbtown" data-i="${at(t)}">${pic ? `<polygon points="${HEX}" fill="transparent"/>${pic}` : TOWN_TOKEN(t.people)}`
      + `<text y="27" text-anchor="middle" class="tname">${t.icon ? `${t.icon} ` : ''}${esc(t.name)}</text></g>`);
  }
  out.push(...late);
  for (const g of v.goals ?? []) {
    if (!near(region, g)) continue;
    const [cx, cy] = hexCenter(g);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" class="goalflag" pointer-events="none"><ellipse cy="11" rx="7" ry="2.6" fill="#0005"/><path d="M-4 11V-15" stroke="#5a3418" stroke-width="2.6" stroke-linecap="round"/><path d="M-3-15q8-4 17 0-4 4 0 9-9-3-17 1z" fill="#e0453a" stroke="#5a1410" stroke-width="1.4"/></g>`);
  }
  if (v.selected && v.trek) {
    const [cx, cy] = hexCenter(v.selected);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${(cy - 27).toFixed(1)})" class="trekflag" pointer-events="none"><path d="M-23-8h46a4 4 0 014 4v8a4 4 0 01-4 4h-18l-5 6-5-6h-18a4 4 0 01-4-4v-8a4 4 0 014-4z" fill="#fff6c8" stroke="#5a3418" stroke-width="1.4"/><text y="4" text-anchor="middle" class="cost">${esc(v.trek)}</text></g>`);
  }
  if (v.aim) { // over everything, so the spot shows wherever it is; taps go through to the hexes
    const lit: string[] = [], [ax, ay] = hexCenter(v.aim.at);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (distance({ x, y }, v.aim.at) <= v.aim.r) { const [cx, cy] = hexCenter({ x, y }); lit.push(`<polygon points="${HEX}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" class="${v.explored.has(y * COLS + x) ? 'known' : 'fog'}"/>`); }
    out.push(`<g class="aim" pointer-events="none">${lit.join('')}<g transform="translate(${ax.toFixed(1)} ${ay.toFixed(1)})"><circle r="14" fill="#fff6c8" stroke="#7a4a08" stroke-width="2.5"/><text y="6" text-anchor="middle" font-size="17">🧭</text></g></g>`);
  }
  // The one walking now carries class "walker" and its lift, for the walk (mapview.ts). With more than
  // one walker on the map, a gold ring marks it.
  const sprouts = v.sprouts ?? [], mainWalks = v.active === null || v.active === undefined, ring = sprouts.length > 0;
  const RING = '<circle r="17.5" fill="none" stroke="#ffd57a" stroke-width="3" stroke-dasharray="6 3"/>';
  for (const sp of v.rivalSeeds ?? []) { // a neighbor's Seedling, with its ruler's badge
    if (!near(region, sp) || !v.explored.has(at(sp))) continue;
    const [cx, cy] = hexCenter(sp), home = others.some((t) => at(t) === at(sp)); // still at the gate of the town that grew it
    out.push(`<g transform="translate(${(cx + (home ? 14 : 0)).toFixed(1)} ${(cy + (home ? 8 : -2)).toFixed(1)})" pointer-events="none" class="rivalseed">${SEEDLING_SVG}<circle cx="11" cy="-11" r="8" fill="#e9d6ff" stroke="#5a3a7a" stroke-width="1.5"/><text x="11" y="-7.4" text-anchor="middle" font-size="10">${sp.icon}</text></g>`);
  }
  sprouts.forEach((sp, k) => {
    if (!near(region, sp)) return;
    const [cx, cy] = hexCenter(sp), crowded = (v.hero && v.hero.x === sp.x && v.hero.y === sp.y) || v.towns.some((t) => t.x === sp.x && t.y === sp.y);
    const dx = crowded ? 13 : 0, dy = crowded ? 8 : -2, walks = v.active === k;
    out.push(`<g transform="translate(${(cx + dx).toFixed(1)} ${(cy + dy).toFixed(1)})" pointer-events="none" class="sprout${walks ? ' walker' : ''}" data-lift="${-dy}">${walks ? RING : ''}${SEEDLING_SVG}</g>`);
  });
  if (v.seedling) {
    const [cx, cy] = hexCenter(v.seedling);
    out.push(`<g transform="translate(${cx.toFixed(1)} ${(cy - 2).toFixed(1)})" pointer-events="none" class="${mainWalks ? 'walker' : ''}" data-lift="2">${SEEDLING_SVG}</g>`);
  }
  if (v.hero) {
    const [cx, cy] = hexCenter(v.hero), beside = !!v.things && v.towns.some((t) => at(t) === at(v.hero!)) ? [17, -9] : [0, -4]; // in a town, beside its painting and above its name
    out.push(`<g transform="translate(${(cx + beside[0]).toFixed(1)} ${(cy + beside[1]).toFixed(1)})" pointer-events="none" class="herotoken${mainWalks ? ' walker' : ''}" data-lift="4">${mainWalks && ring ? RING : ''}`
      + '<defs><clipPath id="heroclip"><circle r="13"/></clipPath></defs><circle r="15.5" fill="#ffd57a" stroke="#7a4a08" stroke-width="2"/>'
      + (v.heroSrc ? `<image href="${v.heroSrc}" x="-20" y="-15" width="40" height="36.5" clip-path="url(#heroclip)" preserveAspectRatio="xMidYMin slice"/>` : '<text y="6" text-anchor="middle" font-size="16">👑</text>')
      + (v.heroStrength !== undefined ? strengthPill(v.heroStrength, 19, '#ffd57a', 'mine') : '')
      + '</g>');
  }
  if (used.size) out.splice(1, 0, `<defs>${[...used].map((id) => { const t = v.things![id]; return `<image id="th-${id}" href="${t.src}" x="${f(-t.w / 2)}" y="${f(-t.h)}" width="${f(t.w)}" height="${f(t.h)}" preserveAspectRatio="none"/>`; }).join('')}</defs>`);
  out.push('</svg>');
  return out.join('');
}

/* ---------------------------------------------------------------- the town */

export const SCENE_W = 1024, SCENE_H = 418;

/** A spot on the lawn: the front corner of a building's base, in scene pixels, and how big things are drawn there (smaller farther back). */
export interface Lot { x: number; y: number; k: number; lx?: number; pic?: { y: number; k: number } } // lx: where its sign stands, when that isn’t under the middle. pic: where a painting's grass ends and its size, when that isn't the drawn one's

/** Where the wall's own sign hangs, on the wall itself (M2z). The wall runs along the bottom of the picture (ramparts.ts), so it needs no lot. */
const WALL_LOT: Lot = { x: 512, y: 418, k: 1, lx: 96 };
/** How far a town's picture moves up to make room for its wall: for a town that has one, or is building one. */
export const riseFor = (t: Pick<Town, 'built' | 'wall'>, going = false): number => (going || wallLevel(t) ? WALL_RISE : 0);

/** Where each building stands in the coded town scene. */
export const PLOTS: Record<BuildingId, Lot> = { hall: { x: 512, y: 262, k: 1 }, farm: { x: 196, y: 372, k: 1 }, lumber: { x: 190, y: 236, k: 1 }, quarry: { x: 832, y: 236, k: 1 }, market: { x: 828, y: 372, k: 1 }, dwelling: { x: 672, y: 392, k: 1 }, stage: { x: 352, y: 392, k: 1 }, workshop: { x: 676, y: 208, k: 0.7 }, tower: { x: 972, y: 200, k: 0.6, lx: 936 }, palace: { x: 334, y: 206, k: 0.8 }, wall: WALL_LOT };
/**
 * A painted town is an open lawn [Sean 12/21: "town footprints that can be more flexible in adding new
 * buildings rather than having clearly defined plots"], so the lots live here and not in the painting:
 * the Town Hall in the middle and room for twelve more around it. A new building takes a spare lot; a
 * building keeps its lot for good, so no town ever moves house. Sean's Hive farm, lumber camp and Drone
 * Nest open toward the lower left, so they stand right of the road.
 */
export const LAWN = {
  front: [{ x: 150, y: 372, k: 1 }, { x: 322, y: 376, k: 1 }, { x: 704, y: 376, k: 1 }, { x: 876, y: 372, k: 1 }],
  middle: [{ x: 96, y: 292, k: 0.85 }, { x: 262, y: 300, k: 0.85 }, { x: 764, y: 300, k: 0.85 }, { x: 930, y: 292, k: 0.85 }],
  back: [{ x: 178, y: 208, k: 0.8 }, { x: 334, y: 212, k: 0.8 }, { x: 692, y: 212, k: 0.8 }, { x: 848, y: 208, k: 0.8 }],
} satisfies Record<string, Lot[]>;
export const PAINTED_LOTS: Record<BuildingId, Lot> = {
  hall: { x: 512, y: 288, k: 1 },
  quarry: LAWN.front[0], market: LAWN.front[1], dwelling: LAWN.front[2], farm: LAWN.front[3], lumber: LAWN.back[3], stage: LAWN.back[0],
  // The bigger buildings (M2w): the Workshop behind the Town Hall, the wizard on a hill of his own, and the palace over the rooftops.
  workshop: { ...LAWN.back[2], lx: LAWN.back[2].x - 20 }, tower: { x: 966, y: 178, k: 0.75, lx: 936, pic: { y: 184, k: 0.69 } }, palace: { ...LAWN.back[1], k: 1.05, lx: 345, pic: { y: 233, k: 0.86 } }, // the painted palace fits under the sky even with a wall in front, where the scene moves up
  wall: WALL_LOT,
};
/** Cottages that would stand in front of or behind a bigger building's walls: they aren't drawn once it's there. */
const IN_THE_WAY: Partial<Record<BuildingId, number[]>> = { workshop: [7], tower: [5], palace: [0, 2] };
/** The lots for a town scene: the painting's, or the coded scene's. */
export const lotsFor = (painted: boolean): Record<BuildingId, Lot> => (painted ? PAINTED_LOTS : PLOTS);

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

/** The dwelling, drawn in code: a coiled skep for the Hive's drones, a leafy drey on a post for the Bramble's squirrels. */
function dwelling(p: Palette, people: PeopleId): string {
  const shade = '<ellipse cx="0" cy="3" rx="46" ry="8" fill="#0002"/>', door = `<path d="M-9 0v-14a9 9 0 0 1 18 0v14z" fill="${p.trim}"/>`;
  return people === 'hive'
    ? `<g class="bld dwelling">${shade}<path d="M-38 0q-6-22 4-40t22-32 12-14q0 6 12 14t22 32 4 40z" fill="${p.wall}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><path d="M-41-16h82M-37-34h74M-29-52h58M-16-68h32" stroke="${p.roof}" stroke-width="3"/>${door}</g>`
    : `<g class="bld dwelling">${shade}<path d="M-6 0l2-40h8l2 40z" fill="${p.trim}"/><circle cx="0" cy="-58" r="34" fill="${p.wall}" stroke="${p.trim}" stroke-width="3"/><path d="M-32-66q32-46 64 0q-32-14-64 0z" fill="${p.roof}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><circle cx="0" cy="-52" r="10" fill="${p.trim}"/></g>`;
}

/**
 * The stage, drawn in code until Sean's paintings are in: a honeycomb dance floor under a shell for the Hive,
 * a mossy bandstand for the Bramble. Empty: the performers stand on the road with everyone else.
 */
function stage(p: Palette, people: PeopleId): string {
  const shade = '<ellipse cx="0" cy="4" rx="76" ry="13" fill="#0002"/>';
  const lamps = (y: number, xs: number[]) => xs.map((x) => `<circle cx="${x}" cy="${y + Math.abs(x) * 0.06}" r="4.4" fill="#ffe9a0" stroke="${p.trim}" stroke-width="1.5"/>`).join('');
  const hexes = [-40, -20, 0, 20, 40].flatMap((x) => [[x, -8], [x + 10, -1]]).filter(([x]) => x < 50).map(([x, y]) => `<path d="M${x - 9} ${y}l4.5-5h9l4.5 5-4.5 5h-9z" fill="#ffd24d" stroke="#c98a16" stroke-width="1.5"/>`).join('');
  return people === 'hive'
    ? `<g class="bld stage">${shade}<path d="M-54-10q-4-72 54-86 58 14 54 86z" fill="${p.wall}" stroke="${p.trim}" stroke-width="3"/><path d="M0-94v80M-22-86q-14 34-12 74M22-86q14 34 12 74" stroke="${p.roof}" stroke-width="4" fill="none"/>`
      + `<ellipse cx="0" cy="-4" rx="70" ry="13" fill="#e8a52b" stroke="${p.trim}" stroke-width="3"/>${hexes}<path d="M-54-66q54-30 108 0" stroke="${p.trim}" stroke-width="1.5" fill="none"/>${lamps(-84, [-40, -20, 0, 20, 40])}`
      + `<path d="M-70 0q70 22 140 0l-4 9q-66 20-132 0z" fill="#7a4fb0" stroke="${p.trim}" stroke-width="2"/></g>`
    : `<g class="bld stage">${shade}<path d="M-62-8h124v12q-62 10-124 0z" fill="#9a6b3f" stroke="${p.trim}" stroke-width="3"/><path d="M-62-8q62-9 124 0" fill="none" stroke="#c8925a" stroke-width="4"/>`
      + [-52, -20, 20, 52].map((x) => `<path d="M${x}-8v-52" stroke="${p.trim}" stroke-width="6" stroke-linecap="round"/>`).join('')
      + `<path d="M-70-56q24-10 70-46 46 36 70 46-70 12-140 0z" fill="${p.roof}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><path d="M-66-52q66 20 132 0l-8 12q-58 14-116 0z" fill="#7a4fb0" stroke="${p.trim}" stroke-width="2"/>${lamps(-42, [-36, -12, 12, 36])}`
      + `<path d="M-16 5h32l5 9h-42z" fill="#b98350" stroke="${p.trim}" stroke-width="2"/></g>`;
}

const DRAW: Record<BuildingId, (p: Palette, people: PeopleId) => string> = { hall, farm, lumber, quarry, market, dwelling, stage, workshop, tower, palace, wall: (_p, people) => wallStrip(people) };

function plot(): string {
  return '<g class="plot"><ellipse cx="0" cy="-16" rx="86" ry="26" fill="#ffffff2a" stroke="#fff8" stroke-width="3" stroke-dasharray="10 7"/></g>';
}

const COTTAGES: [number, number][] = [[352, 250], [672, 250], [392, 318], [632, 318], [300, 300], [724, 300], [440, 214], [584, 214]];
/** On a painted town, cottages stand along the back of the lawn and beside the Town Hall. */
export const PAINTED_COTTAGES: Lot[] = [[404, 206, 0.9], [620, 206, 0.9], [258, 184, 0.8], [768, 184, 0.8], [104, 196, 0.8], [928, 196, 0.8], [186, 178, 0.75], [690, 178, 0.75]].map(([x, y, k]) => ({ x, y, k }));

function cottage(p: Palette, x: number, y: number): string {
  return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="2" rx="24" ry="6" fill="#0002"/><rect x="-16" y="-24" width="32" height="24" fill="${p.wall}" stroke="${p.trim}" stroke-width="2.5"/>`
    + `<path d="M-21-22L0-40 21-22z" fill="${p.roof}" stroke="${p.trim}" stroke-width="2.5" stroke-linejoin="round"/><rect x="-4" y="-12" width="8" height="12" fill="${p.trim}"/></g>`;
}

/** An entertainer's hat, clothes and prop: purple and gold in both peoples. A dancer's ribbon for the Hive, a banjo for the Bramble [Sean 12/22]. */
const SHOW_CLOTHES: Record<PeopleId, string> = {
  hive: '<path d="M-6-9h12v3h-12z" fill="#7a4fb0" stroke="#3d2563" stroke-width="1"/><path d="M4-6l4 7" stroke="#f0c23b" stroke-width="2.4" stroke-linecap="round"/>'
    + '<path d="M-6.5-19.5h13M-4-20v-6.5h8v6.5z" fill="#7a4fb0" stroke="#3d2563" stroke-width="1.4" stroke-linejoin="round"/><path d="M-4-21.4h8" stroke="#f0c23b" stroke-width="2"/>'
    + '<path d="M7-11q6-3 4-9t-6-3q5 1 4 5t-5 4" fill="none" stroke="#f0c23b" stroke-width="1.8" stroke-linecap="round"/>',
  bramble: '<path d="M-7-6q7 5 14 0l1 5q-8 5-16 0z" fill="#7a4fb0" stroke="#3d2563" stroke-width="1.2"/><path d="M1-1L11-11" stroke="#8a5a2b" stroke-width="2.4" stroke-linecap="round"/><circle cx="0" cy="-1" r="5" fill="#fff3d6" stroke="#8a5a2b" stroke-width="2"/><path d="M-1 0L9-9" stroke="#6b3d1e" stroke-width=".7"/>'
    + '<ellipse cx="0" cy="-16" rx="11" ry="2.8" fill="#7a4fb0" stroke="#3d2563" stroke-width="1.2"/><path d="M-6-16q1-8 7-7 6 1 5 7z" fill="#7a4fb0" stroke="#3d2563" stroke-width="1.2"/><path d="M-6-17.6h12" stroke="#f0c23b" stroke-width="1.8"/><path d="M5-19q5-3 5-7-5 1-6 6z" fill="#f0c23b" stroke="#a8743c" stroke-width=".8"/>',
};

/** A laborer's red bandana, leather apron and big wooden mallet (M2w), as on Sean's art prompts. The same clothes mean the same job in every town. */
const LABOR_CLOTHES: Record<PeopleId, string> = {
  hive: '<path d="M-5.4-10h10.8v9q-5.4 3-10.8 0z" fill="#8a5a2b" stroke="#4a2c10" stroke-width="1.2"/><path d="M-3-6h6v3h-6z" fill="#b98350"/><path d="M-5.6-17.6q.4-5 5.6-5t5.6 5q-5.6-2.2-11.2 0z" fill="#d6322f" stroke="#7a1414" stroke-width="1.3"/><path d="M5-18l5-1.4-2.6 3.2 3 2-5.4-.6z" fill="#d6322f" stroke="#7a1414" stroke-width="1"/>'
    + '<path d="M9 1V-13" stroke="#8a5a2a" stroke-width="2.2" stroke-linecap="round"/><rect x="3.6" y="-20" width="10.8" height="7.4" rx="1.4" fill="#c8925a" stroke="#6b3d1e" stroke-width="1.3"/><path d="M6-20v7.4M12-20v7.4" stroke="#6b3d1e" stroke-width=".8"/>',
  bramble: '<path d="M-6-3h12v5q-6 3-12 0z" fill="#8a5a2b" stroke="#4a2c10" stroke-width="1.2"/><path d="M-3 0h6v2h-6z" fill="#b98350"/><path d="M-8.6-12.6q1-6 8.6-6t8.6 6q-8.6-3-17.2 0z" fill="#d6322f" stroke="#7a1414" stroke-width="1.3"/><path d="M8-13l5.4-2-2.4 3.6 3 1.8-5.6 0z" fill="#d6322f" stroke="#7a1414" stroke-width="1"/>'
    + '<path d="M-10.4 2V-12" stroke="#8a5a2a" stroke-width="2.2" stroke-linecap="round"/><rect x="-14" y="-19.4" width="10.4" height="7.4" rx="1.4" fill="#c8925a" stroke="#6b3d1e" stroke-width="1.3"/><path d="M-11.6-19.4v7.4M-6-19.4v7.4" stroke="#6b3d1e" stroke-width=".8"/>',
};

/** A citizen's body, standing at 0,0. Farmers wear a straw hat and overalls [Sean 12/18]; entertainers wear purple and gold; laborers a red bandana and an apron. */
function citizenBody(people: PeopleId, job: Job | null): string {
  const farmer = job === 'farmer', show = job === 'entertainer' ? SHOW_CLOTHES[people] : job === 'laborer' ? LABOR_CLOTHES[people] : '';
  if (people === 'hive') {
    return '<ellipse cx="-5" cy="-14" rx="6" ry="4" fill="#eaf6ff" stroke="#5a7a90" stroke-width="1.5"/><ellipse cx="5" cy="-14" rx="6" ry="4" fill="#eaf6ff" stroke="#5a7a90" stroke-width="1.5"/>'
      + '<ellipse cx="0" cy="-6" rx="7" ry="9" fill="#ffcf3a" stroke="#2a1d05" stroke-width="2"/><path d="M-7-7h14M-6-2h12" stroke="#2a1d05" stroke-width="2.5"/><circle cx="0" cy="-16" r="4.5" fill="#2a1d05"/>'
      + (farmer ? '<path d="M-5-9h10v8q-5 3-10 0z" fill="#4f86c6" stroke="#1f3f66" stroke-width="1.2"/><path d="M-4-9l-1-4M4-9l1-4" stroke="#1f3f66" stroke-width="1.5"/>'
        + '<ellipse cx="0" cy="-19.5" rx="9" ry="2.6" fill="#f2d36b" stroke="#a8743c" stroke-width="1.2"/><path d="M-4.5-19.5q0-6 4.5-6t4.5 6z" fill="#f2d36b" stroke="#a8743c" stroke-width="1.2"/><path d="M-4.4-21h8.8" stroke="#d9534f" stroke-width="1.6"/>' : '') + show;
  }
  return '<path d="M0-24c6 2 8 6 6 10-3-1-6-4-6-10z" fill="#7fd36b" stroke="#2f6a22" stroke-width="1.5"/><circle cx="0" cy="-8" r="9" fill="#5fa84f" stroke="#2f6a22" stroke-width="2"/>'
    + '<circle cx="-3" cy="-9" r="1.8" fill="#1d2a12"/><circle cx="3" cy="-9" r="1.8" fill="#1d2a12"/><path d="M-3-4q3 2 6 0" stroke="#1d2a12" stroke-width="1.5" fill="none"/>'
    + (farmer ? '<path d="M-5-1h10v3q-5 2.5-10 0z" fill="#4f86c6" stroke="#1f3f66" stroke-width="1.2"/><path d="M-5-1l-2.5-4M5-1l2.5-4" stroke="#1f3f66" stroke-width="1.5"/>'
      + '<ellipse cx="0" cy="-16" rx="12" ry="3" fill="#f2d36b" stroke="#a8743c" stroke-width="1.2"/><path d="M-6-16q0-7 6-7t6 7z" fill="#f2d36b" stroke="#a8743c" stroke-width="1.2"/><path d="M-5.8-18h11.6" stroke="#d9534f" stroke-width="1.6"/>' : '') + show;
}

/** One citizen as a small picture for a button in the town (city.ts puts them where WALKERS says). */
export function citizenSvg(people: PeopleId, job: Job | null, k: number): string {
  return `<svg viewBox="-14 -30 28 34" width="34" height="41" aria-hidden="true"><g class="bob" style="animation-delay:${(k * 0.37) % 2}s">${citizenBody(people, job)}</g></svg>`;
}

/** Where the town's citizens stand, in scene pixels. The first ones drawn are the farmers. */
export const WALKERS: [number, number][] = [[470, 330], [556, 352], [500, 392], [430, 372], [600, 300], [420, 290], [540, 300], [362, 360], [660, 360], [580, 404], [450, 410], [690, 408]];
/** On a painted town: along the road, clear of the buildings' lots, no citizen's button over another's. */
export const PAINTED_WALKERS: [number, number][] = [[470, 364], [554, 366], [512, 410], [428, 362], [596, 364], [470, 410], [554, 412], [428, 410], [596, 410], [512, 364], [408, 314], [616, 310]];

export interface TownView {
  town: Town; people: PeopleId; forest: boolean; hills: boolean; coast: boolean;
  rising: BuildingId[]; // drawn through a pixel mask that city.ts fills in (going up, or opened and not yet revealed)
  scaffolds: BuildingId[]; // still going up
  hallStage?: 1 | 2 | 3; // a Town Hall on its way to the next level: how much timber stands round it
  nestStage?: 1 | 2 | 3; // the dwelling on its way to its second level (M2y), the same way
  shooter?: string; // the people's first unit, standing on 0,0, for the towers at the gate (M2z)
  keepsakes: Statue[]; // a statue for each skill's top star (rewards.ts)
  paint?: TownPaint | null; // the people's painted town, drawn instead of the coded sky, land and buildings [Sean 12/19]
}

/** A painted picture on the town scene, in scene pixels; (ax, ay) is where its feet stand. */
export interface Pic { src: string; w: number; h: number; ax: number; ay: number }
export type Edge = 'forest' | 'hills' | 'sea';
/** A painting's name: a building, a cottage, or a Town Hall at its own level. */
export type PicId = BuildingId | 'cottage' | 'hall2' | 'hall3' | 'hall4' | 'dwelling2';
/** A painted town [Sean 12/19]: the backdrop (art/towns), what lies beyond it (art/edges) and the buildings (art/buildings). */
export interface TownPaint {
  backdrop: string;
  edges: Partial<Record<Edge, string>>;
  /** A building's painting, finished (no stage) or going up (1 foundation, 2 frame, 3 nearly done); null where there's none yet. */
  pic: (id: PicId, stage?: 1 | 2 | 3) => Pic | null;
  /** The pieces of its wall (12/23). */
  wall?: WallPics;
}

/** Where keepsake statues stand: down both edges of the lawn, clear of the plots and their tags. The first ones take the inner spots, out of the flowers. (Beside the Town Hall's sign was tried on 12/27: the 11th and 12th citizens stand there.) */
export const KEEPSAKE_SPOTS: [number, number][] = [[62, 350], [962, 350], [62, 394], [962, 394], [62, 306], [962, 306], [22, 350], [1002, 350], [22, 394], [1002, 394], [22, 306], [1002, 306], [42, 372], [982, 372], [42, 328], [982, 328], [42, 394]];

/** A keepsake statue: Sean's painting of it, or, until that's in, a flower in the skill's color. */
export interface Statue { color: string; pic: string | null; id?: string }
/** How big a painted statue stands in town (scene pixels): every one fills the same 3:4 box, its pedestal on the bottom edge. */
export const STATUE_W = 36, STATUE_H = 48;
/** A keepsake on its own, for Look What I Can Do. */
export function keepsakeIcon(s: Statue, size = 120): string {
  return s.pic ? `<img src="${s.pic}" width="${Math.round(size * 1.1 * 0.75)}" height="${Math.round(size * 1.1)}" alt="">`
    : `<svg viewBox="-20 -38 40 44" width="${size}" height="${Math.round((size * 44) / 40)}" aria-hidden="true">${keepsakeSvg(s, 0, 0)}</svg>`;
}
/** Every statue in town, the ones farther back drawn first, so a painted one stands in front of the one behind it. */
const statues = (list: Statue[]): string => list.slice(0, KEEPSAKE_SPOTS.length).map((s, k) => [KEEPSAKE_SPOTS[k], s] as const).sort((a, b) => a[0][1] - b[0][1]).map(([at, s]) => keepsakeSvg(s, ...at)).join('');

/** A keepsake: a stone pedestal with a flower in the skill's color [Sean 12/18: a statue or garden for the skill]. */
function keepsakeSvg({ color, pic, id }: Statue, x: number, y: number): string {
  const who = id ? ` data-statue="${id}"` : '';
  if (pic) return `<g class="keepsake painted"${who} transform="translate(${x} ${y})"><ellipse cx="0" cy="1" rx="15" ry="4" fill="#0004"/><image href="${pic}" x="${-STATUE_W / 2}" y="${3 - STATUE_H}" width="${STATUE_W}" height="${STATUE_H}"/></g>`;
  const petals = [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-27" rx="3.2" ry="5.5" fill="${color}" stroke="#6b3d1e" stroke-width=".8" transform="rotate(${a} 0 -21)"/>`).join('');
  return `<g class="keepsake"${who} transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="15" ry="4" fill="#0003"/>`
    + '<rect x="-10" y="-13" width="20" height="13" rx="2" fill="#d8d0bf" stroke="#6d6250" stroke-width="1.5"/><path d="M-6-6h12" stroke="#a89c84" stroke-width="1.5"/>'
    + `<path d="M0-13v-8" stroke="#3f8a2c" stroke-width="2.2"/>${petals}<circle cx="0" cy="-21" r="2.8" fill="#ffd57a" stroke="#6b3d1e" stroke-width=".8"/></g>`;
}

/* ---------------------------------------------------------------- the pixel reveal [Sean 12/18] */

/** Each building's drawing area around its base, for the reveal's pixel grid. */
const BOX: Record<BuildingId, [number, number, number, number]> = {
  hall: [-112, -226, 112, 22], farm: [-128, -92, 108, 20], lumber: [-96, -100, 96, 18], quarry: [-102, -98, 106, 18], market: [-112, -106, 112, 18], dwelling: [-48, -106, 48, 14], stage: [-80, -114, 80, 22],
  workshop: [-98, -114, 98, 18], tower: [-48, -222, 48, 14], palace: [-130, -232, 130, 24], wall: [0, 312, 1024, 418],
};
export const CELL = 8;

/** The building's pixels in the order they appear: random, but the same every time for that building (and box). */
export function revealOrder(id: BuildingId, box = BOX[id]): [number, number][] {
  const [x0, y0, x1, y1] = box, cells: [number, number][] = [];
  for (let y = y0; y < y1; y += CELL) for (let x = x0; x < x1; x += CELL) cells.push([x, y]);
  const r = rng([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0);
  for (let k = cells.length - 1; k > 0; k--) { const j = Math.floor(r.next() * (k + 1)); [cells[k], cells[j]] = [cells[j], cells[k]]; }
  return cells;
}

/** A building going up: its foundation laid out, with scaffolding. */
function scaffold(): string {
  return '<g class="bld works" opacity=".8"><ellipse cx="0" cy="2" rx="96" ry="12" fill="#0002"/><rect x="-80" y="-12" width="160" height="14" fill="#b9a88a" stroke="#6d6250" stroke-width="2.5"/>'
    + '<path d="M-74-12v-70M-26-12v-86M26-12v-86M74-12v-70M-78-46h156M-78-76h156" stroke="#a8743c" stroke-width="5" stroke-linecap="round"/>'
    + '<path d="M-74-46L-26-76M26-76l48 30" stroke="#8a5a2a" stroke-width="3"/><rect x="-20" y="-30" width="40" height="18" fill="#d9a66a" stroke="#6b3d1e" stroke-width="2"/></g>';
}

/** Buildings with no dashed plot of their own in the coded scene until they're there. */
const LATER: BuildingId[] = ['stage', 'workshop', 'tower', 'palace'];

/**
 * A building growing to its next level, painted at this stage of the work [Sean 12/28: "scaffolding visuals for when the
 * player upgrades"], or the last one before it there's a painting of, or the one after. Never two ahead: work that has just
 * begun can't look nearly done. Null keeps the timber drawn in code round the old level.
 */
const atWork = (paint: TownPaint | null, id: PicId, stage: 1 | 2 | 3): Pic | null => ([stage, stage - 1, stage - 2, stage + 1].filter((n) => n >= 1 && n <= 3) as (1 | 2 | 3)[]).map((n) => paint?.pic(id, n) ?? null).find(Boolean) ?? null;

/**
 * The Town Hall at its level (M2w): its own painting for that level, or the first one drawn a little bigger with what
 * it has gained. While it grows, timber stands round it; when a new level opens, it swells from the old size to the new.
 */
function hallAt(v: TownView, p: Palette, x: number, y: number, paint: TownPaint | null): string {
  const work = v.scaffolds.includes('hall') ? atWork(paint, `hall${hallLevel(v.town) + 1}` as PicId, v.hallStage ?? 1) : null;
  if (work) return `<g transform="translate(${x} ${y})" class="bldpic" data-built="hall" data-level="${hallLevel(v.town)}" data-work="${v.hallStage ?? 1}">${picSvg(work)}</g>`;
  const level = hallLevel(v.town), own = level > 1 ? paint?.pic(`hall${level}` as PicId) ?? null : null, pic = own ?? paint?.pic('hall') ?? null;
  const half = pic ? pic.w / 2 - 8 : 98, top = pic ? pic.ay : 216, body = pic ? picSvg(pic) : hall(p, v.people);
  const before = own ? paint?.pic((level > 2 ? `hall${level - 1}` : 'hall') as PicId) : null; // a painted level grows out of the one before it
  const grew = v.rising.includes('hall') && !v.scaffolds.includes('hall'), size = (n: number) => (!own ? HALL_SIZE[n] : n < level && before ? Math.min(1, before.w / own.w) : 1);
  return `<g transform="translate(${x} ${y})" class="${pic ? 'bldpic' : ''}" data-built="hall" data-level="${level}">`
    + `<g class="lvl ${grew ? 'hallgrow' : ''}" data-b="hall" data-from="${size(level - 1)}" data-to="${size(level)}" transform="scale(${grew ? size(level - 1) : size(level)})">${body}${own ? '' : `<g class="newtrim">${hallTrim(p, level, half)}</g>`}</g>`
    + `${v.scaffolds.includes('hall') ? hallTimber(half * size(level), top * size(level), v.hallStage ?? 1) : ''}</g>`;
}

/** The dwelling once it stands (M2y): its second level's own painting, or the first one a little bigger with a door for the second unit. It grows the way a hall does, on the same spot [Sean 12/23]. */
function nestAt(v: TownView, p: Palette, x: number, y: number, k: number, paint: TownPaint | null): string {
  const work = v.scaffolds.includes('dwelling') ? atWork(paint, 'dwelling2', v.nestStage ?? 1) : null;
  if (work) return `<g transform="translate(${x} ${y}) scale(${k})" class="bldpic" data-built="dwelling" data-level="${nestLevel(v.town)}" data-work="${v.nestStage ?? 1}">${picSvg(work)}</g>`;
  const level = nestLevel(v.town), own = level > 1 ? paint?.pic('dwelling2') ?? null : null, pic = own ?? paint?.pic('dwelling') ?? null;
  const half = pic ? pic.w / 2 : 44, top = pic ? pic.ay : 98, body = pic ? picSvg(pic) : dwelling(p, v.people);
  const going = v.scaffolds.includes('dwelling'), grew = v.rising.includes('dwelling') && !going && level > 1, size = (n: number) => (own ? 1 : NEST_SIZE[n]);
  return `<g transform="translate(${x} ${y}) scale(${k})" class="${pic ? 'bldpic' : ''}" data-built="dwelling" data-level="${level}">`
    + `<g class="lvl ${grew ? 'hallgrow' : ''}" data-b="dwelling" data-from="${size(level - 1)}" data-to="${size(level)}" transform="scale(${grew ? size(level - 1) : size(level)})">${body}${own || level < 2 ? '' : `<g class="newtrim">${nestTrim(p, v.people, half, top)}</g>`}</g>`
    + `${going ? hallTimber(half * 0.94, top * 0.92, v.nestStage ?? 1) : ''}</g>`;
}

/** The Town Hall on its own, for its own page. */
export function hallIcon(town: Town, people: PeopleId, paint: TownPaint | null): string {
  return `<svg viewBox="-150 -250 300 270" width="230" height="207">${hallAt({ town, people, forest: false, hills: false, coast: false, rising: [], scaffolds: [], keepsakes: [] }, PALETTE[people], 0, 0, paint)}</svg>`;
}

/** A building that opened this morning, or is on its first way up: it's drawn rising. (The dwelling growing to its second level already stands.) */
const fresh = (v: TownView, id: BuildingId): boolean => v.rising.includes(id) && !v.scaffolds.includes(id);

/**
 * The town's wall, along the bottom of the picture in front of everything (M2z), and its towers once they're up. The
 * first level rises as one piece; the towers rise in front of the wall that's already there.
 */
function wallAt(v: TownView): string {
  const level = wallLevel(v.town), up = v.rising.includes('wall'), pics = v.paint?.wall, towers = wallTowers(v.people, v.shooter ?? '', pics);
  if (!level && !up) return '';
  const [x0, y0, x1, y1] = BOX.wall, rising = (what: string, ghost: string) => `<g class="rising" data-b="wall">${ghost}<mask id="rv-wall" maskUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"><g class="cells"></g></mask><g mask="url(#rv-wall)">${what}</g></g>`;
  const base = v.scaffolds.includes('wall') ? 1 : 2; // going up: from nothing to a wall, or from a wall to its towers; opened this morning: its new level
  const strip = wallStrip(v.people, pics), first = up && (base === 1 ? !level : level === 1);
  return first ? rising(strip, `<rect x="0" y="${SCENE_H - WALL_RISE}" width="${SCENE_W}" height="${WALL_RISE}" fill="#6b4d2c"/><path d="M0 ${SCENE_H - WALL_RISE + 1}H${SCENE_W}" stroke="#3f2a14" stroke-width="2"/>`) // bare earth, dug for its foundation
    : `<g data-built="wall" data-level="${level}">${strip}${up ? rising(towers, '') : level > 1 ? towers : ''}</g>`;
}
/** Everything in the town but its wall, moved up when there's a wall in front. */
const lifted = (v: TownView, inside: string): string => { const up = riseFor(v.town, v.rising.includes('wall')); return up ? `<g class="lifted" transform="translate(0 ${-up})">${inside}</g>${wallAt(v)}` : inside; };

/** The town scene: sky, land and every building that's been built. Empty plots are dashed outlines. */
export function townSvg(v: TownView): string {
  if (v.paint) return paintedTown(v, v.paint);
  const p = PALETTE[v.people];
  const trees = v.forest ? [30, 70, 110, 150, 190, 230, 270, 320].map((x, k) => {
    const y = 176 + (k % 3) * 6, s = 0.8 + (k % 2) * 0.3;
    return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="-4" width="6" height="14" fill="#6b3d1e"/><path d="M-16 0L0-44 16 0z" fill="${k % 2 ? '#2f7a3a' : '#3a8c43'}" stroke="#1d4f25" stroke-width="2"/></g>`;
  }).join('') : '';
  const hills = v.hills ? '<path d="M660 196q60-80 120-40t110-50 134 40v60z" fill="#b59a6a" stroke="#7d6a46" stroke-width="3"/><path d="M720 150l20 10M840 120l16 14M930 118l18 8" stroke="#7d6a46" stroke-width="3"/>' : '';
  const sea = v.coast ? '<path d="M0 182h1024v14H0z" fill="#5aa7e0"/><path d="M40 188q10-5 20 0t20 0M420 188q10-5 20 0t20 0M820 188q10-5 20 0t20 0" stroke="#d6efff" stroke-width="2" fill="none"/>' : '';
  const built = new Set(v.town.built), plots = PLOTS;
  const order: BuildingId[] = ['palace', 'tower', 'workshop', 'lumber', 'quarry', 'hall', 'farm', 'market', 'dwelling', 'stage'];
  const parts = order.map((id) => {
    const { x, y, k } = plots[id];
    if (id === 'hall') return hallAt(v, p, x, y, null);
    if (id === 'dwelling' && built.has(id) && (nestLevel(v.town) > 1 || !fresh(v, id))) return nestAt(v, p, x, y, k, null);
    if (v.rising.includes(id)) {
      const [x0, y0, x1, y1] = BOX[id];
      return `<g transform="translate(${x} ${y}) scale(${k})" class="rising" data-b="${id}">`
        + `<mask id="rv-${id}" maskUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"><g class="cells"></g></mask>`
        + `<g mask="url(#rv-${id})">${DRAW[id](p, v.people)}</g>${v.scaffolds.includes(id) ? scaffold() : ''}</g>`;
    }
    if (v.town.wrecked?.includes(id)) return `<g transform="translate(${x} ${y}) scale(${k})" data-wrecked="${id}">${rubble()}</g>`;
    if (LATER.includes(id) && !built.has(id)) return ''; // its plot shows once it's open to build (city.ts's button)
    return `<g transform="translate(${x} ${y}) scale(${k})">${built.has(id) ? DRAW[id](p, v.people) : plot()}</g>`;
  }).join('');
  const homes = COTTAGES.slice(0, Math.max(0, Math.min(COTTAGES.length, v.town.citizens - 3))).map(([x, y]) => cottage(p, x, y)).join('');
  return `<svg viewBox="0 0 ${SCENE_W} ${SCENE_H}" width="${SCENE_W}" height="${SCENE_H}" class="townscene" aria-hidden="true">`
    + '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6f5"/><stop offset="1" stop-color="#dff3ff"/></linearGradient>'
    + '<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#97d872"/><stop offset="1" stop-color="#6cbb52"/></linearGradient></defs>'
    + lifted(v, `<rect width="${SCENE_W}" height="${SCENE_H}" fill="url(#sky)"/>`
    + '<circle cx="930" cy="58" r="32" fill="#ffe680"/><g fill="#fff" opacity=".9"><ellipse cx="160" cy="60" rx="46" ry="14"/><ellipse cx="190" cy="50" rx="30" ry="14"/><ellipse cx="610" cy="44" rx="40" ry="12"/></g>'
    + '<path d="M0 190q140-70 300-30t320-20 404 10v80H0z" fill="#8cc96c"/>' + sea + hills
    + `<rect x="0" y="196" width="${SCENE_W}" height="${SCENE_H - 196}" fill="url(#ground)"/>` + trees
    + '<path d="M470 418q20-60 30-110t12-46h0q2 0 12 46t30 110z" fill="#e8d39a" stroke="#c4a865" stroke-width="3"/>'
    + homes + parts + statues(v.keepsakes))
    + '</svg>'; // the citizens are buttons on top (city.ts), so they can be tapped
}

/** A coded drawing on a painted lawn, until its painting is in: scaled to the size of the paintings. */
const CODED_K = 0.8;
const r1 = (n: number) => Math.round(n * 10) / 10;
const picSvg = (q: Pic, extra = '') => `<image href="${q.src}" x="${r1(-q.ax)}" y="${r1(-q.ay)}" width="${r1(q.w)}" height="${r1(q.h)}" preserveAspectRatio="none"${extra}/>`;

/**
 * A painted town [Sean 12/19]: the painting is the sky, the open lawn and the road. What
 * lies beyond the town (forest, hills, sea) is laid over its horizon, the sea last, so trees and hills
 * stand on its far shore. Buildings and cottages stand on it from back to front; one with no painting
 * yet keeps its coded drawing.
 */
function paintedTown(v: TownView, paint: TownPaint): string {
  const p = PALETTE[v.people], built = new Set(v.town.built);
  const beyond = ([['forest', v.forest], ['hills', v.hills], ['sea', v.coast]] as [Edge, boolean][])
    .filter(([k, on]) => on && paint.edges[k])
    .map(([k]) => `<image class="edge" data-edge="${k}" href="${paint.edges[k]}" x="0" y="0" width="${SCENE_W}" height="${SCENE_H}" preserveAspectRatio="none"/>`).join('');
  const items: [number, string][] = [];
  const home = paint.pic('cottage');
  const gone = [...(hallLevel(v.town) > 1 ? [0, 1] : []), ...(Object.keys(IN_THE_WAY) as BuildingId[]).filter((id) => built.has(id) || v.rising.includes(id)).flatMap((id) => IN_THE_WAY[id]!)]; // (a bigger hall's banners stand where the first two were)
  for (const { x, y, k } of PAINTED_COTTAGES.slice(0, Math.max(0, Math.min(PAINTED_COTTAGES.length, v.town.citizens - 3))).filter((_, n) => !gone.includes(n))) {
    items.push([y, home ? `<g transform="translate(${x} ${y}) scale(${k})" class="home">${picSvg(home)}</g>` : `<g transform="translate(${x} ${y}) scale(${k})">${cottage(p, 0, 0)}</g>`]);
  }
  items.push([PAINTED_LOTS.hall.y, hallAt(v, p, PAINTED_LOTS.hall.x, PAINTED_LOTS.hall.y, paint)]);
  for (const id of ['palace', 'tower', 'stage', 'workshop', 'lumber', 'quarry', 'farm', 'market', 'dwelling'] as BuildingId[]) {
    const done = paint.pic(id), { x, y, k } = done ? { ...PAINTED_LOTS[id], ...PAINTED_LOTS[id].pic } : PAINTED_LOTS[id], at = `transform="translate(${x} ${y}) scale(${r1(100 * k * (done ? 1 : CODED_K)) / 100})"`;
    if (id === 'dwelling' && built.has(id) && (nestLevel(v.town) > 1 || !fresh(v, id))) { items.push([y, nestAt(v, p, x, y, r1(100 * k * (done ? 1 : CODED_K)) / 100, paint)]); continue; }
    if (v.rising.includes(id)) {
      const stages = ([1, 2, 3] as const).map((n) => paint.pic(id, n) ?? (n > 1 ? paint.pic(id, (n - 1) as 1 | 2) : null)); // a missing middle stage shows the one before it
      if (done && stages.every(Boolean)) {
        // Going up in stages: foundation, frame, nearly done, finished. reveal() shows one and fades to the next.
        const all = [...stages as Pic[], done];
        items.push([y, `<g ${at} class="rising staged" data-b="${id}">${all.map((q, n) => picSvg(q, ` class="stg" data-stage="${n + 1}" opacity="0"`)).join('')}</g>`]);
      } else if (done) {
        // Only the finished painting so far: a faint picture of it, filled in pixel by pixel.
        const x0 = r1(-done.ax), y0 = r1(-done.ay);
        items.push([y, `<g ${at} class="rising" data-b="${id}">${picSvg(done, ' class="ghost" opacity=".3"')}`
          + `<mask id="rv-${id}" maskUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${r1(done.w)}" height="${r1(done.h)}"><g class="cells"></g></mask>`
          + `<g mask="url(#rv-${id})">${picSvg(done)}</g></g>`]);
      } else {
        const [x0, y0, x1, y1] = BOX[id];
        items.push([y, `<g ${at} class="rising" data-b="${id}">`
          + `<mask id="rv-${id}" maskUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"><g class="cells"></g></mask>`
          + `<g mask="url(#rv-${id})">${DRAW[id](p, v.people)}</g>${v.scaffolds.includes(id) ? scaffold() : ''}</g>`]);
      }
    } else if (v.town.wrecked?.includes(id)) items.push([y, `<g transform="translate(${x} ${y}) scale(${r1(100 * k * CODED_K) / 100})" data-wrecked="${id}">${rubble()}</g>`]);
    else if (built.has(id)) items.push([y, `<g ${at} class="${done ? 'bldpic' : ''}" data-built="${id}">${done ? picSvg(done) : DRAW[id](p, v.people)}</g>`]);
  }
  items.sort((a, b) => a[0] - b[0]); // back to front
  const keeps = statues(v.keepsakes);
  return `<svg viewBox="0 0 ${SCENE_W} ${SCENE_H}" width="${SCENE_W}" height="${SCENE_H}" class="townscene painted" aria-hidden="true">`
    + lifted(v, `<image href="${paint.backdrop}" x="0" y="0" width="${SCENE_W}" height="${SCENE_H}" preserveAspectRatio="none"/>`
    + beyond + items.map((i) => i[1]).join('') + keeps) + '</svg>';
}

/** Which stage a building going up shows, from how much of it shows (shownAt): 1 foundation (under a third of its work), 2 frame (under two thirds), 3 nearly done, 4 finished. */
export function stageAt(shown: number): 1 | 2 | 3 | 4 {
  return shown >= 1 ? 4 : shown < 0.4 ? 1 : shown < 0.65 ? 2 : 3;
}

/**
 * Fade a staged building from stage a up to stage b over `ms` of clock time, through each stage
 * between (a foundation becomes a frame before it's nearly done). Each new stage comes in over the
 * one before, then the one before goes.
 */
function fadeStage(g: Element, a: number, b: number, ms: number, still: boolean): Promise<boolean> {
  const imgs = Array.from(g.querySelectorAll('.stg'));
  const set = (n: number, o: number) => imgs.find((i) => i.getAttribute('data-stage') === String(n))?.setAttribute('opacity', String(Math.round(o * 100) / 100));
  for (const i of imgs) if (i.getAttribute('data-stage') !== String(a)) i.setAttribute('opacity', '0');
  set(a, 1);
  if (b <= a) return Promise.resolve(true);
  if (ms <= 0 || still) { set(a, 0); set(b, 1); return Promise.resolve(true); }
  const steps = b - a;
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = (now: number) => {
      if (!g.isConnected) { done(false); return; } // the screen changed
      const t = Math.min(1, (now - t0) / ms) * steps, s = Math.min(steps - 1, Math.floor(t)), k = t - s; // stage a+s fading to a+s+1
      for (let n = a; n <= b; n++) set(n, n < a + s ? 0 : n === a + s ? Math.min(1, 2 * (1 - k)) : n === a + s + 1 ? Math.min(1, 2 * k) : 0);
      if (t < steps) requestAnimationFrame(tick); else done(true);
    };
    requestAnimationFrame(tick);
  });
}

/** A Town Hall's new level (M2w): it swells from its old size to the new one with a little bounce, and its new trim fades in. While it's still going up, the timber says so and nothing moves. */
function growHall(g: Element, go: boolean, ms: number, still: boolean): Promise<boolean> {
  const trim = g.querySelector('.newtrim');
  if (!g.classList.contains('hallgrow')) return Promise.resolve(true);
  const a = Number(g.getAttribute('data-from')), b = Number(g.getAttribute('data-to'));
  const set = (k: number) => { const s = a + (b - a) * k + 0.05 * Math.sin(k * Math.PI); g.setAttribute('transform', `scale(${Math.round(s * 1000) / 1000})`); trim?.setAttribute('opacity', String(Math.round(k * 100) / 100)); };
  if (!go) { set(0); return Promise.resolve(true); }
  if (ms <= 0 || still) { set(1); return Promise.resolve(true); }
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = (now: number) => {
      if (!g.isConnected) { done(false); return; } // the screen changed
      const k = Math.min(1, (now - t0) / ms);
      set(k);
      if (k < 1) requestAnimationFrame(tick); else done(true);
    };
    requestAnimationFrame(tick);
  });
}

/**
 * Reveal a rising building's pixels, from `from` to `to` (0 to 1), over `ms` of clock time (the
 * Chromebook caps at 30 fps, so this counts milliseconds, not frames). Resolves when it's done.
 */
export function reveal(root: Element, id: BuildingId, from: number, to: number, ms: number): Promise<boolean> {
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const level = root.querySelector(`.lvl[data-b="${id}"]`); // a Town Hall, or a dwelling on its second level
  if (level) return growHall(level, to >= 1 && from < to, ms, still);
  const staged = root.querySelector(`.rising.staged[data-b="${id}"]`);
  if (staged) return fadeStage(staged, stageAt(from), stageAt(to), ms, still); // painted stages [Sean 12/18: "fades from the stage last seen to today's"]
  const mask = root.querySelector(`#rv-${id}`), group = mask?.querySelector('.cells');
  if (!mask || !group) return Promise.resolve(false);
  const [mx, my, mw, mh] = ['x', 'y', 'width', 'height'].map((a) => Number(mask.getAttribute(a)));
  const cells = revealOrder(id, [mx, my, mx + mw, my + mh]);
  const NS = 'http://www.w3.org/2000/svg';
  let shown = group.childElementCount; // a second call on the same picture carries on from where the first left it
  const showTo = (n: number) => {
    for (; shown < n && shown < cells.length; shown++) {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', String(cells[shown][0]));
      r.setAttribute('y', String(cells[shown][1]));
      r.setAttribute('width', String(CELL + 0.5));
      r.setAttribute('height', String(CELL + 0.5));
      r.setAttribute('fill', '#fff');
      group.appendChild(r);
    }
  };
  const a = Math.round(from * cells.length), b = Math.round(to * cells.length);
  showTo(a);
  if (b <= a || ms <= 0 || still) { showTo(b); return Promise.resolve(true); }
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = (now: number) => {
      if (!group.isConnected) { done(false); return; } // the screen changed
      const k = Math.min(1, (now - t0) / ms);
      showTo(a + Math.round((b - a) * k));
      if (k < 1) requestAnimationFrame(tick); else done(true);
    };
    requestAnimationFrame(tick);
  });
}
