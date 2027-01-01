/**
 * Verde · the Lore Tree and the spellbook (M1p) [Sean 12/18, 9:32 PM]: "choose one of a few options
 * of new spells to research, and then it would have a cool animation when the spell finished
 * researching as it revealed itself in your spellbook, transforming from incomprehensible runes into
 * plain text explaining what the spell does." And global enchantments "should have some cool
 * cutscene animation when you cast them."
 *
 * - The Lore Tree: the power split (a bar cut into equal pieces; tap a piece to change what it makes) with a battery for each share
 *   (M5: the same share as a fraction and as a decimal, and what it makes a day), and the spell growing as a bud.
 * - The spellbook: the spells learned, by kind, with Cast, charging and End.
 * - The reveal: runes drawn as strokes (Andika has no runic letters, and a Chromebook may not
 *   either), each the width of the letter under it, so nothing moves as they turn into words.
 * - Cutscenes for global enchantments: coded SVG on clock time, with the choir; Skip at any time.
 *
 * Screens only: the rules are in magic.ts and realm.ts. city.ts opens these and runs the math cards.
 */
import { h, svg } from './dom';
import { screen, speaker, testHook, trendTag } from './ui';
import { why, whyLine, whyMarked } from './why';
import { rich } from './fracs';
import { chime } from './sound';
import { say, unpictured } from './speech';
import { playMusic } from './music';
import { lessMotion } from './mapview';
import { bookArt, keepPages, liftCorner, ribbonPic, turnThePage, warmBook } from './bookview';
import { SCHOOL_COLOR, SPELLS, spell, type School, type Spell, type SpellId, type SpellKind } from './spells';
import { working } from './gear';
import { PIECE_WORD, SHARE_ICON, asDecimal, battleCasting, SHARE_NAME, castProblem, chargeDays, chooseResearch, endSpell, tierWait, magicOf, movePiece, pour, researchOffers, setPieces, setSplit, treeAge, type Share } from './magic';
import { hallLevel } from './halls';
import { CIRCLES, LORE_STEP, circles, circlesUsed, loreFor, manaDay, palaces, powerDay, realmTroops, towerCharge, upkeepOf, upkeepSum, type Realm } from './realm';
import { addUp, nightsFor, sumText } from './sums';
import { Q } from '../math/rational';
import { PIECES, POWER_PER_TOWN } from './spells';
import { spellIcon } from './icons';
import type { RulerChoice } from './data';
import { UNITS } from './army';
import { changeAt, cutEach, keepOrder } from './order';
import { popBook, sceneHere, sceneReady, shutBook, warmScene, type SceneId } from './popup';
import { HOLD, PUSH } from './popscenes';
import { lorePic, pagePic, powerPic, spellPic } from './art';
import { rivalTownAt } from './rivals';
import { hexTowns } from './across';

export interface LoreCtx {
  realm: () => Realm;
  ruler: RulerChoice;
  commit: (r: Realm) => void;
  hud: () => HTMLElement;
  bottom: (tip: string, ...buttons: (HTMLElement | null)[]) => HTMLElement;
  notes: () => HTMLElement | null;
  town: () => number;
  setTown: (i: number) => void;
  /** Back to the realm (the map or the town). */
  back: () => void;
  /** Open the tree or the book. */
  open: (tab: 'tree' | 'book') => void;
  /** Cornelius's channeling card for a spell (city.ts runs the math card). */
  cast: (id: SpellId, town: number) => void;
  /** The spells a rival has up that Spellbreaker could end, each with its button (M3f, acrossview.ts). */
  locks: () => HTMLElement;
  /** Choosing a rival's town for a hex (M3g, acrossview.ts). */
  hex: (id: SpellId) => void;
  /** Cornelius's favor (M3a): more charge for the spell that's gathering, when the student has the Insight for it. */
  favor: () => HTMLElement | null;
  /** The day's guess at how far along the charging spell is (M4c), or null when there isn't one. */
  along: () => (() => void) | null;
}

export const KIND_LABEL: Record<SpellKind, string> = { road: '🏡 Travel spell', town: '🏘️ Town enchantment', combat: '⚔️ Combat spell', summon: '🐾 Summon', global: '🌍 Global enchantment', across: '🗝️ Across the realms', hex: '🙃 Hex' };
const KIND_WORDS: Record<SpellKind, string> = { road: 'Travel spell', town: 'Town enchantment', combat: 'Combat spell', summon: 'Summon', global: 'Global enchantment', across: 'A spell across the realms', hex: 'A hex for a rival’s town' };
const SHARES: Share[] = ['mana', 'lore', 'cast'];
const NEXT: Record<Share, Share> = { mana: 'lore', lore: 'cast', cast: 'mana' };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Night by night until it's done, at `per` a night: "2 + 2 + 1 = 5". Empty for one night. */
const nightByNight = (left: number, per: number): string => { const e = addUp(Q.int(0), nightsFor(Q.int(left), Q.int(per)) ?? []); return e.includes('=') ? e : ''; };

/** What a spell costs, in one line. */
export function costLine(s: Spell): string {
  const bits = [`🔮 ${s.mana} mana`];
  if (s.charge) bits.push(`✨ ${s.charge} to charge`);
  if (s.upkeep) bits.push(`then ${s.upkeep} a day`);
  return bits.join(' · ');
}
const costWords = (s: Spell) => `It costs ${s.mana} mana${s.charge ? ` and ${s.charge} Casting to charge` : ''}${s.upkeep ? `, then ${s.upkeep} mana a day while it lasts` : ''}.`;

/* ---------------------------------------------------------------- the top bar's button */

/** The mana a day in words: "4 more a day: the split makes 4 and spells use nothing." */
export function manaWords(r: Realm, ruler: RulerChoice): string {
  const d = manaDay(r, ruler), net = d.makes - d.uses;
  const ring = working(r).filter((g) => g.mana).map((g) => `the ${g.name}`);
  const how = `the power split ${ring.length ? `and ${ring.join(' and ')} make` : 'makes'} ${d.makes} a day${d.uses ? ` and spells use ${d.uses}` : ''}`;
  return net > 0 ? `Mana goes up ${net} a day: ${how}.` : net < 0 ? `Mana goes down ${-net} a day: ${how}.` : `Mana stays even: ${how}.`;
}

/**
 * 🔮 in the top bar [Sean 12/19]: the mana and its change a day, like the other goods (the split's
 * mana less what spells use). It opens the Lore Tree, where research and casting show. ✨ when a
 * spell is waiting to be revealed or the Tree has nothing to grow; 💤 when the magic is asleep.
 */
export function magicButton(r: Realm, ruler: RulerChoice, open: () => void): HTMLElement | null {
  if (!r.towns.length) return null;
  const m = magicOf(r), news = m.fresh.length > 0 || (!m.research && researchOffers(r).length > 0);
  const d = manaDay(r, ruler), net = d.makes - d.uses;
  const label = `Lore Tree: ${m.mana} mana. ${manaWords(r, ruler)}${m.fresh.length ? ' A new spell is waiting.' : !m.research && researchOffers(r).length ? ' Choose a spell to grow.' : ''}${m.asleep ? ' Your magic is asleep.' : ''}`;
  return h('button', { class: `quiet hudbtn magicbtn ${news ? 'news' : ''} ${m.asleep ? 'asleep' : ''}`, type: 'button', title: label, 'aria-label': label, on: { click: open } },
    h('span', { class: 'mtop' }, m.asleep ? '💤 ' : '🔮 ', h('b', { class: 'mananum' }, m.mana.toLocaleString('en-US'))),
    trendTag('mana', net > 0 ? 'up' : net < 0 ? 'down' : 'even', String(Math.abs(net)), manaWords(r, ruler)),
    news ? h('span', { class: 'sparkbadge', 'aria-hidden': 'true' }, '✨') : null);
}

