import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { armySize, armyStrength, countsOf, slotsFrom, type Monster } from '../src/game/army';
import { afterFight, scout } from '../src/game/battle';
import { active, aiMove, attack, autoFight, castSpell, castWords, castingLeft, runFoes, skip, spellProblem, spentOf, startFight } from '../src/game/fight';
import { battleStory, hitMath } from '../src/game/hitmath';
import { SPELLS, THORNS, spell, type SpellId } from '../src/game/spells';
import { defenders } from '../src/game/raids';
import { goHome, homeProblem, castProblem, tierWait, chooseResearch, endSpell, fightMagic, fightingArmy, movePiece, recut, researchOffers, setPieces, simplest, startCast, treeAge } from '../src/game/magic';
import { rulerTown, build, circles, circlesUsed, dayMoves, moveTroops, endDay, foodDay, foodOf, foundTown, goldOf, harvest, newMagic, newRealm, powerDay, realmProblem, setJob, townFood, townWork, magicView, upgradeRealm, upkeepOf, type MagicState, type Realm } from '../src/game/realm';

const ruler = (talents: RulerChoice['talents'] = ['green-thumb', 'sharp-ear', 'keen-eye']): RulerChoice =>
  ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const founded = (r = ruler()): Realm => foundTown(newRealm(r, 1766070000000), r, 'Clover Hollow');
const withMagic = (r: Realm, m: Partial<MagicState>): Realm => ({ ...r, magic: { ...newMagic(), ...r.magic, ...m } });
const knowing = (ids: SpellId[], mana = 100, r = founded()): Realm => withMagic(r, { known: ids, mana });
const nights = (r: Realm, n: number) => { for (let i = 0; i < n; i++) r = endDay(r, ruler()).realm; return r; };

