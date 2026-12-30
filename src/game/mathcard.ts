/**
 * Verde · the math card: one math move, brought by an advisor.
 *
 * - City moves are careful computing, so number answers are typed (keyboard or the keypad), and
 *   only problems that are choices by nature (comparing, reading a number) show choice buttons.
 *   Fraction answers go in a stacked box: a whole number, then top over bottom (Sean, 12/18).
 * - Two tries. A miss shows what that answer means, never the right answer, and the first steps open
 *   on their own with the picture (M2m) [Sean 12/22: "push students to recognize and correct their
 *   errors"]. In the beta, 💡 was hardly ever pressed, and a typed second try was seldom right.
 * - After two misses the card walks through the whole problem, then offers a twin: the same kind of
 *   problem with new numbers, and what to watch for if the wrong answer fit a known idea. One try.
 *   Right wins back everything the misses cost; a miss or "Skip it" leaves what a miss always paid,
 *   about half (math never locks anyone out).
 * - 💡 "Help me start" shows every step but the last, with the picture minus the answer. A right
 *   answer after help pays in full and leaves the ladder where it is (help is never punished).
 * - ★ The first problem on a new rung starts with a different problem from that rung, worked out
 *   with a concrete picture (models.ts).
 * - 🧭 A fraction story's hint (KY.5.NF.6 and NF.7, M3k) starts with Ms. Bohman's flowchart: the student answers its
 *   questions about this story, one tap each, and then the working-out steps and the picture open.
 * - 📍 Comparing, rounding and estimating start on a number line (M2o, pins.ts): the student taps where the
 *   number lives, solves, and then sees its real spot. The tap never changes what the answer is worth.
 * - 🧩 Many stories start with a plan (M4d, planview.ts): the student picks the picture or the sentence that tells it and puts the
 *   numbers in their spots. The bare problem waits, because it would give the operation away.
 * - 🔀 Scaling puts three cards in lanes (KY.5.NF.5): less, the same or more. All three have to be right, and nothing is multiplied.
 * - 👁️ Some days an advisor has already worked it out (M3a, insight.ts): the student says whether the work is right,
 *   fixes it if it isn't, and picks what went wrong. The card ends with the right work beside the advisor's.
 * - An event with its own pictures shows one beside the problem and ends on the other (M2p, eventview.ts).
 * No timer, no filler praise: a right answer gets the problem's own "why" line.
 * Every fraction on the card is stacked (fracs.ts); read-aloud still gets the plain text.
 */
import { puzzle } from './puzzle';
import { h } from './dom';
import { courtPortrait, silverLeaf } from './art';
import { speaker, testHook } from './ui';
import { say } from './speech';
import { calculator } from './calc';
import { rich } from './fracs';
import { newsList, paySaid, payText, quietText } from './why';
import { LANE_COLOR, OP_COLOR, modelFor, type Model } from './models';
import { evaluate, type Problem, type Response } from '../math/problem';
import { Q as Num } from '../math/rational';
import { amountBars, askFor, needOf, notSame, startOn, workedOutOf } from '../math/simplest';
import { twinOf } from '../math/generators';
import { watchFor } from '../math/misconceptions';
import type { Outcome, WinBack } from '../math/ladder';
import type { Q } from '../math/rational';
import { ADVISOR_NAME, payout, type Advisor } from './mathmove';
import { READING_HELP, type ReadingItem } from './reading';
import type { Tried } from './realm';
import { guessSays, pinLines, type PinLine } from './pins';
import { pinBoard, pinCheer, pinFigure, pinStrip } from './pinview';
import { withUnit, type Words } from './tales';
import { fitStrip, planBoard, planStrip } from './planview';
import { brewBoard } from './brewview';
import type { Brew } from './brew';
import { bigEquation, flashEquation } from './bigeq';
import { KINDS, OPS, type Built, type KindId, type PlanAsk } from './plans';
import type { PeopleId } from './data';
import { pickedOther, type AskId } from './flow';
import { flowChart, flowStrip, flowWords, shapeIcon } from './flowview';
import { slipOf, type Claim } from '../math/claims';
import { goodCall, type Call, type Checked } from './insight';
import type { Ending } from './eventview';

/** What happened on the card's own problem, and how its win-back went if it had one. */
export interface Did { outcome: Outcome; won?: WinBack; check?: Checked }

export interface CardOpts {
  advisor: Advisor;
  line: string; // what the advisor says first
  heading: string; // e.g. "☀️ Day 4 · Rusty's report"
  news?: string[]; // the morning's news, above the problem
  story?: string; // a story line that sets up the numbers (taxes, foundations)
  problem: Problem;
  /** An event's own words for a problem: a story that asks the question itself, or one that sets it up (tales.ts). */
  words?: (q: Problem) => Words | null;
  twin?: (idea: string | undefined, seed: number) => Problem; // a win-back problem whose numbers fit those words
  example?: Problem | null; // ★ shown first on a new rung
  exampleSeen?: boolean; // the student has worked on this rung before, so it isn't a new kind of problem
  reward: Q; // full value of the move (gold), passed to rewardLine
  rewardLine: (paid: Q, outcome: Outcome) => string;
  later?: () => void; // "Not now"
  laterLabel?: string;
  /**
   * Called once, when the move is settled. Save the realm here. Returns an extra note to show (a plant grew).
   * `outcome` decides the prize: a win-back pays like a first try. `did` is what happened, for the records.
   * `picked` is the last answer given, or the right one after a win-back (a battle acts on it).
   */
  settle: (outcome: Outcome, paid: Q, misconception: string | undefined, picked: string | undefined, did: Did) => string | void;
  onFlow?: (ask: AskId, right: boolean) => void; // a tap on the flowchart, for the teacher view
  onForm?: (how: FormStep) => void; // a right answer, and whether it was in simplest form already or how it got there (M3v), for the teacher view
  onMiss?: (p: Problem, said: string, idea?: string) => void; // a wrong answer (to the card's problem or its twin), and the idea it fits
  next: () => void; // Continue, after the move is settled
  calculator?: boolean; // the teacher code turned the calculator on for this realm
  autoRead?: boolean; // the teacher code turned on reading each problem aloud when it opens
  tried?: Tried; // what already happened on this card today, if the student left it and came back
  onTry?: (t: Tried) => void; // a miss, help opened, or the card settled: remember it
  payIcon?: string; // before the reward line: 🪙 unless the move pays in something else (⚔️ for a battle)
  pins?: PinLine | null; // "Where does it live?" or "About where will it land?" before solving
  /** Which kind of story is it? (M4d, plans.ts) Before the numbers are worked out. `built`: called once, when the plan is done; returns what it earned. `golden`: the answer was right the first time too. */
  /** Which kind of story this is, when that's certain: the help shows its operation beside the shape it makes (M4e). */
  shape?: KindId | null;
  /** `brew`: the story cut into its parts, for Cornelius's potion room (M4e, brewview.ts). */
  plan?: { ask: PlanAsk; brew?: Brew | null; people: PeopleId; built: (b: Built) => string; golden: () => string } | null;
  onPins?: (ats: number[]) => string; // called once, when the real spots show: count the pins, pay for close ones, and say so
  /** The advisor's finished work on this problem (M3a). `call`: what the student said about it, if they left and came back. `after`: what the advisor says once it's settled. */
  check?: { claim: Claim; call?: Call; onCall: (c: Call) => void; after: (c: Checked) => string };
  side?: HTMLElement; // an event's picture, in place of the advisor (eventview.ts)
  laid?: (q: Problem) => string; // solved: the finished picture, its tiles laid one by one, and what the crew is doing (a foundation with fractional sides, M3c)
  ending?: (x: Ending) => HTMLElement | null; // solved: the event's second picture takes the whole screen, with the answer below it
}

/** The engine's feedback can point to "the model"; on this card the first steps and the picture open after a miss. */
function noModel(msg: string): string {
  return msg.replace(' Check yours against that, or open the model.', ' Check yours against that.').replace(' Open the model to check it step by step.', '');
}

/** A picture with its caption, both read aloud by the 🔊 beside the steps. */
function picture(m: Model | null, cls = ''): HTMLElement | null {
  if (!m) return null;
  const box = h('figure', { class: `model ${cls}` });
  box.innerHTML = m.svg;
  box.append(h('figcaption', null, ...rich(m.caption)));
  return box;
}

/**
 * A solved problem's picture, drawn a piece at a time beside what it shows (M3v) [Sean 12/28: "The demos for the math skills after answering are
 * looking great with the fraction skills, the scaling demo in particular. Would love for as many math problems as possible to have that nice
 * of a presentation"]. Whatever is white or already on the page stays put; every colored piece and every number comes in its turn, on clock
 * time, and the whole picture takes under two seconds however many pieces it has. With less motion it's simply there.
 */
