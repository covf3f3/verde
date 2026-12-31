/**
 * The two bolder rivals (M3i) [Sean 12/24]: Count Antonio and Emperor Peng, "two more aggressive counterparts to Queen
 * Bea and King Otto," who are "more likely to attack the player, particularly if there are weakly defended towns near
 * them." Where they live, when they're met, what tempts them and what keeps them home, their spells, and a friend's help.
 */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { DEFAULT_PACKS, PACKS } from '../src/math/skills';
import type { RulerChoice } from '../src/game/data';
import { armySize, armyStrength, countsOf, emptySlots, slotsFrom } from '../src/game/army';
import { distance, idx, neighbors, packBits, stepsOver, unpackBits, type Hex } from '../src/game/island';
import { TOWN_SPACING, exploredSet, foodDay, foundTown, goodsDay, goodsSums, isHarvestDay, islandOf, newRealm, realmMeal, realmProblem, upgradeRealm, type Realm, type Town } from '../src/game/realm';
import { newGuide, due, lesson, playedBefore } from '../src/game/guide';
import { OPENINGS } from '../src/game/opens';
import { nextDay } from '../src/game/events';
import {
  BOLD, FRIEND_NEEDS, GIFT_REST, MEET_GAP, PEACE_DAYS, PEACE_NEEDS, RIVALS, TOLL, atPeace, change, friendlyAt, guardNow, letterDay, levelOf, levelsFor, meet, meetIfSeen, metRivals, rival, watchBorder, type RivalId,
} from '../src/game/rivals';
import { RIVAL_TALES, TERMS, rivalMorning, rivalProblem, sendGift, signTreaty, treatyProblem } from '../src/game/embassy';
import { TEMPT_WITHIN, WAR_GAP, WAR_REST, armyOf, atWar, guardLine, guardOf, loseTown, march, marchTarget, musters, promised, tempted, turnBack, wary, warMorning, wouldMarch } from '../src/game/war';
import { AID_REST, aidProblem, helper, marching, sendAid } from '../src/game/aid';
import { breakSpell, onYou, skyWords, spellMorning, theirSpells } from '../src/game/across';
import { detail } from '../src/game/ledger';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['green-thumb', 'keen-eye', 'coin-keeper'] });
const start = (seed = 0, who = ruler()): Realm => foundTown(newRealm(who, 1766070000000 + seed * 7919), who, 'Clover Hollow');
/** A realm on `day` with three towns of the student's: the first, one right beside this ruler's first town, and one far from it. Guards by hand. */
const near = (id: RivalId, o: { trust?: number; guards?: number[]; day?: number; theirs?: number } = {}): Realm => {
  const r0 = start(), v = rival(r0, id), t = r0.towns[0], a = v.towns[0], own = (k: number, x: number, y: number, n: number): Town => ({ ...t, name: ['Clover Hollow', 'Fern Gap', 'Far Meadow'][k], x, y, citizens: 9, founded: 20, garrison: n ? slotsFrom({ drone: n }).slots : emptySlots() });
  const g = o.guards ?? [0, 2, 0], far = { x: a.x > 72 ? a.x - 60 : a.x + 60, y: a.y };
  return change({ ...r0, day: o.day ?? 90, gold: Q.int(40).toJSON(), food: Q.int(90).toJSON(), wood: 40, stone: 40, towns: [own(0, t.x, t.y, g[0]), own(1, a.x + TOWN_SPACING, a.y, g[1]), own(2, far.x, far.y, g[2])], magic: { ...r0.magic!, known: ['thornskin'], mana: 20 } },
    id, { met: 80, how: 'letter', trust: o.trust ?? 0, next: 0, towns: v.towns.map((x) => ({ ...x, guard: o.theirs ?? 9 })) });
};
const both = ['antonio', 'peng'] as const;

