import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice, TalentId } from '../src/game/data';
import { MAX_RECRUITS, SLOTS, countsOf, type Slots } from '../src/game/army';
import {
  BUILD_WORK, YARD, build, buildPlan, buildProblem, building, buildingFor, endDay, foundTown, goldOf, harvest, nearestDwelling, newRealm, opensOn, realmProblem, setJob, shareWork, townWork, train,
  trainInto, trainProblem, trainsAtOnce, troopsReady, untrain, upgradeRealm, type Realm, type Town,
} from '../src/game/realm';
import { settleEvent } from '../src/game/events';
import { GRAND } from '../src/game/halls';

const ruler = (people: RulerChoice['people'] = 'hive', talents: TalentId[] = ['sage', 'sharp-ear', 'keen-eye']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents });
const founded = (r = ruler()): Realm => foundTown(newRealm(r, 1766070000000), r, 'Clover Hollow');
/** A realm with one town as given, rich enough to try things, with the dawn work End Day would have set. */
const at = (t: Partial<Town>, more: Partial<Realm> = {}): Realm => {
  const r = founded(), town: Town = { ...r.towns[0], built: ['hall', 'farm', 'dwelling'], recruits: 9, ...t };
  return { ...r, gold: Q.int(50).toJSON(), food: Q.int(500).toJSON(), wood: 50, stone: 50, towns: [{ ...town, dawn: townWork(town).toJSON() }], ...more };
};
const R = ruler();
const night = (r: Realm, n = 1): Realm => { for (let k = 0; k < n; k++) r = { ...endDay(r, R).realm, harvest: 'done' }; return r; };
const drones = (r: Realm) => countsOf(r.towns[0].garrison).drone ?? 0;

describe('the dwelling is something students build [Sean 12/21]', () => {
  it('a new town has none, and can’t train until it’s built; the Yard offers it by its people’s name', () => {
    const r = founded();
    expect(r.towns[0].built).toEqual(['hall']);
    expect(r.towns[0].recruits).toBe(0);
    expect(trainProblem({ ...r, gold: Q.int(9).toJSON() }, R, 0, 1)).toBe('Clover Hollow needs a Drone Nest first. Build one in the Builder’s Yard.');
    expect(trainProblem(r, ruler('bramble'), 0, 1)).toBe('Clover Hollow needs an Acorn Drey first. Build one in the Builder’s Yard.');
    expect([buildingFor('dwelling', 'hive').name, buildingFor('dwelling', 'bramble').name]).toEqual(['Drone Nest', 'Acorn Drey']);
    expect(YARD).toContain('dwelling');
    expect(buildProblem(r, r.towns[0], building('dwelling'))).toBeNull(); // the first day’s stores can pay for it
  });

  it('takes work like any building, and 3 recruits move in when it opens; more come only where one stands', () => {
    let r = build(founded(), R, 0, 'dwelling', false);
    expect(opensOn(r, r.works[0])).toBe(3); // 6 work at 4 a day
    r = night(r, 2);
    expect(r.towns[0].built).toContain('dwelling');
    expect(r.towns[0].recruits).toBe(3);
    expect(r.news).toContain('🔨 The drone nest in Clover Hollow: 4 + 2 = 6 of 6 work. It’s finished!');
    expect(harvest(r, R, Q.int(3)).realm.towns[0].recruits).toBe(5);
    expect(harvest(founded(), R, Q.int(3)).realm.towns[0].recruits).toBe(0);
  });

  it('a farm and a Drone Nest both fit in the first day’s stores, one after the other', () => {
    let r = build(founded(), R, 0, 'farm', true);
    r = night(r);
    expect(buildProblem(r, r.towns[0], building('dwelling'))).toBeNull();
  });
});

