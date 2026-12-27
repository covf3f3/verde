/**
 * Verde · which math shows, and when (M3q) [Sean 12/27: "the screens you mostly see will generally just show the major
 * numbers… and clicking on a section will provide more detailed information… having too many equations on screen at once could
 * be off putting to some kids"].
 *
 * The rule: the answer always shows, how it was worked out is one tap away (why.ts), and when the student does something, one
 * equation shows itself, big, then goes (moment.ts), as the battles do. Nothing is hidden: every line keeps its whole working.
 *
 * Here a line of words with sums in it ("Food: 402 + 12 made − 11 eaten = 403.") becomes the same line with only what each sum
 * comes to ("Food: 403."). No screen code, so tests run it over everything the game says.
 */

/** A number as the game writes it: 1,250.5, 3/4 or 1 1/4. */
const N = String.raw`\d[\d,]*(?:\.\d+)?(?: \d+\/\d+|\/\d+)?`;
const PIC = String.raw`(?:\p{Extended_Pictographic}\uFE0F? ?)`;
/** One thing in a sum: "402", "12 made", "🐝 6", "0.2 for your ruler’s skill", "12.0 × 1.1 🥁". */
const PART = String.raw`${PIC}?${N}(?: ${PIC}|(?: [\p{L}’'-]+){1,7})?`;
/** A whole sum up to its "= ", and then what it comes to, with what copper cut off ("2.625, kept to copper: 2.62"). */
const SUM = new RegExp(String.raw`(${PIC})?(?:${N}(?: ${PIC}|(?: [\p{L}’'-]+){1,7})?)(?: ?[+−×÷] ${PART})+ ?= (?:${N}, (?:kept to [\p{L} ]+|whole ones only): )?(${N})`, 'gu');
/** Pictures that name a store: they stay beside its number. A soldier’s or a building’s picture goes with the working. */
const STORES = /^(?:🪙|🍞|🪵|🪨|🔮|👥|⚪|❤️)/u;

/** A piece of a quiet line: words, or (`a`) what a sum came to. */
export interface Piece { t: string; a?: true }
export function fold(text: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  const say = (t: string) => { if (t) { const p = out.at(-1); if (p && !p.a) p.t += t; else out.push({ t }); } };
  for (const m of text.matchAll(SUM)) {
    say(text.slice(last, m.index));
    const before = out.at(-1); // "× 1.7: 1 + 0.5 + 0.2 = 1.7" says its answer first, so it's said once
    if (before && !before.a && before.t.endsWith(` ${m[2]}: `)) before.t = before.t.slice(0, -m[2].length - 2);
    if (m[1] && STORES.test(m[1])) say(m[1]);
    out.push({ t: m[2], a: true });
    last = m.index + m[0].length;
  }
  say(text.slice(last));
  return out;
}
/** The line as it shows before a tap. */
export const answers = (text: string): string => fold(text).map((p) => p.t).join('');
/** Is there anything to work out behind this line? */
export const hasWork = (text: string): boolean => fold(text).some((p) => p.a);
/** A chain of sums ("…: 8 × 1.7 = 13.6 · 13.6 + 1.0 = 14.6."): only where it ends up. */
export function endOf(text: string): string {
  const at = text.indexOf(' · ');
  if (at < 0) return answers(text);
  const cut = text.lastIndexOf(': ', at), head = cut < 0 ? '' : text.slice(0, cut + 2), last = text.slice(text.lastIndexOf(' · ') + 3);
  return head + answers(last);
}
