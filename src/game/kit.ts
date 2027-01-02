/**
 * Verde · the drums of the fact rhythm, on a real drum kit (M5d) [Sean 12/31, 7:26 PM: "I want to improve the drum sounds instead of using code and what we have,
 * and use a building drum sequence for the charging sequences to fit the tension and appropriate feel for a rhythm game"].
 *
 * Every hit is from Virtuosity Drums by Versilian Studios and Karoryfer (CC0): tools/sfx/kit.json says which file each one is, and make_kit.py cuts them.
 * `PICKS` says which take of each part the game plays: Sean's, by ear, from the kit page (tools/sfx/kit_page.mjs).
 *
 * - **It should sound like saying the fact:** "Two, times, two, is… FOUR!" Numbers are one kind of drum, pitched with their button (a chord: C, E, G), and the signs a pair of claves.
 * - **The charge builds and never speeds up.** A roll grows through the pause and is loudest right as the answer's beat comes. When nobody has answered by then, it
 *   settles, and a soft pulse goes on underneath for as long as they think, because time to think must never sound like running out of it.
 * - **The answer resolves it.** Any right answer gets the kick, the snare and a cymbal; on the beat there's something bright on top. A wrong one is a soft thud, never a
 *   buzzer, and then the whole fact plays again on the same drums.
 * - **Nothing tells where the answer is:** the cricket's count has no drum of its own for a number that's still hidden.
 * - One roll at a time, everything through one limiter, and `hushKit` stops all of it, what's been scheduled too, when the drums leave the screen.
 */
import { callCue, chargeCue, clip, countCue, drumCue, foeCue, haveClip, hook, letGoCue, ready } from './sfx';

