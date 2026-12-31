/**
 * Verde · the math facts on the class dashboard (M5a) [Sean 12/31, 9:26 AM: "I want the teacher dashboard to have a 10x10 grid with all the facts
 * color coded by how secure they are, with especially tricky ones starred so it's easy to see at a glance what I should review with my students"].
 * Counting only; view.ts draws it. The game says where each fact is and which are tricky (src/game/facts.ts), so its own Facts tab and this page agree.
 */
import { ALL_FACTS, readFacts, squares, tricky, type FactSeen, type FactState } from '../../../src/game/facts';
import { latest, type Student } from './model';

/** Claude's numbers. `star`: a fact is starred for a group when it's tricky for this many students and at least 1 in `share` of those who've met it. `few`: fewer than this many have met it, so it gets no color. */
export const FACT_LOOK = { star: 2, share: 5, few: 3 } as const;

export type Table = Record<string, FactSeen>;
/** A student's facts, or null when their newest numbers came from a game older than M5a, or the drums haven't started. */
export const tableOf = (s: Student): Table | null => readFacts(latest(s)?.fx);
export const rightAway = (f: FactSeen): boolean => f.state === 'steady' || f.state === 'both';
/** Squares of the table that come back right away: 3 × 9 and 9 × 3 are two. */
export const squaresGot = (t: Table, only: (f: FactSeen) => boolean = rightAway): number => ALL_FACTS.reduce((n, k) => n + (only(t[k]) ? squares(k) : 0), 0);
/** One student's tricky facts, the ones missed most often first. */
export const trickyIn = (t: Table): string[] => { const rate = (f: FactSeen) => (f.missed + f.dMissed) / Math.max(1, f.right + f.missed + f.dRight + f.dMissed); return ALL_FACTS.filter((k) => tricky(t[k])).sort((a, b) => rate(t[b]) - rate(t[a]) || t[b].missed + t[b].dMissed - t[a].missed - t[a].dMissed); };

export interface GroupFact { key: string; met: Student[]; got: Student[]; hard: Student[]; by: Record<FactState, Student[]>; star: boolean }
/** Each fact for a group: who's met it, for whom it comes back right away, and who finds it tricky. */
export function groupFacts(list: Student[]): Record<string, GroupFact> {
  const kids = list.flatMap((s) => { const t = tableOf(s); return t ? [{ s, t }] : []; });
  return Object.fromEntries(ALL_FACTS.map((key) => {
    const by: GroupFact['by'] = { new: [], echo: [], coming: [], steady: [], both: [] }, hard: Student[] = [];
    for (const { s, t } of kids) { by[t[key].state].push(s); if (tricky(t[key])) hard.push(s); }
    const met = kids.length - by.new.length;
    return [key, { key, met: [...by.echo, ...by.coming, ...by.steady, ...by.both], got: [...by.steady, ...by.both], hard, by, star: hard.length >= Math.min(FACT_LOOK.star, kids.length) && hard.length * FACT_LOOK.share >= met && hard.length > 0 }];
  }));
}
/** The starred ones, most students first. */
export const starred = (g: Record<string, GroupFact>): GroupFact[] => Object.values(g).filter((f) => f.star).sort((a, b) => b.hard.length - a.hard.length || b.hard.length / b.met.length - a.hard.length / a.met.length || ALL_FACTS.indexOf(a.key) - ALL_FACTS.indexOf(b.key));
export const factWords = (key: string): string => key.replace('x', ' × ');
export const productOf = (key: string): number => { const [a, b] = key.split('x').map(Number); return a * b; };
