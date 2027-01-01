/**
 * Verde · a story's equation, big and bright (M4e) [Sean 12/30, 2:12 PM: "Be sure to include the highlighted equation effect with these minigames
 * as in the other sections like battles"].
 *
 * The same look as a hit in battle (fightview.ts, `.fmath`): the two numbers fly in from the sides, and the sign slams down between them in its
 * own color. Under each number is what it is in the story ("the total", "how many groups"), so the equation still says which is which. It ends in a
 * question mark when a plan is built, and when the problem's solved it comes back with the answer in its place. Everything runs on clock time, and
 * less motion shows it standing still.
 */
import { h } from './dom';
import { rich } from './fracs';
import { opHit } from './kit';
import { lessMotion } from './mapview';
import { OP_COLOR } from './models';
import { KINDS, type KindId, type Op } from './plans';

const DEEP: Record<Op, string> = { '+': '#b0431f', '−': '#5a45b8', '×': '#9c6c00', '÷': '#11796c' };
export interface EqOpts { answer?: string; cls?: string; bare?: boolean } // bare: just the two numbers and the sign, where nothing gets worked out (Hank's stall)
export function bigEquation(kind: KindId, vals: [string, string], o: EqOpts = {}): HTMLElement {
  const K = KINDS[kind], long = [...vals, o.answer ?? ''].join('').length;
  const tile = (k: 0 | 1) => h('span', { class: `fmt k${k + 1}` }, h('b', null, ...rich(vals[k])), h('small', null, K.spots[k]));
  return h('div', { class: `fmath eqpop ${lessMotion() ? 'still' : ''} ${o.answer ? 'solved' : ''} ${long > 11 ? 'long' : ''} ${o.cls ?? ''}`.replace(/ {2,}/g, ' '), style: `--a:${OP_COLOR[K.op]};--b:${DEEP[K.op]}`, role: 'img', 'data-op': K.op, 'data-full': `${vals[0]} ${K.op} ${vals[1]}${o.answer ? ` = ${o.answer}` : ''}`, 'aria-label': `${vals[0]} ${K.op} ${vals[1]}${o.bare ? '' : ` = ${o.answer ?? '?'}`}` },
    h('div', { class: 'fmrow', 'aria-hidden': 'true' }, tile(0), h('span', { class: 'eqsign' }, h('i', { class: 'fmrays' }), h('b', null, K.op)), tile(1),
      o.bare ? null : h('i', { class: 'fmop eqis' }, '='), o.bare ? null : h('span', { class: 'fmres eqres' }, o.answer ? h('i', { class: 'fmrays' }) : null, h('b', null, ...rich(o.answer ?? '?')))));
}

/** Over a screen for a moment, and gone: it never blocks a tap, and any tap puts it away. */
export function flashEquation(host: Element, el: HTMLElement, ms: number): void {
  host.querySelector('.eqpop.passing')?.remove();
  el.classList.add('passing');
  host.append(el); if (el.dataset.op) opHit(el.dataset.op as Op, 0.75, lessMotion() ? 0 : 0.3); // its sign slams down, and sounds like itself (kit.ts)
  const away = () => { el.remove(); document.removeEventListener('pointerdown', away, true); };
  setTimeout(() => document.addEventListener('pointerdown', away, true), 250); // not the tap that started it
  setTimeout(() => el.classList.add('going'), ms);
  setTimeout(away, ms + 300);
}
