import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { armySize, armyStrength, countsOf, slotsFrom, type Monster } from '../src/game/army';
import { afterFight, scout } from '../src/game/battle';
import { active, aiMove, attack, autoFight, castSpell, castWords, castingLeft, runFoes, skip, spellProblem, spentOf, startFight } from '../src/game/fight';
import { battleStory, hitMath } from '../src/game/hitmath';
import { AURORA, DOOM, PIECES, POWER_PER_TOWN, SPELLS, SUMMER, THORNS, spell, type SpellId } from '../src/game/spells';
import { defenders } from '../src/game/raids';
import { goHome, homeProblem, castProblem, tierWait, chooseResearch, endSpell, fightMagic, fightingArmy, movePiece, recut, researchOffers, setPieces, simplest, startCast, treeAge, asDecimal, gateProblem, pour, stepThrough } from '../src/game/magic';
import { rulerTown, build, circles, circlesUsed, dayMoves, moveTroops, endDay, foodDay, foodOf, foundTown, goldOf, harvest, newMagic, newRealm, powerDay, realmProblem, setJob, townFood, townWork, magicView, upgradeRealm, upkeepOf, type MagicState, type Realm } from '../src/game/realm';

const ruler = (talents: RulerChoice['talents'] = ['green-thumb', 'sharp-ear', 'keen-eye']): RulerChoice =>
  ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const founded = (r = ruler()): Realm => foundTown(newRealm(r, 1766070000000), r, 'Clover Hollow');
const withMagic = (r: Realm, m: Partial<MagicState>): Realm => ({ ...r, magic: { ...newMagic(), ...r.magic, ...m } });
const knowing = (ids: SpellId[], mana = 100, r = founded()): Realm => withMagic(r, { known: ids, mana });
const nights = (r: Realm, n: number) => { for (let i = 0; i < n; i++) r = endDay(r, ruler()).realm; return r; };

describe('power and the split (M1p) [Sean 12/18: a fraction power split]', () => {
  it('starts with each town making 20 Power, split in tenths; Sage adds Lore', () => {
    const r = founded();
    expect(r.magic!.split).toEqual({ n: 10, mana: 4, lore: 3, cast: 3 });
    const growing = withMagic(r, { research: 'busy-hands' });
    expect(powerDay(growing, ruler())).toMatchObject({ power: 20, mana: 8, lore: 6, cast: 6, charge: 6, rest: 0 });
    expect(powerDay(growing, ruler(['sage', 'keen-eye', 'beloved'])).lore).toBe(11);
    // With nothing growing, the Lore share makes mana, so no Lore piles up out of sight (M3w) [Sean 12/28: "the bar immediately filled to 27"].
    expect(powerDay(r, ruler(['sage', 'keen-eye', 'beloved']))).toMatchObject({ mana: 14, lore: 0, rest: 6 });
    expect(nights(r, 5).magic).toMatchObject({ lore: 0, mana: 70 });
    expect(powerDay(newRealm(ruler(), 1), ruler()).power).toBe(0); // no town, no Power
  });

  it('re-cuts the bar only where every share can be cut that way, and says why not', () => {
    const m = newMagic();
    expect(recut(m, 20)).toEqual({ split: { n: 20, mana: 8, lore: 6, cast: 6 } });
    expect(recut({ ...m, split: { n: 20, mana: 8, lore: 8, cast: 4 } }, 5)).toEqual({ split: { n: 5, mana: 2, lore: 2, cast: 1 } });
    const no = recut(m, 4);
    expect('problem' in no && no.problem).toBe('Mana’s 2/5 can’t be cut into fourths. Try tenths or twentieths.');
    const halves: MagicState = { ...m, split: { n: 2, mana: 1, lore: 1, cast: 0 } };
    expect(recut(halves, 4)).toEqual({ split: { n: 4, mana: 2, lore: 2, cast: 0 } });
    expect(simplest(4, 12)).toEqual([1, 3]);
  });

  it('moves a piece from one share to another, keeping one whole; every piece size divides 20, so shares are whole', () => {
    let r = founded();
    r = movePiece(movePiece(r, 'lore', 'mana'), 'cast', 'mana'); // 6/10 mana, 2/10 lore, 2/10 casting
    expect(r.magic!.split).toEqual({ n: 10, mana: 6, lore: 2, cast: 2 });
    expect(powerDay(withMagic(r, { research: 'busy-hands' }), ruler())).toMatchObject({ power: 20, mana: 12, lore: 4, cast: 4, charge: 4 });
    for (const n of PIECES) expect((POWER_PER_TOWN * 1) / n % 1).toBe(0);
    expect(realmProblem({ ...r, magic: { ...r.magic!, split: { n: 10, mana: 6, lore: 2, cast: 3 } } })).toBe('magic');
  });
});

