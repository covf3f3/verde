/**
 * Problem makers for First Harvest (Milestone 1).
 *
 * Each skill has a ladder of rungs (skills.ts). A problem carries:
 *   - its exact answer and up to three wrong choices, each built from a named misconception
 *     (misconceptions.ts) and each with an explanation that redirects WITHOUT giving the answer;
 *   - a worked example (the ★ support) and a "why" line that repeats the answer and names the reasoning;
 *   - a machine-readable spec that tools/verify/verify_math.py re-solves independently.
 * Numbers never pass through floating point (rational.ts). Unit 3 EOU items are excluded (eou.ts).
 */
import { Q, roundTo, truncTo } from './rational';
import { decimalWords, expandedForm, expandedWords, fractionWords, intWords, literalFractionWords, pieceNames, speakable } from './words';
import { rng, type Rng } from './rng';
import type { Choice, Entry, Problem, SkillId, Sort, SortCard, Spec, Trap } from './problem';
import { SKILLS } from './skills';
import { isEouItem } from './eou';
import { KINDS, SETS } from './matching';

type Body = Omit<Problem, 'id' | 'skill' | 'rung' | 'standard'>;
type Style = 'decimal' | 'fraction';

const P10 = (k: number) => Q.int(10 ** k);
const PLACE_INV = (k: number) => Q.of(1, 10 ** k);
const placeVal = (e: number) => (e >= 0 ? P10(e) : PLACE_INV(-e));
const dec = (q: Q, min = 0) => q.toDecimal(min);
const plain = (s: string) => s.replace(/,/g, '');
const pl = (n: number, one: string, many: string) => (n === 1 ? one : many);

function showQ(q: Q, style: Style, min = 0): string {
  return style === 'fraction' ? q.toMixed() : q.toDecimal(min);
}
function sayQ(q: Q, style: Style, places?: number): string {
  if (style === 'fraction') return fractionWords(q);
  return decimalWords(q, places);
}
/** Words for a decimal exactly as written, so "0.50" is read "fifty hundredths". */
function sayStr(s: string): string {
  const p = plain(s);
  const k = p.includes('.') ? p.split('.')[1].length : 0;
  return decimalWords(Q.dec(p), k);
}
function placesOf(s: string): number {
  const p = plain(s);
  return p.includes('.') ? p.split('.')[1].length : 0;
}

const PLACE_NAME: Record<number, [string, string]> = {
  3: ['thousand', 'thousands'], 2: ['hundred', 'hundreds'], 1: ['ten', 'tens'], 0: ['one', 'ones'],
  [-1]: ['tenth', 'tenths'], [-2]: ['hundredth', 'hundredths'], [-3]: ['thousandth', 'thousandths'],
};
const placeName = (e: number) => PLACE_NAME[e][1];
/** Any place's name, for an advisor's work that lands in the wrong one (claims.ts). */
export const placeWord = (e: number): string => PLACE_NAME[e]?.[1] ?? ({ 4: 'ten-thousands', 5: 'hundred-thousands', 6: 'millions', [-4]: 'ten-thousandths' } as Record<number, string>)[e];
const unitName = (e: number, n: number) => (n === 1 ? PLACE_NAME[e][0] : PLACE_NAME[e][1]);

interface Wrong {
  value: Q;
  display?: string;
  mis: string;
  explain: string;
}

interface NumDraft {
  ask: string;
  say: string;
  entry: 'number' | 'fraction';
  style: Style;
  answer: Q;
  min?: number;
  wrong: Wrong[]; // the first three that work become the choice card's wrong choices
  more?: Wrong[]; // recognized when typed, never offered as a choice (M2m)
  spec: Spec;
  worked: string[];
  why: string;
  model: Problem['model'];
  ballpark?: boolean;
}

function numeric(d: NumDraft, r: Rng): Body | null {
  const seen = new Set([d.answer.toJSON()]);
  const wrong: Wrong[] = [];
  for (const w of d.wrong) {
    if (w.value.n <= 0) continue;
    const k = w.value.toJSON();
    if (seen.has(k)) continue;
    seen.add(k);
    wrong.push(w);
  }
  if (wrong.length < 2) return null;
  const traps: Trap[] = wrong.map((w) => ({ value: w.value.toJSON(), misconception: w.mis, explain: w.explain }));
  for (const w of d.more ?? []) {
    const k = w.value.toJSON();
    if (w.value.n <= 0 || seen.has(k)) continue;
    seen.add(k);
    traps.push({ value: k, misconception: w.mis, explain: w.explain });
  }
  const answerDisplay = showQ(d.answer, d.style, d.min);
  const answerSay = sayQ(d.answer, d.style, d.style === 'decimal' ? placesOf(answerDisplay) : undefined);
  const choices: Choice[] = [
    { label: answerDisplay, say: answerSay, value: d.answer.toJSON(), correct: true, explain: d.why },
    ...wrong.slice(0, 3).map((w) => {
      const label = w.display ?? showQ(w.value, d.style, d.min);
      return {
        label,
        say: speakable(label),
        value: w.value.toJSON(),
        correct: false,
        misconception: w.mis,
        explain: w.explain,
      };
    }),
  ];
  r.shuffle(choices);
  const lo = d.answer.floor();
  return {
    ask: d.ask, say: d.say, entry: d.entry,
    answer: { value: d.answer.toJSON(), index: choices.findIndex((c) => c.correct), display: answerDisplay, say: answerSay },
    choices, traps, spec: d.spec, worked: d.worked, why: d.why, model: d.model,
    ...(d.ballpark ? { ballpark: (d.answer.isInt() ? [lo - 1, lo + 1] : [lo, lo + 1]) as [number, number] } : {}),
  };
}

interface Opt {
  label: string;
  say?: string;
  correct: boolean;
  mis?: string;
  explain: string;
  value?: Q;
}

function choiceBody(d: { ask: string; say: string; opts: Opt[]; spec: Spec; worked: string[]; why: string; model: Problem['model'] }, r: Rng, keepOrder = false): Body | null {
  const labels = new Set(d.opts.map((o) => o.label));
  if (labels.size !== d.opts.length || d.opts.filter((o) => o.correct).length !== 1) return null;
  const choices: Choice[] = d.opts.map((o) => ({
    label: o.label, say: o.say ?? speakable(o.label), correct: o.correct, explain: o.correct ? d.why : o.explain,
    ...(o.value ? { value: o.value.toJSON() } : {}), ...(o.mis ? { misconception: o.mis } : {}),
  }));
  if (!keepOrder) r.shuffle(choices);
  const idx = choices.findIndex((c) => c.correct);
  return {
    ask: d.ask, say: d.say, entry: 'choice' as Entry,
    answer: { index: idx, display: choices[idx].label, say: choices[idx].say, ...(choices[idx].value ? { value: choices[idx].value } : {}) },
    choices, spec: d.spec, worked: d.worked, why: d.why, model: d.model,
  };
}

/* ------------------------------------------------------------------ pv: what a digit is worth (NBT.1) */

function digitsAround(r: Rng, hi: number, lo: number, fixed: Record<number, number>, avoid: number, leadNonzero: boolean): string {
  let whole = '';
  let frac = '';
  for (let e = hi; e >= lo; e--) {
    let d: number;
    if (fixed[e] !== undefined) d = fixed[e];
    else {
      do d = r.int(e === hi && leadNonzero ? 1 : 0, 9);
      while (d === avoid);
    }
    if (e >= 0) whole += d;
    else frac += d;
  }
  if (whole === '') whole = '0';
  return frac ? `${whole}.${frac}` : whole;
}

function genPv(r: Rng, rung: number): Body | null {
  if (rung <= 2) {
    const t = r.int(2, 9);
    const e = rung === 1 ? r.pick([1, 2, 3]) : r.pick([-1, -2]);
    const numStr = rung === 1 ? digitsAround(r, 3, 0, { [e]: t }, t, true) : digitsAround(r, 0, -2, { [e]: t }, t, true);
    if (rung === 2 && numStr.endsWith('0')) return null; // keep two places showing
    const shown = rung === 1 ? Q.dec(numStr).toDecimal() : numStr;
    const value = Q.int(t).mul(placeVal(e));
    const v = dec(value);
    const wrong: Wrong[] = [
      { value: Q.int(t), mis: 'face-value', explain: `${t} is the digit by itself. A digit is worth more or less depending on its place. Which place is the ${t} in?` },
      { value: Q.int(t).mul(placeVal(e - 1)), mis: 'place-shift', explain: `That\u2019s the value one place to the right of where the ${t} is. Check which place it\u2019s in.` },
      { value: Q.int(t).mul(placeVal(e + 1)), mis: 'place-shift', explain: `That\u2019s the value one place to the left of where the ${t} is. Check which place it\u2019s in.` },
    ];
    if (rung === 2 && e === -1) wrong[2] = { value: Q.int(t * 10), mis: 'place-shift', explain: `Tens and tenths sound alike. The tenths place is just right of the decimal point; tens are two places left of it.` };
    return numeric({
      ask: `In ${shown}, what is the ${t} worth?`,
      say: `In ${rung === 1 ? intWords(Number(numStr)) : decimalWords(Q.dec(numStr), 2)}, what is the ${intWords(t)} worth?`,
      entry: 'number', style: 'decimal', answer: value,
      wrong: e === 0 ? wrong.slice(1) : wrong,
      ...(rung === 2 ? { more: [
        { value: Q.int(t * 10 ** -e), mis: 'ths-mixup', explain: `That\u2019s ${t} ${unitName(-e, t)}. The ${t} is in the ${placeName(e)} place, and ${placeName(e)} are parts smaller than 1.` },
        { value: Q.int(t).mul(placeVal(e + 1)), mis: 'place-shift', explain: `That\u2019s the value one place to the left of where the ${t} is. Check which place it\u2019s in.` },
      ] } : {}),
      spec: { op: 'digit-value', args: [numStr, String(t)], expect: value.toJSON() },
      worked: [`Find the ${t}. It is in the ${placeName(e)} place.`, `${t} ${unitName(e, t)} is ${v}.`],
      why: `${v}. The ${t} is in the ${placeName(e)} place, so it is worth ${t} ${unitName(e, t)}.`,
      model: { kind: 'place-value-chart', data: { number: numStr, highlight: [e] } },
    }, r);
  }
  // rungs 3-4: how many times as much (NBT.1)
  const t = r.int(2, 9);
  const pairs: [number, number][] = rung === 3 ? [[0, -1], [-1, -2], [1, 0]] : [[0, -2], [-1, -3], [1, -1]];
  const [eL, eR] = r.pick(pairs);
  const diff = eL - eR;
  const numStr = digitsAround(r, Math.max(eL, 0), Math.min(eR, -1), { [eL]: t, [eR]: t }, t, Math.max(eL, 0) > 0);
  if (numStr.endsWith('0')) return null;
  const times = r.chance(0.5);
  const big = P10(diff);
  const answer = times ? big : Q.of(1, 10 ** diff);
  const off1 = times ? P10(diff + 1) : Q.of(1, 10 ** (diff + 1));
  const off2 = times ? P10(diff - 1) : Q.of(1, 10 ** (diff - 1));
  const valL = dec(Q.int(t).mul(placeVal(eL)));
  const valR = dec(Q.int(t).mul(placeVal(eR)));
  const ask = times
    ? `In ${numStr}, the ${t} in the ${placeName(eL)} place is worth how many times as much as the ${t} in the ${placeName(eR)} place?`
    : `In ${numStr}, the ${t} in the ${placeName(eR)} place is worth what fraction of the ${t} in the ${placeName(eL)} place?`;
  const sayAsk = times
    ? `In ${sayStr(numStr)}, the ${intWords(t)} in the ${placeName(eL)} place is worth how many times as much as the ${intWords(t)} in the ${placeName(eR)} place?`
    : `In ${sayStr(numStr)}, the ${intWords(t)} in the ${placeName(eR)} place is worth what fraction of the ${intWords(t)} in the ${placeName(eL)} place?`;
  return numeric({
    ask, say: sayAsk, entry: 'fraction', style: 'fraction', answer,
    wrong: [
      { value: diff > 1 ? off2 : off1, mis: 'place-shift', explain: `Count the places between the two ${t}s again.` },
      { value: Q.int(1), mis: 'face-value', explain: `They\u2019re both ${t}s, but they sit in different places, so they\u2019re not worth the same.` },
    ],
    spec: { op: 'digit-ratio', args: [numStr, String(eL), String(eR), times ? 'times' : 'fraction'], expect: answer.toJSON() },
    worked: [
      `The ${t} in the ${placeName(eL)} place is worth ${valL}. The ${t} in the ${placeName(eR)} place is worth ${valR}.`,
      `${valR} × ${big.toDecimal()} = ${valL}.`,
      times ? `So it is worth ${big.toDecimal()} times as much.` : `So it is worth 1/${big.toDecimal().replace(/,/g, '')} as much.`,
    ],
    why: times
      ? `${answer.toMixed()}. Each place to the left is worth 10 times as much, and these ${t}s are ${diff} ${pl(diff, 'place', 'places')} apart.`
      : `${answer.toMixed()}. Each place to the right is worth 1/10 as much, and these ${t}s are ${diff} ${pl(diff, 'place', 'places')} apart.`,
    model: { kind: 'place-value-chart', data: { number: numStr, highlight: [eL, eR] } },
  }, r);
}

/* ------------------------------------------------------------------ p10: powers of ten (NBT.2) */

const SUP: Record<number, string> = { 1: '\u00b9', 2: '\u00b2', 3: '\u00b3' };
const POWER_WORD: Record<number, string> = { 1: 'first', 2: 'second', 3: 'third' };

function randDecimal(r: Rng, wholeMax: number, places: number): string {
  const w = r.int(0, wholeMax);
  let f = '';
  for (let i = 0; i < places; i++) f += String(i === places - 1 ? r.int(1, 9) : r.int(0, 9));
  return `${w}.${f}`;
}

function genP10(r: Rng, rung: number): Body | null {
  if (rung === 4 && r.chance(0.4)) {
    const k = r.pick([2, 3]);
    const ans = P10(k);
    return numeric({
      ask: `10${SUP[k]} = ?`, say: `What is ten to the ${POWER_WORD[k]} power?`, entry: 'number', style: 'decimal', answer: ans,
      wrong: [
        { value: Q.int(10 * k), mis: 'exponent-times', explain: `10${SUP[k]} doesn\u2019t mean 10 × ${k}. The small ${k} says how many tens are multiplied together.` },
        { value: P10(k + 1), mis: 'extra-zeros', explain: `That has one zero too many. Write it as 10s multiplied together and count them.` },
        { value: P10(k - 1), mis: 'short-shift', explain: `That\u2019s one 10 short. The small ${k} means ${k} tens multiplied together.` },
      ],
      spec: { op: 'pow10', args: [String(k)], expect: ans.toJSON() },
      worked: [`10${SUP[k]} means ${Array(k).fill('10').join(' × ')}.`, `${Array(k).fill('10').join(' × ')} = ${ans.toDecimal()}.`],
      why: `${ans.toDecimal()}. 10${SUP[k]} is ${Array(k).fill('10').join(' × ')}.`,
      model: { kind: 'place-value-chart', data: { number: '1', shift: k } },
    }, r);
  }
  const k = rung === 1 ? r.pick([1, 2, 3]) : rung === 3 ? r.pick([1, 2]) : rung === 4 ? r.pick([2, 3]) : r.pick([1, 2, 3]);
  const p = P10(k);
  const pShown = rung === 4 ? `10${SUP[k]}` : p.toDecimal();
  const pSay = rung === 4 ? `ten to the ${POWER_WORD[k]} power` : intWords(10 ** k);
  if (rung === 1) {
    let n: number;
    do n = r.int(12, 99);
    while (n % 10 === 0);
    const a = Q.int(n);
    const ans = a.mul(p);
    return numeric({
      ask: `${n} × ${pShown} = ?`, say: `${intWords(n)} times ${pSay}`, entry: 'number', style: 'decimal', answer: ans,
      wrong: [
        { value: a.mul(P10(k - 1)), mis: 'short-shift', explain: `Times ${pShown}, each digit is worth ${pShown} times as much, so it moves ${k} ${pl(k, 'place', 'places')} left. Check how far the digits moved.` },
        { value: a.mul(P10(k + 1)), mis: 'extra-zeros', explain: `That moved the digits one place too far. ${pShown} has ${k} ${pl(k, 'zero', 'zeros')}, so the digits move ${k} ${pl(k, 'place', 'places')}.` },
        { value: a.div(p), mis: 'wrong-direction', explain: `That made the number smaller. Multiplying by ${pShown} makes each digit worth more.` },
      ],
      spec: { op: 'mul', args: [String(n), plain(p.toDecimal())], expect: ans.toJSON() },
      worked: [`Times ${pShown}, each digit is worth ${pShown} times as much, so each digit moves ${k} ${pl(k, 'place', 'places')} to the left.`, `${n} ones become ${n} ${placeName(k)}: ${ans.toDecimal()}.`],
      why: `${ans.toDecimal()}. Each digit is worth ${pShown} times as much, so ${n} ones become ${n} ${placeName(k)}.`,
      model: { kind: 'place-value-chart', data: { number: String(n), shift: k } },
    }, r);
  }
  if (rung === 2 || rung === 4) {
    const m = rung === 4 ? 1 : r.pick([1, 2, 3]);
    const aStr = randDecimal(r, rung === 4 ? 9 : 99, m);
    if (aStr.startsWith('0.') && rung === 4) return null;
    return p10Times(r, aStr, k, rung);
  }
  // rung 3: divide by 10 or 100
  const m = r.pick([1, 2]);
  if (m + k > 3) return null;
  const aStr = randDecimal(r, 99, m);
  if (aStr.startsWith('0.')) return null;
  return p10Shared(r, aStr, k);
}

/** A decimal times 10, 100 or 1,000 (written with an exponent on rung 4). */
function p10Times(r: Rng, aStr: string, k: number, rung: number): Body | null {
  const p = P10(k), m = placesOf(aStr);
  const pShown = rung === 4 ? `10${SUP[k]}` : p.toDecimal();
  const pSay = rung === 4 ? `ten to the ${POWER_WORD[k]} power` : intWords(10 ** k);
  const a = Q.dec(aStr);
  const ans = a.mul(p);
  const wrong: Wrong[] = [
    { value: a.mul(P10(k - 1)), mis: 'short-shift', explain: `Times ${pShown}, each digit moves ${k} ${pl(k, 'place', 'places')} to the left. Check how far the digits moved.` },
    { value: a.mul(P10(k + 1)), mis: 'long-shift', explain: `That moved the digits one place too far. ${pShown} means each digit moves ${k} ${pl(k, 'place', 'places')} left.` },
  ];
  if (rung === 4) wrong.push({ value: a.mul(Q.int(10 * k)), mis: 'exponent-times', explain: `10${SUP[k]} doesn\u2019t mean 10 × ${k}. It means ${Array(k).fill('10').join(' × ')}.` });
  else if (m + k <= 4) wrong.push({ value: a, display: aStr + '0'.repeat(k), mis: 'append-zeros', explain: `${aStr + '0'.repeat(k)} is still ${aStr}: zeros on the end of a decimal don\u2019t change its value. Times ${pShown}, each digit is worth ${pShown} times as much.` });
  const more: Wrong[] = [
    { value: a.div(p), mis: 'wrong-direction', explain: `That made the number smaller. Multiplying by ${pShown} makes each digit worth more.` },
    { value: a, mis: 'append-zeros', explain: `That is still ${aStr}: zeros on the end of a decimal don\u2019t change its value. Times ${pShown}, each digit is worth ${p.toDecimal()} times as much.` },
    { value: Q.int(Number(plain(aStr).replace('.', ''))).mul(p), mis: 'ignore-point', explain: `That treats ${aStr} as a whole number. The point shows where its ones end.` },
  ];
  return numeric({
    ask: `${aStr} × ${pShown} = ?`, say: `${sayStr(aStr)} times ${pSay}`, entry: 'number', style: 'decimal', answer: ans, wrong, more,
    spec: { op: 'mul', args: [aStr, plain(p.toDecimal())], expect: ans.toJSON() },
    worked: [
      ...(rung === 4 ? [`10${SUP[k]} is ${Array(k).fill('10').join(' × ')} = ${p.toDecimal()}.`] : []),
      `Times ${p.toDecimal()}, each digit is worth ${p.toDecimal()} times as much, so each digit moves ${k} ${pl(k, 'place', 'places')} to the left.`,
      `${aStr} becomes ${ans.toDecimal()}.`,
    ],
    why: `${ans.toDecimal()}. Each digit of ${aStr} is worth ${p.toDecimal()} times as much, so each moves ${k} ${pl(k, 'place', 'places')} left.`,
    model: { kind: 'place-value-chart', data: { number: aStr, shift: k } },
  }, r);
}

/** A decimal divided by 10 or 100. */
function p10Shared(r: Rng, aStr: string, k: number): Body | null {
  const p = P10(k), pShown = p.toDecimal(), pSay = intWords(10 ** k);
  const a = Q.dec(aStr);
  const ans = a.div(p);
  const wrong: Wrong[] = [
    { value: a.mul(p), mis: 'wrong-direction', explain: `That multiplied. Dividing by ${pShown} makes each digit worth less, so the number gets smaller.` },
    { value: a.div(P10(k + 1)), mis: 'long-shift', explain: `That moved the digits one place too far. Dividing by ${pShown} moves each digit ${k} ${pl(k, 'place', 'places')} to the right.` },
  ];
  if (k === 2) wrong.push({ value: a.div(P10(1)), mis: 'short-shift', explain: `Dividing by ${pShown} moves each digit ${k} places to the right. Check how far the digits moved.` });
  const more: Wrong[] = [
    { value: a, mis: 'short-shift', explain: `That is still ${aStr}. Divided by ${pShown}, each digit moves ${k} ${pl(k, 'place', 'places')} to the right.` },
  ];
  return numeric({
    ask: `${aStr} \u00f7 ${pShown} = ?`, say: `${sayStr(aStr)} divided by ${pSay}`, entry: 'number', style: 'decimal', answer: ans, wrong, more,
    spec: { op: 'div', args: [aStr, plain(p.toDecimal())], expect: ans.toJSON() },
    worked: [`Divided by ${pShown}, each digit is worth 1/${plain(pShown)} as much, so each digit moves ${k} ${pl(k, 'place', 'places')} to the right.`, `${aStr} becomes ${ans.toDecimal()}.`],
    why: `${ans.toDecimal()}. Each digit of ${aStr} is worth 1/${plain(pShown)} as much, so each moves ${k} ${pl(k, 'place', 'places')} right.`,
    model: { kind: 'place-value-chart', data: { number: aStr, shift: -k } },
  }, r);
}

/* ------------------------------------------------------------------ read: reading and writing decimals (NBT.3a) */

/** A decimal, its number name, and the wrong numbers students write for it (Eedi, KY.5.NBT.3a). */
function readParts(whole: number, fracUnits: number, k: number): { a: Q; aStr: string; words: string; wrong: { q: Q; display?: string; mis: string; explain: string }[] } {
  const a = Q.int(whole).add(Q.scaled(fracUnits, k));
  const aStr = a.toDecimal();
  const words = decimalWords(a);
  const wrongNums: { q: Q; display?: string; mis: string; explain: string }[] = [];
  const zeroInside = String(fracUnits).length < k;
  if (zeroInside) {
    const dropped = Q.int(whole).add(Q.scaled(fracUnits, String(fracUnits).length));
    wrongNums.push({ q: dropped, mis: 'placeholder-zero', explain: `That leaves out the zero that holds a place. ${words} has ${placeName(-k)} as its last place.` });
  }
  wrongNums.push({ q: Q.int(whole).add(Q.scaled(fracUnits, k + 1)), mis: 'place-shift', explain: `That puts the digits one place too far right. The last digit is in the ${placeName(-k)} place.` });
  wrongNums.push({ q: Q.int(Number(`${whole}${String(fracUnits).padStart(k, '0')}`)), mis: 'ignore-point', explain: `That reads it as a whole number. "And" marks where the whole number ends and the decimal begins.` });
  if (k === 1 && whole < 10 && whole !== fracUnits) wrongNums.push({ q: Q.dec(`${fracUnits}.${whole}`), mis: 'right-to-left', explain: `That reads the digits right to left. The whole number comes first, then the decimal part.` });
  const wrong = wrongNums.filter((w) => !w.q.eq(a)).slice(0, 3);
  return { a, aStr, words, wrong };
}