describe('every realm has all three rulers', () => {
  it('puts the two bolder ones farther out than the first neighbor, clear of everyone, on 30 maps', () => {
    for (let seed = 0; seed < 30; seed++) {
      const r = start(seed, ruler(seed % 2 ? 'hive' : 'bramble')), s = islandOf(r).start, all = r.rivals!.flatMap((v) => v.towns.map((t) => ({ ...t, id: v.id })));
      expect(r.rivals!.map((v) => v.id)).toEqual([seed % 2 ? 'otto' : 'bea', ...BOLD]);
      for (const v of r.rivals!.slice(1)) { expect(v.towns, `map ${seed}`).toHaveLength(2); expect(distance(v.towns[0], s), `map ${seed}`).toBeGreaterThanOrEqual(24); }
      for (const a of all) { for (const b of all) if (a !== b) expect(distance(a, b)).toBeGreaterThanOrEqual(TOWN_SPACING); expect(exploredSet(r).has(idx(a)), 'under the fog').toBe(false); }
    }
  });
  it('gives an older realm the two it’s missing, clear of the student’s towns, and leaves the first neighbor as it was', () => {
    const r = start(4), old: Realm = { ...r, day: 60, rivals: [change(r, 'otto', { met: 45, how: 'found', trust: 7 }).rivals![0]] }, up = upgradeRealm(old, ruler());
    expect(up.rivals!.map((v) => v.id)).toEqual(['otto', 'antonio', 'peng']);
    expect(up.rivals![0]).toEqual(old.rivals![0]);
    for (const v of up.rivals!.slice(1)) for (const t of v.towns) for (const mine of up.towns) expect(distance(t, mine)).toBeGreaterThanOrEqual(TOWN_SPACING);
    expect(upgradeRealm(up, ruler()).rivals).toEqual(up.rivals);
    // With half the map explored, they move in where the student hasn't been.
    const isl = islandOf(r), half = new Set(Array.from({ length: isl.tiles.length }, (_, i) => i).filter((i) => i % 144 < isl.start.x + 6)), wide = upgradeRealm({ ...old, explored: packBits(half) }, ruler());
    for (const v of wide.rivals!.slice(1)) for (const t of v.towns) expect(half.has(idx(t)), v.id).toBe(false);
    expect(realmProblem(JSON.parse(JSON.stringify(up)))).toBeNull();
  });
});

describe('meeting them: one new face at a time', () => {
  it('keeps each one’s gates shut until a day of their own, and then a messenger comes four days later', () => {
    let r: Realm = { ...start(2), day: 70, guide: newGuide(), raids: { n: 9, held: 9, lost: 0, next: 9999 } };
    r = change(r, 'otto', { met: 45, how: 'letter', trust: 12, peace: { from: 45, until: 999 }, helped: true });
    const seen = { ...r, explored: '_'.repeat(r.explored.length) };
    expect(metRivals(meetIfSeen(seen, ruler())).map((v) => v.id)).toEqual(['otto']); // found early: a sign on a shut gate
    expect(metRivals(meetIfSeen({ ...seen, day: OPENINGS.antonio.day }, ruler())).map((v) => v.id)).toEqual(['otto', 'antonio']);
    const came: Record<string, number> = {};
    for (; r.day < 95;) { r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, event: null, food: '400/1' }, ruler(), 'none').realm; for (const v of metRivals(r)) came[v.id] ??= r.day; r = { ...r, rivals: r.rivals!.map(({ hello: _h, note: _n, ...v }) => v) }; }
    expect(came).toMatchObject({ antonio: letterDay('antonio'), peng: letterDay('peng') });
    expect([letterDay('otto'), letterDay('antonio'), letterDay('peng')]).toEqual([45, 80, 87]);
  });
  it('never sends two messengers within five days, even to a realm where everything is open', () => {
    let r: Realm = { ...start(5), day: 120, guide: playedBefore() };
    const days: number[] = [];
    for (let d = 0; d < 20; d++) { const was = metRivals(r).length; r = rivalMorning({ ...r, day: r.day + 1 }, ruler(), false).realm; r = { ...r, rivals: r.rivals!.map(({ hello: _h, ...v }) => v) }; if (metRivals(r).length > was) days.push(r.day); }
    expect(days).toHaveLength(3);
    // Nor on two mornings in a row when the whole map is known.
    let s: Realm = { ...start(5), day: 120, guide: playedBefore(), explored: '_'.repeat(r.explored.length) };
    s = rivalMorning(s, ruler(), false).realm; s = rivalMorning({ ...s, day: 121, rivals: s.rivals!.map(({ hello: _h, ...v }) => v) }, ruler(), false).realm;
    expect(metRivals(s)).toHaveLength(1);
    for (const [i, d] of days.entries()) if (i) expect(d - days[i - 1]).toBeGreaterThanOrEqual(MEET_GAP);
  });
});

