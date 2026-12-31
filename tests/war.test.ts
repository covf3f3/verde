/** War with a neighbor (M3e) [Sean 12/23]: sieges, armies on the march, towns that change hands, broken promises and peace; rival rulers who cast, Grasping Roots, and the two spells that end spells. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import { DEFAULT_PACKS } from '../src/math/skills';
import type { RulerChoice, TalentId } from '../src/game/data';
import { countsOf, emptySlots, slotsFrom, type UnitId } from '../src/game/army';
import {
  FAR_GATE, active, against, aiMove, atWork, attack, autoFight, canHit, canRoot, castSpell, castWords, castingLeft, eachOf, fieldHex, fieldNeighbors, fighter, hitWords, isInside, isWall, reach, sendRoots, spellProblem, spentOf, startFight, timesOf, type Fight, type Gate, type RivalRuler,
} from '../src/game/fight';
import { HEDGE_THORNS, SHOOTERS } from '../src/game/halls';
import { SPELLS, spell, type SpellId } from '../src/game/spells';
import { battleStory, hitMath } from '../src/game/hitmath';
import { firstUnit, TOWN_SPACING, foodOf, foundTown, goldOf, isHarvestDay, newRealm, peopleOf, realmProblem, recruitUnit, trainProblem, trainees, type Realm, type Town } from '../src/game/realm';
import { newGuide } from '../src/game/guide';
import { OPENINGS } from '../src/game/opens';
import { nextDay } from '../src/game/events';
import { takeLosses } from '../src/game/battle';
import { atGate, raidFight, raidOf } from '../src/game/raids';
import { CASTING_MOST, PEACE_NEEDS, RIVALS, atPeace, castingWords, change, citizensOf, guardNow, inTruce, rival, spellsOf, type RivalId } from '../src/game/rivals';
import { giftProblem, rivalProblem, sendGift, signTreaty, treatyProblem } from '../src/game/embassy';
import { GRUDGE, LEAST_ARMY, PEACE_PRICE, TRUCE_DAYS, WARNING_DAYS, afterMarch, afterSiege, armyOf, atWar, declareWar, giveUpTown, loseTown, makePeace, march, marchTarget, musters, peaceProblem, promise, siegeFight, siegeOf, takeTown, theyAsk, warMorning } from '../src/game/war';
import { researchOffers } from '../src/game/magic';
import { wallsOf, warFights, wonShare, ARMIES } from '../tools/game/war';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive', talents: TalentId[] = ['green-thumb', 'keen-eye', 'coin-keeper']): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents });
const hive = ruler('hive');
const HEDGE: Gate = { side: 'foe', wall: true, thorns: HEDGE_THORNS, towers: null, ruler: true }, WAX: Gate = { side: 'foe', wall: true, thorns: null, towers: null, ruler: true };
const otto = (known: SpellId[], casting = 12): RivalRuler => ({ name: 'King Otto', icon: '🦦', magic: { known, casting, mana: 40 } });
const field = (army: Partial<Record<UnitId, number>>, foe: [UnitId, number], o: Partial<Parameters<typeof startFight>[0]> = {}): Fight =>
  startFight({ seed: 12, army: slotsFrom(army as Record<string, number>).slots, fights: () => true, monster: { id: 1, kind: 'guard', unit: foe[0], count: foe[1], x: 0, y: 0 }, magic: { known: SPELLS.filter((s) => s.kind === 'combat').map((s) => s.id), casting: 40, mana: 60 }, ...o });
const place = (f: Fight, id: number, x: number, y: number): Fight => ({ ...f, fighters: f.fighters.map((u) => (u.id === id ? { ...u, x, y } : u)) });
const turnOf = (f: Fight, id: number): Fight => ({ ...f, queue: [id, ...f.queue.filter((x) => x !== id)] });
const noLuck = (f: Fight): Fight => ({ ...f, luck: { good: 0, bad: 0 } });
const mine = (f: Fight) => f.fighters.filter((x) => x.side === 'army'), theirs = (f: Fight) => f.fighters.filter((x) => x.side === 'foe');

describe('a neighbor’s gate', () => {
  it('stands on the far side: one way in, three hexes inside it and one outside, like the student’s own', () => {
    const f = field({ badger: 2 }, ['drone', 6], { gate: WAX }), walls = Array.from({ length: 77 }, (_, k) => fieldHex(k)).filter((h) => isWall(f, h));
    expect(walls).toHaveLength(6);
    expect(isWall(f, FAR_GATE) || isInside(f, FAR_GATE)).toBe(false);
    const by = fieldNeighbors(FAR_GATE).filter((h) => !isWall(f, h));
    expect([by.filter((h) => isInside(f, h)).length, by.filter((h) => !isInside(f, h)).length]).toEqual([3, 1]);
    expect(theirs(f).every((x) => isInside(f, x))).toBe(true);
    expect(mine(f).some((x) => isInside(f, x))).toBe(false);
  });
  it('lets nobody walk through the wall, only through the gate; fliers cross over it', () => {
    let f = field({ badger: 1, drone: 1 }, ['drone', 3], { gate: WAX });
    const b = mine(f).find((x) => x.unit === 'badger')!, d = mine(f).find((x) => x.unit === 'drone')!;
    f = place(f, b.id, 7, 3);
    expect([...reach(f, fighter(f, b.id)).keys()].map(fieldHex).some((h) => isInside(f, h))).toBe(true);
    const shut = place(f, theirs(f)[0].id, FAR_GATE.x, FAR_GATE.y); // somebody stands in the gate
    expect([...reach(shut, fighter(shut, b.id)).keys()].map(fieldHex).some((h) => isInside(shut, h))).toBe(false);
    expect([...reach(f, fighter(f, d.id)).keys()].map(fieldHex).some((h) => isInside(f, h))).toBe(true);
  });
  it('halves a shot over it, and takes 2 tenths off other hits from outside; from inside, both hit in full [Sean 12/22: defenders shoot freely]', () => {
    let f = noLuck(field({ squirrel: 4 }, ['squirrel', 3], { gate: WAX }));
    const me = mine(f)[0], t = theirs(f)[0];
    const out = attack(turnOf(f, me.id), t.id).log.at(-1)!;
    expect([out.kind, out.over, out.cover, out.dmg]).toEqual(['shot', true, undefined, '3.0']); // 4 × 1.5 = 6.0, and half of it
    expect(hitWords(f, out)).toContain('Over the wall, a shot hits at half: 3.0.');
    expect(hitMath(f, out).then.map((x) => x.words)).toEqual(['🧱 Over a wall, a shot hits at half']);
    const back = attack(turnOf(f, t.id), me.id).log.at(-1)!;
    expect([back.over, back.dmg]).toEqual([undefined, '4.5']);
    f = noLuck(field({ badger: 2 }, ['drone', 3], { gate: WAX }));
    f = place(place(f, mine(f)[0].id, 8, 3), theirs(f)[0].id, 9, 3); // standing in the gate is still outside
    const hit = attack(turnOf(f, mine(f)[0].id), theirs(f)[0].id).log.find((h) => h.kind === 'melee')!;
    expect([hit.cover, hit.over, timesOf(hit).toDecimal(1)]).toEqual([2, undefined, '0.8']);
  });
  it('halves a rival’s shots over the student’s wall, the same way', () => {
    const f = noLuck(startFight({ seed: 3, army: emptySlots(), guard: slotsFrom({ drone: 3 }).slots, fights: () => true, monster: { id: 1, kind: 'raider', unit: 'squirrel', count: 3, x: 0, y: 0 }, gate: { wall: true, thorns: null, towers: null, ruler: false } }));
    const hit = attack(turnOf(f, theirs(f)[0].id), mine(f)[0].id).log.at(-1)!;
    expect([hit.kind, hit.over, hit.dmg]).toEqual(['shot', true, '2.25']); // 3 × 1.5 = 4.5, and half of it
  });
  it('its hedge pricks attackers up close, and its towers shoot the army each round', () => {
    let f = noLuck(field({ badger: 2 }, ['squirrel', 6], { gate: { ...HEDGE, towers: SHOOTERS } }));
    expect(f.log.map((h) => [h.kind, fighter(f, h.on).side])).toEqual([['tower', 'army']]);
    f = place(place(f, mine(f)[0].id, 9, 2), theirs(f)[0].id, 10, 2);
    f = attack(turnOf(f, mine(f)[0].id), theirs(f)[0].id);
    expect(f.log.at(-1)).toMatchObject({ kind: 'thorns', on: mine(f)[0].id, total: '1.0' });
  });
  it('is won when nobody’s left to defend it, towers or not', () => {
    let f = noLuck(field({ badger: 9 }, ['squirrel', 1], { gate: { ...HEDGE, towers: SHOOTERS } }));
    f = place(place(f, mine(f)[0].id, 9, 3), theirs(f)[0].id, 10, 3);
    expect(attack(turnOf(f, mine(f)[0].id), theirs(f)[0].id).over).toBe('won');
  });
});

describe('Grasping Roots, and the Elder Treant’s own [Sean 12/23, 9:27 PM]', () => {
  it('hold a group for its next turn: no moving, fliers too, but it still hits whoever is beside it', () => {
    let f = field({ badger: 3 }, ['drone', 3]);
    const t = theirs(f)[0];
    f = castSpell(turnOf(f, mine(f)[0].id), 'roots', t.id);
    expect(reach(f, fighter(f, t.id)).size).toBe(0);
    expect(canHit(f, fighter(f, t.id), mine(f)[0])).toBeNull();
    const beside = place(f, t.id, 1, 0);
    expect(canHit(beside, fighter(beside, t.id), mine(beside)[0])).toBe('melee');
    const after = aiMove(turnOf(f, t.id));
    expect([fighter(after, t.id).x, fighter(after, t.id).y]).toEqual([t.x, t.y]);
    expect(fighter(after, t.id).rooted).toBe(false); // they let go when its turn is over
  });
  it('don’t stop a shooter from shooting', () => {
    let f = field({ badger: 3 }, ['squirrel', 3]);
    f = castSpell(turnOf(f, mine(f)[0].id), 'roots', theirs(f)[0].id);
    expect(canHit(f, fighter(f, theirs(f)[0].id), mine(f)[0])).toBe('shot');
  });
  it('an Elder Treant sends them out once a battle, for free, and still has its turn', () => {
    let f = field({ treant: 1, drone: 2 }, ['wolf', 6]);
    const tree = mine(f).find((x) => x.unit === 'treant')!, [a, b] = theirs(f);
    expect(canRoot(turnOf(f, mine(f).find((x) => x.unit === 'drone')!.id))).toBe(false); // only on the treant's own turn
    f = sendRoots(turnOf(f, tree.id), a.id);
    expect([fighter(f, a.id).rooted, active(f)!.id, canRoot(f), spentOf(f)]).toEqual([true, tree.id, false, 0]);
    expect(() => sendRoots(f, b.id)).toThrow();
    expect(spellProblem(f, 'thornskin')).toBeNull(); // it isn't the ruler's one spell of the round
    expect(castWords(f, f.casts[0])).toBe('🌲 The Elder Treant’s roots reach out! One group of Thistle Wolves can’t move on its next turn.');
    const r = { ...foundTown(newRealm(hive, 1766070000000), hive, 'Clover Hollow') };
    expect(takeLosses({ ...r, magic: { ...r.magic!, mana: 9 } }, f, r.towns[0]).realm.magic!.mana).toBe(9);
  });
  it('in Auto-battle, the treant roots a group that’s about to reach somebody', () => {
    let rooted = 0;
    for (let seed = 1; seed <= 20; seed++) { const f = autoFight(startFight({ seed, army: slotsFrom({ squirrel: 5, treant: 1 }).slots, fights: () => true, monster: { id: 1, kind: 'lair', unit: 'wolf', count: 9, x: 0, y: 0 } })); expect(f.casts.length).toBeLessThanOrEqual(1); rooted += f.casts.length; }
    expect(rooted).toBeGreaterThan(10);
  });
});

describe('a rival ruler casts [Sean 12/23, 9:23 PM: "In fights with their ruler, they can cast learned combat spells"]', () => {
  it('one spell a round, from their own Casting; monsters never cast', () => {
    for (let seed = 1; seed <= 12; seed++) for (const who of ['otto', 'bea'] as const) {
      const known = RIVALS[who].ways.learns.map((x) => x.spell), f = autoFight(startFight({ seed, army: slotsFrom({ squirrel: 6, badger: 2 }).slots, fights: () => true, monster: { id: 1, kind: 'guard', unit: who === 'otto' ? 'squirrel' : 'drone', count: 9, x: 0, y: 0 }, rival: { ...otto(known), name: RIVALS[who].name } }));
      const foe = f.casts.filter((c) => c.side === 'foe');
      expect(foe.length).toBeGreaterThan(0);
      expect(new Set(foe.map((c) => c.round)).size).toBe(foe.length);
      expect(spentOf(f, 'foe')).toBeLessThanOrEqual(12);
      expect([spentOf(f), castingLeft(f, 'foe')]).toEqual([0, 12 - spentOf(f, 'foe')]);
      for (const c of foe) { expect(known).toContain(c.spell); expect(checkSums(castWords(f, c)), castWords(f, c)).toEqual([]); }
    }
    expect(autoFight(field({ squirrel: 6 }, ['wolf', 6])).casts).toEqual([]);
  });
  it('their Thornskin adds to their hedge, and their Rally to their own hits', () => {
    let f = noLuck(field({ badger: 2 }, ['squirrel', 6], { gate: HEDGE, rival: otto(['thornskin']) }));
    f = aiMove(turnOf(f, theirs(f)[0].id));
    expect([f.foeThorns, f.thorns, active(f)!.side]).toEqual(['2.0', null, 'foe']); // the cast comes on its own, and the group still has its turn
    expect(castWords(f, f.casts[0])).toBe('👑 King Otto casts Thornskin! With the hedge’s thorns: 1.0 + 1.0 = 2.0 back at your troops that hit up close. King Otto’s Casting left: 12 − 6 = 6.');
    let g = field({ badger: 2 }, ['drone', 9], { rival: { ...otto(['rally']), name: 'Queen Bea' } });
    g = aiMove(turnOf(g, theirs(g)[0].id));
    expect([eachOf(g, theirs(g)[0]).toDecimal(1), eachOf(g, mine(g)[0]).toDecimal(1)]).toEqual(['2.0', '4.5']);
  });
  it('their Befuddle can make one of the student’s groups miss its turn', () => {
    let f = field({ badger: 3 }, ['squirrel', 3], { rival: otto(['befuddle']) });
    f = aiMove(turnOf(f, theirs(f)[0].id));
    expect(mine(f)[0].dizzy).toBe(true);
    const was = turnOf(f, mine(f)[0].id), after = aiMove(was);
    expect([mine(after)[0].dizzy, mine(after)[0].x, after.log.length]).toEqual([false, mine(was)[0].x, was.log.length]);
  });
});

describe('ending spells [Sean 12/23: "a targeted dispel magic that works in combat (can remove thorn skin and similar), a mass dispel that affects all units in combat (including your own)"]', () => {
  const both = () => { // their Thornskin and a dizzy group of the student's, and the student's own Rally
    let f = field({ badger: 3, squirrel: 3 }, ['squirrel', 6], { gate: HEDGE, rival: otto(['thornskin', 'befuddle'], 40) });
    f = aiMove(turnOf(f, theirs(f)[0].id));
    f = { ...f, round: 2 };
    f = aiMove(turnOf(f, theirs(f)[0].id));
    f = castSpell(turnOf(f, mine(f).find((x) => !x.dizzy)!.id), 'rally');
    return { ...f, round: 3 };
  };
  it('Unravel ends the one the student picks, and nothing else; a hedge keeps its own thorns', () => {
    const f = both(), on = against(f, 'army');
    expect(on.map((w) => w.spell)).toEqual(['thornskin', 'befuddle']);
    const a = castSpell(f, 'unravel', 0), b = castSpell(f, 'unravel', 1);
    expect([a.foeThorns, a.rally, mine(a).some((x) => x.dizzy)]).toEqual([HEDGE_THORNS, true, true]);
    expect([b.foeThorns, b.rally, mine(b).some((x) => x.dizzy)]).toEqual(['2.0', true, false]);
    expect(castWords(a, a.casts.at(-1)!)).toBe('🧵 Unravel! It ends King Otto’s Thornskin. Casting left: 28 − 6 = 22.');
  });
  it('Clean Sweep ends every spell, the student’s too', () => {
    const f = castSpell(both(), 'clean-sweep');
    expect(atWork(f)).toEqual([]);
    expect([f.rally, f.foeThorns]).toEqual([false, HEDGE_THORNS]);
    expect(castWords(f, f.casts.at(-1)!)).toMatch(/It ends your Rally, King Otto’s Thornskin and the Befuddle on your .+\. Casting left: 28 − 9 = 19\./);
  });
  it('say why not, when there’s nothing to end or only the student’s own spells', () => {
    let f = field({ badger: 3 }, ['squirrel', 6], { rival: otto([]) });
    f = turnOf(f, mine(f)[0].id);
    expect([spellProblem(f, 'unravel'), spellProblem(f, 'clean-sweep')]).toEqual(['No spell is working against you right now.', 'No spell is at work right now.']);
    f = { ...castSpell(f, 'rally'), round: 5 };
    expect([spellProblem(f, 'unravel'), spellProblem(f, 'clean-sweep')]).toEqual(['No spell is working against you right now.', 'It would only end your own spells.']);
  });
  it('let a lasting spell be cast again, and old hits keep the math they had', () => {
    let f = field({ badger: 3 }, ['squirrel', 6], { rival: otto(['unravel']) });
    f = castSpell(turnOf(f, mine(f)[0].id), 'rally');
    f = place(f, mine(f)[0].id, 9, theirs(f)[0].y);
    f = attack(f, theirs(f)[0].id);
    const n = f.log.findIndex((h) => h.kind === 'melee');
    f = aiMove(turnOf(f, theirs(f).find((x) => x.count > 0)!.id));
    expect([f.casts.at(-1)!.spell, f.rally]).toEqual(['unravel', false]);
    expect(hitMath(f, f.log[n]).factors![1].words).toContain('4.5 + 0.5');
    expect(spellProblem(turnOf({ ...f, round: 9 }, mine(f)[0].id), 'rally')).toBeNull();
  });
  it('wait for the war to be offered on the Lore Tree, and roots don’t', () => {
    const r = foundTown(newRealm(hive, 1766070000000, newGuide()), hive, 'Clover Hollow'), all = (x: Realm) => { const out: string[] = []; for (let k = 0; k < 20; k++) { const o = researchOffers({ ...x, magic: { ...x.magic!, known: out as SpellId[] } }); if (!o.length) break; out.push(o[0].id); } return out; };
    expect(all(r)).not.toContain('unravel');
    expect(all(r)).toContain('roots');
    expect(all({ ...r, day: r.day + OPENINGS.war.day, towns: [{ ...r.towns[0], hall: 2 }] })).toEqual(expect.arrayContaining(['unravel', 'clean-sweep']));
  });
  it('every battle’s story is right, whoever casts', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const known = SPELLS.filter((s) => s.kind === 'combat').map((s) => s.id);
      let f = startFight({ seed, army: slotsFrom({ squirrel: 5, badger: 2, treant: 1 }).slots, fights: () => true, monster: { id: 1, kind: 'guard', unit: seed % 2 ? 'squirrel' : 'drone', count: 10, x: 0, y: 0 }, gate: seed % 3 ? HEDGE : undefined, rival: otto(known, 30), magic: { known, casting: 30, mana: 50 } });
      for (let k = 0; k < 600 && !f.over && f.round < 25; k++) { const id = active(f)?.side === 'army' ? known.find((x) => !spellProblem(f, x)) : undefined; f = id ? castSpell(f, id, id === 'unravel' ? 0 : theirs(f).find((x) => x.count > 0)!.id) : aiMove(f); }
      for (const x of battleStory(f)) { expect(checkSums(x.text), x.text).toEqual([]); expect(x.text).not.toMatch(/undefined|null|NaN/); }
    }
  });
});

/** A realm on `day` with a second town, that has met its neighbor. */
const Second = (r: Realm, d = TOWN_SPACING + 2): Town => { const t = r.towns[0]; return { ...t, name: 'Fernhollow', x: t.x + d, y: t.y, founded: 30, citizens: 6, built: ['hall', 'farm', 'dwelling'], jobs: { farmer: 2 }, garrison: slotsFrom({ drone: 3 }).slots, recruits: 1 }; };
const met = (o: { day?: number; trust?: number; people?: RulerChoice['people']; seed?: number; towns?: number } = {}): { r: Realm; id: RivalId; who: RulerChoice } => {
  const who = ruler(o.people), r0 = foundTown(newRealm(who, 1766070000000 + (o.seed ?? 0) * 7919), who, 'Clover Hollow'), id = r0.rivals![0].id;
  const r: Realm = { ...r0, day: o.day ?? 60, gold: Q.int(40).toJSON(), food: Q.int(60).toJSON(), wood: 30, stone: 30, towns: [{ ...r0.towns[0], citizens: 9, built: ['hall', 'farm', 'dwelling'] }, ...(o.towns === 1 ? [] : [Second(r0)])], magic: { ...r0.magic!, known: ['thornskin'], mana: 20 } };
  return { r: change(r, id, { met: 46, how: 'letter', trust: o.trust ?? 0 }), id, who };
};
const morning = (r: Realm, who: RulerChoice) => { const n = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest, event: null, food: Q.int(90).toJSON() }, who, 'none'); return { r: n.realm, news: n.news }; };

