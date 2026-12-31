/**
 * Verde · the painted icons (M3v) [Sean 12/28: "Art for said buttons and the top bar since that's consistent across all screens and could
 * look better, especially the coins"].
 *
 * The game's words keep their little pictures (🪙, 🍞, 🔨…) as text, so read-aloud, the tests and a Chromebook with no art all work as before.
 * `h()` in dom.ts hands each piece of text to `iconed`, which puts Sean's painting over a picture it has one for: the character stays in the
 * page, see-through, inside a <v-i>. `icon(name, character)` picks a painting by name, where the character alone doesn't say which.
 */
import { SPELLS } from './spells';

/** The painting for each character the words use. A character that means two things in the game isn't here: it's named where it's used. */
const PAINTED: Record<string, string> = {
  '🪙': 'gold', '💠': 'platinum', '⚪': 'silver', '🟤': 'copper', '🍞': 'food', '🪵': 'wood', '🪨': 'stone', '🔮': 'mana', '☀': 'sun', '🌾': 'harvest', '🎵': 'music', '🌱': 'sprout',
  '🏘': 'town', '🗺': 'map', '🔨': 'work', '🛡': 'troops', '🧺': 'market', '🤝': 'rulers', '🌙': 'moon', '🎒': 'bag', '🌳': 'lore', '👒': 'farmer', '💃': 'entertainer', '🪕': 'entertainer',
  '👷': 'worker', '🧰': 'laborer', '👥': 'citizens', '🏰': 'guard', '💪': 'strength', '😟': 'gloomy', '🙂': 'content', '😀': 'joyful', '🎪': 'festival',
};
const FIND = new RegExp(`(${Object.keys(PAINTED).join('|')})\uFE0F?`, 'gu');
/**
 * Every spell has a painting of its own (M5) [Sean 12/30: "Spells all need their own special art and icons"], and in words it's always its little picture and
 * then its name ("⚡ Lightning Bolt"), so the two together say which painting it is. The rivals' spells aren't in spells.ts, so they're named here (a test checks them against rivals.ts).
 */
export const RIVAL_SPELLS: Record<string, string> = {
  'Creeping Mist': '☁️', 'Sleepy Moss': '🥱', 'Owl Watch': '🦉', 'Royal Nectar': '🌼', 'Sticky Honey': '🍯', 'Candle Guard': '🕯️', 'A Small Toll': '🎩', 'Sweet Talk': '🍬', 'Hidden Doors': '🚪', 'The Long Winter': '❄️', 'Everybody Bow': '🙇', 'Snowball Towers': '☃️',
};
const plainId = (name: string) => name.toLowerCase().replace(/ /g, '-');
/** Power, Casting and sleeping magic have paintings, too, and are told apart from the other bolts and sparkles by the word that follows. */
const MAGIC_WORDS: [string, string][] = [['⚡ Power', 'power'], ['✨ Cast', 'casting'], ['✨ Charging', 'casting'], ['✨ Its Casting', 'casting'], ['✨ Your Casting', 'casting'], ['💤', 'asleep']];
const SPELL_ID = new Map<string, string>([...MAGIC_WORDS, ...SPELLS.map((s) => [`${s.icon} ${s.name}`, s.id] as [string, string]), ...Object.entries(RIVAL_SPELLS).map(([name, icon]) => [`${icon} ${name}`, plainId(name)] as [string, string])]);
const FIND_SPELL = new RegExp(`(${[...SPELL_ID.keys()].sort((a, b) => b.length - a.length).map((k) => (k.includes(' ') ? `${k.replace(' ', ' (?=')})` : k)).join('|')})`, 'gu');
const PLAIN = new Set(['OPTION', 'TITLE', 'TEXTAREA', 'STYLE', 'SCRIPT']);

/** A spell's painting with its little picture still in it, or just the little picture. `name`: a rival's spell, by its name. */
export function spellIcon(id: string, character: string): Node {
  if (!(window as { VERDE_ART?: { spells?: Record<string, string> } }).VERDE_ART?.spells?.[id]) return iconed(character)[0] instanceof Node ? (iconed(character)[0] as Node) : document.createTextNode(character);
  const el = document.createElement('v-i');
  el.className = 'ei sp';
  el.style.backgroundImage = `var(--sp-${id})`;
  el.textContent = character;
  return el;
}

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
  const out: (string | Node)[] = [], small = (t: string) => { let at = 0; for (const m of t.matchAll(FIND)) { if (m.index! > at) out.push(t.slice(at, m.index)); out.push(icon(PAINTED[m[1]], m[0])); at = m.index! + m[0].length; } if (at < t.length) out.push(t.slice(at)); };
  let at = 0;
  for (const m of text.matchAll(FIND_SPELL)) { // a spell's own picture first, and then the everyday ones in what's between
    const rest = text.slice(m.index!), key = [...SPELL_ID.keys()].filter((k) => rest.startsWith(k)).sort((a, b) => b.length - a.length)[0], char = m[0].trimEnd();
    small(text.slice(at, m.index)); out.push(spellIcon(SPELL_ID.get(key)!, char)); at = m.index! + char.length;
  }
  small(text.slice(at));
  return out.length ? out : [text];
}

/** Name every painting once for the style sheet: an icon is --ic-gold, a blank button --pl-wide. */
export function nameIcons(art: { icons?: Record<string, string>; plates?: Record<string, string>; spells?: Record<string, string> }): void {
  const root = document.documentElement.style;
  for (const [set, as] of [[art.icons, 'ic'], [art.plates, 'pl'], [art.spells, 'sp']] as const) for (const [k, src] of Object.entries(set ?? {})) root.setProperty(`--${as}-${k}`, `url("${src}")`);
  if (['wide', 'widegold', 'square', 'squaregold', 'round', 'panel'].every((k) => art.plates?.[k])) document.body.classList.add('plated');
}
