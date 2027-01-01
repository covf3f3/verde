/**
 * Verde · the math of a hit, piece by piece, for the battle screen's big display and the battle's
 * record [Sean 12/21: "I want the calculation plus result to pop up brightly on screen to reinforce
 * the math. No math should be hidden in Verde… displayed in a cool, flavorful way"].
 *
 * What a student sees, in the order it happens: how many × how strong = the hit; luck, the ruler's
 * skill or a shooter's half strength, if any; the other side's health − the hit = what's left; and how many that leaves
 * standing. Every number is exact (Q). No screen code: fightview.ts draws it.
 */
import { Q } from '../math/rational';
import { UNITS, type UnitId } from './army';
import { spell } from './spells';
import { castWords, changeWords, fighter, hitWords, hpOf, timesOf, type Fight, type Hit } from './fight';

/** Each attacker's colors (bright, deep) and its sound word, like a comic's. */
export const FLAIR: Record<UnitId | 'thorns' | 'bolt' | 'tower', { a: string; b: string; word: string }> = {
  drone: { a: '#ffe45c', b: '#f08a00', word: 'Bzzzt!' }, squirrel: { a: '#d7f56a', b: '#4f9a2c', word: 'Thwack!' },
  beetle: { a: '#ffcf5a', b: '#6d3fa8', word: 'Wham!' }, badger: { a: '#eef4e6', b: '#3f7a3c', word: 'Wallop!' },
  conjurer: { a: '#ffb0b8', b: '#d02a3c', word: 'Shazap!' }, incantor: { a: '#c9f7b0', b: '#2f8f5a', word: 'Whirrr!' },
  hornet: { a: '#ffd23e', b: '#c23a12', word: 'Zzzip!' }, marauder: { a: '#e6ecf5', b: '#4b5f86', word: 'Charge!' },
  iron: { a: '#dfe6ee', b: '#5a6674', word: 'KLANG!' }, hydra: { a: '#a8f0b8', b: '#1f7a5c', word: 'Snap snap snap!' },
  wyrm: { a: '#ffc15a', b: '#c22f10', word: 'FWOOOSH!' }, bandit: { a: '#e9d8b0', b: '#6b5a3a', word: 'Thwip!' },
  wolf: { a: '#e2b8ff', b: '#7c3fc0', word: 'Chomp!' }, fairy: { a: '#ffc2f0', b: '#d6459f', word: 'Twinkle!' },
  newt: { a: '#93f5e4', b: '#158f8a', word: 'Splash!' }, golem: { a: '#f0ece0', b: '#8a8196', word: 'Krunch!' },
  mushroom: { a: '#ffb3a0', b: '#c8322b', word: 'Bonk!' }, goblin: { a: '#dcf07a', b: '#6f8a1c', word: 'Whack!' },
  dragonling: { a: '#ffd84f', b: '#e0431a', word: 'Fwoosh!' }, starsteel: { a: '#eaf6ff', b: '#4f8dff', word: 'Shing!' },
  hickory: { a: '#ffe0a8', b: '#8a5a2b', word: 'Thunk!' }, oakheart: { a: '#ffd59a', b: '#7a4a1e', word: 'Ka-WHAM!' },
  pixie: { a: '#b4ecff', b: '#3b82d4', word: 'Zing!' }, 'spirit-bear': { a: '#d5f3ff', b: '#4f7fd0', word: 'Roar!' },
  treant: { a: '#cdf09a', b: '#4a7a2a', word: 'Creeeak!' }, thorns: { a: '#c8f58a', b: '#3a8c43', word: 'Prickle!' },
  bolt: { a: '#dff2ff', b: '#3f6fe0', word: 'Krakoom!' }, tower: { a: '#ffe28a', b: '#a8641c', word: 'Twang!' },
};

/** A number in the big display, with its words under it. */
export interface MathTile { n: string; words: string }
export interface HitMath {
  flair: { a: string; b: string; word: string };
  factors: [MathTile, MathTile] | null; // count × each (a town's towers, too); null for a single strike (the ruler's blade, thorns, Lightning Bolt)
  single: string; icon: string; // that strike's name and picture
  total: string;
  then: { kind: 'good' | 'bad' | 'half'; words: string; math: string; to: string }[]; // each change after the total
  dmg: string;
  health: string; // "15.0 − 9.0 = 6.0"
  standing: string; // "1 × 5 + 1.0 = 6.0: 2 Thistle Wolves still up"
}

