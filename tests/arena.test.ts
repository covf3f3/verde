import { describe, expect, it } from 'vitest';
import { ARENA_GAMES, FIGHTERS, RANKS, arenaGames, arenaProblem, bandOf, fighterAt, jamWords, newArena, noteRound, pickFighter, pickLevel, practiceCarts, practiceFight, roundsOf, unitAt, type Rank, BLOW, TIERS, bestRight, boutTakes, rightBack, riposteBout, tierOf, startBout, strikeBout, wonBout } from '../src/game/arena';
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
    let r = met; for (const g of ARENA_GAMES) r = noteRound(r, g, DAY, g === 'jam' ? { level: 1, right: 5, on: 4, own: false, won: true } : undefined);
    const { arena, ...rest } = r, { arena: _none, ...was } = met; expect(rest).toEqual(was); expect(roundsOf(r)).toBe(5); expect(arena!.days).toBe(1);
    const x = practiceCarts(met, 1, 0, []); expect([x.realm.gold, x.realm.insight, x.realm.plans!.cart]).toEqual([met.gold, met.insight, met.plans!.cart]);
    expect(noteRound(r, 'pins', '2027-01-12').arena!.days).toBe(2);
  });
  it('the four levels are the people’s own four units, each harder than the last', () => {
    for (const people of ['hive', 'bramble'] as const) expect([1, 2, 3, 4].map((l) => unitAt({ people }, l as Rank))).toEqual(TRAINS[people].slice(0, 4));
    RANKS.forEach((L, k) => { const was = RANKS[k - 1]; expect(L.blocks / L.facts).toBeGreaterThan(0.2); expect(L.blocks / L.facts).toBeLessThan(0.34); if (!was) return; expect(L.facts).toBeGreaterThan(was.facts); expect(L.strength.cmp(was.strength)).toBe(1); expect(LEVELS[L.beat].ms).toBeLessThan(LEVELS[was.beat].ms); });
  });
  it('a practice battle is easy at level 1 and close at level 4, for both peoples', () => {
    for (const people of ['hive', 'bramble'] as const) {
      const rate = ([1, 2, 3, 4] as Rank[]).map((lv) => { let won = 0; const n = 90; for (let s = 1; s <= n; s++) { const p = practiceFight(unitAt({ people }, lv), lv, s * 7919); expect(Object.keys(countsOf(p.army))).toEqual([unitAt({ people }, lv)]); expect(p.monster.count).toBeGreaterThan(0); if (autoFight(startFight({ seed: s * 31, army: p.army, monster: p.monster, fights: () => true })).over === 'won') won++; } return won / n; });
      expect(rate[0], people).toBeGreaterThan(0.95); expect(rate[1], people).toBeGreaterThan(0.8); expect(rate[2], people).toBeGreaterThan(0.6); expect(rate[3], people).toBeGreaterThan(0.4); expect(rate[3], people).toBeLessThan(rate[0]);
    }
    for (const L of RANKS) for (const u of L.foes) expect(UNITS[u]).toBeTruthy();
  });
  it('a jam keeps two records for each level, right and on the beat, and says which is which (M5b)', () => {
    let r = noteRound(met, 'jam', DAY, { level: 2, right: 9, on: 6, own: false, won: true });
    expect([r.arena!.best[1], bestRight(r.arena, 2), r.arena!.top]).toEqual([[6, 0], 9, 2]);
    r = noteRound(r, 'jam', DAY, { level: 2, right: 8, on: 7, own: false, won: false }); expect([r.arena!.best[1], bestRight(r.arena, 2)]).toEqual([[7, 0], 9]); // each keeps its own
    r = { ...r, arena: { ...r.arena!, best: [[0, 0], [6, 0], [0, 0], [0, 0]] } };
    r = noteRound(r, 'jam', DAY, { level: 1, right: 4, on: 4, own: true, won: false }); expect([r.arena!.best, r.arena!.top]).toEqual([[[0, 4], [6, 0], [0, 0], [0, 0]], 2]);
    expect(noteRound(r, 'jam', DAY).arena!.best).toEqual(r.arena!.best); // one that was stopped
    expect(noteRound(met, 'jam', DAY, { level: 1, right: 8, on: 8, own: false, won: true }).arena!.clean).toBe(1); expect(noteRound(met, 'jam', DAY, { level: 1, right: 7, on: 7, own: false, won: true }).arena!.clean).toBeUndefined(); // without a hit
    const old = { ...newArena(), best: [[5, 0], [0, 0], [0, 0], [0, 0]] as [number, number][] }; expect([bestRight(old, 1), arenaProblem(old)]).toEqual([5, false]); // a save from before M5b: what was on the beat was right
    const none = { right: 0, on: 0 }, was = { right: 9, on: 9 }, ten: Outcome[] = [...Array(4).fill('on'), ...Array(6).fill('off')];
    expect(jamWords(['on', 'off', 'flub'], false, none, true)).toBe('2 of 3 right, and 1 of them on the beat. That’s your first record to beat.');
    expect(jamWords(ten, false, was, true)).toBe('10 of 10 right, and 4 of them on the beat. New record: 10 right!'); // it once said "Your best is 9."
    expect(jamWords(ten, false, { right: 10, on: 9 }, true)).toBe('10 of 10 right, and 4 of them on the beat. Your records: 10 right, and 9 on the beat.');
    expect(jamWords(ten, false, { right: 9, on: 3 }, true)).toMatch(/New record: 10 right, and 4 on the beat!$/);
    expect(jamWords(['on', 'on'], true, { right: 1, on: 0 }, false)).toBe('2 of 2 right.'); expect(jamWords(['on', 'pass', 'on'], true, { right: 3, on: 0 }, true)).toBe('2 of 3 right. Your record is 3 right.');
  });
  it('is a bout: one miss never costs it, at any speed, and never blocking doesn’t either [Sean 12/31, 3:07 PM]', () => {
    const play = (lv: Rank, mine: Outcome[], theirs: Outcome[] = []) => theirs.reduce((b, o) => (o === 'on' || o === 'off' ? riposteBout(strikeBout(b, o, true), o) : strikeBout(b, o, true)), mine.reduce((b, o) => strikeBout(b, o), startBout(lv))), row = (on: number, off: number, miss = 0): Outcome[] => [...Array(on).fill('on'), ...Array(off).fill('off'), ...Array(miss).fill('flub')];
    for (const lv of [1, 2, 3, 4] as Rank[]) {
      const { facts, blocks } = RANKS[lv - 1], n = facts - blocks, none = Array<Outcome>(blocks).fill('pass'), all = Array<Outcome>(blocks).fill('on');
      expect(wonBout(play(lv, row(0, n - 1, 1), none)), `${lv}: slow, one miss, nothing blocked`).toBe(true);
      expect(wonBout(play(lv, row(0, n - 2, 2), none)), `${lv}: slow, two misses, nothing blocked`).toBe(false); // so it can be lost
      expect(wonBout(play(lv, row(0, n - 2, 2), all)), `${lv}: blocks on the beat make up for one`).toBe(true);
      expect(wonBout(play(lv, row(n, 0), none))).toBe(true); expect(wonBout(play(lv, row(0, 0, n), all))).toBe(false);
      for (let on = 0; on <= n; on++) for (let off = 0; on + off <= n; off++) for (let up = 0; up <= blocks; up++) { // whatever order it comes in, the rank only ever helps
        const b = play(lv, row(on, off, n - on - off), [...Array(up).fill('on'), ...Array(blocks - up).fill('pass')]), alive = n - on - off + blocks - up < blocks + 2, plain = on * BLOW.on + off * BLOW.off + up * BLOW.on >= BLOW.off * (n - 1);
        expect(b.me > 0).toBe(alive); if (plain && alive) expect(wonBout(b)).toBe(true); if (!alive) expect(wonBout(b)).toBe(false);
      }
      // What shares a line: every fact is there once, the other side never goes twice in a row, and the student has the last word on every line.
      const all1 = RANKS[lv - 1].lines.join('').replace(/s/g, 'mmM'); expect([all1.replace(/f/g, '').length, all1.replace(/[^f]/g, '').length]).toEqual([n, blocks]); expect(all1).toMatch(/M$/);
      for (const l of RANKS[lv - 1].lines) { expect(l).not.toMatch(/ff|f$/); } expect(RANKS[lv - 1].lines.filter((l) => /mfm/i.test(l)).length).toBeGreaterThanOrEqual(2);
    }
    expect(play(1, ['on', 'on', 'on']).run).toBe(3); expect(play(1, ['on', 'on', 'off']).run).toBe(0); expect(play(1, ['on', 'flub'])).toMatchObject({ run: 0, me: 3 });
    expect(strikeBout(startBout(1), 'off', true)).toEqual(startBout(1)); // a plain block: nobody loses anything
    expect(boutTakes(play(1, row(0, 3, 3)), false)).toBe('One miss never costs you a bout. A hit on the beat takes more.'); expect(boutTakes(play(1, row(0, 3, 3)), true)).toBe('One miss never costs you a bout.'); expect(boutTakes(play(1, row(4, 0, 2), ['pass', 'pass']), false)).toMatch(/^Too many hits got through/);
  });
  it('has a rank that goes up to SSS for blocks answered on the beat, and only ever says something good [Sean 12/31, 3:46 PM]', () => {
    type Turn = [Outcome, (boolean | 'back')?]; const go = (outs: Turn[], lv: Rank = 1) => outs.reduce((b, [o, f]) => (f === 'back' ? riposteBout(b, o) : strikeBout(b, o, f)), startBout(lv));
    expect(TIERS.map((t) => t.name)).toEqual(['', 'A', 'S', 'SS', 'SSS']); expect([0, 2, 3, 5, 8, 11, 40].map(tierOf)).toEqual([0, 0, 1, 2, 3, 4, 4]);
    const b = go([['on'], ['on', true]]); expect(rightBack(b, 'on')).toBe(true); expect(rightBack(b, 'off')).toBe(false); expect(rightBack(go([['on'], ['off', true]]), 'on')).toBe(false);
    expect(go([['on'], ['on', true], ['on', 'back'], ['on']])).toMatchObject({ heat: 5, run: 3, top: 2 }); // the first back and forth is an S
    expect(go([['on'], ['on', true], ['flub', 'back']])).toMatchObject({ heat: 2, me: startBout(1).me, foe: startBout(1).foe - BLOW.on, ready: false }); // a riposte that goes wrong costs nothing
    expect(startBout(1).foe - go([['off', true], ['off', 'back']]).foe).toBe(BLOW.off); // after any block, right off the beat still hits back
    expect(go([['on'], ['on', true], ['on', 'back'], ['on'], ['off']])).toMatchObject({ heat: 5, run: 0 }); // right off the beat keeps it
    expect(go([['on'], ['on', true], ['on', 'back'], ['on'], ['pass', true]])).toMatchObject({ heat: 0, top: 2 }); // a hit that gets through starts it over, and the best is remembered
    for (const lv of [1, 2, 3, 4] as Rank[]) { // every level can reach SSS, and at level 1 it takes both blocks
      const turns = [...RANKS[lv - 1].lines.join('').replace(/s/g, 'mmM')]; expect(go(turns.flatMap((c): Turn[] => (c === 'f' ? [['on', true], ['on', 'back']] : [['on']])), lv).top).toBe(4);
      if (lv === 1) expect(go(turns.map((c) => [c === 'f' ? 'pass' : 'on', c === 'f']), lv).top).toBeLessThan(2);
    }
    const at = (outs: Turn[]) => { const x = go(outs, 4), y = strikeBout(x, 'on'); return x.foe - y.foe; }; expect(at([])).toBe(BLOW.on); expect(at([['on'], ['on', true], ['on', 'back'], ['on'], ['on']])).toBe(BLOW.on + 1); // and from S up a hit takes more
    const r = noteRound(noteRound(met, 'jam', DAY, { level: 1, right: 8, on: 8, own: false, won: true, tier: 4, score: 6525 }), 'jam', DAY, { level: 1, right: 6, on: 2, own: false, won: false, tier: 1, score: 1200 }); expect(r.arena!.tiers).toEqual([4, 0, 0, 0]); expect(r.arena!.scores).toEqual([[6525, 1200], [], [], []]);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull(); expect(arenaProblem({ ...r.arena, tiers: [5, 0, 0, 0] })).toBe(true); expect(arenaProblem({ ...r.arena, scores: [[1, 2, 3, 4], [], [], []] })).toBe(true);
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
    const r = pickLevel(noteRound(met, 'jam', DAY, { level: 4, right: 15, on: 15, own: false, won: true }), 3); expect(r.arena!.level).toBe(3);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    for (const bad of [null, {}, { ...r.arena, level: 5 }, { ...r.arena, best: [[0, 0]] }, { ...r.arena, best: [[9, 0], [0, 0], [0, 0], [0, 0]] }, { ...r.arena, n: { chess: 1 } }]) expect(arenaProblem(bad)).toBe(true);
  });
});
