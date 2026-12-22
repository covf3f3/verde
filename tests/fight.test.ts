import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { slotsFrom, type Monster, type Slots } from '../src/game/army';
import { FIELD_COLS, active, aiMove, alive, attack, autoFight, canHit, canShoot, fieldKey, fighter, foeStacks, healthOf, hitWords, moveTo, reach, retreat, runFoes, skip, startFight, wait, waitProblem, type Fight } from '../src/game/fight';
import { afterFight } from '../src/game/battle';
import { foundTown, goldOf, newRealm, type Realm } from '../src/game/realm';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'sharp-ear', 'keen-eye'] };
const army = (a: Record<string, number>): Slots => slotsFrom(a).slots;
const golems = (count: number): Monster => ({ id: 9, kind: 'lair', unit: 'golem', count, x: 5, y: 5 });
const noLuck = (f: Fight): Fight => ({ ...f, luck: { good: 0, bad: 0 } });
const start = (a: Slots, m: Monster, extra: Partial<Parameters<typeof startFight>[0]> = {}) => noLuck(startFight({ seed: 77, army: a, fights: () => true, monster: m, ...extra }));

describe('the field and turns (M2a) [Sean 12/19: HoMM’s 2D side view]', () => {
  it('puts the army’s slots down the left column, in order, and splits the monsters on the right', () => {
    const a: Slots = [{ unit: 'drone', count: 4 }, null, { unit: 'wolf', count: 2 }, null, null, null, null];
    const f = start(a, { ...golems(7), unit: 'newt' });
    expect(f.fighters.filter((x) => x.side === 'army').map((x) => [x.x, x.y])).toEqual([[0, 0], [0, 2]]);
    expect(foeStacks(7)).toEqual([3, 2, 2]);
    expect(f.fighters.filter((x) => x.side === 'foe').map((x) => [x.x, x.y, x.count])).toEqual([[FIELD_COLS - 1, 1, 3], [FIELD_COLS - 1, 3, 2], [FIELD_COLS - 1, 5, 2]]);
    // fastest first: Drone Fighters 6 and Thistle Wolves 6 (the army), then the newts (5)
    expect(f.queue.map((id) => fighter(f, id).unit)).toEqual(['drone', 'wolf', 'newt', 'newt', 'newt']);
    expect(start(a, golems(3)).fighters.filter((x) => x.side === 'foe').map((x) => x.count)).toEqual([1, 1, 1]); // each Rock Golem stands alone
  });

  it('lets fliers go anywhere empty, and walkers only as far as their speed', () => {
    const f = start(army({ drone: 2, wolf: 2 }), { ...golems(3), unit: 'newt' });
    expect(reach(f, fighter(f, 1)).size).toBe(77 - 3); // every hex but the 3 stacks
    const wolfReach = reach(f, fighter(f, 2));
    expect(Math.max(...wolfReach.values())).toBe(6);
    expect(wolfReach.has(fieldKey({ x: 9, y: 3 }))).toBe(false); // 9 hexes off
  });
});

