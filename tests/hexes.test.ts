/** The student's own hexes, and Wallflowers (M3g) [Sean 12/24, 6:55 AM]: the town enchantments turned inside out for a rival's town, and a spell that breaks a wall. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { emptySlots, slotsFrom, type UnitId } from '../src/game/army';
import { endDay, foundTown, goodsSums, isHarvestDay, manaDay, newRealm, realmProblem, upkeepOf, type Realm } from '../src/game/realm';
import { newGuide, due } from '../src/game/guide';
import { OPENINGS } from '../src/game/opens';
import { SPELLS, TUMBLE, WEEDS, spell, type SpellId } from '../src/game/spells';
import { castProblem, researchOffers } from '../src/game/magic';
import { RIVALS, change, citizensOf, guardNow, rival, type RivalId } from '../src/game/rivals';
import { rivalMorning } from '../src/game/embassy';
import { HEXES, WORKING, castHex, endHex, hexArrives, hexCosts, hexDoes, hexProblem, hexTowns } from '../src/game/across';
import { GRUDGE, TRUCE_DAYS, atWar, builtWall, makePeace, siegeFight, siegeOf, takeTown, theirWall } from '../src/game/war';
import { COVER, FAR_GATE, TOWER_ROWS, WALL_ROWS, attack, castSpell, castWords, changeWords, fieldHex, fighter, hitWords, isInside, isWall, reach, sectionAt, spellProblem, startFight, timesOf, timesSum, wallLeft, wallSum, aiMove, type Fight, type Gate } from '../src/game/fight';
import { battleStory, hitMath, hitStory } from '../src/game/hitmath';
import { HEDGE_THORNS, SHOOTERS } from '../src/game/halls';
import { growRivals } from '../src/game/growing';
import { packBits, seen, unpackBits } from '../src/game/island';
import { detail, detailText } from '../src/game/ledger';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['green-thumb', 'keen-eye', 'coin-keeper'] });
const both = ['hive', 'bramble'] as const, idOf = (p: RulerChoice['people']): RivalId => (p === 'hive' ? 'otto' : 'bea'), OPEN = OPENINGS.hexes.day;
const TWINS: SpellId[] = ['bountiful-earth', 'busy-hands', 'golden-pollen', 'blossom-festival', 'stonesong'];

/** A realm on the day hexes open, its neighbor met and one of their towns on the map. */
function realm(people: RulerChoice['people'] = 'hive', o: Partial<Realm> = {}, v: object = {}): Realm {
  const who = ruler(people), r0 = foundTown(newRealm(who, 1766070000000), who, 'Clover Hollow'), a = r0.towns[0], id = idOf(people);
  const r: Realm = { ...r0, day: OPEN, harvest: 'done', event: null, movesLeft: 8, towns: [{ ...a, citizens: 10, hall: 2, built: ['hall', 'farm', 'dwelling'], jobs: { farmer: 4 } }],
    magic: { ...r0.magic!, mana: 40, known: [...TWINS, ...HEXES] }, guide: newGuide(), ...o };
  const s = unpackBits(r.explored);
  for (const i of seen(rival(r, id).towns, 2)) s.add(i);
  return change({ ...r, explored: packBits(s) }, id, { met: 46, how: 'letter', next: 500, again: { sky: 500, hex: 500, charm: 500 }, ...v });
}
/** The same realm with this hex at work on their first town. */
const hexed = (id: SpellId, people: RulerChoice['people'] = 'hive', o: Partial<Realm> = {}): Realm => { const r = realm(people, o, { war: OPEN - 1 }), v = idOf(people); return change(r, v, { towns: rival(r, v).towns.map((t, k) => (k ? t : { ...t, hexes: [id] })) }); };
const at = (people: RulerChoice['people'] = 'hive', k = 0) => ({ id: idOf(people), k });