describe('trust and treaties, each ruler’s own way', () => {
  it('takes 5 trust for a treaty with either of them, and 3 with the first neighbors', () => {
    expect(Object.fromEntries(Object.values(RIVALS).map((d) => [d.id, d.ways.trusts]))).toEqual({ otto: PEACE_NEEDS, bea: PEACE_NEEDS, antonio: 5, peng: 5 });
    for (const id of both) {
      const r = near(id, { trust: 4 });
      expect(treatyProblem(r, id)).toContain('5 − 4 = 1 more');
      expect(treatyProblem(change(r, id, { trust: 5 }), id)).toBeNull();
      expect(levelsFor(id).map((l) => l.min)).toEqual([0, 5, 7, FRIEND_NEEDS]);
      expect(levelOf({ ...rival(r, id), trust: 5 }).id).toBe('curious');
      expect(wary(change(r, id, { trust: 4 }), { ...rival(r, id), trust: 4 })).toBe(true);
    }
    expect([friendlyAt('otto'), friendlyAt('peng')]).toEqual([6, 7]);
  });
  it('Emperor Peng’s treaty lasts 14 days, and every gift starts them over', () => {
    const r = change(near('peng', { trust: 5 }), 'peng', { gift: undefined }), signed = signTreaty(r, 'peng', false).realm;
    expect(rival(signed, 'peng').peace).toEqual({ from: 90, until: 104 });
    const x = sendGift({ ...signed, day: 97 }, 'peng', 'food', false), v = rival(x.realm, 'peng');
    expect(v.peace!.until).toBe(111);
    expect(x.more.join(' ')).toContain('97 + 14 = 111');
    expect(checkSums(x.more.join(' '))).toEqual([]);
    expect(TERMS('peng').some((t) => t.includes('14 days'))).toBe(true);
    expect(rival(signTreaty(near('antonio', { trust: 5 }), 'antonio', false).realm, 'antonio').peace!.until).toBe(90 + PEACE_DAYS);
    expect(rival(sendGift({ ...signTreaty(near('antonio', { trust: 5 }), 'antonio', false).realm, day: 90 + GIFT_REST }, 'antonio', 'food', false).realm, 'antonio').peace!.until).toBe(90 + PEACE_DAYS); // nobody else asks for tribute
  });
  it('two treaties turn back two raiders each, and two always come', () => {
    let r = near('antonio');
    for (const id of ['antonio', 'peng'] as const) r = change(r, id, { met: 80, peace: { from: 80, until: 200 } });
    const x = watchBorder(r, 12);
    expect([x.count, watchBorder(r, 5).count, watchBorder(r, 2).count]).toEqual([8, 2, 2]);
    expect(x.line).toContain('12 − 2 − 2 = 8');
    expect(checkSums(x.line!)).toEqual([]);
  });
});

