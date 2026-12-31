import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice, TalentId } from '../src/game/data';
import { UNITS, armyStrength, countsOf, growWanderers, monsterStrength, moveWanderers, slotsFrom, type Army, type UnitId } from '../src/game/army';
import { afterFight, firstHit, gearCall, kitBrings, rulerBrings, rulerSkill, skillWords } from '../src/game/battle';
import { alive, autoFight, castSpell, changeWords, eachOf, startFight, timesOf, timesSum, type Fight } from '../src/game/fight';
import { hitMath, hitStory } from '../src/game/hitmath';
import {
  GEAR, RANKS, armySign, compareAlone, compareAt, countGuess, forHits, forRealm, found, gear, gearMoves, hasGear, kitOf, kitProblem, lookAgain, newKit, owned, placesFor, putOn, roundOf, seenFind, startsTomorrow,
  takeOff, working, type GearId, type Kit, type Place,
} from '../src/game/gear';
import { BANDS, FIRST_FIND, guarded, keepersDue, layKeepers, withKeepers } from '../src/game/keepers';
import { battleCasting, fightMagic, fightingArmy, rulerArmy } from '../src/game/magic';
import { distance, idx, packBits, reachable, seen } from '../src/game/island';
import { due, newGuide } from '../src/game/guide';
import { nextDay, settleEvent } from '../src/game/events';
import { detail } from '../src/game/ledger';
import { rustyReport } from '../src/game/reports';
import { raidFight } from '../src/game/raids';
import {
  endDay, foodDay, foundTown, goodsDay, islandOf, monsterMoves, moveWalker, newRealm, powerDay, realmMakes, realmProblem, rulerMoves, sight, sites, stepCosts, trekTo, upgradeRealm, walkerMoves, type Realm,
} from '../src/game/realm';
import { play, tilt } from '../tools/game/gear';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (...talents: TalentId[]): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: talents.length ? talents : ['keen-eye', 'sage', 'green-thumb'] });
const founded = (seed = 1028, who = ruler()): Realm => foundTown(newRealm(who, seed), who, 'Clover Hollow');
const kit = (on: Partial<Record<Place, GearId>>, bag: GearId[] = [], day = 1): Kit => ({ on, since: Object.fromEntries(Object.keys(on).map((p) => [p, day])), bag });
const dressed = (on: Partial<Record<Place, GearId>>, army: Army = { drone: 8 }, more: Partial<Realm> = {}): Realm => ({ ...founded(), day: 20, army: slotsFrom(army as Record<string, number>).slots, gear: kit(on), ...more });
const total = (a: Army, on: Partial<Record<Place, GearId>>, drill = 0) => roundOf(a, kit(on), drill).total.toDecimal();

describe('the 36 artifacts [Sean 12/25: two hand items, hat, necklace, ring, boots]', () => {
  it('has twelve things for the hands and six of everything else, each with one plain sentence', () => {
    const by = (f: string) => GEAR.filter((g) => g.fits === f).length;
    expect([GEAR.length, by('hand'), by('hat'), by('neck'), by('ring'), by('boots')]).toEqual([36, 12, 6, 6, 6, 6]);
    for (const f of ['hat', 'neck', 'ring', 'boots']) expect(GEAR.filter((g) => g.fits === f).map((g) => g.rank).sort()).toEqual([1, 1, 2, 2, 3, 4]);
    for (const g of GEAR) {
      expect(g.text.split(/\s+/).length, g.name).toBeLessThanOrEqual(14);
      expect(g.text, g.name).toMatch(/^[A-Z].*\.$/);
      expect(g.text, 'no percents: they’re 7th grade').not.toMatch(/%|percent/);
      expect(forHits(g) || forRealm(g) || !!(g.defense || g.thorns || g.lucky || g.steady || g.casting || g.mend), `${g.name} does something`).toBe(true);
    }
    expect(new Set(GEAR.map((g) => g.name)).size).toBe(36);
    expect(new Set(GEAR.map((g) => g.icon)).size).toBe(36);
    expect(Object.keys(RANKS)).toHaveLength(4);
  });
  it('says the number it really uses', () => {
    for (const g of GEAR) for (const n of [g.each, g.gold, g.food, g.thorns, g.strikes && UNITS[g.strikes].strength, g.wood, g.mana, g.lore, g.casting, g.moves, g.sight, g.mend, g.attack && Q.int(1).add(Q.of(g.attack, 10)).toDecimal(1), g.defense && Q.int(1).sub(Q.of(g.defense, 10)).toDecimal(1)]) {
      if (n) expect(g.text, g.name).toContain(String(n));
    }
  });
});

