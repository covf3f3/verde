/** What a ruler is called, and how they sound (M5h) [Sean 1/1/2027: two choices of the student's, and neither one decides the other]. */
import { describe, expect, it } from 'vitest';
import { RULERS, TITLES, VOICES, choiceProblems, fullName, voiceOf, type RulerChoice, type Title } from '../src/game/data';
import { READERS } from '../src/game/voices';
import { RIVALS } from '../src/game/rivals';
import { foundTown, newRealm } from '../src/game/realm';
import { fromCode, toCode } from '../src/game/save';

const who = (x: Partial<RulerChoice> = {}): RulerChoice => ({ portrait: 'ruler-05', title: 'Captain', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'], ...x });

describe('titles and voices', () => {
  it('has a range of titles, in alphabetical order, and most of them fit anyone', () => {
    expect(TITLES.length).toBeGreaterThanOrEqual(6);
    expect([...TITLES].sort()).toEqual([...TITLES]);
    expect(TITLES.filter((t) => t !== 'King' && t !== 'Queen').length).toBeGreaterThanOrEqual(4);
    for (const title of TITLES) expect(fullName(who({ title }))).toBe(`${title} Marigold of Mossmere`);
  });
  it('lets every title go with every voice and every portrait', () => {
    for (const title of TITLES) for (const { id: voice } of VOICES) for (const r of RULERS) expect(choiceProblems(who({ title, voice, portrait: r.id }))).toEqual([]);
  });
  it('speaks in the voice the student picked, whatever the title', () => {
    for (const title of TITLES) expect(VOICES.map((v) => voiceOf(who({ title, voice: v.id })))).toEqual(VOICES.map((v) => v.role));
    for (const v of VOICES) expect(READERS[v.role].id).toBe(v.id);
  });
  it('keeps the voice an older realm has always had', () => {
    expect([voiceOf(who({ title: 'King' })), voiceOf(who({ title: 'Queen' })), voiceOf(who({ title: 'Wizard' }))]).toEqual(['King', 'Queen', 'narrator']);
    expect(choiceProblems(who({ title: 'Queen' }))).toEqual([]);
  });
  it('turns away a title or a voice that isn’t on the list', () => {
    expect(choiceProblems(who({ title: 'Boss' as Title }))).toEqual(['title']);
    expect(choiceProblems(who({ title: '' as Title }))).toEqual(['title']);
    expect(choiceProblems(who({ voice: 'robot' as never }))).toEqual(['voice']);
  });
  it('comes back whole from a save code', async () => {
    const ruler = who({ title: 'Keeper', voice: 'john' }), save = { v: 1 as const, seq: 1, slot: 'realm-1' as const, savedAt: 1766070000000, game: 'M5h', step: 'planted' as const, ruler, realm: foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow') };
    expect((await fromCode(await toCode(save as never)))?.ruler).toEqual(ruler);
  });
  it('gives voices numbers, not names or a boy’s and a girl’s', () => {
    expect(VOICES.map((v) => v.name)).toEqual(['Voice 1', 'Voice 2', 'Voice 3']);
  });
  it('never calls the student’s own ruler a king, a queen, he or she in what a neighbor says', () => {
    const lines = JSON.stringify(Object.values(RIVALS).map((v) => v.says ?? v));
    for (const m of lines.matchAll(/your (majesty|highness)|fellow (king|queen)|(good|dear) (sir|lady|king|queen)\b/gi)) throw new Error(m[0]);
  });
});
