/** Magic across the realms (M3f) [Sean 12/23, 9:15 and 9:23 PM]: a neighbor's enchantments, breaking them (the one math gate), and the Olive Branch. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Q } from '../src/math/rational';
import type { RulerChoice } from '../src/game/data';
import { emptySlots, slotsFrom } from '../src/game/army';
import { dayMoves, foodSum, foundTown, isHarvestDay, magicView, newRealm, realmProblem, townWork, workSum, type Realm, type Town } from '../src/game/realm';
import { newGuide, due, LESSONS } from '../src/game/guide';
import { OPENINGS, ageOf } from '../src/game/opens';
import { nextDay } from '../src/game/events';
import { sumText, sumWords } from '../src/game/sums';
import { detail, detailText } from '../src/game/ledger';
import { SPELLS, spell } from '../src/game/spells';
import { castProblem, researchOffers, startCast } from '../src/game/magic';
import { CHARM_HIT, HEX_WORK, MIST, PEACE_NEEDS, RIVALS, TRUST_MOST, change, rival, type RivalId } from '../src/game/rivals';
import { TERMS, branchArrives, rivalMorning, sendGift, signTreaty } from '../src/game/embassy';
import { BRANCH_REST, BRANCH_TRUST, BREAKER, FIRST, HEX_AFTER, RECAST, branchProblem, breakProblem, breakSpell, breakWarning, castingNow, onYou, seenCast, skyWords, spellMorning, theirSpells, type Target } from '../src/game/across';
import { afterSiege, loseTown, makePeace, siegeFight, siegeOf, takeTown } from '../src/game/war';
import { autoFight, hitWords, startFight } from '../src/game/fight';
import { hitMath } from '../src/game/hitmath';
import { distance, idx, packBits, seen, unpackBits } from '../src/game/island';

const { checkSums } = createRequire(import.meta.url)('../tools/math/check_sums.cjs') as { checkSums: (t: string) => string[] };
const ruler = (people: RulerChoice['people'] = 'hive'): RulerChoice => ({ portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people, talents: ['green-thumb', 'keen-eye', 'coin-keeper'] });
const both = ['hive', 'bramble'] as const, idOf = (p: RulerChoice['people']): RivalId => (p === 'hive' ? 'otto' : 'bea'), OPEN = OPENINGS.across.day;

/** A realm with two towns on the day this magic opens, its neighbor met. */
function realm(people: RulerChoice['people'] = 'hive', o: Partial<Realm> = {}, v: object = {}): Realm {
  const who = ruler(people), r0 = foundTown(newRealm(who, 1766070000000), who, 'Clover Hollow'), a = r0.towns[0];
  const town = (t: Partial<Town>): Town => ({ ...a, citizens: 10, hall: 2, built: ['hall', 'farm', 'dwelling'], jobs: { farmer: 4 }, ...t });
  const r: Realm = { ...r0, day: OPEN, harvest: 'done', event: null, movesLeft: 8, towns: [town({}), town({ name: 'Fernhollow', x: a.x + 9, citizens: 7, jobs: { farmer: 3 }, founded: 30, garrison: slotsFrom({ drone: 3 }).slots })],
    magic: { ...r0.magic!, mana: 40, known: [BREAKER] }, guide: newGuide(), ...o };
  return change(r, idOf(people), { met: 46, how: 'letter', next: 500, again: { sky: 0, hex: 0, charm: 0 }, ...v });
}
const on = (r: Realm, day: number): Realm => ({ ...r, day });
const morning = (r: Realm, people: RulerChoice['people'] = 'hive') => spellMorning(r, ruler(people));
const sky = (id: RivalId): Target => ({ kind: 'sky', id });

