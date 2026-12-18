import { describe, expect, it } from 'vitest';
import { Q, roundTo, truncTo } from '../src/math/rational';
import { decimalWords, expandedForm, fractionWords, intWords } from '../src/math/words';

describe('Q exact arithmetic', () => {
  it('adds tenths exactly (the floating-point trap)', () => {
    expect(Q.dec('0.1').add(Q.dec('0.2')).toDecimal()).toBe('0.3');
  });
  it('keeps lowest terms and a positive denominator', () => {
    expect(Q.of(6, 8).toFraction()).toBe('3/4');
    expect(Q.of(3, -4).toFraction()).toBe('-3/4');
  });
  it('lines decimals up by value, not by digits', () => {
    expect(Q.dec('3.5').add(Q.dec('1.25')).toDecimal()).toBe('4.75');
    expect(Q.int(5).sub(Q.dec('1.37')).toDecimal()).toBe('3.63');
  });
  it('multiplies decimals by place value', () => {
    expect(Q.int(3).mul(Q.dec('0.4')).toDecimal()).toBe('1.2');
    expect(Q.dec('2.4').mul(Q.dec('3.5')).toDecimal()).toBe('8.4');
  });
  it('adds unlike fractions and mixed numbers', () => {
    expect(Q.of(1, 2).add(Q.of(1, 3)).toFraction()).toBe('5/6');
    expect(Q.dec('2.75').add(Q.dec('3.5')).toMixed()).toBe('6 1/4');
    expect(Q.parse('4 1/3')!.sub(Q.parse('1 3/4')!).toMixed()).toBe('2 7/12');
  });
  it('compares by value', () => {
    expect(Q.dec('0.8').cmp(Q.dec('0.75'))).toBe(1);
    expect(Q.dec('0.50').cmp(Q.dec('0.5'))).toBe(0);
    expect(Q.dec('0.405').cmp(Q.dec('0.45'))).toBe(-1);
  });
  it('writes decimals with a leading zero and groups thousands', () => {
    expect(Q.of(1, 2).toDecimal()).toBe('0.5');
    expect(Q.int(3600).toDecimal()).toBe('3,600');
    expect(Q.dec('4').toDecimal(1)).toBe('4.0');
    expect(Q.dec('2.5').toDecimal(2)).toBe('2.50');
  });
  it('refuses to invent a decimal for 1/3', () => {
    expect(() => Q.of(1, 3).toDecimal()).toThrow();
  });
  it('floors exactly', () => {
    expect(Q.dec('4.75').floor()).toBe(4);
    expect(Q.of(-1, 2).floor()).toBe(-1);
  });
});

describe('reading what a student typed', () => {
  it.each([
    ['4.75', '19/4'], ['.5', '1/2'], ['0.50', '1/2'], ['3,600', '3600/1'], ['$2.50', '5/2'],
    ['3/4', '3/4'], ['2 1/4', '9/4'], [' 2  1 / 4 ', '9/4'], ['5/4', '5/4'], ['12', '12/1'], ['7.', '7/1'],
  ])('%s', (typed, json) => {
    expect(Q.parse(typed)!.toJSON()).toBe(json);
  });
  it.each(['', 'abc', '1/0', '3..5', '1.2.3', '2 1/0', '-'])('rejects %s', (typed) => {
    expect(Q.parse(typed)).toBeNull();
  });
});

describe('rounding', () => {
  it('rounds half up by place', () => {
    expect(roundTo(Q.dec('7.49'), 0).toDecimal()).toBe('7');
    expect(roundTo(Q.dec('7.5'), 0).toDecimal()).toBe('8');
    expect(roundTo(Q.dec('2.38'), 1).toDecimal()).toBe('2.4');
    expect(roundTo(Q.dec('3.96'), 1).toDecimal(1)).toBe('4.0');
    expect(roundTo(Q.dec('2.997'), 2).toDecimal(2)).toBe('3.00');
  });
  it('truncates without rounding', () => {
    expect(truncTo(Q.dec('2.38'), 1).toDecimal()).toBe('2.3');
  });
});

describe('number names', () => {
  it('reads decimals by place', () => {
    expect(decimalWords(Q.dec('347.392'))).toBe('three hundred forty-seven and three hundred ninety-two thousandths');
    expect(decimalWords(Q.dec('9.04'))).toBe('nine and four hundredths');
    expect(decimalWords(Q.dec('0.1'))).toBe('one tenth');
    expect(decimalWords(Q.dec('2.015'))).toBe('two and fifteen thousandths');
  });
  it('reads whole numbers and fractions', () => {
    expect(intWords(3600)).toBe('three thousand six hundred');
    expect(fractionWords(Q.of(3, 4))).toBe('three fourths');
    expect(fractionWords(Q.of(9, 4))).toBe('two and one fourth');
    expect(fractionWords(Q.of(1, 2))).toBe('one half');
  });
  it('writes expanded form, leaving out zero digits', () => {
    expect(expandedForm(Q.dec('304.68'))).toBe('300 + 4 + 0.6 + 0.08');
    expect(expandedForm(Q.dec('3.25'))).toBe('3 + 0.2 + 0.05');
  });
});

import { literalFractionWords, pieceNames } from '../src/math/words';
describe('piece names', () => {
  it.each([[2, 'halves'], [4, 'fourths'], [12, 'twelfths'], [15, 'fifteenths'], [20, 'twentieths'], [24, 'twenty-fourths'], [18, 'eighteenths'], [21, 'twenty-firsts'], [100, 'hundredths']])('%i', (d, name) => {
    expect(pieceNames(d)[1]).toBe(name);
  });
  it('reads a fraction as written', () => {
    expect(literalFractionWords('2 6/18')).toBe('two and six eighteenths');
    expect(literalFractionWords('4/4')).toBe('four fourths');
  });
});

import { speakable } from '../src/math/words';
describe('read-aloud', () => {
  it('speaks math by place value', () => {
    expect(speakable('3.5 + 1.25 = 4.75')).toBe('three and five tenths plus one and twenty-five hundredths equals four and seventy-five hundredths');
    expect(speakable('No. 3/5 is one of the parts')).toBe('No. three fifths is one of the parts');
    expect(speakable('2 1/4 − 1 3/4 = ?')).toBe('two and one fourth minus one and three fourths equals ?');
    expect(speakable('4.7 × 10² = 470')).toBe('four and seven tenths times ten to the second power equals four hundred seventy');
    expect(speakable('0.50 and 3,600')).toBe('fifty hundredths and three thousand six hundred');
  });
});