/* ---------------------------------------------------------------- runes */

/** Runes, drawn as strokes in a 10 × 16 box (Andika has no runic letters). */
const RUNE_PATHS = [
  'M3 1V15M3 4L8 1M3 8L8 5', 'M2 15V2L8 5V15', 'M3 1V15M3 5L7 8L3 11', 'M3 15V1L7 4L3 7L8 15', 'M7 2L3 8L7 14', 'M2 2L8 14M8 2L2 14',
  'M3 15V1L7 4L3 7', 'M2 1V15M8 1V15M2 6L8 10', 'M5 1V15M2 6L8 10', 'M5 1V15M3 4H7', 'M5 1V15M2 1L5 4M8 15L5 12', 'M5 15V1M5 7L2 2M5 7L8 2',
  'M7 1L3 6L7 10L3 15', 'M5 15V1M5 1L2 5M5 1L8 5', 'M3 1V15M3 1L7 4L3 8L7 12L3 15', 'M5 1L8 5L5 9L2 5ZM5 9L2 15M5 9L8 15', 'M2 15V1M8 15V1M2 1L8 7M8 1L2 7', 'M2 2V14M8 2V14M2 2L8 14M8 2L2 14',
];
export const RUNE_COUNT = RUNE_PATHS.length;

/** The CSS that draws each rune (written into style.css by hand would be unreadable; it's made here once). */
let runeStyle = false;
function ensureRuneStyle(): void {
  if (runeStyle || typeof document === 'undefined') return;
  runeStyle = true;
  const url = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 16'><path d='${d}' fill='none' stroke='#ffd57a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/></svg>`)}")`;
  const css = RUNE_PATHS.map((d, k) => `.rn.r${k}::before{background-image:${url(d)}}`).join('\n');
  document.head.append(h('style', null, css));
}

/** A small, fixed shuffle so the same spell always shows the same runes. */
function hash(s: string, k: number): number {
  let x = (k + 1) * 2654435761;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return (x >>> 0);
}

/**
 * Text written in runes: each letter is there (so the width never changes) but hidden, with a rune
 * drawn over it. `order` numbers the letters for the reveal; `at` and `span` set when each turns.
 */
export function runeText(text: string, salt: string, tag: 'span' | 'p' | 'b' = 'span', reveal?: { at: number; span: number }): HTMLElement {
  ensureRuneStyle();
  const letters = [...text];
  const lit = letters.map((c, i) => (/\S/.test(c) ? i : -1)).filter((i) => i >= 0);
  const turn = new Map<number, number>(); // letter index → order of turning
  lit.map((i) => ({ i, k: hash(salt, i) })).sort((a, b) => a.k - b.k).forEach((x, n) => turn.set(x.i, n));
  const words: (HTMLElement | string)[] = [];
  let word: HTMLElement[] = [];
  const flush = () => { if (word.length) words.push(h('span', { class: 'rw' }, ...word)); word = []; };
  letters.forEach((c, i) => {
    if (/\s/.test(c)) { flush(); words.push(' '); return; }
    const delay = reveal ? Math.round(reveal.at + (turn.get(i)! / Math.max(1, lit.length - 1)) * reveal.span) : 0;
    word.push(h('span', { class: `rn r${hash(salt + c, i) % RUNE_COUNT}`, style: `--d:${delay}ms` }, c));
  });
  flush();
  return h(tag, { class: 'runes', 'aria-hidden': 'true' }, ...words);
}

/* ---------------------------------------------------------------- the Lore Tree */

let cutNote = ''; // why the bar can't be cut that way
let bookTab: SpellKind = 'town', bookPage = 0, bookAt: SpellId | null = null, bookOne: SpellId | null = null; // the spellbook's open tab, how far down its list is, a spell to turn to, and the one spell the book is open on (M5)
let bookNote: { id: SpellId; text: string } | null = null; // why a spell can't be cast now, shown on its card
let ending: { id: SpellId; town: number } | null = null; // an End waiting for Yes

/** What the tree looks like at each age, for its label. */
const AGE_WORD = { 1: 'a sapling', 2: 'a young tree', 3: 'a tall tree in flower', 4: 'a great old tree, all alight' } as const;

/**
 * Sean's painting of the tree at its age (M3j), whole and with nothing over it but the bud, which grows on the twig at its
 * top. `p`: how far the spell has grown, 0 to 1. The bud gets bigger with the Lore, and begins to open past the halfway mark.
 */
function treePic(r: Realm): HTMLElement {
  const m = magicOf(r), now = m.research ? spell(m.research)! : null, p = now ? Math.min(1, m.lore / loreFor(m, now)) : 0;
  const age = treeAge(m.known.length), tree = lorePic(`tree-${age}`), open = p >= 0.5, bud = now ? lorePic(open ? 'bud-open' : 'bud') : null;
  const [x, y] = tree?.tip ?? [0.5, 0.3];
  return h('div', { class: 'treepic', 'data-age': String(age), role: 'img', 'aria-label': `The Lore Tree: ${AGE_WORD[age]}.${now ? ` A bud ${open ? 'is starting to open' : 'is growing'} at the top.` : ''}` },
    tree ? h('img', { class: 'tptree', src: tree.src, alt: '', draggable: 'false' }) : null,
    bud ? h('span', { class: 'tpbud', style: `--school:${SCHOOL_COLOR[now!.school]};left:${x * 100}%;top:${y * 100}%;height:${(8 + 9 * p).toFixed(1)}%` }, h('i'), h('img', { src: bud.src, alt: '', draggable: 'false' })) : null);
}

/** The pieces as they lie on the bar, while the student is on this screen: a tap changes that piece and moves no other [Sean 12/28]. Leaving sorts them. */
let laid: Share[] | null = null;
export const sortPower = (): void => { laid = null; };
const sorted = (split: Record<Share, number>): Share[] => SHARES.flatMap((s) => Array<Share>(split[s]).fill(s));

const shareIcon = (s: Share): Node => spellIcon(s === 'cast' ? 'casting' : s, SHARE_ICON[s]);
/** The power bar: one button per piece. It opens sorted: Mana, then Lore, then Casting. Tap a piece to change what it makes. */
function powerBar(ctx: LoreCtx): HTMLElement {
  const r = ctx.realm(), { split } = magicOf(r);
  const pieces = laid = keepOrder(laid && laid.length !== split.n && split.n % laid.length === 0 ? cutEach(laid, split.n / laid.length) : laid, sorted(split));
  return h('div', { class: `powerbar n${split.n}`, role: 'group', 'aria-label': `The Power bar, cut into ${PIECE_WORD[split.n]}` },
    ...pieces.map((s, k) => h('button', {
      class: `piece ${s}`, type: 'button',
      'aria-label': `Piece ${k + 1} of ${split.n}: ${SHARE_NAME[s]}. Tap to make it ${SHARE_NAME[NEXT[s]]}.`,
      title: `${SHARE_NAME[s]}: tap to make it ${SHARE_NAME[NEXT[s]]}`,
      on: { click: () => { cutNote = ''; laid = changeAt(pieces, k, NEXT[s]); ctx.commit(movePiece(ctx.realm(), s, NEXT[s])); ctx.open('tree'); } },
    }, split.n <= 10 ? h('span', { 'aria-hidden': 'true' }, shareIcon(s)) : null)));
}

/** Where the light in a jar's picture stands when it's empty and when it's full, as shares of its height from the top. */
const JAR = { top: 0.375, foot: 0.905 };

/**
 * One share's battery (M5) [Sean 12/30, 10:28 PM]: a jar that fills to its share of the Power, the share as a fraction of the bar and as a decimal, and what
 * that makes a day. Drag its light up and down, tap a height, press ＋ and －, or use the arrow keys. `see` shows another split without saving it, so every
 * number on the panel moves with the finger; letting go saves it.
 */
