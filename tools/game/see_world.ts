/**
 * Verde · draw and measure the continent (M5d, continent.ts), beside the one before it.
 *
 *   npx tsx tools/game/see_world.ts <folder> [maps to draw, 6] [maps to measure, 40]
 *
 * It says how much of each land there is, how far you walk for each hex as the crow flies (an open plain is about 1.0 to 1.1 in moves on grass), how many
 * countries and passes there are, and how long a map takes. Pictures are PPM: `python3 -c "from PIL import Image; Image.open('x.ppm').save('x.png')"`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COLS, ROWS, distance, hexAt, idx, makeIsland, neighbors, type Hex, type Island, type Terrain } from '../../src/game/island';
import { makeContinent } from '../../src/game/continent';
import { rng } from '../../src/math/rng';
const OUT = process.argv[2], DRAW = Number(process.argv[3] ?? 6), MEASURE = Number(process.argv[4] ?? 40), K = 5;
if (OUT) mkdirSync(OUT, { recursive: true });
const COLOR: Record<Terrain, number[]> = { water: [65, 135, 197], sand: [239, 215, 141], grass: [150, 208, 106], forest: [78, 150, 70], hills: [189, 195, 107], mountain: [120, 118, 135] };
function draw(isl: Island, file: string): void {
  const W = COLS * K + K, H = Math.ceil(ROWS * K * 0.866), b = Buffer.alloc(W * H * 3, 40), dot = (h: Hex, c: number[], r: number) => { const cx = (h.x + (h.y & 1) * 0.5) * K + K / 2, cy = h.y * K * 0.866 + K / 2; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && y >= 0 && x < W && y < H) b.set(c, (y * W + x) * 3); };
  isl.tiles.forEach((t, i) => dot(hexAt(i), COLOR[t], K / 2)); for (const p of isl.passes ?? []) dot(p, [255, 255, 255], 2); for (const p of isl.gates ?? []) dot(p, [220, 40, 40], 2); dot(isl.start, [255, 0, 255], 4);
  writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), b]));
}
/** Steps (not moves) to everywhere from a hex. */
function steps(isl: Island, from: Hex): Int32Array { const d = new Int32Array(isl.tiles.length).fill(-1), q = [idx(from)]; d[q[0]] = 0; for (let k = 0; k < q.length; k++) for (const m of neighbors(hexAt(q[k]))) { const j = idx(m); if (d[j] < 0 && isl.tiles[j] !== 'water' && isl.tiles[j] !== 'mountain') { d[j] = d[q[k]] + 1; q.push(j); } } return d; }
export function measure(isl: Island): { land: Record<string, number>; detour: number; worst: number; lost: number } {
  const g = rng(isl.seed), walk = isl.tiles.flatMap((t, i) => (t === 'water' || t === 'mountain' ? [] : [i])), ratios: number[] = []; let lost = 0;
  for (let k = 0; k < 12; k++) { const a = walk[Math.floor(g.next() * walk.length)], d = steps(isl, hexAt(a)); for (let m = 0; m < 40; m++) { const b = walk[Math.floor(g.next() * walk.length)], far = distance(hexAt(a), hexAt(b)); if (d[b] < 0) lost++; else if (far >= 25) ratios.push(d[b] / far); } }
  ratios.sort((a, b) => a - b); const land: Record<string, number> = {}; for (const t of isl.tiles) land[t] = (land[t] ?? 0) + 100 / isl.tiles.length;
  return { land, detour: ratios.reduce((a, b) => a + b, 0) / ratios.length, worst: ratios[Math.floor(ratios.length * 0.9)], lost };
}
if (process.argv[1]?.endsWith('see_world.ts')) {
  for (const [name, make] of [['before (2)', makeIsland], ['now (3)', makeContinent]] as const) {
    let ms = 0, most = 0; const all = Array.from({ length: MEASURE }, (_, k) => { const t = performance.now(), isl = make(1766070000 + k * 7919), took = performance.now() - t; ms += took; most = Math.max(most, took); return { isl, m: measure(isl) }; }), avg = (f: (x: (typeof all)[number]) => number) => all.reduce((a, x) => a + f(x), 0) / all.length;
    console.log(`${name.padEnd(11)} ${['water', 'mountain', 'hills', 'forest', 'grass', 'sand'].map((t) => `${t} ${avg((x) => x.m.land[t] ?? 0).toFixed(1)}`).join('  ')}   walk ${avg((x) => x.m.detour).toFixed(2)} for 1 (nine in ten under ${avg((x) => x.m.worst).toFixed(2)})   passes ${avg((x) => x.isl.passes?.length ?? 0).toFixed(1)}  gates ${avg((x) => x.isl.gates?.length ?? 0).toFixed(1)}   ${(ms / MEASURE).toFixed(0)} ms, ${most.toFixed(0)} at most   lost ${avg((x) => x.m.lost).toFixed(1)}`);
    if (OUT) all.slice(0, DRAW).forEach((x, k) => draw(x.isl, join(OUT, `${name.slice(0, 3)}-${k}.ppm`)));
  }
}