describe('wearing it', () => {
  it('goes from the bag to its place, and trades with what was there', () => {
    let r = found(found(founded(), 'vine-ring'), 'copper-band');
    expect([hasGear(founded()), hasGear(r), owned(r)]).toEqual([false, true, ['vine-ring', 'copper-band']]);
    expect(found(r, 'vine-ring')).toBe(r); // there's one of each
    r = putOn(r, 'vine-ring');
    expect([kitOf(r).on, kitOf(r).bag, kitOf(r).fresh]).toEqual([{ ring: 'vine-ring' }, ['copper-band'], ['copper-band']]);
    r = putOn(r, 'copper-band');
    expect([kitOf(r).on, kitOf(r).bag, kitOf(r).fresh]).toEqual([{ ring: 'copper-band' }, ['vine-ring'], undefined]);
    r = takeOff(r, 'ring');
    expect([kitOf(r).on, kitOf(r).since, kitOf(r).bag]).toEqual([{}, {}, ['vine-ring', 'copper-band']]);
    expect(() => putOn(r, 'oak-crown')).toThrow();
    expect(() => putOn(r, 'vine-ring', 'hat')).toThrow();
  });
  it('fits anything for the hands in either one, an empty hand first', () => {
    const r = ['hickory-club', 'briar-sword', 'barkwood-buckler'].reduce((x, id) => found(x, id as GearId), founded());
    const two = putOn(putOn(r, 'hickory-club'), 'briar-sword');
    expect(kitOf(two).on).toEqual({ right: 'hickory-club', left: 'briar-sword' });
    expect(kitOf(putOn(two, 'barkwood-buckler', 'left')).on).toEqual({ right: 'hickory-club', left: 'barkwood-buckler' });
    expect(placesFor(newKit(), 'acorn-cap')).toEqual(['hat']);
  });
  it('is checked in a save code', () => {
    const ok = kit({ right: 'hickory-club', ring: 'vine-ring' }, ['acorn-cap']);
    expect(kitProblem(ok)).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...founded(), gear: { ...ok, fresh: ['acorn-cap'], guesses: [3, 2], saw: 'drone8,spirit-bear2' } })))).toBeNull();
    for (const bad of [{ ...ok, on: { hat: 'vine-ring' } }, { ...ok, bag: ['hickory-club'] }, { ...ok, bag: ['excalibur'] }, { ...ok, guesses: [1, 2] }, { ...ok, fresh: ['oak-crown'] }, { ...ok, saw: '<b>' }, { ...ok, since: { ring: -1 } }, null, 7]) expect(kitProblem(bad), JSON.stringify(bad)).toBe('gear');
    expect(realmProblem({ ...founded(), gear: { ...ok, on: { hat: 'vine-ring' } } as never })).toBe('gear');
  });
});

