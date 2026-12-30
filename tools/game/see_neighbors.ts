/**
 * Verde · see the neighbor's screens (M3b): the shut gates, the meeting both ways, the visit at every level of trust, a gift
 * and a treaty on every step of fair shares (and before Lesson 18), solved and missed. Pictures, plus a line for anything
 * that scrolls, runs off the stage, or lies over something else.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_neighbors.ts <folder> [part of a name, to take only those]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Q } from '../../src/math/rational';
import type { PeopleId, RulerChoice } from '../../src/game/data';
import { foundTown, newRealm, type Realm } from '../../src/game/realm';
import { distance, idx, packBits, pathTo, seen, unpackBits, type Hex } from '../../src/game/island';
import { islandOf } from '../../src/game/realm';
import { playedBefore } from '../../src/game/guide';
import { LESSONS } from '../../src/game/guide';
import { toCode, type SaveData } from '../../src/game/save';
import type { Rival } from '../../src/game/rivals';
import { growRivals } from '../../src/game/growing';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2], ONLY = process.argv[3] ?? '';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });

interface Scene { stopAt?: 'seed' | 'new'; plain?: true; name: string; people: PeopleId; day: number; rival?: Partial<Rival>; near?: number; rung?: number; first?: 'fmul' | 'farea'; today?: string; tap?: string[]; answer?: 'right' | 'wrong' | 'missed'; tip?: true; towns?: number; poor?: true }
const both: PeopleId[] = ['hive', 'bramble'], met = { met: 46, how: 'letter' as const };
const SCENES: Scene[] = both.flatMap((people) => [
  { name: `${people}-01-shut-gates`, people, day: 30, near: 2, tap: ['map', 'town'] },
  { name: `${people}-02-map`, people, day: 50, near: 2, rival: met, tap: ['map', 'town'] },
  { name: `${people}-03-found`, people, day: 43, near: 1, rival: { met: 43, how: 'found' as const, hello: true as const, trust: 1 } },
  { name: `${people}-04-letter`, people, day: 45, rival: { met: 45, how: 'letter' as const, hello: true as const } },
  ...[0, 4, 7, 12].map((trust, k) => ({ name: `${people}-05-visit-${k + 1}`, people, day: 50 + k * 7, rival: { ...met, trust, gifts: k, ...(k === 2 ? { peace: { from: 50, until: 78 }, treaties: 1 } : {}), ...(k === 3 ? { helped: true as const, gift: 69 } : {}) }, tap: ['map', 'talk'] })),
  { name: `${people}-13-seedling`, people, day: 100, stopAt: 'seed' as const, near: 3, rival: met, tap: ['map', 'town'] },
  { name: `${people}-14-new-town`, people, day: people === 'hive' ? 90 : 60, stopAt: 'new' as const, near: 2, rival: { ...met, trust: 7 }, tap: ['map', 'town'] },
  { name: `${people}-15-widest`, people, day: 120, rival: { ...met, trust: 8, peace: { from: 118, until: 146 }, treaties: 3 }, tap: ['map', 'talk'] },
  { name: `${people}-06-tip`, people, day: 46, rival: met, tip: true as const, tap: ['map', 'talk'] },
  { name: `${people}-07-poor`, people, day: 50, rival: met, poor: true as const, tap: ['map', 'talk'] },
  ...[1, 2, 3, 4, 5].flatMap((rung) => (['right', 'wrong', 'missed'] as const).filter((a) => a === 'right' || rung === 3 || rung === 5).map((answer) => ({ name: `${people}-08-gift-${rung}-${answer}`, people, day: 50, rung, rival: { ...met, trust: 2 }, tap: ['map', 'talk', '.nbgift[data-gift="wood"]'], answer }))),
  { name: `${people}-09-gift-early`, people, day: 50, today: '2026-12-28', rival: { ...met, trust: 2 }, tap: ['map', 'talk', '.nbgift[data-gift="fancy"]'], answer: 'right' as const },
  ...[2, 4, 5].map((rung) => ({ name: `${people}-10-treaty-${rung}`, people, day: 50, rung, rival: { ...met, trust: 5 }, tap: ['map', 'talk', '.nbsign'], answer: 'right' as const })),
  ...(['fmul', 'farea'] as const).flatMap((skill) => [1, 3, 4, 5].flatMap((rung) => (skill === 'fmul' ? ['gift', 'treaty'] as const : ['treaty'] as const).map((what) => ({ name: `${people}-12-${skill}-${what}-${rung}`, people, day: 50, rung, first: skill, today: '2027-02-12', rival: { ...met, trust: 5 }, tap: ['map', 'talk', what === 'gift' ? '.nbgift[data-gift="fancy"]' : '.nbsign'], answer: rung === 4 ? 'missed' as const : 'right' as const })))),
  { name: `${people}-11-friend`, people, day: 50, rung: 2, rival: { ...met, trust: 8 }, tap: ['map', 'talk', '.nbgift[data-gift="fancy"]'], answer: 'right' as const },
]);

function save(s: Scene): SaveData {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: s.people, talents: ['sage', 'drillmaster', 'keen-eye'] };
  let r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
  if (!s.plain) for (let d = 2; d <= s.day; d++) { r = growRivals({ ...r, day: d }).realm; if (s.stopAt === 'seed' && d > 30 && r.rivals![0].seed && r.rivals![0].seed.x !== r.rivals![0].towns[r.rivals![0].seed.from].x) { s.day = d; break; } } // their realm, grown to that day (M3d)
  const v = { ...r.rivals![0], ...s.rival }, home = s.stopAt === 'seed' ? v.seed! : s.stopAt === 'new' ? v.towns.at(-1)! : v.towns[0], isl = islandOf(r);
  let hero: Hex = r.towns[0];
  if (s.near) { const path = pathTo(isl, r.towns[0], home, 400); hero = path[path.length - 1 - s.near] ?? hero; }
  const fog = unpackBits(r.explored);
  for (const i of seen([hero, ...(s.rival ? [home] : [])], s.near ? 4 : 2)) fog.add(i);
  const st = { rung: s.rung ?? 1, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  r = {
    ...r, day: s.day, harvest: 'done', event: null, hero, movesLeft: 6, explored: packBits(fog), rivals: [v], raids: { n: 1, held: 1, lost: 0, next: s.day + 9 },
    gold: Q.int(s.poor ? 1 : 12).toJSON(), food: Q.int(s.poor ? 2 : 30).toJSON(), wood: s.poor ? 1 : 9, stone: s.poor ? 0 : 7, skills: { share: st, mulw: { ...st, rung: 2 }, addsub: { ...st, rung: 3 }, ...(s.first ? Object.fromEntries(['share', 'fmul', 'farea'].map((k) => [k, { ...st, history: [{ at: k === s.first ? 1 : 5, rung: st.rung, outcome: 'first' as const }] }])) : {}) },
    towns: r.towns.map((t) => ({ ...t, citizens: 11, hall: 2, built: ['hall', 'farm', 'dwelling'], jobs: { farmer: 5 } })), monsters: r.monsters.filter((m) => distance(m, hero) > 1),
    tally: { fmul: Array.from({ length: 5 }, () => [1, 0, 0, 0, 0]), farea: Array.from({ length: 5 }, () => [1, 0, 0, 0, 0]), share: Array.from({ length: 5 }, () => [1, 0, 0, 0, 0]), mulw: Array.from({ length: 5 }, () => [1, 0, 0, 0, 0]), addsub: Array.from({ length: 5 }, () => [1, 0, 0, 0, 0]) },
    guide: s.tip ? { all: true, seen: Object.fromEntries(LESSONS.filter((l) => l.id !== 'neighbor').map((l) => [l.id, [1, 1] as [number, number]])) } : playedBefore(),
  } as Realm;
  return { v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r };
}

interface Shown { answer: { display: string }; traps: { value: string; misconception: string }[] }
const browser = await chromium.launch();
for (const s of SCENES.filter((x) => x.name.includes(ONLY))) {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(s.name, 'PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript((today: string) => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', today, checks: 'none' }; }, s.today ?? '2027-01-20');
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode(save(s)));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back', { timeout: 4000 });
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForSelector('.screen.play, .screen.nbmeet');
  for (const x of await page.$$('.notestack .close')) await x.click().catch(() => undefined);
  const them = save(s).realm!.rivals![0], home = s.stopAt === 'seed' ? them.seed! : s.stopAt === 'new' ? them.towns.at(-1)! : them.towns[0];
  for (const q of s.tap ?? []) {
    if (q === 'map') { const b = await page.$('.gomap, button:has-text("🗺️ Map")'); if (b) await b.click(); }
    else if (q === 'town') { await page.evaluate((i: number) => (window as unknown as { __VERDE_TEST: { lookAt(i: number): void } }).__VERDE_TEST.lookAt(i), idx(home)); await page.waitForTimeout(200); await page.click(`${s.stopAt === 'seed' ? '.hex' : '.townmark'}[data-i="${idx(home)}"]`, { force: true }); }
    else if (q === 'talk') await page.click('.nbtalk');
    else await page.click(q, { timeout: 3000 }).catch((e: Error) => console.log(s.name, q, e.message.split('\n')[0]));
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(s.tip ? 900 : 250);
  const shot = (n = '') => page.screenshot({ path: join(OUT, `${s.name}${n}.png`) });
  const check = async (when: string) => {
    const bad = await page.evaluate(() => {
      const out: string[] = [], stage = document.querySelector('.screen')!.getBoundingClientRect();
      for (const e of Array.from(document.querySelectorAll<HTMLElement>('.screen button:not(.hud *):not(.nbgift), .screen p, .screen h2:not(.ribbon), .screen .bubble, .screen section, .screen .ask'))) {
        const b = e.getBoundingClientRect();
        if (!b.width || getComputedStyle(e).visibility === 'hidden') continue;
        if (b.right > stage.right + 1 || b.bottom > stage.bottom + 1 || b.left < stage.left - 1 || b.top < stage.top - 1) out.push(`off the stage: ${(e.textContent ?? '').slice(0, 40)}`);
        if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && e.clientWidth) out.push(`too wide: ${(e.textContent ?? '').slice(0, 40)}`);
      }
      const bar = document.querySelector('footer.bar')?.getBoundingClientRect().top ?? 9999, low = Math.max(0, ...Array.from(document.querySelectorAll('.nbbox, .nbside > *')).map((e) => e.getBoundingClientRect().bottom));
      if (low > bar + 1) out.push(`${Math.round(low - bar)} pixels under the bottom bar`);
      const main = document.querySelector('.card .main');
      if (main && main.scrollHeight > main.clientHeight + 2) out.push(`the card scrolls: ${main.scrollHeight} in ${main.clientHeight}`);
      return out;
    });
    for (const x of bad) console.log(`${s.name} ${when}: ${x}`);
  };
  await shot(); await check('');
  if (s.answer) {
    const star = await page.$('.example button:has-text("Now try yours")'); // a new step starts with one worked out
    if (star) { await star.click(); await page.waitForTimeout(450); await shot('-a-mine'); await check('after the example'); }
    const typed = async (text: string) => {
      const box = await page.$('.twin .fentry, .main > .answerrow .fentry');
      const m = /^(?:(\d+) ?)?(?:(\d+)\/(\d+))?$/.exec(text)!;
      if (box) { const [w, n, d2] = await box.$$('input'); await w.fill(m[1] ?? ''); await n.fill(m[2] ?? ''); await d2.fill(m[3] ?? ''); await w.focus(); } else await page.fill('input.answer', text);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
    };
    const p = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { problem: Shown } }).__VERDE_TEST.problem) as Shown;
    const wrong = () => { const t = p.traps.find((x) => x.misconception.startsWith('share')) ?? p.traps[0], q = Q.fromJSON(t.value); return q.toMixed(); };
    if (s.answer !== 'right') { await typed(wrong()); await shot('-b-miss'); await check('after a miss'); }
    if (s.answer === 'missed') { await typed(wrong()); await shot('-c-worked'); await check('worked out'); await page.waitForTimeout(400); await page.click('text=Skip it'); await page.waitForTimeout(300); } else await typed(p.answer.display);
    await shot('-d-done'); await check('at the end');
    await page.waitForTimeout(400);
    await page.click('.cardbtns .go'); await page.waitForTimeout(300);
    await shot('-e-after'); await check('back with them');
  }
  await page.context().close();
}
await browser.close();
