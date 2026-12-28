/**
 * Verde · every word the game can say, for the voices' word list (M3x). Reads the words out of the game's own strings, and rolls
 * names the way the game does. Prints one word a line; words.py asks espeak how each one is said.
 *
 * Run:  npx tsx tools/voice/collect.ts > words.txt   (words.py runs it for you)
 */
import ts from 'typescript';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { rollName, rollRealm } from '../../src/game/names';
import { intWords, pieceNames } from '../../src/math/words';

const ROOT = resolve(import.meta.dirname, '../..');
/** The words in a source file's strings, but not the ones that only the computer reads. */
export function wordsIn(file: string): string[] {
  const out: string[] = [], src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const add = (raw: string, whole: boolean) => {
    const s = raw.replace(/\{\w+\}/g, ' '); // "{a} knots": a story with room for its numbers
    if (/[<>{}]|px\b|https?:|\bvar\(|rgba?\(|^#[0-9a-f]{3,8}$/i.test(s)) return;
    if (whole && /^[.#[]|[_=$]|^[a-z]+(?:-[a-z0-9]+)+$|^[a-z]+[A-Z]/.test(s)) return; // a selector, an id, a class name
    out.push(...(s.replace(/’/g, "'").match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) ?? []));
  };
  const walk = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) add(n.text, true);
    else if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) add(n.text, false);
    ts.forEachChild(n, walk);
  };
  walk(src);
  return out;
}
export function allWords(): string[] {
  const words = new Set<string>(), put = (w: string) => { if (w.length > 1 || /^[aAI]$/.test(w)) words.add(w.toLowerCase()); };
  for (const dir of ['src/game', 'src/math']) for (const f of readdirSync(join(ROOT, dir))) {
    if (!f.endsWith('.ts') || ['names.ts', 'sha256.ts', 'voiceGenders.ts', 'icons.ts', 'island_v1.ts'].includes(f)) continue; // names.ts keeps its rude words in code; its names are rolled below
    wordsIn(join(ROOT, dir, f)).forEach(put);
  }
  for (let k = 0; k < 4000; k++) for (const s of [rollName(), rollRealm()]) (s.match(/[A-Za-z']+/g) ?? []).forEach(put);
  for (let k = 0; k <= 100; k++) (intWords(k).match(/[a-z]+/g) ?? []).forEach(put);
  for (let d = 2; d <= 150; d++) for (const n of pieceNames(d)) (n.match(/[a-z]+/g) ?? []).forEach(put); // thirteenths, sixtieths
  for (const w of 'hundred thousand million tenth tenths hundredth hundredths thousandth thousandths half halves third thirds fourth fourths quarter fifth fifths sixth sixths seventh sevenths eighth eighths ninth ninths eleventh twelfth twelfths fifteenth fifteenths sixteenth twentieth twentieths thirtieth fortieth plus minus times divided by equals point zero king queen'.split(' ')) put(w);
  return [...words].sort();
}
if (process.argv[1]?.endsWith('collect.ts')) console.log(allWords().join('\n'));
