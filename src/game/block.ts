/**
 * Verde · the block (M5b) [Sean 12/31, 3:07 PM: "when enemy units attack you, it will do a similar rhythm thing for them with the factors of a problem, but
 * then the delay with the charge will give the player a chance to choose the correct product/quotient with the right timing to get extra defense or a
 * stronger riposte or both. Otherwise the enemy finishes it and it flashes the fact when it hits. This one could be allowed to fail on time since it's
 * optional, the cost is just getting hit as normal and the student sees another repetition of a fact"]. No screen code: beatview.ts plays it.
 *
 * - **The other side plays the numbers itself,** in one of the drummer's rhythms, and then winds up. The three answers come up in that pause.
 * - Right on the beat is a perfect block: the hit does less, and the hit back does more (fight.ts's `GUARDS`). Right at any other time is a plain block.
 * - **A wrong one, or none, is the hit it was always going to be,** and the whole fact flashes as it lands. Nothing is lost by trying, or by not trying.
 * - **The first one waits** for the student, like every note in an attack, so nobody learns it against a clock. At a pace the teacher set they all wait,
 *   with a button to take the hit.
 * - **It only asks for facts whose answer the student has already had hidden,** the longest rested first, and it starts once there are `ENOUGH` of them.
 *   One comes in each round of a battle, for the first enemy to attack.
 * - **A block goes straight into a riposte (M5d) [Sean 12/31, 6:32 PM: "Defense could trigger a separate riposte sequence so defense flows into offense… Just
 *   make sure there's adequate pauses, like charges on the defense, a charge for the riposte (which is also the product of a different equation) that's really
 *   hiding processing time for the player within the game mechanic"].** A right answer, on the beat or off it, and the student's fighter winds up: another
 *   fact comes up whole but for its answer, the three answers come up with it, and the one they hit is the hit back. Its charge is `RIPOSTE` long and then
 *   waits, burning, for as long as they think, because it's their own attack and nobody runs out of time in one. Wrong, and it's a plain hit back.
 * - **It's never evidence (`noteBlock`).** It's the one place in Verde with a clock, so it moves nothing about a fact: not toward "comes back right away", not
 *   toward tricky, and not the drummer's level. It keeps a count of its own. What counts as evidence is Sean's to say.
 */
import { factCard, rule, steady, steadyBoth, type FactCard, type FactLog } from './facts';
import { lineBeats, type Beats } from './beat';
import { rng } from '../math/rng';

/** How many facts (0s and 1s aside) need their answer hidden before the other side starts. */
export const ENOUGH = 4;
/** Facts the student has met with the answer hidden, and not in the last two plays. */
const ready = (log: FactLog): string[] => Object.keys(log.by).filter((k) => !rule(k) && log.by[k][0] === 1);
export const canBlock = (log: FactLog): boolean => ready(log).length >= ENOUGH;
/** The fact the other side plays, or null when there aren't enough yet: most of the time one that's coming along, and otherwise the one that's rested longest. */
export function blockCard(log: FactLog, seed: number): FactCard | null {
  if (!canBlock(log)) return null;
  const g = rng(seed ^ 0xb10c), rested = ready(log).filter((k) => !log.last.slice(-2).includes(k)), oldest = (ks: string[]) => [...ks].sort((x, y) => log.last.lastIndexOf(x) - log.last.lastIndexOf(y) || log.by[x][6] - log.by[y][6]).slice(0, 3);
  const coming = rested.filter((k) => !steady(log.by[k])), known = rested.filter((k) => steady(log.by[k])), from = coming.length && (!known.length || g.chance(0.6)) ? coming : known, key = g.pick(oldest(from));
  return factCard(log, seed, { key, op: log.by[key][7] === 1 && g.chance(steadyBoth(log.by[key]) ? 0.5 : 0.3) ? '÷' : '×' });
}
/** The fact a riposte is: another one, most of the time one the student has, so the hit back comes quickly. */
export function backCard(log: FactLog, seed: number, not: string[]): FactCard | null {
  const g = rng(seed ^ 0x8ac7), all = ready(log).filter((k) => !not.includes(k)), known = all.filter((k) => steady(log.by[k])), from = known.length > 1 && g.chance(0.6) ? known : all;
  if (!from.length) return null;
  const old = [...from].sort((x, y) => log.last.lastIndexOf(x) - log.last.lastIndexOf(y) || log.by[x][6] - log.by[y][6]).slice(0, 5), key = g.pick(old), card = factCard(log, seed ^ 0x51, { key, op: log.by[key][7] === 1 && g.chance(0.4) ? '÷' : '×' });
  return { ...card, mode: 'recall' };
}
/** Its beats, by itself, as in a battle: no drummer to listen to first, because the other side's numbers are the call, and a power fact's long pause before the answer. `back`: and the riposte after it. */
export const blockBeats = (log: Pick<FactLog, 'level'>, card: FactCard, seed: number, own = false, back: FactCard | null = null): Beats => lineBeats(log, [{ card, theirs: true }, ...(back ? [{ card: back, back: true as const }] : [])], seed, { own });

/** How a block came out: right on the beat, right off it, wrong, or let go. */
export type Block = 'on' | 'off' | 'flub' | 'pass';
/** Count it, and let the fact rest. Nothing else about the fact changes. */
export function noteBlock(log: FactLog, card: FactCard, out: Block): FactLog {
  const n = [...(log.guard ?? [0, 0, 0, 0])] as NonNullable<FactLog['guard']>;
  n[{ on: 0, off: 1, flub: 2, pass: 3 }[out]]++;
  return { ...log, guard: n, last: [...log.last, card.key].slice(-8) };
}
/** Count a riposte, and let its fact rest. */
export function noteBack(log: FactLog, card: FactCard, out: Block): FactLog {
  if (out === 'pass') return log;
  const n = [...(log.back ?? [0, 0, 0])] as NonNullable<FactLog['back']>;
  n[{ on: 0, off: 1, flub: 2 }[out]]++;
  return { ...log, back: n, last: [...log.last, card.key].slice(-8) };
}
/** The first few come with a line that says what to do. */
export const newToBlocks = (log: FactLog): boolean => !log.guard || log.guard[0] + log.guard[1] + log.guard[2] + log.guard[3] === 0;