function drawn(m: Model): HTMLElement | null {
  const fig = picture(m, 'demo');
  if (!fig) return null;
  const cap = fig.querySelector('figcaption')!, still = /^(#fff(fff)?|none|#efe6cf|#fffdf5|white)$/i;
  const moves = Array.from(fig.querySelectorAll<SVGElement>('svg rect, svg circle, svg path, svg text')).filter((e) => e.tagName === 'text' || (!still.test(e.getAttribute('fill') ?? 'none')) || (e.tagName === 'path' && e.hasAttribute('stroke')));
  const parts = bundled(moves);
  for (const [i, e] of parts.entries()) { e.classList.add('lay'); e.style.setProperty('--i', String(i)); }
  fig.style.setProperty('--pace', `${Math.min(70, Math.round(1500 / Math.max(1, parts.length)))}ms`);
  cap.className = 'plancap';
  // As big as its place allows, whatever size it was drawn at: a tiny grid grows, and a long story leaves less room (fitDemo).
  const pic = fig.querySelector<SVGElement>('svg')!, [, , w, hh] = (pic.getAttribute('viewBox') ?? '0 0 280 150').split(/\s+/).map(Number), k = Math.min(360 / w, 190 / hh, 1.7);
  pic.style.width = `${Math.round(w * k)}px`; pic.style.height = `${Math.round(hh * k)}px`;
  return h('div', { class: 'laidrow demorow' }, fig, cap);
}
/** A grid of hundredths has up to 990 pieces, and a Chromebook can't move that many at once: neighbors come in together, about 60 bundles. */
function bundled(moves: SVGElement[]): SVGElement[] {
  const size = Math.ceil(moves.length / 60);
  if (size < 2) return moves;
  const out: SVGElement[] = [];
  let g: SVGElement | null = null, last: SVGElement | null = null, n = 0;
  for (const e of moves) {
    if (!g || n >= size || e.previousElementSibling !== last) { // a new bundle, where this piece stood
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); e.before(g); out.push(g); n = 0;
    }
    g.append(e); last = g; n += 1;
  }
  return out;
}
/** Make the picture smaller, a step at a time, before a student would have to scroll to reach Continue. */
function fitDemo(main: HTMLElement): void {
  const pic = main.querySelector<SVGElement>('.model.demo svg');
  if (!pic) return;
  const w = parseFloat(pic.style.width), hh = parseFloat(pic.style.height);
  const btns = main.querySelector('.cardbtns'), low = () => main.scrollHeight - main.clientHeight > 2 || (!!btns && btns.getBoundingClientRect().bottom > main.getBoundingClientRect().bottom - 10); // Continue stays clear of the frame
  for (let k = 9; k >= 4 && low(); k--) { pic.style.width = `${Math.round((w * k) / 10)}px`; pic.style.height = `${Math.round((hh * k) / 10)}px`; }
}

const steps = (lines: string[], cls = 'worked') => h('ol', { class: cls }, ...lines.map((s) => h('li', null, ...rich(s))));

/** The advisor who brings the card, and what they say. */
const advisorSide = (who: Advisor, line: string) => h('div', { class: 'advisor' },
  courtPortrait(who, 196, ADVISOR_NAME[who]),
  h('b', { class: 'who' }, ADVISOR_NAME[who]),
  h('div', { class: 'bubble' }, h('span', null, line), speaker(() => `${ADVISOR_NAME[who]} says: ${line}`, `Read what ${ADVISOR_NAME[who]} says`)));

/* ---------------------------------------------------------------- answer boxes */

interface Entry { el: HTMLElement; value(): { text?: string; problem?: string }; focus(): void; type(k: string): void; clear(): void }

function numberEntry(onEnter: () => void): Entry {
  const input = h('input', { class: 'answer', type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your answer', maxlength: 14 });
  input.addEventListener('input', () => { const c = input.value.replace(/[^0-9.,]/g, ''); if (c !== input.value) input.value = c; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } });
  return {
    el: input,
    value: () => ({ text: input.value.trim() }),
    focus: () => input.focus(),
    clear: () => { input.select(); input.focus(); },
    type: (k) => { input.value = k === '⌫' ? input.value.slice(0, -1) : (input.value + k).slice(0, 14); input.focus(); },
  };
}

/** A whole-number box, then a stacked top-over-bottom box, like a fraction written in class. */
function fractionEntry(onEnter: () => void): Entry {
  const box = (label: string, cls: string) => h('input', { class: `fbox ${cls}`, type: 'text', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', 'aria-label': label, maxlength: 4 });
  const whole = box('Whole number (leave empty if there is none)', 'w'), num = box('Top number of the fraction', 'n'), den = box('Bottom number of the fraction', 'd');
  const order = [whole, num, den];
  let last: HTMLInputElement = whole;
  for (const [i, b] of order.entries()) {
    b.addEventListener('focus', () => { last = b; });
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); onEnter(); }
      else if ((e.key === '/' || e.key === ' ') && i < 2) { e.preventDefault(); order[i + 1].focus(); }
      else if (e.key === 'Backspace' && !b.value && i > 0) { e.preventDefault(); order[i - 1].focus(); }
    });
    b.addEventListener('input', () => { const c = b.value.replace(/[^0-9]/g, ''); if (c !== b.value) b.value = c; });
  }
  const el = h('div', { class: 'fentry', role: 'group', 'aria-label': 'Your answer: a whole number, then a fraction' },
    whole, h('div', { class: 'fstack' }, num, h('span', { class: 'fline', 'aria-hidden': 'true' }), den));
  return {
    el,
    value: () => {
      const w = whole.value.trim(), n = num.value.trim(), d = den.value.trim();
      if (!n && !d) return { text: w };
      if (!n || !d) return { problem: n ? 'Fill in the bottom number too.' : 'Fill in the top number too.' };
      return { text: `${w ? w + ' ' : ''}${n}/${d}` };
    },
    focus: () => last.focus(),
    clear: () => { for (const b of order) b.value = ''; whole.focus(); },
    type: (k) => {
      if (k === '⇥') { order[(order.indexOf(last) + 1) % 3].focus(); return; }
      if (k === '⌫') { if (!last.value && order.indexOf(last) > 0) { order[order.indexOf(last) - 1].focus(); return; } last.value = last.value.slice(0, -1); }
      else last.value = (last.value + k).slice(0, 4);
      last.focus();
    },
  };
}

/* ---------------------------------------------------------------- simplest form (M3v) */

/** Beside every fraction answer [Sean 12/28: "Fraction problems should prompt for an answer in simplest terms and mixed numbers"]. */
const FORM_LINE = 'Simplest form. More than 1? Use a mixed number.';
export type FormStep = 'already' | 'alone' | 'hinted' | 'shown';

/**
 * The amount is right, and it isn't written the simplest way yet: one more step, which costs nothing and never touches the ladder. `into` is
 * where the words go. Returns what takes the student's next answers; `done` gets the step worked out, when it had to be shown.
 */
function simplestStep(typedText: string, answer: Num, u: AnswerUi, into: HTMLElement, onForm: (how: FormStep) => void, done: (worked?: string) => void): (r: Response) => void {
  let from = typedText, misses = 0, hinted = false, lastLine = '';
  const show = (line: string, off = false): void => {
    lastLine = line;
    const hint = startOn(from), bars = amountBars(from), pic = bars ? h('figure', { class: 'model small' }) : null;
    if (pic) pic.innerHTML = bars!;
    const lines = [line, ...(hinted ? [...hint, 'The last step is yours.'] : [])];
    into.replaceChildren(h('div', { class: 'missrow formask' }, h('p', { class: off ? 'miss' : 'ok' }, off ? '✗ ' : '✓ ', ...rich(line)), speaker(() => lines.join(' '), 'Read this aloud')),
      hinted ? h('div', { class: 'helpbox formhelp' }, h('b', null, '💡 The last step is yours.'), h('div', { class: 'helprow' }, steps(hint, 'helpsteps'), pic))
        : h('button', { class: 'quiet formhint', type: 'button', on: { click: () => { hinted = true; show(lastLine, off); u.focus(); } } }, '💡 How do I start?'));
  };
  show(askFor(from));
  u.entry!.clear();
  return (r) => {
    const t = (r.text ?? '').trim(), q = Num.parse(t);
    if (!q) { into.querySelector('.formask p')!.replaceChildren('Put in the new way to write it, then press Check.'); u.focus(); return; }
    if (q.eq(answer) && !needOf(t)) { onForm(hinted ? 'hinted' : 'alone'); done(); return; }
    if (q.eq(answer) && Num.parse(t) && t.replace(/\s+/g, ' ') !== from) { from = t.replace(/\s+/g, ' '); show(askFor(from, true)); u.entry!.clear(); return; } // closer, and still right
    misses += 1;
    if (misses >= 2) { onForm('shown'); done(workedOutOf(from)); return; }
    hinted = true;
    show(q.eq(answer) ? `${from} is right, and it can be written a simpler way.` : notSame(from, t), !q.eq(answer));
    u.entry!.clear();
  };
}

/* ---------------------------------------------------------------- one problem's answer: boxes and keypad, or choices */

interface AnswerUi { entry: Entry | null; row: HTMLElement | null; right: HTMLElement; choiceBtns: HTMLButtonElement[]; focus(): void; warn(problem: string): void; mark?(off: number[]): void }

