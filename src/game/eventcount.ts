/**
 * Verde · counting event problems apart from the rest (M2n) [Sean 12/22: "a specific tab for event problems in
 * the teacher view"]. The Numbers tab still counts every problem once; these counts say which of them came
 * from events, so a teacher can see whether the stories change how students do. They stay in the save.
 *
 * Choosing the operation is counted by itself, the way the class scores setup and finish apart: only the
 * first answer to a story question counts, before any help, because the first step then names the operation.
 */
import type { SkillId } from '../math/problem';
import type { Outcome, WinBack } from '../math/ladder';
import { newEventCounts, tallyTotals, type EventCounts, type Realm, type StoryCounts } from './realm';
import type { AskId } from './flow';

const OUTCOME: Record<Outcome, number> = { first: 0, second: 1, helped: 2, missed: 3 };
/** Where each count sits in an event's row. */
export const WON = 4, LOST = 5, PUT_OFF = 6, UNFACED = 7;

/**
 * What in the game asks for math, in a teacher's words (M4b) [Sean 12/29: "My suspicion is that this is because building
 * structures calls up area multiplication problems a lot"]. The next time a number looks high, the save can say why.
 */
export const PLACES = {
  jobs: 'starting a building', builds: 'a big build’s beams and roof', taxes: 'Harvest Day taxes', festivals: 'BB’s festivals', hank: 'Hank’s market', rusty: 'Rusty’s reports', claims: 'claiming a spot',
  potions: 'casting a spell', events: 'events', neighbors: 'neighbors',
} as const;
export type Place = keyof typeof PLACES;
export function countPlace(r: Realm, place: Place, s: SkillId): Realm {
  const c = r.places ?? { day: r.day, by: {} }, row = c.by[place] ?? {};
  return { ...r, places: { ...c, by: { ...c.by, [place]: { ...row, [s]: (row[s] ?? 0) + 1 } } } };
}
/** Where a skill's problems came from, the most first: "Hank’s market 9, events 4". */
export function placesOf(r: Realm, s: SkillId): { n: number; words: string } {
  const rows = (Object.keys(PLACES) as Place[]).map((k) => [PLACES[k], r.places?.by[k]?.[s] ?? 0] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return { n: rows.reduce((t, [, n]) => t + n, 0), words: rows.map(([k, n]) => `${k} ${n}`).join(', ') };
}

const counts = (r: Realm): EventCounts => r.eventCounts ?? newEventCounts(r.day, r.tally);
const bump = (row: number[] | undefined, k: number, size: number): number[] => { const out = [...(row ?? []), ...Array(size).fill(0)].slice(0, size); out[k] += 1; return out; };
const bumpEvent = (c: EventCounts, id: string, k: number): EventCounts => ({ ...c, by: { ...c.by, [id]: bump(c.by[id], k, 8) } });

/** An event's problem was settled, and how its win-back went if it had one. */
export function countEvent(r: Realm, id: string, s: SkillId, outcome: Outcome, won?: WinBack): Realm {
  let c = bumpEvent(counts(r), id, OUTCOME[outcome]);
  if (won === 'right') c = bumpEvent(c, id, WON);
  if (won === 'missed') c = bumpEvent(c, id, LOST);
  return { ...r, eventCounts: { ...c, skills: { ...c.skills, [s]: bump(c.skills[s], OUTCOME[outcome], 4) } } };
}

/** "Not now," counted once for each event. */
export function countPutOff(r: Realm): Realm {
  if (!r.event || r.event.put) return r;
  return { ...r, event: { ...r.event, put: true }, eventCounts: bumpEvent(counts(r), r.event.id, PUT_OFF) };
}

/** The day ended before the event was faced. */
export const countUnfaced = (r: Realm, id: string): Realm => ({ ...r, eventCounts: bumpEvent(counts(r), id, UNFACED) });

/** The first answer to a story question, before any help: right, right operation but wrong answer (or unknown), or a different operation. */
export function countFirstAnswer(r: Realm, how: 'right' | 'wrong' | 'operation'): Realm {
  const c = counts(r), first = bump(c.first, { right: 0, wrong: 1, operation: 2 }[how], 3);
  return { ...r, eventCounts: { ...c, first } };
}

/* ---- fraction stories and little pieces (KY.5.NF.6 and NF.7, M3k) [Sean 12/24: "will need close monitoring"] */

type How = 'right' | 'wrong' | 'operation';
const AT: Record<How, number> = { right: 0, wrong: 1, operation: 2 };
export const newStoryCounts = (day: number): StoryCounts => ({ day, by: {}, asks: {}, out: [0, 0, 0] });
/**
 * The first answer to one of these stories, wherever it came up, before any help: by what the story needs (mul, add, sub, div,
 * or match for the three stories). `inEvent`: the Events tab counts it too, so `out` keeps the ones it doesn't.
 */
export function countStory(r: Realm, needs: string, how: How, inEvent: boolean): Realm {
  const c = r.stories ?? newStoryCounts(r.day);
  return { ...r, stories: { ...c, by: { ...c.by, [needs]: bump(c.by[needs], AT[how], 3) }, out: inEvent ? c.out : bump(c.out, AT[how], 3) } };
}
/** One tap on the flowchart: which question, and whether it was right for the story. */
export function countAsk(r: Realm, ask: AskId, right: boolean): Realm {
  const c = r.stories ?? newStoryCounts(r.day);
  return { ...r, stories: { ...c, asks: { ...c.asks, [ask]: bump(c.asks[ask], right ? 0 : 1, 2) } } };
}

/** The same skill everywhere else since the counting began: [first, second, helped, missed]. */
export function elsewhere(r: Realm, s: SkillId): number[] {
  const c = counts(r), all = tallyTotals(r.tally)[s] ?? [0, 0, 0, 0], base = c.base[s] ?? [0, 0, 0, 0], ev = c.skills[s] ?? [0, 0, 0, 0];
  return all.map((n, k) => Math.max(0, n - base[k] - ev[k]));
}
