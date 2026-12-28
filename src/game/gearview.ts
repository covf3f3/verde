/**
 * Verde · the ruler's gear on screen (M3o) [Sean 12/25]: what the ruler wears in six places, the bag beside it, and the
 * screen for a new find. Two things that both make the army hit harder ask a question first: which one makes a round of
 * its hits bigger? The student taps a guess, then both are worked out [Sean 12/25: "Guess, then see it worked out"]. It
 * isn't graded, and any answer can be worn. The rules and the numbers are gear.ts's.
 */
import { Q } from '../math/rational';
import { UNITS, stackWords, type Army, type UnitId } from './army';
import { gearPic } from './art';
import type { RulerChoice } from './data';
import { h } from './dom';
import {
  GEAR,
  PLACES, PLACE_NAME, RANKS, battleGear, compareAlone, compareAt, countGuess, forHits, forRealm, gear, kitOf, lookAgain, owned, placesFor, putOn, roundOf, seenFind, shortSteps, startsTomorrow, takeOff, withOn, wornIn,
  type Compare, type GearId, type GearInfo, type Harder, type Place,
} from './gear';
import { fightingArmy } from './magic';
import { isOpen } from './opens';
import { dayMoves, powerDay, sight, type Realm } from './realm';
import { chime } from './sound';
import { num } from './sums';
import { lessMotion } from './mapview';
import { mathLine, screen, speaker, testHook } from './ui';
import { endOf } from './quiet';
import { why, whyEnd } from './why';

export interface GearCtx {
  realm: () => Realm;
  ruler: () => RulerChoice;
  commit: (r: Realm) => void;
  hud: () => HTMLElement;
  bottom: (tip: string, ...buttons: (HTMLElement | null)[]) => HTMLElement;
  /** This screen, or wherever the student came from. */
  open: () => void;
  back: () => void;
}

const KIND: Record<GearInfo['fits'], string> = { hand: 'for a hand', hat: 'a hat', neck: 'a necklace', ring: 'a ring', boots: 'boots' };
/** An artifact's picture: Sean's painting, or its little icon until that's here. */
export function gearIcon(id: GearId, px: number): HTMLElement {
  const p = gearPic(id);
  return p ? h('img', { class: 'gpic', src: p.src, alt: '', draggable: 'false', style: `width:${px}px;height:${px}px` }) : h('span', { class: 'gico', 'aria-hidden': 'true', style: `font-size:${Math.round(px * 0.72)}px;width:${px}px;height:${px}px` }, gear(id).icon);
}
/** The same words, with each artifact's little icon turned into its painting (12/27). The crown keeps its icon: 👑 is the ruler's, too. */
export function withPics<T extends HTMLElement>(el: T, ids: readonly GearId[] = GEAR.map((x) => x.id)): T {
  const paint = GEAR.filter((x) => ids.includes(x.id) && x.icon !== '👑' && gearPic(x.id));
  if (!paint.length) return el;
  const any = new RegExp(`(${paint.map((x) => x.icon).join('|')})`, 'u'), texts: Text[] = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) if (any.test((walk.currentNode as Text).data)) texts.push(walk.currentNode as Text);
  for (const t of texts) t.replaceWith(...t.data.split(any).filter(Boolean).map((s) => { const x = paint.find((g) => g.icon === s); return x ? h('img', { class: 'ginl', src: gearPic(x.id)!.src, alt: '', draggable: 'false' }) : document.createTextNode(s); }));
  return el;
}
/** A line with a chain of sums in it ("…: 8 × 1.7 = 13.6 · 13.6 × 1.1 = 14.96."): each sum keeps together, in its own little box. */
export function steppedLine(tag: 'p' | 'small', text: string, cls = ''): HTMLElement {
  const at = text.indexOf(' · ');
  if (at < 0) return mathLine(tag, text, cls);
  const cut = text.lastIndexOf(': ', at), head = cut < 0 ? '' : text.slice(0, cut + 1), rest = cut < 0 ? text : text.slice(cut + 2);
  return h(tag, { class: `${cls} stepped` }, head ? h('span', null, head) : null, ...rest.replace(/\.$/, '').split(' · ').map(stepBox));
}
/** One sum in its box. The separator after it is only for reading aloud and copying: nobody sees it. */
function stepBox(s: string): HTMLElement { const e = mathLine('span', s, 'gstep'); e.append(h('i', { class: 'gsep' }, ' · ')); return e; }
const drill = (ruler: RulerChoice): number => (ruler.talents.includes('drillmaster') ? 1 : 0);
/** The ruler's own soldiers, awake: who the gear helps. */
const troops = (r: Realm): Army => fightingArmy(r);
const soldiers = (a: Army): [UnitId, number][] => (Object.entries(a) as [UnitId, number][]).filter(([u, n]) => n > 0 && !UNITS[u].item);

