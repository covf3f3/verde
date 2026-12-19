import { describe, expect, it } from 'vitest';
import { makeIsland, pathTo } from '../src/game/island';
import { MAP_H, MAP_W, hexCenter } from '../src/game/scenes';
import { VIEW_H, VIEW_W, ZOOMS, camOn, clampCam, follow, regionFor, stepTimes, viewOf } from '../src/game/mapview';

describe('the map’s camera (M1m)', () => {
  it('shows a part of the map the box’s size at each zoom, and stays on the map', () => {
    for (let z = 0; z < ZOOMS.length; z++) {
      const v = viewOf({ x: 1000, y: 800, z });
      expect([v.w * ZOOMS[z], v.h * ZOOMS[z]]).toEqual([VIEW_W, VIEW_H]);
      const corner = viewOf(clampCam({ x: -500, y: -500, z }));
      expect(corner.x).toBeGreaterThan(-50);
      expect(corner.y).toBeGreaterThan(-50);
      const far = viewOf(clampCam({ x: MAP_W + 900, y: MAP_H + 900, z }));
      expect(far.x + far.w).toBeLessThan(MAP_W + 50);
      expect(far.y + far.h).toBeLessThan(MAP_H + 50);
    }
    expect(clampCam({ x: 1000, y: 1000, z: 9 }).z).toBe(ZOOMS.length - 1);
  });

  it('centres on a hex, and follows a walker only as far as it must', () => {
    const c = camOn({ x: 70, y: 70 });
    expect([c.x, c.y]).toEqual(hexCenter({ x: 70, y: 70 }));
    expect(follow(c, hexCenter({ x: 71, y: 70 }))).toEqual(c); // still in the middle: no change
    const [fx] = hexCenter({ x: 80, y: 70 });
    const moved = follow(c, [fx, c.y]);
    expect(moved.x).toBeGreaterThan(c.x);
    const v = viewOf(moved);
    expect(fx).toBeLessThanOrEqual(v.x + v.w * 0.75 + 1e-9);
  });

  it('draws a margin around the view, and walks a little slower through forest and hills', () => {
    const v = viewOf({ x: 1000, y: 800, z: 1 }), r = regionFor(v);
    expect(r.x).toBeLessThan(v.x);
    expect(r.x + r.w).toBeGreaterThan(v.x + v.w);
    const isl = makeIsland(7), path = pathTo(isl, isl.start, { x: isl.start.x + 2, y: isl.start.y }, 8);
    const ms = stepTimes(isl, path);
    expect(ms).toHaveLength(path.length - 1);
    for (const t of ms) expect([240, 360]).toContain(t);
  });
});
