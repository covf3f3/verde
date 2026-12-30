/**
 * Verde · see the war's screens (M3e): letters, a neighbor at war, making peace, an army at the gate, a siege from the map
 * to the town that's won, and a captured town. Then battles: a rival ruler casting, an Elder Treant's roots, and ending
 * spells. The realms go in as save codes and the screens are reached by tapping, as a student would. It prints anything
 * that scrolls or runs off the stage.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_war.ts <folder> [part of a name, to take only those]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Q } from '../../src/math/rational';
import type { PeopleId, RulerChoice } from '../../src/game/data';
import { TRAINS, slotsFrom, emptySlots } from '../../src/game/army';
import { foundTown, islandOf, newRealm, type Realm, type Town } from '../../src/game/realm';
import { distance, idx, packBits, pathTo, seen, unpackBits, type Hex } from '../../src/game/island';
import { playedBefore } from '../../src/game/guide';
import { toCode, type SaveData } from '../../src/game/save';
import { RIVALS, change, type Rival } from '../../src/game/rivals';
import { growRivals } from '../../src/game/growing';
import { march, takeTown } from '../../src/game/war';
import { HEDGE_THORNS, SHOOTERS } from '../../src/game/halls';
import { SPELLS, type SpellId } from '../../src/game/spells';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2], ONLY = process.argv[3] ?? '';
const LATE = process.env.LATE === '1'; // LATE=1: every one of the neighbor's towns has all four kinds of soldier, for the longest lists and sums (M3s)
const FILM = process.env.FILM === '1'; // FILM=1: with motion, and a picture every half second of a cutscene or a breaking spell
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });

type Tap = string | { town: number };
interface Scene { name: string; people: PeopleId; day: number; rival?: Partial<Rival>; near?: number; army?: Record<string, number>; garrison?: Record<string, number>; home?: boolean; go?: 'march' | 'gate' | 'taken' | 'empty' | 'lost'; tap?: Tap[]; answer?: 'right' | 'missed'; then?: Tap[]; fight?: 'auto' | 'watch'; today?: string; tweak?: (r: Realm) => Realm }
const both: PeopleId[] = ['hive', 'bramble'], met = { met: 46, how: 'letter' as const };
const SCENES: Scene[] = both.flatMap((people): Scene[] => [
  { name: `${people}-01-letter`, people, day: 60, rival: { ...met, note: 'warning', warning: { day: 60, go: 67, town: 1 } }, then: ['.nbmeet .go'] },
  { name: `${people}-02-calm`, people, day: 60, rival: { ...met, note: 'calm' } },
  { name: `${people}-03-offer`, people, day: 80, rival: { ...met, note: 'offer', war: 70, offer: 87, lost: 1 }, then: ['.nbmeet .go'] },
  { name: `${people}-04-gone`, people, day: 80, rival: { ...met, note: 'gone', towns: [] }, then: ['.nbmeet .go'] },
  { name: `${people}-05-at-war`, people, day: 80, rival: { ...met, war: 70, trust: 1 }, tap: ['map', '.nbtalk'] },
  { name: `${people}-06-hurt`, people, day: 90, rival: { ...met, grudge: 9, broken: 1, truce: 110 }, tap: ['map', '.nbtalk', '.nbgift[data-gift="stone"]'], answer: 'right' },
  { name: `${people}-07-peace`, people, day: 80, rival: { ...met, war: 70 }, tap: ['map', '.nbtalk', '.nbsign'], answer: 'right' },
  { name: `${people}-07-peace-missed`, people, day: 80, today: '2026-12-28', rival: { ...met, war: 70 }, tap: ['map', '.nbtalk', '.nbsign'], answer: 'missed' },
  { name: `${people}-08-on-the-way`, people, day: 64, go: 'march', rival: met, garrison: people === 'hive' ? { drone: 6 } : { squirrel: 6 }, tap: ['.raidbtn'] },
  { name: `${people}-09-gate-away`, people, day: 64, go: 'gate', rival: met, garrison: people === 'hive' ? { drone: 6 } : { squirrel: 6 }, then: ['.go.big'], answer: 'right', fight: 'watch' },
  { name: `${people}-10-gate-home`, people, day: 64, go: 'gate', rival: met, home: true, army: people === 'hive' ? { drone: 9, beetle: 2 } : { squirrel: 9, badger: 2 }, then: ['.go.big'], answer: 'right', fight: 'auto' },
  { name: `${people}-11-gate-empty`, people, day: 64, go: 'gate', rival: met, then: ['.go.big'] },
  { name: `${people}-12-panel`, people, day: 60, near: 2, rival: met, army: people === 'hive' ? { drone: 9, beetle: 3 } : { squirrel: 9, badger: 3 }, tap: ['map', { town: 1 }] },
  { name: `${people}-13-siege`, people, day: 60, near: 2, rival: met, army: people === 'hive' ? { drone: 12, beetle: 3 } : { squirrel: 12, badger: 3 }, tap: ['map', { town: 1 }, '.attackbtn'], answer: 'right', fight: 'auto' },
  { name: `${people}-14-siege-home`, people, day: 100, near: 0, rival: { ...met, trust: 7, peace: { from: 95, until: 123 }, treaties: 2 }, army: people === 'hive' ? { drone: 9, beetle: 3 } : { squirrel: 9, badger: 3 }, tap: ['map', { town: 0 }, '.attackbtn'], answer: 'missed', fight: 'watch' },
  { name: `${people}-15-nobody`, people, day: 60, near: 2, go: 'empty', rival: met, army: people === 'hive' ? { drone: 3 } : { squirrel: 3 }, tap: ['map', { town: 1 }, '.attackbtn'], fight: 'watch' },
  { name: `${people}-16-taken-town`, people, day: 70, go: 'taken', rival: met, then: ['.townnext'] },
  { name: `${people}-17-lost-town`, people, day: 90, go: 'lost', near: 0, rival: { ...met, war: 80 }, army: people === 'hive' ? { drone: 9 } : { squirrel: 9 }, tap: ['map', { town: -1 }] },
  // Magic across the realms (M3f): their spells, breaking one, and the Olive Branch
  { name: `${people}-21-sky`, people, day: 62, rival: { ...met, sky: { since: 62 }, showing: 'sky' }, then: ['.cutbtns .go'] },
  { name: `${people}-22-hex`, people, day: 70, rival: { ...met, war: 64, showing: 'hex' }, tweak: (r) => hexed(r), then: ['.nbmeet .go'] },
  { name: `${people}-23-hexed-town`, people, day: 70, rival: { ...met, war: 64 }, tweak: (r) => hexed(r), tap: ['.pickbtn[aria-label^="Next town"]'], then: ['.workdone'] },
  { name: `${people}-24-book`, people, day: 62, rival: { ...met, sky: { since: 62 } }, tap: ['.magicbtn', 'button:has-text("spellbook")', '.booktabs [data-kind="across"]'], then: ['.lockbtn'], answer: 'right' },
  { name: `${people}-25-missed`, people, day: 62, rival: { ...met, sky: { since: 62 } }, tap: ['map', '.nbtalk', '.lockbtn'], answer: 'missed' },
  { name: `${people}-26-charm`, people, day: 70, near: 2, rival: { ...met, trust: 2 }, army: people === 'hive' ? { drone: 12, beetle: 3 } : { squirrel: 12, badger: 3 }, tweak: (r) => charmed(r), tap: ['map', { town: 1 }], then: ['.lockbtn'], answer: 'right' },
  { name: `${people}-27-charm-siege`, people, day: 70, near: 2, rival: { ...met, war: 66 }, army: people === 'hive' ? { drone: 12, beetle: 3 } : { squirrel: 12, badger: 3 }, tweak: (r) => charmed(r), tap: ['map', { town: 1 }, '.attackbtn'], answer: 'right', fight: 'watch' },
  { name: `${people}-28-visit`, people, day: 70, rival: { ...met, war: 66, sky: { since: 62 } }, tweak: (r) => charmed(hexed(r)), tap: ['map', '.nbtalk'] },
  { name: `${people}-29-branch`, people, day: 62, rival: { ...met, trust: 1 }, tap: ['.magicbtn', 'button:has-text("spellbook")', '.booktabs [data-kind="across"]'], then: ['.spellcard:has-text("Olive") .castbtn'], answer: 'right' },
  // The student's own hexes (M3g): the spellbook, choosing a town in each state of the peace, the neighbor who felt it, and a siege of a hexed town
  { name: `${people}-31-hexbook`, people, day: 70, rival: { ...met, trust: 4 }, tweak: (r) => knows(r), tap: ['.magicbtn', 'button:has-text("spellbook")', '.booktabs [data-kind="hex"]'], then: ['.hexbtn', '.hexcast'], answer: 'right' },
  { name: `${people}-32-hex-treaty`, people, day: 90, near: 2, rival: { ...met, trust: 7, treaties: 2, peace: { from: 80, until: 108 } }, tweak: (r) => knows(r), tap: ['map', { town: 1 }], then: ['.hexbtn', '.hextabs button:nth-child(5)', '.hextabs button:nth-child(3)', '.hexcast'], answer: 'right' },
  { name: `${people}-33-hex-war`, people, day: 100, near: 2, rival: { ...met, war: 88 }, tweak: (r) => hexing(r), tap: ['map', { town: 1 }], then: ['.hexbtn', '.hextown:nth-child(1)', '.hextabs button:nth-child(4)', '.hexside .cardbtns .quiet', '.hexside .cardbtns .quiet'] },
  { name: `${people}-34-hex-siege`, people, day: 100, near: 2, rival: { ...met, war: 88 }, army: people === 'hive' ? { drone: 12, beetle: 3 } : { squirrel: 12, badger: 3 }, tweak: (r) => hexing(r), tap: ['map', { town: 1 }, '.attackbtn'], answer: 'right', fight: 'watch' },
  { name: `${people}-35-charging`, people, day: 90, rival: { ...met, war: 80 }, tweak: (r) => charging(r), tap: ['.magicbtn'], then: ['button:has-text("spellbook")'] },
  { name: `${people}-36-peace`, people, day: 100, rival: { ...met, war: 88 }, tweak: (r) => hexing(r), tap: ['map', '.nbtalk', '.nbsign'], answer: 'right' },
]);

/** The student knows the town enchantments and all five hexes, and Wallflowers. */
const knows = (r: Realm): Realm => ({ ...r, magic: { ...r.magic!, known: SPELLS.filter((x) => x.kind === 'town' || x.kind === 'hex' || x.kind === 'combat').map((x) => x.id) } });
/** Some of them at work: three on one town and one on another. */
const hexing = (r: Realm): Realm => change(knows(r), r.rivals![0].id, { towns: r.rivals![0].towns.map((t, i) => (i === 1 ? { ...t, hexes: ['stubborn-weeds', 'crumblestone', 'magpie-moon'] as SpellId[] } : i === 0 ? { ...t, hexes: ['droopy-petals'] as SpellId[] } : t)) });
const charging = (r0: Realm): Realm => { const r = hexing(r0), t = r.rivals![0].towns[0]; return { ...r, magic: { ...r.magic!, mana: 9, charging: { spell: 'butterfingers', town: 0, on: { x: t.x, y: t.y }, need: 12, done: 4, was: 0, quick: true } } }; };

