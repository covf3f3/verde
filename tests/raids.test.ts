/** Raids, walls and towers (M2z) [Sean 12/22 and 12/23]: who defends, when raiders come, what they take, and every sum they show. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice, TalentId } from '../src/game/data';
import { emptySlots, slotsFrom, stacksOf, treasureOf, type Monster, type UnitId } from '../src/game/army';
import { COVER, GATE, aiMove, active, alive, autoFight, castSpell, changeWords, fieldHex, hitWords, isInside, isWall, reach, retreat, startFight, timesOf, timesSum, type Fight, type Gate } from '../src/game/fight';
import { hitMath, hitStory } from '../src/game/hitmath';
import { HEDGE_THORNS, SHOOTERS, TOWERED, wallLevel } from '../src/game/halls';
import { distance, idx } from '../src/game/island';
import { newGuide, playedBefore } from '../src/game/guide';
import { nextDay } from '../src/game/events';
import { newMagic } from '../src/game/realm';
import {
  BUILD_WORK, build, buildProblem, buildingFor, endDay, exploredSet, foodOf, foundTown, goldOf, harvest, isHarvestDay, isWrecked, newRealm, offered, plantSprout, realmProblem, toBuild, upgradeRealm, wallName, workFor, type BuildingId, type Realm,
} from '../src/game/realm';
import { RAIDER_FOOD, RAID_DAYS, WRECKABLE, afterRaid, atGate, defenders, raidBand, raidDay, raidFight, raidLoot, raidMorning, raidOf, raidTarget, raidUnfaced, stayIndoors } from '../src/game/raids';
import { rustyReport } from '../src/game/reports';
import { afterFight, goingIn } from '../src/game/battle';
import { GATES, GUARDS, RAIDERS, gateFights, heldShare } from '../tools/game/raids';
import { sumText } from '../src/game/sums';

const { checkSums, countSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[]; countSums: (t: string) => number };
const ruler = (people: RulerChoice['people'] = 'hive', talents: TalentId[] = ['green-thumb', 'keen-eye', 'coin-keeper']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents });
const HALL: BuildingId[] = ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage', 'workshop'];
/** A town with everything raiders could wreck, a guard, and raiders at its gate today. */
function raided(o: { people?: RulerChoice['people']; talents?: TalentId[]; guard?: Partial<Record<UnitId, number>>; army?: Partial<Record<UnitId, number>>; home?: boolean; wall?: 0 | 1 | 2; count?: number; gold?: string; food?: string; day?: number; citizens?: number; seed?: number; id?: number } = {}): { r: Realm; who: RulerChoice; m: Monster } {
  const who = ruler(o.people, o.talents), r0 = foundTown(newRealm(who, 1766070000000 + (o.seed ?? 0) * 7919), who, 'Clover Hollow'), t = r0.towns[0], day = o.day ?? 40;
  const m: Monster = { id: o.id ?? 900, kind: 'raider', unit: 'goblin', count: o.count ?? 4, x: t.x + 1, y: t.y, raid: { town: 0, day } };
  const wall = o.wall ?? 0, r: Realm = { ...r0, day, gold: Q.dec(o.gold ?? '20').toJSON(), food: Q.dec(o.food ?? '50').toJSON(), monsters: [m], raids: { n: 1, held: 0, lost: 0, next: day + 20 }, hero: o.home === false ? { x: t.x + 6, y: t.y } : { x: t.x, y: t.y },
    army: slotsFrom((o.army ?? {}) as Record<string, number>).slots, magic: { ...newMagic(), known: ['thornskin', 'lightning'], mana: 30 },
    towns: [{ ...t, citizens: o.citizens ?? 12, hall: 2, built: [...HALL, ...(wall ? ['wall' as const] : [])], ...(wall ? { wall } : {}), jobs: { farmer: 3, laborer: 2, entertainer: 2 }, garrison: slotsFrom((o.guard ?? {}) as Record<string, number>).slots, recruits: 3 }] };
  return { r, who, m };
}
const WALL: Gate = { wall: true, thorns: null, towers: null, ruler: false };
const field = (guard: Partial<Record<UnitId, number>>, gate: Gate, count = 6, extra: Partial<Parameters<typeof startFight>[0]> = {}): Fight =>
  startFight({ seed: 7, army: emptySlots(), guard: slotsFrom(guard as Record<string, number>).slots, fights: () => true, gate, monster: { id: 1, kind: 'raider', unit: 'goblin', count, x: 0, y: 0 }, ...extra });

