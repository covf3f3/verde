/**
 * Verde · a rhythm game outside of battle, on the screen (M5c, songs.ts) [Sean 12/31, 4:55 PM: "drum games in the other spots that match the theme, except
 * Magic should be wand swishes instead of chants"]. The track, its three buttons and the record are the battles' own (beatview.ts, facts.ts). What's new is
 * who moves, and where: left, up and right are three swings of a mallet, three swishes of a wand, three catches with a basket, or three steps of a dance.
 *
 * - It's four facts, about half a minute, and it always ends: a miss shows the whole fact and what helps, and the next one comes.
 * - A neighbor's own player starts a fact and waits for the student to finish it, for as long as that takes. There's no clock anywhere here.
 * - Each game has Sean's pictures when they're there (art/songs), and the townsfolk's own two poses, a coded wand and a scene the game already has when they aren't.
 */
import { h, svg } from './dom';
import { art, folkPic, spellPic } from './art';
import { factHelp, factText, firstTurn, markSteps, newFacts, recordFact, stepWords, type Drum, type FactCard } from './facts';
import { foesNote, lastOf, lineBeats, settleLag, type Judged } from './beat';
import { canBlock } from './block';
import { coachFor, noteTaught } from './coach';
import { openTrack } from './beatview';
import { quake, shout } from './boutview';
import { lineUp } from './lineup';
import { lessMotion } from './mapview';
import { FACTS, PAYS, linesFor, paySong, startSong, type SongFor, type SongId } from './songs';
import { hush } from './music';
import { cue, songCue } from './sfx';
import { screen, speaker, testHook } from './ui';
import type { PeopleId } from './data';
import type { Realm } from './realm';

export type SongPose = 'ready' | 'left' | 'up' | 'right' | 'wind' | 'done';
const MOVES: SongPose[] = ['left', 'up', 'right'];
type Role = 'laborer' | 'farmer' | 'entertainer' | 'wand';

/** What each game is called, who plays it, and what it says. `first`: the first time, in place of a tip. */
export const SONGS: Record<SongId, { icon: string; name: string; role: Role; tell: string; first: string; bit: string; won: string; bye: string }> = {
  build: { icon: '🔨', name: 'The crew’s work song', role: 'laborer', tell: 'The crew swings its mallets in time. Keep the beat for them!', first: 'Hit the numbers in order to hammer along.', bit: '🪵', won: 'What a crew!', bye: 'The crew hammers on.' },
  wand: { icon: '🪄', name: 'Wand practice', role: 'wand', tell: 'Your spell is gathering. Swish your wand in time to help it along!', first: 'Every number you hit is a wand swish.', bit: '✨', won: 'What a swish!', bye: 'The spell goes on gathering.' },
  dance: { icon: '🎶', name: 'A song with a neighbor', role: 'entertainer', tell: 'Their players start a fact, and yours finish it. That’s how neighbors say hello!', first: 'They start a fact. You play the answer!', bit: '🎵', won: 'The whole crowd is clapping!', bye: 'Everybody claps for everybody.' },
  harvest: { icon: '🧺', name: 'The farmers’ catch', role: 'farmer', tell: 'The crops are coming down! Catch them in time with the drums.', first: 'Every number you hit is a catch.', bit: '🌽', won: 'Every basket is full!', bye: 'The baskets go to the barn.' },
};

/** The painted pictures of a game, when Sean's are in (tools/art/process_songs.py): six poses of each player and the wand, a scene, and two bursts. */
const pics = () => art().songs, pose = (who: string, p: SongPose) => { const s = pics(), m = s?.meta[`${who}-${p}`], src = s?.images[`${who}-${p}`]; return m && src ? { ...m, src } : null; };
export const sceneOf = (id: SongId): string | null => pics()?.images[`scene-${id}`] ?? null;

