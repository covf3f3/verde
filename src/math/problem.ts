/**
 * A Verde math problem, before the game dresses it in a story (Hank's deal, the granary foundation...).
 * The game decides how to show it: typed entry for careful computing in the city,
 * choice cards for quick reasoning in battle.
 */
import { Q } from './rational';

export type SkillId = 'pv' | 'p10' | 'read' | 'cmp' | 'round' | 'addsub' | 'mulw' | 'divd' | 'fadd' | 'fest' | 'share' | 'fmul' | 'farea';
export type Entry = 'number' | 'fraction' | 'choice';
export type ModelKind =
  | 'place-value-chart' | 'coins' | 'number-line' | 'hundredths-grid' | 'area-model' | 'fraction-bars' | 'benchmark-line' | 'fair-shares'
  | 'piece-bars' | 'part-bar' | 'tiles' | 'area-parts';

export interface Choice {
  label: string; // on screen
  say: string; // read aloud
  value?: string; // exact value as "n/d", when the choice is a number
  correct: boolean;
  misconception?: string; // id in MISCONCEPTIONS (wrong choices only)
  explain: string; // what this choice shows, in plain words, with the real numbers
}

/**
 * A wrong answer the engine can recognize when it's typed: every named misconception that fits this
 * problem, not only the three that fit on a choice card (M2m) [Sean 12/22: "the math engine would also
 * recognize if students are using one of the common misconceptions"].
 */
export interface Trap {
  value: string; // exact, as "n/d"
  misconception: string;
  explain: string; // what this answer shows, never the right answer
}

/** Machine-readable statement of the problem, re-solved independently by tools/verify/verify_math.py. */
export interface Spec {
  op: string;
  args: string[];
  expect: string;
}

export interface Problem {
  id: string;
  skill: SkillId;
  rung: number;
  standard: string;
  ask: string;
  say: string;
  entry: Entry;
  answer: { value?: string; index?: number; display: string; say: string };
  choices: Choice[];
  traps?: Trap[]; // typed problems only
  spec: Spec;
  worked: string[]; // worked example, step by step (the ★ support)
  why: string; // shown when correct: repeats the answer and names the reasoning
  model: { kind: ModelKind; data: Record<string, unknown> };
  ballpark?: [number, number]; // the two whole numbers the answer sits between (Foresight)
}

export interface Response {
  choice?: number;
  text?: string;
}

export interface Feedback {
  correct: boolean;
  readable: boolean;
  message: string;
  misconception?: string;
  showModel: boolean;
}

const UNREADABLE = 'That isn\u2019t a number I can read. Try a form like 4.75, 3/4 or 2 1/4.';

export function evaluate(p: Problem, r: Response): Feedback {
  if (r.choice !== undefined) {
    const c = p.choices[r.choice];
    if (!c) return { correct: false, readable: false, message: 'Pick one of the choices.', showModel: false };
    if (c.correct) return { correct: true, readable: true, message: p.why, showModel: false };
    return { correct: false, readable: true, message: c.explain, misconception: c.misconception, showModel: true };
  }
  const q = Q.parse(r.text ?? '');
  if (!q) return { correct: false, readable: false, message: UNREADABLE, showModel: false };
  if (p.answer.value === undefined) return { correct: false, readable: false, message: 'Pick one of the choices.', showModel: false };
  const answer = Q.fromJSON(p.answer.value);
  if (q.eq(answer)) return { correct: true, readable: true, message: p.why, showModel: false };
  const match = p.traps?.find((t) => Q.fromJSON(t.value).eq(q)) ?? p.choices.find((c) => !c.correct && c.value !== undefined && Q.fromJSON(c.value).eq(q));
  if (match) return { correct: false, readable: true, message: match.explain, misconception: match.misconception, showModel: true };
  const hint = p.ballpark
    ? ` The answer is between ${p.ballpark[0]} and ${p.ballpark[1]}. Check yours against that, or open the model.`
    : ' Open the model to check it step by step.';
  return { correct: false, readable: true, message: 'Not this time.' + hint, showModel: true };
}
