import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { armySize, MAX_RECRUITS } from '../src/game/army';
import { foodDay, foundTown, goldOf, hire, newRealm, sendHome, sendHomeProblem, sendHomeRefund, type Realm } from '../src/game/realm';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'sharp-ear', 'keen-eye'] };
const founded = (): Realm => { const r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'); return { ...r, gold: Q.int(20).toJSON() }; };

describe('sending soldiers home [Sean 12/18: so an army can’t lock a realm out of growing]', () => {
  it('gives back half of what they cost, kept to copper', () => {
    expect(sendHomeRefund('bee-guard', 1).refund.toDecimal(2)).toBe('0.62'); // half of 1.25 is 0.625
    expect(sendHomeRefund('bee-guard', 2).refund.toDecimal(2)).toBe('1.25');
    expect(sendHomeRefund('bee-guard', 3).paid.toDecimal(2)).toBe('3.75');
    expect(sendHomeRefund('bee-guard', 3).refund.toDecimal(2)).toBe('1.87');
    expect(sendHomeRefund('wolf', 3).refund.toDecimal(2)).toBe('0.00');
  });

  it('takes them off the food bill and back to the town’s recruits', () => {
    let r = hire(founded(), ruler, 0, 3);
    expect(r.towns[0].recruits).toBe(0);
    const eats = foodDay(r).eats;
    const s = sendHome(r, 'bee-guard', 2);
    r = s.realm;
    expect(armySize(r.army)).toBe(1);
    expect(eats.sub(foodDay(r).eats).toDecimal()).toBe('2');
    expect(goldOf(r).toDecimal(2)).toBe('17.50'); // 20 − 3.75 + 1.25
    expect(s.town).toBe('Clover Hollow');
    expect(r.towns[0].recruits).toBe(2);
    r = sendHome(r, 'bee-guard', 1).realm;
    expect(r.army['bee-guard']).toBeUndefined();
  });

  it('wanderers who joined go back to the wild; a full town keeps the gold, not the recruit', () => {
    const r = { ...founded(), army: { wolf: 3, 'bee-guard': 1 } };
    const w = sendHome(r, 'wolf', 3);
    expect(w.town).toBeNull();
    expect(w.realm.army).toEqual({ 'bee-guard': 1 });
    expect(goldOf(w.realm).toDecimal(2)).toBe('20.00');
    const full = { ...r, towns: [{ ...r.towns[0], recruits: MAX_RECRUITS }] };
    const b = sendHome(full, 'bee-guard', 1);
    expect(b.town).toBeNull();
    expect(b.realm.towns[0].recruits).toBe(MAX_RECRUITS);
    expect(goldOf(b.realm).toDecimal(2)).toBe('20.62');
  });

  it('keeps items and summons out of it, and never sends more than there are', () => {
    const r = { ...founded(), army: { starsteel: 1, pixie: 3, 'bee-guard': 1 } };
    expect(sendHomeProblem(r, 'starsteel', 1)).toMatch(/isn’t a soldier/);
    expect(sendHomeProblem(r, 'pixie', 1)).toMatch(/spellbook/);
    expect(sendHomeProblem(r, 'bee-guard', 2)).toBe('Your army has 1 Bee Guard.');
    expect(sendHomeProblem(r, 'bee-guard', 0)).not.toBeNull();
    expect(() => sendHome(r, 'bee-guard', 2)).toThrow();
  });
});