describe('what a neighbor casts, and when', () => {
  it('nothing before its day, and the first spell a couple of days after', () => {
    const r = realm('hive', {}, { again: undefined });
    expect(morning(on(r, OPEN - 1)).realm).toEqual(on(r, OPEN - 1));
    const first = morning(r).realm;
    expect(onYou(first)).toEqual([]);
    expect(rival(first, 'otto').again).toEqual({ sky: OPEN + FIRST.sky, charm: OPEN + FIRST.charm, hex: OPEN + FIRST.hex });
    expect(onYou(morning(on(first, OPEN + 1)).realm)).toEqual([]);
    expect(onYou(morning(on(first, OPEN + FIRST.sky)).realm)).toEqual([sky('otto')]);
  });
  it.each(both)('a wary neighbor of the %s covers the whole world; one with a treaty, a truce or some trust doesn’t', (people) => {
    const id = idOf(people), day = OPEN + 1, cast = morning(on(realm(people), day), people);
    expect(onYou(cast.realm)).toEqual([sky(id)]);
    expect(cast.news[0]).toContain(RIVALS[id].ways.casts.sky.name);
    expect(checkSums(cast.news.join('\n'))).toEqual([]);
    for (const v of [{ peace: { from: 50, until: 90 } }, { truce: 90 }, { trust: PEACE_NEEDS }]) expect(onYou(morning(on(realm(people, {}, v), day), people).realm)).toEqual([]);
  });
  it('at most one new spell a morning, and none on Harvest Day or the morning a letter comes', () => {
    const war = on(realm('hive', {}, { war: OPEN - 10 }), OPEN + 1);
    let r = war;
    for (let k = 0; k < 6; k++) { const before = theirSpells(r).length + (rival(r, 'otto').towns.some((t) => t.charm) ? 1 : 0); r = morning(on(r, r.day + 1)).realm; const after = theirSpells(r).length + (rival(r, 'otto').towns.some((t) => t.charm) ? 1 : 0); expect(after - before).toBeLessThanOrEqual(2); }
    expect(onYou(r).map((t) => t.kind).sort()).toEqual(['hex', 'sky']);
    expect(rival(r, 'otto').towns.filter((t) => t.charm)).toHaveLength(1);
    const feast = Array.from({ length: 7 }, (_, k) => OPEN + 1 + k).find(isHarvestDay)!;
    expect(onYou(morning(on(realm(), feast)).realm)).toEqual([]);
    expect(onYou(morning(on(realm('hive', {}, { note: 'warning' }), OPEN + 1)).realm)).toEqual([]);
  });
  it('puts a hex on a town only in a war, a few days in, and on the closest one', () => {
    const calm = morning(on(realm('hive', {}, { sky: { since: 1 } }), OPEN + 1)).realm;
    expect(calm.towns.some((t) => t.hex)).toBe(false);
    const early = morning(on(realm('hive', {}, { sky: { since: 1 }, war: OPEN }), OPEN + 1)).realm;
    expect(early.towns.some((t) => t.hex)).toBe(false);
    const r = morning(on(realm('hive', {}, { sky: { since: 1 }, war: OPEN }), OPEN + HEX_AFTER + 1)).realm, i = r.towns.findIndex((t) => t.hex), d = (t: Town) => Math.min(...rival(r, 'otto').towns.map((x) => distance(x, t)));
    expect(r.towns[i].hex).toEqual({ by: 'otto', since: r.day });
    expect(r.towns.every((t) => d(t) >= d(r.towns[i]))).toBe(true);
  });
  it('watches over their own closest town whatever happens, and the news says so only once the student has seen that town', () => {
    const r0 = on(realm('hive', {}, { peace: { from: 50, until: 90 } }), OPEN + 1), x = morning(r0), k = rival(x.realm, 'otto').towns.findIndex((t) => t.charm);
    expect(k).toBeGreaterThanOrEqual(0);
    expect(theirSpells(x.realm)).toEqual([]);
    expect(x.news).toEqual([]);
    const known = unpackBits(r0.explored);
    for (const i of seen(rival(r0, 'otto').towns, 1)) known.add(i);
    const y = morning({ ...r0, explored: packBits(known) });
    expect(y.news.join()).toContain('Owl Watch');
    expect(theirSpells(y.realm)).toEqual([{ kind: 'charm', id: 'otto', k }]);
  });
  it('shows each new spell once, and Cornelius’s page comes with the first one', () => {
    const x = morning(on(realm('hive', { magic: { ...realm().magic!, known: [], fresh: [], research: BREAKER } }), OPEN + 1));
    expect(castingNow(x.realm)!.showing).toBe('sky');
    expect(castingNow(seenCast(x.realm, 'otto'))).toBeUndefined();
    expect(x.realm.magic!.known).toEqual([BREAKER]);
    expect(x.realm.magic!.fresh).toEqual([BREAKER]);
    expect(x.realm.magic!.research).toBeNull();
    expect(x.news.join()).toContain('Cornelius found an old page');
    expect(realmProblem(JSON.parse(JSON.stringify(x.realm)))).toBeNull();
  });
});

