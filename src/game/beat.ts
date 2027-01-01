/**
 * Verde · keeping time (M5) [Sean 12/30, 10:28 PM: "a 3-step pattern of factor and product (say 3x9=27) rendered in varying tempos (e.g., a 1… 2-3 or
 * 1..2..3)… Getting the numbers in the right order but wrong tempo would add 0.1 to the base attack, getting them in the correct order with the proper
 * tempo would add 0.2 to the base attack. Flubbing it would drop the base attack by 0.9" (× 0.9, a tenth less, as Drillmaster's blocks read)]. No screen code.
 *
 * - The drummer plays the rhythm once (the call), and the notes slide in to the same rhythm (the answer). The call is also time to think.
 * - Everything is on clock time, in ms. A Chromebook's sound comes a little late, and a different amount on each one, so `lag` follows how late
 *   the student's right hits land, and "on the beat" is measured from there.
 * - **It sounds like a student saying the fact out loud (M5a) [Sean 12/31, 10:17 AM: "In my ideal world, at a glance this would look like kids saying the
 *   facts in rhythm out loud as they go through, like “2 times 6 is… 12” with the first four word being 1-2-3-4 in fast rhythm with a slight natural delay
 *   on the answer that matches with the unit charging up a big strike, which also gives them that extra natural beat to process"; 10:19 AM: "But not solely
 *   that rhythm; have a few good options mixed in and it still starts easy with just 3 beats"].** Every rhythm has a pause, and what comes next is new on
 *   the drums only then. The drums read like the fact, 2 × 6, the × turns to = once it's been hit, and the three answers come up in the pause.
 * - **Four rhythms:** three slow beats (2, 6 … 12); the chant; the gallop, the same words long-short; and his first example, with the last two close
 *   together [Sean 12/31, 10:12 AM: "3 ! Times ! 7 ! Equals 21!!"]. In that one the = is on the drums beside the answers, so there are two answers to pick
 *   from, not three: only a fact shown whole, or one the student already has, comes that way.
 * - **It grows with the student [Sean 12/31, 1:38 AM]: `LEVELS`.** Four in a row on the beat, and it's a level up: a rhythm joins in, one at a time, and
 *   then it gets faster. Two rough plays (off the beat, or the wrong drum before the answer) with no good one between them, and it's a level down.
 * - **The last level is combo strings [Sean 12/31, 10:21 AM: "Could hit them with combo strings when it gets especially advanced like three different
 *   chants in pretty short succession that come on the same line"]:** three facts on one line, each in a rhythm of its own, with a breath between them. Two
 *   the student has, and the one they miss most last, as the power fact (facts.ts's `stringOf`, `weakest`); a play in three or so. A wrong drum ends it there, and the facts before it count.
 * - **Nobody opts out, and nobody runs out of time (M5a) [Sean 12/31, 9:54 AM: "Don't let students opt out of the fluency work. They can always ignore the
 *   beat part and just slowly choose the correct answers as well, so they don't need to be offered an extra option to opt out before even seeing the
 *   mechanic"].** A note that isn't played stops in the ring, and the rest wait behind it, for as long as it takes (`HOLD`). Late is off the beat, and
 *   right is still right. Only a teacher can set a student to their own pace.
 * - **A power fact winds up longer** (`WINDUP`): it's the fact the student misses most, so there's more time to think before its answer is due.
 */
import { choices, shares, type Drum, type FactCard, type FactLog, type Outcome } from './facts';
import { rng } from '../math/rng';

/**
 * The rhythms: how long from each beat to the next, in beats. The longest gap is the pause. The three-beat one is only the numbers. The others have the
 * signs as beats of their own, and a beat of theirs is `WORD` of a slow one, about as fast as people talk.
 */
