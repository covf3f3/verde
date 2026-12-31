/**
 * Verde · "Look What I Can Do": each skill's steps as "I can…" statements, in the style of Sean's
 * Unit 1 checklist ("These are the steps we are climbing… You are not racing anyone. You are
 * beating your own best."). One line per rung of the ladder (math/skills.ts), with that rung's
 * example. Growth against the student's own start; the game never says "mastered" (design doc §2).
 */
import type { SkillId } from '../math/problem';

/** Everything with a plant: the skills, and the math facts played on the drums (facts.ts, M5). */
export type PlantId = SkillId | 'facts';
export interface SkillSteps { name: string; color: string; steps: [string, string][] } // [I can…, example]

export const STEPS: Record<PlantId, SkillSteps> = {
  facts: {
    name: 'Math facts', color: '#b5368c', steps: [
      ['multiply by 2 right away.', '2 × 7 = 14'],
      ['multiply by 5 and 10 right away.', '5 × 8 = 40'],
      ['multiply by 0 and 1 right away.', '0 × 6 = 0, and 1 × 6 = 6'],
      ['multiply by 3 and 4 right away.', '4 × 7 = 28'],
      ['multiply by 9 right away.', '9 × 6 = 54'],
      ['multiply 6s, 7s and 8s by each other right away.', '7 × 8 = 56'],
      ['turn any fact around and divide.', '56 ÷ 7 = 8'],
    ],
  },
  pv: {
    name: 'What a digit is worth', color: '#f2c24e', steps: [
      ['tell what a digit is worth in a whole number.', 'In 4,372, the 3 is worth 300.'],
      ['tell what a digit is worth in tenths and hundredths.', 'In 6.48, the 4 is worth 0.4.'],
      ['compare a digit with the same digit one place over: 10 times as much, or 1/10 of.', 'In 7.7, the first 7 is worth 10 times the second.'],
      ['compare digits two places apart, out to thousandths: 100 times as much, or 1/100 of.', 'In 5.05, the first 5 is worth 100 times the second.'],
    ],
  },
  p10: {
    name: 'Times and divided by 10, 100, 1,000', color: '#e0716a', steps: [
      ['multiply a whole number by 10, 100 or 1,000.', '36 × 100 = 3,600'],
      ['multiply a decimal by 10, 100 or 1,000.', '5.22 × 100 = 522'],
      ['divide a decimal by 10 or 100.', '52.3 ÷ 10 = 5.23'],
      ['use exponents like 10² and 10³.', '4.7 × 10² = 470'],
    ],
  },
  read: {
    name: 'Reading and writing decimals', color: '#c98ad9', steps: [
      ['read and write tenths.', 'four and seven tenths = 4.7'],
      ['read and write hundredths, even with a zero inside.', 'nine and four hundredths = 9.04'],
      ['write a number in expanded form.', '304.68 = 300 + 4 + 0.6 + 0.08'],
      ['read and write thousandths.', 'two and fifteen thousandths = 2.015'],
    ],
  },
  cmp: {
    name: 'Comparing decimals', color: '#5aa0e0', steps: [
      ['compare tenths.', '0.6 > 0.4'],
      ['compare hundredths.', '0.42 > 0.35'],
      ['compare decimals with different numbers of digits.', '0.8 > 0.75'],
      ['tell when two decimals are equal, even written differently.', '0.5 = 0.50'],
      ['compare thousandths.', '0.45 > 0.405'],
    ],
  },
  round: {
    name: 'Rounding decimals', color: '#4fc1b8', steps: [
      ['round a decimal to the nearest whole number.', '7.45 rounds to 7.'],
      ['round to the nearest tenth.', '2.38 rounds to 2.4.'],
      ['round to the nearest hundredth.', '1.237 rounds to 1.24.'],
      ['round when there’s a 9.', '3.96 rounds to 4.0, and 3.94 rounds to 3.9.'],
    ],
  },
  addsub: {
    name: 'Adding and subtracting decimals', color: '#f0a04b', steps: [
      ['add and subtract tenths.', '2.3 + 1.4 = 3.7'],
      ['add tenths that make a whole.', '0.7 + 0.4 = 1.1'],
      ['add and subtract hundredths.', '5.62 − 1.27 = 4.35'],
      ['add and subtract decimals with different numbers of digits.', '3.5 + 1.25 = 4.75'],
      ['subtract a decimal from a whole number.', '5 − 1.37 = 3.63'],
    ],
  },
  mulw: {
    name: 'Multiplying decimals', color: '#7fc96b', steps: [
      ['multiply a whole number by tenths.', '3 × 0.4 = 1.2'],
      ['multiply a whole number by hundredths.', '6 × 0.25 = 1.5'],
      ['multiply a whole number by a decimal with ones, using an area model.', '4 × 2.35 = 9.4'],
      ['multiply a two-digit number by a decimal.', '24 × 0.15 = 3.6'],
      ['multiply a decimal by a decimal, using an area model.', '2.4 × 3.5 = 8.4'],
    ],
  },
  divd: {
    name: 'Dividing decimals', color: '#8a9be0', steps: [
      ['divide by renaming in tens or hundreds.', '240 ÷ 4 is 24 tens ÷ 4 = 6 tens = 60'],
      ['share tenths or hundredths into equal groups.', '2.8 ÷ 4 = 0.7'],
      ['share decimals when I need to regroup.', '7.35 ÷ 5 = 1.47'],
      ['find how many groups when I divide by a decimal.', '2.4 ÷ 0.3 = 8'],
      ['divide across places, and tell if the answer is more or less than the start.', '1.2 ÷ 0.04 = 30'],
    ],
  },
  fadd: {
    name: 'Adding and subtracting fractions', color: '#e08ab8', steps: [
      ['add and subtract fractions with the same denominator.', '2/5 + 1/5 = 3/5'],
      ['add fractions when one denominator is a multiple of the other.', '1/2 + 1/4 = 3/4'],
      ['add and subtract fractions with unlike denominators.', '1/2 + 1/3 = 5/6'],
      ['add and subtract mixed numbers.', '2 1/4 + 1 1/2 = 3 3/4'],
      ['add and subtract mixed numbers when I need to regroup.', '4 1/3 − 1 3/4 = 2 7/12'],
    ],
  },
  fest: {
    name: 'Estimating with fractions', color: '#d9c34a', steps: [
      ['compare a fraction with 1/2.', '3/8 is less than 1/2.'],
      ['tell if a sum is more or less than 1.', '3/5 + 1/2 is more than 1.'],
      ['estimate a sum with benchmark fractions.', '7/8 + 2/3 is about 1 1/2.'],
      ['tell if someone’s answer makes sense.', '2/5 + 1/2 = 3/7? No: the sum must be more than 1/2.'],
    ],
  },
  share: {
    name: 'Fair shares', color: '#e8894f', steps: [
      ['share things equally when none are left over.', '24 ÷ 6 = 4'],
      ['share the 1 that’s left over, too.', '13 ÷ 4 = 3 1/4'],
      ['share more than one left over.', '12 ÷ 5 = 2 2/5'],
      ['share when there are fewer things than sharers.', '5 ÷ 6 = 5/6'],
      ['work backward from a fair share.', '5 pies, and each table gets 5/8 of a pie: 8 tables.'],
    ],
  },
  fmul: {
    name: 'A fraction of a number', color: '#4fc1b8', steps: [
      ['find the total of equal groups of a fraction.', '6 × 2/3 = 4'],
      ['find a fraction of a group.', '2/3 of 18 = 12'],
      ['find a fraction of a number that doesn’t come out even.', '3/4 of 10 = 7 1/2'],
      ['find one part of a fraction.', '1/2 of 3/5 = 3/10'],
      ['find a fraction of a fraction.', '2/3 of 4/5 = 8/15'],
    ],
  },
  farea: {
    name: 'Area with fraction sides', color: '#c9a27a', steps: [
      ['find an area when one side is a fraction.', '5 × 3/4 = 3 3/4'],
      ['tell how much of a whole square one tile covers.', '1/3 × 1/4 = 1/12'],
      ['count tiles to find an area with two fraction sides.', '2/3 × 4/5 = 8/15'],
      ['find an area when one side is longer than 1.', '5/4 × 2/3 = 5/6'],
      ['find an area with mixed-number sides, using an area model.', '2 1/2 × 1 3/4 = 4 3/8'],
    ],
  },
  scale: {
    name: 'Stretch or shrink', color: '#b5715a', steps: [
      ['tell if a number stretches, shrinks or stays the same, without multiplying.', '1/2 × 14 is less than 14. 3 × 14 is more.'],
      ['tell what times a fraction does, under or over 1.', '5/6 × 12 is less than 12. 7/6 × 12 is more.'],
      ['tell what times a fraction does to another fraction.', '4/4 × 2/7 is the same as 2/7.'],
      ['tell what times a mixed number or a decimal does.', '1 1/8 × 4/5 is more than 4/5.'],
      ['work backward: tell what a number was multiplied by.', '18 became a little less than 18: times 8/9.'],
    ],
  },
  fword: {
    name: 'Fraction stories', color: '#8a6fc0', steps: [
      ['solve a story about part of an amount.', '3/4 of 20 feet is 15 feet.'],
      ['tell what a fraction is a part of, then pick the operation.', '2/5 of the rope, or 2/5 of a yard?'],
      ['solve a story about groups of a mixed number.', '3 pots of 1 3/4 cups is 5 1/4 cups.'],
      ['solve a story about part of a mixed number.', '2/3 of 3 1/2 miles is 2 1/3 miles.'],
      ['solve a story with two mixed numbers.', '2 1/2 hours at 1 1/2 miles an hour is 3 3/4 miles.'],
    ],
  },
  udiv: {
    name: 'Little pieces', color: '#3f8f86', steps: [
      ['find how many pieces fit in whole ones.', '3 ÷ 1/4 = 12'],
      ['share one piece, and name how big each share is.', '1/4 ÷ 3 = 1/12'],
      ['tell which story divides, and what gets divided.', '6 ÷ 1/2, 1/2 ÷ 6 or 6 × 1/2'],
      ['pick the operation, then solve with bigger numbers.', '8 ÷ 1/6 = 48, and 1/5 ÷ 4 = 1/20.'],
      ['work backward to find how big a piece is.', '4 jugs fill 20 mugs, so a mug is 1/5 of a jug.'],
    ],
  },
};
