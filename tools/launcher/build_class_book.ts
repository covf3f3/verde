/**
 * Verde · build a teacher's class book into one file, launcher/class-book/ClassBook.gs, to paste into a new Google Sheet's Apps
 * Script. It adds the names of the skills and the mistakes, so the Sheet uses the game's own words (M3l).
 *
 * Since M4a it also carries the dashboard: one page with its script, its look and the game's words inside it, and a made-up class to
 * try it with. The same page, with the same made-up class, is the demo (build_dash_demo.ts).
 *
 * Run:  npx tsx tools/launcher/build_class_book.ts
 */
import { KINDS, KIND_IDS } from '../../src/game/plans';
import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SKILLS } from '../../src/math/skills';
import { MISCONCEPTIONS } from '../../src/math/misconceptions';
import { STEPS } from '../../src/game/steps';
import { SKILL_ORDER, UNITS_SHOWN } from '../../src/game/log';
import { SKILL_UNIT } from '../../src/math/skills';
import { dashNames } from './dash_names';
import { DEMO_CLASS, DEMO_DAY, demoClass } from './demo_class';

const DIR = resolve(import.meta.dirname, '../../launcher/class-book');
const FONT = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;700&display=swap';
/** The functions that read a line, word for word as the Sheet has them, so the two can't read it differently. */
function reader(server: string, names: object): string {
  const cut = (name: string) => { const i = server.indexOf(`function ${name}(`), j = server.indexOf('\n}\n', i); if (i < 0 || j < 0) throw new Error(`no ${name} in server.js`); return server.slice(i, j + 2); };
  return `(function(){var VERDE_NAMES=${JSON.stringify(names)};${cut('verdeCheck_')}${cut('verdeRead_')}window.verdeRead=verdeRead_;})();`;
}
/** The dashboard: its look and its script, ready for a class's numbers where VERDE_DATA goes. */
export function dashParts(): { css: string; script: string } {
  const names = dashNames(DEMO_DAY), server = readFileSync(join(DIR, 'server.js'), 'utf8');
  const js = buildSync({ entryPoints: [join(DIR, 'dash/view.ts')], bundle: true, write: false, format: 'iife', minify: true, target: 'es2020', legalComments: 'none', charset: 'utf8', define: { DASH_NAMES: JSON.stringify(names) } }).outputFiles[0].text.trim();
  const css = buildSync({ entryPoints: [join(DIR, 'dash/dash.css')], write: false, minify: true, charset: 'utf8' }).outputFiles[0].text.trim();
  if (/<\/script/i.test(js)) throw new Error('the dashboard script would end its own tag');
  return { css, script: `${reader(server, { skills: Object.fromEntries(Object.keys(names.skills).map((k) => [k, 1])), kinds: Object.fromEntries(Object.keys(names.kinds).map((k) => [k, 1])) })}/*VERDE_DATA*/${js}` };
}
export function dashPage(): string {
  const { css, script } = dashParts();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Verde class dashboard</title><link rel="stylesheet" href="${FONT}"><style>${css}</style></head><body><div id="app"></div><script>${script}</script></body></html>`;
}
export const demoData = () => ({ cls: DEMO_CLASS, today: DEMO_DAY, demo: true, unread: 0, goals: { steps: {} }, students: demoClass() });

export function classBook(): string {
  const order = [...UNITS_SHOWN].reverse().flatMap((u) => SKILL_ORDER.filter((s) => SKILL_UNIT[s] === u)); // the unit being taught comes first, as in the teacher view
  const names = {
    units: UNITS_SHOWN, order,
    skills: Object.fromEntries(order.map((s) => [s, { name: STEPS[s].name, steps: SKILLS[s].rungs.length, standard: SKILLS[s].standard.replace(/^KY\.5\./, '').replace(/\s*\(.*\)$/, '') }])),
    ideas: Object.fromEntries(Object.values(MISCONCEPTIONS).map((m) => [m.id, m.label])),
    kinds: Object.fromEntries(KIND_IDS.map((k) => [k, KINDS[k].name])),
  };
  const server = readFileSync(join(DIR, 'server.js'), 'utf8').trimEnd();
  return `${server}\n\n/* The game's own names for its skills and mistakes (built from src/). */\nvar VERDE_NAMES = ${JSON.stringify(names, null, 1)};\n\n/* The dashboard's page (built from launcher/class-book/dash/). */\nvar VERDE_DASH = ${JSON.stringify(dashPage())};\n\n/* A made-up class to try it with. Nobody in it is a student. */\nvar VERDE_DEMO = ${JSON.stringify(demoData())};\n`;
}
if (process.argv[1]?.endsWith('build_class_book.ts')) {
  const text = classBook();
  for (const banned of [/mastered/i, /UrlFetchApp/, /MailApp|GmailApp/, /DriveApp/]) if (banned.test(text)) throw new Error(`the class book has ${banned}`);
  writeFileSync(join(DIR, 'ClassBook.gs'), text);
  console.log(`wrote launcher/class-book/ClassBook.gs (${text.length.toLocaleString('en-US')} characters)`);
}