describe('a town’s wall in battle [Sean 12/23]', () => {
  it('stands across the whole field with one gate: walkers get in and out only there, and fliers go over', () => {
    const f = field({ badger: 2 }, WALL), hexes = Array.from({ length: 77 }, (_, k) => fieldHex(k)), wall = hexes.filter((h) => isWall(f, h));
    expect(wall.map((h) => h.y).sort()).toEqual([0, 1, 2, 4, 5, 6]);
    expect(isWall(f, GATE) || isInside(f, GATE)).toBe(false);
    // Walking as far as it likes, a badger reaches the outside only through the gate; with the gate shut, it can't.
    const me = active(f)!.side === 'army' ? active(f)! : alive(f).find((x) => x.side === 'army')!, walk = (g: Fight, from = me) => {
      const seen = new Set([idx({ x: from.x, y: from.y })]); let edge = [{ x: from.x, y: from.y }];
      while (edge.length) { const next: typeof edge = []; for (const h of edge) for (const k of reach({ ...g, fighters: [{ ...from, ...h }] }, { ...from, ...h }).keys()) { const x = fieldHex(k); if (!seen.has(idx(x))) { seen.add(idx(x)); next.push(x); } } edge = next; }
      return seen;
    };
    expect(walk(f).has(idx({ x: 9, y: 3 }))).toBe(true);
    const shut = { ...f, fighters: [...f.fighters.filter((x) => x.id === me.id), { ...me, id: 99, x: GATE.x, y: GATE.y }] };
    expect([...reach(shut, me).keys()].map(fieldHex).every((h) => isInside(shut, h))).toBe(true);
    expect([...reach(field({ drone: 2 }, WALL), field({ drone: 2 }, WALL).fighters[0]).keys()].map(fieldHex).some((h) => h.x > 6)).toBe(true);
    for (const h of wall) expect([...reach(field({ drone: 2 }, WALL), f.fighters[0]).keys()].map(fieldHex)).not.toContainEqual(h);
  });
  it('nobody ever stands on it, in a hundred fights on their own', () => {
    for (let seed = 1; seed <= 100; seed++) {
      let f = field(seed % 2 ? { drone: 4, beetle: 1 } : { squirrel: 4, badger: 1 }, { ...WALL, towers: seed % 3 ? null : SHOOTERS }, 7, { seed });
      for (let k = 0; k < 400 && !f.over; k++) { f = aiMove(f); expect(alive(f).some((x) => isWall(f, x))).toBe(false); }
      expect(f.over, `fight ${seed}`).toMatch(/won|lost/);
    }
  });
  it('takes 2 tenths off a raider’s hit on a defender inside, until that raider is inside too, and says so with a true sum', () => {
    let covered = 0, plain = 0;
    for (let seed = 1; seed <= 30; seed++) for (const h of autoFight(field({ drone: 5 }, WALL, 6, { seed })).log) if (h.cover) {
      covered++;
      const words = changeWords(h);
      expect(h.cover).toBe(COVER);
      expect(words).toContain('wall');
      expect(checkSums(`${words}. ${h.total} × ${timesOf(h).toDecimal(1)} = ${Q.dec(h.total).mul(timesOf(h)).toDecimal(1)}`)).toEqual([]);
    } else plain++;
    expect(covered).toBeGreaterThan(20); expect(plain).toBeGreaterThan(20);
    expect(timesSum({ luck: 'good', skill: -1, cover: 2 })).toBe('1 + 0.5 − 0.1 − 0.2 = 1.2');
    for (const luck of ['good', 'bad', null] as const) for (const skill of [0, -1]) expect(timesOf({ luck, skill, cover: 2 }).gt(Q.int(0)) && checkSums(changeWords({ luck, skill, cover: 2 })).length === 0).toBe(true);
    expect(changeWords({ luck: null, cover: 2 })).toBe('🧱 The wall takes 2 tenths off');
  });
  it('the Bramble’s hedge hits back up close, and Thornskin adds to it', () => {
    const f = field({ badger: 3 }, { ...WALL, thorns: HEDGE_THORNS }, 8, { magic: { known: ['thornskin'], casting: 8, mana: 20 } });
    expect(f.thorns).toBe('1.0');
    const g = castSpell(f, 'thornskin');
    expect(g.thorns).toBe('2.0'); // the hedge's 1.0 and the spell's 1.0
    expect(autoFight(f).log.some((h) => h.kind === 'thorns' && h.total === '1.0')).toBe(true);
  });
  it('towers hit one group every round for towers × strength, before anyone moves, and their math is shown', () => {
    const f = field({ drone: 4 }, { ...WALL, towers: SHOOTERS }, 8), first = f.log[0];
    expect([first.kind, first.count, first.each, first.total, first.round]).toEqual(['tower', 2, '2.5', '5.0', 1]);
    expect(hitMath(f, first).factors!.map((x) => x.n)).toEqual(['2', '2.5']);
    expect(hitWords(f, first)).toContain('🏹 2 towers: 2 × 2.5 = 5.0');
    expect(checkSums(hitStory(f, first))).toEqual([]);
    const done = autoFight(f);
    for (let k = 1; k < done.round; k++) expect(done.log.filter((h) => h.kind === 'tower' && h.round === k)).toHaveLength(1);
  });
  it('towers go on alone when nobody’s at the gate, until a raider is inside', () => {
    const few = autoFight(field({}, { ...WALL, towers: SHOOTERS }, 1)), many = autoFight(field({}, { ...WALL, towers: SHOOTERS }, 6));
    expect(few.over).toBe('won'); // one Goblin: 8 health against 5.0 a round
    expect(many.over).toBe('lost');
    expect(many.log.filter((h) => h.kind === 'tower').length).toBeGreaterThan(1);
    expect(alive(many).some((x) => isInside(many, x))).toBe(true);
    expect(autoFight(field({}, WALL, 6)).over).toBe('lost');
  });
});