function genRead(r: Rng, rung: number): Body | null {
  if (rung === 3) return genExpanded(r);
  let whole: number;
  let fracUnits: number;
  let k: number;
  if (rung === 1) { whole = r.int(1, 19); fracUnits = r.int(1, 9); k = 1; }
  else if (rung === 2) { whole = r.int(1, 19); fracUnits = r.chance(0.6) ? r.int(1, 9) : r.int(11, 99); k = 2; if (fracUnits % 10 === 0) return null; }
  else { whole = r.chance(0.6) ? r.int(0, 20) : r.int(100, 999); fracUnits = r.chance(0.5) ? r.int(1, 99) : r.int(100, 999); k = 3; if (fracUnits % 10 === 0) return null; }
  const { a, aStr, words, wrong } = readParts(whole, fracUnits, k);
  const toNumeral = r.chance(0.55);
  if (toNumeral) {
    return choiceBody({
      ask: `Which number is "${words}"?`, say: `Which number is ${words}?`,
      opts: [
        { label: aStr, say: words, correct: true, explain: '', value: a },
        ...wrong.map((w) => ({ label: w.q.toDecimal(), say: decimalWords(w.q), correct: false, mis: w.mis, explain: w.explain, value: w.q })),
      ],
      spec: { op: 'words', args: [plain(aStr)], expect: words },
      worked: readWorked(whole, fracUnits, k),
      why: `${aStr}. ${whole === 0 ? 'There is no whole number part, and ' : `The whole number is ${intWords(whole)}, and `}${intWords(fracUnits)} ${unitName(-k, fracUnits)} puts the last digit in the ${placeName(-k)} place.`,
      model: { kind: 'place-value-chart', data: { number: plain(aStr) } },
    }, r);
  }
  return choiceBody({
    ask: `How do you say ${aStr}?`, say: `How do you say this number?`,
    opts: [
      { label: words, correct: true, explain: '' },
      ...wrong.map((w) => ({ label: decimalWords(w.q), correct: false, mis: w.mis, explain: w.explain.replace(`${words} has`, `${aStr} has`) })),
    ],
    spec: { op: 'words', args: [plain(aStr)], expect: words },
    worked: readWorked(whole, fracUnits, k),
    why: `${words}. The last digit of ${aStr} is in the ${placeName(-k)} place, so the decimal part is read in ${placeName(-k)}.`,
    model: { kind: 'place-value-chart', data: { number: plain(aStr) } },
  }, r);
}

function readWorked(whole: number, fracUnits: number, k: number): string[] {
  return [
    whole === 0 ? 'There is no whole number part.' : `The whole number part is ${intWords(whole)}. Say "and" at the decimal point.`,
    `The decimal part ends in the ${placeName(-k)} place, so read it as ${intWords(fracUnits)} ${unitName(-k, fracUnits)}.`,
  ];
}

/** Write a decimal from its number name (KY.5.NBT.3a, "read and write"): typed, not picked. */
function writeBody(r: Rng, whole: number, fracUnits: number, k: number): Body | null {
  const { a, aStr, words, wrong } = readParts(whole, fracUnits, k);
  return numeric({
    ask: `Write this as a number: ${words}.`, say: `Write this as a number: ${words}.`, entry: 'number', style: 'decimal', answer: a,
    wrong: wrong.map((w) => ({ value: w.q, mis: w.mis, explain: w.explain })),
    spec: { op: 'write', args: [words], expect: a.toJSON() },
    worked: [
      whole === 0 ? 'There is no whole number part, so the ones place gets a 0.' : `The whole number part is ${intWords(whole)}. "And" marks the decimal point.`,
      `${fracUnits} ${unitName(-k, fracUnits)}: the last digit goes in the ${placeName(-k)} place${String(fracUnits).length < k ? ', and a 0 holds each empty place' : ''}.`,
      `So it is ${aStr}.`,
    ],
    why: `${aStr}. ${whole === 0 ? 'There is no whole number part, and ' : `The whole number is ${intWords(whole)}, and `}${intWords(fracUnits)} ${unitName(-k, fracUnits)} puts the last digit in the ${placeName(-k)} place.`,
    model: { kind: 'place-value-chart', data: { number: plain(aStr) } },
  }, r);
}

function genExpanded(r: Rng): Body | null {
  const hundreds = r.chance(0.3);
  const digits = { h: hundreds ? r.int(1, 9) : 0, t: hundreds ? (r.chance(0.6) ? 0 : r.int(1, 9)) : r.chance(0.5) ? r.int(1, 9) : 0, o: r.int(1, 9), d1: r.int(0, 9), d2: r.int(1, 9) };
  const aStr = `${digits.h || ''}${digits.h || digits.t ? digits.t : ''}${digits.o}.${digits.d1}${digits.d2}`;
  const a = Q.dec(aStr);
  const exp = expandedForm(a);
  const nonzero = plain(aStr).replace('.', '').split('').filter((c) => c !== '0');
  const swapped = Q.dec(`${aStr.split('.')[0]}.${digits.d2}${digits.d1}`);
  if (r.chance(0.5)) {
    const ones = nonzero.join(' + ');
    const shift = expandedForm(a.div(Q.int(10)));
    const opts: Opt[] = [
      { label: exp, say: expandedWords(exp), correct: true, explain: '' },
      { label: ones, correct: false, mis: 'expanded-ones', explain: `Each digit is worth its place, not just the digit. In ${aStr}, the ${digits.d2} is ${digits.d2} hundredths.` },
      { label: shift, say: expandedWords(shift), correct: false, mis: 'place-shift', explain: `Every part there is one place too small. The ${digits.o} is in the ones place.` },
    ];
    if (!swapped.eq(a)) opts.push({ label: expandedForm(swapped), say: expandedWords(expandedForm(swapped)), correct: false, mis: 'place-shift', explain: `The tenths and hundredths got switched. The first digit after the point is tenths.` });
    return choiceBody({
      ask: `Which shows ${aStr} in expanded form?`, say: `Which shows ${sayStr(aStr)} in expanded form?`, opts,
      spec: { op: 'expanded', args: [aStr], expect: exp },
      worked: [`Write what each digit is worth, place by place.`, `${aStr} = ${exp}.`],
      why: `${exp}. Each part is one digit times its place.`,
      model: { kind: 'place-value-chart', data: { number: aStr } },
    }, r);
  }
  return expandedBody(r, aStr);
}

/** The number for an expanded form: 10 + 4 + 0.8 + 0.03 (ones, then tenths and hundredths). */
function expandedBody(r: Rng, aStr: string): Body | null {
  const a = Q.dec(aStr), exp = expandedForm(a), [w, f] = plain(aStr).split('.');
  const digits = { d1: Number(f[0]), d2: Number(f[1]) };
  const nonzero = `${w}${f}`.split('').filter((c) => c !== '0');
  const swapped = Q.dec(`${w}.${digits.d2}${digits.d1}`);
  const wrong: Wrong[] = [];
  const squeezed = Q.dec(`${nonzero.slice(0, nonzero.length - 2).join('') || '0'}.${aStr.split('.')[1]}`);
  if (plain(aStr).split('.')[0].includes('0')) wrong.push({ value: squeezed, mis: 'placeholder-zero', explain: `That leaves out an empty place. ${exp.split(' + ')[0]} has a place that needs a 0.` });
  wrong.push({ value: Q.int(Number(plain(aStr).replace('.', ''))), mis: 'ignore-point', explain: `That reads every part as a whole number. Parts like ${digits.d1 ? `0.${digits.d1}` : `0.0${digits.d2}`} are less than 1.` });
  if (!swapped.eq(a)) wrong.push({ value: swapped, mis: 'place-shift', explain: `The tenths and hundredths got switched. Tenths come right after the point.` });
  wrong.push({ value: a.mul(Q.int(10)), mis: 'place-shift', explain: `Every digit there is one place too big. Start with the largest part: ${exp.split(' + ')[0]}.` });
  return numeric({
    ask: `What number is ${exp}?`, say: `What number is ${expandedWords(exp)}?`, entry: 'number', style: 'decimal', answer: a, wrong,
    spec: { op: 'expanded', args: [aStr], expect: exp },
    worked: [`Put each part in its place: ${exp}.`, `Together: ${aStr}.`],
    why: `${aStr}. Each part of ${exp} fills its own place.`,
    model: { kind: 'place-value-chart', data: { number: aStr } },
  }, r);
}

/* ------------------------------------------------------------------ cmp: comparing decimals (NBT.3b) */

function compareStory(A: string, B: string): string {
  const k = Math.max(placesOf(A), placesOf(B));
  const pa = Q.dec(plain(A)).toDecimal(k);
  const pb = Q.dec(plain(B)).toDecimal(k);
  const lead = `Line them up by place: ${pa} and ${pb}.`;
  const [wa, fa = ''] = plain(pa).split('.');
  const [wb, fb = ''] = plain(pb).split('.');
  if (wa !== wb) {
    const big = Number(wa) > Number(wb) ? A : B;
    return `${lead} The whole numbers are different: ${wa} and ${wb}, so ${big} is greater.`;
  }
  for (let i = 0; i < k; i++) {
    if (fa[i] !== fb[i]) {
      const name = placeName(-(i + 1));
      const big = fa[i] > fb[i] ? A : B;
      const same = i > 0 ? ` The ${i === 1 ? 'tenths match' : 'tenths and hundredths match'}.` : '';
      const e = -(i + 1);
      return `${lead}${same} Compare ${name}: ${fa[i]} ${unitName(e, Number(fa[i]))} and ${fb[i]} ${unitName(e, Number(fb[i]))}. ${big} has more, so ${big} is greater.`;
    }
  }
  return equalStory(A, B);
}

/** Equal values written differently (2.87 and 2.870): name each place instead of showing two identical strings. */
function equalStory(A: string, B: string): string {
  const [short, long] = placesOf(A) <= placesOf(B) ? [A, B] : [B, A];
  const parts = (s: string): string[] => {
    const [w, f = ''] = plain(s).split('.');
    const out: string[] = Number(w) === 0 ? [] : [`${w} ${Number(w) === 1 ? 'one' : 'ones'}`];
    f.split('').forEach((d, i) => out.push(`${d === '0' ? 'zero' : d} ${unitName(-(i + 1), Number(d) === 1 ? 1 : 2)}`));
    return out;
  };
  const list = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const extra = parts(long).slice(parts(short).length);
  const nothing = extra.length === 1 ? `${extra[0][0].toUpperCase()}${extra[0].slice(1)} adds nothing` : `${list(extra).replace(/^z/, 'Z')} add nothing`;
  return `${short} is ${list(parts(short))}. ${long} is ${list(parts(long))}. ${nothing}, so they are equal.`;
}

function cmpPair(r: Rng, rung: number): [string, string] | null {
  const w = r.int(0, 9);
  if (rung === 1) {
    const w2 = r.chance(0.7) ? w : r.int(0, 9);
    return [`${w}.${r.int(1, 9)}`, `${w2}.${r.int(1, 9)}`];
  }
  if (rung === 2) {
    const a = r.int(11, 99);
    const b = r.int(11, 99);
    if (a % 10 === 0 || b % 10 === 0) return null;
    return [`${w}.${a}`, `${w}.${b}`];
  }
  if (rung === 3 || rung === 4) {
    // the length trap: tenths against hundredths, half the time each way
    const t = r.int(2, 9);
    const trapLonger = r.chance(0.5);
    const h = trapLonger ? r.int(11, 10 * t - 1) : r.int(10 * t + 1, 99);
    if (h % 10 === 0) return null;
    return [`${w}.${t}`, `${w}.${h}`];
  }
  // rung 5: thousandths
  const t = r.int(1, 9);
  const u = r.int(0, 9);
  const two = `${w}.${t}${u}`;
  if (u === 0) return null;
  const v = r.int(1, 9);
  const three = r.chance(0.5) ? `${w}.${t}${r.int(0, 9)}${v}` : `${w}.${r.int(0, 9)}${r.int(0, 9)}${v}`;
  if (Q.dec(two).eq(Q.dec(three))) return null;
  return r.chance(0.3) ? [`${w}.${t}`, three] : [two, three];
}

function genCmp(r: Rng, rung: number): Body | null {
  let pair: [string, string] | null;
  if (rung === 4 && r.chance(0.4)) {
    const base = `${r.int(0, 9)}.${r.int(1, 9)}`; // 0.5 and 0.50: no thousandths before rung 5
    pair = [base, base + '0'];
  } else if (rung === 5 && r.chance(0.25)) {
    // rung 5 is the thousandths rung, so one side always reaches thousandths: 2.45 and 2.450, or 2.4 and 2.400
    const tenths = `${r.int(0, 9)}.${r.int(1, 9)}`;
    const base = r.chance(0.7) ? `${tenths}${r.int(1, 9)}` : tenths;
    pair = [base, base.length === tenths.length ? `${base}00` : `${base}0`];
  } else pair = cmpPair(r, rung);
  if (!pair) return null;
  const [A, B] = r.chance(0.5) ? pair : [pair[1], pair[0]];
  return cmpBody(r, A, B, r.chance(0.6));
}

/** The story in two steps. Its last sentence says the answer, so help (every step but the last) stops before it (12/21). */
function comparingSteps(story: string, tail: string): string[] {
  const k = story.lastIndexOf('. ') + 1;
  return [story.slice(0, k), story.slice(k + 1) + tail];
}

/** A comparing problem for two given decimals: the explanations, wrong-answer ideas and picture every comparing problem gets. */
function cmpBody(r: Rng, A: string, B: string, askGreater: boolean): Body | null {
  const qa = Q.dec(A);
  const qb = Q.dec(B);
  const c = qa.cmp(qb);
  const word = askGreater ? 'greater' : 'less';
  const correctLabel = c === 0 ? 'They are equal' : (c > 0) === askGreater ? A : B;
  const believedMis = (picked: string): string | undefined => {
    const other = picked === A ? B : A;
    const larger = askGreater ? picked : other;
    const smaller = larger === A ? B : A;
    if (placesOf(larger) > placesOf(smaller)) return 'longer-is-larger';
    if (placesOf(larger) < placesOf(smaller)) return 'shorter-is-larger';
    return undefined;
  };
  const story = compareStory(A, B);
  const pickExplain = (picked: string) => {
    const mis = believedMis(picked);
    if (mis === 'longer-is-larger') return `More digits doesn\u2019t make a decimal greater. Line the numbers up by place and compare the biggest place first.`;
    if (mis === 'shorter-is-larger') return `Fewer digits doesn\u2019t make a decimal greater either. Line the numbers up by place and compare the biggest place first.`;
    return `Line the numbers up by place and compare the biggest place first.`;
  };
  const opts: Opt[] = [A, B].map((x) => ({ label: x, say: sayStr(x), correct: x === correctLabel, mis: x === correctLabel ? undefined : believedMis(x), explain: pickExplain(x), value: Q.dec(x) }));
  opts.push({ label: 'They are equal', correct: c === 0, explain: `Line them up by place. Do the tenths match? The hundredths?` });
  return choiceBody({
    ask: `Which is ${word}: ${A} or ${B}?`, say: `Which is ${word}: ${sayStr(A)} or ${sayStr(B)}?`, opts,
    spec: { op: 'compare', args: [A, B, word], expect: c === 0 ? 'equal' : correctLabel === A ? 'A' : 'B' },
    worked: comparingSteps(story, c === 0 || askGreater ? '' : ` So ${correctLabel} is less.`),
    why: c === 0 ? `They are equal. ${story}` : `${correctLabel}. ${story.replace(/ so (\S+) is greater\./, ' so $1 is greater.')}${askGreater ? '' : ` That makes ${correctLabel} the lesser one.`}`,
    model: { kind: 'place-value-chart', data: { a: A, b: B } },
  }, r, true);
}

/**
 * A comparing problem built from two numbers the game already has (Rusty's scouting call: the
 * army's strength against the monsters'). The game picks the numbers in the form of the student's
 * rung; everything else is the generator's own (battle.ts).
 */
export function compareWith(A: string, B: string, word: 'greater' | 'less', rung: number, seed: number): Problem {
  if (!/^\d+(\.\d+)?$/.test(A) || !/^\d+(\.\d+)?$/.test(B) || A === B) throw new Error(`compareWith: ${A} and ${B}`);
  const body = cmpBody(rng(seed), A, B, word === 'greater');
  if (!body) throw new Error(`compareWith: ${A} and ${B}`);
  return { id: `cmp.${rung}.${seed >>> 0}`, skill: 'cmp', rung, standard: SKILLS.cmp.standard, ...body };
}

/* ------------------------------------------------------------------ problems from given numbers (M2l): Rusty's reports and Hank's orders */

const given = (skill: 'read' | 'round' | 'addsub' | 'p10', rung: number, seed: number, body: Body | null): Problem | null =>
  (body ? { id: `${skill}.${rung}.${seed >>> 0}`, skill, rung, standard: SKILLS[skill].standard, ...body } : null);

/** Write a decimal from its name, or (rung 3) from its expanded form. Null if the number doesn't fit the rung. */
export function writeWith(aStr: string, rung: number, seed: number): Problem | null {
  const [w, f = ''] = plain(aStr).split('.'), k = f.length;
  if (rung === 3) return k === 2 && f[1] !== '0' && Number(w) > 0 ? given('read', rung, seed, expandedBody(rng(seed), aStr)) : null;
  if (k !== (rung === 4 ? 3 : rung) || f.endsWith('0')) return null;
  return given('read', rung, seed, writeBody(rng(seed), Number(w), Number(f), k));
}

/** Round a given decimal. Rung 4's numbers have a 9 in them. Null if the number doesn't fit the rung. */
export function roundWith(vStr: string, p: number, rung: number, seed: number): Problem | null {
  const f = plain(vStr).split('.')[1] ?? '';
  if (f.length <= p || f.endsWith('0')) return null;
  if (rung === 4 ? !nineOf(vStr, p) : p !== rung - 1) return null;
  return given('round', rung, seed, roundBody(rng(seed), vStr, p, rung === 4));
}

/** A given decimal times (rung 2) or divided by (rung 3) 10 or 100: gold into silver or copper coins, and back. */
export function powerWith(aStr: string, k: number, rung: 2 | 3, seed: number): Problem | null {
  const f = plain(aStr).split('.')[1] ?? '';
  if (!f || f.endsWith('0') || (rung === 3 && (f.length + k > 3 || aStr.startsWith('0.')))) return null;
  return given('p10', rung, seed, rung === 2 ? p10Times(rng(seed), aStr, k, 2) : p10Shared(rng(seed), aStr, k));
}

/** Add or subtract two given decimals. Null if the pair doesn't fit the rung (regrouping, lengths) or is an EOU item. */
export function addSubWith(aStr: string, bStr: string, op: 'add' | 'sub', rung: number, seed: number): Problem | null {
  const fa = plain(aStr).split('.')[1] ?? '', fb = plain(bStr).split('.')[1] ?? '', la = fa.length, lb = fb.length;
  if (fa.endsWith('0') || fb.endsWith('0')) return null;
  const regroup = op === 'add' ? Number(fa) + Number(fb) >= 10 : Number(fa) < Number(fb);
  const fits = rung <= 2 ? la === 1 && lb === 1 && regroup === (rung === 2) : rung === 3 ? la === 2 && lb === 2 : rung === 4 ? la + lb === 3 && la > 0 && lb > 0 : op === 'sub' && la === 0 && lb === 2;
  if (!fits || (op === 'sub' && !Q.dec(aStr).gt(Q.dec(bStr)))) return null;
  return given('addsub', rung, seed, addSubBody(rng(seed), aStr, bStr, op === 'add', rung));
}

/* ------------------------------------------------------------------ round: rounding decimals (NBT.4) */

const TARGET = ['whole number', 'tenth', 'hundredth'];

function genRound(r: Rng, rung: number): Body | null {
  let vStr: string;
  let p: number;
  const w = r.int(1, 19);
  // Up and down about as often as each other (M4f). Until 12/30, always rounding down was right 82 times in 100 on step 1, and that is a known mistake.
  if (rung === 1) {
    p = 0;
    vStr = r.chance(0.5) ? `${w}.${r.int(5, 9)}${r.int(1, 9)}` : r.chance(0.5) ? `${w}.4${r.int(5, 9)}` : r.chance(0.25) ? `${w}.${r.int(1, 9)}` : `${w}.${r.int(0, 3)}${r.int(1, 9)}`;
  } else if (rung === 2) {
    p = 1;
    vStr = r.chance(0.5) ? `${w}.${r.int(0, 8)}${r.int(5, 9)}` : r.chance(0.5) ? `${w}.${r.int(0, 9)}4${r.int(5, 9)}` : `${w}.${r.int(0, 9)}${r.int(1, 4)}`;
  } else if (rung === 3) {
    p = 2;
    vStr = `${w}.${r.int(0, 9)}${r.int(0, 8)}${r.int(1, 9)}`;
  } else {
    const kind = nineKind(r);
    p = kind === 'next' ? 2 : r.pick([1, 2]);
    vStr = nineNumber(r, String(w), p, kind);
  }
  return roundBody(r, vStr, p, rung === 4);
}

/**
 * Step 4's numbers all have a 9 where it catches the eye, and the 9 only sometimes makes the next place change (M4f) [Sean 12/30, 6:16 PM: "it becomes
 * a pattern where the correct answer is almost always the next whole number… We probably have to throw in some other random things that don't test
 * that but… look similar"]. He was right: the next whole number was the answer 74 times in 100, rounding up was right every time, and so was the
 * right-hand end of the number line.
 *
 *   whole   3.96 → 4.0, 6.997 → 7.00   the 9 (or both of them) rounds up into the whole number
 *   next    2.495 → 2.50               the 9 rounds up into the next place, and the whole number stays
 *   stays   3.94 → 3.9, 2.493 → 2.49   the 9 is in the place asked for, and the next digit is under 5
 *   beside  3.89 → 3.9, 2.479 → 2.48   the 9 is the digit that decides, and nothing carries
 *   apart   3.649 → 3.6, 2.948 → 2.95  the 9 is somewhere it doesn't matter
 */
export type NineKind = 'whole' | 'next' | 'stays' | 'beside' | 'apart';
export const nineKind = (r: Rng): NineKind => r.pick(['whole', 'whole', 'whole', 'whole', 'next', 'next', 'next', 'next', 'stays', 'stays', 'stays', 'stays', 'stays', 'stays', 'stays', 'beside', 'beside', 'apart', 'apart', 'apart']);
export function nineNumber(r: Rng, w: string, p: number, kind: NineKind): string {
  const d = (a: number, b: number) => String(r.int(a, b));
  if (p === 1) return `${w}.${kind === 'whole' || kind === 'next' ? `9${d(5, 9)}` : kind === 'stays' ? `9${d(1, 4)}` : kind === 'beside' ? `${d(0, 8)}9` : `${d(1, 8)}49`}`;
  return `${w}.${kind === 'whole' ? `99${d(5, 9)}` : kind === 'next' ? `${d(0, 8)}9${d(5, 9)}` : kind === 'stays' ? `${d(0, 9)}9${d(1, 4)}` : kind === 'beside' ? `${d(0, 8)}${d(1, 8)}9` : `9${d(1, 8)}${d(1, 8)}`}`;
}
/** Which of those a number is, rounded to so many places; null when there's no 9 in its decimals. */
export function nineOf(vStr: string, p: number): NineKind | null {
  const f = plain(vStr).split('.')[1] ?? '', up = Number(f[p] ?? 0) >= 5;
  if (p < 1 || f.length <= p || !f.includes('9')) return null;
  return f[p - 1] === '9' ? (!up ? 'stays' : /^9+$/.test(f.slice(0, p)) ? 'whole' : 'next') : f[p] === '9' ? 'beside' : 'apart';
}

