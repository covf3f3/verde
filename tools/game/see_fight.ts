/**
 * Verde · see how a battle moves (M3y): films the real battle screen, and pictures the choice of sides.
 *
 * Run:  npm run build:game -- dev && npx tsx tools/game/see_fight.ts <folder> [part of a name]
 * Out:  <name>-*.png (moments) and <name>.webm (the film; pull pictures from it with ffmpeg).
 */
import { createRequire } from 'node:module';
import { mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { slotsFrom } from '../../src/game/army';

const require = createRequire(import.meta.url), { chromium } = require('playwright'), { gameHtml } = require('./game_html.cjs'), OUT = process.argv[2], only = process.argv[3];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type Page = any;
interface Scene { name: string; army: Record<string, number>; unit: string; count: number; field?: string; skip?: string; rounds?: number }
const SCENES: Scene[] = [
  { name: 'marauder', army: { marauder: 2 }, unit: 'iron', count: 3 },
  { name: 'beetle', army: { beetle: 3 }, unit: 'newt', count: 9, field: 'pond' },
  { name: 'drone', army: { drone: 8 }, unit: 'wolf', count: 6 },
  { name: 'squirrel', army: { squirrel: 8, badger: 2 }, unit: 'goblin', count: 8, field: 'camp' },
  { name: 'golem', army: { badger: 4 }, unit: 'golem', count: 3, field: 'quarry' },
  { name: 'hydra', army: { drone: 6, beetle: 2 }, unit: 'hydra', count: 2, field: 'pond' },
];
const b = await chromium.launch();
for (const s of SCENES.filter((x) => !only || x.name.includes(only))) {
  const ctx = await b.newContext({ viewport: { width: 1024, height: 576 }, recordVideo: { dir: OUT, size: { width: 1024, height: 576 } } }), page: Page = await ctx.newPage(), t0 = Date.now();
  page.on('pageerror', (e: Error) => console.log(s.name, 'PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (r: { abort(): void }) => r.abort());
  await page.route('https://verde.test/', (r: { fulfill(o: object): void }) => r.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript(() => { (window as never as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', voices: 'device' }; });
  await page.goto('https://verde.test/');
  await page.evaluate(({ start, monster, field }: { start: object; monster: object; field?: string }) => (window as never as { __VERDE_TEST: { battle(o: object, m: object, f?: string): void } }).__VERDE_TEST.battle(start, monster, field), { start: { army: slotsFrom(s.army).slots, luck: { good: 0, bad: 0 } }, monster: { unit: s.unit, count: s.count }, field: s.field });
  await page.waitForSelector('.fightbox');
  const ready = async () => { for (let calm = 0; calm < 4;) { await page.waitForTimeout(150); calm = await page.evaluate(() => (!document.querySelector('.fightbox.busy, .fmath, .fwin, .funit.walking, .funit.flying') && Array.from(document.querySelectorAll<HTMLButtonElement>('.fbtop button')).some((x) => /Skip/.test(x.textContent!) && !x.disabled)) || !!document.querySelector('.fover')) ? calm + 1 : 0; } }, shot = (n: string) => page.screenshot({ path: join(OUT, `${s.name}-${n}.png`) });
  await ready();
  const said: string[] = [];
  for (let turn = 1; turn <= (s.rounds ?? 4) && !(await page.$('.fover')); turn++) {
    const at = await page.$('.fhex.ftarget.melee, .fhex.ftarget.shot');
    if (!at) { await page.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(300); await ready(); continue; }
    if (await page.$('.ftside')) {
      const box = (await (await page.$('.fhex.ftarget.many'))!.boundingBox())!;
      for (const [k, x, y] of [['right', 0.86, 0.5], ['lowerleft', 0.2, 0.68], ['middle', 0.5, 0.5]] as const) { await page.mouse.move(box.x + box.width * x, box.y + box.height * y); await page.waitForTimeout(80); await shot(`${turn}-point-${k}`); }
      await page.click('.ftside'); await page.waitForTimeout(150); await shot(`${turn}-sides`);
      said.push(...await page.$$eval('.fsidebtns button', (xs: Element[]) => xs.map((x) => (x as HTMLElement).innerText.replace(/\s+/g, ' '))));
      console.log(s.name, 'panel fits:', await page.$eval('.fpanel', (e: Element) => e.scrollHeight <= e.clientHeight + 1));
      const btn = (await page.$$('.fsidebtns button')).at(turn % 2 ? -1 : 0)!; // the far side, then the suggested one
      console.log(s.name, `turn ${turn} at ${((Date.now() - t0) / 1000).toFixed(1)} s:`, (await btn.innerText()).replace(/\s+/g, ' '));
      await btn.click();
    } else { console.log(s.name, `turn ${turn} at ${((Date.now() - t0) / 1000).toFixed(1)} s`); await page.click('.ftbtn:not([disabled])'); }
    await page.waitForTimeout(300); await ready();
  }
  console.log(s.name, 'sides:', [...new Set(said)].join(' | '));
  const v = page.video()!; await ctx.close(); renameSync(await v.path(), join(OUT, `${s.name}.webm`));
}
await b.close();
