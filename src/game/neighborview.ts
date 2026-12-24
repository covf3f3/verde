/**
 * Verde · a neighbor's screens (M3b): the meeting, the visit (how much they trust you, gifts and the peace treaty),
 * and the math card a gift or a treaty brings. Screens only: who they are is in rivals.ts, and the rules are in
 * embassy.ts. city.ts opens these, runs the math card, and keeps the ladder.
 */
import { h } from './dom';
import { mapThings, rivalPortrait, type Portrait } from './art';
import { mathLine, screen, speaker } from './ui';
import { mathText } from './fracs';
import { unpictured } from './speech';
import { hornToot } from './sound';
import { Q } from '../math/rational';
import type { Outcome } from '../math/ladder';
import type { Problem, SkillId } from '../math/problem';
import type { CardOpts, Did } from './mathcard';
import type { RulerChoice } from './data';
import type { Moved } from './mathmove';
import { nearestTown, townRank, type Realm } from './realm';
import { townThing } from './scenes';
import { GIFT_REST, LEVELS, RIVALS, TRUST_MOST, atPeace, levelOf, rival, rivalTowns, saidHello, type GiftId, type RivalDef, type RivalId } from './rivals';
import { TELLS_ALL, citizensWords, guardWords } from './growing';
import { GIFTS, TERMS, costWords, giftProblem, rivalProblem, sendGift, signTreaty, treatyProblem, wants, type Reply } from './embassy';

export interface NeighborCtx {
  realm: () => Realm;
  ruler: () => RulerChoice;
  commit: (r: Realm) => void;
  packs: () => string[];
  hud: () => HTMLElement;
  bottom: (tip: string, ...buttons: (HTMLElement | null)[]) => HTMLElement;
  /** Back to the map, or redraw what's showing now. */
  back: () => void;
  show: () => void;
  /** A math card with this realm's supports. */
  card: (o: CardOpts) => HTMLElement;
  example: (s: SkillId, p: Problem) => Problem | null;
  record: (s: SkillId, did: Did, mis?: string) => Moved;
  grew: (x: Moved) => string;
}

const voice = (d: RivalDef) => (d.role === 'king' ? 'King' : 'Queen') as 'King' | 'Queen';
/** What they say, with a 🔊 that makes the portrait talk. */
function bubble(p: Portrait, d: RivalDef, text: string): { el: HTMLElement; set: (t: string) => void } {
  let now = text;
  const words = h('span', null, text), b = h('button', { class: 'speak', type: 'button', 'aria-label': `Hear ${d.name}`, on: { click: () => p.speak(now, {}, voice(d)) } }, '🔊');
  return { el: h('div', { class: 'bubble nbsay' }, words, b), set: (t) => { now = t; words.textContent = t; } };
}

/* ---------------------------------------------------------------- the meeting */

/** The first time: found by the student, or by messenger. */
export function meetingScreen(ctx: NeighborCtx, id: RivalId): void {
  const r = ctx.realm(), v = rival(r, id), d = RIVALS[id], found = v.how === 'found', t = v.towns[0], near = nearestTown(r, t);
  const p = rivalPortrait(d.portrait, 400, d.name), line = found ? d.says.found : d.says.letter, talk = bubble(p, d, line);
  const where = `${t.name} is ${near ? `${near.d} hexes from ${near.town.name}` : 'far away'}. It’s on your map now.`;
  const head = found ? `You found ${d.name}!` : `A messenger from ${d.name}!`;
  const more = found ? 'You went looking, so you start with 1 trust.' : '';
  const go = h('button', { class: 'go big', type: 'button', on: { click: () => { ctx.commit(saidHello(ctx.realm(), id)); ctx.show(); } } }, '👋 Say hello ▶');
  const home = rivalTowns(r).find((x) => x.rival === id)!, art = mapThings()[townThing(mapThings(), home.people, townRank(home.citizens)) ?? ''];
  hornToot();
  screen('nbmeet', h('div', { class: 'nbmeetrow' }, p.el,
    h('div', { class: 'nbmeetside' }, h('h2', { class: 'ribbon' }, h('span', null, head), speaker(() => `${head} ${where} ${more}`, 'Read this aloud')), talk.el,
      h('div', { class: 'nbwhere nbhome' }, art ? h('img', { src: art.src, alt: '', draggable: 'false' }) : null, h('p', null, where)), more ? h('p', { class: 'nbwhere' }, `💛 ${more}`) : null, go)));
  if (r.teacher.autoRead) setTimeout(() => p.speak(line, {}, voice(d)), 500);
  setTimeout(() => go.focus(), 0);
}

/* ---------------------------------------------------------------- the visit */