describe('Rusty’s number is a fair guide at a gate, too [Sean 12/22]', () => {
  it('defenders as strong as the raiders, or stronger, hold at least 3 times in 4, however the town is built', () => {
    for (const people of ['hive', 'bramble'] as const) for (const [name, guard] of Object.entries(GUARDS[people])) for (const [g, gate] of Object.entries(GATES)) {
      if (g === 'open' || g.startsWith('hedge') !== (people === 'bramble')) continue;
      for (const plan of [false, true]) expect(heldShare(RAIDERS.flatMap((foe) => gateFights(guard, foe, gate, plan, 2)), 1, 1.67), `${name}, ${g}`).toBeGreaterThanOrEqual(0.75);
    }
  }, 60000);
  it('a wall is worth building: a guard a little weaker than the raiders holds far more often behind one', () => {
    for (const [people, gate] of [['hive', 'wall'], ['bramble', 'hedge']] as const) for (const guard of Object.values(GUARDS[people])) {
      const open = heldShare(RAIDERS.flatMap((foe) => gateFights(guard, foe, undefined, false, 2)), 0.8, 1), walled = heldShare(RAIDERS.flatMap((foe) => gateFights(guard, foe, GATES[gate], false, 2)), 0.8, 1);
      expect(walled - open).toBeGreaterThan(0.3);
    }
    // The first raid, 4 Goblins, against 3 Drone Fighters: the smallest guard is one group, so the gate alone did nothing for it (measured 12/23).
    const small = (wall: boolean, plan = true) => Array.from({ length: 60 }, (_, s) => autoFight(field({ drone: 3 }, { ...WALL, wall }, 4, { seed: s * 37 + 1, plan })).over === 'won').filter(Boolean).length / 60;
    expect(small(false)).toBeLessThan(0.25);
    expect(small(true)).toBeGreaterThan(0.85); // with Rusty's report worked out
    expect(small(true, false)).toBeGreaterThan(0.5);
  }, 60000);
});

