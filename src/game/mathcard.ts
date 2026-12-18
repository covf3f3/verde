/**
 * Verde · the math card: one math move, brought by an advisor.
 *
 * - City moves are careful computing, so number answers are typed (keyboard or the keypad), and
 *   only problems that are choices by nature (comparing, reading a number) show choice buttons.
 * - Two tries. A miss shows what that answer means, never the right answer. After two misses the
 *   card walks through the whole problem and still pays half (math never locks anyone out).
 * - 💡 "Help me start" shows every step but the last. A right answer after help pays in full and
 *   leaves the ladder where it is (help is never punished).
 * - ★ The first problem on a new rung starts with a different problem from that rung, worked out.
 * No timer, no filler praise: a right answer gets the problem's own "why" line.
 */
import { h } from './dom';
import { courtPortrait } from './art';
import { speaker, testHook } from './ui';
import { evaluate, type Problem } from '../math/problem';
import type { Outcome } from '../math/ladder';
import type { Q } from '../math/rational';
import { ADVISOR_NAME, payout, type Advisor } from './mathmove';

export interface CardOpts {
  advisor: Advisor;
  line: string; // what the advisor says first
  heading: string; // e.g. "☀️ Day 4 · Rusty's report"
  news?: string[]; // the morning's news, above the problem
  story?: string; // a story line that sets up the numbers (taxes)
  problem: Problem;
  example?: Problem | null; // ★ shown first on a new rung
  reward: Q; // full value of the move
  rewardLine: (paid: Q, outcome: Outcome) => string;
  later?: () => void; // "Not now"
  /** Called once, when the move is settled. Save the realm here. Returns an extra note to show (a plant grew). */
  settle: (outcome: Outcome, paid: Q, misconception?: string) => string | void;
  next: () => void; // Continue, after the move is settled
}

/** The engine's feedback can point to the Show-me model, which the city card doesn't have yet; point to help instead. */
function noModel(msg: string): string {
  return msg.replace(' Check yours against that, or open the model.', ' Check yours against that.').replace(' Open the model to check it step by step.', ' 💡 Help me start can show the first steps.');
}

