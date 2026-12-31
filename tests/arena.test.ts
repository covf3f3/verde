import { describe, expect, it } from 'vitest';
import { ARENA_GAMES, FIGHTERS, RANKS, arenaGames, arenaProblem, bandOf, fighterAt, jamWords, newArena, noteRound, pickFighter, pickLevel, practiceCarts, practiceFight, roundsOf, unitAt, type Rank, BLOW, boutTakes, startBout, strikeBout, wonBout } from '../src/game/arena';
import { FOE_COUNTS } from '../src/game/arenafoes';
import { TRAINS, UNITS, countsOf } from '../src/game/army';
import { LEVELS } from '../src/game/beat';
import { newFacts, type Outcome } from '../src/game/facts';
import { autoFight, startFight } from '../src/game/fight';
import { newPins } from '../src/game/pins';
import { newPlans } from '../src/game/plans';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { arenaDone, award } from '../src/game/trophies';
import { ruler } from '../tools/launcher/fake_google';

/** The practice arena (M5) [Sean 12/31, 2:12, 2:28 and 2:29 AM]. */
const base = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow'), DAY = '2027-01-11';
const met: Realm = { ...base, facts: newFacts(), pins: { ...newPins(1), n: 3 }, plans: { ...newPlans(), read: [1, 0], cart: { day: 1, gold: false } } };