/** The controls for one problem. `warn` lives with the caller's feedback line. */
function answerUi(p: Problem, on: { unit?: string; names?: string[]; answer: (r: Response, i?: number) => void; warn: (problem: string) => void }): AnswerUi {
  if (p.sort) return sortUi(p, on);
  const typed = p.entry !== 'choice';
  const submit = () => {
    const v = entry!.value();
    if (v.problem) { on.warn(v.problem); entry!.focus(); return; }
    on.answer({ text: v.text });
  };
  const entry = typed ? (p.entry === 'fraction' ? fractionEntry(submit) : numberEntry(submit)) : null;
  const check = h('button', { class: 'go big', type: 'button', on: { click: submit } }, '✔ Check');
  const keys = p.entry === 'fraction' ? ['7', '8', '9', '4', '5', '6', '1', '2', '3', '⇥', '0', '⌫'] : ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '⌫'];
  const keyName: Record<string, string> = { '⌫': 'Erase', '.': 'Decimal point', '⇥': 'Next box' };
  const keypad = h('div', { class: `keypad ${p.entry}`, role: 'group', 'aria-label': 'Number keys' }, ...keys.map((k) => h('button', {
    type: 'button', class: 'key', 'aria-label': keyName[k] ?? k, on: { click: () => entry?.type(k) },
  }, k === '⇥' ? 'next ⇥' : k)));
  const choiceBtns = p.choices.map((c, i) => h('button', { type: 'button', class: 'choice', on: { click: () => on.answer({ choice: i }, i) } }, ...rich(c.label)));
  const choiceList = h('div', { class: 'choices', role: 'group', 'aria-label': 'Choices' }, ...choiceBtns);
  return {
    entry, choiceBtns, warn: on.warn,
    row: entry ? h('div', { class: 'answerrow' }, entry.el, on.unit ? h('span', { class: 'unit' }, on.unit) : null, check, p.entry === 'fraction' ? h('small', { class: 'formline' }, FORM_LINE) : null) : null,
    right: h('div', { class: 'cardside' }, typed ? keypad : choiceList),
    focus: () => (entry ? entry.focus() : choiceBtns.find((b) => !b.disabled)?.focus()),
  };
}

/**
 * Three cards and their lanes: a row for each card, a slot for each lane. A tap (or Tab and Enter) moves the card into that
 * lane, and another tap moves it again. Nothing is dragged, so a touchpad, a keyboard and read-aloud all work the same.
 */
function sortUi(p: Problem, on: { names?: string[]; answer: (r: Response) => void; warn: (problem: string) => void }): AnswerUi {
  const { lanes, cards } = p.sort!, at: (number | null)[] = cards.map(() => null), back = p.spec.op === 'scale-back', stories = p.spec.op === 'match'; // three stories (KY.5.NF.7) stay where they are, and what they ask goes beside them
  const color = (k: number) => (stories ? STORY_LANE[k] : back ? '#e7d9b4' : LANE_COLOR[k]);
  const face = (k: number) => [...(on.names ? [h('small', null, on.names[k])] : []), h('b', null, ...rich(cards[k].label))];
  const slots = cards.map((c, k) => lanes.map((l, j) => h('button', {
    type: 'button', class: 'slot', role: 'radio', 'data-slot': `${k}:${j}`, 'aria-checked': 'false', 'aria-label': `${on.names ? `${on.names[k]}, ` : ''}${c.say}: ${l.say}`, style: `--lane:${color(j)}`,
  })));
  const homes = cards.map((_, k) => h('div', { class: 'sortcard', ...(stories ? {} : { 'data-piece': String(k) }) }, ...face(k)));
  const rows = cards.map((_, k) => h('div', { class: 'sortrow', role: 'radiogroup', 'aria-label': on.names?.[k] ?? `Card ${k + 1}` }, homes[k], ...slots[k]));
  const check = h('button', { class: 'go big', type: 'button', on: { click: () => on.answer({ lanes: at }) } }, '✔ Check');
  function put(k: number, j: number): void {
    at[k] = j;
    rows[k].classList.remove('off');
    rows[k].classList.add('placed');
    slots[k].forEach((b, i) => { b.setAttribute('aria-checked', String(i === j)); b.replaceChildren(...(i === j ? [h('span', { class: 'sortcard in', ...(stories ? {} : { 'data-piece': String(k) }) }, ...(stories ? [h('b', null, ...rich(lanes[j].label))] : face(k)))] : [])); });
    if (at.every((x) => x !== null)) check.classList.add('ready');
  }
  const board = h('div', { class: `sortboard ${stories ? 'stories' : lanes.length > 3 ? 'four' : ''}` },
    h('div', { class: 'sorthead' }, h('span', null), ...lanes.map((l, j) => h('b', { style: `--lane:${color(j)}`, ...(stories ? { 'data-piece': String(j) } : {}) }, ...rich(l.label)))), ...rows);
  // Wooden pieces (M4d): drag a card along its row into a lane; with stories, drag what's asked down its column to a story. A tap on a spot does it, too.
  const at2 = (slot: string) => slot.split(':').map(Number) as [number, number];
  puzzle(board, { quick: true, fits: () => true, can: (piece, slot) => at2(slot)[stories ? 1 : 0] === Number(piece), tapped: (slot) => String(at2(slot)[stories ? 1 : 0]), put: (_, slot) => put(...at2(slot)) });
  return {
    entry: null, choiceBtns: [], warn: on.warn, row: board, right: h('div', { class: 'cardside sortside' }, check),
    focus: () => (at.every((x) => x !== null) ? check : slots[Math.max(0, at.indexOf(null))][0]).focus(),
    mark: (off) => off.forEach((k) => { rows[k].classList.add('off'); rows[k].setAttribute('aria-label', `${on.names?.[k] ?? `Card ${k + 1}`}: look again`); }),
  };
}
const STORY_LANE = [OP_COLOR['÷'], '#9fd0ff', OP_COLOR['×']]; // two ways to divide, and one to multiply
/** Where the cards went, for the records: "less, the same, more". */
const lanesSaid = (p: Problem, r: Response): string => (r.lanes ?? []).map((k) => p.sort!.lanes[k!].short).join(', ');
/** How many of a sort's cards are in place, before what one of the others shows. */
/** Three stories matched (KY.5.NF.7): each one with what it asks beside it, and the three pictures. */
function matchedRow(p: Problem): HTMLElement {
  const plan = picture(modelFor(p), 'small');
  plan?.querySelector('figcaption')?.remove();
  return h('div', { class: 'matchrow' }, h('ol', { class: 'storylist' }, ...p.sort!.cards.map((c) => h('li', null, ...rich(c.label), ' ', h('b', { class: 'storytile', style: `--op:${STORY_LANE[c.lane]}` }, ...rich(p.sort!.lanes[c.lane].label))))), plan);
}
const inPlace = (off: number, stories = false): string => (stories ? (off === 3 ? 'None of the stories match yet.' : `${3 - off} of the 3 stories ${off === 2 ? 'matches' : 'match'}.`) : off === 3 ? 'None of the cards are in the right place yet.' : `${3 - off} of the 3 cards ${off === 2 ? 'is' : 'are'} in the right place.`);
/** A sort's cards on one line, for a worked example: what's compared, before the steps. */
const cardStrip = (p: Problem): HTMLElement | null => (p.sort?.cards.length && p.spec.op === 'match' ? h('ol', { class: 'storylist' }, ...p.sort.cards.map((c) => h('li', null, ...rich(c.label)))) : p.sort ? h('div', { class: 'cardstrip' }, ...p.sort.cards.map((c) => h('span', { class: 'sortcard' }, h('b', null, ...rich(c.label)))), ...(p.spec.op === 'scale-back' ? [h('span', { class: 'by' }, ...rich(p.sort.lanes.map((l) => l.label).join('  ')))] : [])) : null);

/** What was right, with its unit: "5.9 yards. Ones lined up with ones: 1.7 + 4.2 = 5.9." */
const whyOf = (q: Problem, w: Words | null | undefined): string => (w?.unit && q.why.startsWith(`${q.answer.display}.`) ? withUnit(q.answer.display, w.unit) + q.why.slice(q.answer.display.length) : q.why);
/** The steps of a problem. A story's first step is choosing the operation. */
const stepsOf = (q: Problem, w: Words | null | undefined): string[] => (w?.setup ? [w.setup, ...q.worked] : q.worked);

/** "You answered 3.08." (a choice that ends with a full stop doesn't get a second one). */
const youSaid = (x: string) => `You answered ${x.replace(/\.$/, '')}.`;

const sayProblem = (p: Problem, story?: string, w?: Words | null) => {
  const base = [story, w?.story, w?.ask ?? (p.sort && w?.names ? `${p.sort.say} The cards are: ${p.sort.cards.map((c, k) => `${w.names![k]}, ${c.say}`).join('. ')}.` : p.say)].filter(Boolean).join(' ');
  if (p.entry === 'fraction') return `${base} Write it in simplest form.`;
  return p.entry !== 'choice' ? base : `${base} The choices are: ${p.choices.map((c) => c.say).join(', or ')}.`;
};

/* ---------------------------------------------------------------- the card */

