/**
 * Verde · the math card: one math move, brought by an advisor.
 *
 * - City moves are careful computing, so number answers are typed (keyboard or the keypad), and
 *   only problems that are choices by nature (comparing, reading a number) show choice buttons.
 *   Fraction answers go in a stacked box: a whole number, then top over bottom (Sean, 12/18).
 * - Two tries. A miss shows what that answer means, never the right answer. After two misses the
 *   card walks through the whole problem with its picture, and still pays about half (math never
 *   locks anyone out).
 * - 💡 "Help me start" shows every step but the last, with the picture minus the answer. A right
 *   answer after help pays in full and leaves the ladder where it is (help is never punished).
 * - ★ The first problem on a new rung starts with a different problem from that rung, worked out
 *   with a concrete picture (models.ts).
 * No timer, no filler praise: a right answer gets the problem's own "why" line.
 * Every fraction on the card is stacked (fracs.ts); read-aloud still gets the plain text.
 */
import { h } from './dom';
import { courtPortrait } from './art';
import { speaker, testHook } from './ui';
import { say } from './speech';
import { calculator } from './calc';
import { mathText, rich } from './fracs';
import { modelFor, type Model } from './models';
import { evaluate, type Problem } from '../math/problem';
import type { Outcome } from '../math/ladder';
import type { Q } from '../math/rational';
import { ADVISOR_NAME, payout, type Advisor } from './mathmove';
import { READING_HELP, type ReadingItem } from './reading';
import type { Tried } from './realm';

export interface CardOpts {
  advisor: Advisor;
  line: string; // what the advisor says first
  heading: string; // e.g. "☀️ Day 4 · Rusty's report"
  news?: string[]; // the morning's news, above the problem
  story?: string; // a story line that sets up the numbers (taxes, foundations)
  problem: Problem;
  example?: Problem | null; // ★ shown first on a new rung
  reward: Q; // full value of the move (gold), passed to rewardLine
  rewardLine: (paid: Q, outcome: Outcome) => string;
  later?: () => void; // "Not now"
  laterLabel?: string;
  /** Called once, when the move is settled. Save the realm here. Returns an extra note to show (a plant grew). */
  settle: (outcome: Outcome, paid: Q, misconception?: string, picked?: string) => string | void; // picked: the last answer given (a battle acts on it)
  next: () => void; // Continue, after the move is settled
  calculator?: boolean; // the teacher code turned the calculator on for this realm
  autoRead?: boolean; // the teacher code turned on reading each problem aloud when it opens
  tried?: Tried; // what already happened on this card today, if the student left it and came back
  onTry?: (t: Tried) => void; // a miss, help opened, or the card settled: remember it
  payIcon?: string; // before the reward line: 🪙 unless the move pays in something else (⚔️ for a battle)
}

/** The engine's feedback can point to "the model"; on this card the picture comes with 💡 help. */
function noModel(msg: string): string {
  return msg.replace(' Check yours against that, or open the model.', ' Check yours against that.').replace(' Open the model to check it step by step.', ' 💡 Help me start can show the first steps.');
}

/** A picture with its caption, both read aloud by the 🔊 beside the steps. */
function picture(m: Model | null, cls = ''): HTMLElement | null {
  if (!m) return null;
  const box = h('figure', { class: `model ${cls}` });
  box.innerHTML = m.svg;
  box.append(h('figcaption', null, ...rich(m.caption)));
  return box;
}

const steps = (lines: string[], cls = 'worked') => h('ol', { class: cls }, ...lines.map((s) => h('li', null, ...rich(s))));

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

/* ---------------------------------------------------------------- the card */