/** Trust as 12 steps, with the next thing it brings. */
function trustRow(trust: number, d: RivalDef): HTMLElement {
  const lv = LEVELS.filter((l) => trust >= l.min).at(-1)!, next = LEVELS.find((l) => l.min > trust);
  const words = `${lv.name}. Trust ${trust} of ${TRUST_MOST}.${next ? ` ${next.min} − ${trust} = ${next.min - trust} more: ${next.name.toLowerCase()}.` : ''}`;
  return h('div', { class: 'nbtrust' },
    h('div', { class: 'nbpips', role: 'img', 'aria-label': `Trust ${trust} of ${TRUST_MOST}` }, ...Array.from({ length: TRUST_MOST }, (_, k) => h('i', { class: `${k < trust ? 'on' : ''} ${LEVELS.some((l) => l.min === k + 1 && l.min > 1) ? 'mark' : ''}` }))),
    h('p', null, h('b', null, `${lv.icon} ${lv.name}`), ` · trust ${trust} of ${TRUST_MOST}`), next ? mathLine('p', `${next.min} − ${trust} = ${next.min - trust} more: ${next.icon} ${next.name.toLowerCase()}`, 'small') : h('p', { class: 'small' }, `${d.name} couldn’t trust you more.`));
}

let said: { id: RivalId; day: number; text: string } | null = null; // what they said to today's gift or treaty, until the student leaves

export function neighborScreen(ctx: NeighborCtx, id: RivalId): void {
  const r = ctx.realm(), v = rival(r, id), d = RIVALS[id], lv = levelOf(v), p = rivalPortrait(d.portrait, 268, d.name), want = wants(r, id), resting = giftProblem(r, id);
  const line = said?.id === id && said.day === r.day ? said.text : d.says[lv.id], need = resting ? '' : `${d.says.wants} ${want.id}.`;
  const talk = bubble(p, d, `${line} ${need}`.trim());
  const treaty = treatyProblem(r, id), peace = atPeace(r, v);
  const gift = (g: (typeof GIFTS)[number]) => {
    const no = giftProblem(r, id, g.id), needs = want.id === g.id && !resting;
    return h('button', { class: `nbgift ${needs ? 'needs' : ''}`, type: 'button', disabled: !!no, title: no ?? '', 'data-gift': g.id, 'aria-label': `${g.name}, ${costWords(g).replace(/^\S+ /, '')}${needs ? ', which they need this week' : ''}${no ? `. ${no}` : ''}`, on: { click: () => giftCard(ctx, id, g.id) } },
      h('span', { class: 'nbicon' }, g.icon), h('b', null, g.name), h('span', null, costWords(g)), needs ? h('span', { class: 'nbneeds' }, 'needed!') : null);
  };
  const giftWords = resting ?? `One gift every ${GIFT_REST} days.`, plenty = `🏘️ ${v.towns.length} towns · 👥 ${citizensWords(r, id)}`;
  const guard = `🛡️ ${guardWords(r, id)}.${v.trust < TELLS_ALL ? ` Friends hear the exact number.` : ''}`;
  const terms = TERMS(d.name);
  const read = () => `${d.name} of ${d.of}. ${lv.name}. Trust ${v.trust} of ${TRUST_MOST}. ${d.ways.name}. ${v.towns.length} towns, ${citizensWords(r, id)}. The guard: ${unpictured(guard)} Gifts. ${giftWords} ${GIFTS.map((g) => `${g.name}: ${costWords(g).replace(/^\S+ /, '')}.`).join(' ')} Peace treaty. ${terms.map((x) => x.replace(/^\S+ /, '')).join(' ')} ${treaty ?? 'They’re ready to sign.'}`;
  screen('play neighborscreen', ctx.hud(),
    h('div', { class: 'nbrow' },
      h('aside', { class: 'nbside' }, p.el, h('h2', null, h('span', null, `${d.name} of ${d.of}`), speaker(read, 'Read this screen aloud')), trustRow(v.trust, d)),
      h('div', { class: 'nbmain' }, talk.el,
        h('section', { class: 'nbbox nbrealm' }, h('p', null, h('b', null, `${d.ways.icon} ${d.ways.name}`), ' · ', ...mathText(plenty)), mathLine('p', guard)),
        h('section', { class: 'nbbox nbgifts' }, h('div', { class: 'nbhead' }, h('h3', null, '🎁 Send a gift'), mathLine('p', giftWords, 'small')), h('div', { class: 'nbgiftrow' }, ...GIFTS.map(gift))),
        h('section', { class: `nbbox nbtreaty ${peace ? 'signed' : ''}` }, h('div', { class: 'nbhead' }, h('h3', null, peace ? '📜 Your peace treaty' : '📜 A peace treaty'),
            peace ? null : h('button', { class: 'go nbsign', type: 'button', disabled: !!treaty, on: { click: () => treatyCard(ctx, id) } }, '🖋️ Offer it')),
          h('ul', null, ...terms.map((x) => h('li', null, x))), mathLine('p', treaty ?? 'They’re ready to sign. You work out the math.', 'small')))),
    ctx.bottom(peace ? `Peace holds with ${d.name} until day ${v.peace!.until}.` : v.trust < LEVELS[1].min ? 'Gifts build trust. With enough trust, they’ll sign a treaty.' : 'Friends sign treaties, and good friends send help.',
      h('button', { class: 'quiet nbback', type: 'button', on: { click: () => { said = null; ctx.back(); } } }, '🗺️ Map')));
}

