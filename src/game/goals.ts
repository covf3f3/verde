/**
 * Verde · is Verde working? The goals, set before any student played (M4c).
 *
 * [Sean 12/29, 9:27 PM: "we need to settle on a few good metrics to track from the teacher dashboard to inform success (set what the
 * goal looks like ahead of time so we're not shifting goalposts later). Problems solved and attempted per game session, win-back
 * attempt stats, etc."; 9:36 PM: "All of those goals look like reasonable targets to me."]
 *
 * **Don't change a number here to fit what comes in.** A new goal gets a new date beside it, and the old one stays in the design doc.
 * They're about the game, never a grade for a student: each is counted in students, because the first groups are small.
 *
 * Pure numbers and words, with nothing imported, so the game's teacher view (growth.ts) and the class dashboard (dash/view.ts) judge the
 * same way. "Most" is more than half of the students with enough to go on.
 */
export const GOALS_SET = 'Dec 29, 2026', GOALS_CHECK = 'January 22, 2027';

/** One student's numbers, as the game keeps them and as the class line carries them. */
export interface Facts {
  sits: number; typical: number; minutes: number; // sittings of 10 minutes or more; the middle one's problems (a longer one's share of 20 minutes) and its minutes
  first: number; n: number; // the last two weeks: right on the first try, of all
  win: number[]; // win-backs: right, missed, skipped
  pins: number[]; // number lines with only their ends labeled: how many, and the average miss on the first ten and the latest ten, in tenths of a percent
}
export type Mark = 'met' | 'between' | 'look' | 'early';
export const MARKS: Record<Mark, string> = { met: 'Goal met', between: 'Not yet', look: 'Look closer', early: 'Too early' };
export interface Goal { id: 'practice' | 'level' | 'wins' | 'sense' | 'paper'; name: string; goal: string; look: string; share: [number, number]; mark: (f: Facts) => Mark; says: (f: Facts) => string }

/** How much it takes before a number says anything. */
export const ENOUGH = { sits: 3, minutes: 10, most: 20, tries: 20, offers: 6, twins: 15, pins: 20 } as const;
const pc = (x: number, n: number) => (n ? Math.floor((200 * x + n) / (2 * n)) : 0), many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const tenth = (x: number) => `${Math.floor(x / 10)}.${x % 10}`;

export const GOALS: Goal[] = [
  { id: 'practice', name: 'Practice', goal: '8 or more problems in a 15 to 20 minute sitting, for most students', look: 'under 5', share: [1, 2],
    mark: (f) => (f.sits < ENOUGH.sits ? 'early' : f.typical >= 8 ? 'met' : f.typical < 5 ? 'look' : 'between'),
    says: (f) => (f.sits < ENOUGH.sits ? `${many(f.sits, 'sitting')} of ${ENOUGH.minutes} minutes or more so far. It takes ${ENOUGH.sits}.` : f.minutes > ENOUGH.most ? `${many(f.typical, 'problem')} in every ${ENOUGH.most} minutes of a typical sitting (${f.sits} sittings of about ${f.minutes} minutes).` : `${many(f.typical, 'problem')} in a typical sitting of ${f.minutes} minutes (${f.sits} sittings).`) },
  { id: 'level', name: 'Right level', goal: '60% to 85% right on the first try, for most students', look: 'under 50%, or over 90%', share: [1, 2],
    mark: (f) => { const p = pc(f.first, f.n); return f.n < ENOUGH.tries ? 'early' : p >= 60 && p <= 85 ? 'met' : p < 50 || p > 90 ? 'look' : 'between'; },
    says: (f) => (f.n < ENOUGH.tries ? `${many(f.n, 'problem')} in the last two weeks. It takes ${ENOUGH.tries}.` : `${pc(f.first, f.n)}% right on the first try in the last two weeks (${f.first} of ${f.n}).`) },
  { id: 'wins', name: 'Fixing mistakes', goal: 'at least half of the win-backs tried, and half of those right, for most students', look: 'over half skipped, or under 1 in 3 right after 15 tries', share: [1, 2],
    mark: (f) => { const [r, m, s] = f.win, tried = r + m, all = tried + s; return all < ENOUGH.offers ? 'early' : s * 2 > all || (tried >= ENOUGH.twins && r * 3 < tried) ? 'look' : r * 2 >= tried ? 'met' : 'between'; },
    says: (f) => { const [r, m, s] = f.win, all = r + m + s; return all < ENOUGH.offers ? `${many(all, 'win-back')} offered so far. It takes ${ENOUGH.offers}.` : `Tried ${r + m} of ${all} win-backs, and got ${r} of those right.`; } },
  { id: 'sense', name: 'Number sense', goal: 'the latest ten number line pins closer than the first ten, for 2 in 3 students', look: 'no closer after 20 pins', share: [2, 3],
    mark: (f) => (f.pins[0] < ENOUGH.pins ? 'early' : f.pins[2] < f.pins[1] ? 'met' : 'look'),
    says: (f) => (f.pins[0] < ENOUGH.pins ? `${many(f.pins[0], 'pin')} so far. It takes ${ENOUGH.pins}.` : `The first ten missed by ${tenth(f.pins[1])}% of the line, and the latest ten by ${tenth(f.pins[2])}%.`) },
  { id: 'paper', name: 'On paper', goal: '3 of 4 right on four problems from a step they’ve passed', look: 'under 3 of 4 for several students', share: [1, 2],
    mark: () => 'early', says: () => 'Verde can’t see this one. It’s the check on all the others.' },
];

/** How a group is doing on one goal: how many students it's enough to judge, how many meet it, and whether that's the share it asks for. */
export function groupOn(g: Goal, list: Facts[]): { of: number; met: number; look: number; mark: Mark } {
  const ms = list.map(g.mark).filter((m) => m !== 'early'), met = ms.filter((m) => m === 'met').length, look = ms.filter((m) => m === 'look').length, [a, b] = g.share;
  const enough = b === 2 ? met * 2 > ms.length : met * b >= ms.length * a; // "most" is more than half; "2 in 3" is at least that
  return { of: ms.length, met, look, mark: !ms.length ? 'early' : enough ? 'met' : look * 2 > ms.length ? 'look' : 'between' };
}
