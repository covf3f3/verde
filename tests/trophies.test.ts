import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SHELF_IDS, TROPHIES, award, hasTrophy, noteFeat, popped, progressOf, saysOf, shelvesShown, shown, toUnveil, trophyCount, trophyOf, unveiled, waitingTrophies } from '../src/game/trophies';
import { foundTown, newRealm, realmProblem, type Realm } from '../src/game/realm';
import { CARRIED, onItsOwn, planted, recordOf, stamped } from '../src/game/player';
import { newArena } from '../src/game/arena';
import { newFacts } from '../src/game/facts';
import { newGuide } from '../src/game/guide';
import { newInsight } from '../src/game/insight';
import { collectKeepsake } from '../src/game/rewards';
import { SKILLS } from '../src/math/skills';
import type { RulerChoice } from '../src/game/data';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'coin-keeper', 'beloved'] };
const NOW = 1798000000000;
const wild = (): Realm => newRealm(ruler, 1766070000000, newGuide());
const town = (): Realm => foundTown(wild(), ruler, 'Clover Hollow');
const got = (r: Realm) => TROPHIES.filter((t) => hasTrophy(award(r, NOW), t.id)).map((t) => t.id);

describe('trophies (M3u) [Sean 12/27: "we don’t have an achievements feature, which we should definitely include"]', () => {
  it('has a shelf for each, no more than eight to a shelf, and every one once', () => {
    expect(new Set(TROPHIES.map((t) => t.id)).size).toBe(TROPHIES.length);
    expect(new Set(TROPHIES.map((t) => t.name)).size).toBe(TROPHIES.length);
    for (const s of SHELF_IDS) { const n = TROPHIES.filter((t) => t.shelf === s).length; expect(n, s).toBeGreaterThan(3); expect(n, s).toBeLessThanOrEqual(8); }
  });
  it('says what to do and what the student did, in a few plain words', () => {
    for (const t of TROPHIES) {
      expect(t.did, t.id).toMatch(/[.!]$/);
      expect(t.did.split(' ').length, t.id).toBeLessThanOrEqual(13);
      if (t.shelf === 'surprise') expect(t.how, t.id).toBe(''); else { expect(t.how, t.id).toMatch(/\.$/); expect(t.how.split(' ').length, t.id).toBeLessThanOrEqual(14); }
    }
  });
  it('getting everything right is for the drums and battles only, on a shelf of its own, and nothing else needs it [Sean 12/31, 3:07 PM]', () => {
    expect(TROPHIES.filter((t) => t.shelf === 'perfect').map((t) => t.id)).toEqual(['string', 'clean-one', 'clean-two', 'clean-three', 'clean-four', 'wild', 'untouched', 'scratch']);
    const jammed = { ...town(), facts: newFacts(), arena: { ...newArena(), best: [[8, 0], [0, 10], [11, 0], [0, 0]] as [number, number][], clean: 1 } } as Realm;
    expect(got(jammed)).toEqual(expect.arrayContaining(['clean-one', 'clean-two', 'untouched'])); expect(got(jammed)).not.toEqual(expect.arrayContaining(['clean-three']));
    const own = { ...jammed, teacher: { ...jammed.teacher, pace: 'own' as const } }, t = trophyOf('clean-one')!; expect(saysOf(own, t).did).toMatch(/right\.$/); expect(saysOf(jammed, t).did).toMatch(/on the beat\.$/); expect(shown(own, trophyOf('string')!)).toBe(false);
    expect(got(noteFeat(town(), 'unhurt'))).toContain('scratch');
    for (const x of TROPHIES) expect(x.id).toMatch(/^[a-z-]{1,30}$/); // what every older version of the game takes in a save, too
  });
  it('never rewards speed, a perfect score or a pile of problems, and never says "mastered"', () => {
    for (const t of TROPHIES) expect(`${t.name} ${t.how} ${t.did}`, t.id).not.toMatch(/master|\bfast(?!!)|quick|perfect|in a row|first try|streak|percent|%|problems solved|excellent|amazing|smart/i);
  });
  it('starts a new student with none, and the first town earns the first', () => {
    expect(got(wild())).toEqual([]);
    expect(got(town())).toEqual(['roots']);
  });
  it('gives nothing but the trophy, once', () => {
    const r = town(), a = award(r, NOW);
    expect({ ...a, trophies: undefined }).toEqual({ ...r, trophies: undefined });
    expect(a.trophies).toEqual({ roots: [NOW, 0] });
    expect(award(a, NOW + 5)).toBe(a);
    expect(waitingTrophies(a).map((t) => t.id)).toEqual(['roots']);
    const b = popped(a, ['roots']);
    expect(b.trophies).toEqual({ roots: [NOW, 1] });
    expect(waitingTrophies(b)).toEqual([]);
    expect(trophyCount(b)).toBe(1);
  });
  it('earns the math shelf for habits: a win-back, help that led to a solution, close pins, and a mistake caught', () => {
    const r = town(), row = (first: number, second: number, helped: number) => [[first, second, helped, 0, 0]];
    expect(got({ ...r, tally: { cmp: row(50, 0, 0) } })).toEqual(['roots']); // fifty right on the first try earn nothing by themselves
    expect(got({ ...r, tally: { cmp: row(0, 0, 1) } })).toContain('help');
    expect(got({ ...r, wins: { cmp: [1, 0, 0] } })).toContain('back');
    expect(got({ ...r, wins: { cmp: [0, 4, 3] } })).not.toContain('back');
    expect(got({ ...r, tally: { cmp: row(0, 6, 0) }, wins: { round: [4, 0, 0] } })).toContain('fixer');
    expect(got({ ...r, insight: { ...newInsight(), wrong: [1, 0] } })).toContain('catch');
    expect(got({ ...r, steps: { cmp: [1] } })).toContain('star');
  });
  it('waits for a statue to be seen in town, not just collected [Sean 12/27]', () => {
    const all = { ...town(), steps: { cmp: SKILLS.cmp.rungs.map(() => 1) } }, r = collectKeepsake(all, 'cmp');
    expect(toUnveil(all)).toEqual([]);
    expect(toUnveil(r)).toEqual(['cmp']);
    expect(got(r)).not.toContain('statue');
    const seen = unveiled(r, ['cmp']);
    expect(toUnveil(seen)).toEqual([]);
    expect(got(seen)).toContain('statue');
  });
  it('counts the moments that leave nothing else behind', () => {
    const r = noteFeat(noteFeat(town(), 'wise'), 'won');
    expect(r.feats).toEqual({ wise: 1, won: 1 });
    expect(got(r)).toEqual(expect.arrayContaining(['win', 'wise']));
    expect(got(r)).not.toContain('odds');
  });
  it('doesn’t mention what hasn’t opened, and keeps the surprises a surprise', () => {
    const r = town(); // day 1, with the opening days on
    expect(shelvesShown(r)).toEqual(['math', 'realm', 'quest', 'surprise']);
    expect(shown(r, trophyOf('win')!)).toBe(true); // battles are there from the first town (M5h)
    for (const id of ['catch', 'gate', 'bloom', 'hello', 'breaker', 'palace', 'encore', 'city']) expect(shown(r, trophyOf(id)!), id).toBe(false);
    expect(shown({ ...r, guide: { ...r.guide!, all: true } }, trophyOf('bloom')!)).toBe(true);
    expect(shown({ ...r, trophies: { bloom: [NOW, 1] } }, trophyOf('bloom')!)).toBe(true); // earned in another realm
  });
  it('never shows more progress than it takes', () => {
    const r = { ...town(), wins: { cmp: [40, 0, 0] } };
    for (const t of TROPHIES) { const n = progressOf(r, t); expect(n).toBeLessThanOrEqual(t.need); expect(n).toBeGreaterThanOrEqual(0); }
    expect(progressOf(r, trophyOf('fixer')!)).toBe(10);
  });
  it('belongs to the student: it comes along to a new realm, and not to somebody else’s', () => {
    expect(CARRIED).toEqual(expect.arrayContaining(['trophies', 'unveiled']));
    const first = { ...town(), math: { id: 7, at: 7, realms: 1 } }, r = stamped(first, award(unveiled(first, ['cmp']), NOW), NOW);
    expect(r.math!.at).toBe(NOW);
    const next = planted(wild(), recordOf(r), NOW + 1);
    expect(next.trophies).toEqual(r.trophies);
    expect(next.unveiled).toEqual(['cmp']); // the same statue doesn't have its moment again in every realm
    const other = onItsOwn(next, wild(), NOW + 2);
    expect(other.trophies).toBeUndefined();
    expect(other.unveiled).toBeUndefined();
  });
  it('keeps a save’s trophies in order', () => {
    const r = JSON.parse(JSON.stringify(noteFeat(award(town(), NOW), 'won')));
    expect(realmProblem(r)).toBeNull();
    for (const bad of [{ trophies: { roots: [1] } }, { trophies: { 'No!': [1, 1] } }, { unveiled: ['nope'] }, { feats: { won: -1 } }]) expect(realmProblem({ ...r, ...bad }), JSON.stringify(bad)).toBeTruthy();
  });
  it('checks for trophies every time the realm is saved, and shows them only on a realm’s own screens', () => {
    const src = readFileSync(join(__dirname, '../src/game/city.ts'), 'utf8');
    expect(src).toContain('award(next, now)');
    expect(src.match(/cheer\(\)/g)!.length).toBe(3); // its own line, the bottom bar's, and after a statue's moment
  });
});
