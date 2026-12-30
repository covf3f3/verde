/**
 * Verde · look at the two bolder rivals (M3i): Count Antonio and Emperor Peng, their meetings, visits, letters, world
 * spells, marches, a friend's help and their tips.
 *
 *   npx tsx tools/game/see_bold.ts <folder> [name part]
 *
 * Every screen at 1024 x 576, with a line for anything that runs off the stage, scrolls, or slides under the bottom bar.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Q } from '../../src/math/rational';
import type { PeopleId, RulerChoice } from '../../src/game/data';
import { TRAINS, emptySlots, slotsFrom } from '../../src/game/army';
import { distance, idx, packBits, seen, unpackBits } from '../../src/game/island';
import { TOWN_SPACING, foundTown, foundingProblem, newRealm, type Realm, type Town } from '../../src/game/realm';
import { LESSONS, playedBefore } from '../../src/game/guide';
import { toCode, type SaveData } from '../../src/game/save';
import { RIVALS, change, rival, type Rival, type RivalId } from '../../src/game/rivals';
import { growRivals } from '../../src/game/growing';
import { march, warMorning } from '../../src/game/war';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2], ONLY = process.argv[3] ?? '';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });

interface Scene { name: string; id: RivalId; day?: number; rival?: Partial<Rival>; more?: (r: Realm) => Realm; tap?: string[]; answer?: 'right' | 'missed'; tip?: string; today?: string; rung?: number; film?: true }
const met = { met: 80, how: 'letter' as const, next: 999 }, names = ['Clover Hollow', 'Fern Gap', 'Duskfield', 'Willowmere', 'Otterby', 'Sandy Nook'];
const two = ['antonio', 'peng'] as const;
const letter = (id: RivalId) => (r: Realm): Realm => { const x = warMorning(change(r, id, { next: 0 })).realm; return x; };
const strong = (id: RivalId) => (r: Realm): Realm => { const x = letter(id)(r), w = rival(x, id).warning!; const y = warMorning({ ...x, day: w.go, towns: x.towns.map((t, i) => (i === w.town ? { ...t, garrison: slotsFrom({ drone: process.env.LATE === '1' ? 99 : 20 }).slots } : t)) }).realm; return y; };
const onRoad = (id: RivalId, friend = 6) => (r: Realm): Realm => { const x = march({ ...r, day: r.day }, id, 1).realm; return change(x, 'otto', { met: 45, how: 'found', trust: friend }); };
const SCENES: Scene[] = two.flatMap((id): Scene[] => [
  { name: `${id}-01-found`, id, day: 84, rival: { met: 84, how: 'found', hello: true, trust: 1 } },
  { name: `${id}-02-letter`, id, day: 87, rival: { met: 87, how: 'letter', hello: true } },
  ...[0, 5, 7, 12].map((trust, k): Scene => ({ name: `${id}-03-visit-${k + 1}`, id, day: 88 + k * 7, rival: { ...met, trust, gifts: k, ...(k === 2 ? { peace: { from: 100, until: id === 'peng' ? 114 : 128 }, treaties: 1 } : {}), ...(k === 3 ? { helped: true, gift: 107 } : {}) }, tap: ['map', 'talk'] })),
  { name: `${id}-04-war`, id, day: 95, rival: { ...met, war: 90 }, tap: ['map', 'talk'] },
  { name: `${id}-05-tempted`, id, day: 90, rival: { ...met, trust: 6 }, more: letter(id) },
  { name: `${id}-05-warned`, id, day: 90, rival: met, more: letter(id) },
  { name: `${id}-06-warned-visit`, id, day: 90, rival: { ...met, trust: 6 }, more: letter(id), tap: ['.cardbtns .go'] },
  { name: `${id}-07-strong`, id, day: 90, rival: met, more: strong(id) },
  { name: `${id}-08-sky`, id, day: 95, rival: { ...met, sky: { since: 95 }, showing: 'sky' } },
  { name: `${id}-09-gold`, id, day: 95, rival: { ...met, sky: { since: 90 } }, tap: [id === 'antonio' ? '.hud [aria-label*="gold"]' : '.hud [aria-label*="food"]'] },
  { name: `${id}-10-road`, id, day: 95, rival: met, more: onRoad(id), tap: ['.raidbtn'] },
  { name: `${id}-11-road-no-friend`, id, day: 95, rival: met, more: onRoad(id, 0), tap: ['.raidbtn'] },
  { name: `${id}-12-friend`, id, day: 95, rival: met, more: onRoad(id), tap: ['map', '.nbtalk'] },
  ...[2, 4, 5].map((rung): Scene => ({ name: `${id}-13-aid-${rung}`, id, day: 95, rung, rival: met, more: onRoad(id), tap: ['.raidbtn', '.aidbtn'], answer: rung === 4 ? 'missed' : 'right' })),
  { name: `${id}-14-aid-early`, id, day: 95, today: '2026-12-28', rival: met, more: onRoad(id), tap: ['.raidbtn', '.aidbtn'], answer: 'right' },
  { name: `${id}-15-treaty`, id, day: 95, rung: 3, rival: { ...met, trust: 5 }, tap: ['map', 'talk', '.nbsign'] },
  { name: `${id}-16-tip`, id, day: 95, rival: { ...met, trust: 6 }, tip: id === 'antonio' ? 'weaktown' : 'tribute', tap: id === 'antonio' ? ['map', 'weak'] : ['map', 'talk'] },
]);

function save(s: Scene): SaveData {
  const people: PeopleId = 'hive', ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['sage', 'drillmaster', 'keen-eye'] }, day = s.day ?? 90;
  let r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
  const a = rival(r, s.id).towns[0], isWeak = (h: { x: number; y: number }) => distance(h, a) <= 16 && !foundingProblem(r, h);
  const spots = Array.from({ length: 144 * 144 }, (_, i) => ({ x: i % 144, y: Math.floor(i / 144) })), weak = spots.filter(isWeak).sort((p, q) => distance(p, a) - distance(q, a))[0] ?? { x: a.x + TOWN_SPACING, y: a.y };
  const town = (k: number, h: { x: number; y: number }): Town => ({ ...r.towns[0], ...h, name: names[k], founded: 20 + k, citizens: 11 - k, hall: 2, built: ['hall', 'farm', 'dwelling', 'market'], jobs: { farmer: 5 }, garrison: k ? slotsFrom({ drone: 1 + k }).slots : emptySlots() });
  r = { ...r, towns: [town(0, r.towns[0]), town(1, weak)] };
  for (let d = 2; d <= day; d++) r = growRivals({ ...r, day: d }).realm;
  const fog = unpackBits(r.explored), st = { rung: s.rung ?? 1, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  for (const i of seen([...r.towns, a], 4)) fog.add(i);
  const skills = ['share', 'fmul', 'farea', 'scale', 'mulw', 'addsub'];
  r = {
    ...r, day, harvest: 'done', event: null, movesLeft: 6, explored: packBits(fog), raids: { n: 1, held: 1, lost: 0, next: day + 90 }, gold: Q.int(12).toJSON(), food: Q.int(60).toJSON(), wood: 9, stone: 7,
    skills: Object.fromEntries(skills.map((k) => [k, st])), tally: Object.fromEntries(skills.map((k) => [k, Array.from({ length: 5 }, () => [1, 0, 0, 0, 0])])),
    guide: s.tip ? { all: true, seen: Object.fromEntries(LESSONS.filter((l) => l.id !== s.tip).map((l) => [l.id, [1, 1] as [number, number]])) } : playedBefore(),
  } as Realm;
  r = change(r, s.id, s.rival ?? met);
  if (process.env.LATE === '1') r = change(r, s.id, { towns: rival(r, s.id).towns.map((t, i) => { const [, b, c, d] = TRAINS[RIVALS[s.id].people]; return { ...t, start: 14, since: day, guard: 14, elites: { [b]: 4, [c]: 3, [d]: 2 - (i % 2) } }; }) }); // LATE=1: all four kinds of soldier in every town (M3s)
  if (s.more) r = s.more(r);
  return { v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r };
}

const browser = await chromium.launch();
for (const s of SCENES.filter((x) => x.name.includes(ONLY))) {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(s.name, 'PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript((today: string) => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', today, checks: 'none' }; }, s.today ?? '2027-02-20');
  const data = save(s);
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode(data));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back', { timeout: 4000 }).catch(async () => console.log(s.name, 'REFUSED', (await page.textContent('.screen'))?.slice(0, 200)));
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  await page.waitForSelector('.screen.play, .screen.nbmeet');
  for (const x of await page.$$('.notestack .close')) await x.click().catch(() => undefined);
  const k = data.realm!.rivals!.findIndex((v) => v.id === s.id);
  for (const q of s.tap ?? []) {
    if (q === 'map') { const b = await page.$('.gomap, button:has-text("🗺️ Map")'); if (b) await b.click(); }
    else if (q === 'talk') await page.click(`.nbtalk >> nth=${data.realm!.rivals!.slice(0, k).filter((v) => v.met !== undefined).length}`);
    else if (q === 'weak') { await page.evaluate((i: number) => (window as unknown as { __VERDE_TEST: { lookAt(i: number): void } }).__VERDE_TEST.lookAt(i), idx(data.realm!.towns[1])); await page.waitForTimeout(500); await page.click(`.townmark[data-i="${idx(data.realm!.towns[1])}"]`, { force: true }); await page.waitForTimeout(700); }
    else await page.click(q, { timeout: 3000 }).catch((e: Error) => console.log(s.name, q, e.message.split('\n')[0]));
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(s.tip ? 900 : 250);
  const shot = (n = '') => page.screenshot({ path: join(OUT, `${s.name}${n}.png`) });
  const check = async (when: string) => {
    const bad = await page.evaluate(() => {
      const out: string[] = [], stage = document.querySelector('.screen')!.getBoundingClientRect();
      for (const e of Array.from(document.querySelectorAll<HTMLElement>('.screen button:not(.hud *):not(.nbgift), .screen p, .screen h2:not(.ribbon), .screen .bubble, .screen section, .screen .ask, .raidlines li'))) {
        const b = e.getBoundingClientRect();
        if (!b.width || getComputedStyle(e).visibility === 'hidden') continue;
        if (b.right > stage.right + 1 || b.bottom > stage.bottom + 1 || b.left < stage.left - 1 || b.top < stage.top - 1) out.push(`off the stage: ${(e.textContent ?? '').slice(0, 40)}`);
        if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && e.clientWidth) out.push(`too wide: ${(e.textContent ?? '').slice(0, 40)}`);
      }
      const bar = document.querySelector('footer.bar')?.getBoundingClientRect().top ?? 9999, low = Math.max(0, ...Array.from(document.querySelectorAll('.nbbox, .nbside > *')).map((e) => e.getBoundingClientRect().bottom));
      if (low > bar + 1) out.push(`${Math.round(low - bar)} pixels under the bottom bar`);
      const main = document.querySelector('.card .main'), list = document.querySelector('.raidlines');
      if (main && main.scrollHeight > main.clientHeight + 2) out.push(`the card scrolls: ${main.scrollHeight} in ${main.clientHeight}`);
      if (list && list.scrollHeight > list.clientHeight + 2) out.push(`the army's facts scroll: ${list.scrollHeight} in ${list.clientHeight}`);
      return out;
    });
    for (const x of bad) console.log(`${s.name} ${when}: ${x}`);
  };
  await shot(); await check('');
  if (s.answer) {
    type P = { answer: { display: string }; sort?: { cards: { lane: number }[] } };
    const p = await page.evaluate(() => (window as unknown as { __VERDE_TEST: { problem: P } }).__VERDE_TEST.problem) as P;
    const put = async (right: boolean) => { for (const [i, c] of p.sort!.cards.entries()) await page.click(`.sortrow >> nth=${i} >> .slot >> nth=${right ? c.lane : (c.lane + 1) % 3}`); await page.click('.sortside button:has-text("Check")'); await page.waitForTimeout(300); };
    if (s.answer === 'missed') { await put(false); await put(false); await shot('-b-worked'); await check('worked out'); await page.waitForTimeout(400); await page.click('text=Skip it'); }
    else if (p.sort) await put(true);
    else { const box = await page.$('.main > .answerrow .fentry'), m = /^(?:(\d+) ?)?(?:(\d+)\/(\d+))?$/.exec(p.answer.display); if (box && m) { const [w, n, d] = await box.$$('input'); await w.fill(m[1] ?? ''); await n.fill(m[2] ?? ''); await d.fill(m[3] ?? ''); await w.focus(); } else await page.fill('input.answer', p.answer.display); await page.keyboard.press('Enter'); }
    await page.waitForTimeout(300);
    await shot('-c-done'); await check('at the end');
    await page.waitForTimeout(400);
    await page.click('.cardbtns .go'); await page.waitForTimeout(300);
    await shot('-d-after'); await check('back again');
  }
  await page.context().close();
}
await browser.close();
