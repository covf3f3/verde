/**
 * Verde · story plans: choosing the operation, as a skill of its own (M4d; no screen code: planview.ts draws it).
 *
 * [Sean 12/30, 10:00 AM: "the build a story is the best of the three as the primary framework, but it could mix in models with words,
 * so sometimes the correct choice is a model, sometimes it's a sentence stem, then students put the numbers in the correct spots… there
 * could be a quick choose the operation component at the beginning that's tracked separately from actually solving the problem"; "operation
 * ID is a classwide weakness that we've been wanting to find ways to address"].
 *
 * Before a story is solved, the student picks what tells it (a picture or a sentence), then puts the story's two numbers in their spots.
 * The class chart's two questions slip when a number is less than 1 (for 2/3 of a 9-yard rope, the total is known and the parts are
 * equal, so the chart says Divide), so this is one decision instead: which kind of story is it?
 *
 *   - **Every wrong choice uses a different operation.** Taking away and comparing both subtract, so they never stand side by side, and
 *     nobody is marked wrong for a plan that works.
 *   - **Never key words.** "Of" is in stories of every kind here, on purpose: students read it as times, minus and divide (Prediger).
 *   - **A plan never touches the ladder of the skill being solved,** and it isn't counted as a problem solved: it has a ladder of its own.
 *   - **One warm-up a card:** a plan or a number line, never both.
 */
import { Q } from '../math/rational';
import { rng } from '../math/rng';
import type { Problem } from '../math/problem';
import { recordOn, newSkillState, upNeeds, type Outcome, type SkillState } from '../math/ladder';
import { DEFAULT_PACKS } from '../math/skills';
import { daySeed, openSkills } from './mathmove';
import { tenIn, written, type Words } from './tales';
import { earn, type Realm } from './realm';

export type KindId = 'join' | 'take' | 'comp' | 'group' | 'part' | 'fit' | 'share' | 'area';
export type Op = '+' | '−' | '×' | '÷';
export const OPS: Op[] = ['+', '−', '×', '÷'];
export const OP_WORD: Record<Op, string> = { '+': 'Add', '−': 'Subtract', '×': 'Multiply', '÷': 'Divide' };

export interface Kind {
  name: string;
  line: string; // the story in a student's words
  op: Op;
  spots: [string, string]; // what goes in each spot
  stem: (string | 0 | 1)[]; // the same sentence with its two spots
  miss: string; // a wrong pick of this one: what it would mean here
  swap?: string; // the two numbers traded places; none when either order is right
}
/** [Sean 12/30, 10:00 AM] wrote these sentences, all but the last; his co-teacher has the final say. `area` is Claude's, for two sides of a rectangle. */
export const KINDS: Record<KindId, Kind> = {
  join: { name: 'Join', line: 'Two groups go together. What’s the total?', op: '+', spots: ['one group', 'the other group'], stem: [0, ' and ', 1, ' go together. What’s the total?'],
    miss: 'That one puts two groups together. Does anything get put together in this story?' },
  take: { name: 'Take away', line: 'Some goes. How much is left?', op: '−', spots: ['all of it', 'what goes'], stem: ['Start with ', 0, '. Then ', 1, ' goes. How much is left?'],
    miss: 'In that one, some goes away, and you find what’s left. Does that happen in this story?', swap: 'All of it comes first. Which number is all of it?' },
  comp: { name: 'Compare', line: 'Which is more or less? How much more or less?', op: '−', spots: ['more', 'less'], stem: [0, ' is more, and ', 1, ' is less. How much more?'],
    miss: 'That one puts two amounts side by side to see how far apart they are. Does this story ask that?', swap: 'Which of the two numbers is more?' },
  group: { name: 'Groups', line: 'Equal groups. What’s the total?', op: '×', spots: ['how many groups', 'how much in 1'], stem: [0, ' equal groups, with ', 1, ' in each. What’s the total?'],
    miss: 'That one has equal groups and asks for the total. Read what this story asks for.', swap: 'How many groups are there? How much is in just 1 of them?' },
  part: { name: 'Part of', line: 'Part of one thing. How much is the part?', op: '×', spots: ['the part', 'the whole thing'], stem: ['The part is ', 0, ' of ', 1, '. How much is that?'],
    miss: 'That one takes just part of one thing. Does this story want only a part of something?', swap: 'Which number is the whole thing, and which one is the part you need?' },
  fit: { name: 'Fit', line: 'Equal groups. How many fit?', op: '÷', spots: ['the total', 'how much in 1'], stem: ['The total is ', 0, '. Each equal group is ', 1, '. How many fit?'],
    miss: 'That one counts how many equal groups fit in a total. Is this story counting groups?', swap: 'What’s the total here? How much is just 1 group?' },
  share: { name: 'Share', line: 'Equal groups. How much is 1 of the groups?', op: '÷', spots: ['the total', 'how many groups'], stem: ['The total is ', 0, ', in ', 1, ' equal groups. How much is 1 of the groups?'],
    miss: 'That one splits a total into equal groups to find 1 of them. Is anything split up here?', swap: 'What’s being split up? How many equal groups does it make?' },
  area: { name: 'Area', line: 'A rectangle. How much space does it cover?', op: '×', spots: ['one side', 'the other side'], stem: ['A rectangle is ', 0, ' by ', 1, '. How much space does it cover?'],
    miss: 'That one covers a rectangle. Does this story give you two sides of a rectangle?' },
};
export const KIND_IDS = Object.keys(KINDS) as KindId[];

