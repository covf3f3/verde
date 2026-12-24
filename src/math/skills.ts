/**
 * Skill ladders for First Harvest (Milestone 1).
 *
 * Every ladder starts one step below grade level (its "root", from the Learning Commons backward
 * progression or the framework's coherence line) and climbs to the grade-level target. [Sean: the
 * game should start a bit easier to ease entry.] The order of rungs is a RECOMMENDATION: skill
 * sequence is Sean's call (AI Values), and he approves it by merging.
 */
import type { SkillId } from './problem';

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
    id: 'pv', name: 'What a digit is worth', standard: 'KY.5.NBT.1', where: 'Treasury coin pouches (copper 0.01, silver 0.1, gold 1)',
    rungs: [
      R(1, 'Whole numbers: the value of a digit', 'In 4,372, the 3 is worth 300', 'KY.4.NBT.1'),
      R(2, 'Tenths and hundredths: the value of a digit', 'In 6.48, the 4 is worth 0.4'),
      R(3, 'Next-door places: 10 times as much, or 1/10 of', 'In 7.7, the first 7 is worth 10 times the second'),
      R(4, 'Two places apart, to thousandths: 100 times, or 1/100 of', 'In 5.05, the first 5 is worth 100 times the second'),
    ],
  },
  p10: {
    id: 'p10', name: 'Multiplying and dividing by 10, 100, 1,000', standard: 'KY.5.NBT.2', where: 'Builder\u2019s Yard upgrades; bulk orders at Hank\u2019s market',
    rungs: [
      R(1, 'Whole number times 10, 100 or 1,000', '36 × 100 = 3,600', 'KY.5.NBT.1'),
      R(2, 'Decimal times 10, 100 or 1,000', '5.22 × 100 = 522'),
      R(3, 'Decimal divided by 10 or 100', '52.3 ÷ 10 = 5.23'),
      R(4, 'Exponents: 10², 10³', '4.7 × 10² = 470'),
    ],
  },
  read: {
    id: 'read', name: 'Reading and writing decimals', standard: 'KY.5.NBT.3.a', where: 'Treaty scrolls and messages',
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
    id: 'round', name: 'Rounding decimals', standard: 'KY.5.NBT.4', where: 'Rusty\u2019s scouting reports; budgeting',
    rungs: [
      R(1, 'To the nearest whole number', '7.45 → 7', 'KY.4.NBT.3'),
      R(2, 'To the nearest tenth', '2.38 → 2.4'),
      R(3, 'To the nearest hundredth', '1.237 → 1.24'),
      R(4, 'Rounding up through a 9', '3.96 → 4.0'),
    ],
  },
  addsub: {
    id: 'addsub', name: 'Adding and subtracting decimals', standard: 'KY.5.NBT.7 (Unit 2)', where: 'The week\u2019s ledger; movement points',
    rungs: [
      R(1, 'Tenths, no regrouping', '2.3 + 1.4 = 3.7', 'KY.4.NBT.4'),
      R(2, 'Tenths that make a whole', '0.7 + 0.4 = 1.1'),
      R(3, 'Hundredths, same number of digits', '5.62 − 1.27 = 4.35'),
      R(4, 'Different numbers of digits', '3.5 + 1.25 = 4.75'),
      R(5, 'Whole number minus a decimal', '5 − 1.37 = 3.63'),
    ],
  },
  mulw: {
    id: 'mulw', name: 'Multiplying decimals', standard: 'KY.5.NBT.7 (Unit 3)', where: 'Taxes, prices, foundations with decimal sides',
    rungs: [
      R(1, 'One-digit whole number × tenths', '3 × 0.4 = 1.2'),
      R(2, 'One-digit whole number × hundredths', '6 × 0.25 = 1.5'),
      R(3, 'One-digit whole number × a decimal with ones (area model)', '4 × 2.35 = 9.4'),
      R(4, 'Two-digit whole number × a decimal', '24 × 0.15 = 3.6'),
      R(5, 'Decimal × decimal (area model)', '2.4 × 3.5 = 8.4'),
    ],
  },
  divd: {
    id: 'divd', name: 'Dividing decimals', standard: 'KY.5.NBT.7 (Unit 3, Lesson 17)', where: 'Events; claims; Hank\u2019s orders',
    rungs: [
      R(1, 'Whole numbers by units', '240 ÷ 4 is 24 tens ÷ 4 = 6 tens = 60', 'KY.4.NBT.6 (framework coherence)'),
      R(2, 'Share tenths or hundredths', '2.8 ÷ 4 is 28 tenths ÷ 4 = 7 tenths = 0.7'),
      R(3, 'Share with regrouping (rename, or partial quotients with the area model)', '7.35 ÷ 5 = 1.47; 6.24 ÷ 3 = 2.08'),
      R(4, 'How many groups: dividing by a decimal', '2.4 ÷ 0.3 is 24 tenths ÷ 3 tenths = 8'),
      R(5, 'How many groups across places; more or less than the start?', '1.2 ÷ 0.04 is 120 hundredths ÷ 4 hundredths = 30'),
    ],
  },
  fadd: {
    id: 'fadd', name: 'Adding and subtracting fractions', standard: 'KY.5.NF.1', where: 'The power split; joining beams in the Builder\u2019s Yard',
    rungs: [
      R(1, 'Same denominators', '2/5 + 1/5 = 3/5', 'KY.4.NF.3.a'),
      R(2, 'One denominator a multiple of the other', '1/2 + 1/4 = 3/4', 'KY.4.NF.1.a'),
      R(3, 'Unrelated denominators (2 to 12)', '1/2 + 1/3 = 5/6'),
      R(4, 'Mixed numbers, no regrouping', '2 1/4 + 1 1/2 = 3 3/4', 'KY.4.NF.3.c'),
      R(5, 'Mixed numbers with regrouping', '4 1/3 − 1 3/4 = 2 7/12'),
    ],
  },
  fest: {
    id: 'fest', name: 'Estimating with benchmark fractions', standard: 'KY.5.NF.2.b', where: 'Checking Cornelius\u2019s claims; events',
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
};

