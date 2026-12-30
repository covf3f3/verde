/**
 * Verde · "Where does this number come from?" (M3q) [Sean 12/27: "clicking on a section will provide more detailed
 * information"]. A number with dots under it; a tap opens a small box with the working, beside it, never over it. One box at a
 * time: a tap anywhere else, ✕ or Escape puts it away.
 *
 * Every such number carries its whole line in `data-full`, so the tests can read (and work out again) what a tap would show.
 */
import { h } from './dom';
import { mathText, rich } from './fracs';
import { answers, change, changeSaid, endOf, fold, hasWork } from './quiet';
import { mathLine, speaker, stage } from './ui';

let looked: () => void = () => undefined;
/** city.ts counts each time a student opens a number's working, here or from the top bar (Realm.looks). */
export const onLook = (f: () => void): void => { looked = f; };
export const noteOpened = (): void => looked();

let box: HTMLElement | null = null, from: HTMLElement | null = null;
export function closeWhy(focus = false): void {
  box?.remove();
  from?.setAttribute('aria-expanded', 'false');
  if (focus && from?.isConnected) from.focus();
  box = from = null;
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => { const t = e.target as Element; if (box && !box.contains(t) && !from?.contains(t)) closeWhy(); }, true);
  document.addEventListener('keydown', (e) => { if (box && e.key === 'Escape') { e.stopPropagation(); closeWhy(true); } }, true);
}

/** A line's working, a row for each sum: the sentences and steps that have an equation in them. */
export function rowsOf(full: string): string[] {
  const cut = full.indexOf(' · ') < 0 ? -1 : full.lastIndexOf(': ', full.indexOf(' · ')), chain = cut < 0 ? full : full.slice(cut + 2);
  const all = chain.split(/ · |; |(?<=[.!?]) (?=\S)/).map((x) => x.trim().replace(/[;,]$/, '')).filter(Boolean), sums = all.filter((x) => x.includes('='));
  return sums.length ? sums : all;
}

