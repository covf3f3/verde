import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { TRADES, foundTown, goldOf, newRealm, realmProblem, trade, type Realm, type TradeId } from '../src/game/realm';
import { slotsFrom, type Monster } from '../src/game/army';
import { knownToday, rememberAsked, rustyReport } from '../src/game/reports';
import { rememberScouting } from '../src/game/battle';
import { HANKS_CUT, hankOrder, keepOrders, ordersToday } from '../src/game/orders';
import { castingProblem, leastPracticed, recordMove } from '../src/game/mathmove';
import { autoFight, startFight } from '../src/game/fight';
import { hitStory } from '../src/game/hitmath';
import { modelFor } from '../src/game/models';
import { realmOn, realmProblems } from '../tools/verify/realm_problems';
import { compareWith } from '../src/math/generators';

const { checkSums, countSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[]; countSums: (t: string) => number };

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };
const founded = (): Realm => ({ ...foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), day: 9, gold: Q.int(12).toJSON() });
const golems = (count: number, more: Partial<Monster> = {}): Monster => ({ id: 1, kind: 'lair', unit: 'golem', count, x: 70, y: 70, ...more });
const all = realmProblems(10);

describe('Rusty’s reports (M2l)', () => {
  it('compares only in a close fight, where the whole numbers match, so the decimals decide it', () => {
    let close = 0, worked = 0;
    for (let s = 0; s < 40; s++) for (const rung of [1, 3, 5]) {
      const r = realmOn(rung, null, s);
      for (const m of r.monsters.slice(0, 12)) {
        const rep = rustyReport(r, m);
        if (rep.skill === 'cmp') { close++; expect(rep.army.floor()).toBe(rep.foe.floor()); } else { worked++; expect(['read', 'addsub', 'round']).toContain(rep.skill); }
      }
    }
    expect(close).toBeGreaterThan(5);
    expect(worked).toBeGreaterThan(close);
  });

  it('gives a strength near the monsters’ real one, and the answer is that strength', () => {
    for (const x of all.filter((y) => y.from === 'rusty')) {
      const got = Q.fromJSON(x.near!.got), real = Q.fromJSON(x.near!.want);
      if (x.p.skill !== 'cmp' && x.p.skill !== 'scale') expect(x.p.answer.value).toBe(x.near!.got);
      expect((got.gt(real) ? got.sub(real) : real.sub(got)).gt(Q.of(3, 2)), `${x.story} ${x.p.ask}`).toBe(false);
    }
  });

  it('says on the call screen where the number came from, with a true sum when there is one', () => {
    let sums = 0;
    for (let seed = 0; seed < 20; seed++) for (const rung of [1, 2, 3, 4, 5]) for (const skill of ['addsub', 'round'] as const) {
      const m = golems(4 + (seed % 9)), rep = rustyReport({ ...realmOn(rung, skill, seed), monsters: [m] }, m);
      expect(checkSums(rep.how), rep.how).toEqual([]);
      if (rep.skill === 'addsub') { sums += countSums(rep.how); expect(rep.how.endsWith(`= ${rep.problem.answer.display}`), rep.how).toBe(true); }
      if (rep.skill === 'round') expect(rep.how).toMatch(/^\d+\.\d+, rounded to the nearest (whole number|tenth|hundredth)$/);
    }
    expect(sums).toBeGreaterThan(60);
  });

  it('asks the skill practiced longest ago, and keeps it for that stack all day', () => {
    const r = realmOn(2, 'round', 4), m = golems(9);
    const with1 = { ...r, monsters: [m] }, first = rustyReport(with1, m);
    expect(first.skill).toBe('round');
    const kept = rememberAsked(with1, 1, first.skill), later = recordMove(kept, 'round', 'missed').realm;
    expect(rustyReport(later, later.monsters[0]).problem.ask).toBe(first.problem.ask); // walked away and came back
    expect(rustyReport({ ...later, day: later.day + 1 }, later.monsters[0]).skill).not.toBe('round'); // tomorrow, another
    expect(realmProblem(JSON.parse(JSON.stringify(later)))).toBeNull();
    expect(realmProblem({ ...later, monsters: [{ ...m, asked: { day: 2, skill: 'divd' } }] })).toBe('monsters');
  });

  it('knows a stack worked out earlier today, and forgets by tomorrow', () => {
    const r = { ...realmOn(1, 'read', 3), monsters: [golems(9)] }, rep = rustyReport(r, r.monsters[0]), after = rememberScouting(r, rep);
    expect(knownToday(r, r.monsters[0])).toBeNull();
    expect(knownToday(after, after.monsters[0])?.text).toBe(rep.foeText);
    expect(knownToday({ ...after, day: after.day + 1 }, after.monsters[0])).toBeNull();
  });

  it('leaves out skills in packs the teacher closed', () => {
    const r = realmOn(1, 'read', 3);
    for (const m of r.monsters.slice(0, 6)) expect(rustyReport(r, m, ['decmul']).skill).toBe('cmp'); // nothing else is open
  });

  it('a solved report makes the army’s first planned hit × 1.5, once, with its math shown', () => {
    const o = { seed: 7, army: slotsFrom({ squirrel: 4 }).slots, fights: () => true, monster: golems(3) };
    const f = autoFight(startFight({ ...o, plan: true })), mine = f.log.filter((h) => f.fighters.find((x) => x.id === h.by)?.side === 'army');
    expect(mine[0].luck).toBe('plan');
    expect(mine[0].dmg).toBe(Q.dec(mine[0].total).mul(Q.of(3, 2)).toDecimal(1));
    expect(f.log.filter((h) => h.luck === 'plan').length).toBe(1);
    expect(hitStory(f, mine[0])).toContain('Planned hit! 6.0 × 1.5 = 9.0');
    expect(autoFight(startFight(o)).log.some((h) => h.luck === 'plan')).toBe(false);
  });
});