/** One recorded hit: which clip, how fast (slower is lower), how loud, and how long after the start, in seconds. */
export interface Hit { clip: string; rate?: number; gain: number; at?: number }
/** A number, or the operation of the fact the sign is in. */
export type OpSign = '+' | '−' | '×' | '÷';
export type Say = 'num' | OpSign;
export type PartId = 'numbers' | 'signs' | 'plus' | 'minus' | 'split' | 'cricket' | 'charge' | 'answer' | 'bright' | 'foe' | 'wrong';
/** The three buttons' notes: C, E and G. */
const CHORD = [1, 1.26, 1.498];
const tuned = (k: number | null, low: Hit, high: Hit): Hit => (k === null ? { ...low, rate: 0.9 * (low.rate ?? 1) } : k === 2 ? high : { ...low, rate: (low.rate ?? 1) * CHORD[k] });
/** The takes of each part, the game's first. */
export const TAKES = {
  numbers: {
    bongos: (k: number | null): Hit[] => [tuned(k, { clip: 'bongo-low', gain: 1.15 }, { clip: 'bongo-high', rate: 0.846, gain: 0.85 })],
    toms: (k: number | null): Hit[] => [tuned(k, { clip: 'tom-low', rate: 1.16, gain: 1.2 }, { clip: 'tom-high', rate: 1.09, gain: 1.1 })],
    both: (k: number | null): Hit[] => [tuned(k, { clip: 'bongo-low', gain: 1 }, { clip: 'bongo-high', rate: 0.846, gain: 0.75 }), { clip: 'tom-muted', rate: k === null ? 0.9 : CHORD[k], gain: 0.7 }],
  },
  /** Each operation has an instrument of its own, wherever it shows up (`opHit`), and two hits: its sign (0) and its equals (1). `signs` is ×. */
  plus: { // the second a little higher: one, and more
    cowbells: (n: 0 | 1): Hit[] => [{ clip: 'cowbell', rate: n ? 1.335 : 1, gain: 0.7 }],
    agogo: (n: 0 | 1): Hit[] => [n ? { clip: 'agogo-high', rate: 1.054, gain: 0.62 } : { clip: 'agogo-low', gain: 0.62 }],
    triangles: (n: 0 | 1): Hit[] => [{ clip: 'triangle', rate: n ? 1.07 : 0.8, gain: 0.32 }],
  },
  minus: { // the second a little lower: some of it comes off. (A rub of beads until M5f: nearly all hiss, and it comes after every price and every hit)
    bongos: (n: 0 | 1): Hit[] => [n ? { clip: 'bongo-low', rate: 1.32, gain: 1.2 } : { clip: 'bongo-high', gain: 1 }],
    rims: (n: 0 | 1): Hit[] => [{ clip: 'tom-rim', rate: n ? 1 : 1.335, gain: 0.95 }],
    congas: (n: 0 | 1): Hit[] => [{ clip: 'conga', rate: n ? 1.26 : 1.68, gain: 1 }],
  },
  split: { tambourine: (): Hit[] => [{ clip: 'tambourine', gain: 0.85 }], sleighbells: (): Hit[] => [{ clip: 'sleighbells', gain: 0.75 }], shaker: (): Hit[] => [{ clip: 'shaker', gain: 0.6 }] }, // lots of little pieces, all alike
  signs: { stick: (): Hit[] => [{ clip: 'stick', gain: 0.95 }], claves: (): Hit[] => [{ clip: 'claves', rate: 0.84, gain: 1 }], shaker: (): Hit[] => [{ clip: 'shaker', gain: 0.6 }] },
  cricket: { claves: (k: number | null): Hit[] => [{ clip: 'claves', rate: k === null ? 0.75 : [0.84, 0.94, 1.06][k], gain: 1.25 }], stick: (k: number | null): Hit[] => [{ clip: 'stick', rate: k === null ? 0.85 : [1, 1.12, 1.26][k], gain: 1.1 }], bongos: (k: number | null): Hit[] => TAKES.numbers.bongos(k) },
  charge: { roll: 'roll', swell: 'swell', toms: 'toms' },
  answer: {
    crash: (on: boolean): Hit[] => [{ clip: 'kick', gain: 1.15 }, { clip: 'rimshot', gain: 0.75 }, { clip: 'crash', gain: on ? 0.55 : 0.34 }],
    flam: (on: boolean): Hit[] => [{ clip: 'kick', gain: 1.15 }, { clip: 'flam', gain: 0.95 }, { clip: 'crash', rate: 1.12, gain: on ? 0.5 : 0.3 }],
    toms: (on: boolean): Hit[] => [{ clip: 'tom-high', rate: 1.09, gain: 0.8 }, { clip: 'tom-low', gain: 1.2, at: 0.07 }, { clip: 'crash', gain: on ? 0.5 : 0.28, at: 0.07 }],
  },
  bright: { triangle: (): Hit[] => [{ clip: 'triangle', gain: 0.3, at: 0.02 }], bell: (): Hit[] => [{ clip: 'ride-bell', gain: 0.6, at: 0.02 }], tree: (): Hit[] => [{ clip: 'belltree', gain: 0.3, at: 0.04 }] },
  foe: { toms: (k: number): Hit[] => [{ clip: 'tom-muted', rate: [0.72, 0.8, 0.76, 0.84, 0.72][k % 5], gain: 1.3 }], low: (k: number): Hit[] => [{ clip: 'tom-low', rate: [0.72, 0.8, 0.76, 0.84, 0.72][k % 5], gain: 1.2 }], snare: (k: number): Hit[] => [{ clip: 'snare-off', rate: [0.72, 0.8, 0.76, 0.84, 0.72][k % 5], gain: 0.9 }] },
  wrong: { thud: (): Hit[] => [{ clip: 'tom-muted', rate: 0.8, gain: 1 }, { clip: 'tom-muted', rate: 0.62, gain: 0.85, at: 0.13 }], snare: (): Hit[] => [{ clip: 'snare-muted', rate: 0.8, gain: 0.7 }, { clip: 'snare-muted', rate: 0.66, gain: 0.55, at: 0.13 }], sticks: (): Hit[] => [{ clip: 'stick', rate: 0.7, gain: 0.7 }, { clip: 'stick', rate: 0.58, gain: 0.6, at: 0.13 }] },
};
export type Picks = { [P in PartId]: keyof (typeof TAKES)[P] };
/** Sean's, by ear, 12/31/2026 at 7:44 PM ("Drum effects sound outstanding"). They're his: don't swap one without asking. The operations' are from 8:38 PM. */
export const PICKS: Picks = { numbers: 'toms', signs: 'claves', plus: 'cowbells', minus: 'congas', split: 'sleighbells', cricket: 'claves', charge: 'roll', answer: 'crash', bright: 'tree', foe: 'low', wrong: 'sticks' };
/** Every clip the game plays with those picks. The other takes' clips are in `art/kit` for the kit page, marked `spare` in kit.json, and the build leaves them out. */
export const CLIPS = ['tom-low', 'tom-high', 'tom-muted', 'tom-rim', 'stick', 'claves', 'rimshot', 'snare-muted', 'kick', 'crash', 'swell', 'ride-bell', 'belltree', 'roll-soft', 'roll-loud', 'cowbell', 'conga', 'sleighbells'];
const name = (c: string) => `kit-${c}`;

