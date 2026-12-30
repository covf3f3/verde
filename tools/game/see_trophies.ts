/**
 * Verde · trophies, and a keepsake statue's first day in town (M3u): pictures of the pop-up on every kind of screen it can lie over,
 * each shelf with nothing on it, some and all of it, and one, three and sixteen statues at each moment. Says when words run over.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_trophies.ts <folder> [name part]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RulerChoice } from '../../src/game/data';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { newGuide } from '../../src/game/guide';
import { toCode, type SaveData } from '../../src/game/save';
import { TROPHIES, shelvesShown } from '../../src/game/trophies';
import { KEEPSAKES } from '../../src/game/rewards';
import type { SkillId } from '../../src/math/problem';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = process.argv[2], ONLY = process.argv[3] ?? '';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(resolve(OUT), { recursive: true });
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Bartholomew', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'drillmaster', 'beloved'] };
const base = foundTown(newRealm(ruler, 1766070000000 + 3 * 7919), ruler, 'Clover Hollow'), all = Object.keys(KEEPSAKES) as SkillId[];
const have = (ids: string[], shown: 0 | 1 = 1): Realm['trophies'] => Object.fromEntries(ids.map((id, k) => [id, [1798000000000 + k * 86400000 * 0.3, shown]]));
const every = TROPHIES.map((t) => t.id);
const realm = (x: Partial<Realm>): Realm => ({ ...base, day: 24, harvest: 'none', news: [], event: null, trophies: have(every), ...x });
const browser = await chromium.launch();
async function open(r: Realm, still = false) {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(bad);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: still ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', today: '2027-02-12' }; });
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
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
const shot = async (page: P, name: string) => {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  for (const x of await page.evaluate(() => { const st = document.getElementById('stage')!.getBoundingClientRect(), out: string[] = [];
    for (const e of Array.from(document.querySelectorAll('.trophy, .trophypop, .shelves, .trophybtn, .unwords'))) { const b = e.getBoundingClientRect(); if (b.right > st.right + 1 || b.left < st.left - 1 || b.bottom > st.bottom + 1) out.push(`${e.className} runs off`); if (e.scrollHeight > (e as HTMLElement).clientHeight + 2) out.push(`${e.className} ${e.getAttribute('data-trophy') ?? ''} runs over by ${e.scrollHeight - e.clientHeight}`); }
    return out; })) console.log(`${name}: ${x}`);
};
const want = (name: string) => name.includes(ONLY);
// The pop-up: the longest words, over the town and the map.
for (const id of ['back', 'wise', 'reader', 'odds', 'hammers']) if (want(`pop-${id}`)) {
  const page = await open(realm({ trophies: { ...have(every.filter((x) => x !== id)), ...have([id], 0) } }));
  await page.waitForSelector('.trophypop');
  await page.waitForTimeout(1700);
  await shot(page, `pop-${id}`);
  if (id === 'back') { await page.click('.popmain'); await page.waitForSelector('.trophygrid'); await shot(page, 'pop-opens-the-page'); }
  await page.context().close();
}
if (want('pop-many')) { const page = await open(realm({ trophies: undefined, claimed: [1], feats: { won: 2 }, wins: { cmp: [2, 0, 0] } })); await page.waitForSelector('.trophypop'); await page.waitForTimeout(1500); await shot(page, 'pop-many'); await page.context().close(); }
// The page: a new student's, and one with everything.
for (const [who, r] of [['new', realm({ day: 2, guide: newGuide(), trophies: have(['roots']) })], ['some', realm({ day: 60, trophies: have(['roots', 'harvest', 'star', 'back', 'hammers', 'win', 'hello', 'reader']) })], ['all', realm({ keepsakes: ['fest'], unveiled: ['fest'], title: 'fest' })]] as [string, Realm][]) if (want(`page-${who}`)) {
  const page = await open(r);
  await page.click('[aria-label^="Look what I can do"]');
  await page.waitForSelector('.trophybtn');
  await page.waitForTimeout(300);
  await shot(page, `page-${who}-button`);
  await page.click('.trophybtn');
  for (const [k, s] of shelvesShown(r).entries()) { await page.click(`.shelves .pill >> nth=${k}`); await page.waitForTimeout(150); await shot(page, `page-${who}-${s}`); }
  await page.context().close();
}
// A statue's first day in town.
for (const n of [1, 3, 16]) for (const still of [false, true]) if (want(`statue-${n}${still ? '-still' : ''}`)) {
  const page = await open(realm({ keepsakes: all.slice(0, n), trophies: have(every.filter((x) => x !== 'statue')) }), still), name = `statue-${n}${still ? '-still' : ''}`;
  await page.waitForSelector('.unveil');
  await page.waitForTimeout(1500);
  await shot(page, `${name}-1-shown`);
  if (!still) { await page.waitForSelector('.unveil.going'); await page.waitForTimeout(350); await shot(page, `${name}-2-going`); }
  await page.waitForSelector('.unveil', { state: 'detached' });
  await page.waitForTimeout(200);
  await shot(page, `${name}-3-there`);
  await page.waitForSelector('.trophypop');
  await page.waitForTimeout(1300);
  await shot(page, `${name}-4-trophy`);
  await page.context().close();
}
await browser.close();
