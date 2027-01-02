/**
 * Verde · time on the drums (M5h) [Sean 1/1/2027, 8:22 PM: "does the ClassBook check on time spent on the drum screens versus other screens? So a teacher
 * could see if a student is spending all their time on drum arena and it would be flagged?"; 8:25 PM: "let's get that one done. The math data is a major part
 * of the whole project"]. The rule, and the clock behind it. No imports, so the game's teacher view and the class dashboard share the rule word for word,
 * as they do the goals (goals.ts).
 *
 * **Three parts, which add up to the time played:**
 *   - the practice arena's drums: a drum jam or a practice battle, from its start to the last look at its score. No unit math comes up there.
 *   - the realm's own drums: the track in a real battle, or a song (songview.ts). They come with the realm's math, so they're counted and never flagged.
 *   - everything else, the arena's potion room, stall and number line too, because those are story practice.
 *
 * It's a place to look, never a grade: facts are worth practicing, and a teacher may have asked for it. A student never sees it.
 */

/** How much it takes before a teacher hears about it. Claude's numbers, offered to Sean on 1/1/2027: a change here is his to make. */
export const DRUM_LOOK = { sits: 3, minutes: 10, days: 14 } as const;
/** [sittings of 10 minutes or more in the last two weeks, minutes in all of them, minutes on the arena's drums, minutes on the realm's own drums] */
export type DrumTime = number[];
/** Is more than half of it the arena's drums, over enough sittings to say so? */
export const drumLook = (t: DrumTime): boolean => (t[0] ?? 0) >= DRUM_LOOK.sits && (t[2] ?? 0) * 2 > t[1];
/** Minutes of everything else. */
export const restOf = (t: DrumTime): number => Math.max(0, (t[1] ?? 0) - (t[2] ?? 0) - (t[3] ?? 0));
const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
/** What a teacher reads about one student when it's worth a look. */
export const drumWords = (t: DrumTime): string => `${t[2]} of ${many(t[1], 'minute')} in the last two weeks went to the practice arena’s drums (${many(t[0], 'sitting')}).`;

/* ---------------------------------------------------------------- the clock */

/** Where the student is, as far as this goes. Nothing ticks: each change of place settles the time since the last one, and each save takes what has added up. */
let arena = false, tracks = 0, page = 0, since = 0, resting = false, held: [arena: number, realm: number] = [0, 0];
function settle(at: number): void {
  const ms = since ? Math.max(0, at - since) : 0;
  if (!resting) { if (arena) held[0] += ms; else if (tracks) held[1] += ms; }
  since = at;
}
/** Every new screen is "everything else" until it says otherwise (ui.ts calls this), so a way out nobody thought of can't leave the clock running. */
export function newScreen(at = Date.now()): void { settle(at); arena = false; resting = false; tracks = 0; page++; }
/** This screen is the arena's drums: a jam, a practice battle, or how one came out. */
export function arenaDrums(at = Date.now()): void { settle(at); arena = true; }
/** The drums are paused (M5j): a fire drill isn't time on the drums, so a teacher's count leaves it out. */
export function pauseDrums(on: boolean, at = Date.now()): void { settle(at); resting = on; }
/** A drum track is up. Call what comes back when it closes. In the arena it changes nothing: that's all the arena's time already. */
export function trackUp(at = Date.now()): (at?: number) => void {
  settle(at); tracks++;
  const mine = page; let up = true;
  return (t = Date.now()) => { if (!up) return; up = false; settle(t); if (mine === page) tracks--; };
}
/** Milliseconds on the drums since this was last asked: the arena's, and the realm's own. */
export function takeDrums(at = Date.now()): [arena: number, realm: number] { settle(at); const x = held; held = [0, 0]; return x; }