describe('hits: exact shown work, health and striking back', () => {
  it('works out each hit: count × damage each, knocking out whole units and leaving the top one hurt', () => {
    let f = start(army({ drone: 6 }), golems(2)); // 6 × 1.5 = 9.0 against a golem of 15 health (each stands alone)
    f = attack(f, 2);
    const h = f.log[0];
    expect([h.count, h.each, h.total, h.dmg, h.ko, h.left]).toEqual([6, '1.5', '9.0', '9.0', 0, 1]);
    expect(healthOf(fighter(f, 2)).toDecimal(1)).toBe('6.0'); // 15 − 9.0
    expect(hitWords(f, h)).toBe('🐝 6 Drone Fighters: 6 × 1.5 = 9.0. No Rock Golems knocked out.');
    // the golem struck back once: 1 × 2.5 = 2.5 against 6 drones of 6 health: none out, the top one hurt
    expect(f.log[1]).toMatchObject({ kind: 'back', total: '2.5', ko: 0, left: 6 });
    expect(fighter(f, 1).hurt).toBe(Q.dec('2.5').toJSON());
  });

  it('strikes back only once a round', () => {
    let f = start([{ unit: 'drone', count: 3 }, { unit: 'drone', count: 3 }, null, null, null, null, null], golems(3));
    f = attack(f, 3); // the first stack hits, the golems strike back
    f = attack(f, 3); // the second stack hits: no strike back this round
    expect(f.log.map((h) => h.kind)).toEqual(['melee', 'back', 'melee']);
  });

  it('a lucky hit is × 1.5 and an unlucky one × 0.5, and says so', () => {
    const base = start(army({ drone: 4 }), golems(2));
    const lucky = attack({ ...base, luck: { good: 12, bad: 0 } }, 2).log[0];
    const unlucky = attack({ ...base, luck: { good: 0, bad: 12 } }, 2).log[0];
    expect([lucky.dmg, unlucky.dmg]).toEqual(['9.0', '3.0']); // 4 × 1.5 = 6.0
    expect(hitWords(base, lucky)).toContain('Lucky hit! 6.0 × 1.5 = 9.0.');
    // Rare: about 1 hit in 12 is lucky and 1 in 12 unlucky, from the seed [Sean 12/19].
    const hits = Array.from({ length: 600 }, (_, k) => attack(startFight({ seed: k + 1, army: army({ drone: 4 }), fights: () => true, monster: golems(2) }), 2).log[0].luck);
    const good = hits.filter((x) => x === 'good').length, bad = hits.filter((x) => x === 'bad').length;
    expect(good).toBeGreaterThan(25); expect(good).toBeLessThan(80);
    expect(bad).toBeGreaterThan(25); expect(bad).toBeLessThan(80);
  });

  it('shooters shoot from anywhere, but strike a neighbor at half strength [Sean 12/19]', () => {
    let f = start(army({ squirrel: 4 }), golems(2));
    const me = active(f)!;
    expect(canShoot(f, me)).toBe(true);
    f = attack(f, 2);
    expect(f.log[0]).toMatchObject({ kind: 'shot', total: '6.0', dmg: '6.0', half: false });
    expect(f.log).toHaveLength(1); // nobody strikes back at a shot
    // a golem next to the squirrels: no more shooting, only that neighbor, at half
    const g2: Fight = { ...f, fighters: f.fighters.map((x) => (x.id === 2 ? { ...x, x: 1, y: 0 } : x)), queue: [1] };
    expect(canShoot(g2, fighter(g2, 1))).toBe(false);
    const up = attack(g2, 2);
    expect(up.log.at(-2)).toMatchObject({ kind: 'melee', total: '6.0', dmg: '3.0', half: true });
    expect(hitWords(up, up.log.at(-2)!)).toContain('Up close, a shooter strikes at half: 3.0.');
  });

  it('Rally adds 0.5 a unit; Thornskin’s thorns hit back; the ruler’s blade strikes each round', () => {
    const f = start(army({ drone: 4 }), golems(2), { rally: true, thorns: '2.0', ruler: { label: 'Starsteel Blade', dmg: '2.0' } });
    expect(f.log[0]).toMatchObject({ kind: 'ruler', total: '2.0' }); // round 1 opens with the ruler's strike
    const hit = attack(f, 2).log[1];
    expect([hit.each, hit.total]).toEqual(['2.0', '8.0']); // (1.5 + 0.5) × 4
    let g = attack(f, 2);
    g = runFoes(g);
    expect(g.log.some((h) => h.kind === 'thorns' && h.total === '2.0')).toBe(true);
  });
});