describe('a weak town near theirs [Sean 12/24: "more likely to attack the player, particularly if there are weakly defended towns near them"]', () => {
  it('tempts them even when they trust the student enough for a treaty; a treaty, a truce or a true friend is safe', () => {
    for (const id of both) {
      const r = near(id, { trust: 8 }), v = rival(r, id);
      expect([wary(r, v), tempted(r, v), wouldMarch(r, v), marchTarget(r, v)], id).toEqual([false, 1, true, 1]);
      for (const x of [{ peace: { from: 80, until: 99 } }, { truce: 99 }, { trust: FRIEND_NEEDS }]) { const s = change(r, id, x); expect(wouldMarch(s, rival(s, id)), JSON.stringify(x)).toBe(false); }
    }
    const calm = near('antonio'), otto = change(calm, 'otto', { met: 45, trust: 3 });
    expect([tempted(otto, rival(otto, 'otto')), wouldMarch(otto, rival(otto, 'otto'))]).toEqual([-1, false]); // the first neighbors never are
  });
  it('picks the weakest one near them, never the first town, and leaves alone a town guarded as strongly as they’d come', () => {
    const r = near('peng', { guards: [0, 3, 0] }), v = rival(r, 'peng'), army = armyStrength(musters(r, 'peng').troops);
    expect(marchTarget(r, v)).toBe(1); // the far one has nobody at all, but this one is near
    expect(distance(r.towns[1], v.towns[0])).toBeLessThanOrEqual(TEMPT_WITHIN);
    const strong = near('peng', { guards: [0, 9, 0] });
    expect(guardOf(strong, 1).total.lt(army)).toBe(false);
    expect([tempted(strong, rival(strong, 'peng')), marchTarget(strong, rival(strong, 'peng'))]).toEqual([-1, 2]); // with little trust they'd still go for the weak one far away
    const both_ = near('peng', { guards: [0, 9, 9] });
    expect(marchTarget(both_, rival(both_, 'peng'))).toBe(-1);
    expect(marchTarget({ ...r, towns: [r.towns[0]] }, v)).toBe(-1);
  });
  it('Count Antonio sends a third of his soldiers, and Emperor Peng a half, worked out', () => {
    const a = musters(near('antonio', { theirs: 10 }), 'antonio'), p = musters(near('peng', { theirs: 9 }), 'peng');
    expect([a.n, a.words]).toEqual([6, '20 − 2 = 18, and 1/3 × 18 = 6']);
    expect([p.n, p.words]).toEqual([9, '1/2 × 18 = 9']);
    for (const x of [a, p]) expect(checkSums(x.words)).toEqual([]);
  });
  it('writes a week ahead and says how many are coming; a guard that strong on the day keeps them home, worked out', () => {
    for (const id of both) {
      const r = warMorning(near(id, { trust: 6 })).realm, w = rival(r, id).warning!, p = promised(r, id)!;
      expect(w).toMatchObject({ day: 90, town: 1, n: musters(r, id).n, weak: true });
      expect(w.go - 90).toBeGreaterThanOrEqual(7);
      expect([isHarvestDay(w.go), p.ready]).toEqual([false, false]);
      const line = guardLine(p, 'Fern Gap');
      expect(line).toContain('more keeps them home');
      expect(checkSums(line), line).toEqual([]);
      const guarded: Realm = { ...r, day: w.go, towns: r.towns.map((t, i) => (i === 1 ? { ...t, garrison: slotsFrom({ drone: w.n! }).slots } : t)) }, out = warMorning(guarded).realm;
      expect([rival(out, id).note, rival(out, id).warning, !!armyOf(out, id), atWar(rival(out, id))]).toEqual(['strong', undefined, false, false]);
      expect(rival(out, id).next).toBe(w.go + RIVALS[id].ways.rests);
      const came = warMorning({ ...r, day: w.go }), m = armyOf(came.realm, id)!;
      expect([m.count, m.raid!.town, atWar(rival(came.realm, id))]).toEqual([w.n, 1, true]);
      expect(came.news.join(' ')).toContain('just as the letter said');
    }
  });
  it('a gift or a treaty calls it off too, and trust alone doesn’t once a weak town has tempted them', () => {
    const r = warMorning(near('antonio', { trust: 6 })).realm, next = { ...r, day: 91 };
    expect(rival(warMorning(next).realm, 'antonio').warning).toBeDefined();
    expect(rival(warMorning(sendGift(next, 'antonio', 'stone', false).realm).realm, 'antonio').note).toBe('calm');
    expect(rival(warMorning(signTreaty(next, 'antonio', false).realm).realm, 'antonio').note).toBe('calm');
  });
  it('rests 14 days, not 28, and nobody else writes for a week after anyone’s attack', () => {
    let r = near('antonio');
    for (const id of ['otto', 'peng'] as const) r = change(r, id, { met: 60, trust: 0, next: 0 });
    const home = turnBack({ ...r, day: 100 }, 'antonio');
    expect([rival(home, 'antonio').next, rival(home, 'peng').next]).toEqual([114, 100 + WAR_GAP]);
    expect(rival(turnBack({ ...r, day: 100 }, 'otto'), 'otto').next).toBe(100 + WAR_REST);
    for (let k = 0; k < 60; k++) { // and never two armies, or two letters, at once
      const x = nextDay({ ...r, food: '400/1', gold: '60/1', event: null, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, monsters: r.monsters.filter((m) => !m.raid || m.raid.day > r.day) }, ruler(), 'none').realm;
      expect(x.rivals!.filter((v) => v.warning || v.out).length).toBeLessThanOrEqual(1);
      expect(x.monsters.filter((m) => m.raid).length).toBeLessThanOrEqual(1);
      r = x;
    }
  });
  it('a town that falls to them can still be won back, and the first town never falls', () => {
    const r = march({ ...near('peng'), day: 91 }, 'peng', 1).realm, lost = loseTown(r, ruler(), 'peng', 1, { squirrel: 5 });
    expect(rival(lost.realm, 'peng').towns.at(-1)).toMatchObject({ name: 'Fern Gap', guard: 5 });
    expect(realmProblem(JSON.parse(JSON.stringify(lost.realm)))).toBeNull();
    expect(() => loseTown(r, ruler(), 'peng', 0, { squirrel: 5 })).toThrow();
  });
});

