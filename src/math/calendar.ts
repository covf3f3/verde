/**
 * The school year (M3k) [Sean 12/24: sync with the FCPS pacing calendar, "with tweaks at the beginning of next year"].
 *
 * One table for each year: when every unit runs, and the day each skill pack opens. The units come from the FCPS
 * "5th Grade Math Pacing Guide" and "Standards Progression" (2026-27); the lesson days inside Unit 3 come from
 * Ms. Bohman's long-range plans. **To move a lesson, change its day here and nowhere else.**
 *
 * A year with no table of its own uses the last one, moved 364 days at a time so every date keeps its weekday, and the
 * teacher's Settings say so. In a new school year the packs close again and open one by one, for the new class.
 *
 * Days are written 2027-02-08, so comparing them as text puts them in order.
 */
export interface UnitDates { n: number; name: string; from: string; to: string }
export interface SchoolYear { name: string; starts: string; units: UnitDates[]; opens: Record<string, string> }

export const YEARS: SchoolYear[] = [{
  name: '2026–27', starts: '2026-08-12',
  units: [
    { n: 1, name: 'Volume, multiplying and dividing', from: '2026-08-12', to: '2026-09-25' },
    { n: 2, name: 'Decimals and fractions: place value, adding and subtracting', from: '2026-10-06', to: '2026-12-04' },
    { n: 3, name: 'Decimals and fractions: multiplying and dividing', from: '2026-12-07', to: '2027-02-26' },
    { n: 4, name: 'Measurement, data and shapes', from: '2027-03-01', to: '2027-04-02' },
    { n: 5, name: 'Expressions, patterns and graphs', from: '2027-04-13', to: '2027-05-26' },
  ],
  opens: {
    unit2: '2026-10-06', // Lessons 6 to 14. All of it was taught before Verde began; next year each lesson can have its own day.
    decmul: '2026-12-08', 'decmul-dd': '2026-12-08', // Lessons 15 and 16, Dec 8 to 16
    decdiv: '2027-01-11', // Lesson 17
    shares: '2027-01-19', // Lesson 18
    fracmul: '2027-01-25', // Lesson 19
    fracarea: '2027-01-28', // Lesson 20
    scaling: '2027-02-03', // Lesson 21
    fracwords: '2027-02-08', // Lesson 22
    mixedarea: '2027-02-12', // after Lesson 22 [Sean 12/23]
    unitdiv: '2027-02-12', // Lesson 23
  },
}];

const YEAR_DAYS = 364; // 52 weeks
/** A day, so many days later (or earlier). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** How many days from one day to another. */
export function daysBetween(from: string, to: string): number {
  const at = (x: string) => { const [y, m, d] = x.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((at(to) - at(from)) / 86400000);
}

/** The school year a day falls in. `guess`: no table for that year yet, so the dates are the last table's, moved. A summer belongs to the year before it. */
export function schoolYear(day: string): SchoolYear & { guess: boolean } {
  const known = [...YEARS].reverse().find((y) => y.starts <= day) ?? YEARS[0];
  const later = Math.max(0, Math.floor(daysBetween(known.starts, day) / YEAR_DAYS));
  if (!later) return { ...known, guess: false };
  const move = (x: string) => addDays(x, later * YEAR_DAYS), starts = move(known.starts), first = Number(starts.slice(0, 4));
  return {
    name: `${first}–${String(first + 1).slice(2)}`, starts, guess: true,
    units: known.units.map((u) => ({ ...u, from: move(u.from), to: move(u.to) })),
    opens: Object.fromEntries(Object.entries(known.opens).map(([k, v]) => [k, move(v)])),
  };
}

/** The unit the class is in: the last one that has begun (a break or the summer belongs to the unit before it). */
export const unitOn = (day: string): UnitDates => { const { units } = schoolYear(day); return [...units].reverse().find((u) => u.from <= day) ?? units[0]; };
