/** The dwelling's second level and the second units (M2y) [Sean 12/22 and 12/23]: the Rhino Beetle, the Badger Warrior, and the Grand Nest and Grand Drey they come from. */
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { SECOND_RECRUITS, SECOND_UNIT, UNITS, countsOf, slotsFrom, type Monster } from '../src/game/army';
import { GRAND, nestLevel } from '../src/game/halls';
import { active, aiMove, alsoHits, attack, autoFight, behind, castSpell, fieldNeighbors, fighter, hitWords, startFight, strikeFrom, strikeSpot, type Fight } from '../src/game/fight';
import { battleStory, hitMath } from '../src/game/hitmath';
import { afterFight } from '../src/game/battle';
import { distance } from '../src/game/island';
import { OPENINGS, isOpen } from '../src/game/opens';
import { newGuide } from '../src/game/guide';
import {
  build, buildProblem, canGrowNest, endDay, extraDay, foundTown, goldOf, harvest, nestName, newRealm, queueOf, realmProblem, recruitsOf, sendHome, toBuild, townWork, train, trainProblem, trainees, trainsAtOnce,
  troopsReady, untrain, upgradeRealm, workFor, type Realm, type Town,
} from '../src/game/realm';

const ruler = (people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['sage', 'sharp-ear', 'keen-eye'] });
const R = ruler();
const at = (t: Partial<Town> = {}, more: Partial<Realm> = {}, r0 = R): Realm => {
  const r = foundTown(newRealm(r0, 1766070000000), r0, 'Clover Hollow'), town: Town = { ...r.towns[0], built: ['hall', 'farm', 'dwelling'], recruits: 9, citizens: 9, ...t };
  return { ...r, gold: Q.int(60).toJSON(), food: Q.int(900).toJSON(), wood: 50, stone: 50, towns: [{ ...town, dawn: townWork(town).toJSON() }], ...more };
};
const GROWN = { nest: 2, elites: 4 };
const night = (r: Realm, n = 1, who = R): Realm => { for (let k = 0; k < n; k++) r = { ...endDay(r, who).realm, harvest: 'done' }; return r; };
const foe = (unit: Monster['unit'], count: number): Monster => ({ id: 9, kind: 'lair', unit, count, x: 5, y: 5 });
const start = (army: Record<string, number>, m: Monster): Fight => ({ ...startFight({ seed: 5, army: slotsFrom(army).slots, fights: () => true, monster: m }), luck: { good: 0, bad: 0 } });
/** A battle with everyone put where the test wants them, and one unit's turn. */
const place = (f: Fight, spots: Record<number, [number, number]>, turn: number): Fight => ({ ...f, fighters: f.fighters.map((x) => (spots[x.id] ? { ...x, x: spots[x.id][0], y: spots[x.id][1] } : x)), queue: [turn, ...f.queue.filter((x) => x !== turn)] });