describe('their spells', () => {
  const under = (id: RivalId): Realm => change(near(id), id, { sky: { since: 89 }, again: { sky: 0, hex: 0, charm: 999 } });
  it('Count Antonio’s toll takes 0.5 gold from the realm’s day, shown as something that drains, and never more than it makes', () => {
    const r0 = near('antonio'), rich = { ...r0, towns: r0.towns.map((t) => ({ ...t, built: [...new Set([...t.built, 'market'])] as Town['built'] })) }, r = change(rich, 'antonio', { sky: { since: 89 } });
    expect(goodsDay(rich).gold.sub(goodsDay(r).gold).toDecimal(1)).toBe(TOLL);
    expect(checkSums(skyWords(r, ruler(), 'antonio'))).toEqual([]);
    const d = detail(r, ruler(), 'gold');
    expect([d.down!.sum.total.toDecimal(1), d.up.sum.total.eq(goodsDay(rich).gold)]).toEqual([TOLL, true]);
    for (const l of d.ends) expect(checkSums(l), l).toEqual([]);
    const poor = change(r0, 'antonio', { sky: { since: 89 } }), g = goodsSums(poor).gold;
    expect([g.total.toDecimal(1), g.parts.some((p) => p.less)]).toEqual([goodsSums(r0).gold.total.toDecimal(1), false]);
    expect(skyWords(poor, ruler(), 'antonio')).toContain('costs you nothing');
  });
  it('Emperor Peng’s Long Winter feeds hot soup to every town: 1 more food each', () => {
    const r0 = near('peng'), r = under('peng');
    expect(foodDay(r).eats.sub(foodDay(r0).eats).toJSON()).toBe(Q.int(3).toJSON());
    expect(realmMeal(r).parts.at(-1)!.what).toContain('soup');
    expect(skyWords(r, ruler(), 'peng')).toBe('3 towns × 1 = 3 more food eaten a day.');
  });
  it('breaking either one ends it, with the change worked out, and a treaty does too', () => {
    for (const id of both) {
      const r1 = under(id), r = { ...r1, towns: r1.towns.map((t) => ({ ...t, built: [...new Set([...t.built, 'market'])] as Town['built'] })), magic: { ...r1.magic!, known: ['spellbreaker' as const], mana: 20 } }, x = breakSpell(r, ruler(), { kind: 'sky', id }, true);
      expect([rival(x.realm, id).sky, x.lines.length >= 3]).toEqual([undefined, true]);
      for (const l of x.lines) expect(checkSums(l), l).toEqual([]);
      expect(onYou(signTreaty(change(r, id, { trust: 5 }), id, false).realm)).toEqual([]);
    }
  });
  it('only one ruler’s spell covers the world at a time', () => {
    let r = under('antonio');
    r = change(r, 'peng', { met: 80, trust: 0, again: { sky: 0, hex: 999, charm: 999 } });
    for (let k = 0; k < 10; k++) r = spellMorning({ ...r, day: r.day + 1 }, ruler()).realm;
    expect(r.rivals!.filter((v) => v.sky).map((v) => v.id)).toEqual(['antonio']);
  });
  it('Count Antonio hexes a town as soon as his letter is out, before any war, and peace ends it', () => {
    const r = change(near('antonio'), 'antonio', { warning: { day: 90, go: 97, town: 1, n: 6 }, again: { sky: 999, hex: 0, charm: 999 } }), x = spellMorning({ ...r, day: 92 }, ruler()).realm;
    expect(x.towns.some((t) => t.hex?.by === 'antonio')).toBe(true);
    expect(signTreaty(change(x, 'antonio', { trust: 5 }), 'antonio', false).realm.towns.some((t) => t.hex)).toBe(false);
    const p = change(near('peng'), 'peng', { warning: { day: 90, go: 97, town: 1, n: 9 }, again: { sky: 999, hex: 0, charm: 999 } });
    expect(spellMorning({ ...p, day: 92 }, ruler()).realm.towns.some((t) => t.hex)).toBe(false);
  });
});

