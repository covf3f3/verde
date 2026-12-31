/**
 * Verde · Look What I Can Do (M4b1): pictures of the plants page and of one skill's steps, for a new student, one a few weeks in and
 * one with every count at its longest. Says when anything runs off the stage or lies over anything else, which is what Sean's
 * screenshots showed on 12/29: the trophies button lay on the row of counts, and the row ran off the edge.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_growth.ts <folder> [name part]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RulerChoice } from '../../src/game/data';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { newGuide } from '../../src/game/guide';
import { toCode, type SaveData } from '../../src/game/save';
import { KEEPSAKES } from '../../src/game/rewards';
import { TROPHIES } from '../../src/game/trophies';
import { newInsight } from '../../src/game/insight';
import { newPins } from '../../src/game/pins';
import { sites } from '../../src/game/realm';
import { play } from '../launcher/fake_google';
import { drummed } from './madeup';
import { FACT_STEPS } from '../../src/game/facts';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = process.argv[2], ONLY = process.argv[3] ?? '';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(resolve(OUT), { recursive: true });
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Bartholomew', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'drillmaster', 'beloved'] };
const base = foundTown(newRealm(ruler, 1766070000000 + 3 * 7919), ruler, 'Clover Hollow');
const longest = (Object.keys(KEEPSAKES) as (keyof typeof KEEPSAKES)[]).sort((a, b) => KEEPSAKES[b].title.length - KEEPSAKES[a].title.length)[0];
const trophies = (n: number): Realm['trophies'] => Object.fromEntries(TROPHIES.slice(0, n).map((t, k) => [t.id, [1798000000000 + k * 1000, 1]]));
const learned = play(40, 21, () => 0.95), some = play(12, 5, () => 0.8);
const spots = (n: number) => { const s = sites(base).slice(0, n); return s.map((h) => h.y * 144 + h.x); };
const counts = (caught: number, close: number): Partial<Realm> => ({ insight: { ...newInsight(), wrong: [caught, 0] }, pins: { ...newPins(1), n: close, close } });
const grown = (x: Realm): Partial<Realm> => ({ math: x.math, tally: x.tally, steps: x.steps, dayMoves: x.dayMoves });
const kinds: Record<string, Realm> = {
  new: { ...base, day: 2, guide: newGuide(), trophies: trophies(1) },
  some: { ...base, ...grown(some), day: 24, trophies: trophies(9), facts: drummed(70, 24), wins: { mulw: [2, 0, 0] }, ...counts(1, 3), claimed: spots(2) } as Realm,
  most: { ...base, ...grown(learned), keepsakes: [longest], title: longest, tally: { ...learned.tally, cmp: [[3000, 0, 0, 0, 0]] }, day: 1204, trophies: trophies(99), facts: { ...drummed(400, 90), steps: Array(FACT_STEPS).fill(1799000000000) }, wins: { mulw: [88, 0, 0], addsub: [40, 0, 0] }, ...counts(112, 143), claimed: spots(14), towns: Array.from({ length: 12 }, (_, i) => ({ ...base.towns[0], x: base.towns[0].x + i * 9, name: `Clover Hollow ${i}`, citizens: 40 })) } as Realm,
};
const browser = await chromium.launch();
let faults = 0;
for (const [name, r0] of Object.entries(kinds)) {
  if (!name.includes(ONLY)) continue;
  const r = { ...r0, harvest: 'none', news: [], event: null } as Realm, bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(`${name}: ${bad}`);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => { faults++; console.log('PAGE ERROR', e.message); });
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', today: '2027-02-12' }; });
  await page.addInitScript('window.__name = (f) => f'); // tsx names the functions it sends to the page
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r } as SaveData));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back');
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.click('[aria-label^="Look what I can do"]');
  await page.waitForSelector('.skillgrid');
  const shot = async (label: string) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT, `${name}-${label}.png`) });
    const said: string[] = await page.evaluate(() => {
      const st = document.getElementById('stage')!.getBoundingClientRect(), out: string[] = [], words = (e: Element) => (e.textContent ?? '').trim().slice(0, 30);
      const each = Array.from(document.querySelectorAll('.growthbody h2, .growthbody .titlebtn, .trophybtn, .realmstrip span, .pagehead .lead, .unitpages .pill, .skillcard, .steprow')).filter((e) => !e.closest('.steplist'));
      const box = (e: Element) => e.getBoundingClientRect();
      for (const e of each) { const b = box(e); if (b.right > st.right + 1 || b.left < st.left - 1) out.push(`runs off: ${words(e)}`); }
      each.forEach((a, i) => each.slice(i + 1).forEach((b) => { if (a.contains(b) || b.contains(a)) return; const p = box(a), q = box(b); if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`overlap: ${words(a)} / ${words(b)}`); }));
      const foot = document.querySelector('.play.growth footer.bar')?.getBoundingClientRect();
      if (foot) for (const e of Array.from(document.querySelectorAll('.steprow'))) if (box(e).bottom > foot.top + 1) out.push(`under the bottom bar: ${words(e)}`);
      for (const e of Array.from(document.querySelectorAll('.stepstar'))) if (e.scrollWidth > e.clientWidth + 1) out.push(`too wide: ${words(e)}`);
      for (const e of Array.from(document.querySelectorAll('.skillcard .stars'))) if (e.scrollWidth > e.clientWidth + 1) out.push(`stars too wide: ${words(e.closest('.skillcard')!)}`);
      return out;
    });
    for (const x of said) { faults++; console.log(`${name}-${label}: ${x}`); }
  };
  await shot('plants');
  await page.click('.skillcard:not(.closed)');
  await page.waitForSelector('.steplist');
  await shot('steps');
  await page.click('.backbtn');
  if (await page.$('.factcard')) { await page.click('.factcard'); await page.waitForSelector('.steplist'); await shot('facts'); }
  await page.context().close();
}
await browser.close();
console.log(faults ? `${faults} to fix` : 'nothing runs off or overlaps');
process.exit(faults ? 1 : 0);
