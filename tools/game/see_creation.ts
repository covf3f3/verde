/**
 * Pictures of making a ruler's second step, and of changing the title and the voice on Your realm (M5h).
 *   npx tsx tools/game/see_creation.ts <folder>
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = process.argv[2] ?? '/tmp/creation';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1084, height: 602 } });
page.on('pageerror', (e: Error) => console.log('ERROR', e.message));
await page.addInitScript(() => { (window as any).__VERDE_TEST = { voices: 'device', endings: 'none' }; });
await page.route('http://verde.test/**', (r: any) => r.fulfill({ contentType: 'text/html', body: gameHtml() }));
await page.goto('http://verde.test/');
const shot = async (name: string): Promise<void> => {
  await page.waitForTimeout(250);
  const off = await page.evaluate(() => { const s = document.querySelector('#stage')!.getBoundingClientRect(); return Array.from(document.querySelectorAll('#stage button, #stage input, #stage .warn, #stage .tvnews')).filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.bottom > s.bottom + 1 || b.right > s.right + 1); }).map((e) => (e.textContent ?? '').slice(0, 30)); });
  console.log(name, off.length ? `RUNS OFF: ${off.join(' | ')}` : 'fits');
  await page.screenshot({ path: `${OUT}/${name}.png` });
};
await page.click('button:has-text("Plant a new realm")'); await page.click('footer .go');
await shot('1-nothing-picked');
await page.fill('#f-name', 'Marigold'); await page.fill('#f-realm', 'Mossmere'); await shot('2-only-names');
// The longest it can be.
await page.fill('#f-name', 'Wwwwwwwwwwwwww'); await page.fill('#f-realm', 'Mmmmmmmmmmmmmmmm'); await page.click('[data-title="Champion"]'); await shot('2b-longest'); await page.fill('#f-name', 'Marigold'); await page.fill('#f-realm', 'Mossmere');
await page.click('[data-title="Captain"]'); await page.click('[data-voice="john"]'); await shot('3-all-picked');
await page.click('footer .go'); await page.click('.people >> nth=0'); await page.click('footer .go'); await page.click('button:has-text("This ruler’s picks")'); await page.click('footer .go'); await shot('4-review');
await page.click('.plant'); await page.waitForTimeout(500); await shot('5-planted');
await page.click('text=🗺️ Go to the map'); await page.waitForSelector('.play.island');
for (const s of ['.newsbox button', '.toast button']) { const b = await page.$(s); if (b) await b.click().catch(() => undefined); }
const open = await page.$('.realmbtn, [aria-label^="Your realm"], button:has-text("Your realm")');
if (open) { await open.click(); await shot('6-realm'); await page.click('.tvopen'); await shot('7-changing'); await page.click('[data-title="Wizard"]'); await page.click('[data-voice="cori"]'); await shot('8-changed'); await page.click('.tvdone'); await shot('9-done'); }
else console.log('no way to Your realm found:', await page.$$eval('button', (b: Element[]) => b.map((x) => x.getAttribute('aria-label') ?? x.textContent)));
await browser.close();
