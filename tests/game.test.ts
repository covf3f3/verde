import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEAVES, PEOPLES, PICKS, RULERS, TALENTS, choiceProblems, fullName, type RulerChoice } from '../src/game/data';
import { NAME_MAX, REALM_MAX, cleanName, nameBlocked, rollName, rollRealm } from '../src/game/names';
import { fromCode, toCode, type SaveData } from '../src/game/save';
import { genderOf, pickVoice, type VoiceLike } from '../src/game/speech';

const rot13 = (s: string) => s.replace(/[a-z]/gi, (c) => {
  const b = c <= 'Z' ? 65 : 97;
  return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b);
});

describe('ruler creation data', () => {
  it('has twelve rulers and the four rivals (M3v), each with art, and no portrait comes with a title or a voice (M5h)', () => {
    const art = JSON.parse(readFileSync(new URL('../art/rulers/rulers.json', import.meta.url), 'utf8'));
    const rivals = JSON.parse(readFileSync(new URL('../art/rivals/rivals.json', import.meta.url), 'utf8')).rivals.map((r: { id: string }) => r.id);
    expect(RULERS.slice(0, 12).map((r) => r.id)).toEqual(art.rulers.map((r: { id: string }) => r.id));
    for (const r of RULERS) expect(Object.keys(r), r.id).not.toContain('title');
    expect(RULERS.slice(12).map((r) => r.id).sort()).toEqual([...rivals].sort());
  });

  it('suggests three different talents a student can pick, for every ruler', () => {
    for (const r of RULERS) {
      expect(new Set(r.suggested).size).toBe(LEAVES);
      for (const t of r.suggested) expect(PICKS.some((x) => x.id === t), `${r.id}: ${t}`).toBe(true);
    }
  });

  it('talents change strategy, never the math', () => {
    for (const t of TALENTS) expect(t.text).not.toMatch(/calculator|skip|easier|fewer problems|answer/i);
    expect(new Set(TALENTS.map((t) => t.id)).size).toBe(TALENTS.length);
  });

  it('offers only talents that do something: Sharp Ear came back with Insight (M3a), and Peacemaker with the neighbors (M3b) [Sean 12/22]', () => {
    expect(PICKS).toHaveLength(12);
    expect(TALENTS.filter((t) => !PICKS.includes(t))).toEqual([]);
    // Each one is used in the game's code, outside the list itself.
    const src = readdirSync(new URL('../src/game/', import.meta.url)).filter((n) => n.endsWith('.ts') && n !== 'data.ts').map((n) => readFileSync(new URL(`../src/game/${n}`, import.meta.url), 'utf8')).join('\n');
    for (const t of PICKS) expect(src.includes(`'${t.id}'`), `${t.name} does nothing yet`).toBe(true);
    expect(choiceProblems({ portrait: 'ruler-02', title: 'King', name: 'Alder', realm: 'Mossmere', people: 'hive', talents: ['sage', 'sharp-ear', 'keen-eye'] })).toEqual([]);
  });

  it('accepts a whole choice and names what is missing otherwise', () => {
    const c: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'sage', 'beloved'] };
    expect(choiceProblems(c)).toEqual([]);
    expect(fullName(c)).toBe('Queen Marigold of Mossmere');
    expect(choiceProblems({ ...c, talents: ['sage', 'sage', 'beloved'] })).toEqual(['talents']);
    expect(choiceProblems({ ...c, name: '  ', people: undefined as never })).toEqual(['name', 'people']);
    expect(PEOPLES.map((p) => p.id)).toEqual(['hive', 'bramble']);
  });
});

describe('names', () => {
  it('rolls plant names that fit and pass the filter', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2000; i++) {
      const n = rollName(rnd), r = rollRealm(rnd);
      expect(n.length).toBeLessThanOrEqual(NAME_MAX);
      expect(r.length).toBeLessThanOrEqual(REALM_MAX);
      expect(nameBlocked(n) || nameBlocked(r)).toBe(false);
      expect(r).not.toMatch(/(.)\1\1/);
    }
  });

  it('keeps only letters, spaces, hyphens and apostrophes', () => {
    expect(cleanName('  Ana<b>!!  María-Jo’s 2', 20)).toBe('Anab María-Jo’s ');
    expect(cleanName('Abcdefghijklmnopqrstuvwxyz', NAME_MAX)).toHaveLength(NAME_MAX);
  });

  it('turns away rude names, including disguised ones', () => {
    for (const bad of ['Shpx', 'shhhpx', 'S h p x', 'Fuvg Pnfgyr', 'oVgpu', 'Avttre', 'Ohgg Gbja', 'Uryy', 'Ubgnff', 'Wnpxnff'].map(rot13)) {
      expect(nameBlocked(bad), bad).toBe(true);
    }
    expect(nameBlocked(rot13('Fu1g'))).toBe(true); // leetspeak
  });

  it('lets ordinary names through', () => {
    for (const ok of ['Cassidy', 'Peacock', 'Hancock', 'Dickson', 'Nigel', 'Bob', 'Kirk', 'Essex', 'Hazel', 'Butterfly Glen', 'Assisi', 'Shellbrook', 'Raccoon Hollow', 'Marigold', 'Mossmere', 'Japonica'])
      expect(nameBlocked(ok), ok).toBe(false);
  });
});