const hexed = (r: Realm): Realm => ({ ...r, towns: r.towns.map((t, i) => (i === 1 ? { ...t, hex: { by: r.rivals![0].id, since: r.day } } : t)) });
const charmed = (r: Realm): Realm => change(r, r.rivals![0].id, { towns: r.rivals![0].towns.map((t, i) => (i === 1 ? { ...t, charm: { since: r.day } } : t)) });

function save(s: Scene): SaveData {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: s.people, talents: ['sage', 'drillmaster', 'keen-eye'] };
  let r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
  for (let d = 2; d <= s.day; d++) r = growRivals({ ...r, day: d }).realm;
  const v0 = { ...r.rivals![0], ...s.rival } as Rival, id = v0.id, isl = islandOf(r), a = r.towns[0], first = s.people === 'hive' ? 'drone' : 'squirrel';
  if (LATE) v0.towns = v0.towns.map((t, i) => { const [, b, c, d] = TRAINS[RIVALS[id].people]; return { ...t, start: 14, since: s.day, guard: 14, elites: { [b]: 4, [c]: 3, [d]: 2 - (i % 2) } }; });
  const town = (t: Partial<Town>): Town => ({ ...a, citizens: 11, hall: 2, built: ['hall', 'farm', 'dwelling', 'wall'], jobs: { farmer: 5 }, wall: 1, recruits: 4, ...t });
  r = { ...r, day: s.day, harvest: 'done', event: null, rivals: [v0], towns: [town({ garrison: slotsFrom({ [first]: 3 }).slots }), town({ name: 'Fernhollow', x: a.x + 10, y: a.y, citizens: 7, hall: 1, jobs: { farmer: 3 }, founded: 30, garrison: slotsFrom(s.garrison ?? {}).slots })],
    raids: { n: 1, held: 1, lost: 0, next: s.day + 9 }, gold: Q.dec('12.35').toJSON(), food: Q.int(40).toJSON(), wood: 9, stone: 7, army: slotsFrom(s.army ?? {}).slots, movesLeft: 8,
    magic: { ...r.magic!, known: ['thornskin', 'rally', 'lightning', 'befuddle', 'roots', 'unravel', 'clean-sweep', ...(s.tweak || s.rival?.sky || s.name.includes('-29') ? ['spellbreaker', 'olive-branch'] as const : [])], mana: 30 } };
  if (s.tweak) r = s.tweak(r);
  if (r.rivals![0].sky && s.people === 'hive') r = { ...r, movesLeft: 6 };
  if (s.go === 'march' || s.go === 'gate') { r = march(r, id, 1).realm; const m = r.monsters.find((x) => x.raid)!; r = { ...r, day: s.go === 'gate' ? m.raid!.day : r.day + 1 }; }
  if (s.go === 'empty') r = change(r, id, { towns: v0.towns.map((t) => ({ ...t, guard: 0, elites: undefined })) });
  if (s.go === 'taken') r = takeTown(r, ruler, id, 0).realm;
  if (s.go === 'lost') { const held = { ...r.towns[1], people: s.people, garrison: emptySlots() }; r = change({ ...r, towns: [r.towns[0]] }, id, { towns: [...v0.towns, { name: held.name, x: held.x, y: held.y, start: 7, since: 82, guard: 6, held }], won: 1 }); }
  const towns = r.rivals![0].towns, home = towns[(s.tap?.find((x) => typeof x === 'object') as { town: number } | undefined)?.town ?? 0] ?? towns.at(-1);
  let hero: Hex = s.home ? r.towns[1] : s.go === 'taken' ? r.towns.at(-1)! : r.towns[0];
  if (s.near !== undefined && home) { const goal = s.tap?.some((x) => typeof x === 'object' && x.town < 0) ? towns.at(-1)! : home; const path = pathTo(isl, r.towns[0], goal, 400, (h) => towns.some((t) => t.x === h.x && t.y === h.y && !(t.x === goal.x && t.y === goal.y))); hero = path[path.length - 2 - s.near] ?? hero; }
  const fog = unpackBits(r.explored);
  for (const i of seen([hero, ...r.towns, ...towns], 4)) fog.add(i);
  const st = { rung: 3, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  r = { ...r, hero, explored: packBits(fog), monsters: r.monsters.filter((m) => m.raid || distance(m, hero) > 2), guide: playedBefore(), teacher: { ...r.teacher, noPins: true },
    skills: Object.fromEntries(['share', 'mulw', 'addsub', 'fmul', 'farea', 'cmp', 'round', 'read'].map((k) => [k, st])) } as Realm;
  return { v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r };
}

