/**
 * Verde · build the minigames' sound board (M4f): four takes for each moment in the rhythm battles (M5), on the number line and in the potion room, played by the
 * game's own code. Writes one HTML file.
 *
 *     node tools/sfx/cueboard.mjs <out.html> <folder with every clip on hand, made by make_sfx.py>
 *     node tools/sfx/check_cues.cjs <out.html>   (plays every take under a published page's rules and measures it: run it first)
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const stub = { name: 'stub-ui', setup(b) { b.onResolve({ filter: /^\.\/ui$/ }, () => ({ path: 'ui', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const testHook = () => window.__VERDE_TEST;' })); } };
const js = (await build({ stdin: { contents: `import { LINE, POTION, RHYTHM, POPUP } from './tools/sfx/cuetakes'; import { playCue } from './src/game/sfx'; import { useAudio } from './src/game/sound'; window.VERDE_CUES = { LINE, POTION, RHYTHM, POPUP, playCue, useAudio };`, resolveDir: ROOT }, bundle: true, format: 'iife', target: 'chrome100', minify: true, write: false, plugins: [stub] })).outputFiles[0].text;
const dir = mkdtempSync(join(tmpdir(), 'verde-cues-'));
const src = readFileSync(join(ROOT, 'tools/sfx/cuetakes.ts'), 'utf8') + readFileSync(join(ROOT, 'src/game/cues.ts'), 'utf8');
const names = [...new Set([...src.matchAll(/clip: '([^']+)'/g)].map((m) => m[1]))];
/** As MP3, which every phone and browser can play; through a file, so its header says how much silence to trim. */
const sfx = Object.fromEntries(names.map((n) => {
  const from = [join(ROOT, 'art/sfx', `${n}.ogg`), join(process.argv[3] ?? '', `${n}.ogg`)].find(existsSync);
  if (!from) throw new Error(`No clip named ${n}`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from, '-ac', '1', '-b:a', '128k', join(dir, 'clip.mp3')]);
  return [n, `data:audio/mpeg;base64,${readFileSync(join(dir, 'clip.mp3')).toString('base64')}`];
}));
/** Each moment's picture, from the game's own art. */
const PICTURES = `
import base64, io, json
from PIL import Image
A = '${ROOT}/art/'
def load(p): return Image.open(A + p + '.webp').convert('RGBA')
def cell(p, n, k): im = load(p); w = im.width // n; return im.crop((k * w, 0, (k + 1) * w, im.height))
flag = load('line/pole'); cloth = load('line/cloth-0').resize((174, 135)); flag2 = Image.new('RGBA', (270, 320)); flag2.alpha_composite(cloth, (80, 26)); flag2.alpha_composite(flag, (0, 0))
P = {'fold': Image.open('play/popup/cover.webp').convert('RGBA'), 'grand': Image.open('play/popup/summer-2.webp').convert('RGBA').crop((330, 0, 694, 420)), 'drum': cell('beat/drum1', 3, 0), 'count': cell('beat/cricket', 6, 1), 'onbeat': cell('beat/on', 4, 2), 'offbeat': cell('beat/off', 3, 1), 'flub': cell('beat/oops', 4, 1), 'pin': flag2, 'close': load('line/cottage'), 'bull': cell('line/bullseye', 8, 4), 'phrase': load('potion/cauldron-2'), 'amount': load('potion/jar-honey'), 'extra': cell('line/puff', 4, 1), 'gem': load('potion/mod-2-lit'), 'gemno': load('potion/mod-1'), 'pour': load('potion/cauldron-3'), 'ready': load('potion/cauldron-4')}
out = {}
for k, im in P.items():
    im = im.crop(im.getbbox()); im.thumbnail((168, 168)); b = io.BytesIO(); im.save(b, 'WEBP', quality=88); out[k] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
print(json.dumps(out))`;
const pics = execFileSync('python3', ['-c', PICTURES], { maxBuffer: 1 << 26 }).toString().trim();
const page = readFileSync(join(ROOT, 'tools/sfx/cueboard.html'), 'utf8').replace('%PICS%', () => pics).replace('%SFX%', () => JSON.stringify(sfx)).replace('%JS%', () => js.replaceAll('</script', '<\\/script'));
writeFileSync(process.argv[2], page);
console.log('wrote', process.argv[2], Math.round(page.length / 1024), 'KB,', names.length, 'clips');
