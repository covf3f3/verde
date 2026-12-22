/**
 * Verde · build the sound preview page: every unit's move, attack and hit, the spells, and the
 * victory horn, for Sean to play by ear without fighting a battle, and three takes of each moment to
 * choose from (choices.json). Writes one HTML file.
 *
 *     python3 tools/sfx/make_sfx.py <downloads> --board <folder>   (the runners-up)
 *     node tools/sfx/preview.mjs <out.html> <folder>
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const stub = { name: 'stub-ui', setup(b) { b.onResolve({ filter: /^\.\/ui$/ }, () => ({ path: 'ui', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const testHook = () => null;', loader: 'js' })); } };
const js = (await build({ entryPoints: [join(ROOT, 'tools/sfx/preview.ts')], bundle: true, format: 'iife', target: 'chrome100', minify: true, write: false, plugins: [stub] })).outputFiles[0].text;
const sfx = Object.fromEntries(readdirSync(join(ROOT, 'art/sfx')).filter((n) => n.endsWith('.ogg')).map((n) => [n.slice(0, -4), `data:audio/ogg;base64,${readFileSync(join(ROOT, 'art/sfx', n)).toString('base64')}`]));
if (process.argv[3]) for (const n of readdirSync(process.argv[3]).filter((x) => x.endsWith('.ogg'))) sfx[n.slice(0, -4)] ??= `data:audio/ogg;base64,${readFileSync(join(process.argv[3], n)).toString('base64')}`;
const page = readFileSync(join(ROOT, 'tools/sfx/preview.html'), 'utf8')
  .replace('%CHOICES%', readFileSync(join(ROOT, 'tools/sfx/choices.json'), 'utf8')).replace('%SFX%', JSON.stringify(sfx)).replace('%JS%', js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(process.argv[2], page);
console.log('wrote', process.argv[2], Math.round(page.length / 1024), 'KB');
