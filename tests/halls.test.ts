/** Verde · Town Hall levels, big builds in three parts, the Workshop's laborers, the Wizard's Tower and the palace (M2w) [Sean 12/22 and 12/23]. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { BENCHES, HALLS, LEVEL_FOR, OPENED_BY, PART_SHARE, TOP_LEVEL, TOWER_CHARGE, benches, hallLevel, partDue, partWork, roomFor, type Level } from '../src/game/halls';
import {
  BUILD_WORK, YARD, build, buildPlan, buildProblem, endDay, facePart, fitJobs, foundTown, goldOf, hallUp, harvest, isCapital, isFull, jobProblem, magicView, newRealm, offered, opensOn, partWaiting,
  powerDay, realmProblem, setJob, toBuild, townFood, townWork, trainsAtOnce, upgradeRealm, workFor, type BuildingId, type Realm, type Town,
} from '../src/game/realm';
import { chargeDays } from '../src/game/magic';
import { partProblem, partStory } from '../src/game/mathmove';
import { due, newGuide } from '../src/game/guide';
import { OPENINGS, isOpen } from '../src/game/opens';
import { settleEvent } from '../src/game/events';
import type { RulerChoice } from '../src/game/data';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive', talents: RulerChoice['talents'] = ['wayfinder', 'keen-eye', 'beast-friend']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents });
const R = ruler();
const at = (t: Partial<Town>, more: Partial<Realm> = {}): Realm => {
  const r = foundTown(newRealm(R, 1766070000000), R, 'Clover Hollow');
  return { ...r, day: 30, gold: Q.int(200).toJSON(), food: Q.int(900).toJSON(), wood: 200, stone: 200, towns: [{ ...r.towns[0], citizens: 9, built: ['hall', 'farm', 'stage'], ...t }], ...more };
};
const night = (r: Realm): Realm => ({ ...endDay({ ...r, event: null }, R).realm, harvest: 'none' });
const T = (r: Realm) => r.towns[0];
const done = (r: Realm) => Q.fromJSON(r.works[0].done);

describe('Town Hall levels', () => {
  it('each level has room for the citizens the next one asks for, and opens a bigger building', () => {
    for (const l of [2, 3, 4] as Level[]) {
      expect(roomFor({ hall: l - 1 })!).toBeGreaterThanOrEqual(HALLS[l].citizens);
      expect(HALLS[l].citizens).toBeGreaterThan(HALLS[(l - 1) as Level].citizens);
      expect(LEVEL_FOR[OPENED_BY[l]!]).toBe(l);
      expect(partWork(HALLS[l].work).d, `level ${l}: 1/6 of its work is a whole number`).toBe(1);
      expect(HALLS[l].work % 3).toBe(0);
    }
    expect(roomFor({ hall: TOP_LEVEL })).toBeNull();
    expect(partWork(BUILD_WORK.palace).d).toBe(1);
  });
  it('starts at 1 in a new town, and an older save’s towns start there too', () => {
    expect(hallLevel(T(at({})))).toBe(1);
    expect(hallLevel({})).toBe(1);
  });
  it('says what it needs: citizens first, then the goods', () => {
    const r = at({ citizens: 7 });
    expect(buildProblem(r, T(r), toBuild(T(r), 'hall'))).toBe('Needs 8 citizens: 8 − 7 = 1 more.');
    const poor = at({ citizens: 8 }, { gold: Q.int(5).toJSON(), wood: 10, stone: 8 });
    expect(buildProblem(poor, T(poor), toBuild(T(poor), 'hall'))).toBe('Not enough yet: 8 − 5 = 3 more gold.');
    const top = at({ hall: 4, citizens: 30 });
    expect(buildProblem(top, T(top), toBuild(T(top), 'hall'))).toBe('This is the grandest Town Hall there is.');
    expect(hallUp(T(top))).toBeNull();
    expect(hallUp(T(at({ hall: 3 })), 'bramble')!.text).toBe('Room for all the citizens you can feed. In the Capital, it opens the Great Abbey.');
  });
  it('takes its price, goes up with the town’s work, and the next level opens', () => {
    let r = build(at({}), R, 0, 'hall', false);
    expect([goldOf(r).toDecimal(), r.wood, r.stone]).toEqual(['192', 190, 192]);
    expect(r.works[0]).toMatchObject({ id: 'hall', level: 2, need: 30, parts: ['foundation'], partDay: 30 });
    const on = opensOn(r, r.works[0])!;
    while (r.works.length) r = night(r);
    expect(r.day).toBe(on);
    expect(hallLevel(T(r))).toBe(2);
    expect(T(r).built.filter((b) => b === 'hall')).toEqual(['hall']); // still one hall
    expect(r.opened.at(-1)).toMatchObject({ id: 'hall', town: 0 });
    expect(r.news.join(' ')).toContain('It’s level 2 now!');
    expect(checkSums(r.news.join('\n'))).toEqual([]);
  });
  it('a full town stops growing, and says why; a bigger hall has room again', () => {
    const full = at({ citizens: 10 }, { harvest: 'waiting' }), a = harvest(full, R, Q.int(8));
    expect(isFull(full, T(full))).toBe(true);
    expect(T(a.realm).citizens).toBe(10);
    expect(a.news).toContain('🏛️ Clover Hollow is full: its level 1 Town Hall has room for 10 citizens. Level 2 has room for 14.');
    expect(T(harvest(at({ citizens: 10, hall: 2 }, { harvest: 'waiting' }), R, Q.int(8)).realm).citizens).toBe(11);
    expect(T(harvest(at({ citizens: 48, hall: 4 }, { harvest: 'waiting' }), R, Q.int(8)).realm).citizens).toBe(49);
  });
  it('until bigger halls open, towns grow the way they always did', () => {
    const r: Realm = { ...at({ citizens: 10 }), day: 14, guide: newGuide(), harvest: 'waiting' };
    expect([isOpen(r, 'halls'), isFull(r, T(r))]).toEqual([false, false]);
    expect(T(harvest(r, R, Q.int(8)).realm).citizens).toBe(11);
    expect(OPENINGS.halls.day).toBe(26);
  });
  it('an older realm keeps every citizen, starts at level 1, and the ruler says why it isn’t growing', () => {
    const r = at({ citizens: 27 }), old = { ...r, towns: [{ ...T(r), hall: undefined }], news: [] } as Realm;
    const up = upgradeRealm(old, R);
    expect([T(up).citizens, T(up).hall]).toEqual([27, 1]);
    expect(up.news[0]).toContain('Clover Hollow has outgrown a level 1 hall');
    expect(upgradeRealm(up, R).news).toEqual(up.news); // said once
    expect(upgradeRealm({ ...old, towns: [{ ...T(old), citizens: 6 }] }, R).news).toEqual([]);
    expect(realmProblem(JSON.parse(JSON.stringify(up)))).toBeNull();
  });
});

describe('a big build goes up in three parts [Sean 12/23: "three parts, three problems"]', () => {
  const going = (doneWork: number, parts: ('foundation' | 'beams' | 'roof')[] = ['foundation'], partDay = 29) => ({ id: 'hall' as BuildingId, need: 30, done: Q.int(doneWork).toJSON(), parts, partDay });
  it('the beams are ready at a third of the work and the roof at two thirds, one part a day', () => {
    expect([0, 9, 10, 19, 20, 29, 30].map((n) => partDue(going(n), 30))).toEqual([null, null, 'beams', 'beams', 'roof', 'roof', null]);
    expect(partDue(going(12, ['foundation'], 30), 30)).toBeNull(); // a part was worked today
    expect(partDue(going(12, ['foundation', 'beams']), 30)).toBeNull();
    expect(partDue(going(22, ['foundation', 'beams']), 30)).toBe('roof');
    expect(partDue({ ...going(12), id: 'market' }, 30)).toBeNull(); // only the big ones
  });
  it('a right answer does 1/6 of the work; a miss does nothing, and either way that part is finished', () => {
    const r = at({}, { works: [{ ...going(12), town: 0, start: 28, was: '0/1', quick: false, level: 2 }] });
    const right = facePart(r, 0, true), miss = facePart(r, 0, false);
    expect([done(right).toDecimal(), done(miss).toDecimal()]).toEqual(['17', '12']);
    expect(right.works[0]).toMatchObject({ parts: ['foundation', 'beams'], partDay: 30 });
    expect([partWaiting(right, 0), partWaiting(miss, 0)]).toEqual([null, null]);
    expect(() => facePart(right, 0, true)).toThrow();
    const last = facePart({ ...r, works: [{ ...r.works[0], done: Q.int(28).toJSON() }] }, 0, true);
    expect(done(last).toDecimal()).toBe('30'); // never more than it needs
    expect(hallLevel(T(night(last)))).toBe(2);
  });
  it('all three right does half the work, whatever the town’s size', () => {
    expect(PART_SHARE.mul(Q.int(3)).eq(Q.of(1, 2))).toBe(true);
    for (const [citizens, hall] of [[9, 1], [13, 2], [17, 3]] as const) {
      const run = (right: boolean) => {
        let r = build(at({ citizens, hall, jobs: { entertainer: Math.max(0, Math.ceil((citizens - 10) / 3)) } }), R, 0, 'hall', right), n = 0, cards = 1;
        while (r.works.length) { r = night(r); n++; if (partWaiting(r, 0)) { r = facePart(r, 0, right); cards++; } }
        return { n, cards };
      };
      const slow = run(false), fast = run(true);
      expect(fast.n, `${citizens} citizens`).toBeLessThan(slow.n);
      expect(slow.cards).toBe(3);
      expect(fast.cards).toBeGreaterThanOrEqual(2);
    }
  });
  it('is never stuck: with no part faced, the crew finishes on its own', () => {
    let r = build(at({}), R, 0, 'hall', false), n = 0;
    while (r.works.length && n++ < 30) r = night(r);
    expect(hallLevel(T(r))).toBe(2);
  });
  it('Master Builder still gives a day, and other buildings’ foundations still do too', () => {
    const t = T(at({})), m = magicView(at({})), day = townWork(t, false, m);
    expect(buildPlan(R, t, 'hall', true, m)!.head.toDecimal()).toBe('5');
    expect(buildPlan(ruler('hive', ['master-builder', 'keen-eye', 'sage']), t, 'hall', true, m)!.head.eq(day.add(Q.int(5)))).toBe(true);
    expect(buildPlan(R, t, 'market', true, m)!.head.eq(day)).toBe(true);
  });
  it('the beams add fractions and the roof adds decimals, at the student’s step, in words that use the problem’s own numbers', () => {
    const r = at({});
    for (let k = 0; k < 40; k++) for (const part of ['beams', 'roof'] as const) {
      const { skill, problem: p } = partProblem({ ...r, day: 30 + k }, part), s = partStory(p, part, 'Town Hall');
      expect(skill).toBe(part === 'beams' ? 'fadd' : 'addsub');
      for (const a of p.spec.args) expect(s).toContain(a);
      expect(s).toMatch(/\?$/);
      expect(s).not.toContain('undefined');
    }
    const closed = partProblem(r, 'beams', []);
    expect(partStory(closed.problem, 'beams', 'Town Hall')).toContain('?');
  });
  it('Madam Bo and a time bubble finish it like any building', () => {
    const r = { ...build(at({}), R, 0, 'hall', false), event: { id: 'madam-bo', state: 'waiting' as const } };
    const x = night(settleEvent(r, R, 'madam-bo', 'first').realm);
    expect([hallLevel(T(x)), x.works.length]).toEqual([2, 0]);
  });
});

describe('the Workshop and its laborers', () => {
  const shop = (t: Partial<Town>) => at({ built: ['hall', 'farm', 'stage', 'workshop'], hall: 2, citizens: 12, ...t });
  it('has 2 workbenches for each Town Hall level [Sean 12/23]', () => {
    expect([1, 2, 3, 4].map((hall) => benches({ hall, built: ['hall', 'workshop'] }))).toEqual([2, 4, 6, 8]);
    expect(benches({ hall: 4, built: ['hall'] })).toBe(0);
    expect(BENCHES).toBe(2);
  });
  it('a laborer does 2 work and makes no food, and eats like everyone', () => {
    const r = shop({ jobs: { laborer: 3, farmer: 4, entertainer: 1 } }), t = T(r);
    expect(townWork(t).toDecimal()).toBe('12'); // 4 workers + 4 × 0.5 + 3 × 2
    expect([townFood(t).makes.toDecimal(), townFood(t).eats.toDecimal()]).toEqual(['11', '12']); // 4 × 0.5 + 4 × 2 + 1
  });
  it('needs a Workshop and a free bench, and says so', () => {
    expect(jobProblem(at({}), 0, 'laborer', 1)).toBe('Build a workshop first. Then citizens can work as laborers.');
    const r = shop({ jobs: { laborer: 4 } });
    expect(jobProblem(r, 0, 'laborer', 1)).toBe('Every workbench is taken: 2 × level 2 = 4. A higher Town Hall has more.');
    expect(jobProblem(shop({ jobs: { laborer: 4 }, hall: 3 }), 0, 'laborer', 1)).toBeNull();
    expect(jobProblem(shop({ jobs: { laborer: 8 }, hall: 4, citizens: 20 }), 0, 'laborer', 1)).toBe('Every workbench is taken: 2 × level 4 = 8.');
    expect(checkSums(jobProblem(r, 0, 'laborer', 1)!)).toEqual([]);
  });
  it('no switching trick [Sean 12/21]: laborers made after dawn don’t rush a unit', () => {
    const base = shop({ citizens: 16, hall: 3, built: ['hall', 'farm', 'stage', 'workshop', 'dwelling'], jobs: { farmer: 16 }, recruits: 5, training: null });
    let r = night(base);
    expect(Q.fromJSON(T(r).dawn!).lt(Q.int(8))).toBe(true);
    for (let k = 0; k < 6; k++) r = setJob(setJob(r, 0, 'farmer', -1), 0, 'laborer', 1);
    expect(townWork(T(r), false, magicView(r)).gt(Q.int(8))).toBe(true);
    expect(trainsAtOnce(r, R, 0)).toBe(false);
  });
  it('when a town shrinks, workers go first, then laborers', () => {
    expect(fitJobs({ farmer: 4, laborer: 4, entertainer: 2 }, 9)).toEqual({ farmer: 4, laborer: 3, entertainer: 2 });
    expect(fitJobs({ farmer: 4, laborer: 4, entertainer: 2 }, 5)).toEqual({ farmer: 3, entertainer: 2 });
  });
});

describe('the Wizard’s Tower and the palace', () => {
  it('each tower adds 6 to a night’s charge, and nothing to what a battle can cast', () => {
    const r = at({ hall: 3, built: ['hall', 'farm', 'tower'] }), p = powerDay(r, R);
    expect([p.cast, p.charge]).toEqual([6, 6 + TOWER_CHARGE]);
    expect([chargeDays(r, R, 24), chargeDays(at({}), R, 24)]).toEqual([2, 4]);
    const none = { ...r, magic: { ...r.magic!, split: { n: 10, mana: 7, lore: 3, cast: 0 } } };
    expect(powerDay(none, R).charge).toBe(0); // it speeds up Casting; it doesn't replace it
  });
  it('the palace makes as much Power as a whole town', () => {
    expect([powerDay(at({}), R).power, powerDay(at({ hall: 4, citizens: 20, built: ['hall', 'farm', 'palace'] }), R).power]).toEqual([20, 40]);
  });
  it('waits for its level, and only the Capital can build it [Sean 12/23: one of a kind]', () => {
    const two = (hall: number, citizens: number) => { const r = at({ hall, citizens }); return { ...r, towns: [T(r), { ...T(r), name: 'Fern Gap', x: T(r).x + 9 }] }; };
    const r = two(4, 20), palace = (x: Realm, i: number) => buildProblem(x, x.towns[i], toBuild(x.towns[i], 'palace', 'hive'));
    expect([isCapital(r, 0), isCapital(r, 1), isCapital(two(4, 19), 0)]).toEqual([true, false, false]);
    expect([palace(r, 0), palace(r, 1), palace(two(4, 18), 0), palace(two(3, 19), 0)]).toEqual([null, 'Only the Capital can build it.', 'Needs 20 citizens: 20 − 18 = 2 more.', 'Needs a level 4 Town Hall.']);
    expect([offered(r, 0, 'palace'), offered(r, 1, 'palace'), offered(two(3, 19), 0, 'palace')]).toEqual([true, false, false]);
  });
  it('a town is offered a bigger building only once its hall is high enough', () => {
    const at1 = (hall: number) => YARD.filter((id) => LEVEL_FOR[id] && offered(at({ hall }), 0, id));
    expect([1, 2, 3, 4].map(at1)).toEqual([[], ['workshop'], ['workshop', 'tower'], ['workshop', 'tower', 'palace']]);
  });
  it('is a big build: 150 work in three parts', () => {
    const r = build(at({ hall: 4, citizens: 20 }), R, 0, 'palace', true);
    expect(done(r).toDecimal()).toBe('25');
    expect(r.works[0].parts).toEqual(['foundation']);
    expect(workFor(T(r), 'palace')).toBe(150);
  });
});

describe('saves and tips', () => {
  it('a save with levels, laborers and a part waiting comes back the same; a broken one is turned away', () => {
    const r = build(at({ hall: 2, citizens: 12, built: ['hall', 'farm', 'workshop'], jobs: { laborer: 4 } }), R, 0, 'hall', true);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    for (const bad of [{ hall: 0 }, { hall: 5 }, { hall: 1.5 }]) expect(realmProblem({ ...r, towns: [{ ...T(r), ...bad }] })).toBe('towns');
    for (const bad of [{ level: 9 }, { parts: ['window'] }, { partDay: -1 }]) expect(realmProblem({ ...r, works: [{ ...r.works[0], ...bad }] })).toBe('works');
  });
  it('each new thing has one tip, the first time it matters', () => {
    const tips = (t: Partial<Town>, more: Partial<Realm> = {}) => due({ ...at(t, more), guide: { ...newGuide(), seen: { gift: [1, 1], sprout: [1, 1] } } }, R, 'town', new Set()).map((l) => l.id).filter((x) => ['hall', 'part', 'workshop', 'laborer', 'tower', 'palace'].includes(x));
    expect(tips({ citizens: 7 })).toEqual([]); // it can't grow yet
    expect(tips({ citizens: 8 })).toEqual(['hall']);
    expect(tips({ citizens: 9 }, { works: [{ id: 'hall', town: 0, start: 28, need: 30, done: '12/1', was: '6/1', quick: true, level: 2, parts: ['foundation'], partDay: 28 }] })).toEqual(['part']);
    expect(tips({ citizens: 9, hall: 2 })).toEqual(['workshop']);
    expect(tips({ citizens: 9, hall: 2, built: ['hall', 'farm', 'stage', 'workshop'] })).toEqual(['laborer']);
    expect(tips({ citizens: 11, hall: 3, built: ['hall', 'farm', 'stage', 'workshop'], jobs: { laborer: 1 } })).toEqual(['tower']);
    expect(tips({ citizens: 21, hall: 4, built: ['hall', 'farm', 'stage', 'workshop', 'tower'], jobs: { laborer: 1 } })).toEqual(['palace']);
  });
});
