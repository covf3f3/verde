/**
 * Verde · the screens of magic across the realms (M3f, across.ts): a neighbor's new spell, breaking one, and what the
 * lock does when it opens. Screens only.
 *
 * Breaking a spell is the Lore Tree's reveal run backward: the letters of its name turn back into runes and drift away.
 */
import { spellIcon } from './icons';
import { h } from './dom';
import { mapThings, rivalPortrait } from './art';
import { screen, speaker } from './ui';
import { saidShort, whyLine } from './why';
import { lessMotion } from './mapview';
import { unpictured } from './speech';
import { expectReader } from './voices';
import { chime, hornToot } from './sound';
import { spellSound } from './sfx';
import { Q } from '../math/rational';
import { SCHOOL_COLOR, spell, type SpellId } from './spells';
import { RIVALS, citizensOf, rival, type RivalId } from './rivals';
import { rivalProblem } from './embassy';
import { WORKING, endHex, hexCosts, hexDoes, hexProblem, hexTowns, hexesKnown, type TheirTown } from './across';
import { WALLS } from './halls';
import { theirPeople, theirWall } from './war';
import { townRank } from './realm';
import { townThing } from './scenes';
import { costLine } from './lore';
import { BREAKER, RECAST, breakProblem, breakSpell, breakWarning, castingNow, hexWords, info, seenCast, skyWords, theirSpells, whereIs, type Target } from './across';
import { playCut, runeText } from './lore';
import type { NeighborCtx } from './neighborview';
import type { Realm } from './realm';

/** How a spell of theirs over the student ends, in one line. */
const WAYS_OUT = 'Spellbreaker can end it, and so can peace.';

/** A neighbor has just cast something on the student: the whole world's sky, or one town. */
export function castScreen(ctx: NeighborCtx): void {
  const r = ctx.realm(), v = castingNow(r)!, id = v.id, d = RIVALS[id], c = d.ways.casts[v.showing!], done = () => { ctx.commit(seenCast(ctx.realm(), id)); ctx.show(); };
  const voice = d.role === 'king' ? 'King' : 'Queen';
  expectReader(voice);
  if (v.showing === 'sky') {
    const p = rivalPortrait(d.portrait, 100, d.name), does = skyWords(r, ctx.ruler(), id);
    playCut({
      scene: d.ways.does.sky, kicker: `🌍 ${d.name} cast a spell over the whole world`, name: `${c.icon} ${c.name}`, text: c.text, who: p.el,
      more: [whyLine('p', does, 'cutmath'), h('p', { class: 'cutsay' }, `${d.name}: “${c.says}” `, h('button', { class: 'speak', type: 'button', 'aria-label': `Hear ${d.name}`, on: { click: () => p.speak(c.says, {}, voice) } }, '🔊'))],
      words: `${d.name} cast ${c.name} over the whole world. ${c.text} ${unpictured(saidShort(does))} ${WAYS_OUT}`,
    }, done);
    return;
  }
  const i = r.towns.findIndex((t) => t.hex?.by === id), t = r.towns[i];
  if (!t) { done(); return; } // broken, or gone with a peace, before it could be shown
  const p = rivalPortrait(d.portrait, 400, d.name), head = `${c.icon} ${c.name} on ${t.name}`, facts = [c.text, `🔨 ${hexWords(r, t)}`, `🗝️ ${WAYS_OUT}`];
  const go = h('button', { class: 'go big', type: 'button', on: { click: done } }, 'Continue ▶');
  hornToot();
  screen('nbmeet', h('div', { class: 'nbmeetrow' }, p.el,
    h('div', { class: 'nbmeetside' }, h('h2', { class: 'ribbon' }, h('span', null, head), speaker(() => `${d.name} cast ${c.name} on ${t.name}. ${unpictured(saidShort(facts.join(' ')))}`, 'Read this aloud')),
      h('div', { class: 'bubble nbsay' }, h('span', null, c.says), h('button', { class: 'speak', type: 'button', 'aria-label': `Hear ${d.name}`, on: { click: () => p.speak(c.says, {}, voice) } }, '🔊')),
      ...facts.map((x) => whyLine('p', x, 'nbwhere')), go)));
  setTimeout(() => go.focus(), 0);
}

/* ---------------------------------------------------------------- the ways in */

