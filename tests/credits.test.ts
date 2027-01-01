/**
 * The credits (credits.ts) [Sean 12/19]: every source is named, so a new song, sound or picture
 * can't ship without its credit.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CREDITS, MUSIC_TRACKS, creditsWords } from '../src/game/credits';

const ROOT = join(__dirname, '..');
const all = creditsWords();

describe('the credits', () => {
  it('name every music track in play/music/CREDITS.md, with its author', () => {
    const rows = readFileSync(join(ROOT, 'play/music/CREDITS.md'), 'utf8').split('\n').filter((l) => l.startsWith('| `'));
    expect(rows.length).toBe(MUSIC_TRACKS.length);
    for (const row of rows) {
      const cols = row.split('|').map((c) => c.trim());
      const track = cols[3];
      const credit = MUSIC_TRACKS.find((t) => track.startsWith(t.title));
      expect(credit, track).toBeTruthy();
      const author = cols[4].replace(/^sung by /, '').split(' (')[0];
      expect(credit!.by, track).toContain(author === 'cesisco' ? 'cesisco' : author);
    }
  });

  it('name every sound pack in art/sfx/CREDITS.md, and its maker', () => {
    const sfx = readFileSync(join(ROOT, 'art/sfx/CREDITS.md'), 'utf8');
    for (const pack of ['RPG Audio', 'Impact Sounds', 'RPG Sound Pack', '80 CC0 creature SFX', 'artisticdude', 'rubberduck', 'Virtuosity Drums', 'Versilian Studios', 'Karoryfer']) { expect(sfx).toContain(pack); expect(all).toContain(pack); }
    expect(all).toContain('Kenney');
  });

  it('name everyone Sean asked for: himself, Claudius, the picture tools, the framework, Learning Commons', () => {
    for (const name of ['Sean', 'Claudius', 'indispensable colleague', 'Anthropic', 'ChatGPT', 'Gemini', 'Fayette County Public Schools', 'Learning Commons', 'Illustrative Mathematics', 'Eedi', 'SIL International', 'Andika', 'Readium Foundation']) {
      expect(all, name).toContain(name);
    }
  });

  it('name no teacher by last name (the nods stay nods)', () => {
    expect(all).not.toMatch(/Bohman|Chojnacki/i);
  });

  it('every section has lines, and the license notices the build shows are on file', () => {
    for (const s of CREDITS) expect(s.lines.length, s.title).toBeGreaterThan(0);
    expect(readFileSync(join(ROOT, 'tools/game/readium-speech-LICENSE.txt'), 'utf8')).toContain('Copyright (c) 2024, Readium Foundation');
    expect(readFileSync(join(ROOT, 'node_modules/@fontsource/andika/LICENSE'), 'utf8')).toContain('SIL Open Font License, Version 1.1');
  });
});
