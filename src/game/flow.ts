/**
 * Verde · Ms. Bohman's "Which Operation Do I Use?" flowchart, for one story (M3k; no screen code: flowview.ts draws it).
 *
 * [Sean 12/24, 4:27 PM: "Make sure the hints for those are clear, concrete, and help students connect back to Ms. Bohman's
 * flowchart."] When 💡 opens on a fraction story, or a miss does, the student answers the chart's own two questions about *this*
 * story, one tap each, and the chart lands on the operation: "Do you know the TOTAL?" and "Do you have equal parts/groups?"
 * Every answer gets one line back about the story's own things. A wrong tap costs nothing and says what to look at.
 *
 * **One question comes first when a fraction could be either kind of number:** "What is the 2/5 a part of?" The class already
 * asks a question ahead of the chart ("Are you comparing two amounts? The bigger one is the TOTAL"), and this one sits in the
 * same spot. Without it, the chart misleads: for 2/5 of a 5/6-yard rope, a student can fairly say "Yes, I know the total, and
 * yes, equal parts," and land on Divide, which finds only one part.
 *
 * **Then a part of something multiplies because it's equal groups of fifths (M3m)** [Sean 12/25: "We ran into this already in
 * class with multiplying by decimals. The solve is what's already there: it's equal groups of hundredths, tenths, fifths, etc."].
 * So the chart's own second question gets the class's own answer, and nothing else here calls the rope a "group."
 */
import { Q } from '../math/rational';
import type { Problem } from '../math/problem';
import type { About } from './fractales';
import { intWords, pieceNames } from '../math/words';

export type AskId = 'of' | 'total' | 'equal';
export interface FlowAsk { id: AskId; q: string; options: [string, string]; right: 0 | 1; yes: string; no: string } // yes: the reply to the right tap; no: to the other one
export interface Flow { asks: FlowAsk[]; op: '+' | '−' | '×' | '÷'; a: string; b: string; done: string; setup: string }

const TOTAL = 'Do you know the TOTAL?', EQUAL = 'Do you have equal parts/groups?';
const yesNo = (id: AskId, q: string, right: boolean, yes: string, no: string): FlowAsk => ({ id, q, options: ['Yes', 'No'], right: right ? 0 : 1, yes, no });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** "fifths", for 2/5: what the equal groups are when a story asks for part of something. */
export const groupsOf = (a: string): string => pieceNames(Number(a.split('/')[1]))[1];
export const OP_NAME: Record<Flow['op'], string> = { '+': 'Add', '−': 'Subtract', '×': 'Multiply', '÷': 'Divide' };

