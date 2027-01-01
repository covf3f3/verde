/**
 * Verde · see the pop-up book (M5, popup.ts): each of its seven scenes as it opens, built, and with the words up.
 *
 * Run:  npx tsx tools/game/see_popup.ts <folder> [scene part] [film]     film: a picture every 150 ms, to watch it open
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = process.argv[2], ONLY = process.argv[3] ?? '', FILM = process.argv[4] === 'film';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const id of ['summer', 'moon', 'aurora', 'mist', 'nectar', 'toll', 'winter'].filter((x) => x.includes(ONLY))) {
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, deviceScaleFactor: 1.5, reducedMotion: 'no-preference' })).newPage();
  page.on('pageerror', (e: Error) => console.log(id, 'PAGE ERROR', e.message));
  if (!process.env.NET) await page.route(/jsdelivr/, (route: { abort(): void; fulfill(o: object): void; request(): { url(): string } }) => { const f = /play\/popup\/.*$/.exec(route.request().url())?.[0]; if (f && existsSync(f)) route.fulfill({ body: readFileSync(f), contentType: 'image/avif', headers: { 'access-control-allow-origin': '*' } }); else route.abort(); }); // the pictures as they are here, before they're committed
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none' }; });
  await page.goto('https://verde.test/');
  await page.waitForTimeout(500);
  await page.evaluate((x: string) => (window as unknown as { __VERDE_TEST: { popup(x: string): void } }).__VERDE_TEST.popup(x), id);
  await page.waitForTimeout(700); await page.evaluate((x: string) => (window as unknown as { __VERDE_TEST: { popup(x: string): void } }).__VERDE_TEST.popup(x), id); // again, now that its pictures are in
  const t0 = Date.now(), at = async (ms: number, name: string) => { const left = t0 + ms - Date.now(); if (left > 0) await page.waitForTimeout(left); await page.screenshot({ path: join(OUT, `pop-${id}-${name}.png`) }); };
  if (FILM) for (let k = 0; k < 66; k++) await at(150 * k, String(k).padStart(2, '0'));
  else for (const [ms, name] of [[250, '1-shut'], [900, '2-opens'], [1750, '3-first'], [3000, '4-stands'], [4300, '5-star']] as [number, string][]) await at(ms, name);
  await at(6600, '6-whole'); // the whole window, nothing on it
  await at(9800, '7-words');
  await page.context().close();
}
await browser.close();