describe('who defends [Sean 12/23: "Town garrison and towers… Ruler can help defense if they are in the fight. Spell casting in combat is only possible with your ruler in the fight"]', () => {
  it('the garrison and the towers always; the army, the blade, the drill and the spells only with the ruler home', () => {
    for (const home of [true, false]) {
      const { r, who, m } = raided({ guard: { drone: 3 }, army: { drone: 4 }, home, wall: 2, talents: ['drillmaster', 'keen-eye', 'sage'] }), x: Realm = { ...r, gear: { on: { right: 'starsteel-blade' }, since: { right: 1 }, bag: [] } };
      const D = defenders(x, who, 0), f = raidFight(x, who, m, false);
      expect(sumText(D.sum)).toBe(home ? '🐝 7 × 1.5 + 🌠 2.0 + 🏹 2 × 2.5 = 17.5' : '🐝 3 × 1.5 + 🏹 2 × 2.5 = 9.5');
      expect(f.fighters.filter((y) => y.side === 'army').reduce((n, y) => n + y.start, 0)).toBe(home ? 7 : 3);
      expect(f.fighters.filter((y) => y.home).reduce((n, y) => n + y.start, 0)).toBe(3);
      expect([!!f.magic, !!f.skill, !!f.ruler]).toEqual([home, home, home]);
      expect(f.log.filter((h) => h.kind === 'tower')).toHaveLength(1);
      expect(rustyReport(x, m, undefined, D.sum.total).armyText).toBe(home ? '17.5' : '9.5');
    }
  });
  it('sleeping summons stay out, and the hedge’s thorns come only with the Bramble', () => {
    const { r, who } = raided({ guard: { drone: 2, pixie: 6 }, wall: 1 });
    expect(defenders({ ...r, magic: { ...r.magic!, asleep: true } }, who, 0).sum.total.toDecimal(1)).toBe('3.0');
    expect(defenders(r, who, 0).gate.thorns).toBeNull();
    const b = raided({ people: 'bramble', guard: { squirrel: 2 }, wall: 1 });
    expect(defenders(b.r, b.who, 0).gate).toEqual({ wall: true, thorns: HEDGE_THORNS, towers: null, ruler: true });
  });
});

describe('the calendar: small raids from month 2, always seen coming [Sean 12/22, 12/23]', () => {
  const morning = (r: Realm, who: RulerChoice): Realm => nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, event: null }, who, 'none').realm;
  for (const people of ['hive', 'bramble'] as const) it(`${people}: the first sets out on day 37, three days ahead, then one about every three weeks`, () => {
    for (let k = 0; k < 6; k++) {
      const who = ruler(people);
      let r = foundTown(newRealm(who, 1766070000000 + k * 86413, newGuide()), who, 'Clover Hollow'), last = 0;
      const out: number[] = [], here: number[] = [];
      for (let d = 1; d < 112; d++) {
        const was = raidOf(r), before = r;
        r = morning(r, who);
        const m = raidOf(r);
        if (m && (!was || was.id !== m.id)) { // it sets out
          out.push(r.day);
          expect(m.raid!.day - r.day).toBe(RAID_DAYS);
          expect(r.news.join(' ')).toContain(`set out for Clover Hollow. They’ll be there on day ${m.raid!.day}`);
          expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
          last = 99;
        }
        if (m) {
          const far = distance(m, r.towns[0]);
          expect(far, 'they walk closer every night').toBeLessThanOrEqual(last); last = far;
          expect(exploredSet(r).has(idx(m)), 'the map shows them').toBe(true);
          expect([r.hero, ...r.towns].some((h) => h!.x === m.x && h!.y === m.y)).toBe(false);
        }
        if (atGate(r)) { here.push(r.day); expect(distance(raidOf(r)!, r.towns[0])).toBe(1); expect(isHarvestDay(r.day)).toBe(false); expect(r.event).toBeNull(); }
        if (was && atGate(before)) expect(m?.id).not.toBe(was.id); // settled by the day's end
      }
      expect(out[0]).toBe(37);
      expect(here).toEqual(out.map((d) => d + 3));
      expect(out.every((d) => !isHarvestDay(d))).toBe(true);
      expect(out.slice(1).every((d, i) => d - out[i] >= 17 && d - out[i] <= 26), out.join()).toBe(true);
      expect(r.raids).toMatchObject({ n: out.length });
      expect(r.raids!.held + r.raids!.lost).toBe(here.length);
    }
  }, 60000);
  it('nothing before month 2, even with everything open; and an older realm gets the news and a few days first', () => {
    const who = ruler(), all = foundTown(newRealm(who, 1766070000000, playedBefore()), who, 'Clover Hollow');
    expect(raidMorning({ ...all, day: 20 }, who).realm.raids).toBeUndefined();
    const old = raidMorning({ ...all, day: 60 }, who);
    expect(old.realm.raids!.next).toBeGreaterThanOrEqual(65);
    expect(old.news[0]).toContain('New on the map: raiders');
    expect(raidOf(old.realm)).toBeUndefined();
    expect(raidDay(35)).toBe(36); expect(raidDay(39)).toBe(40);
  });
  it('grow by two, with wolves every third time, up to a limit', () => {
    expect([0, 1, 2, 3, 4, 40].map(raidBand)).toEqual([{ unit: 'goblin', count: 4 }, { unit: 'goblin', count: 6 }, { unit: 'wolf', count: 8 }, { unit: 'goblin', count: 10 }, { unit: 'goblin', count: 12 }, { unit: 'goblin', count: 24 }]);
  });
  it('raiders pick the town with the weakest guard, and leave a new little town alone', () => {
    const { r, who } = raided({ guard: { drone: 3 }, wall: 0 }), t = r.towns[0];
    const towns = [t, { ...t, name: 'Fern Gap', x: t.x + 9, garrison: slotsFrom({ drone: 1 }).slots }, { ...t, name: 'Moss End', x: t.x + 18, citizens: 2, garrison: emptySlots() }];
    expect(raidTarget({ ...r, towns }, who)).toBe(1);
    expect(raidTarget({ ...r, towns: [t, { ...towns[1], built: [...t.built, 'wall'], wall: 2 }] }, who)).toBe(0); // 1.5 + 5.0 for its towers is more than 4.5
    const m = raidMorning({ ...r, towns, monsters: [], raids: { n: 1, held: 1, lost: 0, next: 40 } }, who);
    expect(raidOf(m.realm)!.raid!.town).toBe(1);
    expect(m.news[0]).toContain('Fern Gap, the town with the weakest guard');
  });
});

