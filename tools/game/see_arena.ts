/**
 * Verde · see the practice arena (M5, arenaview.ts): the lobby from the title and from Look What I Can Do, a drum jam played to the end, and a round of
 * each of the others. Says when anything runs off the stage, or when a round changed something in the realm that it shouldn't.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_arena.ts <folder> [jam|top|any|battle|potion|stall|pins|own|lobby]
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { playedBefore } from '../../src/game/guide';
import { slotsFrom } from '../../src/game/army';
import { toCode, type SaveData } from '../../src/game/save';
import { newPins } from '../../src/game/pins';
import { newPlans } from '../../src/game/plans';
import { drummed } from './madeup';
import { ruler } from '../launcher/fake_google';
const { chromium } = createRequire(import.meta.url)('playwright');
const { media } = createRequire(import.meta.url)('../media.cjs'); // the events' pictures, from the commit that holds them (M5a)
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = resolve(process.argv[2] ?? ''), ONLY = process.argv[3] ?? '';
if (!process.argv[2]) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const base = foundTown(newRealm(ruler, 1766070000000 + 3 * 7919, playedBefore()), ruler, 'Clover Hollow');
const made = (over: Partial<Realm> = {}): Realm => ({ ...base, day: 45, harvest: 'none', news: [], event: null, rivals: [], army: slotsFrom({ drone: 6, beetle: 2 }).slots, facts: { ...drummed(60, 44), pace: 'beat' }, pins: { ...newPins(1), n: 12, close: 7 }, plans: { ...newPlans(), read: [1, 0], cart: { day: 40, gold: false } }, ...over } as Realm);
const browser = await chromium.launch();
let faults = 0;
async function open(r: Realm, still = false) {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(bad);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: still ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e: Error) => { faults++; console.log('PAGE ERROR', e.message); });
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { today: '2027-02-12', arenaSeed: 4242, sounds: [], neighbors: 'none', party: 'none' }; });
  await page.addInitScript('window.__name = (f) => f');
  await page.route(/jsdelivr/, (route: { abort(): void; fulfill(o: object): void; request(): { url(): string } }) => { const f = /\/(art|play)\/.*$/.exec(route.request().url())?.[0].slice(1); try { route.fulfill({ body: readFileSync(media(f!)), headers: { 'access-control-allow-origin': '*' } }); } catch { route.abort(); } });
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r } as SaveData));
  await page.click('text=⬇ Load'); await page.waitForSelector('text=is back'); await page.click('text=Back to the title');
  return page;
}
type P = Awaited<ReturnType<typeof open>>;
const shot = async (p: P, name: string) => {
  await p.screenshot({ path: join(OUT, `${name}.png`) });
  const off: string[] = await p.evaluate(() => { const st = document.getElementById('stage')!.getBoundingClientRect(); return Array.from(document.querySelectorAll('#stage button, #stage p, #stage h2, .arcard')).filter((e) => { if (e.closest('.beattrack.gone')) return false; const b = e.getBoundingClientRect(); return b.width && getComputedStyle(e).visibility !== 'hidden' && (b.right > st.right + 2 || b.left < st.left - 2 || b.bottom > st.bottom + 2 || b.top < st.top - 2); }).map((e) => (e.textContent ?? '').slice(0, 40)); });
  const under: string = await p.evaluate(() => { const a = document.querySelector('.arsaid'), b = document.querySelector('.arbody .actions'); return a && b && (a.getBoundingClientRect().bottom > b.getBoundingClientRect().top + 1 || a.scrollHeight > a.clientHeight + 2) ? 'the end of the round doesn’t fit' : ''; });
  if (under) { faults++; console.log(`${name}: ${under}`); }
  for (const x of off) { faults++; console.log(`${name}: runs off: ${x}`); }
};
const realmOf = (p: P): Promise<Realm> => p.evaluate(() => (window as unknown as { __VERDE_TEST: { realm: Realm } }).__VERDE_TEST.realm);
/** Nothing in the realm moved but the student's own math. */
const same = async (p: P, was: Realm, name: string) => { const now = await realmOf(p); for (const k of ['gold', 'wood', 'stone', 'food', 'day', 'army', 'towns', 'insight', 'gifts', 'traded'] as const) if (JSON.stringify(now[k]) !== JSON.stringify(was[k])) { faults++; console.log(`${name}: the realm’s ${k} changed`); } };
const enter = async (p: P) => { await p.waitForSelector('.titlepanel .arenabtn'); await p.click('.titlepanel .arenabtn'); await p.waitForSelector('.arcards'); await p.waitForTimeout(300); };
type Beat = { card: { hits: number[]; mode: string }; beats: { due: number[]; hits: number[]; shows: string[][]; notes: { say: string }[]; part: number[] }; own: boolean; t0: number };
/** Play one fact; `wrong` misses its answer. */
const drum = async (p: P, wrong = false) => {
  await p.waitForSelector('.beattrack:not(.gone):not(.over)', { timeout: 15000 }); await p.waitForTimeout(90);
  await p.evaluate((bad: boolean) => { const b = (window as unknown as { __VERDE_TEST: { beat: Beat } }).__VERDE_TEST.beat, keys = ['a', 'w', 'd']; const x = b.beats, end = x.part.lastIndexOf(0); x.hits.forEach((d, i) => bad && i > end ? 0 : setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[bad && i === end ? [0, 1, 2].find((q) => x.shows[i][q] !== x.notes[i].say)! : d], bubbles: true, cancelable: true })), b.own ? 260 * (i + 1) : Math.max(0, b.t0 + x.due[i] - performance.now()))); }, wrong);
};
/** The finish, in twenty pictures. */
const film = async (p: P, name: string) => { await p.waitForSelector('.ult.open', { timeout: 14000 }); for (let k = 0; k < 90 && !(await p.$('.arend')); k++) { await p.screenshot({ path: join(OUT, `${name}-film-${String(k).padStart(2, '0')}.png`) }); await p.waitForTimeout(20); } };
const RUN: Record<string, () => Promise<void>> = {
  lobby: async () => {
    const p = await open(made()); await p.waitForSelector('.titlepanel .arenabtn'); await shot(p, 'lobby-0-title'); await enter(p); await shot(p, 'lobby-1'); await p.click('.arrank[data-level="3"]'); await shot(p, 'lobby-1b-level3'); await p.click('.mytable'); await p.waitForSelector('.mygrid'); await shot(p, 'facts-1'); await p.click('.mygrid button[data-at="8,7"]'); await shot(p, 'facts-2'); await p.click('.mygrid button[data-at="0,6"]'); await shot(p, 'facts-3'); await p.click('.mygrid button[data-at="10,10"]'); await shot(p, 'facts-4'); await p.click('.arback'); await p.waitForSelector('.arcards'); await p.click('.mycups'); await p.waitForSelector('.trophygrid'); await shot(p, 'trophies'); await p.click('.arback'); await p.waitForSelector('.arcards');
    await p.click('.arback'); await p.waitForSelector('.titlepanel'); await p.click('.realmgo'); await p.waitForSelector('.play.town'); await p.click('[aria-label^="Look what I can do"]'); await p.waitForSelector('.play.growth'); await shot(p, 'lobby-2-plants'); await p.click('.play.growth .arenabtn'); await p.waitForSelector('.arcards'); await p.click('.arback'); await p.waitForSelector('.play.growth'); await p.context().close();
    const q = await open(made({ plans: undefined, pins: undefined })); await enter(q); await shot(q, 'lobby-3-drums-only'); await q.context().close();
    const n = await open(made({ facts: undefined, plans: undefined, pins: undefined })); await n.waitForTimeout(900); if (await n.$('.arenabtn')) { faults++; console.log('a student who’s met none of the games sees the arena'); } await n.context().close();
  },
  jam: async () => { // a bout that's won, and its finish
    const p = await open(made()), was = (await (async () => { await enter(p); return realmOf(p); })()); await p.click('.arcard.jam'); await p.waitForSelector('.jshout'); await p.waitForTimeout(350); await shot(p, 'jam-0-start');
    let duels = 0;
    for (let k = 0; k < 8; k++) { await drum(p, k === 4); if (await p.$('.beattrack.duel:not(.gone)')) { const n = ++duels; await p.waitForSelector('.beattrack.third', { timeout: 9000 }); await p.waitForTimeout(500); await shot(p, `jam-b${n}-pause`); await p.waitForSelector('.beattrack.over', { timeout: 9000 }); for (const w of [40, 160, 160, 300]) { await p.waitForTimeout(w); await shot(p, `jam-b${n}-over-${w}`); } } if (k === 0) { await p.waitForTimeout(600); await shot(p, 'jam-1-call'); } if (k === 1) { await p.waitForSelector('.beattrack .bnote.played', { timeout: 9000 }); await p.waitForTimeout(120); await shot(p, 'jam-2-hit'); } await p.waitForSelector('.beattrack.over', { timeout: 15000 }); if (k === 1 || k === 3) { await p.waitForTimeout(420); await shot(p, `jam-3-right-${k}`); } if (k === 4) { await p.waitForTimeout(230); await shot(p, 'jam-4-missed'); } if (k === 6) { await p.waitForTimeout(700); await shot(p, 'jam-5-ready'); } await p.waitForFunction(() => !document.querySelector('.beattrack.over'), null, { timeout: 9000 }); }
    await film(p, 'win'); await p.waitForSelector('.arend', { timeout: 9000 }); await p.waitForTimeout(300); await shot(p, 'jam-7-end'); await same(p, was, 'jam'); console.log('jam:', JSON.stringify((await realmOf(p)).arena), await p.$eval('.arsaid', (e: Element) => (e as HTMLElement).innerText.replace(/\n/g, ' | ')));
    await p.click('text=◀ Practice arena'); await p.waitForSelector('.arcards'); await shot(p, 'jam-8-lobby'); await p.context().close();
  },
  lose: async () => { // four missed: the other side finishes it, and a round with less motion
    for (const still of [false, true]) { const p = await open(made(), still), n = still ? 'lose-still' : 'lose'; await enter(p); await p.click('.arcard.jam'); for (let k = 0; k < 8; k++) { await drum(p, k % 2 === 1); await p.waitForSelector('.beattrack.over', { timeout: 15000 }); if (k === 5) { await p.waitForTimeout(400); await shot(p, `${n}-1-missed`); } await p.waitForFunction(() => !document.querySelector('.beattrack.over'), null, { timeout: 9000 }); } await film(p, n); await p.waitForSelector('.arend', { timeout: 9000 }); await p.waitForTimeout(300); await shot(p, `${n}-3-end`); console.log(n, await p.$eval('.arsaid', (e: Element) => (e as HTMLElement).innerText.replace(/\n/g, ' | '))); await p.context().close(); }
  },
  // The hardest level: the last unit, fifteen facts, the fastest beat; and the drummer's own level in the realm stays put.
  top: async () => { const p = await open(made()); await enter(p); await p.click('.arrank[data-level="4"]'); await p.waitForTimeout(200); await p.click('.arcard.jam'); const was = (await realmOf(p)).facts!.level; let combos = 0; for (let k = 0, done = 0; done < 15; k++) { await drum(p); const n = await p.evaluate(() => (window as unknown as { __VERDE_TEST: { beat: Beat } }).__VERDE_TEST.beat.beats.part.at(-1)! + 1); done += n; if (n === 3) { combos++; await p.waitForFunction(() => document.querySelectorAll('.bpips .got').length === 2, null, { timeout: 15000 }); await p.waitForTimeout(500); await shot(p, `top-combo-${combos}`); } if (k === 2) { await p.waitForSelector('.beattrack .bnote.played', { timeout: 9000 }); await p.waitForTimeout(60); await shot(p, 'top-1'); } await p.waitForSelector('.beattrack.over', { timeout: 15000 }); await p.waitForFunction(() => !document.querySelector('.beattrack.over'), null, { timeout: 9000 }); } await p.waitForSelector('.arend'); await p.waitForTimeout(300); await shot(p, 'top-2-end'); const now = await realmOf(p); console.log('top:', JSON.stringify(now.arena), await p.$eval('.arsaid', (e: Element) => (e as HTMLElement).innerText.replace(/\n/g, ' | '))); if (now.facts!.level !== was) { faults++; console.log('the arena moved the drummer’s own level'); } await p.context().close(); },
  // Every arena trophy earned: any unit can be the fighter.
  any: async () => { const ar = { n: { jam: 5, battle: 2, potion: 1, stall: 1, pins: 1 }, best: [[8, 0], [9, 0], [11, 0], [13, 0]] as [number, number][], level: 4 as const, top: 4 as const, days: 4, last: '2027-02-11', any: true as const }; const p = await open(made({ arena: ar })); await enter(p); await shot(p, 'any-1-lobby'); await p.click('.anyone'); await p.waitForSelector('.anygrid'); await p.waitForTimeout(200); await shot(p, 'any-2-pick'); await p.click('.anycard[data-unit="wyrm"]'); await p.waitForSelector('.arranks'); await p.waitForTimeout(200); await shot(p, 'any-3-wyrm'); await p.click('.arcard.jam'); await drum(p); await p.waitForSelector('.beattrack .bnote.played', { timeout: 9000 }); await p.waitForTimeout(500); await shot(p, 'any-4-jam'); await p.click('.jamstop'); await p.waitForTimeout(900); if (await p.$('.arend')) await p.click('text=◀ Practice arena'); await p.waitForSelector('.arranks'); await p.click('.arcard.battle'); await p.waitForSelector('.fightbox'); await p.waitForTimeout(900); await shot(p, 'any-5-battle'); await p.context().close(); },
  own: async () => { const r = made(), p = await open({ ...r, teacher: { ...r.teacher, pace: 'own' } }, true); await enter(p); await p.click('.arcard.jam'); for (let k = 0; k < 3; k++) { await drum(p); await p.waitForSelector('.beattrack.over', { timeout: 15000 }); if (!k) await shot(p, 'own-2'); await p.waitForFunction(() => !document.querySelector('.beattrack.over'), null, { timeout: 9000 }); } await p.click('.jamstop'); await p.waitForSelector('.arend'); await shot(p, 'own-3-stopped'); console.log('own:', JSON.stringify((await realmOf(p)).arena), await p.$eval('.arsaid', (e: Element) => (e as HTMLElement).innerText)); await p.context().close(); },
  battle: async () => { const p = await open(made()); await enter(p); const was = await realmOf(p); await p.click('.arcard.battle'); await p.waitForSelector('.ftbtn:not([disabled]), .fbtop button:not([disabled])'); await p.waitForTimeout(500); await shot(p, 'battle-1'); if (await p.$('.ftbtn:not([disabled])')) { await p.click('.ftbtn:not([disabled])'); await drum(p); await p.waitForTimeout(6500); } await p.waitForFunction(() => { const b = Array.from(document.querySelectorAll('.fbtop button')).find((x) => /Auto/.test(x.textContent ?? '')) as HTMLButtonElement | undefined; if (b && !b.disabled) { b.click(); return true; } return false; }, null, { timeout: 60000 }); await p.waitForSelector('.arend', { timeout: 90000 }); await p.waitForTimeout(300); await shot(p, 'battle-2-end'); await same(p, was, 'battle'); await p.context().close(); },
  potion: async () => { const p = await open(made(), true); await enter(p); const was = await realmOf(p); await p.click('.arcard.potion'); await p.waitForSelector('.brewroom'); await p.waitForTimeout(500); await shot(p, 'potion-1');
    const OF: Record<string, number> = { join: 0, take: 1, comp: 1, group: 2, part: 2, area: 2, fit: 3, share: 3 };
    for (let k = 0; k < 3; k++) { await p.waitForSelector('.brewroom:not(.done)'); await p.waitForTimeout(200); const kind = await p.evaluate(() => (window as unknown as { __VERDE_TEST: { plan: { kind: string } } }).__VERDE_TEST.plan.kind); for (const x of ['h', 'a', 'b']) { await p.click(`[data-part="${x}"]`); await p.waitForTimeout(150); } await p.waitForSelector('.brewgem[data-piece]'); await p.click(`[data-piece="o${OF[kind]}"]`); await p.click('.brewgap'); await p.waitForSelector('.brewroom.done .plango'); await p.waitForTimeout(400); if (!k) await shot(p, 'potion-2-poured'); await p.click('.plango'); }
    await p.waitForSelector('.arend'); await p.waitForTimeout(200); await shot(p, 'potion-3-end'); await same(p, was, 'potion'); console.log('potion:', await p.$eval('.arsaid', (e: Element) => (e as HTMLElement).innerText.replace(/\n/g, ' | '))); await p.context().close(); },
  stall: async () => { const p = await open(made(), true); await enter(p); await p.click('.arcard.stall'); await p.waitForSelector('.cartboard'); await p.waitForTimeout(500); await shot(p, 'stall-1'); const was = await realmOf(p), kinds = await p.evaluate(() => (window as unknown as { __VERDE_TEST: { carts: string[] } }).__VERDE_TEST.carts);
    for (const [k, kind] of kinds.entries()) { await p.click(`[data-piece="${k}"]`); await p.click(`.bay[data-cart="${kind}"]`); await p.waitForTimeout(900); } await p.waitForSelector('.cartgo'); await p.waitForTimeout(400); await shot(p, 'stall-2-full'); await p.click('.cartgo'); await p.waitForSelector('.arend'); await p.waitForTimeout(200); await shot(p, 'stall-3-end'); await same(p, was, 'stall'); console.log('stall:', await p.$eval('.arsaid', (e: Element) => (e as HTMLElement).innerText.replace(/\n/g, ' | '))); await p.context().close(); },
  pins: async () => { const p = await open(made(), true); await enter(p); const was = await realmOf(p); await p.click('.arcard.pins');
    for (let k = 0; k < 5; k++) { await p.waitForSelector('.pinboard'); await p.waitForTimeout(150); const { right, from, to } = await p.evaluate(() => (window as unknown as { __VERDE_TEST: { pins: { right: number[]; from: number; to: number } } }).__VERDE_TEST.pins); if (!k) await shot(p, 'pins-1'); for (const at of right) { const b = (await (await p.$('.pinboard svg'))!.boundingBox())!; await p.mouse.click(b.x + b.width * (from + ((to - from) * Math.min(97, at + k * 3)) / 100), b.y + b.height * 0.5); } await p.click('.pinbox .go'); await p.waitForSelector('.arpinsaid'); await p.waitForTimeout(300); if (k < 2) await shot(p, `pins-${k + 2}-shown`); await p.click('.arpins .go'); }
    await p.waitForSelector('.arend'); await shot(p, 'pins-4-end'); await same(p, was, 'pins'); await p.context().close(); },
};
for (const [k, run] of Object.entries(RUN)) if (!ONLY || ONLY.split(',').includes(k)) { try { await run(); } catch (e) { faults++; console.log(`${k}: ${(e as Error).message.slice(0, 300)}`); } }
await browser.close();
console.log(faults ? `${faults} to fix` : 'nothing runs off, and nothing in the realm changed');
process.exit(faults ? 1 : 0);
