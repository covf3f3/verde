/**
 * Verde · see a town, and a stretch of the map with a town of every rank and every spot and lair:
 * pictures of the screens at chosen moments, to check the layout by eye (it can't fail). Real screens from the built game, each opened from a save code this makes.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_town.ts <folder> [part of a name, to take only those]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SKILLS } from '../../src/math/skills';
import type { SkillId } from '../../src/math/problem';
import type { PeopleId, RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { workFor, foundTown, islandOf, newRealm, realmProblem, townWork, type BuildingId, type Realm, type Training } from '../../src/game/realm';
import { slotsFrom } from '../../src/game/army';
import { COLS, distance, packBits, siteOf, sitesOf, terrainAt, type Hex } from '../../src/game/island';
import { toCode, type SaveData } from '../../src/game/save';
import { isBig } from '../../src/game/halls';
import { LESSONS, newGuide, playedBefore } from '../../src/game/guide';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }

interface Scene { name: string; people: PeopleId; citizens: number; built: BuildingId[]; going?: [BuildingId, number]; day?: number; towns?: number; keeps?: SkillId[]; map?: boolean; training?: [number, number]; troops?: Record<string, number>; hour?: 'harvest'; tap?: string[]; shows?: number; fest?: true; gold?: number; tip?: string; hall?: number; labor?: number; nest?: number; line?: Training; parts?: ('foundation' | 'beams' | 'roof')[]; wall?: number; wrecked?: BuildingId[]; garrison?: Record<string, number>; raid?: { left: number; count: number; unit?: 'goblin' | 'wolf'; scouted?: string; away?: boolean }; event?: string }
const ALL: BuildingId[] = ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market'], STAGE: BuildingId[] = [...ALL, 'stage'];
const SCENES: Scene[] = (['hive', 'bramble'] as const).flatMap((people) => [
  { name: `${people}-1-new`, people, citizens: 5, built: ['hall'] },
  { name: `${people}-2-farm-going-up`, people, citizens: 6, built: ['hall'], going: ['farm', 45] },
  { name: `${people}-3-market-going-up`, people, citizens: 8, built: ['hall', 'farm', 'dwelling', 'lumber'], going: ['market', 50], day: 7 },
  { name: `${people}-3b-quarry-foundation`, people, citizens: 8, built: ['hall', 'farm', 'dwelling', 'lumber', 'market'], going: ['quarry', 20], day: 9, training: [2, 50] },
  { name: `${people}-4-all`, people, citizens: 20, built: ALL, day: 60, towns: 2, keeps: Object.keys(SKILLS) as SkillId[] },
  { name: `${people}-map`, people, citizens: 5, built: ['hall'], map: true },
  { name: `${people}-2b-dwelling-going-up`, people, citizens: 5, built: ['hall', 'farm'], going: ['dwelling', 50] },
]);
// The screens that show their math [Sean 12/21], each opened by tapping.
SCENES.push(
  { name: 'math-1-yard-day-1', people: 'hive', citizens: 5, built: ['hall'], tap: ['footer button:has-text("Builder’s Yard")'] },
  { name: 'math-2-yard-later', people: 'bramble', citizens: 8, built: ['hall', 'farm', 'dwelling'], training: [2, 25], day: 9, tap: ['footer button:has-text("Builder’s Yard")'] },
  { name: 'math-3b-army', people: 'hive', citizens: 8, built: ALL, day: 9, troops: { drone: 5, wolf: 3, pixie: 3 }, tap: ['.good >> nth=0', '.dtab >> nth=5'] },
  { name: 'math-3c-work', people: 'hive', citizens: 8, built: ['hall', 'farm', 'dwelling'], going: ['quarry', 20], training: [2, 25], day: 9, tap: ['.workdone'] },
  { name: 'math-3d-gold', people: 'hive', citizens: 8, built: ALL, day: 9, tap: ['.treasury'] },
  { name: 'math-3e-mana', people: 'hive', citizens: 8, built: ALL, day: 9, tap: ['.good >> nth=0', '.dtab >> nth=4'] },
  { name: 'math-3-ledger', people: 'hive', citizens: 8, built: ALL, day: 9, towns: 2, troops: { drone: 5, wolf: 3 }, tap: ['.good >> nth=0'] },
  { name: 'math-4-troops-no-nest', people: 'hive', citizens: 5, built: ['hall'], tap: ['text=🛡️ Troops'] },
  { name: 'math-5-troops', people: 'hive', citizens: 8, built: ['hall', 'farm', 'dwelling'], day: 3, troops: { drone: 5, wolf: 3 }, tap: ['text=🛡️ Troops', '[aria-label="Train one more"]'] },
  { name: 'math-6-troops-training', people: 'bramble', citizens: 8, built: ['hall', 'farm', 'dwelling'], going: ['quarry', 30], day: 3, training: [3, 50], troops: { squirrel: 4 }, tap: ['text=🛡️ Troops'] },
  { name: 'math-7-city-at-once', people: 'hive', citizens: 16, built: ALL, day: 60, troops: { drone: 9, wolf: 3, fairy: 4 }, tap: ['text=🛡️ Troops', '[aria-label="Train one more"]', '.trainbtn'] },
  { name: 'math-8-end-day', people: 'hive', citizens: 8, built: ['hall', 'farm', 'dwelling', 'lumber'], going: ['market', 40], day: 3, towns: 2, training: [2, 50], tap: ['text=End Day'] },
  { name: 'math-9-map', people: 'hive', citizens: 5, built: ['hall'], day: 3, troops: { drone: 5, wolf: 3 }, tap: ['text=🗺️ Map', '.hex.walk >> nth=4'] },
  { name: 'math-10-lore-tree', people: 'hive', citizens: 5, built: ['hall'], day: 3, towns: 2, tap: ['.magicbtn', '.offer'] },
  { name: 'math-11-two-towns', people: 'hive', citizens: 20, built: ALL, day: 60, towns: 3, tap: ['.folk:not(.farmer)'] },
);

// Moods, the stage and its entertainers, and BB's festival (M2v).
for (const people of ['hive', 'bramble'] as const) SCENES.push(
  { name: `mood-${people}-1-stage-going-up`, people, citizens: 9, built: ALL, going: ['stage', 50], day: 30 },
  { name: `mood-${people}-0-folk`, people, citizens: 12, built: STAGE, day: 40, shows: 3, labor: 2 },
  { name: `mood-${people}-2-joyful`, people, citizens: 12, built: STAGE, day: 40, shows: 1, fest: true },
  { name: `mood-${people}-2b-joyful-panel`, people, citizens: 12, built: STAGE, day: 40, shows: 1, fest: true, tap: ['.moodchip'] },
  { name: `mood-${people}-3-gloomy`, people, citizens: 14, built: STAGE, day: 40, shows: 1, towns: 2 },
  { name: `mood-${people}-4-panel`, people, citizens: 12, built: STAGE, day: 40, shows: 1, gold: 12, tap: ['.moodchip'] },
  { name: `mood-${people}-5-festival`, people, citizens: 24, built: STAGE, day: 40, shows: 1, gold: 12, tap: ['.moodchip', '.festgo'] },
  { name: `mood-${people}-6-yard-new`, people, citizens: 9, built: ['hall'], day: 30, towns: 2, tap: ['footer button:has-text("Builder’s Yard")'] },
  { name: `mood-${people}-7-yard-late`, people, citizens: 9, built: ALL, day: 30, tap: ['footer button:has-text("Builder’s Yard")'] },
  { name: `mood-${people}-8-yard-done`, people, citizens: 9, built: STAGE, day: 30, tap: ['footer button:has-text("Builder’s Yard")'] },
  { name: `mood-${people}-10-tip`, people, citizens: 12, built: STAGE, day: 40, shows: 1, gold: 12, tip: 'festival' },
  { name: `mood-${people}-9-work`, people, citizens: 12, built: STAGE, day: 40, shows: 3, going: undefined, training: [2, 25], tap: ['.workdone'] },
);

// Town Hall levels, the Workshop and its laborers, the Wizard's Tower and the palace (M2w).
const BIG: BuildingId[] = [...STAGE, 'workshop'], GRAND: BuildingId[] = [...BIG, 'tower'];
for (const people of ['hive', 'bramble'] as const) SCENES.push(
  { name: `hall-${people}-01-page`, people, citizens: 8, built: ALL, day: 27, gold: 12, tap: ['.halltag'] },
  { name: `hall-${people}-02-full`, people, citizens: 10, built: STAGE, day: 40, shows: 1, gold: 12 },
  { name: `hall-${people}-03-going-up`, people, citizens: 9, built: STAGE, going: ['hall', 27], day: 40, gold: 4 },
  { name: `hall-${people}-04-beams`, people, citizens: 9, built: STAGE, going: ['hall', 40], day: 40, gold: 4 },
  { name: `hall-${people}-05-beams-page`, people, citizens: 9, built: STAGE, going: ['hall', 40], day: 40, tap: ['footer button:has-text("Builder’s Yard")', '.hallchip'], gold: 4 },
  { name: `hall-${people}-06-roof`, people, citizens: 12, built: BIG, hall: 2, going: ['hall', 70], parts: ['foundation', 'beams'], day: 50, labor: 4, shows: 1, tap: ['.partbtn'] },
  { name: `hall-${people}-07-level-2`, people, citizens: 11, built: STAGE, hall: 2, day: 40, shows: 1, gold: 12 },
  ...[20, 50, 85].map((k, i): Scene => ({ name: `hall-${people}-07${'bcd'[i]}-workshop-going-up`, people, citizens: 11, built: STAGE, hall: 2, going: ['workshop', k], day: 40, shows: 1, gold: 12 })),
  { name: `hall-${people}-08-laborers`, people, citizens: 13, built: BIG, hall: 2, day: 45, shows: 1, labor: 4, gold: 30, towns: 2 },
  { name: `hall-${people}-09-level-3-page`, people, citizens: 13, built: BIG, hall: 2, day: 45, shows: 1, labor: 4, gold: 30, tap: ['.halltag'] },
  { name: `hall-${people}-10-tower`, people, citizens: 16, built: GRAND, hall: 3, day: 60, shows: 2, labor: 6, gold: 20 },
  { name: `hall-${people}-11-level-4`, people, citizens: 20, built: GRAND, hall: 4, day: 90, shows: 4, labor: 6, gold: 70 },
  ...[20, 50, 85].flatMap((k, i): Scene[] => [
    { name: `hall-${people}-09${'bcd'[i]}-tower-going-up`, people, citizens: 16, built: GRAND.filter((b) => b !== 'tower'), hall: 3, going: ['tower', k], day: 60, shows: 2, labor: 6 },
    { name: `hall-${people}-12${'bcd'[i]}-palace-stage`, people, citizens: 22, built: GRAND, hall: 4, going: ['palace', k], day: 95, shows: 4, labor: 8 }]),
  { name: `hall-${people}-12-palace-going-up`, people, citizens: 22, built: GRAND, hall: 4, going: ['palace', 60], day: 95, shows: 4, labor: 8 },
  { name: `hall-${people}-13-capital`, people, citizens: 24, built: [...GRAND, 'palace'], hall: 4, day: 110, shows: 5, labor: 8, keeps: Object.keys(SKILLS) as SkillId[] },
  { name: `hall-${people}-13b-keepsakes`, people, citizens: 9, built: ALL, day: 60, keeps: Object.keys(SKILLS) as SkillId[] },
  ...[2, 3, 4].map((hall): Scene => ({ name: `hall-${people}-13${'  cde'[hall]}-keepsakes`, people, citizens: 9 + 3 * hall, built: hall > 2 ? GRAND : BIG, hall, day: 60 + 10 * hall, shows: 2, labor: 2 * hall, keeps: Object.keys(SKILLS) as SkillId[] })),
  { name: `hall-${people}-14-top-page`, people, citizens: 17, built: GRAND, hall: 4, day: 90, shows: 3, labor: 6, tap: ['.halltag'] },
  { name: `hall-${people}-15-yard`, people, citizens: 22, built: ['hall', 'farm', 'dwelling', 'lumber'], hall: 4, day: 95, gold: 70, tap: ['footer button:has-text("Builder’s Yard")'] },
  { name: `hall-${people}-17-widest`, people, citizens: 27, built: [...GRAND, 'palace'], hall: 4, day: 110, shows: 7, labor: 7, towns: 3, gold: 9 },
  { name: `hall-${people}-16-tree`, people, citizens: 24, built: [...GRAND, 'palace'], hall: 4, day: 110, shows: 5, labor: 8, tap: ['.magicbtn'] },
);

// The dwelling's second level and the second units (M2y).
for (const people of ['hive', 'bramble'] as const) {
  const [one, two] = people === 'hive' ? ['drone', 'beetle'] as const : ['squirrel', 'badger'] as const, troops = { [one]: 7, [two]: 2 };
  SCENES.push(
    { name: `nest-${people}-01-yard`, people, citizens: 9, built: STAGE, hall: 2, day: 33, gold: 12, tap: ['footer button:has-text("Builder’s Yard")'] },
    { name: `nest-${people}-01b-yard-five`, people, citizens: 6, built: ['hall', 'farm', 'dwelling'], day: 84, gold: 10001, tap: ['footer button:has-text("Builder’s Yard")'] },
    { name: `nest-${people}-02-beams`, people, citizens: 9, built: STAGE, hall: 2, day: 33, gold: 12, tap: ['footer button:has-text("Builder’s Yard")', '[data-b="dwelling"] .go'] },
    { name: `nest-${people}-03-going-up`, people, citizens: 9, built: STAGE, hall: 2, going: ['dwelling', 45], day: 34, gold: 7 },
    { name: `nest-${people}-04-not-yet`, people, citizens: 9, built: STAGE, day: 33, gold: 12, troops: { [one]: 7 }, tap: ['text=🛡️ Troops', '.traintab.second'] },
    { name: `nest-${people}-05-grown`, people, citizens: 11, built: BIG, hall: 2, nest: 2, day: 40, gold: 12, labor: 2, shows: 1 },
    { name: `nest-${people}-06-first-tab`, people, citizens: 11, built: BIG, hall: 2, nest: 2, day: 40, gold: 12, troops, tap: ['text=🛡️ Troops'] },
    { name: `nest-${people}-07-second-tab`, people, citizens: 11, built: BIG, hall: 2, nest: 2, day: 40, gold: 12, troops, tap: ['text=🛡️ Troops', '.traintab.second', '[aria-label="Train one more"]'] },
    { name: `nest-${people}-08-mixed-line`, people, citizens: 11, built: BIG, hall: 2, nest: 2, day: 40, gold: 12, troops, line: { unit: one, n: 2, done: '1/1', next: [{ unit: two, n: 1 }] }, tap: ['text=🛡️ Troops'] },
    { name: `nest-${people}-09-line-and-building`, people, citizens: 11, built: STAGE, hall: 2, nest: 2, going: ['workshop', 30], day: 40, gold: 12, troops, line: { unit: two, n: 2, done: '5/1' }, tap: ['text=🛡️ Troops'] },
    { name: `nest-${people}-10-army`, people, citizens: 11, built: BIG, hall: 2, nest: 2, day: 40, gold: 12, troops, tap: ['text=🗺️ Map', '.armybtn, button:has-text("army")'] },
    { name: `nest-${people}-11-capital`, people, citizens: 24, built: [...GRAND, 'palace'], hall: 4, nest: 2, day: 110, shows: 5, labor: 8, gold: 20 },
    { name: `nest-${people}-12-tip`, people, citizens: 9, built: STAGE, hall: 2, day: 33, gold: 12, tip: 'grand' },
    { name: `nest-${people}-13-tip-troops`, people, citizens: 11, built: BIG, hall: 2, nest: 2, day: 40, gold: 12, tip: 'second', tap: ['text=🛡️ Troops'] },
  );
}

// Raids, walls and towers (M2z).
for (const people of ['hive', 'bramble'] as const) {
  const one = people === 'hive' ? 'drone' : 'squirrel', walled: BuildingId[] = [...STAGE, 'wall'], yard = 'footer button:has-text("Builder’s Yard")';
  SCENES.push(
    { name: `raid-${people}-01-yard`, people, citizens: 9, built: people === 'hive' ? STAGE : walled, day: 34, gold: 12, tap: [yard] },
    { name: `raid-${people}-02-wall-going-up`, people, citizens: 9, built: STAGE, going: ['wall', 55], day: 36, gold: 5 },
    { name: `raid-${people}-03-wall`, people, citizens: 11, built: walled, wall: 1, day: 38, gold: 12, shows: 1, raid: { left: 2, count: 4 } },
    { name: `raid-${people}-04-yard-towers`, people, citizens: 11, built: walled, wall: 1, hall: 2, nest: 2, day: 40, gold: 12, tap: [yard] },
    { name: `raid-${people}-05-stone`, people, citizens: 11, built: walled, wall: 1, hall: 2, day: 40, gold: 12, tap: [yard, '[data-b="wall"] .go'] },
    { name: `raid-${people}-06-towers-going-up`, people, citizens: 11, built: walled, wall: 1, going: ['wall', 50], day: 42, gold: 5, shows: 1 },
    { name: `raid-${people}-07-capital`, people, citizens: 24, built: [...GRAND, 'palace', 'wall'], hall: 4, wall: 2, nest: 2, day: 110, shows: 5, labor: 8, gold: 20, keeps: Object.keys(SKILLS) as SkillId[] },
    { name: `raid-${people}-08-map`, people, citizens: 11, built: walled, wall: 1, day: 38, gold: 12, raid: { left: 2, count: 4 }, troops: { [one]: 5 }, tap: ['text=🗺️ Map'] },
    { name: `raid-${people}-09-coming`, people, citizens: 11, built: walled, wall: 1, day: 38, gold: 12, garrison: { [one]: 3 }, raid: { left: 2, count: 4, away: true }, tap: ['.raidbtn'] },
    { name: `raid-${people}-10-gate`, people, citizens: 11, built: walled, wall: 2, day: 40, gold: 12, garrison: { [one]: 3 }, troops: { [one]: 4 }, raid: { left: 0, count: 6 } },
    { name: `raid-${people}-11-gate-nobody`, people, citizens: 11, built: STAGE, day: 40, gold: 12, raid: { left: 0, count: 4, away: true } },
    { name: `raid-${people}-12-report`, people, citizens: 11, built: walled, wall: 2, day: 40, gold: 12, garrison: { [one]: 3 }, raid: { left: 0, count: 6 }, tap: ['button:has-text("Hear Rusty")'] },
    { name: `raid-${people}-13-call`, people, citizens: 11, built: walled, wall: 2, day: 40, gold: 12, garrison: { [one]: 3 }, troops: { [one]: 4 }, raid: { left: 0, count: 6, scouted: '7.9' }, tap: ['button:has-text("Hear Rusty")'] },
    { name: `raid-${people}-14-fight`, people, citizens: 11, built: walled, wall: 2, day: 40, gold: 12, garrison: { [one]: 3, [people === 'hive' ? 'beetle' : 'badger']: 1 }, troops: { [one]: 4 }, raid: { left: 0, count: 8, scouted: '10.3' }, tap: ['button:has-text("Hear Rusty")', 'button:has-text("Hold the gate")'] },
    { name: `raid-${people}-15-fight-away`, people, citizens: 11, built: walled, wall: 1, day: 40, gold: 12, garrison: { [one]: 6 }, raid: { left: 0, count: 6, scouted: '7.9', away: true }, tap: ['button:has-text("Hear Rusty")', 'button:has-text("Hold the gate")'] },
    { name: `raid-${people}-16-over`, people, citizens: 11, built: walled, wall: 2, day: 40, gold: 12, garrison: { [one]: 5 }, raid: { left: 0, count: 6, scouted: '7.9' }, tap: ['button:has-text("Hear Rusty")', 'button:has-text("Hold the gate")', '.fbtop button:has-text("Auto-battle"):not([disabled])'] },
    { name: `raid-${people}-17-lost`, people, citizens: 13, built: walled, wall: 1, hall: 2, day: 40, gold: 12, garrison: { [one]: 2 }, raid: { left: 0, count: 12, scouted: '15.4', away: true }, tap: ['button:has-text("Hear Rusty")', 'button:has-text("Hold the gate")', '.fbtop button:has-text("Auto-battle"):not([disabled])'] },
    { name: `raid-${people}-18-indoors`, people, citizens: 11, built: walled, wall: 1, day: 40, gold: 2, garrison: { [one]: 2 }, raid: { left: 0, count: 6, scouted: '7.9', away: true }, tap: ['button:has-text("Hear Rusty")', 'button:has-text("Stay indoors")'] },
    { name: `raid-${people}-19-wrecked`, people, citizens: 11, built: walled.filter((b) => b !== 'market' && b !== 'quarry'), wrecked: ['market', 'quarry'], wall: 1, day: 41, gold: 12 },
    { name: `raid-${people}-20-wrecked-yard`, people, citizens: 11, built: walled.filter((b) => b !== 'market'), wrecked: ['market'], wall: 1, hall: 2, day: 41, gold: 12, tap: [yard] },
    { name: `raid-${people}-21-tip`, people, citizens: 9, built: people === 'hive' ? STAGE : walled, day: 34, gold: 12, tip: 'wall' },
    { name: `raid-${people}-22-tip-raid`, people, citizens: 11, built: walled, wall: 1, day: 38, gold: 12, raid: { left: 3, count: 4 }, tip: 'raid' },
    { name: `raid-${people}-24-crowded`, people, citizens: 11, built: walled, wall: 1, day: 38, gold: 12, towns: 2, raid: { left: 2, count: 4 }, event: 'storm', tap: ['text=/Not now/'] },
    { name: `raid-${people}-25-gate-today`, people, citizens: 11, built: walled, wall: 1, day: 40, gold: 12, raid: { left: 0, count: 4 }, garrison: { [one]: 3 }, event: 'storm', tap: ['text=/Not now/', 'text=⏳ Not yet'] },
    { name: `raid-${people}-23-tip-gate`, people, citizens: 11, built: walled, wall: 1, day: 40, gold: 12, garrison: { [one]: 6 }, raid: { left: 0, count: 6, scouted: '7.9' }, tip: 'gate', tap: ['button:has-text("Hear Rusty")', 'button:has-text("Hold the gate")'] },
  );
}

/** A map whose first town has what it needs next to it, so every building can go up. */
function found(ruler: RulerChoice): Realm {
  for (let k = 0; ; k++) {
    const r = foundTown(newRealm(ruler, 1766070000000 + k * 7919), ruler, 'Clover Hollow'), site = siteOf(islandOf(r), r.towns[0]);
    if ((site.forest && site.hills) || k > 300) return r;
  }
}

