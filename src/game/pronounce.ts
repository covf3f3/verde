/**
 * Verde · how a line is said (M3x) [Sean 12/28: the Chromebook's own voices "sound extremely robotic"; Norman reads, Cori is a Queen and
 * John is a King]. The three voices don't read letters: they read sounds. This turns a line of words into those sounds.
 *
 * Every word the game uses is in a list made ahead of time (tools/voice/words.txt, tools/voice/words.py), with a second way to say the
 * few that change at the end of a sentence. A word that isn't there is a name somebody typed, and `spellOut` works it out by rule.
 * Pure rules, no screen code and no sound. tools/voice/words.py compare measures it against the engine the voices learned from.
 */

/** A word's sounds in the middle of a sentence, and at the end of one. */
export type WordList = Map<string, [string, string]>;
export function readWords(text: string): WordList {
  const out: WordList = new Map();
  for (const line of text.split('\n')) { const [w, mid, end] = line.split('\t'); if (w && mid) out.set(w, [mid, end ?? mid]); }
  return out;
}

/** The sounds, by the numbers the voices know them by (Piper's table; all three share it). */
const ID: Record<string, number> = { ' ': 3, '!': 4, ',': 8, '.': 10, ':': 11, ';': 12, '?': 13, a: 14, b: 15, d: 17, e: 18, f: 19, h: 20, i: 21, j: 22, k: 23, l: 24, m: 25, n: 26, o: 27, p: 28, r: 30, s: 31, t: 32, u: 33, v: 34, w: 35, x: 36, z: 38,
  æ: 39, ð: 41, ŋ: 44, ɐ: 50, ɑ: 51, ɒ: 52, ɔ: 54, ə: 59, ɚ: 60, ɛ: 61, ɜ: 62, ɡ: 66, ɪ: 74, ɹ: 88, ɾ: 92, ʃ: 96, ʊ: 100, ʌ: 102, ʒ: 108, ʔ: 109, ʲ: 119, ˈ: 120, ˌ: 121, ː: 122, θ: 126, ᵻ: 128, '̩': 144 };
const START = 1, REST = 0, STOP = 2;
/** What a voice is given: a start, every sound with a rest after it, and a stop. */
export const soundIds = (sounds: string): number[] => [START, REST, ...Array.from(sounds).flatMap((c) => (c in ID ? [ID[c], REST] : [])), STOP];

const VOWEL = /^[ˈˌ]?[aeiouæɐɑɒɔəɛɜɪʊʌᵻ]/;

/* ------------------------------------------------------------------ a word that isn't on the list: a name somebody typed */

