/** Which side a group strikes from, the way it goes there, and how it moves (M3y) [Sean 12/28]. */
import { describe, expect, it } from 'vitest';
import { slotsFrom, UNITS, type UnitId } from '../src/game/army';
import { attack, fieldNeighbors, fighter, othersHit, pathTo, reach, runTo, sideWords, startFight, strikeFrom, strikeSpot, type Fight } from '../src/game/fight';
import { distance } from '../src/game/island';
import { STRIKE, facings, flight, gaitOf, hops, knocked, lob, loose, strike, toward, tripMs } from '../src/game/motion';

const start = (army: Record<string, number>, unit: UnitId, count: number): Fight => ({ ...startFight({ seed: 5, army: slotsFrom(army).slots, fights: () => true, monster: { id: 9, kind: 'lair', unit, count, x: 5, y: 5 } }), luck: { good: 0, bad: 0 } });
const place = (f: Fight, spots: Record<number, [number, number]>, turn: number): Fight => ({ ...f, fighters: f.fighters.map((x) => (spots[x.id] ? { ...x, x: spots[x.id][0], y: spots[x.id][1] } : x)), queue: [turn, ...f.queue.filter((x) => x !== turn)] });

describe('picking a side', () => {
  it('a group already beside an enemy can stay put or go round to any side it can reach', () => {
    const f = place(start({ beetle: 2 }, 'golem', 1), { 1: [4, 3], 2: [5, 3] }, 1), me = fighter(f, 1), t = fighter(f, 2), all = strikeFrom(f, me, t);
    expect(all[0]).toEqual({ x: 4, y: 3 }); // staying put comes first
    expect(all.length).toBe(6);
    expect(all.every((h) => distance(h, t) === 1)).toBe(true);
  });
  it('but not one held by roots, and not a shooter pressed up close', () => {
    const f = place(start({ beetle: 2 }, 'golem', 1), { 1: [4, 3], 2: [5, 3] }, 1), held = { ...f, fighters: f.fighters.map((x) => (x.id === 1 ? { ...x, rooted: true } : x)) };
    expect(strikeFrom(held, fighter(held, 1), fighter(held, 2))).toEqual([{ x: 4, y: 3 }]);
    const s = place(start({ squirrel: 2 }, 'golem', 1), { 1: [4, 3], 2: [5, 3] }, 1);
    expect(strikeFrom(s, fighter(s, 1), fighter(s, 2))).toEqual([{ x: 4, y: 3 }]);
  });
  it('a Rhino Beetle that goes round can line up two; Auto-battle and the monsters leave that to the student', () => {
    // Two golems side by side; the beetle stands above the first. From its left, the horn goes through to the second.
    const f = place(start({ beetle: 2 }, 'golem', 2), { 1: [5, 2], 2: [5, 3], 3: [6, 3] }, 1), me = fighter(f, 1), t = fighter(f, 2);
    expect(distance(me, t)).toBe(1);
    expect(strikeSpot(f, me, t)).toEqual({ x: 5, y: 2 }); // on its own, it stays
    const lined = strikeFrom(f, me, t).find((h) => othersHit(f, me, t, h).length)!;
    expect(lined).toEqual({ x: 4, y: 3 });
    const hits = attack(f, 2, lined).log.filter((h) => h.by === 1).map((h) => h.on);
    expect(hits).toEqual([2, 3]);
    expect(attack(f, 2).log.filter((h) => h.by === 1).map((h) => h.on)).toEqual([2]);
  });
  it('names all six sides', () => {
    const t = { x: 5, y: 3 };
    expect(fieldNeighbors(t).map((h) => sideWords(h, t)).sort()).toEqual(['left', 'lower left', 'lower right', 'right', 'upper left', 'upper right']);
    const e = { x: 5, y: 2 };
    expect(new Set(fieldNeighbors(e).map((h) => sideWords(h, e))).size).toBe(6);
  });
});

describe('the way there', () => {
  it('goes hex by hex round whoever’s in the way, in as many steps as the rules count', () => {
    const f = place(start({ marauder: 1, badger: 3 }, 'golem', 2), { 1: [5, 3], 2: [4, 2], 3: [6, 3], 4: [6, 4] }, 1), me = fighter(f, 1), taken = f.fighters.filter((x) => x.id !== 1).map((x) => `${x.x},${x.y}`);
    let trips = 0;
    for (const k of reach(f, me).keys()) {
      const to = { x: k % 11, y: Math.floor(k / 11) }, way = pathTo(f, me, to);
      expect(way[0]).toEqual({ x: 5, y: 3 }); expect(way.at(-1)).toEqual(to);
      expect(way.length).toBe(runTo(f, me, to) + 1);
      way.slice(1).forEach((h, n) => { expect(distance(h, way[n])).toBe(1); expect(taken).not.toContain(`${h.x},${h.y}`); });
      trips++;
    }
    expect(trips).toBeGreaterThan(40);
  });
  it('a flier goes straight over', () => {
    const f = place(start({ drone: 4 }, 'golem', 1), { 1: [0, 3], 2: [5, 3] }, 1);
    expect(pathTo(f, fighter(f, 1), { x: 6, y: 3 })).toEqual([{ x: 0, y: 3 }, { x: 6, y: 3 }]);
  });
});

describe('how it moves (motion.ts)', () => {
  const sound = (ks: Keyframe[]) => { const at = ks.map((k) => k.offset).filter((x): x is number => typeof x === 'number'); expect(at).toEqual([...at].sort((a, b) => a - b)); expect(new Set(at).size).toBe(at.length); for (const x of at) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); } };
  it('every movement plays in order and ends with the unit back on its feet', () => {
    const d = toward(3, -4);
    expect(d).toEqual([0.6, -0.8]);
    for (const ks of [...[1, 2, 5, 8].flatMap((n) => (['step', 'stomp', 'crawl', 'bound'] as const).map((g) => hops(g, n))), flight(6), strike(d), knocked(d, 1), loose(d), lob(300, false)]) { sound(ks); expect(ks.at(-1)!.translate).toBe('0 0'); }
  });
  it('every unit has a way of going, and no trip on the field takes over a second and three quarters', () => {
    for (const [id, u] of Object.entries(UNITS)) { const g = gaitOf(id as UnitId, !!u.flies); expect(g === 'fly').toBe(!!u.flies); expect(tripMs(g, u.flies ? 10 : u.speed ?? 3), id).toBeLessThan(1750); }
    expect(STRIKE.wind).toBeLessThan(STRIKE.lands);
  });
  it('a walker turns when it’s really going the other way, not at every zigzag of the rows', () => {
    expect(facings([0, 35, 0, 35, 0], 1, 70)).toEqual([1, 1, 1, 1]); // straight up the field
    expect(facings([0, 35, 105, 140, 105], 1, 70)).toEqual([1, 1, 1, 1]); // round to the far side
    expect(facings([140, 70, 0], 1, 70)).toEqual([-1, -1]);
  });
});