describe('five hexes, each a town enchantment turned inside out [Sean 12/24]', () => {
  it('has one for each town enchantment, for the same mana, charge and upkeep', () => {
    expect(HEXES).toHaveLength(5);
    expect(HEXES.map((h) => spell(h)!.twin).sort()).toEqual(SPELLS.filter((s) => s.kind === 'town').map((s) => s.id).sort());
    for (const h of HEXES) { const s = spell(h)!, t = spell(s.twin!)!; expect([s.mana, s.charge, s.upkeep, s.tier, s.lore, s.school], s.name).toEqual([t.mana, t.charge, t.upkeep, t.tier, t.lore, t.school]); expect(WORKING[h]).toBeTruthy(); }
  });
  it('grows on the Lore Tree only once hexes have opened, and only after its twin is known', () => {
    const known = SPELLS.filter((s) => s.kind !== 'hex' && s.id !== 'wallflowers' && s.id !== 'busy-hands').map((s) => s.id), m = realm().magic!;
    const offers = (r: Realm) => researchOffers(r).map((s) => s.id);
    expect(offers(realm('hive', { day: OPEN - 1, magic: { ...m, known } }))).toEqual(['busy-hands']);
    const open = offers(realm('hive', { magic: { ...m, known } }));
    expect(open).not.toContain('butterfingers');
    expect(open).toContain('stubborn-weeds');
    const all = realm('hive', { magic: { ...m, known: [...known, 'busy-hands', ...HEXES.filter((h) => h !== 'butterfingers')] } });
    expect(offers(all)).toEqual(['butterfingers']);
    expect(offers({ ...all, day: OPENINGS.breach.day })).toEqual(expect.arrayContaining(['butterfingers', 'wallflowers']));
  });
  it('goes only on a rival’s town that’s on the map, and never from the spell list’s ordinary button', () => {
    const r = realm(), lost: Realm = { ...r, explored: packBits(new Set()) };
    expect(hexTowns(r).map((t) => t.id)).toContain('otto');
    expect(hexTowns(lost)).toEqual([]);
    expect(castProblem(r, 'butterfingers', 0)).toBe('Choose a rival’s town for it.');
    expect(hexProblem(realm('hive', { magic: { ...r.magic!, known: [] } }), 'butterfingers', at())).toContain('isn’t in your spellbook');
    expect(hexProblem(realm('hive', { magic: { ...r.magic!, mana: 7 } }), 'butterfingers', at())).toBe('Butterfingers needs 14 mana, and you have 7.');
    expect(hexProblem(hexed('butterfingers'), 'butterfingers', at())).toContain('already has');
  });
  it.each(both)('says what it would do to a town of the %s’s neighbor, worked out, with no exact count of soldiers', (people) => {
    const r = realm(people), id = idOf(people), n = guardNow(id, rival(r, id).towns[0], r.day);
    for (const h of HEXES) { const t = hexDoes(r, h, at(people)); expect(checkSums(t), t).toEqual([]); expect(t).not.toMatch(new RegExp(`\\b${n} (soldiers|Drone|Squirrel)`)); }
    expect(hexDoes(r, 'stubborn-weeds', at(people))).toContain('1.5 × 0.8 = 1.2');
  });
});

