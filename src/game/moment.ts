/**
 * Verde · the moment (M3q) [Sean 12/27: an equation shows itself "when the student acts", big, then goes, "like in battles"].
 * A student builds, trains, trades or pays, and what that did to one of the stores stands on the screen for two seconds:
 * 🪙 60.35 − 3 = 57.35. One equation, never a list; the others are a tap away in the top bar (the last change stays there).
 *
 * It never blocks: taps go straight through it, and any tap puts it away.
 */
import { h } from './dom';
import { opHit, opIn } from './kit';
import { lessMotion } from './mapview';
import { storesMoved, type Realm, type StoreMove } from './realm';
import { num } from './sums';
import { stage } from './ui';

let due: { m: StoreMove; words: string } | null = null;
/** What each store's last change was, for the panel behind its number. */
const last: Record<string, { text: string; now: string }> = {};
export const lastChange = (name: string, now: string): string => (last[name]?.now === now ? last[name].text : '');

/** The student did something: remember what it did to the stores, and show the first of them (gold, when there's gold) on the next screen. */
export function act(was: Realm, now: Realm, words: string): void {
  const all = storesMoved(was, now);
  for (const x of all) last[x.name] = { text: `The last change: ${x.left} = ${num(x.now)}. ${words}`, now: num(x.now) };
  due = all.length ? { m: all[0], words } : null;
}
/** Show it now, unless a problem or a story is up: then it's let go, so nothing lies over the math. */
export function playMoment(): void {
  if (!due) return;
  const { m, words } = due, at = stage.querySelector('.screen');
  due = null;
  if (!at || at.querySelector('.cardwrap2, .evopen, .gfoundbox, .rvcard, .cutbox')) return;
  stage.querySelector('.moment')?.remove();
  const el = h('div', { class: `moment ${lessMotion() ? 'still' : ''}`, role: 'status' },
    h('div', { class: 'momentsum' }, h('span', { class: 'momenticon', 'aria-hidden': 'true' }, m.icon), h('span', null, m.left), h('span', null, '='), h('b', null, num(m.now)), h('small', null, m.name)),
    h('p', null, words));
  at.append(el); const op = opIn(m.left); if (op) opHit(op, 0.5, 0.12); // spending scrapes, and coming in rings (kit.ts)
  const away = () => { el.remove(); document.removeEventListener('pointerdown', tap, true); }, tap = () => away();
  setTimeout(() => document.addEventListener('pointerdown', tap, true), 120); // not the tap that started it
  setTimeout(() => el.classList.add('going'), 2100);
  setTimeout(away, 2450);
}
