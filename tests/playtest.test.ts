/** What Sean's own playtest found on 12/28 (M3v): things stay where they're put, long walks go on by themselves, day 4 with no forest or hills, and playing as a rival. */
import { describe, expect, it } from 'vitest';
import { RULERS, choiceProblems, type RulerChoice } from '../src/game/data';
import { nextDay } from '../src/game/events';
import { LESSONS, due, newGuide } from '../src/game/guide';
import { COLS, ROWS, distance, idx, packBits, type Hex } from '../src/game/island';
import { OPENINGS, isOpen } from '../src/game/opens';
import { changeAt, cutEach, keepOrder } from '../src/game/order';
import { claimSite, foundTown, goodsNews, march, marchReady, marchToday, newRealm, nextTo, realmProblem, setGoal, sites, trekTo, upgradeRealm, type Realm } from '../src/game/realm';
import { modelFor } from '../src/game/models';
import { generate } from '../src/math/generators';
import { SKILLS } from '../src/math/skills';
import type { SkillId } from '../src/math/problem';
import { iconed } from '../src/game/icons';
import { RIVALS, castFor, faceOf, gateOf, letterDay, metRivals, type RivalId } from '../src/game/rivals';

const who = (x: Partial<RulerChoice> = {}): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'beloved', 'keen-eye'], ...x });
const start = (k: number, w = who(), guided = false): Realm => foundTown(newRealm(w, 1766070000000 + k * 7919, guided ? newGuide() : undefined), w, 'Clover Hollow');
const ALL = packBits(new Set(Array.from({ length: COLS * ROWS }, (_, i) => i)));

describe('things stay where the student put them', () => {
  it('changes only the one that was tapped, whatever the others are', () => {
    const stood = ['farmer', 'farmer', 'laborer', 'worker', 'worker', 'worker'], after = changeAt(stood, 4, 'farmer');
    expect(after).toEqual(['farmer', 'farmer', 'laborer', 'worker', 'farmer', 'worker']);
    // the realm only counts them, sorted: everyone still stands where they were
    expect(keepOrder(after, ['farmer', 'farmer', 'farmer', 'laborer', 'worker', 'worker'])).toEqual(after);
  });
  it('gives a newcomer the end, and a place that opens up to whoever has none', () => {
    expect(keepOrder(['a', 'b', 'a'], ['a', 'a', 'b', 'c'])).toEqual(['a', 'b', 'a', 'c']);
    expect(keepOrder(['a', 'b', 'c'], ['a', 'c'])).toEqual(['a', 'c']);
    expect(keepOrder(null, ['x', 'y'])).toEqual(['x', 'y']);
    for (let n = 0; n < 200; n++) { // nothing is ever lost or made up
      const f = (k: number) => Array.from({ length: 1 + ((n * 7 + k) % 9) }, (_, i) => 'abcd'[(n * (i + 3) + k * i) % 4]), want = f(1).sort();
      expect([...keepOrder(f(0), want)].sort()).toEqual(want);
    }
  });
  it('cuts each piece of the Power bar where it is', () => expect(cutEach(['mana', 'lore'], 2)).toEqual(['mana', 'mana', 'lore', 'lore']));
});

describe('a walk that takes days [Sean 12/28: "Similar to Heroes movement"]', () => {
  const far = (r: Realm, days: number): Hex => {
    for (let i = 0; i < COLS * ROWS; i++) { const h = { x: i % COLS, y: Math.floor(i / COLS) }; if (distance(h, r.hero!) > 8 && distance(h, r.hero!) < 40) { const t = trekTo(r, who(), h); if (t && !t.beside && t.days.length === days) return h; } }
    throw new Error('no such hex');
  };
  it('gets there on the day the panel said, a day’s moves at a time, and then forgets the goal', () => {
    for (const k of [0, 1, 2]) {
      let r: Realm = { ...start(k), explored: ALL, monsters: [] };
      const to = far(r, 4);
      r = setGoal(r, to);
      expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
      for (let day = 0; day < 4; day++) {
        const m = marchToday(r, who());
        expect(marchReady(m)).toBe(true);
        expect(m!.left).toBe(3 - day);
        r = march(r, who()).realm;
        if (day < 3) { expect(r.goal).toEqual(to); expect(marchReady(marchToday(r, who()))).toBe(false); r = { ...r, movesLeft: 8 }; }
      }
      expect([r.hero, r.goal]).toEqual([to, undefined]);
    }
  });
  it('finds another way when something gets in the way, and stops beside a spot that something stands on', () => {
    const r0: Realm = { ...start(0), explored: ALL, monsters: [] }, to = far(r0, 3), foe = { ...start(0).monsters[0], x: to.x, y: to.y };
    let r = setGoal(r0, to);
    r = { ...march(r, who()).realm, monsters: [foe], movesLeft: 8 };
    for (let n = 0; n < 6 && r.goal; n++) r = { ...march(r, who()).realm, movesLeft: 8 };
    expect(r.goal).toBeUndefined();
    expect(distance(r.hero!, to)).toBe(1);
  });
  it('lets a student call it off, and refuses a goal off the map in a save', () => {
    const r = setGoal(start(0), { x: 9, y: 9 });
    expect(setGoal(r, null).goal).toBeUndefined();
    expect(marchToday(setGoal(r, null), who())).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, goal: { x: 999, y: 1 } })))).not.toBeNull();
  });
});