export function mathCard(o: CardOpts): HTMLElement {
  const p = o.problem;
  const hook = testHook();
  if (hook) hook.problem = p;
  let misses = o.tried && !o.tried.done ? o.tried.misses : 0, helped = false, settled = false, misconception: string | undefined = misses ? o.tried!.idea : undefined, picked: string | undefined;
  let missed = misses ? o.tried!.said : undefined; // the answer that missed
  const remember = (done = false) => o.onTry?.({ misses, helped, ...(missed ? { said: missed } : {}), ...(misconception ? { idea: misconception } : {}), ...(done || o.tried?.done ? { done: true } : {}) });

  const typed = p.entry !== 'choice';
  const sayAsk = () => {
    const base = [o.story, p.say].filter(Boolean).join(' ');
    return typed ? base : `${base} The choices are: ${p.choices.map((c) => c.say).join(', or ')}.`;
  };

  // ---- the advisor
  const side = h('div', { class: 'advisor' },
    courtPortrait(o.advisor, 196, ADVISOR_NAME[o.advisor]),
    h('b', { class: 'who' }, ADVISOR_NAME[o.advisor]),
    h('div', { class: 'bubble' }, h('span', null, o.line), speaker(() => `${ADVISOR_NAME[o.advisor]} says: ${o.line}`, `Read what ${ADVISOR_NAME[o.advisor]} says`)));

  // ---- the problem
  const feedback = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const helpBox = h('div', { class: 'helpbox' });
  helpBox.hidden = true;
  const entry = typed ? (p.entry === 'fraction' ? fractionEntry(() => submit()) : numberEntry(() => submit())) : null;
  const check = h('button', { class: 'go big', type: 'button', on: { click: () => submit() } }, '✔ Check');
  const helpBtn = h('button', { class: 'quiet', type: 'button', on: { click: () => help() } }, '💡 Help me start');
  const laterBtn = o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, o.laterLabel ?? '🕒 Not now') : null;

  const keys = p.entry === 'fraction' ? ['7', '8', '9', '4', '5', '6', '1', '2', '3', '⇥', '0', '⌫'] : ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '⌫'];
  const keyName: Record<string, string> = { '⌫': 'Erase', '.': 'Decimal point', '⇥': 'Next box' };
  const keypad = h('div', { class: `keypad ${p.entry}`, role: 'group', 'aria-label': 'Number keys' }, ...keys.map((k) => h('button', {
    type: 'button', class: 'key', 'aria-label': keyName[k] ?? k, on: { click: () => entry?.type(k) },
  }, k === '⇥' ? 'next ⇥' : k)));

  const choiceBtns = p.choices.map((c, i) => h('button', { type: 'button', class: 'choice', on: { click: () => tryAnswer({ choice: i }, i) } }, ...rich(c.label)));
  const choiceList = h('div', { class: 'choices', role: 'group', 'aria-label': 'Choices' }, ...choiceBtns);

  const askLine = h('div', { class: 'ask' }, h('span', null, ...rich(p.ask)), speaker(sayAsk, 'Read the problem aloud'));
  const answerRow = entry ? h('div', { class: 'answerrow' }, entry.el, check) : null;
  let calcEl: HTMLElement | null = null;
  const calcBtn = o.calculator ? h('button', { class: 'quiet', type: 'button', 'aria-label': 'Calculator', on: { click: () => {
    if (calcEl) { calcEl.remove(); calcEl = null; return; }
    calcEl = calculator(() => { calcEl?.remove(); calcEl = null; });
    body.append(calcEl);
  } } }, '🧮') : null;
  const buttons = h('div', { class: 'cardbtns' }, helpBtn, calcBtn, laterBtn);
  const main = h('div', { class: 'main' },
    o.story ? h('p', { class: 'story' }, ...mathText(o.story)) : null,
    askLine, answerRow, buttons, helpBox, feedback);
  const right = h('div', { class: 'cardside' }, typed ? keypad : choiceList);

  const body = h('div', { class: 'card' }, side, main, right);
  const news = o.news?.length ? h('ul', { class: 'news' }, ...o.news.map((n) => h('li', null, ...mathText(n)))) : null;
  const wrap = h('div', { class: 'cardwrap2' }, h('div', { class: 'cardtop' }, h('h2', { class: 'cardhead' }, o.heading), news), body);

  function help(): void {
    if (!helped) { helped = true; remember(); }
    helpBtn.disabled = true;
    main.classList.add('helping'); // the story gets smaller, so the steps fit
    const first = p.worked.slice(0, -1);
    const m = modelFor(p, true);
    const words = `Here's how to start. ${first.join(' ')} ${m ? m.caption : ''} The last step is yours.`;
    helpBox.hidden = false;
    helpBox.replaceChildren(h('b', null, '💡 Here’s how to start. The last step is yours.'), speaker(() => words, 'Read the help aloud'),
      h('div', { class: 'helprow' }, steps(first, 'helpsteps'), picture(m, 'small')));
    entry?.focus();
  }

  function submit(): void {
    if (!entry) return;
    const v = entry.value();
    if (v.problem) { feedback.replaceChildren(h('p', { class: 'miss' }, '⚠ ', v.problem)); entry.focus(); return; }
    tryAnswer({ text: v.text });
  }

  function tryAnswer(r: { text?: string; choice?: number }, i?: number): void {
    if (settled) return;
    if (typed && !(r.text ?? '').trim()) { feedback.replaceChildren(h('p', null, 'Put in your answer first, then press Check.')); entry?.focus(); return; }
    const raw = evaluate(p, r);
    const f = { ...raw, message: noModel(raw.message) };
    if (!f.readable) { feedback.replaceChildren(h('p', { class: 'miss' }, '⚠ ', ...rich(f.message))); entry?.focus(); return; }
    picked = typed ? (r.text ?? '').trim() : p.choices[i!].label;
    if (f.correct) { finish(misses === 0 && !helped ? 'first' : helped ? 'helped' : 'second'); return; }
    misses += 1;
    misconception = f.misconception ?? misconception;
    if (i !== undefined) { choiceBtns[i].disabled = true; choiceBtns[i].classList.add('wrong'); }
    const said = typed ? r.text!.trim() : p.choices[i!].label;
    if (misses >= 2) { finish('missed', `✗ You answered ${said}. ${f.message}`); return; }
    missed = said;
    remember();
    const lines = [`You answered ${said}.`, f.message, 'Try once more.'];
    feedback.replaceChildren(h('p', { class: 'miss' }, '✗ ', ...rich(lines.join(' '))), speaker(() => lines.join(' '), 'Read this aloud'));
    entry?.clear();
  }

  function finish(outcome: Outcome, lastWrong?: string): void {
    settled = true;
    const paid = payout(o.reward, outcome);
    const note = o.settle(outcome, paid, misconception, picked) || '';
    remember(true);
    const reward = o.rewardLine(paid, outcome);
    right.hidden = true;
    buttons.hidden = true;
    calcEl?.remove();
    helpBox.hidden = true;
    if (answerRow) answerRow.hidden = true;
    let lines: string[];
    if (outcome === 'missed') {
      const m = modelFor(p);
      lines = [lastWrong ?? '', 'Here’s the whole problem, worked out:'].filter(Boolean);
      feedback.replaceChildren(h('div', { class: 'result' },
        ...lines.map((l, i) => h('p', { class: i === 0 && lastWrong ? 'miss' : '' }, ...rich(l))),
        h('div', { class: 'helprow' }, steps(p.worked), picture(m, 'small')),
        h('p', { class: 'pay' }, `${o.payIcon ?? '🪙'} `, ...mathText(reward)),
        note ? h('p', { class: 'grew' }, note) : null));
      lines = [...lines, ...p.worked, m?.caption ?? '', reward, note];
    } else {
      lines = [p.why, reward, note].filter(Boolean);
      feedback.replaceChildren(h('div', { class: 'result' },
        h('p', { class: 'ok' }, '✓ ', ...rich(p.why)),
        h('p', { class: 'pay' }, `${o.payIcon ?? '🪙'} `, ...mathText(reward)),
        note ? h('p', { class: 'grew' }, note) : null));
    }
    // Continue ignores presses for a moment, so the key that checked the answer can't also skip this screen.
    const shownAt = performance.now();
    const go = h('button', { class: 'go big', type: 'button', on: { click: () => { if (performance.now() - shownAt > 350) o.next(); } } }, 'Continue ▶');
    feedback.append(h('div', { class: 'cardbtns' }, speaker(() => lines.join(' '), 'Read this aloud'), go));
    setTimeout(() => go.focus(), 0);
  }

  // ---- back on a card left earlier today: its miss and its help are still there
  if (misses) {
    const back = `You tried ${missed} before. One more try.`;
    feedback.replaceChildren(h('p', { class: 'miss' }, '↩ ', ...rich(back)), speaker(() => back, 'Read this aloud'));
    const k = typed ? -1 : p.choices.findIndex((c) => c.label === missed);
    if (k >= 0) { choiceBtns[k].disabled = true; choiceBtns[k].classList.add('wrong'); }
  }
  if (o.tried?.helped && !o.tried.done) { helped = true; help(); }

  // ---- ★ a worked example first, on a new rung, with its picture
  if (o.example) {
    const ex = o.example, m = modelFor(ex);
    const exLines = () => `A new kind of problem. Here's one worked out first. ${ex.say} ${ex.worked.join(' ')} ${m ? m.caption : ''} The answer: ${ex.answer.say}.`;
    const panel = h('div', { class: 'example' },
      h('p', { class: 'star' }, '★ A new kind of problem. Here’s one worked out first.', speaker(exLines, 'Read the example aloud')),
      h('p', { class: 'ask' }, ...rich(ex.ask)),
      h('div', { class: 'exrow' }, steps(ex.worked), picture(m)),
      h('p', { class: 'ok' }, '✓ The answer: ', ...rich(ex.answer.display)),
      h('div', { class: 'cardbtns' },
        h('button', { class: 'go big', type: 'button', on: { click: () => { panel.remove(); main.hidden = false; right.hidden = false; (entry ?? { focus: () => choiceBtns[0].focus() }).focus(); } } }, 'Now try yours ▶'),
        o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, o.laterLabel ?? '🕒 Not now') : null));
    main.hidden = true;
    right.hidden = true;
    body.insertBefore(panel, main);
  } else {
    setTimeout(() => (entry ? entry.focus() : choiceBtns[0]?.focus()), 0);
  }
  if (o.autoRead) setTimeout(() => say(o.example ? `A new kind of problem. Here's one worked out first. ${o.example.say} ${o.example.worked.join(' ')}` : sayAsk()), 400);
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
  const side = h('div', { class: 'advisor' },
    courtPortrait(o.advisor, 196, ADVISOR_NAME[o.advisor]),
    h('b', { class: 'who' }, ADVISOR_NAME[o.advisor]),
    h('div', { class: 'bubble' }, h('span', null, o.line), speaker(() => `${ADVISOR_NAME[o.advisor]} says: ${o.line}`, `Read what ${ADVISOR_NAME[o.advisor]} says`)));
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
  const news = o.news?.length ? h('ul', { class: 'news' }, ...o.news.map((n) => h('li', null, ...mathText(n)))) : null;
  const wrap = h('div', { class: 'cardwrap2' }, h('div', { class: 'cardtop' }, h('h2', { class: 'cardhead' }, o.heading), news), body);
  const hook = testHook();
  if (hook) hook.reading = { id: it.id, right: it.choices.findIndex((c) => c.correct), order: o.order };

  function help(): void {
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
    const shown = outcome === 'missed' ? [`✗ ${lastWrong}`, `The sentence that proves it: “${it.choices[k].text}”`, it.why.replace(/^Yes: /, '')] : [it.why];
    feedback.replaceChildren(h('div', { class: 'result' },
      ...shown.map((l, i) => h('p', { class: outcome === 'missed' ? (i === 0 ? 'miss' : '') : 'ok' }, outcome === 'missed' ? '' : '✓ ', l)),
      h('p', { class: 'pay' }, '🧔 ', result)));
    const shownAt = performance.now();
    const go = h('button', { class: 'go big', type: 'button', on: { click: () => { if (performance.now() - shownAt > 350) o.next(); } } }, 'Continue ▶');
    feedback.append(h('div', { class: 'cardbtns' }, speaker(() => [...shown, result].join(' '), 'Read this aloud'), go));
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
