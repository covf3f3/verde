/** How the neighbors' realms grow (M3d) [Sean 12/23, 8:56 PM]: Seedlings and new towns, each ruler's own way. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { distance, idx, unpackBits, type Hex } from '../src/game/island';
import { TOWN_SPACING, foundTown, foundingProblem, islandOf, moveWalker, newRealm, realmProblem, upgradeRealm, walkerMoves, type Realm } from '../src/game/realm';
import { RIVALS, change, citizensOf, guardMost, guardNow, rival, rivalSeeds, rivalTowns, type RivalId, type RivalTown } from '../src/game/rivals';
import { KEEP_OFF, SEED_MOVES, TELLS_ALL, citizensWords, goodLand, growRivals, guardSum, guardWords, nearestTen, sender } from '../src/game/growing';
import { nextDay } from '../src/game/events';
import { fromCode, toCode, type SaveData } from '../src/game/save';
import type { RulerChoice } from '../src/game/data';
import { oneRealm } from '../tools/game/neighbors';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (id: RivalId): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: id === 'otto' ? 'hive' : 'bramble', talents: ['wayfinder', 'sage', 'beloved'] });
const start = (id: RivalId, k = 0): Realm => foundTown(newRealm(ruler(id), 1766070000000 + k * 86413), ruler(id), 'Clover Hollow');
/** Day by day to `day`, with a look at each one. */
function grown(id: RivalId, day: number, k = 0, look?: (r: Realm, was: Realm, news: string[]) => void, first: (r: Realm) => Realm = (r) => r): Realm {
  let r = first(start(id, k));
  while (r.day < day) { const was = r, x = growRivals({ ...r, day: r.day + 1 }); r = x.realm; look?.(r, was, x.news); }
  return r;
}
const people = (r: Realm, id: RivalId) => rival(r, id).towns.reduce((n, t) => n + citizensOf(t, r.day), 0);

describe('each ruler grows a realm in their own way [Sean 12/23, 8:56 PM]', () => {
  const days = [41, 56, 84], runs = (id: RivalId) => Array.from({ length: 8 }, (_, k) => oneRealm(k, id, days).looks);
  const bea = runs('bea'), otto = runs('otto');
  it('Queen Bea is the expansionist: more towns than King Otto from the day they can meet, and spread farther', () => {
    for (let k = 0; k < bea.length; k++) for (let i = 0; i < days.length; i++) expect(bea[k][i].towns, `realm ${k}, day ${days[i]}`).toBeGreaterThan(otto[k][i].towns);
    for (let k = 0; k < bea.length; k++) expect(bea[k][2].reach).toBeGreaterThan(otto[k][2].reach);
    expect(bea.every((x) => x[2].towns === RIVALS.bea.ways.most)).toBe(true);
  });
  it('King Otto builds up first: a bigger, stronger guard in every town, with fewer towns', () => {
    for (let k = 0; k < otto.length; k++) for (let i = 0; i < days.length; i++) {
      expect(otto[k][i].strength).toBeGreaterThan(bea[k][i].strength);
      expect(otto[k][i].soldiers / otto[k][i].towns).toBeGreaterThan(1.5 * (bea[k][i].soldiers / bea[k][i].towns)); // (1.8 before Queen Bea's own town kept a full guard, M3e)
    }
    expect(otto.every((x) => x[0].towns === 2 && x[2].towns > 2)).toBe(true); // still his first two on day 41, and more by day 84
  });
  it('the student always has land left for many more towns', () => {
    for (const x of [...bea, ...otto]) for (const l of x) expect(l.room).toBeGreaterThanOrEqual(15); // (20 on the open maps before M5d)
  });
  it('a ruler who builds up first waits until every town has all its soldiers', () => {
    const r = grown('otto', 48), v = rival(r, 'otto'), day42 = { ...r, day: 42 };
    const short = change({ ...day42 }, 'otto', { seed: undefined, rest: undefined, towns: v.towns.slice(0, 2).map((t, i) => ({ ...t, start: 7, since: 0, guard: i ? 3 : 12 })) });
    expect(sender(short, 'otto')).toBeNull();
    expect(sender(change(short, 'otto', { towns: rival(short, 'otto').towns.map((t) => ({ ...t, guard: guardMost('otto', citizensOf(t, 42)) })) }), 'otto')).not.toBeNull();
  });
});

