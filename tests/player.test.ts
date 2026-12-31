/** The student's math follows them from realm to realm (M3t) [Sean 12/27: "I don't want the math level matching to reset every time"]. */
import { describe, expect, it } from 'vitest';
import type { RulerChoice } from '../src/game/data';
import { CARRIED, hasMath, joined, mathChanged, movesSoFar, onItsOwn, planted, recordOf, recordOk, sharing, sinceWords, stamped, type MathRecord } from '../src/game/player';
import { leastPracticed, mathPace, noteMiss, noteWin, recordMove, stepsPassed } from '../src/game/mathmove';
import { collectGift, giftsWaiting, keepsakeWaiting } from '../src/game/rewards';
import { newRealm, realmProblem, upgradeRealm, type Realm } from '../src/game/realm';
import { support } from '../src/math/ladder';
import { generate } from '../src/math/generators';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'sharp-ear', 'keen-eye'] };
const T = 1766900000000, day1 = (seed = T): Realm => newRealm(ruler, seed);
/** A student who has done `n` problems right on the first try in a skill. */
const played = (r: Realm, s: 'mulw' | 'cmp' | 'round', n: number): Realm => { let x = r; for (let k = 0; k < n; k++) x = recordMove(x, s, 'first').realm; return x; };
const copy = <X,>(x: X): X => JSON.parse(JSON.stringify(x));

describe('a new realm', () => {
  const first = stamped(joined(day1(), null, T), played(joined(day1(), null, T), 'mulw', 9), T + 10), rec = recordOf(first)!;
  it('starts at the steps the student had reached, with no worked example again', () => {
    expect(first.skills.mulw!.rung).toBeGreaterThan(2);
    const next = planted(day1(T + 99), rec, T + 99);
    expect([next.day, next.towns.length, next.wood]).toEqual([1, 0, 3]); // the realm itself is new
    expect(next.skills).toEqual(first.skills);
    expect([support(next.skills.mulw!), stepsPassed(next, 'mulw')]).toEqual([support(first.skills.mulw!), stepsPassed(first, 'mulw')]);
    expect(leastPracticed(next, ['mulw', 'cmp'], 1)[0]).toBe('cmp'); // and it knows what was practiced last
    expect(realmProblem(copy(next))).toBeNull();
    expect(realmProblem(copy(upgradeRealm(next, ruler)))).toBeNull();
  });
  it('gives nobody a head start: gifts already collected stay collected, and so do statues', () => {
    const n = giftsWaiting(first, 'mulw');
    expect(n).toBeGreaterThan(1);
    let r = first;
    for (let k = 0; k < n; k++) r = collectGift(r, 'mulw', 'gold');
    const next = planted(day1(T + 99), recordOf(stamped(first, r, T + 50)), T + 99);
    expect(giftsWaiting(next, 'mulw')).toBe(0);
    expect(next.gold).toBe(day1().gold);
    expect(keepsakeWaiting({ ...next, keepsakes: ['mulw'] }, 'mulw')).toBe(false);
  });
  it('counts its own math moves apart, so the teacher’s average since day 1 is this realm’s', () => {
    const next = { ...planted(day1(T + 99), rec, T + 99), day: 3 };
    expect(mathPace(next).all.toDecimal(1)).toBe('0.0');
    expect(mathPace({ ...played({ ...next, day: 2 }, 'cmp', 4), day: 3 }).all.toDecimal(1)).toBe('2.0'); // 4 moves over 2 days
    expect(movesSoFar(first)).toBe(9);
    expect(first.mathMoves).toBe(9);
  });
  it('keeps the teacher’s settings for the student, so a support isn’t lost with a new realm', () => {
    const on = stamped(first, { ...first, teacher: { ...first.teacher, calculator: true, closed: ['decdiv'] } }, T + 20);
    expect(planted(day1(T + 99), recordOf(on), T + 99).teacher).toMatchObject({ calculator: true, closed: ['decdiv'] });
  });
  it('starts at step 1 for a student with no math yet', () => {
    const r = planted(day1(), null, T);
    expect([r.skills, r.math]).toEqual([{}, { id: T, at: T, realms: 1 }]);
  });
});

