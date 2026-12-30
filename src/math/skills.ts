/**
 * Skill ladders for First Harvest (Milestone 1).
 *
 * Every ladder starts one step below grade level (its "root", from the Learning Commons backward
 * progression or the framework's coherence line) and climbs to the grade-level target. [Sean: the
 * game should start a bit easier to ease entry.] The order of rungs is a RECOMMENDATION: skill
 * sequence is Sean's call (AI Values), and he approves it by merging.
 */
import type { SkillId } from './problem';
import { schoolYear, unitOn } from './calendar';

export interface Rung {
  n: number;
  name: string; // teacher-facing
  example: string;
  root?: string; // the earlier standard this rung stands on
}

export interface Skill {
  id: SkillId;
  name: string;
  standard: string;
  where: string; // where it lives in First Harvest
  rungs: Rung[];
}

const R = (n: number, name: string, example: string, root?: string): Rung => ({ n, name, example, root });

export const SKILLS: Record<SkillId, Skill> = {
  pv: {
    id: 'pv', name: 'What a digit is worth', standard: 'KY.5.NBT.1', where: 'Hank\u2019s price tags and the collectors\u2019 tally (copper 0.01, silver 0.1, gold 1, platinum 10); claims',
    rungs: [
      R(1, 'Whole numbers: the value of a digit', 'In 4,372, the 3 is worth 300', 'KY.4.NBT.1'),
      R(2, 'Tenths and hundredths: the value of a digit', 'In 6.48, the 4 is worth 0.4'),
      R(3, 'Next-door places: 10 times as much, or 1/10 of', 'In 7.7, the first 7 is worth 10 times the second'),
      R(4, 'Two places apart, to thousandths: 100 times, or 1/100 of', 'In 5.05, the first 5 is worth 100 times the second'),
    ],
  },
  p10: {
    id: 'p10', name: 'Multiplying and dividing by 10, 100, 1,000', standard: 'KY.5.NBT.2', where: 'A new building\u2019s supplies; Hank\u2019s market; taxes; claims',
    rungs: [
      R(1, 'Whole number times 10, 100 or 1,000', '36 × 100 = 3,600', 'KY.5.NBT.1'),
      R(2, 'Decimal times 10, 100 or 1,000', '5.22 × 100 = 522'),
      R(3, 'Decimal divided by 10 or 100', '52.3 ÷ 10 = 5.23'),
      R(4, 'Exponents: 10², 10³', '4.7 × 10² = 470'),
    ],
  },
  read: {
    id: 'read', name: 'Reading and writing decimals', standard: 'KY.5.NBT.3.a', where: 'Rusty\u2019s reports; Hank\u2019s signs; a new building\u2019s plan',
    rungs: [
      R(1, 'Tenths: number name and numeral', 'four and seven tenths = 4.7', 'KY.4.NBT.2 (framework coherence)'),
      R(2, 'Hundredths, including a zero inside', 'nine and four hundredths = 9.04'),
      R(3, 'Expanded form', '304.68 = 300 + 4 + 0.6 + 0.08'),
      R(4, 'Thousandths', 'two and fifteen thousandths = 2.015'),
    ],
  },
  cmp: {
    id: 'cmp', name: 'Comparing decimals', standard: 'KY.5.NBT.3.b', where: 'Hank\u2019s deals; comparing army stats',
    rungs: [
      R(1, 'Tenths', '0.6 > 0.4', 'KY.4.NF.7 (framework coherence)'),
      R(2, 'Hundredths, same number of digits', '0.42 > 0.35'),
      R(3, 'Different numbers of digits (the length trap, both ways)', '0.8 > 0.75; 0.45 > 0.4'),
      R(4, 'Equal values written differently, mixed in with the length trap', '0.5 = 0.50'),
      R(5, 'Thousandths (equal values still mixed in)', '0.45 > 0.405; 0.45 = 0.450'),
    ],
  },
  round: {
    id: 'round', name: 'Rounding decimals', standard: 'KY.5.NBT.4', where: 'Rusty\u2019s reports; a new building\u2019s plan; Hank\u2019s signs; taxes; claims',
    rungs: [
      R(1, 'To the nearest whole number', '7.45 → 7', 'KY.4.NBT.3'),
      R(2, 'To the nearest tenth', '2.38 → 2.4'),
      R(3, 'To the nearest hundredth', '1.237 → 1.24'),
      R(4, 'Numbers with a 9 in them: sometimes it changes the next place, sometimes not', '3.96 → 4.0; 3.94 → 3.9'),
    ],
  },
  addsub: {
    id: 'addsub', name: 'Adding and subtracting decimals', standard: 'KY.5.NBT.7 (Unit 2)', where: 'Hank\u2019s bills; Rusty\u2019s reports; a new building\u2019s plan; roofs; taxes; BB\u2019s festival',
    rungs: [
      R(1, 'Tenths, no regrouping', '2.3 + 1.4 = 3.7', 'KY.4.NBT.4'),
      R(2, 'Tenths that make a whole', '0.7 + 0.4 = 1.1'),
      R(3, 'Hundredths, same number of digits', '5.62 − 1.27 = 4.35'),
      R(4, 'Different numbers of digits', '3.5 + 1.25 = 4.75'),
      R(5, 'Whole number minus a decimal', '5 − 1.37 = 3.63'),
    ],
  },
  mulw: {
    id: 'mulw', name: 'Multiplying decimals', standard: 'KY.5.NBT.7 (Unit 3)', where: 'Foundations; taxes; BB\u2019s festival; events',
    rungs: [
      R(1, 'One-digit whole number × tenths', '3 × 0.4 = 1.2'),
      R(2, 'One-digit whole number × hundredths', '6 × 0.25 = 1.5'),
      R(3, 'One-digit whole number × a decimal with ones (area model)', '4 × 2.35 = 9.4'),
      R(4, 'Two-digit whole number × a decimal', '24 × 0.15 = 3.6'),
      R(5, 'Decimal × decimal (area model)', '2.4 × 3.5 = 8.4'),
    ],
  },
  divd: {
    id: 'divd', name: 'Dividing decimals', standard: 'KY.5.NBT.7 (Unit 3, Lesson 17)', where: 'Events; claims; Hank\u2019s orders; a new building\u2019s supplies',
    rungs: [
      R(1, 'Whole numbers by units', '240 ÷ 4 is 24 tens ÷ 4 = 6 tens = 60', 'KY.4.NBT.6 (framework coherence)'),
      R(2, 'Share tenths or hundredths', '2.8 ÷ 4 is 28 tenths ÷ 4 = 7 tenths = 0.7'),
      R(3, 'Share with regrouping (rename, or partial quotients with the area model)', '7.35 ÷ 5 = 1.47; 6.24 ÷ 3 = 2.08'),
      R(4, 'How many groups: dividing by a decimal', '2.4 ÷ 0.3 is 24 tenths ÷ 3 tenths = 8'),
      R(5, 'How many groups across places; more or less than the start?', '1.2 ÷ 0.04 is 120 hundredths ÷ 4 hundredths = 30'),
    ],
  },
  fadd: {
    id: 'fadd', name: 'Adding and subtracting fractions', standard: 'KY.5.NF.1', where: 'Beams; potions; BB\u2019s festival; events',
    rungs: [
      R(1, 'Same denominators', '2/5 + 1/5 = 3/5', 'KY.4.NF.3.a'),
      R(2, 'One denominator a multiple of the other', '1/2 + 1/4 = 3/4', 'KY.4.NF.1.a'),
      R(3, 'Unrelated denominators (2 to 12)', '1/2 + 1/3 = 5/6'),
      R(4, 'Mixed numbers, no regrouping', '2 1/4 + 1 1/2 = 3 3/4', 'KY.4.NF.3.c'),
      R(5, 'Mixed numbers with regrouping', '4 1/3 − 1 3/4 = 2 7/12'),
    ],
  },
  fest: {
    id: 'fest', name: 'Estimating with benchmark fractions', standard: 'KY.5.NF.2.b', where: 'Potions; a new building\u2019s beams; events',
    rungs: [
      R(1, 'One fraction against 1/2', '3/8 is less than 1/2', 'KY.4.NF.2'),
      R(2, 'A sum against 1', '3/5 + 1/2 is more than 1'),
      R(3, 'The nearest benchmark for a sum', '7/8 + 2/3 is about 1 1/2'),
      R(4, 'Is a claimed sum reasonable?', '2/5 + 1/2 = 3/7? No: the sum must be more than 1/2'),
    ],
  },
  // [Sean 12/23, 6:04 PM: "I approve the current ladder for fair shares"]. The order is his Dec 14 lesson's: whole ones first, then split what's left.
  share: {
    id: 'share', name: 'Fair shares: a fraction is a division', standard: 'KY.5.NF.3', where: 'Treaties and gifts with a neighbor; BB\u2019s festival; events; Hank\u2019s orders; claims',
    rungs: [
      R(1, 'Share with none left over', '24 ÷ 6 = 4', '3.OA.2 (Learning Commons backward progression, partial)'),
      R(2, 'One left over, split among everyone', '13 ÷ 4 = 3 1/4'),
      R(3, 'More than one left over', '12 ÷ 5 = 2 2/5'),
      R(4, 'Fewer things than sharers', '5 ÷ 6 = 5/6'),
      R(5, 'Work backward from the share', '5 ÷ ? = 5/8, so 8 share it'),
    ],
  },
  // [Sean 12/23, 7:40 PM: "step 1 should also only have whole number products otherwise it's more complex than part 2… The rest is good"]
  fmul: {
    id: 'fmul', name: 'A fraction of a number', standard: 'KY.5.NF.4.a', where: 'Events; Hank\u2019s orders; a neighbor\u2019s gifts and treaties',
    rungs: [
      R(1, 'Groups of a fraction, a whole-number product', '6 × 2/3 = 4', 'KY.4.NF.4'),
      R(2, 'Part of a group, a whole-number product', '2/3 of 18 = 12'),
      R(3, 'Part of a number that doesn\u2019t come out even', '3/4 of 10 = 7 1/2'),
      R(4, 'One part of a fraction', '1/2 of 3/5 = 3/10'),
      R(5, 'Any fraction of a fraction', '2/3 of 4/5 = 8/15'),
    ],
  },
  // After multiplying by a fraction [Sean 12/23, 7:30 PM], and in foundations: "those typically do an area problem". Step 5 waits "until after lesson 22".
  farea: {
    id: 'farea', name: 'Area with fractional sides', standard: 'KY.5.NF.4.b', where: 'Foundations; claims; Hank\u2019s cloth; events; treaties',
    rungs: [
      R(1, 'One whole-number side', '5 × 3/4 = 3 3/4', 'KY.3.MD.7.b'),
      R(2, 'The size of one tile: both sides are unit fractions', '1/3 × 1/4 = 1/12'),
      R(3, 'Both sides under 1, by counting tiles', '2/3 × 4/5 = 8/15'),
      R(4, 'One side longer than 1', '5/4 × 2/3 = 5/6'),
      R(5, 'Both sides mixed numbers, by partial products', '2 1/2 × 1 3/4 = 4 3/8'),
    ],
  },
  // [Sean 12/24, 10:15 AM: "Ladder looks good for scaling. Gonna need to find other spots for scaling besides just assistance from an ally since that might not even ever come up."]
  scale: {
    id: 'scale', name: 'Scaling: does it stretch or shrink?', standard: 'KY.5.NF.5', where: 'Events; Hank\u2019s orders; potions; claims; BB\u2019s festival; a neighbor\u2019s gifts and treaties',
    rungs: [
      R(1, 'Times a whole number, 1 or a unit fraction', '1/2 × 14 is less than 14; 1 × 14 is the same; 3 × 14 is more', 'KY.4.OA.1 (framework coherence)'),
      R(2, 'A whole number times any fraction, under or over 1', '5/6 × 12 is less than 12; 6/6 × 12 is the same; 7/6 × 12 is more'),
      R(3, 'A fraction times any fraction', '3/8 × 2/7 is less than 2/7; 4/4 × 2/7 is the same; 5/4 × 2/7 is more'),
      R(4, 'Times a mixed number or a decimal', '1 1/8 × 4/5 is more than 4/5; 0.9 × 4/5 is less'),
      R(5, 'Work backward: what was it multiplied by?', '18 became a little less than 18, so it was times 8/9, not 1/9 or 10/9'),
    ],
  },
  // [Sean 12/24, 4:27 PM: "I like how fraction stories mixes in operation selection, but you are correct that starting from step 2 that will be one of the trickier skills for students and will need close monitoring."]
  fword: {
    id: 'fword', name: 'Fraction stories', standard: 'KY.5.NF.6', where: 'Events; Hank\u2019s orders; potions; beams; claims; Rusty\u2019s reports; a neighbor\u2019s gifts and treaties',
    rungs: [
      R(1, 'Part of a whole-number amount, a whole-number answer', '3/4 of a 20-foot wall = 15 feet', 'KY.4.NF.4 (framework coherence)'),
      R(2, 'What is the fraction a part of? Part of a fraction, or a fraction of a unit', 'A rope is 5/6 of a yard. Use 2/5 of it: 1/3 yard. Use 1/3 of a yard: 1/2 yard is left'),
      R(3, 'Groups of a mixed number', '3 batches of 1 3/4 cups = 5 1/4 cups'),
      R(4, 'Part of a mixed number', '2/3 of 3 1/2 miles = 2 1/3 miles'),
      R(5, 'A mixed number times a mixed number', '2 1/2 hours at 1 1/2 miles an hour = 3 3/4 miles'),
    ],
  },
  // [Sean 12/24, 4:27 PM: "Division with unit fractions ladder looks good to me."]
  udiv: {
    id: 'udiv', name: 'Dividing with unit fractions', standard: 'KY.5.NF.7', where: 'Events; Hank\u2019s orders; potions; roofs; claims; a neighbor\u2019s gifts and treaties',
    rungs: [
      R(1, 'How many pieces fit in whole ones?', '3 ÷ 1/4 = 12', 'KY.4.NF.4 (framework coherence)'),
      R(2, 'Share one piece', '1/4 ÷ 3 = 1/12'),
      R(3, 'Match three stories to what they ask', '6 ÷ 1/2, 1/2 ÷ 6 or 1/2 × 6'),
      R(4, 'Either kind, with bigger numbers, and some that multiply', '8 ÷ 1/6 = 48; 1/5 ÷ 4 = 1/20; 8 × 1/6 = 1 1/3'),
      R(5, 'Work backward', '4 jugs fill 20 mugs, so a mug is 1/5 of a jug'),
    ],
  },
};

