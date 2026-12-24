/**
 * Verde · a town's mood (M2v) [Sean 12/22, 8:20 PM]: happiness scales a town's work and taxes (joyful × 1 1/4,
 * content × 1, gloomy × 3/4), and it comes from the town's size: "the first 8 citizens are content on their own,
 * and each new one needs cheering up." BB's festivals are "a way to temporarily increase the entire realm's
 * happiness (more expensive depending on total population to entertain)."
 *
 * The rule, all whole numbers: a town needs 1 cheer for each citizen past the 8th. Its stage makes 2 and each
 * entertainer 3. Short of cheer, it's gloomy; with enough, content. Only a festival makes a town joyful: while one is
 * on, every town's mood goes up one step, gloomy to content or content to joyful [Sean 12/23, 4:08 PM: "entertainers
 * only be able to get [towns] to content… This will push students to select festivals more often"]. × 1 1/4 and × 3/4 are KY.5.NF.5 on screen (more than 1 grows it, less than 1 shrinks it),
 * worked out every time and never scored. The numbers are Claude's: measure with tools/game/moods.ts.
 *
 * Types only from realm.ts: the rules there read this file.
 */
import { Q } from '../math/rational';
import { num, plain, sum, times, type Sum } from './sums';
import type { PeopleId } from './data';
import type { Town } from './realm';

export type Mood = 'joyful' | 'content' | 'gloomy';
/** What each mood does to a day's work. `extra`: the part added to or kept from a usual tax. */
export const MOODS: Record<Mood, { icon: string; name: string; times: Q; text: string }> = {
  joyful: { icon: '😀', name: 'joyful', times: Q.of(5, 4), text: '1 1/4' },
  content: { icon: '🙂', name: 'content', times: Q.int(1), text: '1' },
  gloomy: { icon: '😟', name: 'gloomy', times: Q.of(3, 4), text: '3/4' },
};

/** Citizens who are content on their own, and the cheer from a stage and from each entertainer. */
export const CONTENT = 8, STAGE_CHEER = 2, SHOW_CHEER = 3;

/** Who performs: dancers for the Hive, a bluegrass band for the Bramble [Sean 12/22], all of them on the banjo [Sean 12/23]. The job is the same. */
export const SHOWS: Record<PeopleId, { one: string; many: string; icon: string; stage: string }> = {
  hive: { one: 'dancer', many: 'dancers', icon: '💃', stage: 'Dance Floor' },
  bramble: { one: 'musician', many: 'musicians', icon: '🪕', stage: 'Bandstand' },
};

/** How many nights of BB's festival are left, tonight included. Moods don't count at all until they've opened. */
export interface Cheer { nights: number }

export const cheerNeeded = (t: Town): number => Math.max(0, t.citizens - CONTENT);
/** The cheer a town makes, source by source. */
export function cheerSum(t: Town, people: PeopleId = 'hive'): Sum {
  const s = SHOWS[people], n = t.jobs?.entertainer ?? 0;
  return sum([
    times(s.icon, `${n} ${n === 1 ? s.one : s.many}`, n, Q.int(SHOW_CHEER)),
    ...(t.built.includes('stage') ? [plain('🎭', s.stage, STAGE_CHEER)] : []),
  ], 'cheer');
}

/** The mood a town keeps up by itself, with no festival on: its stage and its entertainers can make it content, never joyful. */
export const ownMood = (t: Town): Mood => (cheerSum(t).total.floor() < cheerNeeded(t) ? 'gloomy' : 'content');
/** One step up: what a festival does. */
export const LIFTED: Record<Mood, Mood> = { gloomy: 'content', content: 'joyful', joyful: 'joyful' };
/** The town's mood `k` nights from now: a festival that's still on then lifts it a step. */
export const moodOf = (t: Town, c: Cheer, k = 0): Mood => (c.nights > k ? LIFTED[ownMood(t)] : ownMood(t));

/** "16 × 1 1/4 = 20": a day's work in this mood. */
export const moodText = (work: Q, m: Mood): string => `${num(work)} × ${MOODS[m].text} = ${num(work.mul(MOODS[m].times))}`;

/* ---------------------------------------------------------------- taxes */

/** What a citizen usually pays on Harvest Day: the tax problem's answer lands around this much for each one. */
export const TAX_EACH = Q.dec('0.8');
export const usualTax = (t: Town): Q => TAX_EACH.mul(Q.int(t.citizens));
/** The quarter a joyful town adds to its usual taxes, or a gloomy one keeps back. */
export const taxQuarter = (t: Town): Q => usualTax(t).mul(Q.of(1, 4));

/* ---------------------------------------------------------------- BB's festivals */

/** `until`: the first day it's over. `gift`: BB's first one, free, for a realm whose towns were already big when moods arrived. */
export interface Festival { from: number; until: number; gift?: true }
/** Nights a festival lasts, and the days from one to the next: BB has to rest that voice. */
export const FEST_NIGHTS = 3, FEST_REST = 7;
/** BB needs a crowd: with fewer citizens, some multiplying steps have no price small enough. */
export const FEST_CROWD = 10;
/** The least and the most a festival costs for each citizen. After two misses, BB guesses high and pays the most. */
export const FEST_LOW = Q.dec('0.2'), FEST_HIGH = Q.dec('0.3'), FEST_EACH = Q.dec('0.25');
export const nightsLeft = (f: Festival | null | undefined, day: number): number => (f && day >= f.from && day < f.until ? f.until - day : 0);