describe('a friend’s help (M3i)', () => {
  const coming = (n: number): Realm => { const r = march({ ...near('antonio', { theirs: 9 }), day: 92 }, 'antonio', 1).realm; return change({ ...r, monsters: r.monsters.map((m) => (m.raid ? { ...m, count: n } : m)) }, 'otto', { met: 45, trust: 6 }); };
  it('turns half of the army round with the math right, and a quarter without: asking always helps', () => {
    for (const n of [2, 3, 5, 8, 12, 13, 24]) for (const right of [true, false]) {
      const r = coming(n), x = sendAid(r, 'otto', right), back = Math.max(1, Math.floor(n / (right ? 2 : 4))), m = armyOf(x.realm, 'antonio')!;
      expect([m.count, rival(x.realm, 'otto').aided]).toEqual([n - back, 92]);
      const all = (y: Realm) => rival(y, 'antonio').towns.reduce((a, t) => a + guardNow('antonio', t, y.day), 0);
      expect(all(x.realm) - all(r)).toBe(back); // they walk home
      for (const l of x.lines) expect(checkSums(l), l).toEqual([]);
      expect([m.scouted, m.asked]).toEqual([undefined, undefined]);
      expect(realmProblem(JSON.parse(JSON.stringify(x.realm)))).toBeNull();
    }
  });
  it('asks a friend who isn’t at war and has rested, and says why one can’t come', () => {
    const r = coming(12);
    expect([marching(r)?.foe, helper(r)?.id]).toEqual(['antonio', 'otto']);
    expect(aidProblem(r, 'antonio')).toBeUndefined(); // it's his army
    expect(aidProblem(change(r, 'otto', { trust: 4 }), 'otto')).toContain('6 − 4 = 2 more');
    expect(aidProblem(change(r, 'otto', { war: 80 }), 'otto')).toBeUndefined();
    const again = sendAid(r, 'otto', true).realm;
    expect(aidProblem(again, 'otto')).toContain(`92 + ${AID_REST} = 106`);
    expect(aidProblem({ ...again, day: 106 }, 'otto')).toBeNull();
    expect(aidProblem(near('antonio'), 'otto')).toBeUndefined(); // nobody is marching
    expect(armySize(countsOf(again.army))).toBe(armySize(countsOf(r.army)));
  });
  it('asks for scaling once Lesson 21 opens it, and for what’s open before that', () => {
    const r = coming(12), all = PACKS.map((p) => p.id);
    expect(rivalProblem(r, 'otto', 'aid', all).skill).toBe('scale');
    const early = rivalProblem(r, 'otto', 'aid', DEFAULT_PACKS.filter((p) => !['scaling', 'shares', 'fracmul', 'fracarea', 'mixedarea'].includes(p)));
    expect(['mulw', 'addsub']).toContain(early.skill);
    expect(Object.keys(RIVAL_TALES.aid).filter((s) => s !== 'fword' && s !== 'udiv').sort()).toEqual(['addsub', 'farea', 'fmul', 'mulw', 'scale', 'share']);
  });
});

