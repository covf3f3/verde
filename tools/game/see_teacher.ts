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
import { SKILLS, evaluate, generate, packsBy, setToday, type SkillId } from '../../src/math';
import { rng } from '../../src/math/rng';
import { Q } from '../../src/math/rational';
import { teacherFingerprint } from '../../src/game/teacher';
import { foundTown, newRealm, realmProblem, type Realm } from '../../src/game/realm';
import { noteMiss, noteWin, openSkills, recordMove, rungFor } from '../../src/game/mathmove';
import { toCode, type SaveData } from '../../src/game/save';
import { countAsk, countEvent, countFirstAnswer, countPutOff, countStory, countUnfaced } from '../../src/game/eventcount';
import { rollEvent } from '../../src/game/events';
import { eventProblem, eventSkills } from '../../src/game/tales';
import { pinLine, pinMiss, settlePins } from '../../src/game/pins';
import { checkFor, noteCheck } from '../../src/game/insight';
import { CLAIM_SKILLS } from '../../src/math/claims';
import { KINDS, KIND_IDS, OPS, baseStep, goldPlan, packCarts, planRung, recordPlan } from '../../src/game/plans';

import { FACTS, factCard, newFacts, recordFact } from '../../src/game/facts';
import { settleTempo } from '../../src/game/beat';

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

/** Made-up play: `days` days, three problems a day, with some of the known wrong answers and some that fit nothing. */
function play(r: Realm, days: number, seed: number): Realm {
  const d = rng(seed), strong: SkillId[] = ['read', 'addsub', 'fadd', 'cmp'];
  for (let k = 0; k < days; k++) {
    later(17);
    const open = openSkills(packsBy());
    r = { ...r, day: r.day + 1 };
    const c = d.pick(CLAIM_SKILLS), w = checkFor(r, `claim:${k}`, c, (rung, salt) => ({ problem: generate(c, rung, k * 977 + salt) })); // an advisor's work, called right 3 times in 4
    if (w) { const good = d.chance(0.75), call = (w.claim.right === good ? 'right' : 'wrong') as 'right' | 'wrong'; r = noteCheck(w.realm, c, { call, right: w.claim.right, ...(good && w.claim.right ? {} : { fix: d.pick(['first', 'first', 'second', 'missed'] as const) }), ...(good && !w.claim.right ? { named: d.chance(0.7) } : {}) }, w.claim.idea); }
    for (let i = 0; i < 3; i++) {
      const s = d.pick(open), p = generate(s, rungFor(r, s), d.int(1, 1e6)), miss = () => {
        const known = d.chance(0.7), t = known && p.traps?.length ? p.traps[d.int(0, Math.min(1, p.traps.length - 1))] : null;
        const said = p.entry === 'choice' ? null : t ? (p.entry === 'fraction' ? Q.fromJSON(t.value).toMixed() : Q.fromJSON(t.value).toDecimal()) : p.entry === 'fraction' ? `${d.int(1, 9)}/${d.int(10, 19)}` : `${d.int(1, 90)}.${d.int(1, 9)}`;
        const c = p.choices.find((x) => !x.correct)!, f = said ? evaluate(p, { text: said }) : evaluate(p, { choice: p.choices.indexOf(c) });
        if (!f.correct) r = noteMiss(r, p, said ?? c.label, f.misconception);
        return f.misconception;
      };
      const line = pinLine(p); // pins that start loose and get closer
      if (line) r = settlePins(r, ruler, line, line.targets.map((_, t) => { const spot = Array.from({ length: 101 }, (_x, a) => a).reduce((a, b) => (pinMiss(line, t, b).lt(pinMiss(line, t, a)) ? b : a)); return Math.max(0, Math.min(100, spot + d.int(-1, 1) * d.int(0, Math.max(6, 30 - k)))); })).realm;
      const roll = strong.includes(s) ? d.int(1, 6) : d.int(1, 10);
      if (s === 'fword' || s === 'udiv') { r = countStory(r, d.pick(s === 'fword' ? ['mul', 'mul', 'add', 'sub'] : ['div', 'div', 'match', 'mul']), roll <= 6 ? 'right' : d.chance(0.5) ? 'operation' : 'wrong', false); if (roll > 6) for (const q of ['of', 'total', 'equal'] as const) r = countAsk(r, q, d.chance(0.65)); }
      if (roll <= 6) r = recordMove(r, s, 'first', undefined, packsBy()).realm;
      else { const idea = miss(); if (roll <= 8) r = recordMove(r, s, 'second', idea, packsBy()).realm; else { const won = d.pick(['right', 'right', 'missed', 'skipped'] as const); miss(); r = noteWin(recordMove(r, s, 'missed', idea, packsBy(), won).realm, s, won); } }
    }
  }
  return r;
}