interface Shown { answer: { display: string; value?: string }; choices?: { label: string; correct: boolean }[]; traps: { value: string }[] }
type Hook = { __VERDE_TEST: { problem: Shown; lookAt(i: number): void; fight: { over: unknown }; battle(...o: unknown[]): void } };
const browser = await chromium.launch();
for (const s of SCENES.filter((x) => x.name.includes(ONLY))) {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 }, reducedMotion: FILM ? 'no-preference' : 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(s.name, 'PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript((today: string) => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', today, checks: 'none' }; }, s.today ?? '2027-02-20');
  await page.goto('https://verde.test/');
  const data = save(s);
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode(data));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back', { timeout: 4000 });
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForSelector('.screen.play, .screen.nbmeet');
  for (const x of await page.$$('.notestack .close')) await x.click().catch(() => undefined);
  let n = 0;
  const shot = () => page.screenshot({ path: join(OUT, `${s.name}-${String.fromCharCode(97 + n++)}.png`) });
  const check = async () => {
    const bad = await page.evaluate(() => {
      const out: string[] = [], stage = document.querySelector('.screen')!.getBoundingClientRect();
      for (const e of Array.from(document.querySelectorAll<HTMLElement>('.screen button:not(.hud *):not(.nbgift):not(.tcitizen), .screen p, .screen h2:not(.ribbon), .screen .bubble, .screen section, .screen .ask, .fpanel > *'))) {
        const b = e.getBoundingClientRect();
        if (!b.width || getComputedStyle(e).visibility === 'hidden' || e.closest('.bmlist, .fspelllist')) continue;
        if (b.right > stage.right + 1 || b.bottom > stage.bottom + 1 || b.left < stage.left - 1 || b.top < stage.top - 1) out.push(`off the stage: ${(e.textContent ?? '').slice(0, 50)}`);
      }
      const bar = document.querySelector('footer.bar')?.getBoundingClientRect().top ?? 9999, low = Math.max(0, ...Array.from(document.querySelectorAll('.nbbox, .nbside > *')).map((e) => e.getBoundingClientRect().bottom));
      if (low > bar + 1) out.push(`${Math.round(low - bar)} pixels under the bottom bar`);
      for (const q of ['.card .main', '.screen.play', '.callextras', '.raidlines', '.fpanel', '.battle > .news']) { const m = document.querySelector(q); if (m && m.scrollHeight > m.clientHeight + 2) out.push(`${q} scrolls: ${m.scrollHeight} in ${m.clientHeight}`); }
      return out;
    });
    for (const x of new Set(bad)) console.log(`${s.name}-${String.fromCharCode(96 + n)}: ${x}`);
  };
  const look = async () => { if (FILM && await page.$('.cutscene, .rvcard')) for (let k = 0; k < 10; k++) { await page.waitForTimeout(450); await shot(); } await page.waitForTimeout(300); await shot(); await check(); };
  const tap = async (q: Tap) => {
    if (q === 'map') { const b = await page.$('.gomap, button:has-text("🗺️ Map")'); if (b) await b.click(); }
    else if (typeof q === 'object') { const ts = data.realm!.rivals![0].towns, t = q.town < 0 ? ts.at(-1)! : ts[q.town]; await page.evaluate((i: number) => (window as unknown as Hook).__VERDE_TEST.lookAt(i), idx(t)); await page.waitForTimeout(200); await page.click(`.townmark[data-i="${idx(t)}"]`, { force: true }).catch((e: Error) => console.log(s.name, 'town', e.message.split('\n')[0])); }
    else await page.click(q, { timeout: 3000 }).catch((e: Error) => console.log(s.name, q, e.message.split('\n')[0]));
    await page.waitForTimeout(200);
  };
  for (const q of s.tap ?? []) await tap(q);
  await look();
  for (const q of s.then ?? []) { await tap(q); await look(); }
  if (s.answer) {
    const ex = await page.$('button:has-text("Now try yours")'); if (ex) { await ex.click(); await page.waitForTimeout(450); }
    const pin = await page.$('.pinboard, .pinline'); void pin;
    const typed = async (text: string) => {
      const p = await page.evaluate(() => (window as unknown as Hook).__VERDE_TEST.problem) as Shown;
      if (p.choices?.length && await page.$('.choices button')) { const right = p.choices.find((c) => c.correct)!.label, want = text === 'wrong' ? p.choices.find((c) => !c.correct)!.label : right; const all = await page.$$('.choices button:not([disabled])'); for (const b of all) { const plain = (x: string) => x.replace(/[^\w.,<>=−-]/g, ''), t = plain(await b.innerText()); if (text === 'wrong' ? t !== plain(right) : t === plain(want)) /* a stacked 1/2 reads as two lines */ { await b.click(); break; } } await page.waitForTimeout(300); return; }
      const say = text === 'wrong' ? Q.fromJSON(p.traps[0].value).toMixed() : p.answer.display.replace(/,/g, ''), box = await page.$('.twin .fentry, .main > .answerrow .fentry'), m = /^(?:(\d+) ?)?(?:(\d+)\/(\d+))?$/.exec(say);
      if (box && m) { const [w, x, d2] = await box.$$('input'); await w.fill(m[1] ?? ''); await x.fill(m[2] ?? ''); await d2.fill(m[3] ?? ''); await w.focus(); } else await page.fill('input.answer', say.includes('/') ? say : say);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
    };
    if (s.answer === 'missed') { await typed('wrong'); await typed('wrong'); await page.waitForTimeout(450); await page.click('text=Skip it').catch(() => undefined); await page.waitForTimeout(300); } else await typed('right');
    await look();
    await page.waitForTimeout(400);
    await page.click('.cardbtns .go'); await look();
  }
  if (s.fight) {
    await page.click('.cardbtns button:has-text("ttack"), .cardbtns button:has-text("Hold the gate")').catch((e: Error) => console.log(s.name, 'no fight', e.message.split('\n')[0]));
    await look();
    if (await page.$('.fightbox')) {
      if (s.fight === 'auto') { await page.waitForSelector('button:has-text("Auto-battle"):not([disabled])', { timeout: 60000 }); await page.click('button:has-text("Auto-battle")'); }
      else { for (let k = 0; k < 60 && !await page.evaluate(() => !!(window as unknown as Hook).__VERDE_TEST.fight.over); k++) { await page.waitForSelector('button:has-text("Skip"):not([disabled]), .battle .go', { timeout: 90000 }); if (k === 2) await look(); const b = await page.$('button:has-text("Skip"):not([disabled])'); if (!b) break; await b.click({ timeout: 2000 }).catch(() => undefined); await page.click('.fbfield', { position: { x: 5, y: 5 }, timeout: 500 }).catch(() => undefined); if (k > 4) { const a = await page.$('button:has-text("Auto-battle"):not([disabled])'); if (a) { await a.click().catch(() => undefined); break; } } } }
      await page.waitForSelector('.battle .go', { timeout: 90000 }); await look();
    }
    await page.click('.battle .go'); await look();
  }
  await page.context().close();
}