describe('casting one is an attack [Sean 12/24: "counts the same for diplomacy as attacking that rival directly"]', () => {
  it('says so before anything starts, in the same terms', () => {
    expect(hexCosts(realm('hive', {}, { trust: 5 }), 'otto')).toMatchObject({ breaks: null, text: expect.stringContaining('5 − 5 = 0') });
    expect(hexCosts(realm('hive', {}, { trust: 5, peace: { from: 60, until: 88 } }), 'otto')).toMatchObject({ breaks: 'treaty', text: expect.stringContaining(`gifts have ${GRUDGE} to mend`) });
    expect(hexCosts(realm('hive', {}, { truce: 90 }), 'otto').breaks).toBe('truce');
    expect(hexCosts(realm('hive', {}, { war: 60 }), 'otto').text).toContain('at war with King Otto already');
  });
  it('starts the war the moment it’s cast: trust at 0, a broken treaty to mend, and a letter no sooner than after an attack', () => {
    const r = realm('hive', {}, { trust: 5, peace: { from: 60, until: 88 }, next: undefined }), x = castHex(r, ruler(), 'butterfingers', at(), true), v = rival(x.realm, 'otto');
    expect([atWar(v), v.trust, v.grudge, v.broken, v.peace]).toEqual([true, 0, GRUDGE, 1, undefined]);
    expect(v.next).toBe(OPEN + 7);
    expect(x.lines[0]).toContain(RIVALS.otto.says.betrayed);
    expect(checkSums(x.lines.join('\n'))).toEqual([]);
    expect(x.realm.magic!.mana).toBe(26);
    expect(x.realm.magic!.charging).toMatchObject({ spell: 'butterfingers', on: { x: rival(r, 'otto').towns[0].x, y: rival(r, 'otto').towns[0].y }, done: 6 });
    expect(realmProblem(x.realm)).toBeNull();
    const again = castHex({ ...realm('hive', {}, { war: 60 }) }, ruler(), 'butterfingers', at(), false);
    expect([again.lines, rival(again.realm, 'otto').grudge]).toEqual([[], undefined]); // at war already: nothing more to lose
  });
  it('charges like a building, then takes hold of the town, and costs its upkeep every day', () => {
    let r = castHex(realm('hive', {}, { trust: 5 }), ruler(), 'butterfingers', at(), true).realm;
    const news: string[] = [];
    for (let k = 0; k < 2; k++) { const e = endDay({ ...r, harvest: 'done' }, ruler()), m = rivalMorning(e.realm, ruler(), false); r = m.realm; news.push(...m.news); }
    expect(rival(r, 'otto').towns[0].hexes).toEqual(['butterfingers']);
    expect(news.join(' ')).toContain('Butterfingers took hold of Riverholt. It trains no new soldiers.');
    expect(upkeepOf(r)).toBe(2);
    expect(manaDay(r, ruler()).uses).toBe(2);
    expect(r.magic!.hexed).toBeUndefined();
    expect(realmProblem(r)).toBeNull();
  });
  it('comes home with its mana if there’s peace before it’s charged, or the town changes hands', () => {
    const r = castHex(realm('hive', {}, { trust: 5 }), ruler(), 'butterfingers', at(), true).realm, on = r.magic!.charging!.on!;
    const ready: Realm = { ...r, magic: { ...r.magic!, charging: null, hexed: { spell: 'butterfingers', on } } };
    const calm = hexArrives(makePeace(ready, 'otto', true).realm);
    expect([calm.realm.magic!.mana, rival(calm.realm, 'otto').towns.some((t) => t.hexes)]).toEqual([r.magic!.mana + 14, false]);
    expect(calm.news[0]).toContain('came home, since you’re at peace with King Otto.');
    expect(checkSums(calm.news.join('\n'))).toEqual([]);
    const taken = hexArrives(takeTown(ready, ruler(), 'otto', 0).realm);
    expect(taken.realm.magic!.mana).toBe(r.magic!.mana + 14);
  });
  it('ends with a peace, when the student ends it, and when the town changes hands', () => {
    const r = hexed('crumblestone');
    const peace = makePeace(r, 'otto', true);
    expect(rival(peace.realm, 'otto').towns.some((t) => t.hexes)).toBe(false);
    expect(peace.hexes).toContain('Your hex on King Otto’s towns is over.');
    expect(rival(peace.realm, 'otto').truce).toBe(OPEN + TRUCE_DAYS);
    expect(makePeace(realm('hive', {}, { war: 60 }), 'otto', true).hexes).toBe('');
    expect(rival(endHex(r, 'crumblestone', at()), 'otto').towns[0].hexes).toBeUndefined();
    expect(takeTown(r, ruler(), 'otto', 0).realm.towns.at(-1)!.wall ?? 0).toBe(builtWall(r, 'otto', rival(r, 'otto').towns[0])); // the wall stands up again
  });
  it('gives the page one tip, in the spellbook, once the student knows a hex', () => {
    const r = realm('hive', { guide: { seen: Object.fromEntries(['cast', 'power', 'research'].map((k) => [k, [1, 1]])) } });
    expect(due(r, ruler(), 'book', new Set()).map((l) => l.id)).toContain('hex');
    expect(due(hexed('butterfingers', 'hive', { guide: r.guide }), ruler(), 'book', new Set()).map((l) => l.id)).not.toContain('hex');
  });
});

