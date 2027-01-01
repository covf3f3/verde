/** The spellbook's pictures (M4e): the page that turns, and a ribbon for every kind of spell. */
import { readFileSync } from 'node:fs';
import { existsSync } from './pics';
import { describe, expect, it } from 'vitest';
import { SPELLS } from '../src/game/spells';
import type { BookArt } from '../src/game/bookview';

const meta = JSON.parse(readFileSync('art/book/book.json', 'utf8')) as BookArt;
describe('the spellbook’s pictures (M4e) [Sean 12/30: "an animated spell book turning"]', () => {
  it('has the page at 28 moments, from the right side to the left', () => {
    expect(meta.frames.length).toBe(28);
    for (const [x, y, w, h, bx, by, bw, bh] of meta.frames) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(2048);
      expect(Math.min(w, h, bw, bh)).toBeGreaterThan(0);
      expect(bx).toBeGreaterThan(0); expect(bx + bw).toBeLessThan(1);
      expect(by).toBeGreaterThan(-0.45); // it rises over the book, and stays on the canvas above it
    }
    expect(meta.frames[0][4]).toBeGreaterThan(0.45); // it starts on the right page
    expect(meta.frames[27][4] + meta.frames[27][6]).toBeLessThan(0.55); // and lands on the left one
  });
  it('knows which part of the page still faces up while it lifts, and that part only gets smaller', () => {
    expect(meta.fronts.length).toBe(11);
    const area = (p: [number, number][]) => Math.abs(p.reduce((n, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return n + x * b - a * y; }, 0) / 2), all = meta.fronts.map(area);
    expect(all[0]).toBeGreaterThan(0.3);
    expect(all[10]).toBeLessThan(0.12);
    for (let i = 4; i < 11; i += 1) expect(all[i]).toBeLessThan(all[i - 1]);
  });
  it('has a ribbon for every kind of spell', () => {
    for (const kind of new Set(SPELLS.map((s) => s.kind))) expect(existsSync(`art/book/ribbon-${kind}.webp`), kind).toBe(true);
  });
});