/** Skill packs the teacher code opens as content is taught. maxRung caps a skill inside a pack. */
export interface Pack {
  id: string;
  name: string;
  skills: Partial<Record<SkillId, number>>; // skill -> highest rung this pack opens
  openByDefault: boolean;
  /** Opens on its own on this day (the Chromebook's date), when the class starts the lesson. A teacher can still turn it off or on early. */
  opensOn?: string;
  note: string;
}

export const PACKS: Pack[] = [
  {
    id: 'unit2', name: 'Unit 2: place value, decimals, adding fractions', openByDefault: true,
    skills: { pv: 4, p10: 4, read: 4, cmp: 5, round: 4, addsub: 5, fadd: 5, fest: 4 },
    note: 'Taught; Unit 2 assessment was Fri 12/4 (Bohman long-range plans).',
  },
  {
    id: 'decmul', name: 'Unit 3: multiplying decimals by whole numbers', openByDefault: true,
    skills: { mulw: 4 },
    note: 'Taught Dec 8–16, quiz Thu 12/17 (Bohman long-range plans).',
  },
  {
    id: 'decmul-dd', name: 'Unit 3: decimal × decimal', openByDefault: true,
    skills: { mulw: 5 },
    note: 'Taught with the area model (Sean, 12/18).',
  },
  {
    id: 'decdiv', name: 'Unit 3: dividing decimals', openByDefault: false, opensOn: '2027-01-11',
    skills: { divd: 5 },
    note: 'Lesson 17 opens Mon 1/11/2027 (Sean). Dividing by whole numbers and by decimals open together: the EOU tests both (Sean, 12/18).',
  },
  {
    id: 'shares', name: 'Unit 3: fair shares (a fraction is a division)', openByDefault: false, opensOn: '2027-01-19',
    skills: { share: 5 },
    note: 'Lesson 18 begins Tue 1/19/2027 (Bohman long-range plans, updated 12/23). Ladder approved by Sean 12/23.',
  },
  {
    id: 'fracmul', name: 'Unit 3: a fraction of a number', openByDefault: false, opensOn: '2027-01-25',
    skills: { fmul: 5 },
    note: 'Lesson 19 begins Mon 1/25/2027 (Bohman, updated 12/23). Ladder approved by Sean 12/23, with step 1 kept to whole-number products.',
  },
  {
    id: 'fracarea', name: 'Unit 3: area with fractional sides', openByDefault: false, opensOn: '2027-01-28',
    skills: { farea: 4 },
    note: 'Lesson 20 begins Thu 1/28/2027 (Bohman, updated 12/23), after multiplying by a fraction (Sean, 12/23).',
  },
  {
    id: 'mixedarea', name: 'Unit 3: area with mixed-number sides', openByDefault: false, opensOn: '2027-02-12',
    skills: { farea: 5 },
    note: 'Step 5 of the area ladder is held "until after lesson 22" (Sean, 12/23). Lesson 22 ends Thu 2/11/2027.',
  },
  {
    id: 'scaling', name: 'Unit 3: scaling (stretch or shrink)', openByDefault: false, opensOn: '2027-02-03',
    skills: { scale: 5 },
    note: 'Lesson 21 begins Wed 2/3/2027 (Bohman, updated 12/23). Ladder approved by Sean 12/24.',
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
export const LATER_SKILLS = [...new Set(PACKS.filter((p) => p.opensOn).flatMap((p) => Object.keys(p.skills) as SkillId[]))];

/** Today on this Chromebook, as 2027-01-19. The tests set their own day, so they mean the same thing in February. */
let setDay: string | null = null;
export const setToday = (day: string | null): void => { setDay = day; };
export function today(): string {
  if (setDay) return setDay;
  const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
/** The packs open by `day` with no teacher's help: the ones already taught, and the ones whose lesson has begun. */
export const packsBy = (day: string = today()): string[] => PACKS.filter((p) => p.openByDefault || (!!p.opensOn && p.opensOn <= day)).map((p) => p.id);