describe('the choice is the math [Sean 12/25: "Guess, then see it worked out"]', () => {
  it('a club adds the same to any army, a banner adds for each soldier, and a sword a tenth of every hit', () => {
    expect([total({ drone: 4 }, {}), total({ drone: 4 }, { right: 'hickory-club' }), total({ drone: 4 }, { right: 'dandelion-banner' }), total({ drone: 4 }, { right: 'briar-sword' })]).toEqual(['6', '7', '6.8', '6.6']); // four soldiers: the club
    expect([total({ drone: 8 }, { right: 'hickory-club' }), total({ drone: 8 }, { right: 'dandelion-banner' }), total({ drone: 8 }, { right: 'briar-sword' })]).toEqual(['13', '13.6', '13.2']); // eight: the banner
    expect([total({ drone: 4, beetle: 4 }, { right: 'hickory-club' }), total({ drone: 4, beetle: 4 }, { right: 'dandelion-banner' }), total({ drone: 4, beetle: 4 }, { right: 'briar-sword' })]).toEqual(['25', '25.6', '26.4']); // strong ones: the sword
  });
  it('a blade from the sky brings more than a × 1.1 sword until the army is past 50.0 [Sean 12/28: "Starsteel blade should be something better than the briar sword for most use cases"]', () => {
    const more = (a: Army, id: GearId) => roundOf(a, kit({ right: id })).total.sub(roundOf(a, newKit()).total);
    for (const a of [{ drone: 3 }, { drone: 8 }, { drone: 10, beetle: 4 }, { drone: 12, beetle: 6 }]) expect(more(a, 'starsteel-blade').gt(more(a, 'briar-sword')), JSON.stringify(a)).toBe(true);
    expect(more({ drone: 16, beetle: 12 }, 'briar-sword').gt(more({ drone: 16, beetle: 12 }, 'starsteel-blade'))).toBe(true); // 78.0: now the sword
    expect(more({ drone: 14, beetle: 6 }, 'oakheart-hammer').gt(more({ drone: 14, beetle: 6 }, 'thornwood-spear'))).toBe(true); // and the hammer, the same way, over the × 1.2 spear
  });
  it('is worked out a step at a time, and every step is true', () => {
    const x = roundOf({ drone: 8, beetle: 2, starsteel: 1 }, kit({ right: 'thornwood-spear', left: 'hickory-club', ring: 'vine-ring' }), 1);
    expect(x.steps).toEqual(['🐝 1.5 + 0.1 = 1.6', '🐝 8 × 1.6 = 12.8', '🪲 4.5 + 0.1 = 4.6', '🪲 2 × 4.6 = 9.2', '12.8 + 9.2 = 22.0', '1 + 🥁 0.1 + 🔱 0.2 = 1.3', '22.0 × 1.3 = 28.6', '28.6 + 🏏 1.0 = 29.6']);
    expect(x.total.toDecimal()).toBe('29.6');
    for (const s of x.steps) expect(checkSums(s)).toEqual([]);
    expect(roundOf({ drone: 8 }, kit({ right: 'briar-sword' })).steps.at(-1)).toBe('12.0 × 1.1 🗡️ = 13.2'); // one thing makes it bigger, so it says which
    expect(checkSums('12.0 × 1.1 🗡️ = 13.2')).toEqual([]);
    expect(roundOf({ drone: 8 }, newKit()).total.eq(armyStrength({ drone: 8 }))).toBe(true); // with nothing on, it's the army's strength
  });
  it('is what the army’s hits really come to in a battle, with no luck', () => {
    for (const on of [{ right: 'briar-sword', ring: 'vine-ring' }, { right: 'dandelion-banner', hat: 'oak-crown', neck: 'dragons-tear' }, { right: 'thornwood-spear', left: 'briar-sword' }] as Partial<Record<Place, GearId>>[]) {
      const f = startFight({ seed: 5, army: slotsFrom({ drone: 6, beetle: 2 }).slots, fights: () => true, monster: { id: 1, kind: 'lair', unit: 'golem', count: 8, x: 0, y: 0 }, ...kitBrings(kit(on), ruler()) });
      const hits = alive(f).filter((x) => x.side === 'army').reduce((q, x) => q.add(eachOf(f, x).mul(Q.int(x.count)).mul(timesOf({ luck: null, skill: f.skill?.attack ?? 0 }))), Q.int(0));
      expect(hits.toDecimal()).toBe(roundOf({ drone: 6, beetle: 2 }, kit(on)).total.toDecimal());
    }
  });
  it('compares only two things that both make the army hit harder, in the same place, with an army to do it', () => {
    const r: Realm = { ...founded(), gear: kit({ right: 'hickory-club', left: 'briar-sword', ring: 'copper-band' }, ['dandelion-banner', 'vine-ring', 'barkwood-buckler']) }, army: Army = { drone: 8 };
    const c = compareAt(r, army, 'dandelion-banner', 'right')!;
    expect([c.now.total.toDecimal(), c.new.total.toDecimal(), c.answer]).toEqual(['14.2', '14.96', 'new']); // the sword stays in the other hand
    expect(compareAt(r, army, 'dandelion-banner', 'left')!.answer).toBe('new');
    expect(compareAt(r, { drone: 5 }, 'dandelion-banner', 'right')).toMatchObject({ answer: 'new' }); // 5 × 0.2 = 1.0, and the sword makes the banner's part bigger too
    expect(compareAt({ ...r, gear: kit({ right: 'hickory-club', left: 'barkwood-buckler' }, ['dandelion-banner']) }, { drone: 5 }, 'dandelion-banner', 'right')!.answer).toBe('same');
    for (const [id, at, a] of [['vine-ring', 'ring', army], ['barkwood-buckler', 'left', army], ['dandelion-banner', 'right', {}]] as const) expect(compareAt(r, a, id, at), id).toBeNull();
    expect(compareAlone(army, 'hickory-club', 'dandelion-banner')!.answer).toBe('new');
    expect(compareAlone({ drone: 3 }, 'hickory-club', 'dandelion-banner')!.answer).toBe('now');
    expect(compareAlone(army, 'hickory-club', 'copper-band')).toBeNull();
  });
  it('asks to look again only when the army has really changed, and never says the answer', () => {
    const army = (a: Army) => a, r0: Realm = { ...founded(), gear: kit({ right: 'hickory-club', left: 'briar-sword' }, ['dandelion-banner']) };
    expect(lookAgain(r0, army({ drone: 8 }))).toBeNull(); // nothing compared yet
    const r = countGuess(r0, true, { drone: 4 });
    expect([kitOf(r).guesses, kitOf(r).saw]).toEqual([[1, 1], 'drone4']);
    expect(countGuess(r, false, { drone: 4 }).gear!.guesses).toEqual([2, 1]);
    for (const a of [{ drone: 4 }, { drone: 5 }, { drone: 3 }]) expect(lookAgain(r, a), JSON.stringify(a)).toBeNull();
    for (const a of [{ drone: 6 }, { drone: 2 }, { drone: 4, beetle: 1 }]) expect(lookAgain(r, a), JSON.stringify(a)).toMatchObject({ id: 'dandelion-banner' });
    expect(lookAgain({ ...r, gear: { ...r.gear!, bag: ['copper-band'] } }, { drone: 9 })).toBeNull();
    expect(armySign({ drone: 4, 'spirit-bear': 1, hickory: 1 })).toBe('drone4,spirit-bear1');
  });
});