function battery(ctx: LoreCtx, s: Share, see: (split: Split) => void, save: (split: Split, key?: boolean) => void): { el: HTMLElement; show: (split: Split) => void } {
  const r = ctx.realm(), p = powerDay(r, ctx.ruler), m = magicOf(r), n = m.split.n, now = () => magicOf(ctx.realm()).split;
  const full = powerPic(`full-${s}`), empty = powerPic(`jar-${s}`);
  const light = h('div', { class: 'jarlight', ...(full ? { style: `background-image:url("${full}")` } : {}) }), line = h('i', { class: 'jarline' });
  const jar = h('div', { class: `jar ${s} ${full ? 'painted' : ''}`, tabindex: '0', role: 'slider', 'data-share': s, 'aria-label': `${SHARE_NAME[s]}’s battery`, 'aria-valuemin': '0', 'aria-valuemax': '1', 'aria-orientation': 'vertical' },
    empty ? h('img', { src: empty, alt: '', draggable: 'false' }) : null, light, line);
  const both = h('span', { class: 'jfrac' }), makes = h('span', { class: 'jmakes' }), more = h('span', { class: 'jmore' });
  const nudge = (d: number) => save(pour(now(), s, now()[s] + d), true);
  const down = h('button', { class: 'quiet jbtn', type: 'button', 'aria-label': `Less ${SHARE_NAME[s]}`, on: { click: () => nudge(-1) } }, '−'), up = h('button', { class: 'quiet jbtn', type: 'button', 'aria-label': `More ${SHARE_NAME[s]}`, on: { click: () => nudge(1) } }, '+');
  let from: Split | null = null, to: Split | null = null;
  const at = (e: PointerEvent): number => { const b = jar.getBoundingClientRect(), f = 1 - ((e.clientY - b.top) / b.height - JAR.top) / (JAR.foot - JAR.top); return Math.round(Math.max(0, Math.min(1, f)) * n); };
  const move = (e: PointerEvent) => { if (!from) return; const next = pour(from, s, at(e)); if (!to || next[s] !== to[s]) { to = next; see(next); } };
  jar.addEventListener('pointerdown', (e) => { from = now(); to = null; try { jar.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in a test */ } move(e); e.preventDefault(); jar.focus({ preventScroll: true }); });
  jar.addEventListener('pointermove', move);
  const done = () => { const t = to; from = null; to = null; if (t) save(t); };
  jar.addEventListener('pointerup', done); jar.addEventListener('pointercancel', done);
  jar.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key], k = e.key === 'Home' ? 0 : e.key === 'End' ? n : d === undefined ? null : now()[s] + d;
    if (k === null) return;
    e.preventDefault(); save(pour(now(), s, k), true);
  });
  const show = (split: Split) => {
    const k = split[s], f = k / n, y = JAR.foot - f * (JAR.foot - JAR.top), each = (p.power * k) / n, dec = asDecimal(k, n);
    light.style.clipPath = k === n ? 'none' : k ? `inset(${(y * 100).toFixed(2)}% 0 0 0)` : 'inset(100% 0 0 0)';
    line.style.top = `${(y * 100).toFixed(2)}%`; line.hidden = !k || k === n;
    jar.setAttribute('aria-valuenow', dec); jar.setAttribute('aria-valuetext', `${dec}, ${each} a day`);
    both.replaceChildren(...rich(k === 0 || k === n ? `${k}/${n} = ` : `${k}/${n} = `), h('b', null, dec));
    makes.replaceChildren(why(String(each), `${dec} of the day’s Power: ${dec} × ${p.power} = ${each}`, `${SHARE_NAME[s]} a day`), ' a day');
    down.toggleAttribute('disabled', k === 0); up.toggleAttribute('disabled', k === n);
    more.replaceChildren(...extra(ctx, s, split));
  };
  return { el: h('li', { class: `battery ${s}` }, h('div', { class: 'jarcol' }, jar), h('div', { class: 'jarwords' }, h('b', { class: 'jname' }, shareIcon(s), ` ${SHARE_NAME[s]}`), both, makes, more, h('span', { class: 'jbtns' }, down, up))), show };
}
type Split = ReturnType<typeof magicOf>['split'];

/** What else belongs with a share: a Sage's Lore, what the ruler wears, the Lore share while nothing grows, and what Casting is for. */
function extra(ctx: LoreCtx, s: Share, split: Split): (Node | string)[] {
  const r = setSplit(ctx.realm(), split), m = magicOf(r), p = powerDay(r, ctx.ruler), each = (p.power * split[s]) / split.n;
  if (s === 'cast') {
    const wand = battleCasting(r, ctx.ruler) - p.cast, tower = p.charge - p.cast;
    if (m.charging && tower > 0) return [whyMarked('small', `«${p.charge}» a night, with towers`, `${p.cast} Casting + ${tower} from the Wizard’s ${r.towns.filter((t) => t.built.includes('tower')).length > 1 ? 'Towers' : 'Tower'} = ${p.charge} a night`, 'jm-charge')];
    return wand ? [whyMarked('small', `«${each + wand}» in a battle`, `${each} + ${wand} from your gear = ${each + wand} mana of spells in a battle`, 'jm-battle')] : [];
  }
  if (s === 'lore' && p.rest) return [h('small', null, 'Nothing is growing: it makes mana')];
  if (s === 'mana' && p.rest) return [whyMarked('small', `«${p.mana}» with Lore’s`, `${p.mana - p.rest} + ${p.rest} from the Lore share = ${p.mana} a day`, 'jm-rest')];
  const worn = working(r).filter((g) => g[s]), adds = [...(s === 'lore' && p.sage ? [['a Sage', p.sage] as [string, number]] : []), ...worn.map((g): [string, number] => [`the ${g.name}`, g[s]!])];
  if (!adds.length) return [];
  const total = p[s];
  return [whyMarked('small', `«${total}» with ${adds.length === 1 && s === 'lore' && p.sage ? 'a Sage' : 'your gear'}`, `${each} + ${adds.map(([w, x]) => `${x} from ${w}`).join(' + ')} = ${total} a day`, 'more')];
}

function shareWords(r: Realm, ruler: RulerChoice): string {
  const m = magicOf(r), p = powerDay(r, ruler), n = m.split.n;
  const one = (s: Share) => { const k = m.split[s]; return `${SHARE_NAME[s]} has ${k} of ${n} pieces. Its battery is at ${asDecimal(k, n)}: ${(p.power * k) / n} a day.`; };
  return `Power: ${p.power} a day, ${POWER_WORDS(r)}. The bar is cut into ${PIECE_WORD[n]}. ${SHARES.map(one).join(' ')} Slide a battery up or down, and the other two change with it.`;
}
const POWER_WORDS = (r: Realm) => {
  const n = r.towns.length, each = POWER_PER_TOWN, all = each * (n + palaces(r));
  if (palaces(r)) return n === 1 ? `${each} from your town + ${each} from the palace = ${all}` : `${n} towns × ${each} + ${each} from the palace = ${all}`;
  return n === 1 ? `${each} from your town` : `${n} towns × ${each} = ${all}`;
};
/** What a night puts into the charging spell when there's a Wizard's Tower (M2w): "6 Casting + 6 from the Wizard’s Tower = 12 a night." */
function towerLine(r: Realm, ruler: RulerChoice): string {
  const p = powerDay(r, ruler), more = towerCharge(r), n = r.towns.filter((t) => t.built.includes('tower')).length;
  return more && p.cast ? `${p.cast} Casting + ${more} from the Wizard’s Tower${n > 1 ? 's' : ''} = ${p.charge} a night.` : '';
}

