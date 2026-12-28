/**
 * Verde · look at every kind of advisor's work (M3a, Insight): right and wrong, on every step, called right and
 * called wrong, from the built game. Says when a card scrolls or runs off (it can't fail).
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_checks.ts <folder> [part of a name]
 *       names: <skill>-<step>-<good|bad>-<yes|no>, e.g. addsub-3-bad-no: wrong work, and the student says so.
 *       "favors": every favor's button, before and after, and the Insight panel.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { SkillId } from '../../src/math/problem';
import type { RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { SKILLS } from '../../src/math/skills';
import { BUILDINGS, foundTown, islandOf, newMagic, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { idx, sitesOf } from '../../src/game/island';
import { slotsFrom } from '../../src/game/army';
import { checkFor, newInsight, type InsightLog } from '../../src/game/insight';
import { castingProblem, claimProblem, foundationProblem, type At } from '../../src/game/mathmove';
import { orderAt } from '../../src/game/orders';
import { SPELLS } from '../../src/game/spells';
import { toCode, type SaveData } from '../../src/game/save';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sharp-ear', 'beloved'] };
const PLACES: Partial<Record<SkillId, 'hank' | 'claim' | 'found' | 'cast'>> = { addsub: 'hank', pv: 'hank', p10: 'claim', round: 'claim', mulw: 'found', fadd: 'cast' };

/** A realm on day 40 with everything open, all steps passed, and the ruler standing on a sawmill. */
function realm(first: SkillId, k: number, log: Partial<InsightLog>): Realm {
  const r0 = foundTown(newRealm(ruler, 1766070000000 + k * 7919), ruler, 'Clover Hollow'), t = r0.towns[0], isl = islandOf(r0), mill = sitesOf(isl).find((s) => s.kind === 'sawmill')!;
  const skills = Object.fromEntries((Object.keys(SKILLS) as SkillId[]).filter((s) => s !== 'divd').map((s) => [s, { rung: SKILLS[s].rungs.length, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: s === first ? 1 : 5, rung: SKILLS[s].rungs.length, outcome: 'first' as const }] }]));
  return { ...r0, day: 40, harvest: 'done', event: null, wood: 19, stone: 16, gold: Q.int(34).toJSON(), food: Q.int(60).toJSON(), skills, steps: Object.fromEntries((Object.keys(SKILLS) as SkillId[]).filter((s) => s !== 'divd').map((s) => [s, SKILLS[s].rungs.map(() => 9)])),
    monsters: [], army: slotsFrom({ drone: 4 }).slots, hero: { ...r0.hero!, x: mill.x, y: mill.y }, towns: [{ ...t, citizens: 10, built: ['hall', 'farm', 'market', 'dwelling'] }],
    traded: { day: 40, kinds: [], asks: { wood: first === 'pv' ? 'pv' : 'addsub', stone: 'cmp', food: 'p10' } }, magic: { ...newMagic(), mana: 40, known: ['golden-pollen', 'thornskin'] }, insight: { ...newInsight(), ...log } } as Realm;
}
/** The card this skill's work comes on, as city.ts makes it: the same key and the same problem maker. */
function work(r: Realm, skill: SkillId) {
  const at = PLACES[skill]!, mill = sitesOf(islandOf(r)).find((s) => s.kind === 'sawmill')!;
  const [key, make] = at === 'hank' ? ['trade:wood', (x: At) => orderAt(r, 'wood', x)] as const
    : at === 'claim' ? [`claim:${idx(mill)}`, (x: At) => claimProblem(r, idx(mill), undefined, x)] as const
    : at === 'found' ? ['found:stage:0', (x: At) => ({ problem: foundationProblem(r, BUILDINGS.findIndex((b) => b.id === 'stage'), undefined, x) })] as const
    : ['cast:golden-pollen', (x: At) => castingProblem(r, SPELLS.findIndex((s) => s.id === 'golden-pollen'), undefined, x)] as const;
  return checkFor(r, key, skill, (rung, salt) => make({ rung, salt }));
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof browser.newContext>>['newPage']>>;
async function open(name: string, r: Realm): Promise<Page> {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(`${name}: ${bad}`);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(name, 'PAGE ERROR', e.message));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none' }; });
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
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
async function shot(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  const over = await page.evaluate(() => {
    const st = document.getElementById('stage')!.getBoundingClientRect(), out: string[] = [], m = document.querySelector<HTMLElement>('.card .main'), k = 576 / st.height;
    if (m && m.scrollHeight > m.clientHeight + 1) out.push(`scrolls ${m.scrollHeight - m.clientHeight}`);
    for (const b of Array.from(document.querySelectorAll('.card button'))) { const r = b.getBoundingClientRect(); if (r.width && (r.bottom - st.top) * k > 577) out.push(`${b.textContent} ends at ${Math.round((r.bottom - st.top) * k)}`); }
    return out;
  });
  if (over.length) console.log(name, over.join('; '));
}
type Probe = { entry: string; answer: { display: string }; traps?: { value: string }[] };
const problem = (page: Page) => page.evaluate(() => (window as unknown as { __VERDE_TEST: { problem: Probe } }).__VERDE_TEST.problem) as Promise<Probe>;
async function put(page: Page, value: string): Promise<void> {
  const p = await problem(page), q = Q.parse(value)!, f = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(q.toMixed());
  if (p.entry === 'fraction') { await page.fill('.fbox.w', f ? f[1] ?? '' : q.toMixed()); await page.fill('.fbox.n', f ? f[2] : ''); await page.fill('.fbox.d', f ? f[3] : ''); } else await page.fill('.answer', q.toDecimal().replace(/,/g, ''));
  await page.click('button:has-text("Check")');
}
const right = async (page: Page) => { const p = await problem(page); await put(page, p.answer.display.replace(/,/g, '')); };
const want = (name: string) => name.includes(process.argv[3] ?? '');

for (const skill of Object.keys(PLACES) as SkillId[]) for (let rung = 1; rung <= SKILLS[skill].rungs.length; rung++) for (const kind of ['good', 'bad'] as const) for (const says of ['yes', 'no'] as const) {
  const name = `${skill}-${rung}-${kind}-${says}`;
  if (!want(name)) continue;
  let r: Realm | null = null;
  for (let k = says === 'yes' ? 0 : 500; k < 2000 && !r; k++) { const x = realm(skill, k, { coins: kind === 'bad' ? 'rrr' : 'www' }), w = work(x, skill); if (w?.made.problem.rung === rung) r = x; }
  if (!r) { console.log(name, 'NO WORK FOUND'); continue; }
  const page = await open(name, r), at = PLACES[skill];
  if (at === 'hank' || at === 'found') {
    if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
    if (at === 'hank') { await page.click('footer button:has-text("Market")'); await page.click('[data-trade="wood"]'); }
    else { await page.click('footer button:has-text("Yard")'); await page.click('.bcard:has-text("Dance Floor") button:has-text("Build")'); }
  } else if (at === 'claim') { if (!(await page.$('.play.island'))) await page.click('text=🗺️ Map'); await page.click('text=Claim it'); }
  else { await page.click('.magicbtn'); await page.click('footer button:has-text("Spellbook")'); await page.click('.spellcard:has-text("Golden Pollen")'); await page.click('button:has-text("Cast on")'); }
  await page.waitForSelector('.cardwrap2');
  if (!(await page.$('.advwork'))) { console.log(name, 'NO WORK ON THE CARD'); await shot(page, `${name}-0`); await page.context().close(); continue; }
  await shot(page, `${name}-0`);
  if (rung === 1) { const b = await page.$('button:has-text("Help me start")'); if (b) { await b.click(); await shot(page, `${name}-0-help`); } }
  await page.click(says === 'yes' ? '.callbtn.right' : '.callbtn.wrong');
  if (!(kind === 'good' && says === 'yes')) {
    await shot(page, `${name}-a-fix`);
    if (says === 'yes') { const p = await problem(page); await put(page, p.traps![0].value); await shot(page, `${name}-b-miss`); }
    await right(page);
    if (kind === 'bad' && says === 'no') {
      await page.waitForSelector('.whybtn');
      await shot(page, `${name}-c-why`);
      const idea = await page.evaluate(() => { const c = (window as unknown as { __VERDE_TEST: { claim: { idea: string; whys: { idea: string }[] } } }).__VERDE_TEST.claim; return c.whys.findIndex((w) => w.idea === c.idea); });
      await page.waitForTimeout(400);
      await page.click(`.whybtn >> nth=${rung % 2 ? idea : (idea + 1) % 3}`);
    }
  }
  await page.waitForSelector('.result .pay');
  await shot(page, `${name}-d-end`);
  await page.context().close();
}

if (want('favors')) {
  const base = realm('round', 3, { right: [4, 0], wrong: [5, 1], why: [4, 1], next: 99, coins: 'rwr', last: 'ccctcc', fixed: [4, 1, 0], skills: { round: [5, 1], mulw: [4, 0] } });
  const page = await open('favors', { ...base, festival: base.festival ?? null, explored: base.explored, towns: base.towns.map((t) => ({ ...t, built: [...t.built, 'stage' as const] })), magic: { ...base.magic!, charging: { spell: 'golden-pollen', town: 0, done: 2, need: 20, was: 2, quick: false } as never } });
  if (!(await page.$('.play.island'))) await page.click('text=🗺️ Map');
  await shot(page, 'favors-map');
  await page.click('.favorbtn[data-who="rusty"]');
  await shot(page, 'favors-map-aim');
  await page.mouse.click(300, 200);
  await shot(page, 'favors-map-aim-moved');
  await page.click('.scoutgo');
  await shot(page, 'favors-map-after');
  await page.click('.magicbtn');
  await shot(page, 'favors-tree');
  await page.click('.favorbtn[data-who="cornelius"]');
  await shot(page, 'favors-tree-after');
  await page.click('footer button:has-text("Back")');
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.click('.moodchip');
  await shot(page, 'favors-mood');
  await page.click('.favorbtn[data-who="bb"]');
  await shot(page, 'favors-mood-after');
  await page.click('.goods .good');
  await shot(page, 'favors-panel');
  await page.click('.details button:has-text("Insight")');
  await shot(page, 'favors-panel-insight');
  await page.keyboard.press('Escape');
  await page.click('footer button:has-text("Market")');
  await shot(page, 'favors-market');
  await page.click('.favorbtn[data-who="hank"]');
  await shot(page, 'favors-market-after');
  await page.context().close();
}
await browser.close();
