/**
 * Verde · the ruler's gear (M3o): pictures of an artifact on the map with its guards, the call and the battle with gear on, a
 * new find, the gear screen from one thing to all 36, and the guess with both sides worked out. Says what runs off or scrolls,
 * and works every sum on the screen out again.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_gear.ts <folder> [name part]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { COLS, distance, packBits, seen, terrainAt } from '../../src/game/island';
import { islandOf } from '../../src/game/realm';
import { slotsFrom } from '../../src/game/army';
import { GEAR, type GearId, type Kit, type Place } from '../../src/game/gear';
import { guarded, withKeepers } from '../../src/game/keepers';
import { toCode, type SaveData } from '../../src/game/save';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const { checkSums } = createRequire(import.meta.url)('../math/check_sums.cjs');
const OUT = resolve(process.argv[2] ?? ''), ONLY = process.argv[3] ?? '';
if (!process.argv[2]) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'drillmaster', 'sage'] };
const base = withKeepers(foundTown(newRealm(ruler, 1766070000000 + 3 * 7919), ruler, 'Clover Hollow')), home = base.towns[0];
const kit = (on: Partial<Record<Place, GearId>>, bag: GearId[] = [], more: Partial<Kit> = {}): Kit => ({ on, since: Object.fromEntries(Object.keys(on).map((p) => [p, 3])), bag, ...more });
const realm = (x: Partial<Realm>): Realm => ({ ...base, day: 40, harvest: 'done', wood: 9, stone: 6, gold: Q.int(14).toJSON(), food: Q.int(40).toJSON(), army: slotsFrom({ drone: 8 }).slots, explored: packBits(seen([home], 26)), towns: [{ ...home, citizens: 9, built: ['hall', 'farm', 'lumber', 'dwelling'], jobs: { farmer: 5 } }], news: [], ...x });
const browser = await chromium.launch();
async function open(r: Realm, still = true) {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(bad);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: still ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none', today: '2027-02-12', neighbors: 'none' }; });
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r } as SaveData));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back');
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForTimeout(300);
  return page;
}
type P = Awaited<ReturnType<typeof open>>;
let n = 0;
const check = async (page: P, name: string) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) });
  for (const x of await page.evaluate(() => {
    const st = document.getElementById('stage')!.getBoundingClientRect(), out: string[] = [];
    for (const e of Array.from(document.querySelectorAll('.screen button, .gcard, .gdoll, .gslot, .ghits, .gbag, .callbox, .gfind'))) { const b = e.getBoundingClientRect(); if (b.width && !e.closest('.map') && !e.closest('.gbagrow') && (b.right > st.right + 1 || b.bottom > st.bottom + 1 || b.left < st.left - 1)) out.push(`${e.className} runs off`); }
    for (const e of Array.from(document.querySelectorAll('.gcard .gbody, .site, .callextras, .armybox'))) if (e.scrollHeight > e.clientHeight + 2) out.push(`${e.className} ${e.parentElement?.className} scrolls by ${e.scrollHeight - e.clientHeight}`);
    const slots = Array.from(document.querySelectorAll('.gslot')).map((e) => e.getBoundingClientRect());
    slots.forEach((a, i) => slots.slice(i + 1).forEach((b) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('two places overlap'); }));
    return out;
  })) console.log(`${name}: ${x}`);
  for (const x of checkSums(await page.evaluate(() => Array.from(document.querySelectorAll('.screen p, .screen small, .screen li, .screen h3')).filter((e) => !e.querySelector('p,small,li')).map((e) => (e as HTMLElement).innerText.replace(/\n/g, ' ')).join('\n')))) console.log(`${name}: ${x}`);
};
const want = (name: string) => name.includes(ONLY) || ONLY.startsWith(name);
const toMap = async (page: P) => { if (!(await page.$('.play.island'))) await page.click('footer button:has-text("Map")'); await page.waitForSelector('.play.island'); };
const gearOf = async (page: P) => { await toMap(page); await page.click('.mapbtn.gear'); await page.waitForSelector('.gearscreen'); };

if (want('map')) {
  for (const [name, k] of [['map', kit({ right: 'briar-sword', ring: 'honeycomb-ring' }, ['dandelion-banner', 'acorn-cap'])], ['map-none', undefined]] as const) {
    const near = guarded(base).filter((m) => distance(m, home) < 14).slice(0, 2), m = near[0], isl = islandOf(base), step = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: m.x + x, y: m.y + y })).find((h) => ['grass', 'sand', 'forest', 'hills'].includes(terrainAt(isl, h)) && distance(h, m) === 1)!;
    const page = await open(realm({ gear: k, hero: step, movesLeft: 6 }));
    await toMap(page); await check(page, `${name}-ruler`);
    await page.evaluate((i: number) => (document.querySelector(`.hex[data-i="${i}"]`) as SVGElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), m.y * COLS + m.x);
    await page.locator(`.hex[data-i="${m.y * COLS + m.x}"]`).click({ force: true });
    await check(page, `${name}-keeper`);
    if (k) {
      await page.locator('.maptabs, .mapbtn.zin').first().click(); await check(page, `${name}-close`);
      await page.click('.site .go:has-text("Face them")'); await page.waitForSelector('.play.cardscreen, .battle'); await check(page, `${name}-report`);
    }
    await page.context().close();
  }
}
if (want('tip')) { // the two tips: the first artifact in view, and where the gear is after the first find
  const seenAll = Object.fromEntries(['foe', 'ruler', 'claim', 'explore', 'seedling', 'plant', 'weaktown', 'war', 'breaker'].map((x) => [x, [1, 1]])) as Record<string, [number, number]>;
  const m = guarded(base).sort((a, b) => distance(a, home) - distance(b, home))[0];
  for (const [name, k] of [['tip-relic', undefined], ['tip-gear', kit({ right: 'hickory-club' })]] as const) {
    const page = await open(realm({ gear: k, guide: { seen: seenAll }, day: 14, explored: packBits(seen([home, m], 6)), army: slotsFrom({ drone: 3 }).slots }));
    await toMap(page); await page.waitForTimeout(600); await check(page, name); await page.context().close();
  }
}
if (want('kit')) {
  const cases: [string, Kit, Partial<Realm>, GearId | null][] = [
    ['kit-one', kit({ right: 'hickory-club' }), {}, null],
    ['kit-ring', kit({ right: 'hickory-club', ring: 'copper-band' }, ['vine-ring', 'puddle-boots', 'clover-charm']), {}, 'puddle-boots'],
    ['kit-lucky', kit({ right: 'hickory-club', ring: 'copper-band' }, ['vine-ring', 'puddle-boots', 'clover-charm']), {}, 'clover-charm'],
    ['kit-swap', kit({ right: 'hickory-club', ring: 'copper-band' }, ['vine-ring', 'puddle-boots', 'clover-charm']), {}, 'vine-ring'],
    ['kit-hands', kit({ right: 'hickory-club', left: 'briar-sword' }, ['dandelion-banner', 'barkwood-buckler']), { army: slotsFrom({ drone: 8, beetle: 2 }).slots }, 'dandelion-banner'],
    ['kit-versus', kit({ right: 'hickory-club', left: 'dandelion-banner' }), { army: slotsFrom({ drone: 5 }).slots }, null],
    ['kit-shield', kit({ right: 'hickory-club' }, ['barkwood-buckler']), {}, 'barkwood-buckler'],
    ['kit-wand', kit({ right: 'hickory-club' }, ['sprout-wand', 'stargazer-hat']), {}, 'sprout-wand'],
    ['kit-noarmy', kit({ right: 'hickory-club', left: 'briar-sword' }, ['dandelion-banner']), { army: slotsFrom({}).slots }, 'dandelion-banner'],
    ['kit-all', kit({ right: 'thornwood-spear', left: 'dandelion-banner', hat: 'oak-crown', neck: 'dragons-tear', ring: 'four-seasons', boots: 'cloudhopper-boots' }, GEAR.map((g) => g.id).filter((x) => !['thornwood-spear', 'dandelion-banner', 'oak-crown', 'dragons-tear', 'four-seasons', 'cloudhopper-boots'].includes(x))), { army: slotsFrom({ drone: 12, beetle: 6, wolf: 4, fairy: 5, dragonling: 1 }).slots }, null],
  ];
  for (const [name, k, x, id] of cases) {
    if (!want(name) && ONLY !== 'kit') continue;
    const page = await open(realm({ gear: k, ...x }));
    await gearOf(page);
    if (id) await page.click(`.gitem[data-g="${id}"]`);
    await check(page, name);
    if (name === 'kit-all') { await page.click('.gslot[data-p="right"]'); await check(page, `${name}-worn`); await page.click('.gitem[data-g="oakheart-hammer"]'); await page.click('.gswap[data-p="right"]'); await check(page, `${name}-ask`); await page.click('.gside[data-w="new"]'); await check(page, `${name}-told`); await toMap2(page); }
    if (name === 'kit-hands') { await page.click('.gswap[data-p="left"]'); await check(page, `${name}-ask`); await page.click('.gside[data-w="now"]'); await check(page, `${name}-told`); await page.click('.gwear'); await check(page, `${name}-held`); }
    if (name === 'kit-one') { /* nothing to compare with yet */ }
    if (name === 'kit-versus') { await page.click('.gslot[data-p="left"]'); await check(page, `${name}-card`); await page.click('.gversus'); await check(page, `${name}-ask`); await page.click('.gside[data-w="now"]'); await check(page, `${name}-told`); await page.click('.gdone'); }
    if (name === 'kit-swap') { await page.click('.gswap'); await check(page, `${name}-on`); }
    if (name === 'kit-noarmy') { await page.click('.gswap[data-p="left"]'); await check(page, `${name}-on`); }
    await page.context().close();
  }
}
async function toMap2(page: P) { await page.click('.gkeep'); await page.click('footer button:has-text("Back")'); await page.click('.site button:has-text("Your army")'); await check(page, 'kit-all-army'); await page.click('.armybox .close'); }
if (want('same')) {
  const page = await open(realm({ gear: kit({ right: 'hickory-club', left: 'burr-shield' }, ['dandelion-banner']), army: slotsFrom({ drone: 5 }).slots }));
  await gearOf(page); await page.click('.gitem[data-g="dandelion-banner"]'); await page.click('.gswap[data-p="right"]'); await page.click('.gsame'); await check(page, 'same-told'); await page.context().close();
}
if (want('find')) {
  for (const [name, k] of [['find-first', kit({}, ['dandelion-banner'], { fresh: ['dandelion-banner'] })], ['find-full', kit({ ring: 'copper-band' }, ['vine-ring'], { fresh: ['vine-ring'] })], ['find-crown', kit({}, ['oak-crown'], { fresh: ['oak-crown'] })], ['find-boots', kit({ right: 'hickory-club' }, ['goat-boots'], { fresh: ['goat-boots'] })]] as const) {
    const page = await open(realm({ gear: k as Kit }));
    await page.waitForSelector('.gfound'); await check(page, name);
    if (name === 'find-first') { await page.click('.gwear'); await page.waitForSelector('.gearscreen'); await check(page, `${name}-on`); }
    if (name === 'find-full') { await page.click('.gtry'); await page.waitForSelector('.gearscreen'); await check(page, `${name}-try`); }
    await page.context().close();
  }
}
if (want('call')) {
  for (const [name, k, army] of [['call', kit({ right: 'briar-sword', left: 'dandelion-banner', neck: 'clover-charm', ring: 'ladybug-ring' }), { drone: 8, beetle: 2 }], ['call-shields', kit({ right: 'sunflower-shield', left: 'burr-shield', neck: 'honey-locket' }), { drone: 8 }]] as const) {
    const near = guarded(base).filter((m) => distance(m, home) < 14)[0], isl = islandOf(base), step = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: near.x + x, y: near.y + y })).find((h) => ['grass', 'sand', 'forest', 'hills'].includes(terrainAt(isl, h)) && distance(h, near) === 1)!;
    const r = realm({ gear: k as Kit, army: slotsFrom(army).slots, hero: step, movesLeft: 8, monsters: base.monsters.map((m) => (m.id === near.id ? { ...m, unit: 'golem', count: 6, scouted: { text: '15', day: 40 } } : m)) });
    const page = await open(r); await toMap(page);
    await page.locator(`.hex[data-i="${near.y * COLS + near.x}"]`).click({ force: true }); await page.click('.site .go:has-text("Face them")');
    await page.waitForSelector('.callscreen');
    if (await page.$('.callscreen')) { await check(page, name); await page.click('button:has-text("Attack")'); await page.waitForTimeout(700); await check(page, `${name}-battle`); } else { console.log(`${name}: never reached the call`); await check(page, `${name}-stuck`); }
    await page.context().close();
  }
}
if (want('again')) { // the army has changed since the last look
  const page = await open(realm({ gear: kit({ right: 'dandelion-banner', left: 'burr-shield' }, ['briar-sword'], { guesses: [1, 0], saw: 'drone5' }), army: slotsFrom({ drone: 8, beetle: 3 }).slots }));
  await toMap(page); await check(page, 'again-map'); await page.click('.mapbtn.gear'); await check(page, 'again-ask'); await page.click('.gside[data-w="new"]'); await check(page, 'again-told'); await page.context().close();
}
if (want('lore')) {
  const page = await open(realm({ gear: kit({ right: 'moonpetal-staff', ring: 'moonstone-ring', hat: 'stargazer-hat', neck: 'dewdrop-pendant' }) }));
  await page.click('.magicbtn'); await page.waitForTimeout(400); await check(page, 'lore'); await page.context().close();
}
if (want('goods')) {
  const page = await open(realm({ gear: kit({ ring: 'honeycomb-ring', hat: 'straw-hat', boots: 'puddle-boots' }) }));
  await page.click('.goods .good >> nth=0'); await check(page, 'goods-food'); await page.context().close();
}
await browser.close();
