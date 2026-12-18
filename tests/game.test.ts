import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEAVES, PEOPLES, RULERS, TALENTS, choiceProblems, fullName, type RulerChoice } from '../src/game/data';
import { NAME_MAX, REALM_MAX, cleanName, nameBlocked, rollName, rollRealm } from '../src/game/names';
import { fromCode, toCode, type SaveData } from '../src/game/save';

const rot13 = (s: string) => s.replace(/[a-z]/gi, (c) => {
  const b = c <= 'Z' ? 65 : 97;
  return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b);
});

describe('ruler creation data', () => {
  it('has twelve rulers, six queens and six kings, each with art', () => {
    const art = JSON.parse(readFileSync(new URL('../art/rulers/rulers.json', import.meta.url), 'utf8'));
    expect(RULERS.map((r) => r.id)).toEqual(art.rulers.map((r: { id: string }) => r.id));
    expect(RULERS.filter((r) => r.title === 'Queen')).toHaveLength(6);
  });

  it('suggests three different, real talents for every ruler', () => {
    for (const r of RULERS) {
      expect(new Set(r.suggested).size).toBe(LEAVES);
      for (const t of r.suggested) expect(TALENTS.some((x) => x.id === t)).toBe(true);
    }
  });

  it('talents change strategy, never the math', () => {
    for (const t of TALENTS) expect(t.text).not.toMatch(/calculator|skip|easier|fewer problems|answer/i);
    expect(new Set(TALENTS.map((t) => t.id)).size).toBe(TALENTS.length);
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
