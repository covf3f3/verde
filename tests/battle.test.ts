import { describe, expect, it } from 'vitest';
import type { RulerChoice } from '../src/game/data';
import { Q } from '../src/math/rational';
import { compareWith, generate } from '../src/math/generators';
import { awayFrom, COLS, distance } from '../src/game/island';
import { LAIRS, UNITS, WANDERERS, armyLines, armySize, armyStrength, comeClose, countsOf, emptySlots, slotsFrom, growWanderers, monsterAt, monsterStrength, moveWanderers, placeMonsters, tierAt, treasureOf, treasureWords, type Monster } from '../src/game/army';
import { applyResult, callOf, firstHit, goingIn, join, joinOffer, receipt, resultOf, rulerSkill, scout, skillWords } from '../src/game/battle';
import { endDay, foodDay, foodOf, foundTown, goldOf, harvest, islandOf, monsterMoves, newRealm, realmProblem, sites, trainProblem, upgradeRealm, walkerMoves, type Realm } from '../src/game/realm';
import { trained } from './helpers';

const ruler = (talents: RulerChoice['talents'] = ['green-thumb', 'sage', 'wayfinder'], people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents });
const founded = (r = ruler()): Realm => foundTown(newRealm(r, 1766070000000), r, 'Clover Hollow');
const troops = (a: Record<string, number>) => slotsFrom(a).slots;

describe('armies, recruits and food (M1k)', () => {
  it('trains recruits for exact gold; each unit eats 1 food a day', () => {
    let r = founded();
    const before = foodDay(r).eats;
    r = trained(r, ruler(), 0, 2);
    expect(goldOf(r).toDecimal(2)).toBe('3.50'); // 6 - 2 x 1.25
    expect(r.towns[0].garrison[0]).toEqual({ unit: 'drone', count: 2 }); // into the garrison [Sean 12/19]
    expect(r.army).toEqual(emptySlots());
    expect(armyStrength(countsOf(r.towns[0].garrison)).toDecimal(1)).toBe('3.0');
    expect(foodDay(r).eats.sub(before).toDecimal()).toBe('2'); // the garrison eats too
    expect(trainProblem(r, ruler(), 0, 2)).toMatch(/Drone Nest in Clover Hollow has 1 recruit ready/);
    expect(trainProblem({ ...r, gold: Q.dec('1').toJSON() }, ruler(), 0, 1)).toMatch(/Not enough gold/);
    expect(trained(founded(ruler(undefined, 'bramble')), ruler(undefined, 'bramble'), 0, 1).towns[0].garrison[0]).toEqual({ unit: 'squirrel', count: 1 });
    expect(realmProblem(r)).toBeNull();
  });

  it('works out an army’s strength exactly, with a receipt line per kind of unit', () => {
    const a = { drone: 5, wolf: 3 } as const;
    expect(armyStrength(a).toDecimal()).toBe('11.1'); // 7.5 + 3.6
    expect(armyLines(a)).toEqual(['🐝 5 Drone Fighters × 1.5 = 7.5', '🐺 3 Thistle Wolves × 1.2 = 3.6']);
    expect(armyLines({ drone: 6 })).toEqual(['🐝 6 Drone Fighters × 1.5 = 9.0']);
    expect(armySize(a)).toBe(8);
  });

  it('grows recruits and wanderers on Harvest Day', () => {
    const r = trained(founded(), ruler(), 0, 0);
    const h = harvest(r, ruler(), Q.int(3)).realm;
    expect(h.towns[0].recruits).toBe(5);
    const w = r.monsters.filter((m) => m.kind === 'wanderer');
    expect(h.monsters.filter((m) => m.kind === 'wanderer').map((m) => m.count)).toEqual(w.map((m) => m.count + 1));
  });
});