/* ---------------------------------------------------------------- playing them */

const LOUD = 0.62;
let bus: { a: AudioContext; to: GainNode } | null = null;
/** Everything goes through one limiter, so a crash on top of a roll never clips. */
function desk(a: AudioContext): GainNode {
  if (bus?.a === a) return bus.to;
  const to = a.createGain(), hold = a.createDynamicsCompressor(), top = a.createWaveShaper(), curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) { const x = i / 512 - 1, y = Math.abs(x); curve[i] = Math.sign(x) * (y < 0.5 ? y : 0.5 + 0.27 * Math.tanh((y - 0.5) / 0.27)); } // rounds off the very top of a big hit, so a chime on top of it still has room
  top.curve = curve;
  to.gain.value = LOUD; hold.threshold.value = -10; hold.ratio.value = 8; hold.attack.value = 0.002; hold.release.value = 0.14;
  to.connect(hold).connect(top).connect(a.destination); bus = { a, to };
  return to;
}
/** What's playing or waiting to, so all of it can be stopped. */
const live = new Set<AudioBufferSourceNode>();
let turn = 0; // goes up each time everything is stopped: a hit that was still being fetched then never plays
function play(a: AudioContext, h: Hit, delay = 0, by = 1, under = 0, loose = true): void { // under: leave out what's lower than this (Hz)
  const asked = a.currentTime, mine = turn;
  void clip(a, name(h.clip)).then((buf) => {
    if (!buf || mine !== turn) return;
    const s = a.createBufferSource(), g = a.createGain();
    s.buffer = buf; s.playbackRate.value = (h.rate ?? 1) * (loose ? 0.99 + Math.random() * 0.02 : 1); g.gain.value = h.gain * by * (loose ? 0.92 + Math.random() * 0.16 : 1); // a drummer never hits twice the same
    let out: AudioNode = s.connect(g); if (under) { const thin = a.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = under; out = out.connect(thin); }
    out.connect(desk(a)); live.add(s); s.onended = () => live.delete(s);
    s.start(Math.max(a.currentTime, asked + delay + (h.at ?? 0)));
  });
}
const all = (hs: Hit[], delay = 0, by = 1, under = 0): void => { const a = ready(); if (a) for (const h of hs) play(a, h, delay, by, under); };
/** The recordings are here. When they didn't come, the sounds made in code from before M5d play instead, so the drums are never silent. */
const here = (): boolean => haveClip(name('tom-low'));
/** Fetched and ready before the first beat. */
export function warmKit(): void { const a = ready(); if (a) { desk(a); for (const c of CLIPS) void clip(a, name(c)); } }
/** Everything stops, and what was waiting never comes: the drums have left the screen. */
export function hushKit(): void { turn++; calm(0.03); for (const s of live) { try { s.stop(); } catch { /* not started yet, or over */ } } live.clear(); }

/* ---------------------------------------------------------------- the beats */

/**
 * **An instrument sounds only when a student plays it, or when the cricket is showing how [Sean 1/1, 3:30 PM: "I don't want the drum effects to play every time an
 * equation comes up on screen (outside of the cricket's examples), only when the player is making it happen, so it's created by the player's inputs rather than every
 * random equation in the world"].** So never from an equation that comes up by itself: a price, a hit's working, a health bar, a score, a riposte's sign.
 *
 * `opHit`: a student puts an operation somewhere, and it sounds like itself (a sign in a story's gap, an order on Hank's trays, a crystal in the potion) [Sean 12/31, 8:27 PM: "make addition, subtraction, and division use different sounding
 * percussion instruments when they show up, so there's a musical connection that students make with the operations"]. × is the claves, + two cowbells going up, − two
 * congas going down and ÷ sleigh bells, his picks by ear [1/1, 4:16 PM]. **All four keep the same time [8:38 PM: "Make sure all the operation timings are the same despite being different instruments,
 * like the double hit of claves for times should be at the same speed as the double hit of the tambourine for division"]:** always two hits, the sign and then the
 * equals, `PAIR` apart, or on a fact's own two beats; and every clip is cut so it speaks at once (a tambourine takes 50 ms to get loud, and claves 1).
 */
