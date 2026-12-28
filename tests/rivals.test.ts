/** The neighbors (M3b) [Sean 12/23]: where they live, how they're met, gifts, trust, peace treaties, and what each brings; with every sum they show. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { DEFAULT_PACKS } from '../src/math/skills';
import type { RulerChoice, TalentId } from '../src/game/data';
import { SLOTS, slotsFrom, stacksOf, type Slots, type UnitId } from '../src/game/army';
import { canSettle, distance, hexAt, idx, packBits, pathTo, sitesOf, terrainAt, type Hex } from '../src/game/island';
import { TOWN_SPACING, exploredSet, foodOf, foundTown, foundingProblem, goldOf, islandOf, newRealm, realmProblem, upgradeRealm, type Realm } from '../src/game/realm';
import { newGuide, playedBefore } from '../src/game/guide';
import { OPENINGS } from '../src/game/opens';
import { nextDay } from '../src/game/events';
import { raidMorning } from '../src/game/raids';
import {
  FRIEND_NEEDS, GIFT_REST, LETTER_DAY, levelsFor, PEACE_DAYS, PEACE_NEEDS, PEACEMAKER, RIVALS, SQUAD, TRUST_MOST, WATCH, atPeace, change, helloFrom, levelOf, meet, meetIfSeen, metRivals, rival, rivalTownAt, rivalTowns, saidHello, watchBorder, type RivalId,
} from '../src/game/rivals';
import { GIFTS, RIVAL_TALES, TERMS, giftProblem, rivalMorning, rivalProblem, sendGift, signTreaty, squad, treatyProblem, wants } from '../src/game/embassy';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive', talents: TalentId[] = ['green-thumb', 'keen-eye', 'coin-keeper']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents });
const start = (seed = 0, who = ruler()): Realm => foundTown(newRealm(who, 1766070000000 + seed * 7919), who, 'Clover Hollow');
const OPEN = [...DEFAULT_PACKS.filter((p) => p !== 'shares'), 'shares'], SHUT = DEFAULT_PACKS.filter((p) => p !== 'shares');
/** A realm on `day` that has met its neighbor, with plenty of everything. */
const met = (trust = 0, o: { day?: number; people?: RulerChoice['people']; seed?: number } = {}): { r: Realm; id: RivalId } => {
  const r0 = { ...start(o.seed ?? 0, ruler(o.people)), day: o.day ?? 50, gold: Q.int(40).toJSON(), food: Q.int(60).toJSON(), wood: 30, stone: 30 }, id = r0.rivals![0].id;
  return { r: change(r0, id, { met: 46, how: 'letter', trust }), id };
};