function powerPanel(ctx: LoreCtx): HTMLElement {
  const r = ctx.realm(), ruler = ctx.ruler, p = powerDay(r, ruler), m = magicOf(r), trough = powerPic('trough');
  let bar = powerBar(ctx);
  const see = (split: Split) => { // the finger is still on a battery: every number moves with it, and nothing is saved yet
    for (const b of cells) b.show(split);
    const pieces = sorted(split);
    bar.querySelectorAll('.piece').forEach((el, k) => { el.className = `piece ${pieces[k]}`; const icon = el.querySelector('span'); if (icon) icon.replaceChildren(shareIcon(pieces[k])); });
  };
  const save = (split: Split, key = false) => {
    const on = key ? (document.activeElement as HTMLElement | null) : null, share = on?.closest<HTMLElement>('.battery')?.className.split(' ')[1], what = on?.classList.contains('jar') ? '.jar' : on?.textContent === '+' ? '.jbtn:last-child' : '.jbtn';
    cutNote = ''; laid = null;
    ctx.commit(setSplit(ctx.realm(), split)); ctx.open('tree');
    if (share) document.querySelector<HTMLElement>(`.battery.${share} ${what}`)?.focus(); // the keyboard stays where it was
  };
  const cells = SHARES.map((s) => battery(ctx, s, see, save));
  for (const b of cells) b.show(m.split);
  return h('div', { class: 'powerpanel' },
    h('div', { class: 'phead' }, h('b', null, '⚡ Power: ', POWER_WORDS(r).includes('=') ? why(String(p.power), POWER_WORDS(r), 'Where Power comes from') : String(p.power), ' a day'),
      h('div', { class: 'cuts' }, h('span', null, 'Cut into:'),
        ...PIECES.map((n) => h('button', { class: `quiet cutbtn ${m.split.n === n ? 'on' : ''}`, type: 'button', 'aria-pressed': String(m.split.n === n), 'aria-label': PIECE_WORD[n], title: PIECE_WORD[n], 'data-n': String(n),
          on: { click: () => {
            const x = setPieces(ctx.realm(), n);
            if ('problem' in x) cutNote = `✂️ ${x.problem}`;
            else { cutNote = ''; ctx.commit(x.realm); }
            ctx.open('tree');
          } } }, ...rich(`1/${n}`))),
        laid && laid.some((s, k) => s !== sorted(m.split)[k]) ? h('button', { class: 'quiet cutbtn sortbtn', type: 'button', on: { click: () => { sortPower(); ctx.open('tree'); } } }, '⇆ Sort') : null),
      speaker(() => shareWords(ctx.realm(), ruler), 'Read the power split aloud')),
    h('div', { class: `trough ${trough ? 'painted' : ''}`, ...(trough ? { style: `background-image:url("${trough}");${SHARES.map((s) => `--b-${s}:url("${powerPic(`block-${s}`)}")`).join(';')}` } : {}) }, bar),
    cutNote ? h('p', { class: 'cutnote', role: 'status' }, cutNote, h('button', { class: 'quiet', type: 'button', 'aria-label': 'Close', on: { click: () => { cutNote = ''; ctx.open('tree'); } } }, '✕')) : null,
    h('ul', { class: 'batteries' }, ...cells.map((c) => c.el)));
}

/** "3 more nights at today’s Lore", with the nights added up a tap away (M3q). */
function nightsLine(full: string, lead = ''): HTMLElement {
  const m = /^(\d+ more nights)([^:]*): .*=/.exec(full);
  return m ? whyMarked('small', `${lead}«${m[1]}»${m[2]}.`, full) : whyLine('small', `${lead}${full}`);
}
const nightsSaid = (full: string): string => nightsLine(full).textContent ?? '';

function growingDays(r: Realm, ruler: RulerChoice, s: Spell): string {
  const per = powerDay(r, ruler).lore, left = loreFor(magicOf(r), s) - magicOf(r).lore;
  if (left <= 0) return 'It blooms tonight.';
  if (per <= 0) return 'Fill Lore’s battery a little, or the bud won’t grow.';
  const d = Math.ceil(left / per);
  return d === 1 ? 'It blooms tonight.' : `${d} more nights at today’s Lore: ${nightByNight(left, per)}.`;
}

let choosing = false; // "Choose another" opened the offers again
function researchPanel(ctx: LoreCtx): HTMLElement {
  const r = ctx.realm(), m = magicOf(r), offers = researchOffers(r), now = m.research ? spell(m.research)! : null, need = (s: Spell) => loreFor(m, s);
  if (now && !choosing) {
    const shown = Math.min(m.lore, need(now)), pct = Math.round((shown / need(now)) * 100);
    const words = `The Lore Tree is growing ${now.name}, a ${KIND_WORDS[now.kind].toLowerCase()}. ${shown} of ${need(now)} Lore. ${nightsSaid(growingDays(r, ctx.ruler, now))} Its runes can’t be read until it blooms.`;
    return h('div', { class: 'researchpanel' },
      h('div', { class: 'rhead' }, h('b', null, '🌱 The Tree is growing'),
        offers.length > 1 ? h('button', { class: 'quiet', type: 'button', on: { click: () => { choosing = true; ctx.open('tree'); } } }, '🔁 Grow a different spell') : null,
        speaker(() => words, 'Read about the spell growing')),
      h('div', { class: 'growing', style: `--school:${SCHOOL_COLOR[now.school]}` },
        h('span', { class: 'ico' }, spellIcon(now.id, now.icon)),
        h('div', { class: 'gw' }, h('b', null, now.name, nightsLine(growingDays(r, ctx.ruler, now), `${KIND_LABEL[now.kind]} · `)),
          h('div', { class: 'lorebar', role: 'img', 'aria-label': `${shown} of ${need(now)} Lore` }, h('i', { style: `width:${pct}%` }), h('span', null, `🌳 ${shown} of ${need(now)} Lore`)))),
      h('div', { class: 'runeline', role: 'img', 'aria-label': 'Runes not yet read' }, runeText(now.text, now.id)));
  }
  const wait = tierWait(r);
  if (!offers.length && wait) return h('div', { class: 'researchpanel' }, h('div', { class: 'rhead' }, h('b', null, '🌳 Every small spell is in your spellbook!'), speaker(() => `Every small spell is in your spellbook! Bigger ones wait for ${wait}.`)), h('p', null, `Bigger spells wait for ${wait}.`), h('p', null, 'The Tree rests until then, and its Lore makes mana.'));
  if (!offers.length) return h('div', { class: 'researchpanel' }, h('div', { class: 'rhead' }, h('b', null, '🌳 Every spell is in your spellbook!'), speaker(() => 'Every spell is in your spellbook! More are coming.')), h('p', null, 'More spells are coming. The Tree rests until then, and its Lore makes mana.'));
  const lose = now && m.lore ? `🌱 A different spell starts at 0, and ${now.name} loses its ${m.lore} Lore.` : '';
  const words = `Choose a spell for the Lore Tree to grow. ${offers.map((s) => `${s.name}, a ${KIND_WORDS[s.kind].toLowerCase()}, needs ${need(s)} Lore.`).join(' ')} Its runes turn into words when it blooms. ${unpictured(lose)}${wait ? ` Bigger spells wait for ${wait}.` : ''}`;
  return h('div', { class: 'researchpanel' },
    h('div', { class: 'rhead' }, h('b', null, '🌳 Choose a spell to grow'), speaker(() => words, 'Read the choices aloud'),
      choosing ? h('button', { class: 'quiet', type: 'button', on: { click: () => { choosing = false; ctx.open('tree'); } } }, 'Keep growing ' + (now?.name ?? '')) : null),
    lose || wait || m.known.length ? h('p', { class: 'small savedlore' }, [lose, m.known.length && !lose ? `📖 Each spell you know makes the next one take ${LORE_STEP} more Lore.` : '', wait ? `🔒 Bigger spells wait for ${wait}.` : ''].filter(Boolean).join(' ')) : null,
    h('div', { class: 'offers' }, ...offers.map((s) => h('button', {
      class: `offer ${m.research === s.id ? 'on' : ''}`, type: 'button', style: `--school:${SCHOOL_COLOR[s.school]}`,
      'aria-label': `Grow ${s.name}, a ${KIND_WORDS[s.kind].toLowerCase()}. It needs ${need(s)} Lore.`,
      on: { click: () => { choosing = false; ctx.commit(chooseResearch(ctx.realm(), s.id)); ctx.open('tree'); } },
    }, h('b', null, h('span', { class: 'ico' }, spellIcon(s.id, s.icon)), s.name), h('small', null, KIND_LABEL[s.kind], h('span', { class: 'lorecost' }, ` · 🌳 ${need(s)}`)),
      h('span', { class: 'runeline' }, runeText(s.text.split('. ')[0], s.id))))));
}

