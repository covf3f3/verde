import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pieces, readWords, soundIds, spellOut, wordSounds } from '../src/game/pronounce';
import { READERS } from '../src/game/voices';
import { unpictured } from '../src/game/speech';
import { speakable } from '../src/math/words';
import { generate } from '../src/math/generators';
import { SKILLS } from '../src/math/skills';
import type { SkillId } from '../src/math/problem';
import { allWords } from '../tools/voice/collect';

const list = readWords(readFileSync('tools/voice/words.txt', 'utf8')), say = (t: string) => pieces(speakable(unpictured(t)), list);

describe('the game’s own voices (M3x) [Sean 12/28: Norman, Cori and John]', () => {
  it('have a reader for each role, each pinned to a commit of its own', () => {
    expect([READERS.narrator.name, READERS.Queen.name, READERS.King.name]).toEqual(['Norman', 'Cori', 'John']);
    expect(new Set(Object.values(READERS).map((r) => r.ref)).size).toBe(3);
    for (const r of Object.values(READERS)) expect(r.ref).toMatch(/^[0-9a-f]{40}$/);
  });
  it('know nearly every word the game can say (if this fails, run python3 tools/voice/words.py)', () => {
    const missing = allWords().filter((w) => !list.has(w));
    expect(missing.length, missing.slice(0, 40).join(' ')).toBeLessThan(60); // the rest are worked out by rule
  }, 60000);
  it('know every word of every problem, its steps and its numbers', () => {
    const missing = new Set<string>();
    for (const s of Object.keys(SKILLS) as SkillId[]) SKILLS[s].rungs.forEach((_, k) => { for (let seed = 1; seed <= 25; seed++) { const p = generate(s, k + 1, seed);
      for (const t of [p.say, ...p.worked, p.answer.say]) for (const w of speakable(unpictured(t)).toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:'[a-z]+)*/g) ?? []) if (!list.has(w) && !list.has(w.replace(/'?s$/, ''))) missing.add(w); } });
    expect([...missing]).toEqual([]);
  });
  it('say tenths, hundredths and thousandths the clearest way that was found, never like tens, hundreds and thousands', () => {
    expect(['hundredths', 'thousandths', 'tenths'].map((w) => wordSounds(w, list))).toEqual(['hˈʌndɹɛtθs', 'θˈaʊzənd θs', 'tˈɛnθs']);
    for (const w of ['tenth', 'hundredth', 'thousandth']) expect(wordSounds(`${w}s`, list)).not.toBe(wordSounds(`${w.replace(/th$/, '')}s`, list));
  });
});

describe('a line in sounds', () => {
  it('is a sentence at a time, and a long first sentence starts at its first comma', () => {
    expect(say('Tap a citizen. They farm!').map((p) => [p.sounds.at(-1), p.words.length])).toEqual([['.', 3], ['!', 2]]);
    const long = say('Hank has five and six tenths pounds of pepper, and each bag holds eight tenths of a pound. How many bags does he fill?');
    expect(long.map((p) => p.sounds.at(-1))).toEqual([',', '.', '?']);
    expect(say('🌾 The farm is open!')[0].sounds).toBe(say('The farm is open!')[0].sounds);
    expect(say('')).toEqual([]);
  });
  it('runs little words together the way people do', () => {
    const one = (t: string) => say(t)[0].sounds;
    expect(one('The apple.')).toMatch(/^ðɪʲ ˈapəl/);
    expect(one('The town.')).toMatch(/^ðə /);
    expect(one('It is in the town.')).toContain('ɪnðə');
    expect(one('Your army.')).toMatch(/ɹ ˈɑːmi/);
    expect(one('Twenty-four.')).toMatch(/^twˈɛntifˈɔː/);
    expect(one('A cup of tea.')).toMatch(/^ɐ kˈʌp/);
  });
  it('reads numbers as words: 0.08 is eight hundredths', () => {
    expect(say('0.08 ÷ 4 = ?')[0].sounds).toBe(say('eight hundredths divided by four equals ?')[0].sounds);
  });
  it('gives the voices only sounds they know, with a start, rests and a stop', () => {
    const ids = soundIds('ðə.');
    expect(ids).toEqual([1, 0, 41, 0, 59, 0, 10, 0, 2]);
    const used = new Set([...list.values()].flat().join('')), lost = [...used].filter((c) => soundIds(c).length === 3);
    expect(lost).toEqual([]);
  });
  it('works out a name nobody has heard before', () => {
    for (const n of ['Zephyrine', 'Quillan', 'Brixton', 'Oakhurst', 'Tz', 'Xq']) expect(soundIds(spellOut(n)).length, n).toBeGreaterThan(3);
    expect(spellOut('Blake')).toBe('blˈeɪk');
    expect(spellOut('Emma')).toBe('ˈɛmə');
    expect(wordSounds('Quillan’s', list)).toMatch(/z$/);
  });
});