describe('what the spells do, worked out', () => {
  it('the mist takes 2 moves at once and every day, and gives them back', () => {
    const r0 = on(realm(), OPEN + 1), r = morning(r0).realm;
    expect(dayMoves(r0, ruler())).toBe(8);
    expect([dayMoves(r, ruler()), r.movesLeft]).toEqual([8 - MIST, 8 - MIST]);
    expect(skyWords(r, ruler(), 'otto')).toBe('8 − 2 = 6 moves a day.');
    const tomorrow = nextDay({ ...r, monsters: [] }, ruler(), 'none').realm;
    expect(tomorrow.movesLeft).toBe(6);
    const free = breakSpell(r, ruler(), sky('otto'), true);
    expect([dayMoves(free.realm, ruler()), free.realm.movesLeft]).toEqual([8, 8]);
  });
  it('the nectar takes 0.5 food from each farmer, never below 1.5, and the food panel says so', () => {
    const r0 = on(realm('bramble'), OPEN + 1), r = morning(r0, 'bramble').realm, t = r.towns[0];
    const less = foodSum(t, magicView(r0)).total.sub(foodSum(t, magicView(r)).total);
    expect(less.eq(Q.of(4, 2))).toBe(true);
    expect(sumText(foodSum(t, magicView(r)))).toContain('4 × 1.5');
    expect(skyWords(r, ruler('bramble'), 'bea')).toBe('7 farmers × 0.5 = 3.5 less food a day.');
    expect(detailText(detail(r, ruler('bramble'), 'food'))).toContain('Royal Nectar: each farmer makes 0.5 less');
  });
  it('a hex takes 2 work away, shown as taking away, and never more than there is', () => {
    const r0 = on(realm(), OPEN + 1), t: Town = { ...r0.towns[1], hex: { by: 'otto', since: 1 } };
    const s = workSum(t, magicView(r0));
    expect(s.total.eq(workSum(r0.towns[1], magicView(r0)).total.sub(Q.int(HEX_WORK)))).toBe(true);
    expect(sumText(s)).toMatch(/ − 🥱 2 = /);
    expect(checkSums(`${sumText(s)}\n${sumWords(s)}`)).toEqual([]);
    expect(sumWords(s)).toContain('Sleepy Moss: 2 less.');
    const tiny: Town = { ...t, citizens: 1, jobs: { farmer: 1 } };
    expect(townWork(tiny, false, magicView(r0)).eq(Q.int(0))).toBe(true);
  });
  it('a charm strikes once a round while somebody guards the town, and Rusty counts it', () => {
    const r = realm(), v = rival(r, 'otto'), with_ = change(r, 'otto', { towns: v.towns.map((t, k) => (k ? t : { ...t, charm: { since: 1 } })) });
    const a = siegeOf(r, 'otto', 0), b = siegeOf(with_, 'otto', 0);
    expect(b.sum.total.sub(a.sum.total).eq(Q.dec(CHARM_HIT))).toBe(true);
    expect(sumText(b.sum)).toContain(`🦉 ${CHARM_HIT}`);
    const f = startFight({ seed: 5, army: slotsFrom({ beetle: 4 }).slots, monster: b.stack, gate: b.gate, fights: () => true });
    const hits = f.log.filter((h) => h.kind === 'charm');
    expect(hits).toHaveLength(1);
    expect(hits[0].dmg).toBe(CHARM_HIT);
    expect(f.fighters.find((x) => x.id === hits[0].on)!.side).toBe('army');
    expect(hitWords(f, hits[0])).toContain('🦉 Owl Watch: 4.0');
    expect(hitMath(f, hits[0])).toMatchObject({ single: 'Owl Watch', icon: '🦉', flair: { word: 'Hoo!' } });
    const done = autoFight(f), rounds = done.log.filter((h) => h.kind === 'charm').length;
    expect(rounds).toBeGreaterThan(1);
    expect(rounds).toBeLessThanOrEqual(done.round);
    const empty = siegeOf(change(with_, 'otto', { towns: rival(with_, 'otto').towns.map((t) => ({ ...t, guard: 0 })) }), 'otto', 0);
    expect(empty.gate.charm).toBeUndefined();
  });
});