describe('what each hex does', () => {
  const feast = Array.from({ length: 7 }, (_, k) => OPEN + k).find(isHarvestDay)!;
  /** Their first town, `days` later, with and without the hex. */
  const later = (id: SpellId, days: number, people: RulerChoice['people'] = 'hive', o: Partial<Realm> = {}) => [realm(people, o, { war: OPEN - 1 }), hexed(id, people, o)].map((r0) => { let r = change(r0, idOf(people), { rest: 999 }); for (let k = 0; k < days; k++) r = growRivals({ ...r, day: r.day + 1 }).realm; return { r, t: rival(r, idOf(people)).towns[0] }; });
  it.each(both)('Butterfingers: no new soldiers on Harvest Day (a neighbor of the %s)', (people) => {
    const v = idOf(people), low = (r: Realm) => change(r, v, { towns: rival(r, v).towns.map((t) => ({ ...t, guard: 3 })) });
    const [plain, slippery] = [realm(people, { day: feast }), hexed('butterfingers', people, { day: feast })].map((r) => rival(growRivals(low(change(r, v, { rest: 999 }))).realm, v).towns[0].guard);
    expect([plain, slippery]).toEqual([3 + RIVALS[v].ways.trains, 3]);
  });
  it('Droopy Petals: the town stops growing, and grows again from there when the hex is gone', () => {
    const [plain, droopy] = later('droopy-petals', 24), was = citizensOf(rival(realm(), 'otto').towns[0], OPEN);
    expect(citizensOf(plain.t, plain.r.day)).toBe(was + 3);
    expect(citizensOf(droopy.t, droopy.r.day)).toBe(was);
    let r = endHex(droopy.r, 'droopy-petals', at());
    for (let k = 0; k < 8; k++) r = growRivals({ ...r, day: r.day + 1 }).realm;
    expect(citizensOf(rival(r, 'otto').towns[0], r.day)).toBe(was + 1);
    expect(realmProblem(r)).toBeNull();
  });
  it('Magpie Moon: half a gold a day, in the ledger with everything else', () => {
    const [a, b] = [realm(), hexed('magpie-moon')].map((r) => goodsSums(r).gold.total);
    expect(b.sub(a).toJSON()).toBe(Q.of(1, 2).toJSON());
    expect(detailText(detail(hexed('magpie-moon'), ruler(), 'gold'))).toContain('Magpie Moon');
  });
  it('Crumblestone: the wall drops a level, and Rusty counts the towers only while they shoot', () => {
    const old = (r: Realm) => change(r, 'otto', { towns: rival(r, 'otto').towns.map((t) => ({ ...t, start: 14, since: OPEN })) }), a = old(realm('hive', {}, { war: 60 })), b = old(hexed('crumblestone'));
    const [x, y] = [a, b].map((r) => siegeOf(r, 'otto', 0));
    expect([x.wall, y.wall, x.crumbled, y.crumbled]).toEqual([2, 1, false, true]);
    expect([!!x.gate.towers, !!y.gate.towers, y.gate.wall]).toEqual([true, false, true]);
    expect(x.sum.total.sub(y.sum.total).toDecimal(1)).toBe('5.0');
    expect(theirWall({ ...b, magic: { ...b.magic!, asleep: true } }, 'otto', rival(b, 'otto').towns[0])).toBe(2); // asleep, it does nothing
  });
  it('Stubborn Weeds: the guard hits for 2 tenths less in a siege, shown worked out', () => {
    const r = { ...hexed('stubborn-weeds'), army: slotsFrom({ drone: 9 }).slots }, s = siegeOf(r, 'otto', 0);
    expect(s.gate.weeds).toBe(WEEDS);
    let f = siegeFight(r, ruler(), s);
    f = { ...f, luck: { good: 0, bad: 0 }, rival: undefined };
    for (let k = 0; k < 60 && !f.over && !f.log.some((h) => h.by !== null && fighter(f, h.by).side === 'foe'); k++) f = aiMove(f);
    const hit = f.log.find((h) => h.by !== null && fighter(f, h.by).side === 'foe')!;
    expect([hit.weeds, timesOf(hit).toDecimal(1)]).toEqual([WEEDS, '0.8']);
    expect(hitMath(f, hit).then[0].words).toBe('🌵 Hungry soldiers hit for 2 tenths less');
    expect(checkSums(`${hitWords(f, hit)}\n${hitStory(f, hit)}`)).toEqual([]);
    expect(f.log.filter((h) => h.by !== null && fighter(f, h.by).side === 'army').every((h) => !h.weeds)).toBe(true);
  });
  it('a hungry hit adds up with luck and the ruler’s defense, and never comes to nothing', () => {
    expect(timesSum({ luck: 'good', skill: -1, weeds: 2 })).toBe('1 + 0.5 − 0.1 − 0.2 = 1.2');
    for (const luck of ['good', 'bad', null] as const) for (const skill of [0, -1]) { const c = { luck, skill, weeds: 2 }; expect(timesOf(c).gt(Q.int(0)) && checkSums(changeWords(c)).length === 0).toBe(true); if (luck || skill) expect(changeWords(c)).toContain('hungry'); }
  });
  it('does nothing while the student’s magic is asleep', () => {
    const r = hexed('magpie-moon'), asleep: Realm = { ...r, magic: { ...r.magic!, asleep: true } };
    expect(goodsSums(asleep).gold.total.toJSON()).toBe(goodsSums(realm()).gold.total.toJSON());
  });
  it('refuses a save with a spell that isn’t a hex on a rival’s town', () => {
    expect(realmProblem(hexed('butterfingers'))).toBeNull();
    expect(realmProblem(hexed('rally'))).toBe('rivals');
  });
});

