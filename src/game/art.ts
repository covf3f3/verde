/** Verde · art. The build embeds art/rulers (data URIs) as window.VERDE_ART, so the game opens offline. */
import { h } from './dom';
import { say, stop, type Role, type SpeakHooks } from './speech';
import type { BuildingId, Job } from './realm';
import type { Edge, Pic, PicId, Thing, TownPaint } from './scenes';
import type { WallPics } from './ramparts';
import type { PeopleId } from './data';
import type { Terrain } from './island';

interface RulerArt { portrait: string; mouth: { src: string; x: number; y: number; w: number; h: number } }
/** A painted unit frame (tools/art/process_units.py): stored at `scale` times the size shown; (ax, ay) is where it stands. */
export interface FrameInfo { w: number; h: number; ax: number; ay: number; scale: number }
export type UnitFrame = 'stand' | 'step' | 'strike' | 'hit' | 'flee' | 'idle1' | 'idle2' | 'high1' | 'high2' | 'wide1' | 'wide2' | 'cheer' | 'guard2' | 'guard3'; // the rhythm's attacks and its cheer (M5), and a guard: holding, and hitting back (M5b), as Sean paints them
/** One of the Lore Tree's pictures (tools/art/process_lore.py). On a tree, `tip` is where the bud's stem meets the twig at its top, as fractions of the picture. */
export interface LorePic { w: number; h: number; tip?: [number, number] }
interface Art {
  size: [number, number]; rulers: Record<string, RulerArt>; court?: Record<string, string>;
  units?: { meta: Record<string, Partial<Record<UnitFrame, FrameInfo>>>; frames: Record<string, string> };
  battle?: Record<string, string>; towns?: Record<string, string>;
  buildings?: { meta: Record<string, FrameInfo>; images: Record<string, string> }; edges?: Record<string, string>;
  emblems?: Record<string, string>; // each people's own emblem
  walls?: { meta: Record<string, FrameInfo>; images: Record<string, string> }; // a town's wall, gate and towers (12/23)
  rivals?: Record<string, RulerArt & { size: [number, number] }>; // the neighbors' portraits, by id
  folk?: { meta: Record<string, FrameInfo>; images: Record<string, string> }; // the townsfolk (M2y1)
  songs?: { meta: Record<string, FrameInfo>; images: Record<string, string> }; // the rhythm games outside of battle (M5c, songview.ts): six poses of each player and the wand, a scene and a burst for each
  hexes?: { meta: { size: number; radius: number; ground: Record<Terrain, string> }; images: Record<string, string> }; // the map's painted land (mapground.ts)
  things?: { meta: Record<string, { w: number; h: number }>; images: Record<string, string> }; // what stands on the map
  lore?: { meta: Record<string, LorePic>; images: Record<string, string> }; // the Lore Tree (M3j): the tree at four ages, the bud and a flower for each school
  statues?: Record<string, string>; // the keepsake statues by skill (M3t)
  trophies?: Record<string, string>; // the trophy cups by shelf (M3u)
  line?: { meta: Record<string, { w?: number; h?: number; x?: number; at?: number; top?: number; n?: number }>; images: Record<string, string> }; // the number line's paths, pegs, posts, flags and flashes (M4d)
  potion?: { meta: import('./brewview').PotionArt; images: Record<string, string> }; // Cornelius's potion room: two rooms, ingredients, crystals and the cauldron (M4e)
  stall?: { meta: { trays: [number, number, number, number][]; rails: [number, number, number, number][]; signs: [number, number, number, number][] }; images: Record<string, string> }; // Hank's market stall, and where its trays and signs are (M4e)
  book?: { meta: import('./bookview').BookArt; images: Record<string, string> }; // the open spellbook, the page that turns, and its ribbons (M4e)
  cargo?: Record<string, string>; // the wooden puzzle pieces, and Hank's wagon (M4d)
  ult?: Record<string, string>; beat?: Record<string, string>; power?: Record<string, string>; fx?: Record<string, string>; // the rhythm in battle, the power batteries, and a flipbook for each combat spell (M5)
  spells?: Record<string, string>; spellbook?: Record<string, string>; // each spell's icon, and its picture in the spellbook (M5)
  gear?: Record<string, string>; // the ruler's artifacts by id, and the stand they hang on (M3o)
  frame?: { screen: string; panel: string; ribbon: string }; // the frame round the game, the pop-ups' frame and the title ribbon
  icons?: Record<string, string>; plates?: Record<string, string>; // the painted icons and blank buttons (M3v, icons.ts)
  talents?: Record<string, string>; plants?: Record<string, string>; // a leaf for each talent and the staff; the plants on Look What I Can Do (M3v)
  title?: { newruler?: string; bg: string; sparkles: string; rects: Record<string, [number, number, number, number]> };
}

declare global { interface Window { VERDE_ART?: Art } }

/** A painted unit frame and its picture, or null while that unit has only its coded drawing. */
export function unitFrame(id: string, frame: UnitFrame): (FrameInfo & { src: string }) | null {
  const u = art().units, m = u?.meta[id]?.[frame] ?? u?.meta[id]?.stand, src = u?.frames[`${id}-${u?.meta[id]?.[frame] ? frame : 'stand'}`];
  return m && src ? { ...m, src } : null;
}