describe('a neighbor’s army: only without trust or a treaty, and always after a letter [Sean 12/23]', () => {
  it('writes a week ahead, marches three days, and comes for the nearest town that isn’t the first', () => {
    const { r: r0, id, who } = met({ day: 58 });
    let r = change(r0, id, { next: 60 }), wrote = 0, left = 0, arrives = 0, was = 0;
    for (let d = 0; d < 25 && !arrives; d++) {
      was = rival(r, id).towns.reduce((a, t) => a + guardNow(id, t, r.day), 0);
      const n = morning(r, who); r = n.r;
      const v = rival(r, id);
      if (v.warning && !wrote) { wrote = r.day; expect(v.note).toBe('warning'); expect(v.warning).toMatchObject({ day: r.day, town: 1 }); expect(v.warning.go - r.day).toBeGreaterThanOrEqual(WARNING_DAYS); expect(isHarvestDay(v.warning.go) || isHarvestDay(v.warning.go + 3)).toBe(false); }
      if (v.out && !left) { left = r.day; const m = armyOf(r, id)!; expect([atWar(v), m.raid!.town, m.raid!.day]).toEqual([true, 1, r.day + 3]); expect(m.count).toBe(Math.floor(was / 3)); expect(v.towns.reduce((a, t) => a + guardNow(id, t, r.day), 0) + m.count).toBe(was); expect(n.news.join(' ')).toContain('set out for Fernhollow'); }
      if (atGate(r)) arrives = r.day;
      for (const l of n.news) expect(checkSums(l), l).toEqual([]);
    }
    expect([wrote > 0, left - wrote >= WARNING_DAYS, arrives - left]).toEqual([true, true, 3]);
  });
  it('a gift, or enough trust, calls it off, on the way too', () => {
    const { r, id } = met({ day: 60 }), warned = change(r, id, { warning: { day: 60, go: 67, town: 1 }, next: 60 });
    const gave = warMorning({ ...sendGift(warned, id, 'stone', false).realm, day: 61 }).realm;
    expect([rival(gave, id).warning, rival(gave, id).note, atWar(rival(gave, id))]).toEqual([undefined, 'calm', false]);
    expect(warMorning({ ...change(warned, id, { trust: PEACE_NEEDS }), day: 61 }).realm.rivals![0].note).toBe('calm');
    const out = march({ ...r, day: 64 }, id, 1).realm, peace = makePeace({ ...out, day: 65 }, id, true).realm;
    expect([!!armyOf(out, id), !!armyOf(peace, id), !!rival(peace, id).out]).toEqual([true, false, false]);
    const n = (x: Realm) => rival(x, id).towns.reduce((a, t) => a + guardNow(id, t, x.day), 0);
    expect(n(peace)).toBe(n({ ...r, day: 64 })); // they all went home
  });
  it('never marches on a student with one town, a friend, or a treaty', () => {
    for (const x of [met({ towns: 1 }), met({ trust: 3 }), (() => { const m = met(); return { ...m, r: change(m.r, m.id, { peace: { from: 50, until: 78 } }) }; })(), (() => { const m = met(); return { ...m, r: change(m.r, m.id, { truce: 80 }) }; })()]) {
      const r = warMorning(change(x.r, x.id, { next: 10 })).realm;
      expect(rival(r, x.id).warning).toBeUndefined();
    }
    const { r } = met();
    expect(marchTarget(r, r.rivals![0])).toBe(1);
    expect(marchTarget({ ...r, towns: [r.towns[0]] }, r.rivals![0])).toBe(-1);
  });
  it('comes on its own: no raiders while a letter is out, and no letter while raiders are', () => {
    const { r: r0, id, who } = met({ day: 58 });
    let r = r0;
    for (let d = 0; d < 80; d++) { r = morning({ ...r, monsters: r.monsters.filter((m) => !m.raid || m.raid.day > r.day) }, who).r; expect(r.monsters.filter((m) => m.raid).length).toBeLessThanOrEqual(1); if (rival(r, id).warning) expect(raidOf(r)).toBeUndefined(); }
  });
  it('waits for its day: nothing before the war opens', () => {
    const who = hive;
    let r = foundTown(newRealm(who, 1766070000000, newGuide()), who, 'Clover Hollow');
    r = { ...r, towns: [...r.towns, Second(r)] };
    while (r.day < OPENINGS.war.day) { expect(rival(r, 'otto').next).toBeUndefined(); r = morning({ ...r, monsters: r.monsters.filter((m) => !m.raid) }, who).r; }
    expect(rival(r, 'otto').next).toBeGreaterThan(r.day);
  });
  it('is a third of the soldiers, worked out', () => {
    const { r, id } = met(), with_ = (n: number) => musters(change(r, id, { towns: rival(r, id).towns.map((t, i) => ({ ...t, guard: i ? 0 : n })) }), id);
    expect([with_(27).words, with_(28).words, with_(28).n]).toEqual(['1/3 × 27 = 9', '28 − 1 = 27, and 1/3 × 27 = 9', 9]);
    expect(march(change({ ...r, day: 64 }, id, { towns: rival(r, id).towns.map((t) => ({ ...t, guard: 1 })) }), id, 1).realm.monsters.some((m) => m.raid)).toBe(false); // fewer than LEAST_ARMY stay home
    expect(LEAST_ARMY).toBe(3);
  });
});

