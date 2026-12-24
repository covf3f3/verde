/**
 * Resting a skill (M3k) [Sean 12/24, 2:03 PM: once a student reaches the top of a skill, it should come up less, "with
 * circular review"; 4:27 PM: "based on that data, I agree with building both the rest and the more frequent focus on the
 * current unit"].
 *
 * A skill rests after steady work on the highest step that's open: 4 of the last 5 right on the first try, the last one
 * too, over at least 2 days. Then it comes back for one check: a week later, then two weeks, then four. A check that's
 * right on the first try makes the next wait longer. A second try or 💡 starts the waits over. A miss wakes the skill up
 * until 2 in a row are right on the first try.
 *
 * Why: more practice in one stretch on something already learned didn't help weeks later, and spreading it out did
 * (Rohrer & Taylor 2006; Murray et al. 2025; design doc §7f). Those studies weren't with 5th graders, and the numbers here
 * are Claude's, so the teacher view counts how the checks come out.
 *
 * **Resting never means mastered.** Whether a student has mastered something is Sean's call. Students don't see any of this.
 */
import type { Attempt, SkillState } from './ladder';
import { addDays } from './calendar';

export const REST = { last: 5, right: 4, days: 2, waits: [7, 14, 28], back: 2 } as const;

export interface Rest {
  state: 'awake' | 'resting' | 'due'; // due: resting, and it's time for a check
  since?: string; // the day it began to rest
  due?: string; // the day of its next check
  checks: number; // how many checks in a row were right on the first try
}

/** The day an attempt was made, by this Chromebook's clock. */
export function dayOf(at: number): string {
  const d = new Date(at), two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Whether a skill is resting on `day`, worked out from its own history: nothing extra is saved. `top`: the highest step open for it. */
export function restOf(s: SkillState, top: number, day: string): Rest {
  type Resting = { since: string; due: string; checks: number };
  let rest = null as Resting | null, run: Attempt[] = [], woken = false;
  for (const a of s.history) {
    const on = dayOf(a.at);
    if (a.rung < top) { rest = null; run = []; woken = false; continue; } // not on the top step, or a new one has opened since
    const lost = a.outcome === 'missed' && a.won !== 'right';
    if (rest) {
      if (lost) { rest = null; run = []; woken = true; } // any miss wakes it, even between checks
      else if (on >= rest.due) {
        const checks: number = a.outcome === 'first' ? rest.checks + 1 : 0;
        rest = { ...rest, checks, due: addDays(on, REST.waits[Math.min(checks, REST.waits.length - 1)]) };
      }
      continue;
    }
    run = [...run, a].slice(-REST.last);
    const need = woken ? REST.back : REST.last, last = run.slice(-need);
    if (last.length < need || a.outcome !== 'first' || last.filter((x) => x.outcome === 'first').length < (woken ? REST.back : REST.right)) continue;
    if (!woken && new Set(last.map((x) => dayOf(x.at))).size < REST.days) continue;
    rest = { since: on, due: addDays(on, REST.waits[0]), checks: 0 };
  }
  if (!rest || s.rung < top) return { state: 'awake', checks: 0 };
  return { ...rest, state: day >= rest.due ? 'due' : 'resting' };
}