/** One spell of theirs and its button. The button is there even when it can't be pressed, with the reason beside it. */
export function lockButton(ctx: NeighborCtx, t: Target, cls = 'quiet'): HTMLElement {
  const no = breakProblem(ctx.realm(), t), c = info(t), s = spell(BREAKER)!;
  return h('button', { class: `${cls} lockbtn`, type: 'button', disabled: !!no, title: no ?? '', 'aria-label': `Break ${c.name} ${whereIs(ctx.realm(), t)}, for ${s.mana} mana${no ? `. ${no}` : ''}`, on: { click: () => breakCard(ctx, t) } }, `${s.icon} Break ${c.icon} ${c.name}`);
}
/** In the spellbook, on Spellbreaker's own page: every spell of theirs the student knows about. */
export function lockRow(ctx: NeighborCtx): HTMLElement {
  const r = ctx.realm(), all = theirSpells(r), can = all.filter((t) => !breakProblem(r, t));
  if (!all.length) return h('div', { class: 'scdo' }, h('small', null, 'No rival has a spell for you to break.'));
  if (!can.length) return h('div', { class: 'scdo' }, h('small', { class: 'booknote' }, breakProblem(r, all[0])!));
  return h('div', { class: 'scdo locks' }, ...can.slice(0, 2).map((t) => lockButton(ctx, t, 'go')));
}

/* ---------------------------------------------------------------- the math */

/** Cornelius brings the lock. The card says what a miss does before the student starts: this is the one gate (across.ts). */
export function breakCard(ctx: NeighborCtx, t: Target, back: () => void = ctx.show): void {
  const r = ctx.realm(), c = info(t), s = spell(BREAKER)!, d = RIVALS[t.id], n = theirSpells(r).findIndex((x) => JSON.stringify(x) === JSON.stringify(t)), q = rivalProblem(r, t.id, 'spell', ctx.packs(), Math.max(0, n)), warn = breakWarning(r, t);
  let lines: string[] = [], broke = false;
  screen('play cardscreen', ctx.hud(), ctx.card({
    advisor: 'cornelius', heading: `${s.icon} Day ${r.day} · Breaking ${c.name}`, payIcon: s.icon,
    line: 'Every spell has a lock, and every lock is a problem. Solve it with me, and this one opens!',
    story: `${c.icon} ${c.name} is ${whereIs(r, t)}. Solve this, and it ends for ${s.mana} mana. If not, it stays, your mana stays too, and you can try again tomorrow.${warn ? ` ${warn}` : ''}`,
    problem: q.problem, words: q.words, twin: q.twin, example: ctx.example(q.skill, q.problem), reward: Q.int(0),
    rewardLine: () => (broke ? 'Click! The lock is open.' : lines.join(' ')),
    later: back, laterLabel: '◀ Leave the spell for now',
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = ctx.record(q.skill, did, mis);
      broke = outcome !== 'missed';
      const o = breakSpell(x.realm, ctx.ruler(), t, broke);
      lines = o.lines;
      ctx.commit(o.realm);
      if (broke) spellSound('unravel');
      return ctx.grew(x);
    },
    next: () => (broke ? brokenScreen(ctx, t.id, c, lines, back) : back()),
  }));
}

/** The lock opens: the spell's own words turn back into runes and drift away. A tap finishes it; less motion shows the end at once. */
function brokenScreen(ctx: NeighborCtx, id: RivalId, c: { name: string; icon: string; text: string }, lines: string[], back: () => void): void {
  const still = lessMotion(), total = 2700, words = unpictured(saidShort(lines.join(' ')));
  const card = h('div', { class: `rvcard breaking ${still ? 'go now' : ''}`, style: `--school:${SCHOOL_COLOR.moonpetal}`, role: 'img', 'aria-label': `${c.name} is broken` },
    h('div', { class: 'rvicon' }, c.icon), runeText(c.name, `${c.name}broke`, 'b', { at: 200, span: 700 }), runeText(c.text, c.name, 'p', { at: 700, span: 1300 }));
  const facts = h('div', { class: 'brokefacts' }, ...lines.map((x) => whyLine('p', x)), h('p', { class: 'small' }, `${RIVALS[id].name} can’t cast it again for ${RECAST} days.`));
  const buttons = h('div', { class: 'rvbtns' }, speaker(() => `${words} ${RIVALS[id].name} can’t cast it again for ${RECAST} days.`, 'Read what happened aloud'), h('button', { class: 'go big', type: 'button', on: { click: back } }, 'Continue ▶'));
  const box = h('div', { class: 'revealbox broke' }, h('h2', { class: 'ribbon' }, '🗝️ The spell is broken!'), card, facts, buttons);
  const shown = () => { if (buttons.classList.contains('shown')) return; box.classList.add('done'); buttons.classList.add('shown'); chime(true); };
  box.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) { card.classList.add('go', 'now'); shown(); } });
  screen('play reveal', ctx.hud(), box);
  if (still) { shown(); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('go')));
  setTimeout(() => { if (card.isConnected) shown(); }, total);
}

