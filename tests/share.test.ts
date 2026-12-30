/** Verde · fair shares (KY.5.NF.3, Lesson 18): the ladder Sean approved 12/23, its pictures, its stories, and the day it opens. */
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PACKS, MISCONCEPTIONS, Q, WATCH, evaluate, generate, packsBy, rungCaps, setToday, speakable, twinOf } from '../src/math';
import { modelFor } from '../src/game/models';
import { SHARED, eventProblem, eventSkills, shareWords, storied, withUnit } from '../src/game/tales';
import { NEW_SKILL, leastPracticed, openSkills, packsOf } from '../src/game/mathmove';
import { festivalAsks } from '../src/game/dues';
import { ASKS, hankOrder, ordersToday } from '../src/game/orders';
import { EVENTS } from '../src/game/events';
import { foundTown, holdFestival, newRealm, realmCitizens, realmProblem, type Realm } from '../src/game/realm';
import { sixWeeks } from '../tools/game/shares';
import type { RulerChoice } from '../src/game/data';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const many = (rung: number, n = 300) => Array.from({ length: n }, (_, i) => generate('share', rung, 5000 + i * 31));
const open = [...DEFAULT_PACKS, 'decdiv', 'shares'];

describe('the ladder [Sean 12/23, 6:04 PM: approved]', () => {
  it('none left over, one left over, more than one, fewer things than sharers', () => {
    for (let r = 1; r <= 4; r++) for (const p of many(r)) {
      const [a, d] = p.spec.args.map(Number), left = a % d;
      expect(r === 1 ? left === 0 : r === 2 ? left === 1 && a > d : r === 3 ? left > 1 && a > d : a < d, p.ask).toBe(true);
      expect(p.answer.value).toBe(Q.of(a, d).toJSON());
    }
  });
  it('step 5 asks both ways, so copying the bottom number is right only about half the time', () => {
    const ps = many(5, 600), bottom = ps.filter((p) => p.answer.display === p.spec.args[1].split('/')[1]).length;
    expect(bottom / ps.length).toBeGreaterThan(0.35);
    expect(bottom / ps.length).toBeLessThan(0.65);
    expect(new Set(ps.map((p) => p.spec.op))).toEqual(new Set(['share-by', 'share-of']));
  });
  it('keeps out the Unit 3 test’s sharing items, worked backward too', () => {
    const eou = ['7/4', '14/5', '10/8'];
    for (let r = 1; r <= 5; r++) for (const p of many(r, 500)) {
      const [x, y] = p.spec.args, pair = r < 5 ? `${x}/${y}` : p.spec.op === 'share-by' ? `${x}/${p.answer.display}` : `${p.answer.display}/${x}`;
      expect(eou).not.toContain(pair);
    }
  });
  it('takes any equal fraction, and names each of the three mistakes', () => {
    const p = [...many(3, 900)].find((x) => x.spec.args.join() === '6,4')!;
    for (const t of ['1 1/2', '1 2/4', '6/4', '3/2']) expect(evaluate(p, { text: t }).correct, t).toBe(true);
    const q = [...many(2, 900)].find((x) => x.spec.args.join() === '13,4')!;
    for (const [t, idea] of [['4/13', 'share-order'], ['3', 'share-partway'], ['3 1/13', 'share-pieces'], ['3 1/2', 'share-pieces']]) {
      const f = evaluate(q, { text: t });
      expect([f.correct, f.misconception], t).toEqual([false, idea]);
      expect(MISCONCEPTIONS[idea].source).toEqual(['eedi']);
      expect(WATCH[idea]).toBeTruthy();
    }
  });
  it('💡 stops before the answer, every sum it shows is true, and it can all be read aloud', () => {
    for (let r = 1; r <= 5; r++) for (const p of many(r)) {
      expect(p.worked.length).toBeGreaterThan(1);
      const says = p.worked.slice(0, -1).join(' ');
      expect(says, p.ask).not.toMatch(new RegExp(`= ${p.answer.display.replace('/', '\\/')}\\.`));
      if (r === 2 || r === 3) expect(says).not.toContain(p.answer.display);
      for (const line of [...p.worked, p.why]) { expect(checkSums(line), line).toEqual([]); expect(speakable(line)).not.toMatch(/\d/); }
      const hidden = modelFor(p, true)!, shown = modelFor(p)!;
      expect(hidden.caption).toContain('?');
      expect(shown.caption).not.toContain('?');
      if (r < 5) expect(hidden.caption.split(' ')).not.toContain(`${p.answer.display}.`);
    }
  });
  it('a win-back twin is the same kind of question', () => {
    for (const p of many(5, 60)) { const t = twinOf(p, 'share-order', 77); expect(t.spec.op).toBe(p.spec.op); expect(t.answer.display).not.toBe(p.answer.display); }
  });
});

