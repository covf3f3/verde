import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { SLOTS, armySize, armyStrength, countsOf, slotsFrom } from '../src/game/army';
import { fightingArmy } from '../src/game/magic';
import { distance, idx } from '../src/game/island';
import { EVENTS, ORDINARY, SPECIAL, eventDef, eventNow, nextDay, prizeOf, rollEvent, settleEvent, shareOf, stakesLine } from '../src/game/events';
import { READINGS, choiceOrder, readingFor } from '../src/game/reading';
import { build, endDay, exploredSet, foodOf, foundTown, goldOf, newRealm, realmProblem, sites, upgradeRealm, type Realm } from '../src/game/realm';
import { mathPace, recordMove } from '../src/game/mathmove';
import { newGuide } from '../src/game/guide';
import { putOn } from '../src/game/gear';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (talents: RulerChoice['talents'] = ['sage', 'sharp-ear', 'keen-eye']): RulerChoice =>
  ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const founded = (): Realm => foundTown(newRealm(ruler(), 1766070000000), ruler(), 'Clover Hollow');
const settle = (r: Realm, id: string, o: Parameters<typeof settleEvent>[3]) => settleEvent({ ...r, event: { id, state: 'waiting' } }, ruler(), id, o);

describe('when events come (M1n) [Sean 12/18]', () => {
  it('starts on day 2 with a good one, then comes at most once in any seven days, never on Harvest Day, and about every eighth day (M4f) [Sean 12/30: "spaced out more to like once per game week maximum"]', () => {
    let r = { ...founded(), wood: 10, food: Q.int(10).toJSON() };
    const days: number[] = [];
    for (let d = 1; d <= 420; d++) {
      r = rollEvent({ ...r, day: d, event: null, harvest: d % 7 ? 'none' : 'waiting' });
      if (r.event) days.push(d);
      if (d === 1) expect(r.event).toBeNull();
      if (d === 2) expect(r.event?.id).toBe('bumper');
    }
    const gaps = days.slice(1).map((d, i) => d - days[i]);
    expect(Math.min(...gaps)).toBe(7);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(11); // ten days, or eleven when the tenth is Harvest Day
    expect(new Set(gaps).size).toBeGreaterThan(3); // nobody can set a clock by them
    expect(days.filter((d) => d % 7 === 0)).toEqual([]);
    const perWeek = days.length / 60;
    expect(perWeek).toBeGreaterThan(0.8);
    expect(perWeek).toBeLessThan(0.95);
    expect(rollEvent({ ...newRealm(ruler(), 1766070000000), day: 2 }).event?.id).toBe('caravan'); // no town yet: a caravan
  });

  it('draws the special events along with the everyday ones, each only once in a realm (M3k) [Sean 12/24], and Old Man Chekhovsky once for each of his stories (M3m) [Sean 12/25]', () => {
    for (const at of [0, 1, 2]) {
      let r = { ...founded(), seed: founded().seed + at * 77, wood: 10, food: Q.int(10).toJSON(), army: slotsFrom({ drone: 5 }).slots }; // the falling star waits for five soldiers (M3v)
      const came: [number, string][] = [], told: string[] = [];
      for (let d = 1; d <= 3000; d++) {
        r = rollEvent({ ...r, day: d, event: null });
        if (r.event) came.push([d, r.event.id]);
        if (r.event?.id !== 'chekhovsky') continue;
        expect(eventNow(r)!.story).toMatch(told.length ? /is back/ : /stomped into town/);
        const story = readingFor(r.seed, r.eventLog!.read)!;
        if (d % 3 === 0 && !told.length) continue; // nobody met him that day, so the same story waits for his next visit
        told.push(story.id);
        r = { ...r, eventLog: { ...r.eventLog!, read: [...told] } }; // what answering him does (city.ts)
      }
      const visits = came.filter(([, id]) => id === 'chekhovsky').length, specials = came.filter(([, id]) => eventDef(id)!.special && id !== 'chekhovsky');
      expect([...told].sort()).toEqual(READINGS.map((x) => x.id).sort()); // four visits, four stories
      expect(visits).toBeGreaterThanOrEqual(READINGS.length);
      expect(readingFor(r.seed, told)).toBeUndefined();
      expect(new Set(specials.map(([, id]) => id)).size).toBe(specials.length); // never twice
      expect(specials).toHaveLength(SPECIAL.length - 1); // and all of them come, in time
      expect(specials.filter(([d]) => d <= 42).length).toBeGreaterThanOrEqual(1); // most of the first weeks' events are new
      came.slice(1).forEach(([, id], i) => expect(id).not.toBe(came[i][1])); // nothing twice in a row
      expect(realmProblem(r)).toBeNull();
    }
  });

  it('keeps an event about soldiers or mana until those have opened', () => {
    const r0 = founded(), r = { ...r0, guide: newGuide(), wood: 10, stone: 4, food: Q.int(10).toJSON() }, early = new Set<string>(), later = new Set<string>(), few = new Set<string>();
    for (let k = 0; k < 600; k++) for (const [day, bag, n] of [[5, early, 5], [13, later, 5], [13, few, 4]] as const) { const e = rollEvent({ ...r, army: slotsFrom({ drone: n }).slots, seed: r.seed + k * 131, day, event: null, eventLog: { last: day - 10, special: 0, seen: [] } }).event; if (e) bag.add(e.id); }
    for (const id of ['dragon-egg', 'goblin-king', 'meteor', 'mana-storm']) { expect(early.has(id), id).toBe(false); expect(later.has(id), id).toBe(true); }
    expect([few.has('dragon-egg'), few.has('meteor')]).toEqual([true, false]);
    expect(early.has('labyrinth')).toBe(true);
  });

  it('lets the test name an event, or none', () => {
    const r = founded();
    expect(rollEvent({ ...r, day: 5 }, 'storm').event).toEqual({ id: 'storm', state: 'waiting' });
    expect(rollEvent({ ...r, day: 2 }, 'none').event).toBeNull();
  });
});