describe('how a raid ends', () => {
  it('held: every raider drops its bag, and the losses go home from their own slots', () => {
    const { r, who, m } = raided({ guard: { drone: 6 }, army: { drone: 3 }, wall: 2, count: 6 }), f = autoFight(raidFight(r, who, m, true)), o = afterRaid(r, who, f, m);
    expect(o.end).toBe('held');
    expect(goldOf(o.realm).sub(goldOf(r)).toDecimal(2)).toBe('4.50'); // 6 × 0.75
    expect(treasureOf(m).gold).toBe('4.5');
    expect(o.realm.monsters).toHaveLength(0);
    expect(o.realm.raids).toMatchObject({ held: 1, lost: 0 });
    const lost = f.fighters.filter((x) => x.side === 'army').reduce((n, x) => n + x.start - x.count, 0), now = (s: Realm) => [...stacksOf(s.army), ...stacksOf(s.towns[0].garrison)].reduce((n, x) => n + x.count, 0);
    expect(now(o.realm)).toBe(9 - lost);
    expect(o.realm.hero).toEqual(r.hero);
  });
  it('lost: what’s left of them carry off gold and food, never more than there is, and the worst is a wrecked building or a scared citizen', () => {
    const seen = { wrecked: new Set<string>(), fled: 0, nothing: 0 };
    for (let k = 0; k < 90; k++) {
      const { r, who, m } = raided({ people: k % 2 ? 'hive' : 'bramble', guard: k % 3 ? {} : { [k % 2 ? 'drone' : 'squirrel']: 1 }, wall: k % 2 ? 0 : 1, count: 12, gold: k % 5 ? '20' : '3.1', food: k % 7 ? '50' : '5', id: 900 + k, day: 40 + k, citizens: k % 4 ? 13 : 6 });
      const jobs = r.towns[0].citizens < 7 ? { ...r, towns: [{ ...r.towns[0], jobs: { farmer: 2, entertainer: 1 } }] } : r, f = autoFight(raidFight(jobs, who, m)), o = afterRaid(jobs, who, f, m), t = o.realm.towns[0];
      expect(o.end).toBe('lost');
      expect(goldOf(o.realm).lt(Q.int(0)) || foodOf(o.realm).lt(Q.int(0))).toBe(false);
      expect(o.realm.monsters).toHaveLength(0);
      expect(realmProblem(JSON.parse(JSON.stringify(o.realm))), o.lines.join('\n')).toBeNull();
      for (const l of o.lines) expect(checkSums(l), l).toEqual([]);
      for (const b of ['hall', 'farm', 'dwelling', ...(k % 2 ? [] : ['wall'])] as BuildingId[]) expect(t.built).toContain(b);
      const jobSum = Object.values(t.jobs).reduce((a, b) => a! + b!, 0)!;
      expect(jobSum).toBeLessThanOrEqual(t.citizens);
      if (o.wrecked) { seen.wrecked.add(o.wrecked); expect(WRECKABLE).toContain(o.wrecked); expect(isWrecked(t, o.wrecked)).toBe(true); expect(t.built).not.toContain(o.wrecked); if (o.wrecked === 'stage') expect(t.jobs.entertainer).toBeUndefined(); if (o.wrecked === 'workshop') expect(t.jobs.laborer).toBeUndefined(); }
      else if (o.fled) { seen.fled++; expect(jobs.towns[0].citizens - t.citizens).toBe(o.fled); } else seen.nothing++;
    }
    expect(seen.wrecked.size).toBe(WRECKABLE.length); expect(seen.fled).toBeGreaterThan(10); expect(seen.nothing).toBeGreaterThan(10);
  });
  it('knocking a few out always helps: fewer are left to carry things off', () => {
    const { r } = raided();
    expect(raidLoot(r, 4).words).toBe(`4 × 0.75 = 3 gold, and 4 × ${RAIDER_FOOD} = 8 food`);
    expect(raidLoot({ ...r, gold: Q.dec('2').toJSON(), food: Q.int(0).toJSON() }, 4).words).toBe('4 × 0.75 = 3 gold, but there was only 2, and 4 × 2 = 8 food, but there was none');
    expect(raidLoot(r, 3).gold.lt(raidLoot(r, 4).gold)).toBe(true);
  });
  it('staying indoors, or giving up the gate, costs only the goods, and nobody is knocked out indoors', () => {
    for (let k = 0; k < 20; k++) {
      const { r, who, m } = raided({ guard: { drone: 2 }, count: 6, id: 900 + k }), o = stayIndoors(r, who, m), g = afterRaid(r, who, retreat(raidFight(r, who, m)), m);
      for (const [x, end] of [[o, 'indoors'], [g, 'gave-up']] as const) {
        expect([x.end, x.wrecked, x.fled]).toEqual([end, undefined, undefined]);
        expect(goldOf(r).sub(goldOf(x.realm)).toDecimal(2)).toBe('4.50');
        expect(x.realm.towns[0].garrison).toEqual(r.towns[0].garrison);
        expect(checkSums(x.lines.join(' '))).toEqual([]);
        expect(x.realm.raids).toMatchObject({ lost: 1, held: 0 });
      }
    }
  });
  it('a raid nobody faces is fought at the day’s end by the garrison on its own, with no plan', () => {
    const strong = raided({ guard: { drone: 9 }, wall: 1, count: 4, home: false }), weak = raided({ count: 4, home: false });
    const a = raidUnfaced(strong.r, strong.who), b = raidUnfaced(weak.r, weak.who);
    expect(a.realm.raids).toMatchObject({ held: 1 }); expect(a.news[0]).toContain('met them on their own');
    expect(b.realm.raids).toMatchObject({ lost: 1 }); expect(b.news[0]).toContain('Nobody was guarding Clover Hollow');
    expect(raidUnfaced({ ...strong.r, day: 39 }, strong.who).news).toEqual([]);
    const n = nextDay(weak.r, weak.who, 'none');
    expect(n.realm.monsters.some((m) => m.kind === 'raider')).toBe(false);
    expect(checkSums(n.news.join(' '))).toEqual([]);
  });
  it('the ruler’s army can meet them on the way, for the same bags', () => {
    const { r, who, m } = raided({ army: { drone: 9 } }), road = { ...r, monsters: [{ ...m, raid: { town: 0, day: 42 } }] }, via = { x: r.towns[0].x, y: r.towns[0].y };
    const f = autoFight(startFight({ seed: 5, army: road.army, fights: () => true, monster: road.monsters[0] })), o = afterFight(road, who, f, road.monsters[0], via);
    expect(f.over).toBe('won');
    expect(o.lines[0]).toContain('They never reached Clover Hollow. They drop their bags: 4 × 0.75 = 3.00 gold');
    expect(o.realm.raids).toMatchObject({ held: 1 });
    expect(checkSums(o.lines.join(' '))).toEqual([]);
    const gone = afterFight(road, who, retreat(startFight({ seed: 5, army: road.army, fights: () => true, monster: road.monsters[0] })), road.monsters[0], via);
    expect(gone.lines[0]).toContain('still on the way to Clover Hollow');
    expect(raidOf(gone.realm)).toBeDefined();
  });
  it('the results say what tilted the odds', () => {
    const sc = { army: Q.dec('4.5'), foe: Q.dec('5.2'), armyText: '4.5', foeText: '5.2' };
    expect(goingIn(sc, 'won', '', 'your wall')).toContain('You won against the odds, with help from your wall.');
  });
});