describe('towns that change hands [Sean 12/23: never the first, and the student can win it back]', () => {
  const at = (o: Parameters<typeof met>[0] = {}) => { const x = met({ day: 64, ...o }), r = march(x.r, x.id, 1).realm, m = armyOf(r, x.id)!; return { ...x, r: { ...r, day: m.raid!.day }, m }; };
  it('a town that falls is kept whole, and comes back as it was', () => {
    const { r, id, who, m } = at(), was = r.towns[1];
    const lost = giveUpTown({ ...r, works: [{ id: 'market', town: 1, start: 60, need: 12, done: '0/1', was: '0/1', quick: false }, { id: 'stage', town: 0, start: 60, need: 8, done: '0/1', was: '0/1', quick: false }] }, who, m), v = rival(lost.realm, id), k = v.towns.length - 1;
    expect([lost.realm.towns.map((t) => t.name), v.towns[k].name, v.towns[k].guard, v.won]).toEqual([['Clover Hollow'], 'Fernhollow', m.count, 1]);
    expect(lost.realm.works.map((w) => [w.id, w.town])).toEqual([['stage', 0]]);
    expect(countsOf(lost.realm.towns[0].garrison).drone).toBe(3); // its garrison got away
    expect(realmProblem(lost.realm)).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify(lost.realm)))).toBeNull();
    const back = takeTown({ ...lost.realm, day: 90 }, who, id, k), t = back.realm.towns[1];
    expect([t.name, t.built, t.recruits, t.citizens, rival(back.realm, id).won]).toEqual(['Fernhollow', was.built, was.recruits, citizensOf(v.towns[k], 90), 0]);
    expect(back.lines[0]).toContain('is yours again');
    expect(realmProblem(back.realm)).toBeNull();
    for (const l of [...lost.lines, ...back.lines]) expect(checkSums(l), l).toEqual([]);
  });
  it('never the first town', () => { const { r, id, who } = at(); expect(() => loseTown(r, who, id, 0, { drone: 3 })).toThrow(); });
  it('with towns after the fallen one, everything still points at the right town', () => {
    const { r: r0, id, who, m } = at(), third: Town = { ...Second(r0, 20), name: 'Dewdrop' };
    const r: Realm = { ...r0, towns: [...r0.towns, third], works: [{ id: 'market', town: 2, start: 60, need: 12, done: '0/1', was: '0/1', quick: false }], seedlings: [{ x: 1, y: 1, moves: 8, from: 2 }], magic: { ...r0.magic!, charging: { spell: 'busy-hands', town: 2, need: 12, done: 0, was: 0, quick: false } }, hero: { x: r0.towns[1].x, y: r0.towns[1].y } };
    const x = loseTown(r, who, id, 1, { [firstUnit(RIVALS[id].people)]: 4 }).realm;
    expect([x.works[0].town, x.seedlings![0].from, x.magic!.charging!.town, x.towns.map((t) => t.name)]).toEqual([1, 1, 1, ['Clover Hollow', 'Dewdrop']]);
    expect(x.towns.some((t) => t.x === x.hero!.x && t.y === x.hero!.y)).toBe(true); // the ruler got away too
    expect(realmProblem(x)).toBeNull();
    void m;
  });
  it('defenders who hold keep the town and get the supplies; it’s quiet for four weeks after', () => {
    const { r: r0, id, who, m } = at(), r = { ...r0, towns: r0.towns.map((t, i) => (i === 1 ? { ...t, garrison: slotsFrom({ drone: 14, beetle: 4 }).slots } : t)) };
    const f = autoFight(raidFight(r, who, m, true)), o = afterMarch(r, who, f, m);
    expect(f.rival?.name).toBe('King Otto');
    expect([f.over, o.end, o.realm.towns.length, armyOf(o.realm, id)]).toEqual(['won', 'held', 2, undefined]);
    expect(goldOf(o.realm).sub(goldOf(r)).eq(Q.dec('0.75').mul(Q.int(m.count)))).toBe(true);
    expect(rival(o.realm, id).next).toBe(r.day + 28);
    for (const l of o.lines) expect(checkSums(l), l).toEqual([]);
  });
  it('a neighbor’s town keeps its people: a Hive ruler trains Squirrel Shooters there [Sean 12/23]', () => {
    const { r, id, who } = met({ day: 60 }), n = rival(r, id).towns.length, x = takeTown(r, who, id, 1), t = x.realm.towns.at(-1)!;
    expect([t.people, peopleOf(t, who), recruitUnit(who, t), trainees(t, peopleOf(t, who))]).toEqual(['bramble', 'bramble', 'squirrel', ['squirrel']]);
    expect(x.realm.towns.slice(0, 2).every((y) => y.people === 'hive')).toBe(true);
    expect([rival(x.realm, id).towns.length, rival(x.realm, id).trust, rival(x.realm, id).lost]).toEqual([n - 1, 0, 1]);
    expect(realmProblem(x.realm)).toBeNull();
    const ready = { ...x.realm, towns: x.realm.towns.map((y, i) => (i === 2 ? { ...y, recruits: 2 } : y)) };
    expect([trainProblem(ready, who, 2, 1), trainProblem(ready, who, 2, 1, 'drone')]).toEqual([null, expect.stringContaining('needs a Drone Nest')]);
    let later = ready; for (let d = 0; d < 9; d++) later = morning(later, who).r;
    expect(foodOf(later).gt(Q.int(0))).toBe(true);
    for (const l of x.lines) expect(checkSums(l), l).toEqual([]);
  });
  it('a new town has a hall big enough for everyone who stays, and farmers enough to feed them', () => {
    for (const people of ['hive', 'bramble'] as const) for (const day of [60, 120, 200]) {
      const { r, id, who } = met({ day, people }), x = takeTown(r, who, id, 0).realm, t = x.towns.at(-1)!;
      expect(t.citizens).toBeLessThanOrEqual([0, 10, 14, 19, Infinity][t.hall!]);
      expect(1 + 2 * (t.jobs.farmer ?? 0) + 0.5 * (t.citizens - (t.jobs.farmer ?? 0))).toBeGreaterThanOrEqual(t.citizens);
    }
  });
  it('the last one ends the war, and the neighbor says goodbye', () => {
    const { r: r0, id, who } = met();
    let r = declareWar(r0, id).realm;
    while (rival(r, id).towns.length) r = takeTown(r, who, id, 0).realm;
    expect([atWar(rival(r, id)), rival(r, id).note]).toEqual([false, 'gone']);
    expect(realmProblem(r)).toBeNull();
    for (let d = 0; d < 20; d++) r = morning(r, who).r;
    expect(rival(r, id).warning).toBeUndefined();
  });
});

