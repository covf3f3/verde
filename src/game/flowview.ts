/**
 * Verde · how the flowchart looks on a card (M3k; what it says: flow.ts).
 *
 * One question at a time, in the class chart's own colors: pink for the total, orange for equal parts, then the operation in its
 * color. The student taps an answer, reads one line about this story, and goes on. When the chart lands, it folds into one strip,
 * so the working-out steps have room. A student who already used the right operation sees only the strip.
 */
import { h } from './dom';
import { rich } from './fracs';
import { OP_NAME, type AskId, type Flow } from './flow';
import { OP_COLOR } from './models';
import { KINDS, type KindId } from './plans';
import { shapeSvg } from './shapes';
import { woodKnock, woodPick, woodSnap } from './sfx';

const answered = (f: Flow, id: AskId): string => { const q = f.asks.find((x) => x.id === id)!; return q.options[q.right]; };
const SHORT: Record<AskId, string> = { of: '', total: 'TOTAL?', equal: 'Equal parts?' };

/** The chart, finished: every answer, and the operation it lands on. */
export function flowStrip(f: Flow, shape?: KindId | null): HTMLElement {
  return h('div', { class: 'flowstrip' },
    ...f.asks.map((q) => h('span', { class: `fcbit ${q.id}` }, ...rich(q.id === 'of' ? q.q.replace('What is the ', '').replace(' a part of?', ' of') : SHORT[q.id]), ' ', h('b', null, answered(f, q.id)))),
    h('span', { class: 'fcarrow', 'aria-hidden': 'true' }, '➜'), opTile(f, shape));
}
/** The operation it lands on, with the shape it makes in this story (M4e) [Sean 12/30: "The helps should emphasize the connection between the operations and the shapes of the problems"]. */
const opTile = (f: Flow, shape?: KindId | null) => h('span', { class: 'fcop', style: `--op:${OP_COLOR[f.op]}` }, shape && KINDS[shape].op === f.op ? shapeIcon(shape) : null, h('b', null, `${f.op} ${OP_NAME[f.op]}`), h('span', null, ...rich(`${f.a} ${f.op} ${f.b}`)));
/** A shape small enough for a line of words. */
export function shapeIcon(kind: KindId): HTMLElement { const e = h('span', { class: 'shapeicon', role: 'img', 'aria-label': `The shape of ${KINDS[kind].name}` }); e.innerHTML = shapeSvg(kind); return e; }
export const flowWords = (f: Flow): string => `${f.asks.map((q) => `${q.q} ${answered(f, q.id)}.`).join(' ')} So ${OP_NAME[f.op].toLowerCase()}: ${f.a} ${f.op} ${f.b}. ${f.done}`;

/** The chart to answer. `done` runs once, after the last question, with the strip in its place. */
export function flowChart(f: Flow, on: { shape?: KindId | null; tap: (id: AskId, right: boolean) => void; done: () => void }): { el: HTMLElement; words: () => string } {
  const el = h('div', { class: 'flowchart', role: 'group', 'aria-label': 'Which operation do I use?' });
  let k = 0, last = '';
  const now = () => f.asks[k];
  function draw(): void {
    const q = now(), past = f.asks.slice(0, k);
    el.replaceChildren(
      ...(past.length ? [h('div', { class: 'flowstrip small' }, ...past.map((x) => h('span', { class: `fcbit ${x.id}` }, ...rich(x.id === 'of' ? x.q.replace('What is the ', '').replace(' a part of?', ' of') : SHORT[x.id]), ' ', h('b', null, answered(f, x.id)))))] : []),
      ...(last ? [h('p', { class: 'fcsay', role: 'status' }, ...rich(last))] : []),
      h('div', { class: `fcask ${q.id}` }, h('b', null, ...rich(q.q)),
        h('span', { class: 'fcans' }, ...q.options.map((x, j) => h('button', { type: 'button', class: 'fcbtn', on: { click: () => answer(j) } }, ...rich(x))))),
    );
  }
  function answer(j: number): void {
    const q = now(), right = j === q.right;
    on.tap(q.id, right);
    if (!right) woodKnock(); else if (k + 1 < f.asks.length) woodPick(); else woodSnap(); // the same wooden pieces as a story's plan (M4d)
    last = right ? q.yes : q.no;
    k += 1;
    if (k < f.asks.length) { draw(); (el.querySelector('.fcbtn') as HTMLElement | null)?.focus(); return; }
    el.replaceChildren(flowStrip(f, on.shape), h('p', { class: 'fcsay', role: 'status' }, ...rich(last)));
    el.classList.add('landed');
    on.done();
  }
  draw();
  return { el, words: () => (k < f.asks.length ? `${last ? `${last} ` : 'Use the flowchart. '}${now().q} ${now().options.join(', or ')}?` : `${last} ${flowWords(f)}`) };
}
