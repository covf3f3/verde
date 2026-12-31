/**
 * Verde · reading along (M5a) [Sean 12/31, 10:08 AM: "We also need better indication on the read aloud. You can't stop it easily when it gets going - a
 * click anywhere should silence it. There should also be a visual indication of what it's reading, like highlighting the words"].
 *
 * - **Stopping:** while a line is being read, a click or tap anywhere, or Escape, silences it, and still does whatever it was for. The 🔊 that started it
 *   turns into a stop button, and pressing that one only stops. speech.ts tells this file when a line begins and ends.
 * - **The words:** what's read isn't always what's on the screen, word for word (a card adds "The drums:", and 3/4 is read "three fourths"). So each
 *   sentence is looked for on the screen, and if most of its words are there in order, they light up as they're said: the word in gold, its sentence in
 *   pale gold. A sentence that isn't on the screen lights up nothing.
 * - The light is the browser's own highlight (CSS.highlights), so nothing on the screen is moved, rebuilt or resized. A browser without it still has the
 *   stop button.
 *
 * The first half is rules only, with no screen in it (tests/readalong.test.ts).
 */
import { speakable } from '../math/words';

/* ------------------------------------------------------------------ the words */

/** A word, a number or a sign of a line, as it's written, and which sentence it's in. */
export interface Token { text: string; from: number; to: number; line: number }
const TOKEN = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)*|\d[\d,]*\.\d+|\d{1,3}(?:,\d{3})+|\d+|[×÷=+−<>→]|[.!?:]+(?=\s|$|[”"’)])/g;
export function tokens(text: string): Token[] {
  const out: Token[] = []; let line = 0, ended = false;
  for (const m of text.matchAll(TOKEN)) {
    if (/^[.!?:]/.test(m[0])) { ended = true; continue; }
    if (ended && out.length) line++;
    ended = false;
    out.push({ text: m[0].toLowerCase().replace(/’/g, "'"), from: m.index!, to: m.index! + m[0].length, line });
  }
  return out;
}
/** The words of a line that's already in words (speakable), one for each that a voice says, and where each one starts. */
export const spokenWords = (said: string): { text: string; at: number }[] => Array.from(said.matchAll(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g), (m) => ({ text: m[0].toLowerCase().replace(/’/g, "'"), at: m.index! }));

const isWord = (t: string) => /^[a-zà-öø-ÿ]/.test(t);
/**
 * Which written token each spoken word belongs to. Words are said as they're written, so they line up one by one; what's said for the numbers and signs
 * between two of them ("three and five tenths times two") is shared out by how many words each one takes.
 */
export function lineUp(written: Token[], said: { text: string }[]): number[] {
  const out: number[] = []; let i = 0, k = 0;
  const weight = (t: string) => Math.max(1, isWord(t) ? 1 : spokenWords(speakable(` ${t} `)).length);
  while (k < said.length) {
    if (i >= written.length) { out.push(written.length - 1); k++; continue; }
    if (isWord(written[i].text) && written[i].text === said[k].text) { out.push(i++); k++; continue; }
    // the next word that's in both
    let a = i, b = said.length;
    for (; a <= written.length; a++) { if (a === written.length) { b = said.length; break; } if (!isWord(written[a].text)) continue; const n = said.findIndex((w, j) => j >= k && w.text === written[a].text && j - k <= 14 * (a - i + 1)); if (n >= 0) { b = n; break; } }
    const some = written.slice(i, a).filter((t) => !isWord(t.text)).length ? written.slice(i, a) : written.slice(i, Math.max(i + 1, a)), all = some.reduce((n, t) => n + weight(t.text), 0) || 1, many = b - k;
    let sum = 0, at = 0;
    for (let n = 0; n < many; n++) { while (at < some.length - 1 && (n + 0.5) * all / many > sum + weight(some[at].text)) sum += weight(some[at++].text); out.push(Math.min(written.length - 1, i + at)); }
    k = b; i = a;
  }
  return out;
}

/** Where a line's tokens are among the ones on the screen (-1: nowhere). `near`: which of those are close to the button that was pressed. */
export function findLine(written: Token[], shown: string[], near: (k: number) => boolean = () => true): number[] {
  const out = written.map(() => -1), lines = new Map<number, number[]>(); let after = 0;
  written.forEach((t, i) => lines.set(t.line, [...(lines.get(t.line) ?? []), i]));
  const spots = new Map<string, number[]>(); shown.forEach((t, k) => { const l = spots.get(t); if (l) l.push(k); else spots.set(t, [k]); });
  for (const idx of lines.values()) {
    const want = idx.map((i) => written[i].text), starts = new Set([0, 1, 2].flatMap((n) => (want[n] === undefined ? [] : (spots.get(want[n]) ?? []).map((k) => k - n)))); let best: { score: number; at: number[] } | null = null;
    for (const s of starts) {
      const at: number[] = []; let k = Math.max(0, s), got = 0;
      for (const w of want) { let hit = -1; for (let q = k; q < Math.min(shown.length, k + 4); q++) if (shown[q] === w) { hit = q; break; } at.push(hit); if (hit >= 0) { got++; k = hit + 1; } }
      const first = at.find((x) => x >= 0) ?? -1; if (first < 0) continue;
      const share = got / want.length, score = share + (near(first) ? 0.12 : 0) + (first >= after && first < after + 40 ? 0.06 : 0);
      if (share >= (want.length < 3 ? 1 : 0.6) && (want.length > 1 || near(first)) && (!best || score > best.score)) best = { score, at };
    }
    if (best) { best.at.forEach((k, n) => { out[idx[n]] = k; }); after = Math.max(...best.at) + 1; }
  }
  return out;
}

/* ------------------------------------------------------------------ the screen */

interface Marks { set(name: string, h: unknown): void; delete(name: string): void }
const marks = (): Marks | null => ((globalThis as unknown as { CSS?: { highlights?: Marks } }).CSS?.highlights) ?? null;
const Lit = () => (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;

/** Every word on the screen, in order. */
function onScreen(root: HTMLElement): { text: string; node: Text; from: number; to: number }[] {
  const out: { text: string; node: Text; from: number; to: number }[] = [], seen = new Map<Element, boolean>();
  const shows = (el: Element): boolean => { const was = seen.get(el); if (was !== undefined) return was; const v = (el as unknown as { checkVisibility?(o: object): boolean }).checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true; seen.set(el, v); return v; };
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeType === 1 && /^(svg|canvas|script|style|select)$/i.test((n as Element).tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = walk.nextNode(); n && out.length < 2500; n = walk.nextNode()) {
    if (n.nodeType !== 3 || !(n as Text).data.trim() || !n.parentElement || !shows(n.parentElement)) continue;
    for (const t of tokens((n as Text).data)) out.push({ text: t.text, node: n as Text, from: t.from, to: t.to });
  }
  return out;
}

interface Reading { end(): void; word(k: number): void }
let now: { stop(): void; button: HTMLElement | null } | null = null, pressed: { b: HTMLElement; t: number } | null = null, hushed: { b: HTMLElement | null; t: number } = { b: null, t: -9999 };
const clock = () => performance.now();

/** A line starts. `text` as it's written, `said` as a voice says it, and `stop` silences it. Gives back what to call for each word, and at the end. */
export function follow(text: string, said: string, stop: () => void): Reading {
  if (typeof document === 'undefined') return { end: () => undefined, word: () => undefined };
  const button = pressed && clock() - pressed.t < 60 && pressed.b.isConnected ? pressed.b : null, mine = { stop, button }, face = button && button.childNodes.length === 1 && button.firstChild!.nodeType === 3 ? button.textContent : null, label = button?.getAttribute('aria-label') ?? null;
  now = mine;
  if (button) { button.classList.add('reading'); button.setAttribute('aria-label', 'Stop reading'); if (face) button.textContent = '■'; }
  let words: { range: Range; line: Range | null }[] | null = null, lit = -1;
  /** Worked out at the first word, once the voice has started, so the start is never kept waiting. */
  const find = () => {
    const root = document.getElementById('stage') ?? document.body, shown = onScreen(root), box = button?.closest('.card, .tipbox, .bubble, .news, .newsnote, .trophypop, .bcard, .screen') ?? null, written = tokens(text), up = lineUp(written, spokenWords(said));
    const at = findLine(written, shown.map((s) => s.text), (k) => !box || box.contains(shown[k].node)), lines = new Map<number, Range>();
    const range = (a: number, b: number) => { const r = document.createRange(); r.setStart(shown[a].node, shown[a].from); r.setEnd(shown[b].node, shown[b].to); return r; };
    written.forEach((t, i) => { if (at[i] < 0 || lines.has(t.line)) return; const all = written.flatMap((x, n) => (x.line === t.line && at[n] >= 0 ? [at[n]] : [])); lines.set(t.line, range(Math.min(...all), Math.max(...all))); });
    return up.map((i) => { let k = i; while (k >= 0 && at[k] < 0 && written[k - 1]?.line === written[i].line) k--; return written[i] && at[k] >= 0 ? { range: range(at[k], at[k]), line: lines.get(written[i].line) ?? null } : { range: document.createRange(), line: lines.get(written[i]?.line) ?? null }; });
  };
  return {
    word(k) {
      const m = marks(), H = Lit();
      if (now !== mine || !m || !H || k <= lit) return;
      lit = k;
      try { words ??= find(); const w = words[Math.min(k, words.length - 1)]; if (!w) return; if (w.line) m.set('verde-line', new H(w.line)); else m.delete('verde-line'); if (w.range.collapsed) m.delete('verde-word'); else m.set('verde-word', new H(w.range)); } catch { /* the screen changed under it */ }
    },
    end() {
      if (button?.classList.contains('reading')) { button.classList.remove('reading'); if (label) button.setAttribute('aria-label', label); if (face) button.textContent = face; }
      if (now === mine) { now = null; marks()?.delete('verde-line'); marks()?.delete('verde-word'); }
    },
  };
}
/** Is a line being read, or about to be? */
export const reading = (): boolean => !!now;
/** Silence it, if there's anything to silence. */
export const hush = (): void => { now?.stop(); };

if (typeof document !== 'undefined') {
  const speakerAt = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('button.speak') ?? null;
  document.addEventListener('pointerdown', (e) => { if (!now) return; const b = speakerAt(e); hushed = { b: b && b === now.button ? b : null, t: clock() }; hush(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && now) hush(); }, true);
  document.addEventListener('click', (e) => {
    const b = speakerAt(e);
    if (b && ((now && now.button === b) || (hushed.b === b && clock() - hushed.t < 700))) { hush(); hushed = { b: null, t: -9999 }; e.stopImmediatePropagation(); e.preventDefault(); return; } // the stop button: it only stops
    if (now) hush(); // a click from the keyboard, or from a script
    pressed = b ? { b, t: clock() } : null;
  }, true);
}