describe('sieges', () => {
  it('tell the student what they’ll meet: the guard, the towers in the strength, and who’s home', () => {
    const { r, id } = met({ day: 60 }), v = rival(r, id), s0 = siegeOf(r, id, 0), s1 = siegeOf(r, id, 1);
    expect([s0.ruler, s1.ruler, s0.gate.side, s0.gate.thorns]).toEqual([true, false, 'foe', HEDGE_THORNS]);
    expect(s0.soldiers).toBe(guardNow(id, v.towns[0], 60));
    expect(s0.sum.total.eq(Q.dec('1.5').mul(Q.int(s0.soldiers)).add(s0.wall > 1 ? Q.int(5) : Q.int(0)))).toBe(true);
    const out = march({ ...r, day: 64 }, id, 1).realm;
    expect(siegeOf(out, id, 0).ruler).toBe(false); // out with the army
  });
  it('won, the town is the student’s; lost, the guard keeps its losses and the army goes home', () => {
    const { r: r0, id, who } = met({ day: 60 }), strong: Realm = { ...r0, army: slotsFrom({ drone: 20, beetle: 6 }).slots }, weak: Realm = { ...r0, army: slotsFrom({ drone: 4 }).slots };
    const s = siegeOf(strong, id, 1), won = afterSiege(strong, who, autoFight(siegeFight(strong, who, s)), s, { x: s.town.x - 1, y: s.town.y });
    expect([won.won, won.realm.towns.length, won.realm.hero]).toEqual([true, 3, { x: s.town.x, y: s.town.y }]);
    const w = siegeOf(weak, id, 0), f = autoFight(siegeFight(weak, who, w)), lost = afterSiege(weak, who, f, w, { x: w.town.x - 1, y: w.town.y });
    expect([lost.won, lost.realm.towns.length]).toEqual([false, 2]);
    expect(rival(lost.realm, id).towns[0].guard).toBe(theirs(f).reduce((a, x) => a + x.count, 0));
    for (const l of [...won.lines, ...lost.lines]) expect(checkSums(l), l).toEqual([]);
  });
});