export const RHYTHMS = { three: [1, 1.5], chant: [1, 1, 1, 2], gallop: [1.35, 0.65, 1.35, 2.1], snap: [1, 1, 2, 0.7] } as const;
export type Rhythm = keyof typeof RHYTHMS;
const WORD = 0.7, SHORTEST = 330, BREATH = 950; // BREATH: ms between two facts of a string, at least
/** What the drummer plays, easiest first: ms from beat to beat, which rhythms (the newest one last, and it comes more often), and what the student hears about it on the way up. */
export const LEVELS: { ms: number; rhythms: Rhythm[]; swap?: true; strings?: true; says: string }[] = [
  { ms: 900, rhythms: ['three'], says: 'Three slow beats.' },
  { ms: 900, rhythms: ['three', 'chant'], says: 'New rhythm! Say it: two times six is … twelve!' },
  { ms: 850, rhythms: ['three', 'chant', 'gallop'], says: 'New rhythm: it gallops!' },
  { ms: 800, rhythms: ['three', 'gallop', 'chant', 'snap'], says: 'New rhythm: two times six … is twelve!' },
  { ms: 700, rhythms: ['three', 'gallop', 'snap', 'chant'], swap: true, says: 'Faster, and the numbers trade places!' },
  { ms: 600, rhythms: ['three', 'gallop', 'snap', 'chant'], swap: true, says: 'The drummer’s fastest beat!' },
  { ms: 600, rhythms: ['three', 'gallop', 'snap', 'chant'], swap: true, strings: true, says: 'Combo strings! Three facts in a row!' },
];
/** This close to the beat counts, in ms. The answer gets more room, because there's something to think about. The pause before it is never shorter than `THINK`. */
export const WINDOW = 170, ANSWER = 260, THINK = 800, WINDUP = 1400, RIPOSTE = 2800; // RIPOSTE (M5d; 2200 until M5f): from a block to the riposte's answer, at least: the blow bounces off, the fact lands on the track, its three answers come up on the buttons (beatview.ts's `stageBack`), and there's time to work it out // THINK: 600 until M5a, when the three products stopped showing ahead of time
/** The other side's own facts (M5b, block.ts): when its first number lands, if it goes first, and how long after its beat a block still counts, in ms. */
export const SOON = 1000, LATE = 480;
/** How long after its beat a note that hasn't been played stops, still in the ring, and everything waits for the student. */
export const HOLD = 40;

/** One beat to play: what's on it, and the drum that has it (when two do, as in 6 × 6, either is right). */
export interface Note { say: string; hit: Drum; sign?: true }
export interface Beats {
  rhythm: Rhythm; ms: number;
  notes: Note[]; hits: Drum[];
  /** What the three drums show while each note is the next one. */
  shows: string[][];
  /** The fact it plays, or the three of a combo string, and which of them each note belongs to. */
  cards: FactCard[]; part: number[];
  /** Which of them the other side plays, for the student to block (M5b). */
  theirs?: boolean[];
  /** Which of them is a riposte (M5d): it follows a block, its numbers are up already, and its answer is the only note. */
  back?: boolean[];
  /** The note after the pause, in each fact. */
  big: number[];
  /** When the drummer plays each beat, and when each note reaches the ring, in ms from the start. Once the rhythms are familiar he stops at the pause. */
  call: number[]; due: number[];
}
/** The notes for a fact in a rhythm, and what the drums show for each one. */
function notesFor(card: FactCard, rhythm: Rhythm, swap: boolean, g: ReturnType<typeof rng>): Pick<Beats, 'notes' | 'hits' | 'shows'> {
  const [x, y, z] = card.nums.map(String), done = (says: string[], shows: string[][]) => { const notes = says.map((say, k): Note => ({ say, hit: shows[k].indexOf(say) as Drum, ...(/[×÷=]/.test(say) ? { sign: true as const } : {}) })); if (x === y && says.length > 3 && !swap) notes[2].hit = 2; return { notes, shows, hits: notes.map((n) => n.hit) }; };
  if (rhythm === 'three') return done([x, y, z], [card.first, card.first, card.last].map((d) => d.map(String)));
  const [p, q] = swap && g.chance(0.5) ? [y, x] : [x, y], three = (card.mode === 'recall' ? card.last : g.shuffle(card.op === '×' ? choices(card.a, card.b, g) : shares(card.b, g))).map(String), start = [p, card.op, q], after = [p, '=', q];
  if (rhythm !== 'snap') return done([x, card.op, y, '=', z], [start, start, after, after, three]);
  const near = [...three].filter((n) => n !== z).sort((m, n) => Math.abs(+m - +z) - Math.abs(+n - +z))[0], two = g.shuffle([z, near]), last = [two[0], '=', two[1]];
  return done([x, card.op, y, '=', z], [start, start, start, last, last]);
}
export function beatsFor(log: Pick<FactLog, 'level'>, card: FactCard, seed: number, own = false, power = false): Beats {
  const g = rng(seed ^ 0x5bea7), L = Math.min(log.level, LEVELS.length - 1), { ms, rhythms, swap } = LEVELS[L], lead = 450; // the panel is up before anything sounds
  const can = own ? (['three'] as const) : rhythms.filter((r) => r !== 'snap' || (!power && (card.mode === 'echo' || card.sure))), rhythm = can.length > 1 && g.chance(0.34) ? can.at(-1)! : g.pick(can);
  const u = rhythm === 'three' ? ms : ms * WORD, shape: readonly number[] = RHYTHMS[rhythm], big = shape.indexOf(Math.max(...shape)) + 1, gaps = shape.map((n, k) => Math.max(Math.round(n * u), k !== big - 1 ? SHORTEST : power ? WINDUP : THINK));
  const from = (t: number) => gaps.reduce<number[]>((all, d) => [...all, all.at(-1)! + d], [t]), whole = from(lead), call = L > 2 && big === gaps.length ? whole.slice(0, big) : whole; // a drummer counting off: 1, 2, 3, 4, and the student comes in after the pause
  const due = from(call.at(-1)! + (call.length < whole.length ? gaps[big - 1] : Math.round(1.3 * ms)));
  return { rhythm, ms, cards: [card], part: due.map(() => 0), big: [big], ...notesFor(card, rhythm, !!swap, g), call, due };
}
/**
 * Facts on one line, one after another, without the beat stopping. The drummer counts off the first, unless the other side has it: its numbers are a count
 * of their own. A power fact and the other side's have the long pause before the answer.
 *
 * - **A back and forth (M5b) [Sean 12/31, 3:46 PM: "Ideally, it should feel like a rhythm all together. In the battler arena, absolutely, so even if you're
 *   not doing combo strings, you get the blocks to feel like it's a back and forth"]:** every fact has the same rhythm, and the next one starts on the beat,
 *   so what the other side plays is the count-in for the student's answer.
 * - **A combo string (`mixed`):** each in a rhythm of its own, as long as there are enough of those, and a breath between them.
 */
