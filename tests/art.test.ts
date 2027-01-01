/**
 * Painted art (12/19): every unit with art has all five frames and a sensible anchor; the town's
 * painted plots sit inside the scene; the title's sparkle rectangles are on the sheet; the town's
 * painted buildings line up with their stages and stand on their plots, inside the scene.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { existsSync, statSync } from './pics';
import { join } from 'node:path';
import { LAIRS, UNITS, type UnitId } from '../src/game/army';
import { FIELDS, fieldFor } from '../src/game/fields';
import { KEEPSAKES } from '../src/game/rewards';
import { KEEPSAKE_SPOTS, LAWN, PAINTED_COTTAGES, PAINTED_LOTS, PAINTED_WALKERS, PLOTS, SCENE_H, SCENE_W, stageAt, townSvg, type Pic, type TownPaint } from '../src/game/scenes';
import { WALL_RISE } from '../src/game/ramparts';
import { shownAt, type BuildingId, type Town } from '../src/game/realm';
import { Q } from '../src/math/rational';
import { folkPic } from '../src/game/art';
import { SONG_IDS } from '../src/game/songs';
import { SCHOOL_COLOR } from '../src/game/spells';
import { TREE_AGES } from '../src/game/magic';
import { RIVALS } from '../src/game/rivals';
import { unitSvg } from '../src/game/unitart';

const ROOT = join(__dirname, '..');
const meta = JSON.parse(readFileSync(join(ROOT, 'art/units/units.json'), 'utf8')) as Record<string, Record<string, { w: number; h: number; ax: number; ay: number; scale: number }>>;

describe('painted units', () => {
  it('every unit has all seven pictures, and five more for the rhythm, each on disk and small', () => {
    expect(Object.keys(meta).sort()).toEqual(Object.keys(UNITS).filter((u) => !UNITS[u as keyof typeof UNITS].item).sort());
    for (const u of Object.keys(meta)) {
      const more = ['high1', 'high2', 'wide1', 'wide2', 'cheer'], guard = ['guard2', 'guard3'], frames = Object.keys(meta[u]); // the two extra attacks and the cheer come all together (M5)
      expect(frames.filter((f) => !more.includes(f) && !guard.includes(f)).sort(), u).toEqual(['flee', 'hit', 'idle1', 'idle2', 'stand', 'step', 'strike']);
      expect(more.filter((f) => frames.includes(f)).length, `${u}’s new poses`).toBe(more.length); // the monsters', too, since 12/31
      expect(guard.filter((f) => frames.includes(f)).length, `${u}’s guard`).toBe(2); // holding, and hitting back (M5b)
      for (const f of Object.keys(meta[u])) {
        const file = join(ROOT, 'art/units', `${u}-${f}.webp`);
        expect(existsSync(file), file).toBe(true);
        expect(statSync(file).size).toBeLessThan(40 * 1024);
      }
    }
    const led = Object.entries(UNITS).filter(([, u]) => !u.item && (u.people || u.joins || u.summoned || u.trick === 'fireball')).map(([id]) => id); // everyone who can fight on the student's side plays the drums [Sean 12/31]
    for (const u of led) expect(Object.keys(meta[u]), u).toContain('cheer');
  });
  it('idle pictures share their stand’s size and feet, so they swap without a jump [Sean 12/20]', () => {
    let n = 0;
    for (const [u, frames] of Object.entries(meta)) for (const f of ['idle1', 'idle2'] as const) {
      const m = (frames as Record<string, { w: number; h: number; ax: number; ay: number }>)[f], s = frames.stand;
      if (!m) continue;
      n++;
      expect(existsSync(join(ROOT, 'art/units', `${u}-${f}.webp`))).toBe(true);
      expect(Math.abs((m.h - m.ay) - (s.h - s.ay)), `${u}-${f} feet`).toBeLessThanOrEqual(6);
      if (f === 'idle1') expect(Math.abs(m.h - s.h) / s.h, `${u} breath`).toBeLessThan(0.12);
    }
    expect(n).toBe(2 * Object.keys(meta).length);
  });
  it('units are sized as the story has them: a towering treant, a tiny pixie', () => {
    const tall = (u: string) => meta[u].stand.h;
    expect(tall('treant')).toBeGreaterThan(tall('spirit-bear'));
    expect(tall('spirit-bear')).toBeGreaterThan(tall('squirrel'));
    expect(tall('dragonling')).toBeGreaterThan(tall('goblin'));
    expect(tall('goblin')).toBeGreaterThan(tall('pixie'));
    expect(tall('golem')).toBeGreaterThan(tall('mushroom') * 1.3);
  });
  it('every painted unit is a real unit, and each frame stands on its feet: the anchor is inside the picture, at its bottom', () => {
    for (const [u, frames] of Object.entries(meta)) {
      expect(UNITS[u as keyof typeof UNITS], u).toBeTruthy();
      for (const [f, m] of Object.entries(frames)) {
        expect(m.ax, `${u}-${f}`).toBeGreaterThan(0);
        expect(m.ax).toBeLessThan(m.w);
        // A stand stands on its bottom edge (a glow may reach a little lower); other poses keep its feet, so a leap or a crouch is a little off it.
        if (f === 'stand') expect(m.h - m.ay, `${u} stand`).toBeLessThanOrEqual(8);
        expect(Math.abs(m.ay - m.h) / m.h, `${u}-${f} feet`).toBeLessThan(f === 'flee' || f === 'high2' || UNITS[u as keyof typeof UNITS].flies ? 0.32 : 0.15); // running away is a leap, and so is a high strike, and a flier's height is part of its pose
        expect(m.scale).toBe(2);
        expect(m.h / m.scale, `${u}-${f} shown height`).toBeLessThanOrEqual(114); // the top row's headroom (fightview.ts, TOP)
        expect(m.w / m.scale, `${u}-${f} shown width`).toBeLessThanOrEqual(130);
      }
    }
  });
});

describe('battlefields [Sean 12/21]', () => {
  it('all nine are in, and small enough to ride in the game file', () => {
    for (const f of FIELDS) {
      const file = join(ROOT, 'art/battle', `${f}.webp`);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, f).toBeLessThan(130 * 1024);
    }
  });
  it('a wandering band fights on the land it stands on', () => {
    const on = (land: string) => fieldFor({ kind: 'wanderer', unit: 'wolf' }, land);
    expect(['grass', 'forest', 'hills', 'sand', 'mountain'].map(on)).toEqual(['meadow', 'forest', 'hills', 'beach', 'mountain']);
  });
  it('every kind of lair has a battlefield of its own, whatever land it stands on', () => {
    const homes = LAIRS.map((l) => fieldFor({ kind: 'lair', unit: l.unit as UnitId }, 'grass'));
    expect(new Set(homes).size).toBe(LAIRS.length);
    for (const f of homes) expect(['quarry', 'pond', 'ring', 'camp']).toContain(f);
    expect(fieldFor({ kind: 'lair', unit: 'golem' }, 'hills')).toBe('quarry');
    expect(fieldFor({ kind: 'wanderer', unit: 'golem' }, 'hills')).toBe('hills');
  });
});

describe('painted scenes', () => {
  const LOTS = Object.values(LAWN).flat();
  it('the open lawn has twelve lots besides the Town Hall, each its own place on the scene [Sean 12/21]', () => {
    expect(LOTS).toHaveLength(12);
    expect(new Set(LOTS.map((l) => `${l.x},${l.y}`)).size).toBe(12);
    for (const { x, y, k } of [...LOTS, PAINTED_LOTS.hall]) {
      expect(x - 72 * k).toBeGreaterThanOrEqual(0); expect(x + 72 * k).toBeLessThanOrEqual(SCENE_W);
      expect(y).toBeGreaterThan(150); expect(y).toBeLessThanOrEqual(SCENE_H - 34); // room for the tag under it
      expect(k).toBeGreaterThan(0.7); expect(k).toBeLessThanOrEqual(1);
    }
  });
  it('every building has its own lot; the coded town places the same buildings', () => {
    expect(Object.keys(PAINTED_LOTS).sort()).toEqual(Object.keys(PLOTS).sort());
    const mine = Object.entries(PAINTED_LOTS).filter(([k]) => k !== 'hall').map(([, l]) => l);
    const own = [PAINTED_LOTS.tower, PAINTED_LOTS.palace, PAINTED_LOTS.wall]; // the wizard's hill, and the palace over the rooftops (M2w)
    for (const l of mine) if (!own.includes(l)) expect(LOTS.map(({ x, y, k }) => ({ x, y, k })), 'one of the lawn’s spots (its sign may stand a little to the side, M3i)').toContainEqual({ x: l.x, y: l.y, k: l.k });
    expect(LOTS.some((l) => l !== PAINTED_LOTS.palace && l.x === PAINTED_LOTS.palace.x && mine.includes(l))).toBe(false);
    expect(new Set(mine).size).toBe(mine.length);
  });
  it('no citizen on the road covers another, or stands under a building\'s name', () => {
    for (const [i, [x, y]] of PAINTED_WALKERS.entries()) {
      expect(y + 6).toBeLessThanOrEqual(SCENE_H);
      for (const [x2, y2] of PAINTED_WALKERS.slice(i + 1)) expect(Math.abs(x - x2) >= 38 || Math.abs(y - y2) >= 46, `${x},${y} and ${x2},${y2}`).toBe(true);
      expect(Math.abs(x - PAINTED_LOTS.hall.x) > 62 || y - 40 > PAINTED_LOTS.hall.y + 34, `${x},${y}`).toBe(true); // the Town Hall's tag
    }
  });
  it('the backgrounds are on disk, and the sparkle rectangles sit on the sheet', () => {
    for (const f of ['art/battle/meadow.webp', 'art/towns/hive.webp', 'art/towns/bramble.webp', 'art/title/title.webp', 'art/title/sparkles.png']) expect(existsSync(join(ROOT, f)), f).toBe(true);
    const rects = JSON.parse(readFileSync(join(ROOT, 'art/title/sparkles.json'), 'utf8')) as Record<string, number[]>;
    expect(Object.keys(rects).length).toBe(16);
    for (const [k, [x, y, w, h]] of Object.entries(rects)) { expect(x + w, k).toBeLessThanOrEqual(313); expect(y + h, k).toBeLessThanOrEqual(313); expect(w * h).toBeGreaterThan(0); }
  });
});

describe('the painted townsfolk [Sean 12/23]', () => {
  const fmeta = JSON.parse(readFileSync(join(ROOT, 'art/folk/folk.json'), 'utf8')) as Record<string, { w: number; h: number; ax: number; ay: number; scale: number }>;
  it('both peoples’ four jobs are in, one look for each job, two pictures each, small, and about one height', () => {
    expect(Object.keys(fmeta).sort()).toEqual(['bramble-banjo', 'bramble-citizen', 'bramble-farmer', 'bramble-laborer', 'hive-citizen', 'hive-dancer', 'hive-farmer', 'hive-laborer']);
    for (const [who, m] of Object.entries(fmeta)) {
      for (const n of [1, 2]) { const f = join(ROOT, 'art/folk', `${who}-${n}.webp`); expect(existsSync(f), f).toBe(true); expect(statSync(f).size).toBeLessThan(16 * 1024); }
      expect(m.ay / m.scale, who).toBeGreaterThan(43); expect(m.ay / m.scale, who).toBeLessThan(50); // from the top of the box down to the feet: under the Town Hall's name, over the row in front
      expect(m.w / m.scale, who).toBeLessThan(48); // hardly wider than the 42 between two citizens
    }
  });
  it('a job shows its own people’s picture, and with no picture the coded drawing stays', () => {
    const m = { w: 120, h: 138, ax: 60, ay: 138, scale: 3 }, names = ['hive-citizen', 'hive-dancer', 'bramble-banjo'];
    (globalThis as { window?: unknown }).window = { VERDE_ART: { size: [1, 1], rulers: {}, folk: { meta: Object.fromEntries(names.map((n) => [n, m])), images: Object.fromEntries(names.flatMap((n) => [[`${n}-1`, `${n}1`], [`${n}-2`, `${n}2`]])) } } };
    expect(folkPic('hive', null)).toEqual({ who: 'hive-citizen', src: ['hive-citizen1', 'hive-citizen2'], w: 40, h: 46, ax: 20, ay: 46 });
    expect([folkPic('hive', 'entertainer')!.who, folkPic('bramble', 'entertainer')!.who]).toEqual(['hive-dancer', 'bramble-banjo']);
    expect([folkPic('hive', 'farmer'), folkPic('bramble', null)]).toEqual([null, null]);
    delete (globalThis as { window?: unknown }).window;
  });
});

const bmeta = JSON.parse(readFileSync(join(ROOT, 'art/buildings/buildings.json'), 'utf8')) as Record<string, { w: number; h: number; ax: number; ay: number; scale: number }>;

describe('painted buildings [Sean 12/19]', () => {
  it('Sean\'s buildings are in for both peoples: the hall, a cottage, the farm, lumber camp, quarry and market, and the Drone Nest and Acorn Drey', () => {
    for (const k of ['hive-hall', 'hive-cottage', ...['farm', 'lumber', 'quarry', 'market', 'dwelling'].flatMap((b) => ['', '-1', '-2', '-3'].map((n) => `hive-${b}${n}`)),
      'bramble-hall', 'bramble-cottage', ...['farm', 'lumber', 'quarry', 'dwelling'].flatMap((b) => ['', '-1', '-2', '-3'].map((n) => `bramble-${b}${n}`)), 'bramble-market', 'bramble-market-1', 'bramble-market-3']) {
      expect(bmeta[k], k).toBeTruthy();
      const file = join(ROOT, 'art/buildings', `${k}.webp`);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(60 * 1024);
    }
    for (const e of ['forest', 'hills', 'sea']) expect(existsSync(join(ROOT, 'art/edges', `${e}.webp`)), e).toBe(true); // the Hive's
    for (const p of ['hive', 'bramble']) { expect(statSync(join(ROOT, 'art/emblems', `${p}.webp`)).size).toBeLessThan(40 * 1024); for (const b of ['hall2', 'hall3', 'hall4', 'dwelling2']) for (const n of [1, 2]) expect(bmeta[`${p}-${b}-${n}`], `${p}-${b}-${n}`).toBeTruthy(); }
    for (const e of ['forest', 'hills', 'sea']) expect(existsSync(join(ROOT, 'art/edges', `bramble-${e}.webp`)), e).toBe(true); // the Bramble's own [Sean 12/28]
  });
  it('a building\'s stages share one size and anchor, so they line up as one fades into the next', () => {
    for (const [k, m] of Object.entries(bmeta)) {
      const st = /^(.*)-([123])$/.exec(k);
      expect(m.scale).toBe(1.5);
      if (st && /hall[234]|dwelling2/.test(st[1])) { // the work between two levels (12/28): each picture has its own edges, and its feet where the building's are
        expect(m.ay, k).toBeGreaterThan(m.h * 0.84); expect(m.ay, k).toBeLessThanOrEqual(m.h + 1.5);
        expect(Math.abs(m.ax - m.w / 2), k).toBeLessThan(m.w / 8);
        expect(m.w, k).toBeLessThan(bmeta[st[1]].w * 1.12);
        continue;
      }
      if (st) expect(m, k).toEqual(bmeta[st[1]]);
      expect(m.ay).toBe(m.h);
      expect(Math.abs(m.ax - m.w / 2), k).toBeLessThan(m.w / 8); // the middle of the finished picture: a stage's scaffolding can stick out to one side (12/24)
      expect(m.scale).toBe(1.5);
    }
  });
  it('each painted building stands on its lot inside the scene, at every level, with room above for the rise a wall gives the town', () => {
    for (const [k, m] of Object.entries(bmeta)) {
      const id = k.split('-')[1].replace(/\d$/, ''); // a higher level stands where the first one did
      if (id === 'cottage') continue;
      const lot = PAINTED_LOTS[id as BuildingId], { x, y, k: size } = { ...lot, ...lot.pic };
      const left = x - (size * m.ax) / m.scale, top = y - (size * m.ay) / m.scale;
      expect(left, k).toBeGreaterThanOrEqual(0);
      expect(left + (size * m.w) / m.scale, k).toBeLessThanOrEqual(SCENE_W);
      expect(top, k).toBeGreaterThanOrEqual(WALL_RISE);
    }
  });
  it('a building going up shows its foundation, then its frame, then nearly done, by thirds of its work', () => {
    const at = (n: number, d: number) => stageAt(shownAt(Q.int(n).div(Q.int(d))));
    expect([at(0, 3), at(1, 4), at(1, 3), at(1, 2), at(2, 3), at(9, 10), at(1, 1)]).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
});

describe('the painted town', () => {
  const pic = (src: string): Pic => ({ src, w: 100, h: 80, ax: 50, ay: 80 });
  const paint: TownPaint = {
    backdrop: 'BACK', edges: { forest: 'FOREST', hills: 'HILLS', sea: 'SEA' },
    pic: (id, stage) => (id === 'farm' ? pic(`FARM${stage ?? ''}`) : id === 'hall' || id === 'lumber' || id === 'cottage' ? (stage ? null : pic(id.toUpperCase())) : null),
  };
  const town = (built: BuildingId[]) => ({ name: 'Clover Hollow', x: 0, y: 0, founded: 1, citizens: 6, built, jobs: {}, recruits: 3, garrison: [] }) as unknown as Town;
  const view = (over: object) => ({ town: town(['hall']), people: 'hive' as const, forest: false, hills: false, coast: false, rising: [] as BuildingId[], scaffolds: [] as BuildingId[], keepsakes: [], paint, ...over });
  it('lays what lies beyond the town over its horizon, the sea last, so trees and hills stand on its far shore', () => {
    expect(townSvg(view({})).match(/data-edge="(\w+)"/g)).toBeNull();
    const svg = townSvg(view({ forest: true, hills: true, coast: true }));
    expect(svg.match(/data-edge="(\w+)"/g)).toEqual(['data-edge="forest"', 'data-edge="hills"', 'data-edge="sea"']);
    expect(svg.indexOf('BACK')).toBeLessThan(svg.indexOf('FOREST'));
  });
  it('draws painted buildings and cottages, back to front, and keeps the coded drawing for one with no painting yet', () => {
    const svg = townSvg(view({ town: town(['hall', 'quarry', 'lumber']) }));
    expect(svg).toContain('href="HALL"');
    expect(svg.match(/href="COTTAGE"/g)?.length).toBe(3); // 6 citizens: three homes
    expect(svg).toContain('data-built="quarry"');
    expect(svg).toContain('class="bld quarry"');
    const order = ['lumber', 'hall', 'quarry'].map((b) => svg.indexOf(`data-built="${b}"`)); // the back row, the hall, the front row
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
  it('a building missing its middle picture shows the one before it for that stage, and still fades through its stages', () => {
    const svg = townSvg(view({ rising: ['farm'], scaffolds: ['farm'], paint: { ...paint, pic: (id: BuildingId | 'cottage', n?: 1 | 2 | 3) => (id === 'farm' && n === 2 ? null : paint.pic(id, n)) } }));
    expect(svg).toMatch(/class="rising staged" data-b="farm"/);
    expect(svg.match(/href="FARM1"/g)?.length).toBe(2);
    expect(svg).not.toContain('href="FARM2"');
  });
  it('a building growing to its next level shows its painting for that part of the work, or the nearest one there is, instead of the drawn timber (M3y) [Sean 12/28]', () => {
    const grows = (have: string[], hallStage: 1 | 2 | 3) => townSvg(view({ scaffolds: ['hall'], rising: ['hall'], hallStage, paint: { ...paint, pic: (id: string, n?: 1 | 2 | 3) => (have.includes(`${id}-${n}`) ? pic(`${id}-${n}`) : paint.pic(id as BuildingId, n)) } }));
    expect(grows(['hall2-2'], 1)).toContain('href="hall2-2"');
    expect(grows(['hall2-2'], 1)).not.toContain('halltimber');
    expect([1, 2, 3].map((n) => /href="(hall2-\d)"/.exec(grows(['hall2-1', 'hall2-2', 'hall2-3'], n as 1 | 2 | 3))?.[1])).toEqual(['hall2-1', 'hall2-2', 'hall2-3']);
    expect(grows([], 2)).toContain('halltimber');
    expect(townSvg(view({ paint: { ...paint, pic: (id: string, n?: 1 | 2 | 3) => (id === 'hall2' ? pic('hall2-2') : paint.pic(id as BuildingId, n)) } }))).not.toContain('hall2-2'); // nothing going up
  });
  it('a farm going up has its four stages ready to fade; a lumber camp with only its finished painting fills in pixel by pixel', () => {
    const svg = townSvg(view({ rising: ['farm', 'lumber'], scaffolds: ['farm', 'lumber'] }));
    expect(svg).toMatch(/class="rising staged" data-b="farm"/);
    for (const s of ['FARM1', 'FARM2', 'FARM3', 'FARM']) expect(svg).toContain(`href="${s}"`);
    expect(svg).toContain('id="rv-lumber"');
    expect(svg).not.toContain('id="rv-farm"');
    expect(svg).not.toContain('class="bld works"'); // no coded scaffolding over a painting
  });
});

describe('the last of the pictures (M3j) [Sean 12/24]', () => {
  const size = (file: string) => statSync(join(ROOT, file)).size;
  it('the Lore Tree has a picture for every age, with a place at its top for the bud, and a flower for every school', () => {
    const lore = JSON.parse(readFileSync(join(ROOT, 'art/lore/lore.json'), 'utf8')) as Record<string, { w: number; h: number; tip?: [number, number] }>;
    const trees = TREE_AGES.map((_, k) => `tree-${k + 1}`);
    expect(Object.keys(lore).sort()).toEqual([...trees, 'bud', 'bud-open', ...Object.keys(SCHOOL_COLOR)].sort());
    for (const [id, m] of Object.entries(lore)) expect(size(`art/lore/${id}.webp`), id).toBeLessThan((m.tip ? 70 : 34) * 1024);
    for (const t of trees) {
      expect(lore[t].w).toBe(lore[t].h); // whole, never cropped
      expect(lore[t].tip![1], `${t}: a grown bud (17% of the picture) stays under its top edge`).toBeGreaterThan(0.18);
    }
    expect([lore.bud.w, lore.bud.h]).toEqual([lore['bud-open'].w, lore['bud-open'].h]); // one opens into the other without a jump
  });
  it('every rival has a painted portrait, and a talking mouth that lies inside it', () => {
    const { rivals } = JSON.parse(readFileSync(join(ROOT, 'art/rivals/rivals.json'), 'utf8')) as { rivals: { id: string; portrait: string; size: [number, number]; mouth: { file: string; x: number; y: number; w: number; h: number } }[] };
    expect(rivals.map((r) => r.id).sort()).toEqual(Object.values(RIVALS).map((r) => r.portrait).sort());
    for (const r of rivals) {
      for (const f of [r.portrait, r.mouth.file]) expect(existsSync(join(ROOT, 'art/rivals', f)), f).toBe(true);
      expect(r.mouth.x + r.mouth.w, r.id).toBeLessThan(r.size[0]);
      expect(r.mouth.y + r.mouth.h, r.id).toBeLessThan(r.size[1]);
    }
  });
  it('both stages go up in four pictures, so no building is drawn in code any more', () => {
    for (const people of ['hive', 'bramble']) for (const id of ['farm', 'lumber', 'quarry', 'market', 'dwelling', 'stage', 'workshop', 'tower', 'palace']) for (const n of ['', '-1', '-2', '-3']) expect(existsSync(join(ROOT, 'art/buildings', `${people}-${id}${n}.webp`)), `${people}-${id}${n}`).toBe(true);
  });
});

describe('the keepsake statues (M3t) [Sean 12/27]', () => {
  it('every skill has a statue on one of the three sheets, once', () => {
    const src = readFileSync(join(__dirname, '../tools/art/process_statues.py'), 'utf8'), ids = [...src.matchAll(/'statues\d': \(\d, \d, \[([^\]]+)\]\)/g)].flatMap((m) => [...m[1].matchAll(/'([a-z0-9]+)'/g)].map((x) => x[1]));
    expect([...ids, 'facts'].sort()).toEqual(Object.keys(KEEPSAKES).sort()); // the drummer's is on a sheet of its own (M5, process_drums.py)
    for (const s of Object.keys(KEEPSAKES)) expect(existsSync(join(ROOT, 'art/statues', `${s}.webp`)), s).toBe(true);
  });
  it('every skill’s statue has a spot of its own in town', () => {
    expect(KEEPSAKE_SPOTS.length).toBe(Object.keys(KEEPSAKES).length);
    expect(new Set(KEEPSAKE_SPOTS.map(String)).size).toBe(KEEPSAKE_SPOTS.length);
  });
});

/** The rhythm games outside of battle (M5c) [Sean 12/31, 5:18 PM]. */
describe('the players of the rhythm games', () => {
  const meta = JSON.parse(readFileSync(join(ROOT, 'art/songs/songs.json'), 'utf8')) as Record<string, { w: number; h: number; ax: number; ay: number; scale: number }>;
  it('have all six poses, on their own two feet, and fit under the top bar', () => {
    for (const who of ['hive-laborer', 'bramble-laborer', 'hive-farmer', 'bramble-farmer', 'hive-dancer', 'bramble-banjo', 'wand']) for (const p of ['ready', 'left', 'up', 'right', 'wind', 'done']) {
      const m = meta[`${who}-${p}`]; expect(m, `${who} ${p}`).toBeTruthy(); expect(existsSync(join(ROOT, `art/songs/${who}-${p}.webp`))).toBe(true);
      expect(m.ay / m.scale, `${who} ${p}`).toBeLessThan(252); expect(Math.abs(m.h - m.ay) / m.scale, `${who} ${p}: feet`).toBeLessThan(12); expect(m.ax, `${who} ${p}`).toBeGreaterThan(0); expect(m.ax).toBeLessThan(m.w);
    }
  });
  it('have their own notes and bursts, one of each for every game', () => { for (const id of SONG_IDS) for (const f of [`note-${id}`, `burst-${id}-1`, `burst-${id}-2`]) expect(existsSync(join(ROOT, `art/songs/${f}.webp`)), f).toBe(true); });
});