function save(s: Scene): SaveData {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: s.people, talents: ['sage', 'drillmaster', 'keen-eye'] };
  let r = found(ruler);
  const unit = s.people === 'hive' ? 'drone' as const : 'squirrel' as const, farmers = Math.max(2, Math.ceil(s.citizens / 3));
  const t0 = { ...r.towns[0], citizens: s.citizens, built: s.built, jobs: { ...(s.built.includes('farm') ? { farmer: farmers } : {}), ...(s.labor ? { laborer: s.labor } : {}), ...(s.shows ? { entertainer: s.shows } : {}) }, ...(s.hall ? { hall: s.hall } : {}), ...(s.nest ? { nest: s.nest, elites: 3 } : {}), ...(s.wall ? { wall: s.wall } : {}), ...(s.wrecked ? { wrecked: s.wrecked } : {}), ...(s.garrison ? { garrison: slotsFrom(s.garrison).slots } : {}), recruits: s.built.includes('dwelling') ? 4 : 0,
    training: s.line ?? (s.training ? { unit, n: s.training[0], done: Q.of(4 * s.training[1], 100).toJSON() } : null) };
  const t = { ...t0, dawn: townWork(t0).toJSON() };
  r = { ...r, ...(/^(mood|hall|nest|raid)/.test(s.name) ? { guide: s.tip ? { ...newGuide(), seen: Object.fromEntries(LESSONS.filter((l) => l.id !== s.tip).map((l) => [l.id, [1, 1] as [number, number]])) } : playedBefore() } : {}), ...(s.gold ? { gold: Q.int(s.gold).toJSON() } : {}), ...(s.fest ? { festival: { from: (s.day ?? 2) - 1, until: (s.day ?? 2) + 2 } } : {}), ...(/^(nest|raid)/.test(s.name) ? { wood: 9, stone: 8 } : {}), day: s.day ?? 2, harvest: 'done', event: s.event ? { id: s.event, state: 'waiting' } : null, towns: Array.from({ length: s.towns ?? 1 }, (_, k) => (k ? { ...t, x: t.x + 9, name: 'Fern Gap' } : t)),
    army: s.troops ? slotsFrom(s.troops).slots : r.army, ...(s.name.includes('city') ? { gear: { on: { right: 'starsteel-blade' as const }, since: { right: 1 }, bag: [] } } : {}), claimed: s.name.includes('ledger') ? sitesOf(islandOf(r)).slice(0, 5).map((x) => x.y * COLS + x.x) : [],
    works: s.going ? [{ id: s.going[0], town: 0, start: 1, need: workFor(t0, s.going[0]), done: Q.of(workFor(t0, s.going[0]) * s.going[1], 100).toJSON(), was: '0/1', quick: true, ...(isBig(s.going[0]) ? { parts: s.parts ?? ['foundation'], partDay: 1 } : {}), ...(s.going[0] === 'hall' ? { level: (s.hall ?? 1) + 1 } : s.built.includes(s.going[0]) ? { level: 2 } : {}) }] : [], keepsakes: s.keeps ?? [] };
  if (s.raid) {
    // Raiders a few hexes out, or next to the town once they're here; the ruler is home, or a short walk away.
    const isl = islandOf(r), want = s.raid.left ? 3 * s.raid.left - 1 : 1, ring: Hex[] = [];
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const h = { x: t.x + dx, y: t.y + dy }, on = terrainAt(isl, h); if (on !== 'water' && on !== 'mountain' && !sitesOf(isl).some((x) => x.x === h.x && x.y === h.y)) ring.push(h); }
    const at = (n: number) => ring.filter((h) => distance(h, t) === n).sort((a, b) => Math.abs(a.y - t.y) - Math.abs(b.y - t.y) || b.x - a.x)[0], m = { id: 900, kind: 'raider' as const, unit: s.raid.unit ?? 'goblin' as const, count: s.raid.count, ...at(want), raid: { town: 0, day: r.day + s.raid.left }, ...(s.raid.scouted ? { scouted: { text: s.raid.scouted, day: r.day } } : {}) };
    const explored = new Set<number>();
    for (let dy = -9; dy <= 9; dy++) for (let dx = -11; dx <= 11; dx++) explored.add((t.y + dy) * COLS + t.x + dx);
    r = { ...r, monsters: [m], raids: { n: 1, held: 0, lost: 0, next: r.day + 20 }, explored: packBits(explored), hero: s.raid.away ? at(5) : { x: t.x, y: t.y }, food: Q.int(30).toJSON(), magic: { ...r.magic!, known: ['thornskin', 'lightning'], mana: 20 } } as Realm;
  }
  if (s.map) {
    // A made-up stretch of map: towns of all five ranks, a claimed spot of each kind, each lair (one cleared) and two bands.
    const isl = islandOf(r), c = t, land: Hex[] = [];
    for (let dy = -5; dy <= 5; dy++) for (let dx = -7; dx <= 7; dx++) {
      const h = { x: c.x + dx, y: c.y + dy }, on = terrainAt(isl, h);
      if (on !== 'water' && on !== 'mountain' && !sitesOf(isl).some((x) => x.x === h.x && x.y === h.y)) land.push(h);
    }
    const far = (h: Hex, taken: Hex[], gap: number) => taken.every((q) => distance(h, q) >= gap);
    const taken: Hex[] = [c], put = (gap: number) => { const h = land.filter((x) => far(x, taken, gap)).sort((a, b) => distance(a, c) - distance(b, c))[0]; if (h) taken.push(h); return h; };
    const towns = [4, 6, 10, 15, 20].map((citizens, k) => ({ ...t, ...put(3)!, citizens, name: ['Fern Gap', 'Bee Hill', 'Moss End', 'Oak Row', 'Gold Bay'][k] })).filter((x) => x.x);
    const units = ['golem', 'newt', 'mushroom', 'goblin', 'golem', 'wolf', 'fairy'] as const;
    const monsters = units.map((unit, k) => ({ id: k + 1, unit, kind: k < 5 ? 'lair' as const : 'wanderer' as const, count: 4 + k, done: k === 4, ...put(2)! })).filter((m) => m.x);
    const explored = new Set<number>();
    for (let dy = -12; dy <= 12; dy++) for (let dx = -14; dx <= 14; dx++) if (Math.abs(dx) + Math.abs(dy) < 20) explored.add((c.y + dy) * COLS + c.x + dx);
    const near = sitesOf(isl).filter((x) => distance(x, c) < 9).map((x) => x.y * COLS + x.x);
    r = { ...r, towns: [t, ...towns], monsters, explored: packBits(explored), claimed: near.slice(0, 1) } as Realm;
  }
  return { v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r };
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const s of SCENES.filter((x) => x.name.includes(process.argv[3] ?? ''))) {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(s.name, 'PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode(save(s)));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back', { timeout: 4000 }).catch(() => { throw new Error(`${s.name}: the game turned the save away: ${realmProblem(save(s).realm!)}`); });
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForSelector('.screen.play');
  if (!s.event && !(await page.$('.play.town, .raidscreen'))) await page.click('text=/Visit|Town/');
  if (!s.event) await page.waitForSelector('.play.town, .raidscreen');
  if (s.map) { await page.click('text=🗺️ Map'); await page.waitForSelector('.play.island .thing'); }
  for (const x of await page.$$('.notestack .close')) await x.click().catch(() => undefined);
  for (const q of s.tap ?? []) { await page.locator(q).first().click({ timeout: s.raid ? 25000 : 4000 }).catch((e: Error) => console.log(s.name, q, e.message.split('\n')[0])); await page.waitForTimeout(250); }
  await page.waitForTimeout(700);
  if (/fight/.test(s.name)) for (let k = 1; k <= 8; k++) { await page.screenshot({ path: join(OUT, `${s.name}-${k}.png`) }); await page.waitForTimeout(450); }
  if (/over|lost/.test(s.name)) await page.waitForSelector('.news.big', { timeout: 30000 }).catch(() => console.log(s.name, 'no ending'));
  if (/tip-gate/.test(s.name)) await page.waitForSelector('.guidetip, .coach', { timeout: 9000 }).catch(() => undefined);
  await page.screenshot({ path: join(OUT, `${s.name}.png`) });
  if (s.name.endsWith('-folk')) await folk(s.name);
  await page.context().close();
}

