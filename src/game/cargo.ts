/**
 * Verde · wooden puzzle pieces (M4d) [Sean 12/30, 11:05 AM: "make it actual art where it is loading wood, stone, food, flower bouquets, rope,
 * ribbon, crates of random stuff, whatever, into a wagon… the ideal aesthetic would be like assembling one of those Melissa & Doug wooden
 * puzzles for kids"]. What each story's piece shows. A painted piece (art/cargo, tools/art/process_cargo.py) takes the place of its drawing here.
 */
import { art } from './art';

export type CargoId = 'logs' | 'stones' | 'food' | 'bouquet' | 'rope' | 'ribbon' | 'oddments' | 'barrel' | 'sack' | 'eggs' | 'cloth' | 'honey'
  | 'coins' | 'potion' | 'hourglass' | 'shield' | 'cheese' | 'pumpkin' | 'apples' | 'jug' | 'candles' | 'spice' | 'signpost' | 'map';
/** In the order of the two art sheets, three rows of four each. */
export const CARGO: CargoId[] = ['logs', 'stones', 'food', 'bouquet', 'rope', 'ribbon', 'oddments', 'barrel', 'sack', 'eggs', 'cloth', 'honey', 'coins', 'potion', 'hourglass', 'shield', 'cheese', 'pumpkin', 'apples', 'jug', 'candles', 'spice', 'signpost', 'map'];
export const CARGO_NAME: Record<CargoId, string> = { logs: 'logs', stones: 'stone', food: 'food', bouquet: 'flowers', rope: 'rope', ribbon: 'ribbon', oddments: 'odds and ends', barrel: 'a barrel', sack: 'a sack', eggs: 'eggs', cloth: 'cloth', honey: 'honey', coins: 'coins', potion: 'a potion', hourglass: 'an hourglass', shield: 'a shield', cheese: 'cheese', pumpkin: 'a pumpkin', apples: 'apples', jug: 'a jug', candles: 'candles', spice: 'spice', signpost: 'a signpost', map: 'a map' };

/** What a story is about, from the first of these its words mention. */
const ABOUT: [CargoId, RegExp][] = [
  ['shield', /\b(strength|soldiers?|guards?|patrols?|army)\b/i], ['coins', /\b(gold|silver|copper|coins?|toll|tax)\b/i], ['cheese', /\bcheese\b/i], ['pumpkin', /\bpumpkins?\b/i], ['eggs', /\b(eggs?|hens?)\b/i], ['candles', /\b(candles?|candlelight|torch(?:es)?|lamps?)\b/i],
  ['bouquet', /\b(flowers?|roses?|bouquets?|petals?|garden)\b/i], ['ribbon', /\b(ribbon|lace|bows?)\b/i], ['cloth', /\b(cloth|silk|blankets?|rugs?|tents?|flags?|banner|hank(?:y|ies)|cape|sail)\b/i], ['rope', /\b(rope|string|thread|yarn|wire|vine|chain)\b/i],
  ['potion', /\b(potion|moonwater|moon water|moonlight|starlight|stardust|moonbeams|magic|spells?|vials?|recipe|star fuel)\b/i], ['honey', /\b(honey|syrup|jam|plums)\b/i], ['logs', /\b(logs?|wood|planks?|beams?|boards?|sticks?|oak|door|sawmill)\b/i], ['stones', /\b(stones?|rocks?|bricks?|blocks?|gravel|sand|sandbags?|tiles?|ore|foundation|floor)\b/i],
  ['barrel', /\bbarrels?\b/i], ['apples', /\bapples?\b/i], ['spice', /\b(spice|pepper|mint|sage|tea)\b/i], ['sack', /\b(sacks?|bags?|beans?|seeds?|nuts|oats|rice|flour|wool|acorns|carrots|crops|corn|sugar)\b/i], ['jug', /\b(jugs?|quarts?|gallons?|cups?|juice|punch|ink|stew|paint|oil|glue)\b/i],
  ['hourglass', /\b(hours?|minutes?)\b/i], ['map', /\bmaps?\b/i], ['signpost', /\b(miles?|road|path|trail|trip|walk(?:ed|s)?)\b/i], ['food', /\b(food|bread|loaves|pies?|cakes?|pancakes?|berries|melons?|figs|fish|toast|crackers?|pounds?|ounces?|baskets?)\b/i], ['honey', /\bjars?\b/i],
];
export const cargoOf = (text: string): CargoId => ABOUT.find(([, re]) => re.test(text))?.[0] ?? 'oddments';