function treeTip(r: Realm, ruler: RulerChoice): string {
  const m = magicOf(r), p = powerDay(r, ruler);
  if (m.asleep) return `💤 Your magic is asleep: spells need ${upkeepOf(r)} mana a day, and the stores ran dry. Fill Mana’s battery more, or end a spell in the spellbook.`;
  if (!m.research && researchOffers(r).length) return p.rest ? '🌳 Cornelius: “Choose a spell for the Tree to grow. Until then, its Lore makes mana.”' : '🌳 Cornelius: “Choose a spell for the Tree to grow.”';
  if (m.research && p.lore === 0) return '🌳 Cornelius: “Lore’s battery is empty, so the bud can’t grow. Fill it a little.”';
  return '🌳 Cornelius: “Slide a battery up or down, and the others change with it.”';
}

/**
 * Under the tree: the mana and its change a day, and what's charging [Sean 12/19: the 🔮 in the top
 * bar opens the Lore Tree "to see research and casting status"]. It sits below the painting, never on it (M3j).
 */
function treeStatus(ctx: LoreCtx): HTMLElement {
  const r = ctx.realm(), m = magicOf(r), d = manaDay(r, ctx.ruler), net = d.makes - d.uses, c = m.charging;
  const s = c ? spell(c.spell)! : null, guess = c ? ctx.along() : null;
  const days = c ? chargeDays(r, ctx.ruler, c.need - c.done) : null;
  const where = s?.kind === 'town' ? ` for ${r.towns[c!.town]?.name ?? 'a town'}` : c?.on ? ` for ${rivalTownAt(r, c.on)?.name ?? 'a rival’s town'}` : '';
  const when = !c ? '' : days === null ? 'Fill Casting’s battery a little.' : days <= 1 ? 'It takes hold tonight.' : `${days} more nights: ${nightByNight(c.need - c.done, powerDay(r, ctx.ruler).charge)}.`;
  const tower = towerLine(r, ctx.ruler), change = String(Math.abs(net)), way = net > 0 ? 'up' : net < 0 ? 'down' : 'even';
  const words = `${m.mana} mana. ${manaWords(r, ctx.ruler)}${m.asleep ? ' Your magic is asleep.' : ''} ${c && s ? `Charging ${s.name}${where}: ${c.done} of ${c.need}. ${nightsSaid(when)}` : 'Nothing is charging. Cast a spell from the spellbook.'}`;
  return h('div', { class: 'treestatus' },
    h('div', { class: 'tsrow' }, h('b', null, `${m.asleep ? '💤' : '🔮'} ${m.mana.toLocaleString('en-US')} mana`),
      d.uses && net ? h('small', { class: `trend ${way}` }, way === 'up' ? '▲ ' : '▼ ', why(change, net > 0 ? `${d.makes} made − ${d.uses} used = ${net} more a day` : `${d.uses} used − ${d.makes} made = ${-net} less a day`, 'Mana a day'), h('span', { class: 'pd' }, ' a day')) : trendTag('', way, change, manaWords(r, ctx.ruler)), speaker(() => words, 'Read the mana and casting aloud')),
    c && s ? h('div', { class: 'tscast' },
      h('small', null, `✨ Charging ${s.icon} ${s.name}`),
      guess ? h('button', { class: 'lorebar charge guessbar', type: 'button', 'aria-label': `${c.done} of ${c.need} charged. How far along is it? Guess on a number line.`, on: { click: guess } }, h('span', null, `📍 ${c.done} of ${c.need}: how far along?`))
        : h('div', { class: 'lorebar charge', role: 'img', 'aria-label': `${c.done} of ${c.need} charged` }, h('i', { style: `width:${Math.round((c.done / c.need) * 100)}%` }), h('span', null, `${c.done} of ${c.need}`)),
      nightsLine(when, where ? `${where.trim().replace(/^f/, 'F')}. ` : ''), tower ? whyMarked('small', `🔮 «${powerDay(r, ctx.ruler).charge} a night», with the tower.`, tower, 'tower') : null, ctx.favor())
      : h('small', { class: 'tsidle' }, '✨ Nothing is charging. See the 📖 Spellbook.'));
}

export function treeScreen(ctx: LoreCtx): void {
  const r = ctx.realm(), m = magicOf(r);
  const box = h('div', { class: 'lorebox' },
    h('div', { class: 'treecol' }, treePic(r), treeStatus(ctx)),
    h('div', { class: 'lorecol' }, powerPanel(ctx), researchPanel(ctx)));
  screen('play lore', ctx.hud(), box,
    ctx.bottom(treeTip(r, ctx.ruler),
      h('button', { class: 'quiet lorebook', type: 'button', on: { click: () => { choosing = false; ctx.open('book'); } } }, `📖 Spellbook${m.known.length ? ` (${m.known.length})` : ''}`)),
    ctx.notes());
}

/* ---------------------------------------------------------------- the spellbook */

function chargingStrip(ctx: LoreCtx): HTMLElement | null {
  const r = ctx.realm(), m = magicOf(r), c = m.charging;
  if (!c) return null;
  const s = spell(c.spell)!, left = c.need - c.done, days = chargeDays(r, ctx.ruler, left), pct = Math.round((c.done / c.need) * 100);
  const where = s.kind === 'town' ? ` for ${r.towns[c.town]?.name ?? 'a town'}` : c.on ? ` for ${rivalTownAt(r, c.on)?.name ?? 'a rival’s town'}` : '';
  return h('div', { class: 'chargestrip' },
    h('b', null, `Charging ${s.icon} ${s.name}${where}`),
    h('div', { class: 'lorebar charge', role: 'img', 'aria-label': `${c.done} of ${c.need} charged` }, h('i', { style: `width:${pct}%` }), h('span', null, `${c.done} of ${c.need}`)),
    nightsLine(days === null ? 'Fill Casting’s battery a little.' : days === 1 ? 'Ready tomorrow morning.' : `${days} more nights: ${nightByNight(left, powerDay(r, ctx.ruler).charge)}.${towerLine(r, ctx.ruler) ? ` ${towerLine(r, ctx.ruler)}` : ''}`));
}