/* ---------------------------------------------------------------- reading a story */

/** What a story is made of, for its picture: the game's own things, so 3 bundles of logs look like logs. */
export type Stuff = 'wood' | 'stone' | 'coin' | 'food' | 'drink' | 'rope' | 'troops' | 'time' | 'plain';
/** A story's words, with its two numbers lifted out: 0 and 1 are the spots they came from. */
export interface Told { bits: (string | 0 | 1)[]; vals: [string, string] }
export interface Plan { kind: KindId; told: Told; vals: [string, string]; any: boolean; stuff: Stuff; unit: string; equation: string }

const SIGN: Record<string, Op> = { add: '+', sub: '−', mul: '×', div: '÷' };
const size = (x: string): Q => Q.parse(x) ?? Q.int(0);
const MORE = /how (?:many|much) (?:more|longer|higher|heavier|farther|extra)|how many \w+ (?:more|longer|higher|heavier|too short|above|farther)|how much extra/i;
const LEFT = /(?:left|to spare|do they still have|change should you|do you pay|do you get|is left|are still (?:in|wound)|really)\b/i;
const EACH = /each (?:\w+ ){1,3}(?:holds|takes|needs|is|weighs|uses|gets|covers)\b|fills? .* with|how many \w+ (?:does|do|can|will|are) .*(?:fill|make|fit|tie|cut|need|pack)/i;

/** A story with 10, 100 or 1,000 in it: is that how much is in 1 group ("each inch stands for 10 miles"), or how many groups there are? */
const tenInOne = (p: Problem, text: string): boolean => new RegExp(`\\b(?:each|every)\\b[^.?!]*(?<![\\d,.])${esc(tenIn(p))}(?![\\d,.]\\d)`, 'i').test(text);

/** The kind of story this is, or null when it's none of them for certain: then nobody is asked. `kind`: what tales.ts calls it. */
export function kindOf(p: Problem, text: string, kind?: Words['kind']): KindId | null {
  const { op, args: [, b = ''] } = p.spec, last = text.split(/(?<=[.!?”])\s+/).filter((s) => s.includes('?')).at(-1) ?? '';
  if (!SIGN[op] || p.sort || p.entry === 'choice') return null;
  if (op === 'add') return 'join';
  if (op === 'sub') return kind === 'compare' ? 'comp' : MORE.test(last) ? (kind ? 'comp' : null) : LEFT.test(last) ? 'take' : null;
  if (op === 'mul') {
    if (kind === 'area' || p.skill === 'farea' || (p.skill === 'mulw' && / yards by /.test(text))) return 'area';
    if (kind === 'of') return 'part';
    return kind === 'groups' || ['mulw', 'p10'].includes(p.skill) ? 'group' : null;
  }
  if (p.skill === 'share') return 'share';
  if (p.skill === 'udiv') return p.spec.args[0].includes('/') ? 'share' : 'fit';
  if (p.skill === 'p10') return tenInOne(p, text) ? 'fit' : 'share';
  if (p.skill === 'divd') return b.includes('.') ? 'fit' : EACH.test(text) && !/equal|shares?\b|split/i.test(text) ? 'fit' : 'share';
  return null;
}