// A battle, moment by moment: open one from the map scene's lair by the game's own test hook.
if (!process.argv[3] || 'battle'.includes(process.argv[3])) await battles();
if (!process.argv[3] || 'battle-tricks'.includes(process.argv[3])) await tricks();
if (!process.argv[3] || 'battle-new'.includes(process.argv[3])) await newTricks();
await browser.close();

/** The townsfolk up close on a big sharp screen, moving, a few moments apart (M2y1). */
async function folk(name: string): Promise<void> {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 }, deviceScaleFactor: 3 })).newPage();
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode(save(SCENES.find((x) => x.name === name)!)));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back');
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForSelector('.screen.play');
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.waitForSelector('.play.town');
  for (let k = 1; k <= 4; k++) { await page.waitForTimeout(650); await page.screenshot({ path: join(OUT, `${name}-close-${k}.png`), clip: { x: 380, y: 355, width: 270, height: 155 } }); }
  await page.context().close();
}

/** The second units' tricks (M2y): skip turns until a Rhino Beetle has two in a row, then watch the hit; and a Badger Warrior hitting back again and again. */
async function tricks(): Promise<void> {
  for (const [name, unit, army] of [['beetle', 'newt', { beetle: 3, drone: 4 }], ['badger', 'newt', { badger: 3 }]] as const) {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 } })).newPage();
    page.on('pageerror', (e: Error) => console.log(name, 'PAGE ERROR', e.message));
    await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
    await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
    await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none' }; });
    await page.goto('https://verde.test/');
    await page.evaluate(({ start, monster }: { start: object; monster: object }) => (window as unknown as { __VERDE_TEST: { battle(o: object, m: object): void } }).__VERDE_TEST.battle(start, monster), { start: { army: slotsFrom({ ...army }).slots, luck: { good: 0, bad: 0 } }, monster: { id: 1, kind: 'lair', unit, count: 12, x: 0, y: 0 } });
    await page.waitForSelector('.fightbox');
    let shots = 0;
    const snap = async (tag: string) => page.screenshot({ path: join(OUT, `battle-trick-${name}-${tag}.png`) });
    for (let k = 0; k < 40 && !(await page.$('.fover')); k++) {
      await page.waitForFunction(() => !document.querySelector('.fightbox.busy'), null, { timeout: 90000 });
      const two = await page.$('.ftbtn.two:not([disabled])');
      if (two) { await snap('1-choice'); await two.click(); for (let j = 1; j <= 26; j++) { await page.waitForTimeout(300); await snap(`2-${String(j).padStart(2, '0')}`); } break; }
      await page.click('.fbtop button:has-text("Skip")').catch(() => undefined);
      if (name === 'badger') { for (let j = 0; j < 22; j++) { await page.waitForTimeout(400); if (await page.$('.fmath.army')) await snap(`back-${String(++shots).padStart(2, '0')}`); } if (shots > 12) break; }
    }
    await page.context().close();
  }
}