describe('two realms, one student', () => {
  const a0 = joined(day1(), null, T), a1 = stamped(a0, played(a0, 'mulw', 6), T + 10), b0 = planted(day1(T + 99), recordOf(a1), T + 99), b1 = stamped(b0, played(b0, 'cmp', 5), T + 200);
  it('the older one opens with the newest math, and keeps its own towns and day', () => {
    const back = joined({ ...a1, day: 40 }, recordOf(b1), T + 300);
    expect([back.day, back.skills, back.math]).toEqual([40, b1.skills, { id: T, at: T + 200, realms: 2 }]);
    expect(joined(b1, recordOf(a1), T + 300)).toBe(b1); // never an older copy over a newer one
  });
  it('the time on the math moves only when the math does', () => {
    expect(stamped(a1, { ...a1, day: 2, wood: 9 }, T + 999).math!.at).toBe(T + 10);
    for (const f of [(r: Realm) => recordMove(r, 'round', 'missed').realm, (r: Realm) => noteWin(r, 'mulw', 'right'), (r: Realm) => noteMiss(r, generate('mulw', 1, 7), '5'), (r: Realm) => collectGift(r, 'mulw', 'food'), (r: Realm) => ({ ...r, title: null, keepsakes: ['cmp' as const] })]) {
      const x = f(a1);
      expect(mathChanged(a1, x)).toBe(true);
      expect(stamped(a1, x, T + 999).math!.at).toBe(T + 999);
    }
    expect(stamped(a1, noteWin(a1, 'mulw', 'right'), 5).math!.at).toBe(T + 11); // even on a Chromebook whose clock is behind
  });
  it('says so in the teacher view, instead of a day that belongs to another realm', () => {
    expect([sinceWords(a1, 12), sinceWords(b1, 12)]).toEqual(['Since day 12', 'In all 2 realms']);
  });
  it('the shared copy survives a save and a load, and a broken one is refused', () => {
    const rec = recordOf(b1)!;
    expect(recordOk(copy(rec))).toBe(true);
    expect(Object.keys(rec.math).every((k) => (CARRIED as readonly string[]).includes(k))).toBe(true);
    for (const bad of [null, {}, { ...rec, v: 2 }, { ...rec, at: 'now' }, { ...rec, math: { gold: '9' } }]) expect(recordOk(bad)).toBe(false);
  });
});

describe('somebody else’s realm', () => {
  const mine = stamped(joined(day1(), null, T), played(joined(day1(), null, T), 'mulw', 6), T + 10);
  it('from before this release keeps its own math once another realm’s is shared, because it may be a brother’s', () => {
    const old: Realm = played(day1(5), 'cmp', 8), x = joined({ ...old, mathMoves: undefined }, recordOf(mine), T + 50);
    expect([x.skills, x.math!.id, x.mathMoves]).toEqual([old.skills, T + 50, 8]);
    expect(joined(x, recordOf(mine), T + 90)).toBe(x);
  });
  it('counts as having math if a step, a passed one or a pin is all it shows', () => {
    const r = day1(5);
    for (const x of [{ ...r, skills: { cmp: { rung: 2, upStreak: 0, missStreak: 0, seen: 0, onRung: 0, history: [] } } }, { ...r, steps: { cmp: [5] } }, { ...r, pins: { day: 1, n: 1, close: 0, early: [9], late: [9], by: {}, order: [0, 0], whole: 0, recent: [] } }] as Realm[]) expect([hasMath(x), joined(x, recordOf(mine), T + 50).math!.id]).toEqual([true, T + 50]);
    expect(hasMath(r)).toBe(false);
  });
  it('with no math done in it, simply joins', () => { expect(joined(day1(5), recordOf(mine), T + 50).skills).toEqual(mine.skills); });
  it('planted while the account couldn’t be asked decides nothing, and joins the next time', () => {
    const x = planted(day1(5), undefined, T + 50);
    expect(recordOf(x)).toBeNull(); // so nothing is written over the student's copy
    expect(joined(x, undefined, T + 60)).toBe(x);
    expect(joined(played(x, 'cmp', 1), recordOf(mine), T + 70).skills).toEqual(mine.skills);
    expect(joined(x, null, T + 70).math!.id).toBe(T + 70);
  });
  it('a demo realm’s made-up math neither gives nor takes (M5)', () => {
    const demo = { ...mine, demo: '2026-12-31', math: undefined };
    expect(joined(demo, null, T + 50).math).toBeUndefined(); expect(joined(demo, recordOf(mine), T + 50)).toBe(demo);
    expect(recordOf({ ...mine, demo: '2026-12-31' })).toBeNull(); expect(realmProblem(copy(demo))).toBeNull(); expect(realmProblem(copy({ ...demo, demo: 'June' }))).toBe('demo');
  });
  it('a teacher can give a realm math of its own, and take it back', () => {
    const own = onItsOwn({ ...mine, day: 30, teacher: { ...mine.teacher, autoRead: true } }, day1(), T + 80);
    expect([own.skills, own.tally, own.keepsakes, own.day, own.teacher.autoRead, hasMath(own), own.eventCounts!.day]).toEqual([{}, {}, [], 30, true, false, 30]);
    expect(joined(own, recordOf(mine), T + 90)).toBe(own);
    expect(realmProblem(copy(own))).toBeNull();
    expect(sharing(own, recordOf(mine) as MathRecord).skills).toEqual(mine.skills);
  });
});