function roundBody(r: Rng, vStr: string, p: number, nines: boolean): Body | null {
  const nine = nines && ['whole', 'next'].includes(nineOf(vStr, p) ?? ''), stays = p > 0 && !nine && plain(vStr).split('.')[1][p - 1] === '9' && Number(plain(vStr).split('.')[1][p]) < 5;
  const v = Q.dec(vStr);
  const ans = roundTo(v, p);
  const lo = truncTo(v, p);
  const hi = lo.add(PLACE_INV(p));
  const nextDigit = Number(plain(vStr).split('.')[1][p]);
  const ansS = ans.toDecimal(p);
  const loS = lo.toDecimal(p);
  const hiS = hi.toDecimal(p);
  const up = ans.eq(hi);
  const target = TARGET[p];
  const nextName = placeName(-(p + 1));
  const wrong: Wrong[] = [];
  if (p < 2) {
    const two = roundTo(roundTo(v, p + 1), p);
    if (!two.eq(ans) && placesOf(vStr) > p + 1) wrong.push({ value: two, display: two.toDecimal(p), mis: 'double-round', explain: `That rounds twice, starting from the right. Look only at the ${nextName} digit, the one just right of the ${target} place.` });
  }
  if (up) wrong.push({ value: lo, display: loS, mis: 'truncate', explain: `That cuts the number off. Look at the ${nextName} digit to decide whether to round up or down.` });
  else if (stays) wrong.push({ value: hi, display: hiS, mis: 'own-digit', explain: `The 9 is in the ${target}s place, but it isn\u2019t the digit that decides. Look one place to its right, at the ${nextName} digit: is it 5 or more?` });
  else wrong.push({ value: hi, display: hiS, mis: 'always-up', explain: `Rounding doesn\u2019t always go up. Look at the ${nextName} digit: is it 5 or more?` });
  const wrongPlace = p === 0 ? roundTo(v, 1) : roundTo(v, p - 1);
  if (!wrongPlace.eq(v)) wrong.push({ value: wrongPlace, display: wrongPlace.toDecimal(p === 0 ? 1 : p - 1), mis: 'round-wrong-place', explain: `That rounds to the nearest ${p === 0 ? 'tenth' : TARGET[p - 1]}. This one asks for the nearest ${target}.` });
  if (nine) {
    // the 9 that rounds up: e.g. 3.96 -> 4.0
    const baseStr = loS; // e.g. "3.9" or "1.29"
    const head = baseStr.slice(0, -1);
    const noCarry = Q.dec(head + '0');
    wrong.unshift({ value: noCarry, display: noCarry.toDecimal(p), mis: 'nine-no-carry', explain: `Rounding the 9 up makes 10 ${placeName(-p)}. Ten ${placeName(-p)} regroup as 1 in the next place to the left.` });
  }
  const half = nextDigit === 5 && placesOf(vStr) === p + 1;
  const more: Wrong[] = [];
  for (const q of [0, 1, 2]) {
    if (q === p || q >= placesOf(vStr)) continue;
    more.push({ value: roundTo(v, q), mis: 'round-wrong-place', explain: `That rounds to the nearest ${TARGET[q]}. This one asks for the nearest ${target}.` });
  }
  if (!up) more.push({ value: lo.sub(PLACE_INV(p)), mis: 'round-down-less', explain: `Rounding down doesn\u2019t take 1 away. Which two numbers is ${vStr} between?` });
  if (p > 0) more.push({ value: roundTo(v, 0).add(ans.sub(Q.int(v.floor()))), mis: 'round-both-parts', explain: `That rounds the whole number and the decimal part separately. Which two numbers is ${vStr} between?` });
  more.push({ value: v, mis: 'round-wrong-place', explain: `That is ${vStr} itself. Rounding it finds the closest ${target}.` });
  // Two wrong answers at least, or `numeric` throws the problem out: 3.94 lost its place that way, because 4.0 and 4 are one number (M4f).
  for (const m of more) if (new Set(wrong.map((x) => x.value.toJSON()).filter((k) => k !== ans.toJSON())).size < 2 && !m.value.eq(ans) && !wrong.some((x) => x.value.eq(m.value))) wrong.push(m);
  return numeric({
    ask: `Round ${vStr} to the nearest ${target}.`, say: `Round ${sayStr(vStr)} to the nearest ${target}.`,
    entry: 'number', style: 'decimal', answer: ans, min: p, wrong, more,
    spec: { op: 'round', args: [vStr, String(p)], expect: ans.toJSON() },
    worked: [
      `${vStr} is between ${loS} and ${hiS}.`,
      `Look at the ${nextName} digit: ${nextDigit}. ${nextDigit >= 5 ? `It is 5 or more, so round up to ${hiS}.` : `It is less than 5, so round down to ${loS}.`}`,
    ],
    why: half
      ? `${ansS}. ${vStr} is exactly halfway between ${loS} and ${hiS}, and halfway rounds up.`
      : `${ansS}. ${vStr} is between ${loS} and ${hiS}, and it is closer to ${ansS}.`,
    model: { kind: 'number-line', data: { lo: loS, hi: hiS, value: vStr } },
  }, r);
}

/* ------------------------------------------------------------------ addsub: adding and subtracting decimals (NBT.7, Unit 2) */

/** The steps of a sum or a difference, place by place. */
export function columnSteps(aStr: string, bStr: string, op: 'add' | 'sub'): string[] {
  const k = Math.max(placesOf(aStr), placesOf(bStr));
  const A = Q.dec(plain(aStr)).mul(P10(k)).n;
  const B = Q.dec(plain(bStr)).mul(P10(k)).n;
  const steps: string[] = [`Line up ones with ones and tenths with tenths: ${Q.dec(aStr).toDecimal(k)} ${op === 'add' ? '+' : '\u2212'} ${Q.dec(bStr).toDecimal(k)}.`];
  if (op === 'add') {
    let carry = 0;
    let a = A, b = B;
    for (let i = 0; i < k; i++) {
      const da = a % 10, db = b % 10;
      const s = da + db + carry;
      const name = placeName(-(k - i));
      steps.push(`${name[0].toUpperCase() + name.slice(1)}: ${da} + ${db}${carry ? ' + 1 regrouped' : ''} = ${s}${s >= 10 ? `. That\u2019s 1 ${i === k - 1 ? 'one' : placeName(-(k - i - 1)).replace(/s$/, '')} and ${s - 10} ${unitName(-(k - i), s - 10)}` : ''}.`);
      carry = s >= 10 ? 1 : 0;
      a = Math.floor(a / 10);
      b = Math.floor(b / 10);
    }
    steps.push(`Whole numbers: ${a} + ${b}${carry ? ' + 1 regrouped' : ''} = ${a + b + carry}.`);
  } else {
    // Regroup first (right to left), then subtract each place. Handles zeros: 13.00 becomes 12 ones, 9 tenths, 10 hundredths.
    const da: number[] = [], db: number[] = [];
    let a = A, b = B;
    for (let i = 0; i < k; i++) { da.push(a % 10); db.push(b % 10); a = Math.floor(a / 10); b = Math.floor(b / 10); }
    let wa = a;
    const wb = b;
    const top = da.slice();
    let borrow = 0;
    for (let i = 0; i < k; i++) {
      top[i] -= borrow;
      if (top[i] < db[i]) { top[i] += 10; borrow = 1; } else borrow = 0;
    }
    wa -= borrow;
    const regrouped = top.some((d, i) => d !== da[i]) || wa !== a;
    if (regrouped) {
      const parts = [`${wa} ${wa === 1 ? 'one' : 'ones'}`];
      for (let i = k - 1; i >= 0; i--) parts.push(`${top[i]} ${unitName(-(k - i), top[i])}`);
      steps.push(`Some places don\u2019t have enough, so regroup: ${Q.dec(aStr).toDecimal(k)} becomes ${parts.join(', ')}.`);
    }
    for (let i = 0; i < k; i++) {
      const name = placeName(-(k - i));
      steps.push(`${name[0].toUpperCase() + name.slice(1)}: ${top[i]} \u2212 ${db[i]} = ${top[i] - db[i]}.`);
    }
    steps.push(`Whole numbers: ${wa} \u2212 ${wb} = ${wa - wb}.`);
  }
  return steps;
}

function digitwise(aStr: string, bStr: string, f: (x: number, y: number) => number): Q {
  const k = Math.max(placesOf(aStr), placesOf(bStr));
  const pa = plain(Q.dec(aStr).toDecimal(k)).replace('.', '');
  const pb = plain(Q.dec(bStr).toDecimal(k)).replace('.', '');
  const n = Math.max(pa.length, pb.length);
  const xa = pa.padStart(n, '0'), xb = pb.padStart(n, '0');
  let out = '';
  for (let i = 0; i < n; i++) out += String(f(Number(xa[i]), Number(xb[i])));
  return Q.scaled(Number(out), k);
}

/** Every other named slip that fits this sum or difference, for a typed answer. */
function addSubMore(aStr: string, bStr: string, add: boolean): Wrong[] {
  const a = Q.dec(aStr), b = Q.dec(bStr), ka = placesOf(aStr), kb = placesOf(bStr), k = Math.max(ka, kb), out: Wrong[] = [];
  const ia = Number(plain(aStr).replace('.', '')), ib = Number(plain(bStr).replace('.', ''));
  const fa = plain(Q.dec(aStr).toDecimal(k)).split('.')[1] ?? '', fb = plain(Q.dec(bStr).toDecimal(k)).split('.')[1] ?? '';
  if (ka !== kb) {
    const a2 = a.div(P10(k - ka)), b2 = b.div(P10(k - kb));
    out.push({ value: add ? a2.add(b2) : a2.gt(b2) ? a2.sub(b2) : b2.sub(a2), mis: 'right-align', explain: `That lines up the last digits. Line up ones with ones and tenths with tenths instead.` });
  }
  if (add) {
    out.push({ value: digitwise(aStr, bStr, (x, y) => (x + y) % 10), mis: 'regroup-skip', explain: `Ten in any place make 1 in the place to its left. Check each place for a regroup.` });
    // the decimal parts added as if they were whole numbers: 2.7 + 1.6 written as 3.13
    const s = Number(fa) + Number(fb);
    if (s >= 10 ** k) out.push({ value: Q.int(a.floor() + b.floor()).add(Q.scaled(s, k + 1)), mis: 'regroup-skip', explain: `The decimal parts make more than 1 whole together. Regroup 1 whole into the ones.` });
  } else {
    out.push({ value: digitwise(aStr, bStr, (x, y) => Math.abs(x - y)), mis: 'smaller-from-larger', explain: `That subtracts the smaller digit from the larger in each place. When the top digit is smaller, regroup from the next place first.` });
    if (Number(fa) < Number(fb)) out.push({ value: a.sub(b).add(Q.int(1)), mis: 'borrow-skip', explain: `When you regroup 1 one into smaller places, the ones go down by 1. Check the ones.` });
  }
  if (ka === kb && k > 0) out.push({ value: Q.int(add ? ia + ib : ia - ib), mis: 'ignore-point', explain: `That treats them like whole numbers. The decimal point marks where the ones end.` });
  out.push({ value: add ? (a.gt(b) ? a.sub(b) : b.sub(a)) : a.add(b), mis: 'wrong-operation', explain: add ? `That subtracts. The sign says to add.` : `That adds. The sign says to subtract.` });
  return out;
}

function genAddSub(r: Rng, rung: number): Body | null {
  const add = rung === 5 ? false : r.chance(0.5);
  let aStr: string, bStr: string;
  if (rung === 1 || rung === 2) {
    const x = r.int(0, 9), x2 = r.int(0, 9), y = r.int(1, 9), y2 = r.int(1, 9);
    aStr = `${x}.${y}`;
    bStr = `${x2}.${y2}`;
    if (!add && Q.dec(aStr).lt(Q.dec(bStr))) [aStr, bStr] = [bStr, aStr]; // larger first, THEN check regrouping
    const ya = Number(aStr.split('.')[1]), yb = Number(bStr.split('.')[1]);
    const regroup = add ? ya + yb >= 10 : ya < yb;
    if (regroup !== (rung === 2)) return null;
  } else if (rung === 3) {
    aStr = `${r.int(1, 19)}.${r.int(0, 9)}${r.int(1, 9)}`;
    bStr = `${r.int(1, 9)}.${r.int(0, 9)}${r.int(1, 9)}`;
  } else if (rung === 4) {
    const one = `${r.int(1, 19)}.${r.int(1, 9)}`;
    const two = `${r.int(1, 9)}.${r.int(0, 9)}${r.int(1, 9)}`;
    [aStr, bStr] = r.chance(0.5) ? [one, two] : [two, one];
  } else {
    aStr = String(r.int(2, 20));
    bStr = `${r.int(1, 9)}.${r.int(0, 9)}${r.int(1, 9)}`;
  }
  return addSubBody(r, aStr, bStr, add, rung);
}

function addSubBody(r: Rng, aStr: string, bStr: string, add: boolean, rung: number): Body | null {
  let a = Q.dec(aStr), b = Q.dec(bStr);
  if (!add && a.lt(b)) {
    if (rung === 5) return null;
    [aStr, bStr] = [bStr, aStr];
    [a, b] = [b, a];
  }
  if (!add && a.eq(b)) return null;
  if (isEouItem(add ? 'add' : 'sub', a, b)) return null;
  const ans = add ? a.add(b) : a.sub(b);
  const sym = add ? '+' : '\u2212';
  const wrong: Wrong[] = [];
  const k = Math.max(placesOf(aStr), placesOf(bStr));
  if (rung === 4) {
    const ka = placesOf(aStr), kb = placesOf(bStr);
    const a2 = a.div(P10(k - ka)), b2 = b.div(P10(k - kb));
    const ra = add ? a2.add(b2) : a2.gt(b2) ? a2.sub(b2) : b2.sub(a2);
    wrong.push({ value: ra, mis: 'right-align', explain: `That lines up the last digits. Line up ones with ones and tenths with tenths instead.` });
  }
  if (rung === 2 && add) {
    const y = Number(aStr.split('.')[1]), y2 = Number(bStr.split('.')[1]);
    wrong.push({ value: Q.int(a.floor() + b.floor()).add(Q.scaled(y + y2, 2)), mis: 'regroup-skip', explain: `${y + y2} tenths is more than 9 tenths. Ten tenths make 1 whole, so regroup.` });
  }
  if (rung === 3 && add) {
    const noCarry = digitwise(aStr, bStr, (x, y) => (x + y) % 10);
    wrong.push({ value: noCarry, mis: 'regroup-skip', explain: `Ten in any place make 1 in the place to its left. Check each place for a regroup.` });
  }
  if (!add && rung <= 4 && rung >= 2) {
    wrong.push({ value: digitwise(aStr, bStr, (x, y) => Math.abs(x - y)), mis: 'smaller-from-larger', explain: `That subtracts the smaller digit from the larger in each place. When the top digit is smaller, regroup from the next place first.` });
  }
  if (rung === 5) {
    const whole = Number(aStr), bw = b.floor(), bf = b.sub(Q.int(bw));
    wrong.push({ value: Q.int(whole - bw).add(bf), mis: 'whole-minus-decimal', explain: `That subtracts the whole numbers but keeps ${bf.toDecimal()} as it was. You\u2019re taking away all of ${bStr}.` });
    wrong.push({ value: Q.int(whole - bw).add(Q.int(1).sub(bf)), mis: 'borrow-skip', explain: `When you regroup 1 one into tenths and hundredths, the ones go down by 1. Check the ones.` });
  }
  if (rung === 1) {
    const ia = Number(plain(aStr).replace('.', '')), ib = Number(plain(bStr).replace('.', ''));
    wrong.push({ value: Q.int(add ? ia + ib : ia - ib), mis: 'ignore-point', explain: `That treats them like whole numbers. The decimal point marks where the ones end.` });
  }
  wrong.push({ value: add ? (a.gt(b) ? a.sub(b) : b.sub(a)) : a.add(b), mis: 'wrong-operation', explain: add ? `That subtracts. The sign says to add.` : `That adds. The sign says to subtract.` });
  const steps = columnSteps(aStr, bStr, add ? 'add' : 'sub');
  return numeric({
    ask: `${aStr} ${sym} ${bStr} = ?`, say: `${sayStr(aStr)} ${add ? 'plus' : 'minus'} ${sayStr(bStr)}`,
    entry: 'number', style: 'decimal', answer: ans, wrong, more: addSubMore(aStr, bStr, add), ballpark: true,
    spec: { op: add ? 'add' : 'sub', args: [aStr, bStr], expect: ans.toJSON() },
    worked: [...steps, `${aStr} ${sym} ${bStr} = ${ans.toDecimal()}.`],
    why: `${ans.toDecimal()}. Ones lined up with ones and tenths with tenths: ${aStr} ${sym} ${bStr} = ${ans.toDecimal()}.`,
    model: { kind: 'place-value-chart', data: { a: aStr, b: bStr, op: add ? 'add' : 'sub' } },
  }, r);
}

/* ------------------------------------------------------------------ mulw: multiplying decimals (NBT.7, Unit 3) */

/** 24.6 as its parts: 20, 4 and 0.6. */
export function partsByPlace(s: string): Q[] {
  const p = plain(s);
  const [w, f = ''] = p.split('.');
  const parts: Q[] = [];
  for (let i = 0; i < w.length; i++) if (w[i] !== '0') parts.push(Q.int(Number(w[i]) * 10 ** (w.length - 1 - i)));
  for (let i = 0; i < f.length; i++) if (f[i] !== '0') parts.push(Q.scaled(Number(f[i]), i + 1));
  return parts;
}

function genMulw(r: Rng, rung: number): Body | null {
  let aStr: string, bStr: string;
  if (rung === 1) { aStr = String(r.int(2, 9)); bStr = `0.${r.int(1, 9)}`; }
  else if (rung === 2) { aStr = String(r.int(2, 9)); const yz = r.int(11, 99); if (yz % 10 === 0) return null; bStr = `0.${yz}`; }
  else if (rung === 3) { aStr = String(r.int(2, 9)); bStr = r.chance(0.5) ? `${r.int(1, 9)}.${r.int(1, 9)}` : `${r.int(1, 9)}.${r.int(0, 9)}${r.int(1, 9)}`; }
  else if (rung === 4) { aStr = String(r.int(11, 49)); if (Number(aStr) % 10 === 0) return null; bStr = r.pick([`0.${r.int(1, 9)}`, `0.${r.int(1, 9)}${r.int(1, 9)}`, `${r.int(1, 4)}.${r.int(1, 9)}`]); }
  else { aStr = `${r.int(1, 9)}.${r.int(1, 9)}`; bStr = `${r.int(1, 9)}.${r.int(1, 9)}`; }
  const a = Q.dec(aStr), b = Q.dec(bStr);
  if (isEouItem('mul', a, b)) return null;
  const ans = a.mul(b);
  if (ans.places()! > 2) return null; // decimals to hundredths (NBT.7)
  const ansS = ans.toDecimal();
  const digitsA = Number(plain(aStr).replace('.', '')), digitsB = Number(plain(bStr).replace('.', ''));
  const wrong: Wrong[] = [];
  const ignore = Q.int(digitsA * digitsB);
  wrong.push({ value: ignore, mis: 'ignore-point', explain: `That multiplies as if there were no decimal point. Estimate first: about how big should ${aStr} × ${bStr} be?` });
  const tenth = ans.div(Q.int(10)), tenX = ans.mul(Q.int(10));
  // A size check, not the answer: which power of ten does the product sit between?
  const band = ans.lt(Q.int(1)) ? 'less than 1' : ans.lt(Q.int(10)) ? 'between 1 and 10' : ans.lt(Q.int(100)) ? 'between 10 and 100' : 'more than 100';
  const power = [1, 10, 100, 1000].some((x) => ans.eq(Q.int(x))); // exactly 1, 10 or 100 isn't between two powers of ten (and naming one would give it away)
  const size = `The digits are right, but the size isn\u2019t. Estimate first: ${aStr} × ${bStr} should be ${power ? `between ${ans.div(Q.int(2)).toDecimal()} and ${ans.mul(Q.int(2)).toDecimal()}` : band}.`;
  if (rung <= 2) wrong.push({ value: Q.scaled(digitsA * digitsB, placesOf(bStr) + 1), mis: 'point-misplaced', explain: size });
  else wrong.push({ value: r.chance(0.5) && tenth.places()! <= 3 ? tenth : tenX, mis: 'point-misplaced', explain: size });
  if (rung === 3) {
    const bw = b.floor();
    wrong.push({ value: a.mul(Q.int(bw)).add(b.sub(Q.int(bw))), mis: 'partial-missing', explain: `Part of the area model is missing. Multiply ${aStr} by every part of ${bStr}.` });
  }
  if (rung === 5) {
    const aw = a.floor(), bw = b.floor();
    wrong.push({ value: Q.int(aw * bw).add(a.sub(Q.int(aw)).mul(b.sub(Q.int(bw)))), mis: 'parts-separately', explain: `That multiplies only the wholes together and the tenths together. The area model has four parts, not two.` });
  }
  wrong.push({ value: a.add(b), mis: 'times-as-add', explain: `That adds. ${aStr} × ${bStr} means ${aStr} groups of ${bStr}.` });
  const more: Wrong[] = [];
  {
    // the right digits at the wrong size, either way
    for (const x of [ans.div(Q.int(100)), tenth, tenX, ans.mul(Q.int(100))]) more.push({ value: x, mis: 'point-misplaced', explain: size });
    // the area model with one part, or all but one part
    const parts: Q[] = [];
    for (const x of partsByPlace(aStr)) for (const y of partsByPlace(bStr)) parts.push(x.mul(y));
    const missing = `Part of the area model is missing. Multiply every part of ${aStr} by every part of ${bStr}.`;
    if (parts.length > 1) for (const x of parts) { more.push({ value: ans.sub(x), mis: 'partial-missing', explain: missing }); more.push({ value: x, mis: 'partial-missing', explain: missing }); }
    const aw = Q.int(a.floor()), bw = Q.int(b.floor());
    if (!a.isInt() && !b.isInt()) more.push({ value: aw.mul(bw).add(a.sub(aw).mul(b.sub(bw))), mis: 'parts-separately', explain: `That multiplies only the wholes together and the tenths together. The area model has four parts, not two.` });
    else if (bw.n > 0 && !b.isInt()) more.push({ value: a.mul(bw).add(b.sub(bw)), mis: 'partial-missing', explain: missing });
  }

  let worked: string[];
  let why: string;
  if (rung <= 2) {
    const units = digitsB;
    const name = rung === 1 ? 'tenths' : 'hundredths';
    const u = (n: number) => (n === 1 ? name.replace(/s$/, '') : name);
    worked = [`${aStr} × ${bStr} is ${aStr} groups of ${units} ${u(units)}.`, `${aStr} × ${units} ${u(units)} = ${digitsA * units} ${u(digitsA * units)} = ${ansS}.`];
    why = `${ansS}. ${aStr} groups of ${units} ${u(units)} is ${digitsA * units} ${u(digitsA * units)}, which is ${ansS}.`;
  } else if (rung === 3 || rung === 5) {
    const ps = partsByPlace(aStr), qs = partsByPlace(bStr);
    const products: string[] = [];
    const partials: string[] = [];
    for (const x of ps) for (const y of qs) { products.push(`${x.toDecimal()} × ${y.toDecimal()} = ${x.mul(y).toDecimal()}`); partials.push(x.mul(y).toDecimal()); }
    worked = [
      `Break ${rung === 5 ? `${aStr} into ${ps.map((x) => x.toDecimal()).join(' + ')} and ` : ''}${bStr} into ${qs.map((x) => x.toDecimal()).join(' + ')}.`,
      `Multiply each part (the area model): ${products.join('; ')}.`,
      `Add the parts: ${partials.join(' + ')} = ${ansS}.`,
    ];
    why = `${ansS}. The parts of the area model add up: ${partials.join(' + ')} = ${ansS}.`;
  } else {
    const tens = Math.floor(Number(aStr) / 10) * 10, ones = Number(aStr) % 10;
    const t1 = Q.int(tens).mul(b), t2 = Q.int(ones).mul(b);
    worked = [`Break ${aStr} into ${tens} + ${ones}.`, `${tens} × ${bStr} = ${t1.toDecimal()} and ${ones} × ${bStr} = ${t2.toDecimal()}.`, `Add the parts: ${t1.toDecimal()} + ${t2.toDecimal()} = ${ansS}.`];
    why = `${ansS}. ${tens} × ${bStr} + ${ones} × ${bStr} = ${t1.toDecimal()} + ${t2.toDecimal()} = ${ansS}.`;
  }
  return numeric({
    ask: `${aStr} × ${bStr} = ?`, say: `${sayStr(aStr)} times ${sayStr(bStr)}`,
    entry: 'number', style: 'decimal', answer: ans, wrong, more, ballpark: true,
    spec: { op: 'mul', args: [aStr, bStr], expect: ans.toJSON() },
    worked, why,
    model: { kind: 'area-model', data: { a: aStr, b: bStr } },
  }, r);
}