describe('research on the Lore Tree', () => {
  it('offers 3 spells, cheapest tier first; bigger ones wait for a level 2 Town Hall, and the biggest for a Wizard’s Tower (M3w)', () => {
    let r = founded();
    expect(researchOffers(r).map((s) => s.id)).toEqual(['homeward']); // the way home is every Tree's first spell (M4d) [Sean 12/30]
    r = withMagic(r, { known: ['homeward'] });
    const first = researchOffers(r);
    expect(first).toHaveLength(3);
    expect(first.every((s) => s.tier === 1)).toBe(true);
    r = withMagic(r, { known: ['homeward', ...first.slice(0, 2).map((s) => s.id)] });
    expect(researchOffers(r).map((s) => s.tier).sort()).toEqual([1, 1, 1]); // 6 tier-1 spells now, with Grasping Roots and Unravel (M3e)
    r = withMagic(r, { known: SPELLS.filter((s) => s.tier === 1).map((s) => s.id) });
    expect([researchOffers(r), tierWait(r)]).toEqual([[], 'a level 2 Town Hall']);
    r = { ...r, towns: [{ ...r.towns[0], hall: 2 }] };
    expect(researchOffers(r).map((s) => s.tier)).toEqual([2, 2, 2]);
    expect(tierWait(r)).toBe('a Wizard’s Tower');
    r = { ...r, towns: [{ ...r.towns[0], hall: 3, built: [...r.towns[0].built, 'tower' as const] }] };
    expect(researchOffers(r).map((s) => s.tier)).toEqual([2, 2, 3]); // one of the biggest is always there now
    expect(tierWait(r)).toBe('');
    expect(SPELLS).toHaveLength(28); // 15 to start, the war’s three (M3e), two across the realms (M3f), five hexes and Wallflowers (M3g), the way home (M4d), and Doom Bolt (M5)
  });

  it('grows the chosen spell with Lore each night; the learned spell waits for its reveal', () => {
    const offer = researchOffers(founded())[0];
    let r = chooseResearch(founded(), offer.id);
    r = nights(r, 3); // 18 Lore of 24
    expect(r.magic!.known).toEqual([]);
    expect(r.magic!.lore).toBe(18);
    r = nights(r, 1);
    expect(r.magic!.known).toEqual([offer.id]);
    expect(r.magic!.fresh).toEqual([offer.id]);
    expect(r.magic!.lore).toBe(0); // anything over 24 is gone [Sean 12/30]
    expect(nights(r, 3).magic!.lore).toBe(0); // nothing piles up while nothing grows
    expect(r.news).toContain(`🌳 The Lore Tree bloomed! ${offer.name} is waiting in your spellbook.`);
    expect(() => chooseResearch(r, 'endless-summer')).toThrow();
  });
  it('starts every spell at 0: after a change of mind, and in an older save with Lore put by (M4e) [Sean 12/30: “cut that entirely”]', () => {
    const r = nights(chooseResearch(knowing(['homeward'], 0), researchOffers(knowing(['homeward'], 0))[0].id), 2), [now, other] = researchOffers(r);
    expect(r.magic!.lore).toBeGreaterThan(0);
    expect(chooseResearch(r, now.id).magic!.lore).toBe(r.magic!.lore);
    expect(chooseResearch(r, other.id).magic!.lore).toBe(0);
    expect(upgradeRealm({ ...r, magic: { ...r.magic!, research: null, lore: 27 } }).magic!.lore).toBe(0);
    expect(upgradeRealm(r).magic!.lore).toBe(r.magic!.lore);
  });
});