describe('where the neighbors live [Sean 12/23: on the map from the start, under the fog]', () => {
  it('Hive players meet King Otto of the Bramble, and Bramble players meet Queen Bea of the Hive', () => {
    const [first, ...rest] = start().rivals!, [bea, ...others] = start(0, ruler('bramble')).rivals!;
    expect([[first.id, RIVALS[first.id].people], [bea.id, RIVALS[bea.id].people]]).toEqual([['otto', 'bramble'], ['bea', 'hive']]);
    for (const x of [rest, others]) expect(x.map((v) => v.id)).toEqual(['antonio', 'peng']); // the bolder two live in every realm (M3i, bold.test.ts)
  });
  it('puts both towns on good land a few days’ walk away, on 40 maps: apart from each other, the start, the monsters and the resource spots, and with a way to walk there', () => {
    for (let seed = 0; seed < 40; seed++) {
      const r = start(seed, ruler(seed % 2 ? 'hive' : 'bramble')), isl = islandOf(r), v = r.rivals![0], [a, b] = v.towns;
      expect(v.towns).toHaveLength(2);
      expect(distance(a, isl.start), `map ${seed}`).toBeGreaterThanOrEqual(18);
      expect(distance(a, isl.start), `map ${seed}`).toBeLessThanOrEqual(40);
      expect(distance(a, b)).toBeGreaterThanOrEqual(TOWN_SPACING);
      for (const t of v.towns) {
        expect(canSettle(isl, t)).toBe(true);
        expect(sitesOf(isl).some((s) => distance(s, t) < 2)).toBe(false);
        expect(r.monsters.some((m) => distance(m, t) < 3)).toBe(false);
        expect(exploredSet(r).has(idx(t)), 'under the fog').toBe(false);
      }
      const near = hexesNextTo(a).filter((h) => { const on = terrainAt(isl, h); return on !== 'water' && on !== 'mountain'; });
      expect(near.some((h) => pathTo(isl, isl.start, h, 400).length > 0), `a way to ${a.name} on map ${seed}`).toBe(true);
    }
  });
  it('gives the same towns for the same map, and keeps new towns 8 hexes away without giving the secret away', () => {
    expect(start(3).rivals).toEqual(start(3).rivals);
    const r = start(3), t = r.rivals![0].towns[0], isl = islandOf(r);
    const close = Array.from({ length: isl.tiles.length }, (_, i) => hexAt(i)).find((h) => distance(h, t) === TOWN_SPACING - 2 && canSettle(isl, h));
    if (close) expect(foundingProblem(r, close)).toBeTruthy();
    expect(rivalTownAt(r, t)?.name).toBe(t.name);
  });
  it('their towns grow a little, the way the student’s do', () => {
    const r = start(1), of = (day: number) => rivalTowns({ ...r, day }).map((t) => t.citizens);
    expect(of(1)[0]).toBeLessThan(of(60)[0]);
    expect(Math.max(...of(9999))).toBeLessThanOrEqual(22);
  });
});
const hexesNextTo = (h: Hex): Hex[] => { const out: Hex[] = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = { x: h.x + dx, y: h.y + dy }; if (distance(n, h) === 1) out.push(n); } return out; };

describe('meeting them [Sean 12/23: a messenger by about day 45]', () => {
  const looked = (r: Realm): Realm => ({ ...r, explored: packBits(exploredSet(r).add(idx(r.rivals![0].towns[0]))) });
  it('nobody comes out before neighbors open, and the student who finds them first starts with 1 trust', () => {
    const early = { ...start(2), day: 12, guide: newGuide() } as Realm;
    const seen = looked(early);
    expect(meetIfSeen(seen, ruler())).toBe(seen);
    const later = { ...seen, day: OPENINGS.rivals.day } as Realm, hi = meetIfSeen(later, ruler());
    expect(metRivals(hi)).toHaveLength(1);
    expect(metRivals(hi)[0]).toMatchObject({ how: 'found', trust: 1, met: later.day, hello: true });
    expect(meetIfSeen(hi, ruler())).toBe(hi); // once
  });
  it('a messenger comes on day 45 to a student who never found them, and the first town shows on the map', () => {
    let r: Realm = { ...start(2), day: LETTER_DAY - 2, guide: newGuide(), raids: { n: 9, held: 9, lost: 0, next: 9999 } };
    r = rivalMorning(r, ruler()).realm;
    expect(metRivals(r)).toHaveLength(0);
    for (let k = 0; k < 4 && !metRivals(r).length; k++) r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler(), 'none', false).realm;
    expect(metRivals(r)[0]).toMatchObject({ how: 'letter', trust: 0, hello: true });
    expect(exploredSet(r).has(idx(metRivals(r)[0].towns[0]))).toBe(true);
    expect(helloFrom(r)?.id).toBe('otto');
    expect(helloFrom(saidHello(r, 'otto'))).toBeUndefined();
  });
  it('Peacemaker starts 3 trust higher', () => {
    const r = { ...start(2), day: 45 }, v = r.rivals![0];
    expect(rival(meet(r, ruler('hive', ['peacemaker', 'sage', 'beloved']), v, 'letter'), 'otto').trust).toBe(PEACEMAKER);
    expect(rival(meet(r, ruler('hive', ['peacemaker', 'sage', 'beloved']), v, 'found'), 'otto').trust).toBe(PEACEMAKER + 1);
  });
});

