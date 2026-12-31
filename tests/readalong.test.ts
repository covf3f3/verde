import { describe, expect, it } from 'vitest';
import { findLine, lineUp, spokenWords, tokens } from '../src/game/readalong';
import { speakable } from '../src/math/words';

/** For each word a voice says, the written one that lights up. */
const lit = (text: string) => { const w = tokens(text), said = spokenWords(speakable(text)); return lineUp(w, said).map((k, i) => `${said[i].text}:${w[k].text}`); };
describe('reading along [Sean 12/31, 10:08 AM: "a visual indication of what it’s reading, like highlighting the words"]', () => {
  it('splits a line into its words, numbers and signs, a sentence at a time', () => {
    expect(tokens('Hank has 3/4 of a pound. Buy 1,250 or 3.5?').map((t) => `${t.line}${t.text}`)).toEqual(['0hank', '0has', '03', '04', '0of', '0a', '0pound', '1buy', '11,250', '1or', '13.5']);
    const s = 'It’s 6 × 7.', t = tokens(s); expect(t.map((x) => s.slice(x.from, x.to))).toEqual(['It’s', '6', '×', '7']);
  });
  it('lights the number while its words are said, and never falls behind', () => {
    expect(lit('Pay 3.5 gold now')).toEqual(['pay:pay', 'three:3.5', 'and:3.5', 'five:3.5', 'tenths:3.5', 'gold:gold', 'now:now']);
    expect(lit('What is 6 × 7 today?')).toEqual(['what:what', 'is:is', 'six:6', 'times:×', 'seven:7', 'today:today']);
    expect(lit('Take 3/4 of it')).toEqual(['take:take', 'three:3', 'fourths:4', 'of:of', 'it:it']);
    expect(lit('12 ÷ 4 = 3')).toEqual(['twelve:12', 'divided:÷', 'by:÷', 'four:4', 'equals:=', 'three:3']);
  });
  it('every word a voice says has a written one, in order, on all kinds of lines', () => {
    for (const s of ['The mice cut 4 pounds of cheese into slices that each weigh 1/3 of a pound. How many slices is that?', '2 1/2 × 3/4 = 1 7/8. That’s 1 7/8 cups.', 'Your farm is ready! Tap a citizen. Each eats 1 food a day: 12 − 7.5 = 4.5.', '10² × 4.7 = 470', 'No numbers here at all', '3', '$1,250.75 for 40 crates of 10s', 'is is is 3 is 4 is', 'Hive, Hive! 0.125 < 0.5 → smaller']) {
      const w = tokens(s), said = spokenWords(speakable(s)), up = lineUp(w, said);
      expect(up).toHaveLength(said.length); up.forEach((k, i) => { expect(k).toBeGreaterThanOrEqual(i ? up[i - 1] : 0); expect(k).toBeLessThan(w.length); }); expect(up.at(-1)).toBeGreaterThanOrEqual(w.length - 3);
      said.forEach((x, i) => { if (/^[a-z]/.test(w[up[i]].text) && w[up[i]].text !== x.text) throw new Error(`${s}: “${x.text}” lights “${w[up[i]].text}”`); });
    }
  });
  it('finds each sentence on the screen, whatever order it’s in, and lights nothing for one that isn’t there', () => {
    const screen = tokens('Back Hank’s order Settings How many slices is that? The mice cut 4 pounds of cheese into slices. Check 1 2 3').map((t) => t.text), at = findLine(tokens('The mice cut 4 pounds of cheese into slices. How many slices is that? Tap a number on the keypad.'), screen);
    expect(at.slice(0, 9).map((k) => screen[k])).toEqual(['the', 'mice', 'cut', '4', 'pounds', 'of', 'cheese', 'into', 'slices']); expect(at.slice(9, 14).map((k) => screen[k])).toEqual(['how', 'many', 'slices', 'is', 'that']); expect(at.slice(14).every((k) => k === -1)).toBe(true);
    const twice = tokens('Eat 1 food a day. Rest. Eat 1 food a day.').map((t) => t.text); expect(findLine(tokens('Eat 1 food a day.'), twice, (k) => k > 5)).toEqual([6, 7, 8, 9, 10]); // the one beside its own 🔊
  });
});