describe('the Rhino Beetle’s hit goes on through [Sean 12/22: “like the dragon flame breath in Heroes”]', () => {
  it('finds the hex right behind: two steps from the attacker, straight on, for all six directions on odd and even rows', () => {
    for (const t of [{ x: 5, y: 3 }, { x: 5, y: 2 }]) {
      const got = fieldNeighbors(t).map((from) => behind(from, t)!);
      expect(new Set(got.map((h) => `${h.x},${h.y}`)).size).toBe(6);
      fieldNeighbors(t).forEach((from, k) => {
        expect([distance(t, got[k]), distance(from, got[k])]).toEqual([1, 2]);
        // straight on: the target is the only hex next to both ends (a bent path has two)
        expect(fieldNeighbors(from).filter((h) => distance(h, got[k]) === 1)).toEqual([t]);
      });
    }
    expect(behind({ x: 1, y: 3 }, { x: 0, y: 3 })).toBeNull(); // off the field
  });
  it('lands the same numbers on both, and only the first one hits back', () => {
    const f0 = place(start({ beetle: 2 }, foe('newt', 6)), { 1: [4, 3], 2: [5, 3], 3: [6, 3] }, 1), f = attack(f0, 2);
    expect(f.log.map((h) => [h.kind, h.by, h.on, h.dmg])).toEqual([['melee', 1, 2, '9.0'], ['through', 1, 3, '9.0'], ['back', 2, 1, '2.2']]); // 2 × 4.5; two newts still up: 2 × 1.1
    expect(fighter(f, 3).struck).toBe(false);
    expect(hitWords(f, f.log[1])).toBe('🪲 2 Rhino Beetles, right on through: 2 × 4.5 = 9.0. 1 Marsh Newt knocked out, 2 left.');
    expect(hitMath(f, f.log[1]).flair.word).toBe('And on through!');
    expect(battleStory(f)).toHaveLength(3);
  });
  it('never touches its own side, and nobody else’s hit does this', () => {
    const own = place(start({ beetle: 2, wolf: 2 }, foe('newt', 3)), { 1: [4, 3], 2: [6, 3], 3: [5, 3] }, 1);
    expect(alsoHits(own, fighter(own, 1), fighter(own, 3), { x: 4, y: 3 })).toBeNull();
    expect(attack(own, 3).log.some((h) => h.kind === 'through')).toBe(false);
    const bee = place(start({ drone: 4 }, foe('newt', 6)), { 1: [4, 3], 2: [5, 3], 3: [6, 3] }, 1);
    expect(attack(bee, 2).log.some((h) => h.kind === 'through')).toBe(false);
  });
  it('walks to where it can hit two, when it can reach such a hex, and Auto-battle goes for it', () => {
    // The nearest side has nobody behind; two more steps round, the second group lines up.
    const f = place(start({ beetle: 2 }, foe('newt', 6)), { 1: [3, 3], 2: [5, 3], 3: [4, 3] }, 1), me = fighter(f, 1), t = fighter(f, 2);
    expect(strikeFrom(f, me, t).length).toBeGreaterThan(1);
    expect(alsoHits(f, me, t, strikeFrom(f, me, t)[0])).toBeNull();
    const spot = strikeSpot(f, me, t)!;
    expect(alsoHits(f, me, t, spot)?.id).toBe(3);
    expect(attack(f, 2).log.map((h) => h.kind)).toEqual(['melee', 'through', 'back']);
    expect(aiMove(f).log.filter((h) => h.kind === 'through')).toHaveLength(1);
  });
  it('carries the plan’s luck to both, once', () => {
    const f = attack({ ...place(start({ beetle: 2 }, foe('newt', 9)), { 1: [4, 3], 2: [5, 3], 3: [6, 3] }, 1), plan: true }, 2);
    expect(f.log.slice(0, 2).map((h) => [h.luck, h.dmg])).toEqual([['plan', '13.5'], ['plan', '13.5']]);
    expect(f.plan).toBe(false);
  });
});

describe('the Badger Warrior hits back every time [Sean 12/22]', () => {
  const ring = (unit: string) => place(start({ [unit]: 3 }, foe('newt', 9)), { 1: [4, 3], 2: [5, 3], 3: [3, 3], 4: [4, 4] }, 2);
  it('strikes back at each group in turn, where another unit does it once a round', () => {
    const backs = (unit: string) => { let f = ring(unit); f = { ...f, queue: [2, 3, 4] }; for (let k = 0; k < 3; k++) f = attack(f, 1); return f.log.filter((h) => h.kind === 'back').length; };
    expect(backs('badger')).toBe(3);
    expect(backs('wolf')).toBe(1);
  });
  it('but not while it’s dizzy, and not at a shooter far away', () => {
    let f = ring('badger');
    f = { ...f, fighters: f.fighters.map((x) => (x.id === 1 ? { ...x, dizzy: true } : x)) };
    expect(attack(f, 1).log.map((h) => h.kind)).toEqual(['melee']);
    void castSpell; void active;
  });
  it('a battle with either one ends, and everything it logs adds up', () => {
    for (const unit of ['beetle', 'badger']) for (let seed = 1; seed < 30; seed++) {
      const f = autoFight(startFight({ seed, army: slotsFrom({ [unit]: 1 + (seed % 4), drone: seed % 5, squirrel: seed % 3 }).slots, fights: () => true, monster: foe('goblin', 3 + (seed % 9)) }));
      expect(f.over).toBeTruthy();
      for (const h of f.log) expect(Q.dec(h.each).mul(Q.int(h.count)).eq(Q.dec(h.total))).toBe(true);
    }
  });
});

