/**
 * Verde · look at every kind of Rusty's reports, Hank's orders and Cornelius's potions, one picture each,
 * and every step's mistakes: a first miss, the win-back offer, the twin and how it ends (win-<skill>-<step>),
 * from the built game (it can't fail). Each opens from a save code made here.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_moves.ts <folder> [part of a name]   (FILM=1 films each solved problem's picture drawing itself)
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { SkillId } from '../../src/math/problem';
import type { RulerChoice } from '../../src/game/data';
import { Q } from '../../src/math/rational';
import { foundTown, islandOf, newMagic, newRealm, realmProblem, type Good, type Realm } from '../../src/game/realm';
import { slotsFrom, type Monster } from '../../src/game/army';
import { COLS, distance, packBits, sitesOf, terrainAt } from '../../src/game/island';
import { toCode, type SaveData } from '../../src/game/save';
import { EVENTS } from '../../src/game/events';
import { newGuide, playedBefore } from '../../src/game/guide';
import { eventSkills } from '../../src/game/tales';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'drillmaster', 'beloved'] };
const SKILLS: SkillId[] = ['read', 'addsub', 'round', 'cmp', 'p10', 'pv', 'fadd', 'fest', 'mulw', 'divd', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv'];

/** A realm on day 8 with every skill on one step (already met, so no worked example), and a stack beside the town. */
function realm(rung: number, first: SkillId | null, k: number, stack: Partial<Monster>, asks?: Partial<Record<Good, SkillId>>): { r: Realm; at: number } {
  const r0 = foundTown(newRealm(ruler, 1766070000000 + k * 7919), ruler, 'Clover Hollow'), t = r0.towns[0], isl = islandOf(r0);
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([x, y]) => ({ x: t.x + x, y: t.y + y })).find((h) => distance(h, t) === 1 && !['water', 'mountain'].includes(terrainAt(isl, h)))!;
  const top = (s: SkillId) => Math.min(rung, ['read', 'round', 'p10', 'pv', 'fest'].includes(s) ? 4 : 5);
  const skills = Object.fromEntries(SKILLS.map((s) => [s, { rung: top(s), upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: s === first ? 1 : 5, rung: top(s), outcome: 'first' as const }] }]));
  const lair: Monster = { ...r0.monsters.find((m) => m.kind === 'lair')!, ...near, count: 5, ...stack };
  return { at: near.y * COLS + near.x, r: { ...r0, guide: playedBefore(), day: 8, harvest: 'done', event: null, wood: 9, stone: 6, gold: Q.int(14).toJSON(), food: Q.int(30).toJSON(), skills, monsters: [lair], army: slotsFrom({ drone: 4 }).slots,
    towns: [{ ...t, built: ['hall', 'farm', 'market'] }], traded: { day: 8, kinds: [], ...(asks ? { asks } : {}) }, magic: { ...newMagic(), mana: 40, known: ['golden-pollen', 'thornskin'] } } as Realm };
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof browser.newContext>>['newPage']>>;
async function open(name: string, r: Realm, plans = 'none', signs?: string): Promise<Page> {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(`${name}: ${bad}`);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, deviceScaleFactor: Number(process.env.SCALE ?? 1), reducedMotion: process.env.FILM ? 'no-preference' : 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(name, 'PAGE ERROR', e.message));
  await page.addInitScript(({ plans, signs }: { plans: string; signs?: string }) => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none', checks: 'none', plans, ...(signs ? { signs } : {}), today: '2027-02-12' }; }, { plans, signs }); // every lesson's skill is open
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
const shot = async (page: Page, name: string) => { if (process.env.FILM && name.endsWith('-right')) for (let k = 0; k < 6; k += 1) { await page.screenshot({ path: join(OUT, `${name}-f${k}.png`) }); await page.waitForTimeout(150); } await page.waitForTimeout(350); if (await page.$('.eqpop.oncard')) { await page.waitForTimeout(700); await page.screenshot({ path: join(OUT, `${name}-eq.png`) }); await page.waitForSelector('.eqpop.oncard', { state: 'detached' }); } await page.screenshot({ path: join(OUT, `${name}.png`) }); const card = await page.$('.card'); const over = card && await page.evaluate(() => { const c = document.querySelector('.cardwrap2')!, s = document.querySelector('#stage')!.getBoundingClientRect(); return Array.from(c.querySelectorAll('*')).filter((e) => !e.parentElement?.closest('svg')).some((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.bottom > s.bottom + 2; }); }); if (over) console.log(name, 'runs off the bottom'); const scrolls = card && await page.evaluate(() => { const m = document.querySelector('.card .main')!; return m.scrollHeight - m.clientHeight; }); if (scrolls && scrolls > 2) console.log(name, `scrolls by ${scrolls}`); };
const problem = (page: Page) => page.evaluate(() => (window as unknown as { __VERDE_TEST: { problem: { entry: string; answer: { display: string }; choices: { correct: boolean }[] } } }).__VERDE_TEST.problem);
/** Put a sort's cards in these lanes and check (scaling, M3h). */
async function sortTo(page: Page, lanes: number[]): Promise<void> {
  for (const [k, j] of lanes.entries()) await page.click(`.sortrow >> nth=${k} >> .slot >> nth=${j}`);
  await page.click('.sortside button:has-text("Check")');
}
interface Sorted { sort?: { cards: { lane: number }[]; ideas: { id: string; lanes: number[][] }[] } }
/** The lanes an idea would choose, never all three right ones. */
const lanesOf = (p: Sorted, k: number): number[] => { const x = p.sort!.ideas[k % Math.max(1, p.sort!.ideas.length)], out = p.sort!.cards.map((c, i) => x?.lanes[i].find((l) => l !== c.lane) ?? x?.lanes[i][0] ?? (i ? c.lane : (c.lane + 1) % 3)); return out; };
async function right(page: Page): Promise<void> {
  const s = await problem(page) as unknown as Sorted;
  if (s.sort) { await sortTo(page, s.sort.cards.map((c) => c.lane)); await page.waitForSelector('.result .pay'); return; }
  const p = await problem(page), m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(p.answer.display);
  if (p.entry === 'choice') await page.click(`.choice >> nth=${p.choices.findIndex((c: { correct: boolean }) => c.correct)}`);
  else {
    if (p.entry === 'fraction') { await page.fill('.fbox.w', m ? m[1] ?? '' : p.answer.display); if (m) { await page.fill('.fbox.n', m[2]); await page.fill('.fbox.d', m[3]); } } else await page.fill('.answer', p.answer.display);
    await page.click('button:has-text("Check")');
  }
  await page.waitForSelector('.result .pay');
}
/** The number line first (M2o): put each flag `off` hundredths of the line from its real spot, then pin it. */
async function pinIt(page: Page, off: number[] = [4, -6], shots?: string): Promise<void> {
  if (!(await page.$('.pinboard'))) return;
  const { right, from, to } = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { pins: { right: number[]; from: number; to: number } } }).__VERDE_TEST.pins);
  if (shots) await shot(page, `${shots}-line`);
  for (const [k, r] of right.entries()) {
    const b = (await (await page.$('.pinboard svg'))!.boundingBox())!, at = Math.max(0, Math.min(100, r + (off[k] ?? 0)));
    await page.mouse.click(b.x + b.width * (from + ((to - from) * at) / 100), b.y + b.height * 0.5);
  }
  if (shots) await shot(page, `${shots}-line-set`);
  await page.click('.pinbox .go');
  if (shots) await shot(page, `${shots}-line-done`);
}
/** A story's plan first (M4d): pick what tells it, put its numbers in, and go on. `slip`: a wrong pick or numbers the wrong way round first. */
async function planIt(page: Page, shots?: string, slip: '' | 'pick' | 'spots' = ''): Promise<boolean> {
  if (!(await page.$('.planboard'))) return false;
  const a = await page.evaluate(() => { const x = (window as unknown as { __VERDE_TEST: { plan: { kind: string; vals: string[]; told: { vals: string[] }; picks: { kind: string }[]; any: boolean } } }).__VERDE_TEST.plan; return { at: x.picks.findIndex((p) => p.kind === x.kind), n: x.picks.length, op: '+−×÷'.indexOf({ join: '+', take: '−', comp: '−', group: '×', part: '×', area: '×', fit: '÷', share: '÷' }[x.kind]!), turned: x.vals[0] !== x.told.vals[0], any: x.any, sign: (x as { sign?: boolean }).sign, last: (x as { step?: number }).step === 5 }; });
  const tight = async (what: string) => { const low = await page.evaluate(() => { const m = document.querySelector('.card .main')!, st = document.getElementById('stage')!.getBoundingClientRect(), b = Math.max(...Array.from(document.querySelectorAll('.planboard *')).map((x) => x.getBoundingClientRect().bottom)); return { over: m.scrollHeight - m.clientHeight, low: Math.round(((b - st.top) / st.height) * 576) }; }); if (low.over > 2 || low.low > 570) console.log(shots ?? '', what, 'TOO LOW', JSON.stringify(low)); };
  const pick = async (i: number) => { if (a.sign) { await page.click(`[data-piece="o${i}"]`); await page.click('.signgap'); await page.waitForTimeout(60); return; } await page.click('[data-piece="story"]'); await page.click(a.n ? `.planpick >> nth=${i}` : `.planop >> nth=${i}`); await page.waitForTimeout(60); }, good = a.n ? a.at : a.op; // tap the piece, then its board (a drag does the same)
  const place = async (k: number, v: number) => { await page.click(`.chipnum[data-num="${k}"]`); await page.click(`.planboard [data-spot="${v}"]`); await page.waitForTimeout(60); };
  if (shots) await shot(page, `${shots}-p0`);
  await tight('pick');
  if (a.sign && shots && slip === 'spots') { await page.click('.shapesbtn'); await shot(page, `${shots}-p1-shapes`); await tight('shapes'); }
  if (slip === 'pick') { await pick((good + 1) % (a.n || 4)); if (shots) await shot(page, `${shots}-p1-miss`); await tight('pick again'); }
  await pick(good);
  if (shots) await shot(page, `${shots}-p1-snap`);
  await tight('fitted');
  if (a.sign && !a.last) { await page.waitForSelector('.plango'); if (shots) await shot(page, `${shots}-p4-done`); await tight('done'); await page.click('.plango'); return true; }
  await page.waitForSelector('.planboard.spots');
  await tight('spots');
  if (shots) await shot(page, `${shots}-p2-spots`);
  if (slip === 'spots' && !a.any) { await place(0, a.turned ? 0 : 1); if (shots) await shot(page, `${shots}-p3-swap`); await tight('spots again'); }
  await place(0, a.turned ? 1 : 0);
  await page.waitForSelector('.plango');
  if (shots) await shot(page, `${shots}-p4-done`);
  await tight('done');
  await page.click('.plango');
  await page.waitForTimeout(60);
  const strip = await page.evaluate(() => { const x = document.querySelector('.planstrip')?.getBoundingClientRect(), st = document.getElementById('stage')!.getBoundingClientRect(); return x ? Math.round(((x.bottom - st.top) / st.height) * 576) : 0; });
  if (strip > 567) console.log(shots ?? '', 'the finished plan TOO LOW', strip);
  return true;
}
type Probe = { entry: string; answer: { display: string }; traps?: { value: string }[]; choices: { correct: boolean }[] };
/** Fill in an answer without checking the page's own answer: the k-th known wrong answer, or a twin's right one. */
async function put(page: Page, p: Probe, value: string): Promise<void> {
  const q = Q.parse(value)!, f = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(q.toMixed());
  if (p.entry === 'fraction') { await page.fill('.fbox.w', f ? f[1] ?? '' : q.toMixed()); await page.fill('.fbox.n', f ? f[2] : ''); await page.fill('.fbox.d', f ? f[3] : ''); } else await page.fill('.answer', q.toDecimal().replace(/,/g, ''));
  await page.click('button:has-text("Check")');
}
async function wrong(page: Page, k: number): Promise<void> {
  const s = await problem(page) as unknown as Sorted;
  if (s.sort) { await sortTo(page, lanesOf(s, k)); return; }
  const p = await problem(page) as unknown as Probe;
  if (p.entry === 'choice') await page.click(`.choice >> nth=${p.choices.map((c, i) => (c.correct ? -1 : i)).filter((i) => i >= 0)[k]}`);
  else await put(page, p, p.traps![Math.min(k, p.traps!.length - 1)].value);
}
/** The class flowchart in a hint (M3k): answer its questions, the first one wrong if `slip`, with a picture of each. */
async function chart(page: Page, name: string, slip = false): Promise<void> {
  for (let k = 0; k < 4 && (await page.$('.fcask')); k += 1) {
    await shot(page, `${name}-chart${k}`);
    const at = await page.evaluate(() => { const T = (window as unknown as { __VERDE_TEST: { words?: { flow?: { asks: { q: string; right: number }[] } } } }).__VERDE_TEST.words?.flow, q = document.querySelector('.fcask>b')!, i = [...Array.from(document.querySelectorAll('.flowstrip.small .fcbit'))].length; return T && q ? T.asks[i].right : 0; });
    await page.click(`.fcbtn >> nth=${slip && k === 0 ? 1 - at : at}`);
  }
  await shot(page, `${name}-chartdone`);
}
const want = (name: string) => name.includes(process.argv[3] ?? '');

