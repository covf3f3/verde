import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CUES, type Cue } from '../src/game/cues';
import { LINE, POTION, RHYTHM, POPUP } from '../tools/sfx/cuetakes';

/** The minigames' sounds (M4f) [Sean 12/30, 6:16 PM]. */
const lasts = (c: Cue) => Math.max(...(c.notes ?? []).map((n) => n[1]), ...(c.slides ?? []).map((s) => s.at + s.len), ...(c.air ?? []).map((s) => s.at + s.len), ...(c.clips ?? []).map((x) => x.at ?? 0), 0);

describe('the minigames’ sounds', () => {
  const rows = [...LINE, ...POTION, ...RHYTHM, ...POPUP];
  it('has a cue for each moment, and the board’s first take is the one the game plays', () => {
    expect(rows.map((r) => r.id).sort()).toEqual(Object.keys(CUES).sort());
    for (const r of rows) { expect(r.takes[0].cue, r.id).toBe(CUES[r.id]); expect(r.takes).toHaveLength(4); }
  });
  it('plays only clips that are in the game file, and none runs long', () => {
    for (const [id, c] of Object.entries(CUES)) { for (const k of c.clips ?? []) expect(existsSync(`art/sfx/${k.clip}.ogg`), `${id}: ${k.clip}`).toBe(true); expect(lasts(c), id).toBeLessThan(1); }
    expect(lasts(CUES.pin)).toBeLessThan(0.3); // it answers a finger, so it's over before the next one
  });
});