interface Player { el: HTMLElement; go(p: SongPose, ms?: number): void; wind(ms: number): void; oops(): void }
const TALL = 214; // how tall the townsfolk stand here when there's no picture of them playing
const WAND = `<svg viewBox="0 0 120 240" width="120" height="240" aria-hidden="true"><path d="M58 150Q50 96 60 26" fill="none" stroke="#7a5530" stroke-width="13" stroke-linecap="round"/><path d="M58 150Q50 96 60 26" fill="none" stroke="#d9b27a" stroke-width="7" stroke-linecap="round"/><path d="M57 92q-20 -4 -22 -20q18 0 22 20Z" fill="#7ac36a"/><g transform="translate(60 22)">${[0, 72, 144, 216, 288].map((a) => `<ellipse rx="8" ry="15" cy="-12" transform="rotate(${a})" fill="#ffd75a" stroke="#b9791a" stroke-width="2"/>`).join('')}<circle r="7" fill="#fff7d0"/></g><path d="M30 176q-6 -30 22 -32q30 -2 32 28l-4 26H36Z" fill="#fdfaf2" stroke="#b9b2c9" stroke-width="3"/><path d="M36 152q18 -9 40 0M36 164q20 -8 42 0" fill="none" stroke="#cfc8dd" stroke-width="3"/><path d="M26 192h64l8 44H18Z" fill="#6a4bb0" stroke="#3c2870" stroke-width="3"/><path d="M26 192h64l2 11H24Z" fill="#e7b13e"/></svg>`;

