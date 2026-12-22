/**
 * Verde · the idle animation's timing [Sean 12/20: "the drone fighter is flapping in place, the squirrel
 * adjusts his slingshot"]. Which picture a waiting unit shows, worked out from the clock alone, so
 * redrawing the battle never restarts it. No screen code (fightview.ts shows the frames).
 *
 * Idle 1 swaps back and forth with Stand: a quick wingbeat for fliers, a slow breath for the rest.
 * Idle 2 is a fidget that shows for about a second every few seconds. Each stack keeps its own time
 * (from its id), so a field of them doesn't move in step.
 */
export type IdleFrame = 'stand' | 'idle1' | 'idle2';

/** Milliseconds each picture of the loop shows. */
export const BEAT = { flies: 170, walks: 900 };
/** How long a fidget lasts, and the shortest and longest time from one to the next. */
export const FIDGET = { lasts: 1100, every: [6000, 11000] as [number, number] };

export function idleFrame(now: number, id: number, flies: boolean, has: { idle1: boolean; idle2: boolean }): IdleFrame {
  const [lo, hi] = FIDGET.every, every = lo + ((id * 1733) % (hi - lo)), at = now + id * 2377;
  if (has.idle2 && at % every >= every - FIDGET.lasts) return 'idle2';
  return has.idle1 && Math.floor(at / (flies ? BEAT.flies : BEAT.walks)) % 2 === 1 ? 'idle1' : 'stand';
}