describe('what events do', () => {
  it('a bad event: right avoids it all and wins something (M4f), a second try loses a quarter, two misses or putting it off lose it all, never more than there is', () => {
    const r = { ...founded(), wood: 10 };
    expect(settle(r, 'storm', 'first').realm.wood).toBe(16);
    expect(settle(r, 'storm', 'helped').realm.wood).toBe(16);
    expect(settle(r, 'storm', 'first').line).toBe('The ropes held, and every log stayed dry. The wind even shook 6 wood out of the forest. 🪵 10 + 6 = 16 wood.');
    expect(settle(r, 'storm', 'second').realm.wood).toBe(9);
    expect(settle(r, 'storm', 'missed').realm.wood).toBe(6);
    expect(settle(r, 'storm', 'missed').line).toBe('The storm soaked 4 wood. 🪵 10 − 4 = 6 wood.');
    expect(stakesLine(eventDef('storm')!, r)).toBe('Get it right: nothing is lost, and you get 6 wood. Miss twice, and you lose 4 wood.');
    expect(settle(r, 'storm', 'unfaced').realm.wood).toBe(6);
    expect(settle({ ...r, wood: 3 }, 'storm', 'missed').realm.wood).toBe(0);
    const typhoon = settle({ ...r, food: Q.int(9).toJSON(), stone: 3 }, 'typhoon', 'second');
    expect([typhoon.realm.wood, foodOf(typhoon.realm).toDecimal(), typhoon.realm.stone]).toEqual([9, '8', 3]); // a quarter of 5 wood, 4 food and 2 stone: 1, 1 and 0
    expect(goldOf(settle(r, 'mana-storm', 'first').realm).sub(goldOf(r)).toDecimal(2)).toBe('3.00'); // tamed: its magic caught
    expect(goldOf(settle(r, 'trickster', 'missed').realm).toDecimal(2)).toBe('4.50');
  });

  it('a good event: right wins it all, a second try three quarters, two misses a quarter; put off, it passes by', () => {
    const r = founded(), food = (x: Realm) => foodOf(x).sub(foodOf(r)).toDecimal();
    expect([food(settle(r, 'bumper', 'first').realm), food(settle(r, 'bumper', 'second').realm), food(settle(r, 'bumper', 'missed').realm), food(settle(r, 'bumper', 'unfaced').realm)]).toEqual(['10', '7.5', '2.5', '0']);
    const c = settle(r, 'caravan', 'second').realm;
    expect([c.wood - r.wood, c.stone - r.stone]).toEqual([6, 3]); // 3/4 of 8 wood and 5 stone, kept whole
    expect(settle(r, 'caravan', 'missed').line).toMatch(/^The caravan left you 2 wood and 1 stone and moved on\./);
    expect(settle(r, 'bumper', 'missed').line).toBe('Some crops spoiled before they came in. You got 2.5 food. 1/4 × 10 = 2.5 food. 🍞 5 + 2.5 = 7.5 food.');
    expect(settle(r, 'traveler', 'first').realm.towns[0].citizens).toBe(r.towns[0].citizens + 2); // and the snail (M4f)
    expect(settle(r, 'traveler', 'missed').realm.towns[0].citizens).toBe(r.towns[0].citizens);
  });

  it('a gamble: right, even on a second try, wins the prize; two misses lose it', () => {
    const r: Realm = { ...founded(), army: slotsFrom({ drone: 2 }).slots };
    const egg = settle(r, 'dragon-egg', 'second').realm;
    expect(countsOf(egg.army).dragonling).toBe(1);
    expect(armySize(countsOf(egg.army))).toBe(3);
    expect(countsOf(settle(r, 'dragon-egg', 'missed').realm.army).dragonling).toBeUndefined();
    // A full army: the Dragonling waits in the nearest garrison [Sean 12/19: stacks in 7 slots].
    const full: Realm = { ...r, army: Array.from({ length: SLOTS }, (_, k) => ({ unit: k % 2 ? 'wolf' as const : 'fairy' as const, count: 1 })) };
    const waits = settle(full, 'dragon-egg', 'first').realm;
    expect([countsOf(waits.towns[0].garrison).dragonling, waits.news.at(-1)]).toEqual([1, '🐉 Your army had no room, so the Dragonling waits in Clover Hollow’s garrison.']);
    const blade = settle(r, 'meteor', 'first').realm;
    expect([blade.gear!.bag, blade.gear!.fresh]).toEqual([['starsteel-blade'], ['starsteel-blade']]); // in the ruler's bag, and shown next (M3o)
    const held = putOn(blade, 'starsteel-blade');
    expect(armySize(fightingArmy(held))).toBe(2); // not a soldier, and it doesn't eat
    expect(armyStrength(fightingArmy(held)).toDecimal(1)).toBe('8.0'); // 2 × 1.5 + 5.0
    const tomb = settle({ ...r, hero: { x: r.towns[0].x + 4, y: r.towns[0].y } }, 'tomb', 'missed').realm;
    expect([tomb.hero, tomb.movesLeft]).toEqual([{ x: r.towns[0].x, y: r.towns[0].y }, 0]);
    expect(settle(r, 'labyrinth', 'missed').realm.movesLeft).toBe(0);
    expect(goldOf(settle(r, 'dragon-favor', 'second').realm).sub(goldOf(r)).toDecimal()).toBe('6');
  });

  it('a prize is for each town, worked out, and what a bad event takes is not (M4f) [Sean 12/30: "reward tweaked to match the reduction in frequency"]', () => {
    const r0 = founded(), r: Realm = { ...r0, wood: 10, towns: [0, 1, 2].map((k) => ({ ...r0.towns[0], x: r0.towns[0].x + 9 * k, name: `Town ${k}` })) };
    expect(prizeOf(eventDef('caravan')!, r)).toEqual({ wood: 24, stone: 15 });
    expect(stakesLine(eventDef('caravan')!, r)).toBe('Get it right for the whole prize: 8 wood and 5 stone for each of your 3 towns.');
    expect(settle(r, 'caravan', 'first').line).toContain('The caravan left you 24 wood and 15 stone. 3 × 8 = 24 wood; 3 × 5 = 15 stone. 🪵 10 + 24 = 34 wood');
    expect(settle(r, 'bumper', 'second').line).toContain('3 × 10 = 30 food; 3/4 × 30 = 22.5 food.');
    expect(settle(r, 'storm', 'missed').realm.wood).toBe(6);
    for (const e of EVENTS) for (const o of ['first', 'second', 'missed'] as const) { const line = settle(r, e.id, o).line; expect(checkSums(line), line).toEqual([]); expect(line).not.toMatch(/[{}]|undefined/); }
  });

  it('Madam Bo finishes every building going up, and never leaves anyone empty-handed', () => {
    const r = build(founded(), ruler(), 0, 'farm', false);
    const won = settle(r, 'madam-bo', 'first').realm;
    expect(endDay(won, ruler()).realm.towns[0].built).toContain('farm');
    expect(goldOf(won).sub(goldOf(r)).toDecimal()).toBe('3');
    const missed = settle(r, 'madam-bo', 'missed').realm;
    expect(goldOf(missed).sub(goldOf(r)).toDecimal()).toBe('3');
    expect(endDay(missed, ruler()).realm.towns[0].built).not.toContain('farm');
  });

  it('the sniffles slow tonight’s work; a time bubble adds a day of it', () => {
    const r = build(founded(), ruler(), 0, 'farm', false); // 7 work, 4 a day
    const done = (x: Realm) => Q.fromJSON(endDay(x, ruler()).realm.works[0].done).toDecimal();
    expect([done(settle(r, 'sniffles', 'first').realm), done(settle(r, 'sniffles', 'second').realm), done(settle(r, 'sniffles', 'missed').realm)]).toEqual(['4', '3', '2']);
    expect(endDay(endDay(settle(r, 'sniffles', 'missed').realm, ruler()).realm, ruler()).realm.works[0].done).toBe('6/1'); // only one night
    expect(Q.fromJSON(settle(r, 'time-bubble', 'first').realm.works[0].done).toDecimal()).toBe('4');
    expect(goldOf(settle(founded(), 'time-bubble', 'first').realm).sub(goldOf(founded())).toDecimal()).toBe('2'); // nothing building
  });

  it('the Goblin King’s camp is smaller when found early; maps come out of the fog', () => {
    const r = founded(), t = r.towns[0];
    for (const [o, n] of [['first', 6], ['second', 8], ['missed', 10]] as const) {
      const x = settle(r, 'goblin-king', o).realm, camp = x.monsters.at(-1)!;
      expect([camp.unit, camp.count, camp.kind]).toEqual(['goblin', n, 'lair']);
      expect(distance(camp, t)).toBeGreaterThanOrEqual(6);
      expect(distance(camp, t)).toBeLessThanOrEqual(10);
      expect(exploredSet(x).has(idx(camp))).toBe(true);
      expect(realmProblem(x)).toBeNull();
    }
    expect(exploredSet(settle(r, 'arcane', 'first').realm).size).toBeGreaterThan(exploredSet(r).size + 40);
    const cat = settle(r, 'talking-cat', 'first').realm;
    expect(sites(cat).filter((s) => exploredSet(cat).has(idx(s))).length).toBe(sites(r).filter((s) => exploredSet(r).has(idx(s))).length + 2);
  });

  it('a bad event put off strikes at End Day; a good one passes by', () => {
    const r = { ...founded(), wood: 10, event: { id: 'storm', state: 'later' as const } };
    const n = nextDay(r, ruler(), 'none');
    expect(n.realm.wood).toBe(6);
    expect(n.news[0]).toBe('The storm hit while you were busy. It soaked 4 wood. 🪵 10 − 4 = 6 wood.');
    expect(n.realm.event).toBeNull();
    const g = nextDay({ ...founded(), event: { id: 'bumper', state: 'later' } }, ruler(), 'none');
    expect(foodOf(g.realm).toDecimal()).toBe(foodOf(endDay(founded(), ruler()).realm).toDecimal());
    expect(g.news[0]).toBe('The extra crops spoiled in the fields.');
  });

  it('keeps every share exact: gold to the copper, food exact, wood and stone whole', () => {
    expect(shareOf({ gold: '1.5', food: '3', wood: 5, stone: 2 }, Q.of(1, 4))).toEqual({ gold: '0.37', food: '0.75', wood: 1 });
    expect(shareOf({ gold: '0.5' }, Q.of(3, 4))).toEqual({ gold: '0.37' });
  });

  it('every event is complete, says what’s at stake, and uses no filler praise', () => {
    expect(ORDINARY.length).toBeGreaterThanOrEqual(8);
    expect(SPECIAL.length).toBe(17);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    for (const e of EVENTS) {
      for (const t of [e.story, e.need, e.best, e.missed, stakesLine(e, founded())]) {
        expect(t.length).toBeGreaterThan(10);
        expect(t).not.toMatch(/Excellent|Perfect|Amazing|Great job|Awesome/);
      }
      expect(['hank', 'rusty', 'cornelius', 'bb']).toContain(e.who);
      expect(e.prize || e.harm || e.win || e.trouble).toBeTruthy();
    }
  });
});