function cardButtons(ctx: LoreCtx, s: Spell): HTMLElement {
  const r = ctx.realm(), m = magicOf(r), ti = Math.min(ctx.town(), Math.max(0, r.towns.length - 1)), town = r.towns[ti];
  const charging = m.charging?.spell === s.id;
  const confirm = (label: string, t: number) => (ending?.id === s.id && ending.town === t
    ? h('span', { class: 'endask' }, h('small', null, 'End it? Its mana won’t come back.'),
      h('button', { class: 'quiet endyes', type: 'button', on: { click: () => { ending = null; ctx.commit(endSpell(ctx.realm(), s.id, t)); ctx.open('book'); } } }, 'Yes, end it'),
      h('button', { class: 'quiet', type: 'button', on: { click: () => { ending = null; ctx.open('book'); } } }, 'Keep it'))
    : h('button', { class: 'quiet', type: 'button', on: { click: () => { ending = { id: s.id, town: t }; ctx.open('book'); } } }, label));
  const castBtn = (label: string) => h('button', { class: 'go castbtn', type: 'button', on: { click: () => {
    const problem = castProblem(ctx.realm(), s.id, ti);
    if (problem) { bookNote = { id: s.id, text: `🔮 ${problem}` }; ctx.open('book'); return; }
    bookNote = null;
    ctx.cast(s.id, ti);
  } } }, label);
  if (s.kind === 'combat') return h('div', { class: 'scdo' }, h('small', null, `⚔️ Cast it in a battle. It needs ${s.mana} Casting, and yours is ${battleCasting(r, ctx.ruler)}.`));
  if (bookNote?.id === s.id) return h('div', { class: 'scdo' }, h('small', { class: 'booknote', role: 'status' }, bookNote.text));
  if (s.kind === 'road') return h('div', { class: 'scdo' }, castBtn('🏡 Go home now'));
  if (s.id === 'spellbreaker') return ctx.locks();
  if (charging) return h('div', { class: 'scdo' }, h('small', { class: 'on' }, '✨ Charging now'));
  if (s.kind === 'town') {
    const on = r.towns.map((t, i) => ({ t, i })).filter((x) => x.t.enchants?.includes(s.id));
    const here = on.some((x) => x.i === ti);
    return h('div', { class: 'scdo' },
      on.length ? h('small', { class: 'on' }, `🌿 On ${on.map((x) => x.t.name).join(', ')}`) : null,
      here ? confirm(`End it in ${town.name}`, ti) : castBtn(`✨ Cast on ${town?.name ?? 'a town'}`));
  }
  if (s.kind === 'global') {
    return h('div', { class: 'scdo' }, m.globals.includes(s.id) ? h('button', { class: 'quiet againbtn', type: 'button', title: `Open ${s.name}’s pop-up book again`, on: { click: () => cutsceneScreen(s.id, () => ctx.open('book')) } }, '📖 See it again') : null,
      m.globals.includes(s.id) ? confirm('End it', 0) : castBtn('✨ Cast'));
  }
  if (s.kind === 'across') return h('div', { class: 'scdo' }, castBtn('✨ Send it'));
  if (s.kind === 'hex') {
    const on = (r.rivals ?? []).flatMap((v) => v.towns.filter((t) => t.hexes?.includes(s.id)).map((t) => t.name)), any = hexTowns(r).length;
    return h('div', { class: 'scdo' }, on.length ? h('small', { class: 'on' }, `🙃 On ${on.join(', ')}`) : null,
      any ? h('button', { class: 'go hexbtn', type: 'button', on: { click: () => { bookNote = null; ctx.hex(s.id); } } }, on.length ? '🎯 See their towns' : '🎯 Choose a town') : h('small', null, 'No rival’s town is on your map yet.'));
  }
  const n = s.unit ? realmTroops(r)[s.unit] ?? 0 : 0; // in the army or a garrison
  return h('div', { class: 'scdo' }, n ? h('small', { class: 'on' }, `${s.icon} ${n} summoned`) : null,
    n ? confirm('Send them home', 0) : null, castBtn(n ? '✨ Summon more' : '✨ Summon'));
}

function spellCard(ctx: LoreCtx, s: Spell, open?: () => void): HTMLElement {
  const words = `${s.name}. ${KIND_WORDS[s.kind]}. ${s.text} ${costWords(s)}`, flower = lorePic(s.school), own = spellPic(s.id); // its own painting, or the flower it bloomed into
  const pic = own || flower ? h('img', { class: `scflower ${own ? 'own' : ''}`, src: own ?? flower!.src, alt: '', draggable: 'false' }) : null;
  return h('div', { class: 'spellcard', style: `--school:${SCHOOL_COLOR[s.school]}`, 'data-spell': s.id },
    pic && open ? h('button', { class: 'scpic', type: 'button', title: `See ${s.name}’s picture`, 'aria-label': `Turn to ${s.name}’s own page`, on: { click: open } }, pic) : pic,
    h('div', { class: 'schead' }, own ? null : h('span', { class: 'ico' }, spellIcon(s.id, s.icon)), h('b', null, s.name), h('span', { class: 'kind' }, KIND_LABEL[s.kind]), speaker(() => words, `Read ${s.name} aloud`)),
    h('div', { class: 'sccost' }, costLine(s)),
    h('p', { class: `sctext ${s.text.length > 105 ? 'long' : ''}` }, s.text),
    cardButtons(ctx, s));
}

function bookTip(r: Realm, kind: SpellKind, ti: number): string {
  const m = magicOf(r), t = r.towns[ti];
  if (m.asleep) return `💤 Your magic is asleep: spells need ${upkeepOf(r)} mana a day, and the stores ran dry. Fill Mana’s battery more, or end a spell.`;
  if (!m.known.length) return '📖 Cornelius: “The spellbook fills as the Lore Tree blooms. Choose a spell for it to grow.”';
  if (kind === 'summon' && m.known.length) return `⭕ Summoning circles in use: ${circlesUsed(r)} of ${circles(r)}. A Town Hall brings ${CIRCLES} for every level.`;
  if (kind === 'town' && t && m.known.length) return `🌿 ${t.name} holds ${t.enchants?.length ?? 0} of ${hallLevel(t)} ${hallLevel(t) === 1 ? 'enchantment' : 'enchantments'}: one for every level of its Town Hall.`;
  if (kind === 'road') return '🏡 The vine asks for mana and nothing else: no charging, and no moves.';
  if (m.charging) return '📖 Cornelius: “Casting charges one spell at a time, a little every night, the way a building goes up.”';
  return '📖 Cornelius: “Cast a spell. A right answer starts it a third of the way.”';
}

/** The book's tabs, in order: what a student can cast from here first, then battle spells, then the ones about rivals. */
const TAB: Record<SpellKind, { icon: string; name: string }> = {
  road: { icon: '🏡', name: 'Travel' }, town: { icon: '🏘️', name: 'Town' }, global: { icon: '🌍', name: 'World' }, summon: { icon: '🐾', name: 'Summon' },
  combat: { icon: '⚔️', name: 'Combat' }, across: { icon: '🗝️', name: 'Rivals' }, hex: { icon: '🙃', name: 'Hexes' } };
const BOOK_TABS = (Object.keys(TAB) as SpellKind[]).map((kind) => ({ kind, ...TAB[kind] }));
/** Open the book on this spell: its ribbon, and the page it's written on. */
export function turnTo(id: SpellId): void { bookTab = spell(id)!.kind; bookAt = id; bookPage = 0; bookOne = pagePic(id) ? id : null; }

/** Two spells to a page, so four with the book open. */
const ON_PAGE = 2, OPEN = ON_PAGE * 2;
let turning: 'next' | 'back' | null = null, was: HTMLElement[] = []; // the page is on its way over, and what was written on the two before it (bookview.ts)

/**
 * The spells the student knows, written by hand in an open book (M3v) [Sean 12/28: "Spellbook should look like a spellbook with the spells
 * handwritten in it rather than a default menu"]. Each kind has a ribbon at the top (M3k) [Sean 12/24, 7:08 PM: "top bar tabs for types of
 * spells"], which comes with its first spell; with only one kind there are none. A kind with more than four spells goes on over the page.
 *
 * **Each spell has a page of its own (M5)** [Sean 12/30: "Spells all need their own special art and icons for the spellbook"]: his watercolor on
 * the left, the spell in big writing on the right. A tap on its little picture opens it, and so does "Open the spellbook" after it blooms. The
 * corners go on to the next one, and its ribbon goes back to the list.
 */
