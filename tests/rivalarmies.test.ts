/** Rivals train the same kinds of soldier a student can, and march and guard with all of them (M3s) [Sean 12/27: "rivals should have access to the same units"]. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { RECRUITS, TRAINS, armySize, armyStrength, asStack, foeAway, isMixed, joined, levelOf, monsterStrength, share, slotsFrom, troopsIn, troopsName, troopsWords, type Army, type Monster, type UnitId } from '../src/game/army';
import { slowCall } from '../src/game/battle';
import { autoFight, foeTroops, startFight } from '../src/game/fight';
import { everyone, growRivals, guardKinds, guardSum, guardWords } from '../src/game/growing';
import { sendAid } from '../src/game/aid';
import { TRAINS_FROM, RIVALS, change, citizensOf, guardNow, kindsAt, nextElite, rival, rivalsProblem, troopsAt, troopsHome, type RivalId, type RivalTown } from '../src/game/rivals';
import { emptySlots } from '../src/game/army';
import { afterMarch, afterSiege, armyOf, loseTown, march, musters, promised, siegeFight, siegeOf, turnBack, warMorning } from '../src/game/war';
import { firstUnit, foundTown, foundingProblem, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { rustyReport } from '../src/game/reports';
import { sumText } from '../src/game/sums';
import { ARMIES, RIVAL_ARMIES, against, fairness } from '../tools/game/balance';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['sage', 'sharp-ear', 'keen-eye'] });
const R = ruler();
/** A realm with a second town, on a day, whose first neighbor has these soldiers in each of their towns. */
function at(day: number, towns: Partial<RivalTown>[] = [], id: RivalId = 'otto', who = R): Realm {
  let r: Realm = foundTown(newRealm(who, 1766070000000), who, 'Clover Hollow');
  const h = r.towns[0], spot = Array.from({ length: 400 }, (_, k) => ({ x: h.x - 14 + (k % 28), y: h.y - 14 + Math.floor(k / 28) })).find((s) => s.x > 0 && s.y > 0 && !foundingProblem(r, s))!;
  r = { ...r, day, towns: [...r.towns, { ...h, name: 'Fern Gap', ...spot, garrison: slotsFrom({ drone: 4 }).slots, citizens: 6 }], monsters: r.monsters.slice(0, 0), harvest: 'done' };
  r = { ...r, rivals: r.rivals!.map((v) => ({ ...v, met: 41, hello: undefined, trust: 0 })) };
  const v = rival(r, id);
  return change(r, id, { towns: v.towns.map((t, i) => ({ ...t, ...(towns[i] ?? {}) })) });
}

describe('troops of several kinds in one stack', () => {
  const m: Monster = { id: 1, kind: 'raider', unit: 'drone', count: 9, elites: { beetle: 2 }, x: 0, y: 0, raid: { town: 1, day: 60, from: 'bea' } };
  it('counts everyone, adds their strengths, and says who they are', () => {
    expect(troopsIn(m)).toEqual({ drone: 7, beetle: 2 });
    expect([isMixed(m), monsterStrength(m).toDecimal(1), troopsWords(troopsIn(m)), troopsName(troopsIn(m)), troopsName({ beetle: 1 }, 1), foeAway(m)]).toEqual([true, '19.5', '7 Drone Fighters and 2 Rhino Beetles', 'soldiers', 'Rhino Beetle', 'pick up their hats and march home']);
    expect(asStack(troopsIn(m), 'drone')).toEqual({ count: 9, elites: { beetle: 2 } });
    expect(asStack({ drone: 4 }, 'drone')).toEqual({ count: 4 });
    expect(troopsIn({ unit: 'drone', count: 2, elites: { beetle: 2 } })).toEqual({ beetle: 2 }); // none of the first kind left
  });
  it('takes an even share of each kind, and never more than there are', () => {
    expect(share({ drone: 12, beetle: 6 }, 6)).toEqual({ drone: 4, beetle: 2 });
    expect(share({ drone: 3 }, 9)).toEqual({ drone: 3 });
    for (const a of Object.values(RIVAL_ARMIES)) for (const [p, w] of [[1, 3], [1, 2], [1, 4]]) {
      const n = Math.floor((armySize(a) * p) / w), s = share(a, n);
      expect(armySize(s)).toBe(n);
      for (const u of Object.keys(a) as UnitId[]) expect(Math.abs((s[u] ?? 0) - (a[u]! * n) / armySize(a)), `${u} of ${JSON.stringify(a)}`).toBeLessThanOrEqual(1.01);
      expect(joined(s, joined(a, s, -1))).toEqual(a);
    }
  });
  it('fights with each stronger kind as a stack of its own, 4 stacks at most, and every hit adds up', () => {
    const f = startFight({ seed: 3, army: slotsFrom({ squirrel: 8, badger: 4 }).slots, fights: () => true, monster: { ...m, count: 16, elites: { beetle: 3, conjurer: 2 } } }), foes = f.fighters.filter((x) => x.side === 'foe');
    expect(foes.map((x) => [x.unit, x.count])).toEqual([['drone', 6], ['drone', 5], ['beetle', 3], ['conjurer', 2]]);
    expect(foeTroops(f)).toEqual({ drone: 11, beetle: 3, conjurer: 2 });
    const end = autoFight(f);
    expect(end.over).toBeTruthy();
    for (const h of end.log) expect(Q.dec(h.each).mul(Q.int(h.count)).eq(Q.dec(h.total))).toBe(true);
  });
});

