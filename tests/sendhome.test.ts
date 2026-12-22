import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { MAX_RECRUITS, armySize, countsOf, emptySlots, slotsFrom } from '../src/game/army';
import { foodDay, foundTown, goldOf, newRealm, sendHome, sendHomeProblem, sendHomeRefund, type Realm } from '../src/game/realm';
import { trained } from './helpers';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'sharp-ear', 'keen-eye'] };
const founded = (): Realm => { const r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'); return { ...r, gold: Q.int(20).toJSON() }; };
const army = { place: 'army' as const, slot: 0 }, garrison = { place: 'garrison' as const, slot: 0 };

describe('sending soldiers home [Sean 12/18: so an army can’t lock a realm out of growing]', () => {
  it('gives back half of what they cost, kept to copper', () => {
    expect(sendHomeRefund('drone', 1).refund.toDecimal(2)).toBe('0.62'); // half of 1.25 is 0.625
    expect(sendHomeRefund('drone', 2).refund.toDecimal(2)).toBe('1.25');
    expect(sendHomeRefund('drone', 3).paid.toDecimal(2)).toBe('3.75');
    expect(sendHomeRefund('drone', 3).refund.toDecimal(2)).toBe('1.87');
    expect(sendHomeRefund('wolf', 3).refund.toDecimal(2)).toBe('0.00');
  });

  it('takes a garrison stack off the food bill and back to its town’s recruits', () => {
    let r = trained(founded(), ruler, 0, 3);
    expect(r.towns[0].recruits).toBe(0);
    const eats = foodDay(r).eats;
    const s = sendHome(r, 0, garrison, 2);
    r = s.realm;
    expect(r.towns[0].garrison[0]).toEqual({ unit: 'drone', count: 1 });
    expect(eats.sub(foodDay(r).eats).toDecimal()).toBe('2');
    expect(goldOf(r).toDecimal(2)).toBe('17.50'); // 20 − 3.75 + 1.25
    expect(s.town).toBe('Clover Hollow');
    expect(r.towns[0].recruits).toBe(2);
    r = sendHome(r, 0, garrison, 1).realm;
    expect(r.towns[0].garrison).toEqual(emptySlots());
  });

  it('from the army: wanderers who joined go back to the wild; a full town keeps the gold, not the recruit', () => {
    const r: Realm = { ...founded(), army: slotsFrom({ wolf: 3, drone: 1 }).slots };
    const w = sendHome(r, 0, army, 3);
    expect(w.town).toBeNull();
    expect(countsOf(w.realm.army)).toEqual({ drone: 1 });
    expect(goldOf(w.realm).toDecimal(2)).toBe('20.00');
    const full: Realm = { ...r, towns: [{ ...r.towns[0], built: ['hall', 'dwelling'], recruits: MAX_RECRUITS }] };
    const b = sendHome(full, 0, { place: 'army', slot: 1 }, 1);
    expect(b.town).toBeNull();
    expect(b.realm.towns[0].recruits).toBe(MAX_RECRUITS);
    expect(goldOf(b.realm).toDecimal(2)).toBe('20.62');
    expect(armySize(countsOf(b.realm.army))).toBe(3);
  });

  it('keeps summons out of it, and never sends more than a stack has', () => {
    const r: Realm = { ...founded(), army: slotsFrom({ pixie: 3, drone: 1 }).slots };
    expect(sendHomeProblem(r, 0, army, 1)).toMatch(/spellbook/);
    expect(sendHomeProblem(r, 0, { place: 'army', slot: 1 }, 2)).toBe('That stack has 1 Drone Fighter.');
    expect(sendHomeProblem(r, 0, { place: 'army', slot: 1 }, 0)).not.toBeNull();
    expect(sendHomeProblem(r, 0, { place: 'army', slot: 5 }, 1)).toBe('That slot is empty.');
    expect(() => sendHome(r, 0, { place: 'army', slot: 1 }, 2)).toThrow();
  });
});
