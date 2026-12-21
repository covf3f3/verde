/** The idle animation's timing [Sean 12/20]: which picture a waiting unit shows, from the clock alone. */
import { describe, expect, it } from 'vitest';
import { BEAT, FIDGET, idleFrame, type IdleFrame } from '../src/game/idle';

const both = { idle1: true, idle2: true };
/** Runs of the same picture over a minute: [picture, milliseconds]. */
function runs(id: number, flies: boolean, has = both): [IdleFrame, number][] {
  const out: [IdleFrame, number][] = [];
  for (let t = 0; t < 60000; t += 10) {
    const k = idleFrame(t, id, flies, has), last = out[out.length - 1];
    if (last && last[0] === k) last[1] += 10; else out.push([k, 10]);
  }
  return out;
}

describe('idle animation', () => {
  it('a flier beats its wings quickly, and the others breathe slowly', () => {
    for (const [flies, beat] of [[true, BEAT.flies], [false, BEAT.walks]] as [boolean, number][]) {
      const loop = runs(3, flies).slice(1, -1).filter(([k]) => k !== 'idle2');
      expect(loop.some(([k]) => k === 'idle1')).toBe(true);
      expect(loop.some(([k]) => k === 'stand')).toBe(true);
      for (const [, ms] of loop) expect(ms).toBeLessThanOrEqual(beat + 10);
    }
    expect(BEAT.flies).toBeLessThan(BEAT.walks / 3);
  });
  it('the fidget shows for about a second, every 6 to 11 seconds', () => {
    for (let id = 1; id <= 14; id++) {
      const all = runs(id, false).slice(1, -1), fidgets = all.filter(([k]) => k === 'idle2');
      expect(fidgets.length, `stack ${id}`).toBeGreaterThanOrEqual(4);
      expect(fidgets.length).toBeLessThanOrEqual(10);
      for (const [, ms] of fidgets) expect(Math.abs(ms - FIDGET.lasts)).toBeLessThanOrEqual(10);
    }
  });
  it('stacks keep their own time: they don’t all fidget together', () => {
    let most = 0;
    for (let t = 0; t < 60000; t += 50) most = Math.max(most, Array.from({ length: 7 }, (_, k) => idleFrame(t, k + 1, false, both)).filter((k) => k === 'idle2').length);
    expect(most).toBeLessThan(6);
  });
  it('a unit without idle pictures just stands, and one with only the loop never fidgets', () => {
    expect(runs(2, true, { idle1: false, idle2: false })).toEqual([['stand', 60000]]);
    expect(runs(2, true, { idle1: true, idle2: false }).some(([k]) => k === 'idle2')).toBe(false);
  });
});