describe('save codes', () => {
  const save: SaveData = {
    v: 1, seq: 1766070000000, slot: 'realm-2', createdAt: 1766070000000, savedAt: 1766070000500, day: 1,
    ruler: { portrait: 'ruler-03', title: 'Queen', name: 'Iris', realm: 'Starhollow', people: 'bramble', talents: ['keen-eye', 'sage', 'wayfinder'] },
  };

  it('round-trips a realm exactly', async () => {
    const code = await toCode(save);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await fromCode(code)).toEqual(save);
    expect(await fromCode(`  ${code.slice(0, 40)}\n${code.slice(40)} `)).toEqual(save);
  });

  it('turns away anything that is not a whole Verde save', async () => {
    const code = await toCode(save);
    expect(await fromCode(code.slice(0, code.length - 6))).toBeNull();
    expect(await fromCode('hello there')).toBeNull();
    expect(await fromCode('')).toBeNull();
    expect(await fromCode(await toCode({ ...save, v: 2 as 1 }))).toBeNull();
    expect(await fromCode(await toCode({ ...save, ruler: { ...save.ruler, talents: ['sage'] } }))).toBeNull();
  });
});

describe('voices', () => {
  const android = (code: string, net = true): VoiceLike => ({ name: `Android Speech Services by Google en-us-x-${code}-${net ? 'network' : 'local'}`, lang: 'en-US', localService: !net });
  const chromebook = [android('iol'), android('iol', false), android('iom', false), android('tpd'), android('tpc'), android('sfg', false),
    { name: 'Google US English', lang: 'en-US', localService: false }, { name: 'Google français', lang: 'fr-FR', localService: false }];

  it('knows the Chromebook voices from Readium\'s list', () => {
    expect(genderOf(android('iol'))).toBe('male');
    expect(genderOf(android('tpc', false))).toBe('female');
    expect(genderOf({ name: 'Android Speech Recognition and Synthesis from Google en-us-x-tpd-network', lang: 'en-US', localService: false })).toBe('male');
    expect(genderOf({ name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true })).toBe('female');
    expect(genderOf({ name: 'Google UK English Male', lang: 'en-GB', localService: false })).toBe('male');
    expect(genderOf({ name: 'Mystery Voice', lang: 'en-US', localService: true })).toBeUndefined();
  });

  it('gives the narrator, kings and queens their own voices on a Chromebook', () => {
    expect(pickVoice(chromebook, 'narrator').voice?.name).toMatch(/iol-network$/);
    expect(pickVoice(chromebook, 'King').voice?.name).toMatch(/iom-local$/);
    expect(pickVoice(chromebook, 'Queen').voice?.name).toMatch(/tpc-network$/);
    expect(pickVoice(chromebook, 'Queen').pitch).toBe(1);
  });

  it('finds male and female voices on other computers', () => {
    const windows = [{ name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true }, { name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true }];
    expect(pickVoice(windows, 'King').voice?.name).toMatch(/David/);
    expect(pickVoice(windows, 'Queen').voice?.name).toMatch(/Zira/);
  });

  it('shifts the pitch when a device has no voice of that kind', () => {
    const only = [{ name: 'Mystery Voice', lang: 'en-US', localService: true }];
    expect(pickVoice(only, 'King')).toEqual({ voice: only[0], pitch: 0.8 });
    expect(pickVoice(only, 'Queen')).toEqual({ voice: only[0], pitch: 1.25 });
    expect(pickVoice([], 'Queen').voice).toBeNull();
  });

  it('keeps a voice someone chose on this device, if it is still there', () => {
    expect(pickVoice(chromebook, 'Queen', chromebook[5].name).voice?.name).toBe(chromebook[5].name);
    expect(pickVoice(chromebook, 'Queen', 'A voice that is gone').voice?.name).toMatch(/tpc-network$/);
  });
});
