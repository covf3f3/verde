/**
 * Verde · the facts for one line of the track, from its letters (challengers.ts's levels, songs.ts's `linesFor`): `m` the student's own, `M` its weakest one as
 * a power fact, `s` a combo string, and `f` one the other side plays and the student finishes. One of theirs that has no fact to ask for yet is one more for
 * the student, and a riposte comes after each of them in the arena (`ripostes`, M5d: it isn't one of the line's letters, so it goes with its `f`). No fact comes twice on a line if there's another to ask. Out of arenaview.ts since M5c, when songs began to need it too.
 */
import { factCard, stringOf, weakest, type FactCard, type FactLog } from './facts';
import { backCard, blockCard } from './block';
import type { OnLine } from './beat';

export function lineUp(facts: FactLog, letters: string, s: number, own: boolean, ripostes = false): { line: OnLine[]; mixed: boolean } {
  let now = facts, mixed = false; const line: OnLine[] = [], add = (x: OnLine) => { line.push(x); now = { ...now, last: [...now.last, x.card.key].slice(-8) }; };
  for (const [i, c] of [...letters].entries()) {
    const x = (s ^ Math.imul(i + 1, 0x2545f491)) >>> 0, here = (card: FactCard | null) => !!card && line.some((y) => y.card.key === card.key), other = (make: (k: number) => FactCard | null) => { let card = make(0); for (let k = 1; k < 9 && here(card); k++) card = make(k); return card; };
    const block = c === 'f' ? other((k) => blockCard(now, (x + k * 104729) >>> 0)) : null, three = c === 's' && !own ? stringOf(now, x) : [];
    if (block) { add({ card: block, theirs: true }); const back = ripostes ? backCard(now, x, line.map((y) => y.card.key)) ?? backCard(now, x, [block.key]) : null; if (back) add({ card: back, back: true }); }
    else if (three.length) { mixed = true; three.forEach((card, k) => add({ card, power: k === 2 })); }
    else for (const [k, power] of (c === 's' ? [false, false, true] : [c === 'M']).entries()) add({ card: other((t) => factCard(now, (x + k * 7919 + t * 104729) >>> 0, power && !t ? weakest(now) : undefined))!, power });
  }
  return { line, mixed };
}