describe('the day it opens (Ms. Bohman’s plans, 12/23)', () => {
  afterEach(() => setToday('2026-12-23'));
  it('dividing decimals opens 1/11 and fair shares 1/19, on their own', () => {
    expect(packsBy('2027-01-10')).toEqual(DEFAULT_PACKS);
    expect(packsBy('2027-01-11')).toContain('decdiv');
    expect(packsBy('2027-01-18')).not.toContain('shares');
    expect(rungCaps(packsBy('2027-01-19')).share).toBe(5);
  });
  it('a teacher can open it early or keep it closed', () => {
    const r = newRealm(ruler, 1);
    expect(packsOf(r)).not.toContain('shares');
    expect(packsOf({ ...r, teacher: { ...r.teacher, open: ['shares'] } })).toContain('shares');
    setToday('2027-02-01');
    expect(packsOf(r)).toContain('shares');
    expect(packsOf({ ...r, teacher: { ...r.teacher, closed: ['shares'] } })).not.toContain('shares');
  });
  it('a save from a day it was open still loads', () => {
    const r = newRealm(ruler, 1);
    expect(realmProblem({ ...r, skills: { share: { rung: 2, upStreak: 0, missStreak: 0, seen: 3, onRung: 1, history: [] } }, tally: { share: [[1, 0, 0, 0, 0]] } })).toBeNull();
  });
});

describe('where it comes up', () => {
  const town = (citizens = 12) => { const r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'); return { ...r, day: 25, gold: Q.int(9).toJSON(), towns: [{ ...r.towns[0], citizens }] }; };
  it('in most of the events, and every story uses its numbers and asks', () => {
    const with_ = EVENTS.filter((e) => eventSkills(e.id).includes('share'));
    expect(with_.length).toBeGreaterThanOrEqual(15);
    for (const e of with_) for (let rung = 1; rung <= 5; rung++) {
      const r = { ...town(), skills: { share: { rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] } }, event: { id: e.id, state: 'waiting' as const, skill: 'share' as const } };
      const x = eventProblem(r, open), w = x.words(x.problem)!;
      expect(x.skill).toBe('share');
      expect(w.ask, e.id).toMatch(/\?”?$/);
      expect(x.problem.traps!.some((t) => t.misconception === 'share-order')).toBe(true);
    }
  });
  it('at BB’s festival, where the price is 0.25 gold a citizen', () => {
    const r: Realm = { ...town(), skills: { cmp: { rung: 1, upStreak: 0, missStreak: 0, seen: 1, onRung: 1, history: [{ at: 5, rung: 1, outcome: 'first' }] } } }, pies = festivalAsks(r, open); // (a new lesson comes first)
    expect(['mulw', 'addsub', 'fadd']).toContain(festivalAsks(r, DEFAULT_PACKS).skill);
    expect(pies.skill).toBe('share');
    expect(pies.gold.toDecimal()).toBe('3');
    expect(Q.fromJSON(holdFestival(r, pies.gold).gold).toDecimal()).toBe('6');
    expect(realmCitizens(r)).toBe(12);
    expect(shareWords(SHARED.festival, pies.problem)!.ask).toMatch(/pies|tables/);
  });
  it('in Hank’s orders, only once it’s open', () => {
    const r = town();
    expect(Object.values(ordersToday(r, DEFAULT_PACKS))).not.toContain('share');
    expect(Object.values(ordersToday(r, open))).toContain('share');
    const o = hankOrder({ ...r, traded: { day: r.day, kinds: [], asks: { wood: 'share' } } }, 'wood', open);
    expect(o.words!(o.problem)!.ask).toContain('Hank');
    expect(o.fair.gt(Q.int(2)) && o.fair.lt(Q.int(3))).toBe(true);
    expect(ASKS.share).toBeTruthy();
    expect(openSkills(open)).toContain('share');
  });
  it('reads right with its unit', () => {
    expect(withUnit('5/6', 'berry pies')).toBe('5/6 of a berry pie');
    expect(withUnit('2 1/4', 'pots')).toBe('2 1/4 pots');
    const p = storied(many(4)[0]);
    expect(p.traps!.some((t) => t.misconception === 'story-operation')).toBe(true);
  });
});

describe('enough practice without a neighbor [Sean 12/23: "show up in multiple spots, not only when interacting with rivals"]', () => {
  it('a student who only trades on Harvest Day still meets fair shares at least 6 times in six game weeks, in several places', () => {
    const x = sixWeeks(50, 99, false, 12);
    expect(x.fewest).toBeGreaterThanOrEqual(6);
    expect(Object.keys(x.places).sort()).toEqual(['Hank', 'casting', 'claims', 'events', 'festivals']);
  });
  it('a skill whose lesson just began comes first until it’s been practiced 6 times, but never twice in a row', () => {
    const st = (at: number, seen: number) => ({ rung: 1, upStreak: 0, missStreak: 0, seen, onRung: 1, history: [{ at, rung: 1, outcome: 'first' as const }] });
    const r = (share: number, seen: number) => ({ ...newRealm(ruler, 1766070000000), skills: { mulw: st(5, 9), addsub: st(3, 9), share: st(share, seen) } }) as Realm;
    expect(leastPracticed(r(4, 2), ['mulw', 'addsub', 'share'], 1)[0]).toBe('share');
    for (let salt = 1; salt <= 12; salt++) { // after that it takes its turn with the rest (calendar.test.ts has the order)
      expect(leastPracticed(r(9, 2), ['mulw', 'addsub', 'share'], salt)[0]).not.toBe('share'); // just practiced
      expect(leastPracticed(r(4, NEW_SKILL), ['mulw', 'addsub'], salt)[0]).toBe(leastPracticed(r(4, 2), ['mulw', 'addsub'], salt)[0]);
    }
  });
});
