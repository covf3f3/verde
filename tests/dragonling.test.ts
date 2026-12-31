/** The Dragonling (M5) [Sean 12/31, 12:48 AM: "spit a little fireball at range for free as a spell and also attack along with some better stats"]. */
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { UNITS, armyLines, armyStrength, countsOf, slotsFrom, strengthSum, type Monster, type UnitId } from '../src/game/army';
import { FIREBALL, active, aiMove, attack, autoFight, canSpit, fighter, hitWords, spit, startFight, wait, type Fight } from '../src/game/fight';
import { afterFight } from '../src/game/battle';
import { hitMath } from '../src/game/hitmath';
import { roundOf, newKit } from '../src/game/gear';
import { sumText } from '../src/game/sums';
import { foundTown, newRealm, type Realm } from '../src/game/realm';

const R: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'sharp-ear', 'keen-eye'] };
const foe = (unit: UnitId, count: number): Monster => ({ id: 9, kind: 'lair', unit, count, x: 5, y: 5 });
const start = (army: Record<string, number>, m: Monster): Fight => ({ ...startFight({ seed: 5, army: slotsFrom(army).slots, fights: () => true, monster: m }), luck: { good: 0, bad: 0 } });
const turn = (f: Fight, id: number): Fight => ({ ...f, queue: [id, ...f.queue.filter((x) => x !== id)] });

describe('the Dragonling', () => {
  it('spits a fireball at anybody, from anywhere, and still has its turn', () => {
    const f0 = turn(start({ drone: 2, dragonling: 1 }, foe('golem', 2)), 2), f = spit(f0, 4);
    expect([active(f0)!.unit, canSpit(f0)]).toEqual(['dragonling', true]);
    expect([f.log[0].kind, f.log[0].dmg, f.log[0].before, f.log[0].after]).toEqual(['fireball', FIREBALL, '15.0', '12.0']);
    expect([active(f)!.unit, canSpit(f)]).toEqual(['dragonling', false]);
    expect(() => spit(f, 4)).toThrow();
    expect(() => spit(f0, 1)).toThrow(); // not at a friend
    const g = attack(f, 4);
    expect([g.log[1].kind, g.log[1].total]).toEqual(['melee', UNITS.dragonling.strength + '']);
  });
  it('once a round: waiting doesn’t bring another, and the next round does', () => {
    const f = spit(turn(start({ dragonling: 1 }, foe('golem', 2)), 1), 2), w = wait(f);
    expect(canSpit({ ...w, queue: [1] })).toBe(false);
    expect(canSpit({ ...f, round: 2 })).toBe(true);
    expect(canSpit(turn(start({ drone: 2, dragonling: 1 }, foe('golem', 2)), 1))).toBe(false); // only on its own turn
  });
  it('takes no luck, no drill and no plan with it, and leaves the plan for the attack', () => {
    const f = spit({ ...turn(start({ dragonling: 1 }, foe('golem', 2)), 1), plan: true, skill: { attack: 2, defense: 0 }, luck: { good: 12, bad: 0 } }, 2);
    expect([f.log[0].dmg, f.plan]).toEqual([FIREBALL, true]);
  });
  it('says its math', () => {
    const f = spit(turn(start({ dragonling: 1 }, foe('golem', 2)), 1), 2), m = hitMath(f, f.log[0]);
    expect(hitWords(f, f.log[0])).toBe('🔥 Dragonling’s fireball: 1 × 3.0 = 3.0. No Rock Golems knocked out.');
    expect([m.factors!.map((x) => x.words), m.health]).toEqual([['Dragonling', 'fire'], '15.0 − 3.0 = 12.0']);
  });
  it('wins the battle when it knocks out the last one', () => {
    const f0 = turn(start({ dragonling: 1 }, foe('mushroom', 1)), 1), hurt = { ...f0, fighters: f0.fighters.map((x) => (x.id === 2 ? { ...x, hurt: Q.int(4).toJSON() } : x)) };
    expect(spit(hurt, 2).over).toBe('won');
  });
  it('is spat by itself in Auto-battle, before the attack', () => {
    const f = aiMove(turn(start({ drone: 2, dragonling: 1 }, foe('golem', 2)), 2));
    expect([f.log[0].kind, active(f)!.unit]).toEqual(['fireball', 'dragonling']);
    expect(autoFight(start({ drone: 6, dragonling: 1 }, foe('golem', 2))).log.filter((h) => h.kind === 'fireball').length).toBeGreaterThan(1);
  });
  it('Rusty counts the fireball in the army’s strength, because it lands every round', () => {
    const a = { drone: 6, dragonling: 1 };
    expect(armyStrength(a).toDecimal(1)).toBe('18.0'); // 9.0 + 6.0 + 3.0
    expect(sumText(strengthSum(a))).toContain('3.0');
    expect(armyLines(a)).toContain('🔥 1 × 3.0 = 3.0');
    expect(roundOf(a, newKit()).total.toDecimal(1)).toBe('18.0');
  });
  it('always comes home: to the nearest garrison, or it stays with the army when there’s no room', () => {
    const r0 = foundTown(newRealm(R, 1766070000000), R, 'Clover Hollow'), realm: Realm = { ...r0, hero: { x: r0.towns[0].x, y: r0.towns[0].y }, army: slotsFrom({ drone: 3, dragonling: 1 }).slots, monsters: [foe('hydra', 9)] };
    const f0 = start({ drone: 3, dragonling: 1 }, foe('hydra', 9)), f: Fight = { ...f0, over: 'lost', fighters: f0.fighters.map((x) => (x.side === 'army' ? { ...x, count: 0 } : x)) };
    const x = afterFight(realm, R, f, realm.monsters[0], realm.hero!);
    expect([countsOf(x.realm.army).dragonling, countsOf(x.realm.towns[0].garrison).dragonling]).toEqual([undefined, 1]);
    expect(x.lines.join(' ')).toContain('waits for you in Clover Hollow’s garrison');
    const full: Realm = { ...realm, towns: [{ ...realm.towns[0], garrison: Array.from({ length: 7 }, () => ({ unit: 'drone' as const, count: 1 })) }] }, y = afterFight(full, R, f, full.monsters[0], full.hero!);
    expect(countsOf(y.realm.army).dragonling).toBe(1);
  });
  it('is one of the stronger things a young realm can have, and never a joke in a grown one', () => {
    expect(armyStrength({ dragonling: 1 }).gt(armyStrength({ beetle: 1 }))).toBe(true);
    expect(armyStrength({ hornet: 1 }).gt(armyStrength({ dragonling: 1 }))).toBe(true);
  });
});
