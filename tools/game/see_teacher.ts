/**
 * Verde · look at the teacher view with weeks of made-up counts in it, from the built game (it can't fail).
 * The counts come from a random number maker, not from any student.
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_teacher.ts <folder> [days of events]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RulerChoice } from '../../src/game/data';
import { teacherFingerprint } from '../../src/game/teacher';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { toCode, type SaveData } from '../../src/game/save';
import { setToday } from '../../src/math';
import { drumOn, meet, planned, play } from './madeup';
import { newFacts } from '../../src/game/facts';


const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const PHRASE = 'just looking around';
// The made-up student plays from December 9 to February 12, a few game days a sitting, so some skills have had time to rest (M3k).
let clock = Date.UTC(2026, 11, 9, 15);
Date.now = () => clock;
const later = (hours: number) => { clock += hours * 3600000; setToday(new Date(clock).toISOString().slice(0, 10)); };

let r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
const early = play(r, 50, 3, ruler, later);
r = play({ ...early, wins: {}, ideas: {}, strange: [], before: { day: early.day, tally: early.tally } }, 42, 9, ruler, later);
r = meet(r, Number(process.argv[3] ?? 60), 5);
// sittings, and guesses made on lines with something standing on them (M4c)
const began = Date.parse('2027-02-12T18:00:00Z');
r = { ...r, sits: { last: began, from: [0, 0, 0, 0, 0, 0], list: [[9, 1040, 9, 6, 1, 1, 1, 4], [7, 980, 11, 7, 2, 2, 1, 5], [5, 1150, 8, 6, 1, 0, 0, 4], [2, 240, 2, 1, 1, 1, 1, 1], [0, 1010, 10, 7, 1, 1, 1, 6]].map(([ago, ...x]) => [began - ago * 86400000, ...x]), drums: [[9, 610, 90], [7, 560, 120], [5, 700, 60], [2, 120, 30], [0, 480, 150]].map(([ago, ...x]) => [began - ago * 86400000, ...x]) }, // and mostly the arena's drums, to see what a teacher is told (M5h)
  pins: { ...r.pins!, bull: 7, land: { scout: [14, 910, 11, 4], yard: [6, 640, 4, 1], shelf: [4, 380, 3, 1], lot: [9, 520, 7, 1] } } };
// story plans (M4d): some kinds told apart well, and “part of” taken for sharing
r = planned(r);
// facts in rhythm (M5): easy ones come back, the 7s and 8s take longer
r = { ...r, facts: drumOn(newFacts(), 170, 20, 43, (c) => (['4x8', '3x7', '6x9', '9x10'].includes(c.key) ? 0.85 : 0.15)) }; // with a few tricky ones to star (M5a)
const bad = realmProblem(JSON.parse(JSON.stringify(r)));
if (bad) throw new Error(bad);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
await page.addInitScript((hash: string) => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { party: 'none', teacherHash: hash, today: '2027-02-12' }; }, teacherFingerprint(PHRASE));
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
await page.click('.growthbtn');
await page.waitForSelector('.play.growth');
const shot = async (name: string) => { await page.waitForTimeout(250); await page.screenshot({ path: join(OUT, `teacher-${name}.png`) }); };
await shot('0-growth');
for (const n of [2, 3]) { await page.click(`.unitpages .pill >> nth=${n - 2}`); await shot(`0-growth-unit${n}`); }
await page.click('.plansbtn');
await shot('0-growth-plans');
await page.click('button:has-text("My plants")');
await page.click('.skillcard:not(.closed) >> nth=0');
await shot('0-growth-skill');
await page.click('button:has-text("My plants")');
await page.click('button:has-text("Teacher")');
await page.fill('.unlock input', PHRASE);
await page.keyboard.press('Enter');
await page.waitForSelector('.play.teacher');
await page.click('.pill:has-text("Log")');
await shot('9-log');
await page.click('.pill:has-text("Goals")');
await shot('9-goals');
await page.click('.pill:has-text("Numbers")');
await shot('1-numbers-new');
await page.click('text=All days');
await shot('2-numbers-all');
await page.click('table.tstats tbody tr >> nth=6');
await shot('3-detail');
await page.click('.pill:has-text("Mistakes")');
await shot('4-mistakes');
await page.click('.pill:has-text("Plans")');
await shot('4-plans');
await page.click('.pill:has-text("Events")');
await shot('5-events');
await page.click('.pill:has-text("Pins")');
await shot('6-line');
await page.click('.pill:has-text("Facts")');
await shot('6-facts');
await page.click('.pill:has-text("Insight")');
await shot('7-insight');
await page.click('.pill:has-text("Settings")');
await shot('8-settings');
await page.evaluate(() => { const b = document.querySelector('.tsettings>div')!; b.scrollTop = b.scrollHeight; const c = document.querySelectorAll('.tsettings>div')[1]; c.scrollTop = c.scrollHeight; });
await shot('8-settings-end');
await browser.close();
