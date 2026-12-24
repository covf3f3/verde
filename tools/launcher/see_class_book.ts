/**
 * Verde · look at a teacher's class book with a made-up class in it (M3l): the built ClassBook.gs fills its pages, and this draws them.
 * Every number comes from a random number maker, not from any student.
 *
 * Run:  npx tsx tools/launcher/see_class_book.ts <folder>
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { classNumbers } from '../../src/game/classlink';
import { setToday } from '../../src/math/skills';
import { Tab, book, play } from './fake_google';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2];
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const b = book({ now: '2027-02-12' }), rows = b.tab('Form Responses 1').rows;
const list: string[][] = [['Email', 'Name or code', 'Group']];
for (let k = 1; k <= 14; k++) {
  const skill = [0.92, 0.85, 0.75, 0.6, 0.8][k % 5], hard = ['fword', 'share', 'mulw', 'fmul', 'divd'][k % 5], who = `student${String(k).padStart(2, '0')}@school.test`, weeks = k === 9 ? 2 : 5;
  list.push([who, `S${String(k).padStart(2, '0')}`, k % 3 ? 'Class' : 'Resource']);
  if (k === 13) continue; // one who hasn't sent any
  for (let w = 1; w <= weeks; w++) {
    const r = play(w * 7 + 2, k * 101, (s) => (s === hard && k % 2 ? 0.25 : skill)), on = new Date(Date.UTC(2027, 0, 6 + w * 7)).toISOString().slice(0, 10);
    setToday(on);
    rows.push([new Date(`${on}T15:00:00Z`), who, classNumbers(r, 1, 'M3l')]);
  }
}
setToday('2027-02-12');
b.tabs.push(Object.assign(new Tab('Students'), { rows: list }));
b.verdeRefresh();
const esc = (x: unknown) => String(x ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!).replace(/\n/g, '<br>');
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 1700, height: 900 }, deviceScaleFactor: 2 })).newPage();
for (const n of ['Class', 'Mistakes', 'Log']) {
  const t = b.tab(n) as Tab, [top, head, ...body] = t.rows as string[][];
  await page.setContent(`<style>body{font:13px/1.35 Arial;margin:10px}table{border-collapse:collapse;margin-top:6px}td,th{border:1px solid #d0d7d0;padding:4px 6px;text-align:left;vertical-align:top}th{background:#e4efe0;min-width:70px}td:nth-child(3){min-width:${n === 'Class' ? 260 : 60}px}</style><i>${esc(top[0])}</i><table><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${body.map((r, i) => `<tr>${head.map((_, j) => `<td style="background:${t.colors[i + 2]?.[j] ?? '#fff'}">${esc(r[j])}</td>`).join('')}</tr>`).join('')}</table>`);
  await page.screenshot({ path: join(OUT, `class-book-${n.toLowerCase()}.png`), fullPage: true });
}
await browser.close();