/** A picture of the rhythm in battle or the power batteries (tools/art/process_rhythm.py), and a combat spell's flipbook: eight frames side by side. Null keeps what the code draws. */
export const beatPic = (name: string): string | null => art().beat?.[name] ?? null;
/** A unit's painted close-up for its finishing move (ultimate.ts), or null for the enlarged picture. */
export const ultPic = (unit: string): string | null => art().ult?.[unit] ?? null;
export const powerPic = (name: string): string | null => art().power?.[name] ?? null;
export const fxPic = (id: string): string | null => art().fx?.[id] ?? null;
/** A spell's painted icon, and its ink-and-watercolor picture for the spellbook (tools/art/process_spells.py). */
export const spellPic = (id: string): string | null => art().spells?.[id] ?? null;
export const pagePic = (id: string): string | null => art().spellbook?.[id] ?? null;

/** One of the number line's pictures (tools/art/process_line.py), in the scene's own units; null keeps the coded drawing. */
export function linePic(name: string): { src: string; w: number; h: number; x: number; at: number; top: number; n: number } | null {
  const m = art().line?.meta[name], src = art().line?.images[name];
  return m && src ? { w: 0, h: 0, x: (m.w ?? 0) / 2, at: 0, top: 0, n: 1, ...m, src } : null;
}
/** The silver leaf beside what a good guess or a good plan pays. */
export function silverLeaf(): HTMLElement | string {
  const c = linePic('coin');
  return c ? h('img', { class: 'silverleaf', src: c.src, alt: '', 'aria-hidden': 'true' }) : '🪙';
}

/** Whether a unit has its own picture for a frame (`unitFrame` gives its stand frame when it doesn't). */
export const hasFrame = (id: string, frame: UnitFrame): boolean => !!art().units?.meta[id]?.[frame];

/** A people's painted building (tools/art/process_buildings.py) in town-scene pixels: finished, or a stage while it goes up. */
export function buildingPic(people: PeopleId, id: PicId, stage?: 1 | 2 | 3): Pic | null {
  const b = art().buildings, key = `${people}-${id}${stage ? `-${stage}` : ''}`, m = b?.meta[key], src = b?.images[key];
  return m && src ? { src, w: m.w / m.scale, h: m.h / m.scale, ax: m.ax / m.scale, ay: m.ay / m.scale } : null;
}

/** One painted piece of a people's wall (tools/art/process_walls.py), in the pixels it's shown at: null keeps the coded drawing (ramparts.ts). */
export const wallPics = (people: PeopleId): WallPics => (piece) => {
  const w = art().walls, m = w?.meta[`${people}-${piece}`], src = w?.images[`${people}-${piece}`];
  return m && src ? { src, w: m.w / m.scale, h: m.h / m.scale, ax: m.ax / m.scale, ay: m.ay / m.scale } : null;
};

/** Who performs in each people's town: the Hive's dancers, and the Bramble's banjo players. One look for each job, so students can tell the jobs apart [Sean 12/23]. */
const PLAYER: Record<PeopleId, string> = { hive: 'dancer', bramble: 'banjo' };

/** One of the townsfolk (tools/art/process_folk.py), standing and moving, in town-scene pixels; null keeps the coded drawing. */
export function folkPic(people: PeopleId, job: Job | null): (Omit<Pic, 'src'> & { who: string; src: [string, string] }) | null {
  const f = art().folk, who = `${people}-${job === 'entertainer' ? PLAYER[people] : job ?? 'citizen'}`, m = f?.meta[who];
  if (!f || !m) return null;
  return { who, src: [f.images[`${who}-1`], f.images[`${who}-2`]], w: m.w / m.scale, h: m.h / m.scale, ax: m.ax / m.scale, ay: m.ay / m.scale };
}

/** The Lore Tree's picture by name (tree-1 to tree-4, bud, bud-open, or a school's flower), or null when it isn't there. */
export function lorePic(id: string): (LorePic & { src: string }) | null {
  const l = art().lore, m = l?.meta[id], src = l?.images[id];
  return m && src ? { ...m, src } : null;
}

/** An artifact's picture by its id, or `stand` for the bush that wears them (M3o); null until it's painted. */
/** A keepsake statue's painting, or null until it's in: then the game draws a flower on a pedestal. */
export const cupPic = (shelf: string): string | null => art().trophies?.[shelf] ?? null;
/** A people's painted emblem; null keeps the one drawn in code (emblems.ts). */
export const emblemPic = (people: PeopleId): string | null => art().emblems?.[people] ?? null;
export const statuePic = (skill: string): string | null => art().statues?.[skill] ?? null;
export const gearPic = (id: string): { src: string } | null => { const src = art().gear?.[id]; return src ? { src } : null; };

/** What can lie beyond a town, in its own people's painting [Sean 12/28: "we were using the Hive horizon images"], or the first ones made. */
const horizons = (people: PeopleId): Partial<Record<Edge, string>> => { const e: Record<string, string | undefined> = art()?.edges ?? {}; return Object.fromEntries((['forest', 'hills', 'sea'] as const).map((k) => [k, e[`${people}-${k}`] ?? e[k]])); };