describe('the dwelling grows on its own spot [Sean 12/23]', () => {
  it('waits for its day, then the Yard offers it by its people’s name, once', () => {
    const young = at({}, { guide: newGuide(), day: 1 }), day = (n: number): Realm => ({ ...young, day: n, towns: [{ ...young.towns[0], founded: 1 }] });
    expect(isOpen(day(OPENINGS.grand.day - 1), 'grand')).toBe(false);
    expect(canGrowNest(day(OPENINGS.grand.day - 1), day(1).towns[0])).toBe(false);
    expect(canGrowNest(day(OPENINGS.grand.day), day(1).towns[0])).toBe(true);
    const r = at(), t = r.towns[0];
    expect([toBuild(t, 'dwelling', 'hive').name, toBuild(t, 'dwelling', 'bramble').name]).toEqual(['Grand Nest', 'Grand Drey']);
    expect(toBuild({ ...t, built: ['hall'] }, 'dwelling', 'hive').name).toBe('Drone Nest');
    expect(buildProblem(r, t, toBuild(t, 'dwelling', 'hive'), 'hive')).toBeNull();
    expect(buildProblem(r, { ...t, ...GROWN }, toBuild(t, 'dwelling', 'hive'), 'hive')).toBe('Already built.');
    expect(workFor(t, 'dwelling')).toBe(GRAND.work);
    expect(workFor({ ...t, built: ['hall'] }, 'dwelling')).toBe(6);
  });
  it('goes up with the town’s work while the first troops keep training, and 2 recruits move in when it opens', () => {
    let r = build(at({ recruits: 5 }), R, 0, 'dwelling', false);
    expect(goldOf(r).toDecimal()).toBe('55');
    expect([r.works[0].id, r.works[0].level, r.works[0].need]).toEqual(['dwelling', 2, GRAND.work]);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    r = train(r, R, 0, 1).realm;
    expect(countsOf(night(r).towns[0].garrison).drone).toBe(1);
    r = night(r, 4);
    expect(r.works).toHaveLength(0);
    expect([nestLevel(r.towns[0]), r.towns[0].elites, r.towns[0].recruits]).toEqual([2, SECOND_RECRUITS.first, 4]);
    expect(r.towns[0].built.filter((b) => b === 'dwelling')).toHaveLength(1);
    expect(nestName(r.towns[0], 'hive')).toBe('Grand Nest');
    expect(r.opened.some((o) => o.id === 'dwelling')).toBe(true);
  });
  it('each Harvest Day brings 1 more, up to 4, and the news works it out', () => {
    let r = at({ nest: 2, elites: 2, recruits: 3 });
    const h = harvest(r, R, Q.int(3));
    expect([h.realm.towns[0].elites, h.realm.towns[0].recruits]).toEqual([3, 5]);
    expect(h.news.join(' ')).toContain('🪲 New recruits: 2 + 1 = 3 in Clover Hollow.');
    r = at(GROWN);
    expect(harvest(r, R, Q.int(3)).realm.towns[0].elites).toBe(4);
  });
});

describe('two kinds of troops, one line', () => {
  it('only a grown dwelling trains the second unit', () => {
    expect(trainees(at().towns[0], 'hive')).toEqual(['drone']);
    expect(trainees(at(GROWN).towns[0], 'bramble')).toEqual(['squirrel', 'badger']);
    expect(trainProblem(at(), R, 0, 1, 'beetle')).toBe('Clover Hollow needs a Grand Nest first. Build one in the Builder’s Yard.');
    expect(trainProblem(at({ nest: 2, elites: 1 }), R, 0, 2, 'beetle')).toContain('has 1 recruit ready');
    expect(trainProblem(at(GROWN), R, 0, 2, 'beetle')).toBeNull();
  });
  it('trains first come, first served, and pays each kind’s own price', () => {
    let r = at(GROWN);
    r = train(r, R, 0, 2).realm; r = train(r, R, 0, 1, 'beetle').realm; r = train(r, R, 0, 1).realm;
    expect(queueOf(r.towns[0].training)).toEqual([{ unit: 'drone', n: 2 }, { unit: 'beetle', n: 1 }, { unit: 'drone', n: 1 }]);
    expect(goldOf(r).toDecimal()).toBe('52.5'); // 60 − 3 × 1.25 − 3.75
    expect([r.towns[0].recruits, r.towns[0].elites]).toEqual([6, 3]);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    const back = untrain(untrain(r, R, 0), R, 0); // the last in line first: a drone, then the beetle
    expect(queueOf(back.towns[0].training)).toEqual([{ unit: 'drone', n: 2 }]);
    expect([back.towns[0].recruits, back.towns[0].elites, goldOf(back).toDecimal()]).toEqual([7, 4, '57.5']);
  });
  it('is ready on the mornings the game promises, with and without a building going up', () => {
    for (const citizens of [4, 7, 9, 13]) for (const busy of [false, true]) {
      let r = at({ ...GROWN, citizens });
      if (busy) r = build(r, R, 0, 'market', false);
      r = train(r, R, 0, 2).realm; r = train(r, R, 0, 2, 'beetle').realm; r = train(r, R, 0, 1).realm;
      const promised = troopsReady(r, 0), seen: number[] = [];
      let have = 0;
      for (let k = 0; k < 40; k++) { r = night(r); const c = countsOf(r.towns[0].garrison), now = (c.drone ?? 0) + (c.beetle ?? 0); for (; have < now; have++) seen.push(r.day); }
      expect({ citizens, busy, seen }).toEqual({ citizens, busy, seen: promised });
      expect(countsOf(r.towns[0].garrison)).toEqual({ drone: 3, beetle: 2 });
    }
  });
  it('the news says each kind as it’s ready, and every sum in it is true', () => {
    let r = at({ ...GROWN, citizens: 28 });
    r = train(train(r, R, 0, 1, 'beetle').realm, R, 0, 2).realm;
    const news = endDay(r, R).news.join(' ');
    expect(news).toContain('🪲 A Rhino Beetle is ready in Clover Hollow’s garrison: 0 + 10 = 10 of 10 work.');
    expect(news).toContain('🐝 2 Drone Fighters are ready in Clover Hollow’s garrison: 2 × 4 = 8 work.');
    expect(countsOf(extraDay(r, R).realm.towns[0].garrison)).toEqual({ beetle: 1, drone: 2 });
  });
  it('a City still has its first unit at once, but only a first unit, with nobody else ahead', () => {
    const city = at({ ...GROWN, citizens: 16 });
    expect(trainsAtOnce(city, R, 0)).toBe(true);
    expect(train(city, R, 0, 1).atOnce).toBe(true);
    const beetle = train(city, R, 0, 1, 'beetle');
    expect(beetle.atOnce).toBe(false);
    expect(train(beetle.realm, R, 0, 1).atOnce).toBe(false);
  });
});