const half = Q.of(1, 2);
const named = (n: number, id: UnitId) => `${n} ${n === 1 ? UNITS[id].name : UNITS[id].plural}`;

export function hitMath(f: Fight, h: Hit): HitMath {
  const by = h.by === null ? null : fighter(f, h.by), t = fighter(f, h.on), hp = hpOf(t);
  const own = h.kind === 'charm' ? { a: '#ffe9a8', b: '#7a55b8', word: f.gate!.charm!.word } : FLAIR[by ? by.unit : h.kind === 'thorns' || h.kind === 'bolt' || h.kind === 'tower' ? h.kind : f.ruler?.by ?? 'starsteel'];
  const flair = h.spell === 'doom-bolt' ? { a: '#ffc0a8', b: '#b3122e', word: 'KA-DOOOOM!' } : h.kind === 'fireball' ? { ...own, word: 'Ptoo!' } : h.kind === 'through' ? { ...own, word: 'And on through!' } : h.kind === 'sweep' ? { ...own, word: 'And you, too!' } : h.kind === 'back' && by && UNITS[by.unit].trick === 'stubborn' ? { ...own, word: 'Right back!' } : own; // the second units' tricks (M2y)
  const then: HitMath['then'] = [];
  let now = Q.dec(h.total);
  const change = (kind: 'good' | 'bad' | 'half', words: string, k: Q) => {
    const to = now.mul(k);
    then.push({ kind, words, math: `${now.toDecimal(1)} × ${k.toDecimal(1)}`, to: to.toDecimal(1) });
    now = to;
  };
  const times = timesOf(h);
  if (h.luck || h.skill || h.cover || h.weeds || h.charge || h.beat || h.step || h.block || h.counter) change(times.gt(Q.int(1)) ? 'good' : 'bad', changeWords(h), times); // luck and the ruler's skill add up, then multiply once
  if (h.half) change('half', '🤏 Up close, a shooter hits at half', half);
  if (h.over) change('half', '🧱 Over a wall, a shot hits at half', half); // M3e
  if (h.far) change('half', '🏹 From far off, a little bow hits at half', half); // M3r
  const before = Q.dec(h.before), after = Q.dec(h.after), dmg = Q.dec(h.dmg);
  const bare = by && Q.dec(h.kind === 'fireball' ? h.each : UNITS[by.unit].strength), worn = by?.side === 'army' && f.gear?.each ? f.gear.each : null, base = bare && (worn ? bare.add(Q.dec(worn)) : bare);
  const rally = base && Q.dec(h.each).gt(base); // from the hit itself: a dispel may have ended it since (M3e)
  let standing: string;
  if (!h.left) standing = `${h.ko === 1 ? '1' : h.ko === 2 ? 'Both' : `All ${h.ko}`} ${h.ko === 1 ? UNITS[t.unit].name : UNITS[t.unit].plural} knocked out`;
  else {
    const top = after.sub(Q.int((h.left - 1) * hp)); // the hurt one in front; the rest are at full health
    const up = `${named(h.left, t.unit)} still up`;
    standing = h.left === 1 ? up : top.eq(Q.int(hp)) ? `${h.left} × ${hp} = ${after.toDecimal(1)}: ${up}` : `${h.left - 1} × ${hp} + ${top.toDecimal(1)} = ${after.toDecimal(1)}: ${up}`;
  }
  return {
    flair, total: h.total, then, dmg: h.dmg, standing,
    factors: by && h.kind === 'fireball' ? [{ n: String(h.count), words: h.count === 1 ? UNITS[by.unit].name : UNITS[by.unit].plural }, { n: h.each, words: 'fire' }] : by ? [{ n: String(h.count), words: h.count === 1 ? UNITS[by.unit].name : UNITS[by.unit].plural }, { n: h.each, words: rally || worn ? `strength each (${UNITS[by.unit].strength}${worn ? ` + ${worn} 🎒` : ''}${rally ? ' + 0.5 🦁' : ''})` : 'strength each' }]
      : h.kind === 'tower' ? [{ n: String(h.count), words: h.count === 1 ? 'shooter tower' : 'shooter towers' }, { n: h.each, words: 'strength each' }] : null,
    single: h.kind === 'ruler' ? (f.ruler?.sum ? `${f.ruler.label}: ${f.ruler.sum}` : f.ruler?.label ?? 'The ruler') : h.kind === 'thorns' ? 'Thorns' : h.kind === 'bolt' ? spell(h.spell ?? 'lightning')!.name : h.kind === 'charm' ? f.gate!.charm!.name : '',
    icon: h.kind === 'thorns' ? '🌿' : h.kind === 'bolt' ? spell(h.spell ?? 'lightning')!.icon : h.kind === 'charm' ? f.gate!.charm!.icon : UNITS[f.ruler?.by ?? 'starsteel'].icon,
    health: dmg.gt(before) ? `${h.dmg} is more than ${h.before}` : `${h.before} − ${h.dmg} = ${after.toDecimal(1)}`,
  };
}

