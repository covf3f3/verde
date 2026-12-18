import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { newSkillState } from '../src/math/ladder';
import type { RulerChoice } from '../src/game/data';
import { COLS, ROWS, distance, idx, makeIsland, neighbors, reachable, terrainAt } from '../src/game/island';
import { BUILDINGS, build, buildProblem, coins, daysToHarvest, endDay, foundTown, foundingProblem, goldOf, harvest, islandOf, moveSeedling, newRealm, realmProblem, seedlingMoves, type Realm } from '../src/game/realm';
import { fromCode, toCode, type SaveData } from '../src/game/save';
import { openSkills, payout, recordMove, reportProblem, reportSkill, taxBand, taxProblem, taxStory } from '../src/game/mathmove';

const ruler = (talents: RulerChoice['talents'] = ['sage', 'sharp-ear', 'keen-eye']): RulerChoice =>
  ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });

function founded(r = ruler()): Realm {
  return foundTown(newRealm(r, 1766070000000), r, 'Clover Hollow');
}

describe('the island', () => {
  it('is the same island every time from the same seed, one piece of land, with a meadow start', () => {
    const a = makeIsland(42), b = makeIsland(42);
    expect(a.tiles).toEqual(b.tiles);
    expect(terrainAt(a, a.start)).toBe('grass');
    const land = a.tiles.map((t, i) => [t, i] as const).filter(([t]) => t !== 'water').map(([, i]) => i);
    const seen = new Set([land[0]]), todo = [land[0]];
    while (todo.length) {
      const k = todo.pop()!;
      for (const n of neighbors({ x: k % COLS, y: Math.floor(k / COLS) })) if (a.tiles[idx(n)] !== 'water' && !seen.has(idx(n))) { seen.add(idx(n)); todo.push(idx(n)); }
    }
    expect(seen.size).toBe(land.length);
    expect(a.tiles).toHaveLength(COLS * ROWS);
  });

  it('never lets the Seedling walk on water or mountains, or past its moves', () => {
    const isl = makeIsland(7);
    for (const [i, cost] of reachable(isl, isl.start, 3)) {
      const t = isl.tiles[i];
      expect(t === 'water' || t === 'mountain').toBe(false);
      expect(cost).toBeLessThanOrEqual(3);
      expect(distance(isl.start, { x: i % COLS, y: Math.floor(i / COLS) })).toBeLessThanOrEqual(3);
    }
  });
});

describe('the realm', () => {
  it('starts with a Seedling, 6 gold and some of the island in view', () => {
    const r = newRealm(ruler(), 1766070000000);
    expect(r.seedling).toEqual(islandOf(r).start);
    expect(goldOf(r).eq(Q.int(6))).toBe(true);
    expect(r.movesLeft).toBe(3);
    expect(newRealm(ruler(['wayfinder', 'sage', 'beloved']), 1766070000000).movesLeft).toBe(4);
  });

  it('starts day 1 on the island, with the report waiting behind its button; from day 2 the report comes each morning', () => {
    const r = newRealm(ruler(), 1766070000000);
    expect(r.report).toBe('later');
    expect(endDay(r, ruler()).realm.report).toBe('waiting');
  });

  it('moves the Seedling and spends its moves', () => {
    const r = newRealm(ruler(), 1766070000000);
    const [target, cost] = [...seedlingMoves(r)].find(([, c]) => c > 0)!;
    const moved = moveSeedling(r, ruler(), { x: target % COLS, y: Math.floor(target / COLS) });
    expect(moved.movesLeft).toBe(3 - cost);
    expect(() => moveSeedling(r, ruler(), { x: 0, y: 0 })).toThrow();
  });

  it('plants a town, with an extra citizen for Beloved, and keeps towns apart', () => {
    expect(founded().towns[0]).toMatchObject({ name: 'Clover Hollow', citizens: 4, built: ['hall'] });
    expect(founded(ruler(['beloved', 'sage', 'wayfinder'])).towns[0].citizens).toBe(5);
    const r = founded();
    expect(foundingProblem(r, r.towns[0])).toMatch(/too close/);
  });

  it('pays exact gold for buildings and checks what each one needs', () => {
    let r = founded();
    r = build(r, 0, 'farm');
    expect(goldOf(r).toDecimal(2)).toBe('3.50');
    expect(r.wood).toBe(1);
    const market = BUILDINGS.find((b) => b.id === 'market')!;
    expect(buildProblem(r, r.towns[0], market)).toMatch(/Not enough gold or wood or stone/);
    expect(() => build(r, 0, 'farm')).toThrow(/Already built/);
  });

  it('brings in goods at the end of each day, and Harvest Day every 7th day', () => {
    let r = build(founded(), 0, 'farm');
    for (let d = 1; d < 7; d++) r = endDay(r, ruler()).realm;
    expect(r.day).toBe(7);
    expect(r.food).toBe(4 + 6 * 4);
    expect(r.harvest).toBe('waiting');
    expect(daysToHarvest(7)).toBe(0);
    expect(daysToHarvest(8)).toBe(6);
  });

  it('on Harvest Day, adds taxes and talents exactly, and grows well-fed towns', () => {
    const r = { ...founded(ruler(['green-thumb', 'coin-keeper', 'sage'])), food: 9 };
    const h = harvest(r, ruler(['green-thumb', 'coin-keeper', 'sage']), Q.dec('3.15')).realm;
    expect(goldOf(h).toDecimal(2)).toBe('9.65'); // 6 + 3.15 + 0.5
    expect(h.towns[0].citizens).toBe(5); // 9 + 3 food >= 8 needed; 4 eaten
    expect(h.food).toBe(8);
  });

  it('shows the treasury as gold, silver and copper', () => {
    expect(coins(Q.dec('3.45'))).toEqual({ gold: 3, silver: 4, copper: 5 });
    expect(coins(Q.dec('12.07'))).toEqual({ gold: 12, silver: 0, copper: 7 });
  });
});

