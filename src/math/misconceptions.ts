/**
 * Every wrong answer Verde offers is built from a named misconception, with its source.
 *
 * Sources, strongest first:
 *   framework  FCPS 2026-27 Unit 2 or Unit 3 framework, "Common Preconceptions/Misconceptions"
 *   im         Illustrative Mathematics "Building on Student Thinking" (curated), via Learning Commons
 *   eedi       Eedi misconception bank, matched to the standard by text similarity (approximate), via Learning Commons
 *   teacher    Seen by Sean in his students' work (confirmed 12/18/2026). Proposed by Claude, not found in the sources above.
 *   claude     Claude, unconfirmed: in no source above, and not yet seen in student work. Sean chose to use these for
 *              dividing decimals and review them after Lesson 17 (12/18/2026).
 * Three proposals Sean had not seen in his students' work were dropped 12/18: reversing "10 times as much" with
 * "1/10 of", writing 10 in a place when rounding up from a 9, and flipping which way a benchmark check should go.
 * Learning Commons pulled 12/18/2026, and again 12/22/2026 (see the design doc).
 */
export type Source = 'framework' | 'im' | 'eedi' | 'teacher' | 'claude';

export interface Misconception {
  id: string;
  label: string; // teacher-facing
  source: Source[];
  note?: string; // where it came from, specifically
}

const M = (id: string, label: string, source: Source[], note?: string): Misconception => ({ id, label, source, note });