describe('Old Man Chekhovsky’s reading questions (KY RL.5.1)', () => {
  it('quotes every choice from the story word for word, with one right answer and an explanation for each wrong one', () => {
    for (const it of READINGS) {
      expect(it.choices.filter((c) => c.correct)).toHaveLength(1);
      for (const c of it.choices) {
        expect(it.story).toContain(c.text);
        if (!c.correct) { expect(c.explain.length).toBeGreaterThan(20); expect(c.explain).not.toContain(it.choices.find((x) => x.correct)!.text); }
      }
      expect(it.why).toMatch(/^Yes: /);
    }
  });

  it('mixes the choices the same way every time, and counts apart from the math', () => {
    const it = readingFor(42)!;
    const o = choiceOrder(it, 42, 12);
    expect([...o].sort()).toEqual([0, 1, 2, 3]);
    expect(choiceOrder(it, 42, 12)).toEqual(o);
    const r = founded();
    const x = settle({ ...r, reading: [0, 0, 0, 0] }, 'chekhovsky', 'first');
    expect(goldOf(x.realm).sub(goldOf(r)).toDecimal()).toBe('3');
    expect(x.realm.tally).toEqual(r.tally);
  });
});

describe('the practice dose (a data gate for events, 12/18)', () => {
  it('counts math moves on each game day, and averages them', () => {
    let r = founded();
    for (let i = 0; i < 3; i++) r = recordMove(r, 'cmp', 'first').realm;
    r = endDay(r, ruler()).realm;
    r = recordMove(r, 'pv', 'second').realm;
    r = endDay(r, ruler()).realm;
    expect(r.dayMoves).toEqual([3, 1]);
    expect(mathPace(r).all.toDecimal(1)).toBe('2.0');
    expect(realmProblem(r)).toBeNull();
    const more = recordMove(r, 'pv', 'first').realm; // 5 moves by the end of day 3
    expect(mathPace({ ...more, day: 4 }).all.toDecimal(1)).toBe('1.7'); // 5 ÷ 3, to the nearest tenth (no exact decimal)
    expect(mathPace({ ...more, day: 4 }).week.toDecimal(1)).toBe('1.7');
    expect(mathPace({ ...more, day: 11 }).week.toDecimal(1)).toBe('0.0'); // a week with no math at all
  });

  it('stays true in a game that runs past day 400', () => {
    let r = founded();
    for (let day = 1; day <= 480; day++) { r = { ...r, day }; if (day % 2) r = recordMove(r, 'cmp', 'first').realm; }
    expect(mathPace(r).days).toBe(7);
    expect(mathPace(r).week.toDecimal(1)).toBe('0.6'); // 4 moves on days 473 to 479
    expect(mathPace(r).all.toDecimal(1)).toBe('0.5');
    expect(r.dayMoves!.length).toBeLessThanOrEqual(28);
    expect(realmProblem(r)).toBeNull();
  });

  it('starts the count again in a long game whose old count piled up on day 400', () => {
    let r = { ...founded(), day: 480, dayMoves: Array.from({ length: 400 }, (_, i) => (i === 399 ? 40 : i % 2)) } as Realm;
    expect(realmProblem(r)).toBeNull();
    r = upgradeRealm(r);
    expect(mathPace(r).days).toBe(0);
    r = recordMove(r, 'cmp', 'first').realm;
    expect(mathPace({ ...r, day: 481 })).toMatchObject({ days: 1 });
    expect(mathPace({ ...r, day: 481 }).week.toDecimal(1)).toBe('1.0');
    expect(realmProblem(r)).toBeNull();
  });

  it('upgrades an older save: no report, events start tomorrow, and the fields check out', () => {
    const { event: _e, eventLog: _l, dayMoves: _d, reading: _r, ...old } = { ...founded(), report: 'waiting' as const, day: 9 };
    const up = upgradeRealm(old as Realm);
    expect([up.report, up.event, up.dayMoves, up.reading]).toEqual(['done', null, [], [0, 0, 0, 0]]);
    expect(up.eventLog!.special).toBeGreaterThanOrEqual(14);
    expect(realmProblem(up)).toBeNull();
    expect(realmProblem({ ...up, event: { id: 'Dragon!', state: 'waiting' } })).toBe('event');
  });
});