export function mathCard(o: CardOpts): HTMLElement {
  const p = o.problem;
  const hook = testHook();
  if (hook) { hook.problem = p; hook.twin = null; hook.words = o.words?.(p) ?? null; hook.claim = o.check?.claim ?? null; }
  let misses = o.tried && !o.tried.done ? o.tried.misses : 0, helped = false, settled = false, misconception: string | undefined = misses ? o.tried!.idea : undefined, picked: string | undefined;
  let missed = misses ? o.tried!.said : undefined; // the answer that missed
  let simpler: ((r: Response) => void) | null = null, simplified = ''; // the amount is right and the student is writing it in simplest form (M3v); how, when it had to be shown
  // A card left before its line was pinned starts with the line; one already missed or helped doesn't go back to it.
  const line = o.pins && (o.tried?.pins || !(o.tried?.misses || o.tried?.helped)) ? o.pins : null;
  let pins: number[] | null = (line && o.tried?.pins) || null, pinsShown = !!o.tried?.shown;
  const plan = !line && o.plan && !o.tried?.done && (o.tried?.plan || !(o.tried?.misses || o.tried?.helped)) ? o.plan : null;
  let planMisses = (plan && o.tried?.plan?.m) || 0, planFirst = plan ? o.tried?.plan?.f : undefined, planShown = !!(plan && o.tried?.plan?.h), planned = !!(plan && o.tried?.plan?.done);
  const claim = o.check?.claim ?? null, name = ADVISOR_NAME[o.advisor];
  let call: Call | undefined = o.check?.call, named: boolean | undefined;
  const remember = (done = false) => o.onTry?.({
    misses, helped, ...(pins ? { pins } : {}), ...(pinsShown ? { shown: true } : {}), ...(plan && (planMisses || planned || planShown) ? { plan: { m: planMisses, r: plan.ask.rung, ...(planFirst === undefined ? {} : { f: planFirst }), ...(planned ? { done: true } : {}), ...(planShown ? { h: true } : {}) } } : {}), ...(missed ? { said: missed } : {}), ...(misconception ? { idea: misconception } : {}),
    ...(done || o.tried?.done ? { done: true } : misses >= 2 && !claim ? { skill: p.skill, rung: p.rung } : {}), // a win-back on offer: the day's end can settle it (an advisor's work never touches the ladder)
  });
  const typed = p.entry !== 'choice' && !p.sort, words = o.words?.(p) ?? null;
  const sayAsk = () => sayProblem(p, o.story, words);

  // ---- the advisor
  const side = o.side ?? advisorSide(o.advisor, o.line);

  // ---- the problem
  const feedback = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const helpBox = h('div', { class: 'helpbox' });
  helpBox.hidden = true;
  const helpBtn = h('button', { class: 'quiet helpbtn', type: 'button', on: { click: () => help() } }, '💡 Help me start');
  const laterBtn = o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, o.laterLabel ?? '🕒 Not now') : null;
  const ui = answerUi(p, { unit: words?.unit, names: words?.names, answer: tryAnswer, warn: (w) => { feedback.replaceChildren(h('p', { class: 'miss' }, '⚠ ', w)); } });
  const { entry, choiceBtns, right } = ui, answerRow = ui.row;

  const askLine = h('div', { class: `ask ${words?.ask ? 'tale' : ''}` }, h('span', null, ...rich(words?.ask ?? p.ask)), speaker(sayAsk, 'Read the problem aloud'));
  let calcEl: HTMLElement | null = null;
  const calcBtn = o.calculator ? h('button', { class: 'quiet', type: 'button', 'aria-label': 'Calculator', on: { click: () => {
    if (calcEl) { calcEl.remove(); calcEl = null; return; }
    calcEl = calculator(() => { calcEl?.remove(); calcEl = null; });
    body.append(calcEl);
  } } }, '🧮') : null;
  const buttons = h('div', { class: 'cardbtns' }, helpBtn, calcBtn, laterBtn);
  const story = o.story ? h('p', { class: `story ${words?.story || words?.ask ? 'stakes' : ''}` }, ...quietText(o.story)) : null;
  const scene = words?.story ? h('p', { class: 'story scene' }, ...rich(words.story)) : null;
  let strip: HTMLElement | null = null; // the student's own pins, small, while they solve
  const main = h('div', { class: 'main' }, story, scene, askLine, answerRow, feedback, buttons, helpBox);

  const body = h('div', { class: `card ${p.sort ? 'sorting' : ''}` }, side, main, right);
  const news = o.news?.length ? newsList(o.news) : null;
  const wrap = h('div', { class: 'cardwrap2' }, h('div', { class: 'cardtop' }, h('h2', { class: 'cardhead' }, o.heading), news), body);

  if (p.sort) right.append(buttons); // the board needs the room

  // ---- 👁️ the advisor's finished work, as on a sheet of paper
  const workWords = (mark: boolean) => `${name}’s work. ${claim!.lines.map((l, k) => (mark && k === claim!.bad ? `This step isn’t right: ${l}` : l)).join(' ')} ${name}’s answer: ${claim!.answer}.`;
  /** `mark`: show the step where it went wrong. */
  function paper(mark = false): HTMLElement {
    return h('div', { class: `advwork ${mark ? 'marked' : ''}` },
      h('p', { class: 'advhead' }, h('b', null, `📝 ${name}’s work`), speaker(() => workWords(mark), `Read ${name}’s work aloud`)),
      h('ol', { class: 'worked' }, ...claim!.lines.map((l, k) => h('li', { class: mark && k === claim!.bad ? 'slip' : '' }, mark && k === claim!.bad ? h('span', { class: 'slipx', 'aria-label': 'This step isn’t right' }, '✗ ') : null, ...rich(l)))),
      h('p', { class: 'advans' }, `${name}’s answer: `, h('b', null, ...rich(claim!.answer))));
  }
  let sheet: HTMLElement | null = null, fixLine: HTMLElement | null = null, judgeCol: HTMLElement | null = null;
  const putPaper = (mark = false) => { sheet?.remove(); sheet = paper(mark); main.insertBefore(sheet, answerRow ?? feedback); };
  const good = () => !!claim && !!call && goodCall({ call, right: claim.right });

  /** Is the work right? Two buttons, and 💡 for a student who wants the first steps beside it. */
  function judge(): void {
    putPaper();
    const head = `Is ${name} right?`, say2 = () => `${sayAsk()} ${workWords(false)} ${head} Check every step.`;
    const btn = (c: Call, text: string) => h('button', { class: `go big callbtn ${c}`, type: 'button', on: { click: () => decide(c) } }, text);
    const col = judgeCol = h('div', { class: 'cardside judgecol' }, h('p', { class: 'judgehead' }, h('b', null, `🔍 ${head}`), speaker(say2, 'Read the work and the question aloud')), h('p', { class: 'judgesub' }, 'Check every step.'), btn('right', '👍 It’s right'), btn('wrong', '✋ I see a mistake'));
    body.classList.add('checking');
    col.append(buttons); // beside the work, which can be long
    right.hidden = true;
    if (answerRow) answerRow.hidden = true;
    body.insertBefore(col, right);
    setTimeout(() => col.querySelector('button.callbtn')?.scrollIntoView?.({ block: 'nearest' }), 0);
    function decide(c: Call): void {
      call = c;
      o.check!.onCall(c);
      right.append(buttons); // under the keypad
      col.remove();
      judgeCol = null;
      body.classList.remove('checking');
      if (c === 'right' && claim!.right) { finish(helped ? 'helped' : 'first'); return; }
      fixIt();
    }
  }
  /** The student works it out: after finding a mistake, or after missing one (then the step that's wrong is marked). */
  function fixIt(): void {
    const missedIt = call === 'right';
    putPaper(missedIt);
    right.hidden = false;
    if (answerRow) answerRow.hidden = false;
    const text = missedIt ? 'The step marked ✗ isn’t right. What should the answer be?' : 'What should the answer be? Work it out.';
    fixLine = h('div', { class: 'missrow' }, h('p', { class: 'fixline' }, missedIt ? '👀 ' : '✏️ ', text), speaker(() => text.replace('marked ✗ ', 'with the mark '), 'Read this aloud'));
    main.insertBefore(fixLine, sheet);
    body.classList.add('tight', 'fixing'); // the advisor steps back, so the work and the answer box both fit
    right.append(buttons);
    if (!helpBox.hidden) { if (missedIt) helpBox.hidden = true; else openSteps('Here’s how to start.'); } // 💡 was open while they checked
    setTimeout(() => ui.focus(), 0);
  }
  /** Caught and put right: what went wrong? One try, and it costs nothing. */
  function whyStep(outcome: Outcome): void {
    clearProblem();
    for (const x of [story, scene]) x?.remove();
    body.classList.add('tight');
    const why = whyOf(p, words), ask = `So what went wrong? ${name}…`, all = claim!.whys!;
    const btns = all.map((w) => h('button', { type: 'button', class: 'choice whybtn', on: { click: patient(() => { named = w.idea === claim!.idea; finish(outcome); }) } }, w.text));
    feedback.replaceChildren(h('p', { class: 'ok' }, '✓ ', ...rich(why)), h('div', { class: 'whyrow' }, paper(), h('div', { class: 'whycol' },
      h('div', { class: 'missrow' }, h('p', { class: 'fixline' }, '🔍 ', ask), speaker(() => `${why} ${workWords(false)} ${ask} ${all.map((w) => w.text).join(' Or: ')}`, 'Read the question and choices aloud')),
      h('div', { class: 'choices whys', role: 'group', 'aria-label': 'What went wrong' }, ...btns))));
    setTimeout(() => btns[0].focus(), 0);
  }

  /** A long story over a long miss leaves the hint little room: make it smaller a step at a time, before the student would have to scroll. */
  function fitHelp(): void {
    main.classList.remove('snug1', 'snug2', 'snug3');
    for (let k = 1; k <= 3 && !helpBox.hidden && main.scrollHeight - main.clientHeight > 2; k += 1) main.classList.add(`snug${k}`);
    if (!helpBox.hidden && main.scrollHeight - main.clientHeight > 2) body.classList.add('tight'); // still too long: the advisor steps back too
  }
  /** The first steps and the picture: by 💡 before an answer (full pay), or on their own after a miss (a second try). */
  function openSteps(head: string, chose?: boolean): void { // chose: this answer used the right operation, so the flowchart comes already answered
    helpBtn.hidden = true;
    if (strip) strip.hidden = true; // the steps need its room
    if (sheet && call) { sheet.hidden = true; if (fixLine && misses) fixLine.hidden = true; } // so does the advisor's work, once it's been checked
    main.classList.add('helping'); // the story gets smaller, so the steps fit
    if (words || claim) body.classList.add('tight'); // an event's story is long, and so is an advisor's work: the advisor steps back too
    if (laterBtn || calcBtn) (judgeCol ?? right).append(buttons); // under the keypad, out of the steps' way
    else buttons.hidden = true;
    const m = modelFor(p, true), flow = planned ? undefined : words?.flow; // a built plan has settled the operation already
    helpBox.hidden = false;
    if (flow) { // the class flowchart first (M3k), then how to work it out
      const first = p.worked.slice(0, -1), work = () => h('div', { class: 'helprow flowwork' }, steps(first, 'helpsteps'), picture(m)), tail = `Now work it out. ${first.join(' ')} ${m ? m.caption : ''} The last step is yours.`;
      if (chose) {
        helpBox.replaceChildren(h('b', null, `🧭 You picked the right operation. The last step is yours.`), speaker(() => `You picked the right operation. ${flowWords(flow)} ${tail}`, 'Read the help aloud'), flowStrip(flow, o.shape), work());
        setTimeout(fitHelp, 0);
        return;
      }
      let landed = false;
      const chart = flowChart(flow, { shape: o.shape, tap: (id, right) => o.onFlow?.(id, right), done: () => { landed = true; title.textContent = `🧭 The flowchart says: ${flow.done}`; helpBox.append(work()); fitHelp(); entry?.focus(); } }), title = h('b', null, '🧭 Which operation? Use the flowchart.');
      helpBox.replaceChildren(title, speaker(() => `${chart.words()} ${landed ? tail : ''}`, 'Read the help aloud'), chart.el);
      return;
    }
    const first = stepsOf(p, planned ? null : words).slice(0, -1);
    const said = `${head} ${first.join(' ')} ${m ? m.caption : ''} The last step is yours.`;
    const S = o.shape && !p.sort ? KINDS[o.shape] : null; // the plan is out of the way now, so its sign and its shape stay
    helpBox.replaceChildren(h('b', null, `💡 ${head} The last step is yours.`, S ? h('span', { class: 'shapechip', style: `--op:${OP_COLOR[S.op]}` }, shapeIcon(o.shape!), `${S.op} ${S.name}`) : null), speaker(() => said, 'Read the help aloud'),
      h('div', { class: 'helprow' }, steps(first, 'helpsteps'), picture(m, 'small')));
    setTimeout(fitHelp, 0);
  }

  function help(): void {
    if (!helped) { helped = true; remember(); }
    openSteps(claim && !call ? `Compare ${name}’s work with these steps.` : 'Here’s how to start.');
    entry?.focus();
  }

  function tryAnswer(r: Response, i?: number): void {
    if (settled || misses >= 2) return;
    if (simpler) { simpler(r); return; }
    if (typed && !(r.text ?? '').trim()) { feedback.replaceChildren(h('p', null, 'Put in your answer first, then press Check.')); entry?.focus(); return; }
    const raw = evaluate(p, r);
    const f = { ...raw, message: noModel(raw.message) };
    if (!f.readable) { feedback.replaceChildren(h('p', { class: 'miss' }, '⚠ ', ...rich(f.message))); entry?.focus(); return; }
    const said = picked = p.sort ? lanesSaid(p, r) : typed ? (r.text ?? '').trim() : p.choices[i!].label;
    if (f.correct) {
      const how = misses === 0 && !helped ? 'first' : helped ? 'helped' : 'second';
      const on = (): void => { if (claim && !claim.right && good()) whyStep(how); else finish(how); };
      if (p.entry !== 'fraction') { on(); return; }
      if (!needOf(said)) { o.onForm?.('already'); on(); return; }
      // Right, and not in simplest form yet: the amount already counts, so there's nothing left to lose and no way to leave without it.
      for (const x of [helpBox, helpBtn, laterBtn, strip, fixLine, sheet]) if (x) x.hidden = true;
      main.classList.add('helping');
      simpler = simplestStep(said, Num.fromJSON(p.answer.value!), ui, feedback, (x) => o.onForm?.(x), (worked) => { simpler = null; simplified = worked ?? ''; on(); });
      return;
    }
    misses += 1;
    misconception = f.misconception ?? misconception;
    o.onMiss?.(p, said, f.misconception);
    if (i !== undefined) { choiceBtns[i].disabled = true; choiceBtns[i].classList.add('wrong'); }
    missed = said;
    remember();
    const first = p.sort ? inPlace(f.off!.length, p.spec.op === 'match') : youSaid(said);
    if (misses >= 2) { offerTwin(`✗ ${first} ${f.message}`); return; }
    if (p.sort) ui.mark?.(f.off!);
    const lines = [first, f.message, p.spec.op === 'match' ? `Read the marked stor${f.off!.length > 1 ? 'ies' : 'y'} again, and try once more.` : p.sort ? `Move the marked card${f.off!.length > 1 ? 's' : ''}, and try once more.` : (line && pins && guessSays(line, pins, said)) || 'Find the mistake, and try once more.'];
    feedback.replaceChildren(h('div', { class: 'missrow' }, h('p', { class: 'miss' }, '✗ ', ...rich(lines.join(' '))), speaker(() => lines.join(' '), 'Read this aloud')));
    if (!helped || (claim && helpBox.hidden)) openSteps('Check it against these steps.', !!words?.flow && !!f.misconception && f.misconception !== 'div-kinds' && !pickedOther(words.flow, said));
    else setTimeout(fitHelp, 0); // the steps were open already, and now a miss sits over them
    entry?.clear();
  }

  /** Continue ignores presses for a moment, so the key that checked the answer can't also skip this screen. */
  function patient(fn: () => void): () => void {
    const shownAt = performance.now();
    return () => { if (performance.now() - shownAt > 350) fn(); };
  }
  function clearProblem(): void {
    right.hidden = true;
    buttons.hidden = true;
    calcEl?.remove();
    calcEl = null;
    helpBox.hidden = true;
    strip?.remove();
    sheet?.remove();
    fixLine?.remove();
    if (answerRow) answerRow.hidden = true;
  }
  /** The finished line, once the problem is settled: the real spots, the student's pins, and (the first time) what close ones earn. */
  function finishedLine(small = false): { els: (HTMLElement | null)[]; words: string[] } {
    if (!line || !pins) return { els: [], words: [] };
    const words = pinLines(line, pins), earned = pinsShown ? '' : o.onPins?.(pins) ?? '';
    if (!pinsShown) pinCheer(line, pins);
    pinsShown = true;
    if (!small) for (const x of [story, scene]) x?.remove(); // solved: the line takes the story's room
    const say = [...words, earned].filter(Boolean);
    return { els: [pinFigure(line, pins, small ? 'small' : ''), small ? null : h('p', { class: 'pinwords' }, ...rich(words.join(' '))), earned ? h('p', { class: 'pinpay whyline', 'data-full': earned }, /: (a|two|three) silvers?\b/.test(earned) ? silverLeaf() : '📍 ', ...payText(earned)) : null], words: say.map(paySaid) };
  }
  /** A scene under a long answer: smaller, before the student would have to scroll (M4c). */
  function fitLine(): void {
    const fig = main.querySelector<HTMLElement>('.pinfigure'), least = fig?.matches('.laidrow *') ? 300 : fig?.classList.contains('small') ? 200 : 380, btns = main.querySelector('.cardbtns');
    const low = () => main.scrollHeight - main.clientHeight > 2 || (!!btns && btns.getBoundingClientRect().bottom > main.getBoundingClientRect().bottom - 8); // Continue stays clear of the frame
    for (let w = fig?.offsetWidth ?? 0; fig && w > least && low(); w -= 20) fig.style.width = `${w - 20}px`;
  }
  const workedOut = (q: Problem) => {
    if (q.spec.op === 'match') { const row = h('div', { class: 'flowed' }, steps(q.worked.slice(0, -1)), matchedRow(q)); return { el: row, row, words: [...q.worked] }; }
    const m = modelFor(q), w = o.words?.(q), all = stepsOf(q, w), row = h('div', { class: `helprow ${w?.flow ? 'flowwork' : ''}` }, steps(w?.flow ? q.worked : all), picture(m, w?.flow ? '' : 'small'));
    return { el: w?.flow ? h('div', { class: 'flowed' }, flowStrip(w.flow), row) : row, row, words: [...all, m?.caption ?? ''] };
  };

  /** After two misses: the whole problem worked out, then a chance to win back what the misses cost. */
  function offerTwin(lastWrong: string): void {
    clearProblem();
    main.classList.add('helping');
    const w = workedOut(p), spots = finishedLine(true);
    if (spots.els.length) for (const x of [story, scene]) x?.remove(); // the finished line takes the story's room
    const offer = 'Win it back! Same kind of problem, new numbers, one try. Solve it, and you get back everything the misses cost.';
    const yes = h('button', { class: 'go big winback', type: 'button', on: { click: patient(() => twinStep()) } }, '🔁 Win it back ▶');
    const skip = h('button', { class: 'quiet', type: 'button', on: { click: patient(() => finish('missed', 'skipped')) } }, 'Skip it');
    const lines = [lastWrong, 'Here’s the whole problem, worked out:'];
    feedback.replaceChildren(h('div', { class: 'result' },
      h('p', { class: 'miss' }, ...rich(lines[0])), h('p', null, lines[1]), w.el, ...spots.els.slice(2),
      h('p', { class: 'winline' }, '🔁 ', offer)),
      h('div', { class: 'cardbtns' }, speaker(() => [...lines, ...w.words, ...spots.words, offer].join(' '), 'Read this aloud'), yes, skip));
    if (spots.els[0] && line?.land) { const pic = w.row.lastElementChild!, col = h('div', { class: 'stepcol' }); pic.replaceWith(col); col.append(pic, spots.els[0]); } // a guess goes under the picture: the steps to an answer are long
    else if (spots.els[0]) { const steps = w.row.firstElementChild!, col = h('div', { class: 'stepcol' }); steps.replaceWith(col); col.append(steps, spots.els[0]); } // under the steps, beside the picture
    fitLine();
    remember();
    setTimeout(() => yes.focus(), 0);
  }

  function twinStep(): void {
    const seed = (Number(p.id.split('.').pop()) ^ 0x7717) >>> 0, q = o.twin ? o.twin(misconception, seed) : twinOf(p, misconception, seed), qw = o.words?.(q) ?? null, watch = misconception ? watchFor(p.skill, misconception) : undefined;
    if (hook) { hook.twin = q; hook.words = qw; }
    story?.remove();
    scene?.remove();
    askLine.remove();
    answerRow?.remove();
    right.remove();
    main.classList.remove('helping');
    const note = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
    const head = 'Win it back! New numbers, one try.';
    const said = () => [head, watch ? `Watch for this. ${watch}` : '', sayProblem(q, undefined, qw)].filter(Boolean).join(' ');
    const u = answerUi(q, {
      unit: qw?.unit, names: qw?.names,
      warn: (x) => { note.replaceChildren(h('p', { class: 'miss' }, '⚠ ', x)); },
      answer: (r, i) => {
        if (settled) return;
        if (q.entry !== 'choice' && !q.sort && !(r.text ?? '').trim()) { note.replaceChildren(h('p', null, 'Put in your answer first, then press Check.')); u.focus(); return; }
        if (simpler) { simpler(r); return; }
        const f = evaluate(q, r);
        if (!f.readable) { note.replaceChildren(h('p', { class: 'miss' }, '⚠ ', ...rich(f.message))); u.focus(); return; }
        const typedIn = (r.text ?? '').trim(), end = (): void => { box.remove(); u.right.remove(); };
        if (f.correct && q.entry === 'fraction' && needOf(typedIn)) { // won back already; simplest form is still the last step
          simpler = simplestStep(typedIn, Num.fromJSON(q.answer.value!), u, note, (x) => o.onForm?.(x), (worked) => { simpler = null; simplified = worked ?? ''; end(); finish('missed', 'right', q); });
          return;
        }
        end();
        const said = q.sort ? lanesSaid(q, r) : q.entry !== 'choice' ? (r.text ?? '').trim() : q.choices[i!].label;
        if (f.correct) finish('missed', 'right', q);
        else {
          o.onMiss?.(q, said, f.misconception);
          finish('missed', 'missed', q, `✗ ${q.sort ? inPlace(f.off!.length, q.spec.op === 'match') : youSaid(said)} ${noModel(f.message)}`);
        }
      },
    });
    const box = h('div', { class: 'twin' },
      h('p', { class: 'star' }, '🔁 ', head),
      watch ? h('p', { class: 'watch' }, h('b', null, '👀 Watch for this: '), ...rich(watch)) : null,
      qw?.story ? h('p', { class: 'story scene' }, ...rich(qw.story)) : null,
      h('div', { class: `ask ${qw?.ask ? 'tale' : ''}` }, h('span', null, ...rich(qw?.ask ?? q.ask)), speaker(said, 'Read the problem aloud')), u.row, note);
    feedback.replaceChildren();
    main.insertBefore(box, feedback);
    body.append(u.right);
    setTimeout(() => u.focus(), 0);
    if (o.autoRead) setTimeout(() => say(said()), 400);
  }

  /** How a check came out: the right work, beside the advisor's when that was wrong, and what went wrong in it. */
  function checkedTop(c: Checked): { els: HTMLElement[]; words: string[] } {
    const why = whyOf(p, words), says = o.check!.after(c);
    for (const x of [story, scene]) x?.remove();
    body.classList.remove('tight', 'fixing');
    if (side.querySelector('.bubble')) side.replaceWith(advisorSide(o.advisor, says));
    if (claim!.right) {
      const line = c.call === 'right' ? `You checked every step, and ${name}’s work is right.` : `Your answer is the same as ${name}’s. The work was right.`;
      return { els: [h('p', { class: 'ok' }, '✓ ', ...rich(why)), h('p', { class: 'winline' }, c.call === 'right' ? '👍 ' : '🔁 ', line), paper()], words: [why, line] };
    }
    const slip = `${c.named ? 'You said it: ' : 'What went wrong: '}${name} ${slipOf(p, claim!.idea!)}.`, steps2 = stepsOf(p, words);
    return {
      els: [h('p', { class: 'ok' }, '✓ ', ...rich(why)), h('p', { class: 'winline' }, '🔍 ', slip),
        h('div', { class: 'advpair' }, paper(true), h('div', { class: 'advwork true' }, h('p', { class: 'advhead' }, h('b', null, '✓ The right work'), speaker(() => steps2.join(' '), 'Read the right work aloud')), steps(steps2)))],
      words: [why, slip],
    };
  }

  /** `q` is the twin, when there was one. A win-back pays like a first try; the records still say the problem was missed. */
  function finish(outcome: Outcome, won?: WinBack, q?: Problem, lastWrong?: string): void {
    settled = true;
    if (won === 'right') picked = p.answer.display;
    // An advisor's work: the wrong call costs what a miss costs, however well the student puts it right.
    const prize: Outcome = won === 'right' ? 'first' : claim && !good() && outcome !== 'missed' ? 'second' : outcome;
    const check: Checked | undefined = claim && call ? { call, right: claim.right, ...(claim.right && call === 'right' ? {} : { fix: outcome === 'missed' ? 'missed' as const : outcome === 'second' ? 'second' as const : 'first' as const }), ...(named === undefined ? {} : { named }) } : undefined;
    const paid = payout(o.reward, prize);
    const spots = pinsShown ? { els: [], words: [] } : finishedLine(); // before the prize, so both sums add up in order
    const note = o.settle(prize, paid, misconception, picked, { outcome, ...(won ? { won } : {}), ...(check ? { check } : {}) }) || '';
    const golden = planned && !planMisses && outcome === 'first' ? plan!.golden() : ''; // the plan and the answer, both right the first time
    remember(true);
    const reward = o.rewardLine(paid, prize);
    clearProblem();
    const top: HTMLElement[] = [], said: string[] = [];
    if (won === 'missed' && q) {
      const w = workedOut(q);
      top.push(h('p', { class: 'miss' }, ...rich(lastWrong!)), h('p', null, 'Here’s that one, worked out:'), w.el);
      said.push(lastWrong!, 'Here’s that one, worked out:', ...w.words);
    } else if (won === 'right' && q) {
      const fixed = misconception ? 'You found the mistake and fixed it. You won it all back!' : 'You won it all back!';
      const why = whyOf(q, o.words?.(q));
      top.push(h('p', { class: 'ok' }, '✓ ', ...rich(why)), h('p', { class: 'winline' }, '🔁 ', fixed));
      said.push(why, fixed);
    } else if (check && !won) {
      const x = checkedTop(check);
      top.push(...x.els);
      said.push(...x.words);
    } else if (won !== 'skipped') {
      const fixed = outcome === 'second' ? 'You found the mistake and fixed it.' : '';
      const why = whyOf(p, words);
      top.push(h('p', { class: 'ok' }, '✓ ', ...rich(why), fixed ? ` ${fixed}` : ''));
      said.push(why, fixed);
    }
    if (simplified) { top.push(h('p', { class: 'winline' }, '✏️ ', ...rich(simplified))); said.push(simplified); }
    if (p.spec.op === 'match' && won !== 'missed' && won !== 'skipped') { // solved: every story beside what it asks
      askLine.remove();
      const at = top.findIndex((x) => x.className === 'ok');
      if (at >= 0) top.splice(at, 1, h('p', { class: 'ok' }, '✓ The same two numbers, and the story decides.', outcome === 'second' && !won ? ' You found the mistake and fixed it.' : ''), matchedRow(won === 'right' && q ? q : p));
    } else if (p.sort && !(won === 'missed') && p.spec.op !== 'match') { // solved: the bars stretch and shrink, so the student sees what times does
      const m = won === 'skipped' ? null : modelFor(won === 'right' && q ? q : p), plan = m && picture(m, 'small stretching');
      if (m && plan) { const cap = plan.querySelector('figcaption')!; cap.className = 'plancap'; askLine.remove(); top.push(h('div', { class: 'laidrow' }, plan, cap)); said.push(m.caption); }
    }
    if (o.laid && !check && prize !== 'missed') {
      const m = modelFor(won === 'right' && q ? q : p);
      const says = o.laid(p), plan = m && picture(m, 'small laying');
      if (m && plan) { plan.querySelector('figcaption')?.remove(); const guess = spots.els[0]; spots.els[0] = null; top.push(h('div', { class: `laidrow ${guess ? 'guessed' : ''}` }, plan, h('div', null, h('p', { class: 'winline' }, '🧱 ', says), guess ?? h('p', { class: 'plancap' }, ...rich(m.caption))))); said.push(says, m.caption); } // the guess stands beside the plan
    }
    // Everything else that was solved gets its picture drawn, too, unless a finished number line is already the picture.
    const shown = won === 'right' && q ? q : p, demo = prize === 'missed' || check || p.sort || o.laid || spots.els.length ? null : modelFor(shown), show = demo && drawn(demo);
    // The plan's equation comes back with its answer, big, for a moment, the way a hit does in battle (M4e). Won back, or missed, the numbers aren't these.
    const planSolved = () => { if (planned && plan && !won && outcome !== 'missed' && scr) flashEquation(scr, bigEquation(plan.ask.kind, plan.ask.vals, { answer: p.answer.display, cls: 'oncard' }), 1900); };
    const lines = [...said, ...(show ? [demo.caption] : []), ...spots.words, paySaid(reward), golden, note].filter(Boolean);
    const paidLines = [h('p', { class: 'pay whyline', 'data-full': reward }, `${o.payIcon ?? '🪙'} `, ...payText(reward)), golden ? h('p', { class: 'goldplan' }, silverLeaf(), golden) : null, note ? h('p', { class: 'grew' }, note) : null].filter(Boolean) as HTMLElement[];
    const go = h('button', { class: 'go big', type: 'button', on: { click: patient(() => o.next()) } }, 'Continue ▶');
    // A guess's landscape comes first, and the math's own picture is a tap away in the same place (M4c), so the line never costs a student the demo.
    const other = line?.land && spots.els[0] && !check && !p.sort && !o.laid && prize !== 'missed' ? modelFor(shown) : null;
    let flipped: HTMLElement | null = null;
    const say = () => (flipped && other ? [...said, other.caption, paySaid(reward), golden, note].filter(Boolean) : lines).join(' ');
    const flip = other ? h('button', { class: 'quiet seemath', type: 'button', on: { click: () => {
      const [fig, wordsEl] = spots.els as HTMLElement[];
      if (flipped) { flipped.replaceWith(fig, wordsEl); flipped = null; }
      else { flipped = drawn(other)!; fig.replaceWith(flipped); wordsEl.remove(); fitDemo(main); }
      flip!.textContent = flipped ? '📍 See the line' : '🖼️ See the math';
    } } }, '🖼️ See the math') : null;
    // An event solved on any try, or won back, ends on its second picture. A miss stays here, with the first one.
    const ending = prize === 'missed' ? null : o.ending?.({ answer: top, line: spots.els.filter((x): x is HTMLElement => !!x), paid: paidLines, say, go }), scr = wrap.closest('.screen');
    if (ending && scr && show) { // the math's picture first, and then the event's
      const on = h('button', { class: 'go big tohappened', type: 'button', on: { click: patient(() => { scr.replaceChildren(ending); go.focus(); }) } }, 'See what happened ▶'), about = () => [...said, demo.caption].filter(Boolean).join(' ');
      feedback.replaceChildren(h('div', { class: 'result' }, ...top.map((x) => x.cloneNode(true) as HTMLElement), show), h('div', { class: 'cardbtns' }, speaker(about, 'Read this aloud'), on));
      fitDemo(main); // before it's ever drawn, so nothing jumps
      setTimeout(() => on.focus(), 0);
      planSolved();
      return;
    }
    if (ending && scr) scr.replaceChildren(ending);
    else feedback.replaceChildren(h('div', { class: 'result' }, ...top, show, ...spots.els, ...paidLines), h('div', { class: 'cardbtns' }, speaker(say, 'Read this aloud'), go, flip));
    fitDemo(main);
    fitLine();
    planSolved();
    setTimeout(() => go.focus(), 0);
  }

  // ---- back on a card left earlier today: its miss and its help are still there
  if (misses >= 2) offerTwin(`✗ ${youSaid(missed ?? '')}`);
  else if (misses) {
    const back = `You tried ${(missed ?? '').replace(/\.$/, '')} before. One more try.`;
    feedback.replaceChildren(h('div', { class: 'missrow' }, h('p', { class: 'miss' }, '↩ ', ...rich(back)), speaker(() => back, 'Read this aloud')));
    const k = typed ? -1 : p.choices.findIndex((c) => c.label === missed);
    if (k >= 0) { choiceBtns[k].disabled = true; choiceBtns[k].classList.add('wrong'); }
    if (!o.tried?.helped) openSteps('Check it against these steps.');
  }
  if (misses < 2 && o.tried?.helped && !o.tried.done) { helped = true; help(); }

  // ---- ★ a worked example first, on a new rung, with its picture
  const starLine = o.exampleSeen ? 'Here’s one like it, worked out first.' : 'A new kind of problem. Here’s one worked out first.';
  if (o.example && misses < 2) {
    const ex = o.example, m = modelFor(ex), exWords = o.words?.(ex), tale = exWords?.flow ? exWords : null; // a fraction story's example is a story too, with its flowchart
    const exLines = () => `${starLine} ${tale ? `${tale.ask} ${flowWords(tale.flow!)}` : ex.say} ${ex.worked.join(' ')} ${m ? m.caption : ''} The answer: ${ex.answer.say}.`;
    const panel = h('div', { class: `example ${tale ? 'taled' : ''}` },
      h('p', { class: 'star' }, `★ ${starLine}`, speaker(exLines, 'Read the example aloud')),
      h('p', { class: `ask ${tale ? 'tale' : ''}` }, h('span', null, ...rich(tale?.ask ?? ex.ask))), ex.spec.op === 'match' ? null : cardStrip(ex), tale ? flowStrip(tale.flow!) : null,
      ...(ex.spec.op === 'match' ? [steps(ex.worked.slice(0, -1)), matchedRow(ex)] : [h('div', { class: `exrow ${tale ? 'flowwork' : ''}` }, steps(ex.worked), picture(m))]),
      ex.sort ? null : h('p', { class: 'ok' }, '✓ The answer: ', ...rich(tale ? withUnit(ex.answer.display, tale.unit) : ex.answer.display)), // a sort's last step says where every card goes
      h('div', { class: 'cardbtns' },
        h('button', { class: 'go big', type: 'button', on: { click: () => { panel.remove(); main.hidden = false; right.hidden = false; start(); if (o.autoRead) say(plan && !planned ? pinWords() : `${sayAsk()} ${pinWords()}`); } } }, 'Now try yours ▶'),
        o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, o.laterLabel ?? '🕒 Not now') : null));
    main.hidden = true;
    right.hidden = true;
    body.insertBefore(panel, main);
  }

  // ---- 📍 the number line first; the answer's boxes and buttons wait until it's pinned
  let pinWords = (): string => '';
  const showStrip = () => {
    if (!helpBox.hidden) return;
    if (line && pins) strip = pinStrip(line, pins);
    else if (plan && planned) { const s = planStrip(plan.ask, plan.people, !!words?.ask); strip = s; setTimeout(() => fitStrip(s), 0); }
    if (strip) main.insertBefore(strip, helpBox);
  };
  /** 🧩 The story's plan first (M4d). The bare problem and what's at stake wait, and so do the answer's boxes. */
  function startPlan(): void {
    const wait = [story, scene, askLine, right, buttons, answerRow].filter((x): x is HTMLElement => !!x);
    const later = o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, plan!.brew ? '◀ Spellbook' : o.laterLabel ?? '🕒 Not now') : null;
    const room = plan!.brew ?? null, open: typeof planBoard = room ? (ask, with1) => brewBoard(ask, room, with1) : planBoard;
    const board = open(plan!.ask, { people: plan!.people, who: o.advisor, misses: planMisses, first: planFirst === undefined ? undefined : OPS[planFirst], shown: planShown, extra: later, note: (n, op, seen) => { planMisses = n; if (op) planFirst = OPS.indexOf(op); planShown = !!seen; remember(); },
      built: (b) => { planMisses = b.pickMisses + b.spotMisses; planned = true; const earned = plan!.built(b); remember(); return earned; },
      done: () => {
        board.el.remove();
        body.classList.remove('pinning', 'scened');
        wrap.classList.remove('brewing');
        for (const x of wait) x.hidden = false;
        showStrip();
        ui.focus();
      } });
    pinWords = board.words;
    body.classList.add('pinning', 'scened');
    for (const x of wait) x.hidden = true;
    if (room) { wrap.classList.add('brewing'); wrap.append(board.el); } else main.insertBefore(board.el, feedback); // the potion room is the whole screen
    setTimeout(() => board.focus(), 0);
  }
  /** The student's own problem: its number line, or its answer boxes. After a ★ example it waits for "Now try yours" (M2u). */
  function start(): void {
    if (misses >= 2) return;
    if (claim) { if (!call) judge(); else if (!misses) fixIt(); else ui.focus(); return; }
    if (plan && !planned) { startPlan(); return; }
    if (!line || pins) { showStrip(); setTimeout(() => ui.focus(), 0); return; }
    const later = o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, o.laterLabel ?? '🕒 Not now') : null;
    const board = pinBoard(line, { extra: later, done: (ats) => {
      pins = ats;
      remember();
      board.el.remove();
      body.classList.remove('pinning', 'scened');
      right.hidden = false;
      buttons.hidden = false;
      if (answerRow) answerRow.hidden = false;
      showStrip();
      ui.focus();
    } });
    pinWords = () => board.words;
    body.classList.add('pinning');
    if (line.scene) body.classList.add('scened'); // the scene takes the whole width while the student looks for the spot (M4c)
    right.hidden = true;
    buttons.hidden = true;
    if (answerRow) answerRow.hidden = true;
    main.insertBefore(board.el, feedback);
    setTimeout(() => { board.fit(main); board.focus(); }, 0);
  }
  if (!o.example) start();
  if (o.autoRead && misses < 2) setTimeout(() => say(o.example ? `${starLine} ${o.example.say} ${o.example.worked.join(' ')}` : plan && !planned ? pinWords() : `${sayAsk()} ${pinWords()}`), 400);
  return wrap;
}