/** What a thing does for this realm, worked out with its own numbers. `on`: it's worn now; `free`: it could go somewhere empty. */
export function doesHere(r: Realm, ruler: RulerChoice, id: GearId): string[] {
  const g = gear(id), k = kitOf(r), out: string[] = [], on = PLACES.find((p) => k.on[p] === id), a = troops(r), week = (each: string, what: string) => out.push(`${g.icon} In a week: 7 × ${num(Q.dec(each))} = ${num(Q.dec(each).mul(Q.int(7)))} ${what}.`);
  if (forHits(g) && soldiers(a).length) {
    const free = placesFor(k, id).find((p) => !k.on[p] || !forHits(gear(k.on[p]!))); // nothing there that hits, too, so there's nothing to guess
    if (on) out.push(`⚔️ A round of your army’s hits: ${roundOf(a, k, drill(ruler)).steps.join(' · ')}.`);
    else if (free) out.push(`⚔️ A round of your army’s hits is ${roundOf(a, k, drill(ruler)).total.toDecimal(1)} now. With this: ${roundOf(a, withOn(k, id, free, r.day), drill(ruler)).steps.join(' · ')}.`);
  }
  if (g.defense) { const t = Q.int(1).sub(Q.of(g.defense, 10)).toDecimal(1); out.push(`🛡️ A hit of 10.0 lands as 10.0 × ${t} = ${Q.int(10).mul(Q.dec(t)).toDecimal(1)}.`); }
  if (g.lucky) out.push(`🍀 1/12 + ${g.lucky}/12 = ${1 + g.lucky}/12 of your hits are lucky.`);
  if (g.gold) week(g.gold, 'gold');
  if (g.food) week(g.food, 'food');
  if (g.wood) week(String(g.wood), 'wood');
  if (isOpen(r, 'lore')) {
    const p = powerDay(r, ruler);
    if (g.mana) week(String(g.mana), 'mana');
    if (g.lore) week(String(g.lore), 'Lore');
    if (g.casting) { const has = p.cast + battleGear(on ? { ...k, on: Object.fromEntries(Object.entries(k.on).filter(([, x]) => x !== id)) } : k).casting; out.push(`🔮 Your Casting in a battle: ${has} + ${g.casting} = ${has + g.casting}.`); }
  } else if (g.mana || g.lore || g.casting) out.push('🌳 It will help once your Lore Tree sprouts.');
  if (g.moves) { const m = dayMoves(r, ruler); out.push(`👑 ${m} + ${g.moves} = ${m + g.moves} moves a day.`); }
  if (g.sight) { const s = sight(ruler); out.push(`👁️ ${s} + ${g.sight} = ${s + g.sight} hexes.`); }
  if (on && startsTomorrow(r, on)) out.push('🌅 It starts tomorrow morning.');
  else if (!on && forRealm(g)) out.push('🌅 It starts the morning after you put it on.');
  return out;
}

/* ---------------------------------------------------------------- the gear screen */

/** What's picked on the screen, the place it would go in, and the guess made about it. */
let pick: GearId | null = null, into: Place | null = null, guess: Harder | null = null, versus: GearId | null = null; // versus: something else that's on, to compare with one at a time
/** Open the screen on one thing. */
export function showGear(id: GearId | null, at: Place | null = null): void { pick = id; into = at; guess = null; versus = null; }