describe('wanderers and lairs on the map', () => {
  it('places one of each lair and band near the start, more over the whole land, stronger and richer farther away', () => {
    for (const seed of [1028, 7, 99, 123456, 2024]) {
      const r = newRealm(ruler(), seed), isl = islandOf(r), ms = r.monsters, away = awayFrom(isl, isl.start); // by road (M5d)
      const land = isl.tiles.filter((t) => t !== 'water').length;
      expect(ms.filter((m) => m.kind === 'lair').length).toBeGreaterThan(land / 300 - 3);
      expect(ms.filter((m) => m.kind === 'wanderer').length).toBeGreaterThan(land / 600 - 3);
      expect(ms.slice(0, 5).map((m) => m.unit)).toEqual(['golem', 'newt', 'mushroom', 'wolf', 'fairy']);
      for (const m of ms.slice(0, 5)) {
        expect(away(m)).toBeGreaterThanOrEqual(m.unit === 'fairy' ? 3 : 4); // the first fight is in view from the start (M5h)
        expect(away(m)).toBeLessThanOrEqual(m.unit === 'fairy' ? 4 : 12);
        expect(m.tier).toBeUndefined();
      }
      for (const m of ms) {
        expect(away(m)).toBeGreaterThanOrEqual(3);
        expect(sites(r).every((s) => distance(s, m) >= 2)).toBe(true);
        expect(m.tier ?? 1).toBe(tierAt(away(m)));
        const l = LAIRS.find((x) => x.unit === m.unit), base = m.kind === 'lair' ? (m.id <= 3 ? l!.near ?? l!.count : l!.count) : WANDERERS.find((x) => x.unit === m.unit)!.count; // the three closest lairs are for the first three soldiers (M5h)
        expect(m.count).toBe(base * (m.tier ?? 1));
      }
      expect(new Set(ms.map((m) => m.tier ?? 1)).size).toBeGreaterThan(2);
      expect(comeClose(isl, sites(r), placeMonsters(isl, sites(r)))).toEqual(ms);
    }
    const far: Monster = { id: 9, kind: 'lair', unit: 'golem', count: 9, x: 1, y: 1, tier: 3 };
    expect(treasureOf(far)).toEqual({ gold: '10.5', wood: undefined, stone: 9, food: undefined }); // 3 × (3.5 gold and 3 stone)
    expect(treasureWords(treasureOf(far))).toBe('10.5 gold and 9 stone');
    expect(growWanderers([{ id: 1, kind: 'wanderer', unit: 'wolf', count: 9, x: 1, y: 1 }, { id: 2, kind: 'wanderer', unit: 'wolf', count: 9, x: 1, y: 1, tier: 2 }]).map((m) => m.count)).toEqual([9, 10]);
  });

  it('lets wanderers roam each night, but never onto a town, the ruler, a spot or another stack', () => {
    let r = founded();
    const start = r.monsters.filter((m) => m.kind === 'wanderer').map((m) => [m.x, m.y]);
    for (let d = 0; d < 6; d++) {
      r = endDay(r, ruler()).realm;
      for (const m of r.monsters) {
        expect(r.towns.some((t) => t.x === m.x && t.y === m.y)).toBe(false);
        expect(sites(r).some((s) => s.x === m.x && s.y === m.y)).toBe(false);
        expect(r.monsters.filter((o) => o.x === m.x && o.y === m.y)).toHaveLength(1);
      }
    }
    expect(r.monsters.filter((m) => m.kind === 'wanderer').map((m) => [m.x, m.y])).not.toEqual(start);
    expect(r.monsters.filter((m) => m.kind === 'lair').map((m) => [m.x, m.y])).toEqual(founded().monsters.filter((m) => m.kind === 'lair').map((m) => [m.x, m.y]));
  });

  it('blocks the way, but the ruler can walk up and face a stack', () => {
    const r0 = founded(), t = r0.towns[0];
    const near = walkerMoves(r0);
    const spot = [...near.entries()].find(([, c]) => c === 1)!;
    const m: Monster = { id: 99, kind: 'wanderer', unit: 'wolf', count: 3, x: spot[0] % COLS, y: Math.floor(spot[0] / COLS) };
    const r = { ...r0, monsters: [m] };
    expect(walkerMoves(r).has(spot[0])).toBe(false);
    const f = monsterMoves(r).get(spot[0])!;
    expect(f.cost).toBeGreaterThanOrEqual(1);
    expect(distance(f.via, m)).toBe(1);
    expect(monsterAt(r.monsters, m)).toBe(m);
    expect(distance(t, f.via)).toBeLessThanOrEqual(3);
  });
});