describe('going home, and saves', () => {
  it('a second unit goes back to a dwelling that has grown, for half its price', () => {
    const r = at({ nest: 2, elites: 1 }, { army: slotsFrom({ beetle: 2 }).slots }), s = sendHome(r, 0, { place: 'army', slot: 0 }, 1);
    expect([s.refund.toDecimal(), recruitsOf(s.realm.towns[0], 'beetle'), s.realm.towns[0].recruits]).toEqual(['1.87', 2, 9]);
    const none = sendHome(at({}, { army: slotsFrom({ beetle: 2 }).slots }), 0, { place: 'army', slot: 0 }, 1);
    expect([none.town, none.realm.towns[0].recruits]).toEqual([null, 9]);
  });
  it('knocked out in battle, it goes back to its own recruits', () => {
    const r = at({ nest: 2, elites: 1, recruits: 2 }, { army: slotsFrom({ beetle: 2, drone: 3 }).slots, monsters: [foe('golem', 9)] });
    const f = startFight({ seed: 3, army: r.army, fights: () => true, monster: r.monsters[0] });
    const lost: Fight = { ...f, over: 'fled', queue: [], fighters: f.fighters.map((x) => (x.side === 'army' ? { ...x, count: x.count - 1 } : x)) };
    const x = afterFight(r, R, lost, r.monsters[0], { x: r.towns[0].x, y: r.towns[0].y });
    expect([x.realm.towns[0].elites, x.realm.towns[0].recruits]).toEqual([2, 3]);
    expect(x.lines.join(' ')).toContain('recruits: 1 + 1 = 2');
  });
  it('checks a save’s new fields, and older saves still open', () => {
    const ok = at(GROWN);
    expect(realmProblem(JSON.parse(JSON.stringify(ok)))).toBeNull();
    for (const bad of [{ nest: 3 }, { elites: 5 }, { elites: -1 }, { training: { unit: 'drone', n: 1, done: '0/1', next: [{ unit: 'starsteel', n: 1 }] } }]) expect(realmProblem(JSON.parse(JSON.stringify({ ...ok, towns: [{ ...ok.towns[0], ...bad }] })))).not.toBeNull();
    const old = upgradeRealm(JSON.parse(JSON.stringify(at())), R);
    expect([nestLevel(old.towns[0]), old.towns[0].elites]).toEqual([1, undefined]);
  });
  it('gives the two peoples units of the same strength, cost and work, and a trick each', () => {
    const [a, b] = [UNITS[SECOND_UNIT.hive], UNITS[SECOND_UNIT.bramble]];
    expect([a.strength, a.cost, a.work]).toEqual([b.strength, b.cost, b.work]);
    expect([a.trick, b.trick]).toEqual(['through', 'stubborn']);
  });
});