describe('breaking a spell: the one math gate [Sean 12/23: "Fail the problem and the enchantment stays"]', () => {
  const cursed = () => morning(on(realm('hive', {}, { war: OPEN - 10 }), OPEN + 1)).realm;
  it('solved: it ends for its mana, and can’t come back for three weeks', () => {
    const r = cursed(), s = spell(BREAKER)!, x = breakSpell(r, ruler(), sky('otto'), true);
    expect(onYou(x.realm)).toEqual([]);
    expect(x.realm.magic!.mana).toBe(40 - s.mana);
    expect(rival(x.realm, 'otto').again!.sky).toBe(r.day + RECAST);
    expect(checkSums(x.lines.join('\n'))).toEqual([]);
    expect(onYou(morning(on(change(x.realm, 'otto', { again: { sky: r.day + RECAST, hex: 999, charm: 999 } }), r.day + 1)).realm)).toEqual([]);
    expect(x.realm.magic!.locks).toEqual([1, 1]);
  });
  it('missed: it stays, nothing is spent, and the next try is tomorrow', () => {
    const r = cursed(), x = breakSpell(r, ruler(), sky('otto'), false);
    expect(onYou(x.realm)).toEqual(onYou(r));
    expect(x.realm.magic!.mana).toBe(40);
    expect(x.lines.join(' ')).toContain('try again tomorrow');
    expect(breakProblem(x.realm, sky('otto'))).toMatch(/tomorrow/);
    expect(breakProblem(on(x.realm, r.day + 1), sky('otto'))).toBeNull();
    expect(x.realm.magic!.locks).toEqual([1, 0]);
  });
  it('is never the only way out: a treaty, a truce or enough trust ends it without the math', () => {
    const r = { ...on(realm('hive', {}, { trust: 2 }), OPEN + 1), towns: realm().towns.map((t, i) => (i ? { ...t, hex: { by: 'otto' as const, since: 1 } } : t)) }, cast = morning(r).realm;
    expect(onYou(cast)).toHaveLength(2);
    const calm = signTreaty(change(cast, 'otto', { trust: PEACE_NEEDS }), 'otto', false);
    expect(onYou(calm.realm)).toEqual([]);
    expect(calm.realm.movesLeft).toBe(8);
    expect(calm.more.join()).toContain('is gone');
    const war = change(cast, 'otto', { war: 50 }), truce = morning(on(makePeace(war, 'otto', false).realm, OPEN + 2));
    expect(onYou(truce.realm)).toEqual([]);
    expect(truce.news.join()).toContain('is gone');
    const gift = rivalMorning(on(sendGift({ ...cast, wood: 20 }, 'otto', 'wood', false).realm, OPEN + 2), ruler());
    expect(onYou(gift.realm)).toEqual([]);
  });
  it('needs the spell, the mana and a spell to break', () => {
    const r = cursed();
    expect(breakProblem({ ...r, magic: { ...r.magic!, known: [] } }, sky('otto'))).toMatch(/isn’t in your spellbook/);
    expect(breakProblem({ ...r, magic: { ...r.magic!, mana: 3 } }, sky('otto'))).toBe('Spellbreaker needs 14 mana, and you have 3.');
    expect(breakProblem(realm(), sky('otto'))).toMatch(/gone/);
  });
  it('breaks a charm on their town, which a promise protects, and a peaceful neighbor takes badly', () => {
    const v = rival(realm(), 'otto'), charm: Target = { kind: 'charm', id: 'otto', k: 0 }, set = (o: object) => realm('hive', {}, { towns: v.towns.map((t, k) => (k ? t : { ...t, charm: { since: 1 } })), ...o });
    expect(breakProblem(set({ peace: { from: 50, until: 90 } }), charm)).toMatch(/promised/);
    const calm = set({ trust: 5 });
    expect(breakWarning(calm, charm)).toContain('trust drops to 0');
    const x = breakSpell(calm, ruler(), charm, true);
    expect(rival(x.realm, 'otto')).toMatchObject({ trust: 0 });
    expect(rival(x.realm, 'otto').towns[0].charm).toBeUndefined();
    expect(x.lines.join()).toContain('5 − 5 = 0');
    expect(breakWarning(set({ trust: 0, war: 50 }), charm)).toBe('');
  });
  it('lifts a hex, with the work worked out', () => {
    const r = { ...cursed(), towns: cursed().towns.map((t, i) => (i ? { ...t, hex: { by: 'otto' as const, since: 1 } } : t)) }, x = breakSpell(r, ruler(), { kind: 'hex', id: 'otto', town: 1 }, true);
    expect(x.realm.towns[1].hex).toBeUndefined();
    expect(x.lines.join()).toContain('+ 2 =');
    expect(checkSums(x.lines.join('\n'))).toEqual([]);
  });
});