/** Spelling to sound, longest first; `^` starts a word and `$` ends one. */
const RULES: [string, string][] = ([
  ['^kn', 'n'], ['^wr', 'ɹ'], ['^gn', 'n'], ['^ps', 's'], ['^x', 'z'], ['^qu', 'kw'], ['^wh', 'w'], ['^y', 'j'], ['^sch', 'sk'], ['^mc', 'mək'],
  ['tion$', 'ʃən'], ['sion$', 'ʒən'], ['cious$', 'ʃəs'], ['ture$', 'tʃə'], ['ough$', 'əʊ'], ['aigh', 'eɪ'], ['eigh', 'eɪ'], ['igh', 'aɪ'], ['augh', 'ɔː'],
  ['ey$', 'i'], ['ie$', 'i'], ['y$', 'i'], ['ia$', 'iə'], ['io$', 'ɪəʊ'], ['a$', 'ə'], ['ah$', 'ə'], ['o$', 'əʊ'], ['er$', 'ə'], ['or$', 'ə'], ['ar$', 'ɑː'], ['le$', 'əl'], ['yn$', 'ɪn'], ['on$', 'ən'], ['en$', 'ən'], ['an$', 'ən'], ['el$', 'əl'], ['al$', 'əl'], ['ick$', 'ɪk'], ['ew$', 'uː'],
  ['a_e$', 'eɪ'], ['i_e$', 'aɪ'], ['o_e$', 'əʊ'], ['u_e$', 'uː'], ['e_e$', 'iː'],
  ['air', 'eə'], ['are$', 'eə'], ['ear', 'iə'], ['eer', 'iə'], ['ere$', 'iə'], ['ire', 'aɪə'], ['ore', 'ɔː'], ['our', 'ɔː'], ['oor', 'ɔː'], ['ure', 'jʊə'], ['war', 'wɔː'], ['wor', 'wɜː'],
  ['ar', 'ɑː'], ['er', 'ɜː'], ['ir', 'ɜː'], ['ur', 'ɜː'], ['or', 'ɔː'],
  ['ai', 'eɪ'], ['ay', 'eɪ'], ['ea', 'iː'], ['ee', 'iː'], ['ei', 'eɪ'], ['eu', 'uː'], ['ie', 'iː'], ['oa', 'əʊ'], ['oe', 'əʊ'], ['oi', 'ɔɪ'], ['oy', 'ɔɪ'], ['oo', 'uː'], ['ou', 'aʊ'], ['ow', 'aʊ'], ['au', 'ɔː'], ['aw', 'ɔː'], ['ue', 'uː'], ['ui', 'uː'], ['aa', 'ɑː'],
  ['tch', 'tʃ'], ['sch', 'ʃ'], ['ch', 'tʃ'], ['sh', 'ʃ'], ['th', 'θ'], ['ph', 'f'], ['gh', 'ɡ'], ['ck', 'k'], ['ng$', 'ŋ'], ['nk', 'ŋk'], ['dge', 'dʒ'], ['qu', 'kw'], ['wh', 'w'], ['mb$', 'm'],
  ['ce', 'sɛ'], ['ci', 'sɪ'], ['cy', 'si'], ['ge$', 'dʒ'], ['gi', 'dʒɪ'], ['gy', 'dʒi'], ['ce$', 's'], ['se$', 'z'], ['es$', 'z'], ['e$', ''],
  ['a', 'a'], ['b', 'b'], ['c', 'k'], ['d', 'd'], ['e', 'ɛ'], ['f', 'f'], ['g', 'ɡ'], ['h', 'h'], ['i', 'ɪ'], ['j', 'dʒ'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'], ['o', 'ɒ'], ['p', 'p'], ['q', 'k'], ['r', 'ɹ'], ['s', 's'], ['t', 't'], ['u', 'ʌ'], ['v', 'v'], ['w', 'w'], ['x', 'ks'], ['y', 'ɪ'], ['z', 'z'],
] as [string, string][]).sort((a, b) => b[0].replace(/[\^$_]/g, '').length - a[0].replace(/[\^$_]/g, '').length || Number(/[\^$]/.test(b[0])) - Number(/[\^$]/.test(a[0])));
/** A name's sounds, worked out from its spelling: doubled letters say one, a silent e makes the vowel say its name, and the first vowel is the strong one. */
export function spellOut(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z]/g, '').replace(/([bcdfgklmnprstvz])\1/g, '$1'), out = '', at = 0;
  const magic = /^(.*?)([aeiou])([bcdfgklmnprstvz])e$/.exec(w), long: Record<string, string> = { a: 'eɪ', e: 'iː', i: 'aɪ', o: 'əʊ', u: 'uː' }, longAt = magic && w.length > 3 ? magic[1].length : -1;
  if (longAt >= 0) w = w.slice(0, -1);
  while (at < w.length) {
    if (at === longAt) { out += long[w[at]]; at += 1; continue; }
    const hit = RULES.find(([k]) => { const key = k.replace(/[\^$]/g, ''); return !k.includes('_') && w.startsWith(key, at) && (!k.startsWith('^') || at === 0) && (!k.endsWith('$') || (at + key.length === w.length && at > 0)) && !(longAt > at && longAt < at + key.length); });
    if (!hit) { at += 1; continue; }
    out += hit[1]; at += hit[0].replace(/[\^$]/g, '').length;
  }
  const i = out.search(/[aeiouæɐɑɒɔəɛɜɪʊʌ]/);
  return i < 0 ? out : `${out.slice(0, i)}ˈ${out.slice(i)}`;
}