/** Where each place sits round the ruler's stand, in the left panel. */
const SPOT: Record<Place, [number, number]> = { hat: [50, 0], neck: [85, 3], right: [14, 36], left: [85, 36], ring: [14, 69], boots: [85, 69] };

export function gearScreen(ctx: GearCtx): void {
  const r = ctx.realm(), ruler = ctx.ruler(), k = kitOf(r), all = owned(r), a = troops(r), again = () => gearScreen(ctx);
  if (!pick || !all.includes(pick)) showGear(k.bag[0] ?? all[0] ?? null);
  const id = pick, g = id && gear(id), on = id ? PLACES.find((p) => k.on[p] === id) ?? null : null;
  const choose = (x: GearId) => { showGear(x); again(); };
  const slot = (p: Place): HTMLElement => {
    const x = k.on[p], [left, top] = SPOT[p];
    return h('button', { class: `gslot ${x ? `rank${gear(x).rank}` : 'empty'} ${x && x === id ? 'on' : ''}`, type: 'button', 'data-p': p, style: `left:${left}%;top:${top}%`, disabled: !x, 'aria-label': x ? `${PLACE_NAME[p]}: ${gear(x).name}. ${gear(x).text}` : `${PLACE_NAME[p]}: empty`, on: { click: () => choose(x!) } },
      x ? gearIcon(x, 50) : h('span', { class: 'gnone', 'aria-hidden': 'true' }, '·'), h('small', null, PLACE_NAME[p]));
  };
  const stand = gearPic('stand');
  const doll = h('div', { class: 'gdoll' },
    stand ? h('img', { class: 'gstand', src: stand.src, alt: '', draggable: 'false' }) : h('div', { class: 'gstand' }, standSvg()),
    ...PLACES.map(slot));
  const round = soldiers(a).length ? roundOf(a, k, drill(ruler)) : null, worn = wornIn(k);
  const total = round ? h('div', { class: 'ghits' }, h('b', null, '⚔️ A round of your army’s hits: ', why(round.total.toDecimal(1), round.steps.join(' · '), 'A round of your army’s hits'))) : h('div', { class: 'ghits' }, h('small', null, '⚔️ With an army, you’ll see how hard it hits here.'));
  const bag = h('div', { class: `gbag ${k.bag.length > 10 ? 'many' : ''}`, role: 'group', 'aria-label': 'The bag' }, h('b', null, `🎒 In the bag: ${k.bag.length}`),
    h('div', { class: 'gbagrow' }, ...(k.bag.length ? k.bag.map((x) => h('button', { class: `gitem rank${gear(x).rank} ${x === id ? 'on' : ''}`, type: 'button', 'data-g': x, 'aria-pressed': String(x === id), 'aria-label': `${gear(x).name}. ${gear(x).text}`, title: gear(x).name, on: { click: () => choose(x) } }, gearIcon(x, 46))) : [h('small', null, 'Everything you’ve found is on.')])));
  const hook = testHook();
  if (hook) hook.gear = { pick: id, into, guess };
  let side: HTMLElement | null = null, wide = false;
  if (!id || !g) side = h('section', { class: 'nbbox gcard' }, h('p', null, 'Artifacts you find on the map go here.'));
  else {
    const places = placesFor(k, id), full = !on && places.every((p) => k.on[p]), c = !on && into ? compareAt(r, a, id, into, drill(ruler)) : null;
    const wear = (p: Place, words = '') => h('button', { class: 'go big gwear', type: 'button', on: { click: () => { ctx.commit(putOn(ctx.realm(), id, p)); chime(); showGear(id); again(); } } }, words || `${g.icon} Wear it`);
    const alone = versus && compareAlone(a, versus, id, drill(ruler)), rival = PLACES.map((p) => k.on[p]).find((x) => x && x !== id && forHits(gear(x)) && (on || placesFor(k, id).some((p) => !k.on[p])));
    if (c && into) {
      const was = gear(k.on[into]!), here = into, other = PLACES.filter((p) => p !== here && k.on[p] && forHits(gear(k.on[p]!))).map((p) => gear(k.on[p]!));
      wide = true;
      side = compareCard(ctx, was, g, c, a, other.length > 1 ? ' The rest of your gear stays on, so it counts both times.' : other.length ? ` Your ${other[0].name} stays on, so it counts both times.` : '',
        [h('button', { class: 'quiet big gkeep', type: 'button', on: { click: () => { showGear(null); ctx.open(); } } }, `${was.icon} Keep the ${was.name}`), wear(here, `${g.icon} ${g.fits === 'hand' ? 'Hold' : 'Wear'} the ${g.name}`)], again);
    } else if (alone) {
      wide = true;
      side = compareCard(ctx, gear(versus!), g, alone, a, ' Here’s each one on its own.', [h('button', { class: 'go big gdone', type: 'button', on: { click: () => { showGear(id); again(); } } }, 'Back to your gear')], again);
    }
    if (!wide) {
      const lines = doesHere(r, ruler, id), does = [g.text, ...lines.map(endOf)].join(' ');
      const btns = on ? [h('button', { class: 'quiet big gtake', type: 'button', on: { click: () => { ctx.commit(takeOff(ctx.realm(), on)); showGear(id); again(); } } }, '🎒 Put it in the bag')]
        : !full ? [wear(places[0], g.fits === 'hand' ? `${g.icon} Hold it` : '')]
        : places.map((p) => { const old = gear(k.on[p]!), both = compareAt(r, a, id, p, drill(ruler)); return h('button', { class: 'quiet big gswap', type: 'button', 'data-p': p, on: { click: () => { if (both) { into = p; guess = null; again(); } else { ctx.commit(putOn(ctx.realm(), id, p)); chime(); showGear(id); again(); } } } }, both ? `🤔 Try it against the ${old.icon} ${old.name}` : `${g.icon} ${g.fits === 'hand' ? 'Hold' : 'Wear'} it, not the ${old.icon} ${old.name}`); });
      const old = !on && full && places.length === 1 ? gear(k.on[places[0]]!) : null;
      side = h('section', { class: `nbbox gcard rank${g.rank}` },
        h('div', { class: 'gbody' }, h('div', { class: 'ghead' }, gearIcon(id, 84), h('div', null, h('h3', null, g.name), h('small', { class: 'grank' }, `${RANKS[g.rank]} · ${KIND[g.fits]}${on ? ` · ${on === 'left' || on === 'right' ? `in the ${PLACE_NAME[on]}` : 'on now'}` : ''}`), h('p', { class: 'gtext' }, g.text)), speaker(() => `${g.name}. ${does}`, `Read about the ${g.name}`)),
        ...(on && forHits(g) ? [] : lines).map((l) => whyEnd('p', l, 'gmath')), // (what's on is in the round on the left)
        old ? h('p', { class: 'gnow' }, `On now: ${old.icon} ${old.name}. ${old.text}`) : null),
        h('div', { class: 'cardbtns' }, ...btns, rival && forHits(g) && soldiers(a).length ? h('button', { class: 'quiet big gversus', type: 'button', on: { click: () => { versus = rival; guess = null; again(); } } }, `🤔 Does it beat the ${gear(rival).icon} ${gear(rival).name}?`) : null));
    }
  }
  screen('play gearscreen', ctx.hud(),
    withPics(wide ? h('div', { class: 'gearrow wide' }, side) : h('div', { class: 'gearrow' }, h('div', { class: 'gleft' }, doll, total), h('div', { class: 'gright' }, side, bag))),
    ctx.bottom(wide ? (guess ? 'You can change your gear any time.' : 'Tap the one you think. It isn’t graded, and both get worked out.') : worn.length ? 'What helps in battle works at once. What helps your realm starts the next morning.' : 'Tap something in the bag, then wear it.', h('button', { class: 'quiet', type: 'button', on: { click: () => { if (wide && (into || versus)) { showGear(id); again(); } else ctx.back(); } } }, '◀ Back')));
}

