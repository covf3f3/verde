/**
 * Verde · the cricket teaches the drums (M5d) [Sean 12/31, 6:32 PM: "there needs to be tutorials that fit the drum game. It should point out how the cricket keeps
 * time by showing the beat first with the equation in the upcoming timing (the cricket example needs to be louder and more present in player's view) and how to
 * hit things on time, but you don't lose the strike if you take longer to remember the fact. Same with demonstrating defense the first time"]. No screen code.
 *
 * - **He shows it, and doesn't explain it.** For a student's first `SHOWS` facts, and the first one in each new rhythm, he hops up to the ring and hits his own
 *   notes there as they arrive, with the drum that has each number going down under his stick. Then he hops back, and the same notes come again for the student.
 * - Every other time he counts off from his mushroom, bigger than he was, with the equation lighting up on his beats.
 * - **What he says is one short line, when it matters:** as he starts, as it's the student's turn, and the first times a note really is waiting in the ring,
 *   that it waits, and that a right answer still lands.
 * - The first attack to block goes the same way: it waits, and he says what's happening at each step. The first riposte, too.
 */
import type { FactLog } from './facts';
import { LEVELS } from './beat';
import { newToBlocks } from './block';

/** How many facts he shows at the ring, and how many times he says that a note waits. */
export const SHOWS = 3, WAITS = 4;
export interface Coach { show: boolean; listen?: string; yours?: string; waits?: string; theirs?: string; block?: string; back?: string }
export type Taught = NonNullable<FactLog['taught']>;
const taughtOf = (log: FactLog): Taught => log.taught ?? [0, 0, 0];

/** What he does and says for the next play. `foes`: the other side starts this one. `string`: three facts on a line. */
export function coachFor(log: FactLog, o: { own: boolean; level: number; foes?: boolean; string?: boolean }): Coach {
  const [shown, waits, hard] = taughtOf(log), fresh = newToBlocks(log), newBack = !log.back, late = waits < WAITS ? { waits: 'It waits for you! Take your time. A right answer still lands.' } : {};
  const theirs = { ...(fresh ? { theirs: 'They attack with a fact! Listen to their numbers…', block: 'Finish their fact, and you block the hit!' } : {}), ...(newBack ? { back: 'Blocked! Now hit back: find the answer on the drums. Your charge holds.' } : {}) };
  if (o.own) return { show: false, ...(shown ? {} : { yours: 'Hit the numbers in order: A, W, D, or tap.' }), ...theirs };
  if (o.foes) return { show: false, ...late, ...theirs };
  const top = Math.min(o.level, LEVELS.length - 1), beat = LEVELS[top].strings ? top - 1 : top; // the last level's beat is the one before it, with strings: a fact by itself there has nothing new in it
  const rhythm = beat > hard && !o.string, show = shown < SHOWS || rhythm;
  return {
    show, ...late, ...theirs,
    ...(shown === 0 ? { listen: 'Watch me first! I hit each number right on the beat.', yours: 'Your turn! Hit each one as it fills the ring: A, W, D, or tap.' } : rhythm ? { listen: LEVELS[beat].says, yours: 'Now you!' } : show ? { listen: 'Watch me first!', yours: 'Now you!' } : {}),
  };
}
/** What's been taught by the end of a play: he showed one, he said that a note waits. */
export function noteTaught(log: FactLog, o: { shown: boolean; waited: boolean; level: number }): FactLog {
  const [shown, waits, hard] = taughtOf(log);
  return !o.shown && !o.waited ? log : { ...log, taught: [Math.min(99, shown + (o.shown ? 1 : 0)), Math.min(99, waits + (o.waited ? 1 : 0)), o.shown ? Math.max(hard, o.level) : hard] };
}