describe('troops take a day or two to train [Sean 12/21]', () => {
  const nights = (t: Partial<Town>): number => {
    let r = train(at(t), R, 0, 1).realm, n = 0;
    while (!drones(r) && n < 9) { r = night(r); n++; }
    return n;
  };
  it('two days in a town just planted from a Seedling, one day in a village or a town', () => {
    expect(nights({ citizens: 2 })).toBe(2);
    expect(nights({ citizens: 4 })).toBe(1); // the first town
    expect(nights({ citizens: 8, jobs: { farmer: 3 } })).toBe(1); // a Village that feeds itself
    expect(nights({ citizens: 11, jobs: { farmer: 4 } })).toBe(1); // a Town
  });

  it('is paid for up front, comes out of the recruits, and waits in the garrison when it’s done', () => {
    const r0 = at({ citizens: 4 }), r = train(r0, R, 0, 2).realm;
    expect(goldOf(r0).sub(goldOf(r)).toDecimal(2)).toBe('2.50');
    expect(r.towns[0].recruits).toBe(7);
    expect(r.towns[0].training).toEqual({ unit: 'drone', n: 2, done: '0/1' });
    expect(drones(r)).toBe(0);
    const n = night(r);
    expect([drones(n), n.towns[0].training?.n]).toEqual([1, 1]);
    expect(n.news).toContain('🐝 A Drone Fighter is ready in Clover Hollow’s garrison: 0 + 4 = 4 of 4 work.');
    expect(drones(night(n))).toBe(2);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(trainProblem(r0, R, 0, 10)).toMatch(/has 9 recruits ready/);
    expect(trainProblem({ ...r0, gold: Q.dec('2').toJSON() }, R, 0, 2)).toBe('Not enough gold: 2 × 1.25 = 2.50, and the treasury has 2.');
  });

  it('shares a night with a building: one unit first, then the building, and nothing is wasted', () => {
    const s = shareWork(Q.dec('6.5'), { unit: 'drone', n: 3, done: '0/1' }, { need: 10, done: '3/1' });
    expect([s.troops.toDecimal(), s.building.toDecimal(), s.spare.toDecimal(), s.ready, s.training, s.done!.toDecimal()]).toEqual(['4', '2.5', '0', 1, { unit: 'drone', n: 2, done: '0/1' }, '5.5']);
    const last = shareWork(Q.int(9), { unit: 'drone', n: 3, done: '2/1' }, { need: 10, done: '9/1' }); // 2 finish one, 1 finishes the building, 4 more train the next, 2 start another
    expect([last.troops.toDecimal(), last.building.toDecimal(), last.ready, last.training]).toEqual(['8', '1', 2, { unit: 'drone', n: 1, done: '2/1' }]);
    const alone = shareWork(Q.int(9), { unit: 'drone', n: 9, done: '0/1' }, null);
    expect([alone.ready, alone.training]).toEqual([2, { unit: 'drone', n: 7, done: '1/1' }]);
  });

  it('waits when no slot is free, and the building gets the work', () => {
    const full: Slots = Array.from({ length: SLOTS }, (_, k) => ({ unit: k % 2 ? 'wolf' as const : 'fairy' as const, count: 1 }));
    let r = train(at({ citizens: 4 }), R, 0, 1).realm;
    r = build(r, R, 0, 'market', false);
    r = { ...r, hero: { x: 0, y: 0 }, towns: [{ ...r.towns[0], garrison: full }] };
    expect(trainInto(r, R, 0)).toBeNull();
    const n = night(r);
    expect(n.towns[0].training).toEqual({ unit: 'drone', n: 1, done: '0/1' });
    expect(n.works[0].done).toBe('4/1');
    expect(n.news.some((x) => x.includes('Training waits in Clover Hollow'))).toBe(true);
  });

  it('gives all the gold back for one taken out of line', () => {
    const r0 = at({ citizens: 4 }), r = untrain(train(r0, R, 0, 2).realm, R, 0);
    expect(goldOf(r0).sub(goldOf(r)).toDecimal(2)).toBe('1.25');
    expect([r.towns[0].recruits, r.towns[0].training?.n]).toEqual([8, 1]);
    const none = untrain(r, R, 0);
    expect([goldOf(none).eq(goldOf(r0)), none.towns[0].training, none.towns[0].recruits]).toEqual([true, null, 9]);
    expect(() => untrain(none, R, 0)).toThrow();
    expect(MAX_RECRUITS).toBe(9);
  });

  it('the time bubble’s extra day trains troops too', () => {
    const r = { ...train(at({ citizens: 4 }), R, 0, 1).realm, event: { id: 'time-bubble', state: 'waiting' as const } };
    expect(drones(settleEvent(r, R, 'time-bubble', 'first').realm)).toBe(1);
  });
});