describe('towns that change hands leave the spells behind', () => {
  it('a captured town loses its hex, and a taken one its charm', () => {
    const r = realm('hive', { towns: realm().towns.map((t, i) => (i ? { ...t, hex: { by: 'otto' as const, since: 1 } } : t)) }, { war: 50 });
    const lost = loseTown(r, ruler(), 'otto', 1, { squirrel: 4 }).realm, held = rival(lost, 'otto').towns.at(-1)!;
    expect(held.held!.hex).toBeUndefined();
    const v = rival(r, 'otto'), won = takeTown(change(r, 'otto', { towns: v.towns.map((t) => ({ ...t, charm: { since: 1 } })) }), ruler(), 'otto', 0).realm;
    expect(Object.keys(won.towns.at(-1)!)).not.toContain('charm');
    expect(realmProblem(JSON.parse(JSON.stringify(won)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify(lost)))).toBeNull();
  });
  it('a siege against a charm plays out to the end', () => {
    const r0 = realm('hive', { army: slotsFrom({ beetle: 9 }).slots }, { war: 50 }), v = rival(r0, 'otto'), r = change(r0, 'otto', { towns: v.towns.map((t) => ({ ...t, charm: { since: 1 }, guard: 3 })) }), s = siegeOf(r, 'otto', 1);
    const o = afterSiege(r, ruler(), autoFight(siegeFight(r, ruler(), s)), s, r.towns[0]);
    expect(o.won).toBe(true);
  });
});

