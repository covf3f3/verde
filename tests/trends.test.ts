import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { idx } from '../src/game/island';
import { newMagic, endDay, foundTown, goldOf, goodsDay, manaDay, newRealm, sites, type Realm } from '../src/game/realm';
import type { SpellId } from '../src/game/spells';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'sharp-ear', 'keen-eye'] };
const founded = (): Realm => foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');

describe('the top bar’s ▲ for every good [Sean 12/19]', () => {
  it('shows what End Day brings in: buildings, spells and claimed spots, exactly', () => {
    const r0 = founded(), spot = sites(r0)[0];
    const r: Realm = {
      ...r0, claimed: [idx(spot)],
      towns: [{ ...r0.towns[0], built: ['hall', 'lumber', 'quarry'], enchants: ['golden-pollen' as SpellId, 'stonesong' as SpellId] }],
      magic: { ...newMagic(), mana: 50 },
    };
    const g = goodsDay(r), next = endDay(r, ruler).realm;
    expect([next.wood - r.wood, next.stone - r.stone]).toEqual([g.wood, g.stone]);
    expect(goldOf(next).sub(goldOf(r)).eq(g.gold)).toBe(true);
    expect(g.gold.toDecimal(2)).toBe('0.50');
    expect(g.wood).toBeGreaterThan(g.built.wood - 1); // the claimed spot adds to the buildings' share
    expect(g.wood + g.stone).toBe(g.built.wood + g.built.stone + (spot.kind === 'sawmill' ? 2 : 1));
    const none = goodsDay(founded());
    expect([none.gold.eq(Q.int(0)), none.wood, none.stone]).toEqual([true, 0, 0]);
  });

  it('shows the mana a day as what the split makes less what spells use', () => {
    const r: Realm = { ...founded(), magic: { ...newMagic(), mana: 20 }, towns: [{ ...founded().towns[0], enchants: ['busy-hands' as SpellId, 'stonesong' as SpellId] }] };
    expect(manaDay(r, ruler)).toEqual({ makes: 4, uses: 3 });
    expect(endDay(r, ruler).realm.magic!.mana).toBe(20 + 4 - 3);
  });
});

import { harvest, growSeedling, titleNews, townTitle } from '../src/game/realm';

describe('town titles follow their citizens [Sean 12/19]', () => {
  const at = (r: Realm, i: number, citizens: number): Realm => ({ ...r, towns: r.towns.map((t, k) => (k === i ? { ...t, citizens } : t)) });
  it('climbs from Hamlet to Capital for the first town, and to Megalopolis for the others', () => {
    let r = founded();
    r = { ...r, towns: [...r.towns, { ...r.towns[0], name: 'Fern Gap', x: r.towns[0].x + 9 }] };
    const names = (i: number) => [1, 5, 6, 7, 8, 10, 11, 14, 15, 19, 20, 40].map((n) => townTitle(at(r, i, n), i).name);
    expect(names(0)).toEqual(['Hamlet', 'Hamlet', 'Holdfast', 'Holdfast', 'Village', 'Village', 'Town', 'Town', 'City', 'City', 'Capital', 'Capital']);
    expect(names(1).slice(-2)).toEqual(['Megalopolis', 'Megalopolis']);
    expect(townTitle(at(r, 0, 4), 0).next).toEqual({ name: 'Holdfast', more: 2 });
    expect(townTitle(at(r, 0, 20), 0).next).toBeNull();
  });

  it('says so when a town grows into a new title on Harvest Day, and when a Seedling takes it back down', () => {
    const r = { ...at(founded(), 0, 7), food: Q.int(40).toJSON() };
    const h = harvest(r, ruler, Q.int(0));
    expect(h.realm.towns[0].citizens).toBe(8);
    expect(h.news).toContain('🏘️ Clover Hollow grew into a Village!');
    const s = growSeedling(at(r, 0, 6), ruler, 0);
    expect(titleNews(at(r, 0, 6), s)).toEqual(['🛖 Clover Hollow is a Hamlet again, with 4 citizens.']);
  });
});
