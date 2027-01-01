/* Verde · build the game into one HTML file that play/launch.js loads.
 *
 * Run:  node tools/game/build.mjs [version]        (default version: dev)
 * Out:  play/game/verde.html
 *
 * Bundles src/game/main.ts (esbuild), inlines style.css and embeds Andika (400 and 700). The pictures and
 * sound effects stay in art/ (M3n): the game file only lists them, each with a fingerprint, and the commit
 * that holds them. src/game/boot.ts downloads the ones a Chromebook doesn't have yet and keeps them there,
 * so the game still opens when jsDelivr can't be reached. **So commit and push art/ before the build that uses it.**
 * Checks before writing: no banned phrases, every ruler has its art, art/ is committed, and the file stays small.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VERSION = process.argv[2] || 'dev';
const read = (p, enc) => readFileSync(join(ROOT, p), enc);

const bundle = async (entry, how = {}) => (await build({
  entryPoints: [join(ROOT, entry)], bundle: true, format: 'iife', target: 'chrome100',
  minify: true, write: false, legalComments: 'none', charset: 'utf8', ...how,
})).outputFiles[0].text;
const js = await bundle('src/game/main.ts');
const boot = `${await bundle('src/game/boot.ts', { globalName: 'VERDE_BOOTER' })}\nVERDE_BOOTER.boot();`;

// Every file the game shows or plays, by its path, with a fingerprint: a Chromebook that has the fingerprint doesn't download it again.
const files = {};
const file = (p) => { files[p] = createHash('sha1').update(read(p)).digest('hex').slice(0, 14); return p; };
/** A painted picture, by the name its tool gave it: the lighter .avif when there is one (tools/art/lighter.py, M5d), and the .webp when there isn't. */
const painted = (p) => file(existsSync(join(ROOT, p.replace(/\.webp$/, '.avif'))) ? p.replace(/\.webp$/, '.avif') : p);

const manifest = JSON.parse(read('art/rulers/rulers.json', 'utf8'));
const uri = (name) => painted(`art/rulers/${name}`);
const art = { size: manifest.size, rulers: {} };
for (const r of manifest.rulers) art.rulers[r.id] = { portrait: uri(r.portrait), mouth: { ...r.mouth, src: uri(r.mouth.file), file: undefined } };
const COURT = ['hank', 'rusty', 'cornelius', 'bb']; // Queen Bea is a neighbor, with her own talking portrait (art/rivals)
art.court = Object.fromEntries(COURT.map((id) => [id, painted(`art/court/${id}.webp`)]));
// License notices shown word for word on the Credits screen [Sean 12/19]: the font we embed, and the voice list we drew from.
art.words = read('tools/voice/words.txt', 'utf8'); // how every word is said, for the game's own voices (M3x)
art.licenses = { andika: read('node_modules/@fontsource/andika/LICENSE', 'utf8'), readium: read('tools/game/readium-speech-LICENSE.txt', 'utf8'),
  caveat: read('tools/game/fonts/caveat-LICENSE.txt', 'utf8'), brush: read('tools/game/fonts/caveat-brush-LICENSE.txt', 'utf8') };