/** Made-up events: the game's own schedule, faced or put off, with made-up answers. */
function meet(r: Realm, days: number, seed: number): Realm {
  const d = rng(seed);
  for (let k = 0; k < days; k++) {
    r = rollEvent({ ...r, day: r.day + 1, event: null });
    if (!r.event || !eventSkills(r.event.id).length) continue;
    const id = r.event.id, { skill, problem, words } = eventProblem(r), roll = d.int(1, 10);
    if (d.chance(0.15)) r = countPutOff(r);
    if (d.chance(0.05)) { r = countUnfaced(r, id); continue; }
    if (words(problem)?.ask) r = countFirstAnswer(r, roll <= 6 ? 'right' : d.chance(0.5) ? 'operation' : 'wrong');
    const how = roll <= 6 ? 'first' : roll <= 8 ? 'second' : 'missed', won = how === 'missed' ? d.pick(['right', 'missed', 'skipped'] as const) : undefined;
    r = countEvent(recordMove(r, skill, how, undefined, undefined, won).realm, id, skill, how, won);
    if (won) r = noteWin(r, skill, won);
  }
  return { ...r, event: null };
}

let r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
const early = play(r, 50, 3);
r = play({ ...early, wins: {}, ideas: {}, strange: [], before: { day: early.day, tally: early.tally } }, 42, 9);
r = meet(r, Number(process.argv[3] ?? 60), 5);
// sittings, and guesses made on lines with something standing on them (M4c)
const began = Date.parse('2027-02-12T18:00:00Z');
r = { ...r, sits: { last: began, from: [0, 0, 0, 0, 0, 0], list: [[9, 1040, 9, 6, 1, 1, 1, 4], [7, 980, 11, 7, 2, 2, 1, 5], [5, 1150, 8, 6, 1, 0, 0, 4], [2, 240, 2, 1, 1, 1, 1, 1], [0, 1010, 10, 7, 1, 1, 1, 6]].map(([ago, ...x]) => [began - ago * 86400000, ...x]) },
  pins: { ...r.pins!, bull: 7, land: { scout: [14, 910, 11, 4], yard: [6, 640, 4, 1], shelf: [4, 380, 3, 1], lot: [9, 520, 7, 1] } } };
// story plans (M4d): some kinds told apart well, and “part of” taken for sharing
{ const d = rng(77); for (let k = 0; k < 70; k++) { const kind = d.pick(KIND_IDS.filter((x) => baseStep({ kind: x }) <= planRung(r, packsBy()))), op = KINDS[kind].op, ok = d.chance(kind === 'part' ? 0.5 : 0.78), rung = planRung(r, packsBy()), slip = d.chance(0.2); r = recordPlan(r, { kind, step: rung, moves: true }, { first: ok ? op : kind === 'part' ? '÷' : d.pick(OPS.filter((o) => o !== op)), pickMisses: ok ? 0 : 1, spotMisses: slip ? 1 : 0 }, packsBy()).realm; if (ok && !slip && d.chance(0.6)) r = goldPlan(r).realm; if (k % 9 === 0) r = packCarts(r, 2, d.pick([0, 0, 1, 2]), packsBy()).realm; } }
// facts in rhythm (M5): easy ones come back, the 7s and 8s take longer
{ const d = rng(41); let l = newFacts(); for (let k = 0; k < 190; k++) { const c = factCard(l, k * 31 + 5), hard = c.a > 5 && c.b > 5, wrong = d.chance(c.mode === 'recall' && hard ? 0.42 : 0.09), out = d.chance(0.04) ? 'pass' : wrong ? 'flub' : d.chance(0.66) ? 'on' : 'off'; l = settleTempo(recordFact(l, c, out, { at: d.chance(0.8) ? 2 : 0, own: k < 14, day: 20 + (k >> 2) }), { out, offs: [40, 60, 30] }); } r = { ...r, facts: l }; if (FACTS.length !== 36) throw new Error('36 facts'); }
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
