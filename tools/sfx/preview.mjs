/**
 * Verde · build the sound preview page: every unit's move, attack and hit, the spells, and the
 * victory horn, for Sean to play by ear without fighting a battle, and three takes of each moment to
 * choose from (choices.json). Writes one HTML file.
 *
 *     python3 tools/sfx/make_sfx.py <downloads> --board <folder>   (the runners-up)
 *     node tools/sfx/preview.mjs <out.html> <folder> [packs.json]
 *
 * Since M3r the units still being picked (steps.json, and the choices with a `unit`) come first, each with its picture.
 * With every clip in the folder and their names by pack in packs.json, "Something else" offers all of them.
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const stub = { name: 'stub-ui', setup(b) { b.onResolve({ filter: /^\.\/ui$/ }, () => ({ path: 'ui', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const testHook = () => null;', loader: 'js' })); } };
const js = (await build({ entryPoints: [join(ROOT, 'tools/sfx/preview.ts')], bundle: true, format: 'iife', target: 'chrome100', minify: true, write: false, plugins: [stub] })).outputFiles[0].text;
/** As MP3, which every phone and browser can play; the game's own files are Opus, for the Chromebooks. */
const TMP = join(mkdtempSync(join(tmpdir(), 'verde-sfx-')), 'clip.mp3'); // through a file, so its header says how much silence to trim
const mp3 = (path) => { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path, '-ac', '1', '-b:a', '128k', TMP]); return `data:audio/mpeg;base64,${readFileSync(TMP).toString('base64')}`; };
const sfx = Object.fromEntries(readdirSync(join(ROOT, 'art/sfx')).filter((n) => n.endsWith('.ogg')).map((n) => [n.slice(0, -4), mp3(join(ROOT, 'art/sfx', n))]));
if (process.argv[3]) for (const n of readdirSync(process.argv[3]).filter((x) => x.endsWith('.ogg'))) sfx[n.slice(0, -4)] ??= mp3(join(process.argv[3], n));
const pic = (u) => `data:image/webp;base64,${readFileSync(join(ROOT, 'art/units', `${u}-stand.webp`)).toString('base64')}`;
const steps = JSON.parse(readFileSync(join(ROOT, 'tools/sfx/steps.json'), 'utf8')); delete steps['//'];
const pics = Object.fromEntries(Object.keys(steps).map((u) => [u, pic(u)]));
const packs = process.argv[4] ? readFileSync(process.argv[4], 'utf8') : '{}';
const page = readFileSync(join(ROOT, 'tools/sfx/preview.html'), 'utf8')
  .replace('%CHOICES%', readFileSync(join(ROOT, 'tools/sfx/choices.json'), 'utf8')).replace('%STEPS%', JSON.stringify(steps)).replace('%PICS%', JSON.stringify(pics)).replace('%PACKS%', packs).replace('%SFX%', JSON.stringify(sfx)).replace('%JS%', js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(process.argv[2], page);
console.log('wrote', process.argv[2], Math.round(page.length / 1024), 'KB');