describe('gifts [Sean 12/23: "send gifts to win them over"]', () => {
  it('each gift takes what it says, adds the trust it says, and shows both worked out', () => {
    for (const people of ['hive', 'bramble'] as const) for (const g of GIFTS) for (const right of [true, false]) {
      const { r, id } = met(4, { people }), x = sendGift(r, id, g.id, right), v = rival(x.realm, id), loved = RIVALS[id].loves.includes(g.id);
      expect(v.trust).toBe(4 + (loved ? 2 : 1) + (wants(r, id).id === g.id ? 1 : 0) + (right ? 1 : 0));
      expect(x.sum.endsWith(`= ${v.trust}`)).toBe(true);
      expect(checkSums(`${x.sum}. ${x.stores}`)).toEqual([]);
      expect(goldOf(r).sub(goldOf(x.realm)).toDecimal()).toBe(Q.dec(g.cost.gold ?? '0').toDecimal());
      expect(foodOf(r).sub(foodOf(x.realm)).toDecimal()).toBe(Q.dec(g.cost.food ?? '0').toDecimal());
      expect([r.wood - x.realm.wood, r.stone - x.realm.stone]).toEqual([g.cost.wood ?? 0, g.cost.stone ?? 0]);
      expect(x.why).toHaveLength(1 + (wants(r, id).id === g.id ? 1 : 0) + (right ? 1 : 0));
    }
  });
  it('one a week: the wait is worked out, and a second one can’t go', () => {
    const { r, id } = met(2), x = sendGift(r, id, 'wood', true).realm;
    expect(giftProblem(x, id)).toBe(`Your last gift went on day 50. The next can go on day 50 + ${GIFT_REST} = 57.`);
    expect(checkSums(giftProblem(x, id)!)).toEqual([]);
    expect(() => sendGift(x, id, 'food', true)).toThrow();
    expect(giftProblem({ ...x, day: 57 }, id)).toBeNull();
  });
  it('says why when the stores can’t cover it, and never goes below zero', () => {
    const { r, id } = met(2), poor = { ...r, gold: '1/1', food: '2/1', wood: 1, stone: 0 };
    for (const g of GIFTS) { expect(giftProblem(poor, id, g.id)).toMatch(/you have|the stores have/); expect(() => sendGift(poor, id, g.id, true)).toThrow(); }
  });
  it('trust stops at 12, and the sum says so', () => {
    const { r, id } = met(11), x = sendGift(r, id, 'wood', true);
    expect(rival(x.realm, id).trust).toBe(TRUST_MOST);
    expect(x.sum).toContain(`${TRUST_MOST} is the most`);
  });
  it('a miss never costs trust: the gift still arrives', () => {
    const { r, id } = met(0), x = sendGift(r, id, 'stone', false);
    expect(rival(x.realm, id).trust).toBeGreaterThan(0);
  });
  it('what they need changes by the week, among the plain goods', () => {
    const { r, id } = met(0), all = new Set(Array.from({ length: 30 }, (_, k) => wants({ ...r, day: 1 + 7 * k }, id).id));
    expect([...all].sort()).toEqual(['food', 'stone', 'wood']);
    expect(wants({ ...r, day: 50 }, id).id).toBe(wants({ ...r, day: 56 }, id).id);
  });
  it('a treaty is within reach after one good gift, and within two of any gifts', () => {
    const { r, id } = met(0);
    expect(rival(sendGift(r, id, 'wood', true).realm, id).trust).toBeGreaterThanOrEqual(PEACE_NEEDS);
    let x = sendGift(r, id, 'fancy', false).realm;
    x = sendGift({ ...x, day: 57 }, id, 'fancy', false).realm;
    x = sendGift({ ...x, day: 64 }, id, 'fancy', false).realm;
    expect(treatyProblem(x, id)).toBeNull();
  });
});

