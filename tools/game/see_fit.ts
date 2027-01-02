/**
 * Verde · does the hint fit after a miss? Opens every skill's card at Hank's and in an event, on every step, with several sets of
 * numbers and the calculator on, misses it with each known wrong answer (one card each), and answers the flowchart if it's there. Prints every card where
 * a student would have to scroll to read the hint, with its picture, and how often each smaller size was needed (fitHelp).
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_fit.ts <folder> [skill,skill] [sets of numbers]   (ALL=1: a picture of every card)
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { SkillId } from '../../src/math/problem';
import type { RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { foundTown, newMagic, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { slotsFrom } from '../../src/game/army';
import { toCode, type SaveData } from '../../src/game/save';
import { EVENTS } from '../../src/game/events';
import { eventSkills } from '../../src/game/tales';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'drillmaster', 'beloved'] };
const ALL: SkillId[] = ['read', 'addsub', 'round', 'p10', 'pv', 'fadd', 'mulw', 'divd', 'share', 'fmul', 'farea', 'fword', 'udiv'];
const SKILLS = process.argv[3] ? (process.argv[3].split(',') as SkillId[]) : ALL, SETS = Number(process.argv[4] ?? 3);
const HANK: SkillId[] = ['addsub', 'pv', 'p10', 'divd', 'share', 'fmul', 'farea', 'fword', 'udiv'];

function realm(rung: number, first: SkillId, k: number): Realm {
  const r0 = foundTown(newRealm(ruler, 1766070000000 + k * 7919), ruler, 'Clover Hollow'), t = r0.towns[0];
  const top = (s: SkillId) => Math.min(rung, ['read', 'round', 'p10', 'pv', 'fest'].includes(s) ? 4 : 5);
  const skills = Object.fromEntries([...ALL, 'cmp' as const, 'fest' as const, 'scale' as const].map((s) => [s, { rung: top(s), upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: s === first ? 1 : 5, rung: top(s), outcome: 'first' as const }] }]));
  return { ...r0, day: 8, harvest: 'done', event: null, wood: 9, stone: 6, gold: Q.int(14).toJSON(), food: Q.int(30).toJSON(), skills, army: slotsFrom({ drone: 4 }).slots,
    towns: [{ ...t, built: ['hall', 'farm', 'market'] }], traded: { day: 8, kinds: [], ...(HANK.includes(first) ? { asks: { wood: first, stone: first, food: first } } : {}) }, magic: { ...newMagic(), mana: 40, known: ['golden-pollen'] },
    teacher: { open: [], closed: [], calculator: true, autoRead: false, noChecks: true } } as Realm; // the calculator's button is the tightest case
}
type Probe = { entry: string; sort?: object; ask: string; answer: { display: string }; traps?: { value: string }[]; choices?: { label: string; correct: boolean }[] };
const browser = await chromium.launch(), html = gameHtml();
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof browser.newContext>>['newPage']>>;
async function open(r: Realm): Promise<Page> {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(bad);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', today: '2027-02-12' }; });
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: html, contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r } as SaveData));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back');
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForSelector('.screen.play');
  return page;
}
const problem = (page: Page) => page.evaluate(() => (window as unknown as { __VERDE_TEST: { problem: Probe } }).__VERDE_TEST.problem) as Promise<Probe>;
const snug = [0, 0, 0, 0];
let cards = 0, bad = 0;
for (const skill of SKILLS) for (const rung of [1, 2, 3, 4, 5]) for (const where of ['event', 'hank'] as const) for (let set = 0; set < SETS; set += 1) {
  if ((rung === 5 && ['read', 'round', 'p10', 'pv'].includes(skill)) || (where === 'hank' && !HANK.includes(skill))) continue;
  const ids = EVENTS.map((e) => e.id).filter((id) => eventSkills(id).includes(skill)), base = realm(rung, skill, rung * 31 + set * 101 + skill.length);
  for (let k = 0, n = 1; k < n && k < 4; k += 1) {
    const page = await open(where === 'event' ? { ...base, event: { id: ids[(rung * 3 + set * 7) % ids.length], state: 'waiting', skill } } : base);
    if (where === 'hank') {
      if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
      await page.click('.gomarket');
      await page.click(`[data-trade="${['wood', 'sell-stone', 'food'][set % 3]}"]`);
    }
    await page.waitForSelector('.cardwrap2');
    if (await page.$('.pinboard')) { const rs = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { pins: { right: number[] } } }).__VERDE_TEST.pins.right); for (const x of rs) { const b = (await (await page.$('.pinboard svg'))!.boundingBox())!; await page.mouse.click(b.x + (b.width * (40 + 5.6 * x)) / 640, b.y + b.height * 0.5); } await page.click('.pinbox .go'); }
    await page.waitForTimeout(80);
    if (!(await page.isVisible('.answerrow, .choices, .sortboard'))) { console.log(`${where}-${skill}-${rung}-${set}: no answer box`); await page.screenshot({ path: join(OUT, `none-${where}-${skill}-${rung}-${set}.png`) }); await page.context().close(); break; }
    const p = await problem(page), pickOne = p.entry === 'choice' && !p.sort, values = pickOne ? p.choices!.filter((c) => !c.correct).map((c) => c.label) : [...new Set((p.traps ?? []).map((t) => t.value))];
    if (p.sort || !values.length) { await page.context().close(); break; }
    n = values.length;
    if (pickOne) { const n1 = p.choices!.findIndex((c) => c.label === values[k]); await page.click(`.choices button >> nth=${n1}`); } else {
    const q = Q.parse(values[k])!, f = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(q.toMixed());
    if (p.entry === 'fraction') { await page.fill('.fbox.w', f ? f[1] ?? '' : q.toMixed()); await page.fill('.fbox.n', f ? f[2] : ''); await page.fill('.fbox.d', f ? f[3] : ''); } else await page.fill('.answer', q.toDecimal().replace(/,/g, ''));
    await page.click('button:has-text("Check")'); }
    await page.waitForSelector('.missrow');
    for (let a = 0; a < 4 && (await page.$('.fcask')); a += 1) await page.click('.fcbtn >> nth=0');
    await page.waitForTimeout(60);
    const at = await page.evaluate(() => { const m = document.querySelector('.card .main')!, c = m.classList; return { over: m.scrollHeight - m.clientHeight, size: c.contains('snug3') ? 3 : c.contains('snug2') ? 2 : c.contains('snug1') ? 1 : 0 }; });
    cards += 1; snug[at.size] += 1;
    const name = `${where}-${skill}-${rung}-${set}-${k}`;
    if (at.over > 2) { bad += 1; console.log(`${name}: scrolls by ${at.over}  (${p.ask.slice(0, 60)}… answered ${values[k]})`); }
    if (at.over > 2 || at.size === 3 || process.env.ALL) await page.screenshot({ path: join(OUT, `${name}.png`) });
    await page.context().close();
  }
}
console.log(`${cards} misses: ${bad} scroll. Sizes: full ${snug[0]}, one smaller ${snug[1]}, two ${snug[2]}, three ${snug[3]}.`);
await browser.close();
