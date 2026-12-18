import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { newSkillState } from '../src/math/ladder';
import type { RulerChoice } from '../src/game/data';
import { COLS, ROWS, distance, idx, makeIsland, neighbors, reachable, terrainAt } from '../src/game/island';
import { BUILDINGS, build, buildDays, buildProblem, claimSite, coins, daysToHarvest, endDay, foundTown, foundingProblem, goldOf, harvest, islandOf, isClaimed, moveSeedling, moveWalker, newRealm, realmProblem, seedlingMoves, siteAt, sites, upgradeRealm, walkerMoves, type Realm } from '../src/game/realm';
import { sitesOf, distance as hexDistance, terrainAt as tAt } from '../src/game/island';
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

  it('pays exact gold for buildings, one start a day, and checks what each one needs', () => {
    let r = founded();
    r = build(r, ruler(), 0, 'farm', false);
    expect(goldOf(r).toDecimal(2)).toBe('3.50');
    expect(r.wood).toBe(1);
    const lumber = BUILDINGS.find((b) => b.id === 'lumber')!, market = BUILDINGS.find((b) => b.id === 'market')!;
    expect(buildProblem(r, r.towns[0], BUILDINGS[1])).toMatch(/Being built\. It opens on day 3/);
    if (!buildProblem({ ...r, lastBuilt: 0 }, r.towns[0], lumber)) expect(buildProblem(r, r.towns[0], lumber)).toMatch(/One new building a day/);
    r = endDay(r, ruler()).realm;
    expect(buildProblem(r, r.towns[0], market)).toMatch(/Not enough gold or wood or stone/);
  });

  it('takes days to build: a right foundation and Master Builder each take one off, never below 1', () => {
    const plain = ruler(), mb = ruler(['master-builder', 'sage', 'beloved']);
    expect([buildDays(plain, 'farm', false), buildDays(plain, 'farm', true), buildDays(plain, 'quarry', false), buildDays(plain, 'quarry', true)]).toEqual([2, 1, 3, 2]);
    expect([buildDays(mb, 'farm', true), buildDays(mb, 'market', false), buildDays(mb, 'market', true)]).toEqual([1, 2, 1]);
    let r = build(founded(), plain, 0, 'farm', false);
    r = endDay(r, plain).realm;
    expect(r.towns[0].built).toEqual(['hall']);
    r = endDay(r, plain).realm;
    expect(r.towns[0].built).toEqual(['hall', 'farm']);
    expect(r.works).toEqual([]);
    expect(r.news).toContain('The farm in Clover Hollow is finished.');
    const quick = endDay(build(founded(), plain, 0, 'farm', true), plain).realm;
    expect(quick.towns[0].built).toContain('farm');
  });

  it('brings in goods at the end of each day, and Harvest Day every 7th day', () => {
    let r = build(founded(), ruler(), 0, 'farm', true); // opens on day 2
    for (let d = 1; d < 7; d++) r = endDay(r, ruler()).realm;
    expect(r.day).toBe(7);
    expect(r.food).toBe(4 + 1 + 5 * 4); // the hall alone on day 1, then hall and farm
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

describe('the ruler on the map, and resource spots', () => {
  it('puts the ruler in the new town with a full day of moves; the ruler can walk into towns', () => {
    const r = founded();
    expect(r.seedling).toBeNull();
    expect(r.hero).toEqual({ x: r.towns[0].x, y: r.towns[0].y });
    expect(r.movesLeft).toBe(3);
    const step = [...walkerMoves(r)].find(([, c]) => c === 1)!;
    const moved = moveWalker(r, ruler(), { x: step[0] % COLS, y: Math.floor(step[0] / COLS) });
    expect(moved.movesLeft).toBe(2);
    expect(walkerMoves(moved).get(r.towns[0].y * COLS + r.towns[0].x)).toBe(1);
    expect(endDay(moved, ruler()).realm.movesLeft).toBe(3);
  });

  it('places two sawmills in forests and two stone pits in hills, away from the start and each other', () => {
    for (const seed of [11, 202, 3003, 40004, 1766070000]) {
      const isl = makeIsland(seed), ss = sitesOf(isl);
      expect(ss.filter((s) => s.kind === 'sawmill').every((s) => tAt(isl, s) === 'forest')).toBe(true);
      expect(ss.filter((s) => s.kind === 'pit').every((s) => tAt(isl, s) === 'hills')).toBe(true);
      expect(ss.length).toBeGreaterThanOrEqual(3);
      for (const s of ss) expect(hexDistance(s, isl.start)).toBeGreaterThanOrEqual(3);
      expect(sitesOf(isl)).toEqual(ss);
    }
  });

  it('claims a spot the ruler stands on; any answer claims it, a right one adds the bonus; claimed spots bring in goods', () => {
    const r0 = founded(), s = sites(r0)[0];
    const at = { ...r0, hero: { x: s.x, y: s.y } };
    expect(siteAt(at, at.hero)).toEqual(s);
    const missed = claimSite(at, false), right = claimSite(at, true);
    expect(isClaimed(missed.realm, s) && isClaimed(right.realm, s)).toBe(true);
    const key = s.kind === 'sawmill' ? 'wood' : 'stone';
    expect(right.realm[key] - missed.realm[key]).toBe(s.kind === 'sawmill' ? 4 : 2);
    expect(() => claimSite(right.realm, true)).toThrow();
    const next = endDay(missed.realm, ruler()).realm;
    expect(next[key] - missed.realm[key]).toBe(s.kind === 'sawmill' ? 2 : 1);
  });

  it('upgrades a realm saved before the ruler walked the map', () => {
    const r = founded();
    const { hero: _h, works: _w, lastBuilt: _l, claimed: _c, ...old } = r;
    const up = upgradeRealm(old as unknown as Realm);
    expect(up.hero).toEqual({ x: r.towns[0].x, y: r.towns[0].y });
    expect([up.works, up.lastBuilt, up.claimed]).toEqual([[], 0, []]);
    expect(realmProblem(old)).toBeNull();
  });
});

describe('saves with a realm', () => {
  const save = (realm?: Realm): SaveData => ({ v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler: ruler(), day: realm?.day ?? 1, ...(realm ? { realm } : {}) });

  it('round-trips a realm through a save code, a week in, and stays small', async () => {
    let r = build(founded(), ruler(), 0, 'farm', false);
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
