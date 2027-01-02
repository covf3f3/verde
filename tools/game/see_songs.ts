/**
 * Verde · see the rhythm games outside of battle (M5c, songview.ts): each one played by itself, pictured as it goes. Says when anything runs off the stage.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_songs.ts <folder> [build|wand|dance|harvest] [hive|bramble]
 *       PAUSE=1: the first fact is paused partway for two seconds, and then played on the beat. MISS=1: the second line's answer is missed. OWN=1: at a pace the teacher set, with less motion. NEW=1: a student who has never drummed.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { playedBefore } from '../../src/game/guide';
import { slotsFrom } from '../../src/game/army';
import { toCode, type SaveData } from '../../src/game/save';
import { drummed } from './madeup';
import { ruler } from '../launcher/fake_google';
const { chromium } = createRequire(import.meta.url)('playwright');
const { media } = createRequire(import.meta.url)('../media.cjs'); // the events' pictures, from the commit that holds them (M5a)
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const OUT = resolve(process.argv[2] ?? ''), ONLY = process.argv[3] ?? '';
if (!process.argv[2]) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const PEOPLE = (process.argv[4] ?? 'hive') as 'hive' | 'bramble', OWN = !!process.env.OWN, NEW = !!process.env.NEW, MISS = Number(process.env.MISS ?? -1), who = { ...ruler, people: PEOPLE };
const base = foundTown(newRealm(who, 1766070000000 + 3 * 7919, playedBefore()), who, 'Clover Hollow');
const made = (): Realm => ({ ...base, day: 45, harvest: 'none', news: [], event: null, rivals: [], army: slotsFrom({ drone: 6 }).slots, ...(NEW ? {} : { facts: { ...drummed(60, 40), pace: 'beat' } }), works: [{ id: 'market', town: 0, start: 44, need: 12, done: '3/1', was: '1/1', quick: false }], teacher: { ...base.teacher, ...(OWN ? { pace: 'own' as const } : {}) } }) as unknown as Realm;
const browser = await chromium.launch();
let faults = 0;
async function open(r: Realm, still = false) {
  const bad = realmProblem(JSON.parse(JSON.stringify(r)));
  if (bad) throw new Error(bad);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: still ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e: Error) => { faults++; console.log('PAGE ERROR', e.message); });
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { today: '2027-02-12', arenaSeed: 4242, songs: 'none', sounds: [], neighbors: 'none', party: 'none' }; });
  await page.addInitScript('window.__name = (f) => f');
  await page.route(/jsdelivr/, (route: { abort(): void; fulfill(o: object): void; request(): { url(): string } }) => { const f = /\/(art|play)\/.*$/.exec(route.request().url())?.[0].slice(1); try { route.fulfill({ body: readFileSync(media(f!)), headers: { 'access-control-allow-origin': '*' } }); } catch { route.abort(); } });
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler: who, day: r.day, realm: r } as SaveData));
  await page.click('text=⬇ Load'); await page.waitForSelector('text=is back'); await page.click('text=Back to the title');
  return page;
}
type Beat = { at(): number; open(): boolean; lap(): number; own: boolean; beats: { due: number[]; hits: number[]; shows: string[][]; notes: { say: string }[]; part: number[]; theirs?: boolean[] } };
for (const id of (['build', 'wand', 'dance', 'harvest'] as const).filter((x) => x.includes(ONLY))) {
  const p = await open(made(), OWN), name = `${id}-${PEOPLE}${OWN ? '-own' : ''}${NEW ? '-new' : ''}`;
  await p.click('.realm .go'); await p.waitForTimeout(700);
  await p.evaluate((x: string) => (window as unknown as { __VERDE_TEST: { song1(x: string): void } }).__VERDE_TEST.song1(x), id);
  await p.waitForSelector('.songbox'); await p.waitForTimeout(700); await p.screenshot({ path: join(OUT, `${name}-0.png`) });
  let line = 0, k = 0;
  while (!(await p.$('.songend')) && line < 12) {
    await p.waitForSelector('.beattrack:not(.gone):not(.over), .songend', { timeout: 25000 }); if (await p.$('.songend')) break;
    await p.evaluate(() => document.querySelector<HTMLElement>('.beattrack:not(.gone):not(.over)')?.setAttribute('data-mine', ''));
    await p.evaluate((x: { bad: boolean; own: boolean }) => {
      const b = (window as unknown as { __VERDE_TEST: { beat: Beat } }).__VERDE_TEST.beat, B = b.beats, keys = ['a', 'w', 'd'], end = B.part.lastIndexOf(0); let next = performance.now() + 500;
      const go = () => {
        if (!b.open()) return; const at = b.at(), its = B.theirs?.[B.part[at]] && B.part[at + 1] === B.part[at];
        if (!its && (x.own ? performance.now() > next : b.lap() >= B.due[at] - 8)) { next = performance.now() + 700; const key = keys[x.bad && at === end ? [0, 1, 2].find((q) => B.shows[at][q] !== B.notes[at].say)! : B.hits[at]], o = { key, bubbles: true, cancelable: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); setTimeout(() => document.dispatchEvent(new KeyboardEvent('keyup', o)), 110); }
        requestAnimationFrame(go);
      }; go();
    }, { bad: line === MISS, own: OWN });
    if (process.env.PAUSE && !line) {
      const lap = () => p.evaluate(() => (window as unknown as { __VERDE_TEST: { beat: Beat } }).__VERDE_TEST.beat.lap()), xs = () => p.evaluate(() => Array.from(document.querySelectorAll('.beattrack .bnote')).map((n) => Math.round(n.getBoundingClientRect().left)).join());
      await p.waitForTimeout(900); await p.click('.bpausebtn'); await p.waitForSelector('.bpause'); await p.waitForTimeout(120); const a = [await lap(), await xs()]; await p.screenshot({ path: join(OUT, `${name}-pause.png`) }); await p.waitForTimeout(2000); const b = [await lap(), await xs()];
      if (a.join() !== b.join()) { faults++; console.log('the pause let it move', a, b); } else console.log(`paused at ${Math.round(Number(a[0]))} ms, and it stood still`);
      await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.screenshot({ path: join(OUT, `${name}-ready.png`) }); await p.waitForSelector('.bpause', { state: 'detached' }); const c = await lap(); if (Number(c) - Number(a[0]) > 250) { faults++; console.log('the time jumped', a[0], c); }
    }
    line++; for (let g = 0; g < 200 && (await p.$('.beattrack[data-mine]:not(.gone)')); g++) { await p.screenshot({ path: join(OUT, `${name}-${String(++k).padStart(3, '0')}.png`) }); await p.waitForTimeout(260); }
  }
  await p.waitForSelector('.songend', { timeout: 25000 }); await p.waitForTimeout(900); await p.screenshot({ path: join(OUT, `${name}-end.png`) });
  const off: string[] = await p.evaluate(() => { const st = document.getElementById('stage')!.getBoundingClientRect(); return Array.from(document.querySelectorAll('.songbox button, .songbox p, .songbox h2')).filter((e) => { const b = e.getBoundingClientRect(); return b.width && !e.closest('.beattrack.gone') && (b.left < st.left - 1 || b.right > st.right + 1 || b.top < st.top - 1 || b.bottom > st.bottom + 1); }).map((e) => (e.textContent ?? '').slice(0, 40)); });
  for (const x of off) { faults++; console.log(`${name}: runs off: ${x}`); }
  console.log(`${name}:`, await p.$eval('.songend', (e: Element) => (e as HTMLElement).innerText.replace(/\n+/g, ' | ')), JSON.stringify(await p.evaluate(() => (window as unknown as { __VERDE_TEST: { realm: Realm } }).__VERDE_TEST.realm.songs)));
  await p.click('.songgo'); await p.waitForTimeout(500); await p.screenshot({ path: join(OUT, `${name}-z.png`) }); await p.context().close();
}
await browser.close();
console.log(faults ? `${faults} faults` : 'nothing runs off');