/**
 * A hit as the battle shows it: one short equation for the blow, and one for the health it takes [Sean 12/31, 8:24 PM: "Same as we pared down some of the city
 * math earlier, real math heads can see the combat logs post fight. The math in fight should be clean/simple and be in windows that pop up right where the action
 * is happening on screen"]. "4 × 1.5 = 6.0" as it lands, then "× 1.2" drops in and the answer changes, then "21.0 − 7.2 = 13.8". Where the 1.2 came from and who's
 * still standing are in the battle's record (`hitStory`).
 */
export interface HitWindow {
  flair: HitMath['flair'];
  /** Count and strength, or nothing for a single strike, which has its picture instead. */
  start: string[]; icon: string; total: string;
  /** What changes it: how many times, why (a picture), and what it comes to then. */
  steps: { icon: string; by: string; kind: 'good' | 'bad' | 'half'; to: string }[];
  health: string; out: string;
}
export function hitWindow(f: Fight, h: Hit): HitWindow {
  const m = hitMath(f, h), more = Q.dec(h.dmg).gt(Q.dec(h.before));
  return {
    flair: m.flair, icon: m.icon, total: m.total, start: m.factors ? m.factors.map((x) => x.n) : [],
    steps: m.then.map((x) => ({ icon: x.words.split(' ')[0], by: x.math.split(' × ')[1], kind: x.kind, to: x.to })),
    health: more ? `${h.dmg} > ${h.before}` : m.health,
    out: !h.ko ? '' : h.left ? `${h.ko} out` : h.ko === 1 ? 'Out!' : h.ko === 2 ? 'Both out!' : `All ${h.ko} out!`,
  };
}
/** The whole equations a window ends on, for the tests: "4 × 1.5 × 1.2 = 7.2", "21.0 − 7.2 = 13.8". */
export const windowSums = (w: HitWindow): string[] => [...(w.start.length || w.steps.length ? [`${[...(w.start.length ? w.start : [w.total]), ...w.steps.map((x) => x.by)].join(' × ')} = ${w.steps.at(-1)?.to ?? w.total}`] : []), w.health];

/** A hit with all its math in words, for reading aloud and for the battle's record. */
export function hitStory(f: Fight, h: Hit): string {
  const m = hitMath(f, h), t = UNITS[fighter(f, h.on).unit];
  const main = hitWords(f, h).replace(/ (?:\d+ [^.]*knocked out[^.]*|No [^.]* knocked out)\.$/, '');
  return `${main} ❤️ The ${t.plural}’ health: ${m.health}. ${m.standing}.`;
}

/** The battle so far, in order: every spell and every hit. `text` has all the math; `short` is the line once something newer has come. */
export function battleStory(f: Fight): { round: number; text: string; short: string; brief: string }[] { // brief: what shows under the field while they fight
  const out: { round: number; text: string; short: string; brief: string }[] = [], casts = (k: number) => f.casts.filter((c) => c.at === k).forEach((c) => out.push({ round: c.round, text: castWords(f, c), short: castWords(f, c), brief: castWords(f, c).replace(/ Casting left: .*$/, '') }));
  f.log.forEach((h, k) => { casts(k); out.push({ round: h.round, text: hitStory(f, h), short: hitWords(f, h), brief: hitWords(f, h, true) }); });
  casts(f.log.length);
  return out;
}
