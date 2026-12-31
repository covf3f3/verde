/**
 * Verde · look at the events' pictures on screen (M2p): the opening, the problem with the picture's middle beside
 * it, a miss, and the ending, for every painted event (it can't fail; the game test checks the rules).
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_events.ts <folder> [part of a name]
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { SkillId } from '../../src/math/problem';
import type { RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { toCode, type SaveData } from '../../src/game/save';
import { PAINTED } from '../../src/game/eventart';
import { eventSkills } from '../../src/game/tales';

const { chromium } = createRequire(import.meta.url)('playwright');
const { media } = createRequire(import.meta.url)('../media.cjs'); // the events' pictures, from the commit that holds them (M5a)
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2], want = (n: string) => n.includes(process.argv[3] ?? '');
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
type Probe = { entry: string; answer: { display: string }; traps?: { value: string }[]; choices: { correct: boolean }[] };
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const id of Object.keys(PAINTED)) for (const [k, skill] of (id === 'chekhovsky' ? ['reading' as SkillId] : (eventSkills(id) as SkillId[])).entries()) {
  const name = `${id}-${skill}`, rung = Number(process.argv[4] ?? [3, 2, 4, 1][k % 4]); // a step of your own as the third word
  if (!want(name)) continue;
  const r0 = foundTown(newRealm(ruler, 1766070000000 + k * 7919), ruler, 'Clover Hollow');
  const skills = Object.fromEntries((['read', 'addsub', 'round', 'cmp', 'p10', 'pv', 'fadd', 'fest', 'mulw', 'divd', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv'] as SkillId[]).map((s) => [s, { rung: ['read', 'round', 'p10', 'pv', 'fest'].includes(s) ? Math.min(4, rung) : rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: 5, rung, outcome: 'first' as const }] }]));
  const towns = Array.from({ length: Number(process.env.TOWNS ?? 1) }, (_, i) => ({ ...r0.towns[0], x: r0.towns[0].x + 9 * i, name: ['Clover Hollow', 'Thistledown', 'Marigold Mill', 'Fernbrook'][i % 4] })); // TOWNS=4: a prize for each (M4f)
  const realm = { ...r0, towns, day: 8, harvest: 'done', wood: 9, stone: 6, gold: Q.int(14).toJSON(), food: Q.int(30).toJSON(), skills, event: { id, state: 'waiting', ...(id === 'chekhovsky' ? {} : { skill }) }, ...(id === 'goblin-king' ? { day: 20 } : {}) } as Realm;
  const bad = realmProblem(JSON.parse(JSON.stringify(realm)));
  if (bad) throw new Error(`${name}: ${bad}`);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(name, 'PAGE ERROR', e.message));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', today: '2027-02-12' }; });
  await page.route(/jsdelivr/, (route: { abort(): void; fulfill(o: object): void; request(): { url(): string } }) => { const f = /@[^/]+\/(play\/events\/.+)$/.exec(route.request().url()); if (f) route.fulfill({ body: readFileSync(media(f[1])), contentType: 'image/webp' }); else route.abort(); });
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: 8, realm } as SaveData));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back');
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  /** Take the picture, and say so if anything runs off the stage, scrolls, or lies on the art. */
  const shot = async (part: string) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT, `${name}-${part}.png`) });
    const bad = await page.evaluate(() => {
      const st = document.getElementById('stage')!.getBoundingClientRect(), k = st.width / 1024, out: string[] = [];
      const pic = document.querySelector('.evpic')?.getBoundingClientRect();
      for (const el of Array.from(document.querySelectorAll('.screen *'))) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height && ((r.right - st.left) / k > 1025 || (r.bottom - st.top) / k > 577)) out.push(`off the stage: ${el.className || el.tagName}`);
        if (pic && r.width && !el.closest('.evpic, .evglow, .evview') && !el.querySelector('.evpic') && r.top < pic.bottom - 1 && r.left < pic.right && r.right > pic.left) out.push(`on the art: ${el.className || el.tagName}`);
      }
      for (const sel of ['.card .main', '.evwords', '.evline', '.evside']) { const m = document.querySelector(sel); if (m && m.scrollHeight > m.clientHeight + 1) out.push(`${sel} scrolls ${m.scrollHeight - m.clientHeight}`); }
      const p = pic ? ` picture ${Math.round(pic.width / k)}x${Math.round(pic.height / k)}` : '';
      return [out.slice(0, 4).join('; '), p];
    });
    if (bad[0]) console.log(`${name}-${part}:${bad[1]} ${bad[0]}`);
    else if (process.argv[3]) console.log(`${name}-${part}:${bad[1]} ok`);
  };
  await page.waitForSelector('.evopen .evpic img');
  if (k === 0) await shot('1-open');
  await page.waitForTimeout(400);
  await page.click('.evopen .go');
  await page.waitForSelector('.cardwrap2');
  if (id === 'chekhovsky') {
    await shot('3-problem');
    const { right, order } = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { reading: { right: number; order: number[] } } }).__VERDE_TEST.reading);
    await page.click(`.choice >> nth=${order.findIndex((o: number) => o !== right)}`);
    await shot('4-miss');
    await page.click(`.choice >> nth=${order.indexOf(right)}`);
    await shot('5-proof');
    await page.waitForTimeout(400);
    await page.click('.go:visible');
    await page.waitForSelector('.evend .pay');
    await shot('6-end');
    await page.context().close();
    continue;
  }
  if (await page.$('.pinboard')) {
    const { right } = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { pins: { right: number[] } } }).__VERDE_TEST.pins);
    for (const [i, at0] of right.entries()) { const b = (await (await page.$('.pinboard svg'))!.boundingBox())!, at = Math.max(0, Math.min(100, at0 + [5, -14][i])); await page.mouse.click(b.x + (b.width * (40 + 5.6 * at)) / 640, b.y + b.height * 0.5); }
    await shot('2-line');
    await page.click('.pinbox .go');
  }
  await shot('3-problem');
  const p: Probe = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { problem: Probe } }).__VERDE_TEST.problem);
  const put = async (v: string) => { const q = Q.parse(v)!, f = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(q.toMixed()); if (p.entry === 'fraction') { await page.fill('.fbox.w', f ? f[1] ?? '' : q.toMixed()); await page.fill('.fbox.n', f ? f[2] : ''); await page.fill('.fbox.d', f ? f[3] : ''); } else await page.fill('.answer', q.toDecimal().replace(/,/g, '')); await page.click('button:has-text("Check")'); };
  const sort = (p as unknown as { sort?: { cards: { lane: number }[] } }).sort;
  const answer = async (right: boolean) => { if (sort) { for (const [k, c] of sort.cards.entries()) await page.click(`.sortrow >> nth=${k} >> .slot >> nth=${right || k ? c.lane : (c.lane + 1) % 3}`); await page.click('.sortside button:has-text("Check")'); } else if (p.entry === 'choice') await page.click(`.choice >> nth=${p.choices.findIndex((c) => c.correct === right)}`); else await put(right ? p.answer.display : p.traps![0].value); };
  await answer(false);
  await shot('4-miss');
  for (let k = 0; k < 4 && (await page.$('.fcask')); k += 1) { await page.click('.fcbtn >> nth=0'); if (!(await page.$('.fcask'))) await shot('4b-chart'); } // the class flowchart, to its end (M3k)
  await answer(true);
  await page.waitForSelector('.result .pay, .tohappened');
  if (await page.$('.tohappened')) { await page.waitForTimeout(400); await shot('4c-drawn'); await page.click('.tohappened'); await page.waitForSelector('.result .pay'); } // the math's picture first (M3v)
  await shot('5-end');
  await page.context().close();
}
await browser.close();
