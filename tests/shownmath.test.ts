import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { rng } from '../src/math/rng';
import type { RulerChoice, TalentId } from '../src/game/data';
import { slotsFrom, strengthSum, type UnitId } from '../src/game/army';
import { EVENTS, settleEvent } from '../src/game/events';
import { idx } from '../src/game/island';
import { fightingArmy, startCast, castProblem } from '../src/game/magic';
import { SPELLS } from '../src/game/spells';
import { payout } from '../src/game/mathmove';
import { detail, detailText, detailWords } from '../src/game/ledger';
import {
  YARD, build, buildProblem, endDay, facePart, partWaiting, toBuild, foodDay, foodOf, foodSum, foundTown, goldOf, goodsDay, harvest, jobProblem, mealSum, newMagic, newRealm, setJob, sites, storesText, townFood, townWork, train,
  trainProblem, upkeepSum, workSum, moodTimes, festivalProblem, holdFestival, magicView, type Realm,
} from '../src/game/realm';
import { addUp, changeText, nightsFor, plain, shareText, sum, sumText, sumWords, times } from '../src/game/sums';
import { speakable } from '../src/math/words';

const { checkSums, countSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[]; countSums: (t: string) => number };
const ruler = (talents: TalentId[] = ['green-thumb', 'coin-keeper', 'sage'], people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents });
const founded = (seed = 1766070000000, r = ruler()): Realm => foundTown(newRealm(r, seed), r, 'Clover Hollow');

describe('the sum checker, before it’s trusted', () => {
  it('passes true sums and catches false ones, unreadable ones and a running equals sign', () => {
    for (const ok of ['🐝 6 × 1.5 + 🗡️ 2.0 = 11.0 strength', '1/3 of 24 = 8 a day', '2/6 of 12 = 1/3 of 12 = 4 a day', 'The farm: 4.8 + 4.5 = 9.3 of 12 work.', '5 + 19 made − 16 eaten = 8.', '3/4 × 3.5 = 2.625, kept to copper: 2.62 gold']) expect(checkSums(ok), ok).toEqual([]);
    for (const bad of ['8 + 3 = 11 + 2 = 13', '2/6 = 1/3 of 12 = 4 a day', '3 × 0.5 + 2 × 2 = 7', '0.1 + 0.2 = 0.30000000000000004', '5 − 7 = 2', '3 4 = 12']) expect(checkSums(bad), bad).not.toEqual([]);
  });
});

describe('sums (sums.ts)', () => {
  const s = sum([times('👷', '3 workers', 3, '0.5'), times('🌾', '2 farmers', 2, '2'), plain('🏛️', 'Town Hall', 1)], 'food');
  it('writes a sum, and says it with each part worked out first', () => {
    expect(sumText(s)).toBe('👷 3 × 0.5 + 🌾 2 × 2 + 🏛️ 1 = 6.5');
    expect(sumWords(s)).toBe('3 workers, 0.5 each: 1.5. 2 farmers, 2 each: 4. Town Hall: 1. 1.5 + 4 + 1 = 6.5 food.');
    expect(speakable('1.5 + 4 = 5.5')).not.toMatch(/[+=]/);
    expect(sumText(sum([plain('🧺', 'market', '0.35')], 'gold'))).toBe('🧺 0.35');
    expect(sumText(sum([], 'gold'))).toBe('0');
  });
  it('adds nights up, a run of the same as a times', () => {
    const q = (...n: number[]) => n.map((x) => Q.int(x));
    expect(addUp(Q.int(0), q(5, 2))).toBe('5 + 2 = 7');
    expect(addUp(Q.int(5), q(2))).toBe('5 + 2 = 7');
    expect(addUp(Q.int(0), q(2, 2, 2, 2, 2, 1))).toBe('5 × 2 + 1 = 11');
    expect(addUp(Q.int(0), q(6))).toBe('6');
    expect(addUp(Q.int(0), nightsFor(Q.int(15), Q.int(4))!)).toBe('4 + 4 + 4 + 3 = 15');
    expect(nightsFor(Q.int(3), Q.int(0))).toBeNull();
  });
  it('shows a share, what copper cuts off, and what a store did, never below zero', () => {
    expect(shareText(Q.of(3, 4), Q.dec('3.5'), Q.dec('2.62'))).toBe('3/4 × 3.5 = 2.625, kept to copper: 2.62');
    expect(shareText(Q.of(9, 10), Q.dec('4.2'), payout(Q.dec('4.2'), 'second'))).toBe('9/10 × 4.2 = 3.78');
    expect(changeText(Q.dec('3.5'), Q.dec('3.13'))).toBe('3.5 − 0.37 = 3.13');
    expect(changeText(Q.int(3), Q.int(3))).toBeNull();
  });
});