/** The third and fourth units and the monsters from farther out (M3r), one attack each: the dash out and back, the charge, sparks, leaves and arrows, a hydra's bite and a wyrm's fire. */
async function newTricks(): Promise<void> {
  const sets: [string, Record<string, number>, string, number, boolean][] = [['hornet', { hornet: 2 }, 'iron', 2, true], ['marauder', { marauder: 2 }, 'iron', 2, true], ['conjurer', { conjurer: 2 }, 'wyrm', 1, true], ['incantor', { incantor: 2 }, 'hydra', 1, true],
    ['bandit', { drone: 3 }, 'bandit', 6, false], ['hydra', { drone: 5, beetle: 3 }, 'hydra', 1, false], ['wyrm', { beetle: 4, drone: 5 }, 'wyrm', 1, false]];
  for (const [name, army, unit, count, mine] of sets) {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 } })).newPage();
    page.on('pageerror', (e: Error) => console.log(name, 'PAGE ERROR', e.message));
    await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
    await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
    await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none' }; });
    await page.goto('https://verde.test/');
    await page.evaluate(({ start, monster }: { start: object; monster: object }) => (window as unknown as { __VERDE_TEST: { battle(o: object, m: object): void } }).__VERDE_TEST.battle(start, monster), { start: { army: slotsFrom({ ...army }).slots, luck: { good: 0, bad: 0 } }, monster: { id: 1, kind: 'lair', unit, count, x: 0, y: 0 } });
    await page.waitForSelector('.fightbox');
    const ready = () => page.waitForFunction(() => !document.querySelector('.fightbox.busy') || document.querySelector('.fover'), null, { timeout: 90000 });
    await ready();
    if (mine) {
      for (let k = 0; k < 6 && !(await page.$('.ftbtn:not([disabled])')); k++) { await page.click('.fbtop button:has-text("Skip")').catch(() => undefined); await page.waitForTimeout(200); await ready(); }
      await page.click('.ftbtn:not([disabled])');
    } else await page.click('.fbtop button:has-text("Skip")');
    for (let j = 1; j <= 30; j++) { await page.waitForTimeout(110); await page.screenshot({ path: join(OUT, `battle-new-${name}-${String(j).padStart(2, '0')}.png`) }); if (!mine && j === 1) await page.click('.fbtop button:has-text("Skip")', { timeout: 200 }).catch(() => undefined); }
    await page.context().close();
  }
}

