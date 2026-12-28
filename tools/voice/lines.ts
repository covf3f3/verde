/**
 * Verde · lines to test the voices' words on (M3x): the game's own sentences and problems, as they're read aloud, with the sounds
 * pronounce.ts gives them. words.py compare holds them up against espeak.
 */
import ts from 'typescript';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pieces, readWords } from '../../src/game/pronounce';
import { unpictured } from '../../src/game/speech';
import { speakable } from '../../src/math/words';
import { generate } from '../../src/math/generators';
import { SKILLS } from '../../src/math/skills';
import type { SkillId } from '../../src/math/problem';

const ROOT = resolve(import.meta.dirname, '../..'), list = readWords(readFileSync(join(ROOT, 'tools/voice/words.txt'), 'utf8')), lines = new Set<string>();
for (const f of readdirSync(join(ROOT, 'src/game'))) {
  if (!f.endsWith('.ts') || f === 'names.ts') continue;
  const src = ts.createSourceFile(f, readFileSync(join(ROOT, 'src/game', f), 'utf8'), ts.ScriptTarget.Latest, true);
  const walk = (n: ts.Node): void => { if (ts.isStringLiteral(n) && /^[A-Z“][^<>{}]{18,}[.!?”]$/.test(n.text)) lines.add(n.text); ts.forEachChild(n, walk); };
  walk(src);
}
for (const s of Object.keys(SKILLS) as SkillId[]) SKILLS[s].rungs.forEach((_, k) => { for (let seed = 1; seed <= 4; seed++) { const p = generate(s, k + 1, seed); lines.add(p.say); p.worked.forEach((w) => lines.add(w)); } });
for (const l of lines) { const said = speakable(unpictured(l)); console.log(JSON.stringify({ said, sounds: pieces(said, list).map((p) => p.sounds).join(' ') })); }