describe('math moves', () => {
  it('pays in full, 9/10 or half, exactly, kept to copper', () => {
    expect(payout(Q.dec('3.35'), 'first').toDecimal(2)).toBe('3.35');
    expect(payout(Q.dec('3.35'), 'helped').toDecimal(2)).toBe('3.35');
    expect(payout(Q.dec('3.35'), 'second').toDecimal(2)).toBe('3.01');
    expect(payout(Q.dec('3.35'), 'missed').toDecimal(2)).toBe('1.67');
  });

  it('keeps Harvest Day taxes in the realm\'s band at every rung', () => {
    for (let rung = 1; rung <= 5; rung++) {
      const r = { ...founded(), day: 7, skills: { mulw: { ...newSkillState(), rung } } };
      const [lo, hi] = taxBand(r);
      const p = taxProblem(r);
      const v = Q.fromJSON(p.answer.value!);
      expect(p.rung).toBe(rung);
      expect(!v.lt(lo) && !v.gt(hi), `rung ${rung}: ${p.ask}`).toBe(true);
      expect(taxStory(p)).toContain(p.spec.args[1]);
    }
  });

  it('draws the morning report from open skills, and the same day gives the same problem', () => {
    const r = founded();
    expect(openSkills()).toContain(reportSkill(r));
    expect(openSkills()).not.toContain('divd'); // closed until Lesson 17
    expect(reportProblem(r).ask).toBe(reportProblem(r).ask);
  });

  it('records outcomes on the ladder and keeps history short', () => {
    let r = founded();
    for (let i = 0; i < 60; i++) r = recordMove(r, 'pv', 'second').realm;
    expect(r.skills.pv!.history).toHaveLength(40);
    r = recordMove(r, 'cmp', 'first').realm;
    r = recordMove(r, 'cmp', 'first').realm;
    expect(r.skills.cmp!.rung).toBe(2); // placement: 2 in a row moves up
  });
});

describe('saves with a realm', () => {
  const save = (realm?: Realm): SaveData => ({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler: ruler(), day: realm?.day ?? 1, ...(realm ? { realm } : {}) });

  it('round-trips a realm through a save code, a week in, and stays small', async () => {
    let r = build(founded(), 0, 'farm');
    for (let i = 0; i < 6; i++) r = endDay(r, ruler()).realm;
    for (let i = 0; i < 40; i++) r = recordMove(r, 'mulw', i % 3 ? 'first' : 'second').realm;
    const code = await toCode(save(r));
    expect(await fromCode(code)).toEqual(save(r));
    expect(code.length).toBeLessThan(8000); // one piece in the account (9 KB per value)
  });

  it('still reads saves from before the city screens (no realm)', async () => {
    expect(await fromCode(await toCode(save()))).toEqual(save());
  });

  it('turns away a save code whose realm is broken', async () => {
    const r = founded();
    expect(realmProblem(r)).toBeNull();
    for (const bad of [{ ...r, gold: 'lots' }, { ...r, day: 0 }, { ...r, towns: [{ ...r.towns[0], built: ['castle'] }] }, { ...r, report: 'maybe' }, { ...r, seedling: { x: -1, y: 2 } }]) {
      expect(realmProblem(bad)).not.toBeNull();
      expect(await fromCode(await toCode(save(bad as Realm)))).toBeNull();
    }
  });
});