describe('the practice arena', () => {
  it('has only the games a student has met, and not the ones a teacher turned off', () => {
    expect(arenaGames(base)).toEqual([]); expect(arenaGames({ ...base, facts: newFacts() })).toEqual(['jam', 'battle']); expect(arenaGames(met)).toEqual(ARENA_GAMES);
    expect(arenaGames({ ...met, teacher: { ...met.teacher, noPlans: true, noPins: true } })).toEqual(['jam', 'battle']);
  });
  it('a round changes nothing in the realm but its own record: no gold, no goods, no day, no Insight', () => {
    let r = met; for (const g of ARENA_GAMES) r = noteRound(r, g, DAY, g === 'jam' ? { level: 1, right: 5, own: false, won: true } : undefined);
    const { arena, ...rest } = r, { arena: _none, ...was } = met; expect(rest).toEqual(was); expect(roundsOf(r)).toBe(5); expect(arena!.days).toBe(1);
    const x = practiceCarts(met, 1, 0, []); expect([x.realm.gold, x.realm.insight, x.realm.plans!.cart]).toEqual([met.gold, met.insight, met.plans!.cart]);
    expect(noteRound(r, 'pins', '2027-01-12').arena!.days).toBe(2);
  });
  it('the four levels are the people’s own four units, each harder than the last', () => {
    for (const people of ['hive', 'bramble'] as const) expect([1, 2, 3, 4].map((l) => unitAt({ people }, l as Rank))).toEqual(TRAINS[people].slice(0, 4));
    RANKS.forEach((L, k) => { const was = RANKS[k - 1]; expect(L.clear / L.facts).toBeGreaterThanOrEqual(0.75); if (!was) return; expect(L.facts).toBeGreaterThan(was.facts); expect(L.strength.cmp(was.strength)).toBe(1); expect(LEVELS[L.beat].ms).toBeLessThan(LEVELS[was.beat].ms); });
  });
  it('a practice battle is easy at level 1 and close at level 4, for both peoples', () => {
    for (const people of ['hive', 'bramble'] as const) {
      const rate = ([1, 2, 3, 4] as Rank[]).map((lv) => { let won = 0; const n = 90; for (let s = 1; s <= n; s++) { const p = practiceFight(unitAt({ people }, lv), lv, s * 7919); expect(Object.keys(countsOf(p.army))).toEqual([unitAt({ people }, lv)]); expect(p.monster.count).toBeGreaterThan(0); if (autoFight(startFight({ seed: s * 31, army: p.army, monster: p.monster, fights: () => true })).over === 'won') won++; } return won / n; });
      expect(rate[0], people).toBeGreaterThan(0.95); expect(rate[1], people).toBeGreaterThan(0.8); expect(rate[2], people).toBeGreaterThan(0.6); expect(rate[3], people).toBeGreaterThan(0.4); expect(rate[3], people).toBeLessThan(rate[0]);
    }
    for (const L of RANKS) for (const u of L.foes) expect(UNITS[u]).toBeTruthy();
  });
  it('a jam keeps a best for each level and each way of playing, and a level is won by winning its bout', () => {
    let r = noteRound(met, 'jam', DAY, { level: 2, right: 6, own: false, won: true });
    expect([r.arena!.best[1], r.arena!.top]).toEqual([[6, 0], 2]);
    r = noteRound(r, 'jam', DAY, { level: 1, right: 4, own: true, won: false }); expect([r.arena!.best, r.arena!.top]).toEqual([[[0, 4], [6, 0], [0, 0], [0, 0]], 2]);
    expect(noteRound(r, 'jam', DAY).arena!.best).toEqual(r.arena!.best); // one that was stopped
    expect(jamWords(['on', 'off', 'flub'], false, 0, true)).toBe('2 of 3 right, and 1 of them on the beat. That’s your first best to beat.');
    expect(jamWords(['on', 'on'], true, 1, false)).toBe('2 of 2 right.');
  });
  it('is a bout: on the beat hits harder, every right number counts, and all of the facts are played [Sean 12/31, 9:59 AM]', () => {
    const play = (lv: Rank, outs: Outcome[]) => outs.reduce(strikeBout, startBout(lv)), row = (on: number, off: number, miss = 0): Outcome[] => [...Array(on).fill('on'), ...Array(off).fill('off'), ...Array(miss).fill('flub')];
    for (const lv of [1, 2, 3, 4] as Rank[]) {
      const { facts, clear } = RANKS[lv - 1];
      expect(wonBout(play(lv, row(clear, 0, facts - clear))), `${lv}: ${clear} on the beat`).toBe(true); expect(wonBout(play(lv, row(clear - 1, 0, facts - clear + 1)))).toBe(false);
      expect(wonBout(play(lv, row(0, facts))), `${lv}: slow and right`).toBe(true); expect(wonBout(play(lv, row(0, facts - 1, 1)))).toBe(false); // and what the end of a round says is true
      for (let on = 0; on <= facts; on++) for (let off = 0; on + off <= facts; off++) { const b = play(lv, row(on, off, facts - on - off)); expect(wonBout(b)).toBe(on * BLOW.on + off * BLOW.off >= BLOW.off * facts); if (wonBout(b)) expect(b.me).toBeGreaterThan(0); } // whoever's out of health has lost
    }
    expect(play(1, ['on', 'on', 'on']).run).toBe(3); expect(play(1, ['on', 'on', 'off']).run).toBe(0); expect(play(1, ['on', 'flub'])).toMatchObject({ run: 0, me: 2 });
    expect(boutTakes(1, false)).toBe('6 on the beat wins it. So does getting all 8 right, at any speed.'); expect(boutTakes(2, true)).toBe('8 of 10 right wins it.');
  });
  it('pays in trophies', () => {
    const r = { ...met, arena: { ...newArena(), n: { jam: 3, battle: 1, potion: 1, stall: 1, pins: 1 }, top: 4 as const, days: 3 } }, got = award(r, 5).trophies!;
    for (const id of ['warm-up', 'back-again', 'every-game', 'second-row', 'front-row', 'center-stage']) expect(got, id).toHaveProperty(id);
  });
  it('with every arena trophy, any unit can be the fighter, the Fire Wyrm and the Hydra too [Sean 12/31, 8:49 AM]', () => {
    expect(FIGHTERS).toEqual(expect.arrayContaining(['wyrm', 'hydra', 'goblin', 'treant', 'drone'])); expect(FIGHTERS.some((u) => UNITS[u].item)).toBe(false);
    for (const u of FIGHTERS) { expect(FOE_COUNTS[u], u).toHaveLength(4); for (const lv of [1, 2, 3, 4] as Rank[]) { expect(bandOf(u, lv)).toBeGreaterThan(0); expect(FOE_COUNTS[u]![lv - 1].every((n) => Number.isInteger(n) && n > 0), `${u} ${lv}`).toBe(true); } }
    const some = { ...met, arena: { ...newArena(), n: { jam: 3, battle: 1, potion: 1, stall: 1, pins: 1 }, top: 3 as const, days: 3 } }, all = { ...some, arena: { ...some.arena, top: 4 as const } };
    expect([arenaDone(met), arenaDone(award(some, 5)), arenaDone(award(all, 5))]).toEqual([false, false, true]);
    expect(pickFighter(all, 'wyrm').arena!.pick).toBeUndefined(); // not before it's earned
    const open = { ...all, arena: { ...all.arena, any: true as const } }, w = pickFighter(open, 'wyrm');
    expect([fighterAt(w, ruler, 1), fighterAt(w, ruler, 4), fighterAt(pickFighter(w, undefined), ruler, 1)]).toEqual(['wyrm', 'wyrm', unitAt(ruler, 1)]);
    expect(countsOf(practiceFight('wyrm', 4, 9).army)).toEqual({ wyrm: bandOf('wyrm', 4) }); expect(realmProblem(JSON.parse(JSON.stringify(w)))).toBeNull();
    expect(arenaProblem({ ...w.arena, pick: 'starsteel' })).toBe(true); expect(arenaProblem({ ...newArena(), pick: 'wyrm' })).toBe(true);
  });
  it('its save is checked', () => {
    const r = pickLevel(noteRound(met, 'jam', DAY, { level: 4, right: 15, own: false, won: true }), 3); expect(r.arena!.level).toBe(3);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    for (const bad of [null, {}, { ...r.arena, level: 5 }, { ...r.arena, best: [[0, 0]] }, { ...r.arena, best: [[9, 0], [0, 0], [0, 0], [0, 0]] }, { ...r.arena, n: { chess: 1 } }]) expect(arenaProblem(bad)).toBe(true);
  });
});
