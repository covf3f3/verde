import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { SLOTS, addTo, armyStrength, countsOf, emptySlots, slotFor, slotsFrom, takeFrom, type Slots } from '../src/game/army';
import { joinOffer } from '../src/game/battle';
import { castProblem, fightingArmy, startCast } from '../src/game/magic';
import { endDay, foodDay, foundTown, moveProblem, moveTroops, newMagic, newRealm, realmProblem, rulerTown, trainInto, trainProblem, upgradeRealm, type Realm } from '../src/game/realm';
import { trained } from './helpers';

const ruler = (people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['green-thumb', 'sharp-ear', 'keen-eye'] });
const founded = (): Realm => ({ ...foundTown(newRealm(ruler(), 1766070000000), ruler(), 'Clover Hollow'), gold: Q.int(30).toJSON() });
const full = (): Slots => Array.from({ length: SLOTS }, (_, k) => ({ unit: k % 2 ? 'wolf' as const : 'fairy' as const, count: k + 1 }));
const G = (slot: number) => ({ place: 'garrison' as const, slot }), A = (slot: number) => ({ place: 'army' as const, slot });

describe('stacks in 7 slots (M1q) [Sean 12/19: "formations with stacked units like Heroes of Might & Magic"]', () => {
  it('adds onto a stack of the same unit, or the first empty slot, and says when there’s no room', () => {
    let s = emptySlots();
    s = addTo(s, 'drone', 3)!;
    s = addTo(s, 'wolf', 2)!;
    s = addTo(s, 'drone', 4)!;
    expect(s.slice(0, 3)).toEqual([{ unit: 'drone', count: 7 }, { unit: 'wolf', count: 2 }, null]);
    expect(addTo(full(), 'drone', 1)).toBeNull();
    expect(addTo(full(), 'wolf', 1)![1]).toEqual({ unit: 'wolf', count: 3 });
    expect(slotFor(full(), 'drone')).toBe(-1);
    expect(takeFrom([{ unit: 'drone', count: 2 }, null, { unit: 'drone', count: 3 }, null, null, null, null], 'drone', 4)).toEqual([{ unit: 'drone', count: 1 }, null, null, null, null, null, null]);
    expect(() => takeFrom(s, 'fairy', 1)).toThrow();
  });

  it('turns an old save’s counts into slots: Bee Guards became Drone Fighters, and the blade is carried', () => {
    const o = slotsFrom({ 'bee-guard': 5, wolf: 2, starsteel: 1 });
    expect(o.slots.slice(0, 2)).toEqual([{ unit: 'drone', count: 5 }, { unit: 'wolf', count: 2 }]);
    expect(o.items).toEqual(['starsteel']);
    expect(slotsFrom({ 'thorn-knight': 4 }).slots[0]).toEqual({ unit: 'squirrel', count: 4 });
  });
});

describe('garrisons and training [Sean 12/19: trained troops wait in the town; the ruler goes there to take them]', () => {
  it('trains into the garrison; with a full garrison, into the army only when the ruler is in town', () => {
    const r = founded();
    expect(rulerTown(r)).toBe(0); // the ruler starts in the first town
    expect(trainInto(r, ruler(), 0)).toBe('garrison');
    const packed: Realm = { ...r, towns: [{ ...r.towns[0], garrison: full() }] };
    expect(trainInto(packed, ruler(), 0)).toBe('army');
    expect(trained(packed, ruler(), 0, 2).army[0]).toEqual({ unit: 'drone', count: 2 });
    const away: Realm = { ...packed, hero: { x: r.towns[0].x + 3, y: r.towns[0].y } };
    expect(rulerTown(away)).toBe(-1);
    expect(trainProblem({ ...away, towns: [{ ...away.towns[0], built: ['hall', 'dwelling'], recruits: 3 }] }, ruler(), 0, 1)).toMatch(/garrison has no room for Drone Fighters/);
  });

  it('moves troops: into an empty slot, onto the same unit, split, or swapping whole stacks', () => {
    let r = trained(founded(), ruler(), 0, 3); // garrison slot 0: 3 Drone Fighters
    r = moveTroops(r, 0, G(0), A(2), 2); // 2 to the army's third slot
    expect([r.towns[0].garrison[0], r.army[2]]).toEqual([{ unit: 'drone', count: 1 }, { unit: 'drone', count: 2 }]);
    r = moveTroops(r, 0, G(0), A(2), 1); // the last one joins them
    expect([r.towns[0].garrison[0], r.army[2]]).toEqual([null, { unit: 'drone', count: 3 }]);
    r = { ...r, towns: [{ ...r.towns[0], garrison: addTo(r.towns[0].garrison, 'wolf', 4)! }] };
    expect(moveProblem(r, 0, A(2), G(0), 1)).toMatch(/holds 4 Thistle Wolves\. Move the whole stack/);
    r = moveTroops(r, 0, A(2), G(0), 3); // whole stacks swap
    expect([r.towns[0].garrison[0], r.army[2]]).toEqual([{ unit: 'drone', count: 3 }, { unit: 'wolf', count: 4 }]);
    r = moveTroops(r, 0, A(2), A(0), 4); // the formation: reorder within the army
    expect(r.army.slice(0, 3)).toEqual([{ unit: 'wolf', count: 4 }, null, null]);
    expect(moveProblem(r, 0, A(0), A(0), 1)).toMatch(/different slot/);
    expect(moveProblem(r, 0, A(4), A(0), 1)).toBe('That slot is empty.');
    expect(moveProblem(r, 0, A(0), A(1), 5)).toBe('That stack has 4 Thistle Wolves.');
    expect(realmProblem(r)).toBeNull();
  });

  it('needs the ruler in town to move troops between the army and the garrison, not to tidy the garrison', () => {
    let r = trained(founded(), ruler(), 0, 2);
    r = { ...r, hero: { x: r.towns[0].x + 2, y: r.towns[0].y } };
    expect(moveProblem(r, 0, G(0), A(0), 2)).toBe('The ruler has to be in Clover Hollow to move troops between the army and the garrison. Walk the ruler into town on the map.');
    expect(moveProblem(r, 0, G(0), G(3), 1)).toBeNull();
  });

  it('every unit eats, in the army or a garrison; the ruler can walk out alone', () => {
    let r = trained(founded(), ruler(), 0, 3);
    const eats = foodDay(r).eats;
    r = moveTroops(r, 0, G(0), A(0), 3);
    expect(foodDay(r).eats.eq(eats)).toBe(true);
    r = moveTroops(r, 0, A(0), G(6), 3);
    expect(countsOf(r.army)).toEqual({});
  });
});