describe('in battle', () => {
  const field = (on: Partial<Record<Place, GearId>>, who = ruler(), more = {}): Fight => startFight({ seed: 11, army: slotsFrom({ drone: 6 }).slots, fights: () => true, monster: { id: 1, kind: 'lair', unit: 'wolf', count: 6, x: 0, y: 0 }, ...kitBrings(kit(on), who), ...more });
  it('a club and a blade strike at the start of each round, and count in the strength, worked out', () => {
    const r = dressed({ right: 'hickory-club', left: 'starsteel-blade' });
    expect(armyStrength(fightingArmy(r)).toDecimal(1)).toBe('18.0'); // 8 × 1.5 + 1.0 + 5.0
    expect([rulerArmy(r).hickory, countsOf(r.army).hickory]).toEqual([1, undefined]);
    const f = field({ right: 'hickory-club', left: 'starsteel-blade' });
    expect(f.log[0]).toMatchObject({ kind: 'ruler', total: '6.0' });
    expect(hitStory(f, f.log[0])).toContain('Starsteel Blade and Hickory Club: 5.0 + 1.0 = 6.0');
    expect(checkSums(hitStory(f, f.log[0]))).toEqual([]);
    expect(hitMath(field({ right: 'oakheart-hammer' }), field({ right: 'oakheart-hammer' }).log[0])).toMatchObject({ single: 'Oakheart Hammer', icon: '🔨' });
  });
  it('adds a banner to each soldier’s strength, and says so on the hit; Rally adds to that', () => {
    const f = field({ right: 'dandelion-banner', ring: 'vine-ring' }), me = f.fighters[0];
    expect(eachOf(f, me).toDecimal(1)).toBe('1.8');
    expect(eachOf(f, f.fighters.find((x) => x.side === 'foe')!).toDecimal(1)).toBe('1.2');
    const done = autoFight(f), hit = done.log.find((h) => h.by === me.id)!;
    expect(hitMath(done, hit).factors![1].words).toBe('strength each (1.5 + 0.3 🎒)');
    const g = castSpell(field({ right: 'dandelion-banner' }, ruler(), { magic: { known: ['rally'], casting: 12, mana: 20 } }), 'rally'), text = autoFight(g).log.find((h) => h.by === me.id)!;
    expect(hitMath(g, text).factors![1].words).toBe('strength each (1.5 + 0.2 🎒 + 0.5 🦁)');
  });
  it('adds swords and shields to the ruler’s skill, with Drillmaster, worked out from each thing', () => {
    const r = dressed({ right: 'thornwood-spear', left: 'sunflower-shield' }), who = ruler('drillmaster', 'sage', 'keen-eye');
    expect(rulerSkill(who, r)).toEqual({ attack: 3, defense: 3 });
    expect(rulerSkill(who)).toEqual({ attack: 1, defense: 1 });
    expect(skillWords(who, r)).toBe('Your army’s hits are × 1.3: 1 + 🥁 0.1 + 🔱 0.2 = 1.3. Hits on your army are × 0.7: 1 − 🥁 0.1 − 🌻 0.2 = 0.7.');
    expect(skillWords(who, dressed({ boots: 'goat-boots' }))).toMatch(/^Drillmaster: /);
    expect(firstHit(who, r)).toEqual({ times: '× 1.8', sum: '1 + 0.5 for the plan + 0.3 for your ruler’s skill = 1.8' });
    for (const s of [skillWords(who, r)!, firstHit(who, r).sum]) expect(checkSums(s)).toEqual([]);
  });
  it('never blocks a hit to nothing, or below it', () => {
    const h = { luck: 'bad' as const, skill: -4, cover: 2 };
    expect(timesOf(h).toDecimal(1)).toBe('0.1');
    expect(changeWords(h)).toBe('💨 Unlucky, and nearly all blocked: only a tenth gets through');
    expect(timesOf({ luck: 'bad', skill: -4 }).toDecimal(1)).toBe('0.1');
    expect(timesSum({ luck: 'bad', skill: -4 })).toBe('1 − 0.5 − 0.4 = 0.1');
    const most = GEAR.filter((g) => g.fits === 'hand').map((g) => g.defense ?? 0).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) + Math.max(...GEAR.filter((g) => g.fits !== 'hand').map((g) => g.defense ?? 0)) + 1;
    expect(most).toBeLessThanOrEqual(4); // both shields and Drillmaster
  });
  it('gives the army luck without touching the monsters’', () => {
    const count = (on: Partial<Record<Place, GearId>>) => { const n = { ours: { good: 0, bad: 0, all: 0 }, theirs: { good: 0, bad: 0, all: 0 } };
      for (let s = 1; s < 260; s++) for (const h of autoFight(startFight({ seed: s * 97, army: slotsFrom({ drone: 7 }).slots, fights: () => true, monster: { id: 1, kind: 'lair', unit: 'wolf', count: 8, x: 0, y: 0 }, ...kitBrings(kit(on), ruler()) })).log) if (h.by !== null) { const x = h.by <= 1 ? n.ours : n.theirs; x.all++; if (h.luck === 'good') x.good++; if (h.luck === 'bad') x.bad++; }
      return { good: n.ours.good / n.ours.all, bad: n.ours.bad / n.ours.all, theirs: n.theirs.good / n.theirs.all }; };
    const plain = count({}), clover = count({ neck: 'clover-charm' }), lady = count({ ring: 'ladybug-ring' });
    expect(plain.good).toBeGreaterThan(0.05); expect(plain.good).toBeLessThan(0.12);
    expect(clover.good / plain.good).toBeGreaterThan(1.6); expect(clover.theirs).toBeLessThan(0.12);
    expect(lady.bad).toBe(0); expect(plain.bad).toBeGreaterThan(0.05);
  });
  it('gives thorns of its own, which Thornskin and a hedge add to and Unravel leaves alone', () => {
    const f = field({ left: 'burr-shield' }, ruler(), { magic: { known: ['thornskin'], casting: 6, mana: 9 } });
    expect(f.thorns).toBe('0.5');
    expect(castSpell(f, 'thornskin').thorns).toBe('1.5');
    const words = autoFight(f).log.filter((h) => h.kind === 'thorns');
    expect(words.length && words[0].total).toBe('0.5');
  });
  it('gets one knocked-out soldier back up after a win, and says so', () => {
    let seen = 0;
    for (let s = 1; s < 40 && !seen; s++) {
      const r = dressed({ neck: 'honey-locket' }, { drone: 8 }), m = { id: 900, kind: 'wanderer' as const, unit: 'wolf' as UnitId, count: 8, x: r.towns[0].x + 1, y: r.towns[0].y };
      const at = { ...r, monsters: [m], hero: { x: r.towns[0].x, y: r.towns[0].y } }, f = autoFight(startFight({ seed: s * 31, army: at.army, fights: () => true, monster: m, ...rulerBrings(at, ruler()) }));
      const out = 8 - f.fighters.filter((x) => x.side === 'army').reduce((n, x) => n + x.count, 0);
      if (f.over !== 'won' || !out || out === 8) continue;
      seen++;
      const x = afterFight(at, ruler(), f, m, at.hero!);
      expect(countsOf(x.realm.army).drone).toBe(8 - out + 1);
      expect(x.lines.join(' ')).toContain(`🍯 Honey Locket: 1 Drone Fighter got back up: ${8 - out} + 1 = ${8 - out + 1}.`);
      for (const l of x.lines) expect(checkSums(l), l).toEqual([]);
    }
    expect(seen).toBe(1);
  });
  it('adds a wand’s Casting to the realm’s share', () => {
    const r = dressed({ right: 'sprout-wand', left: 'moonpetal-staff' }), who = ruler(), mine = { ...r, magic: { ...r.magic!, known: ['thornskin' as const], mana: 30 } };
    expect([powerDay(r, who).cast, battleCasting(r, who), fightMagic(mine, who)!.casting]).toEqual([6, 23, 23]);
  });
  it('stays home with the ruler: a raid somewhere else has none of it', () => {
    const r = dressed({ right: 'hickory-club', left: 'dandelion-banner' }), t = r.towns[0], m = { id: 77, kind: 'raider' as const, unit: 'goblin' as UnitId, count: 4, x: t.x + 1, y: t.y, raid: { town: 0, day: 20 } };
    const at = (hero: Realm['hero']) => raidFight({ ...r, hero, monsters: [m], towns: [{ ...t, garrison: slotsFrom({ drone: 3 }).slots }] }, ruler(), m);
    expect([at({ x: t.x, y: t.y }).gear?.each, at({ x: t.x, y: t.y }).ruler?.label]).toEqual(['0.2', 'Hickory Club']);
    expect([at({ x: t.x + 4, y: t.y }).gear, at({ x: t.x + 4, y: t.y }).ruler]).toEqual([undefined, null]);
  });
  it('shows on the call what the strength doesn’t count, worked out', () => {
    const r = dressed({ right: 'dandelion-banner', left: 'sunflower-shield', neck: 'clover-charm' }), lines = gearCall(r, ruler(), Q.dec('15'));
    expect(lines).toEqual(['🎒 Your gear isn’t in your strength. A round of hits with it: 🐝 1.5 + 0.2 = 1.7 · 🐝 8 × 1.7 = 13.6.', '🛡️ A round of theirs: 15.0 × 0.8 = 12.0.', '🍀 Clover Charm: Lucky hits come twice as often: 2 in 12, not 1 in 12.']);
    for (const l of lines.slice(0, 2)) expect(checkSums(l)).toEqual([]);
    expect(gearCall(dressed({}), ruler(), Q.dec('15'))).toEqual([]);
    expect(gearCall(dressed({}), ruler('drillmaster', 'sage', 'keen-eye'), Q.dec('15'))[0]).toMatch(/^🥁 Drillmaster: /);
  });
});

