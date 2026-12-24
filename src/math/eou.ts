/**
 * Items from the FCPS 2026-27 Grade 5 Unit 3 end-of-unit assessment. No generated problem may
 * reuse one (project file "Grade 5, Math, Unit 3, FCPS EOU Assessment 26-27.pdf").
 * Commutative operations match in either order.
 */
import { Q } from './rational';

type Op = 'add' | 'sub' | 'mul' | 'div';
const ITEMS: [Op, string, string][] = [
  ['div', '7', '4'], ['div', '14', '5'], ['div', '10', '8'],
  ['mul', '2/3', '10/9'], ['mul', '1/4', '2/3'],
  ['mul', '3/5', '5/5'], ['mul', '3/5', '7/4'], ['mul', '3/5', '4/7'], ['mul', '3/5', '9/10'],
  ['mul', '2 3/5', '1/2'], ['mul', '3/4', '2/3'], ['mul', '0.5', '34'], ['mul', '1', '34'],
  ['div', '5', '1/4'], ['div', '2', '1/10'], ['div', '1/2', '3'], ['div', '1/3', '6'], ['div', '1/3', '18'], ['div', '1/18', '6'],
  ['mul', '2.5', '4.36'], ['div', '3.6', '0.6'], ['mul', '6', '9.7'], ['div', '4.8', '0.8'],
  ['add', '13.5', '25.7'], ['div', '39.2', '4'],
];

const KEY = (op: Op, a: Q, b: Q) => `${op}:${a.toJSON()}:${b.toJSON()}`;
const SET = new Set<string>();
for (const [op, a, b] of ITEMS) {
  const qa = Q.parse(a)!;
  const qb = Q.parse(b)!;
  SET.add(KEY(op, qa, qb));
  if (op === 'add' || op === 'mul') SET.add(KEY(op, qb, qa));
}

export function isEouItem(op: Op, a: Q, b: Q): boolean {
  return SET.has(KEY(op, a, b));
}

export const EOU_ITEMS = ITEMS;