describe('they play by the student’s rules', () => {
  it('a Seedling takes 2 citizens, walks 8 moves a day at most, and plants a town of 2 on good land', () => {
    for (const id of ['bea', 'otto'] as const) for (let k = 0; k < 4; k++) {
      let planted = 0;
      grown(id, 100, k, (r, was) => {
        const now = rival(r, id), old = rival(was, id), before = people({ ...was, day: r.day }, id);
        const out = !!now.seed && !old.seed, town = now.towns.length > old.towns.length, same = now.towns.length === old.towns.length;
        if (old.seed && now.seed) expect(distance(old.seed, now.seed)).toBeLessThanOrEqual(SEED_MOVES);
        if (town) { // planted today: the two who walked are back in the count (or set out and arrived the same day)
          planted++;
          const t = now.towns.at(-1)! as RivalTown, others = [...r.towns, ...rivalTowns(r).filter((x) => x.name !== t.name)];
          expect(citizensOf(t, r.day)).toBe(2);
          expect(Math.min(...others.map((o) => distance(o, t)))).toBeGreaterThanOrEqual(TOWN_SPACING);
          expect(Math.min(...r.towns.map((o) => distance(o, t)))).toBeGreaterThanOrEqual(KEEP_OFF);
          expect(people(r, id)).toBe(before + (old.seed ? 2 : 0));
        } else if (same) expect(people(r, id)).toBe(before - (out ? 2 : 0));
      });
      expect(planted).toBeGreaterThanOrEqual(id === 'bea' ? 4 : 2);
    }
  });
  it('grows the same way every time from the same day, and changes nothing it was given', () => {
    const r = grown('bea', 34), copy = JSON.stringify(r), a = growRivals({ ...r, day: 35 }), b = growRivals({ ...r, day: 35 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(r)).toBe(copy);
  });
  it('the student can’t walk onto a neighbor’s Seedling, or plant a town in their fields', () => {
    let r = start('bea');
    while (!rivalSeeds(r).length) r = growRivals({ ...r, day: r.day + 1 }).realm;
    const s = rivalSeeds(r)[0], isl = islandOf(r), beside = [...walkerMoves({ ...r, seedling: null, hero: s, movesLeft: 2 }).keys()].map((i) => ({ x: i % 144, y: Math.floor(i / 144) })).find((h) => distance(h, s) === 1)!;
    const near = { ...r, hero: beside, movesLeft: 8 };
    expect(walkerMoves(near).has(idx(s))).toBe(false);
    expect(isl).toBeTruthy();
    const later = grown('bea', 60), t = rival(later, 'bea').towns.at(-1)!;
    expect(foundingProblem(later, { x: t.x + 2, y: t.y } as Hex)).toMatch(/Somebody else already farms|can’t be planted/);
  });
  it('finds other land when the student gets there first, and goes home when there’s none', () => {
    let r = start('bea');
    while (!rivalSeeds(r).length) r = growRivals({ ...r, day: r.day + 1 }).realm;
    const s = rivalSeeds(r)[0], taken: Realm = { ...r, day: r.day + 1, towns: [...r.towns, { ...r.towns[0], ...s.to, name: 'First Here' }] }, next = growRivals(taken).realm, v = rival(next, 'bea');
    const at = v.seed?.to ?? v.towns.at(-1)!;
    expect(distance(at, s.to)).toBeGreaterThanOrEqual(KEEP_OFF);
    // The student's towns everywhere: nowhere left to plant.
    const all: Realm = { ...r, day: r.day + 1, towns: Array.from({ length: 400 }, (_, k) => ({ ...r.towns[0], x: (k % 20) * 7 + 3, y: Math.floor(k / 20) * 7 + 3 })) }, home = growRivals(all).realm;
    expect(rival(home, 'bea').seed).toBeUndefined();
    expect(rival(home, 'bea').towns.length).toBe(rival(r, 'bea').towns.length);
    expect(people(home, 'bea')).toBe(people({ ...r, day: r.day + 1 }, 'bea') + 2);
  });
});

describe('what the student hears and sees', () => {
  it('no news about a stranger; once they’ve met, each new town is in the news, with a true sum', () => {
    let strangers = 0;
    grown('bea', 80, 1, (_r, _w, news) => { strangers += news.length; });
    expect(strangers).toBe(0);
    const lines: string[] = [];
    grown('bea', 80, 1, (_r, _w, news) => { lines.push(...news); }, (r) => change(r, 'bea', { met: 1, how: 'found' }));
    const kinds = lines.filter((l) => l.includes('towns train')), planted = lines.filter((l) => !kinds.includes(l));
    expect(kinds).toEqual(['🪲 Queen Bea’s towns train Rhino Beetles now.']); // a stronger kind of soldier is news too, once (M3s)
    expect(planted.length).toBe(4);
    for (const l of planted) { expect(l).toMatch(/^🌱 Queen Bea planted a new town, \w+: “.+” Their towns: \d \+ 1 = \d\.$/); expect(checkSums(l)).toEqual([]); }
  });
  it('with a treaty, the fog lifts around a new town', () => {
    const r = grown('bea', 80, 2, undefined, (x) => change(x, 'bea', { met: 1, how: 'found', peace: { from: 1, until: 400 } })), fog = unpackBits(r.explored);
    for (const t of rival(r, 'bea').towns.slice(2)) expect(fog.has(idx(t))).toBe(true);
    const war = grown('bea', 80, 2, undefined, (x) => change(x, 'bea', { met: 1, how: 'found' })), dark = unpackBits(war.explored);
    expect(rival(war, 'bea').towns.slice(2).some((t) => !dark.has(idx(t)))).toBe(true);
  });
  it('Rusty counts a guard to the nearest ten, and a friend tells the exact number', () => {
    expect([4.9, 5, 14.9, 15, 25.5, 94.5, 95].map((n) => nearestTen(Q.dec(String(n))))).toEqual([0, 10, 10, 20, 30, 90, 100]);
    const r = grown('otto', 56), far = change(r, 'otto', { met: 41, trust: TELLS_ALL - 1 }), friend = change(r, 'otto', { met: 41, trust: TELLS_ALL }), s = guardSum(r, 'otto');
    expect(guardWords(far, 'otto')).toBe(`about ${nearestTen(s.total)} strong, to the nearest ten`);
    expect(guardWords(friend, 'otto')).toMatch(/^🐿️ \d+ × 1\.5 \+ 🦡 \d+ × 4\.5 = \d+\.\d strong$/);
    expect(checkSums(guardWords(friend, 'otto'))).toEqual([]);
    expect(checkSums(citizensWords(r, 'otto'))).toEqual([]);
    expect(guardWords(change(r, 'otto', { towns: [{ ...rival(r, 'otto').towns[0], guard: 0, elites: undefined }] }), 'otto')).toBe('no soldiers yet');
    expect(guardWords(change(far, 'otto', { towns: [{ ...rival(r, 'otto').towns[0], guard: 3, elites: undefined }] }), 'otto')).toBe('fewer than 5 strong');
  });
});

describe('the rest of the game', () => {
  it('it’s part of every night, from day 1 and before anyone has met', () => {
    let r = start('bea', 3);
    for (let d = 0; d < 20; d++) r = nextDay({ ...r, food: '400/1' }, ruler('bea'), 'none', false).realm;
    expect(rival(r, 'bea').towns.length).toBe(3);
    expect(r.news!.join(' ')).not.toContain('Queen Bea');
  });
  it('a save from before M3d keeps its neighbor and starts growing one Seedling at a time', async () => {
    const r0 = start('otto', 4), old: Realm = { ...r0, day: 200, rivals: r0.rivals!.map((v) => ({ ...v, met: 45, how: 'letter' as const })) };
    expect(realmProblem(JSON.parse(JSON.stringify(old)))).toBeNull();
    let r = upgradeRealm(old, ruler('otto'));
    expect(rival(r, 'otto').towns.length).toBe(2);
    expect(guardNow('otto', rival(r, 'otto').towns[0], 200)).toBe(guardMost('otto', 22));
    for (let d = 0; d < 14; d++) r = growRivals({ ...r, day: r.day + 1 }).realm;
    expect(rival(r, 'otto').towns.length).toBe(3);
    const code = await toCode({ v: 1, seq: 1, slot: 'realm-1', createdAt: 1, savedAt: 1, ruler: ruler('otto'), day: r.day, realm: r } as SaveData), back = (await fromCode(code))!;
    expect(realmProblem(JSON.parse(JSON.stringify(back.realm)))).toBeNull();
    expect(back.realm!.rivals).toEqual(JSON.parse(JSON.stringify(r.rivals)));
  });
  it('a walk still takes the cheapest way after the faster search', () => {
    const r = start('bea', 5), at = r.hero!, moves = walkerMoves({ ...r, movesLeft: 8 });
    for (const [i, c] of [...moves].slice(0, 60)) { const h = { x: i % 144, y: Math.floor(i / 144) }; expect(c).toBeGreaterThanOrEqual(distance(at, h)); expect(c).toBeLessThanOrEqual(8); if (c) expect(moveWalker({ ...r, movesLeft: 8 }, ruler('bea'), h).movesLeft).toBe(8 - c); }
    expect(goodLand(r)(r.towns[0])).toBe(false);
  });
});