/* ------------------------------------------------------------------ divd: dividing decimals (NBT.7, Unit 3, Lesson 17) */
/*
 * [Sean 12/18] Hints and worked examples use two methods: renaming in tenths or hundredths
 * ("392 tenths ÷ 4 = 98 tenths", the EOU's own scoring example) and partial quotients with the
 * area model. Wrong choices: quotient-place, partial-quotient (IM), div-smaller (framework + IM),
 * zero-dropped and div-reversed (Claude, unconfirmed; review after Lesson 17).
 */

/** "28 tenths", "1 hundredth", "6 tens": a count of one place's units. */
const units = (n: number, e: number) => `${n} ${unitName(e, n)}`;
/** How many 10^e units a number is, when that's a whole number. */
const countIn = (q: Q, e: number): number | null => {
  const c = q.div(placeVal(e));
  return c.isInt() ? Number(c.toDecimal().replace(/,/g, '')) : null;
};

function divReversed(a: Q, b: Q, aStr: string, bStr: string): Wrong | null {
  const rev = b.div(a);
  if (rev.places() === null || rev.places()! > 2 || rev.eq(a.div(b))) return null;
  return { value: rev, mis: 'div-reversed', explain: `That divides ${bStr} by ${aStr}. In ${aStr} ÷ ${bStr}, the number being divided is ${aStr}.` };
}

function genDivd(r: Rng, rung: number): Body | null {
  if (rung === 5 && r.chance(0.3)) return divSize(r);
  let a: Q, b: Q, ans: Q;
  const wrong: Wrong[] = [];
  let worked: string[], why: string;
  let model: Problem['model'];

  if (rung === 1) {
    // Whole numbers by units (KY.4.NBT.6): 240 ÷ 4 is 24 tens ÷ 4 = 6 tens.
    const d = r.int(2, 9), q = r.int(2, 9), e = r.pick([1, 2]);
    a = Q.int(q * d * 10 ** e); b = Q.int(d); ans = Q.int(q * 10 ** e);
    const aS = a.toDecimal(), ansS = ans.toDecimal();
    const size = `The digits are right, but the size isn\u2019t. ${aS} is ${units(q * d, e)}. How many ${placeName(e)} go in each of ${d} equal shares?`;
    wrong.push({ value: Q.int(q * 10 ** (e - 1)), mis: 'quotient-place', explain: size });
    wrong.push({ value: Q.int(q * 10 ** (e + 1)), mis: 'quotient-place', explain: size });
    worked = [`${aS} is ${units(q * d, e)}.`, `${units(q * d, e)} ÷ ${d} = ${units(q, e)}.`, `${units(q, e)} = ${ansS}.`];
    why = `${ansS}. ${units(q * d, e)} shared into ${d} equal groups is ${units(q, e)} in each, which is ${ansS}.`;
    model = { kind: 'place-value-chart', data: { a: plain(aS), b: String(d) } };
  } else if (rung === 2) {
    // Share tenths or hundredths, one basic fact: 2.8 ÷ 4 is 28 tenths ÷ 4 = 7 tenths.
    const k = r.pick([1, 2]), d = r.int(2, 9), q = r.int(1, 9), n = q * d;
    if (n % 10 === 0) return null; // the dividend should show tenths or hundredths
    a = Q.scaled(n, k); b = Q.int(d); ans = Q.scaled(q, k);
    const aS = a.toDecimal(), ansS = ans.toDecimal();
    const size = `The digits are right, but the size isn\u2019t. ${aS} is ${units(n, -k)}. How many ${placeName(-k)} go in each share?`;
    wrong.push({ value: Q.int(q), mis: 'quotient-place', explain: size });
    wrong.push({ value: Q.scaled(q, k === 1 ? 2 : 1), mis: 'quotient-place', explain: size });
    const rev = divReversed(a, b, aS, String(d));
    if (rev) wrong.push(rev);
    worked = [`${aS} is ${units(n, -k)}.`, `${units(n, -k)} ÷ ${d} = ${units(q, -k)}.`, `${units(q, -k)} = ${ansS}.`];
    why = `${ansS}. ${units(n, -k)} shared into ${d} equal groups is ${units(q, -k)} in each, which is ${ansS}.`;
    model = { kind: 'hundredths-grid', data: { a: aS, b: String(d), share: true } };
  } else if (rung === 3) {
    // Share with regrouping: 7.35 ÷ 5 = 1.47; zeros inside like 6.24 ÷ 3 = 2.08.
    const d = r.int(2, 9);
    const zero = r.chance(0.3);
    const w = r.int(0, 4);
    const qStr = zero ? `${Math.max(1, w)}.0${r.int(1, 9)}` : r.chance(0.6) ? `${w}.${r.int(1, 9)}${r.int(1, 9)}` : `${w}.${r.int(1, 9)}`;
    ans = Q.dec(qStr); b = Q.int(d); a = ans.mul(b);
    if (!a.lt(Q.int(10))) return null; // under 10, so renaming stays a three-digit division (735 hundredths ÷ 5)
    const aS = a.toDecimal(), ansS = ans.toDecimal();
    const evenly = plain(aS).replace('.', '').split('').every((c) => Number(c) % d === 0);
    if (evenly && !zero) return null; // that's sharing place by place, with no regrouping: rung 2 territory
    const k = placesOf(qStr), n = countIn(a, -k)!, qn = countIn(ans, -k)!;
    const parts = partsByPlace(qStr);
    const whole = Q.int(ans.floor()), frac = ans.sub(whole);
    if (!ans.mul(Q.int(10)).lt(Q.int(100))) return null;
    wrong.push({ value: ans.mul(Q.int(10)), mis: 'quotient-place', explain: `The digits are right, but the size isn\u2019t. Estimate first: ${aS} ÷ ${d} is less than ${aS}. Which 2 whole numbers is it between?` });
    if (whole.n > 0 && frac.n > 0) {
      wrong.push({ value: r.chance(0.5) ? whole : frac, mis: 'partial-quotient', explain: `Part of the sharing is missing. Share all of ${aS}: the ones, the tenths and the hundredths.` });
    }
    if (zero) wrong.push({ value: Q.dec(qStr.replace('.0', '.')), mis: 'zero-dropped', explain: `Check each place of your answer. How many tenths does each of the ${d} shares get? Then how many hundredths?` });
    const rev = divReversed(a, b, aS, String(d));
    if (rev) wrong.push(rev);
    worked = [
      `Rename: ${aS} is ${units(n, -k)}, shared into ${d} equal groups.`,
      `Or use the area model: ${parts.map((p) => `${d} × ${p.toDecimal()} = ${p.mul(b).toDecimal()}`).join(', ')}. ${parts.length > 1 ? `Those parts make ${aS}.` : ''}`.trim(),
      `${units(n, -k)} ÷ ${d} = ${units(qn, -k)}, which is ${ansS}. ${parts.length > 1 ? `The area model agrees: ${parts.map((p) => p.toDecimal()).join(' + ')} = ${ansS}.` : ''}`.trim(),
    ];
    why = `${ansS}. ${aS} is ${units(n, -k)}, and ${units(n, -k)} ÷ ${d} = ${units(qn, -k)}, which is ${ansS}.`;
    model = { kind: 'area-model', data: { dividend: aS, divisor: String(d), parts: parts.map((p) => p.toDecimal()) } };
  } else {
    // How many groups. Rung 4: same place (2.4 ÷ 0.3). Rung 5: across places (1.2 ÷ 0.04).
    let k: number, m: number, q: number, n: number;
    if (rung === 4) {
      k = r.pick([1, 1, 2]); m = r.int(2, 9); q = r.int(2, 9); n = q * m;
    } else {
      k = 2; m = r.pick([2, 3, 4, 5, 6, 8, 12, 15, 25, 75]); q = m < 10 ? r.int(2, 40) : r.int(2, 12); n = q * m;
      if (n % 10 !== 0 || n > 400) return null; // the dividend stops at tenths (or ones), up to 4: across places, small numbers
    }
    a = Q.scaled(n, k); b = Q.scaled(m, k); ans = Q.int(q);
    const aS = a.toDecimal(), bS = b.toDecimal(), ansS = ans.toDecimal();
    const small = Q.scaled(q, k);
    if (!small.eq(ans)) wrong.push({ value: small, mis: 'div-smaller', explain: `That answer is less than ${aS}. Dividing by a number less than 1 gives more than you started with. How many groups of ${bS} fit in ${aS}?` });
    const place = q % 10 === 0 && rung === 5 ? Q.int(q / 10) : Q.int(q * 10);
    wrong.push({ value: place, mis: 'quotient-place', explain: `The digits are right, but the size isn\u2019t. Rename both numbers in ${placeName(-k)}, then divide.` });
    const rev = divReversed(a, b, aS, bS);
    if (rev) wrong.push(rev);
    const into = rung === 5 ? 'Rename both in hundredths' : 'Rename both';
    worked = [
      `${aS} ÷ ${bS} asks: how many groups of ${bS} are in ${aS}?`,
      `${into}: ${aS} is ${units(n, -k)}, and ${bS} is ${units(m, -k)}.`,
      `${units(n, -k)} ÷ ${units(m, -k)} = ${ansS}, so ${aS} ÷ ${bS} = ${ansS}.`,
    ];
    why = `${ansS}. ${aS} is ${units(n, -k)}, and ${units(n, -k)} ÷ ${units(m, -k)} = ${ansS}. That is more than ${aS}, because ${bS} is less than 1.`;
    model = { kind: 'hundredths-grid', data: { a: aS, b: bS, groups: true } };
  }

  if (isEouItem('div', a, b)) return null;
  if (ans.places() === null || ans.places()! > 2 || (a.places() ?? 9) > 2 || (b.places() ?? 9) > 2) return null; // decimals to hundredths
  const aStr = a.toDecimal(), bStr = b.toDecimal();
  return numeric({
    ask: `${aStr} ÷ ${bStr} = ?`, say: `${sayStr(aStr)} divided by ${sayStr(bStr)}`,
    entry: 'number', style: 'decimal', answer: ans, wrong, ballpark: true,
    spec: { op: 'div', args: [plain(aStr), plain(bStr)], expect: ans.toJSON() },
    worked, why, model,
  }, r);
}

/** Rung 5, quick reasoning: will the quotient be more or less than the number divided? */
function divSize(r: Rng): Body | null {
  const aStr = r.chance(0.5) ? `${r.int(1, 9)}.${r.int(1, 9)}` : `${r.int(1, 9)}.${r.int(1, 9)}${r.int(1, 9)}`;
  const under = r.chance(0.5);
  const bStr = under ? r.pick([`0.${r.int(2, 9)}`, `0.0${r.int(2, 9)}`, `0.${r.int(1, 9)}5`]) : r.pick([String(r.int(2, 9)), `1.${r.int(1, 9)}`]);
  const a = Q.dec(aStr), b = Q.dec(bStr);
  if (isEouItem('div', a, b)) return null;
  const more = b.lt(Q.int(1));
  const word = more ? 'more' : 'less';
  const opts: Opt[] = [
    { label: `More than ${aStr}`, correct: more, explain: `Is ${bStr} more or less than 1? That decides it.` },
    { label: `Less than ${aStr}`, correct: !more, ...(more ? { mis: 'div-smaller' } : {}), explain: more ? `Dividing doesn\u2019t always make a number smaller. How many groups of ${bStr} fit in ${aStr}: fewer than ${aStr}, or more?` : `Is ${bStr} more or less than 1? That decides it.` },
    { label: `The same as ${aStr}`, correct: false, explain: `Only dividing by 1 leaves a number the same. Is ${bStr} more or less than 1?` },
  ];
  const reason = more
    ? `${bStr} is less than 1, so more than ${aStr} groups of ${bStr} fit in ${aStr}. Dividing by a number less than 1 gives more than you started with.`
    : b.isInt()
      ? `Sharing ${aStr} into ${bStr} equal groups gives each group less than ${aStr}. Dividing by a number more than 1 gives less than you started with.`
      : `${bStr} is more than 1, so fewer than ${aStr} groups of ${bStr} fit in ${aStr}. Dividing by a number more than 1 gives less than you started with.`;
  return choiceBody({
    ask: `Without working it out: is ${aStr} ÷ ${bStr} more or less than ${aStr}?`,
    say: `Without working it out: is ${sayStr(aStr)} divided by ${sayStr(bStr)} more or less than ${sayStr(aStr)}?`,
    opts,
    spec: { op: 'div-size', args: [aStr, bStr], expect: word },
    worked: [`Is ${bStr} more or less than 1?`, reason],
    why: `${word === 'more' ? 'More' : 'Less'} than ${aStr}. ${reason}`,
    model: { kind: 'number-line', data: { values: [aStr], marks: ['0', '1', aStr] } },
  }, r, true);
}

/* ------------------------------------------------------------------ fadd: adding and subtracting fractions (NF.1) */

const RELATED: [number, number][] = [[2, 4], [2, 6], [2, 8], [2, 10], [2, 12], [3, 6], [3, 12], [4, 8], [4, 12], [5, 10], [6, 12]];
const UNRELATED: [number, number][] = [[2, 3], [2, 5], [3, 4], [3, 5], [4, 6], [3, 8], [4, 5], [6, 8], [8, 12], [4, 10], [2, 3], [3, 4]];
function lcmOf(a: number, b: number): number {
  let x = a, y = b;
  while (y) [x, y] = [y, x % y];
  return (a / x) * b;
}

/** A fraction exactly as a student would write it, not reduced: 2 6/18. */
function lit(w: number, n: number, d: number): string {
  return w ? `${w} ${n}/${d}` : `${n}/${d}`;
}

function fracStr(w: number, n: number, d: number): string {
  return w ? `${w} ${n}/${d}` : `${n}/${d}`;
}
function fracSay(w: number, n: number, d: number): string {
  return fractionWords(Q.int(w).add(Q.of(n, d)));
}

function genFadd(r: Rng, rung: number): Body | null {
  const add = r.chance(0.5);
  let d1: number, d2: number;
  if (rung === 1) { d1 = d2 = r.pick([3, 4, 5, 6, 8, 10, 12]); }
  else if (rung === 2) { [d1, d2] = r.pick(RELATED); if (r.chance(0.5)) [d1, d2] = [d2, d1]; }
  else if (rung === 3) { [d1, d2] = r.pick(UNRELATED); if (r.chance(0.5)) [d1, d2] = [d2, d1]; }
  else { [d1, d2] = r.chance(0.5) ? r.pick(RELATED) : r.pick(UNRELATED); if (r.chance(0.5)) [d1, d2] = [d2, d1]; }
  const n1 = r.int(1, d1 - 1), n2 = r.int(1, d2 - 1);
  if (d1 === d2 && n1 === n2) return null;
  if (rung === 1 && add && n1 + n2 === d1 && !r.chance(0.3)) return null; // thirds, and sixths, only ever made 1, so "1" was right 40 times in 100 (M4f)
  const f1 = Q.of(n1, d1), f2 = Q.of(n2, d2);
  if (f1.d !== d1 || f2.d !== d2) return null; // keep fractions in lowest terms so the denominators stay as chosen
  const mixed = rung >= 4;
  const w1 = mixed ? r.int(add ? 1 : 2, 5) : 0;
  const w2 = mixed ? r.int(1, add ? 4 : w1 - 1) : 0;
  const fsum = add ? f1.add(f2) : f1.sub(f2);
  if (rung === 4 && (add ? !fsum.lt(Q.int(1)) : fsum.lt(Q.int(0)))) return null;
  if (rung === 5 && (add ? !fsum.gt(Q.int(1)) : !fsum.lt(Q.int(0)))) return null;
  if (!mixed && !add && !f1.gt(f2)) return null;
  const A = Q.int(w1).add(f1), B = Q.int(w2).add(f2);
  const ans = add ? A.add(B) : A.sub(B);
  if (!ans.gt(Q.int(0))) return null;
  const aS = fracStr(w1, n1, d1), bS = fracStr(w2, n2, d2);
  const sym = add ? '+' : '\u2212';
  const L = lcmOf(d1, d2);
  const e1 = n1 * (L / d1), e2 = n2 * (L / d2);
  const wrong: Wrong[] = [];
  const W = add ? w1 + w2 : w1 - w2;
  if (d1 !== d2 && (add || d1 - d2 >= 2) && (add || n1 > n2)) {
    const across = Q.of(add ? n1 + n2 : n1 - n2, add ? d1 + d2 : d1 - d2);
    wrong.push({ value: Q.int(W).add(across), display: lit(W, add ? n1 + n2 : n1 - n2, add ? d1 + d2 : d1 - d2), mis: 'add-across', explain: `That ${add ? 'adds' : 'subtracts'} the tops and the bottoms. The bottom number names the size of the pieces, so make the pieces the same size first.` });
  }
  if (d1 === d2 && add) wrong.push({ value: Q.int(W).add(Q.of(n1 + n2, d1 + d2)), display: lit(W, n1 + n2, d1 + d2), mis: 'add-across', explain: `That adds the bottoms too. The pieces are still ${pieceNames(d1)[1]}: only the number of pieces changes.` });
  if (d1 === d2 && !add) wrong.push({ value: Q.int(W + n1 - n2), mis: 'denominators-cancel', explain: `The pieces are still ${pieceNames(d1)[1]}. The answer counts ${pieceNames(d1)[1]}, not wholes.` });
  if (d1 !== d2) {
    const top = add ? n1 + n2 : n1 - n2;
    if (top > 0) {
      const p1 = pieceNames(d1)[1];
      wrong.push({ value: Q.int(W).add(Q.of(top, Math.max(d1, d2))), display: lit(W, top, Math.max(d1, d2)), mis: 'keep-one-denominator', explain: `${p1[0].toUpperCase() + p1.slice(1)} and ${pieceNames(d2)[1]} aren\u2019t the same size. Split every piece the same way first.` });
      wrong.push({ value: Q.int(W).add(Q.of(top, d1 * d2)), display: lit(W, top, d1 * d2), mis: 'multiply-bottoms-only', explain: `The bottoms changed, but the tops didn\u2019t. When you split every piece, the number of pieces changes too.` });
    }
  }
  {
    const other = add ? A.sub(B) : A.add(B);
    wrong.push({ value: other.n < 0 ? B.sub(A) : other, mis: 'wrong-operation', explain: add ? `That subtracts. The sign says to add.` : `That adds. The sign says to subtract.` });
  }
  if (mixed) {
    wrong.push({ value: Q.int(W).add(f1), mis: 'wholes-only', explain: `A fraction part got lost. ${add ? 'Add' : 'Subtract'} the wholes, then the fractions.` });
    if (rung === 5 && !add) {
      const flip = f2.sub(f1);
      wrong.push({ value: Q.int(W).add(flip), mis: 'fraction-smaller-from-larger', explain: `You can\u2019t take ${f2.toFraction()} away from ${f1.toFraction()}. Regroup 1 whole into ${pieceNames(L)[1]} first.` });
    }
  }
  const more: Wrong[] = [];
  if (!add && n1 > n2) more.push({ value: Q.int(W).add(Q.of(n1 - n2, d1 + d2)), mis: 'subtract-tops-add-bottoms', explain: `That adds the bottoms. The bottom number names the size of the pieces, so make the pieces the same size first.` });
  if (d1 !== d2) {
    const top = add ? n1 + n2 : n1 - n2;
    // either bottom kept, not only the larger one; and a matched bottom with the old tops
    if (top > 0) for (const x of [d1, d2]) more.push({ value: Q.int(W).add(Q.of(top, x)), mis: 'keep-one-denominator', explain: `The pieces aren\u2019t the same size yet. Split every piece the same way first.` });
    if (top > 0) more.push({ value: Q.int(W).add(Q.of(top, L)), mis: 'multiply-bottoms-only', explain: `The bottoms changed, but the tops didn\u2019t. When you split every piece, the number of pieces changes too.` });
  }
  if (mixed) more.push({ value: Q.int(W), mis: 'wholes-only', explain: `The fraction parts got lost. ${add ? 'Add' : 'Subtract'} the wholes, then the fractions.` }, { value: fsum.n > 0 ? fsum : f2.sub(f1), mis: 'wholes-only', explain: `The whole numbers got lost. ${add ? 'Add' : 'Subtract'} the wholes too.` });
  const pieces = pieceNames(L)[1];
  const worked: string[] = [];
  if (d1 === d2) worked.push(`The pieces are the same size (${pieces}), so ${add ? 'add' : 'subtract'} the number of pieces.`);
  else {
    const conv = (f: Q, e: number) => (f.d === L ? `${f.toFraction()} is already in ${pieces}` : `${f.toFraction()} = ${e}/${L}`);
    worked.push(`Split every piece the same way so the pieces match: ${conv(f1, e1)}, and ${conv(f2, e2)}.`);
  }
  if (!mixed) {
    const top = add ? e1 + e2 : e1 - e2;
    worked.push(`${e1}/${L} ${sym} ${e2}/${L} = ${top}/${L}${Q.of(top, L).toMixed() !== `${top}/${L}` ? ` = ${Q.of(top, L).toMixed()}` : ''}.`);
  } else if (add) {
    const top = e1 + e2;
    if (top >= L) worked.push(`Fractions: ${e1}/${L} + ${e2}/${L} = ${top}/${L}, which is 1 and ${top - L}/${L}.`, `Wholes: ${w1} + ${w2} + 1 = ${w1 + w2 + 1}. Together: ${ans.toMixed()}.`);
    else worked.push(`Fractions: ${e1}/${L} + ${e2}/${L} = ${top}/${L}. Wholes: ${w1} + ${w2} = ${w1 + w2}.`, `Together: ${ans.toMixed()}.`);
  } else if (e1 >= e2) {
    worked.push(`Fractions: ${e1}/${L} \u2212 ${e2}/${L} = ${e1 - e2}/${L}. Wholes: ${w1} \u2212 ${w2} = ${w1 - w2}.`, `Together: ${ans.toMixed()}.`);
  } else {
    worked.push(`You can\u2019t take ${e2}/${L} from ${e1}/${L}, so regroup 1 whole as ${L}/${L}: ${w1} ${e1}/${L} = ${w1 - 1} ${e1 + L}/${L}.`, `Fractions: ${e1 + L}/${L} \u2212 ${e2}/${L} = ${e1 + L - e2}/${L}. Wholes: ${w1 - 1} \u2212 ${w2} = ${w1 - 1 - w2}.`, `Together: ${ans.toMixed()}.`);
  }
  return numeric({
    ask: `${aS} ${sym} ${bS} = ?`, say: `${fracSay(w1, n1, d1)} ${add ? 'plus' : 'minus'} ${fracSay(w2, n2, d2)}`,
    entry: 'fraction', style: 'fraction', answer: ans, wrong, more, ballpark: true,
    spec: { op: add ? 'add' : 'sub', args: [aS, bS], expect: ans.toJSON() },
    worked,
    why: `${ans.toMixed()}. ${d1 === d2 ? `Same-size pieces, so ${add ? 'add' : 'subtract'} the number of pieces.` : `With every piece split into ${pieces}, ${aS} ${sym} ${bS} = ${ans.toMixed()}.`}`,
    model: { kind: 'fraction-bars', data: { a: aS, b: bS, op: add ? 'add' : 'sub', common: L } },
  }, r);
}