/** Skill packs: what a lesson opens. The day each one opens is in calendar.ts. A teacher can still turn it off, or on early. */
export interface Pack {
  id: string;
  unit: number; // the FCPS unit it belongs to
  name: string;
  skills: Partial<Record<SkillId, number>>; // skill -> highest rung this pack opens
  openByDefault: boolean; // taught before Verde began, so it's open whenever the rules are asked without a day
  note: string;
}

export const PACKS: Pack[] = [
  {
    id: 'unit2', unit: 2, name: 'Place value, decimals, adding fractions', openByDefault: true,
    skills: { pv: 4, p10: 4, read: 4, cmp: 5, round: 4, addsub: 5, fadd: 5, fest: 4 },
    note: 'Taught; Unit 2 assessment was Fri 12/4 (Bohman long-range plans).',
  },
  {
    id: 'decmul', unit: 3, name: 'Multiplying decimals by whole numbers', openByDefault: true,
    skills: { mulw: 4 },
    note: 'Taught Dec 8–16, quiz Thu 12/17 (Bohman long-range plans).',
  },
  {
    id: 'decmul-dd', unit: 3, name: 'Decimal × decimal', openByDefault: true,
    skills: { mulw: 5 },
    note: 'Taught with the area model (Sean, 12/18).',
  },
  {
    id: 'decdiv', unit: 3, name: 'Dividing decimals', openByDefault: false,
    skills: { divd: 5 },
    note: 'Lesson 17 opens Mon 1/11/2027 (Sean). Dividing by whole numbers and by decimals open together: the EOU tests both (Sean, 12/18).',
  },
  {
    id: 'shares', unit: 3, name: 'Fair shares (a fraction is a division)', openByDefault: false,
    skills: { share: 5 },
    note: 'Lesson 18 begins Tue 1/19/2027 (Bohman long-range plans, updated 12/23). Ladder approved by Sean 12/23.',
  },
  {
    id: 'fracmul', unit: 3, name: 'A fraction of a number', openByDefault: false,
    skills: { fmul: 5 },
    note: 'Lesson 19 begins Mon 1/25/2027 (Bohman, updated 12/23). Ladder approved by Sean 12/23, with step 1 kept to whole-number products.',
  },
  {
    id: 'fracarea', unit: 3, name: 'Area with fractional sides', openByDefault: false,
    skills: { farea: 4 },
    note: 'Lesson 20 begins Thu 1/28/2027 (Bohman, updated 12/23), after multiplying by a fraction (Sean, 12/23).',
  },
  {
    id: 'scaling', unit: 3, name: 'Scaling (stretch or shrink)', openByDefault: false,
    skills: { scale: 5 },
    note: 'Lesson 21 begins Wed 2/3/2027 (Bohman, updated 12/23). Ladder approved by Sean 12/24.',
  },
  {
    id: 'fracwords', unit: 3, name: 'Fraction stories', openByDefault: false,
    skills: { fword: 5 },
    note: 'Lesson 22 begins Mon 2/8/2027 (Bohman, updated 12/23). Ladder approved by Sean 12/24, to watch closely from step 2.',
  },
  {
    id: 'mixedarea', unit: 3, name: 'Area with mixed-number sides', openByDefault: false,
    skills: { farea: 5 },
    note: 'Step 5 of the area ladder is held "until after lesson 22" (Sean, 12/23). Lesson 22 ends Thu 2/11/2027.',
  },
  {
    id: 'unitdiv', unit: 3, name: 'Dividing with unit fractions', openByDefault: false,
    skills: { udiv: 5 },
    note: 'Lesson 23 begins Fri 2/12/2027 (Bohman, updated 12/23). Ladder approved by Sean 12/24.',
  },
];