describe('building walls and towers [Sean 12/23]', () => {
  it('the Hive builds a wall, then towers on it; the Bramble’s hedge is free, in every town', () => {
    const who = ruler('hive'), { r } = raided({ people: 'hive' }), rich = { ...r, monsters: [], wood: 50, stone: 50 };
    expect([toBuild(rich.towns[0], 'wall', 'hive').name, workFor(rich.towns[0], 'wall')]).toEqual(['Wax Wall', BUILD_WORK.wall]);
    let x = build(rich, who, 0, 'wall', true);
    for (let k = 0; k < 8 && x.works.length; k++) x = endDay({ ...x, harvest: 'none' }, who).realm;
    expect(wallLevel(x.towns[0])).toBe(1);
    expect([toBuild(x.towns[0], 'wall', 'hive').name, workFor(x.towns[0], 'wall'), buildProblem(x, x.towns[0], toBuild(x.towns[0], 'wall', 'hive'), 'hive')]).toEqual(['Stinger Gate', TOWERED.work, null]);
    x = build(x, who, 0, 'wall', false);
    expect(x.works[0].level).toBe(2);
    for (let k = 0; k < 10 && x.works.length; k++) x = endDay({ ...x, harvest: 'none' }, who).realm;
    expect([x.towns[0].wall, x.towns[0].built.filter((b) => b === 'wall').length, wallName(x.towns[0], 'hive')]).toEqual([2, 1, 'Stinger Gate']);
    expect(buildProblem(x, x.towns[0], toBuild(x.towns[0], 'wall', 'hive'), 'hive')).toBe('Already built.');
    expect(realmProblem(JSON.parse(JSON.stringify(x)))).toBeNull();
  });
  it('the hedge grows on the morning walls open, and a town planted later has one from the start', () => {
    const who = ruler('bramble');
    let r = foundTown(newRealm(who, 1766070000000, newGuide()), who, 'Clover Hollow');
    expect(r.towns[0].built).not.toContain('wall');
    r = endDay({ ...r, day: 32 }, who).realm; // day 33
    expect(r.towns[0].built).not.toContain('wall'); expect(offered(r, 0, 'wall')).toBe(false);
    r = endDay(r, who).realm;
    expect(r.day).toBe(34);
    expect(wallLevel(r.towns[0])).toBe(1);
    expect(r.opened.some((o) => o.id === 'wall')).toBe(true);
    expect(r.news.join(' ')).toContain('A thorn hedge grew across the front of Clover Hollow overnight');
    expect(endDay(r, who).realm.towns[0].built.filter((b) => b === 'wall')).toHaveLength(1);
    let spot = null;
    for (let dx = 8; dx < 30 && !spot; dx++) for (const dy of [0, 1, 2, 3, -1, -2]) { const s = { x: r.towns[0].x + dx, y: r.towns[0].y + dy, moves: 8, from: 0 }; try { spot = plantSprout({ ...r, seedlings: [s] }, who, 0, 'Fern Gap'); break; } catch { /* water, or too steep */ } }
    expect(wallLevel(spot!.towns[1])).toBe(1);
    const hive = endDay({ ...foundTown(newRealm(ruler('hive'), 1766070000000, newGuide()), ruler('hive'), 'Clover Hollow'), day: 33 }, ruler('hive')).realm;
    expect(hive.towns[0].built).not.toContain('wall'); expect(offered(hive, 0, 'wall')).toBe(true);
    expect(buildingFor('wall', 'bramble').text).toContain('1.0 back from its thorns');
  });
  it('a wrecked building goes back up for half the work, and free, with no foundation to lay', () => {
    for (const id of WRECKABLE) {
      const { r, who } = raided(), t = { ...r.towns[0], built: r.towns[0].built.filter((b) => b !== id), wrecked: [id], jobs: {} }, x = { ...r, monsters: [], gold: Q.int(0).toJSON(), wood: 0, stone: 0, towns: [t] };
      expect(workFor(t, id)).toBe(Math.ceil(BUILD_WORK[id] / 2));
      const no = buildProblem(x, t, toBuild(t, id, 'hive'), 'hive');
      if (no) { expect(no, id).toMatch(/^Needs (forest|hills)/); continue; } // (this made-up town may have none next door)
      let y = build(x, who, 0, id, false);
      for (let k = 0; k < 6 && y.works.length; k++) y = endDay({ ...y, harvest: 'none' }, who).realm;
      expect(y.towns[0].built).toContain(id); expect(y.towns[0].wrecked).toEqual([]);
    }
  });
  it('old saves carry on: no raids, walls or wrecks in them, and the check still passes', () => {
    const { r, who } = raided({ people: 'bramble' }), old = JSON.parse(JSON.stringify({ ...r, raids: undefined, monsters: [] })) as Realm;
    expect(realmProblem(old)).toBeNull();
    const up = upgradeRealm(old, who);
    expect(realmProblem(up)).toBeNull();
    expect(wallLevel(endDay(harvestDone(up), who).realm.towns[0])).toBe(1);
    // The hedge is free, and it's there in the morning, so the Yard never offers it for sale. A Hive town's wall it does.
    const bare = { ...up, towns: [{ ...up.towns[0], built: up.towns[0].built.filter((b) => b !== 'wall'), wall: undefined }] };
    expect([offered(bare, 0, 'wall', 'bramble'), offered(bare, 0, 'wall', 'hive')]).toEqual([false, true]);
    expect(buildingFor('wall', 'hive').text).toContain(`${COVER} tenths`);
    for (const bad of [{ wall: 3 }, { wrecked: ['market'] }, { wrecked: ['moat'] }]) expect(realmProblem({ ...r, towns: [{ ...r.towns[0], ...bad }] })).not.toBeNull();
    expect(realmProblem({ ...r, monsters: [{ ...r.monsters[0], raid: { town: 4, day: 40 } }] })).not.toBeNull();
    expect(realmProblem({ ...r, raids: { n: 1, held: 0, lost: -1, next: 3 } })).not.toBeNull();
  });
});
const harvestDone = (r: Realm): Realm => ({ ...r, harvest: 'done' });

