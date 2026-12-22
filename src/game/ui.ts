/** Verde · what every screen shares: the stage, the save keeper, read-aloud buttons and screen swaps. */
import { h, mountStage, svg } from './dom';
import { stopSpeaking } from './art';
import { say } from './speech';
import { Saves, type Account } from './save';
import { BRAMBLE, HIVE } from './emblems';
import type { PeopleId } from './data';
import { mathText } from './fracs';
import { num, partNamed, partText, sumWords, type Sum } from './sums';

declare const VERDE_VERSION: string;

function parentAccount(): Account | null {
  try { return ((window.parent as unknown as { VERDE_ACCOUNT?: Account }).VERDE_ACCOUNT) || null; } catch { return null; }
}

export const stage = mountStage();
export const saves = new Saves(parentAccount(), 'm1-' + (typeof VERDE_VERSION === 'string' ? VERDE_VERSION : 'dev'));

/** A 🔊 button that reads `text()` in the reader's voice. */
/**
 * How a good changes in a day, without negative numbers [Sean 12/18 food; 12/19 every good, and
 * mana]: ▲ more coming in, ▼ more going out, ● even. `amount` is already written (exact). The word
 * and " a day" sit in their own spans, so a crowded top bar can drop them (keepInside in city.ts).
 */
export type TrendWay = 'up' | 'down' | 'even';
export function trendTag(word: string, way: TrendWay, amount: string, title: string): HTMLElement {
  const mark = way === 'up' ? '▲' : way === 'down' ? '▼' : '●';
  return h('small', { class: `trend ${way}`, title },
    word ? h('span', { class: 'tw' }, `${word} `) : null,
    way === 'even' ? `${mark} even` : `${mark} ${amount}`,
    way === 'even' ? null : h('span', { class: 'pd' }, ' a day'));
}

/**
 * A sum set out quietly on one line [Sean 12/21]: each part in its own chip, then the total and what
 * it's a total of. Its label says it in words.
 */
export function sumLine(s: Sum, after = s.unit, named = false): HTMLElement {
  const bits: (Node | string)[] = [], text = named ? partNamed : partText; // named: with words beside the pictures, where there's room
  s.parts.forEach((p, i) => { if (i) bits.push(' + '); bits.push(h('span', { class: p.n ? 'px' : 'px one' }, text(p))); });
  const alone = s.parts.length === 1 && !s.parts[0].n; // one plain amount is its own total
  return h('span', { class: 'sumline', role: 'img', 'aria-label': sumWords(s) }, ...(alone ? [h('b', null, text(s.parts[0]))] : [...bits, bits.length ? ' = ' : '', h('b', null, num(s.total, s.places))]), after ? ` ${after}` : '');
}
/** A line of words with its math set out the same way. */
export const mathLine = (tag: 'p' | 'li' | 'small' | 'span', text: string, cls = ''): HTMLElement => h(tag, cls ? { class: cls } : null, ...mathText(text));

export function speaker(text: () => string, label = 'Read this aloud'): HTMLButtonElement {
  return h('button', { class: 'speak', type: 'button', title: label, 'aria-label': label, on: { click: (e) => { e.stopPropagation(); say(text()); } } }, '🔊');
}

export function screen(cls: string, ...kids: (Node | null)[]): HTMLElement {
  stopSpeaking();
  const el = h('div', { class: `screen ${cls}` }, ...kids);
  stage.replaceChildren(el);
  document.body.classList.toggle('titlebg', /\b(title|create)\b/.test(cls)); // deep green around the title painting [Sean 12/19]
  return el;
}

export const emblem = (id: PeopleId) => svg(id === 'hive' ? HIVE : BRAMBLE);

/** The end-to-end test sets window.__VERDE_TEST before the game loads; the game reports to it. Students never see it. */
export function testHook(): Record<string, unknown> | null {
  return ((window as unknown as { __VERDE_TEST?: Record<string, unknown> }).__VERDE_TEST) || null;
}