describe('for the realm, from the morning after [Sean 12/21: no switching trick]', () => {
  it('brings in gold, wood and food, and the bar and the night agree', () => {
    const plain = dressed({}), r = dressed({ ring: 'honeycomb-ring', hat: 'acorn-cap' }), hat = dressed({ hat: 'straw-hat' });
    expect(goodsDay(r).gold.sub(goodsDay(plain).gold).toDecimal()).toBe('0.5');
    expect(goodsDay(r).wood - goodsDay(plain).wood).toBe(1);
    expect(foodDay(hat).makes.sub(foodDay(plain).makes).toDecimal()).toBe('2');
    expect(realmMakes(hat).parts.at(-1)).toMatchObject({ what: 'Harvest Straw Hat' });
    for (const x of [r, hat]) { const n = endDay(x, ruler()); for (const l of n.news) expect(checkSums(l), l).toEqual([]); }
    expect(detail(r, ruler(), 'gold').up!.sum.parts.map((p) => p.what)).toContain('Honeycomb Ring');
    const lit = dressed({ ring: 'moonstone-ring' }), mana = detail({ ...lit, magic: { ...lit.magic!, research: 'busy-hands' } }, ruler(), 'mana').up!.sum;
    expect([mana.parts.map((p) => p.what).at(-1), mana.total.toDecimal()]).toEqual(['Moonstone Ring', '16']);
  });
  it('waits until tomorrow when it goes on today, so a ring traded for a battle costs that night', () => {
    const r = { ...dressed({}), gear: kit({ ring: 'vine-ring' }, ['honeycomb-ring']) }, on = putOn(r, 'honeycomb-ring');
    expect([startsTomorrow(on, 'ring'), working(on), goodsDay(on).gold.eq(goodsDay(r).gold)]).toEqual([true, [], true]);
    const next = endDay(on, ruler()).realm;
    expect([startsTomorrow(next, 'ring'), goodsDay(next).gold.sub(goodsDay(r).gold).toDecimal()]).toEqual([false, '0.5']);
    const swapped = putOn(putOn(next, 'vine-ring'), 'honeycomb-ring'); // on for a battle, and back again the same day
    expect(goodsDay(swapped).gold.eq(goodsDay(r).gold)).toBe(true);
    expect(startsTomorrow({ ...r, gear: kit({ ring: 'vine-ring' }, [], 20) }, 'ring')).toBe(false); // battle things work at once
  });
  it('gives boots their moves in the morning, and the ones for hills and forests an easy step', () => {
    const who = ruler(), r = dressed({ boots: 'windleaf-boots' }), base = rulerMoves(dressed({}), who);
    expect([rulerMoves(r, who), gearMoves(r)]).toEqual([base + 2, 2]);
    expect(endDay({ ...dressed({}), gear: kit({ boots: 'puddle-boots' }, [], 20) }, who).realm.movesLeft).toBe(base + 1);
    const goat = dressed({ boots: 'goat-boots' }), fern = dressed({ boots: 'fern-striders' });
    expect([stepCosts(goat).hills, stepCosts(goat).forest, stepCosts(fern).hills, stepCosts(fern).forest, stepCosts(r).hills]).toEqual([1, 2, 2, 1, 2]);
    const from = { x: r.towns[0].x, y: r.towns[0].y }, moves = (x: Realm) => walkerMoves({ ...x, hero: from, movesLeft: 8, monsters: [] });
    expect(moves(fern).size).toBeGreaterThan(moves(r).size); // farther through the woods
    for (const [i, c] of moves(fern)) expect(c).toBeLessThanOrEqual(moves(r).get(i) ?? Infinity);
    const far = [...reachable(islandOf(fern), from, 24)].filter(([, c]) => c > 14).map(([i]) => ({ x: i % 144, y: Math.floor(i / 144) }))[0], open = { ...fern, hero: from, movesLeft: 8, monsters: [], explored: goat.explored };
    expect(trekTo(open, who, far) === null || trekTo(open, who, far)!.days.length > 0).toBe(true);
    const seeing = dressed({ left: 'firefly-lantern', boots: 'moss-slippers' }, { drone: 8 }, { hero: from, movesLeft: 8, monsters: [] }), step = [...walkerMoves(seeing)].find(([, c]) => c === 1)![0], to = { x: step % 144, y: Math.floor(step / 144) };
    const eyes = (x: Realm) => moveWalker(x, who, to).explored.length;
    expect(eyes(seeing)).toBeGreaterThanOrEqual(eyes({ ...seeing, gear: undefined }));
    expect(sight(who)).toBe(3);
  });
  it('gives mana and Lore on top of the split', () => {
    const on = dressed({ hat: 'stargazer-hat', neck: 'dewdrop-pendant' }), p = powerDay({ ...on, magic: { ...on.magic!, research: 'busy-hands' } }, ruler());
    expect([p.mana, p.lore, p.worn, p.sage]).toEqual([12, 16, { mana: 4, lore: 5 }, 5]);
  });
});

