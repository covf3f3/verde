/**
 * Verde · look at the class dashboard the way a teacher opens it (M4a): the page the built ClassBook.gs makes, with the made-up class.
 * Says if a page runs off sideways or throws.
 *
 * Run:  npx tsx tools/launcher/see_dash.ts <folder> [width, 1280] [light|dark]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { book } from './fake_google';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2], W = Number(process.argv[3] ?? 1280), theme = process.argv[4] === 'dark' ? 'dark' : 'light';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const b = book(), browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: W, height: 760 }, colorScheme: theme })).newPage(), wrong: string[] = [];
page.on('pageerror', (e: Error) => wrong.push(e.message));
await page.route('**://fonts.googleapis.com/**', (r: { abort(): void }) => r.abort());
await page.setContent(b.verdeDashPage_(b.VERDE_DEMO));
const shot = async (name: string) => { const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (over > 0) wrong.push(`${name} runs off by ${over}`); await page.screenshot({ path: join(OUT, `dash-${name}.png`), fullPage: true }); };
for (const [k, l] of [['1-glance', 'At a glance'], ['2-trends', 'Trends'], ['3-standards', 'Standards'], ['4-ahead', 'Looking ahead'], ['4b-goals', 'Goals'], ['5-mistakes', 'Mistakes'], ['5b-facts', 'Math facts'], ['6-student', 'One student']]) {
  await page.click(`nav button:has-text("${l}")`);
  if (k === '4-ahead') { await page.fill('#goal', '40'); await page.press('#goal', 'Enter'); }
  await shot(k);
}
await page.click('nav button:has-text("Math facts")'); await page.selectOption('#whose', 'birch'); await shot('5c-facts-one'); await page.selectOption('#whose', ''); await page.click('.facts td.star button'); await shot('5d-facts-pick');
await page.click('nav button:has-text("At a glance")'); await page.click('.seg button:has-text("First tries")'); await page.click('.pickbtn'); await page.click('.menu .chip:has-text("Unit 3")'); await page.click('.menu .btn');
await page.check('.tog input'); await shot('7-first-tries-unit-3-no-names');
await page.click('nav button:has-text("Trends")'); await page.click('.seg button:has-text("First tries")'); await page.hover('.chart svg', { position: { x: Math.min(500, W / 2), y: 120 } }); await shot('8-trend-first-tries');
await browser.close();
console.log(wrong.length ? wrong.join('\n') : 'Every page fits, and nothing threw.');
process.exit(wrong.length ? 1 : 0);