/** A people's painted town, once Sean's painting for it is in [Sean 12/19]; null keeps the coded town. */
export function townPaint(people: PeopleId): TownPaint | null {
  const a = art(), backdrop = a.towns?.[people];
  return backdrop ? { backdrop, edges: horizons(people), pic: (id, stage) => buildingPic(people, id, stage), wall: wallPics(people) } : null;
}

/** A people's first unit up on a shooter tower (ramparts.ts), `tall` pixels high and standing on 0,0: its painting, or its little picture. */
export function shooterSvg(people: PeopleId, tall: number): string {
  const f = unitFrame(people === 'hive' ? 'drone' : 'squirrel', 'stand');
  if (!f) return `<text y="-2" text-anchor="middle" font-size="${tall}">${people === 'hive' ? '🐝' : '🐿️'}</text>`;
  const k = tall / f.h, n = (x: number) => Math.round(x * 10) / 10;
  return `<image href="${f.src}" x="${n(-f.ax * k)}" y="${n(-f.ay * k)}" width="${n(f.w * k)}" height="${n(f.h * k)}"/>`;
}

let things: Record<string, Thing> | null = null;
/** What stands on the map, in map units [Sean 12/21]: towns by rank, resource spots and lairs, and each unit for the wandering bands (`unit-wolf`). */
export function mapThings(): Record<string, Thing> {
  if (things) return things;
  const a = art().things, out: Record<string, Thing> = {};
  for (const [id, m] of Object.entries(a?.meta ?? {})) if (a!.images[id]) out[id] = { ...m, src: a!.images[id] };
  for (const id of Object.keys(art().units?.meta ?? {})) {
    const f = unitFrame(id, 'stand');
    if (f) { const k = Math.min(32 / f.h, 36 / f.w); out[`unit-${id}`] = { src: f.src, w: f.w * k, h: f.h * k }; }
  }
  return (things = out);
}

export function art(): Art {
  return window.VERDE_ART || { size: [548, 500], rulers: {} };
}

export interface Portrait { el: HTMLElement; speak(text: string, hooks?: SpeakHooks, role?: Role): void }

/**
 * A ruler portrait that can talk: the mouth patch shows for a moment on each spoken word.
 * Voices that send no word events still get a steady flap while they speak.
 */
export const portrait = (id: string, width: number, extra = ''): Portrait => { const r = art().rivals?.[id]; return talker(r ?? art().rulers[id], r?.size ?? art().size, width, extra, 'Ruler portrait'); };
/** A ruler's painting by its id: one of the gallery's, or a rival's that the student picked (M3v). */
export const rulerSrc = (id: string): string | undefined => (art().rulers[id] ?? art().rivals?.[id])?.portrait;
/** A neighbor's portrait, which talks the same way [Sean 12/23]. */
export const rivalPortrait = (id: string, width: number, alt: string): Portrait => { const r = art().rivals?.[id]; return talker(r, r?.size ?? [500, 500], width, 'rival', alt); };

function talker(r: RulerArt | undefined, [W, H]: [number, number], width: number, extra: string, alt: string): Portrait {
  const s = width / W;
  const mouth = r ? h('img', { class: 'mouth', src: r.mouth.src, alt: '', style: `left:${r.mouth.x * s}px;top:${r.mouth.y * s}px;width:${r.mouth.w * s}px;height:${r.mouth.h * s}px` }) : null;
  if (mouth) mouth.hidden = true;
  const el = h('div', { class: `portrait ${extra}`, style: `width:${width}px;height:${H * s}px` },
    r ? h('img', { src: r.portrait, alt, draggable: 'false' }) : h('div', { class: 'portrait-missing' }, '👑'), mouth);
  let close = 0, flap = 0, gotWord = false;
  const open = (ms: number) => {
    if (!mouth) return;
    mouth.hidden = false;
    clearTimeout(close);
    close = window.setTimeout(() => { mouth.hidden = true; }, ms);
  };
  return {
    el,
    speak(text, hooks = {}, role: Role = 'narrator') {
      clearInterval(flap);
      gotWord = false;
      say(text, {
        onStart: () => {
          hooks.onStart?.();
          flap = window.setInterval(() => { if (!gotWord) open(140); }, 260);
        },
        onWord: (chars) => { gotWord = true; open(Math.min(260, 90 + chars * 25)); hooks.onWord?.(chars); },
        onEnd: () => { clearInterval(flap); if (mouth) mouth.hidden = true; hooks.onEnd?.(); },
      }, role);
    },
  };
}

/** An advisor's portrait (art/court). Advisors don't have talking mouths yet; the reader voices their lines. */
export function courtPortrait(id: string, width: number, alt: string): HTMLElement {
  const src = art().court?.[id];
  return h('div', { class: 'court', style: `width:${width}px` },
    src ? h('img', { src, alt, draggable: 'false' }) : h('div', { class: 'portrait-missing', style: `height:${width}px` }, '🧑'));
}

export { stop as stopSpeaking };
