/**
 * Verde · build a teacher's class book into one file, launcher/class-book/ClassBook.gs, to paste into a new Google Sheet's Apps
 * Script. It adds the names of the skills and the mistakes, so the Sheet uses the game's own words (M3l).
 *
 * Run:  npx tsx tools/launcher/build_class_book.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SKILLS } from '../../src/math/skills';
import { MISCONCEPTIONS } from '../../src/math/misconceptions';
import { STEPS } from '../../src/game/steps';
import { SKILL_ORDER, UNITS_SHOWN } from '../../src/game/log';
import { SKILL_UNIT } from '../../src/math/skills';

const DIR = resolve(import.meta.dirname, '../../launcher/class-book');
export function classBook(): string {
  const order = [...UNITS_SHOWN].reverse().flatMap((u) => SKILL_ORDER.filter((s) => SKILL_UNIT[s] === u)); // the unit being taught comes first, as in the teacher view
  const names = {
    units: UNITS_SHOWN, order,
    skills: Object.fromEntries(order.map((s) => [s, { name: STEPS[s].name, steps: SKILLS[s].rungs.length, standard: SKILLS[s].standard.replace(/^KY\.5\./, '').replace(/\s*\(.*\)$/, '') }])),
    ideas: Object.fromEntries(Object.values(MISCONCEPTIONS).map((m) => [m.id, m.label])),
  };
  const server = readFileSync(join(DIR, 'server.js'), 'utf8').trimEnd();
  return `${server}\n\n/* The game's own names for its skills and mistakes (built from src/). */\nvar VERDE_NAMES = ${JSON.stringify(names, null, 1)};\n`;
}
if (process.argv[1]?.endsWith('build_class_book.ts')) {
  const text = classBook();
  for (const banned of [/mastered/i, /UrlFetchApp/, /MailApp|GmailApp/, /DriveApp/]) if (banned.test(text)) throw new Error(`the class book has ${banned}`);
  writeFileSync(join(DIR, 'ClassBook.gs'), text);
  console.log(`wrote launcher/class-book/ClassBook.gs (${text.length.toLocaleString('en-US')} characters)`);
}