/** Two things that both make the army hit harder: the guess, then both worked out side by side. */
function compareCard(ctx: GearCtx, was: GearInfo, g: GearInfo, c: Compare, a: Army, also: string, then: HTMLElement[], again: () => void): HTMLElement {
  const r = ctx.realm(), said = guess;
  const all = soldiers(a), who = all.length > 2 ? all.map(([u, n]) => `${UNITS[u].icon} ${n} × ${UNITS[u].strength}`).join(' · ') : all.map(([u, n]) => `${UNITS[u].icon} ${stackWords({ unit: u, count: n })}, strength ${UNITS[u].strength}${n > 1 ? ' each' : ''}`).join(' · ');
  const many = Math.max(c.now.steps.length, c.new.steps.length) > 4; // a small army's steps show; a big one's wait behind the two totals (M3q)
  const say = (x: Harder) => { guess = x; ctx.commit(countGuess(ctx.realm(), x === c.answer, a)); chime(); again(); };
  const box = (x: GearInfo, which: 'now' | 'new') => {
    const w = c[which], best = c.answer === which;
    const inside = [gearIcon(x.id, said ? 46 : 64), h('b', null, x.name), h('small', null, x.text)];
    if (!said) return h('button', { class: `gside rank${x.rank}`, type: 'button', 'data-w': which, on: { click: () => say(which) } }, ...inside, h('span', { class: 'gmask', 'aria-hidden': 'true' }, '?'));
    return h('div', { class: `gside done rank${x.rank} ${best ? 'best' : ''}`, 'data-w': which }, h('div', { class: 'gsh' }, inside[0], h('div', null, inside[1], inside[2])), h('span', { class: 'gtotal' }, many ? why(w.total.toDecimal(1), w.steps.join(' · '), `With the ${x.name}`) : w.total.toDecimal(1)), many ? null : h('div', { class: 'gsteps' }, ...w.steps.map(stepBox)));
  };
  const [big, small] = c.answer === 'now' ? [c.now.total, c.new.total] : [c.new.total, c.now.total], best = c.answer === 'now' ? was : g;
  const result = c.answer === 'same' ? `${big.toDecimal(1)} and ${small.toDecimal(1)} are equal. For this army, they help the same.` : `${big.toDecimal(1)} is greater than ${small.toDecimal(1)}, so the ${best.name} hits harder with this army.`;
  const you = !said ? '' : said === c.answer ? 'That was your guess.' : `You guessed ${said === 'same' ? 'they’d be the same' : `the ${(said === 'now' ? was : g).name}`}.`;
  const changed = !said && lookAgain(r, a) ? 'Your army has changed since you last looked. ' : '';
  const ask = 'Which one makes a round of your army’s hits bigger?';
  const words = !said ? `${ask} ${changed}Your army: ${who}.${also} ${was.name}: ${was.text} ${g.name}: ${g.text} Tap your guess.` : `${result} ${you} ${was.name}: ${c.now.steps.join('. ')}. ${g.name}: ${c.new.steps.join('. ')}. A different army could change the answer.`;
  return h('section', { class: 'nbbox gcard gcompare' },
    h('div', { class: 'gask' }, h('h3', null, said ? `⚔️ ${result}` : `🤔 ${ask}`), speaker(() => words, said ? 'Read both, worked out' : 'Read the question')),
    h('div', { class: 'gbody' }, h('p', { class: 'gwho' }, said ? `${you} A different army could change the answer.` : `${changed}Your army: ${who}.${also}`),
    h('div', { class: 'gpair' }, box(was, 'now'), box(g, 'new'))),
    h('div', { class: 'cardbtns' },
      ...(said ? then
        : [h('button', { class: 'quiet big gsame', type: 'button', on: { click: () => say('same') } }, '⚖️ They’d be the same')])));
}