describe('a broken promise [Sean 12/23: "almost ensure that the rival will never trust them again without substantial gifts"]', () => {
  it('attacking under a treaty drops trust to 0 and leaves 12 to mend, which gifts work off before trust grows', () => {
    const { r: r0, id } = met({ day: 60, trust: 7 }), r1 = signTreaty(r0, id, true).realm;
    expect(promise(r1, id)).toEqual({ what: 'treaty', until: 88 });
    const x = declareWar(r1, id), v = rival(x.realm, id);
    expect([v.trust, v.grudge, v.broken, atPeace(x.realm, v), atWar(v)]).toEqual([0, GRUDGE, 1, false, true]);
    let r = makePeace(x.realm, id, true).realm, gifts = 0;
    while (rival(r, id).trust < 1) { r = { ...r, day: r.day + 7, gold: Q.int(40).toJSON(), stone: 30, wood: 30, food: Q.int(60).toJSON() }; expect(giftProblem(r, id, 'stone')).toBeNull(); const g = sendGift(r, id, 'stone', true); if (g.mend) expect(checkSums(g.mend), g.mend).toEqual([]); r = g.realm; gifts++; }
    expect(gifts).toBeGreaterThanOrEqual(4); // a month of weekly gifts, at the least
    expect(rival(r, id).grudge).toBeUndefined();
    expect(realmProblem(r)).toBeNull();
    for (const l of x.lines) expect(checkSums(l), l).toEqual([]);
  });
  it('without a promise to break, only the trust goes', () => {
    const { r, id } = met({ trust: 2 }), v = rival(declareWar(r, id).realm, id);
    expect([v.trust, v.grudge, v.broken]).toEqual([0, undefined, undefined]);
  });
  it('a truce is a promise too', () => { const { r, id } = met(), t = change(r, id, { truce: 80 }); expect(promise(t, id)!.what).toBe('truce'); expect(rival(declareWar(t, id).realm, id).grudge).toBe(GRUDGE); });
});