export function bookScreen(ctx: LoreCtx): void {
  const r = ctx.realm(), m = magicOf(r), ruler = ctx.ruler;
  const known = SPELLS.filter((s) => m.known.includes(s.id)), tabs = BOOK_TABS.map((t) => ({ ...t, n: known.filter((s) => s.kind === t.kind).length })).filter((t) => t.n);
  if (!tabs.some((t) => t.kind === bookTab)) { bookTab = tabs[0]?.kind ?? 'town'; bookPage = 0; }
  const p = powerDay(r, ruler), up = upkeepOf(r), ti = Math.min(ctx.town(), r.towns.length - 1);
  const turn = (kind: SpellKind) => { turning = BOOK_TABS.findIndex((t) => t.kind === kind) > BOOK_TABS.findIndex((t) => t.kind === bookTab) ? 'next' : 'back'; if (kind === bookTab && !bookOne) turning = null; else was = keepPages(); if (kind === bookTab && bookOne) bookAt = bookOne; else bookAt = null; bookTab = kind; bookPage = 0; bookOne = null; ending = null; ctx.open('book'); (document.querySelector('.booktabs .on') as HTMLElement | null)?.focus(); };
  const all = known.filter((s) => s.kind === bookTab), tab = BOOK_TABS.find((t) => t.kind === bookTab)!, own = all.filter((s) => pagePic(s.id));
  if (bookOne && !own.some((s) => s.id === bookOne)) bookOne = null;
  const one = bookOne ? own.findIndex((s) => s.id === bookOne) : -1, pages = one >= 0 ? own.length : Math.max(1, Math.ceil(all.length / OPEN));
  if (bookAt) bookPage = Math.floor(Math.max(0, all.findIndex((s) => s.id === bookAt)) / OPEN);
  bookAt = null;
  bookPage = Math.min(bookPage, pages - 1);
  if (one >= 0) bookPage = one;
  const shown = one >= 0 ? [own[one]] : all.slice(bookPage * OPEN, (bookPage + 1) * OPEN);
  const openOn = (id: SpellId) => { turning = 'next'; was = keepPages(); bookOne = id; ending = null; ctx.open('book'); (document.querySelector('.backtolist') as HTMLElement | null)?.focus(); };
  const flip = (by: number) => { turning = by > 0 ? 'next' : 'back'; was = keepPages(); bookPage += by; if (one >= 0) bookOne = own[one + by].id; ending = null; ctx.open('book'); (document.querySelector(`.corner.${by > 0 ? 'next' : 'back'}:not(:disabled)`) as HTMLElement | null)?.focus(); };
  const head = h('div', { class: 'bookhead' },
    h('b', null, '📖 Your spellbook'),
    m.charging ? chargingStrip(ctx) : h('span', { class: 'manaline' }, `🔮 ${m.mana} mana · ＋${p.mana} a day${up ? ` · spells use ${up} a day` : ''}`), // the top bar has the mana, so a spell that's charging takes this room
    r.towns.length > 1 ? h('span', { class: 'booktown' },
      h('button', { class: 'quiet', type: 'button', 'aria-label': 'Previous town', on: { click: () => { ending = null; ctx.setTown((ti + r.towns.length - 1) % r.towns.length); ctx.open('book'); } } }, '◀'),
      h('span', null, `🏘️ ${r.towns[ti].name}`),
      h('button', { class: 'quiet', type: 'button', 'aria-label': 'Next town', on: { click: () => { ending = null; ctx.setTown((ti + 1) % r.towns.length); ctx.open('book'); } } }, '▶')) : null,
    speaker(() => `Your spellbook. ${m.mana} mana, and ${p.mana} more a day.${up ? ` Spells use ${up} a day.` : ''} ${known.length ? `${tabs.length > 1 ? `${tab.name} spells` : 'Spells'}: ${all.map((s) => s.name).join(', ')}.${one >= 0 ? ` The book is open on ${own[one].name}.` : pages > 1 ? ` This is page ${bookPage + 1} of ${pages}.` : ''}` : 'No spells yet.'}`, 'Read the spellbook aloud'));
  const kinds = tabs.length > 1 ? h('div', { class: 'booktabs', role: 'tablist', 'aria-label': 'Kinds of spells' },
    ...tabs.map((t) => h('button', { class: `ribbontab ${t.kind} ${t.kind === bookTab ? 'on' : ''}`, type: 'button', role: 'tab', 'aria-selected': t.kind === bookTab ? 'true' : 'false', 'data-kind': t.kind, ...(ribbonPic(t.kind) ? { style: `background-image:url(${ribbonPic(t.kind)})` } : {}), on: { click: () => turn(t.kind) } }, h('span', null, `${t.icon} ${t.name}`), h('small', null, String(t.n))))) : null;
  const corner = (cls: 'back' | 'next', by: number, label: string) => (pages > 1 ? h('button', { class: `corner ${cls}`, type: 'button', 'aria-label': label, title: label, disabled: bookPage + by < 0 || bookPage + by >= pages, on: { click: () => flip(by) } }, by > 0 ? '▶' : '◀') : null);
  const cards = shown.map((s) => spellCard(ctx, s, one < 0 && pagePic(s.id) ? () => openOn(s.id) : undefined)), blank = h('div', { class: 'emptybook' }, h('p', null, 'The pages are blank for now.'), h('p', null, 'Choose a spell on the Lore Tree. When it blooms, it appears here.'));
  const painted = bookArt(), back = corner('back', -1, 'Turn back a page'), on = corner('next', 1, 'Turn the page');
  const sheets = h('div', { class: 'bpages' },
      painted ? h('img', { class: 'bookart', src: painted.images.book, alt: '', draggable: 'false' }) : null,
      ...(one >= 0
        ? [h('div', { class: 'bpage left pictured' }, h('img', { class: 'watercolor', src: pagePic(own[one].id)!, alt: '', draggable: 'false' })), h('div', { class: 'bpage right single' }, ...cards)]
        : [h('div', { class: 'bpage left' }, ...(shown.length ? cards.slice(0, ON_PAGE) : [blank])), h('div', { class: 'bpage right' }, ...cards.slice(ON_PAGE))]),
      back, on, one >= 0 ? h('button', { class: 'pagenum backtolist', type: 'button', on: { click: () => turn(bookTab) } }, all.length > 1 ? `▴ All ${all.length} of these spells` : '▴ Back to the list') : pages > 1 ? h('span', { class: 'pagenum' }, `${tab.name}, page ${bookPage + 1} of ${pages}`) : null,
      turning && !painted ? h('div', { class: 'leafturn', 'aria-hidden': 'true' }) : null);
  const book = h('div', { class: `openbook ${painted ? 'painted' : ''} ${turning ? `turn-${turning}` : ''}`.replace(/ {2,}/g, ' ').trim() }, kinds, sheets), way = turning, before = was;
  turning = null; was = [];
  bookNote = null;
  screen('play lore', ctx.hud(), h('div', { class: 'lorebox book' }, head, book),
    ctx.bottom(bookTip(r, bookTab, ti),
      h('button', { class: 'quiet lorebook', type: 'button', on: { click: () => { ending = null; ctx.open('tree'); } } }, '🌳 Lore Tree')),
    ctx.notes());
  warmBook();
  if (painted && way) turnThePage(sheets, way, before);
  if (painted && back) liftCorner(sheets, back, 'back');
  if (painted && on) liftCorner(sheets, on, 'next');
}


/* ---------------------------------------------------------------- the reveal */

/** The bud, opening into its school's flower (M3j) [Sean's paintings, 12/24]: three pictures on one spot, traded by CSS on clock time. */
const bloomPics = (school: School, flower: { src: string }, page?: string | null): HTMLElement => h('div', { class: 'rvbloom', 'aria-hidden': 'true' },
  ...['bud', 'bud-open'].map((id) => { const b = lorePic(id); return b ? h('img', { class: id, src: b.src, alt: '', draggable: 'false' }) : null; }),
  h('img', { class: 'flower', src: flower.src, alt: '', draggable: 'false', 'data-school': school }),
  page ? h('img', { class: 'rvpage', src: page, alt: '', draggable: 'false' }) : null); // and out of the flower comes the spell's own picture (M5)