/** A person-shaped bush to hang everything on, until Sean's painting of one is here. */
function standSvg(): Element {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg viewBox="0 0 200 300" width="100%" height="100%" aria-hidden="true"><ellipse cx="100" cy="288" rx="58" ry="9" fill="#0004"/>
    <path d="M70 262h60l-7 26H77z" fill="#a8623a" stroke="#4d2a16" stroke-width="3"/><path d="M66 256h68v9H66z" fill="#c47a4b" stroke="#4d2a16" stroke-width="3"/>
    <path d="M82 258q-6-34 0-62h36q6 28 0 62z" fill="#3f7f3c"/>
    <path d="M100 92q36 0 40 46 3 40-14 62H74q-17-22-14-62 4-46 40-46z" fill="#4f9a48" stroke="#2c5c2b" stroke-width="3"/>
    <path d="M66 112Q34 126 24 166q-3 14 9 16 12 1 14-12 5-22 22-30zM134 112q32 14 42 54 3 14-9 16-12 1-14-12-5-22-22-30z" fill="#478e42" stroke="#2c5c2b" stroke-width="3"/>
    <circle cx="100" cy="60" r="33" fill="#5cab52" stroke="#2c5c2b" stroke-width="3"/>
    <g fill="#8fd07a" opacity=".75"><circle cx="88" cy="48" r="5"/><circle cx="112" cy="40" r="4"/><circle cx="84" cy="122" r="6"/><circle cx="112" cy="140" r="5"/><circle cx="92" cy="168" r="5"/><circle cx="40" cy="156" r="4"/><circle cx="160" cy="150" r="4"/></g>
    <g fill="#ffd57a"><circle cx="120" cy="66" r="3.5"/><circle cx="76" cy="150" r="3.5"/><circle cx="124" cy="176" r="3.5"/></g></svg>`;
  return holder.firstElementChild!;
}

/* ---------------------------------------------------------------- something new */

/** The ruler found something: what it is and what it does, with a button to wear it. Nothing is decided for the student. */
export function foundScreen(ctx: GearCtx, id: GearId): void {
  const r = ctx.realm(), g = gear(id), k = kitOf(r), free = placesFor(k, id).find((p) => !k.on[p]), first = owned(r).length === 1;
  const lines = doesHere(r, ctx.ruler(), id), head = `✨ You found the ${g.name}!`, words = `You found the ${g.name}! ${RANKS[g.rank]}, ${KIND[g.fits]}. ${g.text} ${lines.map(endOf).join(' ')}`;
  const done = (next: Realm, open: boolean) => { ctx.commit(seenFind(next, id)); if (open) ctx.open(); else ctx.back(); };
  const still = lessMotion();
  screen('play gfound', ctx.hud(),
    withPics(h('div', { class: 'revealbox gfoundbox' }, h('h2', { class: 'ribbon' }, head),
      h('div', { class: `gfind rank${g.rank} ${still ? 'now' : ''}` }, h('div', { class: 'gglow', 'aria-hidden': 'true' }), gearIcon(id, 150)),
      h('small', { class: 'grank' }, `${RANKS[g.rank]} · ${KIND[g.fits]}`), h('p', { class: 'gtext' }, g.text),
      ...lines.map((l) => whyEnd('p', l, 'gmath')),
      h('div', { class: 'cardbtns' }, speaker(() => words, 'Read about it aloud'),
        h('button', { class: 'quiet big gbagit', type: 'button', on: { click: () => done(ctx.realm(), false) } }, '🎒 Put it in the bag'),
        free ? h('button', { class: 'go big gwear', type: 'button', on: { click: () => { const x = putOn(ctx.realm(), id, free); showGear(id); done(x, first || forHits(g)); } } }, `${g.icon} ${g.fits === 'hand' ? 'Hold it' : 'Wear it'}`)
          : h('button', { class: 'go big gtry', type: 'button', on: { click: () => { const at = placesFor(k, id); showGear(id, at.length === 1 && compareAt(r, troops(r), id, at[0]) ? at[0] : null); done(ctx.realm(), true); } } }, '🤔 Compare it')))));
  chime();
}