/** Somebody who plays: six painted poses, or the townsfolk's own two with a lean, a hop or a kick. `dir` -1 faces left. */
function player(role: Role, people: PeopleId, x: number, y: number, dir: 1 | -1, still: boolean): Player {
  const who = role === 'wand' ? 'wand' : `${people}-${role === 'entertainer' ? (people === 'hive' ? 'dancer' : 'banjo') : role}`, own = pose(who, 'ready'), folk = role === 'wand' ? null : folkPic(people, role);
  const img = h('img', { alt: '', draggable: 'false' }) as HTMLImageElement, body = h('span', { class: 'spbody' }, own || folk ? img : svg(WAND)), el = h('div', { class: `songplayer ${role} ${own ? 'own' : ''} ${dir < 0 ? 'flip' : ''}`, 'aria-hidden': 'true', style: `left:${x}px;top:${y}px` }, h('i', { class: 'spglow' }), body);
  let back = 0;
  const show = (p: SongPose): void => {
    el.dataset.pose = p;
    if (own) { const f = pose(who, dir < 0 && p === 'left' ? 'right' : dir < 0 && p === 'right' ? 'left' : p) ?? own, k = 1 / f.scale; // turned round, so its left is our right. They're all drawn to one scale
      img.src = f.src; img.style.cssText = `width:${f.w * k}px;left:${-f.ax * k}px;top:${-f.ay * k}px`; }
    else if (folk) { const k = TALL / folk.h; img.src = folk.src[p === 'ready' ? 0 : 1]; img.style.cssText = `width:${folk.w * k}px;left:${-folk.ax * k}px;top:${-folk.ay * k}px`; }
  };
  const go = (p: SongPose, ms = 340): void => {
    clearTimeout(back); el.classList.remove('winding'); show(p);
    if (!still) { body.getAnimations().forEach((a) => a.cancel()); const side = p === 'left' ? -1 : p === 'right' ? 1 : 0; body.animate(p === 'up' ? [{ transform: 'none' }, { transform: `translateY(-${own ? 20 : 34}px)`, offset: 0.4 }, { transform: 'none' }] : p === 'done' ? [{ transform: 'none' }, { transform: 'translateY(-26px)', offset: 0.35 }, { transform: 'none', offset: 0.7 }, { transform: 'translateY(-9px)', offset: 0.85 }, { transform: 'none' }] : [{ transform: 'none' }, { transform: `translateX(${side * dir * (own ? 14 : 30)}px) rotate(${side * dir * (own ? 3 : 13)}deg)`, offset: 0.4 }, { transform: 'none' }], { duration: p === 'done' ? 620 : 320, easing: 'cubic-bezier(.3,0,.4,1)' }); }
    if (p !== 'done' && p !== 'ready') back = window.setTimeout(() => show('ready'), ms);
  };
  show('ready');
  return { el, go, wind(ms) { clearTimeout(back); show('wind'); el.style.setProperty('--grow', `${Math.max(300, ms - 200)}ms`); el.classList.add('winding'); }, oops() { go('ready'); if (!still) body.animate([{ transform: 'none' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], { duration: 420 }); } };
}

/** What flies as a number lands: shavings, sparks, straw or ribbons, at the end of the swing. `big`: the answer. */
const COLORS: Record<SongId, string[]> = { build: ['#e9c58c', '#c9925a', '#fff0cf'], wand: ['#ffd75a', '#b79cff', '#9be08a'], dance: ['#ff8fb0', '#7fd0ff', '#ffd75a'], harvest: ['#ffcf4a', '#9ccf5a', '#ff9d45'] };
const AT: Record<SongId, [number, number][]> = { build: [[-107, -22], [-60, -190], [104, -26]], wand: [[-103, -147], [-8, -200], [88, -145]], harvest: [[-92, -72], [0, -206], [94, -70]], dance: [[-104, -112], [10, -216], [108, -112]] }; // where the mallet, the star, the basket and the ribbon end up
function burst(box: HTMLElement, id: SongId, d: Drum, x: number, y: number, big: boolean, still: boolean): void {
  if (still) return;
  const [dx, dy] = AT[id][d], own = pics()?.images[`burst-${id}-${big ? 2 : 1}`], el = h('div', { class: `songburst ${big ? 'big' : ''}`, 'aria-hidden': 'true', style: `left:${x + dx}px;top:${y + dy}px` });
  if (own) { box.append(el); el.append(h('img', { src: own, alt: '', draggable: 'false' })); setTimeout(() => el.remove(), 560); return; }
  if (id === 'wand') el.append(svg(`<svg class="swish d${d}" viewBox="0 0 240 200" width="240" height="200"><path pathLength="100" d="${['M206 176Q196 60 24 70', 'M70 188Q30 90 120 22Q176 70 132 108', 'M34 176Q44 60 216 70'][d]}" fill="none" stroke="${['#ffd75a', '#b79cff', '#8fe07e'][d]}" stroke-width="15" stroke-linecap="round"/><path pathLength="100" d="${['M206 176Q196 60 24 70', 'M70 188Q30 90 120 22Q176 70 132 108', 'M34 176Q44 60 216 70'][d]}" fill="none" stroke="#fffbe6" stroke-width="5" stroke-linecap="round"/></svg>`));
  for (let k = 0; k < (big ? 16 : 8); k++) { const a = (k / (big ? 16 : 8)) * Math.PI * 2 + d, r = (big ? 92 : 52) * (0.7 + ((k * 37) % 10) / 22); el.append(h('i', { style: `background:${COLORS[id][k % 3]};--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r)}px;--r:${(k * 97) % 360}deg` })); }
  box.append(el); setTimeout(() => el.remove(), 720);
}

export interface SongCtx { realm(): Realm; commit(r: Realm): void }
export interface SongPlace { people: PeopleId; to: SongFor; after?: (r: Realm) => string; ground?: string | null; prop?: (r: Realm) => { src: string; w: number; h: number } | null; theirs?: { people: PeopleId; name: string }; spell?: string; tell?: string } // after: what the pay changed, in a sentence; ground: a scene the game has already; prop: what stands beside the player, like the building that's going up, as it is now
const wait = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });

export async function playSong(ctx: SongCtx, id: SongId, p: SongPlace, next: () => void): Promise<void> {
  ctx.commit(startSong(ctx.realm(), id));
  const S = id === 'dance' && !p.theirs ? { ...SONGS.dance, name: 'A show for the town', tell: 'BB’s band is on the stage. Play along for the crowd!', first: 'Every number you hit is a dance step.' } : SONGS[id], r = ctx.realm(), still = lessMotion(), own = r.teacher.pace === 'own', seed = (r.seed ^ Math.imul(r.day, 0x1f123bb5) ^ Math.imul(id.length + 7, 0x45d9f3b)) >>> 0, FLOOR = 330, first = (r.songs?.n[id] ?? 0) <= 1;
  let facts = r.facts ?? newFacts(), right = 0, star = '';
  const had = facts.steps.length, duet = id === 'dance' && !!p.theirs, thing = sceneOf(id) ? null : p.prop?.(r) ?? null, x0 = duet ? 356 : thing ? 610 : 512, me = player(S.role, p.people, x0, FLOOR, 1, still), them = duet ? player('entertainer', p.theirs!.people, 668, FLOOR, -1, still) : null, tell = p.tell ?? (duet ? S.tell.replace('Their players', `${p.theirs!.name}’s players`) : S.tell);
  const pips = Array.from({ length: FACTS }, () => h('i', null, S.bit)), prize = h('div', { class: 'songpips', role: 'img', 'aria-label': 'None yet' }, ...pips), ground = sceneOf(id) ?? p.ground, own1 = p.spell ? spellPic(p.spell) : null;
  /** The building beside the crew: it shakes when a mallet lands, and it's what the new work makes it at the end. */
  const stand = (t: { src: string; w: number; h: number }) => { const k = Math.min(330 / t.w, 262 / t.h); return h('img', { class: 'songprop', src: t.src, alt: '', draggable: 'false', style: `width:${Math.round(t.w * k)}px;height:${Math.round(t.h * k)}px;left:${Math.round(262 - (t.w * k) / 2)}px;top:${Math.round(FLOOR - 6 - t.h * k)}px` }); };
  let prop = thing ? stand(thing) : null;
  const box = h('div', { class: `jambox songbox s-${id} ${still ? 'still' : ''} ${sceneOf(id) ? 'painted' : ''}`, style: ground ? `background-image:url("${ground}")` : '' },
    h('div', { class: 'jamhead songhead' }, h('h2', null, `${S.icon} ${S.name}`), h('p', null, tell), prize, speaker(() => `${S.name}. ${tell}`, 'Read this aloud')),
    prop, own1 ? h('img', { class: 'songspell', src: own1, alt: '', draggable: 'false' }) : null, them?.el ?? null, me.el);
  screen('play arena arjam songs', box);
  hush(true);
  const hook = testHook(); if (hook) hook.song = { id };
  await wait(still ? 700 : first ? 1900 : 1200);
  let played = 0;
  /** One fact is over: in the record, and a token for the row if it was right. */
  const count = (card: FactCard, j: Judged, x: { theirs?: boolean; power?: boolean } = {}): void => {
    if (x.theirs) facts = { ...facts, last: [...facts.last, card.key].slice(-8) }; // finishing theirs isn't a block, and it isn't evidence about a fact: what counts is Sean's call
    else { facts = recordFact(facts, card, j.out, { at: j.at, own, day: ctx.realm().day, power: x.power }); if (!own) facts = settleLag(facts, j); const n = facts.steps.length; facts = markSteps(facts, Date.now()); if (facts.steps.length > n) star = `⭐ ${stepWords(facts.steps.length)} 🎁`; }
    ctx.commit({ ...ctx.realm(), facts }); played++;
    if (j.out === 'on' || j.out === 'off') { const pip = pips[right]; right++; prize.setAttribute('aria-label', `${right} of ${FACTS} right`); setTimeout(() => pip?.classList.add('got'), still ? 0 : 260); cue(j.out === 'on' ? 'onbeat' : 'offbeat'); }
  };
  const plan = linesFor(id, facts.level, duet && canBlock(facts));
  for (let n = 0; plan.length && box.isConnected; n++) {
    const s = (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0, { line } = lineUp(facts, plan.shift()!, s, own), beats = lineBeats(facts, line, s, { own }), end = line.length - 1, foes = line.some((x) => x.theirs);
    const hint = n || !first ? firstTurn(facts, line[0].card) : S.first, coach = coachFor(facts, { own, level: facts.level, foes: line[0].theirs, string: line.length > 2 });
    const track = openTrack(box, { beats, own, coach: { ...coach, theirs: undefined, block: undefined }, lag: facts.lag, still, hint, note: pics()?.images[`note-${id}`], ...(foes ? { block: { foe: 'drone', waits: true, greet: true as const } } : {}),
      onHit: (k, d) => { const its = foesNote(beats, k) && !lastOf(beats, k), who = its ? them! : me, x = its ? 668 : x0, ans = lastOf(beats, k); who.go(MOVES[d], ans ? 460 : 340); songCue(id, d, ans); burst(box, id, d, x, FLOOR, ans, still); if (ans) quake(box, still, 3); if (id === 'build' && prop && !still) prop.animate([{ translate: '0 0' }, { translate: '-2px 1px' }, { translate: '2px 0' }, { translate: '0 0' }], { duration: 180 }); },
      onCharge: (ms) => me.wind(ms),
      onRight: (i, j) => count(beats.cards[i], j, { power: line[i].power }), onBlock: (i, j) => { count(beats.cards[i], j, { theirs: true }); if (j.out === 'flub') me.oops(); } });
    const js = await track.play(); facts = noteTaught(facts, { shown: coach.show || (own && !!coach.yours), waited: track.waited(), level: facts.level }); const j = js.at(-1)!, at = js.length - 1, card = beats.cards[at], lost = j.out !== 'on' && j.out !== 'off', mine = !line[at].theirs;
    if (!box.isConnected) return;
    const forgot = lost && card.mode === 'recall' && (j.at === 2 || !mine);
    if (lost) {
      if (mine) count(card, j, { power: line[at].power });
      cue('flub'); me.oops(); track.say('oops', factText(card), forgot ? factHelp(card) : `The beat goes ${beats.notes.filter((_, k) => beats.part[k] === at).map((x) => x.say).join(' ')}.`);
      if (forgot) setTimeout(() => track.replay(), 0);
      if (at < end) plan.unshift(line.slice(at + 1).map((x) => (x.theirs ? 'f' : x.power ? 'M' : 'm')).join('')); // what was left of the line
    } else track.say(js.every((x) => x.out === 'on') ? 'good' : 'ok', own || !js.every((x) => x.out === 'on') ? '🎵 Right numbers!' : '🎵 On the beat!', star || undefined);
    await wait(forgot ? 3600 : lost ? 1900 : star ? 2300 : 750); star = '';
    track.close();
    if (plan.length) await wait(160);
  }
  if (!box.isConnected) return;
  // the end: what the right ones brought, worked out, and on with the day
  const paid = paySong(ctx.realm(), right, played, p.to), w = PAYS[p.to.pay]; ctx.commit(paid.realm);
  me.go(right ? 'done' : 'ready'); them?.go('done');
  const grown = thing && p.prop?.(ctx.realm()); if (prop && grown && grown.src !== thing!.src) { const was = prop; prop = stand(grown); prop.classList.add('grown'); was.after(prop); setTimeout(() => was.remove(), 500); }
  if (right === played) { shout(box, S.won, '', 1500); cue('ready'); }
  const steps = facts.steps.slice(had).map((_, k) => stepWords(had + k + 1)), says = [`${right} of ${played} right.`, right ? `${paid.sum} ${w.what}.` : S.bye, right ? p.after?.(ctx.realm()) ?? '' : '', ...steps.map((x) => `⭐ ${x} A gift is waiting on Look What I Can Do.`)].filter(Boolean);
  const go = h('button', { type: 'button', class: 'go big songgo', on: { click: next } }, 'Continue ▶');
  box.append(h('div', { class: 'songend', role: 'status' }, h('div', null, h('p', { class: 'big' }, `${S.icon} ${says[0]}`), ...says.slice(1).map((x) => h('p', null, x))), h('div', { class: 'cardbtns' }, go, speaker(() => says.join(' '), 'Read this aloud'))));
  hush(false);
  setTimeout(() => go.focus(), 350);
}
