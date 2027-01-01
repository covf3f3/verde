/**
 * Verde · a neighbor's screens (M3b): the meeting, the visit (how much they trust you, gifts and the peace treaty),
 * and the math card a gift or a treaty brings. Screens only: who they are is in rivals.ts, and the rules are in
 * embassy.ts. city.ts opens these, runs the math card, and keeps the ladder.
 */
import { h } from './dom';
import { mapThings, rivalPortrait, type Portrait } from './art';
import { screen, speaker } from './ui';
import { saidShort, whyLine, quietText } from './why';
import { unpictured } from './speech';
import { expectReader } from './voices';
import { hornToot } from './sound';
import { Q } from '../math/rational';
import type { Outcome } from '../math/ladder';
import type { Problem, SkillId } from '../math/problem';
import type { CardOpts, Did } from './mathcard';
import type { RulerChoice } from './data';
import type { Moved } from './mathmove';
import { nearestTown, townRank, type Realm } from './realm';
import { townThing } from './scenes';
import { GIFT_REST, RIVALS, TRUST_MOST, atPeace, change, inTruce, levelOf, levelsFor, rival, rivalTowns, saidHello, spellsOf, type GiftId, type Rival, type RivalDef, type RivalId, metRivals } from './rivals';
import { TRUCE_TERMS, atWar, guardLine, makePeace, peaceProblem, priceWords, promised, says, theyAsk, type Truce } from './war';
import { spell, type SpellId } from './spells';
import { isOpen } from './opens';
import { citizensWords, guardWords, tellsAll } from './growing';
import { troopsWords } from './army';
import { aidProblem, helper, marching, sendAid } from './aid';
import { spellWords, spellsOfTheirs } from './acrossview';
import { lifted, type TheirTown } from './across';
import { GIFTS, TERMS, costWords, giftProblem, rivalProblem, sendGift, signTreaty, treatyProblem, wants, type Reply } from './embassy';

export interface NeighborCtx {
  realm: () => Realm;
  ruler: () => RulerChoice;
  commit: (r: Realm) => void;
  packs: () => string[];
  hud: () => HTMLElement;
  bottom: (tip: string, ...buttons: (HTMLElement | null)[]) => HTMLElement;
  /** Back to the map, to this neighbor's screen, or redraw what's showing now. */
  back: () => void;
  visit: (id: RivalId) => void;
  show: () => void;
  /** The spellbook, and Cornelius's card for a hex on a town of theirs (M3g). */
  book: () => void;
  castOn: (id: SpellId, at: TheirTown) => void;
  /** A song with their players on the way out, when nobody has drummed for a while (M5c, songs.ts). */
  song: (id: RivalId, next: () => void) => void;
  /** A math card with this realm's supports. */
  card: (o: CardOpts) => HTMLElement;
  example: (s: SkillId, p: Problem) => Problem | null;
  record: (s: SkillId, did: Did, mis?: string) => Moved;
  grew: (x: Moved) => string;
}

const listWords = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const voice = (d: RivalDef) => (d.role === 'king' ? 'King' : 'Queen') as 'King' | 'Queen';
/** What they say, with a 🔊 that makes the portrait talk. */
function bubble(p: Portrait, d: RivalDef, text: string): { el: HTMLElement; set: (t: string) => void } {
  let now = text;
  expectReader(voice(d)); // so the first line is in their own voice (M5a)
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
    h('div', { class: 'nbmeetside' }, h('h2', { class: `ribbon ${head.length > 28 ? 'long' : ''}` }, h('span', null, head), speaker(() => `${head} ${where} ${more}`, 'Read this aloud')), talk.el,
      h('div', { class: 'nbwhere nbhome' }, art ? h('img', { src: art.src, alt: '', draggable: 'false' }) : null, h('p', null, where)), more ? h('p', { class: 'nbwhere' }, `💛 ${more}`) : null, go)));
  if (r.teacher.autoRead) setTimeout(() => p.speak(line, {}, voice(d)), 500);
  setTimeout(() => go.focus(), 0);
}

/* ---------------------------------------------------------------- a letter (M3e, war.ts) */

/** The neighbor whose letter waits to be read. */
export const letterFrom = (r: Realm): Rival | undefined => (r.rivals ?? []).find((v) => v.met !== undefined && !v.hello && v.note);

