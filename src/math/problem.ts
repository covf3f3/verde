/**
 * A Verde math problem, before the game dresses it in a story (Hank's deal, the granary foundation...).
 * The game decides how to show it: typed entry for careful computing in the city,
 * choice cards for quick reasoning in battle.
 */
import { Q } from './rational';

export type SkillId = 'pv' | 'p10' | 'read' | 'cmp' | 'round' | 'addsub' | 'mulw' | 'divd' | 'fadd' | 'fest' | 'share' | 'fmul' | 'farea' | 'scale' | 'fword' | 'udiv';
export type Entry = 'number' | 'fraction' | 'choice' | 'sort';
export type ModelKind =
  | 'place-value-chart' | 'coins' | 'number-line' | 'hundredths-grid' | 'area-model' | 'fraction-bars' | 'benchmark-line' | 'fair-shares'
  | 'piece-bars' | 'part-bar' | 'tiles' | 'area-parts' | 'stretch-bars' | 'story-bars';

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

/**
 * Three cards to put in lanes, all three right (scaling, KY.5.NF.5) [Sean 12/24: "Ladder looks good for scaling"]. Nothing is
 * worked out or typed, and three cards at once keep a second try from passing by elimination, which comparing's two choices allow.
 */
export interface SortCard {
  label: string; // "5/6 × 12", or on the last step "A little less"
  say: string;
  lane: number; // where it goes
  wrong: string[]; // what putting it in each lane shows, never the right lane ('' for the right one)
}
export interface Sort {
  lanes: { label: string; short: string; say: string }[]; // short: "less", for "5/6 × 12 is less"
  cards: SortCard[];
  brief: string; // the three cards on one line, for the records
  say: string; // the question without its cards (Problem.say has both)
  /** The ideas that could show here: for each one, the lanes it would choose for each card. */
  ideas: { id: string; lanes: number[][] }[];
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
  sort?: Sort; // a 'sort' problem's cards and lanes
}

export interface Response {
  choice?: number;
  text?: string;
  lanes?: (number | null)[]; // a sort: the lane each card is in
}

export interface Feedback {
  correct: boolean;
  readable: boolean;
  message: string;
  misconception?: string;
  showModel: boolean;
  off?: number[]; // a sort: the cards that aren't in their lane
}

const UNREADABLE = 'That isn\u2019t a number I can read. Try a form like 4.75, 3/4 or 2 1/4.';

/** A sort: all three cards have to be in their lanes. A miss says how many are, and asks about the first one that isn't. */
function sorted(p: Problem, at: (number | null)[]): Feedback {
  const { cards, ideas } = p.sort!;
  if (cards.some((_, k) => at[k] === null || at[k] === undefined)) return { correct: false, readable: false, message: 'Put all three cards in a lane first.', showModel: false };
  const off = cards.map((_, k) => k).filter((k) => at[k] !== cards[k].lane);
  if (!off.length) return { correct: true, readable: true, message: p.why, showModel: false };
  // An idea fits only when it would put every card just where the student did.
  const idea = ideas.find((x) => cards.every((_, k) => x.lanes[k].includes(at[k]!)))?.id;
  return { correct: false, readable: true, message: cards[off[0]].wrong[at[off[0]]!], showModel: true, off, ...(idea ? { misconception: idea } : {}) };
}

export function evaluate(p: Problem, r: Response): Feedback {
  if (p.sort) return sorted(p, r.lanes ?? []);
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