export interface OnLine { card: FactCard; theirs?: boolean; power?: boolean; back?: true }
export function lineBeats(log: Pick<FactLog, 'level'>, line: OnLine[], seed: number, o: { own?: boolean; mixed?: boolean } = {}): Beats {
  const g = rng(seed ^ 0x7e11), had: Rhythm[] = [];
  const all = line.map((p, i): Pick<Beats, 'rhythm' | 'ms' | 'notes' | 'hits' | 'shows' | 'call' | 'due' | 'part' | 'big' | 'cards'> => {
    if (p.back) { const three = p.card.last.map(String), z = String(p.card.nums[2]), hit = three.indexOf(z) as Drum; return { rhythm: had[0], ms: LEVELS[Math.min(log.level, LEVELS.length - 1)].ms, cards: [p.card], notes: [{ say: z, hit }], hits: [hit], shows: [three], call: [], due: [0], part: [0], big: [0] }; }
    const make = (k: number) => beatsFor(log, p.card, (seed + i * 7919 + (k ? k * g.int(3, 999) : 0)) >>> 0, !!o.own, !!p.power || !!p.theirs), fits = (x: Beats) => (o.mixed ? !had.includes(x.rhythm) : i ? x.rhythm === had[0] : x.rhythm !== 'snap'); // snap has its answers beside the =, so not every fact can come that way
    let x = make(0); for (let k = 1; k < (o.mixed ? 12 : 40) && !fits(x); k++) x = make(k);
    had.push(x.rhythm); return x;
  });
  const first = all[0], sooner = line[0].theirs ? first.due[0] - SOON : 0;
  const out: Beats = { ...first, ...(line[0].theirs ? { call: [] } : {}), cards: line.map((x) => x.card), ...(line.some((x) => x.theirs) ? { theirs: line.map((x) => !!x.theirs) } : {}), ...(line.some((x) => x.back) ? { back: line.map((x) => !!x.back) } : {}), part: [...first.part], big: [...first.big], notes: [...first.notes], hits: [...first.hits], shows: [...first.shows], due: first.due.map((t) => t - sooner) };
  for (const [i, x] of all.entries()) {
    if (!i) continue;
    const u = x.rhythm === 'three' ? x.ms : Math.round(x.ms * WORD), rest = line[i].back ? Math.ceil(RIPOSTE / u) * u : o.mixed ? Math.max(BREATH, Math.round(2.2 * WORD * x.ms)) : Math.ceil(BREATH / u) * u, at = out.due.length, from = out.due.at(-1)! + rest - x.due[0];
    out.due.push(...x.due.map((t) => t + from)); out.part.push(...x.part.map(() => i)); out.big.push(x.big[0] + at); out.notes.push(...x.notes); out.hits.push(...x.hits); out.shows.push(...x.shows);
  }
  return out;
}
/** Three facts on one line: a combo string. The last one is a power fact. */
export const stringBeats = (log: Pick<FactLog, 'level'>, cards: FactCard[], seed: number): Beats => lineBeats(log, cards.map((card, i) => ({ card, power: i === cards.length - 1 })), seed, { mixed: true });
/** The other side has this note, and plays it itself; or it's the answer, and the student can. */
export const foesNote = (b: Beats, k: number): boolean => !!b.theirs?.[b.part[k]];
/** The answer of a riposte. */
export const backNote = (b: Beats, k: number): boolean => !!b.back?.[b.part[k]];
/** Is this play a string? `often`: how many in 100. */
export const stringNext = (level: number, seed: number, often = 34): boolean => !!LEVELS[Math.min(level, LEVELS.length - 1)].strings && rng(seed ^ 0x9d2c).chance(often / 100);
/** The last note of its fact, or the first one. */
export const lastOf = (b: Beats, k: number): boolean => b.part[k + 1] !== b.part[k];
export const firstOf = (b: Beats, k: number): boolean => b.part[k - 1] !== b.part[k];