describe('artifacts on the map [Sean 12/25: "protected by groups of enemies, with stronger enemies protecting stronger items"]', () => {
  const maps = [1028, 5, 77, 4242, 90210].map((s) => withKeepers(founded(s)));
  it('puts out 35, one of each but the Starsteel Blade, on open land the ruler can reach', () => {
    for (const r of maps) {
      const g = guarded(r), isl = islandOf(r), all = reachable(isl, r.towns[0], Infinity);
      expect(new Set(g.map((m) => m.relic)).size).toBe(35);
      expect(g.some((m) => m.relic === 'starsteel-blade')).toBe(false);
      for (const m of g) {
        expect(all.has(idx(m)), `${m.relic} can be reached`).toBe(true);
        expect(distance(m, r.towns[0])).toBeGreaterThanOrEqual(4);
        expect(sites(r).every((s) => distance(s, m) >= 2) && g.every((o) => o === m || distance(o, m) >= 3)).toBe(true);
        expect(r.monsters.filter((o) => !o.relic).every((o) => distance(o, m) >= 2)).toBe(true);
      }
      expect(new Set(r.monsters.map((m) => m.id)).size).toBe(r.monsters.length);
      expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    }
  });
  it('puts the stronger ones farther out, with stronger guards', () => {
    for (const r of maps) {
      const by = [1, 2, 3, 4].map((k) => guarded(r).filter((m) => gear(m.relic).rank === k)), far = by.map((ms) => ms.reduce((n, m) => n + distance(m, r.towns[0]), 0) / ms.length), strong = by.map((ms) => ms.map((m) => Number(monsterStrength(m).toDecimal())));
      expect(by.map((x) => x.length)).toEqual([12, 11, 6, 6]);
      for (const k of [1, 2, 3]) { expect(far[k]).toBeGreaterThan(far[k - 1]); expect(Math.min(...strong[k])).toBeGreaterThan(Math.max(...strong[k - 1])); }
      expect(Math.max(...by[0].map((m) => distance(m, r.towns[0])))).toBeLessThanOrEqual(BANDS[1][1] + 16);
    }
  });
  it('has a first one close by that three new soldiers can take', () => {
    for (const r of maps) {
      const near = guarded(r).sort((a, b) => distance(a, r.towns[0]) - distance(b, r.towns[0]))[0];
      expect(distance(near, r.towns[0])).toBeLessThanOrEqual(FIRST_FIND.far + 4);
      expect(guarded(r).some((m) => monsterStrength(m).lt(Q.dec('4.5')) && distance(m, r.towns[0]) <= FIRST_FIND.far + 4)).toBe(true);
      expect(forHits(gear(guarded(r).sort((a, b) => monsterStrength(a).cmp(monsterStrength(b)))[0].relic))).toBe(true); // something whose math shows
    }
  });
  it('arrives the morning troops open, not before, and once', () => {
    const who = ruler(), young: Realm = { ...foundTown(newRealm(who, 1028, newGuide()), who, 'Clover Hollow') };
    expect(keepersDue(young)).toBe(false);
    let r = young;
    for (let d = 1; d < 8; d++) { expect(guarded(r), `day ${d}`).toHaveLength(0); r = nextDay({ ...r, harvest: 'none' }, who, 'none', false).realm; }
    expect([r.day, guarded(r).length, r.keepers]).toEqual([8, 35, true]);
    const next = nextDay({ ...r, harvest: 'none' }, who, 'none', false).realm;
    expect(guarded(next).map((m) => [m.relic, m.x, m.y, m.count])).toEqual(guarded(r).map((m) => [m.relic, m.x, m.y, m.count])); // they stay put
    expect(guarded(layKeepers({ ...young, gear: kit({}, ['oak-crown']) })).some((m) => m.relic === 'oak-crown')).toBe(false); // what's already found isn't out there
  });
  it('stays the same size and place through a Harvest Day', () => {
    const r = maps[0], g = guarded(r);
    expect(growWanderers(r.monsters).filter((m) => m.relic).map((m) => m.count)).toEqual(g.map((m) => m.count));
    expect(moveWanderers(islandOf(r), r.monsters, 9, () => false).filter((m) => m.relic).map((m) => [m.x, m.y])).toEqual(g.map((m) => [m.x, m.y]));
  });
  it('goes into the bag when the guards are beaten, and the stack is gone', () => {
    const r = maps[0], m = guarded(r)[0], at = { ...r, army: slotsFrom({ drone: 9 }).slots, hero: { x: m.x + 1, y: m.y }, movesLeft: 8 };
    expect(monsterMoves(at).has(idx(m))).toBe(true);
    expect(rustyReport(at, m).story.length).toBeGreaterThan(10);
    const f = autoFight(startFight({ seed: 3, army: at.army, fights: () => true, monster: m, ...rulerBrings(at, ruler()) })), x = afterFight(at, ruler(), f, m, at.hero);
    expect(f.over).toBe('won');
    expect([kitOf(x.realm).bag, kitOf(x.realm).fresh, guarded(x.realm).length]).toEqual([[m.relic], [m.relic], 34]);
    expect(x.lines[0]).toBe(`🏆 Your army wins! The ${UNITS[m.unit].plural} ${UNITS[m.unit].away}. They were guarding the ${gear(m.relic).icon} ${gear(m.relic).name}!`);
    expect(kitOf(seenFind(x.realm, m.relic)).fresh).toBeUndefined();
    const lost = afterFight(at, ruler(), { ...f, over: 'lost' }, m, at.hero).realm;
    expect([guarded(lost).length, hasGear(lost)]).toEqual([35, false]);
  });
  it('gives an older realm the artifacts when it opens, and keeps its Starsteel Blade in the ruler’s hand', () => {
    const { gear: _g, keepers: _k, ...old } = { ...founded(77), items: ['starsteel' as const], day: 60 };
    const up = withKeepers(upgradeRealm(old as Realm, ruler()));
    expect([kitOf(up).on.right, up.items, guarded(up).length]).toEqual(['starsteel-blade', [], 35]);
    expect(withKeepers(upgradeRealm(up, ruler()))).toMatchObject({ keepers: true });
    expect(guarded(withKeepers(upgradeRealm(up, ruler())))).toHaveLength(35);
  });
  it('gives the blade from the falling star to the bag', () => {
    const r = settleEvent(founded(), ruler(), 'meteor', 'first').realm;
    expect([kitOf(r).bag, kitOf(r).fresh]).toEqual([['starsteel-blade'], ['starsteel-blade']]);
  });
  it('points the first one out once there are soldiers, and the gear once there is some', () => {
    const who = ruler(), r: Realm = { ...maps[0], day: 14, guide: { seen: {} }, explored: packBits(seen([maps[0].towns[0], ...guarded(maps[0])], 3)), army: slotsFrom({ drone: 3 }).slots }, ids = (x: Realm) => due(x, who, 'island', new Set()).map((l) => l.id);
    expect(ids(r)).toContain('relic');
    for (const x of [{ ...r, army: slotsFrom({}).slots }, { ...r, day: 6 }, { ...r, explored: packBits(seen([r.towns[0]], 3)) }]) expect(ids(x)).not.toContain('relic');
    const got = { ...r, gear: kit({ right: 'hickory-club' }) };
    expect([ids(got).includes('relic'), ids(got).includes('gear')]).toEqual([false, true]);
  });
  it('makes a save only a little longer', () => {
    const r = maps[0], { monsters: _m, ...rest } = r;
    expect(JSON.stringify(r).length - JSON.stringify(rest).length).toBeLessThan(9000);
  });
});