function openWhy(at: HTMLElement, rows: string[], head: string): void {
  if (from === at) { closeWhy(); return; }
  closeWhy();
  from = at;
  looked();
  at.setAttribute('aria-expanded', 'true');
  box = h('div', { class: 'whybox', role: 'dialog', 'aria-label': head },
    h('div', { class: 'whyhead' }, h('b', null, `🧮 ${head}`), speaker(() => `${head}: ${rows.join('. ')}`, 'Read this aloud'), h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close', on: { click: () => closeWhy(true) } }, '✕')),
    h('div', { class: `whyrows ${rows.length > 5 ? 'many' : ''}`, ...(rows.length > 5 ? { tabindex: '0' } : {}) }, ...rows.map((x) => mathLine('p', x))));
  stage.append(box);
  // Under the number if there's room, else over it, and always on the stage.
  const st = stage.getBoundingClientRect(), k = st.width / stage.offsetWidth || 1, a = at.getBoundingClientRect(), W = stage.offsetWidth, H = stage.offsetHeight, w = box.offsetWidth, hh = box.offsetHeight;
  const left = (a.left - st.left) / k, top = (a.top - st.top) / k, low = (a.bottom - st.top) / k;
  box.style.left = `${Math.max(10, Math.min(W - w - 10, left + a.width / k / 2 - w / 2))}px`;
  box.style.top = `${low + 9 + hh < H - 8 ? low + 9 : top - 9 - hh > 8 ? top - 9 - hh : Math.max(8, Math.min(H - hh - 8, low + 9))}px`;
}

/** A number (or a few words) with dots under it. `full`: the whole line it stands for. */
export function why(label: string, full: string, head = 'Where it comes from', cls = ''): HTMLButtonElement {
  const el: HTMLButtonElement = h('button', { class: `why ${cls}`.trim(), type: 'button', 'data-full': full, 'aria-expanded': 'false', title: 'See where this comes from', 'aria-label': `${label}. See where it comes from`, on: { click: (e) => { e.stopPropagation(); openWhy(el, rowsOf(full), head); } } }, ...rich(label)) as HTMLButtonElement;
  return el;
}

/** Words that only repeat the answer a sentence before gave ("… soaked 1 wood. 1 wood."): their sum is behind the tap, so they go. */
const ECHO = /(?<=[.!?] )(?:\d[\d,.]*(?:\/\d+)? [\p{L}]+(?:, whole ones only: [^.;]*)?(?:; )?)+\. ?/gu;

/** A store's picture stays on the same line as its number. */
function together(bits: (Node | string)[]): (Node | string)[] {
  const out: (Node | string)[] = [];
  bits.forEach((b, i) => {
    const m = typeof b === 'string' && bits[i + 1] instanceof HTMLButtonElement ? /^([^]*?)(\p{Extended_Pictographic}\uFE0F? )$/u.exec(b) : null, prev = bits[i - 1];
    if (m) { if (m[1]) out.push(m[1]); return; }
    const pic = b instanceof HTMLButtonElement && typeof prev === 'string' ? /\p{Extended_Pictographic}\uFE0F? $/u.exec(prev)?.[0] : undefined;
    out.push(pic ? h('span', { class: 'nb' }, pic, b) : b);
  });
  return out;
}

/** The nodes of a quiet line: its words, with each answer a tap away. */
export function quietText(full: string, head?: string): (Node | string)[] {
  const pieces = fold(full);
  if (!pieces.some((p) => p.a)) return mathText(full);
  const short = answers(full), tidy = short.replace(ECHO, '').trim();
  if (tidy === short.trim()) return together(pieces.flatMap((p) => (p.a ? [why(p.t, full, head)] : mathText(p.t))));
  // Something was dropped: find the answers that are left, in order.
  const out: (Node | string)[] = [], left = pieces.filter((p) => p.a).map((p) => p.t);
  let rest = tidy, any = false;
  for (const a of left) { const i = new RegExp(`(?<![\\d.,/])${a.replace(/[.]/g, '\\.')}(?![\\d/]|[.,]\\d)`).exec(rest)?.index ?? -1; if (i < 0) continue; if (i) out.push(...mathText(rest.slice(0, i))); out.push(why(a, full, head)); rest = rest.slice(i + a.length); any = true; }
  out.push(...mathText(rest));
  if (!any) out.push(' ', why('🧮', full, head));
  return together(out);
}
/** A line of words with only its answers showing (mathLine, quiet). */
export function whyLine(tag: 'p' | 'li' | 'small' | 'span', full: string, cls = '', head?: string): HTMLElement {
  return hasWork(full) ? h(tag, { class: `${cls} whyline`.trim(), 'data-full': full }, ...quietText(full, head)) : mathLine(tag, full, cls);
}
/** A chain of sums, one feeding the next: only where it ends up shows. */
export function whyEnd(tag: 'p' | 'li' | 'small' | 'span', full: string, cls = '', head?: string): HTMLElement {
  if (!full.includes(' · ')) return whyLine(tag, full, cls, head);
  const short = endOf(full), last = [...fold(full.slice(full.lastIndexOf(' · ') + 3))].reverse().find((p) => p.a)?.t ?? '', at = last ? short.lastIndexOf(last) : -1;
  return at < 0 ? mathLine(tag, full, cls) : h(tag, { class: `${cls} whyline`.trim(), 'data-full': full }, ...mathText(short.slice(0, at)), why(last, full, head), ...mathText(short.slice(at + last.length)));
}
/** The words of a line as it shows, for reading it aloud. */
export const saidShort = (full: string): string => answers(full).replace(ECHO, '');
/** A line written short by hand, with what can be tapped in «marks»: "⏳ «3 days»". A tap shows `full`. */
export const whyMarked = (tag: 'p' | 'li' | 'small' | 'span', short: string, full: string, cls = '', head?: string): HTMLElement =>
  h(tag, { class: `${cls} whyline`.trim(), 'data-full': full }, ...short.split(/([«][^»]*[»])/).filter(Boolean).flatMap((s) => (s[0] === '«' ? [why(s.slice(1, -1), full, head)] : mathText(s))));
/** What a result says it did to the stores ("🪙 60.35 − 3 = 57.35 gold · 🪵 …") waits for the moment after it (moment.ts), so the line itself stays short. The tap still has all of it. */
const STORED = /[ :]*(?:🪙|🍞|🪵|🪨|🔮) [\d,.]+ [+−] [\d,.]+ = [\d,.]+ (?:gold|food|wood|stone|mana)(?: · )?/gu;
/** A building's work added up day by day: its opening day is what matters on the card. */
const DAYS = /Its work, day by day: .*?(?<!\d)\d[\d.]*\. (?=The )/u;
export function payText(full: string): (Node | string)[] {
  const rest = full.replace(DAYS, '').replace(STORED, '').replace(/ ?\.(?= ?\.)/g, '').replace(/(?<=[.!?])\s*\.+$/, '').replace(/\s{2,}/g, ' ').trim();
  return rest === full.trim() ? quietText(full) : hasWork(rest) ? quietText(rest).map((x) => { if (x instanceof HTMLButtonElement && x.classList.contains('why')) return why(x.textContent ?? '', full); return x; }) : [...mathText(rest), ' ', why('🧮', full)];
}
export const paySaid = (full: string): string => saidShort(full.replace(DAYS, '').replace(STORED, '').replace(/(?<=[.!?])\s*\.+$/, '').trim());

/** A line in a list of what happened: what came in or went out, never the running total (quiet.ts `change`). */
export function changeLine(full: string): HTMLElement {
  const short = change(full);
  if (short === full.trim()) return whyLine('li', full);
  const bits = short.split(/([«][^»]*[»])/).filter(Boolean).flatMap((s): (Node | string)[] => (s[0] === '«' ? [why(s.slice(1, -1), full)] : quietText(s).map((x) => (x instanceof HTMLButtonElement && x.classList.contains('why') ? why(x.textContent ?? '', full) : x))));
  return h('li', { class: 'whyline', 'data-full': full }, ...bits, short.includes('«') || hasWork(short) ? null : ' ', short.includes('«') || hasWork(short) ? null : why('🧮', full));
}
/** One of the goods, from its line in the news ("🍞 Food: 402 + 12 made − 11 eaten = 403."): what's there now, and how it moved. */
export function goodsBit(full: string): HTMLElement | null {
  const m = /^(\p{Extended_Pictographic}\uFE0F?) (Food|Gold|Wood|Stone|Mana): ([\d,.]+) .*= ([\d,.]+)(?: \w+)?\.$/u.exec(full);
  if (!m) return null;
  const c = (s: string) => { const [w, f = ''] = s.replace(/,/g, '').replace(/\.$/, '').split('.'); return BigInt(w + f.padEnd(6, '0').slice(0, 6)); };
  const a = c(m[3]), b = c(m[4]), d = b > a ? b - a : a - b, s = d.toString().padStart(7, '0'), by = `${s.slice(0, -6)}.${s.slice(-6)}`.replace(/\.?0+$/, '');
  return h('span', { class: `goodsbit ${b > a ? 'up' : b < a ? 'down' : 'even'}`, 'data-full': full, title: m[2] }, `${m[1]} `, why(m[4], full, m[2]), h('small', null, b === a ? ' ● even' : ` ${b > a ? '▲' : '▼'} ${by}`));
}
/** The morning's news: the goods in one row, then everything else, with only the answers showing. */
export function newsList(lines: string[], cls = 'news'): HTMLElement {
  const bits = lines.map((l) => ({ l, bit: goodsBit(l) })), goods = bits.filter((x) => x.bit);
  return h('ul', { class: cls }, goods.length ? h('li', { class: 'goodsrow' }, ...goods.map((x) => x.bit!)) : null, ...bits.filter((x) => !x.bit).map((x) => changeLine(x.l)));
}
/** The same news, said the same way. */
export const newsWords = (lines: string[]): string => lines.map((l) => changeSaid(l).replace(ECHO, '')).join(' ');