describe('power and the split (M1p) [Sean 12/18: a fraction power split]', () => {
  it('starts with each town making 12 Power, split in thirds; Sage adds Lore', () => {
    const r = founded();
    expect(r.magic!.split).toEqual({ n: 3, mana: 1, lore: 1, cast: 1 });
    const growing = withMagic(r, { research: 'busy-hands' });
    expect(powerDay(growing, ruler())).toMatchObject({ power: 12, mana: 4, lore: 4, cast: 4, charge: 4, rest: 0 });
    expect(powerDay(growing, ruler(['sage', 'keen-eye', 'beloved'])).lore).toBe(7);
    // With nothing growing, the Lore share makes mana, so no Lore piles up out of sight (M3w) [Sean 12/28: "the bar immediately filled to 27"].
    expect(powerDay(r, ruler(['sage', 'keen-eye', 'beloved']))).toMatchObject({ mana: 8, lore: 0, rest: 4 });
    expect(nights(r, 5).magic).toMatchObject({ lore: 0, mana: 40 });
    expect(powerDay(newRealm(ruler(), 1), ruler()).power).toBe(0); // no town, no Power
  });

  it('re-cuts the bar only where every share can be cut that way, and says why not', () => {
    const m = newMagic();
    expect(recut(m, 6)).toEqual({ split: { n: 6, mana: 2, lore: 2, cast: 2 } });
    expect(recut(m, 12)).toEqual({ split: { n: 12, mana: 4, lore: 4, cast: 4 } });
    const no = recut(m, 4);
    expect('problem' in no && no.problem).toBe('Mana’s 1/3 can’t be cut into fourths. Try thirds or sixths or twelfths.');
    const halves: MagicState = { ...m, split: { n: 2, mana: 1, lore: 1, cast: 0 } };
    expect(recut(halves, 4)).toEqual({ split: { n: 4, mana: 2, lore: 2, cast: 0 } });
    expect(simplest(4, 12)).toEqual([1, 3]);
  });

  it('moves a piece from one share to another, keeping one whole; every piece size divides 12, so shares are whole', () => {
    let r = founded();
    const six = setPieces(r, 6);
    if (!('realm' in six)) throw new Error('no');
    r = movePiece(movePiece(six.realm, 'lore', 'mana'), 'cast', 'mana'); // 4/6 mana, 1/6 lore, 1/6 casting
    expect(r.magic!.split).toEqual({ n: 6, mana: 4, lore: 1, cast: 1 });
    expect(powerDay(withMagic(r, { research: 'busy-hands' }), ruler())).toMatchObject({ power: 12, mana: 8, lore: 2, cast: 2, charge: 2 });
    expect(realmProblem({ ...r, magic: { ...r.magic!, split: { n: 6, mana: 4, lore: 1, cast: 2 } } })).toBe('magic');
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
    r = nights(r, 3); // 12 Lore of 15
    expect(r.magic!.known).toEqual([]);
    expect(r.magic!.lore).toBe(12);
    r = nights(r, 1);
    expect(r.magic!.known).toEqual([offer.id]);
    expect(r.magic!.fresh).toEqual([offer.id]);
    expect(r.magic!.lore).toBe(0); // 16 of 15, and the 1 over is gone [Sean 12/30]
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
  const away = (mana = 10, more: Partial<Realm> = {}): Realm => ({ ...knowing(['homeward'], mana), hero: { x: founded().towns[0].x + 9, y: founded().towns[0].y }, movesLeft: 3, ...more });
  it('comes first in a Tree that has grown other spells, too, and never again once it’s known', () => {
    const others = researchOffers(knowing(['busy-hands'], 0)).map((s) => s.id);
    expect(others[0]).toBe('homeward');
    expect(others).toHaveLength(3);
    expect(researchOffers(knowing(['busy-hands', 'homeward'], 0)).map((s) => s.id)).not.toContain('homeward');
  });
  it('brings the ruler and the army home at once, for mana and no moves, and calls off a long walk', () => {
    const r = away(10, { goal: { x: 1, y: 1 }, army: slotsFrom({ drone: 3 }).slots }), t = r.towns[0], x = goHome(r);
    expect(x.realm.hero).toEqual({ x: t.x, y: t.y });
    expect(rulerTown(x.realm)).toBe(0);
    expect([x.realm.magic!.mana, x.realm.movesLeft, x.realm.goal]).toEqual([4, 3, undefined]);
    expect(x.realm.army).toEqual(r.army);
    expect(x.line).toBe(`🏡 The vine set your ruler down in ${t.name}. 🔮 10 − 6 = 4 mana.`);
    expect(realmProblem(x.realm)).toBeNull();
    expect(r.magic!.charging).toBeNull();
  });
  it('works while another spell charges, and says why when it can’t', () => {
    expect(homeProblem(away(10, { magic: { ...away().magic!, charging: { spell: 'busy-hands', town: 0, need: 12, done: 4, was: 0, quick: false } } }))).toBeNull();
    expect(homeProblem(away(5))).toBe('Not enough mana: Homeward Vine needs 6, and you have 5.');
    expect(homeProblem(goHome(away()).realm)).toMatch(/^Your ruler is already in /);
    expect(homeProblem({ ...away(), magic: { ...away().magic!, known: [] } })).toMatch(/isn’t in your spellbook/);
    expect(() => goHome(away(5))).toThrow();
  });
  it('brings the army to the fight when raiders are at the first town', () => {
    const r = away(10, { army: slotsFrom({ drone: 6 }).slots });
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
    let r = knowing(['busy-hands'], 10);
    expect(castProblem(knowing(['busy-hands'], 5), 'busy-hands', 0)).toBe('Not enough mana: Busy Hands needs 8, and you have 5.');
    r = startCast(r, ruler(), 'busy-hands', 0, true);
    expect(r.magic!.mana).toBe(2);
    expect(r.magic!.charging).toMatchObject({ spell: 'busy-hands', need: 12, done: 4 });
    expect(castProblem(r, 'busy-hands', 0)).toMatch(/One spell charges at a time/);
    r = nights(r, 1);
    expect(r.towns[0].enchants).toBeUndefined();
    r = nights(r, 1); // 4 + 4 + 4 = 12
    expect(r.towns[0].enchants).toEqual(['busy-hands']);
    expect(townWork(r.towns[0], false, magicView(r)).toDecimal()).toBe('6'); // 4 workers + 2
    expect(realmProblem(r)).toBeNull();
  });

  it('Bountiful Earth and Endless Summer each give every farmer 1 more food', () => {
    let r = endDay(endDay(build(founded(), ruler(), 0, 'farm', true), ruler()).realm, ruler()).realm;
    r = setJob(setJob(r, 0, 'farmer', 1), 0, 'farmer', 1);
    const base = townFood(r.towns[0], magicView(r)).makes;
    r = { ...r, towns: [{ ...r.towns[0], enchants: ['bountiful-earth'] }] };
    expect(townFood(r.towns[0], magicView(r)).makes.sub(base).toDecimal()).toBe('2');
    r = withMagic(r, { globals: ['endless-summer'] });
    expect(townFood(r.towns[0], magicView(r)).makes.sub(base).toDecimal()).toBe('4');
  });

  it('falls asleep when the mana can’t pay the upkeep, and wakes when it can; nothing is lost', () => {
    let r: Realm = { ...withMagic(founded(), { mana: 0, research: 'thornskin', split: { n: 12, mana: 0, lore: 6, cast: 6 } }), towns: [{ ...founded().towns[0], enchants: ['busy-hands' as SpellId, 'stonesong' as SpellId] }] };
    expect(upkeepOf(r)).toBe(3);
    r = nights(r, 1);
    expect(r.magic!.asleep).toBe(true);
    expect(r.news.some((n) => n.startsWith('🔮 Your magic fell asleep: it needs 3 mana a day'))).toBe(true);
    expect(townWork(r.towns[0], false, magicView(r)).toDecimal()).toBe('4'); // no Busy Hands while asleep
    expect(r.towns[0].enchants).toEqual(['busy-hands', 'stonesong']); // nothing lost
    r = nights(withMagic(r, { mana: 10 }), 1);
    expect(r.magic!.asleep).toBe(false);
    expect(r.magic!.mana).toBe(7);
  });

  it('summons drink mana, not food, and sleep with the magic', () => {
    let r = startCast(knowing(['pixies'], 6), ruler(), 'pixies', 0, false);
    r = nights(r, 3); // 12 Casting, and it needs 9
    expect(r.army[0]).toEqual({ unit: 'pixie', count: 3 });
    expect(armySize(countsOf(r.army))).toBe(3);
    expect(foodDay(r).eats.toDecimal()).toBe(foodDay(founded()).eats.toDecimal()); // pixies don't eat
    expect(upkeepOf(r)).toBe(1);
    expect(armyStrength(fightingArmy(r)).toDecimal(1)).toBe('2.4');
    expect(armyStrength(fightingArmy(withMagic(r, { asleep: true }))).toDecimal(1)).toBe('0.0');
    expect(armySize(countsOf(endSpell(r, 'pixies').army))).toBe(0);
    // Pixies kept in a garrison go home too when the spell ends.
    const kept = moveTroops(r, 0, { place: 'army', slot: 0 }, { place: 'garrison', slot: 2 }, 3);
    expect(upkeepOf(kept)).toBe(1);
    expect(countsOf(endSpell(kept, 'pixies').towns[0].garrison).pixie).toBeUndefined();
  });

  it('a right answer starts every spell a third of the way, however much Power there is (M3w)', () => {
    for (const s of SPELLS.filter((x) => x.charge)) expect((s.charge! / 3) % 1, s.name).toBe(0);
    const six: Realm = { ...founded(), towns: Array.from({ length: 6 }, (_, k) => ({ ...founded().towns[0], x: k * 9 })) };
    expect(startCast(knowing(['spirit-bear'], 40, { ...six, towns: six.towns.map((t) => ({ ...t, hall: 2 })) }), ruler(), 'spirit-bear', 0, true).magic!.charging!.done).toBe(6); // 24 before, all of it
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
    expect([realmProblem(old), upkeepOf(old), circlesUsed(old)]).toEqual([null, 10, 10]);
  });

  it('a global enchantment covers the world and waits to play its cutscene', () => {
    let r = startCast(knowing(['moonlit-roads'], 30), ruler(), 'moonlit-roads', 0, false);
    r = nights(r, 11); // 44 of 48
    expect(r.magic!.globals).toEqual([]);
    r = nights(r, 1);
    expect(r.magic!.globals).toEqual(['moonlit-roads']);
    expect(r.magic!.cutscene).toBe('moonlit-roads');
    expect(dayMoves(r, ruler())).toBe(10);
    expect(r.movesLeft).toBe(10);
    expect(castProblem(withMagic(r, { mana: 50 }), 'moonlit-roads', 0)).toMatch(/already covers the world/);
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
  const army = (n: number, ids: SpellId[], mana = 30, cast = 6): Realm => ({ ...knowing(ids, mana), army: slotsFrom({ drone: n }).slots, monsters: [golems], magic: { ...knowing(ids, mana).magic!, split: { n: 12, mana: 12 - cast, lore: 0, cast } } });
  const fight = (r: Realm, m = golems, extra: object = {}) => ({ ...startFight({ seed: 77, army: r.army, fights: () => true, monster: m, magic: fightMagic(r, ruler()), ...extra }), luck: { good: 0, bad: 0 } });

  it('the most a battle’s spells can cost is the realm’s Casting: its share of a day’s Power, over every town', () => {
    const r = army(4, ALL, 30, 6);
    expect(fightMagic(r, ruler())).toEqual({ known: ALL, casting: 6, mana: 30 });
    expect(fightMagic({ ...r, towns: [r.towns[0], r.towns[0]] }, ruler())!.casting).toBe(12); // two towns
    expect(fightMagic(army(4, ['pixies']), ruler())).toBeNull(); // no combat spell: no button
    const f = castSpell(fight(r), 'thornskin');
    expect([castingLeft(f), spentOf(f)]).toEqual([2, 4]);
    expect(spellProblem(fight(r), 'rally')).toBe('Needs 8 Casting. Yours is 6: give Casting more Power at the Lore Tree.');
    expect(spellProblem(fight(army(4, ALL, 3)), 'thornskin')).toBe('Not enough mana: it needs 4, and you have 3.');
  });

  it('a new Lore Tree’s Casting, a third of one town’s Power, is enough for Thornskin', () => {
    const r = { ...knowing(['thornskin'], 30), army: slotsFrom({ drone: 4 }).slots };
    const m = fightMagic({ ...r, magic: { ...r.magic!, split: newMagic().split } }, ruler())!;
    expect(m.casting).toBe(4);
    expect(spell('thornskin')!.mana).toBeLessThanOrEqual(m.casting);
  });

  it('one spell a round, on the army’s turn, and the stack still has its turn', () => {
    const r = army(4, ALL, 30, 12);
    let f = castSpell(fight(r), 'thornskin');
    expect(active(f)).toEqual(active(fight(r)));
    expect(spellProblem(f, 'rally')).toBe('One spell a round. Cast again in round 2.');
    expect(spellProblem(f, 'thornskin')).toBe('It’s cast already, and it lasts all battle.');
    f = runFoes(skip(f));
    expect(f.round).toBe(2);
    f = castSpell(f, 'rally');
    expect(castingLeft(f)).toBe(0);
    expect(castWords(f, f.casts[1])).toBe('🦁 Rally! 🐝 1.5 + 0.5 = 2.0 strength each. Casting left: 8 − 8 = 0.');
    expect(spellProblem(runFoes(skip(f)), 'lightning')).toBe('Needs 6 Casting. You have 0 left this battle.');
    expect(spellProblem({ ...f, queue: [f.fighters.find((x) => x.side === 'foe')!.id] }, 'lightning')).toBe('Cast on your army’s turn.');
    expect(() => castSpell(fight(r), 'lightning')).toThrow(/Pick a group/);
  });

  it('Thornskin’s thorns hit back, and Rally makes every hit bigger', () => {
    const r = army(4, ALL, 30, 12);
    expect(attack(castSpell(fight(r), 'rally'), 2).log[0]).toMatchObject({ each: '2.0', total: '8.0' });
    let f = attack(castSpell(fight(r), 'thornskin'), 2);
    f = runFoes(f);
    expect(f.log.some((h) => h.kind === 'thorns' && h.total === THORNS)).toBe(true);
  });

  it('Lightning Bolt hits one group for 10.0, with the math shown, and can win the battle', () => {
    const r = army(4, ALL, 30, 12), f = castSpell(fight(r), 'lightning', 3);
    expect(f.log[0]).toMatchObject({ by: null, on: 3, kind: 'bolt', total: '10.0', dmg: '10.0', before: '15.0', after: '5.0', left: 1 });
    expect(hitMath(f, f.log[0])).toMatchObject({ single: 'Lightning Bolt', total: '10.0', health: '15.0 − 10.0 = 5.0', factors: null });
    expect(battleStory(f).map((x) => x.text)[0]).toBe('⚡ Lightning Bolt! A bolt drops on the Rock Golems. Casting left: 12 − 6 = 6.');
    const last = castSpell(fight(r, { ...newts, count: 1 }), 'lightning', 2);
    expect([last.over, last.log[0].left]).toEqual(['won', 0]);
  });

  it('Befuddle: the group can’t hit back, and misses its next turn, once', () => {
    const r = army(4, ALL, 30, 12);
    let f = castSpell(fight(r, { ...golems, count: 1 }), 'befuddle', 2);
    f = attack(f, 2);
    expect(f.log.map((h) => h.kind)).toEqual(['melee']); // no strike back
    f = aiMove(f); // its turn, missed
    expect([f.log.length, f.round, f.fighters[1].dizzy]).toEqual([1, 2, false]);
    f = attack(f, 2);
    expect(f.log.map((h) => h.kind)).toEqual(['melee', 'melee', 'back']);
  });

  it('after the battle, the spells’ mana leaves the stores, worked out; Rusty’s strengths never counted them', () => {
    const r = army(9, ALL, 30, 12), plain = army(9, [], 30, 12);
    expect(scout(r, golems, 1).armyText).toBe(scout(plain, golems, 1).armyText);
    let f = castSpell(fight(r), 'thornskin');
    f = castSpell(runFoes(skip(f)), 'rally');
    const out = afterFight(r, ruler(), autoFight(f), golems, { x: 4, y: 5 });
    expect(out.realm.magic!.mana).toBe(18);
    expect(out.lines.at(-1)).toBe('🔮 You cast Thornskin and Rally: 30 − 4 − 8 = 18 mana.');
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