export const PAIR = 0.38;
const OPS = { '×': () => TAKES.signs[PICKS.signs](), '+': (n: 0 | 1) => TAKES.plus[PICKS.plus](n), '−': (n: 0 | 1) => TAKES.minus[PICKS.minus](n), '÷': () => TAKES.split[PICKS.split]() } as const;
export function opHit(op: OpSign, by = 0.7, delay = 0): void { if (!here()) return; hook(`cue:op${op}`); all(OPS[op](0), delay, by); all(OPS[op](1), delay + PAIR, by); }
/**
 * **Right on the beat has bass under it, and right off the beat is lighter (M5j)** [Sean 1/2/2027, 11:07 AM: "the on-beat hits should feel/sound more distinct. Add some
 * bass to an on-beat hit while a correct but off-beat answer would be a bit lighter"]. The button's own sound is his pick and keeps its note either way, so the fact is the
 * same tune. On the beat a kick and a low tom come in under it, both tuned to the C below the buttons' chord; off it, the same hit softer, with its low end left out. A
 * Chromebook's speaker plays little under 300 Hz, so the bass is the kick's, which has some body above that. A tap that doesn't count, and a wrong button, sound as always.
 */
export const BASS: Hit[] = [{ clip: 'kick', rate: 0.76, gain: 1.1 }, { clip: 'tom-low', rate: 0.58, gain: 0.8 }], LIGHT = { by: 0.75, under: 240 };
const bass = (by = 1): void => { hook('cue:bass'); all(BASS, 0, by); };
/** One of the student's buttons: `say`, what's on it; `feel`: it was right, and on the beat or off it. */
export function strike(drum: number, say: Say, equals = false, feel?: 'on' | 'off'): void {
  if (!here()) { drumCue(drum); return; }
  hook(`cue:drum${drum}`); const hs = say === 'num' ? TAKES.numbers[PICKS.numbers](drum) : OPS[say](equals ? 1 : 0);
  if (feel === 'off') { hook('cue:light'); all(hs, 0, LIGHT.by, LIGHT.under); } else all(hs);
  if (feel === 'on') bass();
}
/** The cricket shows one. `drum`: the button it's on, or null when it's a number that's still a question. */
export function tap(delay: number, drum: number | null, say: Say, by = 1, equals = false): void { if (!here()) { callCue(delay, drum); return; } all(say === 'num' ? TAKES.cricket[PICKS.cricket](drum) : OPS[say](equals ? 1 : 0), Math.max(0, delay), by); }
/** The pulse under the student's own beats: a quiet stick. */
export function pulse(delay: number): void { if (!here()) { countCue(delay, true); return; } hook('cue:count'); all([{ clip: 'stick', rate: 1.2, gain: 0.2 }], Math.max(0, delay)); }
/** One of the other side's numbers. */
export function foeStrike(k: number): void { if (!here()) { foeCue(k); return; } hook('cue:foe'); all(TAKES.foe[PICKS.foe](k)); }
/** And its blow, when it lands. */
export function foeLands(): void { calm(); if (!here()) { letGoCue(); return; } hook('cue:lands'); all([{ clip: 'kick', gain: 1.1 }, { clip: 'tom-low', rate: 0.8, gain: 1.1 }, { clip: 'snare-muted', rate: 0.8, gain: 0.7 }]); }
/** A block: it stops dead. On the beat it rings. */
export function parry(on: boolean): void { calm(); if (!here()) { letGoCue(); return; } hook('cue:parry'); all([{ clip: 'tom-rim', gain: 1 }, { clip: 'rimshot', rate: 1.2, gain: on ? 0.7 : 0.45 }, ...(on ? [{ clip: 'ride-bell', gain: 0.5, at: 0.02 }] : [])], 0, on ? 1 : 0.75, on ? 0 : 220); if (on) bass(); }
/** The right answer: everything the roll was building to. */
export function land(on: boolean): void { calm(); if (!here()) { letGoCue(); return; } hook('cue:letgo'); all([...TAKES.answer[PICKS.answer](on), ...(on ? TAKES.bright[PICKS.bright]() : [])], 0, on ? 1 : 0.7, on ? 0 : 160); if (on) bass(1.2); }
/** A wrong button: soft, and low. */
export function thud(): void { calm(); hook('cue:thud'); all(TAKES.wrong[PICKS.wrong]()); }
/** A missed fact goes by once more: its numbers and signs, and then its answer, with a smaller hit than a right one's. */
export function echo(say: Say, last: boolean, drum: number, equals = false): void { hook('cue:count'); if (last) all([{ clip: 'kick', gain: 0.9 }, { clip: 'rimshot', gain: 0.5 }, { clip: 'crash', gain: 0.16 }]); else tap(0, drum, say, 0.85, equals); }