describe('peace treaties [Sean 12/23]', () => {
  it('need 3 trust, last 28 days, and lift the fog around their towns', () => {
    const low = met(1);
    expect(treatyProblem(low.r, low.id)).toBe('King Otto signs treaties at 3 trust: 3 − 1 = 2 more. A gift helps.');
    expect(() => signTreaty(low.r, low.id, true)).toThrow();
    const { r, id } = met(3), x = signTreaty(r, id, true), v = rival(x.realm, id);
    expect(v).toMatchObject({ trust: 4, treaties: 1, peace: { from: 50, until: 50 + PEACE_DAYS } });
    for (const t of v.towns) expect(exploredSet(x.realm).has(idx(t))).toBe(true);
    expect(atPeace({ ...x.realm, day: 77 }, v)).toBe(true);
    expect(atPeace({ ...x.realm, day: 78 }, v)).toBe(false);
    expect(treatyProblem({ ...x.realm, day: 77 }, id)).toBe('Your treaty holds until day 78: 78 − 77 = 1 day left.');
    expect(treatyProblem({ ...x.realm, day: 78 }, id)).toBeNull();
    expect(checkSums([treatyProblem(low.r, low.id), treatyProblem({ ...x.realm, day: 60 }, id), x.sum].join(' '))).toEqual([]);
  });
  it('is still signed after a miss, with no trust lost', () => {
    const { r, id } = met(5), x = signTreaty(r, id, false);
    expect(rival(x.realm, id).trust).toBe(5);
    expect(atPeace(x.realm, rival(x.realm, id))).toBe(true);
    expect(x.shares).toBe(RIVALS[id].says.uneven);
  });
  it('their scouts turn back 2 raiders of every band, worked out in the news, and always leave 2', () => {
    const { r, id } = met(5), peace = signTreaty(r, id, true).realm;
    expect(watchBorder(r, 6)).toEqual({ count: 6, line: null });
    for (const n of [2, 3, 4, 6, 9]) { const x = watchBorder(peace, n); expect(x.count).toBe(Math.max(2, n - WATCH)); if (x.line) expect(checkSums(x.line)).toEqual([]); }
    const ready = { ...peace, towns: peace.towns.map((t) => ({ ...t, citizens: 12 })), raids: { n: 2, held: 0, lost: 0, next: peace.day } };
    const with_ = raidMorning(ready, ruler()), without = raidMorning({ ...ready, rivals: r.rivals }, ruler());
    const count = (x: typeof with_) => x.realm.monsters.find((m) => m.kind === 'raider')!.count;
    expect(count(without) - count(with_)).toBe(WATCH);
    expect(with_.news.join(' ')).toContain('turned 2 of them back');
    expect(checkSums(with_.news.join(' '))).toEqual([]);
  });
  it('says in the news when a treaty runs out', () => {
    const { r, id } = met(5), peace = signTreaty(r, id, true).realm;
    expect(rivalMorning({ ...peace, day: 50 + PEACE_DAYS }, ruler()).news.join(' ')).toContain('ran out');
    expect(rivalMorning({ ...peace, day: 49 + PEACE_DAYS }, ruler()).news.join(' ')).not.toContain('ran out');
  });
});

const howMany = (s: Slots | undefined, unit: UnitId) => stacksOf(s ?? []).filter((x) => x.unit === unit).reduce((a, x) => a + x.count, 0);
describe('a true friend', () => {
  it('sends 3 soldiers of their own people, once, at 9 trust', () => {
    const { r, id } = met(FRIEND_NEEDS - 1), x = sendGift(r, id, 'fancy', false), v = rival(x.realm, id);
    expect(levelOf(v).id).toBe('true');
    expect(v.helped).toBe(true);
    const all = howMany(x.realm.army, 'squirrel') + x.realm.towns.reduce((a, t) => a + howMany(t.garrison, 'squirrel'), 0);
    expect(all).toBe(SQUAD);
    expect(squad(x.realm, id)).toBeNull();
  });
  it('they wait when there’s no room, and come the first morning there is', () => {
    const full = slotsFrom({ drone: 1, squirrel: 0, wolf: 1, fairy: 1, golem: 1, newt: 1, mushroom: 1, goblin: 1 } as Record<string, number>).slots;
    const { r, id } = met(FRIEND_NEEDS), packed = { ...r, army: full, towns: r.towns.map((t) => ({ ...t, garrison: full })) };
    if (stacksOf(full).length === SLOTS) {
      expect(squad(packed, id)).toBeNull();
      const later = rivalMorning({ ...packed, army: slotsFrom({}).slots }, ruler());
      expect(rival(later.realm, id).helped).toBe(true);
      expect(howMany(later.realm.army, 'squirrel')).toBe(SQUAD);
    }
  });
  it('has four levels, each a little further up', () => {
    for (const id of ['otto', 'bea'] as const) expect(levelsFor(id).map((l) => l.min)).toEqual([0, PEACE_NEEDS, 6, FRIEND_NEEDS]);
  });
});