/* ---------------------------------------------------------------- Old Man Chekhovsky's reading card */

export interface ReadCardOpts {
  advisor: Advisor; line: string; heading: string; news?: string[];
  item: ReadingItem; order: number[]; // the choices' mixed-up order
  tried?: Tried; onTry?: (t: Tried) => void; // as on a math card
  later?: () => void;
  /** Called once, when it's settled. Save the realm here. Returns the line that says what happened. */
  settle: (outcome: Outcome) => string;
  next: () => void;
  autoRead?: boolean;
  side?: HTMLElement; // as on a math card
  ending?: { ready: () => boolean; show: (x: Ending) => HTMLElement | null }; // solved: after a look at the proof in the story, the second picture, with what he left
}

/**
 * The one reading question (KY RL.5.1): a short story, an inference, and which sentence from the
 * story best supports it. The same rules as a math card: two tries, a miss explains what that
 * sentence shows without giving the answer, 💡 help gives the steps, and after two misses the
 * right sentence is shown in the story.
 */
export function readingCard(o: ReadCardOpts): HTMLElement {
  const it = o.item;
  let misses = o.tried?.misses ?? 0, helped = false, settled = false;
  let missed = o.tried?.said;
  const remember = () => o.onTry?.({ misses, helped, ...(missed ? { said: missed } : {}) });
  const ask = 'Which sentence from the story best supports this inference?';
  const storyText = it.story.join(' ');
  const sayAll = () => `${storyText} The inference: ${it.claim} ${ask} The choices are: ${o.order.map((k) => it.choices[k].text).join(' Or: ')}`;
  const side = o.side ?? advisorSide(o.advisor, o.line);
  const lines = it.story.map((t) => h('span', { class: 'sent' }, t, ' '));
  const passage = h('div', { class: 'passage' }, h('p', null, ...lines), speaker(() => storyText, 'Read the story aloud'));
  const feedback = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const helpBox = h('div', { class: 'helpbox' });
  helpBox.hidden = true;
  const helpBtn = h('button', { class: 'quiet', type: 'button', on: { click: () => help() } }, '💡 Help me start');
  const laterBtn = o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, '🕒 Not now') : null;
  const buttons = h('div', { class: 'cardbtns' }, helpBtn, laterBtn);
  const choiceBtns = o.order.map((k) => h('button', { type: 'button', class: 'choice quote', on: { click: () => pick(k) } }, it.choices[k].text)); // word for word, as in the story
  const right = h('div', { class: 'cardside' }, h('div', { class: 'choices quotes', role: 'group', 'aria-label': 'Choices' }, ...choiceBtns));
  const main = h('div', { class: 'main readmain' },
    passage,
    h('p', { class: 'claim' }, h('b', null, 'Inference: '), it.claim),
    h('div', { class: 'ask small' }, h('span', null, ask), speaker(sayAll, 'Read the question and choices aloud')),
    buttons, helpBox, feedback);
  const body = h('div', { class: 'card readcard' }, side, main, right);
  const news = o.news?.length ? newsList(o.news) : null;
  const wrap = h('div', { class: 'cardwrap2' }, h('div', { class: 'cardtop' }, h('h2', { class: 'cardhead' }, o.heading), news), body);
  const hook = testHook();
  if (hook) hook.reading = { id: it.id, right: it.choices.findIndex((c) => c.correct), order: o.order };

  function help(): void { // stays behind 💡 here: the story, the inference and the sentences already fill the stage
    if (!helped) { helped = true; remember(); }
    helpBtn.disabled = true;
    helpBox.hidden = false;
    helpBox.replaceChildren(h('b', null, '💡 Here’s how to start.'), speaker(() => `Here's how to start. ${READING_HELP.join(' ')}`, 'Read the help aloud'),
      h('ol', { class: 'helpsteps' }, ...READING_HELP.map((s) => h('li', null, s))));
  }

  function pick(k: number): void {
    if (settled) return;
    const c = it.choices[k], btn = choiceBtns[o.order.indexOf(k)];
    if (c.correct) { finish(misses === 0 && !helped ? 'first' : helped && misses === 0 ? 'helped' : 'second'); return; }
    misses += 1;
    btn.disabled = true;
    btn.classList.add('wrong');
    if (misses >= 2) { finish('missed', c.explain); return; }
    missed = c.text;
    remember();
    const said = [c.explain, 'Try once more.'];
    feedback.replaceChildren(h('p', { class: 'miss' }, '✗ ', said.join(' ')), speaker(() => said.join(' '), 'Read this aloud'));
  }

  function finish(outcome: Outcome, lastWrong?: string): void {
    settled = true;
    const result = o.settle(outcome);
    right.hidden = true; buttons.hidden = true; helpBox.hidden = true;
    const k = it.choices.findIndex((c) => c.correct);
    lines[it.story.indexOf(it.choices[k].text)]?.classList.add('proof');
    const pay = () => h('p', { class: 'pay' }, '🧔 ', result), ends = outcome !== 'missed' && o.ending?.ready() ? o.ending : null;
    const onward = (to: () => void) => { const at = performance.now(); return h('button', { class: 'go big', type: 'button', on: { click: () => { if (performance.now() - at > 350) to(); } } }, 'Continue ▶'); };
    const shown = outcome === 'missed' ? [`✗ ${lastWrong}`, `The sentence that proves it: “${it.choices[k].text}”`, it.why.replace(/^Yes: /, '')] : [it.why];
    feedback.replaceChildren(h('div', { class: 'result' },
      ...shown.map((l, i) => h('p', { class: outcome === 'missed' ? (i === 0 ? 'miss' : '') : 'ok' }, outcome === 'missed' ? '' : '✓ ', l)),
      ends ? null : pay()));
    const go = onward(() => {
      const done = onward(o.next), scr = wrap.closest('.screen'), end = scr && ends?.show({ answer: [], line: [], paid: [pay()], say: () => result, go: done });
      if (!scr || !end) { o.next(); return; }
      scr.replaceChildren(end);
      setTimeout(() => done.focus(), 0);
    });
    feedback.append(h('div', { class: 'cardbtns' }, speaker(() => [...shown, ends ? '' : result].join(' '), 'Read this aloud'), go));
    setTimeout(() => go.focus(), 0);
  }

  if (misses) { // back on a card left earlier today
    const b = choiceBtns[o.order.findIndex((k) => it.choices[k].text === missed)];
    if (b) { b.disabled = true; b.classList.add('wrong'); }
    feedback.replaceChildren(h('p', { class: 'miss' }, '↩ You tried one sentence before. One more try.'));
  }
  if (o.tried?.helped) { helped = true; help(); }
  setTimeout(() => choiceBtns.find((b) => !b.disabled)?.focus(), 0);
  if (o.autoRead) setTimeout(() => say(sayAll()), 400);
  return wrap;
}