describe('a City trains its first one at once, with no switching trick [Sean 12/21]', () => {
  it('needs the City title and work for two; the next one is ready in the morning', () => {
    const city = at({ citizens: 15, jobs: { farmer: 5 } }); // 10 + 2.5 = 12.5 work
    expect(trainsAtOnce(city, R, 0)).toBe(true);
    const x = train(city, R, 0, 2);
    expect([x.atOnce, drones(x.realm), x.realm.towns[0].training?.n]).toEqual([true, 1, 1]);
    expect(drones(night(x.realm))).toBe(2);
    expect(trainsAtOnce(at({ citizens: 14, jobs: { farmer: 2 } }), R, 0)).toBe(false); // a Town, whatever its work
    expect(trainsAtOnce(at({ citizens: 15, jobs: { farmer: 15 } }), R, 0)).toBe(false); // 7.5 work: not enough building power
  });

  it('only the first of the day, and its work comes out of tonight’s', () => {
    const x = train(at({ citizens: 15, jobs: { farmer: 5 } }), R, 0, 1).realm;
    expect(trainsAtOnce(x, R, 0)).toBe(false);
    const y = build(x, R, 0, 'market', false), z = night(y);
    expect(z.works[0]?.done).toBe('43/8'); // 15 citizens and no show: gloomy, so 12.5 × 3/4 = 9.375, and 9.375 − 4 = 5.375 (M2v)
    expect(trainsAtOnce(z, R, 0)).toBe(true); // a new day
  });

  it('turning everyone into workers for a moment doesn’t rush a unit: the work was counted at dawn', () => {
    let r = at({ citizens: 15, jobs: { farmer: 15 } });
    for (let k = 0; k < 15; k++) r = setJob(r, 0, 'farmer', -1);
    expect(townWork(r.towns[0]).toDecimal()).toBe('15');
    expect(trainsAtOnce(r, R, 0)).toBe(false);
    expect(trainsAtOnce(night(r), R, 0)).toBe(true); // workers all night long: they made less food for it
  });
});

describe('the mornings the game promises', () => {
  it('buildings open and troops are ready on the day the screen says', () => {
    for (const [citizens, farmer] of [[2, 0], [4, 1], [5, 2], [8, 3], [11, 4], [16, 6], [20, 9]]) for (const line of [0, 1, 3]) for (const id of ['quarry', 'market', null] as const) {
      let r = at({ citizens, jobs: { farmer } });
      if (id) { r = { ...r, works: [{ id, town: 0, start: 1, need: BUILD_WORK[id], done: '3/2', was: '0/1', quick: false }] }; }
      if (line) r = train(r, R, 0, line).realm;
      const opens = id ? opensOn(r, r.works[0]) : null, ready = troopsReady(r, 0);
      const seen: number[] = [];
      let opened: number | null = null, have = drones(r);
      for (let k = 0; k < 30; k++) {
        r = night(r);
        for (; have < drones(r); have++) seen.push(r.day);
        if (id && !opened && r.towns[0].built.includes(id)) opened = r.day;
      }
      expect({ citizens, line, id, opened, seen }).toEqual({ citizens, line, id, opened: opens, seen: ready });
    }
  });
  it('the Yard’s night-by-night sum comes to the work a building needs', () => {
    for (const citizens of [2, 4, 7, 12]) for (const id of YARD) for (const quick of [true, false]) {
      const p = buildPlan(R, at({ citizens, training: { unit: 'drone', n: 2, done: '1/1' } }).towns[0], id, quick)!;
      expect(p.nights.reduce((a, q) => a.add(q), p.head).toDecimal()).toBe(String(id === 'dwelling' ? GRAND.work : BUILD_WORK[id])); // (this town's dwelling stands: the work is for its second level)
    }
  });
});

describe('saves', () => {
  it('towns from before M2i keep the dwelling they came with; new towns don’t get one for free', () => {
    const r = founded(), { training: _t, ...oldTown } = r.towns[0];
    const old = { ...r, towns: [{ ...oldTown, recruits: 3 }] } as Realm;
    const up = upgradeRealm(old, R);
    expect(up.towns[0].built).toEqual(['hall', 'dwelling']);
    expect(up.towns[0].recruits).toBe(3);
    expect(upgradeRealm(up, R).towns[0].built).toEqual(['hall', 'dwelling']);
    expect(upgradeRealm(r, R).towns[0].built).toEqual(['hall']);
    expect(realmProblem(up)).toBeNull();
    expect(realmProblem({ ...up, towns: [{ ...up.towns[0], training: { unit: 'wolf', n: 1, done: '0/1' } }] })).toBe('training');
    expect(realmProblem({ ...up, towns: [{ ...up.towns[0], training: { unit: 'drone', n: 0, done: '0/1' } }] })).toBe('training');
    expect(realmProblem({ ...up, towns: [{ ...up.towns[0], dawn: 'soon' }] })).toBe('training');
  });
  it('troops sent home or knocked out go to the nearest dwelling', () => {
    const r = at({}), far: Town = { ...r.towns[0], name: 'Fern Gap', x: r.towns[0].x + 9, built: ['hall'], recruits: 0 };
    expect(nearestDwelling({ ...r, towns: [...r.towns, far] }, far)).toBe(0);
    expect(nearestDwelling({ ...r, towns: [far] }, far)).toBe(-1);
  });
});