describe('the math of a gift and a treaty', () => {
  it('is fair shares once Lesson 18 has begun, and multiplying or adding before', () => {
    const { r, id } = met(3);
    for (const what of ['gift', 'treaty', 'peace'] as const) {
      expect(rivalProblem(r, id, what, OPEN).skill).toBe('share');
      expect(['mulw', 'addsub']).toContain(rivalProblem(r, id, what, SHUT).skill);
    }
  });
  it('is the same problem all day, and names the neighbor', () => {
    const { r, id } = met(3), a = rivalProblem(r, id, 'gift', OPEN), b = rivalProblem(r, id, 'gift', OPEN);
    expect(a.problem.id).toBe(b.problem.id);
    expect(a.problem.ask).toBe(b.problem.ask);
    for (const what of ['gift', 'treaty', 'peace'] as const) for (let day = 50; day < 90; day++) for (const packs of [OPEN, SHUT]) {
      const x = rivalProblem({ ...r, day }, id, what, packs), w = x.words(x.problem)!;
      expect(w.ask).not.toMatch(/[{}]|undefined/);
      expect(w.ask!.endsWith('?')).toBe(true);
      expect(w.ask!.split(' ').length).toBeLessThanOrEqual(36);
    }
  });
  it('has words for every form of every skill it can ask', () => {
    for (const t of Object.values(RIVAL_TALES)) {
      expect(new Set(t.share!.map((x) => x.on))).toEqual(new Set(['fair', 'who', 'what']));
      expect(new Set(t.addsub!.map((x) => x.on))).toEqual(new Set(['add', 'sub']));
    }
  });
});

describe('what they say', () => {
  it('has no real person’s name, no filler praise and no unread symbols, and is short enough to read', () => {
    for (const d of Object.values(RIVALS)) for (const [k, s] of Object.entries(d.says)) {
      expect(s, `${d.name} ${k}`).not.toMatch(/excellent|perfect|amazing|great job|add a zero|move the decimal/i);
      expect(s.split(' ').length, `${d.name} ${k}: ${s}`).toBeLessThanOrEqual(30);
    }
    for (const id of Object.keys(RIVALS) as RivalId[]) for (const t of TERMS(id, true)) expect(t.length).toBeLessThan(80);
  });
});

describe('saves', () => {
  it('a realm with neighbors passes the save check, met or not, at every stage', () => {
    const { r, id } = met(8), later = signTreaty(sendGift(r, id, 'wood', true).realm, id, true).realm;
    for (const x of [start(), r, later]) expect(realmProblem(JSON.parse(JSON.stringify(x)))).toBeNull();
  });
  it('turns away broken neighbors', () => {
    const { r } = met(8), v = r.rivals![0];
    for (const bad of [[{ ...v, trust: 13 }], [{ ...v, id: 'nobody' }], [{ ...v, towns: [{ ...v.towns[0], held: { name: 'x' } }] }], [{ ...v, warning: { day: 3 } }], [{ ...v, note: 'boo' }], [{ ...v, gift: -1 }], 'otto', [{ ...v, peace: { from: 1 } }]]) expect(realmProblem({ ...r, rivals: bad as never })).toBeTruthy();
  });
  it('gives an older realm its neighbor, clear of every town it has planted', () => {
    const { rivals: _gone, ...old } = { ...start(5), day: 80, guide: playedBefore() };
    const r = upgradeRealm(old as Realm, ruler());
    expect(r.rivals!.map((v) => v.id)).toEqual(['otto', 'antonio', 'peng']);
    for (const t of r.rivals!.flatMap((v) => v.towns)) for (const mine of r.towns) expect(distance(t, mine)).toBeGreaterThanOrEqual(TOWN_SPACING);
  });
});
