/**
 * Verde · the screens of magic across the realms (M3f, across.ts): a neighbor's new spell, breaking one, and what the
 * lock does when it opens. Screens only.
 *
 * Breaking a spell is the Lore Tree's reveal run backward: the letters of its name turn back into runes and drift away.
 */
import { h } from './dom';
import { rivalPortrait } from './art';
import { mathLine, screen, speaker } from './ui';
import { lessMotion } from './mapview';
import { unpictured } from './speech';
import { chime, hornToot } from './sound';
import { spellSound } from './sfx';
import { Q } from '../math/rational';
import { SCHOOL_COLOR, spell } from './spells';
import { RIVALS, rival, type RivalId } from './rivals';
import { rivalProblem } from './embassy';
import { BREAKER, RECAST, breakProblem, breakSpell, breakWarning, castingNow, hexWords, info, seenCast, skyWords, theirSpells, whereIs, type Target } from './across';
import { SKY_SCENE, playCut, runeText } from './lore';
import type { NeighborCtx } from './neighborview';
import type { Realm } from './realm';

/** How a spell of theirs over the student ends, in one line. */
const WAYS_OUT = 'Spellbreaker can end it, and so can peace.';

/** A neighbor has just cast something on the student: the whole world's sky, or one town. */
export function castScreen(ctx: NeighborCtx): void {
  const r = ctx.realm(), v = castingNow(r)!, id = v.id, d = RIVALS[id], c = d.ways.casts[v.showing!], done = () => { ctx.commit(seenCast(ctx.realm(), id)); ctx.show(); };
  const voice = d.role === 'king' ? 'King' : 'Queen';
  if (v.showing === 'sky') {
    const p = rivalPortrait(d.portrait, 120, d.name), does = skyWords(r, ctx.ruler(), id);
    playCut({
      draw: SKY_SCENE[d.ways.does.sky], kicker: `🌍 ${d.name} cast a spell over the whole world`, name: `${c.icon} ${c.name}`, text: c.text, who: p.el,
      more: [mathLine('p', does, 'cutmath'), h('p', { class: 'cutsay' }, `${d.name}: “${c.says}” `, h('button', { class: 'speak', type: 'button', 'aria-label': `Hear ${d.name}`, on: { click: () => p.speak(c.says, {}, voice) } }, '🔊'))],
      words: `${d.name} cast ${c.name} over the whole world. ${c.text} ${unpictured(does)} ${WAYS_OUT}`,
    }, done);
    return;
  }
  const i = r.towns.findIndex((t) => t.hex?.by === id), t = r.towns[i];
  if (!t) { done(); return; } // broken, or gone with a peace, before it could be shown
  const p = rivalPortrait(d.portrait, 400, d.name), head = `${c.icon} ${c.name} on ${t.name}`, facts = [c.text, `🔨 ${hexWords(r, t)}`, `🗝️ ${WAYS_OUT}`];
  const go = h('button', { class: 'go big', type: 'button', on: { click: done } }, 'Continue ▶');
  hornToot();
  screen('nbmeet', h('div', { class: 'nbmeetrow' }, p.el,
    h('div', { class: 'nbmeetside' }, h('h2', { class: 'ribbon' }, h('span', null, head), speaker(() => `${d.name} cast ${c.name} on ${t.name}. ${unpictured(facts.join(' '))}`, 'Read this aloud')),
      h('div', { class: 'bubble nbsay' }, h('span', null, c.says), h('button', { class: 'speak', type: 'button', 'aria-label': `Hear ${d.name}`, on: { click: () => p.speak(c.says, {}, voice) } }, '🔊')),
      ...facts.map((x) => mathLine('p', x, 'nbwhere')), go)));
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
  const still = lessMotion(), total = 2700, words = unpictured(lines.join(' '));
  const card = h('div', { class: `rvcard breaking ${still ? 'go now' : ''}`, style: `--school:${SCHOOL_COLOR.moonpetal}`, role: 'img', 'aria-label': `${c.name} is broken` },
    h('div', { class: 'rvicon' }, c.icon), runeText(c.name, `${c.name}broke`, 'b', { at: 200, span: 700 }), runeText(c.text, c.name, 'p', { at: 700, span: 1300 }));
  const facts = h('div', { class: 'brokefacts' }, ...lines.map((x) => mathLine('p', x)), h('p', { class: 'small' }, `${RIVALS[id].name} can’t cast it again for ${RECAST} days.`));
  const buttons = h('div', { class: 'rvbtns' }, speaker(() => `${words} ${RIVALS[id].name} can’t cast it again for ${RECAST} days.`, 'Read what happened aloud'), h('button', { class: 'go big', type: 'button', on: { click: back } }, 'Continue ▶'));
  const box = h('div', { class: 'revealbox broke' }, h('h2', { class: 'ribbon' }, '🗝️ The spell is broken!'), card, facts, buttons);
  const shown = () => { if (buttons.classList.contains('shown')) return; box.classList.add('done'); buttons.classList.add('shown'); chime(true); };
  box.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) { card.classList.add('go', 'now'); shown(); } });
  screen('play reveal', ctx.hud(), box);
  if (still) { shown(); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('go')));
  setTimeout(() => { if (card.isConnected) shown(); }, total);
}

/** What a neighbor's magic is up to, for their own screen: a button for each spell of theirs, and why one can't be pressed. */
export function spellsOfTheirs(ctx: NeighborCtx, id: RivalId): HTMLElement | null {
  const r = ctx.realm(), mine = theirSpells(r).filter((t) => t.id === id);
  if (!mine.length || !rival(r, id).towns.length) return null;
  const no = mine.map((t) => breakProblem(r, t)).find((x) => x);
  return h('div', { class: 'nbspells' }, ...mine.map((t) => lockButton(ctx, t)), no && mine.length < 2 ? mathLine('small', no) : null);
}
/** Their spells in words, for reading the screen aloud. */
export const spellWords = (r: Realm, id: RivalId): string => theirSpells(r).filter((t) => t.id === id).map((t) => `${info(t).name} is ${whereIs(r, t)}.`).join(' ');
