/**
 * Verde · how a painted unit moves in a battle (M3y) [Sean 12/28: "make the unit actions/movements look smoother like actual
 * animation"]. Each unit has seven still paintings; this is the movement between them: a hop for each hex walked, a lift for
 * a flight, a wind-up before a strike, a knock back from one. No screen code: every function gives keyframes, and
 * fightview.ts plays them on clock time (the Web Animations API), so a slow Chromebook drops pictures and never slows down.
 *
 * Where a unit is (`translate`, `left`, `top`) and what shape it's in (`transform`) are kept apart, because a unit that
 * turns round is mirrored (`scale`), and a mirrored step to the right would go left.
 */
import type { UnitId } from './army';

export type Gait = 'step' | 'stomp' | 'crawl' | 'bound' | 'fly';
/** How each unit gets about. Anything not named walks with a plain step, or flies. */
const GAITS: Partial<Record<UnitId, Gait>> = {
  golem: 'stomp', iron: 'stomp', treant: 'stomp', 'spirit-bear': 'stomp', beetle: 'stomp', badger: 'stomp',
  newt: 'crawl', hydra: 'crawl', wyrm: 'crawl', wolf: 'bound', marauder: 'bound', bandit: 'bound', squirrel: 'bound', incantor: 'bound',
};
export const gaitOf = (unit: UnitId, flies: boolean): Gait => (flies ? 'fly' : GAITS[unit] ?? 'step');

