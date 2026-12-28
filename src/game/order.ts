/**
 * Verde · things that stay where the student put them (M3v) [Sean 12/28, playtest]: "Clicking on a citizen changes one to a different role,
 * but not the one you click," and the Power bar: "it's connected to the game wanting to sort all of the like things together. I want it to
 * be able to only change the section you click on… There could be a separate button that sorts… Also, exiting and coming back to the screen
 * would sort them."
 *
 * The realm only remembers how many there are of each (3 farmers, 2 pieces of Lore). This keeps which one is which while the screen is
 * open: a change touches the thing that was tapped and nothing else moves. No screen code, so tests reach it.
 */

/**
 * The things in `want` (sorted, one entry for each), standing as close as they can to how they stood before (`was`). Everything that's
 * still wanted keeps its place; a place that opens up takes the first thing with nowhere to stand; new ones go on the end.
 */
export function keepOrder<T>(was: readonly T[] | null, want: readonly T[]): T[] {
  if (!was) return [...want];
  const left = [...want], out: (T | undefined)[] = [];
  const take = (x: T): boolean => { const k = left.indexOf(x); if (k >= 0) left.splice(k, 1); return k >= 0; };
  for (let k = 0; k < want.length; k++) out.push(k < was.length && take(was[k]) ? was[k] : undefined);
  return out.map((x) => (x === undefined ? left.shift()! : x));
}

/** The same with one of them changed. */
export const changeAt = <T>(order: readonly T[], k: number, to: T): T[] => order.map((x, i) => (i === k ? to : x));

/** Cut every piece into `times` smaller ones, each still doing what it did. */
export const cutEach = <T>(order: readonly T[], times: number): T[] => order.flatMap((x) => Array<T>(times).fill(x));