describe('Homeward Vine (M4d) [Sean 12/30: “something that returns your ruler to your capital”]', () => {
  const away = (mana = 16, more: Partial<Realm> = {}): Realm => ({ ...knowing(['homeward'], mana), hero: { x: founded().towns[0].x + 9, y: founded().towns[0].y }, movesLeft: 3, ...more });
  it('comes first in a Tree that has grown other spells, too, and never again once it’s known', () => {
    const others = researchOffers(knowing(['busy-hands'], 0)).map((s) => s.id);
    expect(others[0]).toBe('homeward');
    expect(others).toHaveLength(3);
    expect(researchOffers(knowing(['busy-hands', 'homeward'], 0)).map((s) => s.id)).not.toContain('homeward');
  });
  it('brings the ruler and the army home at once, for mana and no moves, and calls off a long walk', () => {
    const r = away(16, { goal: { x: 1, y: 1 }, army: slotsFrom({ drone: 3 }).slots }), t = r.towns[0], x = goHome(r);
    expect(x.realm.hero).toEqual({ x: t.x, y: t.y });
    expect(rulerTown(x.realm)).toBe(0);
    expect([x.realm.magic!.mana, x.realm.movesLeft, x.realm.goal]).toEqual([6, 3, undefined]);
    expect(x.realm.army).toEqual(r.army);
    expect(x.line).toBe(`🏡 The vine set your ruler down in ${t.name}. 🔮 16 − 10 = 6 mana.`);
    expect(realmProblem(x.realm)).toBeNull();
    expect(r.magic!.charging).toBeNull();
  });
  it('works while another spell charges, and says why when it can’t', () => {
    expect(homeProblem(away(16, { magic: { ...away().magic!, charging: { spell: 'busy-hands', town: 0, need: 12, done: 4, was: 0, quick: false } } }))).toBeNull();
    expect(homeProblem(away(5))).toBe('Not enough mana: Homeward Vine needs 10, and you have 5.');
    expect(homeProblem(goHome(away()).realm)).toMatch(/^Your ruler is already in /);
    expect(homeProblem({ ...away(), magic: { ...away().magic!, known: [] } })).toMatch(/isn’t in your spellbook/);
    expect(() => goHome(away(5))).toThrow();
  });
  it('brings the army to the fight when raiders are at the first town', () => {
    const r = away(16, { army: slotsFrom({ drone: 6 }).slots });
    expect(defenders(r, ruler(), 0).ruler).toBe(false);
    expect(defenders(goHome(r).realm, ruler(), 0).ruler).toBe(true);
  });
});

