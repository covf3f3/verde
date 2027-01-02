/**
 * Verde · what moves on this Chromebook (M5k) [Sean 1/2/2027, 12:06 PM: "Make sure there's an option to turn off screen shake for those who want to (with the other
 * visual options in settings, such as for reducing other visual effects)"].
 *
 * Until then the game had no switch of its own: it followed the Chromebook's "reduce motion" setting, and nothing else. Now there are two, in ⚙️ Settings on the
 * title screen and under 🎵 during play, kept on the Chromebook like the voices. Screen shake is on the ⏸ screen, too, because the drums are where it shakes.
 *
 * - **Screen shake:** everything that shakes or jolts the picture (`shakes`): a heavy hit, the track on the beat, the deck under the buttons, a finishing move, a
 *   unit trembling as it charges. Nothing else changes, and every sound stays, the bass too.
 * - **Motion, full or less:** what the Chromebook asks for until somebody picks. Less turns off the shaking with the rest. The styles ask the browser about motion
 *   (`prefers-reduced-motion`), so a pick rewrites what those rules ask (`applyMotion`), and there's one way to write "less motion" in style.css.
 */
const SHAKE = 'verde-shake', MOVE = 'verde-motion';
const kept = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key: string, v: string): void => { try { localStorage.setItem(key, v); } catch { /* storage may be blocked: it lasts as long as the page */ } };
let shake = kept(SHAKE) !== 'off', move = kept(MOVE);

/** What the Chromebook itself asks for. */
const asked = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const lessMotion = (): boolean => (move === 'less' ? true : move === 'full' ? false : asked());
/** Whether the picture may shake. Ask each time, not once a screen: the switch is on the ⏸ screen. */
export const shakes = (): boolean => shake && !lessMotion();

export function setShakes(on: boolean): void { shake = on; keep(SHAKE, on ? 'on' : 'off'); mark(); }
export function setMotion(less: boolean): void { move = less ? 'less' : 'full'; keep(MOVE, move); applyMotion(); }

/** For style.css: `.noshake` on the body. */
function mark(): void { if (typeof document !== 'undefined') document.body?.classList.toggle('noshake', !shakes()); }

/** What each motion rule asked the browser, before a pick here answered for it. */
const rules = new Map<CSSMediaRule, string>();
function findRules(list: CSSRuleList): void {
  for (const r of Array.from(list)) {
    if (r instanceof CSSMediaRule && /prefers-reduced-motion/.test(r.media.mediaText) && !rules.has(r)) rules.set(r, r.media.mediaText);
    const inner = (r as CSSGroupingRule).cssRules; if (inner) findRules(inner);
  }
}
/** Make the styles follow the pick. With none, they ask the Chromebook, as they always have. */
export function applyMotion(): void {
  if (typeof document === 'undefined' || typeof CSSMediaRule === 'undefined') return;
  for (const s of Array.from(document.styleSheets)) { try { findRules(s.cssRules); } catch { /* a style sheet from somewhere else can't be read, and has none of these */ } }
  for (const [r, was] of rules) r.media.mediaText = move === null ? was : /reduce\)/.test(was) === lessMotion() ? 'all' : 'not all';
  mark();
}