describe('room for newcomers', () => {
  it('wanderers only offer to join when the army has a slot for them', () => {
    const r: Realm = { ...founded(), army: full().map((x, k) => (k % 2 ? { unit: 'fairy' as const, count: 9 } : x)) };
    const wolves = { id: 7, kind: 'wanderer' as const, unit: 'wolf' as const, count: 1, x: 3, y: 3 };
    const days = Array.from({ length: 80 }, (_, d) => joinOffer({ ...r, day: d + 1 }, ruler(), wolves));
    expect(days.some(Boolean)).toBe(false);
  });

  it('a summon goes to the casting town’s garrison when the army is full, and isn’t cast with no room anywhere', () => {
    const magic = { ...newMagic(), known: ['pixies' as const], mana: 20 };
    const r: Realm = { ...founded(), army: full(), magic };
    let x = startCast(r, ruler(), 'pixies', 0, true);
    x = endDay(endDay(x, ruler()).realm, ruler()).realm; // 3 to start + 4 + 4 = 11, and it needs 9
    expect(countsOf(x.towns[0].garrison).pixie).toBe(3);
    expect(x.news.some((n) => n.includes('came to Clover Hollow’s garrison'))).toBe(true);
    const packed: Realm = { ...r, towns: [{ ...r.towns[0], garrison: full() }] };
    expect(castProblem(packed, 'pixies', 0)).toBe('Your army and Clover Hollow’s garrison have no slot for Pixies. Free a slot first.');
  });
});

describe('saves', () => {
  it('upgrades an old army and town, and checks slots', () => {
    const r = founded();
    const old = { ...r, army: { 'bee-guard': 5, starsteel: 1 }, items: undefined, towns: r.towns.map(({ garrison: _g, ...t }) => t) } as unknown as Realm;
    expect(realmProblem(old)).toBeNull(); // the old shape still loads
    const up = upgradeRealm(old, ruler());
    expect(up.army[0]).toEqual({ unit: 'drone', count: 5 });
    expect([up.items, up.gear!.on, up.gear!.bag]).toEqual([[], { right: 'starsteel-blade' }, []]); // in the ruler's hand (M3o)
    expect(armyStrength(fightingArmy(up)).toDecimal(1)).toBe('12.5'); // 5 × 1.5 + 5.0
    expect(up.towns[0].garrison).toEqual(emptySlots());
    expect(up.news.at(-1)).toMatch(/troops stand in stacks.*Your Bee Guards are Drone Fighters now\./);
    expect(realmProblem(up)).toBeNull();
    expect(realmProblem({ ...up, army: up.army.slice(0, 6) })).toBe('army');
    expect(realmProblem({ ...up, army: [{ unit: 'starsteel', count: 1 }, ...up.army.slice(1)] })).toBe('army');
    expect(realmProblem({ ...up, towns: [{ ...up.towns[0], garrison: [{ unit: 'drone', count: 0 }, ...emptySlots().slice(1)] }] })).toBe('towns');
  });
});
