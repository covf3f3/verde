/**
 * Verde · see the rhythm in battle (M5), to check by eye: the first question, a fact played on the beat, off it, with a wrong drum, waited for, at the
 * pace a teacher sets and with less motion. It plays the drums itself, on time, through the game's own keys.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_beat.ts <folder> [name part]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { slotsFrom, type UnitId } from '../../src/game/army';
import { FACTS, newFacts, type FactLog } from '../../src/game/facts';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = resolve(process.argv[2] ?? ''), ONLY = process.argv[3] ?? '';
if (!process.argv[2]) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof browser.newContext>>['newPage']>>;
const turned = (hidden: 0 | 1): FactLog => ({ ...known(), by: Object.fromEntries(FACTS.map((k) => [k, [1, 5, 2, 0, 5, 0, 1, hidden, 0, 0, 0, 1, 0]])) as FactLog['by'], level: 3 });
const known = (over: Partial<FactLog> = {}): FactLog => ({ ...newFacts(), by: Object.fromEntries(FACTS.map((k) => [k, [1, 0, 2, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0]])) as FactLog['by'], ...over });

async function open(o: { facts?: FactLog; pace?: string; seed?: number; army?: Record<string, number>; unit?: string; count?: number; field?: string; still?: boolean; drums?: boolean; stand?: [number, number][]; lucky?: boolean }): Promise<Page> {
  const page = await (await browser.newContext({ ...(process.env.VIDEO ? { recordVideo: { dir: OUT, size: { width: 1366, height: 647 } } } : {}), viewport: { width: 1366, height: 647 }, reducedMotion: o.still ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
  await page.addInitScript('window.__name = (f) => f'); // esbuild names the functions inside evaluate
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', sounds: [] }; });
  await page.goto('https://verde.test/');
  await page.evaluate((x: { start: object; monster: object; field: string }) => (window as unknown as { __VERDE_TEST: { battle(o: object, m: object, f: string): void } }).__VERDE_TEST.battle(x.start, x.monster, x.field),
    { start: { stand: o.stand, army: slotsFrom(o.army ?? { drone: 5, squirrel: 4 }).slots, luck: { good: o.lucky ? 12 : 0, bad: 0 }, rhythm: o.drums === false ? undefined : { facts: o.facts ?? known(), pace: o.pace, seed: o.seed ?? 5, day: 20 } }, monster: { id: 9, kind: 'lair', unit: o.unit ?? 'newt', count: o.count ?? 8, x: 5, y: 5 }, field: o.field ?? 'pond' });
  await page.waitForSelector('.fightbox'); await page.waitForTimeout(400);
  return page;
}
const shot = (page: Page, name: string) => page.screenshot({ path: join(OUT, `${name}.png`) });
type Beat = { card: { hits: number[]; a: number; b: number; product: number; mode: string; op: string; nums: number[] }; beats: { call: number[]; due: number[]; hits: number[]; part: number[]; big: number[]; ms: number; rhythm: string }; t0: number };
const beat = (page: Page): Promise<Beat> => page.evaluate(() => (window as unknown as { __VERDE_TEST: { beat: Beat } }).__VERDE_TEST.beat);
/** Press the right keys, `offs` ms from each beat; `wrong`: the beat to miss on purpose. Pictures on the way. */
async function drum(page: Page, name: string, offs = [0, 0, 0], wrong = -1): Promise<void> {
  await page.waitForSelector('.beattrack', { timeout: 8000 }).catch(async (e: Error) => { await shot(page, `${name}-stuck`); throw e; }); const b = await beat(page), KEYS = ['a', 'w', 'd'];
  console.log(name, `${b.card.nums[0]} ${b.card.op} ${b.card.nums[1]} = ${b.card.nums[2]}`, b.card.mode, b.beats.rhythm, `${b.beats.ms} ms`);
  await page.waitForTimeout(700); await shot(page, `${name}-1-call`);
  await page.evaluate((x: { b: Beat; offs: number[]; wrong: number; keys: string[] }) => { x.b.beats.due.forEach((t, k) => { if (x.wrong >= 0 && k > x.wrong) return; const d = k === x.wrong ? (x.b.beats.hits[k] + 1) % 3 : x.b.beats.hits[k]; setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: x.keys[d], bubbles: true, cancelable: true })), Math.max(0, x.b.t0 + t + (x.offs[k] ?? 0) - performance.now())); }); }, { b, offs, wrong, keys: KEYS });
  const at = async (ms: number) => { const left = await page.evaluate((x: { t0: number; ms: number }) => x.t0 + x.ms - performance.now(), { t0: b.t0, ms }); if (left > 0) await page.waitForTimeout(left); };
  await at(b.beats.due[0] - 330); await shot(page, `${name}-2-coming`);
  await at(b.beats.due[0] + offs[0] + 120); await shot(page, `${name}-3-first`);
  await at(b.beats.due[1] + offs[1] + 150); await shot(page, `${name}-4-second`);
  await at(b.beats.due[2] + (offs[2] ?? 0) + 140); await shot(page, `${name}-5-third`);
  if (b.beats.due.length > 3) { await at(b.beats.due[3] - 260); await shot(page, `${name}-5b-switched`); await at(b.beats.due[4] + 140); await shot(page, `${name}-5c-fifth`); }
  await page.waitForTimeout(450); await shot(page, `${name}-6-said`);
  await page.waitForTimeout(900); await shot(page, `${name}-7-math`);
}
const strike = async (page: Page, n = 0) => { await page.locator('.ftbtn:not([disabled])').nth(n).click(); };
const RUN: Record<string, () => Promise<void>> = {
  // The cricket teaches (M5d, coach.ts): a brand-new student's first fact, a picture every quarter second; then the first block and its riposte, which wait.
  coach: async () => {
    const p = await open({ facts: newFacts() }); await strike(p); await p.waitForSelector('.beattrack'); const b = await beat(p);
    const at = async (ms: number) => { const left = await p.evaluate((x: { t0: number; ms: number }) => x.t0 + x.ms - performance.now(), { t0: b.t0, ms }); if (left > 0) await p.waitForTimeout(left); };
    console.log('coach', b.beats.call.join(' '), '|', b.beats.due.join(' ')); let n = 0;
    for (const t of [200, b.beats.call[0] + 60, b.beats.call[1] + 60, b.beats.call[2] + 60, b.beats.call[2] + 620, b.beats.due[0] - 80, b.beats.due[0] + 1900]) { await at(t); await shot(p, `coach-${++n}`); }
    for (const h of b.beats.hits) { await p.keyboard.press(['a', 'w', 'd'][h]); await p.waitForTimeout(700); await shot(p, `coach-${++n}`); }
    await p.close();
  },
  // A hit's equation in time with the drums (M5d): a picture every 300 ms from the press that made it, until the field is quiet again. `off`: pressed late.
  ...Object.fromEntries((['mine', 'mine-wrong', 'block', 'block-shot', 'block-wrong', 'block-pass'] as const).map((how) => [`live-${how}`, async () => {
    const own = how.startsWith('mine'), p = await open({ facts: { ...(own ? known({ level: 1 }) : turned(1)), taught: [3, 4, 3] as [number, number, number], guard: [1, 0, 0, 0] as [number, number, number, number] }, army: { badger: 5, drone: 4 }, unit: how === 'block-shot' ? 'bandit' : 'wolf', count: 6, field: 'meadow' }), keys = ['a', 'w', 'd']; let n = 0;
    if (own) { for (let k = 0; k < 9 && !(await p.$('.ftbtn:not([disabled])')); k++) { await p.click('.fbtop button:has-text("Skip")').catch(() => undefined); await p.waitForTimeout(400); if (await p.$('.beattrack')) await p.waitForSelector('.beattrack', { state: 'detached', timeout: 30000 }); } await strike(p); }
    else for (let k = 0; k < 12 && !(await p.$('.beattrack')); k++) { const b = p.locator('.fbtop button:has-text("Skip")'); if (await b.isEnabled().catch(() => false)) await b.click(); await p.waitForTimeout(350); }
    await p.waitForSelector('.beattrack'); const b = await beat(p), theirs = own ? -1 : b.beats.part.lastIndexOf(0), t0 = Date.now(); console.log(`live-${how}`, `${b.card.nums.slice(0, 2).join(b.card.op)}`, b.beats.ms, b.beats.due.join(' '));
    await p.evaluate((x: { hits: number[]; keys: string[]; from: number; wrong: number; skip: boolean }) => { // each note on its beat; the track's own clock says when, so a line that stood still is waited for
      const w = window as never as { __VERDE_TEST: { beat: { at(): number; lap(): number; open(): boolean; beats: { due: number[] } } } }, t = w.__VERDE_TEST.beat; let k = x.from;
      const go = () => { if (!t.open() || k >= x.hits.length || (x.skip && k === x.from)) return; if (t.at() === k && t.lap() >= t.beats.due[k] - 6) { const d = k === x.wrong ? (x.hits[k] + 1) % 3 : x.hits[k]; for (const e of ['keydown', 'keyup']) setTimeout(() => document.dispatchEvent(new KeyboardEvent(e, { key: x.keys[d], bubbles: true })), e === 'keyup' ? 90 : 0); k++; } requestAnimationFrame(go); }; go(); },
    { hits: b.beats.hits, keys, from: own ? 0 : theirs, wrong: how === 'mine-wrong' ? b.beats.hits.length - 1 : how === 'block-wrong' ? theirs : -1, skip: how === 'block-pass' });
    await p.waitForFunction((k: number) => (window as never as { __VERDE_TEST: { beat: { at(): number } } }).__VERDE_TEST.beat.at() > k, own ? b.beats.hits.length - 1 : theirs, { timeout: 30000, polling: 'raf' }); const from = Date.now(); let quiet = 0;
    while (quiet < 3 && n < 60) { await shot(p, `live-${how}-${String(++n).padStart(2, '0')}-${String(Date.now() - from).padStart(5, '0')}`); quiet = (await p.$('.fwin, .fmath, .beattrack:not(.gone)')) ? 0 : quiet + 1; await p.waitForTimeout(230); }
    console.log(`  pressed ${from - t0} ms in; quiet again after ${Date.now() - from} ms, ${n} pictures`); await p.close();
  }])),
  // One blow on more than one group at once (M5d): the student's own, with and without the drums, and the other side's on two of the student's.
  ...Object.fromEntries((['beetle', 'wyrm', 'hydra', 'beetle-plain', 'theirs-hydra', 'theirs-wyrm'] as const).map((how) => [`both-${how}`, async () => {
    const theirs = how.startsWith('theirs'), unit = (theirs ? how.slice(7) : how.replace('-plain', '')) as UnitId, drums = how !== 'beetle-plain'; let n = 0;
    for (let seed = 1; seed < 40 && !n; seed++) {
      const facts = { ...(theirs ? turned(1) : known({ level: 1 })), taught: [3, 4, 3] as [number, number, number], guard: [1, 0, 0, 0] as [number, number, number, number] };
      const p = await open({ facts, seed, drums, army: theirs ? { badger: 4, drone: 4, beetle: 3 } : { [unit]: unit === 'beetle' ? 4 : 2 }, unit: theirs ? unit : 'wolf', count: theirs ? 1 : 9, field: 'meadow', stand: theirs ? (unit === 'hydra' ? [[3, 3], [4, 4], [3, 5], [6, 4]] : [[2, 3], [3, 3], [1, 3], [6, 3]]) : unit === 'hydra' ? [[4, 3], [6, 2], [6, 3], [5, 4]] : undefined });
      const many = () => p.evaluate(() => Array.from(document.querySelectorAll('.ftbtn:not([disabled])')).findIndex((b) => /and the|hits [2-9]/.test(b.textContent ?? '')));
      for (let k = 0; k < 14 && !n; k++) {
        if (await p.$('.battle .go, .fbover')) break;
        if (await p.$('.beattrack')) { // theirs: block on the beat, and see who else it lands on
          const b = await beat(p), th = b.beats.part.lastIndexOf(0); await p.waitForFunction((d: number) => (window as never as { __VERDE_TEST: { beat: { lap(): number } } }).__VERDE_TEST.beat.lap() >= d - 8, b.beats.due[th], { polling: 'raf', timeout: 20000 }); await p.keyboard.press(['a', 'w', 'd'][b.beats.hits[th]]);
          await p.waitForTimeout(320); const two = (await p.$$('.fwin')).length > 1; for (let j = 0; j < (two ? 14 : 0); j++) { await shot(p, `both-${how}-${String(++n).padStart(2, '0')}`); await p.waitForTimeout(260); }
          if (!two) { const t = b.beats.hits.length; if (t > th + 1) { await p.waitForFunction((d: number) => (window as never as { __VERDE_TEST: { beat: { lap(): number } } }).__VERDE_TEST.beat.lap() >= d, b.beats.due[t - 1], { polling: 'raf', timeout: 20000 }).catch(() => undefined); await p.keyboard.press(['a', 'w', 'd'][b.beats.hits[t - 1]]); } await p.waitForSelector('.beattrack', { state: 'detached', timeout: 30000 }); }
          continue;
        }
        const at = theirs ? -1 : unit === 'hydra' ? ((await p.$('.ftbtn:not([disabled])')) ? 0 : -1) : await many();
        if (at >= 0) {
          await p.locator('.ftbtn:not([disabled])').nth(at).click();
          if (drums) { await p.waitForSelector('.beattrack'); const b = await beat(p); for (const [i, d] of b.beats.hits.entries()) { await p.waitForFunction((x: number) => (window as never as { __VERDE_TEST: { beat: { lap(): number } } }).__VERDE_TEST.beat.lap() >= x - 8, b.beats.due[i], { polling: 'raf', timeout: 20000 }); await p.keyboard.press(['a', 'w', 'd'][d]); } } else await p.waitForSelector('.fwin.boom');
          for (let j = 0; j < 15; j++) { await shot(p, `both-${how}-${String(++n).padStart(2, '0')}`); await p.waitForTimeout(j < 4 ? 40 : 260); }
          break;
        }
        const s = p.locator('.fbtop button:has-text("Skip")'); if (await s.isEnabled().catch(() => false)) await s.click(); await p.waitForTimeout(400);
      }
      await p.close();
      if (n) console.log(`both-${how}`, `seed ${seed}, ${n} pictures`);
    }
    if (!n) console.log(`both-${how}`, 'never lined two up');
  }])),
  ...Object.fromEntries((['on', 'off', 'wrong', 'missed'] as const).map((how) => [`riposte-${how}`, async () => {
    const p = await open({ facts: { ...turned(1), taught: [3, 4, 3] as [number, number, number] }, army: { badger: 5 }, unit: 'wolf', count: 6, field: 'meadow', stand: process.env.STAND ? JSON.parse(process.env.STAND) as [number, number][] : undefined }); let n = 0; // STAND=[[2,4],[3,4],[8,1]]: where everybody is, to see the riposte's sign make way
    for (let k = 0; k < 12 && !(await p.$('.beattrack')); k++) { const b = p.locator('.fbtop button:has-text("Skip")'); if (await b.isEnabled().catch(() => false)) await b.click(); await p.waitForTimeout(350); }
    await p.waitForSelector('.beattrack'); const b = await beat(p), last = b.beats.part.indexOf(1) - 1, keys = ['a', 'w', 'd'];
    console.log(`riposte-${how}`, b.beats.due.join(' '), 'parts', b.beats.part.join('')); const g = p;
    await g.waitForTimeout(900); await shot(g, `riposte-${how}-${++n}-theirs`);
    await g.waitForSelector('.beattrack.bhold', { timeout: 9000 }); await g.waitForTimeout(900); await shot(g, `riposte-${how}-${++n}-block-waits`);
    if (how === 'missed') { await g.keyboard.press(keys[(b.beats.hits[last] + 1) % 3]); await g.waitForTimeout(500); await shot(g, `riposte-${how}-${++n}-landed`); await g.waitForTimeout(1500); await shot(g, `riposte-${how}-${++n}-after`); await p.close(); return; }
    await g.keyboard.press(keys[b.beats.hits[last]]);
    // The block's math, and then the riposte a step at a time (M5f): its fact on the track, its answers on the buttons, the charge.
    for (const t of [220, 500]) { await g.waitForTimeout(t); await shot(g, `riposte-${how}-${++n}-math`); } await g.waitForSelector('.bplate:not([hidden])', { timeout: 15000 }); for (const t of [60, 260, 260, 120, 500]) { await g.waitForTimeout(t); await shot(g, `riposte-${how}-${++n}-fact`); }
    if (how === 'off') { await g.waitForTimeout(2600); await shot(g, `riposte-${how}-${++n}-waits`); } else await g.waitForFunction(() => { const x = (window as never as { __VERDE_TEST: { beat: { lap(): number; beats: { due: number[] } } } }).__VERDE_TEST.beat; return x.lap() >= x.beats.due.at(-1)! - 30; }, null, { polling: 'raf' });
    const hit = b.beats.hits.at(-1)!; await g.keyboard.press(keys[how === 'wrong' ? (hit + 1) % 3 : hit]); for (const t of [120, 500, 900]) { await g.waitForTimeout(t); await shot(g, `riposte-${how}-${++n}-hit`); }
    await p.close();
  }])),
  // Each rhythm once, on a fact that's still being learned or one the student has (M5a).
  ...Object.fromEntries((['chant', 'gallop', 'snap'] as const).map((name, i) => [name, async () => { for (let s = 1; s < 60; s++) { const p = await open({ facts: { ...turned(1), level: i + 1 }, seed: s }); await strike(p, 1); await p.waitForSelector('.beattrack'); const b = await beat(p); if (b.beats.rhythm !== name) { await p.context().close(); continue; } await drum(p, name); return; } }])),
  // A power fact on the beat that isn't a lucky hit ends in a flurry (M5f), filmed: VIDEO=1. A unit of each kind, then a whole combo, then less motion.
  ...Object.fromEntries((['drone', 'beetle', 'conjurer', 'squirrel', 'badger', 'incantor', 'hornet', 'marauder', 'combo', 'still', 'lucky-late'] as const).map((unit) => [`flurry-${unit}`, async () => {
    const combo = unit === 'combo', who = combo || unit === 'still' ? 'marauder' : unit === 'lucky-late' ? 'badger' : unit;
    for (let s = 11; s < 60; s++) {
      const p = await open({ facts: { ...turned(1), level: combo ? 6 : 0, run: combo ? 0 : 3, guard: [1, 0, 0, 0] }, seed: s, army: { [who]: 3 }, unit: 'golem', count: 2, field: 'quarry', still: unit === 'still', lucky: unit === 'lucky-late', stand: [[4, 3], [5, 3], [9, 1]] });
      for (let k = 0; k < 9 && !(await p.$('.ftbtn:not([disabled])')); k++) { await p.click('.fbtop button:has-text("Skip")'); await p.waitForTimeout(400); await p.waitForFunction(() => !document.querySelector('.fmath') && !document.querySelector('.fightbox.busy'), null, { timeout: 30000 }); }
      await p.evaluate("window.__VERDE_TEST.endings = []"); await strike(p, 0); await p.waitForSelector('.beattrack'); const b = await beat(p), end = b.beats.due.length - 1;
      if (combo && b.beats.part.at(-1) !== 2) { await p.context().close(); continue; }
      const at0 = await p.evaluate((x: { b: Beat; late: number }) => { const keys = ['a', 'w', 'd'], B = x.b.beats; B.due.forEach((t, k) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[B.hits[k]], bubbles: true, cancelable: true })), Math.max(0, x.b.t0 + t + (k === B.due.length - 1 ? x.late : 0) - performance.now()))); return x.b.t0 + B.due.at(-1)! - performance.now(); }, { b, late: unit === 'lucky-late' ? 600 : 0 });
      const t0 = Date.now(); if (!process.env.VIDEO) { await p.waitForTimeout(Math.max(0, at0 - 40)); for (let k = 0; k < 9; k++) await shot(p, `flurry-${unit}-${k}`); }
      await p.waitForSelector('.fwin.boom', { timeout: 20000 }); await p.waitForTimeout(1200); console.log(unit, await p.evaluate("window.__VERDE_TEST.endings.join()"), 'answer at', Math.round(at0), 'of', Date.now() - t0, 'ms', end);
      const path = process.env.VIDEO ? await p.video()!.path() : ''; await p.context().close(); if (path) console.log('video', unit, path); return;
    }
  }])),
  // The fourth in a row on the beat is a power fact (M5a), and with a lucky hit it's the finishing move (M5f): a unit of each kind, filmed.
  ...Object.fromEntries((['drone', 'beetle', 'conjurer', 'squirrel', 'badger', 'incantor', 'hornet', 'marauder'] as const).map((unit) => [`power-${unit}`, async () => {
    const p = await open({ facts: { ...turned(1), level: 0, run: 3 }, seed: 11, army: { [unit]: 3 }, unit: 'golem', count: 3, field: 'quarry', lucky: true }); for (let k = 0; k < 9 && !(await p.$('.ftbtn:not([disabled])')); k++) { await p.click('.fbtop button:has-text("Skip")'); await p.waitForTimeout(400); await p.waitForFunction(() => !document.querySelector('.fmath') && !document.querySelector('.fightbox.busy'), null, { timeout: 30000 }); } await strike(p, 0); await p.waitForSelector('.beattrack'); const b = await beat(p), end = b.beats.due.length - 1;
    await p.evaluate((x: Beat) => { const keys = ['a', 'w', 'd'], late = 0; x.beats.due.forEach((t, k) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[x.beats.hits[k]], bubbles: true, cancelable: true })), Math.max(0, x.t0 + t + (k === x.beats.due.length - 1 ? late : 0) - performance.now()))); }, b);
    await p.waitForSelector('.ult', { timeout: 15000 }); const t0 = Date.now(); let k = 0;
    if (process.env.VIDEO) { await p.waitForFunction(() => !document.querySelector('.ult'), null, { timeout: 20000 }); await p.waitForTimeout(700); const path = await p.video()!.path(); console.log('video', unit, path, 'ends', Date.now() - t0); await p.context().close(); return; }
    while (await p.$('.ult') && k < 110) { await shot(p, `power-${unit}-${String(k++).padStart(2, '0')}`); } console.log(unit, end, k, 'pictures in', Date.now() - t0, 'ms');
  }])),
  // The pause as a long note on the track (M5a): on its way, burning, and still burning for somebody who's thinking. Once plain, and once a power fact.
  ...Object.fromEntries(([['plain', 0, 'drone'], ['strong', 3, 'marauder'], ['strongdrone', 3, 'drone']] as const).map(([name, run, unit]) => [`longnote-${name}`, async () => {
    const p = await open({ facts: { ...turned(1), level: 1, run }, seed: 11, army: { [unit]: 3 }, unit: 'golem', count: 3, field: 'quarry' }); for (let k = 0; k < 9 && !(await p.$('.ftbtn:not([disabled])')); k++) { await p.click('.fbtop button:has-text("Skip")'); await p.waitForTimeout(400); await p.waitForFunction(() => !document.querySelector('.fmath') && !document.querySelector('.fightbox.busy'), null, { timeout: 30000 }); } await strike(p, 0); await p.waitForSelector('.beattrack'); const b = await beat(p), big = b.beats.big[0];
    await p.evaluate((x: { b: Beat; big: number }) => { const keys = ['a', 'w', 'd']; x.b.beats.due.slice(0, x.big).forEach((t, k) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[x.b.beats.hits[k]], bubbles: true, cancelable: true })), Math.max(0, x.b.t0 + t - performance.now()))); }, { b, big });
    const due = b.beats.due, gap = due[big] - due[big - 1];
    for (const [k, ms] of [due[big - 1] - 260, due[big - 1] + gap * 0.18, due[big - 1] + gap * 0.45, due[big - 1] + gap * 0.75, due[big] + 60, due[big] + 1600].entries()) { const left = await p.evaluate((x: { t0: number; ms: number }) => x.t0 + x.ms - performance.now(), { t0: b.t0, ms }); if (left > 0) await p.waitForTimeout(left); await shot(p, `longnote-${name}-${k}`); }
  }])),
  // The block (M5b): right on the beat, right early, wrong, let go, the first one that waits, at a set pace, and with less motion.
  ...Object.fromEntries((['on', 'early', 'wrong', 'pass', 'first', 'own', 'still', 'shot'] as const).map((how) => [`block-${how}`, async () => {
    const p = await open({ facts: { ...turned(1), level: 1, ...(how === 'first' ? {} : { guard: [1, 0, 0, 0] as [number, number, number, number] }) }, seed: 11, pace: how === 'own' ? 'own' : undefined, still: how === 'still', army: { badger: 3 }, unit: how === 'shot' ? 'bandit' : 'wolf', count: 6, field: 'meadow' });
    for (let k = 0; k < 14 && !(await p.$('.beattrack.duel')); k++) { const b = await p.$('.fbtop button:has-text("Skip"):not([disabled])'); if (b) await b.click().catch(() => undefined); await p.waitForTimeout(400); }
    await p.waitForSelector('.beattrack.duel', { timeout: 30000 }); const b = await beat(p), due = b.beats.due, end = due.length - 1, right = b.beats.hits[end], keys = ['a', 'w', 'd'];
    console.log(`block-${how}`, `${b.card.nums[0]} ${b.card.op} ${b.card.nums[1]} = ${b.card.nums[2]}`, b.card.mode, b.beats.rhythm, due.join(' '));
    const at = async (ms: number) => { const left = await p.evaluate((x: { t0: number; ms: number }) => x.t0 + x.ms - performance.now(), { t0: b.t0, ms }); if (left > 0) await p.waitForTimeout(left); }, tap = async (d: number) => { await p.keyboard.down(keys[d]); await shot(p, `block-${how}-4b-down`); await p.keyboard.up(keys[d]); };
    let k = 0; const pic = async (n: string) => shot(p, `block-${how}-${++k}-${n}`);
    if (how === 'own' || how === 'first') { await at(400); await pic('start'); await p.waitForSelector('.btake', { timeout: 15000 }); await p.waitForTimeout(how === 'own' ? 500 : 2600); await pic('waiting'); if (how === 'own') await p.click('.btake'); else await tap(right); }
    else { await at(due[0] - 420); await pic('coming'); await at(due[0] + 90); await pic('first'); await at(due[end - 1] + 520); await pic('pause'); if (how !== 'early') { await at(due[end] - 140); await pic('nearly'); }
      if (how === 'early') { await at(due[end] - 620); await tap(right); } else if (how !== 'pass') { await at(due[end]); await tap(how === 'wrong' ? (right + 1) % 3 : right); } else await at(due[end] + 500); }
    await p.waitForTimeout(how === 'pass' ? 60 : 20); await pic('landed'); await p.waitForTimeout(200); await pic('after'); await p.waitForTimeout(260); await pic('said');
    if (how === 'wrong') { await p.waitForTimeout(1500); await pic('replay'); }
    await p.waitForSelector('.fwin.boom', { timeout: 15000 }); await p.waitForTimeout(160); await pic('hit'); await p.waitForTimeout(1500); await pic('math'); const back = await p.waitForSelector('.fwin:not(.boom)', { timeout: 9000 }).catch(() => null); if (back) { await p.waitForSelector('.fwin.boom', { timeout: 9000 }).catch(() => null); await p.waitForTimeout(1300); await pic('back'); }
  }])),
  // How smooth the biggest moment is on a computer slowed down six times.
  speed: async () => { const p = await open({ facts: { ...turned(1), level: 0, run: 3 }, seed: 11, lucky: true }); const c = await p.context().newCDPSession(p as never); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 }); await strike(p, 1); await p.waitForSelector('.beattrack'); const b = await beat(p);
    await p.evaluate("window.__t = []; (function f() { const u = document.querySelector('.ult'); window.__t.push([performance.now(), !u ? 'before' : !u.classList.contains('open') ? 'charge' : u.querySelector('.ucut') ? 'close-up' : 'attack']); requestAnimationFrame(f); })()");
    await p.evaluate((x: Beat) => { const keys = ['a', 'w', 'd']; x.beats.due.forEach((t, k) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[x.beats.hits[k]], bubbles: true, cancelable: true })), Math.max(0, x.t0 + t - performance.now()))); }, b);
    await p.waitForSelector('.ult.open', { timeout: 20000 }); await p.waitForFunction(() => !document.querySelector('.ult'), null, { timeout: 30000 });
    console.log('frames a second, slowed 6 times:', await p.evaluate(() => { const t = (window as unknown as { __t: [number, string][] }).__t, out: Record<string, string> = {}; for (const k of ['before', 'charge', 'close-up', 'attack']) { const x = t.filter((q) => q[1] === k).map((q) => q[0]); if (x.length > 1) { const gaps = x.slice(1).map((q, i) => q - x[i]).filter((q) => q < 2000).sort((m, n) => m - n); out[k] = `${Math.round(1000 / (gaps.reduce((m, n) => m + n, 0) / gaps.length))} (slowest ${Math.round(gaps.at(-1)!)} ms)`; } } const long = t.map((q, i) => [i ? q[0] - t[i - 1][0] : 0, q[1], Math.round(q[0] - (t.find((z) => z[1] === q[1]) ?? q)[0])] as const).filter((q) => q[0] > 150); out.hitches = long.map((q) => `${Math.round(q[0])} ms, ${q[2]} ms into the ${q[1]}`).join('; ') || 'none over 150 ms'; return out; })); },
  // A power fact missed: the air goes out of it.
  fizzle: async () => { const p = await open({ facts: { ...turned(1), level: 0, run: 3 }, seed: 11, lucky: true }); await strike(p, 1); await p.waitForSelector('.beattrack'); const b = await beat(p);
    await p.evaluate((x: Beat) => { const keys = ['a', 'w', 'd'], end = x.beats.due.length - 1; x.beats.due.forEach((t, k) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[(x.beats.hits[k] + (k === end ? 1 : 0)) % 3], bubbles: true, cancelable: true })), Math.max(0, x.t0 + t - performance.now()))); }, b);
    await p.waitForSelector('.beattrack.over', { timeout: 15000 }); for (let k = 0; k < 9; k++) await shot(p, `fizzle-${k}`); },
  // Three facts on one line (M5a): the pause and the answer of each one.
  string: async () => { for (let s = 1; s < 60; s++) {
    const p = await open({ facts: { ...turned(1), level: 6 }, seed: s }); await strike(p, 1); await p.waitForSelector('.beattrack'); const b = await beat(p); if (b.beats.part.at(-1) !== 2) { await p.context().close(); continue; }
    console.log('string', b.beats.due.length, 'notes in', b.beats.due.at(-1)! - b.beats.due[0], 'ms');
    await p.evaluate((x: Beat) => { const keys = ['a', 'w', 'd']; x.beats.due.forEach((t, k) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[x.beats.hits[k]], bubbles: true, cancelable: true })), Math.max(0, x.t0 + t - performance.now()))); }, b);
    const at = async (ms: number) => { const left = await p.evaluate((x: { t0: number; ms: number }) => x.t0 + x.ms - performance.now(), { t0: b.t0, ms }); if (left > 0) await p.waitForTimeout(left); };
    for (const i of [0, 1, 2]) { await at(b.beats.due[b.beats.big[i]] - 180); await shot(p, `string-${i + 1}-charge`); await at(b.beats.due[b.beats.part.lastIndexOf(i)] + 130); await shot(p, `string-${i + 1}-strike`); }
    await p.waitForTimeout(500); await shot(p, 'string-4-said'); await p.waitForTimeout(1500); await shot(p, 'string-5-math'); return;
  } },
  echo: async () => { const p = await open({ facts: newFacts() }); await strike(p); await drum(p, 'echo'); },
  // Nobody plays: the note stops in the ring and waits, however long; then slowly, one at a time, it all comes right (M5a).
  wait: async () => { const p = await open({ seed: 11 }); await strike(p, 1); await p.waitForSelector('.beattrack.bhold', { timeout: 15000 }); await p.waitForTimeout(4000); await shot(p, 'wait-1'); const b = await beat(p); for (const [k, d] of b.beats.hits.entries()) { await p.click(`.bdrum.d${d}`); await p.waitForTimeout(140); await shot(p, `wait-${k + 2}-hit`); if (k < 2) { await p.waitForSelector('.beattrack.bhold', { timeout: 9000 }); await p.waitForTimeout(900); } } await p.waitForTimeout(700); await shot(p, 'wait-5-said'); },
  recall: async () => { const p = await open({ seed: 11 }); await strike(p, 1); await drum(p, 'recall'); },
  off: async () => { const p = await open({ seed: 23 }); await strike(p); await drum(p, 'off', [40, 330, 20]); },
  flub: async () => { const p = await open({ seed: 31 }); await strike(p); await drum(p, 'flub', [0, 0, 0], 2); },
  own: async () => { const p = await open({ seed: 51, pace: 'own' }); await strike(p); await p.waitForSelector('.beattrack'); const b = await beat(p); await p.waitForTimeout(500); await shot(p, 'own-1'); for (const [k, d] of b.beats.hits.entries()) { await p.click(`.bdrum.d${d}`); await p.waitForTimeout(350); await shot(p, `own-${k + 2}`); } await p.waitForTimeout(1200); await shot(p, 'own-5'); },
  divided: async () => { for (const [n, h] of [['divided-first', 0], ['divided', 1]] as const) { let p = await open({ facts: turned(h), seed: 11 }); for (let s = 12; s < 40; s++) { await strike(p, 1); await p.waitForSelector('.beattrack'); if ((await beat(p)).card.op === '÷') break; await p.context().close(); p = await open({ facts: turned(h), seed: s }); } await drum(p, n, [0, 0, 0], h ? 2 : -1); } },
  levelup: async () => { const p = await open({ facts: { ...known(), level: 0, run: 3 }, seed: 11 }); await strike(p, 1); await drum(p, 'levelup'); },
  star: async () => { const by = Object.fromEntries(FACTS.slice(0, 8).map((k, i) => [k, [1, i ? 3 : 2, 2, 0, 3, 0, 1, 0, 0, 0, 0, i ? 1 : 0, 0]])) as unknown as FactLog['by']; for (let s = 1; s < 60; s++) { const p = await open({ facts: { ...newFacts(), by }, seed: s }); await strike(p, 1); await p.waitForSelector('.beattrack'); const c = (await beat(p)).card; if (c.op === '×' && `${c.nums.slice(0, 2).sort().join('x')}` === FACTS[0]) { await drum(p, 'star'); return; } await p.context().close(); } },
  still: async () => { const p = await open({ seed: 61, still: true }); await strike(p); await drum(p, 'still'); },
  dragon: async () => { // the Dragonling's fireball, and then its attack
    const p = await open({ seed: 11, army: { drone: 4, dragonling: 1 }, unit: 'golem', count: 4 }), shot = async (n: string, ms: number) => { await p.waitForTimeout(ms); await p.screenshot({ path: join(OUT, `dragon-${n}.png`) }); };
    for (let k = 0; k < 12 && !(await p.$('.fspitbtn')); k++) { await p.waitForTimeout(400); if (!(await p.$('.fspitbtn')) && (await p.$('.fbtop button:has-text("Skip"):not([disabled])'))) await p.click('.fbtop button:has-text("Skip"):not([disabled])'); }
    await shot('1-turn', 300); await p.click('.fspitbtn'); await shot('2-puffed', 300); await p.click('.ftbtn >> nth=0'); await shot('3-breath', 300); await shot('4-ball', 700); await shot('5-flying', 160); await shot('6-hit', 350); await shot('7-math', 900);
    await p.waitForSelector('.ftbtn:not([disabled])', { timeout: 20000 }); await shot('8-still-its-turn', 300);
  },
  moves: async () => { for (const u of ['drone', 'hornet', 'beetle', 'badger', 'squirrel', 'conjurer', 'incantor', 'marauder', 'wolf', 'fairy', 'pixie', 'spirit-bear', 'treant', 'dragonling']) { const p = await open({ seed: 11, army: { [u]: 3 }, unit: 'mushroom', count: 6 }); await p.waitForSelector('.ftbtn:not([disabled]), button:has-text("Skip"):not([disabled])'); if (!(await p.$('.ftbtn:not([disabled])'))) { await p.click('button:has-text("Skip"):not([disabled])'); await p.waitForSelector('.ftbtn:not([disabled])', { timeout: 20000 }); } await strike(p); await drum(p, `moves-${u}`); await p.context().close(); } },
  low: async () => { const p = await open({ seed: 71, army: { squirrel: 4, drone: 3, conjurer: 1, pixie: 3, incantor: 1, hornet: 1 }, unit: 'golem', count: 4, field: 'quarry' }); for (let k = 0; k < 5; k++) { await p.waitForSelector('button:has-text("Skip"):not([disabled])', { timeout: 60000 }); await strike(p, Math.min(3, (await p.locator('.ftbtn:not([disabled])').count()) - 1)); await drum(p, `low${k}`); } },
};
for (const [k, run] of Object.entries(RUN)) if (!ONLY || ONLY.split(',').some((x) => k.startsWith(x))) await run();
await browser.close();