export const MISCONCEPTIONS: Record<string, Misconception> = Object.fromEntries(
  [
    // place value
    M('face-value', 'Takes a digit to be worth its face value, whatever its place', ['eedi'], 'Eedi "Decimals in expanded form" / "Recognise the place value of each digit in decimals" (NBT.3a, NBT.3b)'),
    M('place-shift', 'Puts a digit one place off', ['eedi'], 'Eedi: confuses tenths and hundredths; confuses tens and tenths (NBT.3a, NBT.3b)'),
    M('placeholder-zero', 'Ignores or drops a placeholder zero (9.04 read as 9.4)', ['eedi'], 'Eedi: thinks placeholder zeros in decimals are optional (NBT.3a)'),
    M('ignore-point', 'Ignores the decimal point and treats the number as whole', ['eedi'], 'Eedi: believes you can ignore the decimal point (NBT.3a, NBT.3b)'),
    M('expanded-ones', 'In expanded form, takes every digit times 1', ['eedi'], 'Eedi: in expanded form, believes every digit is multiplied by 1 (NBT.3a)'),
    M('ths-mixup', 'Reads hundredths as hundreds, or tenths as tens', ['eedi'], 'Eedi: thinks the value of a digit in the hundredths column can be given in hundreds; confuses tens and tenths (NBT.3b, NBT.3a)'),
    M('right-to-left', 'Reads the digits right to left', ['eedi'], 'Eedi: believes digits are read/written from right to left (NBT.3a)'),
    // powers of ten
    M('extra-zeros', 'Writes too many zeros for a power of 10', ['im'], 'IM "Powers of 10" (NBT.1, NBT.2)'),
    M('short-shift', 'Shifts digits one place too few for the power of 10', ['eedi'], 'Eedi: multiplying by a power of 10 moves the digits one less place (NBT.3b match)'),
    M('long-shift', 'Shifts digits one place too many for the power of 10', ['eedi'], 'Eedi: dividing by a power of 10 moves the digits one more place (NBT.3b match)'),
    M('wrong-direction', 'Multiplies when it should divide by a power of 10, or the reverse', ['im'], 'IM "Liquid-Volume Conversions" (NBT.1, NBT.2)'),
    M('exponent-times', 'Reads 10³ as 10 × 3', ['framework'], 'Unit 2 framework misconception 2'),
    M('append-zeros', 'Writes zeros on the end of a decimal to multiply it by 10', ['framework'], 'Unit 2 framework, NBT.2 practices note: "rather than superficially noting you add zeros"'),
    // comparing
    M('longer-is-larger', 'Thinks a decimal with more digits is greater', ['framework', 'eedi'], 'Unit 2 framework misconception 1; Eedi: compares from the digits at the end'),
    M('shorter-is-larger', 'Thinks a decimal with fewer digits is greater', ['eedi'], 'Eedi: believes more decimal places means a smaller number (NBT.3b)'),
    // rounding
    M('truncate', 'Cuts the number off instead of rounding', ['eedi'], 'Eedi: gives the digit in that place rather than rounding (NBT.4)'),
    M('own-digit', 'Lets the digit being rounded decide, instead of the next one to its right', ['eedi'], 'Eedi: believes that the digit being rounded determines whether to round up or down (NBT.4)'),
    M('always-up', 'Thinks rounding always makes the number bigger', ['eedi'], 'Eedi: believes rounding always involves increasing the number (NBT.4)'),
    M('round-wrong-place', 'Rounds to the wrong place', ['eedi'], 'Eedi: rounds to the wrong degree of accuracy (NBT.4)'),
    M('double-round', 'Rounds digit by digit from the right (7.49 → 7.5 → 8)', ['eedi'], 'Eedi: rounds each digit in turn from the right (NBT.4)'),
    M('nine-no-carry', 'Rounding up from a 9, writes 0 without adding 1 to the next place', ['eedi'], 'Eedi: when rounding up from a 9, the 9 becomes 0 but 1 is not added (NBT.4)'),
    M('round-down-less', 'Rounding down, takes 1 from the digit', ['eedi'], 'Eedi: thinks rounding down means take one from the digit you are rounding to (NBT.4)'),
    M('round-both-parts', 'Rounds the whole number and the decimal part separately (3.87 → 4.9)', ['eedi'], 'Eedi: rounds the integer and decimal parts separately (NBT.4)'),
    // adding and subtracting decimals
    M('wrong-operation', 'Adds instead of subtracting, or the reverse', ['eedi'], 'Eedi: adds instead of subtracts (NF.2a match)'),
    M('right-align', 'Lines decimals up by the last digit, not by place', ['framework', 'eedi'], 'Unit 2 framework misconception 3; Eedi (NBT.3b match)'),
    M('regroup-skip', 'Writes 11 tenths as 0.11 instead of 1.1', ['teacher'], 'Seen by Sean in student work (12/18). Framework derived-fact note (0.7 + 0.4 makes a whole); not a named row'),
    M('smaller-from-larger', 'Subtracts the smaller digit from the larger in each place', ['teacher'], 'Seen by Sean in student work (12/18). Classic whole-number subtraction error; not found in these sources'),
    M('whole-minus-decimal', 'Subtracts the whole numbers and keeps the decimal part (5 − 1.37 → 4.37)', ['eedi'], 'Eedi analog for mixed numbers: subtracts from the integer only (NF.2a match)'),
    M('borrow-skip', 'Regroups for the decimal part but forgets to take 1 from the ones', ['teacher'], 'Seen by Sean in student work (12/18). Not found in these sources'),
    // multiplying decimals
    M('point-misplaced', 'Gets the digits right but the place wrong in a decimal product', ['im', 'eedi'], 'IM "Using Whole Number Products" (NBT.7); Eedi "Place value and multiplying decimals"'),
    M('story-operation', 'Uses a different operation than the story needs', ['eedi'], 'Eedi: given numbers in a worded question, believes the task must be to add them, or to find the difference; thinks "how many more" asks for a total (3.OA.3, NF.2a and 4.MD.2a matches, pulled 12/22)'),
    M('times-as-add', 'Adds when the sign says multiply', ['eedi'], 'Eedi "Place value and multiplying decimals": thinks the multiplication sign means add'),
    // dividing decimals (Lesson 17)
    M('quotient-place', 'Gets the digits of a quotient right but puts them in the wrong place', ['im'], 'IM "Using Whole Number Products" (NBT.7): right digits, wrong place. That activity multiplies; the same slip applied to quotients'),
    M('div-smaller', 'Expects a quotient to be less than the number divided, even when dividing by less than 1', ['framework', 'im'], 'Unit 3 framework: "whenever numbers are divided, the result is a lesser number"; IM "Same Divisor, Different Dividend" (NBT.7)'),
    M('partial-quotient', 'Leaves part of the sharing out (a partly correct quotient)', ['im'], 'IM "Choose a Strategy" (NBT.7): partially correct values'),
    M('zero-dropped', 'Drops a zero inside a quotient (6.24 ÷ 3 answered as 2.8)', ['claude'], 'Claude, unconfirmed. Sean: use it and review after Lesson 17 (12/18)'),
    M('div-reversed', 'Divides the other way round (2.8 ÷ 4 worked as 4 ÷ 2.8)', ['claude'], 'Claude, unconfirmed. Sean: use it and review after Lesson 17 (12/18)'),
    // fair shares (NF.3, Lesson 18): Learning Commons had only the Eedi fallback for this standard, and these are loose matches
    M('share-order', 'Shares in the wrong order (13 ÷ 4 worked as 4 ÷ 13), or swaps what is shared with how many share it', ['eedi'], 'Eedi (NF.3, pulled 12/23; a loose match): confuses part and whole when using a bar model. To check against student work after Lesson 18'),
    M('share-partway', 'Stops partway, with something left unshared (13 ÷ 4 answered as 3)', ['eedi'], 'Eedi (NF.3, pulled 12/23; a loose match): thinks that once an intermediate value is calculated, no further operations are needed. To check against student work after Lesson 18'),
    M('share-pieces', 'Cuts what is left over into the wrong number of pieces (13 ÷ 4 answered as 3 1/13 or 3 1/2)', ['eedi'], 'Eedi (NF.3, pulled 12/23; a loose match): only the part of the bar model representing the fraction is relevant, ignoring the whole. To check against student work after Lesson 18'),
    // multiplying by a fraction, and area with fractional sides (NF.4, Lessons 19 and 20): Learning Commons had curated Illustrative Mathematics for both (pulled 12/23), nearly all about reading area diagrams
    M('one-part', 'Finds one part and stops (2/3 of 18 answered as 6)', ['im'], 'IM "Interpret Diagrams" (NF.4a, pulled 12/23; a close match): "If students only shade 1/4 or 1/3"'),
    M('one-fraction', 'Uses only one of the two fractions (1/2 of 3/5 answered as 3/5)', ['im'], 'IM "Interpret Diagrams" (NF.4a, pulled 12/23): "If students only shade 1/4 or 1/3"'),
    M('pieces-count', 'Counts pieces or tiles as if each one were a whole (2/3 × 4/5 answered as 8)', ['im'], 'IM "Find the Area" (NF.4b, pulled 12/23): "How much of one square is shaded?"'),
    M('fraction-divide', 'Divides by the fraction, so the answer comes out bigger (2/3 of 18 answered as 27)', ['framework'], 'Unit 3 framework: "whenever numbers are multiplied, the result is a greater number"'),
    M('times-add-across', 'Adds the tops and the bottoms to multiply (2/3 × 4/5 answered as 6/8)', ['claude'], 'Claude, unconfirmed: the adding-fractions mistake, carried over; FCPS\u2019s own Unit 3 materials watch for it too. To check against student work after Lesson 19'),
    M('scale-both', 'Multiplies the top and the bottom by the whole number (6 × 2/3 answered as 12/18)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 19'),
    // scaling (NF.5, Lesson 21): Learning Commons had one curated Illustrative Mathematics note for 5a and only the Eedi fallback for 5b, all of it off topic (pulled 12/24)
    M('times-bigger', 'Expects multiplying to make a number bigger, even when it\u2019s times less than 1 (5/6 × 12 sorted as more than 12)', ['framework'], 'Unit 3 framework: "whenever numbers are multiplied, the result is a greater number"'),
    M('fraction-smaller', 'Expects any fraction to make a number smaller, even one greater than 1 (7/6 × 12 sorted as less than 12)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 21'),
    M('one-changes', 'Thinks a fraction equal to 1 changes the number (6/6 × 12 sorted as less or more)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 21'),
    M('scale-amount', 'Knows which way the number changes, but not about how much (1/9 chosen for \u201ca little less\u201d)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 21'),
    // fraction stories (NF.6, Lesson 22): Learning Commons had only the Eedi fallback, about 30 rows, nearly all off topic (pulled 12/24)
    M('part-or-amount', 'Mixes up a fraction of the amount with a fraction of a unit (2/5 of the rope, or 2/5 of a yard)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 22'),
    M('fraction-left-alone', 'Multiplies the wholes and leaves the fraction as it is (3 × 1 3/4 answered as 3 3/4)', ['eedi'], 'Eedi (NF.6, pulled 12/24; a loose match): believes the fraction parts in mixed numbers do not affect the whole. To check against student work after Lesson 22'),
    // dividing with unit fractions (NF.7, Lessons 23 and 24): all three parts came from curated Illustrative Mathematics (pulled 12/24)
    M('div-kinds', 'Mixes up the two kinds of dividing (3 ÷ 1/4 answered as 1/12, or 1/4 ÷ 3 as 12)', ['im'], 'IM (NF.7, pulled 12/24): "confuse the strategies for dividing a whole number by a unit fraction with dividing a unit fraction by a whole number"'),
    M('one-whole', 'Counts the pieces in just one whole (3 ÷ 1/4 answered as 4)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 23'),
    M('wrong-whole', 'Names the part of the wrong whole (1/4 ÷ 3 answered as 1/3, the part of the piece)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 23'),
    M('bottoms-added', 'Adds the whole number to the bottom number (1/4 ÷ 3 answered as 1/7)', ['claude'], 'Claude, unconfirmed. To check against student work after Lesson 23'),
    M('partial-missing', 'Leaves a partial product out of the area model', ['teacher'], 'Seen by Sean in student work (12/18). Framework area-model emphasis (NBT.7); not a named row'),
    M('parts-separately', 'Multiplies whole parts and decimal parts separately (2.4 × 3.5 → 6.2)', ['teacher'], 'Seen by Sean in student work (12/18). Analog of the mixed-number error the Unit 3 framework names'),
    // fractions
    M('add-across', 'Adds (or subtracts) tops and bottoms', ['framework', 'eedi'], 'Unit 2 framework misconception 4; Eedi (NF.2a, NF.2b)'),
    M('subtract-tops-add-bottoms', 'Subtracts the tops and adds the bottoms', ['eedi'], 'Eedi: subtracts the numerators and adds the denominators (NF.2a, NF.2b)'),
    M('keep-one-denominator', 'Combines the tops and keeps one bottom, without making the pieces the same size', ['im', 'eedi'], 'IM "Add and Subtract" (NF.1); Eedi: does not find a common denominator'),
    M('multiply-bottoms-only', 'Makes a common bottom but does not change the tops (1/2 + 1/3 → 2/6)', ['eedi'], 'Eedi: does not find a common denominator (NF.2b match)'),
    M('denominators-cancel', 'Subtracting same-size pieces, drops the bottom number (5/8 − 2/8 → 3)', ['eedi'], 'Eedi: subtracting fractions with the same denominator, the denominators cancel out (NF.2a)'),
    M('fraction-smaller-from-larger', 'In mixed numbers, subtracts the smaller fraction from the larger instead of regrouping', ['teacher'], 'Seen by Sean in student work (12/18). Mixed-number cousin of the Eedi NF.2a subtraction rows'),
    M('wholes-only', 'Adds or subtracts the whole numbers and drops a fraction part', ['eedi'], 'Eedi: subtracts the numerator from the integer only (NF.2a)'),
    // benchmarks
    M('estimate-exact', 'Thinks an estimate means working out the exact answer', ['eedi'], 'Eedi: believes "estimate" means finding the exact answer (NF.2b)'),
    M('bench-by-size', 'Judges a fraction by how big its numbers look, not by comparing to the benchmark', ['eedi'], 'Eedi: fractions with larger denominators are greater (NBT.3b match)'),
  ].map((m) => [m.id, m]),
);