/* ---------------------------------------------------------------- the student's hexes (M3g) */

let ending = false; // "End this hex" was pressed, and waits for a yes

/**
 * Choosing a rival's town for a hex: their towns down the left, and on the right what it would do there and what it
 * costs, worked out, with what it does between the two rulers said before anything starts.
 */
export function hexScreen(ctx: NeighborCtx, id0: SpellId, pick?: TheirTown): void {
  const r = ctx.realm(), all = hexTowns(r), known = hexesKnown(r), id = known.includes(id0) ? id0 : known[0], s = spell(id)!, twin = spell(s.twin!)!;
  const at = pick && all.some((t) => t.id === pick.id && t.k === pick.k) ? pick : all.find((t) => !hexProblem(r, id, t)) ?? all[0];
  const v = rival(r, at.id), d = RIVALS[at.id], t = v.towns[at.k], on = !!t.hexes?.includes(id), no = hexProblem(r, id, at), cost = hexCosts(r, at.id), again = (what: SpellId, to: TheirTown) => { ending = false; hexScreen(ctx, what, to); };
  const wallOf = (x: TheirTown) => { const y = rival(r, x.id).towns[x.k], n = theirWall(r, x.id, y), W = WALLS[theirPeople(x.id, y)]; return n > 1 ? `${W.icon} ${W.grand}` : n ? `${W.icon} ${W.name}` : 'no wall'; };
  const row = (x: TheirTown) => {
    const y = rival(r, x.id).towns[x.k], n = citizensOf(y, r.day), pic = mapThings()[townThing(mapThings(), theirPeople(x.id, y), townRank(n)) ?? ''], here = x.id === at.id && x.k === at.k;
    return h('button', { class: `hextown ${here ? 'on' : ''}`, type: 'button', 'aria-pressed': String(here), 'aria-label': `${y.name}, ${RIVALS[x.id].name}’s. ${n} citizens, ${unpictured(wallOf(x))}.${y.hexes?.length ? ` Your hexes: ${y.hexes.map((q) => spell(q)!.name).join(', ')}.` : ''}`, on: { click: () => again(id, x) } },
      pic ? h('img', { src: pic.src, alt: '', draggable: 'false' }) : h('span', { class: 'htico' }, '🏘️'),
      h('span', { class: 'htw' }, h('b', null, y.name), h('small', null, `${RIVALS[x.id].icon} 👥 ${n} · ${wallOf(x)}`), y.hexes?.length ? h('small', { class: 'on' }, `🙃 ${y.hexes.map((q) => spell(q)!.icon).join(' ')}`) : null));
  };
  const does = hexDoes(r, id, at), left = (r.magic?.mana ?? 0) - s.mana, mana = no ? '' : `🔮 ${r.magic!.mana} − ${s.mana} = ${left} mana left.`;
  const words = `${s.name}, for a rival’s town. It’s ${twin.name} turned inside out. ${s.text} ${t.name}: ${on ? `it’s there now. ${WORKING[id]}` : `${unpictured(saidShort(does))} ${unpictured(cost.text)} ${no ?? unpictured(saidShort(mana))}`}`;
  const cast = h('button', { class: `${cost.breaks ? 'quiet' : 'go'} big hexcast`, type: 'button', disabled: !!no, on: { click: () => ctx.castOn(id, at) } }, cost.breaks ? `${s.icon} Break the ${cost.breaks} and cast` : `${s.icon} Cast on ${t.name}`);
  const buttons = on ? (ending ? [h('span', { class: 'endask' }, h('small', null, 'End it? Its mana won’t come back.')), h('button', { class: 'quiet', type: 'button', on: { click: () => { ending = false; ctx.commit(endHex(ctx.realm(), id, at)); hexScreen(ctx, id, at); } } }, 'Yes, end it'), h('button', { class: 'quiet', type: 'button', on: { click: () => again(id, at) } }, 'Keep it')]
    : [h('button', { class: 'quiet', type: 'button', on: { click: () => { ending = true; hexScreen(ctx, id, at); } } }, `End it in ${t.name}`)])
    : [cast, cost.breaks ? h('button', { class: 'go big', type: 'button', on: { click: ctx.book } }, '🕊️ Keep the peace') : null];
  screen('play hexscreen', ctx.hud(),
    h('div', { class: 'hexrow' },
      h('div', { class: 'hextowns', role: 'group', 'aria-label': 'Rivals’ towns' }, h('b', null, '🎯 Which town?'), h('div', { class: 'hexlist' }, ...all.map(row))),
      h('div', { class: 'hexside' },
        known.length > 1 ? h('div', { class: 'hextabs', role: 'group', 'aria-label': 'Your hexes' }, ...known.map((q) => h('button', { class: `quiet ${q === id ? 'on' : ''}`, type: 'button', 'aria-pressed': String(q === id), on: { click: () => again(q, at) } }, `${spell(q)!.icon} ${spell(q)!.name}`))) : null,
        h('section', { class: 'spellcard hexcard', style: `--school:${SCHOOL_COLOR[s.school]}` },
          h('div', { class: 'schead' }, h('span', { class: 'ico' }, spellIcon(s.id, s.icon)), h('b', null, s.name), h('span', { class: 'kind' }, `🙃 ${twin.icon} ${twin.name}, turned inside out`), speaker(() => words, `Read about ${s.name} aloud`)),
          h('div', { class: 'sccost' }, costLine(s)), h('p', { class: 'sctext' }, s.text)),
        h('section', { class: 'nbbox hexdo' }, h('h3', null, `${d.icon} On ${t.name}`),
          whyLine('p', on ? `It’s at work. ${WORKING[id]}` : does), on ? null : whyLine('p', cost.text, cost.breaks ? 'callwarn' : ''), on ? null : no ? whyLine('p', no, 'no') : whyLine('p', mana, 'small')),
        h('div', { class: 'cardbtns' }, ...buttons))),
    ctx.bottom('Hexes last until there’s peace, or until you end them.', h('button', { class: 'quiet', type: 'button', on: { click: () => { ending = false; ctx.back(); } } }, '🗺️ Map'), h('button', { class: 'quiet', type: 'button', on: { click: () => { ending = false; ctx.book(); } } }, '📖 Spellbook')));
}