describe('the Olive Branch', () => {
  const known = (v: object = {}) => realm('hive', { magic: { ...realm().magic!, known: ['olive-branch'] } }, v);
  it('adds 3 trust, or mends 3 of a broken promise first', () => {
    const send = (r: Realm) => { const c = startCast(r, ruler(), 'olive-branch', 0, false); expect(c.magic!.charging!.spell).toBe('olive-branch'); return branchArrives({ ...c, magic: { ...c.magic!, charging: null, sent: true } }); };
    const x = send(known({ trust: 1 }));
    expect(rival(x.realm, 'otto')).toMatchObject({ trust: 1 + BRANCH_TRUST, branch: OPEN });
    expect(x.realm.magic!.sent).toBeUndefined();
    expect(x.news[0]).toContain('1 + 3 = 4');
    const hurt = send(known({ trust: 0, grudge: 12 }));
    expect(rival(hurt.realm, 'otto')).toMatchObject({ trust: 0, grudge: 12 - BRANCH_TRUST });
    expect(hurt.news[0]).toContain('This branch mends 3 of the hurt feelings: 12 − 3 = 9 left to mend');
    expect(checkSums([...x.news, ...hurt.news].join('\n'))).toEqual([]);
  });
  it('charges like a building and arrives with the morning', () => {
    let r = startCast(known({ trust: 1, again: { sky: 999, hex: 999, charm: 999 } }), ruler(), 'olive-branch', 0, false);
    for (let k = 0; k < 8 && rival(r, 'otto').branch === undefined; k++) r = nextDay({ ...r, monsters: [] }, ruler(), 'none').realm;
    expect(rival(r, 'otto').trust).toBe(4);
  });
  it('goes once a week, never during a war, and not where trust is full', () => {
    expect(branchProblem(known({ war: 50 }))).toMatch(/at war/);
    expect(branchProblem(known({ trust: TRUST_MOST }))).toMatch(/trusts you all the way/);
    expect(branchProblem(known({ branch: OPEN - 2 }))).toContain(`${OPEN - 2} + ${BRANCH_REST} = ${OPEN - 2 + BRANCH_REST}`);
    expect(castProblem(known({ branch: OPEN - 2 }), 'olive-branch', 0)).toBe(branchProblem(known({ branch: OPEN - 2 })));
    expect(castProblem(known(), 'olive-branch', 0)).toBeNull();
  });
});

describe('what a student is told', () => {
  it('nothing about it before its day: no spells on the Lore Tree, and the treaty’s old words', () => {
    const all = SPELLS.filter((s) => s.kind !== 'across').map((s) => s.id), r = realm('hive', { magic: { ...realm().magic!, known: all } });
    expect(researchOffers(on(r, OPEN - 1))).toEqual([]);
    expect(researchOffers(r).map((s) => s.id)).toEqual([BREAKER, 'olive-branch']);
    expect(TERMS('otto')[0]).not.toContain('spells');
    expect(TERMS('otto', true)[0]).toContain('cast spells on it');
    expect(ageOf(r)).toBe(OPEN);
  });
  it('one tip, once a spell is on them and they could break it', () => {
    const r = morning(on(realm(), OPEN + 1)).realm, tip = LESSONS.find((l) => l.id === 'breaker')!;
    expect(due(r, ruler(), 'island', new Set()).map((l) => l.id)).toContain('breaker');
    expect(tip.when(realm(), ruler())).toBe(false);
    expect(tip.done(breakSpell(r, ruler(), sky('otto'), true).realm, ruler())).toBe(true);
  });
  it('saves carry it, and a broken save is caught', () => {
    const r = morning(on(realm('hive', {}, { war: OPEN - 10 }), OPEN + 1)).realm, copy = (f: (x: Realm) => void) => { const x = JSON.parse(JSON.stringify(r)) as Realm; f(x); return realmProblem(x); };
    expect(copy(() => undefined)).toBeNull();
    expect(copy((x) => { x.rivals![0].sky = { since: -1 }; })).toBe('rivals');
    expect(copy((x) => { x.towns[0].hex = { by: 'nobody' as RivalId, since: 1 }; })).toBe('magic');
    expect(copy((x) => { x.magic!.locks = [1] as unknown as [number, number]; })).toBe('magic');
  });
});
void emptySlots; void idx;
