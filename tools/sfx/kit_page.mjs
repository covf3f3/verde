/**
 * Verde · build the drum kit page (M5d): every part of the fact rhythm with its takes, and whole facts to play with the ones picked, for Sean to choose by ear.
 * It runs the game's own kit.ts, so what's heard is what plays. Writes one HTML file.
 *
 *     node tools/sfx/kit_page.mjs <out.html>
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const stub = { name: 'stub-ui', setup(b) { b.onResolve({ filter: /^\.\/ui$/ }, () => ({ path: 'ui', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const testHook = () => null;', loader: 'js' })); } };
const js = (await build({ entryPoints: [join(ROOT, 'tools/sfx/kit_page.ts')], bundle: true, format: 'iife', target: 'chrome100', minify: true, write: false, plugins: [stub] })).outputFiles[0].text;
/** As MP3, which every phone and browser can play; the game's own files are Opus. */
const TMP = join(mkdtempSync(join(tmpdir(), 'verde-kit-')), 'clip.mp3');
const mp3 = (path) => { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path, '-ac', '1', '-b:a', '128k', TMP]); return `data:audio/mpeg;base64,${readFileSync(TMP).toString('base64')}`; };
const need = new Set(['impactPlank_medium_004']);
const sfx = { ...Object.fromEntries(readdirSync(join(ROOT, 'art/kit')).filter((n) => n.endsWith('.ogg')).map((n) => [`kit-${n.slice(0, -4)}`, mp3(join(ROOT, 'art/kit', n))])), ...Object.fromEntries([...need].map((n) => [n, mp3(join(ROOT, 'art/sfx', `${n}.ogg`))])) };
const page = readFileSync(join(ROOT, 'tools/sfx/kit_page.html'), 'utf8').replace('%SFX%', () => JSON.stringify(sfx)).replace('%JS%', () => js.replace(/<\/script/g, '<\\/script'));
writeFileSync(process.argv[2], page);
console.log('wrote', process.argv[2], Math.round(page.length / 1024), 'KB');