/** The big battle math, caught as each hit's story fills in: an army of three kinds against a lair. */
async function battles(): Promise<void> {
  for (const [name, unit, army] of [['drones-golems', 'golem', { drone: 6, wolf: 4 }], ['squirrels-mushrooms', 'mushroom', { squirrel: 7 }]] as const) {
    const s = SCENES.find((x) => x.name === 'hive-map')!, d = save(s), r = d.realm!, h = r.hero!;
    const spot = r.monsters.find((m) => m.kind === 'lair' && !m.done)!;
    r.monsters = [{ ...spot, unit, count: 5 }];
    r.army = slotsFrom({ ...army }).slots;
    void h;
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 } })).newPage();
    page.on('pageerror', (e: Error) => console.log(name, 'PAGE ERROR', e.message));
    await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
    await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
    await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none' }; });
    await page.goto('https://verde.test/');
    await page.evaluate(({ start, monster }: { start: object; monster: object }) => (window as unknown as { __VERDE_TEST: { battle(o: object, m: object): void } }).__VERDE_TEST.battle(start, monster), { start: { army: r.army, luck: { good: name.startsWith('sq') ? 12 : 0, bad: 0 }, rally: name.startsWith('sq'), skill: { attack: 1, defense: 1 } }, monster: r.monsters[0] });
    await page.waitForSelector('.fightbox');
    await page.waitForTimeout(400);
    const btn = await page.$('.ftbtn:not([disabled])');
    if (btn) await btn.click(); else await page.click('.fhex.reach');
    for (let k = 1; k <= 14; k++) { await page.waitForTimeout(330); await page.screenshot({ path: join(OUT, `battle-${name}-${String(k).padStart(2, '0')}.png`) }); }
    await page.context().close();
  }
}