/* ------------------------------------------------------------------ fest: benchmark fractions (NF.2b) */

const BENCH_DENS = [3, 4, 5, 6, 8, 10, 12];

function properFrac(r: Rng, dens: number[] = BENCH_DENS): Q | null {
  const d = r.pick(dens);
  const n = r.int(1, d - 1);
  const q = Q.of(n, d);
  return q.d === d ? q : null;
}

function genFest(r: Rng, rung: number): Body | null {
  if (rung === 1) {
    const d = r.pick(BENCH_DENS);
    const n = r.chance(0.2) && d % 2 === 0 ? d / 2 : r.int(1, d - 1);
    if (n * 2 === d && !(d % 2 === 0)) return null;
    const f = Q.of(n, d);
    const shown = `${n}/${d}`;
    const c = Q.of(2 * n, 1).cmp(Q.int(d));
    const opts: Opt[] = [
      { label: 'More than 1/2', say: 'more than one half', correct: c > 0, mis: c > 0 ? undefined : 'bench-by-size', explain: `Double the top and compare it with the bottom: 2 × ${n} = ${2 * n}.` },
      { label: 'Less than 1/2', say: 'less than one half', correct: c < 0, mis: c < 0 ? undefined : 'bench-by-size', explain: `Double the top and compare it with the bottom: 2 × ${n} = ${2 * n}.` },
      { label: 'The same as 1/2', say: 'the same as one half', correct: c === 0, explain: `Double the top: 2 × ${n} = ${2 * n}. Is that exactly the bottom, ${d}?` },
    ];
    void f;
    const verdict = c > 0 ? 'more than' : c < 0 ? 'less than' : 'the same as';
    return choiceBody({
      ask: `Is ${shown} more than, less than, or the same as 1/2?`, say: `Is ${literalFractionWords(shown)} more than, less than, or the same as one half?`, opts,
      spec: { op: 'vs-half', args: [shown], expect: c > 0 ? 'more' : c < 0 ? 'less' : 'same' },
      worked: d % 2 === 0
        ? [`Half of ${d} ${pieceNames(d)[1]} is ${d / 2} ${pieceNames(d)[d / 2 === 1 ? 0 : 1]}.`, `${shown} has ${n}, so it is ${verdict} 1/2.`]
        : [`Double the top: 2 × ${n} = ${2 * n}.`, `${2 * n} is ${2 * n > d ? 'more than' : 'less than'} the bottom, ${d}, so ${shown} is ${verdict} 1/2.`],
      why: `${verdict[0].toUpperCase() + verdict.slice(1)} 1/2. Two times the top is ${2 * n}, which is ${c > 0 ? 'more than' : c < 0 ? 'less than' : 'equal to'} the bottom, ${d}.`,
      model: { kind: 'benchmark-line', data: { values: [shown], marks: ['0', '1/2', '1'] } },
    }, r, true);
  }
  const f1 = properFrac(r), f2 = properFrac(r);
  if (!f1 || !f2 || f1.eq(f2)) return null;
  const sum = f1.add(f2);
  const across = Q.of(f1.n + f2.n, f1.d + f2.d);
  const s1 = f1.toFraction(), s2 = f2.toFraction();
  const L = lcmOf(f1.d, f2.d);
  const e1 = f1.n * (L / f1.d), e2 = f2.n * (L / f2.d);
  const exact = `Split every piece the same way: ${e1}/${L} + ${e2}/${L} = ${e1 + e2}/${L}${Q.of(e1 + e2, L).toMixed() !== `${e1 + e2}/${L}` ? ` = ${Q.of(e1 + e2, L).toMixed()}` : ''}.`;
  if (rung === 2) {
    const c = sum.cmp(Q.int(1));
    const ac = across.cmp(Q.int(1));
    // Two parts on the same side of 1/2 settle it. One on each side doesn't [Sean 1/2/2027: "noting that 3/8 is less than 1/2 while 7/10 is more doesn't help the
    // player answer whether the sum will be more than, less than, or equal to one"], and that was 54 problems in 100. Then it's making a whole, which the FCPS Unit 2
    // framework names (3/4 + 1/4, and one more fourth): what does the bigger part still need, and is the other part more or less than that? Only numbers where
    // that can be seen without computing: the same number of pieces, or pieces of the same size.
    const split = wholeFrom(f1, f2);
    if (split === null) return null;
    const reason = split ? split.reason : f1.gt(Q.of(1, 2)) ? 'Both parts are more than 1/2, so together they are more than 1.' : 'Both parts are less than 1/2, so together they are less than 1.';
    const mk = (want: number, label: string, sayL: string): Opt => ({
      label, say: sayL, correct: c === want, mis: c === want ? undefined : ac === want ? 'add-across' : 'bench-by-size',
      explain: ac === want && c !== want ? `Adding tops and bottoms gives ${across.toFraction()}, but that isn\u2019t how fractions add. ${split ? `What does ${split.hi} need to make 1 whole?` : 'Compare each part with 1/2.'}` : split ? `What does ${split.hi} need to make 1 whole?` : `Compare each part with 1/2 first.`,
    });
    return choiceBody({
      ask: `Is ${s1} + ${s2} more than, less than, or the same as 1?`, say: `Is ${fractionWords(f1)} plus ${fractionWords(f2)} more than, less than, or the same as one?`,
      opts: [mk(1, 'More than 1', 'more than one'), mk(-1, 'Less than 1', 'less than one'), mk(0, 'The same as 1', 'the same as one')],
      spec: { op: 'sum-vs-one', args: [s1, s2], expect: c > 0 ? 'more' : c < 0 ? 'less' : 'same' },
      worked: split ? [`${s1} is ${cmpWord(f1)} 1/2, and ${s2} is ${cmpWord(f2)} 1/2. One of each, so 1/2 can\u2019t settle it.`, split.step, reason]
        : [`Compare each part with 1/2: ${s1} is ${cmpWord(f1)} 1/2, and ${s2} is ${cmpWord(f2)} 1/2.`, reason],
      why: `${c > 0 ? 'More than' : c < 0 ? 'Less than' : 'The same as'} 1. ${reason}`,
      model: { kind: 'benchmark-line', data: { values: [s1, s2], marks: ['0', '1/2', '1', '1 1/2', '2'], ...(split ? { whole: [split.hi, split.need, split.lo] } : {}) } },
    }, r, true);
  }
  if (rung === 3) {
    const marks = [Q.of(1, 2), Q.int(1), Q.of(3, 2), Q.int(2)];
    const dist = marks.map((m) => (sum.gt(m) ? sum.sub(m) : m.sub(sum)));
    const order = dist.map((d, i) => [d, i] as const).sort((x, y) => x[0].cmp(y[0]));
    if (!order[1][0].sub(order[0][0]).gt(Q.of(1, 13))) return null; // the nearest benchmark must be clearly nearest
    const best = order[0][1];
    // The benchmarks have to do the work: each part clearly nearest one of 0, 1/2 and 1 (no 1/4 or 3/4, which
    // sit halfway), and those two adding up to the answer. Before 12/21, 38 of 100 problems broke this, so
    // the help pointed at a wrong answer.
    if (!clearBenchmark(f1) || !clearBenchmark(f2) || !nearestHalf(f1).add(nearestHalf(f2)).eq(marks[best])) return null;
    if (best === 1 && r.chance(0.5)) return null; // "About 1" was right 55 times in 100, out of four choices (M4f)
    const acrossDist = marks.map((m) => (across.gt(m) ? across.sub(m) : m.sub(across)));
    const acrossBest = acrossDist.map((d, i) => [d, i] as const).sort((x, y) => x[0].cmp(y[0]))[0][1];
    const opts: Opt[] = marks.map((m, i) => ({
      label: `About ${m.toMixed()}`, say: `about ${fractionWords(m)}`, correct: i === best, value: m,
      mis: i === best ? undefined : i === acrossBest ? 'add-across' : undefined,
      explain: i === acrossBest && i !== best ? `That fits ${across.toFraction()}, which comes from adding tops and bottoms. Estimate each part with a benchmark instead.` : `Estimate each part: is ${s1} closer to 0, 1/2 or 1? And ${s2}?`,
    }));
    return choiceBody({
      ask: `About how much is ${s1} + ${s2}?`, say: `About how much is ${fractionWords(f1)} plus ${fractionWords(f2)}?`, opts,
      spec: { op: 'nearest-benchmark', args: [s1, s2], expect: marks[best].toJSON() },
      worked: [`Estimate each part: ${s1} is about ${nearestHalf(f1).toMixed()}, and ${s2} is about ${nearestHalf(f2).toMixed()}.`, `Add the estimates: ${nearestHalf(f1).toMixed()} + ${nearestHalf(f2).toMixed()} = ${marks[best].toMixed()}. The exact sum is ${sum.toMixed()}.`],
      why: `About ${marks[best].toMixed()}. ${s1} is about ${nearestHalf(f1).toMixed()}, and ${s2} is about ${nearestHalf(f2).toMixed()}. The exact sum is ${sum.toMixed()}.`,
      model: { kind: 'benchmark-line', data: { values: [sum.toMixed()], marks: ['0', '1/2', '1', '1 1/2', '2'] } },
    }, r, true);
  }
  // rung 4: is a claimed sum reasonable?
  const wrongClaim = r.chance(0.6);
  const claim = wrongClaim ? across : sum;
  const larger = f1.gt(f2) ? f1 : f2;
  const cs = claim.toMixed();
  const opts: Opt[] = wrongClaim
    ? [
        { label: `No. ${larger.toFraction()} is one of the parts, so the sum must be more than ${larger.toFraction()}, and ${cs} is less.`, correct: true, explain: '' },
        { label: `Yes. ${f1.n} + ${f2.n} = ${f1.n + f2.n} and ${f1.d} + ${f2.d} = ${f1.d + f2.d}.`, correct: false, mis: 'add-across', explain: `Adding tops and bottoms isn\u2019t how fractions add. Check the claim with a benchmark: the sum has to be more than each part.` },
        { label: `Can\u2019t tell without working it out exactly.`, correct: false, mis: 'estimate-exact', explain: `You can tell without the exact answer. A sum has to be more than each of its parts.` },
      ]
    : [
        { label: `Yes. ${exact.replace('Split every piece the same way: ', 'With matching pieces, ')}`, correct: true, explain: '' },
        { label: `No. It should be ${across.toFraction()}: add the tops and add the bottoms.`, correct: false, mis: 'add-across', explain: `Adding tops and bottoms isn\u2019t how fractions add. Check: the sum has to be more than each part.` },
        { label: `Can\u2019t tell without working it out exactly.`, correct: false, mis: 'estimate-exact', explain: `An estimate can check it. Is the claim more than each part? Is it about the size your benchmarks say?` },
      ];
  return choiceBody({
    ask: `Someone says ${s1} + ${s2} = ${cs}. Is that reasonable?`, say: `Someone says ${fractionWords(f1)} plus ${fractionWords(f2)} equals ${fractionWords(claim)}. Is that reasonable?`, opts,
    spec: { op: 'claim', args: [s1, s2, claim.toJSON()], expect: wrongClaim ? 'unreasonable' : 'reasonable' },
    worked: [`A sum has to be more than each of its parts, so ${s1} + ${s2} is more than ${larger.toFraction()}.`, exact],
    why: wrongClaim ? `Not reasonable. ${cs} is less than ${larger.toFraction()}, but the sum has to be more than each part.` : `Reasonable. ${exact}`,
    model: { kind: 'benchmark-line', data: { values: [s1, s2, cs], marks: ['0', '1/2', '1', '1 1/2', '2'] } },
  }, r);
}

/** One part more than 1/2 and one less: make a whole with the bigger one, and see if the other is enough. Undefined: both on one side. Null: no quick way to see it. */
function wholeFrom(f1: Q, f2: Q): { hi: string; lo: string; need: string; step: string; reason: string } | undefined | null {
  const half = Q.of(1, 2), hi = f1.gt(f2) ? f1 : f2, lo = f1.gt(f2) ? f2 : f1;
  if (!(hi.gt(half) && lo.lt(half))) return undefined;
  const need = Q.int(1).sub(hi), c = lo.cmp(need), H = hi.toFraction(), L = lo.toFraction(), N = need.toFraction(), many = (d: number) => pieceNames(d)[1], cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  if (lo.d !== hi.d && lo.n !== need.n) return null;
  const how = c === 0 ? '' : lo.d === hi.d ? `${L} and ${N} are both ${many(lo.d)}, and ${lo.n} is ${c > 0 ? 'more' : 'less'} than ${need.n}` : `${L} and ${N} are both ${lo.n} ${lo.n === 1 ? 'piece' : 'pieces'}. ${cap(many(lo.d))} are ${c > 0 ? 'bigger' : 'smaller'} than ${many(hi.d)}`;
  return { hi: H, lo: L, need: N, step: `Make a whole instead. ${H} needs ${N} more to make 1. Is ${L} more than that, less, or the same?`,
    reason: c === 0 ? `${L} is exactly what ${H} needs, so together they make 1.` : `${how}, so ${L} is ${c > 0 ? 'more' : 'less'} than ${H} needs. Together they are ${c > 0 ? 'more' : 'less'} than 1.` };
}

function cmpWord(f: Q): string {
  const c = f.cmp(Q.of(1, 2));
  return c > 0 ? 'more than' : c < 0 ? 'less than' : 'the same as';
}
/** How far a fraction is from 0, 1/2 and 1, nearest first. */
const benchmarkGaps = (f: Q): Q[] => [Q.int(0), Q.of(1, 2), Q.int(1)].map((m) => (f.gt(m) ? f.sub(m) : m.sub(f))).sort((a, b) => a.cmp(b));
/** Clearly nearest one benchmark: 1/4 and 3/4 sit halfway between two, and 3/10 nearly does. */
const clearBenchmark = (f: Q): boolean => { const g = benchmarkGaps(f); return g[1].sub(g[0]).gt(Q.of(1, 9)); };

function nearestHalf(f: Q): Q {
  const marks = [Q.int(0), Q.of(1, 2), Q.int(1)];
  let best = marks[0];
  for (const m of marks) if ((f.gt(m) ? f.sub(m) : m.sub(f)).lt(f.gt(best) ? f.sub(best) : best.sub(f))) best = m;
  return best;
}

/* ------------------------------------------------------------------ share: a fraction is a division (NF.3, Lesson 18) */
/*
 * [Sean 12/23, 6:04 PM] The ladder, approved: none left over, one left over, more than one, fewer things than sharers,
 * and backward from the share. The steps follow his Dec 14 lesson: whole ones first, then split what's left. A story
 * asks every one of these (tales.ts and the places that share things out), so the bare problem is only for its hints.
 */

/** The Learning Commons component's denominators for this standard. */
const SHARERS = [2, 3, 4, 5, 6, 8, 10, 12];
const gcdOf = (a: number, b: number): number => (b ? gcdOf(b, a % b) : a);

function genShare(r: Rng, rung: number): Body | null {
  if (rung === 5) return shareBack(r);
  const d = rung === 1 ? r.int(2, 10) : r.pick(SHARERS.filter((x) => rung === 2 || x > 2));
  const q = rung === 4 ? 0 : rung === 1 ? r.int(2, 9) : r.int(1, d > 6 ? 3 : 6);
  const left = rung === 1 ? 0 : rung === 2 ? 1 : r.int(2, d - 1), a = q * d + left;
  if (left * d > (rung === 4 ? 60 : 40)) return null; // few enough pieces to draw and count
  const A = Q.int(a), D = Q.int(d), ans = A.div(D), ansS = ans.toMixed();
  if (isEouItem('div', A, D)) return null;
  const wrong: Wrong[] = [{ value: D.div(A), mis: 'share-order', explain: `That’s ${d} ÷ ${a}, with ${d} being shared. Look again: what’s being shared, and how many share it?` }];
  const more: Wrong[] = [];
  const those = left === 1 ? 'the 1 left over' : `the ${left} left over`;
  let worked: string[], why: string;
  if (rung === 1) {
    wrong.push({ value: Q.int(a - d), mis: 'story-operation', explain: `That’s ${a} \u2212 ${d}. Sharing equally makes equal groups. How many go in each one?` }, { value: Q.int(a * d), mis: 'story-operation', explain: `That’s ${a} × ${d}. Each share has to be less than all ${a}.` });
    worked = [`Think: ${d} times what number is ${a}?`, `${d} × ${q} = ${a}, so each gets ${q}.`];
    why = `${ansS}. ${d} × ${q} = ${a}, so ${a} ÷ ${d} = ${q}, with none left over.`;
  } else {
    if (q) wrong.push({ value: Q.int(q), mis: 'share-partway', explain: `Each one gets ${q}, but ${those} still ${left === 1 ? 'has' : 'have'} to be shared.` });
    const one = { value: Q.int(q).add(Q.of(1, d)), mis: 'share-partway', explain: `That shares only 1 of ${q ? those : `the ${a}`}. Share all of ${left === 1 ? 'it' : 'them'}.` };
    if (left > 1) (rung === 4 ? wrong : more).push(one);
    // cut into as many pieces as there are things, or into halves, or any other number that isn't the number of sharers
    const cuts = [a, 2, ...SHARERS].filter((x, k, all) => x !== d && x > left && all.indexOf(x) === k);
    for (const [k, x] of cuts.entries()) {
      (k === 0 ? wrong : more).push({ value: Q.int(q).add(Q.of(left, x)), display: q ? `${q} ${left}/${x}` : `${left}/${x}`, mis: 'share-pieces', explain: `That cuts ${q ? `what’s left over` : 'each one'} into ${x} equal pieces. How many are sharing it?` });
    }
    const pieces = `${left} × ${d} = ${left * d} pieces`;
    const same = ans.toMixed() === `${q ? `${q} ` : ''}${left}/${d}` ? '' : ` = ${ansS}`;
    const wholes = `Whole ones first: ${d} × ${q} = ${d * q}, so each gets ${q}, and ${a} \u2212 ${d * q} = ${left} ${left === 1 ? 'is' : 'are'} left over.`;
    const end = `${left * d} ÷ ${d} = ${left} pieces each, and each piece is 1/${d}. So ${a} ÷ ${d} = ${q ? `${q} ` : ''}${left}/${d}${same}.`;
    worked = rung === 2 ? [wholes, `Cut the 1 left over into ${d} equal pieces, one for each.`, `Each piece is 1/${d}, so ${a} ÷ ${d} = ${ansS}.`]
      : rung === 3 ? [wholes, `Cut each of ${those} into ${d} equal pieces. That makes ${pieces}.`, end]
        : [`There aren’t enough for whole ones: ${a} is less than ${d}. So each share is less than 1.`, `Cut each of the ${a} into ${d} equal pieces. That makes ${pieces}.`, end];
    why = `${ansS}. ${q ? `Whole ones first: each gets ${q}. Then ${those} ${left === 1 ? 'gives' : 'give'} each ${left}/${d} more.` : `Each gets ${left} pieces, and each piece is 1/${d}.`} A division is a fraction: ${a} ÷ ${d} = ${a}/${d}${ansS === `${a}/${d}` ? '' : ` = ${ansS}`}.`;
  }
  return numeric({
    ask: `${a} ÷ ${d} = ?`, say: `${intWords(a)} divided by ${intWords(d)}`, entry: 'fraction', style: 'fraction', answer: ans, wrong, more, ballpark: rung > 1, // a whole answer goes in the whole box: whether there's a fraction is the student's to find
    spec: { op: 'div', args: [String(a), String(d)], expect: ans.toJSON() }, worked, why, model: { kind: 'fair-shares', data: { form: 'share', a, d } },
  }, r);
}

/** Step 5: the share is known. How many share it, or how much was shared? Two questions, so copying one part of the fraction isn't enough. */
function shareBack(r: Rng): Body | null {
  const d = r.pick(SHARERS.slice(1)), q = r.chance(0.5) ? 0 : r.int(1, 4), left = r.int(1, d - 1), a = q * d + left, who = r.chance(0.5);
  if (a < 2 || gcdOf(a, d) > 1 || isEouItem('div', Q.int(a), Q.int(d))) return null;
  const share = Q.of(a, d), s = share.toMixed(), ans = who ? d : a;
  const first = 'In a fair share, the top number is what’s being shared, and the bottom number is how many share it.';
  const wrong: Wrong[] = [], more: Wrong[] = [];
  let worked: string[];
  if (who) {
    wrong.push({ value: Q.int(a), mis: 'share-order', explain: `${a} is what’s being shared. How many are sharing it?` }, { value: Q.int(a * d), mis: 'share-partway', explain: `That counts all the pieces. Each one who shares gets ${a} of them.` });
    worked = [first, q ? `Write ${s} with just a top and a bottom: ${q} wholes and ${left}/${d} more make ${a}/${d}.` : `The share is ${s}, and the ${a} on top is the ${a} being shared.`, `${a}/${d} means ${a} ÷ ${d}, so ${d} share it.`];
  } else {
    wrong.push({ value: Q.int(d), mis: 'share-order', explain: `${d} is how many share it. How much do they share?` });
    wrong.push(q ? { value: Q.int(q * d), mis: 'share-partway', explain: `That counts only the whole ones. Each one gets ${left}/${d} more.` } : { value: Q.int(a * d), mis: 'share-partway', explain: `That counts pieces. How many pieces make 1 whole?` });
    if (q) more.push({ value: Q.int(a * d), mis: 'share-partway', explain: `That counts pieces. How many pieces make 1 whole?` });
    worked = q ? [`Whole ones first: ${d} × ${q} = ${d * q}.`, `Then the pieces: ${d} × ${left} = ${d * left} pieces, and every ${d} pieces make 1 whole. That’s ${left} more.`, `${d * q} + ${left} = ${a}, so ${a} were shared.`]
      : [first, `Each gets ${a} pieces, so that’s ${d} × ${a} = ${d * a} pieces in all, and every ${d} pieces make 1 whole.`, `${d * a} ÷ ${d} = ${a}, so ${a} were shared.`];
  }
  return numeric({
    ask: who ? `${a} ÷ ? = ${s}` : `? ÷ ${d} = ${s}`, say: who ? `${intWords(a)} divided by what number equals ${fractionWords(share)}?` : `What number divided by ${intWords(d)} equals ${fractionWords(share)}?`,
    entry: 'number', style: 'fraction', answer: Q.int(ans), wrong, more,
    spec: { op: who ? 'share-by' : 'share-of', args: [String(who ? a : d), s], expect: Q.int(ans).toJSON() }, worked,
    why: `${ans}. ${a} ÷ ${d} = ${a}/${d}${q ? ` = ${s}` : ''}: ${a} shared by ${d}.`,
    model: { kind: 'fair-shares', data: { form: who ? 'who' : 'what', a, d } },
  }, r);
}