// Painted art from Sean's Nano Banana pictures [Sean 12/19] (tools/art/process_units.py, process_scenes.py):
// battle units (each frame, and where its feet stand), battlefields, town backdrops, the title screen and its sparkles.
const webp = painted;
const unitMeta = JSON.parse(read('art/units/units.json', 'utf8'));
art.units = { meta: unitMeta, frames: {} };
for (const [u, frames] of Object.entries(unitMeta)) for (const f of Object.keys(frames)) art.units.frames[`${u}-${f}`] = webp(`art/units/${u}-${f}.webp`);
const folder = (dir) => Object.fromEntries(readdirSync(join(ROOT, dir)).filter((n) => /\.(webp|avif)$/.test(n)).map((n) => [n.slice(0, -5), webp(`${dir}/${n}`)]));
art.battle = folder('art/battle');
art.towns = folder('art/towns');
// The town's painted buildings and their stages (tools/art/process_buildings.py), and what lies beyond the town:
// see-through horizon strips laid over the backdrop by the woods, the hills or the sea [Sean 12/19].
art.buildings = { meta: JSON.parse(read('art/buildings/buildings.json', 'utf8')), images: folder('art/buildings') };
art.edges = folder('art/edges');
// Each people's painted emblem (tools/art/process_emblems.py) [Sean 12/28]. Until it's painted, the game draws one (emblems.ts).
if (existsSync(join(ROOT, 'art/emblems'))) art.emblems = folder('art/emblems');
// The townsfolk, two pictures each (tools/art/process_folk.py) [Sean 12/23].
art.folk = { meta: JSON.parse(read('art/folk/folk.json', 'utf8')), images: folder('art/folk') };
// The rhythm games outside of battle: six poses of each player and the wand, notes, bursts and scenes (tools/art/process_songs.py) [Sean 12/31].
art.songs = { meta: JSON.parse(read('art/songs/songs.json', 'utf8')), images: folder('art/songs') };
// A town's wall, gate and shooter towers (tools/art/process_walls.py), and the neighbors' talking portraits (process_rulers.py) [Sean 12/23].
art.walls = { meta: JSON.parse(read('art/walls/walls.json', 'utf8')), images: folder('art/walls') };
const rivalUri = (name) => painted(`art/rivals/${name}`);
art.rivals = Object.fromEntries(JSON.parse(read('art/rivals/rivals.json', 'utf8')).rivals.map((r) => [r.id, { size: r.size, portrait: rivalUri(r.portrait), mouth: { ...r.mouth, src: rivalUri(r.mouth.file), file: undefined } }]));
// The world map's painted land: three looks for each of six (tools/art/process_hexes.py) [Sean 12/21].
art.hexes = { meta: JSON.parse(read('art/hexes/hexes.json', 'utf8')), images: folder('art/hexes') };
// What stands on the map: towns by rank, resource spots and lairs (tools/art/process_things.py) [Sean 12/21].
art.things = { meta: JSON.parse(read('art/things/things.json', 'utf8')), images: folder('art/things') };
// The Lore Tree at four ages, the bud, and a flower for each spell school (tools/art/process_lore.py) [Sean 12/24].
art.lore = { meta: JSON.parse(read('art/lore/lore.json', 'utf8')), images: folder('art/lore') };
// The number line's paths, pegs, posts, flags and flashes (tools/art/process_line.py) [Sean 12/30].
art.line = { meta: JSON.parse(read('art/line/line.json', 'utf8')), images: folder('art/line') };
// Cornelius's potion room (tools/art/process_potion.py) [Sean 12/30].
art.potion = { meta: JSON.parse(read('art/potion/potion.json', 'utf8')), images: folder('art/potion') };
// The rhythm in battle: drums, notes, the ring, the drummer, the marks an attack leaves; the power batteries; and a flipbook for each combat spell (tools/art/process_rhythm.py) [Sean 12/30].
art.beat = folder('art/beat'); art.power = folder('art/power'); art.fx = folder('art/fx'); art.ult = folder('art/ult'); // and a close-up for each unit's finishing move (tools/art/process_ults.py) [Sean 12/31]
// Each spell's icon, and its picture in the spellbook (tools/art/process_spells.py) [Sean 12/30]. Until one is painted, the game shows its little character.
art.spells = folder('art/spells'); art.spellbook = folder('art/spellbook');
// Hank's market stall, empty and open for business, and where its trays and signs are (tools/art/process_stall.py) [Sean 12/30].
art.stall = { meta: JSON.parse(read('art/stall/stall.json', 'utf8')), images: folder('art/stall') };
// The spellbook: the open book, the page that turns, and a ribbon for each kind of spell (tools/art/process_book.py) [Sean 12/30].
art.book = { meta: JSON.parse(read('art/book/book.json', 'utf8')), images: folder('art/book') };
// The wooden puzzle pieces and their cut-outs (tools/art/process_cargo.py) [Sean 12/30].
art.cargo = folder('art/cargo');
// The ruler's artifacts and the stand they hang on (tools/art/process_gear.py) [Sean 12/25]. Until they're painted, the game shows icons.
if (existsSync(join(ROOT, 'art/gear'))) art.gear = folder('art/gear');
// The keepsake statues (tools/art/process_statues.py) [Sean 12/27]. Until they're painted, the game draws a flower on a pedestal.
if (existsSync(join(ROOT, 'art/statues'))) art.statues = folder('art/statues');
// The trophy cups, one for each shelf (tools/art/process_trophies.py) [Sean 12/27]. Until they're painted, the game draws them.
if (existsSync(join(ROOT, 'art/trophies'))) art.trophies = folder('art/trophies');
// The gold-and-ivy frame, the pop-ups' frame and the title ribbon (tools/art/process_frames.py) [Sean 12/21].
art.frame = folder('art/frame');
// The icons, the blank buttons, a leaf for each talent, the staff and the greenhouse (tools/art/process_icons.py), and the plants on Look What I Can Do (process_plants.py) [Sean 12/28].
art.icons = folder('art/icons');
art.plates = folder('art/plates');
art.talents = folder('art/talents');
art.plants = folder('art/plants');
art.title = { bg: webp('art/title/title.webp'), newruler: webp('art/title/newruler.webp'), sparkles: file('art/title/sparkles.png'), rects: JSON.parse(read('art/title/sparkles.json', 'utf8')) };
// Sound effects (art/sfx, CC0) [Sean 12/19]: a few KB each.
art.sfx = Object.fromEntries(readdirSync(join(ROOT, 'art/sfx')).filter((n) => n.endsWith('.ogg')).map((n) => [n.slice(0, -4), file(`art/sfx/${n}`)]));
const kit = JSON.parse(readFileSync(join(ROOT, 'tools/sfx/kit.json'), 'utf8')).clips;
for (const n of Object.keys(kit).filter((k) => !kit[k].spare).map((k) => `${k}.ogg`)) art.sfx[`kit-${n.slice(0, -4)}`] = file(`art/kit/${n}`); // the fact rhythm's drums (kit.ts, M5d)

