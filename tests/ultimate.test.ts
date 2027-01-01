import { readdirSync } from './pics';
import { describe, expect, it } from 'vitest';
import { UNITS, type UnitId } from '../src/game/army';
import { MOVES, endingOf, moveOf, powerNext } from '../src/game/finishers';
import { FLURRY, blowsIn, flurryMs } from '../src/game/flurry';
import { attack, startFight, type Fight } from '../src/game/fight';
import { slotsFrom } from '../src/game/army';

describe('the power fact [Sean 12/31, 10:48 AM: "should be ludicrous if possible"]', () => {
  it('every unit that can fight has a finishing move of its own', () => {
    const all = (Object.keys(UNITS) as UnitId[]).filter((u) => !UNITS[u].item); expect(Object.keys(MOVES).sort()).toEqual([...all].sort());
    expect(new Set(all.map((u) => moveOf(u).name)).size).toBe(all.length); for (const s of ['beam', 'barrage', 'crash']) expect(all.filter((u) => moveOf(u).style === s).length).toBeGreaterThan(3);
    for (const u of all) { const n = moveOf(u).name; expect(n.length, n).toBeLessThanOrEqual(28); expect(n).not.toMatch(/\d|kill|die|dead|blood|god|!$/i); }
  });
  it('has a painted close-up for every unit, and no picture under a name that would never show', () => {
    expect(readdirSync('art/ult').filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort()).toEqual(Object.keys(MOVES).sort());
  });
  it('is rare, and only ever on the beat: a lucky hit in a battle, or the one that finishes a bout in the arena [Sean 1/1, 4:11 PM]', () => {
    const outs = ['on', 'off', 'flub', 'pass'] as const, yes = [true, false];
    for (const out of outs) for (const strong of yes) for (const lucky of yes) for (const finish of yes) {
      const end = endingOf(out, { strong, lucky, finish }); if (out !== 'on' || !strong) expect(end).toBe('plain'); else expect(end).toBe(lucky || finish ? 'move' : 'flurry');
    }
    // The luck is settled before the fact is played, whatever the drums add: about 1 hit in 12, so a battle has one now and then.
    let lucky = 0; const N = 2400;
    for (let s = 1; s <= N; s++) {
      const f = startFight({ seed: s * 7919, army: slotsFrom({ badger: 5 }).slots, monster: { id: 1, kind: 'lair', unit: 'golem', count: 1, x: 0, y: 0 }, fights: () => true } as never);
      const me = f.fighters.find((x) => x.side === 'army')!, them = f.fighters.find((x) => x.side === 'foe')!, mine: Fight = { ...f, queue: [me.id, them.id], fighters: f.fighters.map((x) => (x.id === me.id ? { ...x, x: 4, y: 3 } : { ...x, x: 5, y: 3 })) };
      const of = (tenths?: number) => attack(mine, them.id, undefined, tenths).log.find((x) => x.by === me.id)?.luck ?? null, plain = of(); expect([of(2), of(-1), of(3)]).toEqual([plain, plain, plain]); if (plain === 'good') lucky++;
    }
    expect(lucky / N).toBeGreaterThan(0.06); expect(lucky / N).toBeLessThan(0.11);
  });
  it('any other one ends in a flurry: about a second, and half as long again for a whole combo', () => {
    for (const s of ['beam', 'barrage', 'crash'] as const) { expect(blowsIn(s, false)).toBe(FLURRY[s].n); expect(blowsIn(s, true)).toBeGreaterThan(FLURRY[s].n); expect(flurryMs(s, false)).toBeGreaterThan(600); expect(flurryMs(s, false)).toBeLessThan(1000); expect(flurryMs(s, true)).toBeLessThan(1500); }
  });
  it('a power fact comes every fourth in a row on the beat, on every level, or every fourth right at a pace a teacher set', () => {
    expect([0, 1, 2, 3, 4, 7].map((run) => powerNext({ run, own: [0, 0, 0] }, false))).toEqual([false, false, false, true, false, true]); expect([2, 3, 11].map((n) => powerNext({ run: 0, own: [n, 0, 0] }, true))).toEqual([false, true, true]);
  });
});
