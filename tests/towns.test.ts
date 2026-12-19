import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { COLS, distance, idx } from '../src/game/island';
import { growWanderers, slotsFrom, type Monster } from '../src/game/army';
import { rememberScouting, scout } from '../src/game/battle';
import { SEEDLING_NEEDS, TOWN_SPACING, build, endDay, exploredSet, foodOf, foundTown, foundingProblem, growSeedling, moveSprout, newRealm, plantSprout, realmProblem, seedlingProblem, sites, sproutMoves, sproutPath, upgradeRealm, type Realm } from '../src/game/realm';

const ruler = (talents: RulerChoice['talents'] = ['sage', 'sharp-ear', 'keen-eye']): RulerChoice =>
  ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });
const founded = (r = ruler()): Realm => foundTown(newRealm(r, 1766070000000), r, 'Clover Hollow');
/** Walk Seedling k out, a day at a time, until it stands where a town can be planted. */
function walkOut(r0: Realm, k = 0): Realm {
  let r = r0;
  for (let day = 0; day < 6; day++) {
    const s = r.seedlings![k];
    if (!foundingProblem(r, s)) return r;
    const far = [...sproutMoves(r, k)].map(([i, c]) => ({ h: { x: i % COLS, y: Math.floor(i / COLS) }, c }))
      .sort((a, b) => Number(!!foundingProblem(r, a.h)) - Number(!!foundingProblem(r, b.h)) || distance(b.h, r.towns[0]) - distance(a.h, r.towns[0]))[0];
    if (far.c > 0) r = moveSprout(r, ruler(), k, far.h);
    if (!foundingProblem(r, r.seedlings![k])) return r;
    r = endDay(r, ruler()).realm;
  }
  throw new Error('no spot found');
}
const big = (r = founded()): Realm => ({ ...r, towns: [{ ...r.towns[0], citizens: 7, jobs: { farmer: 3 } }], food: Q.int(10).toJSON() });

