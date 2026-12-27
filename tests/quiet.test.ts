import { describe, expect, it } from 'vitest';
import { answers, endOf, fold, hasWork } from '../src/game/quiet';
import type { RulerChoice } from '../src/game/data';
import { foundTown, newRealm, noteLook, realmProblem, storesMoved, storesText, type Realm } from '../src/game/realm';
import { Q } from '../src/math/rational';

const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['green-thumb', 'coin-keeper', 'sage'] };
const town = (): Realm => foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');

describe('the answer shows, and its working waits behind a tap (M3q) [Sean 12/27]', () => {
  it('keeps only what each sum comes to, and every word around it', () => {
    for (const [full, short] of [
      ['🍞 Food: 402 + 12 made − 11 eaten = 403.', '🍞 Food: 403.'],
      ['🪙 60.35 − 3 = 57.35 gold · 🪵 62 − 7 = 55 wood', '🪙 57.35 gold · 🪵 55 wood'],
      ['Not enough yet: 4 − 3 = 1 more stone.', 'Not enough yet: 1 more stone.'],
      ['Strength going in: yours 39.0, theirs 16.8. Your lead: 39.0 − 16.8 = 22.2. The greater strength won.', 'Strength going in: yours 39.0, theirs 16.8. Your lead: 22.2. The greater strength won.'],
      ['🐝 8 × 1.5 + 🏏 1.0 = 13.0', '13.0'],
      ['Each right answer does 1/6 × 30 = 5 work.', 'Each right answer does 5 work.'],
      ['It costs up to 14 citizens × 0.3 = 4.2 gold.', 'It costs up to 4.2 gold.'],
      ['3/4 × 3.5 = 2.625, kept to copper: 2.62 gold', '2.62 gold'],
      ['3/4 × 3 = 2.25, whole ones only: 2 stone', '2 stone'],
      ['The army sets out on day 60: 60 − 53 = 7 days from now.', 'The army sets out on day 60: 7 days from now.'],
      ['Your army’s first hit is × 1.7: 1 + 0.5 for the plan + 0.2 for your ruler’s skill = 1.7.', 'Your army’s first hit is × 1.7.'],
      ['The Town Hall in Clover Hollow: 5 + 5.25 = 10.25 of 30 work.', 'The Town Hall in Clover Hollow: 10.25 of 30 work.'],
      ['Work would be 9 × 1 1/4 = 11.25.', 'Work would be 11.25.'],
    ]) expect(answers(full), full).toBe(short);
  });
  it('leaves a line with nothing to work out alone', () => {
    for (const l of ['The storm soaked 4 wood.', 'Raiders reach the gate on day 40.', 'Which is greater: 12.0 or 12.2?']) { expect(answers(l)).toBe(l); expect(hasWork(l)).toBe(false); }
  });
  it('says only where a chain of sums ends up', () => {
    expect(endOf('⚔️ A round of your army’s hits: 1.5 + 0.2 = 1.7 · 🐝 8 × 1.7 = 13.6 · 13.6 + 🏏 1.0 = 14.6.')).toBe('⚔️ A round of your army’s hits: 14.6.');
  });
  it('marks each answer, in order, so each can be tapped', () => {
    expect(fold('Your towns: 2 + 1 = 3. King Otto’s: 2 − 1 = 1.').filter((p) => p.a).map((p) => p.t)).toEqual(['3', '1']);
  });
});

describe('what an act did to the stores (moment.ts) [Sean 12/27: "when the student acts", one equation, big, then gone]', () => {
  it('lists every store that moved, gold first, and the same sums storesText writes', () => {
    const was: Realm = { ...town(), gold: Q.dec('60.35').toJSON(), wood: 62, stone: 61 }, now: Realm = { ...was, gold: Q.dec('57.35').toJSON(), wood: 55, stone: 58 };
    expect(storesMoved(was, now).map((x) => [x.name, x.left])).toEqual([['gold', '60.35 − 3'], ['wood', '62 − 7'], ['stone', '61 − 3']]);
    expect(storesText(was, now)).toBe('🪙 60.35 − 3 = 57.35 gold · 🪵 62 − 7 = 55 wood · 🪨 61 − 3 = 58 stone');
    expect(storesMoved(was, was)).toEqual([]);
  });
});

describe('does anyone tap to see the math? (the data gate)', () => {
  it('counts taps and the days they came on, and a save keeps the count', () => {
    let r = town();
    r = noteLook(noteLook(r));
    expect(r.looks).toEqual([2, 1, r.day]);
    r = noteLook({ ...r, day: r.day + 1 });
    expect(r.looks).toEqual([3, 2, r.day]);
    expect(realmProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(realmProblem(JSON.parse(JSON.stringify({ ...r, looks: [1, 2, 3] })))).toBe('looks');
  });
});