/** The chart for one story, or null for the problems that have none. `ua` and `ub` are the units the story measures its numbers in. */
export function flowOf(p: Problem, on: string, ua: string | undefined, ub: string | undefined, about: About | undefined, measured: (x: string, unit: string) => string): Flow | null {
  if (p.skill !== 'fword' && p.skill !== 'udiv') return null;
  const [a, b] = p.spec.args, A = ua ? measured(a, ua) : a, B = ub ? measured(b, ub) : b, asked = p.rung === 2 || p.rung === 4 || p.rung === 1; // steps with a plain fraction, which could be part of the thing or of a unit
  const make = (op: Flow['op'], asks: (FlowAsk | null)[], done: string, setup: string, x = a, y = b): Flow => ({ op, asks: asks.filter((q): q is FlowAsk => !!q), done, setup: `${setup} ${OP_NAME[op]}: ${x} ${op} ${y}.`, a: x, b: y });
  if (p.skill === 'fword') {
    const thing = about?.whole ?? '', it = about?.it ?? 'it', are = it === 'them' ? 'are' : 'is', [s, m] = a.split('/').map(Number);
    if (on === 'of') return make('×', [
      { id: 'of', q: `What is the ${a} a part of?`, options: [thing, `1 ${about!.unit}`], right: 0, yes: `Yes, ${a} of ${thing}. All of ${thing} ${are} ${B}.`, no: `Look again: the story says ${a} of ${it}, and that means ${thing}. All of ${thing} ${are} ${B}.` },
      yesNo('total', TOTAL, false, `Right, not yet. You know all of ${thing}. You need just ${a} of ${it}.`, `Not yet. ${cap(B)} is all of ${thing}, and the story asks for just ${a} of ${it}.`),
      yesNo('equal', EQUAL, true, ...[`Yes, equal groups of ${groupsOf(a)}. `, `You do: equal groups of ${groupsOf(a)}. `].map((x) => `${x}${cap(intWords(m))} ${groupsOf(a)} make all of ${thing}, and you need ${intWords(s)}.`) as [string, string]),
    ], 'The part you need × all of it.', `You need ${a} of ${thing}: equal groups of ${groupsOf(a)}.`);
    if (on === 'left') return make('−', [
      asked ? { id: 'of', q: `What is the ${b} a part of?`, options: [thing, `1 ${about!.unit}`], right: 1, yes: `Yes, ${b} of 1 ${about!.unit}. It’s an amount by itself, not a part of ${thing}.`, no: `Look again: the story says ${B}. That’s an amount by itself, not a part of ${thing}.` } : null,
      yesNo('total', TOTAL, true, `Yes. ${cap(thing)}, ${A}, ${are} the total.`, `You do: ${thing} ${are} the total, ${A}.`),
      yesNo('equal', EQUAL, false, 'Right. One part goes and one part stays, and nothing says they’re equal.', 'Not here. One part goes and one part stays, and nothing says they’re equal.'),
    ], 'The TOTAL − the part you know.', 'You know the total, and you need one part of it.');
    if (on === 'join') return make('+', [
      yesNo('total', TOTAL, false, 'Right, not yet. You know the two parts, and you need the total.', `Not yet. ${cap(A)} and ${B} are the two parts. You need the total of both.`),
      yesNo('equal', EQUAL, false, `Right. One part is ${a}, and the other is ${b}.`, `Not here. One part is ${a}, and the other is ${b}. They aren’t equal.`),
    ], 'One part + the other part.', 'You need the total, and these aren’t equal groups.');
    return make('×', groups(a, B), 'How many groups × the size of 1 group.', 'You need the total of equal groups.');
  }
  if (on === 'match') return null; // the three stories are the question
  const first = 'The TOTAL comes first.', know = 'You know the total, and it’s in equal parts. The total comes first.';
  if (on === 'fit') return make('÷', [yesNo('total', TOTAL, true, `Yes. The story starts with the total: ${A}.`, `You do: the story starts with the total, ${A}.`), yesNo('equal', EQUAL, true, `Yes. Every part is the same size: ${B}.`, `You do: every part is the same size, ${B}.`)], first, know);
  if (on === 'deal') return make('÷', [yesNo('total', TOTAL, true, `Yes. The total is just ${A}.`, `You do: all there is to share is ${A}. That’s the total.`), yesNo('equal', EQUAL, true, `Yes. It makes ${b} equal parts.`, `You do: it makes ${b} equal parts.`)], first, know);
  if (on === 'size') return make('÷', [yesNo('total', TOTAL, true, `Yes. The total is ${A}.`, `You do: the total is ${A}.`), yesNo('equal', EQUAL, true, `Yes. It makes ${b} equal parts.`, `You do: it makes ${b} equal parts.`)], first, know);
  if (on === 'start') return make('×', [yesNo('total', TOTAL, false, 'Right, not yet. You know 1 share, and you need what they all came from.', `Not yet. ${cap(B)} is just 1 share. You need what they all came from.`), yesNo('equal', EQUAL, true, `Yes. There are ${a} equal shares, each ${B}.`, `You do: ${a} equal shares, each ${B}.`)], 'How many shares × the size of 1 share.', 'You need the total of equal shares.');
  return make('×', groups(a, B), 'How many groups × the size of 1 group.', 'You need the total of equal groups.');
}
const groups = (a: string, B: string): FlowAsk[] => [
  yesNo('total', TOTAL, false, `Right, not yet. You know 1 group, and you need the total of ${a} groups.`, `Not yet. ${cap(B)} is just 1 group. You need the total of ${a} groups.`),
  yesNo('equal', EQUAL, true, `Yes. There are ${a} groups, and each one is ${B}.`, `You do: ${a} groups, and each one is ${B}.`)];

/** Whether an answer is what a different operation gives with the story's two numbers: the choice went wrong, not the working out. */
export function pickedOther(f: Flow, said: string): boolean {
  const v = Q.parse(said), x = Q.parse(f.a)!, y = Q.parse(f.b)!;
  if (!v || v.n <= 0) return false;
  const gap = x.gt(y) ? x.sub(y) : y.sub(x), gives: Record<Flow['op'], Q[]> = { '+': [x.add(y)], '−': [gap], '×': [x.mul(y)], '÷': [x.div(y), y.div(x)] };
  return !gives[f.op].some((q) => q.eq(v)) && (Object.keys(gives) as Flow['op'][]).some((op) => op !== f.op && gives[op].some((q) => q.eq(v)));
}