/* ---------------------------------------------------------------- drawn pieces, until they're painted */

const K = '#4a2c12', o = `stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const wood = (x: number, y: number, r = 12) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e2b07a" ${o}/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="none" stroke="#a8713a" stroke-width="2"/><circle cx="${x}" cy="${y}" r="1.8" fill="#a8713a"/>`;
const flower = (x: number, y: number, c: string) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + 6.5 * Math.cos((a * Math.PI) / 180)).toFixed(1)}" cy="${(y + 6.5 * Math.sin((a * Math.PI) / 180)).toFixed(1)}" r="5.2" fill="${c}" stroke="${K}" stroke-width="1.8"/>`).join('') + `<circle cx="${x}" cy="${y}" r="4" fill="#ffd45e" stroke="${K}" stroke-width="1.6"/>`;
const jar = (c: string, lid: string) => `<path d="M26 24h28v6c7 3 10 8 10 15v14c0 6-4 9-10 9H26c-6 0-10-3-10-9V45c0-7 3-12 10-15z" fill="${c}" ${o}/><path d="M23 14h34v11H23z" fill="${lid}" ${o}/><path d="M24 42v14" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>`;
/** Each is 80 by 74, drawn thick and simple, the way a puzzle piece is painted. */
const DRAWN: Record<CargoId, () => string> = {
  logs: () => wood(26, 52) + wood(54, 52) + wood(40, 28) + `<path d="M10 40q30-20 60 0" fill="none" stroke="#d9c08a" stroke-width="5"/><path d="M10 40q30-20 60 0" fill="none" stroke="${K}" stroke-width="1.5"/>`,
  stones: () => `<path d="M8 66V46l6-6h22l6 6v20z" fill="#a9a69c" ${o}/><path d="M42 66V48l6-7h20l5 7v18z" fill="#c4c1b6" ${o}/><path d="M24 40V22l7-8h20l7 8v18z" fill="#d6d3c8" ${o}/><path d="M31 24h12M15 50h10M50 52h10" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>`,
  food: () => `<path d="M10 40h60l-7 28H17z" fill="#c98f4c" ${o}/><path d="M14 50h52M17 60h46" stroke="#8a5a2b" stroke-width="2.4"/><path d="M14 40c0-16 14-22 26-22" fill="none"/><ellipse cx="30" cy="30" rx="16" ry="11" fill="#e9b368" ${o}/><path d="M22 27l5 6M30 25l5 6" stroke="#a8713a" stroke-width="2.6" stroke-linecap="round"/><circle cx="54" cy="31" r="10" fill="#e4572e" ${o}/><path d="M54 21q3-7 9-7" stroke="#3f8a2c" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  bouquet: () => `<path d="M40 68L26 34M40 68V30M40 68l14-34" stroke="#3f8a2c" stroke-width="4" stroke-linecap="round"/><path d="M26 44h28l-9 14 6 12H29l6-12z" fill="#cfe9ff" ${o}/><path d="M32 56h16" stroke="#d6336c" stroke-width="6" stroke-linecap="round"/>` + flower(22, 26, '#ff8fb3') + flower(58, 26, '#ffb14d') + flower(40, 15, '#b99cff'),
  rope: () => [26, 38, 50].map((y) => `<ellipse cx="40" cy="${y}" rx="28" ry="12" fill="#dcb371" ${o}/>`).join('') + `<ellipse cx="40" cy="25" rx="13" ry="5" fill="#7a4f22" ${o}/><path d="M66 52q8 6 4 16" fill="none" stroke="${K}" stroke-width="9" stroke-linecap="round"/><path d="M66 52q8 6 4 16" fill="none" stroke="#dcb371" stroke-width="4.5" stroke-linecap="round"/><path d="M16 36l5 5M28 42l4 5M47 43l5 4M60 38l4 4" stroke="#96692c" stroke-width="2.4"/>`,
  ribbon: () => `<path d="M58 50q16 2 10 18" fill="none" stroke="${K}" stroke-width="11"/><path d="M58 50q16 2 10 18" fill="none" stroke="#e03a57" stroke-width="6"/><rect x="18" y="20" width="44" height="34" fill="#e03a57" ${o}/><path d="M18 31h44M18 42h44" stroke="#a81f3a" stroke-width="2.4"/><ellipse cx="40" cy="20" rx="27" ry="8" fill="#e8c78f" ${o}/><ellipse cx="40" cy="20" rx="7" ry="2.6" fill="#7a4f22"/><path d="M13 54a27 8 0 0 0 54 0z" fill="#d9b173" ${o}/>`,
  oddments: () => `<path d="M46 34L62 8l9 5-15 24z" fill="#5aa9a4" ${o}/><circle cx="26" cy="25" r="11" fill="#7fb4e6" ${o}/><path d="M36 22q8-6 11 1" fill="none" ${o}/><path d="M22 13h8" ${o}/><rect x="8" y="34" width="64" height="34" rx="3" fill="#d39a57" ${o}/><path d="M8 45h64M8 57h64M24 34v34M56 34v34" stroke="#8a5a2b" stroke-width="2.6"/>`,
  barrel: () => `<path d="M20 10h40q10 27 0 56H20q-10-29 0-56z" fill="#c98f4c" ${o}/><path d="M32 11q-4 27 0 54M48 11q4 27 0 54" fill="none" stroke="#8a5a2b" stroke-width="2.4"/><path d="M15 24h50M15 52h50" stroke="#6f7680" stroke-width="7"/><path d="M15 20.500h50M15 27.500h50M15 48.500h50M15 55.500h50" stroke="${K}" stroke-width="1.6"/>`,
  sack: () => `<path d="M28 22C10 36 8 68 20 69h40c12-1 10-33-8-47z" fill="#e3c793" ${o}/><path d="M26 10q14 9 28 0l-4 13H30z" fill="#e3c793" ${o}/><path d="M27 23h26" stroke="#b0413e" stroke-width="6" stroke-linecap="round"/><path d="M40 38q-9 8 0 18q9-10 0-18z" fill="#c98f2c" stroke="${K}" stroke-width="2"/>`,
  eggs: () => `<path d="M14 42q26-54 52 0" fill="none" stroke="${K}" stroke-width="7"/><path d="M14 42q26-54 52 0" fill="none" stroke="#c98f4c" stroke-width="3"/>` + [[26, 38, '#fff6e6'], [42, 34, '#ffe2c4'], [56, 39, '#dff0ff']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="12" fill="${c}" ${o}/>`).join('') + `<path d="M8 42h64l-8 26H16z" fill="#c98f4c" ${o}/><path d="M12 51h56M15 60h50" stroke="#8a5a2b" stroke-width="2.4"/>`,
  cloth: () => [[50, '#5b8fd6'], [32, '#f0b64a'], [14, '#d85a78']].map(([y, c]) => `<rect x="10" y="${y}" width="60" height="19" rx="9" fill="${c}" ${o}/><path d="M20 ${Number(y) + 9}h34" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>`).join(''),
  honey: () => jar('#f2a81d', '#e26d5a') + '<path d="M34 50q6-8 12 0q-6 8-12 0z" fill="#fff3c4"/>',
  coins: () => `<path d="M10 40h60v28H10z" fill="#a9662c" ${o}/><path d="M12 40q-2-26 14-28h28q16 2 14 28z" fill="#7d4a1f" ${o}/>` + [[24, 36], [38, 32], [53, 36], [45, 39], [31, 39]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#ffd45e" ${o}/>`).join('') + `<path d="M10 46h60" ${o}/><rect x="34" y="44" width="12" height="13" rx="2" fill="#ffd45e" ${o}/>`,
  potion: () => `<path d="M33 10h14v16q19 9 19 27q0 15-15 15H29q-15 0-15-15q0-18 19-27z" fill="#e9dcff" ${o}/><path d="M17 48q23-9 46 0q3 17-12 18H29q-15-1-12-18z" fill="#9a5cff"/><circle cx="32" cy="56" r="3" fill="#e9dcff"/><circle cx="46" cy="52" r="4" fill="#e9dcff"/><path d="M29 10h22" stroke="${K}" stroke-width="7" stroke-linecap="round"/>`,
  hourglass: () => `<path d="M22 12h36q0 16-13 25q13 9 13 25H22q0-16 13-25q-13-9-13-25z" fill="#e6f4ff" ${o}/><path d="M27 20h26q-3 9-13 16q-10-7-13-16zM26 60q3-10 14-14q11 4 14 14z" fill="#ffc94d"/><path d="M16 10h48M16 64h48" stroke="${K}" stroke-width="10" stroke-linecap="round"/><path d="M16 10h48M16 64h48" stroke="#c98f4c" stroke-width="5" stroke-linecap="round"/>`,
  shield: () => `<path d="M40 7q13 7 28 7q1 38-28 55Q11 52 12 14q15 0 28-7z" fill="#5b8fd6" ${o}/><path d="M40 22q-15 14 0 32q15-18 0-32zM40 26v32" fill="#7fd36b" stroke="${K}" stroke-width="2.6"/>`,
  cheese: () => `<path d="M8 40L48 14q22 6 24 26v26H8z" fill="#ffd45e" ${o}/><path d="M8 40h64" ${o}/><circle cx="24" cy="54" r="5" fill="#e0a526"/><circle cx="46" cy="50" r="4" fill="#e0a526"/><circle cx="58" cy="58" r="5" fill="#e0a526"/>`,
  pumpkin: () => `<ellipse cx="22" cy="46" rx="15" ry="20" fill="#f08a2c" ${o}/><ellipse cx="58" cy="46" rx="15" ry="20" fill="#f08a2c" ${o}/><ellipse cx="40" cy="45" rx="17" ry="23" fill="#ff9f45" ${o}/><path d="M39 23q-2-11 7-14" fill="none" stroke="#3f8a2c" stroke-width="7" stroke-linecap="round"/>`,
  apples: () => [[24, 32], [54, 32], [39, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" fill="#e0393e" ${o}/><path d="M${x} ${y - 11}q2-6 7-6" stroke="#3f8a2c" stroke-width="3.6" fill="none" stroke-linecap="round"/>`).join('') + `<rect x="8" y="38" width="64" height="30" rx="3" fill="#d39a57" ${o}/><path d="M8 48h64M8 58h64" stroke="#8a5a2b" stroke-width="2.6"/>`,
  jug: () => `<path d="M58 28q17 0 13 16q-3 10-14 9" fill="none" stroke="${K}" stroke-width="10"/><path d="M58 28q17 0 13 16q-3 10-14 9" fill="none" stroke="#3f7fc4" stroke-width="5"/><path d="M24 12h30l-3 12q12 9 11 24q-1 20-13 20H29q-13 0-13-20q-1-15 11-24z" fill="#4f93dc" ${o}/><path d="M18 42q21 9 43 0" fill="none" stroke="#cfe9ff" stroke-width="5"/>`,
  candles: () => [[20, 26], [40, 16], [60, 28]].map(([x, y]) => `<path d="M${x} ${y - 14}q7 8 0 13q-7-5 0-13z" fill="#ffb01f" stroke="${K}" stroke-width="2"/><rect x="${x - 8}" y="${y}" width="16" height="${68 - y}" rx="3" fill="#fff6e6" ${o}/>`).join('') + `<path d="M10 52h60" stroke="${K}" stroke-width="10"/><path d="M10 52h60" stroke="#dcb371" stroke-width="5"/>`,
  spice: () => `<path d="M24 26C8 40 10 68 22 69h36c12-1 14-29-2-43z" fill="#d1693f" ${o}/><path d="M26 25q-10-12 0-15q4 6 8 2q3-8 10-2q6-6 10 3q4 6-2 12z" fill="#7fd36b" ${o}/><path d="M25 27h30" stroke="#ffe9b0" stroke-width="6" stroke-linecap="round"/>`,
  signpost: () => `<rect x="34" y="28" width="12" height="41" fill="#9a6a35" ${o}/><path d="M8 12h46l16 13-16 13H8z" fill="#e2b07a" ${o}/><path d="M18 21h26M18 29h20" stroke="#a8713a" stroke-width="3" stroke-linecap="round"/>`,
  map: () => `<path d="M14 20q0-9 9-9h40v44q0 11-9 11H16z" fill="#f4e3b8" ${o}/><path d="M14 20q9 1 9 12v24q0 9-7 10q-8-1-8-9V27q0-6 6-7z" fill="#dcc48a" ${o}/><path d="M32 26q9-6 14 4t10 3M36 50l7 7m0-7l-7 7" fill="none" stroke="#b0413e" stroke-width="3" stroke-linecap="round"/>`,
};
/** A piece's picture. A painted one is cut to its own shape, with a cut-out to match; a drawn one sits on a tile. */
export function cargoPic(id: CargoId): { html: string; hole: string | null } {
  const src = art().cargo?.[id], hole = art().cargo?.[`hole-${id}`];
  return src && hole ? { html: `<img src="${src}" alt="" draggable="false">`, hole } : { html: `<svg viewBox="0 0 80 74" aria-hidden="true">${DRAWN[id]()}</svg>`, hole: null };
}
/** Hank's wagon from the outside: it stands on the market once the stall is set up. */
export const wagonPic = (): string | null => art().cargo?.wagon ?? null;

/* ---------------------------------------------------------------- Hank's stall */

/**
 * [Sean 12/30, 1:00 PM: "Make it instead setting up the market stall out of the back of the wagon like a traveling trader would do. Putting the
 * goods in the correct places and all"]. One scene, 1024 by 516 (the stage under the top bar): the awning overhead, the back of the wagon on the
 * left with the orders, and the stall on the right with four trays, each with a sign under it for a story's plan. **The four trays are alike,**
 * because a tray shaped like the rope would give the answer away.
 */
export type Rect = [x: number, y: number, w: number, h: number];
export interface Stall { src: string | null; open: string | null; trays: Rect[]; signs: Rect[] } // open: the same stall once it's set up
const X = [356, 688], Y = [92, 303], WIDE = 312;
const drawnStall: Stall = { src: null, open: null, trays: Y.flatMap((y) => X.map((x): Rect => [x, y, WIDE, 82])), signs: Y.flatMap((y) => X.map((x): Rect => [x, y + 87, WIDE, 108])) };
/** The painted stall, with the places measured on it, or the drawn one. */
export const stallOf = (): Stall => { const src = art().stall?.images['stall-1'], m = art().stall?.meta; return src && m ? { src, open: art().stall?.images['stall-2'] ?? null, trays: m.trays, signs: m.signs } : drawnStall; };
/** The drawn one: sky, hills and grass, a striped awning, the open back of the wagon, and the stall's posts and counters. */
export function stallSvg(): string {
  const bar = (x: number, y: number, w: number, hh: number) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="7" fill="#d9a562" stroke="#6b431c" stroke-width="2.6"/><path d="M${x + 6} ${y + 4}h${w > hh ? w - 12 : 0}v${w > hh ? 0 : hh - 8}" stroke="#f3cf94" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
  const stripe = (k: number) => `<path d="M${k * 64} 0h64v72q-32 22 -64 0z" fill="${k % 2 ? '#f6ecd2' : '#4f9a57'}" stroke="#2c4a2c" stroke-width="2.4"/>`;
  return `<svg viewBox="0 0 1024 516" aria-hidden="true"><rect width="1024" height="516" fill="#bfe3f2"/><path d="M0 300q170 -70 340 -10v226H0z" fill="#8cc17a"/><rect y="478" width="1024" height="38" fill="#5fa552"/>
    <path d="M22 500V150q148 -96 296 0v350z" fill="#f1e0ba" stroke="#6b431c" stroke-width="4"/><path d="M52 452V176q118 -74 236 0v276z" fill="#4b3322"/><path d="M52 452V176q30 -20 58 -29q-26 150 -30 305zM288 452V176q-30 -20 -58 -29q26 150 30 305z" fill="#e2cb9c" stroke="#6b431c" stroke-width="2.4"/>
    ${bar(30, 446, 280, 24)}${bar(44, 470, 252, 30)}<rect x="338" y="82" width="686" height="426" fill="#8a5a2b"/>${bar(340, 82, 13, 426)}${bar(671, 82, 14, 426)}${bar(1003, 82, 13, 426)}${bar(338, 80, 682, 11)}${bar(338, 289, 682, 13)}${bar(338, 499, 682, 13)}${Array.from({ length: 16 }, (_, k) => stripe(k)).join('')}</svg>`;
}
