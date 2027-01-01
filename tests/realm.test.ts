import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { newSkillState } from '../src/math/ladder';
import type { RulerChoice } from '../src/game/data';
import { COLS, ROWS, MOVE_COST, distance, idx, makeIsland, neighbors, pathTo, reachable, terrainAt } from '../src/game/island';
import * as oldIsland from '../src/game/island_v1';
import { BUILDINGS, build, daysToBuild, foodDay, foodOf, jobProblem, opensOn, percentDone, runsOutTonight, setJob, townFood, townWork, workers, buildProblem, claimSite, COIN_WORTH, coins, purse, daysToHarvest, endDay, exploredSet, foundTown, foundingProblem, goldOf, harvest, islandOf, isClaimed, moveSeedling, moveWalker, newRealm, realmProblem, seedlingMoves, siteAt, sites, upgradeRealm, walkerMoves, type Realm } from '../src/game/realm';
import { slotsFrom } from '../src/game/army';
import { sitesOf, distance as hexDistance, terrainAt as tAt } from '../src/game/island';
import { fromCode, toCode, type SaveData } from '../src/game/save';
import { dealProblem, hankPitch, offers, tallyMove, openSkills, payout, recordMove, reportSkill, taxBand, taxProblem, taxStory } from '../src/game/mathmove';
import { TRADES, marketOpen, trade, tradeProblem, tradedToday, type TradeId } from '../src/game/realm';
import { evaluate } from '../src/math/problem';

const exploredCount = (r: Realm) => exploredSet(r).size;
const ruler = (talents: RulerChoice['talents'] = ['sage', 'sharp-ear', 'keen-eye']): RulerChoice =>
  ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents });

function founded(r = ruler()): Realm {
  return foundTown(newRealm(r, 1766070000000), r, 'Clover Hollow');
}

describe('the map (M1m: one big continent, 144 × 144)', () => {
  it('is the same map every time from the same seed, one piece of land, with a meadow start', () => {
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
    expect([COLS, ROWS]).toEqual([144, 144]);
  });

  it('has sea all round, about half land, a mix of terrain, and forest and hills near the start', () => {
    for (const seed of [42, 7, 99, 1766070000]) {
      const isl = makeIsland(seed), n = (t: string) => isl.tiles.filter((x) => x === t).length;
      for (let k = 0; k < COLS; k++) for (const h of [{ x: k, y: 0 }, { x: k, y: ROWS - 1 }, { x: 0, y: k }, { x: COLS - 1, y: k }]) expect(terrainAt(isl, h)).toBe('water');
      const land = COLS * ROWS - n('water');
      expect(land / (COLS * ROWS)).toBeGreaterThan(0.4);
      expect(land / (COLS * ROWS)).toBeLessThan(0.7);
      for (const t of ['forest', 'hills', 'mountain', 'grass', 'sand']) expect(n(t)).toBeGreaterThan(0);
      const around = (t: string, r: number) => isl.tiles.some((x, i) => x === t && distance(isl.start, { x: i % COLS, y: Math.floor(i / COLS) }) <= r);
      expect(around('forest', 3) && around('hills', 4)).toBe(true);
    }
  });

  it('lets a walker reach every walkable hex from the start: mountain ranges have passes', () => {
    const isl = makeIsland(1766070000);
    const all = reachable(isl, isl.start, Infinity);
    const walkable = isl.tiles.filter((t) => Number.isFinite(MOVE_COST[t])).length;
    expect(all.size).toBe(walkable);
  });

  it('finds the cheapest path, step by step, for the walking ruler', () => {
    const isl = makeIsland(7);
    for (const [i, cost] of reachable(isl, isl.start, 8)) {
      const to = { x: i % COLS, y: Math.floor(i / COLS) }, path = pathTo(isl, isl.start, to, 8);
      expect(path[0]).toEqual(isl.start);
      expect(path.at(-1)).toEqual(to);
      for (let k = 1; k < path.length; k++) expect(distance(path[k - 1], path[k])).toBe(1);
      expect(path.slice(1).reduce((c, h) => c + MOVE_COST[terrainAt(isl, h)], 0)).toBe(cost);
    }
    expect(pathTo(isl, isl.start, { x: 0, y: 0 }, 8)).toEqual([isl.start]); // out of reach: stays put
  });

  it('never lets the Seedling walk on water or mountains, or past its moves', () => {
    const isl = makeIsland(7);
    for (const [i, cost] of reachable(isl, isl.start, 8)) {
      const t = isl.tiles[i];
      expect(t === 'water' || t === 'mountain').toBe(false);
      expect(cost).toBeLessThanOrEqual(8);
      expect(distance(isl.start, { x: i % COLS, y: Math.floor(i / COLS) })).toBeLessThanOrEqual(8);
    }
  });
});