describe('every number a raid shows is worked out, and true', () => {
  it('a season of raids, both peoples, faced and not', () => {
    let sums = 0;
    for (const people of ['hive', 'bramble'] as const) for (let k = 0; k < 4; k++) {
      const who = ruler(people);
      let r = foundTown(newRealm(who, 1766070000000 + k * 86413, newGuide()), who, 'Clover Hollow');
      for (let d = 1; d < 100; d++) {
        if (r.harvest === 'waiting') r = harvest(r, who, Q.dec('4')).realm;
        r = { ...r, gold: Q.dec('9.35').toJSON(), food: Q.dec('30.5').toJSON(), towns: [{ ...r.towns[0], garrison: slotsFrom({ [people === 'hive' ? 'drone' : 'squirrel']: 1 + k * 2 }).slots }] };
        const m = atGate(r);
        if (m && k % 2) { const o = afterRaid(r, who, autoFight(raidFight(r, who, m, true)), m); for (const l of o.lines) { expect(checkSums(l), l).toEqual([]); sums += countSums(l); } r = o.realm; }
        const n = nextDay(r, who, 'none');
        for (const l of n.news) { expect(checkSums(l), l).toEqual([]); sums += countSums(l); }
        r = n.realm;
      }
    }
    expect(sums).toBeGreaterThan(500);
  }, 60000);
  it('says nothing about anyone being hurt for good, and never a negative number', () => {
    const { r, who, m } = raided({ count: 12 }), o = afterRaid(r, who, autoFight(raidFight(r, who, m)), m);
    expect(o.lines.join(' ')).toContain('Nobody is hurt for good');
    expect(o.lines.join(' ')).not.toMatch(/\bdie|dead|kill|−\d/i);
  });
});