describe('how it plays (tools/game/gear.ts) [Sean 12/22: "how much their talents, magic, and items can tilt the combat math, but especially starting out Rusty’s reports should be a fair indicator"]', () => {
  it('keeps the 3-in-4 mark for a stronger army with any one thing on, and lets nothing from near home hand a weaker one the fight', () => {
    for (const g of GEAR.filter((x) => x.rank < 3 && (x.strikes || x.attack || x.defense || x.each || x.thorns))) {
      const t = tilt([g.id], false, 1);
      expect(t.stronger, `${g.name}, a little stronger`).toBeGreaterThanOrEqual(0.75);
      expect(t.weaker, `${g.name}, a little weaker`).toBeLessThan(0.5);
    }
  }, 60000);
  it('brings a first find in the first weeks, about one every five days, and the first choice by the second month', () => {
    const all = Array.from({ length: 12 }, (_, k) => play(1766070000000 + k * 86413, 56)), avg = (f: (x: (typeof all)[0]) => number) => all.reduce((n, x) => n + f(x), 0) / all.length;
    expect(Math.max(...all.map((f) => f[0].day))).toBeLessThanOrEqual(21);
    expect(avg((f) => f.filter((x) => !x.again && x.day <= 42).length)).toBeGreaterThan(5);
    expect(avg((f) => f.filter((x) => !x.again && x.day <= 42).length)).toBeLessThan(12);
    expect(avg((f) => f.filter((x) => x.guess).length)).toBeGreaterThan(1);
  }, 60000);
});
