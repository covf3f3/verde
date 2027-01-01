/**
 * Verde · picture the map's painted land, everything explored, where every pair of lands meets (M5d, mapground.ts).
 *
 *   npx tsx tools/game/see_ground.ts <folder> [seed] [2 or 3: which maker]
 *
 * It says how long a view takes to paint, at each zoom and on a browser slowed 6 times.
 */
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = resolve(process.argv[2] ?? 'ground'), SEED = Number(process.argv[3] ?? 1766070000), WORLD = Number(process.argv[4] ?? 3), ROOT = resolve(import.meta.dirname, '../..');
mkdirSync(OUT, { recursive: true });
const page = `
import { groundLayer, loadHexArt } from ${JSON.stringify(join(ROOT, 'src/game/mapground.ts'))};
import { hexCenter, islandSvg } from ${JSON.stringify(join(ROOT, 'src/game/scenes.ts'))};
import { makeContinent } from ${JSON.stringify(join(ROOT, 'src/game/continent.ts'))};
import { makeIsland, reachable, sitesOf } from ${JSON.stringify(join(ROOT, 'src/game/island.ts'))};
window.show = async (seed, world, dx, dy, zoom, reach, W = 760, H = 418) => {
  await loadHexArt();
  const isl = world === 3 ? makeContinent(seed) : makeIsland(seed), all = new Set(isl.tiles.keys());
  const v = { island: isl, explored: all, reach: reach ? reachable(isl, isl.start, 8) : new Map(), seedling: isl.start, hero: null, sites: sitesOf(isl).map((s) => ({ ...s, claimed: false })), monsters: [], towns: [], selected: null, people: 'hive' };
  const [cx, cy] = hexCenter({ x: isl.start.x + dx, y: isl.start.y + dy }), box = { x: cx - W / zoom / 2, y: cy - H / zoom / 2, w: W / zoom, h: H / zoom }, big = { x: box.x - box.w * .3, y: box.y - box.h * .3, w: box.w * 1.6, h: box.h * 1.6 };
  document.body.innerHTML = '<div id="b" style="position:relative;overflow:hidden;width:' + W + 'px;height:' + H + 'px"></div>'; document.body.style.margin = 0;
  const b = document.getElementById('b'), l = groundLayer(v); l.el.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0'; b.append(l.el);
  const t = performance.now(); l.draw(big, zoom, box); l.el.getContext('2d').getImageData(0, 0, 1, 1); const ms = performance.now() - t; l.shift(box, zoom);
  const s = document.createElement('div'); s.style.cssText = 'position:absolute;inset:0'; s.innerHTML = islandSvg(v, box, [W, H], box, true); b.append(s);
  return Math.round(ms);
};`;
async function main(): Promise<void> {
  const js = (await build({ stdin: { contents: page, resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'iife', logLevel: 'error' })).outputFiles[0].text;
  const dir = join(ROOT, 'art/hexes'), images = Object.fromEntries(readdirSync(dir).filter((f) => /\.(avif|webp)$/.test(f)).map((f) => [f.slice(0, -5), `data:image/avif;base64,${readFileSync(join(dir, f)).toString('base64')}`]));
  const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 760, height: 418 }, deviceScaleFactor: 1.35 });
  await p.setContent('<body></body>'); await p.evaluate((art: unknown) => { (window as never as Record<string, unknown>).VERDE_ART = art; }, { hexes: { meta: JSON.parse(readFileSync(join(dir, 'hexes.json'), 'utf8')), images } });
  await p.addScriptTag({ content: js });
  const show = (...a: unknown[]): Promise<number> => p.evaluate((x: unknown[]) => (window as never as { show: (...a: unknown[]) => Promise<number> }).show(...x), a);
  for (const [name, dx, dy, z, reach] of [['home', 0, 0, 1.5, true], ['home-far', 0, 0, 1, false], ['home-near', 0, 0, 2, false], ['west', -14, -4, 1, false], ['east', 16, 3, 1, false], ['north', 3, -16, 1, false], ['south', -3, 17, 1, false]] as const) { await show(SEED, WORLD, dx, dy, z, reach); const ms = await show(SEED, WORLD, dx, dy, z, reach); await p.screenshot({ path: join(OUT, `${name}.png`) }); console.log(`${name}: ${ms} ms`); }
  await p.evaluate(() => 0);
  const slow = await p.context().newCDPSession(p); await slow.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  for (const z of [1, 1.5, 2]) { const first = await show(SEED, WORLD, 30, 6, z, false), again = await show(SEED, WORLD, 30, 6, z, false), drag = await show(SEED, WORLD, 36, 6, z, false); console.log(`zoom ${z}, slowed 6 times: ${first} ms the first time, ${again} again, ${drag} after a drag of 6 hexes`); }
  await browser.close();
}
void main();