/** What they wrote: an army is coming, it isn't after all, they'd like peace, or their last town is gone. */
export function letterScreen(ctx: NeighborCtx, id: RivalId): void {
  const r = ctx.realm(), v = rival(r, id), d = RIVALS[id], w = v.warning, town = w ? r.towns[w.town]?.name ?? '' : '', note = v.note!;
  const bold = d.ways.bold, p0 = promised(r, id), fill = (s: string) => s.replace('{town}', town || 'your town').replace('{n}', String(w?.go ?? ''));
  const line = note === 'warning' ? (w?.weak && bold ? fill(bold.tempted) : says(id, 'warning', town, w?.go)) : note === 'strong' && bold ? bold.strong : note === 'offer' ? d.says.peace : note === 'gone' ? d.says.gone : d.says.calm;
  const head = note === 'warning' ? `A letter from ${d.name}` : note === 'offer' ? `${d.name} wants peace` : note === 'gone' ? `Goodbye, ${d.name}` : 'The army is staying home';
  const facts = note === 'warning' && w ? [`⚔️ The army sets out on day ${w.go}: ${w.go} − ${r.day} = ${w.go - r.day} days from now.`, p0 ? `🏘️ It’s heading for ${town} with ${troopsWords(p0.troops)}: ${p0.army} strong. Nobody can take your first town.` : `🏘️ It’s heading for ${town}, your closest town to ${d.name}’s. Nobody can take your first town.`, `🎁 A gift${(v.trust < d.ways.trusts || v.grudge) && !atWar(v) ? '' : atWar(v) ? ' or making peace' : ' or a treaty'} stops it.`, ...(p0 ? [guardLine(p0, town)] : [])]
    : note === 'offer' ? [`🕊️ ${priceWords(r, id)}`, ...TRUCE_TERMS.slice(1)] : note === 'gone' ? [`🏘️ Every one of ${d.name}’s towns is yours now.`] : [];
  const p = rivalPortrait(d.portrait, 400, d.name), talk = bubble(p, d, line);
  const read = (go: () => void) => () => { ctx.commit(change(ctx.realm(), id, { note: undefined })); go(); };
  const talkTo = note === 'warning' || note === 'offer';
  const go = h('button', { class: 'go big', type: 'button', on: { click: read(talkTo ? () => ctx.visit(id) : ctx.show) } }, talkTo ? `🤝 Talk to ${d.name}` : 'Continue ▶');
  hornToot();
  screen('nbmeet', h('div', { class: 'nbmeetrow' }, p.el,
    h('div', { class: 'nbmeetside' }, h('h2', { class: `ribbon ${head.length > 26 ? 'long' : ''}` }, h('span', null, `✉️ ${head}`), speaker(() => `${head}. ${unpictured(saidShort(facts.join(' ')))}`, 'Read this aloud')), talk.el,
      ...facts.map((x) => whyLine('p', x, 'nbwhere')), h('div', { class: 'cardbtns' }, go, talkTo ? h('button', { class: 'quiet big', type: 'button', on: { click: read(ctx.show) } }, 'Later') : null))));
  if (r.teacher.autoRead) setTimeout(() => p.speak(line, {}, voice(d)), 500);
  setTimeout(() => go.focus(), 0);
}

/* ---------------------------------------------------------------- the visit */

/** Trust as 12 steps, with the next thing it brings. */
function trustRow(v: Rival, d: RivalDef): HTMLElement {
  const trust = v.trust, levels = levelsFor(v.id), lv = levels.filter((l) => trust >= l.min).at(-1)!, next = levels.find((l) => l.min > trust);
  const words = `${lv.name}. Trust ${trust} of ${TRUST_MOST}.${next ? ` ${next.min} − ${trust} = ${next.min - trust} more: ${next.name.toLowerCase()}.` : ''}`;
  return h('div', { class: 'nbtrust' },
    h('div', { class: 'nbpips', role: 'img', 'aria-label': `Trust ${trust} of ${TRUST_MOST}` }, ...Array.from({ length: TRUST_MOST }, (_, k) => h('i', { class: `${k < trust ? 'on' : ''} ${levels.some((l) => l.min === k + 1 && l.min > 1) ? 'mark' : ''}` }))),
    h('p', null, h('b', null, `${lv.icon} ${lv.name}`), ` · trust ${trust} of ${TRUST_MOST}`), v.grudge ? whyLine('p', `💔 A broken promise: gifts have ${v.grudge} to mend before trust can grow.`, 'small nbgrudge') : next ? whyLine('p', `${next.min} − ${trust} = ${next.min - trust} more: ${next.icon} ${next.name.toLowerCase()}`, 'small') : h('p', { class: 'small' }, `${d.name} couldn’t trust you more.`));
}