/** Whoever the hex is for can feel it gathering: what they say, and what it did between the two rulers. */
export function hexFelt(ctx: NeighborCtx, id: RivalId, hex: SpellId, lines: string[]): void {
  const d = RIVALS[id], p = rivalPortrait(d.portrait, 400, d.name), voice = d.role === 'king' ? 'King' : 'Queen', said = /“(.+)”/.exec(lines[0])?.[1] ?? '', facts = lines.slice(1), s = spell(hex)!;
  expectReader(voice);
  const head = `${d.name} felt that!`, more = `⚔️ You’re at war. ${s.icon} ${s.name} takes hold when it’s charged. You can ask for peace any day.`;
  const go = h('button', { class: 'go big', type: 'button', on: { click: ctx.show } }, 'Continue ▶');
  hornToot();
  screen('nbmeet', h('div', { class: 'nbmeetrow' }, p.el,
    h('div', { class: 'nbmeetside' }, h('h2', { class: 'ribbon' }, h('span', null, head), speaker(() => `${head} ${unpictured([...facts, more].join(' '))}`, 'Read this aloud')),
      h('div', { class: 'bubble nbsay' }, h('span', null, said), h('button', { class: 'speak', type: 'button', 'aria-label': `Hear ${d.name}`, on: { click: () => p.speak(said, {}, voice) } }, '🔊')),
      ...[...facts, more].map((x) => whyLine('p', x, 'nbwhere')), go)));
  setTimeout(() => go.focus(), 0);
}

/** What a neighbor's magic is up to, for their own screen: a button for each spell of theirs, and why one can't be pressed. */
export function spellsOfTheirs(ctx: NeighborCtx, id: RivalId): HTMLElement | null {
  const r = ctx.realm(), mine = theirSpells(r).filter((t) => t.id === id);
  if (!mine.length || !rival(r, id).towns.length) return null;
  const no = mine.map((t) => breakProblem(r, t)).find((x) => x);
  return h('div', { class: 'nbspells' }, ...mine.map((t) => lockButton(ctx, t)), no && mine.length < 2 ? whyLine('small', no) : null);
}
/** Their spells in words, for reading the screen aloud. */
export const spellWords = (r: Realm, id: RivalId): string => theirSpells(r).filter((t) => t.id === id).map((t) => `${info(t).name} is ${whereIs(r, t)}.`).join(' ');
