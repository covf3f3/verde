/**
 * Verde · the in-game calculator, on for a save only when the teacher code turns it on (design doc
 * §9; Sean: resource students have calculators). It works like a desk calculator (each operation
 * as you go), but with exact numbers: 0.1 + 0.2 shows 0.3. A result that never ends shows about
 * six places, marked ≈. A number too big for exact safe integers clears and says so.
 */
import { h } from './dom';
import { Q, roundTo } from '../math/rational';
import { say } from './speech';

type Op = '+' | '−' | '×' | '÷';

/** What the calculator holds between key presses. */
export interface CalcState { acc: Q | null; op: Op | null; entry: string; fresh: boolean; shown: string }
export const CALC_START: CalcState = { acc: null, op: null, entry: '', fresh: false, shown: '0' };

const fmt = (q: Q): string => (q.places() !== null ? q.toDecimal() : `≈ ${roundTo(q, 6).toDecimal()}`);
const apply = (a: Q, o: Op, b: Q): Q | null => (o === '+' ? a.add(b) : o === '−' ? a.sub(b) : o === '×' ? a.mul(b) : b.n === 0 ? null : a.div(b));

/** One key press, worked with exact numbers (no floating point). Pure, so tests reach it. */
export function pressKey(st: CalcState, k: string): CalcState {
  try { return step({ ...st }, k); } catch { return { ...CALC_START, shown: 'Too big for this calculator' }; }
}

function step(s: CalcState, k: string): CalcState {
  if (/^[0-9]$/.test(k) || k === '.') {
    if (s.fresh) { s.entry = ''; s.fresh = false; }
    if (k === '.' && s.entry.includes('.')) return s;
    if (s.entry.replace('.', '').length >= 9) return s;
    s.entry = s.entry === '0' && k !== '.' ? k : s.entry + k;
    s.shown = s.entry;
    return s;
  }
  if (k === 'C') return { ...CALC_START };
  if (k === '⌫') { if (s.fresh) return s; s.entry = s.entry.slice(0, -1); s.shown = s.entry || '0'; return s; }
  const b = s.entry ? Q.parse(s.entry.replace(/^\./, '0.')) : null;
  if (s.acc && s.op && b) {
    const r = apply(s.acc, s.op, b);
    if (!r) return { ...CALC_START, shown: 'Can’t divide by 0' };
    s.acc = r;
  } else if (b) s.acc = b;
  s.entry = '';
  if (k === '=') {
    if (s.acc) s.shown = fmt(s.acc);
    s.op = null; s.fresh = true;
    return s;
  }
  s.op = k as Op;
  s.fresh = false;
  if (s.acc) s.shown = `${fmt(s.acc)} ${k}`;
  return s;
}

export function calculator(onClose: () => void): HTMLElement {
  let st = CALC_START;
  const screenEl = h('output', { class: 'calcscreen', 'aria-live': 'polite' }, '0');
  const press = (k: string) => { st = pressKey(st, k); screenEl.textContent = st.shown; };
  const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+', 'C', '⌫'];
  const names: Record<string, string> = { '÷': 'divided by', '×': 'times', '−': 'minus', '+': 'plus', '=': 'equals', '.': 'point', C: 'Clear', '⌫': 'Erase' };
  const el = h('div', { class: 'calc', role: 'dialog', 'aria-label': 'Calculator' },
    h('div', { class: 'calchead' }, h('b', null, '🧮 Calculator'),
      h('button', { class: 'speak', type: 'button', 'aria-label': 'Read the calculator aloud', on: { click: () => say(st.shown) } }, '🔊'),
      h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close the calculator', on: { click: onClose } }, '✕')),
    screenEl,
    h('div', { class: 'calckeys' }, ...keys.map((k) => h('button', {
      type: 'button', class: `ckey ${/[0-9.]/.test(k) ? '' : 'op'} ${k === 'C' || k === '⌫' ? 'wide2' : ''}`, 'aria-label': names[k] ?? k,
      on: { click: () => press(k) },
    }, k))));
  return el;
}