/* ------------------------------------------------------------------ a line */

/** Little words that run into the next one: "in the" is said as one word. */
const RUNS: Record<string, string> = { in: 'ɪn', on: 'ɒn', of: 'ɒv', with: 'wɪð', for: 'fə', from: 'fɹʌm' };
const TENS = /^(?:twen|thir|for|fif|six|seven|eigh|nine)ty$/, UNITS = /^(?:one|two|three|four|five|six|seven|eight|nine)$/;

/** One word's sounds. Endings and joined words come from the parts that are on the list. */
export function wordSounds(raw: string, list: WordList, last = false): string {
  const w = raw.toLowerCase().replace(/’/g, "'"), pick = (x: [string, string]) => x[last ? 1 : 0], hit = list.get(w);
  if (w === 'an') return 'ɐn';
  if (hit) return pick(hit);
  const owner = /^(.+)'s?$/.exec(w), base = owner?.[1] ?? (/^(.+[^s])s$/.exec(w)?.[1] ?? '');
  if (owner || (base && list.has(base))) { const s = wordSounds(base, list, last); return s + (/[szʃʒ]$/.test(s) ? 'ɪz' : /[ptkfθ]$/.test(s) ? 's' : 'z'); }
  return spellOut(w);
}

export interface Said { sounds: string; words: number[] }
/**
 * A line, a piece at a time: each piece is a sentence, or part of a long one, so a voice can start on the first while the next is being
 * made. `text` has its numbers and signs in words already (words.ts `speakable`). `words` has how long each word is, in sounds, for the mouth.
 */
export function pieces(text: string, list: WordList, short = 34, long = 60): Said[] {
  const out: Said[] = [], tokens = text.replace(/[“”"()[\]«»*_|·]/g, ' ').replace(/\s[–—-]\s|[–—…]/g, ', ').replace(/-/g, ' ').match(/[A-Za-zÀ-ÿ]+(?:['’][A-Za-zÀ-ÿ]+)*['’]?|[.!?]+|[,;:]/g) ?? [];
  let now = '', words: number[] = [];
  const end = (mark: string) => { if (now.trim()) out.push({ sounds: now.trim() + mark, words }); now = ''; words = []; };
  for (const [i, t] of tokens.entries()) {
    if (/^[.!?]/.test(t)) { end(t.includes('?') ? '?' : t.includes('!') ? '!' : '.'); continue; }
    if (/^[,;:]$/.test(t)) {
      if (!now.trim()) continue;
      now = now.trimEnd() + t;
      if (now.length > (out.length ? long : short)) { out.push({ sounds: now, words }); now = ''; words = []; } else now += ' ';
      continue;
    }
    const next = tokens[i + 1] ?? '.', stops = !/[A-Za-z]/.test(next), after = stops ? '' : wordSounds(next, list), meets = VOWEL.test(after);
    let s = wordSounds(t, list, /^[.!?]/.test(next));
    const w = t.toLowerCase();
    if (meets && w === 'the') s = 'ðɪʲ';
    else if (meets && w === 'to') s = 'tʊ';
    else if (meets && /iː?$/.test(s)) s += 'ʲ'; // "three apples"
    else if (meets && /r(?:e|es)?$/.test(w) && /[əɔɑɜ]ː?$/.test(s)) s += 'ɹ'; // "your army": the r comes back before a vowel
    if (!words.length && (w === 'what' || w === 'when')) s = w === 'what' ? 'wˌɒt' : 'wˌɛn';
    const after1 = next.toLowerCase(), joins = (w in RUNS && after1 === 'the') || (TENS.test(w) && UNITS.test(after1)) || ((w === 'of' || w === 'for') && after1 === 'a');
    if (joins && w in RUNS) s = after1 === 'a' ? (w === 'of' ? 'əv' : 'fəɹ') : RUNS[w];
    if (w === 'a' && /^(?:of|for)$/i.test(tokens[i - 1] ?? '')) s = 'ə';
    now += joins ? s : `${s} `; words.push(s.length);
  }
  end('.');
  return out;
}