/** One hit: which drum, and when (ms from the start). */
export interface Tap { drum: number; at: number }
export interface Judged { out: Outcome; at?: 0 | 1 | 2; offs: number[] } // at: what went wrong (2: the answer; 0 and 1: something on the way there); offs: how far each hit was from its beat, in ms (late is more than 0)
/** The drum has what this note asks for. */
export const hits = (b: Beats, k: number, drum: number): boolean => b.shows[k][drum] === b.notes[k].say;
/** How close to the beat a note has to be. */
export const roomFor = (b: Beats, k: number): number => (lastOf(b, k) ? ANSWER : WINDOW);
/** How a fact came out: the `i`th of a string, or the only one. At a pace the teacher set there's no beat to be off, so right is right. */
export function judge(b: Beats, taps: Tap[], lag: number, own = false, i = 0): Judged {
  const s = b.part.indexOf(i), n = b.part.filter((p) => p === i).length, mine = taps.slice(s, s + n), wrong = mine.findIndex((t, k) => !hits(b, s + k, t.drum)), offs = mine.map((t, k) => Math.round(t.at - b.due[s + k])), at = (k: number) => (k === n - 1 ? 2 : Math.min(1, k)) as 0 | 1 | 2;
  if (wrong >= 0) return { out: 'flub', at: at(wrong), offs: offs.slice(0, wrong) };
  if (!mine.length) return { out: 'pass', offs };
  if (mine.length < n) return { out: 'flub', at: at(mine.length), offs }; // started, and stopped partway
  return { out: own || offs.every((x, k) => Math.abs(x - lag) <= roomFor(b, s + k)) ? 'on' : 'off', offs };
}
/** A string as one play, for the drummer's level and the hit. */
export const together = (js: Judged[]): Judged => { const bad = js.find((j) => j.out === 'flub'); return js.length === 1 ? js[0] : { out: bad ? 'flub' : js.every((j) => j.out === 'on') ? 'on' : 'off', at: bad?.at, offs: js.flatMap((j) => j.offs) }; };
/** The level and the lag after a play. Only plays with the beat change them. A wrong answer on the last beat is about the fact, not the rhythm (facts.ts). */
export function settleTempo(log: FactLog, j: Judged): FactLog {
  if (j.out === 'pass' || (j.out === 'flub' && j.at === 2)) return log;
  const near = j.out === 'flub' ? [] : j.offs.filter((x) => Math.abs(x) < 380).sort((a, b) => a - b), mid = near.length ? near[Math.floor(near.length / 2)] : log.lag;
  const lag = Math.max(0, Math.min(200, Math.round(log.lag + (mid - log.lag) * 0.25)));
  if (j.out === 'on') return log.run >= 3 && log.level < LEVELS.length - 1 ? { ...log, lag, run: 0, rough: 0, level: log.level + 1 } : { ...log, lag, run: log.run + 1, rough: 0 };
  return log.rough >= 1 ? { ...log, lag, run: 0, rough: 0, level: Math.max(0, log.level - 1) } : { ...log, lag, run: 0, rough: log.rough + 1 };
}
/** The same with a rhythm picked for the student (the practice arena): only how late this Chromebook's sound comes is learned from it. */
export const settleLag = (log: FactLog, j: Judged): FactLog => ({ ...log, lag: settleTempo(log, j).lag });
/** Tenths a play adds to the hit, or takes off it. */
export const TENTHS: Record<Outcome, number> = { on: 2, off: 1, flub: -1, pass: 0 };
/** And a combo string: 3 for all of it on the beat, 1 for two or three right, nothing for one, and a tenth off for none. */
export const tenthsFor = (js: Judged[], of: number): number => { if (of < 2) return TENTHS[js[0].out]; const right = js.filter((j) => j.out === 'on' || j.out === 'off').length; return js.length === of && js.every((j) => j.out === 'on') ? 3 : right > 1 ? 1 : right ? 0 : js[0].out === 'pass' ? 0 : -1; };
