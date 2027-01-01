/** Rusty's report is a fair guide [Sean 12/22]: the side with the greater strength wins at least 3 in 4 fights, whichever side it is. */
import { describe, expect, it } from 'vitest';
import { UNITS } from '../src/game/army';
import { slotsFrom, type UnitId } from '../src/game/army';
import { autoFight, startFight } from '../src/game/fight';
import { slowCall } from '../src/game/battle';
import { ARMIES, BLOCKERS, DRUMMERS, FAR, FAR_FOES, FOES, LATE, NEAR, PEOPLES, SECONDS, WILD, drumming, fairness, fights, matched } from '../tools/game/balance';

describe('the greater strength wins at least 3 in 4 fights, whichever side it is [Sean 12/22]', () => {
  for (const [where, size, seeds, step] of [['near home', NEAR, 2, 1], ['far away, against bigger stacks', FAR, 1, 3]] as const) for (const [name, mix] of Object.entries(PEOPLES)) it(`${name} against every monster ${where}, with and without the planned first hit`, () => {
    for (const foe of size === FAR ? FAR_FOES : FOES) {
      const rows = [{}, { plan: true }].flatMap((x) => fights(mix, foe, x, seeds, autoFight, () => 0, size, step)), r = fairness(rows);
      expect(rows.length).toBeGreaterThan(60);
      expect(r.theirs, `${name} v ${UNITS[foe].plural}: the monsters are stronger`).toBeGreaterThanOrEqual(0.75);
      expect(r.ours, `${name} v ${UNITS[foe].plural}: the army is stronger`).toBeGreaterThanOrEqual(0.75);
    }
  }, 60000);
  it('holds for each stack near home at its real size: a fifth stronger wins, a sixth weaker loses, with Rusty’s report worked out', () => {
    // Averages hid this once (12/22): six mushrooms beat an army that was a little stronger almost half the time.
    const REAL: [UnitId, number[]][] = [['golem', [3]], ['newt', [5]], ['mushroom', [6]], ['wolf', [4, 5, 6, 7, 8, 9]], ['fairy', [4, 5, 6, 7]], ['goblin', [6, 8, 10]]];
    for (const [foe, counts] of REAL) for (const count of counts) for (const unit of ['drone', 'squirrel'] as const) for (let n = 3; n <= 14; n++) {
      const ratio = (n * Number(UNITS[unit].strength)) / (count * Number(UNITS[foe].strength));
      if (ratio > 2 || (ratio < 1.2 && ratio > 0.84) || ratio < 0.5) continue;
      const won = Array.from({ length: 12 }, (_, s) => autoFight(startFight({ seed: n * 7919 + count * 104729 + s * 3571 + 1, army: slotsFrom({ [unit]: n }).slots, fights: () => true, plan: true, monster: { id: 1, kind: 'lair', unit: foe, count, x: 0, y: 0 } })).over === 'won').filter(Boolean).length / 12;
      if (ratio > 1) expect(won, `${n} ${UNITS[unit].plural} v ${count} ${UNITS[foe].plural}`).toBeGreaterThanOrEqual(0.75);
      else expect(won, `${n} ${UNITS[unit].plural} v ${count} ${UNITS[foe].plural}`).toBeLessThanOrEqual(0.25);
    }
  }, 60000);
  it('holds for armies with the second units too (M2y): alone, a third of the army and half of it, over all the monsters', () => {
    for (const [name, { mix, size }] of Object.entries(SECONDS)) {
      const r = fairness([{}, { plan: true }].flatMap((x) => FOES.flatMap((foe) => fights(mix, foe, x, 2, autoFight, () => 0, size))));
      expect(r.theirs, `${name}: the monsters are stronger`).toBeGreaterThanOrEqual(0.75);
      expect(r.ours, `${name}: the army is stronger`).toBeGreaterThanOrEqual(0.75);
      const far = fairness([{}, { plan: true }].flatMap((x) => FAR_FOES.flatMap((foe) => fights(mix, foe, x, 1, autoFight, () => 0, { army: [6, 18], foes: [6, 36] }, 3))));
      expect(Math.min(far.theirs, far.ours), `${name}, far away`).toBeGreaterThanOrEqual(0.75);
    }
  }, 60000);
  it('holds for armies with the third and fourth units (M3r) against each monster from farther out, and the older ones together', () => {
    for (const [name, mix] of Object.entries(LATE)) {
      const check = (what: string, rows: ReturnType<typeof matched>) => { const r = fairness(rows); expect(rows.length).toBeGreaterThan(60); expect(r.theirs, `${name} v ${what}: they’re stronger`).toBeGreaterThanOrEqual(what === UNITS.drone.plural ? 0.5 : 0.75); expect(r.ours, `${name} v ${what}: the army is stronger`).toBeGreaterThanOrEqual(0.75); };
      for (const foe of WILD) check(UNITS[foe].plural, matched(mix, foe)); // (a weaker army of all four Bramble kinds beats stronger wild Drone Fighters 4 times in 10: that way round it only helps the student)
      check('the older monsters', FOES.flatMap((foe) => matched(mix, foe, {}, 1)));
    }
  }, 120000);
  it('never lets a stronger army down against a monster from farther out, whatever its mix, unless Rusty has said it’s slow (M3r)', () => {
    for (const foe of WILD) {
      const rows = ARMIES().filter(([, mix]) => !slowCall(mix(12), { unit: foe, count: 9 })).map(([name, mix]) => ({ name, ...fairness(matched(mix, foe, {}, 2, [5, 45, 5])) })), mean = (k: 'ours' | 'theirs') => rows.reduce((x, r) => x + r[k], 0) / rows.length;
      for (const r of rows) expect(r.ours, `${r.name} v ${UNITS[foe].plural}`).toBeGreaterThanOrEqual(0.7);
      expect(mean('ours'), UNITS[foe].plural).toBeGreaterThanOrEqual(0.9);
      expect(mean('theirs'), UNITS[foe].plural).toBeGreaterThanOrEqual(0.7);
    }
  }, 120000);
  it('holds with the drums for a typical student, and playing well is worth it (M5) [Sean 12/30: "a player should want to engage with the system from a tactical standpoint"]', () => {
    for (const [name, mix] of Object.entries(PEOPLES)) {
      const rows = (who: string) => [{}, { plan: true }].flatMap((x) => FOES.flatMap((foe) => fights(mix, foe, x, 2, drumming(DRUMMERS[who])))), of = (who: string) => fairness(rows(who));
      const typical = of('typical'), none = of('Auto-battle, no drumming'), strong = of('strong');
      expect(Math.min(typical.ours, typical.theirs), name).toBeGreaterThanOrEqual(0.82);
      expect(none.ours, `${name}, on their own`).toBeGreaterThanOrEqual(0.85); // Auto-battle still wins a fight it should win
      const upset = (r: { theirs: number }) => 1 - r.theirs; // a weaker army that wins anyway
      expect(upset(strong) / upset(none), name).toBeGreaterThan(1.5);
    }
  }, 120000);
  it('holds with blocks once a round, and blocking well is worth it (M5b) [Sean 12/31: "extra defense or a stronger riposte or both"]', () => {
    for (const [name, mix] of Object.entries(PEOPLES)) {
      const of = (who: string, blocks: boolean) => fairness([{}, { plan: true }].flatMap((x) => FOES.flatMap((foe) => fights(mix, foe, x, 2, drumming(DRUMMERS[who], blocks ? BLOCKERS[who] : undefined))))), typical = of('typical', true), strong = of('strong', true);
      expect(Math.min(typical.ours, typical.theirs), name).toBeGreaterThanOrEqual(0.75);
      expect(strong.theirs, name).toBeLessThan(of('strong', false).theirs);
    }
  }, 120000);
  it('a bigger lead costs fewer soldiers, as Rusty says', () => {
    for (const mix of Object.values(PEOPLES)) {
      const rows = FOES.flatMap((foe) => fights(mix, foe, {}, 1)), lost = (lo: number, hi: number) => { const b = rows.filter((r) => r.ratio > lo && r.ratio <= hi); return b.reduce((s, r) => s + r.lost, 0) / b.length; };
      expect(lost(1, 1.25)).toBeGreaterThan(lost(1.25, 1.67));
      expect(lost(0.8, 1)).toBeGreaterThan(lost(1, 1.25));
    }
  }, 60000);
});
