/**
 * Verde · the made-up class in the dashboard's demo (M4a), as the lines their games would send. Every name is a plant or a mushroom, so
 * nobody can take one for a student. Built once from the real rules (made_up_class.ts), so the numbers hang together the way real ones would.
 */
import { winter, type MadeUp } from './made_up_class';

export const DEMO_DAY = '2027-02-12', DEMO_CLASS = 'Made-up class';
const R1 = 'Resource 1:30', R2 = 'Resource 2:05', V = 'Volunteers';
const M: [string, string, Partial<MadeUp>, number[]?][] = [
  ['Acorn', R1, { known: 0.72, fresh: 0.55, harder: 0.05, better: 0.025, days: [2, 4], perDay: 14, slips: ['fmul:one-part', 'cmp:longer-is-larger'], operation: 0.6, drums: 15, tough: ['4x7', '3x8', '3x7'] }],
  ['Birch', R1, { known: 0.6, fresh: 0.42, harder: 0.06, better: 0.01, days: [2, 4], perDay: 12, slips: ['fadd:add-across', 'fmul:one-part', 'mulw:partial-missing'], operation: 0.75, drums: 16, tough: ['4x6', '4x7', '3x8', '3x6'] }],
  ['Cactus', R1, { known: 0.8, fresh: 0.6, harder: 0.05, better: 0.02, days: [2, 4], perDay: 15, slips: ['fmul:one-part', 'share:share-partway'], operation: 0.5, drums: 18, tough: ['7x8', '8x9', '6x8', '4x8'] }],
  ['Dandelion', R1, { known: 0.55, fresh: 0.4, harder: 0.05, better: 0.03, days: [2, 4], perDay: 10, slips: ['fadd:add-across', 'cmp:longer-is-larger', 'addsub:right-align'], operation: 0.7, drums: 14, tough: ['3x6', '4x7', '2x9', '3x4'] }],
  ['Elderberry', R1, { known: 0.7, fresh: 0.5, harder: 0.06, better: 0, days: [2, 4], perDay: 14, slips: ['share:share-order', 'fadd:add-across'], operation: 0.7, to: '2027-01-29', drums: 17, tough: ['3x7', '4x8', '3x9'] }],
  ['Fiddlehead', R2, { known: 0.66, fresh: 0.52, harder: 0.05, better: 0.02, days: [1, 3], perDay: 12, slips: ['fmul:one-part', 'mulw:parts-separately'], operation: 0.65, drums: 16, tough: ['4x7', '7x9', '3x8'] }],
  ['Gourd', R2, { known: 0.62, fresh: 0.38, harder: 0.09, better: 0, days: [1, 3], perDay: 15, slips: ['fadd:add-across', 'addsub:right-align', 'share:share-partway'], operation: 0.8, drums: 15, tough: ['6x9', '4x8', '4x7'] }],
  ['Huckleberry', R2, { known: 0.78, fresh: 0.62, harder: 0.04, better: 0.02, days: [1, 3], perDay: 14, slips: ['divd:quotient-place'], operation: 0.45, drums: 18, arena: 9, tough: ['7x8', '6x8'] }],
  ['Kelp', R2, { known: 0.7, fresh: 0.48, harder: 0.05, better: 0.015, days: [1, 3], perDay: 10, slips: ['fmul:one-part', 'round:truncate'], operation: 0.6, drums: 15, tough: ['3x7', '4x6', '4x8'] }],
  ['Lichen', V, { known: 0.93, fresh: 0.84, harder: 0.02, better: 0.01, days: [2, 5], perDay: 20, slips: ['scale:one-changes'], operation: 0.3, from: '2027-01-12', drums: 20, tough: ['7x8'] }],
  ['Mushroom', V, { known: 0.88, fresh: 0.72, harder: 0.04, better: 0.01, days: [2, 5], perDay: 17, slips: ['fmul:one-part', 'divd:quotient-place'], operation: 0.35, from: '2027-01-12', drums: 18, tough: ['6x7', '7x8', '8x9'] }],
  ['Nettle', V, { known: 0.82, fresh: 0.6, harder: 0.05, better: 0.02, days: [2, 5], perDay: 12, slips: ['farea:pieces-count'], operation: 0.5, from: '2027-01-12', drums: 17, arena: 34, tough: ['4x8', '6x9', '4x7'] }],
  ['Pinecone', V, { known: 0.85, fresh: 0.7, harder: 0.04, better: 0.02, days: [2, 5], perDay: 19, slips: ['share:share-order'], operation: 0.4, from: '2027-01-12', drums: 19, tough: ['8x9', '6x7', '7x8'] }],
];
export interface DemoStudent { id: string; name: string; group: string; lines: string[] }
/** Thirteen who play, and one who hasn't sent anything. */
export function demoClass(): DemoStudent[] {
  const kids = M.map(([name, group, m, sendOn], i) => ({ id: name.toLowerCase(), name, group, lines: winter({ seed: 4100 + i * 37, known: 0.7, fresh: 0.5, harder: 0.05, better: 0, days: [2, 4], perDay: 12, ...m }, '2027-01-05', DEMO_DAY, sendOn ?? [m.days!.at(-1)!]).sends.map((x) => x.text) }));
  return [...kids, { id: 'thistle', name: 'Thistle', group: R2, lines: [] }];
}