describe('Rusty’s scouting call', () => {
  const withArmy = (n: number): Realm => ({ ...founded(), army: troops({ drone: n }) });
  const wolves = (count: number): Monster => ({ id: 7, kind: 'wanderer', unit: 'wolf', count, x: 3, y: 3 });

  it('writes the monsters’ strength in the form of each comparing rung, near their real strength', () => {
    const places = (s: string) => (s.split('.')[1] ?? '').length;
    for (let day = 1; day <= 60; day++) {
      const r = { ...withArmy(5), day }; // 7.5
      for (const rung of [1, 2, 3, 4, 5]) {
        const sc = scout(r, wolves(6), rung); // 7.2
        expect(sc.armyText).toBe('7.5');
        expect(sc.problem.skill).toBe('cmp');
        expect(sc.problem.ask).toBe(`Which is greater: ${sc.problem.spec.args[0]} or ${sc.problem.spec.args[1]}?`);
        expect([sc.problem.spec.args[0], sc.problem.spec.args[1]].sort()).toEqual([sc.armyText, sc.foeText].sort());
        expect(Q.dec(sc.foeText).eq(sc.foe)).toBe(true);
        const off = sc.foe.gt(Q.dec('7.2')) ? sc.foe.sub(Q.dec('7.2')) : Q.dec('7.2').sub(sc.foe);
        expect(off.gt(Q.dec('0.5'))).toBe(false); // within half a point of the wolves' real 7.2 (or the army's 7.5, when written equal)
        if (rung <= 2) { expect(sc.form).toBe(1); expect(places(sc.foeText)).toBe(1); }
        if (rung === 3) expect(places(sc.foeText)).toBe(2);
        if (rung === 4) expect(places(sc.foeText)).toBe(2); // the length trap, or 7.50
        if (rung === 5) expect(places(sc.foeText)).toBe(3);
        // the problem's right answer is the greater strength (or "They are equal")
        const right = sc.problem.choices.find((c) => c.correct)!.label;
        const c = sc.army.cmp(sc.foe);
        expect(right).toBe(c > 0 ? sc.armyText : c < 0 ? sc.foeText : 'They are equal');
      }
    }
  });

  it('makes equal values written differently on the equal-value rungs, sometimes', () => {
    const r = withArmy(5);
    const eq = Array.from({ length: 60 }, (_, d) => scout({ ...r, day: d + 1 }, wolves(6), 4)).filter((sc) => sc.foe.eq(sc.army));
    expect(eq.length).toBeGreaterThan(5);
    expect(eq.every((sc) => sc.foeText === '7.50')).toBe(true);
  });

  it('turns the answer into the call: right answers make the right call; after two misses, the last answer is the call', () => {
    const strong = scout(withArmy(5), wolves(3), 1), weak = scout(withArmy(1), wolves(6), 1);
    expect(callOf(strong, 'first', undefined)).toBe('fight');
    expect(callOf(weak, 'second', undefined)).toBe('back');
    expect(callOf(weak, 'missed', weak.armyText)).toBe('fight');
    expect(resultOf(weak, 'fight')).toBe('lose');
    expect(callOf(strong, 'missed', strong.foeText)).toBe('back');
    expect(resultOf(strong, 'fight')).toBe('win');
  });

  it('wins treasure and clears the stack; a loss sends the army home, unhurt', () => {
    const r0 = withArmy(5), m: Monster = { id: 1, kind: 'lair', unit: 'golem', count: 2, x: 5, y: 5 };
    const r = { ...r0, monsters: [m], hero: { x: 5, y: 4 } };
    const sc = scout(r, m, 1);
    const won = applyResult(r, ruler(), sc, 'win', { x: 5, y: 4 });
    expect(won.monsters[0].done).toBe(true);
    expect(goldOf(won).sub(goldOf(r)).toDecimal(2)).toBe('3.50');
    expect(won.stone - r.stone).toBe(3);
    expect(receipt(r, ruler(), sc, 'win').at(-1)).toMatch(/so your army wins! The Rock Golems of the Golem Quarry crumble into pebbles\. You find 3\.5 gold and 3 stone\./);
    const lost = applyResult(r, ruler(), sc, 'lose', { x: 5, y: 4 });
    expect(lost.hero).toEqual({ x: r.towns[0].x, y: r.towns[0].y });
    expect([lost.movesLeft, armySize(countsOf(lost.army))]).toEqual([0, 5]);
    expect(receipt(r, ruler(), sc, 'lose').at(-1)).toMatch(/Your Drone Fighters buzz home, a little dizzy\. Nobody is hurt\./);
    expect(applyResult(r, ruler(), sc, 'back', { x: 5, y: 4 }).monsters).toEqual([m]);
    expect(realmProblem(won)).toBeNull();
  });

  it('sometimes has wanderers offer to join a much stronger army; then they eat too', () => {
    const r = withArmy(8), m = wolves(3); // 12 against 3.6
    const offers = Array.from({ length: 200 }, (_, d) => joinOffer({ ...r, day: d + 1 }, ruler(), m)).filter(Boolean).length;
    const friendly = Array.from({ length: 200 }, (_, d) => joinOffer({ ...r, day: d + 1 }, ruler(['beast-friend', 'sage', 'beloved']), m)).filter(Boolean).length;
    expect(offers).toBeGreaterThan(20);
    expect(friendly).toBeGreaterThan(offers);
    expect(joinOffer(withArmy(2), ruler(), m)).toBe(false); // 3 against 3.6: not much stronger
    expect(joinOffer(r, ruler(), { ...m, kind: 'lair', unit: 'golem' })).toBe(false);
    const joined = join({ ...r, monsters: [m] }, m);
    expect(joined.army.slice(0, 2)).toEqual([{ unit: 'drone', count: 8 }, { unit: 'wolf', count: 3 }]); // a slot of their own
    expect(joined.monsters).toEqual([]);
    expect(foodDay(joined).eats.sub(foodDay(r).eats).toDecimal()).toBe('3');
  });
});