describe('their tips', () => {
  it('points at the weak town that tempts the Count, and it’s gone with a guard or a treaty', () => {
    const r: Realm = { ...near('antonio', { trust: 6 }), guide: newGuide() }, tip = lesson('weaktown')!;
    expect(tip.when(r, ruler())).toBe(true);
    expect(typeof tip.at === 'string' ? tip.at : tip.at(r)).toContain(String(idx(r.towns[1])));
    expect(tip.when({ ...r, towns: r.towns.map((t) => ({ ...t, garrison: slotsFrom({ drone: 12 }).slots })) }, ruler())).toBe(false);
    const signed = signTreaty(r, 'antonio', false).realm;
    expect([tip.when(signed, ruler()), tip.done(signed, ruler()), atPeace(signed, rival(signed, 'antonio'))]).toEqual([false, true, true]);
    expect(due({ ...r, guide: playedBefore() }, ruler(), 'island', new Set()).some((l) => l.id === 'weaktown')).toBe(false);
  });
});

describe('what they say', () => {
  it('fits a bubble, and has a line for every moment a bold ruler has', () => {
    for (const id of both) {
      const d = RIVALS[id];
      for (const s of [...Object.values(d.says), ...Object.values(d.ways.bold!), ...Object.values(d.ways.casts).flatMap((c) => [c.says, c.text])]) {
        expect(s.split(' ').length, s).toBeLessThanOrEqual(32);
        expect(s).not.toMatch(/excellent|perfect|amazing|great job|add a zero|move the decimal/i);
      }
      expect([d.ways.bold!.tempted.includes('{town}'), d.ways.bold!.tempted.includes('{n}')]).toEqual([true, true]);
    }
    expect(new Set(Object.values(RIVALS).map((d) => d.week)).size).toBe(4);
    expect(unpackBits('').size).toBe(0);
    expect(theirSpells(near('antonio'))).toEqual([]);
    expect(meet(near('antonio'), ruler(), rival(near('peng'), 'peng'), 'found')).toBeTruthy();
  });
});

describe('holding a pass (M5d) [Sean 12/31: "strategic spots to possess"]', () => {
  /** The student's weak town 20 steps up the road from a bold ruler's gate, and one 9 steps up it, with a guard of `n`. */
  const held = (id: RivalId, n: number | null, seed = 0): Realm => {
    const r0 = start(seed), v = rival(r0, id), t = r0.towns[0], isl = islandOf(r0), home = v.towns[0], from = stepsOver(isl, home), back = stepsOver(isl, t);
    let at: Hex = home; const road: Hex[] = [];
    while (from[idx(at)] < 20) { at = neighbors(at).find((m) => back[idx(m)] === back[idx(at)] - 1)!; road.push(at); }
    const own = (name: string, h: Hex, k: number): Town => ({ ...t, name, x: h.x, y: h.y, citizens: 9, founded: 20, garrison: k ? slotsFrom({ drone: k }).slots : emptySlots() });
    return change({ ...r0, day: 90, towns: [{ ...t, garrison: slotsFrom({ drone: 1 }).slots }, own('Far Meadow', road[19], 1), ...(n === null ? [] : [own('Pass Town', road[8], n)])] }, id, { met: 80, how: 'letter', trust: 0, next: 0, towns: [{ ...home, guard: 12 }] });
  };
  it('a bold ruler won’t march past a strong town to a weak one behind it, and takes a weak one on the way first', () => {
    for (const id of both) for (const seed of [0, 1, 2, 3]) {
      const open = held(id, null, seed), weak = held(id, 1, seed), strong = held(id, 40, seed), v = (r: Realm) => rival(r, id);
      expect(marchTarget(open, v(open)), `${id} ${seed}: nothing in the way`).toBe(1);
      expect(marchTarget(weak, v(weak)), `${id} ${seed}: a weak town on the road`).toBe(2);
      expect([marchTarget(strong, v(strong)), tempted(strong, v(strong))], `${id} ${seed}: a strong one`).toEqual([-1, -1]);
    }
  });
});