export function mathCard(o: CardOpts): HTMLElement {
  const p = o.problem;
  const hook = testHook();
  if (hook) hook.problem = p;
  let misses = 0, helped = false, settled = false, misconception: string | undefined;

  const typed = p.entry !== 'choice';
  const fullAsk = () => [o.story, p.ask].filter(Boolean).join(' ');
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
  const input = h('input', { class: 'answer', type: 'text', inputmode: p.entry === 'number' ? 'decimal' : 'text', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your answer', maxlength: 14 });
  const check = h('button', { class: 'go big', type: 'button', on: { click: () => tryAnswer({ text: input.value }) } }, '✔ Check');
  const helpBtn = h('button', { class: 'quiet', type: 'button', on: { click: () => help() } }, '💡 Help me start');
  const laterBtn = o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, '🕒 Not now') : null;
  input.addEventListener('input', () => {
    const clean = input.value.replace(p.entry === 'fraction' ? /[^0-9./ ]/g : /[^0-9.,]/g, '');
    if (clean !== input.value) input.value = clean;
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryAnswer({ text: input.value }); });

  const keys = p.entry === 'fraction' ? ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '/', '⌫', 'space'] : ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '⌫'];
  const keypad = h('div', { class: `keypad ${p.entry}`, role: 'group', 'aria-label': 'Number keys' }, ...keys.map((k) => h('button', {
    type: 'button', class: `key ${k === 'space' ? 'wide' : ''}`, 'aria-label': k === '⌫' ? 'Erase' : k === 'space' ? 'Space, for a mixed number' : k === '.' ? 'Decimal point' : k === '/' ? 'Fraction bar' : k,
    on: { click: () => { input.value = k === '⌫' ? input.value.slice(0, -1) : (input.value + (k === 'space' ? ' ' : k)).slice(0, 14); input.focus(); } },
  }, k === 'space' ? '␣ space' : k)));

  const choiceBtns = p.choices.map((c, i) => h('button', { type: 'button', class: 'choice', on: { click: () => tryAnswer({ choice: i }, i) } }, c.label));
  const choiceList = h('div', { class: 'choices', role: 'group', 'aria-label': 'Choices' }, ...choiceBtns);

  const askLine = h('div', { class: 'ask' }, h('span', null, p.ask), speaker(sayAsk, 'Read the problem aloud'));
  const answerRow = typed ? h('div', { class: 'answerrow' }, input, check) : null;
  const buttons = h('div', { class: 'cardbtns' }, helpBtn, laterBtn);
  const main = h('div', { class: 'main' },
    o.story ? h('p', { class: 'story' }, o.story) : null,
    askLine, answerRow, buttons, helpBox, feedback);
  const right = h('div', { class: 'cardside' }, typed ? keypad : choiceList);

  const body = h('div', { class: 'card' }, side, main, right);
  const news = o.news?.length ? h('ul', { class: 'news' }, ...o.news.map((n) => h('li', null, n))) : null;
  const wrap = h('div', { class: 'cardwrap2' }, h('div', { class: 'cardtop' }, h('h2', { class: 'cardhead' }, o.heading), news), body);

  function help(): void {
    helped = true;
    helpBtn.disabled = true;
    const steps = p.worked.slice(0, -1);
    helpBox.hidden = false;
    helpBox.replaceChildren(h('b', null, '💡 Here’s how to start. The last step is yours.'),
      h('ol', null, ...steps.map((s) => h('li', null, s))), speaker(() => `Here's how to start. ${steps.join(' ')} The last step is yours.`, 'Read the help aloud'));
  }

  function tryAnswer(r: { text?: string; choice?: number }, i?: number): void {
    if (settled) return;
    if (typed && !(r.text ?? '').trim()) { feedback.replaceChildren(h('p', null, 'Type your answer first, then press Check.')); input.focus(); return; }
    const raw = evaluate(p, r);
    const f = { ...raw, message: noModel(raw.message) };
    if (!f.readable) { feedback.replaceChildren(h('p', { class: 'miss' }, '⚠ ', f.message)); input.focus(); return; }
    if (f.correct) { finish(misses === 0 && !helped ? 'first' : helped ? 'helped' : 'second'); return; }
    misses += 1;
    misconception = f.misconception ?? misconception;
    if (i !== undefined) { choiceBtns[i].disabled = true; choiceBtns[i].classList.add('wrong'); }
    const said = typed ? r.text!.trim() : p.choices[i!].label;
    if (misses >= 2) { finish('missed', `✗ You answered ${said}. ${f.message}`); return; }
    const lines = [`You answered ${said}.`, f.message, 'Try once more.'];
    feedback.replaceChildren(h('p', { class: 'miss' }, '✗ ', lines.join(' ')), speaker(() => lines.join(' '), 'Read this aloud'));
    if (typed) { input.select(); input.focus(); }
  }

  function finish(outcome: Outcome, lastWrong?: string): void {
    settled = true;
    const paid = payout(o.reward, outcome);
    const note = o.settle(outcome, paid, misconception) || '';
    const reward = o.rewardLine(paid, outcome);
    right.hidden = true;
    buttons.hidden = true;
    helpBox.hidden = true;
    if (answerRow) answerRow.hidden = true;
    let lines: string[];
    if (outcome === 'missed') {
      lines = [lastWrong ?? '', 'Here’s the whole problem, worked out:'].filter(Boolean);
      feedback.replaceChildren(h('div', { class: 'result' },
        ...lines.map((l, i) => h('p', { class: i === 0 && lastWrong ? 'miss' : '' }, l)),
        h('ol', { class: 'worked' }, ...p.worked.map((s) => h('li', null, s))),
        h('p', { class: 'pay' }, '🪙 ', reward),
        note ? h('p', { class: 'grew' }, note) : null));
      lines = [...lines, ...p.worked, reward, note];
    } else {
      lines = [p.why, reward, note].filter(Boolean);
      feedback.replaceChildren(h('div', { class: 'result' },
        h('p', { class: 'ok' }, '✓ ', p.why),
        h('p', { class: 'pay' }, '🪙 ', reward),
        note ? h('p', { class: 'grew' }, note) : null));
    }
    const go = h('button', { class: 'go big', type: 'button', on: { click: () => o.next() } }, 'Continue ▶');
    feedback.append(h('div', { class: 'cardbtns' }, speaker(() => lines.join(' '), 'Read this aloud'), go));
    go.focus();
  }

  // ---- ★ a worked example first, on a new rung
  if (o.example) {
    const ex = o.example;
    const exLines = () => `A new kind of problem. Here's one worked out first. ${ex.say} ${ex.worked.join(' ')} ${ex.why}`;
    const panel = h('div', { class: 'example' },
      h('p', { class: 'star' }, '★ A new kind of problem. Here’s one worked out first.', speaker(exLines, 'Read the example aloud')),
      h('p', { class: 'ask' }, ex.ask),
      h('ol', { class: 'worked' }, ...ex.worked.map((s) => h('li', null, s))),
      h('p', { class: 'ok' }, '✓ ', ex.why),
      h('div', { class: 'cardbtns' },
        h('button', { class: 'go big', type: 'button', on: { click: () => { panel.remove(); main.hidden = false; right.hidden = false; (typed ? input : choiceBtns[0]).focus(); } } }, 'Now try yours ▶'),
        o.later ? h('button', { class: 'quiet', type: 'button', on: { click: () => o.later!() } }, '🕒 Not now') : null));
    main.hidden = true;
    right.hidden = true;
    body.insertBefore(panel, main);
  } else {
    setTimeout(() => (typed ? input : choiceBtns[0])?.focus(), 0);
  }
  return wrap;
}