describe('what a rival’s town trains', () => {
  it('needs a town as big as the Town Hall level behind the unit, and the day a student could have one too', () => {
    expect(TRAINS_FROM.map((x) => x.citizens)).toEqual([0, 8, 11, 15]);
    for (const x of TRAINS_FROM.slice(1)) expect(x.day % 7, 'soldiers come on Harvest Day').toBe(0);
    expect(kindsAt('otto', 20, 48)).toEqual(['squirrel']);
    expect(kindsAt('otto', 7, 140)).toEqual(['squirrel']);
    expect(kindsAt('otto', 11, 84)).toEqual(['squirrel', 'badger', 'incantor']);
    expect(kindsAt('bea', 15, 112)).toEqual([...TRAINS.hive]);
    expect(kindsAt('bea', 14, 200)).toEqual(['drone', 'beetle', 'conjurer']);
  });
  it('trains one a week, the strongest it has a bed for, as many beds as the student’s towns have', () => {
    const t: RivalTown = { name: 'x', x: 0, y: 0, start: 15, since: 112, guard: 15 };
    let elites: Army = {}; const order: UnitId[] = [];
    for (let k = 0; k < 12; k++) { const u = nextElite('otto', { ...t, elites }, 119); if (!u) break; order.push(u); elites = joined(elites, { [u]: 1 }); }
    expect(order).toEqual(['marauder', 'marauder', 'incantor', 'incantor', 'incantor', 'badger', 'badger', 'badger', 'badger']);
    for (const [u, n] of Object.entries(elites) as [UnitId, number][]) expect(n).toBe(RECRUITS[levelOf(u) as 1].most);
  });
  it('grows over twenty weeks with no town over its soldiers or its beds, the same way every time, and the save stays good', () => {
    for (const people of ['hive', 'bramble'] as const) {
      let r: Realm = foundTown(newRealm(ruler(people), 1766070000000 + 86413), ruler(people), 'Clover Hollow');
      for (let d = 2; d <= 140; d++) {
        r = { ...r, day: d };
        const a = growRivals(r);
        expect(a).toEqual(growRivals(r));
        r = a.realm;
        for (const v of r.rivals!) for (const t of v.towns) {
          const now = troopsAt(v.id, t, d);
          expect(armySize(now)).toBe(guardNow(v.id, t, d));
          for (const [u, n] of Object.entries(now) as [UnitId, number][]) { const l = levelOf(u); if (l > 1) { expect(n).toBeLessThanOrEqual(RECRUITS[l as 2].most); expect(d).toBeGreaterThanOrEqual(TRAINS_FROM[l - 1].day); } }
        }
      }
      for (const v of r.rivals!) expect(Object.keys(troopsHome(r, v.id)), v.id).toEqual([...TRAINS[RIVALS[v.id].people]]);
      expect(rivalsProblem(JSON.parse(JSON.stringify(r.rivals)))).toBeNull();
    }
  });
  it('tells the student when a ruler they’ve met starts on a new kind, once, and says nothing about one they haven’t', () => {
    const r = at(49, [{ start: 9, guard: 8 }]), x = growRivals(r).news.join(' ');
    expect(x).toContain('🦡 King Otto’s towns train Badger Warriors now.');
    expect(growRivals({ ...growRivals(r).realm, day: 56 }).news.join(' ')).not.toContain('now.');
    expect(growRivals({ ...r, rivals: r.rivals!.map((v) => ({ ...v, met: undefined })) }).news).toEqual([]);
  });
  it('Butterfingers stops the stronger ones too', () => {
    const r = at(98, [{ start: 9, guard: 8, hexes: ['butterfingers'] }]), on = { ...r, magic: { ...(r.magic as object), asleep: false } } as Realm;
    expect(rival(growRivals(on).realm, 'otto').towns[0].elites).toBeUndefined();
  });
});

