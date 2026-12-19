/**
 * Painted art (12/19): every unit with art has all five frames and a sensible anchor; the town's
 * painted plots sit inside the scene; the title's sparkle rectangles are on the sheet.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { UNITS } from '../src/game/army';
import { PAINTED_PLOTS, PLOTS, SCENE_H, SCENE_W } from '../src/game/scenes';

const ROOT = join(__dirname, '..');
const meta = JSON.parse(readFileSync(join(ROOT, 'art/units/units.json'), 'utf8')) as Record<string, Record<string, { w: number; h: number; ax: number; ay: number; scale: number }>>;

describe('painted units', () => {
  it('the start-here units (drone, squirrel, wolf) have all five frames, each on disk and small', () => {
    for (const u of ['drone', 'squirrel', 'wolf']) {
      expect(Object.keys(meta[u]).sort()).toEqual(['flee', 'hit', 'stand', 'step', 'strike']);
      for (const f of Object.keys(meta[u])) {
        const file = join(ROOT, 'art/units', `${u}-${f}.webp`);
        expect(existsSync(file), file).toBe(true);
        expect(statSync(file).size).toBeLessThan(40 * 1024);
      }
    }
  });
  it('every painted unit is a real unit, and each frame stands on its feet: the anchor is inside the picture, at its bottom', () => {
    for (const [u, frames] of Object.entries(meta)) {
      expect(UNITS[u as keyof typeof UNITS], u).toBeTruthy();
      for (const [f, m] of Object.entries(frames)) {
        expect(m.ax, `${u}-${f}`).toBeGreaterThan(0);
        expect(m.ax).toBeLessThan(m.w);
        expect(m.ay).toBe(m.h);
        expect(m.scale).toBe(2);
        expect(Math.max(m.w, m.h) / m.scale, `${u}-${f} shown size`).toBeLessThanOrEqual(90);
      }
    }
  });
});

describe('painted scenes', () => {
  it('the painted town puts every building on the scene, each in a different place, like the coded town', () => {
    expect(Object.keys(PAINTED_PLOTS).sort()).toEqual(Object.keys(PLOTS).sort());
    const seen = new Set<string>();
    for (const [x, y] of Object.values(PAINTED_PLOTS)) {
      expect(x).toBeGreaterThan(100); expect(x).toBeLessThan(SCENE_W - 100);
      expect(y).toBeGreaterThan(150); expect(y).toBeLessThanOrEqual(SCENE_H - 30);
      seen.add(`${x},${y}`);
    }
    expect(seen.size).toBe(5);
  });
  it('the backgrounds are on disk, and the sparkle rectangles sit on the sheet', () => {
    for (const f of ['art/battle/meadow.webp', 'art/towns/hive.webp', 'art/title/title.webp', 'art/title/sparkles.png']) expect(existsSync(join(ROOT, f)), f).toBe(true);
    const rects = JSON.parse(readFileSync(join(ROOT, 'art/title/sparkles.json'), 'utf8')) as Record<string, number[]>;
    expect(Object.keys(rects).length).toBe(16);
    for (const [k, [x, y, w, h]] of Object.entries(rects)) { expect(x + w, k).toBeLessThanOrEqual(313); expect(y + h, k).toBeLessThanOrEqual(313); expect(w * h).toBeGreaterThan(0); }
  });
});
