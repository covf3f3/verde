/**
 * The adaptive ladder: where each player is on each skill, and when they move.
 *
 * Rules (pre-decided, so no one has to judge it live):
 *   - Every skill starts on rung 1, a step below grade level. [Sean: start a bit easier.]
 *   - Placement: during a player's first 6 problems on a skill, 2 in a row right on the first try,
 *     on their own, moves them up a rung. Strong students reach their level fast.
 *   - After that: 3 in a row right on the first try, on their own, moves up a rung.
 *   - 2 misses in a row (wrong after the second try too) moves down a rung, never below rung 1.
 *   - Right on the second try, or right after using help: no move up, no move down, and the
 *     up-streak starts over. Help is never punished.
 *   - At least two right on a rung before moving up [Sean 12/18]. The first problem on a new rung
 *     comes right after its worked example, so it counts, but never by itself.
 *   - The rung cap comes from the skill packs the teacher has opened (skills.ts).
 *   - The ladder never says "mastered." Whether a student has mastered something is Sean's call.
 *
 * Support (the ★ tiers from Sean's materials):
 *   - First problem on a new rung: the worked example is offered up front (★).
 *   - Otherwise help is one tap away and free (★★ hint, ★★★ on your own).
 */
import type { SkillId } from './problem';
import { SKILLS } from './skills';

export type Outcome = 'first' | 'second' | 'helped' | 'missed';

export interface Attempt {
  at: number; // ms since epoch
  rung: number;
  outcome: Outcome;
  misconception?: string;
}

export interface SkillState {
  rung: number;
  upStreak: number;
  missStreak: number;
  seen: number;
  onRung: number;
  history: Attempt[];
}

export const PLACEMENT_WINDOW = 6;
export const UP_IN_PLACEMENT = 2;
export const UP_AFTER = 3;
export const DOWN_AFTER = 2;
/** [Sean 12/18] The fewest right-on-the-first-try answers on a rung before it can move up. */
export const MIN_RIGHT_ON_RUNG = 2;
const HISTORY_CAP = 200;

export function newSkillState(): SkillState {
  return { rung: 1, upStreak: 0, missStreak: 0, seen: 0, onRung: 0, history: [] };
}

export interface Recorded {
  state: SkillState;
  moved: 'up' | 'down' | null;
}

export function record(skill: SkillId, s: SkillState, outcome: Outcome, cap: number, at: number, misconception?: string): Recorded {
  const max = Math.min(cap, SKILLS[skill].rungs.length);
  const next: SkillState = {
    ...s,
    seen: s.seen + 1,
    onRung: s.onRung + 1,
    history: [...s.history, { at, rung: s.rung, outcome, ...(misconception ? { misconception } : {}) }].slice(-HISTORY_CAP),
  };
  let moved: Recorded['moved'] = null;
  if (outcome === 'first') {
    next.upStreak = s.upStreak + 1;
    next.missStreak = 0;
    const need = Math.max(MIN_RIGHT_ON_RUNG, next.seen <= PLACEMENT_WINDOW ? UP_IN_PLACEMENT : UP_AFTER);
    if (next.upStreak >= need && next.rung < max) {
      next.rung += 1;
      moved = 'up';
    }
  } else if (outcome === 'missed') {
    next.upStreak = 0;
    next.missStreak = s.missStreak + 1;
    if (next.missStreak >= DOWN_AFTER && next.rung > 1) {
      next.rung -= 1;
      moved = 'down';
    }
  } else {
    next.upStreak = 0;
    next.missStreak = 0;
  }
  if (moved) {
    next.upStreak = 0;
    next.missStreak = 0;
    next.onRung = 0;
  }
  if (next.rung > max) next.rung = Math.max(1, max); // a pack was closed
  return { state: next, moved };
}

export type Support = 'example' | 'help-available';

export function support(s: SkillState): Support {
  return s.onRung === 0 ? 'example' : 'help-available';
}

/** For the Skill Garden: growth against the player's own start, never against anyone else. */
export function garden(s: SkillState) {
  const leaves = s.history.filter((h) => h.outcome === 'first').length;
  const leavesThisRung = s.history.filter((h, i) => h.outcome === 'first' && i >= s.history.length - s.onRung).length;
  return { rung: s.rung, rungsClimbed: s.rung - 1, leaves, leavesThisRung };
}