/** Play a realm for a while with a die, and gather everything the game says about its numbers. */
function play(seed: number, days: number): { lines: string[]; realm: Realm } {
  const g = rng(seed), who = ruler(g.next() < 0.5 ? ['green-thumb', 'coin-keeper', 'sage'] : ['master-builder', 'beloved', 'silver-tongue'], g.next() < 0.5 ? 'hive' : 'bramble');
  let r = founded(1766070000000 + seed * 7919, who);
  const lines: string[] = [], pick = <T,>(a: readonly T[]) => a[Math.floor(g.next() * a.length)];
  const all = sites(r);
  r = { ...r, gold: Q.dec('19.37').toJSON(), wood: 12, stone: 6, food: Q.dec('12.5').toJSON(), magic: { ...newMagic(), known: SPELLS.map((s) => s.id), mana: 30 } };
  for (let k = 0; k < days; k++) {
    const i = Math.floor(g.next() * r.towns.length);
    const id = g.next() < 0.2 ? 'hall' as const : pick(YARD), b = toBuild(r.towns[i], id, who.people), why = buildProblem(r, r.towns[i], b, who.people);
    if (!why) { const n = build(r, who, i, id, g.next() < 0.5); lines.push(storesText(r, n)); r = n; } else lines.push(why);
    const n = 1 + Math.floor(g.next() * 3), no = trainProblem(r, who, i, n);
    if (!no) { const x = train(r, who, i, n).realm; lines.push(storesText(r, x)); r = x; } else lines.push(no);
    for (const c of [1, -1, 1] as const) if (g.next() < 0.5 && !jobProblem(r, i, 'farmer', c)) r = setJob(r, i, 'farmer', c);
    for (const c of [1, -1, 1] as const) if (g.next() < 0.5 && !jobProblem(r, i, 'entertainer', c)) r = setJob(r, i, 'entertainer', c);
    for (const c of [1, 1, -1] as const) if (g.next() < 0.5 && !jobProblem(r, i, 'laborer', c)) r = setJob(r, i, 'laborer', c); else lines.push(jobProblem(r, i, 'laborer', c) ?? '');
    if (partWaiting(r, i)) r = facePart(r, i, g.next() < 0.5);
    if (g.next() < 0.3 && !festivalProblem(r)) { const n2 = holdFestival(r, Q.of(40 + Math.floor(g.next() * 60), 100)); lines.push(storesText(r, n2)); r = n2; }
    if (g.next() < 0.1) r = { ...r, claimed: [...new Set([...r.claimed, idx(all[Math.floor(g.next() * all.length)])])] };
    if (g.next() < 0.1 && r.towns.length < 4) r = { ...r, towns: [...r.towns, { ...founded().towns[0], name: ['Fern Gap', 'Bee Hill', 'Moss End'][r.towns.length - 1], x: 5 + r.towns.length, y: 5 }] };
    const spell = pick(SPELLS);
    if (!castProblem(r, spell.id, i)) { const n2 = startCast(r, who, spell.id, i, g.next() < 0.5); lines.push(storesText(r, n2)); r = n2; }
    if (g.next() < 0.3) {
      const e = pick(EVENTS), x = settleEvent({ ...r, event: { id: e.id, state: 'waiting' } }, who, e.id, pick(['first', 'second', 'helped', 'missed', 'unfaced'] as const));
      lines.push(x.line); r = x.realm;
    }
    // what the screens show: the bar's sums are the same sums the rules use
    const m = magicView(r);
    for (const t of r.towns) {
      const f = foodSum(t, m), w = workSum(t, m), e = mealSum(t);
      expect([f.total.eq(townFood(t, m).makes), e.total.eq(townFood(t, m).eats), w.total.mul(moodTimes(t, m)).eq(townWork(t, false, m))]).toEqual([true, true, true]);
      lines.push(sumText(f), sumText(w), sumText(e), sumWords(f), sumWords(w));
    }
    lines.push(sumText(strengthSum(fightingArmy(r))), sumText(upkeepSum(r)));
    for (const t of ['gold', 'food', 'wood', 'stone', 'mana', 'army'] as const) lines.push(...detailText(detail(r, who, t)).split('\n'), detailWords(detail(r, who, t)));
    for (const [k] of r.towns.entries()) for (const t of ['work', 'mood'] as const) lines.push(...detailText(detail(r, who, t, k)).split('\n'), detailWords(detail(r, who, t, k)));
    const before = r, end = endDay(r, who);
    r = end.realm;
    lines.push(...end.news);
    // the last number of each store's line is what the store holds now
    const goods = goodsDay(before), food = foodDay(before);
    expect(goldOf(r).eq(goldOf(before).add(goods.gold)) && r.wood === before.wood + goods.wood && r.stone === before.stone + goods.stone).toBe(true);
    const eaten = foodOf(before).add(food.makes);
    expect(foodOf(r).eq(eaten.lt(food.eats) ? Q.int(0) : eaten.sub(food.eats))).toBe(true);
    if (r.harvest === 'waiting') { const h = harvest(r, who, Q.of(300 + Math.floor(g.next() * 200), 100)); lines.push(...h.news); r = h.realm; }
  }
  return { lines, realm: r };
}

