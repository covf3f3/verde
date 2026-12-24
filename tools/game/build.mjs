/* Verde · build the game into one HTML file that play/launch.js loads.
 *
 * Run:  node tools/game/build.mjs [version]        (default version: dev)
 * Out:  play/game/verde.html
 *
 * Bundles src/game/main.ts (esbuild), inlines style.css, embeds Andika (400 and 700), the ruler
 * art from art/rulers, the advisors from art/court and the sound effects from art/sfx as data URIs, so the game opens even when jsDelivr can't be reached.
 * Checks before writing: no banned phrases, every ruler has its art, and the file stays far under
 * jsDelivr's 20 MB file limit.
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VERSION = process.argv[2] || 'dev';
const read = (p, enc) => readFileSync(join(ROOT, p), enc);

const js = (await build({
  entryPoints: [join(ROOT, 'src/game/main.ts')], bundle: true, format: 'iife', target: 'chrome100',
  minify: true, write: false, legalComments: 'none', charset: 'utf8',
})).outputFiles[0].text;

const manifest = JSON.parse(read('art/rulers/rulers.json', 'utf8'));
const uri = (file) => `data:${file.endsWith('.png') ? 'image/png' : 'image/webp'};base64,${read(join('art/rulers', file)).toString('base64')}`;
const art = { size: manifest.size, rulers: {} };
for (const r of manifest.rulers) art.rulers[r.id] = { portrait: uri(r.portrait), mouth: { ...r.mouth, src: uri(r.mouth.file), file: undefined } };
const COURT = ['hank', 'rusty', 'cornelius', 'bb']; // Queen Bea is a neighbor, with her own talking portrait (art/rivals)
art.court = Object.fromEntries(COURT.map((id) => [id, `data:image/webp;base64,${read(join('art/court', id + '.webp')).toString('base64')}`]));
// License notices shown word for word on the Credits screen [Sean 12/19]: the font we embed, and the voice list we drew from.
art.licenses = { andika: read('node_modules/@fontsource/andika/LICENSE', 'utf8'), readium: read('tools/game/readium-speech-LICENSE.txt', 'utf8') };
// Painted art from Sean's Nano Banana pictures [Sean 12/19] (tools/art/process_units.py, process_scenes.py):
// battle units (each frame, and where its feet stand), battlefields, town backdrops, the title screen and its sparkles.
const webp = (p) => `data:image/webp;base64,${read(p).toString('base64')}`;
const unitMeta = JSON.parse(read('art/units/units.json', 'utf8'));
art.units = { meta: unitMeta, frames: {} };
for (const [u, frames] of Object.entries(unitMeta)) for (const f of Object.keys(frames)) art.units.frames[`${u}-${f}`] = webp(join('art/units', `${u}-${f}.webp`));
const folder = (dir) => Object.fromEntries(readdirSync(join(ROOT, dir)).filter((n) => n.endsWith('.webp')).map((n) => [n.slice(0, -5), webp(join(dir, n))]));
art.battle = folder('art/battle');
art.towns = folder('art/towns');
// The town's painted buildings and their stages (tools/art/process_buildings.py), and what lies beyond the town:
// see-through horizon strips laid over the backdrop by the woods, the hills or the sea [Sean 12/19].
art.buildings = { meta: JSON.parse(read('art/buildings/buildings.json', 'utf8')), images: folder('art/buildings') };
art.edges = folder('art/edges');
// The townsfolk, two pictures each (tools/art/process_folk.py) [Sean 12/23].
art.folk = { meta: JSON.parse(read('art/folk/folk.json', 'utf8')), images: folder('art/folk') };
// A town's wall, gate and shooter towers (tools/art/process_walls.py), and the neighbors' talking portraits (process_rulers.py) [Sean 12/23].
art.walls = { meta: JSON.parse(read('art/walls/walls.json', 'utf8')), images: folder('art/walls') };
const rivalUri = (file) => `data:image/${file.endsWith('.png') ? 'png' : 'webp'};base64,${read(join('art/rivals', file)).toString('base64')}`;
art.rivals = Object.fromEntries(JSON.parse(read('art/rivals/rivals.json', 'utf8')).rivals.map((r) => [r.id, { size: r.size, portrait: rivalUri(r.portrait), mouth: { ...r.mouth, src: rivalUri(r.mouth.file), file: undefined } }]));
// The world map's painted land: three looks for each of six (tools/art/process_hexes.py) [Sean 12/21].
art.hexes = { meta: JSON.parse(read('art/hexes/hexes.json', 'utf8')), images: folder('art/hexes') };
// What stands on the map: towns by rank, resource spots and lairs (tools/art/process_things.py) [Sean 12/21].
art.things = { meta: JSON.parse(read('art/things/things.json', 'utf8')), images: folder('art/things') };
// The Lore Tree at four ages, the bud, and a flower for each spell school (tools/art/process_lore.py) [Sean 12/24].
art.lore = { meta: JSON.parse(read('art/lore/lore.json', 'utf8')), images: folder('art/lore') };
// The gold-and-ivy frame, the pop-ups' frame and the title ribbon (tools/art/process_frames.py) [Sean 12/21].
art.frame = folder('art/frame');
art.title = { bg: webp('art/title/title.webp'), sparkles: `data:image/png;base64,${read('art/title/sparkles.png').toString('base64')}`, rects: JSON.parse(read('art/title/sparkles.json', 'utf8')) };
// Sound effects (art/sfx, Kenney's RPG Audio, CC0) [Sean 12/19]: a few KB each, so they play at once and offline.
art.sfx = Object.fromEntries(readdirSync(join(ROOT, 'art/sfx')).filter((n) => n.endsWith('.ogg')).map((n) => [n.slice(0, -4), `data:audio/ogg;base64,${read(join('art/sfx', n)).toString('base64')}`]));

const font = (w) => read(`node_modules/@fontsource/andika/files/andika-latin-${w}-normal.woff2`).toString('base64');
const parts = {
  ANDIKA400: font(400), ANDIKA700: font(700), CSS: read('src/game/style.css', 'utf8'),
  VERSION, ART: JSON.stringify(art).replace(/</g, '\\u003c'), JS: js.replace(/<\/script/gi, '<\\/script'),
};
const html = read('src/game/index.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (!(k in parts)) throw new Error(`template: no ${k}`);
  return parts[k];
});

// ---- checks
const problems = [];
const visible = (js + parts.CSS).toLowerCase();
for (const p of ['add a zero', 'count the decimal places', 'move the decimal point', 'excellent!', 'perfect!', 'amazing!', 'great job', 'good job']) {
  if (visible.includes(p)) problems.push(`banned phrase: "${p}"`);
}
const ids = [...read('src/game/data.ts', 'utf8').matchAll(/id: '(ruler-\d\d)'/g)].map((m) => m[1]);
for (const id of ids) if (!art.rulers[id]) problems.push(`no art for ${id}`);
for (const id of ['tree-1', 'tree-2', 'tree-3', 'tree-4', 'bud', 'bud-open', 'sunleaf', 'stormbloom', 'deeproot', 'wildwood', 'moonpetal']) if (!art.lore.images[id]) problems.push(`no Lore Tree picture: ${id}`);
if (ids.length !== 12) problems.push(`expected 12 rulers in data.ts, found ${ids.length}`);
if (html.length > 15e6) problems.push(`verde.html is ${(html.length / 1e6).toFixed(1)} MB; jsDelivr refuses files over 20 MB`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

mkdirSync(join(ROOT, 'play/game'), { recursive: true });
writeFileSync(join(ROOT, 'play/game/verde.html'), html);
console.log(`wrote play/game/verde.html, version ${VERSION}: ${(html.length / 1e6).toFixed(2)} MB (script ${(js.length / 1e3).toFixed(0)} KB). Checks passed.`);
