/**
 * Verde · the painted icons (M3v) [Sean 12/28: "Art for said buttons and the top bar since that's consistent across all screens and could
 * look better, especially the coins"].
 *
 * The game's words keep their little pictures (🪙, 🍞, 🔨…) as text, so read-aloud, the tests and a Chromebook with no art all work as before.
 * `h()` in dom.ts hands each piece of text to `iconed`, which puts Sean's painting over a picture it has one for: the character stays in the
 * page, see-through, inside a <v-i>. `icon(name, character)` picks a painting by name, where the character alone doesn't say which.
 */

/** The painting for each character the words use. A character that means two things in the game isn't here: it's named where it's used. */
const PAINTED: Record<string, string> = {
  '🪙': 'gold', '💠': 'platinum', '⚪': 'silver', '🟤': 'copper', '🍞': 'food', '🪵': 'wood', '🪨': 'stone', '🔮': 'mana', '☀': 'sun', '🌾': 'harvest', '🎵': 'music', '🌱': 'sprout',
  '🏘': 'town', '🗺': 'map', '🔨': 'work', '🛡': 'troops', '🧺': 'market', '🤝': 'rulers', '🌙': 'moon', '🎒': 'bag', '🌳': 'lore', '👒': 'farmer', '💃': 'entertainer', '🪕': 'entertainer',
  '👷': 'worker', '🧰': 'laborer', '👥': 'citizens', '🏰': 'guard', '💪': 'strength', '😟': 'gloomy', '🙂': 'content', '😀': 'joyful', '🎪': 'festival',
};
const FIND = new RegExp(`(${Object.keys(PAINTED).join('|')})\uFE0F?`, 'gu');
const PLAIN = new Set(['OPTION', 'TITLE', 'TEXTAREA', 'STYLE', 'SCRIPT']);

const pictures = (): Record<string, string> | undefined => (typeof window === 'undefined' ? undefined : (window as { VERDE_ART?: { icons?: Record<string, string> } }).VERDE_ART?.icons);

/** One painted icon with its character still in it, or the character by itself when there's no painting. */
export function icon(name: string, character: string): Node {
  if (!pictures()?.[name]) return document.createTextNode(character);
  const el = document.createElement('v-i');
  el.className = 'ei';
  el.style.backgroundImage = `var(--ic-${name})`;
  el.textContent = character;
  return el;
}

/** A piece of text, with every picture that has a painting painted. */
export function iconed(text: string, tag = ''): (string | Node)[] {
  if (!pictures() || PLAIN.has(tag)) return [text];
  const out: (string | Node)[] = [];
  let at = 0;
  for (const m of text.matchAll(FIND)) {
    if (m.index! > at) out.push(text.slice(at, m.index));
    out.push(icon(PAINTED[m[1]], m[0]));
    at = m.index! + m[0].length;
  }
  if (at < text.length || !out.length) out.push(text.slice(at));
  return out;
}

/** Name every painting once for the style sheet: an icon is --ic-gold, a blank button --pl-wide. */
export function nameIcons(art: { icons?: Record<string, string>; plates?: Record<string, string> }): void {
  const root = document.documentElement.style;
  for (const [set, as] of [[art.icons, 'ic'], [art.plates, 'pl']] as const) for (const [k, src] of Object.entries(set ?? {})) root.setProperty(`--${as}-${k}`, `url("${src}")`);
  if (['wide', 'widegold', 'square', 'squaregold', 'round', 'panel'].every((k) => art.plates?.[k])) document.body.classList.add('plated');
}