describe('no math is hidden, and every sum shown is true [Sean 12/21]', () => {
  it('holds for every line the game says over 40 made-up realms of 45 days each', () => {
    let sums = 0;
    for (let seed = 1; seed <= 40; seed++) for (const l of play(seed, 45).lines) {
      sums += countSums(l);
      expect(checkSums(l), l).toEqual([]);
      expect(l, l).not.toMatch(/undefined|NaN|\[object|(^|[^\d ]) ?−\d/);
    }
    expect(sums).toBeGreaterThan(20000);
  });

  it('a tapped number shows what adds and what drains [Sean 12/21, 10:16 PM]', () => {
    const r: Realm = { ...founded(), food: Q.int(5).toJSON(), army: slotsFrom({ drone: 3 }).slots, towns: [{ ...founded().towns[0], built: ['hall', 'farm'], jobs: { farmer: 2 } }] };
    const f = detail(r, ruler(), 'food');
    expect(detailText(f).split('\n')).toEqual(['👷 2 workers × 0.5 = 1', '🌾 2 farmers × 2 = 4', '🏛️ Town Hall 1', '1 + 4 + 1 = 6', '👥 4 citizens × 1 = 4', '🛡️ 3 soldiers × 1 = 3', '4 + 3 = 7', '7 − 6 = 1 less each day.', 'Tomorrow: 5 − 1 = 4.']);
    expect(detail({ ...r, food: Q.dec('0.5').toJSON() }, ruler(), 'food').ends[1]).toBe('Tonight: 0.5 + 6 = 6.5, and 7 is needed. The towns will be hungry and do half their work.');
    expect(detail(r, ruler(), 'army').now).toBe('4.5');
    const two: Realm = { ...r, towns: [r.towns[0], { ...r.towns[0], name: 'Fern Gap' }] };
    expect(detail(two, ruler(), 'food').up.sum.parts.map((p) => p.what)).toEqual(['4 workers', '4 farmers', '2 Town Halls']);
    expect(detail({ ...r, gold: Q.dec('3.52').toJSON() }, ruler(), 'gold').ends[0]).toBe('The coins: 🪙 3 × 1 + ⚪ 5 × 0.1 + 🟤 2 × 0.01 = 3.52.');
  });

  it('shows an army’s strength with what the ruler carries', () => {
    const r: Realm = { ...founded(), army: slotsFrom({ drone: 5, wolf: 3 } as Record<UnitId, number>).slots, gear: { on: { right: 'starsteel-blade' }, since: { right: 1 }, bag: [] } };
    expect(sumText(strengthSum(fightingArmy(r)))).toBe('🐝 5 × 1.5 + 🐺 3 × 1.2 + 🌠 2.0 = 13.1');
  });

  it('says how Harvest Day comes to its numbers', () => {
    const r: Realm = { ...founded(), food: Q.int(10).toJSON() }, h = harvest(r, ruler(), Q.dec('3.6'));
    expect(h.news.slice(0, 3)).toEqual(['🪙 The tax collectors: 6 + 3.6 = 9.6 gold.', '🪙 Coin Keeper: 9.6 + 0.5 = 10.1 gold.', '🌾 Green Thumb: 10 + 3 = 13 food.']);
    expect(h.news).toContain('👥 Clover Hollow grew: 4 + 1 = 5 citizens. The welcome feast: 13 − 4 = 9 food.');
    const poor = harvest({ ...r, food: Q.dec('2.5').toJSON() }, ruler(['sage', 'beloved', 'keen-eye']), Q.int(3));
    expect(poor.news).toContain('👥 Clover Hollow needs 4 citizens × 2 = 8 food in the stores to grow. They have 2.5: 8 − 2.5 = 5.5 more to go.');
  });
});