/* ---------------------------------------------------------------- Wallflowers */
const HEDGE: Gate = { side: 'foe', wall: true, thorns: HEDGE_THORNS, towers: SHOOTERS, ruler: false }, WAX: Gate = { side: 'foe', wall: true, thorns: null, towers: null, ruler: false };
const field = (army: Partial<Record<UnitId, number>>, foe: [UnitId, number], gate: Gate | undefined, seed = 12): Fight => ({ ...startFight({ seed, army: slotsFrom(army as Record<string, number>).slots, fights: () => true, monster: { id: 1, kind: 'guard', unit: foe[0], count: foe[1], x: 0, y: 0 }, magic: { known: ['wallflowers'], casting: 40, mana: 40 }, gate }), luck: { good: 0, bad: 0 } });
const turnOf = (f: Fight, id: number): Fight => ({ ...f, queue: [id, ...f.queue.filter((x) => x !== id)] });
const mine = (f: Fight) => f.fighters.filter((x) => x.side === 'army'), theirs = (f: Fight) => f.fighters.filter((x) => x.side === 'foe');
const place = (f: Fight, id: number, x: number, y: number): Fight => ({ ...f, fighters: f.fighters.map((u) => (u.id === id ? { ...u, x, y } : u)) });
const flowers = (f: Fight): Fight => castSpell(turnOf(f, mine(f)[0].id), 'wallflowers');

