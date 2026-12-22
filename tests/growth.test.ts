import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { RulerChoice } from '../src/game/data';
import { foodOf, foundTown, goldOf, newRealm, realmProblem, upgradeRealm, type Realm } from '../src/game/realm';
import { collectGift, collectKeepsake, giftsWaiting, keepsakeWaiting, nextGiftStep, rewardsWaiting, rulerWithTitle, setTitle } from '../src/game/rewards';
import { cardKey, noteTried, packsOf, passStep, recordMove, stepNow, stepsPassed, tallyMove, triedToday } from '../src/game/mathmove';
import { eventProblem, eventSkill } from '../src/game/tales';
import { sha256 } from '../src/game/sha256';
import { TEACHER_HASH, codeMatches, teacherFingerprint } from '../src/game/teacher';
import { CALC_START, pressKey, type CalcState } from '../src/game/calc';
import { STEPS } from '../src/game/steps';
import { DEFAULT_PACKS, SKILLS } from '../src/math/skills';
import type { SkillId } from '../src/math/problem';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'sharp-ear', 'keen-eye'] };
const founded = (): Realm => foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
const run = (keys: string, st: CalcState = CALC_START) => [...keys].reduce(pressKey, st);

describe('Look What I Can Do: steps', () => {
  it('has one "I can" step with an example for every rung of every skill', () => {
    for (const s of Object.keys(SKILLS) as SkillId[]) {
      expect(STEPS[s].steps.length).toBe(SKILLS[s].rungs.length);
      for (const [can, ex] of STEPS[s].steps) { expect(can.length).toBeGreaterThan(5); expect(ex.length).toBeGreaterThan(2); }
    }
  });

  it('marks a step passed (with its first date) when the student moves up from it', () => {
    let r = founded();
    expect(stepsPassed(r, 'addsub')).toBe(0);
    expect(stepNow(r, 'addsub')).toBe(1);
    r = recordMove(r, 'addsub', 'first').realm;
    expect(stepsPassed(r, 'addsub')).toBe(0); // two right on the rung before moving up
    r = recordMove(r, 'addsub', 'first').realm;
    expect(r.skills.addsub!.rung).toBe(2);
    expect(stepsPassed(r, 'addsub')).toBe(1);
    expect(r.steps.addsub![0]).toBeGreaterThan(0);
    expect(stepNow(r, 'addsub')).toBe(2);
    expect(realmProblem(r)).toBeNull();
  });

  it('keeps a star once earned, even if the ladder moves the student back down', () => {
    let r = founded();
    for (let i = 0; i < 4; i++) r = recordMove(r, 'round', 'first').realm;
    expect(r.skills.round!.rung).toBe(3);
    const first = r.steps.round![1];
    r = recordMove(recordMove(r, 'round', 'missed').realm, 'round', 'missed').realm;
    expect(r.skills.round!.rung).toBe(2);
    expect(stepsPassed(r, 'round')).toBe(2);
    expect(stepNow(r, 'round')).toBe(2); // practicing step 2 again
    r = passStep(r, 'round', 2, 99);
    expect(r.steps.round![1]).toBe(first); // the first date stays
  });

  it('passes the top step after enough right in a row on it, and then shows every step done', () => {
    let r = founded();
    r = { ...r, skills: { ...r.skills, fest: { ...r.skills.fest, rung: 4, seen: 20, onRung: 0, upStreak: 0, missStreak: 0, history: [] } as never } };
    expect(stepsPassed(r, 'fest')).toBe(3);
    r = recordMove(r, 'fest', 'first').realm;
    r = recordMove(r, 'fest', 'first').realm;
    expect(stepsPassed(r, 'fest')).toBe(3);
    r = recordMove(r, 'fest', 'first').realm;
    expect(stepsPassed(r, 'fest')).toBe(4);
    expect(stepNow(r, 'fest')).toBeNull();
  });

  it('counts steps below the current one in saves from before steps were dated', () => {
    const r = founded();
    const old = { ...r, steps: undefined, skills: { cmp: { rung: 4, seen: 30, onRung: 2, upStreak: 0, missStreak: 0, history: [] } } } as unknown as Realm;
    const up = upgradeRealm(old);
    expect(up.steps).toEqual({});
    expect(up.teacher).toEqual({ open: [], closed: [], calculator: false, autoRead: false });
    expect(stepsPassed(up, 'cmp')).toBe(3);
  });
});