describe('the tree gets older as it grows spells (M3j) [Sean’s four paintings, 12/24]', () => {
  it('a sapling, a young tree at 2 spells, a tall one at 6 and a great one at 12, and it never gets younger', () => {
    expect([0, 1, 2, 5, 6, 11, 12, SPELLS.length].map(treeAge)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('casting: a charge like a building', () => {
  it('pays mana to start, charges with Casting, and a right channeling starts it a third of the way', () => {
    let r = knowing(['busy-hands'], 16);
    expect(castProblem(knowing(['busy-hands'], 5), 'busy-hands', 0)).toBe('Not enough mana: Busy Hands needs 14, and you have 5.');
    r = startCast(r, ruler(), 'busy-hands', 0, true);
    expect(r.magic!.mana).toBe(2);
    expect(r.magic!.charging).toMatchObject({ spell: 'busy-hands', need: 18, done: 6 });
    expect(castProblem(r, 'busy-hands', 0)).toMatch(/One spell charges at a time/);
    r = nights(r, 1);
    expect(r.towns[0].enchants).toBeUndefined();
    r = nights(r, 1); // 6 + 6 + 6 = 18
    expect(r.towns[0].enchants).toEqual(['busy-hands']);
    expect(townWork(r.towns[0], false, magicView(r)).toDecimal()).toBe('6'); // 4 workers + 2
    expect(realmProblem(r)).toBeNull();
  });

  it('Bountiful Earth gives every farmer 1 more food, and Endless Summer 2 more (M5) [Sean 12/30: the power level to shoot for]', () => {
    let r = endDay(endDay(build(founded(), ruler(), 0, 'farm', true), ruler()).realm, ruler()).realm;
    r = setJob(setJob(r, 0, 'farmer', 1), 0, 'farmer', 1);
    const base = townFood(r.towns[0], magicView(r)).makes;
    r = { ...r, towns: [{ ...r.towns[0], enchants: ['bountiful-earth'] }] };
    expect(townFood(r.towns[0], magicView(r)).makes.sub(base).toDecimal()).toBe('2');
    r = withMagic(r, { globals: ['endless-summer'] });
    expect(townFood(r.towns[0], magicView(r)).makes.sub(base).toDecimal()).toBe('6'); // 2 farmers × (1 + 2)
  });

  it('falls asleep when the mana can’t pay the upkeep, and wakes when it can; nothing is lost', () => {
    let r: Realm = { ...withMagic(founded(), { mana: 0, research: 'thornskin', split: { n: 2, mana: 0, lore: 1, cast: 1 } }), towns: [{ ...founded().towns[0], enchants: ['busy-hands' as SpellId, 'stonesong' as SpellId] }] };
    expect(upkeepOf(r)).toBe(6);
    r = nights(r, 1);
    expect(r.magic!.asleep).toBe(true);
    expect(r.news.some((n) => n.startsWith('🔮 Your magic fell asleep: it needs 6 mana a day'))).toBe(true);
    expect(townWork(r.towns[0], false, magicView(r)).toDecimal()).toBe('4'); // no Busy Hands while asleep
    expect(r.towns[0].enchants).toEqual(['busy-hands', 'stonesong']); // nothing lost
    r = nights(withMagic(r, { mana: 10 }), 1);
    expect(r.magic!.asleep).toBe(false);
    expect(r.magic!.mana).toBe(4);
  });

  it('summons drink mana, not food, and sleep with the magic', () => {
    let r = startCast(knowing(['pixies'], 10), ruler(), 'pixies', 0, false);
    r = nights(r, 3); // 18 Casting, and it needs 15
    expect(r.army[0]).toEqual({ unit: 'pixie', count: 3 });
    expect(armySize(countsOf(r.army))).toBe(3);
    expect(foodDay(r).eats.toDecimal()).toBe(foodDay(founded()).eats.toDecimal()); // pixies don't eat
    expect(upkeepOf(r)).toBe(2);
    expect(armyStrength(fightingArmy(r)).toDecimal(1)).toBe('2.4');
    expect(armyStrength(fightingArmy(withMagic(r, { asleep: true }))).toDecimal(1)).toBe('0.0');
    expect(armySize(countsOf(endSpell(r, 'pixies').army))).toBe(0);
    // Pixies kept in a garrison go home too when the spell ends.
    const kept = moveTroops(r, 0, { place: 'army', slot: 0 }, { place: 'garrison', slot: 2 }, 3);
    expect(upkeepOf(kept)).toBe(2);
    expect(countsOf(endSpell(kept, 'pixies').towns[0].garrison).pixie).toBeUndefined();
  });

  it('a right answer starts every spell a third of the way, however much Power there is (M3w)', () => {
    for (const s of SPELLS.filter((x) => x.charge)) expect((s.charge! / 3) % 1, s.name).toBe(0);
    const six: Realm = { ...founded(), towns: Array.from({ length: 6 }, (_, k) => ({ ...founded().towns[0], x: k * 9 })) };
    expect(startCast(knowing(['spirit-bear'], 40, { ...six, towns: six.towns.map((t) => ({ ...t, hall: 2 })) }), ruler(), 'spirit-bear', 0, true).magic!.charging!.done).toBe(9); // a day's Casting before M3w: all of it
  });
  it('has room for 2 summons and 1 town enchantment for every level of a Town Hall (M3w) [Sean 12/28: "more in line with the town progression"]', () => {
    const army = (pixie: number) => slotsFrom({ pixie }).slots, r = knowing(['pixies', 'busy-hands', 'bountiful-earth'], 90);
    expect([circles(r), circlesUsed({ ...r, army: army(4) }), circlesUsed({ ...r, army: army(3) })]).toEqual([2, 2, 1]);
    expect(castProblem({ ...r, army: army(3) }, 'pixies', 0)).toBeNull();
    expect(castProblem({ ...r, army: army(6) }, 'pixies', 0)).toBe('Every summoning circle is full (2 of 2). Each town has 2 for every level of its Town Hall.');
    const held: Realm = { ...r, towns: [{ ...r.towns[0], enchants: ['busy-hands'] }] };
    expect(castProblem(held, 'bountiful-earth', 0)).toBe('Clover Hollow holds as many enchantments as its Town Hall has levels: 1.');
    const grown: Realm = { ...held, army: army(6), towns: [{ ...held.towns[0], hall: 2 }] };
    expect([circles(grown), castProblem(grown, 'pixies', 0), castProblem(grown, 'bountiful-earth', 0)]).toEqual([4, null, null]);
    // A realm from before keeps everything it has; it just can't add more.
    const old: Realm = { ...r, army: army(30) };
    expect([realmProblem(old), upkeepOf(old), circlesUsed(old)]).toEqual([null, 20, 10]);
  });

  it('a global enchantment covers the world and waits to play its cutscene', () => {
    let r = startCast(knowing(['moonlit-roads'], 900), ruler(), 'moonlit-roads', 0, false);
    r = withMagic(r, { charging: { ...r.magic!.charging!, done: 528 } });
    r = nights(r, 1); // 534 of 540
    expect(r.magic!.globals).toEqual([]);
    r = nights(r, 1);
    expect(r.magic!.globals).toEqual(['moonlit-roads']);
    expect(r.magic!.cutscene).toBe('moonlit-roads');
    expect([dayMoves(r, ruler()), r.movesLeft]).toEqual([16, 16]); // 8 × 2
    expect(castProblem(withMagic(r, { mana: 500 }), 'moonlit-roads', 0)).toMatch(/already covers the world/);
  });

  it('Golden Pollen, Stonesong and Blossom Festival change a town’s goods and growth', () => {
    const r: Realm = { ...founded(), towns: [{ ...founded().towns[0], enchants: ['golden-pollen' as SpellId, 'stonesong' as SpellId, 'blossom-festival' as SpellId] }], magic: { ...newMagic(), mana: 50 } };
    const n = endDay(r, ruler()).realm;
    expect(goldOf(n).sub(goldOf(r)).toDecimal(2)).toBe('0.50');
    expect([n.wood - r.wood, n.stone - r.stone]).toEqual([1, 1]);
    const h = harvest({ ...r, food: Q.int(5).toJSON() }, ruler(), Q.int(0)).realm; // 5 citizens need 5 food, not 10
    expect(h.towns[0].citizens).toBe(r.towns[0].citizens + 1);
  });

  it('Aurora Ward: wandering bands stop growing on Harvest Day', () => {
    const band: Monster = { id: 9, kind: 'wanderer', unit: 'wolf', count: 3, x: 1, y: 1 };
    const r = withMagic({ ...founded(), monsters: [band] }, { globals: ['aurora-ward'], mana: 50 });
    expect(harvest(r, ruler(), Q.int(0)).realm.monsters[0].count).toBe(3);
    expect(harvest({ ...r, magic: newMagic() }, ruler(), Q.int(0)).realm.monsters[0].count).toBe(4);
  });
});

describe('combat spells, cast in the battle [Sean 12/22]', () => {
  const golems: Monster = { id: 1, kind: 'lair', unit: 'golem', count: 3, x: 5, y: 5 };
  const newts: Monster = { ...golems, unit: 'newt', count: 6 };
  const ALL: SpellId[] = ['thornskin', 'rally', 'lightning', 'befuddle'];
  const army = (n: number, ids: SpellId[], mana = 30, cast = 9): Realm => ({ ...knowing(ids, mana), army: slotsFrom({ drone: n }).slots, monsters: [golems], magic: { ...knowing(ids, mana).magic!, split: { n: 20, mana: 20 - cast, lore: 0, cast } } });
  const fight = (r: Realm, m = golems, extra: object = {}) => ({ ...startFight({ seed: 77, army: r.army, fights: () => true, monster: m, magic: fightMagic(r, ruler()), ...extra }), luck: { good: 0, bad: 0 } });

  it('the most a battle’s spells can cost is the realm’s Casting: its share of a day’s Power, over every town', () => {
    const r = army(4, ALL, 30, 9);
    expect(fightMagic(r, ruler())).toEqual({ known: ALL, casting: 9, mana: 30 });
    expect(fightMagic({ ...r, towns: [r.towns[0], r.towns[0]] }, ruler())!.casting).toBe(18); // two towns
    expect(fightMagic(army(4, ['pixies']), ruler())).toBeNull(); // no combat spell: no button
    const f = castSpell(fight(r), 'thornskin');
    expect([castingLeft(f), spentOf(f)]).toEqual([3, 6]);
    expect(spellProblem(fight(r), 'rally')).toBe('Needs 12 Casting. Yours is 9: give Casting more Power at the Lore Tree.');
    expect(spellProblem(fight(army(4, ALL, 3)), 'thornskin')).toBe('Not enough mana: it needs 6, and you have 3.');
  });

  it('a new Lore Tree’s Casting, 0.30 of one town’s Power, is enough for Thornskin', () => {
    const r = { ...knowing(['thornskin'], 30), army: slotsFrom({ drone: 4 }).slots };
    const m = fightMagic({ ...r, magic: { ...r.magic!, split: newMagic().split } }, ruler())!;
    expect(m.casting).toBe(6);
    expect(spell('thornskin')!.mana).toBeLessThanOrEqual(m.casting);
  });

  it('one spell a round, on the army’s turn, and the stack still has its turn', () => {
    const r = army(4, ALL, 30, 18);
    let f = castSpell(fight(r), 'thornskin');
    expect(active(f)).toEqual(active(fight(r)));
    expect(spellProblem(f, 'rally')).toBe('One spell a round. Cast again in round 2.');
    expect(spellProblem(f, 'thornskin')).toBe('It’s cast already, and it lasts all battle.');
    f = runFoes(skip(f));
    expect(f.round).toBe(2);
    f = castSpell(f, 'rally');
    expect(castingLeft(f)).toBe(0);
    expect(castWords(f, f.casts[1])).toBe('🦁 Rally! 🐝 1.5 + 0.5 = 2.0 strength each. Casting left: 12 − 12 = 0.');
    expect(spellProblem(runFoes(skip(f)), 'lightning')).toBe('Needs 9 Casting. You have 0 left this battle.');
    expect(spellProblem({ ...f, queue: [f.fighters.find((x) => x.side === 'foe')!.id] }, 'lightning')).toBe('Cast on your army’s turn.');
    expect(() => castSpell(fight(r), 'lightning')).toThrow(/Pick a group/);
  });

  it('Thornskin’s thorns hit back, and Rally makes every hit bigger', () => {
    const r = army(4, ALL, 30, 18);
    expect(attack(castSpell(fight(r), 'rally'), 2).log[0]).toMatchObject({ each: '2.0', total: '8.0' });
    let f = attack(castSpell(fight(r), 'thornskin'), 2);
    f = runFoes(f);
    expect(f.log.some((h) => h.kind === 'thorns' && h.total === THORNS)).toBe(true);
  });

  it('Lightning Bolt hits one group for 10.0, with the math shown, and can win the battle', () => {
    const r = army(4, ALL, 30, 18), f = castSpell(fight(r), 'lightning', 3);
    expect(f.log[0]).toMatchObject({ by: null, on: 3, kind: 'bolt', total: '10.0', dmg: '10.0', before: '15.0', after: '5.0', left: 1 });
    expect(hitMath(f, f.log[0])).toMatchObject({ single: 'Lightning Bolt', total: '10.0', health: '15.0 − 10.0 = 5.0', factors: null });
    expect(battleStory(f).map((x) => x.text)[0]).toBe('⚡ Lightning Bolt! A bolt drops on the Rock Golems. Casting left: 18 − 9 = 9.');
    const last = castSpell(fight(r, { ...newts, count: 1 }), 'lightning', 2);
    expect([last.over, last.log[0].left]).toEqual(['won', 0]);
  });

  it('Befuddle: the group can’t hit back, and misses its next turn, once', () => {
    const r = army(4, ALL, 30, 18);
    let f = castSpell(fight(r, { ...golems, count: 1 }), 'befuddle', 2);
    f = attack(f, 2);
    expect(f.log.map((h) => h.kind)).toEqual(['melee']); // no strike back
    f = aiMove(f); // its turn, missed
    expect([f.log.length, f.round, f.fighters[1].dizzy]).toEqual([1, 2, false]);
    f = attack(f, 2);
    expect(f.log.map((h) => h.kind)).toEqual(['melee', 'melee', 'back']);
  });

  it('after the battle, the spells’ mana leaves the stores, worked out; Rusty’s strengths never counted them', () => {
    const r = army(9, ALL, 30, 18), plain = army(9, [], 30, 18);
    expect(scout(r, golems, 1).armyText).toBe(scout(plain, golems, 1).armyText);
    let f = castSpell(fight(r), 'thornskin');
    f = castSpell(runFoes(skip(f)), 'rally');
    const out = afterFight(r, ruler(), autoFight(f), golems, { x: 4, y: 5 });
    expect(out.realm.magic!.mana).toBe(12);
    expect(out.lines.at(-1)).toBe('🔮 You cast Thornskin and Rally: 30 − 6 − 12 = 12 mana.');
    const quiet = afterFight(r, ruler(), autoFight(fight(r)), golems, { x: 4, y: 5 });
    expect(quiet.realm.magic!.mana).toBe(30); // Auto-battle casts nothing
  });
});

describe('saves with magic', () => {
  it('upgrades older saves with fresh magic, and turns away broken magic', () => {
    const { magic: _m, ...old } = founded();
    expect(upgradeRealm(old as Realm).magic).toEqual(newMagic());
    const r = founded();
    expect(realmProblem(withMagic(r, { known: ['fireball' as SpellId] }))).toBe('magic');
    expect(realmProblem({ ...r, towns: [{ ...r.towns[0], enchants: ['thornskin' as SpellId] }] })).toBe('magic');
    expect(realmProblem(withMagic(r, { charging: { spell: 'busy-hands', town: 0, need: 12, done: 4, was: 0, quick: true } }))).toBeNull();
    for (const s of SPELLS) expect(spell(s.id)!.text.length).toBeGreaterThan(30);
  });
});

describe('the batteries (M5) [Sean 12/30, 10:28 PM]', () => {
  const S = { n: 20, mana: 8, lore: 6, cast: 6 };
  it('show each share as a decimal in hundredths, the same amount as its fraction', () => {
    expect([asDecimal(7, 20), asDecimal(3, 10), asDecimal(1, 2), asDecimal(20, 20), asDecimal(0, 4), asDecimal(1, 20), asDecimal(3, 4)]).toEqual(['0.35', '0.30', '0.50', '1.00', '0.00', '0.05', '0.75']);
    for (const n of PIECES) for (let k = 0; k <= n; k++) expect(Q.dec(asDecimal(k, n)).eq(Q.of(k, n)), `${k}/${n}`).toBe(true);
  });
  it('“if you maxed out your lore… 1.00, it would automatically set the others to 0.00”', () => { expect(pour(S, 'lore', 20)).toEqual({ n: 20, mana: 0, lore: 20, cast: 0 }); });
  it('“going to 0 Lore would evenly distribute what was being sent to that battery to the others”', () => { expect(pour(S, 'lore', 0)).toEqual({ n: 20, mana: 11, lore: 0, cast: 9 }); });
  it('always hold one whole, whatever is slid where, and go back the way they came', () => {
    for (const n of PIECES) for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) for (const s of ['mana', 'lore', 'cast'] as const) for (let k = -1; k <= n + 1; k++) {
      const was = { n, mana: a, lore: b, cast: n - a - b }, x = pour(was, s, k);
      expect(x.mana + x.lore + x.cast).toBe(n); expect(Math.min(x.mana, x.lore, x.cast)).toBeGreaterThanOrEqual(0); expect(x[s]).toBe(Math.max(0, Math.min(n, k)));
    }
    expect(pour(S, 'cast', 6)).toEqual(S);
  });
  it('bring older magic up to 20 Power a town: the same shares as near as twentieths go, and nothing worth less', () => {
    const old = { ...founded(), magic: { ...newMagic(), v: undefined, split: { n: 3, mana: 1, lore: 1, cast: 1 }, mana: 20, lore: 10, research: 'busy-hands' as const, known: ['bountiful-earth' as const], charging: { spell: 'bountiful-earth' as const, town: 0, need: 12, done: 8, was: 4, quick: true } } };
    expect(realmProblem(old)).toBeNull();
    const m = upgradeRealm(old).magic!;
    expect(m.split).toEqual({ n: 20, mana: 7, lore: 7, cast: 6 });
    expect([m.mana, m.lore, m.charging!.need, m.charging!.done, m.v]).toEqual([35, 15, 18, 12, 2]);
    expect(realmProblem(upgradeRealm(old))).toBeNull();
    expect(upgradeRealm(upgradeRealm(old)).magic).toEqual(m);
  });
});

describe('the world spells (M5) [Sean 12/30, 11:29 PM: "a week to charge for an empire of six towns, some with wizard towers… tons of mana per turn"]', () => {
  const six = (built: string[], n = 6): Realm => ({ ...founded(), towns: Array.from({ length: n }, (_, k) => ({ ...founded().towns[0], x: k * 9, built: ['hall', ...(k < 3 ? built : [])] as never })) });
  it('take 7 nights with six towns, three towers and the potion right', () => {
    for (const s of SPELLS.filter((x) => x.kind === 'global')) {
      const r = startCast({ ...six(['tower']), magic: { ...newMagic(), known: [s.id], mana: 500, research: 'busy-hands' } }, ruler(), s.id, 0, true), c = r.magic!.charging!;
      expect(Math.ceil((c.need - c.done) / powerDay(r, ruler()).charge), s.name).toBe(7);
      expect(s.upkeep! / powerDay(r, ruler()).mana, `${s.name}'s bite out of the mana a day`).toBeGreaterThan(0.6);
    }
  });
  it('Moonlit Roads: the ruler steps from town to town in a blink, and only from a town', () => {
    const r: Realm = { ...six([]), magic: { ...newMagic(), globals: ['moonlit-roads'] }, movesLeft: 0 }, t = r.towns[2];
    expect(gateProblem({ ...r, magic: newMagic() }, 2)).toBeUndefined();
    expect(gateProblem({ ...r, hero: { x: r.towns[0].x + 1, y: r.towns[0].y } }, 2)).toMatch(/Walk your ruler into any of your towns/);
    const x = stepThrough({ ...r, hero: { x: r.towns[0].x, y: r.towns[0].y } }, 2);
    expect([x.realm.hero, x.realm.movesLeft]).toEqual([{ x: t.x, y: t.y }, 0]);
  });
  it('Aurora Ward: the ring hits a town’s strongest attackers every round, and Rusty counts it', () => {
    const r: Realm = { ...founded(), towns: [{ ...founded().towns[0], garrison: slotsFrom({ drone: 2 }).slots }] }, w = { ...r, magic: { ...newMagic(), globals: ['aurora-ward' as const] } };
    expect([defenders(r, ruler(), 0).gate.charm, defenders(w, ruler(), 0).gate.charm?.each]).toEqual([undefined, AURORA]);
    expect(defenders(w, ruler(), 0).sum.total.sub(defenders(r, ruler(), 0).sum.total).toDecimal(1)).toBe(AURORA);
    expect(SUMMER).toBe(2);
  });
});

describe('Doom Bolt (M5) [Sean 12/30, 11:32 PM: "an elite combat damage spell"]', () => {
  it('hits one group for 30.0, once a battle for a realm of four towns', () => {
    const m: Monster = { id: 1, kind: 'lair', unit: 'newt', count: 9, x: 5, y: 5 }, f0 = { ...startFight({ seed: 77, army: slotsFrom({ drone: 4 }).slots, fights: () => true, monster: m, magic: { known: ['doom-bolt', 'lightning'], casting: 24, mana: 40 } }), luck: { good: 0, bad: 0 } };
    const f = castSpell(f0, 'doom-bolt', 2);
    expect(f.log[0]).toMatchObject({ kind: 'bolt', spell: 'doom-bolt', total: DOOM });
    expect(hitMath(f, f.log[0])).toMatchObject({ single: 'Doom Bolt', flair: { word: 'KA-DOOOOM!' } });
    expect(battleStory(f)[0].text).toContain('🌩️ Doom Bolt! A gigantic bolt crashes down on the Marsh Newts. Casting left: 24 − 24 = 0.');
    expect(castingLeft(f)).toBe(0);
  });
});