describe('making peace [Sean 12/23: "Either side offers peace, with math to settle the terms"]', () => {
  it('whoever asks pays, a little less or more by the math, and a miss still makes peace', () => {
    const { r: r0, id } = met(), r = declareWar(r0, id).realm;
    expect([treatyProblem(r, id), peaceProblem(r, id), peaceProblem(r0, id)]).toEqual(['You’re at war. Make peace first.', null, 'You’re not at war.']);
    const paid = (x: Realm, right: boolean) => goldOf(makePeace(x, id, right).realm).sub(goldOf(x)).toDecimal();
    expect([paid(r, true), paid(r, false)]).toEqual([`-${PEACE_PRICE.fair}`, `-${PEACE_PRICE.off}`]);
    const asked = change(r, id, { offer: r.day + 3 });
    expect([theyAsk(asked, id), paid(asked, true), paid(asked, false)]).toEqual([true, PEACE_PRICE.off, PEACE_PRICE.fair]);
    const t = makePeace(r, id, false).realm, v = rival(t, id);
    expect([atWar(v), inTruce(t, v), v.truce]).toEqual([false, true, r.day + TRUCE_DAYS]);
    expect(goldOf(makePeace({ ...r, gold: Q.dec('0.5').toJSON() }, id, false).realm).eq(Q.int(0))).toBe(true); // an empty treasury never stops it
  });
  it('they ask once a war goes badly for them', () => {
    const { r: r0, id, who } = met();
    let r = takeTown(declareWar(r0, id).realm, who, id, 1).realm, asked = 0;
    for (let d = 0; d < 30 && !asked; d++) { r = morning(r, who).r; if (theyAsk(r, id)) asked = r.day; }
    expect(asked).toBeGreaterThanOrEqual(r0.day + 7);
    expect(rival(r, id).note).toBe('offer');
  });
  it('brings math that’s open, with numbers that make sense', () => {
    const { r, id } = met();
    for (let day = 60; day < 100; day++) for (const packs of [DEFAULT_PACKS, [...DEFAULT_PACKS, 'shares', 'fracmul', 'fracarea']]) {
      const q = rivalProblem({ ...r, day }, id, 'peace', packs), w = q.words(q.problem)!;
      expect(w.ask).not.toMatch(/[{}]|undefined/);
      expect(w.ask!.endsWith('?')).toBe(true);
    }
  });
});

