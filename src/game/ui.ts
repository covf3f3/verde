/** Verde · what every screen shares: the stage, the save keeper, read-aloud buttons and screen swaps. */
import { h, mountStage, svg } from './dom';
import { emblemPic, stopSpeaking } from './art';
import { getReady, say } from './speech';
import { forget } from './voices';
import { Saves, type Account } from './save';
import { newScreen } from './drumtime';
import { BRAMBLE, HIVE } from './emblems';
import type { PeopleId } from './data';
import { mathText } from './fracs';
import { num, partNamed, partText, signOf, sumWords, type Sum } from './sums';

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
  s.parts.forEach((p, i) => { if (i) bits.push(signOf(p)); bits.push(h('span', { class: p.n ? 'px' : 'px one' }, text(p))); });
  const alone = s.parts.length === 1 && !s.parts[0].n; // one plain amount is its own total
  return h('span', { class: 'sumline', role: 'img', 'aria-label': sumWords(s) }, ...(alone ? [h('b', null, text(s.parts[0]))] : [...bits, bits.length ? ' = ' : '', h('b', null, num(s.total, s.places))]), after ? ` ${after}` : '');
}
/** A line of words with its math set out the same way. */
export const mathLine = (tag: 'p' | 'li' | 'small' | 'span', text: string, cls = ''): HTMLElement => h(tag, cls ? { class: cls } : null, ...mathText(text));

export function speaker(text: () => string, label = 'Read this aloud'): HTMLButtonElement {
  const calm = () => b.classList.remove('warming');
  const b: HTMLButtonElement = h('button', { class: 'speak', type: 'button', title: label, 'aria-label': label, on: {
    click: (e) => { e.stopPropagation(); b.classList.add('warming'); say(text(), { onStart: calm, onEnd: calm }); setTimeout(calm, 9000); },
    pointerenter: () => getReady(text()),
  } }, '🔊');
  setTimeout(() => { if (b.isConnected && b.closest(AHEAD) && b.getClientRects().length) getReady(text()); }, 300);
  return b;
}
/** Where a student is most likely to want a line read: it's made as soon as it's on screen, because a Chromebook needs about a second to make a second of speech (M3x, voices.ts). */
const AHEAD = '.card .main, .card .example, .cardside, .evscene, .tipbox, .passage, .rvcard, .nbmeet';

export function screen(cls: string, ...kids: (Node | null)[]): HTMLElement {
  stopSpeaking();
  newScreen(); // whose time this is, until the screen says (M5h)
  forget(); // lines made ahead for the last screen
  const el = h('div', { class: `screen ${cls}` }, ...kids);
  // A trophy's pop-up stays through a change of screen (M3u), but doesn't follow the student out of the realm.
  const leaving = /\b(title|create)\b/.test(cls);
  for (const c of Array.from(stage.children)) if (leaving || !c.classList.contains('stays')) c.remove();
  stage.prepend(el);
  document.body.classList.remove('bigscene'); // the pop-up book had the whole window (popup.ts)
  document.body.classList.toggle('titlebg', /\b(title|create)\b/.test(cls)); // deep green around the title painting [Sean 12/19]
  const hook = testHook();
  if (hook) hook.keepReach = () => keepReach(el);
  requestAnimationFrame(() => keepReach(el));
  setTimeout(() => keepReach(el), 700); // once the fonts and pictures have settled
  return el;
}

/**
 * No screen can lock a student in [Sean 12/23]: if a button ends up below the stage, where nothing can reach it, the
 * whole screen scrolls. A screen should be built so this never happens; the game test fails when it does.
 */
export function keepReach(el: HTMLElement): void {
  if (!el.isConnected) return;
  const floor = stage.getBoundingClientRect().bottom + 2;
  const lost = Array.from(el.querySelectorAll<HTMLElement>('button')).some((b) => {
    if (!b.offsetParent || b.getBoundingClientRect().bottom <= floor || b.closest('.maparea, .townscene, .beattrack')) return false; // (the drums slide up into place, so for a moment their buttons are below it)
    for (let p = b.parentElement; p && p !== el; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return false; // its own box scrolls
    return true;
  });
  el.classList.toggle('toolong', lost);
}

export const emblem = (id: PeopleId) => { const src = emblemPic(id); return src ? h('img', { class: 'emblem', src, alt: '', draggable: 'false' }) : svg(id === 'hive' ? HIVE : BRAMBLE); };

/** The end-to-end test sets window.__VERDE_TEST before the game loads; the game reports to it. Students never see it. */
export function testHook(): Record<string, unknown> | null {
  return ((window as unknown as { __VERDE_TEST?: Record<string, unknown> }).__VERDE_TEST) || null;
}