describe('Hank’s orders (M2l)', () => {
  it('asks for three different skills a day, the least recently practiced first, and keeps them all day', () => {
    const r = realmOn(2, 'pv', 6), asks = ordersToday(r);
    expect(new Set(Object.values(asks)).size).toBe(3);
    expect(Object.values(asks)).toContain('pv');
    const kept = keepOrders(r), later = recordMove(recordMove(kept, 'pv', 'first').realm, 'p10', 'first').realm;
    expect(ordersToday(later)).toEqual(asks);
    expect(keepOrders(later)).toBe(later);
    expect(trade(kept, ruler, 'wood', Q.dec('2.5')).traded).toEqual({ day: r.day, kinds: ['wood'], asks });
    expect(realmProblem(JSON.parse(JSON.stringify(kept)))).toBeNull();
    expect(realmProblem({ ...kept, traded: { day: 1, kinds: [], asks: { wood: 'mulw' as never } } })).toBe('traded');
  });

  it('keeps every price in the trade’s gold band, to the copper, whatever the step', () => {
    const band: Record<TradeId, number> = { wood: 2, 'sell-wood': 1, stone: 3, 'sell-stone': 1, food: 1 };
    for (const x of all.filter((y) => y.from === 'hank')) {
      expect(x.fair!.floor(), `${x.kind}: ${x.story}`).toBe(band[x.kind!]);
      expect(x.fair!.mul(Q.int(100)).isInt() && x.hanks!.mul(Q.int(100)).isInt()).toBe(true);
      if (x.p.skill === 'cmp') continue;
      const worse = TRADES[x.kind!].verb === 'sell' ? x.fair!.sub(x.hanks!) : x.hanks!.sub(x.fair!);
      expect(worse.eq(HANKS_CUT)).toBe(true); // Hank rounds in his own favor
    }
  });

  it('never has the student hand over more gold than the treasury holds', () => {
    let change = 0;
    for (let s = 0; s < 60; s++) for (let rung = 1; rung <= 5; rung++) {
      const r = realmOn(rung, 'addsub', s), o = hankOrder({ ...r, traded: { day: r.day, kinds: [], asks: { wood: 'addsub' } } }, 'wood');
      const m = /You hand Hank ([\d.]+) gold/.exec(o.story);
      if (m) { change++; expect(Q.dec(m[1]).gt(goldOf(r)), o.story).toBe(false); expect(o.problem.answer.value).toBe(Q.dec(m[1]).sub(o.fair).toJSON()); }
    }
    expect(change).toBeGreaterThan(30);
  });

  it('pays the exact price in other coins: ten silver or one hundred copper to a gold piece', () => {
    const coins = all.filter((x) => x.from === 'hank' && /coins make 1 gold coin/.test(x.story));
    expect(coins.length).toBeGreaterThan(10);
    for (const x of coins) {
      const ans = Q.fromJSON(x.p.answer.value!), silver = / silver\. Ten/.test(x.story);
      expect((silver ? ans : ans.div(Q.int(/copper/.test(x.story) ? 100 : 10))).toJSON(), x.story).toBe(x.fair!.toJSON());
    }
  });
});

describe('Cornelius’s potions (M2l)', () => {
  it('always works with fractions of a cup, the one practiced longest ago', () => {
    expect(castingProblem(realmOn(2, 'fadd', 1), 0).skill).toBe('fadd');
    expect(castingProblem(realmOn(2, 'fest', 1), 0).skill).toBe('fest');
    for (const x of all.filter((y) => y.from === 'cornelius')) expect(x.story).toMatch(/cup/);
    expect(leastPracticed(founded(), ['fadd', 'fest'], 1).length).toBe(2);
  });
});

describe('help on the new problems', () => {
  it('shows an empty chart for a number to write, and never the number', () => {
    const w = all.filter((x) => x.p.spec.op === 'write');
    expect(w.length).toBeGreaterThan(50);
    for (const x of w) {
      const m = modelFor(x.p, true)!;
      expect(m.caption).toBe('One digit goes in each place.');
      expect(x.p.worked.slice(0, -1).join(' ')).not.toContain(x.p.answer.display);
    }
  });

  it('fits both grids inside the comparing picture, even when the chart has only ones and tenths', () => {
    const svg = modelFor(compareWith('2.4', '2.2', 'less', 1, 3))!.svg;
    expect(Number(svg.match(/viewBox="0 0 ([\d.]+)/)![1])).toBeGreaterThanOrEqual(2 * 92 + 60);
  });
});