describe('day 4 in a town with no forest or no hills [Sean 12/28]', () => {
  const kinds = new Map<string, Realm>();
  for (let k = 0; k < 60; k++) { const r = start(k, who(), true), t = r.towns[0], key = `${nextTo(r, t, 'forest')} ${nextTo(r, t, 'hills')}`; if (!kinds.has(key)) kinds.set(key, r); }
  const day4 = (r: Realm): Realm => { let x = r; while (x.day < OPENINGS.goods.day) x = nextDay({ ...x, event: null }, who(), 'none').realm; return x; };
  it('happens in all four ways', () => expect(kinds.size).toBe(4));
  it('says only what this land can have, and where else the wood or stone comes from', () => {
    for (const [key, r] of kinds) {
      const x = day4(r), line = x.news.find((n) => n.startsWith('✨'))!, [forest, hills] = key.split(' ').map((v) => v === 'true');
      expect(line).toBe(goodsNews(x));
      expect(line.includes('sawmill'), key).toBe(!forest);
      expect(line.includes('stone pit'), key).toBe(!hills);
      expect(line.includes('New in the Builder’s Yard'), key).toBe(forest || hills);
    }
  });
  it('still has a tip, for the map this time, until a spot is claimed', () => {
    const x = day4(kinds.get('false false')!), tip = LESSONS.find((l) => l.id === 'goods')!, met = { ...x, guide: { ...x.guide!, seen: Object.fromEntries(['seedling', 'plant', 'farm', 'night', 'farmers', 'explore', 'ruler', 'claim'].map((id) => [id, [1, 1]])) } } as Realm;
    expect(isOpen(x, 'goods')).toBe(true);
    expect(due(met, who(), 'town', new Set()).map((l) => l.id)).toContain('goods');
    expect(typeof tip.at === 'function' ? tip.at(met) : tip.at).toBe('.gomap');
    expect(tip.text(met, who())).toMatch(/No forest or hills/);
    const mill = sites(met).find((s) => s.kind === 'sawmill')!, claimed = claimSite({ ...met, hero: { x: mill.x, y: mill.y } }, false).realm;
    expect(tip.done(claimed, who())).toBe(true);
  });
  it('never leaves a town without wood or stone: a sawmill and a pit stand within 9 hexes of every start', () => {
    // 51, 133 and 306 had none within 9 hexes, and one was 28 away, until M3v
    for (const k of [...Array(60).keys(), 133, 306]) { const r = newRealm(who(), 1766070000000 + k * 7919); for (const kind of ['sawmill', 'pit']) expect(Math.min(...sites(r).filter((s) => s.kind === kind).map((s) => distance(s, r.seedling!))), `map ${k}, ${kind}`).toBeLessThanOrEqual(9); }
  });
});

describe('playing as a rival [Sean 12/28: "Add rival portraits as options for students to select"]', () => {
  const faces = RULERS.filter((r) => r.id.startsWith('rival-'));
  it('offers all four, with a name and three talents each', () => {
    expect(faces.map((f) => faceOf({ portrait: f.id }))).toEqual(['bea', 'otto', 'antonio', 'peng']);
    for (const f of faces) expect(choiceProblems(who({ portrait: f.id, title: f.title, name: f.name, talents: f.suggested }))).toEqual([]);
  });
  it('leaves that ruler out of the realm, with three others in it, whichever people they pick', () => {
    for (const f of faces) for (const people of ['hive', 'bramble'] as const) {
      const w = who({ portrait: f.id, people }), r = start(1, w), ids = r.rivals!.map((v) => v.id);
      expect(ids).toEqual(castFor(w));
      expect(new Set(ids).size).toBe(3);
      expect(ids).not.toContain(faceOf(w));
      expect(RIVALS[ids[0]].opens).toBe('rivals');
      expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
      expect(upgradeRealm(r, w).rivals).toEqual(r.rivals);
    }
    expect(castFor(who())).toEqual(['otto', 'antonio', 'peng']);
    expect(castFor(who({ people: 'bramble' }))).toEqual(['bea', 'antonio', 'peng']);
  });
  it('gives the one who stands in for a bolder ruler that ruler’s day, and news that names nobody', () => {
    const w = who({ portrait: 'rival-antonio' }), came: Partial<Record<RivalId, number>> = {}, news: string[] = [];
    let r: Realm = { ...start(2, w, true), day: 38, raids: { n: 9, held: 9, lost: 0, next: 9999 } };
    expect(r.rivals!.map((v) => gateOf(r, v.id))).toEqual(['rivals', 'antonio', 'peng']);
    for (; r.day < 95;) {
      r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, event: null, food: '400/1' }, w, 'none').realm;
      news.push(...r.news.filter((n) => n.startsWith('✨')));
      for (const v of metRivals(r)) came[v.id] ??= r.day;
      r = { ...r, rivals: r.rivals!.map(({ hello: _h, ...v }) => ({ ...v, next: 9999, again: { sky: 9999, hex: 9999, charm: 9999 } })) };
    }
    expect(came).toEqual({ otto: 45, bea: letterDay('bea', 'antonio'), peng: 87 });
    expect(news.join()).not.toMatch(/he’s been counting/);
    expect(news.join()).toMatch(/A new flag is flying/);
  });
});

describe('a solved problem’s picture [Sean 12/28: "Would love for as many math problems as possible to have that nice of a presentation"]', () => {
  it('is there for every step of every skill, with words under it', () => {
    for (const s of Object.keys(SKILLS) as SkillId[]) SKILLS[s].rungs.forEach((_, k) => { for (let seed = 1; seed <= 30; seed++) { const m = modelFor(generate(s, k + 1, seed)); expect(m?.svg, `${s} ${k + 1} ${seed}`).toMatch(/^<svg/); expect(m!.caption.length, `${s} ${k + 1}`).toBeGreaterThan(10); } });
  });
});

describe('painted icons', () => {
  it('leave every word as it was when there’s no art', () => { expect(iconed('🪙 3 gold and 🍞 2 food')).toEqual(['🪙 3 gold and 🍞 2 food']); });
});
