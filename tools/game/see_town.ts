/**
 * Verde · see a town: pictures of the town screen at chosen moments, to check the layout by eye (it
 * can't fail). Real screens from the built game, each opened from a save code this makes.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_town.ts <folder>
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SKILLS } from '../../src/math/skills';
import type { SkillId } from '../../src/math/problem';
import type { PeopleId, RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { BUILD_WORK, foundTown, islandOf, newRealm, realmProblem, type BuildingId, type Realm } from '../../src/game/realm';
import { siteOf } from '../../src/game/island';
import { toCode, type SaveData } from '../../src/game/save';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2] ?? '.';

interface Scene { name: string; people: PeopleId; citizens: number; built: BuildingId[]; going?: [BuildingId, number]; day?: number; towns?: number; keeps?: SkillId[] }
const ALL: BuildingId[] = ['hall', 'farm', 'lumber', 'quarry', 'market'];
const SCENES: Scene[] = (['hive', 'bramble'] as const).flatMap((people) => [
  { name: `${people}-1-new`, people, citizens: 5, built: ['hall'] },
  { name: `${people}-2-farm-going-up`, people, citizens: 6, built: ['hall'], going: ['farm', 45] },
  { name: `${people}-3-market-going-up`, people, citizens: 8, built: ['hall', 'farm', 'lumber'], going: ['market', 50], day: 7 },
  { name: `${people}-3b-quarry-foundation`, people, citizens: 8, built: ['hall', 'farm', 'lumber', 'market'], going: ['quarry', 20], day: 9 },
  { name: `${people}-4-all`, people, citizens: 20, built: ALL, day: 60, towns: 2, keeps: Object.keys(SKILLS) as SkillId[] },
]);

/** A map whose first town has what it needs next to it, so every building can go up. */
function found(ruler: RulerChoice): Realm {
  for (let k = 0; ; k++) {
    const r = foundTown(newRealm(ruler, 1766070000000 + k * 7919), ruler, 'Clover Hollow'), site = siteOf(islandOf(r), r.towns[0]);
    if ((site.forest && site.hills) || k > 300) return r;
  }
}

function save(s: Scene): SaveData {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: s.people, talents: ['sage', 'sharp-ear', 'keen-eye'] };
  let r = found(ruler);
  const t = { ...r.towns[0], citizens: s.citizens, built: s.built, jobs: s.built.includes('farm') ? { farmer: 2 } : {} };
  r = { ...r, day: s.day ?? 2, harvest: 'done', event: null, towns: Array.from({ length: s.towns ?? 1 }, (_, k) => (k ? { ...t, x: t.x + 9, name: 'Fern Gap' } : t)),
    works: s.going ? [{ id: s.going[0], town: 0, start: 1, need: BUILD_WORK[s.going[0]], done: Q.of(BUILD_WORK[s.going[0]] * s.going[1], 100).toJSON(), was: '0/1', quick: true }] : [], keepsakes: s.keeps ?? [] };
  return { v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r };
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const s of SCENES) {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(s.name, 'PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: readFileSync(join(ROOT, 'play/game/verde.html'), 'utf8'), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode(save(s)));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back', { timeout: 4000 }).catch(() => { throw new Error(`${s.name}: the game turned the save away: ${realmProblem(save(s).realm!)}`); });
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForSelector('.screen.play');
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.waitForSelector('.play.town');
  for (const x of await page.$$('.notestack .close')) await x.click().catch(() => undefined);
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(OUT, `${s.name}.png`) });
  await page.context().close();
}
await browser.close();