/**
 * The spell blooms: the bud opens into its school's flower, then the runes turn into letters, the name first, then the text, letter by letter in
 * a scattered order, on clock time (CSS transitions). Tap to finish. Less motion: the words at once.
 */
export function revealScreen(ctx: LoreCtx, id: SpellId, after: (next: 'tree' | 'book' | 'realm') => void, head?: string): void {
  const s = spell(id)!, still = lessMotion(), bloom = !head && lorePic(s.school), n = magicOf(ctx.realm()).known.indexOf(id);
  const said = head ?? (bloom && n >= 0 && treeAge(n + 1) > treeAge(n) ? '🌳 A bloom, and a taller tree!' : '🌳 The Lore Tree bloomed!');
  const nameAt = bloom ? 900 : 250, nameSpan = 900, textAt = nameAt + 1050, textSpan = 2600, total = textAt + textSpan + 450;
  const words = `${said.replace(/^\S+ /, '')} ${s.name}. ${KIND_WORDS[s.kind]}. ${s.text} ${costWords(s)}`;
  const buttons = h('div', { class: 'rvbtns' },
    speaker(() => words, 'Read the new spell aloud'),
    h('button', { class: 'quiet big', type: 'button', on: { click: () => { turnTo(id); after('book'); } } }, '📖 Open the spellbook'),
    researchOffers(ctx.realm()).length && !magicOf(ctx.realm()).research
      ? h('button', { class: 'go big', type: 'button', on: { click: () => after('tree') } }, '🌳 Choose the next spell')
      : h('button', { class: 'go big', type: 'button', on: { click: () => after('realm') } }, 'Continue ▶'));
  const page = bloom ? pagePic(id) : null;
  const card = h('div', { class: `rvcard ${page ? 'pictured' : ''} ${still ? 'go now' : ''}`, style: `--school:${SCHOOL_COLOR[s.school]}`, role: 'img', 'aria-label': `${s.name}: ${s.text}` },
    bloom ? bloomPics(s.school, bloom, page) : h('div', { class: 'rvicon' }, spellIcon(s.id, s.icon)),
    runeText(s.name, s.id + 'name', 'b', { at: nameAt, span: nameSpan }),
    h('div', { class: 'rvkind' }, ...(bloom ? [spellIcon(s.id, s.icon), ` ${KIND_WORDS[s.kind]}`] : [KIND_LABEL[s.kind]])),
    runeText(s.text, s.id, 'p', { at: textAt, span: textSpan }),
    h('div', { class: 'rvcost' }, costLine(s)));
  const box = h('div', { class: 'revealbox' }, h('h2', { class: 'ribbon' }, said), card, buttons);
  const autoRead = !!ctx.realm().teacher?.autoRead; // the teacher code's "read each problem aloud" reads the new spell too
  const shownNow = () => { buttons.classList.add('shown'); chime(true); if (autoRead) say(words); };
  const finish = () => { card.classList.add('go', 'now'); if (!buttons.classList.contains('shown')) shownNow(); };
  box.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) finish(); });
  screen('play reveal', ctx.hud(), box);
  const hook = testHook();
  if (hook) hook.revealing = id;
  if (still) { shownNow(); return; }
  chime();
  // Two frames, so the runes are drawn before they start to turn.
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('go')));
  setTimeout(() => { if (card.isConnected && !buttons.classList.contains('shown')) shownNow(); }, total);
}

/* ---------------------------------------------------------------- cutscenes */

const SCENE_OF: Partial<Record<SpellId, SceneId>> = { 'endless-summer': 'summer', 'moonlit-roads': 'moon', 'aurora-ward': 'aurora' };
/** A spell over the world that's charging, or that covers it already: its scene's pictures come ahead of the morning it lands, and of a replay from the spellbook (popup.ts). */
export function warmWorldSpell(r: Realm): void { const m = r.magic; for (const s of new Set([m?.charging?.spell, m?.cutscene, ...(m?.globals ?? [])])) if (s) warmScene(SCENE_OF[s]); }

/** A global enchantment's cutscene: the pop-up book (M5) and the choir. Skip at any time; the words come up at the end. */
export function cutsceneScreen(id: SpellId, done: () => void): void {
  const s = spell(id)!;
  playCut({ scene: SCENE_OF[id] ?? 'summer', kicker: '🌍 A spell over the whole world', name: `${s.icon} ${s.name}`, text: s.text, words: `${s.name} covers the world! ${s.text}` }, done);
  const hook = testHook();
  if (hook) hook.cutscene = id;
}
/** The same book for a neighbor's spell over the world (M3f): who cast it stands beside the words. A tap stands the scene up at once. */
interface Cut { scene: SceneId; kicker: string; name: string; text: string; words: string; who?: HTMLElement; more?: HTMLElement[] }
export function playCut(s: Cut, done: () => void): void {
  playMusic('title');
  if (!sceneHere(s.scene)) { // not here yet: the book lies shut until they are, and there's a way past it
    const box = h('div', { class: 'cutscene' }, shutBook(), h('p', { class: 'popsoon', role: 'status' }, 'Opening the book…', speaker(() => 'Opening the book.')), h('button', { class: 'quiet skipbtn', type: 'button', on: { click: done } }, 'Skip ▶'));
    screen('play cutscreen', box); void sceneReady(s.scene).then(() => { if (box.isConnected) openBook(s, done); });
    return;
  }
  openBook(s, done);
}
function openBook(s: Cut, done: () => void): void {
  const book = popBook(s.scene), go = h('button', { class: 'go big', type: 'button', on: { click: done } }, 'Continue ▶');
  const caption = h('div', { class: `cutcap ${s.who ? 'theirs' : ''} ${book.ms ? '' : 'on'}` }, s.who ?? null, h('div', { class: 'cutwords' },
    h('small', null, s.kicker),
    h('h2', null, s.name),
    h('p', null, s.text), ...(s.more ?? [])),
    h('div', { class: 'cutbtns' }, speaker(() => s.words, 'Read the enchantment aloud'), go));
  const skip = h('button', { class: 'quiet skipbtn', type: 'button', on: { click: done } }, 'Skip ▶');
  const settle = () => { if (!caption.isConnected || caption.classList.contains('on')) return; book.big(false); caption.classList.add('on'); skip.hidden = true; go.focus({ preventScroll: true }); };
  const box = h('div', { class: 'cutscene' }, book.el, skip, caption), standing = () => { skip.hidden = true; box.classList.add('stands'); };
  // a tap (or Enter) stands everything up at once; the next one brings the words
  const nudge = () => { if (box.classList.contains('stands') || !book.ms) return settle(); book.big(true); book.hurry(); standing(); setTimeout(settle, HOLD); };
  box.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) nudge(); });
  const key = (e: KeyboardEvent) => { if (!box.isConnected || caption.classList.contains('on')) { window.removeEventListener('keydown', key); return; } if (['Enter', ' ', 'Escape'].includes(e.key) && !(e.target as HTMLElement).closest?.('button')) { e.preventDefault(); nudge(); } };
  window.addEventListener('keydown', key);
  screen('play cutscreen', box);
  if (!book.ms) { skip.hidden = true; return; }
  setTimeout(() => book.big(true), PUSH); setTimeout(() => { if (box.isConnected) standing(); }, book.ms); setTimeout(settle, book.ms + HOLD);
}

/** The summoned units a spell brings, in words ("3 Pixies"). */
export function summonWords(s: Spell): string {
  if (!s.unit) return '';
  const u = UNITS[s.unit], n = s.count ?? 1;
  return plural(n, u.name, u.plural);
}
