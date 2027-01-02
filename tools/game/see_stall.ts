/**
 * Verde · Hank's stall and what he says around it, in every way a visit can end, and with every line he can say on the way (M5i).
 * It finds words that don't fit their box, which a look at one ending missed [Sean 1/2/2027: "Hank's message in the market after finishing the sort game overflows"].
 *
 * Run:  npm run build:game -- dev && npx tsx tools/game/see_stall.ts <folder> [name part]     (exits 1 when something runs over)
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { RulerChoice, TalentId } from '../../src/game/data';
import { newInsight } from '../../src/game/insight';
import { KINDS, newPlans } from '../../src/game/plans';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { toCode, type SaveData } from '../../src/game/save';
import { Q, setToday } from '../../src/math';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const TODAY = '2027-02-16';
setToday(TODAY);
const talents: Record<string, TalentId[]> = { plain: ['wayfinder', 'sage', 'beloved'], tongue: ['silver-tongue', 'sage', 'beloved'] };
const browser = await chromium.launch();
let bad = 0;
/** Words that run past the box they sit in, or buttons past the stage. */
const over = (page: any): Promise<string[]> => page.evaluate(() => {
  const out: string[] = [], box = (e: Element) => e.getBoundingClientRect(), stage = box(document.querySelector('#stage')!);
  for (const [inner, outer] of [['.carthead > *, .carthead .cartend > *', '.carthead'], ['.markethead *', '.markethead'], ['.bcards.three .bcard > *', '.bcard']] as const) for (const e of Array.from(document.querySelectorAll(inner))) {
    const b = box(e), o = box(e.closest(outer)!);
    if (b.width && (b.top < o.top - 1 || b.bottom > o.bottom + 1 || b.left < o.left - 1 || b.right > o.right + 1)) out.push(`${e.tagName}.${e.className}: ${(e.textContent ?? '').slice(0, 50)}`);
  }
  for (const e of Array.from(document.querySelectorAll('#stage button, .markethead *, .toast, .toast *'))) { const b = box(e); if (b.width && (b.bottom > stage.bottom + 1 || b.right > stage.right + 1 || b.left < stage.left - 1)) out.push(`off the stage: ${(e.textContent ?? '').slice(0, 40)}`); }
  const head = document.querySelector('.markethead'), cards = document.querySelector('.bcards.three');
  if (head && cards && box(head).bottom > box(cards).top + 1) out.push('the head covers the cards');
  return [...new Set(out)];
});
/** One visit. `misses`: 0, 1 or 2 wrong trays for the last order; `step`: the story-plan step it's on, one right answer from passing it. */
async function visit(name: string, who: keyof typeof talents, misses: number, step: number, arena = false): Promise<void> {
  if (!name.includes(process.argv[3] ?? '')) return;
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: talents[who] };
  let r: Realm = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
  const t = r.towns[0], plans = newPlans();
  r = { ...r, day: 44, harvest: 'none', event: null, gold: Q.int(30).toJSON(), ...(misses ? {} : { insight: { ...newInsight(), right: [9, 0] } }), wood: 40, stone: 30, food: Q.int(60).toJSON(), towns: [{ ...t, citizens: 9, built: [...t.built, 'farm', 'market'] }],
    plans: { ...plans, carts: [1, 0, 0], cart: { day: 40, gold: false }, skill: { ...plans.skill, rung: step, seen: 20, onRung: 6, upStreak: 2, history: Array.from({ length: 6 }, () => ({ rung: step, outcome: 'first' as const, at: 1766070000000 })) } } } as Realm;
  const problem = realmProblem(JSON.parse(JSON.stringify(r))); if (problem) throw new Error(`${name}: ${problem}`);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => { bad++; console.log('PAGE ERROR', e.message); });
  await page.addInitScript('window.__name = (f) => f;'); // esbuild names the functions in over()
  await page.addInitScript((today: string) => { (window as any).__VERDE_TEST = { party: 'none', songs: 'none', everything: true, today, voices: 'device', checks: 'none', raids: 'none', neighbors: 'none', eventPlan: {} }; }, TODAY);
  await page.route(/jsdelivr/, (route: any) => route.abort());
  await page.route('https://verde.test/', (route: any) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r } as unknown as SaveData));
  await page.click('text=⬇ Load'); await page.waitForSelector('text=is back'); await page.click('text=Back to the title');
  const look = async (part: string): Promise<void> => { await page.waitForTimeout(1300); const o = await over(page); if (o.length) bad++; console.log(`${name} · ${part}: ${o.length ? `RUNS OVER: ${o.join(' | ')}` : 'fits'}`); await page.screenshot({ path: join(OUT, `${name}-${part}.png`) }); };
  if (arena) { await page.click('.titlepanel .arenabtn'); await page.click('.arcard.stall'); }
  else {
    await page.click('.realm .go'); await page.waitForSelector('.play.town, .play.island', { timeout: 9000 }).catch(async (e: Error) => { await page.screenshot({ path: join(OUT, 'stuck.png') }); throw e; });
    for (const c of await page.$$('.notestack .close')) await c.click().catch(() => undefined);
    if (!(await page.$('.play.town'))) await page.click('.gotown');
    await page.waitForSelector('.play.town'); await page.click('.gomarket');
  }
  await page.waitForSelector('.cartboard');
  const kinds: string[] = await page.evaluate(() => (window as any).__VERDE_TEST.carts);
  const trays: string[] = await page.$$eval('.bay', (es: HTMLElement[]) => es.map((e) => e.dataset.cart!)), put = async (k: number, kind: string) => { await page.click(`[data-piece="${k}"]`); await page.click(`.bay[data-cart="${kind}"]`); await page.waitForTimeout(250); };
  if (name === 'first') { // every line he can say on the way, in the bar as it stands
    await put(0, trays.find((x) => !kinds.includes(x))!);
    for (const [k, K] of Object.entries(KINDS)) for (const line of [`Order 3: ${K.miss}`, `Hank put out order 3. ${K.name}: ${K.line}`]) {
      const o: string[] = await page.evaluate((s: string) => { document.querySelector('.carthead .planline')!.textContent = s; }, line).then(() => over(page));
      if (o.length) { bad++; console.log(`on the way · ${k}: RUNS OVER: ${line}`); await page.screenshot({ path: join(OUT, `way-${k}.png`) }); }
    }
    await page.reload(); await page.waitForSelector('.titlepanel'); await page.click('.realm .go'); await page.waitForSelector('.play.town, .play.island'); if (!(await page.$('.play.town'))) await page.click('.gotown');
    await page.click('.gomarket'); await page.waitForSelector('.cartboard');
  }
  await put(0, kinds[0]); await put(1, kinds[1]);
  for (let k = 0; k < misses; k++) await put(2, trays.find((x) => !kinds.includes(x))!);
  if (misses < 2) await put(2, kinds[2]);
  await page.waitForSelector('.cartgo');
  await look('end');
  if (!arena) { await page.click('.cartgo'); await page.waitForSelector('.bcards'); await look('market'); }
  await page.context().close();
}
await visit('first', 'plain', 0, 1); // and a step passed
await visit('first-no-step', 'plain', 0, 5);
for (const step of [1, 2, 3, 4, 5]) await visit(`tongue-step${step}`, 'tongue', 0, step);
await visit('second', 'plain', 1, 2);
await visit('missed', 'plain', 2, 2);
await visit('arena-first', 'plain', 0, 2, true);
await visit('arena-missed', 'plain', 2, 2, true);
await browser.close();
console.log(bad ? `${bad} to fix` : 'Everything fits.');
process.exit(bad ? 1 : 0);