/* ------------------------------------------------------------------ KY.5.NF.4a: a fraction of a number (Lesson 19) */

const showFrac = (top: number, bottom: number): string => { const s = Q.of(top, bottom).toMixed(), raw = `${top}/${bottom}`; return s === raw ? raw : `${raw} = ${s}`; };
const sidesAdded = (A: Q, B: Q, aS: string, bS: string): Wrong => ({ value: A.add(B), mis: 'times-as-add', explain: `That’s ${aS} + ${bS}. Area is the length times the width.` });

/**
 * Steps 1 to 3 keep one whole number: groups of a fraction, part of a group, then part of a number that doesn't come out
 * even. [Sean 12/23] Step 1 has only whole-number products, or it would be harder than step 2. It never asks about just
 * enough groups to make the top number (3 groups of 2/3), where copying the 2 would be right.
 */
function genFmul(r: Rng, rung: number): Body | null {
  if (rung >= 4) return partOfPart(r, rung);
  const b = r.pick(SHARERS), t = r.int(rung === 1 ? 1 : 2, b - 1), f = `${t}/${b}`, [one, many] = pieceNames(b);
  if (t >= b || gcdOf(t, b) > 1) return null;
  const n = rung === 1 ? b * r.int(2, Math.max(2, Math.floor(20 / b))) : rung === 2 ? b * r.int(2, 9) : r.int(b + 1, b + 9);
  if (rung === 1 ? n > 20 || n * t > 60 : rung === 2 ? n > 72 || b > 10 : n % b === 0 || n > 15 || n * t > 60) return null;
  const F = Q.of(t, b), N = Q.int(n), ans = N.mul(F), ansS = ans.toMixed(), of = Q.of(n, b), ofS = of.toMixed();
  if (isEouItem('mul', F, N)) return null;
  const grow: Wrong = { value: N.div(F), mis: 'fraction-divide', explain: `That’s ${n} ÷ ${f}. ${f} is less than 1, so the answer has to be less than ${n}.` };
  const wrong: Wrong[] = [], more: Wrong[] = [{ value: N.add(F), mis: 'times-as-add', explain: rung === 1 ? `That’s ${n} + ${f}. ${n} groups of ${f} means ${n} × ${f}.` : `That’s ${f} + ${n}. ${f} of ${n} means ${f} × ${n}.` }];
  const count: Wrong = { value: Q.int(n * t), mis: 'pieces-count', explain: `${n * t} is how many ${many} there are. ${b} ${many} make 1 whole.` };
  const both: Wrong = { value: F, display: `${n * t}/${n * b}`, mis: 'scale-both', explain: `Multiplying the top and the bottom by ${n} gives ${n * t}/${n * b}, and that’s still just ${f}.` };
  let worked: string[], why: string;
  if (rung === 1) {
    wrong.push(count, both, grow);
    if (t > 1) more.push({ value: of, mis: 'one-part', explain: `That’s ${n} groups of just 1/${b}. Each group is ${f}.` });
    worked = [`${f} is less than 1, so ${n} groups of ${f} come to less than ${n}.`, `Each group has ${t} ${t === 1 ? one : many}. In all ${n} groups: ${n} × ${t} = ${n * t} ${many}.`, `${b} ${many} make 1 whole, and ${n * t} ÷ ${b} = ${ansS}. So ${n} × ${f} = ${ansS}.`];
    why = `${ansS}. ${n} groups of ${f} are ${n * t} ${many}, and every ${b} ${many} make 1 whole.`;
  } else {
    const part = `${n} ÷ ${b} = ${rung === 2 ? ofS : `${n}/${b}`}`;
    wrong.push({ value: of, ...(rung === 3 ? { display: `${n}/${b}` } : {}), mis: 'one-part', explain: `That’s only 1/${b} of ${n}. How many ${many} does it ask for?` }, grow, count);
    more.push(both);
    worked = [`${f} is less than 1, so ${f} of ${n} is less than ${n}.`, `First find 1/${b} of ${n}: ${part}.`,
      rung === 2 ? `Then take ${t} of those parts: ${t} × ${ofS} = ${ansS}. So ${f} × ${n} = ${ansS}.` : `Then take ${t} of those parts: ${t} × ${n}/${b} = ${showFrac(n * t, b)}. So ${f} × ${n} = ${ansS}.`];
    why = rung === 2 ? `${ansS}. 1/${b} of ${n} is ${ofS}, and ${t} of those parts make ${ansS}.` : `${ansS}. 1/${b} of ${n} is ${n}/${b}. Take ${t} of those parts: ${t} × ${n}/${b} = ${showFrac(n * t, b)}.`;
  }
  const [aS, bS] = rung === 1 ? [String(n), f] : [f, String(n)], [aW, bW] = rung === 1 ? [intWords(n), fractionWords(F)] : [fractionWords(F), intWords(n)];
  return numeric({
    ask: `${aS} × ${bS} = ?`, say: `${aW} times ${bW}`, entry: 'fraction', style: 'fraction', answer: ans, wrong, more, ballpark: true,
    spec: { op: 'mul', args: [aS, bS], expect: ans.toJSON() }, worked, why, model: rung === 2 ? { kind: 'part-bar', data: { n, t, b } } : { kind: 'piece-bars', data: { n, t, b, groups: rung === 1 } },
  }, r);
}

/** Steps 4 and 5: part of a fraction. One part of it first, as Illustrative Mathematics suggests, then any number of parts. */
function partOfPart(r: Rng, rung: number): Body | null {
  const m = r.pick(SHARERS), b = r.pick(SHARERS.slice(1)), s = rung === 4 ? 1 : r.int(2, Math.max(2, m - 1)), t = r.int(2, b - 1), whole = m * b;
  if (s >= m || t >= b || gcdOf(s, m) > 1 || gcdOf(t, b) > 1 || whole > (rung === 4 ? 48 : 60)) return null;
  const A = Q.of(s, m), B = Q.of(t, b), aS = `${s}/${m}`, bS = `${t}/${b}`, [one, many] = pieceNames(b), ans = A.mul(B), top = s * t, out = showFrac(top, whole);
  if (isEouItem('mul', A, B)) return null;
  const wrong: Wrong[] = [
    { value: Q.of(s + t, m + b), display: `${s + t}/${m + b}`, mis: 'times-add-across', explain: `That adds the tops and the bottoms. Cut each ${one} into ${m} pieces, and see how big they are.` },
    ...(s > 1 ? [{ value: Q.of(t, whole), display: `${t}/${whole}`, mis: 'one-part', explain: `That’s only 1/${m} of ${bS}. How many parts does it ask for?` }] : []),
    { value: B, mis: 'one-fraction', explain: `That’s all of the ${bS}. You need just ${aS} of it.` },
  ];
  const more: Wrong[] = [
    { value: A, mis: 'one-fraction', explain: `That’s ${aS} of a whole one. You need ${aS} of just ${bS}.` },
    { value: B.div(A), mis: 'fraction-divide', explain: `That’s ${bS} ÷ ${aS}. ${aS} is less than 1, so the answer has to be less than ${bS}.` },
    { value: Q.int(top), mis: 'pieces-count', explain: `${top} is how many pieces there are. How big is each piece?` },
    { value: A.add(B), mis: 'times-as-add', explain: `That’s ${aS} + ${bS}. ${aS} of ${bS} means ${aS} × ${bS}.` },
  ];
  return numeric({
    ask: `${aS} × ${bS} = ?`, say: `${fractionWords(A)} times ${fractionWords(B)}`, entry: 'fraction', style: 'fraction', answer: ans, wrong, more, ballpark: true,
    spec: { op: 'mul', args: [aS, bS], expect: ans.toJSON() },
    worked: [`${aS} is less than 1, so ${aS} of ${bS} is less than ${bS}.`, `Cut each ${one} into ${m} equal pieces. That makes ${b} × ${m} = ${whole} pieces in a whole, so each piece is 1/${whole}.`,
      s === 1 ? `Take 1 piece from each of the ${t} ${many}. That’s ${t} pieces, so ${aS} × ${bS} = ${out}.` : `Take ${s} pieces from each of the ${t} ${many}: ${s} × ${t} = ${top} pieces. So ${aS} × ${bS} = ${out}.`],
    why: `${ans.toMixed()}. Each piece is 1/${whole} of a whole, and ${aS} of ${bS} is ${top} of those pieces: ${out}.`,
    model: { kind: 'tiles', data: { s, m, t, b, part: true } },
  }, r);
}

/* ------------------------------------------------------------------ KY.5.NF.4b: area with fractional sides (Lesson 20) */

/** The rectangle is tiled with unit-fraction tiles, as the standard says, and the count of tiles meets the product. Step 5 (mixed numbers, after Lesson 22) uses the class's area model with partial products. */
function genFarea(r: Rng, rung: number): Body | null {
  if (rung === 5) return mixedArea(r);
  if (rung === 1) {
    const n = r.int(2, 6), b = r.pick(SHARERS), t = r.int(1, b - 1), f = `${t}/${b}`; // up to 6 squares, so the strips can be seen
    if (t >= b || gcdOf(t, b) > 1 || n * t > 40) return null;
    const N = Q.int(n), F = Q.of(t, b), ans = N.mul(F), out = showFrac(n * t, b);
    if (isEouItem('mul', N, F)) return null;
    return numeric({
      ask: `${n} × ${f} = ?`, say: `${intWords(n)} times ${fractionWords(F)}`, entry: 'fraction', style: 'fraction', answer: ans, ballpark: true,
      wrong: [{ value: Q.int(n * t), mis: 'pieces-count', explain: `${n * t} is how many strips there are. It takes ${b} strips to make 1 whole square.` },
        { value: N.add(F), mis: 'times-as-add', explain: `That’s ${n} + ${f}. Area is the length times the width.` },
        { value: F, display: `${n * t}/${n * b}`, mis: 'scale-both', explain: `Multiplying the top and the bottom by ${n} gives ${n * t}/${n * b}, and that’s still just ${f}.` }],
      more: [{ value: N.div(F), mis: 'fraction-divide', explain: `That’s ${n} ÷ ${f}. ${f} is less than 1, so the area has to be less than ${n}.` }, ...(t > 1 ? [{ value: Q.of(n, b), mis: 'one-part', explain: `That’s a rectangle just 1/${b} wide. This one is ${f} wide.` }] : [])],
      spec: { op: 'mul', args: [String(n), f], expect: ans.toJSON() },
      worked: [`Picture ${n} squares in a row, each 1 by 1. The rectangle covers ${f} of each one.`, `Cut each square into ${b} equal strips. The rectangle covers ${n} × ${t} = ${n * t} strips.`, `${b} strips make 1 square, so the area is ${out}. So ${n} × ${f} = ${ans.toMixed()}.`],
      why: `${ans.toMixed()}. It covers ${n * t} strips, and ${b} strips make 1 whole square: ${n} × ${f} = ${out}.`,
      model: { kind: 'piece-bars', data: { n, t, b, row: true } },
    }, r);
  }
  const m = r.pick(SHARERS), b = r.pick(SHARERS), whole = m * b;
  const s = rung === 2 ? 1 : rung === 4 ? r.int(m + 1, 2 * m - 1) : r.int(1, m - 1), t = rung === 2 ? 1 : r.int(1, b - 1), top = s * t;
  if (gcdOf(s, m) > 1 || t >= b || gcdOf(t, b) > 1 || whole > 48 || (rung > 2 && (top < 3 || top > 40)) || (rung === 3 && s >= m) || (rung === 4 && (m > 8 || t < 2))) return null;
  const flip = rung === 4 && r.chance(0.5), side = { s: Q.of(s, m), t: Q.of(t, b) }, sS = `${s}/${m}`, tS = `${t}/${b}`;
  const [A, B, aS, bS] = flip ? [side.t, side.s, tS, sS] : [side.s, side.t, sS, tS], [rows, cols, R, C] = flip ? [t, s, b, m] : [s, t, m, b];
  if (isEouItem('mul', A, B)) return null;
  const ans = A.mul(B), out = showFrac(top, whole), sum = [sidesAdded(A, B, aS, bS)];
  const across: Wrong = { value: Q.of(s + t, m + b), display: `${s + t}/${m + b}`, mis: 'times-add-across', explain: 'That adds the tops and the bottoms. Tiles make rows and columns, so multiply.' };
  if (rung === 2) {
    return numeric({
      ask: `${aS} × ${bS} = ?`, say: `${fractionWords(A)} times ${fractionWords(B)}`, entry: 'fraction', style: 'fraction', answer: ans, ballpark: true,
      wrong: [{ value: Q.int(whole), mis: 'pieces-count', explain: `${whole} tiles cover a whole square. How much of it does 1 tile cover?` }, { value: Q.of(1, m + b), mis: 'times-add-across', explain: `That adds the bottoms. Tiles make rows and columns: how many cover the whole square?` }, across],
      more: [...sum, { value: A, mis: 'one-fraction', explain: `That’s ${aS} of the square. The tile is ${aS} one way and ${bS} the other way.` }, { value: B, mis: 'one-fraction', explain: `That’s ${bS} of the square. The tile is ${aS} one way and ${bS} the other way.` }],
      spec: { op: 'mul', args: [aS, bS], expect: ans.toJSON() },
      worked: [`Picture a square that’s 1 by 1. A tile ${aS} by ${bS} fits ${m} times one way and ${b} times the other way.`, `So ${m} × ${b} = ${whole} tiles cover the whole square.`, `1 tile is 1 of those ${whole}: ${aS} × ${bS} = 1/${whole}.`],
      why: `1/${whole}. A 1 by 1 square holds ${m} rows of ${b} tiles: ${m} × ${b} = ${whole}. So 1 tile is 1/${whole} of it.`,
      model: { kind: 'tiles', data: { s: 1, m, t: 1, b } },
    }, r);
  }
  return numeric({
    ask: `${aS} × ${bS} = ?`, say: `${fractionWords(A)} times ${fractionWords(B)}`, entry: 'fraction', style: 'fraction', answer: ans, ballpark: true,
    wrong: [{ value: Q.int(top), mis: 'pieces-count', explain: `${top} is how many tiles there are. Each tile is just 1/${whole} of a whole square.` }, across, { value: Q.of(1, whole), mis: 'one-part', explain: `That’s only 1 tile. How many tiles cover the rectangle?` }],
    more: [...sum, { value: A, mis: 'one-fraction', explain: `That’s just the length of one side. Area uses both sides.` }, { value: B, mis: 'one-fraction', explain: `That’s just the length of one side. Area uses both sides.` },
      { value: A.div(B), mis: 'fraction-divide', explain: `That’s ${aS} ÷ ${bS}. Area is the length times the width.` }, { value: B.div(A), mis: 'fraction-divide', explain: `That’s ${bS} ÷ ${aS}. Area is the length times the width.` }],
    spec: { op: 'mul', args: [aS, bS], expect: ans.toJSON() },
    worked: [`Use tiles that are 1/${R} by 1/${C}. A 1 by 1 square holds ${R} rows of ${C}: ${R} × ${C} = ${whole} tiles. So each tile is 1/${whole}.`, `The rectangle is ${rows} ${rows === 1 ? 'tile' : 'tiles'} one way and ${cols} the other way: ${rows} × ${cols} = ${top} tiles.`, `${top} tiles, each 1/${whole} of a square: ${top} × 1/${whole} = ${out}. So ${aS} × ${bS} = ${ans.toMixed()}.`],
    why: `${ans.toMixed()}. ${rows} × ${cols} = ${top} tiles cover it, and each tile is 1/${whole} of a whole square: ${out}.`,
    model: { kind: 'tiles', data: cols * R < rows * C ? { s: cols, m: C, t: rows, b: R } : { s: rows, m: R, t: cols, b: C } }, // the longer side lies across
  }, r);
}

function mixedArea(r: Rng): Body | null {
  const [m, b] = r.pick([[2, 2], [2, 3], [3, 2], [2, 4], [4, 2], [3, 3], [3, 4], [4, 3], [2, 5], [5, 2]] as [number, number][]), s = r.int(1, m - 1), t = r.int(1, b - 1), w = r.int(1, 4), v = r.int(1, 3);
  if (gcdOf(s, m) > 1 || gcdOf(t, b) > 1) return null;
  const W = Q.int(w), V = Q.int(v), f = Q.of(s, m), g = Q.of(t, b), A = W.add(f), B = V.add(g), aS = fracStr(w, s, m), bS = fracStr(v, t, b), ans = A.mul(B);
  if (A.eq(B) || isEouItem('mul', A, B)) return null;
  const parts = [W.mul(V), W.mul(g), f.mul(V), f.mul(g)], [p1, p2, p3, p4] = parts.map((q) => q.toMixed());
  return numeric({
    ask: `${aS} × ${bS} = ?`, say: `${fractionWords(A)} times ${fractionWords(B)}`, entry: 'fraction', style: 'fraction', answer: ans, ballpark: true,
    wrong: [{ value: parts[0].add(parts[3]), mis: 'parts-separately', explain: `That multiplies the wholes, then the fractions. The area model has four parts, and two are missing.` },
      { value: ans.sub(parts[3]), mis: 'partial-missing', explain: `The corner part is missing: ${f.toMixed()} × ${g.toMixed()}.` }, { value: parts[0], mis: 'partial-missing', explain: `That’s just the whole-number part, ${w} × ${v}. Three more parts are left.` }],
    more: [{ value: ans.sub(parts[1]), mis: 'partial-missing', explain: `One part is missing: ${w} × ${g.toMixed()}.` }, { value: ans.sub(parts[2]), mis: 'partial-missing', explain: `One part is missing: ${f.toMixed()} × ${v}.` }, { value: parts[0].add(parts[1]), mis: 'partial-missing', explain: `That’s only ${w} × ${bS}. The ${f.toMixed()} multiplies ${bS}, too.` }, { value: parts[0].add(parts[2]), mis: 'partial-missing', explain: `That’s only ${aS} × ${v}. The ${g.toMixed()} multiplies ${aS}, too.` },
      sidesAdded(A, B, aS, bS)],
    spec: { op: 'mul', args: [aS, bS], expect: ans.toJSON() },
    worked: [`Split each side into its whole part and its fraction part: ${w} and ${f.toMixed()}, then ${v} and ${g.toMixed()}.`, `Multiply all four parts: ${w} × ${v} = ${p1}, ${w} × ${g.toMixed()} = ${p2}, ${f.toMixed()} × ${v} = ${p3}, and ${f.toMixed()} × ${g.toMixed()} = ${p4}.`, `Add the parts: ${p1} + ${p2} + ${p3} + ${p4} = ${ans.toMixed()}.`],
    why: `${ans.toMixed()}. The four parts of the area model: ${p1} + ${p2} + ${p3} + ${p4} = ${ans.toMixed()}.`,
    model: { kind: 'area-parts', data: { w, f: f.toMixed(), v, g: g.toMixed() } },
  }, r);
}

/* ------------------------------------------------------------------ registry */

/* ------------------------------------------------------------------ KY.5.NF.5: scaling (Lesson 21) */

/**
 * [Sean 12/24] Does the number in front stretch a number, shrink it or keep it the same? Three cards go into three lanes,
 * and all three have to be right. Nothing is multiplied: the standard asks for the size of the answer "without performing
 * the indicated multiplication." The last step works backward: what was the number multiplied by?
 */
const LANES = ['less', 'the same', 'more'] as const;
/** The number in front, by how it's written: a part of 1, a name for 1 (6/6, 1.0), 1 itself, or more than 1. */
type Front = { s: string; q: Q; kind: 'under' | 'name' | 'one' | 'over'; how: 'whole' | 'fraction' | 'mixed' | 'decimal' };
const ONE = Q.int(1);
function front(s: string): Front {
  const q = Q.parse(s)!, how = s.includes(' ') ? 'mixed' : s.includes('/') ? 'fraction' : s.includes('.') ? 'decimal' : 'whole';
  return { s, q, how, kind: q.lt(ONE) ? 'under' : q.gt(ONE) ? 'over' : s === '1' ? 'one' : 'name' };
}
const sayFront = (f: Front): string => (f.how === 'decimal' ? sayStr(f.s) : f.how === 'whole' ? intWords(f.q.n) : literalFractionWords(f.s)); // as it's written: seven sixths, not one and one sixth
const laneOf = (f: Front): number => (f.kind === 'under' ? 0 : f.kind === 'over' ? 2 : 1);

/** One question about the number in front, for a card in the wrong lane. It never says where the card goes. */
function frontAsks(f: Front, base: string, lane: number): string {
  const card = `${f.s} × ${base}`, b = Number(f.s.split('/')[1]), many = f.how === 'fraction' ? pieceNames(b)[1] : '';
  if (f.kind === 'one') return `${card} is one group of ${base}. Does one group change the ${base}?`;
  if (f.kind === 'name') return f.how === 'decimal' ? `Look at ${card}. ${f.s} is 1 and no tenths. What does times 1 do?` : `Look at ${card}. How many ${many} make 1 whole?`;
  if (lane === 1) return `${card} would stay ${base} only if ${f.s} were equal to 1. Is it?`;
  if (f.kind === 'under') return `Look at ${card}. Is ${f.s} a whole one and more, or just part of 1?`;
  if (f.how === 'whole') return `${card} is ${f.s} groups of ${base}. How does that compare with one group?`;
  if (f.how === 'fraction') return `${f.s} is a fraction, but is it less than 1? How many ${many} make 1 whole?`;
  return `Look at ${card}. How many whole ones are in ${f.s}?`;
}

const pickOver = (r: Rng, b: number): string => { const t = b + r.int(1, Math.max(1, Math.min(b - 1, 7))); return `${t}/${b}`; };
const NEAR = [6, 8, 9, 10, 12], PARTS = [2, 3, 4, 5, 6, 8, 9, 10, 12];
/** A lowest-terms fraction under 1 or over 1 with this bottom number, or null. */
function frac(r: Rng, b: number, over: boolean): string | null {
  const s = over ? pickOver(r, b) : `${r.int(1, b - 1)}/${b}`, [t, d] = s.split('/').map(Number);
  return gcdOf(t, d) === 1 ? s : null;
}

function genScale(r: Rng, rung: number): Body | null {
  if (rung === 5) return scaleBack(r);
  const base = rung <= 2 ? String(r.int(6, 24)) : rung === 4 && r.chance(0.35) ? `${r.int(1, 9)}.${r.int(1, 9)}` : (() => { const b = r.pick(SHARERS.slice(1)); return frac(r, b, false); })();
  if (!base || base === '3/5' || base === '3/4') return null; // the end-of-unit test scales 3/5, and asks about a claim with 3/4
  // Usually one card for each lane, but not always, so the last card can't be placed by what's left over.
  const pattern = r.chance(0.4) ? [0, 1, 2] : r.pick(rung === 1 ? [[0, 0, 2], [0, 2, 2], [0, 0, 1], [1, 2, 2]] : [[0, 0, 2], [0, 2, 2], [0, 0, 1], [1, 2, 2], [0, 1, 1], [1, 1, 2]]);
  const family = r.chance(0.5) ? r.pick(PARTS.slice(1)) : 0, bottom = () => family || r.pick(PARTS);
  const fronts: string[] = [];
  for (const [k, lane] of pattern.entries()) {
    let s: string | null;
    if (rung === 1) s = lane === 0 ? `1/${r.int(2, 10)}` : lane === 1 ? '1' : String(r.int(2, 5));
    else if (rung < 4 || (rung === 4 && k > 1 && r.chance(0.5))) { const b = lane === 1 && k ? r.pick(PARTS) : bottom(); s = lane === 1 ? `${b}/${b}` : frac(r, b, lane === 2); }
    else if (lane === 1) s = r.chance(0.5) ? '1.0' : (() => { const b = r.pick(PARTS); return `${b}/${b}`; })();
    else if (lane === 0) s = r.chance(0.7) ? `0.${r.chance(0.5) ? r.int(1, 9) : r.pick([15, 25, 45, 75, 85, 95])}` : frac(r, bottom(), false);
    else s = r.chance(0.6) ? (() => { const b = r.pick(PARTS), f = frac(r, b, false); return f && `${r.int(1, 2)} ${f}`; })() : `${r.int(1, 2)}.${r.chance(0.6) ? r.int(1, 9) : r.pick(['05', 25, 15])}`;
    if (!s) return null;
    fronts.push(s);
  }
  if (new Set(fronts).size < 3) return null;
  const F0 = fronts.map(front);
  if (rung === 4 && F0.filter((f) => f.how === 'mixed' || f.how === 'decimal').length < 2) return null;
  return scaleBody(base, r.shuffle(F0), rung);
}