describe('what they know, and what they say', () => {
  it('they learn more spells as the months go by, and never hold more than the most Casting', () => {
    const { r, id } = met();
    expect(spellsOf({ ...r, day: 60 }, id).length).toBeLessThan(spellsOf({ ...r, day: 120 }, id).length);
    for (const d of Object.values(RIVALS)) for (const x of d.ways.learns) expect(spell(x.spell)!.kind).toBe('combat');
    const many = change(r, id, { towns: Array.from({ length: 5 }, () => rival(r, id).towns[0]) });
    expect([castingWords(r, id), castingWords(many, id)]).toEqual(['2 towns × 6 = 12', `5 towns × 6 = 30, and ${CASTING_MOST} is the most`]);
  });
  it('nobody is hurt for good, and no sum is false', () => {
    for (const d of Object.values(RIVALS)) for (const s of Object.values(d.says)) expect(s).not.toMatch(/\bdie|dead|kill|blood|perfect|excellent|amazing/i);
  });
});

describe('Rusty’s number is still a fair guide [Sean 12/22: 3 in 4]', () => {
  it('in the open, with nobody casting, a stronger army wins at least 3 times in 4 against a neighbor’s troops', () => {
    for (const id of ['otto', 'bea'] as const) for (const [name, mix] of Object.entries(ARMIES[id].mine)) { const rows = warFights(mix, ARMIES[id].foe, { seeds: 1 }); expect(wonShare(rows, 1.001, 1.67), `${name} against ${id}`).toBeGreaterThanOrEqual(0.75); }
  });
  it('a stronger army takes a walled town 3 times in 4, too', () => {
    for (const id of ['otto', 'bea'] as const) for (const [w, gate] of Object.entries(wallsOf(RIVALS[id].people, 'foe'))) if (gate) { const [name, mix] = Object.entries(ARMIES[id].mine)[0], rows = warFights(mix, ARMIES[id].foe, { gate, seeds: 1 }); expect(wonShare(rows, 1.001, 1.67), `${name}, ${w}`).toBeGreaterThanOrEqual(0.75); }
  });
});
