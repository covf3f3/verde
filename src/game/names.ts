/** Verde · ruler and realm names: roll-a-name (plant names) and the name filter. */

export const NAME_MAX = 14;
export const REALM_MAX = 16;

const FIRST = ('Marigold Juniper Fern Willow Rowan Basil Clover Hazel Laurel Ivy Thyme Aspen Cedar Linden Poppy Dahlia ' +
  'Iris Holly Alder Birch Reed Sorrel Yarrow Hawthorn Tansy Heather Olive Maple Saffron Sequoia Cypress Jasmine Lotus ' +
  'Orchid Peony Primrose Rosemary Sumac Hyacinth Larch Myrtle Azalea Bramwell Kale Fennel Wisteria').split(' ');
const PREFIX = 'Moss Fern Thistle Clover Briar Willow Amber Honey Bloom Sun Mist Pine Ivy Oak Elder Maple Petal Acorn Lily Reed Cedar Fox Lark Glimmer'.split(' ');
const SUFFIX = 'mere dale wood holm vale ford haven reach field hollow brook crest shire march gate moor stead glen'.split(' ');

const pick = <T>(xs: T[], rnd: () => number): T => xs[Math.floor(rnd() * xs.length)];

export function rollName(rnd: () => number = Math.random): string {
  return pick(FIRST, rnd);
}

export function rollRealm(rnd: () => number = Math.random): string {
  for (;;) {
    const p = pick(PREFIX, rnd), s = pick(SUFFIX, rnd);
    if (p.toLowerCase().endsWith(s) || p.toLowerCase().endsWith(s[0])) continue; // no "Glenglen" or "Reeddale"
    return p + s;
  }
}

/** Keep letters (any language), spaces, hyphens and apostrophes (' or ’); trim to the limit. */
export function cleanName(raw: string, max: number): string {
  return raw.replace(/[^\p{L}'’ -]/gu, '').replace(/\s+/g, ' ').replace(/^\s+/, '').slice(0, max);
}

// The filter's word lists are stored in ROT13 so the source doesn't spell them out.
const rot13 = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
const ANYWHERE = rot13('shpx fuvg ovgpu phag avtt sntt snttbg ergneq juber fyhg encr cbea cravf intvan qvyqb avccyr obbo gvgf onfgneq nffubyr wnpxnff cvff jnax wvmm uvgyre anmv xxx puvax xvxr jrgonpx genaal ornare fcvpx qhzonff sngnff fznegnff ubgnff onqnff nffung nffjvcr ohggurnq ohggsnpr qvpxurnq').split(' ');
const WHOLE = new Set(rot13('nff nefr ohgg qvpx pbpx phz nany frk frkl chffl uryy qnza penc snt ubzb qlxr arteb pbba wnc cnxv tbbx fcvp obare ahqr anxrq').split(' '));

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[0@4]/g, (c) => (c === '0' ? 'o' : 'a')).replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't');
}

/**
 * True when a name should be turned away. Words that hide inside ordinary names (the "ass" in
 * Cassidy, the "cock" in Peacock) are only caught as whole words; the rest are caught anywhere,
 * even with letters doubled or spaced out. This is a first line, not a guarantee.
 */
const once = (s: string) => s.replace(/(.)\1+/g, '$1');
// Doubled letters ("fuuun") are folded only for words that stay 4+ letters long once folded;
// folding "kkk" to "k" or "boob" to "bob" would block ordinary names.
const ANYWHERE_ONCE = ANYWHERE.map(once).filter((w) => w.length >= 4);
const WHOLE_ONCE = new Set([...WHOLE].map(once).filter((w) => w.length >= 4));

export function nameBlocked(raw: string): boolean {
  const n = normalize(raw);
  const squashed = n.replace(/[^a-z]/g, '');
  if (ANYWHERE.some((w) => squashed.includes(w)) || ANYWHERE_ONCE.some((w) => once(squashed).includes(w))) return true;
  const words = n.split(/[^a-z]+/).filter(Boolean);
  return words.some((w) => WHOLE.has(w) || WHOLE_ONCE.has(once(w)));
}