/** The oldest commit here with exactly this art/ in it: any commit with the same art/ would do, and an old one is likeliest to be on GitHub already. */
function artCommit() {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  if (git('status', '--porcelain', '--', 'art')) return { ref: git('rev-parse', 'HEAD'), dirty: true };
  const now = git('rev-parse', 'HEAD:art');
  let ref = git('rev-parse', 'HEAD');
  for (const c of git('log', '--format=%H', '-n', '600').split('\n')) { try { if (git('rev-parse', `${c}:art`) === now) ref = c; } catch { break; } }
  return { ref, dirty: false };
}
const from = artCommit();

const font = (w) => read(`node_modules/@fontsource/andika/files/andika-latin-${w}-normal.woff2`).toString('base64');
const parts = {
  HAND: read('tools/game/fonts/caveat-brush-latin-400-normal.woff2').toString('base64'), PEN: read('tools/game/fonts/caveat-latin-700-normal.woff2').toString('base64'),
  ANDIKA400: font(400), ANDIKA700: font(700), CSS: read('src/game/style.css', 'utf8'),
  VERSION, ART: JSON.stringify(art).replace(/</g, '\\u003c'), JS: js.replace(/<\/script/gi, '<\\/script'), BOOT: boot.replace(/<\/script/gi, '<\\/script'),
  FILES: JSON.stringify({ ref: from.ref, files }),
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
if (html.length > 4e6) problems.push(`verde.html is ${(html.length / 1e6).toFixed(1)} MB: a picture has slipped back into it`);
if (from.dirty && VERSION !== 'dev') problems.push('art/ has changes that aren’t committed: commit them first, so jsDelivr has the pictures this build asks for');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

mkdirSync(join(ROOT, 'play/game'), { recursive: true });
writeFileSync(join(ROOT, 'play/game/verde.html'), html);
console.log(`wrote play/game/verde.html, version ${VERSION}: ${(html.length / 1e6).toFixed(2)} MB (script ${(js.length / 1e3).toFixed(0)} KB), with ${Object.keys(files).length} pictures and sounds at ${from.ref.slice(0, 7)}${from.dirty ? ' (art/ is not committed)' : ''}. Checks passed.`);
