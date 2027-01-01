/** The third and fourth units, and the monsters from farther out (M3r) [Sean 12/27]. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { RECRUITS, TRAINS, UNITS, WILDS, countsOf, growWanderers, levelOf, monsterStrength, quirkOf, slotsFrom, treasureOf, type Monster, type UnitId } from '../src/game/army';
import { active, aiMove, attack, autoFight, canRoot, changeWords, fighter, hitWords, othersHit, runTo, sendRoots, startFight, strikeFrom, strikeSpot, timesSum, type Fight, type Gate } from '../src/game/fight';
import { slowCall } from '../src/game/battle';
import { battleStory, hitMath } from '../src/game/hitmath';
import { gear } from '../src/game/gear';
import { guarded, guardedBy, layKeepers } from '../src/game/keepers';
import { awayFrom, distance, idx } from '../src/game/island';
import { LESSONS, newGuide } from '../src/game/guide';
import { endDay, exploredSet, foundTown, goldOf, harvest, homeName, islandOf, nearestDwelling, newRealm, realmProblem, recruitsOf, sites, townWork, train, trainProblem, trainees, upgradeRealm, type Realm, type Town } from '../src/game/realm';
import { layWilds, wildsDue, withWilds } from '../src/game/wilds';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['sage', 'sharp-ear', 'keen-eye'] });
const R = ruler();
const at = (t: Partial<Town> = {}, more: Partial<Realm> = {}, r0 = R): Realm => {
  const r = foundTown(newRealm(r0, 1766070000000), r0, 'Clover Hollow'), town: Town = { ...r.towns[0], built: ['hall', 'farm', 'dwelling'], recruits: 9, citizens: 12, ...t };
  return { ...r, gold: Q.int(90).toJSON(), food: Q.int(900).toJSON(), wood: 50, stone: 50, towns: [{ ...town, dawn: townWork(town).toJSON() }], ...more };
};
const night = (r: Realm, who = R): Realm => ({ ...endDay(r, who).realm, harvest: 'done' });
const foe = (unit: UnitId, count: number): Monster => ({ id: 9, kind: 'lair', unit, count, x: 5, y: 5 });
const start = (army: Record<string, number>, m: Monster, gate?: Gate): Fight => ({ ...startFight({ seed: 5, army: slotsFrom(army).slots, fights: () => true, monster: m, ...(gate ? { gate } : {}) }), luck: { good: 0, bad: 0 } });
const place = (f: Fight, spots: Record<number, [number, number]>, turn: number): Fight => ({ ...f, fighters: f.fighters.map((x) => (spots[x.id] ? { ...x, x: spots[x.id][0], y: spots[x.id][1] } : x)), queue: [turn, ...f.queue.filter((x) => x !== turn)] });

describe('each one’s way of fighting [Sean 12/27]', () => {
  it('the Conjurer’s magic is never halved: not up close, and not over a wall', () => {
    const close = attack(place(start({ conjurer: 2 }, foe('golem', 1)), { 1: [4, 3], 2: [5, 3] }, 1), 2);
    expect([close.log[0].kind, close.log[0].half, close.log[0].dmg]).toEqual(['melee', false, '15.0']); // 2 × 7.5
    const plain = attack(place(start({ squirrel: 2 }, foe('golem', 1)), { 1: [4, 3], 2: [5, 3] }, 1), 2);
    expect([plain.log[0].half, plain.log[0].dmg]).toEqual([true, '1.5']);
    const wall: Gate = { side: 'foe', wall: true, thorns: null, towers: null, ruler: true };
    const over = (army: Record<string, number>) => attack(place(start(army, foe('golem', 1), wall), { 1: [2, 3], 2: [10, 2] }, 1), 2).log[0];
    expect([over({ conjurer: 2 }).over, over({ conjurer: 2 }).dmg]).toEqual([undefined, '15.0']);
    expect([over({ squirrel: 2 }).over, over({ squirrel: 2 }).dmg]).toEqual([true, '1.5']);
  });
  it('the Incantor’s roots hold a group once a battle, for all of its Incantors together', () => {
    const f0 = place({ ...startFight({ seed: 5, army: [{ unit: 'incantor', count: 1 }, { unit: 'incantor', count: 1 }, null, null, null, null, null], fights: () => true, monster: foe('wolf', 6) }), luck: { good: 0, bad: 0 } }, {}, 1);
    expect(canRoot(f0)).toBe(true);
    const f = sendRoots(f0, 3);
    expect([fighter(f, 3).rooted, active(f)!.id]).toEqual([true, 1]); // free, and it still has its turn
    expect(canRoot({ ...f, queue: [2, 3, 4] })).toBe(false); // splitting them up doesn't bring more roots
  });
  it('the Hornet Harrier strikes, nobody hits it back, and it’s back where it was', () => {
    const f0 = place(start({ hornet: 2 }, foe('badger', 3)), { 1: [0, 3], 2: [8, 3] }, 1), f = attack(f0, 2);
    expect(f.log.map((h) => h.kind)).toEqual(['melee']); // not even a Badger Warrior
    expect([fighter(f, 1).x, fighter(f, 1).y]).toEqual([0, 3]);
    expect(distance(f.log[0].dash!, fighter(f, 2))).toBe(1); // it struck from the next hex
    expect(attack(place(start({ drone: 2 }, foe('badger', 3)), { 1: [0, 3], 2: [8, 3] }, 1), 2).log.map((h) => h.kind)).toEqual(['melee', 'back']);
  });
  it('but thorns still reach it, because it strikes up close', () => {
    const f = attack({ ...place(start({ badger: 3 }, foe('hornet', 1)), { 1: [4, 3], 2: [8, 3] }, 2), thorns: '1.0' }, 1);
    expect(f.log.map((h) => h.kind)).toEqual(['melee', 'thorns']);
    expect([fighter(f, 2).x, fighter(f, 2).y]).toEqual([8, 3]);
  });
  it('the Masked Marauder’s hit grows a tenth for each hex it runs, and it takes the longest way in reach', () => {
    const f0 = place(start({ marauder: 2 }, foe('golem', 1)), { 1: [0, 3], 2: [6, 3] }, 1), me = fighter(f0, 1), t = fighter(f0, 2), spot = strikeSpot(f0, me, t)!, run = runTo(f0, me, spot);
    expect(run).toBe(Math.max(...strikeFrom(f0, me, t).map((h) => runTo(f0, me, h))));
    expect(run).toBe(7);
    const f = attack(f0, 2), h = f.log[0];
    expect([h.charge, h.total, h.dmg]).toEqual([7, '27.0', '45.9']); // 2 × 13.5 × 1.7
    expect(timesSum(h)).toBe('1 + 0.7 = 1.7');
    expect(changeWords(h)).toBe('🐕 Charging 7 hexes: 1 + 0.7 = 1.7');
    expect(changeWords({ luck: 'plan', charge: 3, skill: 1 })).toBe('🐕 Charging 3 hexes, planned and well led: 1 + 0.5 + 0.3 + 0.1 = 1.9');
    for (const x of [changeWords(h), hitWords(f, h), ...hitMath(f, h).then.map((s) => `${s.math} = ${s.to}`), ...battleStory(f).map((x) => x.text)]) expect(checkSums(x), x).toEqual([]);
    // Already next to it, it runs round to the far side [Sean 12/28], unless it's told to strike from where it stands.
    const next = place(start({ marauder: 2 }, foe('golem', 1)), { 1: [5, 3], 2: [6, 3] }, 1), round = attack(next, 2), stay = attack(next, 2, { x: 5, y: 3 });
    expect([round.log[0].charge, round.log[0].dmg]).toEqual([3, '35.1']); // 2 × 13.5 × 1.3
    expect([stay.log[0].charge, stay.log[0].dmg]).toEqual([undefined, '27.0']);
  });
  it('the Hydra’s bite lands on everyone beside it, the same numbers, and only the first one hits back', () => {
    const f0 = place(start({ badger: 3, drone: 4, squirrel: 2 }, foe('hydra', 1)), { 1: [5, 3], 2: [6, 2], 3: [0, 0], 4: [6, 3] }, 4);
    expect(othersHit(f0, fighter(f0, 4), fighter(f0, 1), { x: 6, y: 3 }).map((x) => x.id)).toEqual([2]);
    const f = attack(f0, 1);
    expect(f.log.map((h) => [h.kind, h.on, h.dmg])).toEqual([['melee', 1, '7.2'], ['sweep', 2, '7.2'], ['back', 4, '13.5']]);
    expect(hitWords(f, f.log[1])).toContain('🐍 1 Hydra, all around: 1 × 7.2 = 7.2.');
  });
  it('the Fire Wyrm’s fire goes through two lined up, as a Rhino Beetle’s horn does', () => {
    const f = attack(place(start({ badger: 3, drone: 4 }, foe('wyrm', 1)), { 1: [5, 3], 2: [4, 3], 3: [6, 3] }, 3), 1);
    expect(f.log.slice(0, 2).map((h) => [h.kind, h.on, h.dmg])).toEqual([['melee', 1, '9.6'], ['through', 2, '9.6']]);
  });
  it('bandits’ little bows hit in full from 3 hexes away or nearer, at half from farther, and at half up close', () => {
    const at = (x: number) => { const f = attack(place(start({ badger: 2 }, foe('bandit', 3)), { 1: [2, 3], 2: [x, 3] }, 2), 1); return [f.log[0].kind, !!f.log[0].far, f.log[0].dmg, hitWords(f, f.log[0]).includes('a little bow hits at half: 2.1')]; };
    expect([at(5), at(6), at(3)]).toEqual([['shot', false, '4.2', false], ['shot', true, '2.1', true], ['melee', false, '2.1', false]]);
  });
  it('battles with all of them end, every hit adds up, and the words beside each one do too', () => {
    const all: UnitId[] = ['conjurer', 'incantor', 'hornet', 'marauder', 'iron', 'hydra', 'wyrm', 'bandit'];
    for (let seed = 1; seed < 60; seed++) {
      const f = autoFight(startFight({ seed, army: slotsFrom({ [all[seed % 4]]: 1 + (seed % 3), beetle: seed % 2, drone: seed % 5, squirrel: 1 }).slots, fights: () => true, monster: foe(all[(seed * 5) % 8], 1 + (seed % 4)), skill: seed % 2 ? { attack: 1, defense: 1 } : null, plan: seed % 3 === 0 }));
      expect(f.over).toBeTruthy();
      for (const h of f.log) { expect(Q.dec(h.each).mul(Q.int(h.count)).eq(Q.dec(h.total))).toBe(true); expect(checkSums(hitWords(f, h)), hitWords(f, h)).toEqual([]); }
    }
  });
  it('says an army of mostly slow troops wants twice the strength of monsters who shoot, because a small lead isn’t enough there', () => {
    expect(slowCall({ beetle: 4 }, { unit: 'bandit', count: 9 })).toBe('🐢 Your Rhino Beetles are slow, and these shoot. You’ll want about twice their strength.');
    expect(slowCall({ drone: 2, beetle: 1 }, { unit: 'bandit', count: 9 })).toBeNull(); // 4.5 of 7.5 is slow: measured fair
    expect(slowCall({ drone: 1, beetle: 1 }, { unit: 'bandit', count: 9 })).toContain('Your Rhino Beetle is slow');
    expect([slowCall({ beetle: 4 }, { unit: 'hydra', count: 9 }), slowCall({ squirrel: 4 }, { unit: 'bandit', count: 9 }), slowCall({ marauder: 2 }, { unit: 'squirrel', count: 9 })]).toEqual([null, null, null]);
  });
  it('says how each one fights, in its own words, and a price that keeps a soldier’s gold the same for its strength', () => {
    for (const u of ['iron', 'hydra', 'wyrm', 'bandit', 'conjurer', 'incantor', 'hornet', 'marauder'] as const) expect(quirkOf(u), u).toBeTruthy();
    expect([quirkOf('wolf'), quirkOf('golem')]).toEqual([null, null]);
    for (const p of ['hive', 'bramble'] as const) TRAINS[p].forEach((u, k) => { expect(levelOf(u)).toBe(k + 1); expect(Q.dec(UNITS[u].strength).mul(Q.of(5, 6)).eq(Q.dec(UNITS[u].cost!)), u).toBe(true); });
  });
});

describe('where they come from: a Wizard’s Tower, and a level 4 Town Hall with a Workshop [Sean 12/27]', () => {
  it('a town trains what it has a home for, for either people', () => {
    const t = (x: Partial<Town>) => at(x).towns[0];
    expect(trainees(t({}), 'hive')).toEqual(['drone']);
    expect(trainees(t({ hall: 3, built: ['hall', 'dwelling', 'tower'] }), 'hive')).toEqual(['drone', 'conjurer']);
    expect(trainees(t({ hall: 4, built: ['hall', 'dwelling', 'tower'] }), 'bramble')).toEqual(['squirrel', 'incantor']); // no Workshop yet
    expect(trainees(t({ hall: 3, built: ['hall', 'dwelling', 'workshop'] }), 'bramble')).toEqual(['squirrel']);
    expect(trainees(t({ hall: 4, nest: 2, built: ['hall', 'dwelling', 'tower', 'workshop'] }), 'bramble')).toEqual([...TRAINS.bramble]);
    expect(trainProblem(at({ hall: 3 }), R, 0, 1, 'conjurer')).toBe('Clover Hollow needs a Wizard’s Tower first. Build one in the Builder’s Yard.');
    expect(trainProblem(at({ hall: 3 }), R, 0, 1, 'hornet')).toBe('Clover Hollow needs a level 4 Town Hall and a Workshop to train Hornet Harriers.');
    expect([homeName(t({}), 'hive', 'conjurer'), homeName(t({}), 'hive', 'hornet'), homeName(t({}), 'hive', 'drone')]).toEqual(['Wizard’s Tower', 'Workshop', 'Drone Nest']);
  });
  it('the first ones move in overnight, once, and the news says so', () => {
    let r = night(at({ hall: 4, built: ['hall', 'farm', 'dwelling', 'tower', 'workshop'] }));
    expect([r.towns[0].third, r.towns[0].fourth]).toEqual([RECRUITS[3].first, RECRUITS[4].first]);
    expect(r.news.join(' ')).toContain('🐞 2 Coccinellid Conjurers moved into Clover Hollow, ready to train.');
    expect(r.news.join(' ')).toContain('🦟 A Hornet Harrier moved into Clover Hollow, ready to train.');
    r = train(r, R, 0, 2, 'conjurer').realm;
    expect([recruitsOf(r.towns[0], 'conjurer'), goldOf(r).toDecimal()]).toEqual([0, '77.5']); // 90 − 2 × 6.25
    expect(night(r).news.join(' ')).not.toContain('moved into');
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, towns: [{ ...r.towns[0], third: 4 }] })))).toBeTruthy();
  });
  it('one more of each comes on Harvest Day, up to its beds, worked out', () => {
    const r = at({ hall: 4, nest: 2, elites: 1, third: 1, fourth: 2, built: ['hall', 'farm', 'dwelling', 'tower', 'workshop'] }), h = harvest(r, R, Q.int(3)), all = h.news.join(' ');
    expect([h.realm.towns[0].elites, h.realm.towns[0].third, h.realm.towns[0].fourth]).toEqual([2, 2, 2]);
    expect(all).toContain('🐞 New recruits: 1 + 1 = 2 in Clover Hollow.');
    expect(all).toContain('🦟 New recruits: Clover Hollow has all it has beds for, 2.');
  });
  it('a knocked-out one goes home to a town with its bed, even while the Workshop is down', () => {
    const r = at({ hall: 4, built: ['hall', 'farm', 'dwelling', 'tower'], wrecked: ['workshop'] }), low: Town = { ...r.towns[0], name: 'Fern Gap', x: r.towns[0].x + 9, hall: 1, built: ['hall', 'dwelling'] }, two = { ...r, towns: [...r.towns, low] };
    expect([nearestDwelling(two, low, 'hornet'), nearestDwelling(two, low, 'conjurer'), nearestDwelling(two, low, 'drone')]).toEqual([0, 0, 1]);
  });
  it('has a tip for each, short enough, and one for monsters who fight their own way', () => {
    for (const id of ['third', 'fourth', 'quirk', 'shooter', 'charge']) for (const who of [R, ruler('bramble')]) { const words = LESSONS.find((l) => l.id === id)!.text(at(), who).split(' ').length; expect(words, id).toBeLessThanOrEqual(20); }
  });
});

describe('the monsters who live farther out (wilds.ts)', () => {
  const maps = [1028, 5, 77, 4242, 90210].map((s) => ({ ...foundTown({ ...newRealm(R, 1766070000000 + s) }, R, 'Clover Hollow') }));
  it('puts every band on open land, no nearer than its kind starts, clear of towns, spots, other bands and what the student can see', () => {
    for (const r of maps) {
      const out = layWilds(r).monsters.slice(r.monsters.length), home = r.towns[0], seen = exploredSet(r);
      expect(out.length).toBe(WILDS.reduce((n, w) => n + w.bands, 0));
      for (const m of out) {
        const w = WILDS.find((x) => x.unit === m.unit)!;
        expect(awayFrom(islandOf(r), home)(m)).toBeGreaterThanOrEqual(w.from); // by road (M5d)
        expect(m.count).toBe(w.count * (m.tier ?? 1));
        expect(seen.has(idx(m)) || sites(r).some((s) => distance(s, m) < 2)).toBe(false);
        expect(r.monsters.some((x) => distance(x, m) < 3)).toBe(false);
        expect(treasureOf(m).gold).toBeTruthy();
      }
      expect(layWilds(r)).toEqual(layWilds(r));
    }
  });
  it('grows each band on Harvest Day, the big ones less', () => {
    const m = (unit: UnitId, count: number, tier?: number): Monster => ({ id: 1, kind: 'wanderer', unit, count, x: 0, y: 0, ...(tier ? { tier } : {}) });
    expect(growWanderers([m('hydra', 2, 2), m('hydra', 4, 2), m('bandit', 8), m('bandit', 9), m('wolf', 9)]).map((x) => x.count)).toEqual([3, 4, 9, 9, 9]);
  });
  it('comes once, the morning troops open, or when an older realm opens', () => {
    const young: Realm = { ...maps[0], guide: newGuide() };
    expect(wildsDue(young)).toBe(false);
    expect(wildsDue({ ...young, day: 8, towns: [{ ...young.towns[0], founded: 1 }] })).toBe(true);
    const r = withWilds(maps[0]), again = withWilds(r);
    expect([r.wilds, r.keepers, again === r]).toEqual([true, true, true]);
    expect(guarded(r)).toHaveLength(35);
    for (const m of r.monsters.filter((x) => x.id > maps[0].monsters.length)) expect(['conjurer', 'incantor', 'hornet', 'marauder', 'beetle', 'badger', 'squirrel'], m.unit).not.toContain(m.unit); // packs of these aren't fair (balance.ts)
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
  });
  it('gives an older realm’s unseen guards new kinds, as strong as they were, and leaves the seen and scouted ones alone', () => {
    const old = { ...layKeepers(maps[1]), keepers: true as const }, guards = guarded(old), known = { ...old, monsters: old.monsters.map((m) => (m.id === guards[30].id ? { ...m, scouted: { text: '9.0', day: 3 } } : m)) };
    const now = withWilds(upgradeRealm(known, R));
    for (const m of guarded(known)) {
      const x = now.monsters.find((y) => y.id === m.id)!;
      expect([x.x, x.y, x.relic]).toEqual([m.x, m.y, m.relic]);
      if (m.scouted) { expect(x).toEqual(m); continue; }
      const gap = monsterStrength(x).sub(monsterStrength(m)), one = Q.dec(UNITS[x.unit].strength); // as near as whole monsters come, and never none
      expect(gap.lt(one) && Q.int(0).sub(gap).lt(one), `${m.count} ${m.unit} became ${x.count} ${x.unit}`).toBe(true);
    }
  });
  it('sets the strongest guards by the rarest artifacts, and never a Hornet Harrier', () => {
    for (const land of ['grass', 'sand', 'forest', 'hills']) for (const id of ['hickory-club', 'oak-crown'] as const) for (let k = 0; k < 12; k++) {
      const u = guardedBy(land, id, k), s = Number(UNITS[u].strength);
      expect(u).not.toBe('hornet');
      if (gear(id).rank === 4) expect(s, `${u} on ${land}`).toBeGreaterThan(6); else expect(s).toBeLessThan(3);
    }
  });
});