describe('Seedlings from towns (M1o) [Sean 12/18: a town of 6 or more grows one, for 2 citizens and some food]', () => {
  it('needs 6 citizens and 6 food', () => {
    expect(seedlingProblem(founded(), 0)).toMatch(/needs 6 citizens to grow a Seedling. It has 4/);
    expect(seedlingProblem({ ...big(), food: Q.int(5).toJSON() }, 0)).toMatch(/needs 6 food from the stores. They have 5/);
    expect(seedlingProblem(big(), 0)).toBeNull();
    expect(SEEDLING_NEEDS).toBe(6);
  });

  it('takes 2 citizens and 6 food, keeping farmers only as many as citizens, and starts in the town with a full day of moves', () => {
    const r = growSeedling(big(), ruler(), 0);
    expect(r.towns[0].citizens).toBe(5);
    expect(r.towns[0].jobs).toEqual({ farmer: 3 });
    expect(foodOf(r).toDecimal()).toBe('4');
    expect(r.seedlings).toEqual([{ x: r.towns[0].x, y: r.towns[0].y, moves: 8, from: 0 }]);
    const crowded = growSeedling({ ...big(), towns: [{ ...big().towns[0], citizens: 6, jobs: { farmer: 6 } }] }, ruler(), 0);
    expect(crowded.towns[0].jobs).toEqual({ farmer: 4 });
    expect(realmProblem(r)).toBeNull();
  });

  it('walks on its own moves, out of its town but never into one, and around monsters', () => {
    const r = growSeedling(big(), ruler(), 0), t = r.towns[0];
    const moves = sproutMoves(r, 0);
    expect(moves.size).toBeGreaterThan(10);
    expect(moves.has(idx(t))).toBe(true); // where it stands
    const far = [...moves].filter(([i]) => distance({ x: i % COLS, y: Math.floor(i / COLS) }, t) >= 3).sort((a, b) => a[1] - b[1])[0];
    const to = { x: far[0] % COLS, y: Math.floor(far[0] / COLS) };
    const path = sproutPath(r, 0, to);
    expect(path[0]).toEqual({ x: t.x, y: t.y });
    expect(path.at(-1)).toEqual(to);
    const moved = moveSprout(r, ruler(), 0, to);
    expect(moved.seedlings![0]).toMatchObject({ ...to, moves: 8 - far[1] });
    expect(moved.movesLeft).toBe(r.movesLeft); // the ruler's moves are the ruler's own
    expect(exploredSet(moved).size).toBeGreaterThanOrEqual(exploredSet(r).size);
    expect(sproutMoves(moved, 0).has(idx(t))).toBe(false); // can't walk back into a town
    const next = endDay(moved, ruler()).realm;
    expect(next.seedlings![0].moves).toBe(8);
  });

  it('plants a new town of 2 citizens (3 with Beloved), 8 or more hexes from others, never on a resource spot [Sean 12/18: substantially far]', () => {
    const r = growSeedling(big(), ruler(), 0), t = r.towns[0];
    expect(TOWN_SPACING).toBe(8);
    expect(() => plantSprout(r, ruler(), 0, 'Fern Gap')).toThrow(/too close to Clover Hollow, 0 hexes away. A new town needs to be at least 8 hexes/);
    const moved = walkOut(r);
    expect(distance(moved.seedlings![0], t)).toBeGreaterThanOrEqual(8);
    const two = plantSprout(moved, ruler(), 0, 'Fern Gap');
    expect(two.towns.map((x) => [x.name, x.citizens, x.built])).toEqual([['Clover Hollow', 5, ['hall']], ['Fern Gap', 2, ['hall']]]);
    expect(two.seedlings).toEqual([]);
    expect(plantSprout(moved, ruler(['beloved', 'sage', 'wayfinder']), 0, 'Fern Gap').towns[1].citizens).toBe(3);
    expect(realmProblem(two)).toBeNull();
    const s = sites(r).find((x) => distance(x, t) >= 8)!;
    expect(foundingProblem(r, s)).toMatch(/sawmill or a stone pit/);
  });

  it('builds in each town on its own, one at a time', () => {
    let r = plantSprout(walkOut(growSeedling(big(), ruler(), 0)), ruler(), 0, 'Fern Gap');
    r = { ...r, gold: Q.int(20).toJSON(), wood: 10, works: [] };
    r = build(build(r, ruler(), 0, 'farm', false), ruler(), 1, 'farm', false);
    expect(r.works.map((w) => w.town)).toEqual([0, 1]);
    r = endDay(endDay(r, ruler()).realm, ruler()).realm;
    expect(r.towns[0].built).toContain('farm'); // 5 work a day
    expect(r.towns[1].built).not.toContain('farm'); // 2 work a day
  });

  it('upgrades older saves with no Seedlings, and turns away broken ones', () => {
    const { seedlings: _s, ...old } = founded();
    expect(upgradeRealm(old as Realm).seedlings).toEqual([]);
    expect(realmProblem({ ...founded(), seedlings: [{ x: -1, y: 2, moves: 8, from: 0 }] })).toBe('seedling');
  });
});

describe('scouting the map remembers [Sean 12/18]', () => {
  it('keeps Rusty’s reading on a stack after a solved back-off, and a growing band forgets it', () => {
    const r = { ...founded(), army: slotsFrom({ drone: 2 }).slots }, m: Monster = { id: 3, kind: 'wanderer', unit: 'wolf', count: 6, x: 3, y: 3 };
    const sc = scout({ ...r, monsters: [m] }, m, 1);
    const kept = rememberScouting({ ...r, monsters: [m] }, sc);
    expect(kept.monsters[0].scouted).toEqual({ text: sc.foeText, day: r.day });
    expect(realmProblem(kept)).toBeNull();
    expect(growWanderers(kept.monsters)[0].scouted).toBeUndefined();
    const lair: Monster = { ...m, kind: 'lair', unit: 'golem', scouted: { text: '7.4', day: 3 } };
    expect(growWanderers([lair])[0].scouted).toEqual({ text: '7.4', day: 3 });
    expect(realmProblem({ ...r, monsters: [{ ...m, scouted: { text: 'lots', day: 1 } }] })).toBe('monsters');
  });
});