const esc = (x: string) => x.replace(/[.*+?^$()|[\]\\/{}]/g, '\\$&');
/** Finds the story's two numbers in its words, up to its question. Null when either isn't there exactly once more than it should be. */
export function tellPlain(text: string, vals: [string, string]): Told | null {
  const end = text.lastIndexOf('?');
  if (end < 0) return null;
  const quote = /^[”"]/.test(text.slice(end + 1)) ? 1 : 0, said = text.slice(0, end + 1 + quote);
  const order = vals[0].length >= vals[1].length ? [0, 1] : [1, 0], at: { i: number; k: 0 | 1; n: number }[] = [];
  let left = said;
  for (const k of order as (0 | 1)[]) {
    const m = left.match(new RegExp(`(?<![\\d./,]|\\d )${esc(vals[k])}(?![\\d/]|[.,]\\d| \\d+/)`));
    if (!m || m.index === undefined) return null;
    at.push({ i: m.index, k, n: vals[k].length });
    left = left.slice(0, m.index) + '\u0000'.repeat(vals[k].length) + left.slice(m.index + vals[k].length);
  }
  at.sort((x, y) => x.i - y.i);
  const [f, g] = at;
  return { bits: [said.slice(0, f.i), f.k, said.slice(f.i + f.n, g.i), g.k, said.slice(g.i + g.n)].filter((x) => x !== ''), vals };
}

const STUFF: [Stuff, RegExp][] = [
  ['troops', /\b(strength|soldiers?|scouts?|patrols?|guards?)\b/i], ['coin', /\b(gold|silver|copper|coins?|pays?|costs?|price|toll)\b/i], ['wood', /\b(wood|logs?|planks?|beams?|boards?|sticks?|sawmill)\b/i], ['stone', /\b(stones?|rocks?|bricks?|blocks?|pebbles?|gravel|sand|sandbags?|tiles?)\b/i],
  ['drink', /\b(cups?|quarts?|gallons?|pints?|tea|juice|punch|honey|dew|ink|oil|paint|stew|broth|syrup|stardust|powder|potion|vials?)\b/i], ['rope', /\b(rope|cloth|banner|vine|yarn|ribbon|string|thread|silk|rug)\b/i], ['time', /\b(hours?|minutes?)\b/i],
  ['food', /\b(cheese|corn|pumpkins?|carrots?|potatoes|berries|cakes?|pies?|bread|loaves|food|apples?|beans?|turnips?|crackers?|flour|pepper|seeds?|melons?|beets?|peas|squash|crops|vegetables|nuts|bushels?|baskets?|figs|mint|rice|sugar|eggs)\b/i],
];
export const stuffOf = (text: string): Stuff => STUFF.find(([, re]) => re.test(text))?.[0] ?? 'plain';

/** A card's story as a plan to build, or null when it has none: its words don't ask, or its kind isn't certain. `tail`: a question for a line that only sets the numbers up. */
export function planOf(p: Problem, story: string | undefined, words: Words | null | undefined, tail = ''): Plan | null {
  const { op, args } = p.spec, [a, b0] = args;
  if (!SIGN[op] || !a || !b0) return null;
  if (words?.flow && words.flow.op !== SIGN[op]) return null;
  const text = words?.ask ?? `${story ?? ''}${tail && !(story ?? '').includes('?') ? ` ${tail}` : ''}`, kind = kindOf(p, text, words?.kind);
  if (!kind || KINDS[kind].op !== SIGN[op]) return null;
  const b = p.skill === 'p10' ? tenIn(p) : written(b0), told = tellPlain(text, [written(a), b]);
  if (!told || (p.skill === 'p10' && !/^[\d,]+$/.test(b))) return null;
  const turned = p.skill === 'p10' && kind === 'group' && p.rung > 1 && !tenInOne(p, text); // "each block weighs 4.2 pounds, and there are 100": the ten comes first in the plan
  const vals: [string, string] = turned ? [b, written(a)] : [written(a), b];
  if (turned) told.bits = told.bits.map((x) => (x === 0 ? 1 : x === 1 ? 0 : x));
  if (turned) told.vals = vals;
  const same = vals[0] === vals[1];
  return { kind, told, vals, any: same || !KINDS[kind].swap, stuff: stuffOf(text), unit: words?.unit ?? '', equation: `${written(a)} ${SIGN[op]} ${b}` };
}

/* ---------------------------------------------------------------- the steps */

/** The ladder, for the teacher's view and for Look What I Can Do. A RECOMMENDATION, like every ladder: the order is Sean's call. */
export const PLAN_STEPS: { name: string; can: string; example: string }[] = [
  { name: 'Join, take away, groups and share', can: 'tell if a story joins, takes away, has equal groups, or shares.', example: '“Split 36 eggs into 4 equal baskets” is Share.' },
  { name: 'Compare, fit and area join in', can: 'tell if a story compares, asks how many fit, or covers a rectangle.', example: '“How much longer is the red cloth?” is Compare.' },
  { name: 'Numbers less than 1', can: 'plan a story when a number is less than 1.', example: '“Fill 1/4-cup vials from 3 cups” is still Fit: 3 ÷ 1/4.' },
  { name: '“Part of” a number', can: 'spot a story that wants just part of something.', example: '“2/3 of a 9-yard rope” is Part of: 2/3 × 9.' },
  { name: 'Choose + − × ÷ and write the equation', can: 'choose the operation and write the equation on my own.', example: '“5 yards of vine, and 3/4 of a yard goes”: 5 − 3/4.' },
];

/** The step each kind of story first comes up on. */
const FROM: Record<KindId, number> = { join: 1, take: 1, group: 1, share: 1, comp: 2, fit: 2, area: 2, part: 4 };
export const baseStep = (x: { kind: KindId }): number => FROM[x.kind];
/** On steps 1 and 2 the numbers wait under leaves, so it doesn't matter yet that one is less than 1. That's what step 3 is about. */
const small = (x: Pick<Plan, 'vals'>): boolean => x.vals.some((v) => size(v).lt(Q.int(1)));
/** The top step that's open: "part of" waits for the lesson that brings it, and so does the step after it. */
export const planCap = (packs: string[] = DEFAULT_PACKS): number => (openSkills(packs).includes('fmul') || openSkills(packs).includes('fword') ? PLAN_STEPS.length : 3);

export type Form = 'pic' | 'words';
export interface PlanAsk extends Plan {
  rung: number; // the student's step when it was asked
  step: number; // the step it counts on
  moves: boolean; // whether it moves the ladder: a story from below the student's step is counted, and that's all
  hide: boolean; // the numbers wait under leaves until the plan is picked
  picks: { kind: KindId; form: Form }[]; // three boards to choose from; none when the choice is + − × ÷
  sign: boolean; // the equation is there with a gap, and the student drags its sign in (M4e). On the last step, the numbers too
}
/** About one plan in three asks for the sign [Sean 12/30, 12:53 PM: "Can we have some problems where the players drag the modifier pieces in to finish the equation when given the story problem?"]; on the last step, every one does. */
export const SIGNS = 0.35;

const POOL: Record<Op, KindId[]> = { '+': ['join'], '−': ['take', 'comp'], '×': ['group', 'area', 'part'], '÷': ['share', 'fit'] };
/** A story, asked at the student's step. Null when its kind is still ahead of them. */
export function askPlan(x: Plan, rung: number, seed: number, only?: boolean): PlanAsk | null { // only: signs or never signs, for the tests
  const base = baseStep(x);
  if (base > rung) return null;
  const step = rung === 5 || rung <= 2 ? rung : base === 4 ? 4 : small(x) ? 3 : 2, r = rng(seed >>> 0 || 1), mine = KINDS[x.kind].op;
  if (step === 5) return { ...x, rung, step, moves: true, hide: false, picks: [], sign: true };
  const others = r.shuffle(OPS.filter((o) => o !== mine)).slice(0, 2).map((o) => {
    const can = POOL[o].filter((k) => FROM[k] <= rung);
    return can.includes('area') && r.chance(0.7) ? r.pick(can.filter((k) => k !== 'area')) : r.pick(can);
  });
  const kinds = r.shuffle([x.kind, ...others]), odd = r.int(0, 2), most: Form = r.chance(0.5) ? 'pic' : 'words';
  const picks = kinds.map((kind, k) => ({ kind, form: k === odd ? (most === 'pic' ? 'words' as const : 'pic' as const) : most })); // always some of each
  const sign = only ?? r.chance(SIGNS);
  return { ...x, rung, step, moves: step === rung, hide: rung <= 2, picks: sign ? [] : picks, sign };
}

/** The shapes a sign can make, of the kinds a student has met by this step: what the help shows under each sign. */
export const shapesOf = (op: Op, rung: number): KindId[] => POOL[op].filter((k) => FROM[k] <= rung);

/** Whether the two numbers are in the right spots. */
export const placedRight = (x: Pick<Plan, 'vals' | 'any'>, put: [string, string]): boolean => (put[0] === x.vals[0] && put[1] === x.vals[1]) || (x.any && put[0] === x.vals[1] && put[1] === x.vals[0]);

/** Which cards start with a plan: about half of the ones that could have a number line, and eight in ten of the rest [Sean 12/30: "Not that every problem should do this"]. The same card always answers the same way. */
export const wantsPlan = (r: Realm, key: string, line: boolean): boolean => rng(cardSeed(r, key, 0x91a7)).chance(line ? 0.5 : 0.8);
/** Cornelius's potion room: the first potion always, and then seven in ten; the others can start on a number line (M4e). */
export const wantsBrew = (r: Realm, key: string): boolean => !r.plans?.read || rng(cardSeed(r, key, 0xb4e3)).chance(0.7);
/** A number of its own for each card and day, so a card a student comes back to looks the same. */
export function cardSeed(r: Realm, key: string, salt = 0x5107): number {
  let h = daySeed(r, salt);
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h || 1;
}

/* ---------------------------------------------------------------- keeping track */

export interface PlanState {
  skill: SkillState;
  tally: number[][]; // by step: [first, second, missed]
  steps: number[]; // the first date each step was passed, as in realm.steps
  by: Partial<Record<KindId, number[]>>; // what the story needed: how often the first pick was + − × ÷
  spots: [number, number]; // the numbers went in right the first time, or not
  early: number[]; // the first ten first picks: 1 right, 0 not
  late: number[]; // and the latest ten
  golden: number; // right plan and right answer, both on the first try
  shown?: number; // plans that started with a look at the shapes (M4e): right or not, they aren't first picks
  read?: [number, number]; // Cornelius's potion stories: only the parts that matter were picked out, or something else was, too (M4e)
  carts: [number, number, number]; // setting up Hank's stall: [first, second, missed]
  cart?: { day: number; gold: boolean }; // today's stall is set up; gold: all on the first try, so a trade can be golden
}
export const newPlans = (): PlanState => ({ skill: newSkillState(), tally: [], steps: [], by: {}, spots: [0, 0], early: [], late: [], golden: 0, carts: [0, 0, 0] });
export const plansOf = (r: Realm): PlanState => r.plans ?? newPlans();
export const planRung = (r: Realm, packs?: string[]): number => Math.min(plansOf(r).skill.rung, planCap(packs));
/** Steps passed: every one below the student's own, and the last one once it's been right enough in a row. */
export const planPassed = (r: Realm): number => { const s = plansOf(r), last = PLAN_STEPS.length; return Math.max(s.steps.filter(Boolean).length ? s.steps.reduce((n, at, i) => (at ? i + 1 : n), 0) : 0, Math.min(s.skill.rung - 1, last)); };
/** First picks right, out of the latest ten and the first ten. */
export const picksRight = (list: number[]): [number, number] => [list.reduce((a, b) => a + b, 0), list.length];
/** How many plans were built, on every step. The stall is counted apart. */
export const planCount = (r: Realm): number => Object.values(plansOf(r).by).reduce((t, row) => t + row!.reduce((a, b) => a + b, 0), 0);

export interface Built { first: Op; pickMisses: number; spotMisses: number; given?: boolean; shown?: boolean; read?: number } // read: a potion's story, and how many parts that don't belong were tapped (M4e); given: the numbers were in place already; shown: the student asked for the shapes before picking
export const outcomeOf = (b: Pick<Built, 'pickMisses' | 'spotMisses'>): Exclude<Outcome, 'helped'> => (b.pickMisses + b.spotMisses === 0 ? 'first' : b.pickMisses < 2 && b.spotMisses < 2 ? 'second' : 'missed');

export interface PlanMoved { realm: Realm; moved: 'up' | 'down' | null; line: string; up?: string } // line: a step passed (at the stall: what Hank says, and `up` is the step)
const stepUp = (was: number): string => `Step ${was} of story plans is done: you can ${PLAN_STEPS[was - 1].can.replace(/\.$/, '')}!`;
/** A plan was built: the first pick, by what the story needed, and the ladder when the story was on the student's own step. */
export function recordPlan(r: Realm, a: Pick<PlanAsk, 'kind' | 'step' | 'moves'>, b: Built, packs: string[] = DEFAULT_PACKS, at = Date.now()): PlanMoved {
  const s = plansOf(r), how = outcomeOf(b), right = b.first === KINDS[a.kind].op ? 1 : 0;
  const row = [...(s.by[a.kind] ?? [0, 0, 0, 0])], tally = Array.from({ length: Math.max(s.tally.length, a.step) }, (_, k) => [...(s.tally[k] ?? [0, 0, 0])]);
  row[OPS.indexOf(b.first)] += 1;
  tally[a.step - 1][{ first: 0, second: 1, missed: 2 }[how]] += 1;
  const spots: PlanState['spots'] = b.given ? s.spots : [s.spots[0] + (b.spotMisses ? 0 : 1), s.spots[1] + (b.spotMisses ? 1 : 0)];
  // A pick made with the shapes open is help, as 💡 is on a card: full pay, no step, and no count as a first pick.
  let next: PlanState = b.shown ? { ...s, spots, shown: (s.shown ?? 0) + 1 } : { ...s, by: { ...s.by, [a.kind]: row }, tally, spots, early: s.early.length < 10 ? [...s.early, right] : s.early, late: [...s.late, right].slice(-10) };
  if (b.read !== undefined) next = { ...next, read: [(s.read?.[0] ?? 0) + (b.read ? 0 : 1), (s.read?.[1] ?? 0) + (b.read ? 1 : 0)] };
  let moved: PlanMoved['moved'] = null, line = '';
  if (a.moves) {
    const cap = planCap(packs), was = s.skill.rung, m = recordOn(PLAN_STEPS.length, s.skill, b.shown && how !== 'missed' ? 'helped' : how, cap, at);
    moved = m.moved;
    next = { ...next, skill: { ...m.state, history: m.state.history.slice(-40) } };
    if (moved === 'up' || (how === 'first' && !b.shown && was === PLAN_STEPS.length && m.state.upStreak >= upNeeds(m.state))) {
      const steps = Array.from({ length: Math.max(next.steps.length, was) }, (_, k) => next.steps[k] ?? 0);
      if (!steps[was - 1]) { steps[was - 1] = at; line = stepUp(was); }
      next = { ...next, steps };
    }
  }
  return { realm: { ...r, plans: next }, moved, line };
}

/* ---------------------------------------------------------------- what it pays */

const SILVER = Q.of(1, 10);
/**
 * **Silver Tongue** [Sean 12/30, 1:39 PM: "Rework the sharp tongue talent to be something that broadly benefits from all of these operation ID
 * games the way keen eye works with the number lines"] doubles the silver for every story read right the first time: a plan, a potion, Hank's
 * stall, and the golden ones. (Until M4e it took a tenth off Hank's prices.)
 */
type Talker = { talents: readonly string[] };
const tongue = (ruler?: Talker): number => (ruler?.talents.includes('silver-tongue') ? 2 : 1);
const silvers = (n: number, ruler?: Talker): Q => SILVER.mul(Q.int(n * tongue(ruler)));
const doubled = (n: number, ruler?: Talker): string => (tongue(ruler) > 1 ? ` Silver Tongue doubles ${n > 1 ? 'them' : 'it'}: 2 × ${SILVER.mul(Q.int(n)).toDecimal()} = ${silvers(n, ruler).toDecimal()} gold.` : '');
/** A plan that's right the first time is worth a silver, like a close pin. */
export const payPlan = (r: Realm, b: Built, ruler?: Talker): { realm: Realm; line: string } => (outcomeOf(b) === 'first' ? { realm: earn(r, silvers(1, ruler)), line: `Your plan was right the first time: a silver.${doubled(1, ruler)}` } : { realm: r, line: '' });
/**
 * **A golden plan** [Sean 12/30]: the plan and then the answer, both right the first time, earns another silver. It's the bull's-eye for stories,
 * and it scores the plan and the finish apart, the way the class's Operation-ID form does.
 */
export function goldPlan(r: Realm, ruler?: Talker): { realm: Realm; line: string } {
  const s = plansOf(r);
  return { realm: { ...earn(r, silvers(1, ruler)), plans: { ...s, golden: s.golden + 1 } }, line: `A golden plan! The plan and the answer, both right the first time: another silver.${doubled(1, ruler)}` };
}

/* ---------------------------------------------------------------- setting up Hank's stall */

/** An order for Hank's stall: a story to sort, with nothing to solve. */
export interface CartOrder { kind: KindId; told: Told; stuff: Stuff }
export interface Carts { orders: CartOrder[]; carts: { kind: KindId; form: Form }[]; hide: boolean; step: number }
type Line = [text: string, a: string[], b: string[]];
/**
 * What people order from him, short enough to sort at a glance. The numbers are only read, never worked out, and every one makes sense with
 * every other in its line. Whole numbers first; the second list is for students whose stories have numbers less than 1.
 */
const CARTS: Record<KindId, [Line[], Line[]]> = {
  join: [[
    ['Load {a} pounds of beans and {b} pounds of corn. How heavy is that?', ['12', '15', '20'], ['8', '9', '14']], ['I want {a} red apples and {b} green ones. How many is that?', ['24', '30'], ['12', '18']],
    ['One cart brings {a} logs, and another brings {b}. How many logs came?', ['16', '25'], ['14', '30']], ['My table is {a} feet long. I’ll push a {b}-foot table up to it. How long is that?', ['6', '8'], ['4', '5']],
    ['Pack {a} blue flags with {b} green flags. How many flags is that?', ['18', '22'], ['15', '9']]],
    [['Mix {a} of a pound of mint with {b} of a pound of sage. How heavy is that?', ['1/2', '3/4'], ['1/3', '1/4']], ['I want {a} pounds of figs and {b} of a pound of dates. How heavy is that?', ['2.5', '1.4'], ['0.75', '0.6']],
      ['Tie {a} of a yard of red ribbon to {b} of a yard of blue. How long is that?', ['1/2', '2/3'], ['1/4', '1/6']], ['One jug holds {a} of a gallon, and the other holds {b}. How much do I get?', ['0.8', '0.9'], ['0.5', '0.75']]]],
  take: [[
    ['There are {a} sacks, and {b} are sold already. How many are left?', ['40', '32'], ['15', '18']], ['Your rope is {a} yards long. Cut off {b} yards for me. How much is left?', ['20', '30'], ['8', '12']],
    ['I had {a} eggs, and {b} of them broke. How many do I still have?', ['36', '48'], ['5', '9']], ['The barrel holds {a} apples. My goats ate {b}. How many are left?', ['50', '60'], ['13', '24']],
    ['I brought {a} gold and spent {b} at the bakery. How much gold is left?', ['25', '18'], ['7', '6']]],
    [['Your cheese weighs {a} pounds. Cut off {b} of a pound for me. How much is left?', ['3', '2'], ['3/4', '1/3']], ['The jug holds {a} quarts. Pour me {b} of a quart. How much is left?', ['2', '1.5'], ['0.4', '0.75']],
      ['I had {a} of a yard of silk, and I used {b} of a yard. How much is left?', ['7/8', '3/4'], ['1/4', '1/2']], ['There were {a} pounds of nuts, and the squirrels took {b} of a pound. How much is left?', ['4', '2.5'], ['0.8', '0.6']]]],
  comp: [[
    ['Big sacks hold {a} pounds, and small ones hold {b}. How much more does a big one hold?', ['50', '40'], ['15', '25']], ['The red cloth is {a} yards long, and the blue one is {b}. How much longer is the red one?', ['16', '18'], ['7', '9']],
    ['The oak costs {a} gold, and the pine costs {b}. How much more is the oak?', ['14', '20'], ['9', '6']], ['My pumpkin weighs {a} pounds. Yours weighs {b}. How much lighter is yours?', ['30', '26'], ['18', '11']],
    ['The tall shelf is {a} feet high, and the short one is {b}. How much taller is the tall one?', ['9', '12'], ['4', '5']]],
    [['One melon weighs {a} pounds, and another weighs {b} of a pound. How much heavier is the big one?', ['3', '2.5'], ['0.8', '0.9']], ['One plank is {a} yards long, and one is {b} of a yard. How much longer is the long one?', ['2', '3'], ['3/4', '2/3']],
      ['The blue jar holds {a} of a quart, and the red one holds {b}. How much more does the blue one hold?', ['7/8', '3/4'], ['1/2', '1/4']]]],
  group: [[
    ['I need {a} crates, with {b} jars in each. How many jars is that?', ['6', '5'], ['12', '8']], ['Each box holds {b} candles, and I want {a} boxes. How many candles is that?', ['4', '7'], ['10', '20']],
    ['Bring {a} wagons. Each one carries {b} barrels. How many barrels is that?', ['3', '4'], ['15', '12']], ['One sheep gives {b} pounds of wool, and I have {a} sheep. How much wool is that?', ['9', '8'], ['6', '7']],
    ['Every horse needs {b} buckets of oats, and I have {a} horses. How many buckets is that?', ['6', '8'], ['3', '4']]],
    [['I’ll take {a} bags. Each one weighs {b} of a pound. How heavy is that?', ['6', '9'], ['0.4', '2/3']], ['Each pie needs {b} of a cup of sugar. I’m baking {a} pies. How much sugar is that?', ['5', '8'], ['3/4', '1/2']],
      ['{a} lamps each burn {b} of a quart of oil. How much oil is that?', ['4', '12'], ['0.3', '1/6']], ['A bow takes {b} of a yard of ribbon. I want {a} bows. How much ribbon is that?', ['7', '10'], ['1/3', '0.6']]]],
  part: [[
    ['Your rope is {b} yards long. I need {a} of it. How many yards do I need?', ['1/4', '2/3'], ['12', '18']], ['You have {b} melons, and {a} of them are for me. How many do I get?', ['3/4', '1/3'], ['24', '12']],
    ['There are {b} hens in the pen, and {a} of them are brown. How many are brown?', ['1/2', '3/5'], ['20', '30']], ['The trip is {b} miles, and I’ve gone {a} of the way. How far is that?', ['1/3', '5/6'], ['18', '36']]],
    [['There’s {b} of a barrel of flour. I want {a} of that. How much of a barrel is that?', ['1/2', '1/3'], ['3/4', '4/5']], ['I have {b} of a pound of tea, and {a} of it is mint. How much is mint?', ['1/4', '2/3'], ['1/2', '7/8']],
      ['Your rope is {b} yards long. I need {a} of it. How many yards do I need?', ['1/4', '2/3'], ['12', '18']], ['The jar has {b} of a quart of honey. Pour out {a} of it. How much is that?', ['1/2', '3/4'], ['4/5', '5/6']]]],
  fit: [[
    ['You have {a} pounds of rice. Each bag holds {b} pounds. How many bags can you fill?', ['40', '60'], ['5', '10']], ['The cloth is {a} yards long. Each flag takes {b} yards. How many flags is that?', ['24', '18'], ['3', '2']],
    ['I have {a} gold. A blanket costs {b} gold. How many blankets can I buy?', ['30', '36'], ['6', '4']], ['There are {a} children, and {b} fit on a cart. How many carts do we need?', ['28', '42'], ['7', '14']],
    ['Put {a} plums in jars, {b} to a jar. How many jars is that?', ['45', '54'], ['9', '6']]],
    [['You have {a} pounds of pepper. Each jar holds {b} of a pound. How many jars can you fill?', ['3', '4'], ['1/5', '1/8']], ['There are {a} quarts of ink. Each bottle holds {b} of a quart. How many bottles is that?', ['6', '2'], ['0.5', '0.25']],
      ['The wire is {a} feet long, and a ring takes {b} of a foot. How many rings is that?', ['7', '8'], ['1/4', '1/3']], ['I have {a} pounds of seed. A row takes {b} of a pound. How many rows can I plant?', ['3', '4'], ['0.1', '0.2']]]],
  share: [[
    ['Split {a} eggs into {b} equal baskets. How many go in each?', ['36', '48'], ['4', '6']], ['The {b} of us will share {a} pounds of nuts equally. How much do we each get?', ['30', '45'], ['5', '3']],
    ['Cut {a} yards of rope into {b} equal pieces. How long is each piece?', ['24', '32'], ['8', '4']], ['Load {a} bricks evenly on {b} carts. How many go on each cart?', ['80', '120'], ['4', '10']],
    ['Our {b} families paid {a} gold, all the same amount. How much did each family pay?', ['18', '27'], ['3', '9']]],
    [['Split {a} of a pound of tea equally into {b} tins. How much goes in each?', ['1/2', '1/4'], ['4', '5']], ['Pour {a} of a quart of syrup equally into {b} cups. How much goes in each?', ['0.9', '0.6'], ['3', '6']],
      ['My {b} kittens share {a} of a pound of fish equally. How much does each one get?', ['1/3', '0.8'], ['2', '4']], ['Cut {a} of a yard of lace into {b} equal strips. How long is each strip?', ['1/4', '0.6'], ['3', '6']]]],
  area: [[
    ['I want a rug {a} feet by {b} feet. How many square feet is that?', ['9', '12'], ['6', '8']], ['My garden is {a} yards long and {b} yards wide. How many square yards is it?', ['15', '20'], ['7', '9']],
    ['Paint my barn door. It’s {a} feet tall and {b} feet wide. How many square feet is that?', ['8', '10'], ['5', '6']]],
    [['I want a rug {a} yards by {b} yards. How many square yards is that?', ['2 1/2', '3 1/2'], ['1 1/2', '1 3/4']], ['One tile is {a} of a foot long and {b} of a foot wide. How many square feet does it cover?', ['1/2', '3/4'], ['1/3', '1/4']]]],
};
export const CART_LINES = CARTS;

/** Today's three orders and the stall's four trays, one for each operation: no order could go in two of them, and the last order can't be loaded by elimination. */
export function cartsToday(r: Realm, packs: string[] = DEFAULT_PACKS): Carts {
  const rung = planRung(r, packs), dice = rng(daySeed(r, 0xca27) || 1), small = rung >= 3;
  const kinds = dice.shuffle([...OPS]).map((o) => { const can = POOL[o].filter((k) => FROM[k] <= rung); return dice.pick(can); });
  const orders = kinds.slice(0, 3).map((kind): CartOrder => {
    const [text, as, bs] = dice.pick(CARTS[kind][small && dice.chance(0.7) ? 1 : 0]), vals: [string, string] = [dice.pick(as), dice.pick(bs)];
    return { kind, told: tellPlain(text.replace('{a}', vals[0]).replace('{b}', vals[1]), vals)!, stuff: stuffOf(text) };
  });
  const forms = dice.shuffle<Form>(['pic', 'pic', 'words', 'words']);
  return { orders, carts: dice.shuffle([0, 1, 2, 3]).map((k, i) => ({ kind: kinds[k], form: forms[i] })), hide: rung <= 2, step: Math.min(rung, 4) };
}
export const cartsDone = (r: Realm): boolean => r.plans?.cart?.day === r.day;
/** Every other day at most, so a student who trades daily doesn't sort more than they solve. */
export const CART_GAP = 2;
export const cartsReady = (r: Realm): boolean => !r.plans?.cart || r.day - r.plans.cart.day >= CART_GAP;
/** The stall is set up. `misses`: 0 everything in the right tray the first time, 1 with a second try, 2 when Hank put one out. Three orders right the first time: two silvers, and a trade can be golden. */
export function packCarts(r: Realm, step: number, misses: number, packs: string[] = DEFAULT_PACKS, at = Date.now(), ruler?: Talker): PlanMoved {
  const how = misses === 0 ? 'first' : misses === 1 ? 'second' : 'missed', s = plansOf(r), k = Math.min(misses, 2), m = recordOn(PLAN_STEPS.length, s.skill, how, planCap(packs), at), moves = step === s.skill.rung, was = s.skill.rung;
  const tally = Array.from({ length: Math.max(s.tally.length, step) }, (_, i) => [...(s.tally[i] ?? [0, 0, 0])]);
  tally[step - 1][k] += 1;
  const steps = [...s.steps];
  let up = '';
  if (moves && m.moved === 'up') { while (steps.length < was) steps.push(0); if (!steps[was - 1]) { steps[was - 1] = at; up = stepUp(was); } }
  const plans: PlanState = { ...s, tally, steps, skill: moves ? { ...m.state, history: m.state.history.slice(-40) } : s.skill, carts: s.carts.map((n, i) => n + (i === k ? 1 : 0)) as PlanState['carts'], cart: { day: r.day, gold: misses === 0 } };
  const paid = misses === 0 ? 2 : misses === 1 ? 1 : 0, next = paid ? earn(r, misses ? SILVER : silvers(paid, ruler)) : r;
  // Short enough for the bar over the stall, at its longest [Sean 1/2/2027: "Hank's message in the market after finishing the sort game overflows"]. What a deal can earn today is the next screen's line, and a step passed comes apart (`up`).
  return { realm: { ...next, plans }, moved: moves ? m.moved : null, line: misses === 0 ? `All right the first time! Hank pays you two silvers.${doubled(2, ruler)}` : misses === 1 ? 'The stall is set up. Hank pays you a silver for the help.' : 'Open for business!', up };
}
/** A trade worked out right the first time, on a day the stall was set up right the first time: two silvers more [Sean 12/30: "Get paid for helping to set up properly, extra bonus on a deal if you make a trade since you helped out well"]. */
export function goldenTrade(r: Realm, right: boolean, ruler?: Talker): { realm: Realm; line: string } {
  if (!right || r.plans?.cart?.day !== r.day || !r.plans.cart.gold) return { realm: r, line: '' };
  const s = r.plans;
  return { realm: { ...earn(r, silvers(2, ruler)), plans: { ...s, golden: s.golden + 1 } }, line: `A golden trade! You set up the stall and worked out the deal, both right the first time, so Hank adds two silvers.${doubled(2, ruler)}` };
}