/* ---------------------------------------------------------------- battles, a moment at a time */
if ('battle'.includes(ONLY) || ONLY.startsWith('battle')) {
  const KNOWN = ['thornskin', 'rally', 'lightning', 'befuddle', 'roots', 'unravel', 'clean-sweep'];
  for (const [who, foe, people, army] of [['otto', 'squirrel', 'bramble', { drone: 6, beetle: 2, treant: 1 }], ['bea', 'drone', 'hive', { squirrel: 6, badger: 2, treant: 1 }]] as const) {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 } })).newPage();
    page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
    await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
    await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
    await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none' }; });
    await page.goto('https://verde.test/');
    const d = RIVALS[who], shot = (n: string) => page.screenshot({ path: join(OUT, `battle-${who}-${n}.png`) });
    await page.evaluate((o: unknown[]) => (window as unknown as Hook).__VERDE_TEST.battle(...o), [
      { army: slotsFrom(army).slots, luck: { good: 0, bad: 0 }, magic: { known: KNOWN, casting: 30, mana: 40 }, gate: { side: 'foe', wall: true, thorns: people === 'bramble' ? HEDGE_THORNS : null, towers: SHOOTERS, ruler: true }, rival: { name: d.name, icon: d.icon, magic: { known: d.ways.learns.map((x) => x.spell), casting: 30, mana: 40 } }, portrait: d.portrait },
      { id: 9, kind: 'guard', unit: foe, count: 14, x: 5, y: 5 }, 'meadow', undefined, { town: d.towns[0], people }]);
    await page.waitForSelector('.fightbox');
    await page.waitForTimeout(250); await shot('01-start');
    await page.waitForTimeout(1100); await shot('02-towers');
    for (let k = 0, got = 0; k < 90 && got < 3; k++) { // a rival's cast, as it happens
      if (await page.$('.fcastcard.foe')) { await page.waitForTimeout(350); await shot(`03-cast-${++got}`); await page.waitForTimeout(1800); continue; }
      const root = await page.$('.frootbtn');
      if (root) { await shot('04-treant'); await root.click(); await page.waitForTimeout(150); await shot('05-pick'); await page.click('.ftargets .ftbtn'); await page.waitForTimeout(600); await shot('06-roots'); await page.waitForTimeout(2200); await shot('07-rooted'); }
      const b = await page.$('button:has-text("Skip"):not([disabled])');
      if (b) await b.click().catch(() => undefined);
      await page.waitForTimeout(150);
    }
    for (let k = 0; k < 200; k++) { const c = await page.$('.fcast:not([disabled])'); if (c) { await c.click(); await page.waitForTimeout(150); if (await page.$('[data-spell="unravel"]:not([disabled])')) break; await page.click('.fback', { timeout: 1000 }).catch(() => undefined); await page.click('button:has-text("Skip")', { timeout: 1000 }).catch(() => undefined); } await page.waitForTimeout(150); }
    await shot('08-list');
    if (await page.$('[data-spell="unravel"]:not([disabled])')) { await page.click('[data-spell="unravel"]'); await page.waitForTimeout(250); await shot('09-unravel'); const b = await page.$('.ftargets .ftbtn'); if (b) { await b.click(); await page.waitForTimeout(500); await shot('10-ended'); } }
    for (let k = 0; k < 200; k++) { const c = await page.$('.fcast:not([disabled])'); if (c) { await c.click(); await page.waitForTimeout(150); const w = await page.$('[data-spell="clean-sweep"]:not([disabled])'); if (w) { await w.click(); await page.waitForTimeout(500); await shot('11-sweep'); break; } await page.click('.fback', { timeout: 1000 }).catch(() => undefined); await page.click('button:has-text("Skip")', { timeout: 1000 }).catch(() => undefined); } await page.waitForTimeout(150); }
    await page.context().close();
  }
}
/* ---------------------------------------------------------------- Wallflowers (M3g), filmed against both peoples' walls */
if ('wallflowers'.includes(ONLY) || ONLY.startsWith('wallflowers')) {
  for (const [who, foe, people, army] of [['otto', 'squirrel', 'bramble', { drone: 6, beetle: 2 }], ['bea', 'drone', 'hive', { squirrel: 6, badger: 2 }]] as const) {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 } })).newPage();
    page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
    await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
    await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
    await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none' }; });
    await page.goto('https://verde.test/');
    const d = RIVALS[who], shot = (n: string) => page.screenshot({ path: join(OUT, `wallflowers-${who}-${n}.png`) });
    await page.evaluate((o: unknown[]) => (window as unknown as Hook).__VERDE_TEST.battle(...o), [
      { army: slotsFrom(army).slots, seed: 4, magic: { known: ['thornskin', 'wallflowers'], casting: 12, mana: 40 }, gate: { side: 'foe', wall: true, thorns: people === 'bramble' ? HEDGE_THORNS : null, towers: SHOOTERS, ruler: false, weeds: 2 } },
      { id: 9, kind: 'guard', unit: foe, count: 14, x: 5, y: 5 }, 'meadow', undefined, { town: d.towns[0], people }]);
    await page.waitForSelector('.fcast:not([disabled])', { timeout: 20000 });
    for (let k = 1; k <= 2; k++) {
      await page.waitForSelector('.fcast:not([disabled])', { timeout: 60000 });
      await page.click('.fcast'); await page.waitForTimeout(150);
      const go = await page.$('[data-spell="wallflowers"]:not([disabled])');
      if (!go) { await page.click('.fback', { timeout: 1500 }).catch(() => undefined); await page.click('button:has-text("Skip"):not([disabled])', { timeout: 1500 }).catch(() => undefined); await page.waitForTimeout(400); k--; continue; }
      await shot(`${k}0-list`); await go.click();
      for (const t of [350, 400, 300, 300, 900, 1500]) { await page.waitForTimeout(t); await shot(`${k}${[350, 400, 300, 300, 900, 1500].indexOf(t)}-${Date.now() % 100000}`); }
      for (let j = 0; j < 40 && k === 1; j++) { const b = await page.$('button:has-text("Skip"):not([disabled])'); if (b) await b.click().catch(() => undefined); await page.waitForTimeout(200); if (await page.evaluate(() => /Round 2/.test(document.querySelector('.fbtop')?.textContent ?? ''))) break; }
    }
    await page.context().close();
  }
}
await browser.close();