describe('each ruler in their own way [Sean 12/23, 8:56 PM: King Otto "prefers to build up his towns/armies more first"]', () => {
  it('a ruler who builds up trains a stronger soldier every Harvest Day in every town, and one who spreads out every other one', () => {
    for (const [id, first, some] of [['otto', 'badger', 2], ['bea', 'beetle', 1]] as const) {
      let r = at(48, [{ start: 9, guard: 8 }, { start: 9, guard: 4 }], id, ruler(id === 'otto' ? 'hive' : 'bramble'));
      r = change(r, id, { towns: rival(r, id).towns.slice(0, 2), rest: 999 });
      for (let d = 49; d <= 56; d++) r = growRivals({ ...r, day: d }).realm;
      expect(rival(r, id).towns.map((t) => t.elites?.[first] ?? 0), id).toEqual([some, some]);
    }
  });
});

describe('a mixed army on the march', () => {
  const town = { start: 12, guard: 15, elites: { badger: 4, incantor: 2 } as Army };
  it('is an even share of every kind, worked out, and leaves the rest at home', () => {
    const r = at(98, [town, { guard: 6 }]), m = musters(r, 'otto'), x = march(r, 'otto', 1), a = armyOf(x.realm, 'otto')!;
    expect([m.n, m.words, m.troops]).toEqual([7, '1/3 × 21 = 7', { squirrel: 5, badger: 1, incantor: 1 }]);
    expect(troopsIn(a)).toEqual(m.troops);
    expect(joined(troopsHome(x.realm, 'otto'), troopsIn(a))).toEqual(troopsHome(r, 'otto'));
    expect(everyone(x.realm, 'otto')).toEqual(troopsHome(r, 'otto'));
    expect(x.news[0]).toContain('a third of the army: 1/3 × 21 = 7 soldiers (5 Squirrel Shooters, 1 Badger Warrior and 1 Lagomorph Incantor)');
    expect(checkSums(x.news[0])).toEqual([]);
    expect(realmProblem(JSON.parse(JSON.stringify(x.realm)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...x.realm, monsters: x.realm.monsters.map((y) => (y === a ? { ...y, elites: { badger: 20 } } : y)) })))).toBe('monsters');
    expect(troopsHome(turnBack(x.realm, 'otto'), 'otto')).toEqual(troopsHome(r, 'otto')); // a gift on the road: everyone goes home
  });
  it('a friend’s scouts turn half of it round, of every kind', () => {
    let r = at(98, [{ start: 12, guard: 18, elites: { badger: 4, incantor: 3 } }, { guard: 12 }]);
    r = change(r, 'antonio', { trust: 9 });
    const x = march(r, 'otto', 1).realm, before = troopsIn(armyOf(x, 'otto')!), after = sendAid(x, 'antonio', true).realm, now = armyOf(after, 'otto')!;
    expect(armySize(before) - now.count).toBe(5);
    for (const u of Object.keys(before) as UnitId[]) expect(Math.abs((troopsIn(now)[u] ?? 0) - before[u]! / 2), u).toBeLessThanOrEqual(1);
    expect(joined(troopsHome(after, 'otto'), troopsIn(now))).toEqual(troopsHome(r, 'otto'));
  });
  it('a bold ruler’s letter names who’s coming and their strength worked out, and the promise is kept', () => {
    const r0 = at(98, [{ start: 14, guard: 12, elites: { badger: 3, incantor: 2 } }, { guard: 6 }], 'peng'), r = change({ ...r0, towns: r0.towns.map((t) => ({ ...t, garrison: emptySlots() })) }, 'peng', { next: 98, war: 90 });
    const w = warMorning(r).realm, p = promised(w, 'peng')!;
    expect(rival(w, 'peng').warning).toMatchObject({ n: 9, elites: { badger: 1, incantor: 1 } });
    expect([p.n, p.army]).toEqual([9, '🐿️ 7 × 1.5 + 🦡 1 × 4.5 + 🐇 1 × 7.5 = 22.5']);
    expect(checkSums(`${p.army}. ${p.short}`)).toEqual([]);
    const x = march(w, 'peng', 1);
    expect(troopsIn(armyOf(x.realm, 'peng')!)).toEqual(p.troops);
    expect(x.news[0]).toContain('7 Squirrel Shooters, 1 Badger Warrior and 1 Lagomorph Incantor, just as the letter said');
  });
  it('Rusty’s report is about the whole army, and never counts them as if they were all alike', () => {
    for (let day = 98; day < 126; day++) {
      const x = march(at(day, [town, { guard: 6 }]), 'otto', 1).realm, a = armyOf(x, 'otto')!, rep = rustyReport(x, a, ['core'], Q.int(20)), gap = rep.foe.gt(monsterStrength(a)) ? rep.foe.sub(monsterStrength(a)) : monsterStrength(a).sub(rep.foe);
      expect(Number(gap.toDecimal(3)), `${rep.skill} ${rep.foeText}`).toBeLessThanOrEqual(0.6);
      expect(rep.story + rep.line).not.toContain('Squirrel Shooters');
    }
  });
  it('a town that falls to one is held by whoever is left of it, and comes back whole', () => {
    const x = march(at(98, [town, { guard: 6 }]), 'otto', 1).realm, a = armyOf(x, 'otto')!, lost = loseTown(x, R, 'otto', 1, { badger: 1, incantor: 1 }), t = rival(lost.realm, 'otto').towns.at(-1)!;
    expect([t.guard, t.elites, t.held!.name]).toEqual([2, { badger: 1, incantor: 1 }, 'Fern Gap']);
    expect(lost.lines[0]).toContain('with 1 Badger Warrior and 1 Lagomorph Incantor at its gate');
    expect(realmProblem(JSON.parse(JSON.stringify(lost.realm)))).toBeNull();
    const f = { ...autoFight(startFight({ seed: 1, army: slotsFrom({ drone: 60 }).slots, fights: () => true, monster: a })) }, held = afterMarch(x, R, f, a);
    expect(held.end).toBe('held');
    expect(held.lines.join(' ')).toContain('your defenders knocked out 7 soldiers');
    for (const l of held.lines) expect(checkSums(l), l).toEqual([]);
  });
});