/* ---------------------------------------------------------------- the math card */

/** Their portrait beside the problem, with what they say now. */
function side(d: RivalDef, text: string): { el: HTMLElement; set: (t: string) => void } {
  const p = rivalPortrait(d.portrait, 190, d.name), b = bubble(p, d, text);
  return { el: h('div', { class: 'advisor nbadvisor' }, p.el, h('b', { class: 'who' }, d.name), b.el), set: b.set };
}
const worked = (o: Outcome) => o !== 'missed';
/** What the gift or the treaty did, in one line: the trust worked out, what it was for, the stores, and what's new. */
const replyLine = (d: RivalDef, x: Reply, extra = '') => [`${d.name}’s trust: ${x.sum}${x.why.length ? ` (${x.why.join(', ')})` : ''}.`, extra, x.stores ? `${x.stores}.` : '', x.level ?? '', ...x.more].filter(Boolean).join(' ');

function giftCard(ctx: NeighborCtx, id: RivalId, gift: GiftId): void {
  const r = ctx.realm(), d = RIVALS[id], g = GIFTS.find((x) => x.id === gift)!, q = rivalProblem(r, id, 'gift', ctx.packs()), who = side(d, d.says[levelOf(rival(r, id)).id]);
  let reply: Reply;
  screen('play cardscreen', ctx.hud(), ctx.card({
    advisor: 'rusty', side: who.el, line: '', heading: `${g.icon} Day ${r.day} · A gift for ${d.name}`, payIcon: '💛',
    story: `${g.name} for ${costWords(g).replace(/^\S+ /, '')}. Get the math right, and ${d.name} trusts you 1 more.`, problem: q.problem, words: q.words, twin: q.twin, example: ctx.example(q.skill, q.problem), reward: Q.int(0),
    rewardLine: () => replyLine(d, reply),
    later: () => ctx.show(), laterLabel: `◀ Back to ${d.name}`,
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = ctx.record(q.skill, did, mis);
      reply = sendGift(x.realm, id, gift, worked(outcome), q.skill);
      ctx.commit(reply.realm);
      said = { id, day: r.day, text: reply.says };
      who.set(reply.shares);
      return ctx.grew(x);
    },
    next: () => ctx.show(),
  }));
}

function treatyCard(ctx: NeighborCtx, id: RivalId): void {
  const r = ctx.realm(), d = RIVALS[id], q = rivalProblem(r, id, 'treaty', ctx.packs()), who = side(d, q.skill === 'share' ? d.says.offer : d.says.deal);
  let reply: Reply;
  screen('play cardscreen', ctx.hud(), ctx.card({
    advisor: 'rusty', side: who.el, line: '', heading: `📜 Day ${r.day} · A treaty with ${d.name}`, payIcon: '🕊️',
    story: `Get the math right, and ${d.name} trusts you 1 more.`, problem: q.problem, words: q.words, twin: q.twin, example: ctx.example(q.skill, q.problem), reward: Q.int(0),
    rewardLine: () => replyLine(d, reply, `Peace until day ${rival(ctx.realm(), id).peace!.until}: ${r.day} + ${rival(ctx.realm(), id).peace!.until - r.day} = ${rival(ctx.realm(), id).peace!.until}. The fog lifts around ${rival(ctx.realm(), id).towns.map((t) => t.name).join(' and ')}.`),
    later: () => ctx.show(), laterLabel: `◀ Back to ${d.name}`,
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = ctx.record(q.skill, did, mis);
      reply = signTreaty(x.realm, id, worked(outcome), q.skill);
      ctx.commit(reply.realm);
      said = { id, day: r.day, text: reply.says };
      who.set(reply.shares);
      hornToot();
      return ctx.grew(x);
    },
    next: () => ctx.show(),
  }));
}