describe('the realm', () => {
  it('starts with a Seedling, 6 gold and some of the map in view: 8 moves a day, 10 with Wayfinder', () => {
    const r = newRealm(ruler(), 1766070000000);
    expect(r.seedling).toEqual(islandOf(r).start);
    expect(r.world).toBe(3); // the closed-off continent (M5d)
    expect(goldOf(r).eq(Q.int(6))).toBe(true);
    expect(r.movesLeft).toBe(8);
    expect(newRealm(ruler(['wayfinder', 'sage', 'beloved']), 1766070000000).movesLeft).toBe(10);
    expect(exploredCount(r)).toBe(37); // 3 hexes all round
    expect(exploredCount(newRealm(ruler(['wayfinder', 'sage', 'beloved']), 1766070000000))).toBe(61); // 4 with Wayfinder
  });

  it('starts day 1 on the map with no event and no report; events take the report’s place (M1n)', () => {
    const r = newRealm(ruler(), 1766070000000);
    expect([r.report, r.event]).toEqual(['done', null]);
    expect(endDay(r, ruler()).realm.report).toBe('done');
  });

  it('moves the Seedling and spends its moves', () => {
    const r = newRealm(ruler(), 1766070000000);
    const [target, cost] = [...seedlingMoves(r)].find(([, c]) => c > 0)!;
    const moved = moveSeedling(r, ruler(), { x: target % COLS, y: Math.floor(target / COLS) });
    expect(moved.movesLeft).toBe(8 - cost);
    expect(() => moveSeedling(r, ruler(), { x: 0, y: 0 })).toThrow();
  });

  it('plants a town, with an extra citizen for Beloved, and keeps towns apart', () => {
    expect(founded().towns[0]).toMatchObject({ name: 'Clover Hollow', citizens: 4, built: ['hall'] });
    expect(founded(ruler(['beloved', 'sage', 'wayfinder'])).towns[0].citizens).toBe(5);
    const r = founded();
    expect(foundingProblem(r, r.towns[0])).toMatch(/too close/);
  });

  it('pays exact gold for buildings, builds one at a time in each town, and checks what each one needs', () => {
    let r = founded();
    r = build(r, ruler(), 0, 'farm', false);
    expect(goldOf(r).toDecimal(2)).toBe('3.50');
    expect(r.wood).toBe(1);
    const lumber = BUILDINGS.find((b) => b.id === 'lumber')!, market = BUILDINGS.find((b) => b.id === 'market')!;
    expect(buildProblem(r, r.towns[0], BUILDINGS[1])).toBe('Being built: 0% done.');
    expect(buildProblem(r, r.towns[0], lumber)).toBe('The farm is being built. Each town builds one at a time.');
    r = endDay(r, ruler()).realm;
    expect(buildProblem(r, r.towns[0], BUILDINGS[1])).toBe('Being built: 57% done.'); // 4 of 7 work
    expect(buildProblem(r, r.towns[0], market)).toMatch(/one at a time/);
    r = endDay(r, ruler()).realm;
    expect(buildProblem(r, r.towns[0], market)).toBe('Not enough yet: 4.5 − 3.5 = 1 more gold, 8 − 1 = 7 more wood, and 6 − 0 = 6 more stone.');
  });

  it('builds with the town’s work: a right foundation and Master Builder each give a day’s head start', () => {
    const plain = ruler(), mb = ruler(['master-builder', 'sage', 'beloved']), t = founded().towns[0];
    expect(townWork(t).toDecimal()).toBe('4');
    expect([daysToBuild(plain, t, 'farm', false), daysToBuild(plain, t, 'farm', true), daysToBuild(plain, t, 'quarry', false), daysToBuild(plain, t, 'quarry', true)]).toEqual([2, 1, 3, 2]);
    expect([daysToBuild(mb, t, 'farm', true), daysToBuild(mb, t, 'market', false), daysToBuild(mb, t, 'market', true)]).toEqual([1, 2, 1]);
    const started = build(founded(), plain, 0, 'farm', false);
    expect(opensOn(started, started.works[0])).toBe(3);
    expect(percentDone(started.works[0])).toBe(0);
    let r = build(founded(), plain, 0, 'farm', false);
    r = endDay(r, plain).realm;
    expect(r.towns[0].built).toEqual(['hall']);
    r = endDay(r, plain).realm;
    expect(r.towns[0].built).toEqual(['hall', 'farm']);
    expect(r.works).toEqual([]);
    expect(r.news).toContain('🔨 The farm in Clover Hollow: 4 + 3 = 7 of 7 work. It’s finished!');
    const quick = endDay(build(founded(), plain, 0, 'farm', true), plain).realm;
    expect(quick.towns[0].built).toContain('farm');
  });

  it('brings in goods at the end of each day, and Harvest Day every 7th day', () => {
    let r = build(founded(), ruler(), 0, 'farm', true); // opens on day 2
    r = endDay(r, ruler()).realm; // 4 workers make 2 food, the hall 1; they eat 4
    expect(foodOf(r).toDecimal()).toBe('4');
    r = setJob(r, 0, 'farmer', 1); // 3 workers 1.5, a farmer 2, the hall 1: 4.5 food for 4 eaters
    for (let d = 2; d < 7; d++) r = endDay(r, ruler()).realm;
    expect(r.day).toBe(7);
    expect(foodOf(r).toDecimal()).toBe('6.5'); // 4 + 5 days x 0.5
    expect(r.harvest).toBe('waiting');
    expect(daysToHarvest(7)).toBe(0);
    expect(daysToHarvest(8)).toBe(6);
  });

  it('on Harvest Day, adds taxes and talents exactly, and grows well-fed towns', () => {
    const r = { ...founded(ruler(['green-thumb', 'coin-keeper', 'sage'])), food: Q.int(9).toJSON() };
    const h = harvest(r, ruler(['green-thumb', 'coin-keeper', 'sage']), Q.dec('3.15')).realm;
    expect(goldOf(h).toDecimal(2)).toBe('9.65'); // 6 + 3.15 + 0.5
    expect(h.towns[0].citizens).toBe(5); // 9 + 3 food >= 8 needed; 4 eaten
    expect(foodOf(h).toDecimal()).toBe('8');
  });

  it('shows the treasury as platinum, gold, silver and copper, a coin for each digit [Sean 12/30: "a platinum coin that’s worth 10 gold"]', () => {
    expect(coins(Q.dec('3.45'))).toEqual({ platinum: 0, gold: 3, silver: 4, copper: 5 });
    expect(coins(Q.dec('12.07'))).toEqual({ platinum: 1, gold: 2, silver: 0, copper: 7 });
    for (let k = 0; k < 12500; k += 37) { const q = Q.of(k, 100), c = coins(q), back = (Object.keys(c) as (keyof typeof c)[]).reduce((n, x) => n.add(Q.dec(COIN_WORTH[x]).mul(Q.int(c[x]))), Q.int(0)); expect(back.eq(q), q.toDecimal()).toBe(true); expect(Math.max(c.gold, c.silver, c.copper)).toBeLessThan(10); }
    expect([purse(Q.dec('3')), purse(Q.dec('14.25')), purse(Q.dec('20.5'))].map((p) => p.map(([c, n]) => `${n} ${c}`).join(', '))).toEqual(['3 gold, 0 silver', '1 platinum, 4 gold, 2 silver, 5 copper', '2 platinum, 0 gold, 5 silver']); // copper only shows when there is some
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

  it('falls back to the rotation only among open skills', () => {
    expect(openSkills()).toContain(reportSkill(founded()));
    expect(openSkills()).not.toContain('divd'); // closed until Lesson 17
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
    expect(r.movesLeft).toBe(8);
    const step = [...walkerMoves(r)].find(([, c]) => c === 1)!;
    const moved = moveWalker(r, ruler(), { x: step[0] % COLS, y: Math.floor(step[0] / COLS) });
    expect(moved.movesLeft).toBe(7);
    expect(walkerMoves(moved).get(r.towns[0].y * COLS + r.towns[0].x)).toBe(1);
    expect(endDay(moved, ruler()).realm.movesLeft).toBe(8);
  });

  it('spreads sawmills in forests and stone pits in hills over the land, one of each near the start', () => {
    for (const seed of [11, 202, 3003, 40004, 1766070000]) {
      const isl = makeIsland(seed), ss = sitesOf(isl);
      const land = isl.tiles.filter((t) => t !== 'water').length;
      expect(ss.filter((s) => s.kind === 'sawmill').every((s) => tAt(isl, s) === 'forest')).toBe(true);
      expect(ss.filter((s) => s.kind === 'pit').every((s) => tAt(isl, s) === 'hills')).toBe(true);
      for (const kind of ['sawmill', 'pit']) {
        expect(ss.filter((s) => s.kind === kind).length).toBeGreaterThan(land / 400 - 4); // about one per 400 land hexes
        expect(ss.some((s) => s.kind === kind && hexDistance(s, isl.start) <= 9)).toBe(true);
      }
      for (const s of ss) expect(hexDistance(s, isl.start)).toBeGreaterThanOrEqual(3);
      for (const a of ss) for (const b of ss) if (a !== b) expect(hexDistance(a, b)).toBeGreaterThanOrEqual(4);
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
    expect(right.realm[key] - missed.realm[key]).toBe(2);
    expect(() => claimSite(right.realm, true)).toThrow();
    const next = endDay(missed.realm, ruler()).realm;
    expect(next[key] - missed.realm[key]).toBe(1);
  });

  it('upgrades a realm saved before the ruler walked the map', () => {
    const r = founded();
    const { hero: _h, works: _w, lastBuilt: _l, claimed: _c, ...old } = r;
    const up = upgradeRealm(old as unknown as Realm);
    expect(up.hero).toEqual({ x: r.towns[0].x, y: r.towns[0].y });
    expect([up.works, up.lastBuilt, up.claimed]).toEqual([[], 0, []]);
    expect(realmProblem(old)).toBeNull();
  });

  it('moves a realm from Milestone 1’s island to the big map, with its towns, buildings and claimed spots', () => {
    // A realm as M1l saved it: its seed made a 20 × 12 island, and the town sat on it.
    const seed = 1766070000, old = oldIsland.makeIsland(seed), oldSites = oldIsland.sitesOf(old);
    const saw = oldSites.find((s) => s.kind === 'sawmill')!;
    const r0 = founded();
    const v1 = {
      ...r0, world: undefined, seed: old.seed, hero: { x: saw.x, y: saw.y }, movesLeft: 1, claimed: [oldIsland.idx(saw)],
      towns: [{ ...r0.towns[0], x: old.start.x, y: old.start.y, citizens: 6, built: ['hall', 'farm', 'lumber'] }],
      works: [{ id: 'quarry', town: 0, start: 9, need: 10, done: Q.int(4).toJSON(), was: Q.int(0).toJSON(), quick: false }],
      explored: oldIsland.packBits(oldIsland.seen([old.start], 5)),
      monsters: [{ id: 1, kind: 'lair', unit: 'golem', count: 3, x: 2, y: 2, done: true }],
      gold: Q.dec('12.34').toJSON(), wood: 17, army: { 'bee-guard': 4 },
    } as unknown as Realm;
    expect(realmProblem(v1)).toBeNull();
    const up = upgradeRealm(v1, ruler());
    const isl = islandOf(up), t = up.towns[0];
    expect(up.world).toBe(2);
    expect(isl.tiles).toHaveLength(COLS * ROWS);
    expect(t).toMatchObject({ name: 'Clover Hollow', citizens: 6, built: ['hall', 'farm', 'lumber'] });
    expect(distance(t, isl.start)).toBeLessThanOrEqual(12);
    expect(neighbors(t).some((n) => terrainAt(isl, n) === 'forest')).toBe(true); // it has a lumber camp
    expect(neighbors(t).some((n) => terrainAt(isl, n) === 'hills')).toBe(true); // and a quarry going up
    expect(up.hero).toEqual({ x: t.x, y: t.y });
    expect(up.movesLeft).toBe(8);
    expect(up.claimed).toHaveLength(1);
    const claimed = sites(up).find((s) => idx(s) === up.claimed[0])!;
    expect(claimed.kind).toBe('sawmill');
    expect([up.works, up.gold, up.wood, up.army]).toEqual([v1.works, v1.gold, v1.wood, slotsFrom({ 'bee-guard': 4 }).slots]); // the old army, now in slots (M1q)
    expect(up.monsters.length).toBeGreaterThan(30);
    expect(up.monsters.every((m) => !m.done && distance(m, t) >= 3)).toBe(true);
    expect(exploredSet(up).has(idx(t))).toBe(true);
    expect(exploredSet(up).size).toBeLessThan(200);
    expect(realmProblem(up)).toBeNull();
    expect(upgradeRealm(up, ruler())).toEqual(up); // once
    expect(realmProblem({ ...up, world: 4 as never })).toBe('world');
    const seedlingOnly = upgradeRealm({ ...v1, towns: [], works: [], hero: null, seedling: { x: old.start.x, y: old.start.y }, claimed: [] } as unknown as Realm);
    expect(seedlingOnly.seedling).toEqual(islandOf(seedlingOnly).start);
    expect(seedlingOnly.movesLeft).toBe(8);
  });
});

describe('citizens, food and work (M1i)', () => {
  it('feeds everyone 1 food a day: a worker makes 0.5, and a farmer 2 at half the work', () => {
    let r = founded();
    const t = r.towns[0];
    expect([workers(t), townFood(t).makes.toDecimal(), townFood(t).eats.toDecimal()]).toEqual([4, '3', '4']); // the hall makes 1
    expect(jobProblem(r, 0, 'farmer', 1)).toMatch(/Build a farm first/);
    r = endDay(endDay(build(r, ruler(), 0, 'farm', false), ruler()).realm, ruler()).realm;
    r = setJob(setJob(r, 0, 'farmer', 1), 0, 'farmer', 1);
    const u = r.towns[0];
    expect([workers(u), townFood(u).makes.toDecimal(), townWork(u).toDecimal()]).toEqual([2, '6', '3']); // 1 + 2 x 0.5 + 2 x 2; 2 + 2 x 0.5
    expect(foodDay(r).makes.sub(foodDay(r).eats).toDecimal()).toBe('2');
    expect(jobProblem(r, 0, 'farmer', -1)).toBeNull();
    expect(() => setJob({ ...r, towns: [{ ...u, jobs: { farmer: 4 } }] }, 0, 'farmer', 1)).toThrow(/already working/);
    expect(realmProblem(r)).toBeNull();
    expect(realmProblem({ ...r, towns: [{ ...u, jobs: { farmer: 5 } }] })).toBe('towns');
  });

  it('empties the stores when they can’t cover the meal: the towns were hungry and did half their work, and nobody leaves', () => {
    let r = build({ ...founded(), food: Q.dec('0.5').toJSON() }, ruler(), 0, 'farm', false);
    expect(runsOutTonight(r)).toBe(true); // 0.5 + 3 made < 4 eaten
    r = endDay(r, ruler()).realm;
    expect(foodOf(r).toDecimal()).toBe('0');
    expect(r.towns[0].citizens).toBe(4);
    expect(r.works[0].done).toBe('2/1'); // half of 4 work
    expect(r.news[0]).toMatch(/The food ran out, so hungry towns did half their work\.$/);
    expect(r.news).toContain('🔨 Clover Hollow did 1/2 of its work: 1/2 × 4 = 2.');
    const fed = endDay({ ...r, food: Q.int(10).toJSON() }, ruler()).realm;
    expect(fed.works[0].done).toBe('6/1'); // fed again: 2 + 4, still 1 short of 7
    expect(endDay(fed, ruler()).realm.towns[0].built).toContain('farm');
  });

  it('upgrades a save from before M1i: food becomes exact, works keep their share, and farms get farmers', () => {
    const r = founded();
    const old = { ...r, day: 4, food: 30, towns: [{ ...r.towns[0], citizens: 6, built: ['hall', 'farm'], jobs: undefined }],
      works: [{ id: 'quarry', town: 0, start: 3, ready: 6, quick: false }] } as unknown as Realm;
    expect(realmProblem(old)).toBeNull();
    const up = upgradeRealm(old);
    expect(foodOf(up).toDecimal()).toBe('30');
    expect(up.towns[0].jobs).toEqual({ farmer: 2 }); // 6 citizens: 1 + 4 x 0.5 + 2 x 2 = 7 made, 6 eaten
    expect(up.works[0]).toMatchObject({ need: 10, done: '10/3', was: '10/3', start: 3 }); // a third of the way on day 4 of 3 to 6
    expect(up.news.at(-1)).toMatch(/citizens can work as farmers/);
    expect(realmProblem(up)).toBeNull();
    expect(upgradeRealm(up)).toEqual(up);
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

describe('the lifetime tally (for the teacher view)', () => {
  it('counts every move by skill and rung, beyond the ladder’s last 40', () => {
    let r = founded();
    for (let i = 0; i < 60; i++) r = recordMove(r, 'addsub', i % 4 === 3 ? 'missed' : 'first').realm;
    expect(r.skills.addsub!.history.length).toBe(40);
    const total = r.tally.addsub!.flat().reduce((a, b) => a + b, 0);
    expect(total).toBe(60);
    r = tallyMove(r, 'cmp', 3, 'helped');
    expect(r.tally.cmp).toEqual([[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 1, 0, 0]]);
    expect(realmProblem(r)).toBeNull();
    expect(realmProblem({ ...r, tally: { cmp: [[1, 2]] } })).toBe('tally');
  });
});

describe("Hank's market", () => {
  it('comes with the caravan on Harvest Day, or every day once the town has a Market', () => {
    const r = founded();
    expect(marketOpen(r)).toBe(false);
    expect(marketOpen({ ...r, day: 7 })).toBe(true);
    expect(marketOpen({ ...r, towns: [{ ...r.towns[0], built: ['hall', 'market'] }] })).toBe(true);
    expect(marketOpen(newRealm(ruler(), 1766070000000))).toBe(false); // no town yet
  });

  it('offers two prices in the trade’s band, from the student’s comparing rung (thousandths stay in reports)', () => {
    for (const rung of [1, 2, 3, 4, 5]) for (const kind of Object.keys(TRADES) as TradeId[]) for (let day = 7; day < 70; day += 7) {
      const r = { ...founded(), day, skills: { cmp: { ...newSkillState(), rung } } };
      const p = dealProblem(r, kind);
      const [a, b, q] = p.spec.args;
      expect(p.rung).toBe(Math.min(4, rung));
      expect(q).toBe(TRADES[kind].verb === 'buy' ? 'less' : 'greater');
      for (const x of [a, b]) {
        expect(x.split('.')[0]).toBe(TRADES[kind].band);
        expect((x.split('.')[1] ?? '').length).toBeLessThanOrEqual(2); // money stops at copper
      }
      const o = offers(p, kind);
      expect(TRADES[kind].verb === 'buy' ? !o.better.gt(o.worse) : !o.better.lt(o.worse)).toBe(true);
      const right = p.choices[p.answer.index!];
      expect(right.label === 'They are equal' ? o.better.eq(o.worse) : Q.dec(right.label).eq(o.better)).toBe(true);
    }
  });

  it('has Hank push the wrong offer only with the length trap, and only when it really is wrong', () => {
    let tricky = 0;
    for (let day = 1; day < 300; day++) for (const kind of Object.keys(TRADES) as TradeId[]) {
      const r = { ...founded(), day, skills: { cmp: { ...newSkillState(), rung: 3 } } };
      const p = dealProblem(r, kind), pitch = hankPitch(r, kind, p);
      const named = /the ([\d.]+) offer/.exec(pitch.line)?.[1];
      const right = p.choices[p.answer.index!].label;
      if (pitch.tricky) { tricky++; expect(named === right || (named === undefined && right === 'They are equal')).toBe(false); expect(pitch.line).toMatch(/more digits|tiny pieces/); }
      else if (named) expect(named).toBe(right);
    }
    expect(tricky).toBeGreaterThan(50);
  });

  it('trades once a day, at exact prices, the same for every ruler (Silver Tongue is about stories since M4e)', () => {
    const r = { ...founded(), day: 7, food: Q.int(20).toJSON() };
    const plain = ruler(), st = ruler(['silver-tongue', 'sage', 'beloved']);
    const bought = trade(r, plain, 'wood', Q.dec('2.45'));
    expect(goldOf(bought).toDecimal(2)).toBe('3.55');
    expect(bought.wood).toBe(7);
    expect(tradedToday(bought, 'wood')).toBe(true);
    expect(tradeProblem(bought, plain, 'wood', Q.dec('2.5'))).toMatch(/Already traded today/);
    expect(goldOf(trade(r, st, 'wood', Q.dec('2.45'))).toDecimal(2)).toBe('3.55');
    const sold = trade(bought, plain, 'food', Q.dec('1.35'));
    expect(goldOf(sold).toDecimal(2)).toBe('4.90');
    expect(foodOf(sold).toDecimal()).toBe('14');
    expect(tradeProblem({ ...r, food: Q.dec('5.5').toJSON() }, plain, 'food', Q.dec('1.5'))).toMatch(/wants 6 food\. The stores have 5\.5/);
    expect(tradeProblem({ ...r, gold: Q.dec('2').toJSON() }, plain, 'stone', Q.dec('3.4'))).toMatch(/Not enough gold/);
    expect(tradeProblem(endDay(bought, plain).realm, plain, 'wood', Q.dec('2'))).not.toMatch(/Already/); // a new day
  });

  it('has Hank buy wood and stone too, one trade a day in each good [Sean 12/22]', () => {
    const r = { ...founded(), day: 7, wood: 6, stone: 4 }, plain = ruler();
    const sold = trade(r, plain, 'sell-wood', Q.dec('1.35'));
    expect([sold.wood, goldOf(sold).toDecimal(2)]).toEqual([1, '7.35']);
    expect(tradeProblem(sold, plain, 'wood', Q.dec('2.5'))).toMatch(/Already traded today/); // no selling and buying back
    expect(tradeProblem(sold, plain, 'stone', Q.dec('3.5'))).toBeNull();
    expect(goldOf(trade(r, plain, 'sell-stone', Q.dec('1.35'))).toDecimal(2)).toBe('7.35');
    expect(trade(r, plain, 'sell-stone', Q.dec('1.35')).stone).toBe(0);
    expect(tradeProblem({ ...r, stone: 3 }, plain, 'sell-stone', Q.dec('1.5'))).toBe('Hank wants 4 stone. The stores have 3.');
    expect(realmProblem(JSON.parse(JSON.stringify(sold)))).toBeNull();
    expect(realmProblem({ ...sold, traded: { day: 7, kinds: ['sell-wood' as never] } })).toBe('traded');
  });

  it('never lets a trader come out ahead by buying to sell again, even with sharp eyes', () => {
    for (const good of ['wood', 'stone'] as const) {
      const buy = TRADES[good], sell = TRADES[`sell-${good}`];
      const cheapest = Q.int(Number(buy.band)).div(Q.int(buy.amount)), dearest = Q.int(Number(sell.band) + 1).div(Q.int(sell.amount));
      expect(dearest.lt(cheapest), good).toBe(true);
    }
  });

  it('marks the right choice right through the engine, so the card pays the better offer', () => {
    const r = { ...founded(), day: 14 };
    const p = dealProblem(r, 'stone');
    expect(evaluate(p, { choice: p.answer.index! }).correct).toBe(true);
  });
});
