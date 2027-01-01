/**
 * Verde · every unit's close-up in its finishing move, on the student's side and on the other one, as one picture of the whole stage each.
 *
 * Run:  npx tsx tools/game/see_ults.ts <folder> [unit part]
 *
 * Quick to run (a few seconds), because it opens only the finishing move, not the game. For the whole move as it plays: see_beat.ts <folder> power-<unit>.
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { MOVES } from '../../src/game/finishers';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(import.meta.dirname, '..', '..'), out = process.argv[2], part = process.argv[3] ?? '';
if (!out) throw new Error('Name a folder for the pictures.');
mkdirSync(out, { recursive: true });
const url = (p: string) => `file://${join(ROOT, p)}`, folder = (d: string) => Object.fromEntries((existsSync(join(ROOT, d)) ? readdirSync(join(ROOT, d)) : []).filter((n) => /\.(avif|webp)$/.test(n)).map((n) => [n.slice(0, -5), url(`${d}/${n}`)]));
const js = (await build({ stdin: { contents: "import { power } from './src/game/ultimate'; window.__power = power;", resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'iife', write: false, target: 'chrome100' })).outputFiles[0].text;
const art = { units: { meta: JSON.parse(readFileSync(join(ROOT, 'art/units/units.json'), 'utf8')), frames: folder('art/units') }, beat: folder('art/beat'), ult: folder('art/ult') };
const font = (w: number) => `@font-face{font-family:Andika;font-weight:${w};src:url(${url(`node_modules/@fontsource/andika/files/andika-latin-${w}-normal.woff2`)})}`;
writeFileSync(join(out, 'page.html'), `<!doctype html><meta charset="utf-8"><style>${font(400)}${font(700)}${readFileSync(join(ROOT, 'src/game/style.css'), 'utf8')}</style><body><div id="stage" style="position:absolute;left:0;top:0;width:1024px;height:576px;transform:none;overflow:hidden"></div><script>window.VERDE_ART=${JSON.stringify(art)}</script><script>${js}</script>`);
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 1024, height: 576 } })).newPage();
page.on('pageerror', (e: Error) => console.log('ERROR', e.message));
await page.goto(`file://${join(out, 'page.html')}`); await page.waitForFunction('window.__power');
for (const unit of Object.keys(MOVES).filter((u) => u.includes(part))) for (const dir of [1, -1]) {
  await page.evaluate(([u, d]: [string, number]) => { const s = document.getElementById('stage')!; s.replaceChildren(); const p = (window as unknown as { __power: (h: HTMLElement, o: object) => { charge(n: number): void; release(w: string): Promise<void> } }).__power(s, { unit: u, foe: u === 'golem' ? 'wolf' : 'golem', still: true, below: 350, dir: d }); p.charge(500); void p.release(''); }, [unit, dir] as const);
  await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete)); await page.waitForTimeout(120); await page.screenshot({ path: join(out, `${unit}-${dir > 0 ? 'mine' : 'theirs'}.png`) }); await page.waitForTimeout(2300);
}
await browser.close(); console.log('done');
