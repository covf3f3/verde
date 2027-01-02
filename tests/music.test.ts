import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BATTLE_TRACKS, BED, nextBattle } from '../src/game/music';
import { rng } from '../src/math/rng';

/** The practice arena's music (M5f) [Sean 1/1, 10:11 AM: "We can just cycle through the combat tracks that we currently have"]. */
beforeAll(() => { vi.stubGlobal('localStorage', { getItem: () => 'off', setItem: () => undefined }); vi.stubGlobal('window', globalThis.window ?? {}); }); // music off: only the picking is tested here, and the playthrough listens
describe('the arena’s music', () => {
  it('goes through all five battle tracks before any comes again, and never plays one twice in a row', () => {
    const g = rng(7), got = Array.from({ length: 60 }, () => nextBattle(() => g.int(0, 9999) / 10000)), n = BATTLE_TRACKS.length; expect(n).toBe(5);
    for (let i = 0; i < got.length; i += n) expect([...got.slice(i, i + n)].sort(), `round ${i / n + 1}`).toEqual([...BATTLE_TRACKS].sort());
    for (let i = 1; i < got.length; i++) expect(got[i]).not.toBe(got[i - 1]);
    expect(new Set(Array.from({ length: 12 }, (_, i) => got.slice(i * n, i * n + n).join())).size).toBeGreaterThan(6); // and not in the same order every time
  });
  it('steps back for the drums without going away', () => { expect(BED).toBeGreaterThan(0.3); expect(BED).toBeLessThan(0.5); });
});