describe('Wallflowers [Sean 12/24: "destroy random sections of an opponent’s wall in a city battle"]', () => {
  it('knocks down two sections, picked by the battle’s seed, and the same battle picks the same two', () => {
    const picks = Array.from({ length: 60 }, (_, k) => flowers(field({ badger: 3 }, ['drone', 6], WAX, k + 1)).casts[0].rows!);
    for (const p of picks) { expect(p).toHaveLength(TUMBLE); expect(new Set(p).size).toBe(TUMBLE); expect(p.every((y) => WALL_ROWS.includes(y))).toBe(true); }
    for (const y of WALL_ROWS) expect(picks.some((p) => p.includes(y)), `row ${y}`).toBe(true);
    expect(new Set(picks.map(String)).size).toBeGreaterThan(8);
    expect(flowers(field({ badger: 3 }, ['drone', 6], WAX, 5)).casts[0].rows).toEqual(picks[4]);
  });
  it('makes each gap a way in: walkers go through it, and it can be stood on', () => {
    const f = flowers(field({ badger: 1 }, ['drone', 3], WAX)), y = f.casts[0].rows![0], b = mine(f)[0], hole = sectionAt(f, y);
    expect(isWall(f, hole)).toBe(false);
    expect(Array.from({ length: 77 }, (_, k) => fieldHex(k)).filter((h) => isWall(f, h))).toHaveLength(6 - TUMBLE);
    const near = place(f, b.id, hole.x - 1, y), ways = [...reach(near, fighter(near, b.id)).keys()].map(fieldHex);
    expect(ways.some((h) => h.x === hole.x && h.y === y) && ways.some((h) => isInside(near, h))).toBe(true);
  });
  it('takes the wall’s help from whoever stands in a gap’s row, and from nobody else', () => {
    const f0 = flowers(field({ squirrel: 4 }, ['squirrel', 3], WAX)), open = f0.casts[0].rows![0], shut = wallLeft(f0, 'foe')[0], me = mine(f0)[0], t = theirs(f0)[0];
    const shot = (y: number) => attack(turnOf(place(f0, t.id, 10, y), me.id), t.id).log.at(-1)!;
    expect([shot(open).over, shot(open).dmg]).toEqual([undefined, '6.0']);
    expect([shot(shut).over, shot(shut).dmg]).toEqual([true, '3.0']);
    const g = flowers(field({ badger: 2 }, ['drone', 3], WAX)), row = g.casts[0].rows!.find((y) => y !== 0) ?? 1, w = sectionAt(g, row);
    const melee = (y: number) => { const p = place(place(g, theirs(g)[0].id, 9, y), mine(g)[0].id, 8, y); return attack(turnOf(p, mine(g)[0].id), theirs(g)[0].id).log.find((h) => h.kind === 'melee')!; };
    expect([melee(w.y).cover, melee(FAR_GATE.y).cover]).toEqual([undefined, COVER]);
  });
  it('quiets a tower that stood on a section that fell, and works out what’s left', () => {
    let hits = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let f = flowers(field({ badger: 3 }, ['squirrel', 6], HEDGE, seed));
      const c = f.casts[0], fell = c.rows!.filter((y) => TOWER_ROWS.includes(y)).length;
      expect(f.gate!.towers?.n ?? 0).toBe(2 - fell);
      expect(c.towers).toEqual(fell ? [2, 2 - fell] : undefined);
      expect(castWords(f, c)).toContain('2 sections tumble down: 6 − 2 = 4 sections of wall left');
      if (fell) { hits++; expect(wallSum(c)).toContain(`2 − ${fell} = ${2 - fell} ${2 - fell === 1 ? 'tower' : 'towers'}`); }
      f = { ...f, casts: f.casts.map((x) => ({ ...x, round: 0 })) };
      for (let k = 0; k < 2; k++) f = { ...flowers(f), casts: flowers(f).casts.map((x) => ({ ...x, round: 0 })) };
      expect([wallLeft(f, 'foe').length, f.gate!.towers ?? null]).toEqual([0, null]);
      expect(spellProblem(turnOf({ ...f, casts: f.casts }, mine(f)[0].id), 'wallflowers')).toBe('The whole wall is down already.');
      expect(checkSums(battleStory(f).map((x) => x.text).join('\n'))).toEqual([]);
    }
    expect(hits).toBeGreaterThan(10);
  });
  it('needs a wall of theirs, and never touches the student’s own', () => {
    const open = field({ badger: 3 }, ['drone', 3], undefined);
    expect(spellProblem(turnOf(open, mine(open)[0].id), 'wallflowers')).toBe('There’s no wall of theirs here.');
    const home = startFight({ seed: 3, army: emptySlots(), guard: slotsFrom({ squirrel: 3 }).slots, fights: () => true, monster: { id: 1, kind: 'raider', unit: 'goblin', count: 4, x: 0, y: 0 }, gate: { wall: true, thorns: null, towers: null, ruler: true }, magic: { known: ['wallflowers'], casting: 12, mana: 12 } });
    expect(spellProblem(turnOf(home, mine(home)[0].id), 'wallflowers')).toBe('There’s no wall of theirs here.');
  });
  it('works for a rival who knows it, too: the student’s wall gets the gaps, and defenders guard the nearest one', () => {
    const f0 = startFight({ seed: 9, army: emptySlots(), guard: slotsFrom({ badger: 3 }).slots, fights: () => true, monster: { id: 1, kind: 'raider', unit: 'goblin', count: 6, x: 0, y: 0 }, gate: { wall: true, thorns: null, towers: SHOOTERS, ruler: false }, rival: { name: 'Somebody', icon: '👑', magic: { known: ['wallflowers'], casting: 6, mana: 6 } } });
    const f = aiMove(turnOf(f0, theirs(f0)[0].id)), c = f.casts[0];
    expect([c.spell, c.side, wallLeft(f, 'army').length]).toEqual(['wallflowers', 'foe', 4]);
    expect(c.rows!.every((y) => !isWall(f, sectionAt(f, y)))).toBe(true);
    expect(castWords(f, c)).toContain('Somebody casts Wallflowers!');
  });
  it('is over with the battle: the town’s wall stands again next time', () => {
    const r = realm('hive', { army: slotsFrom({ drone: 6 }).slots }, { war: 60 }), s = siegeOf(r, 'otto', 0);
    expect(siegeFight(r, ruler(), s).gate!.down).toBeUndefined();
  });
});
