/**
 * Verde · an event on hold, on the map and in town (M3k), and how far a hex is that's too far for today: pictures of every tone of
 * event with its painting, and of a tapped hex one, two and more days away. Says when a bar runs over.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_hold.ts <folder> [name part]
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { foundTown, islandOf, newRealm, realmProblem, trekTo, type Realm } from '../../src/game/realm';
import { COLS, packBits, seen } from '../../src/game/island';
import { slotsFrom } from '../../src/game/army';
import { toCode, type SaveData } from '../../src/game/save';

const { chromium } = createRequire(import.meta.url)('playwright');
const { media } = createRequire(import.meta.url)('../media.cjs'); // the events' pictures, from the commit that holds them (M5a)
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2], ONLY = process.argv[3] ?? '';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'drillmaster', 'beloved'] };
const base = foundTown(newRealm(ruler, 1766070000000 + 3 * 7919), ruler, 'Clover Hollow'), home = base.towns[0];
const realm = (x: Partial<Realm>): Realm => ({ ...base, day: 21, harvest: 'done', wood: 9, stone: 6, gold: Q.int(14).toJSON(), food: Q.int(40).toJSON(), army: slotsFrom({ drone: 5 }).slots, explored: packBits(seen([home], 26)), towns: [{ ...home, citizens: 7, built: ['hall', 'farm', 'market', 'lumber'] }], ...x } as Realm);
const browser = await chromium.launch();
async function open(r: Realm) {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(bad);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', today: '2027-02-12' }; });
  await page.route(/jsdelivr/, (route: { request(): { url(): string }; fulfill(o: object): void; abort(): void }) => { const m = /play\/events\/([\w-]+\.webp)/.exec(route.request().url()); if (m) route.fulfill({ body: readFileSync(media(`play/events/${m[1]}`)), contentType: 'image/webp', headers: { 'access-control-allow-origin': '*' } }); else route.abort(); });
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r } as SaveData));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back');
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  return page;
}
type P = Awaited<ReturnType<typeof open>>;
const check = async (page: P, name: string) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  for (const x of await page.evaluate(() => { const st = document.getElementById('stage')!.getBoundingClientRect(), bar = document.querySelector('footer.bar')!, tip = bar.querySelector('.tip')!, out: string[] = [];
    for (const e of Array.from(bar.children)) { const b = e.getBoundingClientRect(); if (b.right > st.right + 1 || b.bottom > st.bottom + 1 || b.left < st.left - 1) out.push(`${e.className} runs off`); }
    const line = document.createRange(); line.selectNodeContents(tip); const t = line.getBoundingClientRect(), f = bar.getBoundingClientRect(); if (t.top < f.top - 1 || t.bottom > st.bottom + 1) out.push(`the tip runs over by ${Math.round(Math.max(f.top - t.top, t.bottom - st.bottom))}`);
    const site = document.querySelector('.site'); if (site && site.scrollHeight > site.clientHeight + 2) out.push(`the panel runs over by ${site.scrollHeight - site.clientHeight}`);
    return out; })) console.log(`${name}: ${x}`);
};
for (const id of ['storm', 'caravan', 'dragon-favor', 'goblin-king', 'blocky']) for (const crowded of [false, true]) {
  const name = `hold-${id}${crowded ? '-crowded' : ''}`;
  if (!name.includes(ONLY)) continue;
  const near = { x: home.x + 2, y: home.y }, raid = { ...base.monsters[0], ...near, id: 99, kind: 'raider', unit: 'goblin', count: 4, raid: { town: 0, day: 40 } };
  const page = await open(realm({ event: { id, state: 'waiting' }, ...(crowded ? { monsters: [raid as unknown as Realm['monsters'][number]], raids: { n: 1, held: 0, lost: 0, next: 60 }, day: 40 } : {}) }));
  await page.click('button:has-text("Not now")');
  await page.waitForTimeout(500);
  if (await page.$('text=⏳ Not yet')) await page.click('text=⏳ Not yet');
  await page.waitForSelector('.eventbtn');
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.waitForSelector('.play.town');
  await check(page, `${name}-town`);
  await page.click('.gomap');
  await page.waitForSelector('.play.island');
  await check(page, `${name}-map`);
  await page.context().close();
}
if ('trek'.includes(ONLY) || ONLY.startsWith('trek')) {
  for (const left of [10, 0]) {
    const r = realm({ event: null, movesLeft: left }), isl = islandOf(r), want = new Map<number, number>();
    for (let y = home.y - 20; y <= home.y + 20; y++) for (let x = home.x - 20; x <= home.x + 20; x++) { const t = trekTo(r, ruler, { x, y }); if (t && !t.beside && Number.isFinite(isl.tiles.length)) { const n = t.days.length - 1; if (n && !want.has(n)) want.set(n, y * COLS + x); } }
    const page = await open(r);
    if (!(await page.$('.play.island'))) await page.click('.gomap');
    await page.waitForSelector('.play.island');
    for (const [n, i] of [...want].sort((a, b) => a[0] - b[0]).slice(0, 3)) {
      await page.evaluate((k: number) => (window as unknown as { __VERDE_TEST: { lookAt(i: number): void } }).__VERDE_TEST.lookAt(k), i);
      await page.waitForTimeout(150);
      await page.click(`.map g[data-i="${i}"]`, { force: true });
      await check(page, `trek-${left}-moves-${n}-days`);
    }
    await page.context().close();
  }
}
await browser.close();
