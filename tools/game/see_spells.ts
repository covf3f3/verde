/**
 * Verde · see spells and Wait in a battle (M2t), to check by eye: the button, the spell list, picking a group,
 * every cast as it happens, a dizzy group's missed turn, and waiting. The real battle screen, opened by the
 * game's own test hook (it can't fail).
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_spells.ts <folder>
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { slotsFrom } from '../../src/game/army';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), KNOWN = ['thornskin', 'rally', 'lightning', 'befuddle'];
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof browser.newContext>>['newPage']>>;

async function open(casting: number, army: Record<string, number>, unit: string, count: number, field: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 } })).newPage();
  page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none' }; });
  await page.goto('https://verde.test/');
  await page.evaluate((o: { start: object; monster: object; field: string }) => (window as unknown as { __VERDE_TEST: { battle(o: object, m: object, f: string): void } }).__VERDE_TEST.battle(o.start, o.monster, o.field),
    { start: { army: slotsFrom(army).slots, luck: { good: 0, bad: 0 }, magic: { known: KNOWN, casting, mana: 40 } }, monster: { id: 9, kind: 'lair', unit, count, x: 5, y: 5 }, field });
  await page.waitForSelector('.fightbox');
  await page.waitForTimeout(500);
  return page;
}
const shot = (page: Page, name: string) => page.screenshot({ path: join(OUT, `${name}.png`) });
/** The army's turn again: nothing is moving. */
const myTurn = (page: Page) => page.waitForSelector('.fcast:not([disabled])', { timeout: 60000 });

const p = await open(24, { drone: 5, wolf: 3 }, 'newt', 8, 'pond');
await shot(p, '01-start');
await p.click('.fcast');
await shot(p, '02-list');
await p.click('[data-spell="rally"]');
await p.waitForTimeout(700);
await shot(p, '03-rally');
await myTurn(p);
await shot(p, '04-after-rally');
await p.click('.fcast');
await shot(p, '05-list-one-a-round');
await p.click('.fback');
await p.click('.fwaitbtn');
await p.waitForTimeout(200);
await shot(p, '06-waited');
await myTurn(p);
await p.click('.ftbtn:not([disabled]), .fhex.reach');
await myTurn(p);
while ((await p.evaluate(() => (window as unknown as { __VERDE_TEST: { fight: { round: number } } }).__VERDE_TEST.fight.round)) < 2) { await p.click('button:has-text("Skip")'); await p.waitForTimeout(60); await myTurn(p); }
await p.click('.fcast');
await p.click('[data-spell="befuddle"]');
await p.waitForTimeout(150);
await shot(p, '07-pick-a-group');
await p.click('.ftbtn');
await p.waitForTimeout(700);
await shot(p, '08-befuddle');
await myTurn(p);
await shot(p, '09-dizzy');
for (let k = 0; k < 40 && !(await p.$('.fsay')); k++) { const b = await p.$('button:has-text("Skip"):not([disabled])'); if (b) await b.click(); await p.waitForTimeout(100); }
await shot(p, '10-missed-turn');
await p.context().close();

const q = await open(12, { squirrel: 6 }, 'golem', 3, 'quarry');
await q.click('.fcast');
await q.click('[data-spell="lightning"]');
await q.click('.ftbtn');
for (let k = 1; k <= 7; k++) { await q.waitForTimeout(500); await shot(q, `11-lightning-${k}`); }
await myTurn(q);
await q.click('button:has-text("Auto-battle")');
await q.waitForTimeout(500);
await shot(q, '12-auto');
await q.context().close();

const s = await open(4, { drone: 3 }, 'mushroom', 6, 'ring');
await s.click('.fcast');
await shot(s, '13-little-casting');
await s.click('[data-spell="thornskin"]');
await s.waitForTimeout(700);
await shot(s, '14-thornskin');
await myTurn(s);
await s.click('.fcast');
await shot(s, '15-casting-used-up');
await browser.close();