/** Three cards against `base`, in the order they come. */
function scaleBody(base: string, F: Front[], rung: number): Body | null {
  const B = Q.parse(base)!, bSay = base.includes('.') ? sayStr(base) : base.includes('/') ? fractionWords(B) : intWords(B.n);
  if (F.some((f) => isEouItem('mul', f.q, B))) return null;
  const cards: SortCard[] = F.map((f) => ({ label: `${f.s} × ${base}`, say: `${sayFront(f)} times ${bSay}`, lane: laneOf(f), wrong: LANES.map((_, k) => (k === laneOf(f) ? '' : frontAsks(f, base, k))) }));
  const sortedAs = F.map(laneOf), ideas: Sort['ideas'] = [], frac1 = (f: Front) => f.kind === 'over' && (f.how === 'fraction' || f.how === 'mixed');
  if (F.some((f) => f.kind === 'under')) ideas.push({ id: 'times-bigger', lanes: F.map((f) => (f.kind === 'under' ? [2] : laneOf(f) === 1 ? [1, 2] : [2])) });
  if (F.some((f) => f.kind === 'name')) ideas.push({ id: 'one-changes', lanes: F.map((f) => (f.kind === 'name' ? [0, 2] : [laneOf(f)])) });
  if (F.some(frac1)) ideas.push({ id: 'fraction-smaller', lanes: F.map((f) => (frac1(f) ? [0] : f.kind === 'name' && f.how === 'fraction' ? [0, 1] : [laneOf(f)])) });
  const tip = rung === 1 ? '' : rung < 4 ? ' A fraction equals 1 when its top and bottom match.' : ' How many whole ones does it have?';
  const line = (f: Front) => (f.kind === 'under' ? `${f.s} is less than 1, so ${f.s} × ${base} is less than ${base}.` : f.kind === 'over' ? `${f.s} is more than 1, so ${f.s} × ${base} is more than ${base}.` : f.s === '1' ? `1 × ${base} is ${base}.` : `${f.s} is equal to 1, so ${f.s} × ${base} is ${base}.`);
  const brief = cards.map((c) => c.label).join(', '), question = `Compare each card with ${bSay}. You don’t have to multiply. Is it less than ${bSay}, the same as ${bSay}, or more than ${bSay}?`;
  return {
    ask: `Compare each card with ${base}. You don’t have to multiply.`,
    say: `${question} The cards are: ${cards.map((c) => c.say).join('. ')}.`,
    entry: 'sort', choices: [],
    answer: { display: cards.map((c) => `${c.label} is ${LANES[c.lane]}`).join(', '), say: cards.map((c) => `${c.say} is ${LANES[c.lane]}`).join(', ') },
    sort: { cards, ideas, brief, say: question, lanes: [['Less than', 'less'], ['The same as', 'the same'], ['More than', 'more']].map(([l, short]) => ({ label: `${l} ${base}`, short, say: `${l} ${bSay}` })) },
    spec: { op: 'scale', args: [base, ...F.map((f) => f.s)], expect: sortedAs.map((k) => '<=>'[k]).join('') },
    worked: [`The number in front can shrink ${base}, stretch it, or keep it the same.`, `Is the number in front less than 1, equal to 1, or more than 1?${tip}`, F.map(line).join(' ')],
    why: `${cards.map((c) => `${c.label} is ${LANES[c.lane]}`).join(', ')}. Times less than 1 shrinks ${base}, times 1 keeps it, and times more than 1 stretches it.`,
    model: { kind: 'stretch-bars', data: { base, fronts: F.map((f) => f.s) } },
  };
}

/** Scaling with given numbers: how strong each band is against the army (Rusty's report, M3h). Null when they don't fit the step. */
export function scaleWith(base: string, fronts: string[], rung: 2 | 4, seed: number): Problem | null {
  const F = fronts.map(front), close = F.filter((f) => f.how === 'mixed' || f.how === 'decimal').length;
  if (new Set(fronts).size < 3 || new Set(F.map(laneOf)).size < 2 || (rung === 2 ? base.includes('.') || F.some((f) => f.how !== 'fraction') : close < 2)) return null;
  const body = scaleBody(base, F, rung);
  return body && { id: `scale.${rung}.${seed}`, skill: 'scale', rung, standard: SKILLS.scale.standard, ...body };
}

/** What happened to the number, and which numbers in front would do it. "A little" is within 1/8 of 1. */
const CHANGES = ['a lot less', 'a little less', 'the same', 'a little more', 'a lot more'] as const;
/** Step 5: the change is known. Four numbers in front to choose from and three changes, so the last one isn't what's left over. */
function scaleBack(r: Rng): Body | null {
  const base = r.chance(0.7) ? String(r.int(8, 40)) : frac(r, r.pick(SHARERS.slice(2)), false);
  if (!base || base === '3/5' || base === '3/4') return null;
  const family = r.chance(0.6) ? r.pick([8, 9, 10, 12]) : 0, b = () => family || r.pick([8, 9, 10, 12]), made = (k: number): string => { const x = b(); return [`1/${x}`, `${x - 1}/${x}`, `${x}/${x}`, `${x + 1}/${x}`, r.chance(0.5) ? String(r.int(2, 4)) : `${r.int(2, 3)} 1/${r.int(2, 5)}`][k]; };
  const drop = r.int(0, 4), used = r.shuffle([0, 1, 2, 3, 4].filter((k) => k !== drop)), F = used.map((k) => front(made(k)));
  if (new Set(F.map((f) => f.s)).size < 4) return null;
  const B = Q.parse(base)!, bSay = base.includes('/') ? fractionWords(B) : intWords(B.n);
  if (F.some((f) => isEouItem('mul', f.q, B))) return null;
  const asked = r.shuffle([0, 1, 2, 3]).slice(0, 3), way = (k: number) => Math.sign(k - 2), big = (s: string) => s[0].toUpperCase() + s.slice(1);
  const ask = (change: number, f: Front, lane: number): string => (way(change) === 0 ? `The number didn’t change at all. Does ${f.s} times ${base} change it?`
    : way(used[lane]) === 0 ? `Times ${f.s} doesn’t change ${base}. What makes it ${way(change) < 0 ? 'shrink' : 'grow'}?`
      : way(used[lane]) !== way(change) ? `It ${way(change) < 0 ? 'shrank' : 'grew'}. Is ${f.s} less than 1, or more than 1?`
        : `${f.s} goes the right way. Is ${f.s} close to 1, or far from 1?`);
  const cards: SortCard[] = asked.map((k) => ({ label: big(CHANGES[used[k]]), say: big(CHANGES[used[k]]), lane: k, wrong: F.map((f, lane) => (lane === k ? '' : ask(used[k], f, lane))) }));
  const same = (k: number) => F.map((_, j) => j).filter((j) => way(used[j]) === way(used[k])), one = used.indexOf(2), overs = F.map((f, j) => (f.kind === 'over' && f.how !== 'whole' ? j : -1)).filter((j) => j >= 0);
  const ideas: Sort['ideas'] = [];
  if (asked.some((k) => same(k).length > 1)) ideas.push({ id: 'scale-amount', lanes: asked.map((k) => same(k)) });
  if (one >= 0) ideas.push({ id: 'one-changes', lanes: asked.map((k) => (k === one ? F.map((_, j) => j).filter((j) => j !== one) : [k, one])) });
  if (overs.length && asked.some((k) => way(used[k]) < 0)) ideas.push({ id: 'fraction-smaller', lanes: asked.map((k) => (way(used[k]) < 0 ? [...new Set([k, ...overs])] : [k])) });
  const line = (k: number): string => { const f = F[k], c = CHANGES[used[k]]; return used[k] === 2 ? `${f.s} is equal to 1, so ${f.s} × ${base} is ${base}.` : `${f.s} is ${c} than 1, so ${f.s} × ${base} is ${c} than ${base}.`; };
  const brief = `${base} became: ${asked.map((k) => CHANGES[used[k]]).join(', ')}`, question = `Each one used to be ${bSay}. What was it multiplied by? The choices are: ${F.map((f) => `times ${sayFront(f)}`).join('; ')}.`;
  const made1 = (k: number, f: string, x: string) => (used[k] === 2 ? `times ${f} keeps ${x} the same` : `times ${f} makes it ${CHANGES[used[k]]}`), pairs = big(asked.map((k) => made1(k, F[k].s, base)).join(', '));
  return {
    ask: `Each one used to be ${base}. What was it multiplied by?`, say: `${question} The cards are: ${cards.map((c) => c.say).join('. ')}.`,
    entry: 'sort', choices: [],
    answer: { display: pairs, say: big(asked.map((k) => made1(k, sayFront(F[k]), bSay)).join(', ')) },
    sort: { cards, ideas, brief, say: question, lanes: F.map((f) => ({ label: `× ${f.s}`, short: `× ${f.s}`, say: `times ${sayFront(f)}` })) },
    spec: { op: 'scale-back', args: [base, ...F.map((f) => f.s), ...asked.map((k) => CHANGES[used[k]])], expect: asked.join('') },
    worked: [`Did ${base} shrink, grow or stay the same? Less than 1 shrinks it, and more than 1 stretches it.`, 'Did it change a little or a lot? A number close to 1 changes it a little, and one far from 1 changes it a lot.', asked.map(line).join(' ')],
    why: `${pairs}. Close to 1 changes ${base} a little, and far from 1 changes it a lot.`,
    model: { kind: 'stretch-bars', data: { base, fronts: F.map((f) => f.s), back: asked } },
  };
}

/* ------------------------------------------------------------------ KY.5.NF.6: fraction stories (Lesson 22) */

/**
 * [Sean 12/24, 4:27 PM: "I like how fraction stories mixes in operation selection, but you are correct that starting from step
 * 2 that will be one of the trickier skills for students and will need close monitoring."] The story asks the question, and
 * from step 2 on about 1 story in 4 adds or subtracts, so a student has to read it. A fraction is either a part *of* something
 * ("2/5 of the rope") or an amount by itself ("1/3 of a yard"): that's what step 2 is for. Lesson 22's family page says it the
 * same way: "2/3 of 3/8 means 2/3 × 3/8." The bare problem shows only in the hints.
 */
interface Split { s: string; q: Q; w: number; f: Q; n: number; d: number } // whole part, fraction part, and the fraction's top and bottom (0/1 for a whole number)
function split(s: string): Split { const q = Q.parse(s)!, w = q.floor(), f = q.sub(Q.int(w)); return { s, q, w, f, n: f.n, d: f.n ? f.d : 1 }; }
const saySplit = (x: Split): string => (x.n ? fractionWords(x.q) : intWords(x.w));
const lowest = (r: Rng, d: number, from = 1): number | null => { const t = r.int(from, d - 1); return d > from && gcdOf(t, d) === 1 ? t : null; };

/** Adding or taking away wholes and fractions, the class's way: pieces the same size first, then wholes, then pieces. Only the last step says the answer. */
export function joinOrTake(A: Split, B: Split, add: boolean): string[] {
  const L = lcmOf(A.d, B.d), many = pieceNames(L)[1], ea = A.n * (L / A.d), eb = B.n * (L / B.d), ans = (add ? A.q.add(B.q) : A.q.sub(B.q)).toMixed(), sign = add ? '+' : '\u2212';
  const steps = [add ? `You’re putting two amounts together, so the answer is more than ${A.q.gt(B.q) ? A.s : B.s}.` : `Some of the ${A.s} is taken away, so the answer is less than ${A.s}.`];
  const renamed = [[A, ea], [B, eb]] as [Split, number][];
  if (A.n && B.n && A.d !== B.d) steps.push(`Make the pieces the same size: ${renamed.filter(([x]) => x.d !== L).map(([x, e]) => `${x.f.toFraction()} = ${e}/${L}`).join(', and ')}.`);
  let wholes = A.w, top = ea;
  if (!add && eb > ea) {
    wholes -= 1; top += L;
    steps.push(`${ea ? `${ea} ${pieceNames(L)[ea === 1 ? 0 : 1]} ${ea === 1 ? 'isn’t' : 'aren’t'} enough to take ${eb} away` : `There are no ${many} to take away from yet`}. Regroup 1 whole as ${L}/${L}: ${A.s} = ${wholes ? `${wholes} ` : ''}${top}/${L}.`);
  }
  const W = add ? wholes + B.w : wholes - B.w, k = add ? top + eb : top - eb;
  if (B.w && wholes) steps.push(`${add ? 'Join' : 'Take away'} the wholes: ${wholes} ${sign} ${B.w} = ${W}.`);
  const pieces = ea && eb || !add ? `${add ? 'Join' : 'Take away'} the pieces: ${top}/${L} ${sign} ${eb}/${L} = ${showFrac(k, L)}.` : `The ${(A.n ? A : B).f.toFraction()} stays as it is.`;
  steps.push(`${pieces} So ${A.s} ${sign} ${B.s} = ${ans}.`);
  return steps;
}

/** The mistakes in adding or taking away these two, the ones a fraction problem already knows. */
function joinOrTakeWrong(A: Split, B: Split, add: boolean): Wrong[] {
  const W = add ? A.w + B.w : A.w - B.w, L = lcmOf(A.d, B.d), ea = A.n * (L / A.d), eb = B.n * (L / B.d), out: Wrong[] = [], w = Q.int(Math.max(0, W)), verb = add ? 'Add' : 'Subtract';
  if (A.n && B.n) {
    const top = add ? A.n + B.n : A.n - B.n;
    if (A.d !== B.d && (add || A.d > B.d) && top > 0) out.push({ value: w.add(Q.of(top, add ? A.d + B.d : A.d - B.d)), mis: 'add-across', explain: `That ${add ? 'adds' : 'subtracts'} the tops and the bottoms. The bottom number names the size of the pieces, so make the pieces the same size first.` });
    if (A.d === B.d && add) out.push({ value: w.add(Q.of(top, A.d + B.d)), mis: 'add-across', explain: `That adds the bottoms too. The pieces are still ${pieceNames(A.d)[1]}: only the number of pieces changes.` });
    if (A.d !== B.d && top > 0) for (const x of [A.d, B.d]) out.push({ value: w.add(Q.of(top, x)), mis: 'keep-one-denominator', explain: 'The pieces aren’t the same size yet. Split every piece the same way first.' });
    if (A.d !== B.d && top > 0) out.push({ value: w.add(Q.of(top, L)), mis: 'multiply-bottoms-only', explain: 'The bottoms changed, but the tops didn’t. When you split every piece, the number of pieces changes too.' });
  }
  if (!add && eb > ea) out.push({ value: w.add(Q.of(eb - ea, L)), mis: 'fraction-smaller-from-larger', explain: `You can’t take ${B.f.toFraction()} away from ${ea ? A.f.toFraction() : 'no pieces'}. Regroup 1 whole into ${pieceNames(L)[1]} first.` });
  if (A.w || B.w) out.push({ value: w, mis: 'wholes-only', explain: `The fraction part got lost. ${verb} the wholes, then the fractions.` });
  return out;
}

/** The two operations a story could be mistaken for, each with what the numbers are doing in it. `part`: the first number is a part of the second. */
function otherOperations(A: Split, B: Split, op: 'mul' | 'add' | 'sub', part: boolean): Wrong[] {
  const less = A.q.lt(B.q) ? B.q.sub(A.q) : A.q.sub(B.q), taken = A.q.lt(B.q) ? `${B.s} \u2212 ${A.s}` : `${A.s} \u2212 ${B.s}`;
  const plus = (explain: string): Wrong => ({ value: A.q.add(B.q), mis: 'story-operation', explain: `That’s ${A.s} + ${B.s}. ${explain}` });
  const minus = (mis: string, explain: string): Wrong => ({ value: less, mis, explain: `That’s ${taken}. ${explain}` });
  const times = (explain: string): Wrong => ({ value: A.q.mul(B.q), mis: 'part-or-amount', explain: `That’s ${A.s} × ${B.s}. ${explain}` });
  if (op === 'mul') return part ? [minus('part-or-amount', `The ${A.s} here is a part of the ${B.s}, not an amount by itself.`), plus(`You need just a part of the ${B.s}, so the answer has to be less than ${B.s}.`)]
    : [plus(`One group is ${B.s}, and there are ${A.s} groups.`), minus('story-operation', `One group is ${B.s}, and there are ${A.s} groups.`)];
  if (op === 'sub') return [times(`That finds a part of the ${A.s}. Here the ${B.s} is an amount by itself.`), plus(`You know the total already: it’s ${A.s}.`)];
  return [times(`Here, each number is an amount by itself. You need the total of both.`), minus('story-operation', 'You need the total of both amounts.')];
}

function genFword(r: Rng, rung: number): Body | null {
  const op = rung === 1 || r.chance(0.75) ? 'mul' as const : r.chance(0.5) ? 'sub' as const : 'add' as const, small = [2, 3, 4, 5, 6, 8];
  const mixed = (most: number, dens = small): string | null => { const d = r.pick(dens), t = lowest(r, d); return t ? `${r.int(1, most)} ${t}/${d}` : null; };
  const proper = (dens = small): string | null => { const d = r.pick(dens), t = lowest(r, d); return t ? `${t}/${d}` : null; };
  let a: string | null, b: string | null;
  if (op !== 'mul') {
    [a, b] = rung === 2 ? [proper(SHARERS), proper(SHARERS)] : rung === 3 ? [String(r.int(2, 8)), mixed(4)] : rung === 4 ? [mixed(6), proper()] : [mixed(6), mixed(4)];
    if (!a || !b || a === b) return null;
    const A = split(a), B = split(b), L = lcmOf(A.d, B.d);
    if (L > (rung === 2 ? 24 : 12) || (op === 'sub' && !A.q.gt(B.q))) return null;
    if (op === 'sub' && A.f.eq(B.f)) return null; // nothing would be left to do with the pieces
    return fwordBody(r, rung, op, a, b);
  }
  if (rung === 1) {
    const d = r.pick(SHARERS.slice(1, -1)), t = lowest(r, d, 2), n = d * r.int(2, 9);
    [a, b] = [t ? `${t}/${d}` : null, n <= 48 ? String(n) : null];
  } else if (rung === 2) {
    const c = r.pick(SHARERS.slice(1)), t = lowest(r, c, 2), m = r.int(2, 6), s = lowest(r, m), whole = r.chance(0.5); // half the time the parts are whole pieces: 2/5 of 5 sixths
    if (!t || !s || (t % m === 0) !== whole || (!whole && m * c > 40)) return null;
    [a, b] = [`${s}/${m}`, `${t}/${c}`];
  } else if (rung === 3) [a, b] = [String(r.int(2, 6)), mixed(4)];
  else if (rung === 4) { a = proper([2, 3, 4, 5]); b = mixed(6, [2, 3, 4, 5, 6]); if (a && b && split(b).w % split(a).d !== 0 && r.chance(0.7)) return null; }
  else [a, b] = [mixed(4, [2, 3, 4]), mixed(4, [2, 3, 4])];
  if (!a || !b || a === b) return null;
  const A = split(a), B = split(b);
  if (A.d * B.d > (rung === 2 ? 60 : rung === 5 ? 12 : 30) || (rung === 3 && A.w * B.n > 24)) return null;
  return fwordBody(r, rung, op, a, b);
}

/** A fraction story's problem for two given numbers. For multiplying, a part (under 1) of `b`, or `a` groups of `b`. */
function fwordBody(r: Rng, rung: number, op: 'mul' | 'add' | 'sub', a: string, b: string): Body | null {
  const A = split(a), B = split(b), ans = op === 'mul' ? A.q.mul(B.q) : op === 'add' ? A.q.add(B.q) : A.q.sub(B.q), ansS = ans.toMixed(), sign = { mul: '×', add: '+', sub: '\u2212' }[op];
  if (isEouItem(op, A.q, B.q) || ans.n <= 0) return null;
  const part = op === 'mul' && A.w === 0, others = otherOperations(A, B, op, part);
  const base = {
    ask: `${a} ${sign} ${b} = ?`, say: `${saySplit(A)} ${{ mul: 'times', add: 'plus', sub: 'minus' }[op]} ${saySplit(B)}`, entry: 'fraction' as const, style: 'fraction' as const, answer: ans, ballpark: true,
    spec: { op, args: [a, b], expect: ans.toJSON() }, model: { kind: 'story-bars' as const, data: { form: op === 'mul' ? (part ? 'of' : 'groups') : op, a, b } },
  };
  if (op !== 'mul') {
    const worked = joinOrTake(A, B, op === 'add'), slips = joinOrTakeWrong(A, B, op === 'add');
    return numeric({ ...base, wrong: [others[0], ...slips], more: [others[1]], worked, why: `${ansS}. ${op === 'add' ? 'You needed the total of two amounts' : 'You knew the total and one part of it'}: ${a} ${sign} ${b} = ${ansS}.` }, r);
  }
  if (part) return partOf(r, rung, A, B, ans, base, others);
  const wB = Q.int(A.w).mul(Q.int(B.w)), wf = Q.int(A.w).mul(B.f), whole = Q.int(A.w).mul(B.q), Bw = B.f.toFraction(), n = A.w;
  if (!A.n) { // so many groups of a mixed number: the wholes, then the pieces
    return numeric({
      ...base,
      wrong: [{ value: wB.add(B.f), mis: 'fraction-left-alone', explain: `That takes ${n} groups of the ${B.w}, but the ${Bw} only once. Every group has a ${Bw}.` }, others[0], { value: wB, mis: 'partial-missing', explain: `That’s only the wholes, ${n} × ${B.w}. Each group has ${Bw} more.` }],
      more: [others[1], { value: Q.int(B.w).add(wf), mis: 'partial-missing', explain: `That takes ${n} groups of the ${Bw}, but the ${B.w} only once. Every group has a ${B.w}.` }, { value: wf, mis: 'partial-missing', explain: `That’s only the pieces, ${n} × ${Bw}. Each group has ${B.w} whole, too.` }],
      worked: [`Each group is more than ${B.w}, so all the groups come to more than ${n} × ${B.w} = ${wB.toMixed()}.`, `The pieces: ${n} groups of ${Bw} is ${n * B.n} ${pieceNames(B.d)[n * B.n === 1 ? 0 : 1]}, and ${showFrac(n * B.n, B.d) === `${n * B.n}/${B.d}` ? `that’s ${n * B.n}/${B.d}` : showFrac(n * B.n, B.d)}.`, `Put them together: ${wB.toMixed()} + ${wf.toMixed()} = ${ansS}. So ${a} × ${b} = ${ansS}.`],
      why: `${ansS}. ${n} groups of ${B.w} make ${wB.toMixed()}, and ${n} groups of ${Bw} make ${wf.toMixed()} more.`,
    }, r);
  }
  // A mixed number of groups: the whole groups, then part of a group.
  const Aw = A.f.toFraction(), extra = A.f.mul(B.q), p1 = A.f.mul(Q.int(B.w)), p2 = A.f.mul(B.f);
  return numeric({
    ...base,
    wrong: [{ value: wB.add(p2), mis: 'parts-separately', explain: `That multiplies the wholes, then the fractions. The ${n} groups have fractions too, and the ${Aw} of a group has wholes.` },
      { value: whole, mis: 'partial-missing', explain: `That’s only the ${n} whole groups. There’s ${Aw} of a group more.` }, others[0]],
    more: [{ value: ans.sub(p2), mis: 'partial-missing', explain: `One piece is missing: ${Aw} × ${Bw}.` }, { value: ans.sub(p1), mis: 'partial-missing', explain: `One piece is missing: ${Aw} × ${B.w}.` }, { value: ans.sub(wf), mis: 'partial-missing', explain: `One piece is missing: ${n} × ${Bw}.` }, { value: wB, mis: 'partial-missing', explain: `That’s only the wholes, ${n} × ${B.w}.` }, others[1]],
    worked: [`The whole groups first: ${n} × ${b} is ${n === 1 ? 'just one group' : `${wB.toMixed()} + ${wf.toMixed()}`}, so ${whole.toMixed()}.`, `Then ${Aw} of a group: ${Aw} of ${B.w} is ${p1.toMixed()}, and ${Aw} of ${Bw} is ${p2.toMixed()}. That’s ${extra.toMixed()}.`, `Put them together: ${whole.toMixed()} + ${extra.toMixed()} = ${ansS}. So ${a} × ${b} = ${ansS}.`],
    why: `${ansS}. ${n} whole ${n === 1 ? 'group makes' : 'groups make'} ${whole.toMixed()}, and ${Aw} of a group makes ${extra.toMixed()} more.`,
  }, r);
}