/**
 * What to watch for, in a student's words: the habit that fixes each idea. The card shows it beside a
 * win-back problem, after an answer that fits the idea (M2m).
 */
export const WATCH: Record<string, string> = {
  'face-value': 'Check which place the digit is in. Its place decides what it’s worth.',
  'place-shift': 'Name the place out loud before you write the number.',
  'placeholder-zero': 'An empty place still needs a 0 to hold it.',
  'ignore-point': 'The decimal point shows where the ones end. Think about the size of the number.',
  'expanded-ones': 'Write what each digit is worth, not just the digit.',
  'ths-mixup': 'Listen for the “ths.” Tenths and hundredths are parts smaller than 1.',
  'right-to-left': 'Read from left to right. The whole number comes first.',
  'extra-zeros': 'Think of the power as 10s multiplied together, and check how many there are.',
  'short-shift': 'Go one place at a time. Each 10 is worth one place.',
  'long-shift': 'Go one place at a time. Each 10 is worth one place.',
  'story-operation': 'Before you pick an operation, ask: Do I know the total? Are there equal groups?',
  'wrong-direction': 'Ask first: should the answer be greater or less than the number you start with?',
  'exponent-times': 'The small number says how many 10s are multiplied together.',
  'append-zeros': 'Zeros on the end of a decimal don’t change its value. Each digit has to change places.',
  'longer-is-larger': 'Line the numbers up by place. How long a number is doesn’t decide it.',
  'shorter-is-larger': 'Line the numbers up by place. How long a number is doesn’t decide it.',
  truncate: 'Before you decide, look at the next digit to the right.',
  'own-digit': 'The digit you’re rounding doesn’t decide. The next one to its right does.',
  'always-up': 'Rounding can go down too. The next digit to the right decides.',
  'round-wrong-place': 'Find the place the problem asks for, and put your finger on that digit.',
  'double-round': 'Look at one digit only: the one just right of the place you’re rounding to.',
  'nine-no-carry': 'Rounding a 9 up makes 10 of that place, so the next place to the left gets 1 more.',
  'round-down-less': 'Rounding down keeps the digit the same. Nothing gets taken away from it.',
  'round-both-parts': 'Find the two numbers it sits between first, then pick the closer one.',
  'wrong-operation': 'Look at the sign before you start.',
  'right-align': 'Line up ones with ones and tenths with tenths, not the last digits.',
  'regroup-skip': 'Ten in one place make 1 in the next place to the left.',
  'smaller-from-larger': 'When the top digit is smaller, regroup first.',
  'whole-minus-decimal': 'Take away all of the second number, the decimal part too.',
  'borrow-skip': 'When you regroup 1 one, there is 1 less one left.',
  'point-misplaced': 'Estimate first. Then check that your answer is about that size.',
  'times-as-add': 'The × sign means equal groups. Say how many groups of how much.',
  'quotient-place': 'Name the units first, like tenths or hundredths, and share those.',
  'div-smaller': 'Ask how many groups fit. Small groups mean there are a lot of them.',
  'partial-quotient': 'Share every part: the ones, the tenths and the hundredths.',
  'zero-dropped': 'If a place gets none, write a 0 there.',
  'div-reversed': 'The first number is the one being divided.',
  'share-order': 'What’s being shared comes first: things ÷ sharers.',
  'share-partway': 'Check that nothing is left over. Every bit gets shared.',
  'share-pieces': 'Count who’s sharing. Cut what’s left into that many pieces.',
  'one-part': 'The bottom number cuts it into parts. The top number says how many parts to take.',
  'one-fraction': 'It’s part of a part, so use both fractions.',
  'pieces-count': 'Check what you counted: pieces, or wholes? The bottom number says how many pieces make 1.',
  'fraction-divide': 'Before you solve, ask: more than you started with, or less?',
  'times-add-across': 'Cutting pieces into pieces makes rows and columns. Multiply those.',
  'scale-both': 'More groups means more pieces. The size of each piece stays the same.',
  'times-bigger': 'Multiplying doesn’t always make more. Compare the number in front with 1.',
  'fraction-smaller': 'A fraction can be more than 1. Check its top against its bottom.',
  'one-changes': 'When the top and the bottom match, the fraction is 1. Times 1 changes nothing.',
  'scale-amount': 'Close to 1 changes it a little. Far from 1 changes it a lot.',
  'part-or-amount': 'Ask what the fraction is a part of. The thing in the story, or a unit like a yard?',
  'fraction-left-alone': 'Every group has the whole number and the fraction. Take both.',
  'div-kinds': 'Find the TOTAL first. It’s the number that gets split up.',
  'one-whole': 'You counted 1 whole. Check how many wholes there are.',
  'wrong-whole': 'Picture the whole thing, not just the piece. How much of all of it is that?',
  'bottoms-added': 'Cutting pieces into pieces multiplies them. Count how many make 1 whole.',
  'partial-missing': 'Every part of one number multiplies every part of the other.',
  'parts-separately': 'Check the area model: every part of one side meets every part of the other.',
  'add-across': 'The bottom number names the size of the pieces. Make the pieces match first.',
  'subtract-tops-add-bottoms': 'The bottom number names the size of the pieces. Make the pieces match first.',
  'keep-one-denominator': 'Make every piece the same size before you add or subtract.',
  'multiply-bottoms-only': 'When the pieces get split, the number of pieces changes too.',
  'denominators-cancel': 'The answer still counts pieces, so it keeps its bottom number.',
  'fraction-smaller-from-larger': 'Not enough pieces to take away? Regroup 1 whole first.',
  'wholes-only': 'Work out the wholes and the fractions. Both parts count.',
  'estimate-exact': 'An estimate only needs to be close. Use 0, 1/2 and 1.',
  'bench-by-size': 'Compare with 1/2: is the top more than half of the bottom?',
};

/** Where the same idea needs a different habit in one skill: estimating a sum isn't adding it. */
const WATCH_IN: Record<string, string> = {
  'fest:add-across': 'A sum is more than each of its parts. Check that yours is.',
  'read:place-shift': 'Name each digit’s place first: tenths, then hundredths, then thousandths.',
  // Part of an amount and area (M3c): the flowchart's two questions would point to dividing, which finds just one part.
  'fmul:story-operation': 'Picture the story first. Is it groups of a fraction, or part of an amount? Both multiply.',
  'farea:story-operation': 'Picture the rectangle first. Its area is the length times the width.',
};
export const watchFor = (skill: string, idea: string): string | undefined => WATCH_IN[`${skill}:${idea}`] ?? WATCH[idea];

export function misconception(id: string): Misconception {
  const m = MISCONCEPTIONS[id];
  if (!m) throw new Error(`unknown misconception ${id}`);
  return m;
}