describe('comparing problems built from the game’s own numbers', () => {
  it('match the generator’s problems for the same pair, and check the pair', () => {
    const p = compareWith('7.5', '7.48', 'greater', 3, 42);
    expect(p.choices.map((c) => c.label)).toEqual(['7.5', '7.48', 'They are equal']);
    expect(p.choices.find((c) => c.correct)!.label).toBe('7.5');
    expect(p.choices.find((c) => c.label === '7.48')!.misconception).toBe('longer-is-larger');
    expect(compareWith('7.5', '7.50', 'greater', 4, 1).choices.find((c) => c.correct)!.label).toBe('They are equal');
    expect(() => compareWith('7.5', '7.5', 'greater', 1, 1)).toThrow();
    expect(() => compareWith('-1', '2', 'greater', 1, 1)).toThrow();
    const g = generate('cmp', 3, 9);
    const again = compareWith(g.spec.args[0], g.spec.args[1], g.spec.args[2] as 'greater' | 'less', 3, 9);
    expect(again.why).toBe(g.why);
  });
});

describe('older saves', () => {
  it('get the map’s monsters (kept away from the ruler and towns), an empty army and town recruits', () => {
    const r = founded();
    const { monsters: _m, army: _a, ...old } = r;
    const oldTowns = old.towns.map(({ recruits: _r, training: _n, ...t }) => t);
    const up = upgradeRealm({ ...old, towns: oldTowns } as unknown as Realm);
    expect(up.army).toEqual(emptySlots());
    expect(up.towns[0].garrison).toEqual(emptySlots());
    expect(up.towns[0].recruits).toBe(3);
    expect(up.monsters.length).toBeGreaterThan(0);
    expect(up.monsters.every((m) => distance(m, r.towns[0]) >= 2)).toBe(true);
    expect(realmProblem(up)).toBeNull();
    expect(realmProblem({ ...up, monsters: [{ id: 1, kind: 'dragon', unit: 'wolf', count: 1, x: 1, y: 1 }] })).toBe('monsters');
    expect(realmProblem({ ...up, army: { dragon: 1 } })).toBe('army');
    expect(foodOf(up).toDecimal()).toBe(foodOf(r).toDecimal());
    void UNITS; void monsterStrength; void moveWanderers;
  });
});

describe('Drillmaster: the ruler’s attack and defense [Sean 12/22: like a Heroes of Might & Magic hero’s]', () => {
  const drill = { talents: ['drillmaster', 'sage', 'beloved'] as RulerChoice['talents'] }, none = { talents: ['wayfinder', 'sage', 'beloved'] as RulerChoice['talents'] };
  it('gives a point of each, a tenth a point, and says so in tenths (percents are 7th grade: KY.7.RP.3)', () => {
    expect(rulerSkill(drill)).toEqual({ attack: 1, defense: 1 });
    expect(skillWords(drill)).toBe('Drillmaster: in battle, your army’s hits are × 1.1 and the monsters’ are × 0.9.');
    expect([rulerSkill(none), skillWords(none)]).toEqual([null, null]);
  });
  it('says how big the planned first hit really is', () => {
    expect(firstHit(none)).toEqual({ times: '× 1.5', sum: '' });
    expect(firstHit(drill)).toEqual({ times: '× 1.6', sum: '1 + 0.5 for the plan + 0.1 for the drill = 1.6' });
  });
});

describe('after a fight, the two strengths going in [Sean 12/22: the comparisons should matter]', () => {
  const sc = (a: string, f: string) => ({ army: Q.dec(a), foe: Q.dec(f), armyText: a, foeText: f });
  it('says both strengths, the lead worked out, and whether the greater one won', () => {
    expect(goingIn(sc('10.5', '5.47'), 'won')).toBe('🧭 Strength going in: yours 10.5, theirs 5.47. Your lead: 10.5 − 5.47 = 5.03. The greater strength won.');
    expect(goingIn(sc('9.0', '10.2'), 'lost')).toBe('🧭 Strength going in: yours 9.0, theirs 10.2. Their lead: 10.2 − 9.0 = 1.2. The greater strength won.');
    expect(goingIn(sc('9.0', '10'), 'won', 'about ')).toBe('🧭 Strength going in: yours 9.0, theirs about 10. Their lead: about 1.0: 10 − 9.0 = 1.0. You won against the odds.');
    expect(goingIn(sc('9.0', '8.6'), 'lost')).toContain('Your lead: 9.0 − 8.6 = 0.4. The greater strength wins most fights, but not every one. A bigger lead is safer.');
    expect(goingIn(sc('7.5', '7.50'), 'won')).toBe('🧭 Strength going in: yours 7.5, theirs 7.50. An even fight.');
    expect(goingIn(sc('9.0', '10.2'), 'fled')).toMatch(/Their lead: 10\.2 − 9\.0 = 1\.2\.$/);
  });
});
