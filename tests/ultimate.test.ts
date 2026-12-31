import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNITS, type UnitId } from '../src/game/army';
import { MOVES, moveOf, powerNext } from '../src/game/finishers';

describe('the power fact [Sean 12/31, 10:48 AM: "should be ludicrous if possible"]', () => {
  it('every unit that can fight has a finishing move of its own', () => {
    const all = (Object.keys(UNITS) as UnitId[]).filter((u) => !UNITS[u].item); expect(Object.keys(MOVES).sort()).toEqual([...all].sort());
    expect(new Set(all.map((u) => moveOf(u).name)).size).toBe(all.length); for (const s of ['beam', 'barrage', 'crash']) expect(all.filter((u) => moveOf(u).style === s).length).toBeGreaterThan(3);
    for (const u of all) { const n = moveOf(u).name; expect(n.length, n).toBeLessThanOrEqual(28); expect(n).not.toMatch(/\d|kill|die|dead|blood|god|!$/i); }
  });
  it('has a painted close-up for every unit, and no picture under a name that would never show', () => {
    expect(readdirSync('art/ult').filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort()).toEqual(Object.keys(MOVES).sort());
  });
  it('comes every fourth in a row on the beat, on every level, or every fourth right at a pace a teacher set', () => {
    expect([0, 1, 2, 3, 4, 7].map((run) => powerNext({ run, own: [0, 0, 0] }, false))).toEqual([false, false, false, true, false, true]); expect([2, 3, 11].map((n) => powerNext({ run: 0, own: [n, 0, 0] }, true))).toEqual([false, true, true]);
  });
});