describe('waiting [Sean 12/22: "tactically allow an opponent to close so that the player can get the first hit in"]', () => {
  it('puts a turn off until everyone who hasn’t waited has gone, once a round; the last to wait goes first', () => {
    const f = start(army({ drone: 2, wolf: 2 }), { ...golems(4), unit: 'mushroom' }); // drones 6, wolves 6, then the mushrooms (5)
    const kinds = (x: Fight) => x.queue.map((id) => fighter(x, id).unit);
    expect(kinds(f)).toEqual(['drone', 'wolf', 'mushroom', 'mushroom']);
    let g = wait(f);
    expect(kinds(g)).toEqual(['wolf', 'mushroom', 'mushroom', 'drone']);
    g = wait(g);
    expect(kinds(g)).toEqual(['mushroom', 'mushroom', 'wolf', 'drone']); // the wolves waited last, so they go first
    g = runFoes(g);
    expect(active(g)!.unit).toBe('wolf');
    expect(waitProblem(g)).toMatch(/already waited/);
    expect(() => wait(g)).toThrow();
    g = skip(skip(g));
    expect([g.round, g.waited, waitProblem(g)]).toEqual([2, [], null]); // a new round: everyone can wait again
  });

  it('lets slow monsters walk up, so the army lands the first hit', () => {
    const f = start(army({ wolf: 4 }), { ...golems(2), unit: 'mushroom' }); // 10 hexes apart: neither side reaches in round 1
    const rush = runFoes(aiMove(f)), held = runFoes(wait(f));
    expect(fighter(rush, rush.log[0].by!).unit).toBe('mushroom'); // the wolves ran out, and the mushrooms hit first
    expect(held.log).toHaveLength(0);
    expect(attack(held, 2).log[0]).toMatchObject({ by: 1, kind: 'melee' });
  });

  it('can’t wait when nobody is left to go first', () => {
    const f = start(army({ mushroom: 2 }), { ...golems(4), unit: 'wolf' });
    const g = runFoes(f);
    expect(active(g)!.unit).toBe('mushroom');
    expect(waitProblem(g)).toMatch(/Everyone else has gone/);
  });
});

describe('the monsters, auto-battle and the end', () => {
  it('monsters play their own turns; auto-battle plays to the end, the same every time', () => {
    const f = startFight({ seed: 5, army: army({ drone: 6 }), fights: () => true, monster: golems(4) });
    const a = autoFight(f), b = autoFight(f);
    expect(a.over).not.toBeNull();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const weak = autoFight(startFight({ seed: 5, army: army({ drone: 1 }), fights: () => true, monster: golems(6) }));
    expect(weak.over).toBe('lost');
    const strong = autoFight(startFight({ seed: 5, army: army({ drone: 9, squirrel: 9 }), fights: () => true, monster: { ...golems(2), unit: 'mushroom' } }));
    expect(strong.over).toBe('won');
  });

  it('moving ends a turn; skipping passes it on; a new round follows the last stack', () => {
    let f = start(army({ wolf: 2 }), golems(2));
    f = moveTo(f, { x: 3, y: 0 });
    expect(fighter(f, 1)).toMatchObject({ x: 3, y: 0 });
    expect(active(f)!.side).toBe('foe');
    f = runFoes(f);
    expect([f.round, active(f)!.id]).toEqual([2, 1]);
    f = skip(f);
    expect(active(f)!.side).toBe('foe');
    expect(() => moveTo(start(army({ wolf: 2 }), golems(2)), { x: 10, y: 0 })).toThrow();
    expect(canHit(f, fighter(f, 1), fighter(f, 1))).toBeNull();
  });

  it('after a battle: survivors stay, the knocked-out go home to the recruits, and the realm gets the treasure', () => {
    const r0 = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
    const m = { ...golems(2), x: r0.towns[0].x + 1, y: r0.towns[0].y };
    const r: Realm = { ...r0, army: army({ drone: 6 }), monsters: [m], towns: [{ ...r0.towns[0], built: ['hall', 'dwelling'], recruits: 2 }] };
    const f = autoFight(startFight({ seed: 3, army: r.army, fights: () => true, monster: m }));
    const lost = 6 - (f.fighters[0].count);
    const out = afterFight(r, ruler, f, m, { x: r0.towns[0].x, y: r0.towns[0].y });
    expect(out.realm.army[0]?.count ?? 0).toBe(6 - lost);
    expect(out.realm.towns[0].recruits).toBe(Math.min(9, 2 + lost));
    if (f.over === 'won') {
      expect(goldOf(out.realm).sub(goldOf(r)).toDecimal(2)).toBe('3.50');
      expect(out.realm.monsters[0].done).toBe(true);
    }
    const ran = afterFight(r, ruler, retreat(start(r.army, m)), m, { x: r0.towns[0].x + 2, y: r0.towns[0].y });
    expect(ran.realm.hero).toEqual({ x: r0.towns[0].x, y: r0.towns[0].y });
    expect(ran.realm.monsters[0].count).toBe(2);
    expect(alive(start(r.army, m)).length).toBe(3); // the army and 2 golems, each alone
  });
});
