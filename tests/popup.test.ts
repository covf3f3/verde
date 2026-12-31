import { describe, expect, it } from 'vitest';
import { MOMENTS } from '../src/game/opening';
import { BOOK_PAINTED, BUILT, DRAWN, OPENING, POPPED, POPUP_REF, SCENES, type SceneId } from '../src/game/popscenes';
import { SPELLS } from '../src/game/spells';
import { RIVALS } from '../src/game/rivals';
import { UNITS } from '../src/game/army';
import { existsSync, readdirSync, statSync } from 'node:fs';

/** The pop-up storybook (M5) [Sean 12/30, 11:29 PM: "this folding storybook type thing where more and more layers open up to create the whole scene"]. */
describe('the pop-up book', () => {
  const DOMAINS = Object.values(RIVALS), ids = Object.keys(SCENES) as SceneId[];
  it('has five layers for every world spell’s scene, one of them its star', () => {
    for (const id of ids) {
      const layers = DRAWN[id]();
      expect(layers, id).toHaveLength(5);
      for (const x of layers) expect(x.length, id).toBeGreaterThan(80);
      expect(SCENES[id].star, id).toBeGreaterThan(0); expect(SCENES[id].star, id).toBeLessThan(5);
      expect(SCENES[id].says, id).toMatch(/^A pop-up book opens on /);
    }
  });
  it('has a scene for each of the student’s world spells and each rival’s', () => {
    expect(SPELLS.filter((s) => s.kind === 'global').length + DOMAINS.length).toBe(ids.length);
    for (const d of DOMAINS) expect(ids).toContain(d.ways.does.sky);
  });
  it('has every painted scene whole: five layers and the book, on disk, small, and pinned to a commit', () => {
    expect(POPUP_REF).toMatch(/^[0-9a-f]{40}$/); expect(BOOK_PAINTED).toBe(true);
    for (const f of ['cover', 'open', ...POPPED.flatMap((id) => [1, 2, 3, 4, 5].map((k) => `${id}-${k}`))]) { expect(existsSync(`play/popup/${f}.webp`), f).toBe(true); expect(statSync(`play/popup/${f}.webp`).size, f).toBeLessThan(220 * 1024); }
    for (const id of ids) if (SCENES[id].painted) expect(SCENES[id].painted, id).toBeLessThan(5);
  });
  it('opens on Sean’s own animation, every moment of it on the sheet, and the last one just where the open book lies (M5c)', () => {
    expect(existsSync('play/popup/opening.webp')).toBe(true); expect(statSync('play/popup/opening.webp').size).toBeLessThan(900 * 1024);
    expect(MOMENTS.length).toBeGreaterThan(28);
    for (const [sx, sy, sw, sh, , , w, h] of MOMENTS) { expect(sx + sw).toBeLessThanOrEqual(4096); expect(sy + sh).toBeLessThanOrEqual(2600); expect(Math.min(sw, sh, w, h)).toBeGreaterThan(0); }
    const [, , , , x, y, w, h] = MOMENTS.at(-1)!; for (const [got, want] of [[x, 0], [y, 0], [w, 1], [h, 1]]) expect(Math.abs(got - want)).toBeLessThan(0.035);
    expect(OPENING).toBeGreaterThan(1500); // the last page has landed before the sky spreads across it
  });
  it('is built in under six seconds', () => { expect(BUILT).toBeLessThan(6000); });
});

/** The rhythm's attacks (M5) [Sean 12/30: "two additional attack distinct animations for each unit sprite"]. */
describe('the new attack poses', () => {
  const have = readdirSync('art/units').map((f) => /^(.*)-(high1|high2|wide1|wide2|cheer)\.webp$/.exec(f)).filter((m) => !!m), units = [...new Set(have.map((m) => m![1]))];
  it('come five to a unit, for units the game has', () => {
    expect(units.length).toBeGreaterThanOrEqual(7);
    for (const u of units) { expect(Object.keys(UNITS)).toContain(u); for (const f of ['high1', 'high2', 'wide1', 'wide2', 'cheer']) expect(existsSync(`art/units/${u}-${f}.webp`), `${u} ${f}`).toBe(true); }
  });
});