describe('a mixed guard at home', () => {
  const town = { start: 12, guard: 15, elites: { badger: 4, incantor: 2 } as Army };
  it('counts in the siege’s strength, kind by kind, and keeps its losses kind by kind', () => {
    const r0 = at(98, [town]), r = { ...r0, army: slotsFrom({ drone: 6, beetle: 3 }).slots, hero: { x: r0.towns[0].x, y: r0.towns[0].y } }, s = siegeOf(r, 'otto', 0);
    expect(armyStrength(troopsIn(s.stack)).toDecimal(1)).toBe('46.5'); // 9 × 1.5 + 4 × 4.5 + 2 × 7.5
    expect(sumText(s.sum)).toMatch(/^🐿️ 9 × 1\.5 \+ 🦡 4 × 4\.5 \+ 🐇 2 × 7\.5/);
    expect(checkSums(sumText(s.sum))).toEqual([]);
    const f = autoFight(siegeFight(r, R, s)), o = afterSiege(r, R, f, s, r.towns[0]), now = rival(o.realm, 'otto').towns[0];
    expect(o.won).toBe(false);
    expect(troopsAt('otto', now, 98)).toEqual(foeTroops(f));
    expect(rivalsProblem(JSON.parse(JSON.stringify(o.realm.rivals)))).toBeNull();
    for (const l of o.lines) expect(checkSums(l), l).toEqual([]);
  });
  it('says which stronger kinds are there before they’re friends, without a count, and works out the exact strength for a friend', () => {
    const r = at(98, [town]);
    expect(guardKinds(r, 'otto', 0)).toBe(' There are Badger Warriors and Lagomorph Incantors among them.');
    expect(guardWords(r, 'otto', 0)).toBe('about 50 strong, to the nearest ten');
    const f = change(r, 'otto', { trust: 6 });
    expect([guardKinds(f, 'otto', 0), guardWords(f, 'otto', 0)]).toEqual(['', '🐿️ 9 × 1.5 + 🦡 4 × 4.5 + 🐇 2 × 7.5 = 46.5 strong']);
    expect(guardSum(r, 'otto', 0).total.toDecimal(1)).toBe('46.5');
  });
  it('an older save’s guards are all of the first kind, until the next Harvest Day', () => {
    const r = at(150, [{ start: 12, guard: 15 }]);
    expect(troopsAt('otto', rival(r, 'otto').towns[0], 150)).toEqual({ [firstUnit('bramble')]: 15 });
    expect(citizensOf(rival(r, 'otto').towns[0], 150)).toBeGreaterThan(11);
  });
});

describe('Rusty’s number stays a fair guide against them (tools/game/balance.ts)', () => {
  it('a stronger army wins 3 in 4 or better, on average over every week and mix, and no mix falls under 7 in 10 without his warning', () => {
    for (const [when, a] of Object.entries(RIVAL_ARMIES)) {
      const first = Object.keys(a)[0] as UnitId, rows = ARMIES().filter(([, mix]) => !slowCall(mix(12), { unit: first, ...asStack(a, first) })).map(([name, mix]) => ({ name, ...fairness(against(mix, a, {}, 1)) }));
      expect(rows.length, when).toBeGreaterThan(6);
      for (const r of rows) expect(r.ours, `${r.name} v ${when}`).toBeGreaterThanOrEqual(0.7);
      expect(rows.reduce((n, r) => n + r.ours, 0) / rows.length, when).toBeGreaterThanOrEqual(0.85);
    }
  }, 120000);
});