/* ---------------------------------------------------------------- the charge */

let roll: { end(fade: number): void } | null = null;
/** The roll stops: an answer came, or the drums have left. */
export function calm(fade = 0.02): void { roll?.end(fade); roll = null; }
/**
 * The pause before an answer, `ms` long: it builds, is loudest on the beat, and then settles to a pulse until `calm`. `who`: the student's own, the other side's
 * wind-up (low toms), or a big one (a power fact or a riposte: a cymbal comes up with it).
 */
export function build(ms: number, who: 'mine' | 'foe' | 'big' = 'mine'): void {
  calm(); if (!here()) { chargeCue(ms / 1000); return; }
  hook('cue:charge');
  const a = ready(); if (!a) return;
  const t0 = a.currentTime + 0.01, end = t0 + ms / 1000, mine = turn, out = a.createGain(), air = a.createBiquadFilter(), on: AudioBufferSourceNode[] = [], take = who === 'foe' ? 'toms' : PICKS.charge;
  air.type = 'lowpass'; air.frequency.setValueAtTime(1100, t0); air.frequency.exponentialRampToValueAtTime(9000, end);
  out.connect(air).connect(desk(a)); out.gain.setValueAtTime(1, t0); out.gain.setValueAtTime(1, end + 0.1); out.gain.linearRampToValueAtTime(0.0001, end + 0.65); // settled, when nobody has answered
  let over = false;
  const add = (c: string, when: number, rate: number, shape: (g: AudioParam) => void, skip = 0) => void clip(a, name(c)).then((buf) => {
    if (!buf || over || mine !== turn) return;
    const s = a.createBufferSource(), g = a.createGain(), at = Math.max(a.currentTime, when);
    s.buffer = buf; s.playbackRate.value = rate; shape(g.gain); s.connect(g).connect(out); on.push(s); s.start(at, skip + (at - when) * rate); s.stop(end + 0.7);
  });
  if (take === 'toms') { // steady low toms, louder and louder
    const gap = 0.105, n = Math.floor((end - t0) / gap);
    for (let k = 0; k <= n; k++) { const when = end - (n - k) * gap, x = k / Math.max(1, n); add(k % 2 ? 'tom-muted' : 'tom-low', when, who === 'foe' ? 0.74 : 0.95, (g) => g.setValueAtTime(0.1 + 0.75 * x * x, when)); }
  } else {
    const mid = t0 + (end - t0) * 0.55;
    add('roll-soft', t0, 1, (g) => { g.setValueAtTime(0.06, t0); g.linearRampToValueAtTime(0.6, mid); g.linearRampToValueAtTime(0.18, end); });
    add('roll-loud', t0, 1, (g) => { g.setValueAtTime(0.0001, t0); g.setValueAtTime(0.0001, t0 + (mid - t0) * 0.6); g.linearRampToValueAtTime(0.98, end); });
  }
  if (who === 'big' || take === 'swell') { const long = 2, from = Math.max(0, long - (end - t0)); add('swell', end - (long - from), 1, (g) => g.setValueAtTime(0.5, t0), from); }
  // Nobody's in a hurry: a soft, low beat while they think.
  let wait = 0; const settled = window.setTimeout(() => { wait = window.setInterval(() => { if (mine === turn && !over) play(a, { clip: 'tom-low', rate: 0.8, gain: 0.2 }); }, 1300); }, ms);
  roll = { end: (fade) => { over = true; clearTimeout(settled); clearInterval(wait); const t = a.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t); out.gain.linearRampToValueAtTime(0.0001, t + fade); for (const s of on) { try { s.stop(t + fade + 0.01); } catch { /* over already */ } } } };
}
