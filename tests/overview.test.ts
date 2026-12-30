import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { TALENTS, type RulerChoice, type TalentId } from '../src/game/data';
import { citizensSum, soldiersIn, standing, talentWork, townRow, trustLine } from '../src/game/overview';
import { goldPlan, payPlan } from '../src/game/plans';
import { rulerSkill } from '../src/game/battle';
import { earned } from '../src/game/insight';
import { meet, metRivals, type Rival } from '../src/game/rivals';
import { foodOf, foundTown, goldOf, harvest, movesPerDay, newRealm, powerDay, sight, type Realm } from '../src/game/realm';
import { chooseResearch, researchOffers } from '../src/game/magic';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const who = (...talents: TalentId[]): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const realm = (ruler = who('sage', 'wayfinder', 'beloved')): Realm => foundTown(newRealm(ruler, 1766070000005), ruler, 'Clover Hollow');

describe('what a talent does, on Your realm [Sean 12/30, 1:48 PM: “that’s kind of hidden math”]', () => {
  it('is said for every talent in one short line whose sums are true', () => {
    for (const t of TALENTS) {
      const line = talentWork(t.id, realm(who(t.id)), who(t.id));
      expect(line.length, t.id).toBeGreaterThan(20);
      expect(line.length, line).toBeLessThanOrEqual(150);
      expect(line, t.id).toMatch(/[.]$/);
      expect(checkSums(line), line).toEqual([]);
    }
  });
  it('uses the game’s own numbers', () => {
    const r = realm(who()), none = who(), says = (id: TalentId) => talentWork(id, r, who(id));
    const taxes = (x: RulerChoice) => harvest({ ...r, day: 7, harvest: 'waiting', food: '100/1' }, x, Q.int(4)).realm;
    expect(foodOf(taxes(who('green-thumb'))).sub(foodOf(taxes(none))).toDecimal()).toBe('3');
    expect(says('green-thumb')).toContain('3 more food');
    expect(goldOf(taxes(who('coin-keeper'))).sub(goldOf(taxes(none))).toDecimal()).toBe('0.5');
    expect(says('coin-keeper')).toContain('0.5 more gold');
    expect(goldOf(payPlan(r, { first: '+', pickMisses: 0, spotMisses: 0 }, who('silver-tongue')).realm).sub(goldOf(r)).toDecimal()).toBe('0.2');
    expect(goldOf(goldPlan(r, who('silver-tongue')).realm).sub(goldOf(r)).toDecimal()).toBe('0.2');
    expect(says('silver-tongue')).toContain('2 × 0.1 = 0.2');
    expect(says('keen-eye')).toContain('2 × 0.1 = 0.2 gold, and a bull’s-eye pays 2 × 0.2 = 0.4');
    expect([movesPerDay(who('wayfinder')), sight(who('wayfinder'))]).toEqual([10, 4]);
    expect(says('wayfinder')).toContain('8 + 2 = 10 moves a day, and sees 3 + 1 = 4 hexes');
    const growing = chooseResearch(r, researchOffers(r)[0].id);
    expect(powerDay(growing, who('sage')).lore - powerDay(growing, none).lore).toBe(3);
    expect(says('sage')).toContain('3 more Lore');
    expect(foundTown(newRealm(who('beloved'), 5), who('beloved'), 'X').towns[0].citizens - foundTown(newRealm(none, 5), none, 'X').towns[0].citizens).toBe(1);
    expect(rulerSkill(who('drillmaster'))).toEqual({ attack: 1, defense: 1 });
    expect(earned({ right: false, call: 'wrong', named: true } as never, who('sharp-ear')).n).toBe(4); // 2 for the catch, and 2 more
  });
});

describe('the realm on one page', () => {
  it('adds up every town’s citizens and names what each town is doing', () => {
    const r0 = realm(), t = r0.towns[0], r: Realm = { ...r0, day: 9, towns: [t, { ...t, name: 'Honeywick', citizens: 12 }], works: [{ id: 'farm', town: 1, start: 8, need: 7, done: '0/1', was: '0/1', quick: false }] };
    expect(citizensSum(r)).toBe(`${t.citizens} + 12 = ${t.citizens + 12}`);
    expect(citizensSum(r0)).toBe(String(t.citizens));
    expect([townRow(r, 0, who()).now, townRow(r, 1, who()).now]).toEqual(['Nothing going up', expect.stringMatching(/^Farm: opens day \d+$/)]);
    expect(townRow(r, 1, who()).title).toBe('Town');
    expect(soldiersIn(r)).toBe(0);
  });
  it('says where things stand with a ruler, the most pressing thing first', () => {
    const r0 = realm(), r = { ...meet({ ...r0, day: 50 }, who(), r0.rivals![0], 'letter'), day: 60 }, v = metRivals(r)[0], say = (x: Partial<Rival>) => standing(r, { ...v, ...x }).words;
    expect(say({})).toBe('No treaty yet');
    expect(say({ peace: { from: 50, until: 78 } })).toBe('Treaty: 18 days');
    expect(say({ truce: 61 })).toBe('Truce: 1 day');
    expect(say({ warning: { day: 58, go: 65, town: 0 } })).toBe('Marches in 5 days');
    expect(say({ war: 55, warning: { day: 58, go: 65, town: 0 } })).toBe('At war');
    expect(say({ grudge: 6 })).toBe('A promise to mend');
    expect(trustLine({ ...v, trust: 7 })).toMatch(/Friendly · 7 of 12$/);
  });
});