describe('the teacher settings for a save', () => {
  it('opens and closes skill packs for this realm only', () => {
    const r = founded();
    expect(packsOf(r)).toEqual(DEFAULT_PACKS);
    expect(packsOf(r)).not.toContain('decdiv');
    const opened = { ...r, teacher: { ...r.teacher, open: ['decdiv'] } };
    expect(packsOf(opened)).toContain('decdiv');
    const closed = { ...r, teacher: { ...r.teacher, closed: ['decmul-dd'] } };
    expect(packsOf(closed)).not.toContain('decmul-dd');
    expect(packsOf({ ...r, teacher: { ...r.teacher, open: ['no-such-pack'] } })).toEqual(DEFAULT_PACKS);
  });

  it('keeps the ladder inside the packs the teacher left open', () => {
    let r = founded();
    r = { ...r, teacher: { ...r.teacher, closed: ['decmul-dd'] } };
    for (let i = 0; i < 20; i++) r = recordMove(r, 'mulw', 'first').realm;
    expect(r.skills.mulw!.rung).toBe(4);
  });

  it('counts moves made with the calculator on, as a fifth number', () => {
    let r = founded();
    r = tallyMove(r, 'mulw', 1, 'first');
    r = tallyMove({ ...r, teacher: { ...r.teacher, calculator: true } }, 'mulw', 1, 'second');
    expect(r.tally.mulw).toEqual([[1, 1, 0, 0, 1]]);
    // an older four-number row grows a fifth (the calculator is still on here)
    r = tallyMove({ ...r, tally: { cmp: [[2, 0, 1, 0]] } }, 'cmp', 1, 'missed');
    expect(r.tally.cmp).toEqual([[2, 0, 1, 1, 1]]);
  });

  it('turns away a save whose steps or settings are broken', () => {
    const r = founded();
    expect(realmProblem({ ...r, steps: { cmp: ['soon'] } } as unknown as Realm)).toBe('steps');
    expect(realmProblem({ ...r, teacher: { open: 'all' } } as unknown as Realm)).toBe('teacher');
    expect(realmProblem({ ...r, teacher: { ...r.teacher, calculator: 'yes' } } as unknown as Realm)).toBe('teacher');
  });
});

describe('the teacher code', () => {
  it('computes SHA-256 exactly as Node does', () => {
    for (const t of ['', 'abc', 'verde', 'a'.repeat(55), 'b'.repeat(56), 'c'.repeat(64), 'ünïcødé 🌱', 'x'.repeat(1000)]) {
      expect(sha256(t)).toBe(createHash('sha256').update(t, 'utf8').digest('hex'));
    }
  });

  it('keeps only a fingerprint, ignores capitals and extra spaces, and turns away other phrases', () => {
    expect(TEACHER_HASH).toMatch(/^[0-9a-f]{64}$/);
    const test = teacherFingerprint('moss on the old stone wall');
    expect(teacherFingerprint('  Moss on THE   old stone wall ')).toBe(test);
    expect(codeMatches('moss on the old stone wall', test)).toBe(true);
    expect(codeMatches('moss on the old stone', test)).toBe(false);
    expect(codeMatches('moss on the old stone wall')).toBe(false); // the test phrase is not the teacher code
    expect(codeMatches('', 'short')).toBe(false);
  });
});

describe('the calculator', () => {
  it('works with exact numbers', () => {
    expect(run('0.1+0.2=').shown).toBe('0.3');
    expect(run('2.5×4.4=').shown).toBe('11');
    expect(run('7−9.25=').shown).toBe('-2.25');
    expect(run('1÷8=').shown).toBe('0.125');
  });

  it('works each operation as it is entered, and chains from a result', () => {
    expect(run('2+3×4=').shown).toBe('20');
    expect(run('6÷4=×2=').shown).toBe('3');
    expect(run('1÷3=').shown).toBe('≈ 0.333333');
    expect(run('1÷3=×3=').shown).toBe('1'); // exact underneath
  });

  it('handles dividing by 0, numbers too big, clear and erase', () => {
    expect(run('5÷0=').shown).toBe('Can’t divide by 0');
    expect(run('999999999×999999999=').shown).toBe('Too big for this calculator');
    expect(run('12C').shown).toBe('0');
    expect(run('123⌫').shown).toBe('12');
    expect(run('1234567890').shown).toBe('123456789'); // nine digits at most
    expect(run('1..5').shown).toBe('1.5');
    expect(run('.5+.5=').shown).toBe('1');
  });
});

