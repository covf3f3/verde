/**
 * The world map's painted land [Sean 12/21: his 18 hexes]: every look is there and small, each land's
 * ground is the color the overview map uses, looks are mixed well with the special ones rare, and the
 * map's SVG leaves the land to the canvas without losing a hex a student can tap.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { COLS, makeIsland, type Terrain, neighbors } from '../src/game/island';
import { LAIRS, type UnitId } from '../src/game/army';
import { lairHome } from '../src/game/fields';
import { TOWN_TITLES, townRank } from '../src/game/realm';
import { LOOKS, TERRAIN_COLOR, islandSvg, tileLook, townThing, type MapView } from '../src/game/scenes';
import { clearings } from '../src/game/mapground';
import { camOn, regionFor, viewOf } from '../src/game/mapview';

const ROOT = join(__dirname, '..');
const LANDS: Terrain[] = ['water', 'sand', 'grass', 'forest', 'hills', 'mountain'];
const meta = JSON.parse(readFileSync(join(ROOT, 'art/hexes/hexes.json'), 'utf8')) as { size: number; radius: number; ground: Record<Terrain, string> };
const rgb = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));

describe('painted hexes', () => {
  it('all 18 are in, each small enough to ride in the game file', () => {
    for (const t of LANDS) for (const n of [1, 2, 3]) {
      const f = join(ROOT, 'art/hexes', `${t}-${n}.webp`);
      expect(existsSync(f), f).toBe(true);
      expect(statSync(f).size, f).toBeLessThan(24 * 1024);
    }
    expect([meta.size, meta.radius]).toEqual([256, 104]);
  });
  it('each land’s painted ground matches its color on the overview map', () => {
    for (const t of LANDS) {
      const a = rgb(meta.ground[t]), b = rgb(TERRAIN_COLOR[t]);
      expect(Math.max(...a.map((v, k) => Math.abs(v - b[k]))), t).toBeLessThan(12);
    }
  });
  it('shows each look about as often as planned, with no long runs of one look', () => {
    for (const t of LANDS) {
      expect(LOOKS[t].reduce((a, b) => a + b, 0), t).toBe(100);
      const n = [0, 0, 0]; let same = 0;
      for (let i = 0; i < 20000; i++) { const k = tileLook(t, 1028, i); n[k]++; if (k === tileLook(t, 1028, i + 1)) same++; }
      n.forEach((c, k) => expect(Math.abs(c / 200 - LOOKS[t][k]), `${t} look ${k + 1}`).toBeLessThan(2));
      const chance = LOOKS[t].reduce((a, p) => a + (p / 100) ** 2, 0);
      expect(Math.abs(same / 20000 - chance), `${t}: neighbors alike`).toBeLessThan(0.03);
    }
    expect(LOOKS.water[1] + LOOKS.water[2]).toBeLessThan(15); // buoys and fish are a find
  });
  it('the same realm always shows the same looks', () => {
    for (let i = 0; i < 50; i++) expect(tileLook('grass', 7, i)).toBe(tileLook('grass', 7, i));
    expect(Array.from({ length: 40 }, (_, i) => tileLook('grass', 7, i))).not.toEqual(Array.from({ length: 40 }, (_, i) => tileLook('grass', 8, i)));
  });
});

describe('the map over the painted land', () => {
  const isl = makeIsland(1028), s = isl.start, explored = new Set<number>();
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) explored.add((s.y + y) * COLS + s.x + x);
  const view: MapView = {
    island: isl, explored, reach: new Map([[s.y * COLS + s.x + 1, 1]]), seedling: null, hero: s, sites: [{ kind: 'sawmill', x: s.x + 2, y: s.y, claimed: false }],
    monsters: [{ x: s.x - 2, y: s.y, kind: 'lair', icon: '🪨', count: 3, name: 'Rock Golems' }, { x: s.x, y: s.y + 2, kind: 'wanderer', icon: '🐺', count: 3, name: 'Thistle Wolves' }],
    towns: [], selected: s, people: 'hive',
  };
  const cam = viewOf(camOn(s)), draw = (painted: boolean) => islandSvg(view, cam, [760, 418], regionFor(cam), painted);
  it('leaves the land see-through but keeps every hex, marker and fog', () => {
    const drawn = draw(false), painted = draw(true);
    for (const what of [/class="hex /g, /class="hex walk"/g, /role="button"/g, /class="cost"/g, /class="reach"/g, /aria-hidden="true"/g, /class="foe /g, /class="herotoken/g]) {
      expect(painted.match(what)?.length, String(what)).toBe(drawn.match(what)?.length);
    }
    expect(painted).toContain('fill="transparent"');
    expect(painted).not.toContain('#2b6fae'); // the drawn sea would hide the canvas
    expect(painted).not.toContain('#93d46c');
    expect(drawn).not.toContain('transparent');
  });
  it('keeps the ground bare under a town, a resource spot or a lair, not under a wandering band', () => {
    const bare = clearings({ ...view, towns: [{ x: 5, y: 6 }] as MapView['towns'] });
    expect([...bare].sort((a, b) => a - b)).toEqual([6 * COLS + 5, s.y * COLS + s.x - 2, s.y * COLS + s.x + 2].sort((a, b) => a - b));
  });
  it('stands each painting on its hex once in the page, however often it shows, with the moves on top [Sean 12/21]', () => {
    const things = { sawmill: { src: 'SAW', w: 38, h: 40 }, quarry: { src: 'CAVE', w: 42, h: 32 }, 'unit-wolf': { src: 'WOLF', w: 30, h: 24 }, 'town-hive-3': { src: 'VILLAGE', w: 46, h: 38 } };
    const town = (dx: number, dy: number, citizens: number) => ({ x: s.x + dx, y: s.y + dy, citizens, name: 'Bee Hill' });
    const v = { ...view, things, reach: new Map([[s.y * COLS + s.x + 2, 2]]), towns: [town(-1, -2, 3), town(1, 2, 25)] as MapView['towns'],
      sites: [...view.sites, { kind: 'sawmill' as const, x: s.x - 1, y: s.y + 1, claimed: true }], monsters: view.monsters.map((m) => ({ ...m, thing: m.kind === 'lair' ? 'quarry' : 'unit-wolf' })) };
    const svg = islandSvg(v, cam, [760, 418], regionFor(cam), true);
    for (const src of ['SAW', 'CAVE', 'WOLF', 'VILLAGE']) expect(svg.split(`href="${src}"`).length - 1, src).toBe(1);
    expect(svg.split('href="#th-sawmill"').length - 1).toBe(2);
    expect(svg.lastIndexOf('class="cost"')).toBeGreaterThan(svg.lastIndexOf('#th-')); // the moves to the sawmill, over its painting
    // A Capital is drawn bigger than a Hamlet, even while they share a picture.
    const sizes = [...svg.matchAll(/scale\(([\d.]+)\)"><ellipse[^>]*\/><use href="#th-town-hive-3"/g)].map((m) => Number(m[1]));
    expect(sizes).toHaveLength(2);
    // A big town's towers reach over the two hexes behind it: the moves there are drawn over them too, once each.
    const back = neighbors(v.towns[1]).filter((n) => n.y === v.towns[1].y - 1).map((n): [number, number] => [n.y * COLS + n.x, 7]);
    expect(back).toHaveLength(2);
    const tall = islandSvg({ ...v, reach: new Map(back) }, cam, [760, 418], regionFor(cam), true);
    expect(tall.split('class="cost"').length - 1).toBe(2);
    expect(tall.indexOf('class="cost"')).toBeGreaterThan(tall.lastIndexOf('#th-town'));
    expect(Math.max(...sizes)).toBeGreaterThan(1.5 * Math.min(...sizes));
  });
  it('gives a town its rank\'s picture, or the nearest rank\'s that has one', () => {
    const t = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { src: id, w: 46, h: 38 }]));
    for (const rank of [0, 1, 2, 3, 4]) expect(townThing(t('town-hive-3'), 'hive', rank)).toBe('town-hive-3');
    const some = t('town-hive-1', 'town-hive-3', 'town-hive-5');
    expect([0, 1, 2, 3, 4].map((k) => townThing(some, 'hive', k))).toEqual(['town-hive-1', 'town-hive-1', 'town-hive-3', 'town-hive-3', 'town-hive-5']);
    expect(townThing(some, 'bramble', 2)).toBeNull();
    expect([5, 6, 9, 10, 14, 15, 19, 20, 60].map(townRank)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
  it('Sean\'s map pictures are in, one for every lair\'s home, resource spot and people', () => {
    const meta = JSON.parse(readFileSync(join(ROOT, 'art/things/things.json'), 'utf8')) as Record<string, { w: number; h: number }>;
    for (const id of ['sawmill', 'pit', ...(['hive', 'bramble'] as const).flatMap((p) => TOWN_TITLES.map((_, k) => `town-${p}-${k + 1}`)), ...LAIRS.map((l) => lairHome(l.unit as UnitId)!)]) {
      expect(meta[id], id).toBeTruthy();
      expect(existsSync(join(ROOT, 'art/things', `${id}.webp`)), id).toBe(true);
    }
    // Every rank has its own picture [Sean 12/23: five stages], and none is left over from when there were six.
    expect(Object.keys(meta).filter((id) => id.startsWith('town-'))).toHaveLength(2 * TOWN_TITLES.length);
  });
});