/** Highest rung each skill may reach given the open packs (0 = skill not in play). */
export function rungCaps(openPacks: string[]): Record<SkillId, number> {
  const caps = Object.fromEntries((Object.keys(SKILLS) as SkillId[]).map((k) => [k, 0])) as Record<SkillId, number>;
  for (const p of PACKS) {
    if (!openPacks.includes(p.id)) continue;
    for (const [k, v] of Object.entries(p.skills) as [SkillId, number][]) caps[k] = Math.max(caps[k], v);
  }
  return caps;
}

/** Open for everyone, whatever the day. */
export const DEFAULT_PACKS = PACKS.filter((p) => p.openByDefault).map((p) => p.id);

/** The skills that wait for their lesson's day: they come first for a while once they open (mathmove.ts). */
export const LATER_SKILLS = [...new Set(PACKS.filter((p) => !p.openByDefault).flatMap((p) => Object.keys(p.skills) as SkillId[]))];

/** The FCPS unit each skill belongs to (the first pack that opens it). */
export const SKILL_UNIT = Object.fromEntries([...PACKS].reverse().flatMap((p) => Object.keys(p.skills).map((s) => [s, p.unit]))) as Record<SkillId, number>;

/** Today on this Chromebook, as 2027-01-19. The tests set their own day, so they mean the same thing in February. */
let setDay: string | null = null;
export const setToday = (day: string | null): void => { setDay = day; };
export function today(): string {
  if (setDay) return setDay;
  const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
/** The day a pack opens in the school year that `day` falls in. */
export const packOpens = (id: string, day: string = today()): string | undefined => schoolYear(day).opens[id];
/**
 * The packs open by `day` with no teacher's help: every one whose lesson has begun this school year. Early in a new year,
 * before any of them opens (Unit 1 has no skills in Verde yet), last year's first pack stays open, so there's always something to ask.
 */
export function packsBy(day: string = today()): string[] {
  const { opens } = schoolYear(day), open = PACKS.filter((p) => opens[p.id] <= day).map((p) => p.id);
  return open.length ? open : [PACKS[0].id];
}

/** The unit whose skills come up most (mathmove.ts): the latest one that has begun and has a skill in play. */
export function currentUnit(open: SkillId[], day: string = today()): number {
  const now = unitOn(day).n, units = open.map((s) => SKILL_UNIT[s]);
  return Math.max(0, ...units.filter((n) => n <= now)) || Math.max(0, ...units);
}