describe('step rewards (M1j)', () => {
  const passTo = (r: Realm, s: SkillId, steps: number): Realm => {
    let x = r;
    for (let k = 1; k <= steps; k++) x = passStep(x, s, k, 1766070000000 + k);
    return x;
  };

  it('waits with one gift for each step passed, collected in order, about a quarter of a day’s income each', () => {
    let r = passTo(founded(), 'cmp', 2);
    expect([giftsWaiting(r, 'cmp'), nextGiftStep(r, 'cmp'), rewardsWaiting(r)]).toEqual([2, 1, 2]);
    const gold = goldOf(r), wood = r.wood, food = foodOf(r);
    r = collectGift(r, 'cmp', 'gold');
    expect(goldOf(r).sub(gold).toDecimal(2)).toBe('0.25');
    expect(nextGiftStep(r, 'cmp')).toBe(2);
    r = collectGift(r, 'cmp', 'wood');
    expect(r.wood - wood).toBe(1);
    expect(giftsWaiting(r, 'cmp')).toBe(0);
    expect(() => collectGift(r, 'cmp', 'food')).toThrow(/No gift/);
    expect(foodOf(collectGift(passTo(r, 'cmp', 3), 'cmp', 'food')).sub(food).toDecimal()).toBe('2');
    expect(realmProblem(r)).toBeNull();
  });

  it('gives a keepsake and a title for a skill’s top star, with no lasting power', () => {
    let r = passTo(founded(), 'fest', 4);
    expect(keepsakeWaiting(r, 'fest')).toBe(true);
    expect(rewardsWaiting(r)).toBe(5); // 4 gifts and the keepsake
    r = collectKeepsake(r, 'fest');
    expect([r.keepsakes, r.title, keepsakeWaiting(r, 'fest')]).toEqual([['fest'], 'fest', false]);
    expect(rulerWithTitle('Queen', 'Marigold', r.title)).toBe('Queen Marigold the Wise Estimator');
    r = collectKeepsake(passTo(r, 'round', 4), 'round');
    expect(r.title).toBe('fest'); // a second keepsake doesn't change the title on its own
    expect(setTitle(r, 'round').title).toBe('round');
    expect(setTitle(r, null).title).toBeNull();
    expect(() => setTitle(r, 'cmp')).toThrow(/isn’t earned/);
    expect(realmProblem(r)).toBeNull();
    expect(realmProblem({ ...r, title: 'cmp' })).toBe('title');
    // nothing else about the realm changed: no lasting bonus
    const plain = founded();
    expect({ ...r, keepsakes: [], title: null, steps: {}, gifts: {} }).toEqual({ ...plain, keepsakes: [], title: null, steps: {}, gifts: {} });
  });

  it('gives older saves no rewards fields until they’re upgraded, then counts gifts for steps already passed', () => {
    const r = passTo(founded(), 'pv', 2);
    const { gifts: _g, keepsakes: _k, title: _t, visits: _v, ...old } = r;
    expect(realmProblem(old)).toBeNull();
    const up = upgradeRealm(old as unknown as Realm);
    expect([up.gifts, up.keepsakes, up.title, up.visits, giftsWaiting(up, 'pv')]).toEqual([{}, [], null, 0, 2]);
  });
});

describe('today’s cards remember themselves (M2k)', () => {
  it('keeps a miss, the help and the answer until the next day, one card at a time', () => {
    const k = cardKey('fest.1.77', 'Is 3/8 more than 1/2?'), other = cardKey('fest.1.78', 'Is 3/8 more than 1/2?');
    let r = noteTried(founded(), k, { misses: 1, helped: true, said: '777', idea: 'bench-by-size' });
    expect(k).not.toBe(other);
    expect(triedToday(r, k)).toEqual({ misses: 1, helped: true, said: '777', idea: 'bench-by-size' });
    expect(triedToday(r, other)).toBeUndefined();
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    r = noteTried(r, other, { misses: 0, helped: false, done: true });
    expect(triedToday(r, k)?.misses).toBe(1);
    expect(triedToday({ ...r, day: r.day + 1 }, k)).toBeUndefined();
    r = noteTried({ ...r, day: r.day + 1 }, k, { misses: 0, helped: false });
    expect(Object.keys(r.tried!.cards)).toEqual([k]); // yesterday's are gone, so saves stay small
    expect(realmProblem({ ...r, tried: { day: 1, cards: { a: { misses: 9, helped: false } } } })).toBe('tally');
  });

  it('keeps an event’s problem when the student practices something else before facing it', () => {
    const r0: Realm = { ...founded(), day: 5, event: { id: 'storm', state: 'waiting' } };
    const s = eventSkill(r0), r: Realm = { ...r0, event: { id: 'storm', state: 'later', skill: s } }, was = eventProblem(r).problem;
    let after = r;
    for (const x of ['cmp', 'mulw', 'round', 'pv', 'p10', 'read'] as SkillId[]) if (x !== s) after = recordMove(after, x, 'first').realm;
    expect(eventProblem(after).problem.ask).toBe(was.ask);
  });
});