// Rusty: each kind of report on each step, and the call after one of them
for (const skill of ['read', 'addsub', 'round', 'cmp', 'scale', 'fword'] as const) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `rusty-${skill}-${rung}`;
  if (!want(name) || (rung === 5 && (skill === 'read' || skill === 'round')) || (skill === 'scale' && rung !== 2 && rung !== 4) || (skill === 'fword' && ![1, 3, 4].includes(rung))) continue; // a band's strength fits only those two scaling steps
  const { r, at } = realm(rung, skill, rung, skill === 'cmp' || skill === 'scale' ? { unit: 'golem', count: 3 } : {}), others = skill === 'scale' ? foundTown(newRealm(ruler, 1766070000000 + rung * 7919), ruler, 'Clover Hollow').monsters.slice(1) : [];
  const army = skill === 'cmp' ? { ...r, army: slotsFrom({ drone: 5 }).slots } : r; // 7.5 against about 7.5
  const page = await open(name, { ...army, monsters: [...r.monsters.map((m) => ({ ...m, asked: { day: 8, skill } })), ...others.filter((o) => distance(o, r.monsters[0]) > 0)] });
  if (!(await page.$('.play.island'))) await page.click('.gomap');
  await page.waitForSelector('.play.island');
  await page.click(`[data-i="${at}"]`);
  await page.click('text=⚔️ Face them');
  await page.waitForSelector('.cardwrap2');
  await pinIt(page, [rung % 2 ? 4 : 1, -6], name);
  await shot(page, name);
  await page.click('button:has-text("Help me start")');
  await shot(page, `${name}-help`);
  await chart(page, name);
  await right(page);
  await shot(page, `${name}-right`);
  await page.waitForTimeout(400);
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(500);
  if (rung <= 2) await shot(page, `${name}-then`);
  if (skill === 'addsub' && rung === 1) { await page.click('text=⚔️ Attack'); await page.waitForSelector('.fightbox'); await shot(page, 'rusty-battle'); }
  await page.context().close();
}
// The call at its fullest: seven kinds of troops, a rounded report, the plan and the drill. The buttons have to fit.
if (want('rusty-fullest')) {
  const { r, at } = realm(2, 'round', 2, { unit: 'golem', count: 20 });
  const page = await open('rusty-fullest', { ...r, army: slotsFrom({ drone: 12, squirrel: 11, wolf: 9, fairy: 8, dragonling: 1, pixie: 6, 'spirit-bear': 2 }).slots, monsters: r.monsters.map((m) => ({ ...m, asked: { day: 8, skill: 'round' as const } })) });
  if (!(await page.$('.play.island'))) await page.click('.gomap');
  await page.click(`[data-i="${at}"]`);
  await page.click('text=⚔️ Face them');
  await page.waitForSelector('.cardwrap2');
  await pinIt(page);
  await right(page);
  await page.waitForTimeout(400);
  await page.click('button:has-text("Continue")');
  await page.waitForSelector('.callscreen');
  await shot(page, 'rusty-fullest-call');
  const low = await page.evaluate(() => { const st = document.getElementById('stage')!.getBoundingClientRect(), b = [...Array.from(document.querySelectorAll('.callscreen .cardbtns button'))].map((x) => x.getBoundingClientRect().bottom); return Math.round(((Math.max(...b) - st.top) / st.height) * 576); });
  console.log(`rusty-fullest: the call's buttons end at ${low} of 576${low > 560 ? ' TOO LOW' : ''}`);
  // The results at their fullest: every kind loses some, with the battle's math closed and open.
  await page.click('text=⚔️ Attack');
  await page.waitForSelector('.fightbox');
  await page.click('button:has-text("Auto-battle")');
  await page.waitForSelector('.battlemath', { timeout: 120000 });
  for (const open of [false, true]) {
    if (open) await page.click('.battlemath summary');
    await shot(page, `rusty-fullest-results${open ? '-open' : ''}`);
    const at = await page.evaluate(() => { const st = document.getElementById('stage')!.getBoundingClientRect(); return Math.round(((document.querySelector('.battle>.go')!.getBoundingClientRect().bottom - st.top) / st.height) * 576); });
    console.log(`rusty-fullest: Continue ends at ${at} of 576${open ? ' with the math open' : ''}${at > 566 ? ' TOO LOW' : ''}`);
  }
  await page.context().close();
}
// Hank: each kind of order on each step
for (const skill of ['addsub', 'pv', 'p10', 'cmp', 'divd', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv'] as const) for (const rung of [1, 2, 3, 4, 5]) for (const kind of ['wood', 'sell-stone', 'food'] as const) {
  const name = `hank-${skill}-${rung}-${kind}`;
  if (!want(name) || (rung === 5 && (skill === 'pv' || skill === 'p10'))) continue;
  const { r } = realm(rung, skill, rung * 3, {}, { wood: skill, stone: skill, food: skill });
  const page = await open(name, r);
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.click('.gomarket');
  await page.waitForSelector('.bcards');
  if (rung === 1 && kind === 'wood') await shot(page, `hank-market-${skill}`);
  await page.click(`[data-trade="${kind}"]`);
  await page.waitForSelector('.cardwrap2');
  await pinIt(page);
  await shot(page, name);
  await right(page);
  if (kind !== 'food') await shot(page, `${name}-right`);
  await page.context().close();
}
// Foundations with fractional sides on each step (M3c): solved, helped, and won back; and the same skill claiming a resource spot
for (const how of ['right', 'help', 'win'] as const) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `found-farea-${rung}-${how}`;
  if (!want(name)) continue;
  const page = await open(name, realm(rung, 'farea', rung * 13 + how.length, {}).r);
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.click('.goyard');
  await page.click('[data-b="dwelling"] .go');
  await page.waitForSelector('.cardwrap2');
  await shot(page, `${name}-0`);
  await pinIt(page, [how === 'help' ? 0 : 6], name);
  if (how === 'help') { await page.click('button:has-text("Help me start")'); await shot(page, `${name}-1`); }
  if (how === 'win') {
    await wrong(page, 0); await shot(page, `${name}-1-miss`); await wrong(page, 1);
    await page.waitForSelector('.winback'); await shot(page, `${name}-2-offer`); await page.waitForTimeout(400); await page.click('.winback'); await page.waitForSelector('.twin');
    const twin = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { twin: Probe } }).__VERDE_TEST.twin);
    await put(page, twin, twin.answer.display); await page.waitForSelector('.result .pay');
  } else await right(page);
  await shot(page, `${name}-9-done`);
  await page.context().close();
}
for (const skill of ['farea', 'scale', 'fword', 'udiv'] as const) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `claim-${skill}-${rung}`;
  if (!want(name)) continue;
  const { r } = realm(rung, skill, rung * 17, {}), site = [...sitesOf(islandOf(r))].sort((a, b) => distance(a, r.towns[0]) - distance(b, r.towns[0]))[0];
  const page = await open(name, { ...r, hero: { x: site.x, y: site.y }, monsters: r.monsters.filter((m) => distance(m, site) > 1) });
  if (!(await page.$('.play.island'))) await page.click('.gomap');
  await page.waitForSelector('.play.island');
  await page.click(`[data-i="${site.y * COLS + site.x}"]`);
  await page.click('button:has-text("Claim")');
  await page.waitForSelector('.cardwrap2');
  await shot(page, name);
  await right(page);
  await shot(page, `${name}-right`);
  await page.context().close();
}
// Cornelius: a potion on each step
for (const skill of ['fadd', 'fest', 'scale', 'fword', 'udiv'] as const) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `potion-${skill}-${rung}`;
  if (!want(name) || (rung === 5 && skill === 'fest')) continue;
  const page = await open(name, realm(rung, skill, rung * 5, {}).r);
  await page.click('.magicbtn');
  await page.click('.lorebook');
  await page.click('.spellcard:has-text("Golden Pollen")');
  await page.click('button:has-text("Cast on")');
  await page.waitForSelector('.cardwrap2');
  await pinIt(page, [rung % 2 ? 1 : 7], name);
  await shot(page, name);
  await right(page);
  await shot(page, `${name}-right`);
  await page.context().close();
}
// Cornelius's potion room (M4e): the parts, a part that doesn't belong, a wrong crystal or the shapes, the pour, and the problem after it (brew-<step>-<skill>)
for (const step of [1, 2, 3, 4, 5]) for (const skill of ['addsub', 'fadd', 'mulw', 'divd', 'share', 'fmul', 'fword', 'udiv'] as const) {
  const name = `brew-${step}-${skill}`, rung = Math.min(4, 1 + ((step * 3 + skill.length) % 4));
  if (!want(name)) continue;
  const page = await open(name, { ...realm(rung, skill, step * 7 + skill.length, {}).r, plans: { skill: { rung: step, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] }, tally: [], steps: [], by: {}, spots: [0, 0], early: [], late: [], golden: 0, carts: [0, 0, 0] } } as Realm, 'all');
  await page.click('.magicbtn');
  await page.click('.lorebook');
  await page.click('.spellcard:has-text("Golden Pollen")');
  await page.click('button:has-text("Cast on")');
  if (!(await page.waitForSelector('.brewroom', { timeout: 3000 }).catch(() => null))) { console.log(name, 'no potion room'); await page.context().close(); continue; }
  const kind = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { plan: { kind: string } } }).__VERDE_TEST.plan.kind), at = '+−×÷'.indexOf(({ join: '+', take: '−', comp: '−', group: '×', part: '×', area: '×', fit: '÷', share: '÷' } as Record<string, string>)[kind]);
  const tight = async (what: string) => { const bad = await page.evaluate(() => { const x = document.querySelector('.brewtext') as HTMLElement, box = x.parentElement!, h = document.querySelector('.brewhead') as HTMLElement; return [x.offsetHeight > box.offsetHeight + 1 ? `story ${x.offsetHeight} in ${box.offsetHeight}` : '', h.scrollHeight > h.clientHeight + 2 ? `head ${h.scrollHeight} in ${h.clientHeight}` : ''].filter(Boolean).join(', '); }); if (bad) console.log(name, what, 'TOO LOW:', bad); };
  await shot(page, `${name}-0`); await tight('parts');
  const order = step % 2 ? ['a', 'x', 'h', 'b'] : ['h', 'b', 'a'];
  for (const [k, p] of order.entries()) { await page.click(`[data-part="${p}"]`); if (process.env.FILM) for (let f = 0; f < 4; f++) { await page.waitForTimeout(90); await page.screenshot({ path: join(OUT, `${name}-1-${k}${p}-f${f}.png`) }); } else if (k < order.length - 1) await shot(page, `${name}-1-${k}${p}`); await tight(p); }
  await page.waitForSelector('.brewgem[data-piece]');
  await shot(page, `${name}-2-gem`); await tight('crystals');
  if (step % 2) { await page.click(`[data-piece="o${(at + 1) % 4}"]`); await page.click('.brewgap'); await page.waitForTimeout(300); await shot(page, `${name}-3-miss`); await tight('miss'); } else { await page.click('.shapesbtn'); await shot(page, `${name}-3-shapes`); await tight('shapes'); }
  await page.click(`[data-piece="o${at}"]`); await page.click('.brewgap');
  if (process.env.FILM) for (let f = 0; f < 16; f++) { await page.waitForTimeout(110); await page.screenshot({ path: join(OUT, `${name}-4-f${String(f).padStart(2, '0')}.png`) }); }
  await page.waitForSelector('.brewroom .plango');
  await page.waitForTimeout(900);
  await shot(page, `${name}-5-ready`); await tight('ready');
  await page.click('.plango');
  await shot(page, `${name}-6-solve`);
  await right(page);
  await shot(page, `${name}-7-right`);
  await page.context().close();
}
// A building's first job, one of each kind of math (M4c): a guess, a wrong answer the guess argues with, and the right one (site-<skill>-<step>)
for (const skill of ['mulw', 'fadd', 'addsub', 'fest', 'round', 'divd', 'share', 'fword', 'udiv'] as const) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `site-${skill}-${rung}`;
  if (!want(name) || (rung === 5 && ['fest', 'round'].includes(skill))) continue;
  const { r } = realm(rung, skill, rung * 23, {}), page = await open(name, { ...r, monsters: [], towns: [{ ...r.towns[0], built: ['hall', 'market'] }], asks: { day: 8, by: { 'found:dwelling:0': skill } } } as Realm);
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.click('.goyard');
  if (!(await page.$('[data-b="dwelling"] .go:not([disabled])'))) { console.log(name, 'cannot build'); await page.context().close(); continue; }
  await page.click('[data-b="dwelling"] .go');
  await page.waitForSelector('.cardwrap2');
  await pinIt(page, [rung % 2 ? 2 : -5], name);
  const p = await problem(page) as unknown as Probe;
  if (p.entry !== 'choice' && !(p as unknown as Sorted).sort && p.traps?.length) { await wrong(page, rung % 2 ? 0 : p.traps.length - 1); await shot(page, `${name}-miss`); }
  await right(page);
  await shot(page, `${name}-right`);
  await page.context().close();
}
// How far along? (M4c): a building at four ages, and a spell
for (const [what, done, need] of [['early', 1, 7], ['frame', 3, 7], ['late', 6, 7], ['long', 15, 22], ['half', 3.5, 7], ['spell', 8, 12]] as const) {
  const name = `along-${what}`;
  if (!want(name)) continue;
  const { r } = realm(3, 'fest', 40 + need, {}), pins = { day: 1, n: 6, close: 4, early: [40, 30, 20, 60, 50, 70], late: [40, 30, 20, 60, 50, 70], by: { fest: [6, 270, 4] }, order: [0, 0], whole: 0, recent: [] };
  const page = await open(name, { ...r, day: 8, monsters: [], pins, towns: [{ ...r.towns[0], built: ['hall', 'market'] }], works: what === 'spell' ? [] : [{ id: need === 22 ? 'dwelling' : 'farm', town: 0, start: 6, need, done: Q.of(done * 2, 2).toJSON(), was: Q.int(0).toJSON(), quick: false }], ...(what === 'spell' ? { magic: { ...r.magic!, charging: { spell: 'golden-pollen', town: 0, done, need, was: 0, quick: false } } } : {}) } as Realm);
  if (what === 'spell') await page.click('.magicbtn'); else if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.waitForTimeout(900);
  await shot(page, `${name}-0`);
  await page.click(what === 'spell' ? '.guessbar' : '.guesstag');
  await pinIt(page, [what === 'frame' ? 1 : what === 'late' ? -20 : 7], name);
  await shot(page, `${name}-after`);
  await page.click('button:has-text("Continue")');
  await shot(page, `${name}-back`);
  await page.context().close();
}
/** An event that this skill belongs in; the steps take turns, so the pictures show different ones. */
const eventWith = (skill: SkillId, rung: number) => { const ids = EVENTS.map((e) => e.id).filter((id) => eventSkills(id).includes(skill)); return ids[(rung * 5 + skill.length) % ids.length]; };
// A mistake on every step: an event brings the skill, the first two known wrong answers miss it, then the win-back
for (const skill of SKILLS) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `win-${skill}-${rung}`;
  if (!want(name) || (rung === 5 && ['read', 'round', 'p10', 'pv', 'fest'].includes(skill))) continue;
  const page = await open(name, { ...realm(rung, skill, rung * 7, {}).r, event: { id: eventWith(skill, rung), state: 'waiting', skill } });
  await page.waitForSelector('.cardwrap2');
  await pinIt(page, [rung * 7 - 14, 8 - rung * 4], name);
  await shot(page, `${name}-0`);
  await wrong(page, 0);
  await shot(page, `${name}-a-miss`);
  await chart(page, `${name}-a`, rung % 2 === 0);
  await wrong(page, 1);
  await page.waitForSelector('.winback');
  await shot(page, `${name}-b-offer`);
  await page.waitForTimeout(400);
  await page.click('.winback');
  await page.waitForSelector('.twin');
  await shot(page, `${name}-c-twin`);
  const twin = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { twin: Probe } }).__VERDE_TEST.twin);
  const win = rung !== 2, ts = twin as unknown as Sorted;
  if (ts.sort) await sortTo(page, win ? ts.sort.cards.map((c) => c.lane) : lanesOf(ts, 0));
  else if (twin.entry === 'choice') await page.click(`.choice >> nth=${twin.choices.findIndex((c: { correct: boolean }) => c.correct === win)}`);
  else await put(page, twin, win ? twin.answer.display : twin.traps![0].value);
  await page.waitForSelector('.result .pay');
  await shot(page, `${name}-d-${win ? 'won' : 'lost'}`);
  await page.context().close();
}
// 💡 on a fraction story or a little-pieces problem: the class flowchart, the first tap wrong, then the steps and the picture (chart-<skill>-<step>-<which>)
for (const skill of ['fword', 'udiv'] as const) for (const rung of [1, 2, 3, 4, 5]) for (const which of [0, 1, 2, 3]) {
  const name = `chart-${skill}-${rung}-${which}`, ids = EVENTS.map((e) => e.id).filter((id) => eventSkills(id).includes(skill));
  if (!want(name)) continue;
  const page = await open(name, { ...realm(rung, skill, rung * 11 + which * 3, {}).r, event: { id: ids[(rung * 3 + which * 7) % ids.length], state: 'waiting', skill } });
  await page.waitForSelector('.cardwrap2');
  await shot(page, `${name}-0`);
  await page.click('button:has-text("Help me start")');
  await chart(page, name, which === 1);
  await right(page);
  await shot(page, `${name}-z-right`);
  await page.context().close();
}
// A story's plan (M4d), then its numbers: every kind of math that comes in stories, on each of the plan's five steps, brought by an event, Hank, a potion, a foundation and the taxes (plan-<step>-<skill>), and the same with the sign missing (sign-<step>-<skill>)
for (const group of ['plan', 'sign'] as const) for (const step of [1, 2, 3, 4, 5]) for (const skill of ['addsub', 'fadd', 'mulw', 'divd', 'share', 'fmul', 'farea', 'fword', 'udiv', 'p10'] as const) for (const which of [0, 1, 2]) {
  const name = `${group}-${step}-${skill}-${which}`, ids = EVENTS.map((e) => e.id).filter((id) => eventSkills(id).includes(skill));
  if (!want(name)) continue;
  const seen = { rung: step, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  const page = await open(name, { ...realm(Math.min(4, 1 + ((step + which) % 5)), skill, step * 11 + which * 3, {}).r, plans: { skill: seen, tally: [], steps: [], by: {}, spots: [0, 0], early: [], late: [], golden: 0, carts: [0, 0, 0] }, event: { id: ids[(step * 3 + which * 7) % ids.length], state: 'waiting', skill } } as Realm, 'all', group === 'sign' ? 'all' : 'none');
  await page.waitForSelector('.cardwrap2');
  if (!(await planIt(page, name, (['', 'pick', 'spots'] as const)[which]))) { console.log(name, 'no plan'); await page.context().close(); continue; }
  await shot(page, `${name}-q-solve`);
  if (which === 1) { await page.click('button:has-text("Help me start")'); await shot(page, `${name}-r-help`); }
  await right(page);
  await shot(page, `${name}-z-right`);
  await page.context().close();
}
// Hank's stall on every step (M4e), and the market after them (carts-<step>)
for (const step of [1, 2, 3, 4, 5]) {
  const name = `carts-${step}`;
  if (!want(name)) continue;
  const { r } = realm(2, 'addsub', step * 3 + 1, {}, { wood: 'addsub', stone: 'pv', food: 'addsub' });
  const page = await open(name, { ...r, plans: { skill: { rung: step, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] }, tally: [], steps: [], by: {}, spots: [0, 0], early: [], late: [], golden: 0, carts: [0, 0, 0] } } as Realm, 'all');
  if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
  await page.click('.gomarket');
  await page.waitForSelector('.cartboard');
  await shot(page, `${name}-0`);
  const kinds = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { carts: string[] } }).__VERDE_TEST.carts);
  const load = async (k: number, kind: string) => { await page.click(`[data-piece="${k}"]`); await page.click(`.bay[data-cart="${kind}"]`); await page.waitForTimeout(60); };
  if (step % 2 === 0) { await load(0, kinds[1]); await shot(page, `${name}-1-miss`); }
  await load(0, kinds[0]);
  await page.waitForTimeout(500);
  await shot(page, `${name}-2-one`);
  await load(1, kinds[1]);
  await load(2, kinds[2]);
  await page.waitForTimeout(300);
  await shot(page, `${name}-2-two`);
  await page.waitForSelector('.cartgo');
  await shot(page, `${name}-3-packed`);
  await page.click('.cartgo');
  await page.waitForSelector('.bcards');
  await shot(page, `${name}-4-market`);
  await page.click('[data-trade="food"]');
  await page.waitForSelector('.cardwrap2');
  await planIt(page);
  await right(page);
  await shot(page, `${name}-5-trade`);
  await page.context().close();
}
// Your realm (M4e): one town, three with neighbors, and nine (realm-<how many>)
for (const many of [1, 3, 9]) {
  const name = `realm-${many}`;
  if (!want(name)) continue;
  const { r } = realm(2, null, 6 + many, {}), t = r.towns[0], names = ['Clover Hollow', 'Honeywick', 'Brambleford-on-the-Marsh', 'Dewfall', 'Mossy Bend', 'Petalton', 'Wickerby', 'Sunmeadow', 'Fern Rise'];
  const towns = names.slice(0, many).map((x, i) => ({ ...t, name: x, x: t.x + i * 8, people: i % 3 === 2 ? 'bramble' : undefined, citizens: [22, 7, 12, 4, 16, 9, 6, 10, 3][i], hall: [4, 1, 2, 1, 3, 1, 1, 1, 1][i], built: i === 1 ? ['hall', 'farm'] : t.built, garrison: [{ unit: 'drone', count: 3 + i }, ...Array(6).fill(null)] })) as unknown as Realm['towns'];
  const met = many > 1 ? { rivals: (r.rivals ?? []).map((v, i) => ({ ...v, met: 41 + i, how: 'letter', trust: [7, 3, 0][i], ...(i === 0 ? { peace: { from: 50, until: 78 } } : i === 1 ? { truce: 69 } : { war: 60 }) })) } : {};
  const page = await open(name, { ...r, day: many > 1 ? 66 : 12, harvest: 'done', event: null, guide: undefined, towns, monsters: [], raids: { n: 1, held: 1, lost: 0, next: 999 }, works: many > 1 ? [{ id: 'market', town: 1, start: 60, need: 12, done: '4/1', was: '0/1', quick: false }] : [], ...met } as unknown as Realm, 'none');
  for (const c of await page.$$('.notestack .close')) await c.click().catch(() => undefined);
  await page.click('.whobtn');
  await page.waitForSelector('.realmpage');
  await shot(page, `${name}-0`);
  const off = await page.evaluate(() => { const st = document.getElementById('stage')!.getBoundingClientRect(), bar = document.querySelector('.bar')!.getBoundingClientRect(), z = st.width / 1024; return Array.from(document.querySelectorAll('.rtalent, .rside, .rtotals p, .rruler, .rhead2')).filter((e) => { const b = e.getBoundingClientRect(); return b.bottom > bar.top + 2 || b.right > st.right || (e as HTMLElement).scrollHeight > (e as HTMLElement).clientHeight + 3; }).map((e) => `${e.className} ${Math.round((e.getBoundingClientRect().bottom - st.top) / z)} ${(e as HTMLElement).scrollHeight}>${(e as HTMLElement).clientHeight}`); });
  if (off.length) console.log(name, 'TOO LOW:', off.join(' | '));
  await page.click('.rtotals .why').catch(() => undefined);
  if (many > 1) await shot(page, `${name}-1-why`);
  await page.context().close();
}
// Homeward Vine (M4d): the first spell on the Tree, its page, and the ruler out on the map, then home (home-…)
for (const what of ['tree', 'book', 'map', 'poor', 'raid'] as const) {
  const name = `home-${what}`;
  if (!want(name)) continue;
  const { r } = realm(2, null, 6, {}), t = r.towns[0], isl = islandOf(r), far = Array.from({ length: 13 * 13 }, (_, k) => ({ x: t.x - 6 + (k % 13), y: t.y - 6 + Math.floor(k / 13) })).filter((h) => distance(h, t) >= 6 && !['water', 'mountain'].includes(terrainAt(isl, h)))[0];
  const page = await open(name, { ...r, monsters: what === 'raid' ? [{ kind: 'raider', unit: 'goblin', count: 5, id: 77, x: t.x, y: t.y + 1, raid: { town: 0, day: 8 } } as unknown as Monster] : [], ...(what === 'tree' ? {} : { hero: far, movesLeft: 2, explored: packBits(new Set(Array.from({ length: 27 * 27 }, (_, k) => ({ x: t.x - 13 + (k % 27), y: t.y - 13 + Math.floor(k / 27) })).filter((h) => h.x >= 0 && h.y >= 0 && h.x < COLS && h.y < COLS).map((h) => h.y * COLS + h.x))) }), day: what === 'raid' ? 48 : 14, magic: { ...newMagic(), mana: what === 'poor' ? 3 : 14, known: what === 'tree' ? [] : ['homeward', 'thornskin'] }, guide: what === 'raid' ? playedBefore() : newGuide() } as unknown as Realm);
  if (what === 'tree' || what === 'book') { await page.click('.magicbtn'); if (what === 'book') { await page.click('.lorebook'); } await shot(page, `${name}-0`); await page.context().close(); continue; }
  if (what !== 'raid') { if (!(await page.$('.play.island'))) await page.click('.gomap'); await page.waitForSelector('.play.island'); }
  await page.waitForTimeout(700);
  await shot(page, `${name}-0`);
  await page.click('.homebtn');
  await page.waitForTimeout(250);
  await shot(page, `${name}-1`);
  await page.context().close();
}
// "Where does it live?" on every step, solved on the first try: the finished line (pin-<skill>-<step>)
for (const skill of ['cmp', 'round', 'fest'] as const) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `pin-${skill}-${rung}`;
  if (!want(name) || (rung === 5 && skill !== 'cmp')) continue;
  const page = await open(name, { ...realm(rung, skill, rung * 11, {}).r, event: { id: eventWith(skill, rung + 1), state: 'waiting', skill } });
  await page.waitForSelector('.cardwrap2');
  await pinIt(page, process.env.BULL ? [0, 0] : [[3, -2], [-22, 18], [0, 0], [9, -30], [-7, 7]][rung - 1], name); // BULL=1: right on the spot
  await right(page);
  await shot(page, `${name}-right`);
  await page.context().close();
}
// A new step's ★ example, then the student's own number line (M2u): at Hank's, and in an event
for (const skill of ['cmp', 'round', 'fest', 'scale', 'fword', 'udiv'] as const) for (const rung of [1, 2, 3, 4, 5]) {
  const name = `star-${skill}-${rung}`;
  if (!want(name) || (rung === 5 && !['cmp', 'scale', 'fword', 'udiv'].includes(skill))) continue;
  const { r } = realm(rung, skill, rung * 11, {}, skill === 'cmp' ? { wood: skill, stone: skill, food: skill } : undefined), fresh = { ...r, skills: { ...r.skills, [skill]: { ...r.skills[skill]!, onRung: 0 } } };
  const page = await open(name, skill === 'cmp' ? fresh : { ...fresh, event: { id: eventWith(skill, rung), state: 'waiting', skill } });
  if (skill === 'cmp') {
    if (!(await page.$('.play.town'))) await page.click('text=/Visit|Town/');
    await page.click('.gomarket');
    await page.click('[data-trade="wood"]');
  }
  await page.waitForSelector('.example');
  await shot(page, name);
  await page.click('.example .go');
  if (['cmp', 'round', 'fest'].includes(skill) && !(await page.$('.pinboard'))) console.log(name, 'NO LINE after the example');
  await pinIt(page, [4, -6], name);
  await right(page);
  await shot(page, `${name}-right`);
  await page.context().close();
}
await browser.close();
