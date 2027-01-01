import { describe, expect, it } from 'vitest';
import { ARENA_GAMES, BLOW, FIGHTERS, RANKS, TIERS, arenaGames, arenaProblem, bandOf, boutTakes, farOf, fighterAt, newArena, noteLevel, noteRound, pickFighter, pickLevel, practiceCarts, practiceFight, rightBack, riposteBout, roundsOf, runWords, strikeBout, tierOf, unitAt, wonBout, type Bout, type Rank } from '../src/game/arena';
import { CHALLENGERS, levelAt, meet, onBeatButOne, spell, startsFor } from '../src/game/challengers';
import { PLAYERS, cleared } from '../tools/game/run';
import { FOE_COUNTS } from '../src/game/arenafoes';
import { TRAINS, UNITS, countsOf, type UnitId } from '../src/game/army';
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
    let r = met; for (const g of ARENA_GAMES) r = noteRound(r, g, DAY, g === 'jam' ? 1850 : 0);
    const { arena, ...rest } = r, { arena: _none, ...was } = met; expect(rest).toEqual(was); expect(roundsOf(r)).toBe(5); expect(arena!.days).toBe(1);
    const x = practiceCarts(met, 1, 0, []); expect([x.realm.gold, x.realm.insight, x.realm.plans!.cart]).toEqual([met.gold, met.insight, met.plans!.cart]);
    expect(noteRound(r, 'pins', '2027-01-12').arena!.days).toBe(2);
  });
  it('the four levels are the people’s own four units, each harder than the last', () => {
    for (const people of ['hive', 'bramble'] as const) expect([1, 2, 3, 4].map((l) => unitAt({ people }, l as Rank))).toEqual(TRAINS[people].slice(0, 4));
    RANKS.forEach((L, k) => { const was = RANKS[k - 1]; if (!was) return; expect(L.strength.cmp(was.strength)).toBe(1); expect(LEVELS[L.beat].ms).toBeLessThan(LEVELS[was.beat].ms); });
  });
  it('a practice battle is easy at level 1 and close at level 4, for both peoples', () => {
    for (const people of ['hive', 'bramble'] as const) {
      const rate = ([1, 2, 3, 4] as Rank[]).map((lv) => { let won = 0; const n = 90; for (let s = 1; s <= n; s++) { const p = practiceFight(unitAt({ people }, lv), lv, s * 7919); expect(Object.keys(countsOf(p.army))).toEqual([unitAt({ people }, lv)]); expect(p.monster.count).toBeGreaterThan(0); if (autoFight(startFight({ seed: s * 31, army: p.army, monster: p.monster, fights: () => true })).over === 'won') won++; } return won / n; });
      expect(rate[0], people).toBeGreaterThan(0.95); expect(rate[1], people).toBeGreaterThan(0.8); expect(rate[2], people).toBeGreaterThan(0.6); expect(rate[3], people).toBeGreaterThan(0.4); expect(rate[3], people).toBeLessThan(rate[0]);
    }
    for (const L of RANKS) for (const u of L.foes) expect(UNITS[u]).toBeTruthy();
  });
  it('a run keeps the highest level won, each way, its own top three scores, and what was perfect (M5e)', () => {
    const level = (r: Realm, n: number, x: Partial<Parameters<typeof noteLevel>[1]> = {}) => noteLevel(r, { n, own: false, won: true, rank: 0, clean: false, sweet: false, ...x });
    let r = level(level(met, 1, { clean: true, sweet: true, rank: 2 }), 2); expect([r.arena!.far, r.arena!.clean, r.arena!.sweet, r.arena!.rank, farOf(r.arena)]).toEqual([[2, 0], 1, [1], 2, 2]);
    r = level(r, 3, { won: false, clean: false, rank: 1 }); expect([farOf(r.arena), r.arena!.rank]).toEqual([2, 2]); // one that got away
    r = level(level(r, 4, { own: true }), 1, { sweet: true }); expect([r.arena!.far, r.arena!.sweet, farOf(r.arena)]).toEqual([[2, 4], [1], 4]);
    r = [1850, 900, 4000, 2000].reduce((x, n) => noteRound(x, 'jam', DAY, n), r); expect([r.arena!.high, r.arena!.n.jam, r.arena!.days]).toEqual([[4000, 2000, 1850], 4, 1]);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull(); expect(farOf(undefined)).toBe(0); expect(farOf(newArena())).toBe(0);
    for (const bad of [{ far: [1] }, { far: [1, -2] }, { high: [1, 2, 3, 4] }, { rank: 5 }, { sweet: [0] }, { sweet: 'all' }]) expect(arenaProblem({ ...r.arena, ...bad }), JSON.stringify(bad)).toBe(true);
  });
  it('says how a run went, next to nobody but the student’s own record', () => {
    expect(runWords(3, 0, ['on', 'off', 'flub'], false)).toEqual(['You won level 3!', '2 of 3 right, and 1 of them on the beat.']);
    expect(runWords(5, 3, ['on', 'on', 'on'], false)).toEqual(['You won level 5, your farthest yet!', '3 of 3 right, and all 3 on the beat.']);
    expect(runWords(2, 6, ['on', 'flub'], true)).toEqual(['You won level 2.', '1 of 2 right. Your farthest is level 6.']);
    expect(runWords(0, 0, ['flub'], false)[0]).toBe('That one got away, and everyone shook hands.'); expect(runWords(0, 2, ['on'], false, 4)[0]).toBe('You stopped partway through level 4.'); expect(runWords(5, 2, ['on'], false, 6)[0]).toBe('You won level 5, your farthest yet!');
  });
  it('the challengers come weakest first, from the Grumpy Mushroom to the Hydra, and then around again as champions [Sean 12/31, 8:46 PM]', () => {
    expect([CHALLENGERS[0], CHALLENGERS[8]]).toEqual(['mushroom', 'hydra']); const str = (u: UnitId) => Number(UNITS[u].strength); for (let k = 1; k < 8; k++) expect(str(CHALLENGERS[k]), CHALLENGERS[k]).toBeGreaterThanOrEqual(str(CHALLENGERS[k - 1]));
    expect([1, 9, 10, 18, 19, 28, 37, 64].map((n) => levelAt(n).name)).toEqual(['Grumpy Mushroom', 'Hydra', 'Champion Grumpy Mushroom', 'Champion Hydra', 'Grand Champion Grumpy Mushroom', 'Legendary Grumpy Mushroom', 'Legendary Grumpy Mushroom', 'Legendary Grumpy Mushroom']);
    for (let n = 2; n <= 60; n++) { const a = levelAt(n - 1), b = levelAt(n); expect(b.foeMax, `level ${n}`).toBeGreaterThanOrEqual(a.foeMax); expect(b.facts).toBeGreaterThanOrEqual(a.facts); expect(b.blocks).toBeGreaterThanOrEqual(a.blocks); expect(LEVELS[b.beat].ms).toBeLessThanOrEqual(LEVELS[a.beat].ms); }
    expect(levelAt(200).facts).toBeLessThanOrEqual(20); // a bout never turns into a marathon
    expect([0, 2, 3, 6, 8, 9].map(startsFor)).toEqual([[1], [1], [1, 4], [1, 4, 7], [1, 4, 7], [1, 4, 7, 10]]);
  });
  it('asks for more as it goes: combo strings from level 6, and from 9 on a block in every line', () => {
    for (let n = 1; n <= 40; n++) { const { lines, facts, blocks } = levelAt(n), all = spell(lines);
      expect([all.length, all.filter((c) => c === 'f').length]).toEqual([facts, blocks]); expect(blocks).toBeGreaterThan(0); expect(all.at(-1), `level ${n}`).toBe('M'); // the last word is the student's, a power fact
      for (const l of lines) { expect(l, `level ${n}`).not.toMatch(/ff|f$|s.*s/); expect(l).toMatch(/^[mMfs]+$/); } // never two of theirs in a row, a line never ends on one, and one string a line
      expect(lines.some((l) => l.includes('s')), `level ${n}`).toBe(n >= 6); if (n >= 9) expect(lines.every((l) => l.includes('f'))).toBe(true); }
  });
  const on = (c: string): boolean => c === 'f', bout = (n: number, own: boolean, how: (k: number, foe: boolean) => Outcome): Bout => { const L = levelAt(n, own); return spell(L.lines).reduce((b, c, k) => { const o = how(k, on(c)); b = strikeBout(b, o, on(c)); return on(c) && (o === 'on' || o === 'off') ? riposteBout(b, how(k, false)) : b; }, meet(L)); };
  it('one miss alone never ends a run, at any level [Sean 12/31, 3:07 PM], and it can be lost', () => {
    for (let n = 1; n <= 80; n++) for (const own of [false, true]) { const all = spell(levelAt(n).lines);
      for (let miss = -1; miss < all.length; miss++) expect(wonBout(bout(n, own, (k) => (k === miss ? 'flub' : 'on'))), `level ${n}, a miss at fact ${miss + 1}`).toBe(true);
      expect(wonBout(bout(n, own, () => 'flub'))).toBe(false); expect(wonBout(bout(n, own, (_, foe) => (foe ? 'on' : 'flub')))).toBe(false); }
    for (let n = 1; n <= 3; n++) expect(wonBout(bout(n, false, (_, foe) => (foe ? 'pass' : 'off'))), `level ${n}: right at any speed`).toBe(true); // right is plenty at first
    for (let n = 1; n <= 7; n++) for (let miss = -1; miss < levelAt(n).facts; miss++) expect(wonBout(bout(n, false, (k) => (k === miss ? 'flub' : 'off'))), `level ${n}, slow, a miss at fact ${miss + 1}`).toBe(true); // and through level 7 a miss costs nothing at any speed, for a student who blocks
    expect(wonBout(bout(8, false, () => 'off'))).toBe(false); expect(wonBout(bout(9, false, () => 'off'))).toBe(false); expect(wonBout(bout(9, false, (_, foe) => (foe ? 'pass' : 'on')))).toBe(false); // the Hydra takes the beat, and the blocks
    expect(onBeatButOne(['m', 'mfm', 'M'])).toBeGreaterThan(levelAt(1).foeMax);
  });
  it('has its wall about where Sean asked: level 9 or so is as far as anyone gets without practicing', () => {
    const mid = (k: string) => cleared(PLAYERS[k], 600)[300], past = (k: string) => cleared(PLAYERS[k], 600).filter((x) => x >= 9).length / 600;
    expect(mid('just starting')).toBeGreaterThanOrEqual(1); expect(cleared(PLAYERS['just starting'], 600).filter((x) => x >= 1).length / 600).toBeGreaterThan(0.7); // the first one is there to be won
    expect(mid('a typical student')).toBeGreaterThanOrEqual(4); expect(past('a typical student')).toBeLessThan(0.02);
    expect(mid('a strong one, no practice here')).toBeLessThan(9); expect(past('a strong one, no practice here')).toBeLessThan(0.25);
    expect(mid('practiced')).toBeGreaterThan(9); expect(mid('very practiced')).toBeGreaterThan(mid('practiced')); expect(cleared(PLAYERS['very practiced'], 600)[599]).toBeLessThan(100);
    expect(past('own pace, typical')).toBeLessThan(0.2); expect(mid('own pace, typical')).toBeGreaterThanOrEqual(4);
  });
  it('counts blows one at a time: a hit, a block, a riposte, and what each takes', () => {
    const at1 = meet(levelAt(1)), play = (xs: Outcome[]) => xs.reduce((b, o) => strikeBout(b, o), at1);
    expect(play(['on', 'on', 'on']).run).toBe(3); expect(play(['on', 'on', 'off']).run).toBe(0); expect(play(['on', 'flub'])).toMatchObject({ run: 0, me: at1.me - 1 });
    expect(strikeBout(at1, 'off', true)).toEqual(at1); // a plain block: nobody loses anything
    expect(boutTakes({ ...at1, me: 1 }, false, 'Goblin')).toMatch(/^The Goblin was still standing\. Hits on the beat take more/); expect(boutTakes({ ...at1, me: 1 }, true, 'Goblin')).not.toMatch(/beat/); expect(boutTakes({ ...at1, me: 0 }, false, 'Hydra')).toMatch(/^The Hydra got too many hits in\./);
  });
  it('has a rank that goes up to SSS for blocks answered on the beat, and only ever says something good [Sean 12/31, 3:46 PM]', () => {
    type Turn = [Outcome, (boolean | 'back')?]; const at1 = meet(levelAt(9)), go = (outs: Turn[], n = 9) => outs.reduce((b, [o, f]) => (f === 'back' ? riposteBout(b, o) : strikeBout(b, o, f)), meet(levelAt(n)));
    expect(TIERS.map((t) => t.name)).toEqual(['', 'A', 'S', 'SS', 'SSS']); expect([0, 2, 3, 5, 8, 11, 40].map(tierOf)).toEqual([0, 0, 1, 2, 3, 4, 4]);
    const b = go([['on'], ['on', true]]); expect(rightBack(b, 'on')).toBe(true); expect(rightBack(b, 'off')).toBe(false); expect(rightBack(go([['on'], ['off', true]]), 'on')).toBe(false);
    expect(go([['on'], ['on', true], ['on', 'back'], ['on']])).toMatchObject({ heat: 5, run: 3, top: 2 }); // the first back and forth is an S
    expect(go([['on'], ['on', true], ['flub', 'back']])).toMatchObject({ heat: 2, me: at1.me, foe: at1.foe - BLOW.on, ready: false }); // a riposte that goes wrong costs nothing
    expect(at1.foe - go([['off', true], ['off', 'back']]).foe).toBe(BLOW.off); // after any block, right off the beat still hits back
    expect(go([['on'], ['on', true], ['on', 'back'], ['on'], ['off']])).toMatchObject({ heat: 5, run: 0 }); // right off the beat keeps it
    expect(go([['on'], ['on', true], ['on', 'back'], ['on'], ['pass', true]])).toMatchObject({ heat: 0, top: 2 }); // a hit that gets through starts it over, and the best is remembered
    for (let n = 1; n <= 20; n++) { const L = levelAt(n), turns = spell(L.lines), top = go(turns.flatMap((c): Turn[] => (c === 'f' ? [['on', true], ['on', 'back']] : [['on']])), n).top; expect(top, `level ${n}`).toBeGreaterThanOrEqual(n < 3 ? 2 : 4); } // S is there from the first bout, and SSS from the third
    const at = (outs: Turn[]) => { const x = go(outs), y = strikeBout(x, 'on'); return x.foe - y.foe; }; expect(at([])).toBe(BLOW.on); expect(at([['on'], ['on', true], ['on', 'back'], ['on'], ['on']])).toBe(BLOW.on + 1); // and from S up a hit takes more
  });
  it('pays in trophies', () => {
    const r = { ...met, arena: { ...newArena(), n: { jam: 3, battle: 1, potion: 1, stall: 1, pins: 1 }, far: [9, 0] as [number, number], days: 3 } }, got = award(r, 5).trophies!;
    for (const id of ['warm-up', 'back-again', 'every-game', 'second-row', 'front-row', 'center-stage']) expect(got, id).toHaveProperty(id);
  });
  it('with every arena trophy, any unit can be the fighter, the Fire Wyrm and the Hydra too [Sean 12/31, 8:49 AM]', () => {
    expect(FIGHTERS).toEqual(expect.arrayContaining(['wyrm', 'hydra', 'goblin', 'treant', 'drone'])); expect(FIGHTERS.some((u) => UNITS[u].item)).toBe(false);
    for (const u of FIGHTERS) { expect(FOE_COUNTS[u], u).toHaveLength(4); for (const lv of [1, 2, 3, 4] as Rank[]) { expect(bandOf(u, lv)).toBeGreaterThan(0); expect(FOE_COUNTS[u]![lv - 1].every((n) => Number.isInteger(n) && n > 0), `${u} ${lv}`).toBe(true); } }
    const some = { ...met, arena: { ...newArena(), n: { jam: 3, battle: 1, potion: 1, stall: 1, pins: 1 }, far: [8, 0] as [number, number], days: 3 } }, all = { ...some, arena: { ...some.arena, far: [9, 0] as [number, number] } };
    expect([arenaDone(met), arenaDone(award(some, 5)), arenaDone(award(all, 5))]).toEqual([false, false, true]);
    expect(pickFighter(all, 'wyrm').arena!.pick).toBeUndefined(); // not before it's earned
    const open = { ...all, arena: { ...all.arena, any: true as const } }, w = pickFighter(open, 'wyrm');
    expect([fighterAt(w, ruler, 1), fighterAt(w, ruler, 4), fighterAt(pickFighter(w, undefined), ruler, 1)]).toEqual(['wyrm', 'wyrm', unitAt(ruler, 1)]);
    expect(countsOf(practiceFight('wyrm', 4, 9).army)).toEqual({ wyrm: bandOf('wyrm', 4) }); expect(realmProblem(JSON.parse(JSON.stringify(w)))).toBeNull();
    expect(arenaProblem({ ...w.arena, pick: 'starsteel' })).toBe(true); expect(arenaProblem({ ...newArena(), pick: 'wyrm' })).toBe(true);
  });
  it('its save is checked', () => {
    const r = pickLevel(noteRound(met, 'jam', DAY, 900), 3); expect(r.arena!.level).toBe(3);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    for (const bad of [null, {}, { ...r.arena, level: 5 }, { ...r.arena, best: [[0, 0]] }, { ...r.arena, best: [[9, 0], [0, 0], [0, 0], [0, 0]] }, { ...r.arena, n: { chess: 1 } }]) expect(arenaProblem(bad)).toBe(true);
  });
});