/** How high it hops, how far it leans, how much it squashes as it lands, and how long one hex takes (ms). */
const WALK: Record<Exclude<Gait, 'fly'>, { up: number; lean: number; squash: number; ms: number }> = {
  step: { up: 6, lean: 3, squash: 0.05, ms: 210 },
  stomp: { up: 4, lean: 2.5, squash: 0.07, ms: 270 },
  crawl: { up: 2, lean: 2, squash: 0.03, ms: 230 },
  bound: { up: 10, lean: 6, squash: 0.06, ms: 170 },
};
/** How long a trip of so many hexes takes. A long walk hurries a little, so nobody waits for it. */
export function tripMs(gait: Gait, hexes: number): number {
  if (gait === 'fly') return Math.round(380 + 60 * Math.min(8, hexes));
  return Math.round(WALK[gait].ms * hexes * (hexes > 3 ? 0.85 : 1) + 60);
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** The body on a walk of `hexes` hexes: up and over for each one, leaning into it, and a squash as it lands. */
export function hops(gait: Exclude<Gait, 'fly'>, hexes: number): Keyframe[] {
  const w = WALK[gait], out: Keyframe[] = [];
  for (let k = 0; k < hexes; k++) {
    const lean = gait === 'bound' ? w.lean : w.lean * (k % 2 ? -1 : 1); // a runner pitches forward and lands; a walker rocks from foot to foot
    out.push(
      { offset: r2(k / hexes), translate: '0 0', transform: `scale(${k ? r2(1 + w.squash) : 1},${k ? r2(1 - w.squash) : 1}) rotate(${gait === 'bound' && k ? r2(lean * 0.6) : 0}deg)`, easing: 'ease-out' },
      { offset: r2((k + 0.45) / hexes), translate: `0 ${-w.up}px`, transform: `scale(${r2(1 - w.squash / 2)},${r2(1 + w.squash / 2)}) rotate(${gait === 'bound' ? r2(-lean) : r2(lean)}deg)`, easing: 'ease-in' },
    );
  }
  return [...out, { offset: 1, translate: '0 0', transform: 'none' }];
}
/** The body on a flight: up, leaning into it, and down again, with a small flutter. */
export function flight(hexes: number): Keyframe[] {
  const up = Math.min(30, 12 + 3 * hexes);
  return [
    { offset: 0, translate: '0 0', transform: 'none', easing: 'ease-out' },
    { offset: 0.2, translate: `0 ${r2(-up * 0.75)}px`, transform: 'rotate(8deg)', easing: 'linear' },
    { offset: 0.4, translate: `0 ${-up}px`, transform: 'rotate(6deg)', easing: 'linear' },
    { offset: 0.6, translate: `0 ${r2(-up * 0.94)}px`, transform: 'rotate(8deg)', easing: 'linear' },
    { offset: 0.8, translate: `0 ${r2(-up * 0.7)}px`, transform: 'rotate(3deg)', easing: 'ease-in' },
    { offset: 1, translate: '0 0', transform: 'none' },
  ];
}
/** A happy hop on the spot (M5). */
export const hopFor = (): Keyframe[] => [{ translate: '0 0', transform: 'scale(1.06,.93)', easing: 'ease-out' }, { offset: 0.45, translate: '0 -13px', transform: 'scale(.97,1.05)', easing: 'ease-in' }, { offset: 0.8, translate: '0 0', transform: 'scale(1.05,.94)' }, { translate: '0 0', transform: 'none' }];
/** Coming to rest: a small squash and back. */
export const settle = (): Keyframe[] => [{ transform: 'scale(1.07,.91)' }, { offset: 0.5, transform: 'scale(.98,1.03)' }, { transform: 'none' }];

/** A step from one place to another as a length of 1, on screen. */
export function toward(dx: number, dy: number): [number, number] { const d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; }

/** A strike up close takes this long, draws back until `wind`, and lands at `lands` (shares of it). */
export const STRIKE = { ms: 560, wind: 0.3, lands: 0.48 };
/** The body on a strike: it draws back, throws itself at the target, holds there, and goes back to its feet. `dir`: toward the target. */
export function strike(dir: [number, number]): Keyframe[] {
  const at = (n: number) => `${r2(dir[0] * n)}px ${r2(dir[1] * n)}px`;
  return [
    { offset: 0, translate: '0 0', transform: 'none', easing: 'ease-out' },
    { offset: STRIKE.wind, translate: at(-9), transform: 'scale(1.05,.95) rotate(-6deg)', easing: 'cubic-bezier(.7,0,.9,.6)' },
    { offset: STRIKE.lands, translate: at(24), transform: 'scale(.97,1.03) rotate(6deg)', easing: 'linear' },
    { offset: 0.68, translate: at(21), transform: 'rotate(4deg)', easing: 'ease-in-out' },
    { offset: 1, translate: '0 0', transform: 'none' },
  ];
}
/**
 * The three attacks the rhythm plays (M5) [Sean 12/30: "two additional attack distinct animations for each unit sprite… three different buttons… for the
 * three different attacks"]: a quick one straight in, a high one that leaps and comes down, and a wide one that swings round. Each is over in RIFF.ms, so the
 * next beat always finds it back on its feet, and lands at RIFF.lands of it. A shooter does the same on the spot (`near` false).
 */
export const RIFF = { ms: 420, lands: 0.4 };
export function riff(move: 0 | 1 | 2, dir: [number, number], near = true): Keyframe[] {
  const k = near ? 1 : 0.35, at = (n: number, up = 0) => `${r2(dir[0] * n * k)}px ${r2(dir[1] * n * k - up)}px`, turn = dir[0] < 0 ? -1 : 1, off = { offset: RIFF.lands };
  if (move === 0) return [{ translate: '0 0', transform: 'none', easing: 'cubic-bezier(.6,0,.9,.5)' }, { ...off, translate: at(22), transform: `scale(1.08,.95) rotate(${4 * turn}deg)`, easing: 'ease-out' }, { offset: 0.62, translate: at(15), transform: 'none', easing: 'ease-in-out' }, { translate: '0 0', transform: 'none' }];
  if (move === 1) return [{ translate: '0 0', transform: 'scale(1.08,.9)', easing: 'cubic-bezier(.2,.8,.5,1)' }, { offset: 0.24, translate: at(10, 34), transform: `scale(.95,1.07) rotate(${-10 * turn}deg)`, easing: 'cubic-bezier(.7,0,1,.6)' }, { ...off, translate: at(20), transform: `scale(1.12,.86) rotate(${9 * turn}deg)`, easing: 'ease-out' }, { offset: 0.66, translate: at(14), transform: 'scale(.98,1.03)', easing: 'ease-in-out' }, { translate: '0 0', transform: 'none' }];
  const side: [number, number] = [-dir[1] * 16 * k, dir[0] * 16 * k];
  return [{ translate: '0 0', transform: `rotate(${-8 * turn}deg)`, easing: 'ease-in' }, { offset: 0.2, translate: `${r2(dir[0] * 4 * k - side[0])}px ${r2(dir[1] * 4 * k - side[1])}px`, transform: `rotate(${-16 * turn}deg)`, easing: 'cubic-bezier(.5,0,.6,1)' }, { ...off, translate: `${r2(dir[0] * 20 * k)}px ${r2(dir[1] * 20 * k)}px`, transform: `rotate(${10 * turn}deg) scale(1.06,.97)`, easing: 'linear' }, { offset: 0.6, translate: `${r2(dir[0] * 10 * k + side[0])}px ${r2(dir[1] * 10 * k + side[1])}px`, transform: `rotate(${18 * turn}deg)`, easing: 'ease-in-out' }, { translate: '0 0', transform: 'none' }];
}
/** One blow for everyone it lands on (M5d): through the first of them and on into the one behind, or all the way round. It lands when a riff does. */
export function ram(dir: [number, number], round = false): Keyframe[] {
  const at = (n: number) => `${r2(dir[0] * n)}px ${r2(dir[1] * n)}px`, turn = dir[0] < 0 ? -1 : 1;
  if (round) return [{ translate: '0 0', transform: 'scale(1.06,.92)', easing: 'ease-in' }, { offset: 0.2, translate: at(-6), transform: `rotate(${-20 * turn}deg) scale(1.04)`, easing: 'cubic-bezier(.5,0,.5,1)' }, { offset: RIFF.lands, translate: at(20), transform: `rotate(${24 * turn}deg) scale(1.2)`, easing: 'ease-out' }, { offset: 0.68, translate: at(12), transform: `rotate(${10 * turn}deg) scale(1.1)`, easing: 'ease-in-out' }, { translate: '0 0', transform: 'none' }];
  return [{ translate: '0 0', transform: 'scale(1.06,.92)', easing: 'ease-in' }, { offset: 0.2, translate: at(-14), transform: `scale(.94,1.05) rotate(${-7 * turn}deg)`, easing: 'cubic-bezier(.7,0,.9,.5)' }, { offset: RIFF.lands, translate: at(52), transform: `scale(1.14,.92) rotate(${5 * turn}deg)`, easing: 'ease-out' }, { offset: 0.66, translate: at(44), transform: 'scale(1.04,.98)', easing: 'ease-in-out' }, { translate: '0 0', transform: 'none' }];
}
/** The body as it lets a shot go: a lean back, and a kick. */
export function loose(dir: [number, number]): Keyframe[] {
  const at = (n: number) => `${r2(dir[0] * n)}px ${r2(dir[1] * n)}px`;
  return [{ translate: '0 0', transform: 'none', easing: 'ease-out' }, { offset: 0.45, translate: at(-4), transform: 'rotate(-4deg)', easing: 'ease-in' }, { offset: 0.55, translate: at(-9), transform: 'rotate(-7deg) scale(.97,1.02)', easing: 'ease-out' }, { translate: '0 0', transform: 'none' }];
}
/** The body as a hit lands on it: thrown back, away from the blow, and it shakes it off. A bigger share of its health throws it farther. */
export function knocked(dir: [number, number], share = 0.3): Keyframe[] {
  const far = 8 + 10 * Math.min(1, share), at = (n: number) => `${r2(dir[0] * n)}px ${r2(dir[1] * n)}px`, tip = dir[0] < 0 ? -1 : 1;
  return [
    { offset: 0, translate: '0 0', transform: 'none', easing: 'cubic-bezier(.1,.8,.3,1)' },
    { offset: 0.22, translate: at(far), transform: `scale(.93,1.05) rotate(${8 * tip}deg)`, easing: 'ease-in-out' },
    { offset: 0.5, translate: at(-3), transform: `rotate(${-4 * tip}deg)`, easing: 'ease-in-out' },
    { offset: 0.75, translate: at(2), transform: `rotate(${1.5 * tip}deg)`, easing: 'ease-in-out' },
    { offset: 1, translate: '0 0', transform: 'none' },
  ];
}
/** A thrown thing's height over its way there: highest in the middle, higher the farther it goes. An arrow or a spark flies nearly flat. */
export const lob = (px: number, flat: boolean): Keyframe[] => { const up = r2(Math.min(70, px * (flat ? 0.05 : 0.22))); return [{ translate: '0 0', easing: 'ease-out' }, { offset: 0.5, translate: `0 ${-up}px`, easing: 'ease-in' }, { translate: '0 0' }]; };

/**
 * Which way a walker faces on each leg of its way: 1 to the right, -1 to the left. The rows of hexes zigzag, so half a hex
 * sideways on a climb isn't a turn: it looks a leg ahead, and keeps facing the same way until it's really going the other.
 */
export function facings(xs: number[], first: 1 | -1, hex: number): (1 | -1)[] {
  const out: (1 | -1)[] = []; let was = first;
  for (let k = 0; k + 1 < xs.length; k++) { const go = xs[Math.min(xs.length - 1, k + 2)] - xs[k]; if (Math.abs(go) > hex * 0.75) was = go > 0 ? 1 : -1; out.push(was); }
  return out;
}
