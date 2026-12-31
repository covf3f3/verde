import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Class names are shared by every screen, and one screen's new name has changed another screen four times now (`go`, `steps`, `waiting`, and `jname`, which
 * pushed the batteries' names onto a second line in M5a). A name styled on its own in two places is how that happens, so a new one has to be on purpose.
 */
const ON_PURPOSE = ['go', 'quiet', 'danger', 'pill', 'peoples', 'card', 'helpbox', 'planboard', 'cartboard', 'sortboard', 'planpick', 'spotboard', 'rside', 'rmain', 'rtown', 'rruler', 'bayslot', 'bayboard', 'skillcard', 'stepstar', 'teacherhead', 'keepsakepic', 'lorecol', 'powerpanel', 'researchpanel', 'phead', 'cutbtn', 'cutnote', 'spellcard', 'rvcard', 'unitpic', 'fightbox', 'fbtop', 'fbfield', 'fmthen', 'fmhp', 'evwords', 'howbtn', 'hallnow', 'sortrow', 'fcans', 'booktabs', 'gitem', 'gside', 'pickmany'];
describe('the style sheet', () => {
  it('styles no class name in two places, unless it’s on purpose', () => {
    const rule = /@(?:keyframes|media)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, css = readFileSync('src/game/style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(rule, ''), n = new Map<string, number>();
    for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const s of m[1].split(',')) { const c = /^\s*\.([a-zA-Z][\w-]*)\s*$/.exec(s)?.[1]; if (c) n.set(c, (n.get(c) ?? 0) + 1); }
    expect(n.size).toBeGreaterThan(700); const twice = [...n].filter(([, k]) => k > 1).map(([c]) => c);
    expect(twice.filter((c) => !ON_PURPOSE.includes(c)), 'pick another name, or add it to ON_PURPOSE').toEqual([]);
  });
});