let said: { id: RivalId; day: number; text: string } | null = null; // what they said to today's gift or treaty, until the student leaves

/** The other rulers the student has met, one tap away (M3v): their buttons used to crowd the map's bottom bar. */
function rulerTabs(ctx: NeighborCtx, id: RivalId): HTMLElement | null {
  const known = metRivals(ctx.realm());
  return known.length < 2 ? null : h('div', { class: 'nbtabs', role: 'tablist', 'aria-label': 'Rulers' }, ...known.map((v) => h('button', { class: `nbtab ${v.id === id ? 'on' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(v.id === id), 'aria-label': RIVALS[v.id].name, title: RIVALS[v.id].name, 'data-r': v.id, on: { click: () => { said = null; ctx.visit(v.id); } } }, rivalPortrait(RIVALS[v.id].portrait, 44, '').el)));
}

export function neighborScreen(ctx: NeighborCtx, id: RivalId): void {
  const r = ctx.realm(), v = rival(r, id), d = RIVALS[id], lv = levelOf(v), p = rivalPortrait(d.portrait, 268, d.name), want = wants(r, id), resting = giftProblem(r, id), war = atWar(v), w = v.warning, truce = inTruce(r, v);
  const line = said?.id === id && said.day === r.day ? said.text : war ? d.says.war : v.grudge ? d.says.hurt : d.says[lv.id], need = resting ? '' : `${d.says.wants} ${want.id}.`;
  const talk = bubble(p, d, `${line} ${need}`.trim());
  const treaty = treatyProblem(r, id), peace = atPeace(r, v), p0 = promised(r, id), foe = marching(r), help = aidProblem(r, id); // help: another ruler's army is on the road, and this one is a friend (M3i)
  const gift = (g: (typeof GIFTS)[number]) => {
    const no = giftProblem(r, id, g.id), needs = want.id === g.id && !resting;
    return h('button', { class: `nbgift ${needs ? 'needs' : ''}`, type: 'button', disabled: !!no, title: no ?? '', 'data-gift': g.id, 'aria-label': `${g.name}, ${costWords(g).replace(/^\S+ /, '')}${needs ? ', which they need this week' : ''}${no ? `. ${no}` : ''}`, on: { click: () => giftCard(ctx, id, g.id) } },
      h('span', { class: 'nbicon' }, g.icon), h('b', null, g.name), h('span', null, costWords(g)), needs ? h('span', { class: 'nbneeds' }, 'needed!') : null);
  };
  const giftWords = resting ?? `One gift every ${GIFT_REST} days.`, plenty = `🏘️ ${v.towns.length} ${v.towns.length === 1 ? 'town' : 'towns'} · 👥 ${citizensWords(r, id)}`;
  const theirs = spellsOfTheirs(ctx, id); // their enchantments, and a way to break each (M3f)
  const guard = `🛡️ ${guardWords(r, id)}.${!tellsAll(v) ? ` Friends hear the exact number.` : ''}${isOpen(r, 'war') && !theirs ? ` ✨ Casts ${listWords(spellsOf(r, id).map((s) => spell(s)!.name))} in battle.` : ''}`;
  const terms = war ? TRUCE_TERMS : TERMS(id, isOpen(r, 'across')), noPeace = peaceProblem(r, id);
  // An army on its way, or a promise that's holding: what the student most needs to know comes first in the tip.
  const news = w ? `✉️ An army sets out for ${r.towns[w.town]?.name} on day ${w.go}: ${w.go} − ${r.day} = ${w.go - r.day} ${w.go - r.day === 1 ? 'day' : 'days'}. A gift stops it${p0 ? `, and so does a guard of ${p0.army.split(' = ')[1]}` : ''}.` : help === null ? '🤝 A friend can help!' : truce ? `🕊️ The truce holds until day ${v.truce}: ${v.truce} − ${r.day} = ${v.truce! - r.day} ${v.truce! - r.day === 1 ? 'day' : 'days'} left.` : null;
  const read = () => `${d.name} of ${d.of}. ${lv.name}. Trust ${v.trust} of ${TRUST_MOST}. ${d.ways.name}. ${v.towns.length} ${v.towns.length === 1 ? 'town' : 'towns'}, ${citizensWords(r, id)}. The guard: ${unpictured(saidShort(guard))} ${spellWords(r, id)} Gifts. ${giftWords} ${GIFTS.map((g) => `${g.name}: ${costWords(g).replace(/^\S+ /, '')}.`).join(' ')} ${war ? 'Make peace.' : 'Peace treaty.'} ${terms.map((x) => x.replace(/^\S+ /, '')).join(' ')} ${war ? priceWords(r, id) : treaty ?? 'They’re ready to sign.'} ${news ? unpictured(saidShort(news)) : ''}`;
  screen('play neighborscreen', ctx.hud(),
    h('div', { class: 'nbrow' },
      h('aside', { class: 'nbside' }, rulerTabs(ctx, id), p.el, h('h2', { class: `${d.name} of ${d.of}`.length > 23 ? 'long' : '' }, h('span', null, `${d.name} of ${d.of}`), speaker(read, 'Read this screen aloud')), trustRow(v, d)),
      h('div', { class: `nbmain ${theirs || d.ways.bold ? 'snug' : ''}` }, talk.el,
        h('section', { class: 'nbbox nbrealm' }, h('p', null, h('b', null, `${d.ways.icon} ${d.ways.name}`), ' · ', ...quietText(plenty)), whyLine('p', guard), theirs),
        h('section', { class: 'nbbox nbgifts' }, h('div', { class: 'nbhead' }, h('h3', null, '🎁 Send a gift'), whyLine('p', giftWords, 'small')), h('div', { class: 'nbgiftrow' }, ...GIFTS.map(gift))),
        war ? h('section', { class: 'nbbox nbtreaty nbwar' }, h('div', { class: 'nbhead' }, h('h3', null, `⚔️ At war since day ${v.war}`), h('button', { class: 'go nbsign', type: 'button', disabled: !!noPeace, on: { click: () => peaceCard(ctx, id) } }, theyAsk(r, id) ? '🕊️ Say yes to peace' : '🕊️ Ask for peace')),
          h('ul', null, ...terms.map((x) => h('li', null, x))), whyLine('p', priceWords(r, id), 'small'))
        : h('section', { class: `nbbox nbtreaty ${peace ? 'signed' : ''} ${d.ways.tribute ? 'nbtribute' : ''}` }, h('div', { class: 'nbhead' }, h('h3', null, peace ? '📜 Your peace treaty' : '📜 A peace treaty'),
            peace ? null : h('button', { class: 'go nbsign', type: 'button', disabled: !!treaty, on: { click: () => treatyCard(ctx, id) } }, '🖋️ Offer it')),
          h('ul', null, ...terms.map((x) => h('li', null, x))), whyLine('p', treaty ?? 'They’re ready to sign. You work out the math.', 'small')))),
    ctx.bottom(news ? news : war ? 'You can make peace any day, and either side can ask.' : peace ? `Peace holds with ${d.name} until day ${v.peace!.until}.` : v.trust < d.ways.trusts ? 'Gifts build trust. With enough trust, they’ll sign a treaty.' : 'Friends sign treaties, and good friends send help.',
      help === null ? aidButton(ctx, id, 'go') : null));
}

/* ---------------------------------------------------------------- the math card */

/** Their portrait beside the problem, with what they say now. */
function side(d: RivalDef, text: string): { el: HTMLElement; set: (t: string) => void } {
  const p = rivalPortrait(d.portrait, 190, d.name), b = bubble(p, d, text);
  return { el: h('div', { class: 'advisor nbadvisor' }, p.el, h('b', { class: 'who' }, d.name), b.el), set: b.set };
}
const worked = (o: Outcome) => o !== 'missed';
/** What the gift or the treaty did, in one line: the trust worked out, what it was for, the stores, and what's new. */
const replyLine = (d: RivalDef, x: Reply, extra = '') => [x.mend ? `${x.mend}${x.why.length ? ` (${x.why.join(', ')})` : ''}` : `${d.name}’s trust: ${x.sum}${x.why.length ? ` (${x.why.join(', ')})` : ''}.`, extra, x.stores ? `${x.stores}.` : '', x.level ?? '', ...x.more].filter(Boolean).join(' ');

function giftCard(ctx: NeighborCtx, id: RivalId, gift: GiftId): void {
  const r = ctx.realm(), d = RIVALS[id], g = GIFTS.find((x) => x.id === gift)!, q = rivalProblem(r, id, 'gift', ctx.packs()), who = side(d, d.says[levelOf(rival(r, id)).id]);
  let reply: Reply;
  screen('play cardscreen', ctx.hud(), ctx.card({
    advisor: 'rusty', side: who.el, line: '', heading: `${g.icon} Day ${r.day} · A gift for ${d.name}`, payIcon: '💛',
    story: `${g.name} for ${costWords(g).replace(/^\S+ /, '')}. Get the math right, and ${rival(r, id).grudge ? 'the gift mends 1 more' : `${d.name} trusts you 1 more`}.`, problem: q.problem, words: q.words, twin: q.twin, example: ctx.example(q.skill, q.problem), reward: Q.int(0),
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
    next: () => ctx.song(id, ctx.show),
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
    next: () => ctx.song(id, ctx.show),
  }));
}

/** A friend to ask, while another ruler's army is on the road (M3i). */
export const aidButton = (ctx: NeighborCtx, id: RivalId, cls = 'quiet big', back?: () => void): HTMLElement => h('button', { class: `${cls} aidbtn`, type: 'button', on: { click: () => aidCard(ctx, id, back) } }, `🤝 Ask ${RIVALS[id].name} for help`);
export const aidFriend = (r: Realm): RivalId | undefined => helper(r)?.id;

/** Asking for help: a friend's scouts lead some of the army the wrong way. Half with the math right, a quarter without. */
function aidCard(ctx: NeighborCtx, id: RivalId, back: () => void = ctx.show): void {
  const r = ctx.realm(), d = RIVALS[id], foe = marching(r)!, q = rivalProblem(r, id, 'aid', ctx.packs()), who = side(d, d.says.aid);
  let lines: string[] = [];
  screen('play cardscreen', ctx.hud(), ctx.card({
    advisor: 'rusty', side: who.el, line: '', heading: `🤝 Day ${r.day} · Help from ${d.name}`, payIcon: '🛡️',
    story: `${RIVALS[foe.foe].name}’s army of ${foe.army.count} is on the road. Get the math right, and ${d.name}’s scouts turn 1/2 of them round. If not, 1/4.`, problem: q.problem, words: q.words, twin: q.twin, example: ctx.example(q.skill, q.problem), reward: Q.int(0),
    rewardLine: () => lines.join(' '),
    later: back, laterLabel: '◀ Not now',
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = ctx.record(q.skill, did, mis), a = sendAid(x.realm, id, worked(outcome));
      lines = a.lines;
      ctx.commit(a.realm);
      hornToot();
      return ctx.grew(x);
    },
    next: back,
  }));
}

/** Making peace (M3e): the math settles the terms, and the price. A miss still makes peace. */
function peaceCard(ctx: NeighborCtx, id: RivalId): void {
  const r = ctx.realm(), d = RIVALS[id], q = rivalProblem(r, id, 'peace', ctx.packs()), who = side(d, d.says.peace);
  let done: Truce;
  screen('play cardscreen', ctx.hud(), ctx.card({
    advisor: 'rusty', side: who.el, line: '', heading: `🕊️ Day ${r.day} · Peace with ${d.name}`, payIcon: '🕊️',
    story: priceWords(r, id), problem: q.problem, words: q.words, twin: q.twin, example: ctx.example(q.skill, q.problem), reward: Q.int(0),
    rewardLine: () => `Peace! The truce holds until day ${rival(ctx.realm(), id).truce}: ${r.day} + ${rival(ctx.realm(), id).truce! - r.day} = ${rival(ctx.realm(), id).truce}. ${done.stores ? `${done.stores}.` : ''} ${done.paid}`.trim(),
    later: () => ctx.show(), laterLabel: `◀ Back to ${d.name}`,
    settle: (outcome, _paid, mis, _picked, did) => {
      const x = ctx.record(q.skill, did, mis);
      const peace = makePeace(x.realm, id, worked(outcome)), free = lifted(peace.realm, id); // their spells end with the war (M3f)
      done = { ...peace, realm: free.realm, paid: [peace.paid, ...free.lines, peace.hexes].filter(Boolean).join(' ') };
      ctx.commit(done.realm);
      said = { id, day: r.day, text: done.says };
      who.set(done.says);
      hornToot();
      return ctx.grew(x);
    },
    next: () => ctx.show(),
  }));
}