/** Part of an amount: of a whole number, of a fraction, or of a mixed number (its wholes, then its fraction). */
function partOf(r: Rng, rung: number, A: Split, B: Split, ans: Q, base: Pick<NumDraft, 'ask' | 'say' | 'entry' | 'style' | 'answer' | 'ballpark' | 'spec' | 'model'>, others: Wrong[]): Body | null {
  const { n: s, d: m, s: a } = A, { s: b, n: t, d: c } = B, ansS = ans.toMixed(), first = `${a} is less than 1, so ${a} of ${b} is less than ${b}.`, one = B.q.div(Q.int(m));
  const onePart: Wrong[] = s > 1 ? [{ value: one, mis: 'one-part', explain: `That’s only 1/${m} of ${b}. How many of those parts does it ask for?` }] : [];
  const more: Wrong[] = [others[1], { value: B.q.div(A.q), mis: 'fraction-divide', explain: `That’s ${b} ÷ ${a}. ${a} is less than 1, so the answer has to be less than ${b}.` }];
  if (!B.n) {
    const each = B.w / m;
    return numeric({ ...base, wrong: [...onePart, others[0], { value: Q.int(B.w * s), mis: 'pieces-count', explain: `${B.w * s} is ${s} times all ${B.w}. First cut the ${B.w} into ${m} equal parts.` }], more,
      worked: [first, `Cut the ${B.w} into ${m} equal parts: ${B.w} ÷ ${m} = ${each} in each part.`, `Take ${s} of those parts: ${s} × ${each} = ${ansS}. So ${a} × ${b} = ${ansS}.`], why: `${ansS}. 1/${m} of ${B.w} is ${each}, and ${s} of those parts make ${ansS}.` }, r);
  }
  if (!B.w) {
    const [piece, many] = pieceNames(c), even = t % m === 0, k = t / m, whole = m * c, out = even ? showFrac(s * k, c) : showFrac(s * t, whole);
    more.push({ value: Q.int(even ? s * k : s * t), mis: 'pieces-count', explain: `${even ? s * k : s * t} is how many pieces there are. How big is each piece?` }, { value: B.q, mis: 'one-fraction', explain: `That’s all of the ${b}. You need just ${a} of it.` }, { value: A.q, mis: 'one-fraction', explain: `That’s ${a} of 1 whole. You need ${a} of just ${b}.` });
    return numeric({ ...base, wrong: [others[0], ...onePart, { value: Q.of(s + t, m + c), display: `${s + t}/${m + c}`, mis: 'times-add-across', explain: `That adds the tops and the bottoms. You need ${a} of the ${b}.` }], more,
      worked: even ? [first, `${b} is ${t} ${many}. Put them in ${m} equal parts: ${t} ÷ ${m} = ${k} ${k === 1 ? piece : many} in each part.`, `Take ${s} of those parts: ${s} × ${k} = ${s * k} ${s * k === 1 ? piece : many}. So ${a} × ${b} = ${out}.`]
        : [first, `Cut each ${piece} into ${m} equal pieces. That makes ${c} × ${m} = ${whole} pieces in the whole, so each piece is 1/${whole}.`, `Take ${s} ${s === 1 ? 'piece' : 'pieces'} from each of the ${t} ${many}: ${s} × ${t} = ${s * t} pieces. So ${a} × ${b} = ${out}.`],
      why: even ? `${ansS}. ${b} is ${t} ${many}, and ${a} of ${t} is ${s * k}: ${out}.` : `${ansS}. Each piece is 1/${whole} of 1 whole, and ${a} of ${b} is ${s * t} of those pieces: ${out}.` }, r);
  }
  const p1 = A.q.mul(Q.int(B.w)), p2 = A.q.mul(B.f), f = B.f.toFraction();
  return numeric({ ...base, wrong: [...onePart, { value: p1.add(B.f), mis: 'fraction-left-alone', explain: `That takes ${a} of the ${B.w}, but all of the ${f}. Take ${a} of both.` }, others[0], { value: p1, mis: 'partial-missing', explain: `That’s only ${a} of the ${B.w}. Take ${a} of the ${f}, too.` }], more: [...more, { value: Q.int(B.w).add(p2), mis: 'partial-missing', explain: `That takes ${a} of the ${f}, but all of the ${B.w}. Take ${a} of both.` }],
    worked: [first, `The wholes: 1/${m} of ${B.w} is ${Q.of(B.w, m).toMixed()}${s > 1 ? `, so ${a} of ${B.w} is ${p1.toMixed()}` : ''}.`, `The fraction: ${a} of ${f} = ${showFrac(s * t, m * c)}.`, `Put them together: ${p1.toMixed()} + ${p2.toMixed()} = ${ansS}. So ${a} × ${b} = ${ansS}.`],
    why: `${ansS}. ${a} of ${B.w} is ${p1.toMixed()}, and ${a} of ${f} is ${p2.toMixed()}.` }, r);
}

/** A fraction story with given numbers: how strong a band is, for Rusty's report (M3k). Null when they don't fit the step. */
export function fwordWith(a: string, b: string, rung: number, seed: number): Problem | null {
  const body = fwordBody(rng(seed), rung, 'mul', a, b);
  return body && { id: `fword.${rung}.${seed}`, skill: 'fword', rung, standard: SKILLS.fword.standard, ...body };
}

/* ------------------------------------------------------------------ KY.5.NF.7: dividing with unit fractions (Lessons 23 and 24) */

/**
 * [Sean 12/24, 4:27 PM: "Division with unit fractions ladder looks good to me."] One kind at a time, then telling them apart,
 * then both together. The framework wants students to see why it looks like multiplying by the bottom number: "they notice how
 * many eighths in one whole and then multiply by how many wholes they have." So no line here says to flip anything.
 */
function genUdiv(r: Rng, rung: number): Body | null {
  if (rung === 3) return matchStories(r);
  if (rung === 5) return udivBack(r);
  const kind = rung === 1 ? 'fit' : rung === 2 ? 'deal' : r.chance(0.25) ? 'each' : r.chance(0.5) ? 'fit' : 'deal', big = rung === 4;
  const d = big ? r.int(3, 12) : r.int(2, 6), n = big ? r.int(kind === 'deal' ? 2 : 4, 12) : r.int(2, 6), dn = d * n, [one, many] = pieceNames(d), u = `1/${d}`, U = Q.of(1, d), N = Q.int(n);
  if (n === d || dn > (big ? 100 : 30) || (big && dn < 24) || d === 7 || d === 11) return null;
  if (isEouItem('div', N, U) || isEouItem('div', U, N)) return null;
  const add = (): Wrong => ({ value: N.add(U), mis: 'story-operation', explain: `That’s ${n} + ${u}. Ask the two questions: Do you know the TOTAL? Do you have equal parts?` }), gone: Wrong = { value: N.sub(U), mis: 'story-operation', explain: `That’s ${n} \u2212 ${u}. Nothing gets taken away here: the parts are all equal.` };
  const model = { kind: 'story-bars' as const, data: { form: kind, a: kind === 'deal' ? u : String(n), b: kind === 'deal' ? String(n) : u } };
  if (kind === 'each') {
    const ans = N.mul(U);
    return numeric({
      ask: `${n} × ${u} = ?`, say: `${intWords(n)} times ${fractionWords(U)}`, entry: 'fraction', style: 'fraction', answer: ans, ballpark: true, model,
      wrong: [{ value: Q.int(dn), mis: 'fraction-divide', explain: `That’s ${n} ÷ ${u}. You know one group is ${u}, and you need the total of all ${n}.` }, { value: Q.of(1, dn), mis: 'div-kinds', explain: `That’s ${u} ÷ ${n}. Nothing gets shared here: there are ${n} groups of ${u}.` }, { value: U, display: `${n}/${dn}`, mis: 'scale-both', explain: `Multiplying the top and the bottom by ${n} gives ${n}/${dn}, and that’s still just ${u}.` }], more: [add(), { value: N, mis: 'pieces-count', explain: `${n} is how many ${many} there are. How many ${many} make 1 whole?` }],
      spec: { op: 'mul', args: [String(n), u], expect: ans.toJSON() }, worked: [`Each group is less than 1, so ${n} groups of ${u} come to less than ${n}.`, `Count the pieces: ${n} groups with 1 ${one} each. That’s ${n} ${many}.`, `${d} ${many} make 1 whole. So ${n} × ${u} = ${showFrac(n, d)}.`],
      why: `${ans.toMixed()}. ${n} groups of 1 ${one} make ${n} ${many}: ${showFrac(n, d)}.`,
    }, r);
  }
  if (kind === 'fit') {
    return numeric({
      ask: `${n} ÷ ${u} = ?`, say: `${intWords(n)} divided by ${fractionWords(U)}`, entry: 'fraction', style: 'fraction', answer: Q.int(dn), model,
      wrong: [{ value: Q.of(n, d), mis: 'div-smaller', explain: `That’s ${n} × ${u}, less than the ${n} you started with. Small pieces: how many fit in just 1 whole?` }, { value: Q.of(1, dn), mis: 'div-kinds', explain: `That’s ${u} ÷ ${n}. Here you start with ${n} wholes, and the pieces are ${u} each.` }, { value: Q.int(d), mis: 'one-whole', explain: `${d} pieces fit in just 1 whole. How many wholes are there?` }], more: [add(), gone],
      spec: { op: 'div', args: [String(n), u], expect: Q.int(dn).toJSON() }, worked: [`Each piece is less than 1 whole, so more than ${n} pieces fit.`, `Look at just 1 whole: ${d} ${many} fit in it.`, `There are ${n} wholes, with ${d} pieces in each: ${n} × ${d} = ${dn}. So ${n} ÷ ${u} = ${dn}.`],
      why: `${dn}. ${d} pieces of ${u} fit in 1 whole. With ${n} wholes, that’s ${n} × ${d} = ${dn}.`,
    }, r);
  }
  return numeric({
    ask: `${u} ÷ ${n} = ?`, say: `${fractionWords(U)} divided by ${intWords(n)}`, entry: 'fraction', style: 'fraction', answer: Q.of(1, dn), ballpark: false, model,
    wrong: [{ value: Q.of(1, n), mis: 'wrong-whole', explain: `That’s how much of the piece each one gets. The piece itself is only ${u} of a whole.` }, { value: Q.int(dn), mis: 'div-kinds', explain: `That’s ${n} ÷ ${u}. Here you start with just ${u}, so each share has to be less than ${u}.` }, { value: Q.of(n, d), mis: 'story-operation', explain: `That’s ${n} × ${u}. Sharing ${u} can’t make more than ${u}.` }], more: [add(), gone, { value: Q.of(1, d + n), mis: 'bottoms-added', explain: `That adds the ${n} to the bottom number. Cut the piece into ${n}, and count how many of those small pieces make 1 whole.` }],
    spec: { op: 'div', args: [u, String(n)], expect: Q.of(1, dn).toJSON() }, worked: [`You start with ${u} and share it, so each share is less than ${u}.`, `Picture the whole thing: ${d} pieces, each as big as this ${one}. Cut every one of them into ${n}.`, `Now the whole has ${d} × ${n} = ${dn} small pieces, and each share is 1 of them. So ${u} ÷ ${n} = 1/${dn}.`],
    why: `1/${dn}. Cut every ${one} into ${n}, and the whole has ${d} × ${n} = ${dn} equal pieces. Each share is 1 of them.`,
  }, r);
}

/** Step 5: the wholes and how many pieces they made are known (how big is a piece?), or the shares are known (how much was shared?). */
function udivBack(r: Rng): Body | null {
  const n = r.int(2, 6), d = r.int(2, 10), k = n * d, u = `1/${d}`, [, many] = pieceNames(d), size = r.chance(0.5), N = Q.int(n), K = Q.int(k);
  if (n === d || d === 7 || k > 40 || isEouItem('div', N, Q.of(1, d)) || isEouItem('div', Q.of(1, d), N)) return null;
  if (size) {
    return numeric({
      ask: `${n} ÷ ? = ${k}`, say: `${intWords(n)} divided by what number equals ${intWords(k)}?`, entry: 'fraction', style: 'fraction', answer: Q.of(1, d), model: { kind: 'story-bars', data: { form: 'size', a: String(n), b: String(k) } },
      wrong: [{ value: Q.int(d), mis: 'div-reversed', explain: `${d} is how many pieces 1 whole makes. How big is just 1 of those pieces?` }, { value: Q.of(1, k), mis: 'wrong-whole', explain: `1 piece is 1/${k} of everything. How much of just 1 whole is it?` }, { value: K.sub(N), mis: 'story-operation', explain: `That’s ${k} \u2212 ${n}. The pieces are all equal, so think about dividing.` }], more: [{ value: K.mul(N), mis: 'story-operation', explain: `That’s ${k} × ${n}. How many pieces does 1 whole make?` }, { value: K.add(N), mis: 'story-operation', explain: `That’s ${k} + ${n}. The pieces are all equal, so think about dividing.` }],
      spec: { op: 'udiv-size', args: [String(n), String(k)], expect: Q.of(1, d).toJSON() }, worked: [`More pieces than wholes means each piece is less than 1 whole.`, `Look at just 1 whole: ${k} ÷ ${n} = ${d}, so 1 whole makes ${d} equal pieces.`, `Each of those pieces is ${u} of a whole. So ${n} ÷ ${u} = ${k}.`],
      why: `${u}. ${n} wholes make ${k} pieces, so 1 whole makes ${d}, and each piece is ${u}.`,
    }, r);
  }
  const s = `1/${k}`, S = Q.of(1, k), small = pieceNames(k)[1];
  return numeric({
    ask: `? ÷ ${n} = ${s}`, say: `What number divided by ${intWords(n)} equals ${fractionWords(S)}?`, entry: 'fraction', style: 'fraction', answer: Q.of(1, d), model: { kind: 'story-bars', data: { form: 'start', a: String(n), b: s } },
    wrong: [{ value: Q.of(1, k * n), mis: 'story-operation', explain: `That’s ${s} ÷ ${n}. It cuts a share into even smaller pieces. Put the shares back together.` }, { value: S, display: `${n}/${k * n}`, mis: 'scale-both', explain: `Multiplying the top and the bottom by ${n} gives ${n}/${k * n}, and that’s still just 1 share.` }, { value: N.add(S), mis: 'story-operation', explain: `That’s ${n} + ${s}. There are ${n} shares, and each one is ${s}.` }], more: [{ value: Q.of(1, n), mis: 'wrong-whole', explain: `1 share is 1/${n} of what was shared. How big was the piece they shared?` }, { value: Q.int(d), mis: 'pieces-count', explain: `${d} is how many pieces like that make 1 whole. How big is one of them?` }],
    spec: { op: 'udiv-start', args: [String(n), s], expect: Q.of(1, d).toJSON() }, worked: [`There are ${n} shares, so what they shared is more than ${s}.`, `Put the ${n} shares back together. Count them in ${small}.`, `${n} shares of ${s} make ${n}/${k}. ${k} ÷ ${n} = ${d}, so that’s 1 of ${d} equal parts: ${n}/${k} = ${u}.`],
    why: `${u}. Put the ${n} shares back together: ${n}/${k} = ${u}.`,
  }, r);
}

/** Step 3: three stories with the same two numbers, matched to what they ask. A lane can stay empty, so the last card is never what's left over. */
function matchStories(r: Rng): Body | null {
  const n = r.int(3, 9), d = r.int(2, 8), u = `1/${d}`, U = Q.of(1, d), N = Q.int(n);
  if (n === d || d === 7 || isEouItem('div', N, U) || isEouItem('div', U, N)) return null;
  const set = r.pick(SETS), kinds = r.shuffle(r.chance(0.4) ? [0, 1, 2] : r.pick([[0, 0, 1], [0, 1, 1], [0, 0, 2], [1, 1, 2], [0, 2, 2], [1, 2, 2]])), used = [0, 0, 0], flip = r.int(0, 1);
  const label = kinds.map((k) => set.stories[KINDS[k]][(used[k]++ + flip) % 2].replace('{n}', String(n)).replace('{f}', u));
  const lanes = [`${n} ÷ ${u}`, `${u} ÷ ${n}`, `${n} × ${u}`], says = [`${intWords(n)} divided by ${fractionWords(U)}`, `${fractionWords(U)} divided by ${intWords(n)}`, `${intWords(n)} times ${fractionWords(U)}`], units = `${set.unit}s`;
  const ask = [
    ['', `What is the total in this story, the ${n} ${units} or the ${u} ${set.unit}?`, `Do you know the total in this story, or is that what it asks for?`],
    [`What gets shared in this story, ${n} ${units} or ${u} ${set.unit}?`, '', `Do you know the total in this story, or is that what it asks for?`],
    [`Is ${n} ${units} the total in this story, or is ${n} how many groups there are?`, `Does ${u} ${set.unit} get shared in this story, or is it the size of each group?`, ''],
  ];
  const cards: SortCard[] = kinds.map((k, i) => ({ label: label[i], say: speakable(label[i]), lane: k, wrong: ask[k] }));
  const ideas: Sort['ideas'] = [];
  if (kinds.some((k) => k < 2)) ideas.push({ id: 'div-kinds', lanes: kinds.map((k) => (k < 2 ? [0, 1] : [2])) });
  ideas.push({ id: 'story-operation', lanes: kinds.map((k) => (k < 2 ? [k, 2] : [0, 1, 2])) });
  const question = 'Which one does each story ask? Every story has the same two numbers.', nth = ['The first', 'The second', 'The third'];
  const line = (k: number, i: number) => `${nth[i]} story: ${lanes[k]}.`;
  return {
    ask: question, say: `${question} The choices are: ${says.join('; ')}. The stories are: ${cards.map((c) => c.say).join(' ')}`,
    entry: 'sort', choices: [], answer: { display: kinds.map((k) => lanes[k]).join(', '), say: kinds.map((k) => says[k]).join(', ') },
    sort: { cards, ideas, brief: `${n} and ${u}: ${label.join(' / ')}`.slice(0, 190), say: `${question} The choices are: ${says.join('; ')}.`, lanes: lanes.map((l, k) => ({ label: l, short: l, say: says[k] })) },
    spec: { op: 'match', args: [String(n), u, ...kinds.map((k) => KINDS[k])], expect: kinds.join('') },
    worked: [`Do you know the TOTAL? If the story starts with it and splits it up, divide, with the total first.`, `If the story gives you equal groups and asks for the total, multiply.`, kinds.map(line).join(' ')],
    why: `${kinds.map(line).join(' ')} The same two numbers, and the story decides.`,
    model: { kind: 'story-bars', data: { form: 'match', a: String(n), b: u, kinds } },
  };
}

export const GENERATORS: Record<SkillId, (r: Rng, rung: number) => Body | null> = {
  pv: genPv, p10: genP10, read: genRead, cmp: genCmp, round: genRound, addsub: genAddSub, mulw: genMulw, divd: genDivd, fadd: genFadd, fest: genFest, share: genShare, fmul: genFmul, farea: genFarea, scale: genScale, fword: genFword, udiv: genUdiv,
};

/** A problem for a skill and rung, rebuilt exactly from its seed. */
export function generate(skill: SkillId, rung: number, seed: number): Problem {
  const max = SKILLS[skill].rungs.length;
  if (rung < 1 || rung > max) throw new Error(`${skill} has no rung ${rung}`);
  for (let attempt = 0; attempt < 400; attempt++) {
    const s = (seed + attempt * 7919) >>> 0;
    const body = GENERATORS[skill](rng(s), rung);
    if (body) return { id: `${skill}.${rung}.${s}`, skill, rung, standard: SKILLS[skill].standard, ...body };
  }
  throw new Error(`could not make a ${skill} rung ${rung} problem from seed ${seed}`);
}

/* ------------------------------------------------------------------ twins (M2m): the same kind of problem, new numbers */

/** The sort of problem, more finely than a rung: adding or subtracting, a name to write or a name to pick. */
const sortOf = (p: Problem): string => (p.spec.op === 'words' ? `words ${p.ask.startsWith('Which')}` : p.spec.op === 'digit-ratio' ? 'digit-ratio' : p.spec.op === 'sum-vs-one' ? `sum-vs-one ${!!p.model.data.whole}` : p.skill === 'udiv' ? `${p.spec.op} ${p.spec.args[0].includes('/')}` : `${p.spec.op} ${p.entry}`);

/**
 * A twin: the same kind of problem from the same rung, with new numbers and a different answer. After an
 * answer that fits a misconception, the twin is one where the same idea would show again, so the student
 * can catch it and fix it (and the engine can tell).
 */
export function twinOf(p: Problem, idea: string | undefined, seed: number): Problem {
  const typed = p.entry !== 'choice';
  const answerOf = (x: Problem) => x.answer.value ?? x.answer.display;
  const shows = (x: Problem) => !idea || (x.sort ? x.sort.ideas.some((k) => k.id === idea) : typed ? !!x.traps?.some((t) => t.misconception === idea) : x.choices.some((c) => c.misconception === idea));
  let near: Problem | null = null, any: Problem | null = null;
  for (let i = 1; i <= 300; i++) {
    const s = (seed + i * 104729) >>> 0, r = rng(s);
    const x = p.spec.op === 'write'
      ? given('read', p.rung, s, writeBody(r, r.int(1, 19), p.rung === 1 ? r.int(1, 9) : p.rung === 2 ? (r.chance(0.6) ? r.int(1, 9) : r.int(11, 99)) : r.chance(0.5) ? r.int(1, 99) : r.int(101, 999), p.rung === 4 ? 3 : p.rung))
      : generate(p.skill, p.rung, s);
    if (!x || (x.sort?.brief ?? x.ask) === (p.sort?.brief ?? p.ask) || (x.spec.op === 'write' && x.answer.display.endsWith('0'))) continue;
    any ??= x;
    if (sortOf(x) !== sortOf(p)) continue;
    // a choice like "Less than 1/2" can come up again with new numbers; a typed answer can't
    if (answerOf(x) === answerOf(p) && (typed || i < 100)) continue;
    near ??= x;
    if (shows(x)) return x;
  }
  return near ?? any ?? generate(p.skill, p.rung, seed);
}
