/**
 * Verde · the practice arena's screens (M5; arena.ts has the rules): the lobby, the drum jam, and the realm's own battle, potion room, stall and number
 * line, each on its own with nothing at stake. Everything is saved as it's played, so stopping loses nothing.
 */
import { h } from './dom';
import { screen, speaker, testHook } from './ui';
import type { RulerChoice } from './data';
import type { Realm } from './realm';
import { ARENA, FIGHTERS, PINS_A_ROUND, POTIONS_A_ROUND, RANKS, arenaGames, bestRight, boutTakes, foesTurn, startBout, strikeBout, wonBout, fighterAt, jamWords, newArena, noteRound, pickFighter, pickLevel, practiceCarts, practiceFight, unitAt, type ArenaGame, type Rank } from './arena';
import { FACT_MARK, TABLE, TOP, factState, keyOf, helper, factCard, stringOf, weakest, factHelp, factText, factsGot, markSteps, newFacts, recordFact, stepWords, type Drum, type FactCard, type FactLog, type Outcome } from './facts';
import { power, topOf, type Power } from './ultimate';
import { beatsFor, settleLag, stringBeats, stringNext, together, type Judged } from './beat';
import { factFlash, fighter, openTrack, slashAt } from './beatview';
import { blockBeats, blockCard, newToBlocks, noteBlock } from './block';
import { boutBars, finishBout, quake, shout, type Side } from './boutview';
import { RIFF } from './motion';
import { cue, hitSound, swingSound } from './sfx';
import { art, beatPic, courtPortrait, unitFrame } from './art';
import { fieldArt, fightScreen } from './fightview';
import { fieldFor } from './fields';
import { startFight } from './fight';
import { rulerSkill } from './battle';
import { isOpen } from './opens';
import { UNITS, type UnitId } from './army';
import { castingAsk } from './brew';
import { brewBoard } from './brewview';
import { cartBoard } from './planview';
import { askPlan, cartsToday, planOf, planRung, recordPlan } from './plans';
import { allBull, allClose, pinLine, pinLines, settlePins, wrongOrder, type PinLine } from './pins';
import { pinBoard, pinCheer, pinFigure } from './pinview';
import { leastPracticed, openSkills, rungFor } from './mathmove';
import { generate } from '../math/generators';
import { today } from '../math/skills';
import { hush, playMusic } from './music';
import { trophyBells } from './sound';
import { TROPHIES, arenaDone, hasTrophy, popped, saysOf, shown, waitingTrophies, type ShelfId } from './trophies';
import { cup, trophyCard, trophyWords } from './trophyview';
import { lessMotion } from './mapview';

export interface ArenaCtx {
  realm(): Realm; ruler: RulerChoice; packs(): string[]; commit(r: Realm): void;
  /** Out of the arena, and what the button says. */
  back: () => void; backTo: string;
}
const fresh = (): number => ((testHook()?.arenaSeed as number | undefined) ?? Math.floor(Math.random() * 0x7fffffff)) >>> 0 || 1;
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const wait = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });

/* ---------------------------------------------------------------- the lobby */

/** Sean's arena (12/31): log benches, toadstools and paper lanterns round a swept floor. The meadow until it loads. */
const ground = (): string | null => art().battle?.arena ?? fieldArt('meadow');
/** The same place behind the lobby and its pages, dimmed until the words are easy to read. */
const hall = (): string => (art().battle?.arena ? `background-image:linear-gradient(#1d1640d6,#1a1340e0 45%,#120d2ae6),url("${art().battle!.arena}")` : '');
const level = (ctx: ArenaCtx): Rank => ctx.realm().arena?.level ?? 1;
const ownPace = (r: Realm): boolean => r.teacher.pace === 'own';
/** Each game's picture, from the game's own art. */
function face(ctx: ArenaCtx, g: ArenaGame): HTMLElement {
  const bg = (src: string | null | undefined, extra = '') => h('span', { class: `arpic ${g}`, 'aria-hidden': 'true', style: `${src ? `background-image:url("${src}")` : ''}${extra}` });
  if (g === 'jam') return bg(beatPic('cricket'));
  if (g === 'potion') return bg(art().potion?.images['cauldron-2']);
  if (g === 'stall') return bg(Object.values(art().stall?.images ?? {})[0]);
  if (g === 'pins') { const p = bg(null), src = art().line?.images.bullseye; if (src) p.append(h('i', { style: `background-image:url("${src}")` })); return p; } // the fifth of the bull’s-eye’s eight pictures: wide open
  const el = bg(ground()), u = fighterAt(ctx.realm(), ctx.ruler, level(ctx)), fr = unitFrame(u, 'high2') ?? unitFrame(u, 'strike');
  if (fr) el.append(h('img', { src: fr.src, alt: '', draggable: 'false' }));
  return el;
}

/** The four fighters, weakest first: the level for the drum jam and the practice battle. */
function fighters(ctx: ArenaCtx): HTMLElement {
  const r = ctx.realm(), own = ownPace(r), on = level(ctx);
  return h('div', { class: 'arranks', role: 'radiogroup', 'aria-label': 'Pick your fighter. A stronger one is a harder level.' }, ...RANKS.map((L, k) => {
    const lv = (k + 1) as Rank, u = fighterAt(r, ctx.ruler, lv), fr = unitFrame(u, 'stand'), right = own ? r.arena?.best[k][1] ?? 0 : bestRight(r.arena, lv), kept = own ? 0 : r.arena?.best[k][0] ?? 0, says = own ? L.own : L.says, tail = right ? `Most right: ${right} of ${L.facts}` : `${L.facts} facts`, beat = right && !own ? `On the beat: ${kept} of ${L.facts}` : '';
    return h('button', { type: 'button', role: 'radio', class: 'arrank', 'data-level': String(lv), 'aria-checked': lv === on ? 'true' : 'false', 'aria-label': `Level ${lv}: ${UNITS[u].name}. ${says}. ${tail}.${beat ? ` ${beat}.` : ''}${(r.arena?.top ?? 0) >= lv ? ' Cleared.' : ''}`, on: { click: () => { ctx.commit(pickLevel(ctx.realm(), lv)); arenaScreen(ctx); document.querySelector<HTMLButtonElement>(`.arrank[data-level="${lv}"]`)?.focus(); } } },
      h('span', { class: 'arunit', 'aria-hidden': 'true' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : UNITS[u].icon),
      h('span', { class: 'arwho' }, h('small', null, `Level ${lv}${(r.arena?.top ?? 0) >= lv ? ' ⭐' : ''}`), h('b', null, UNITS[u].name), beat ? null : h('span', null, says), h('small', { class: right ? 'arbest' : '' }, tail), beat ? h('small', { class: 'arbest' }, beat) : null)); // two records, each with its own name; what the level sounds like is only news before the first
  }));
}

export function arenaScreen(ctx: ArenaCtx, note = ''): void {
  playMusic('map');
  const r = ctx.realm(), games = arenaGames(r), drums = games.includes('jam'), lead = 'Play anything, any time. It’s all practice: no gold, no days, nobody gets hurt.';
  const cards = games.map((g) => { const a = ARENA[g], n = r.arena?.n[g] ?? 0;
    return h('button', { type: 'button', class: `arcard ${g}`, 'data-game': g, 'aria-label': `${a.name}. ${a.what}${n ? ` Played ${plural(n, 'time', 'times')}.` : ''}`, on: { click: () => play(ctx, g) } },
      face(ctx, g), h('b', null, `${a.icon} ${a.name}`), h('span', null, a.what), h('small', null, [g === 'jam' || g === 'battle' ? `Level ${level(ctx)}` : '', n ? `Played ${plural(n, 'time', 'times')}` : ''].filter(Boolean).join(' · '))); });
  screen('play arena', h('div', { class: `arbody ${drums ? '' : 'nodrums'}`, style: hall() },
    h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, '🏟️ Practice arena', speaker(() => `Practice arena. ${lead} ${drums ? 'Pick your fighter for the drums. A stronger one is a harder level. ' : ''}${games.map((g) => `${ARENA[g].name}. ${ARENA[g].what}`).join(' ')}`)), h('button', { type: 'button', class: 'quiet arback', on: { click: () => ctx.back() } }, ctx.backTo)),
    h('p', { class: 'lead', role: note ? 'status' : null }, note || lead),
    drums ? fighters(ctx) : null,
    h('div', { class: `arcards n${games.length}` }, ...cards),
    r.facts ? h('div', { class: 'arfoot' }, h('p', { class: 'arfacts' }, `🥁 ${factsGot(r.facts)} of ${TABLE} facts come back right away.`), h('button', { type: 'button', class: 'quiet mytable', on: { click: () => factsScreen(ctx) } }, '📋 My facts'), h('button', { type: 'button', class: 'quiet mycups', on: { click: () => shelfScreen(ctx) } }, `🏆 Trophies: ${prizes(r).filter((t) => hasTrophy(r, t.id)).length} of ${prizes(r).length}`),
      r.arena?.any ? h('button', { type: 'button', class: 'quiet anyone', on: { click: () => fightersScreen(ctx) } }, `🎭 Fighter: ${r.arena.pick ? UNITS[r.arena.pick].name : 'my own'}`) : null) : null));
}
/** Every arena trophy is earned: any unit can be the fighter, the monsters too [Sean 12/31, 8:49 AM]. */
function fightersScreen(ctx: ArenaCtx): void {
  const r = ctx.realm(), pick = r.arena?.pick, lead = 'You earned every arena trophy, so anyone here will fight for you.';
  const card = (u: UnitId | undefined) => { const fr = unitFrame(u ?? unitAt(ctx.ruler, 1), u ? 'cheer' : 'stand') ?? unitFrame(u ?? unitAt(ctx.ruler, 1), 'stand'), name = u ? UNITS[u].name : 'My own four';
    return h('button', { type: 'button', role: 'radio', class: 'anycard', 'data-unit': u ?? 'own', 'aria-checked': pick === u ? 'true' : 'false', 'aria-label': name, on: { click: () => { ctx.commit(pickFighter(ctx.realm(), u)); arenaScreen(ctx); } } }, h('span', { class: 'arunit', 'aria-hidden': 'true' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : u ? UNITS[u].icon : '🏠'), h('b', null, name)); };
  screen('play arena', h('div', { class: 'arbody anyfighter', style: hall() },
    h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, '🎭 Any fighter', speaker(() => `Any fighter. ${lead}`)), h('button', { type: 'button', class: 'quiet arback', on: { click: () => arenaScreen(ctx) } }, '◀ Practice arena')),
    h('p', { class: 'lead' }, lead),
    h('div', { class: 'anygrid', role: 'radiogroup', 'aria-label': 'Pick your fighter' }, card(undefined), ...FIGHTERS.map((u) => card(u)))));
}
/** What practice is paid in: the drums' trophies and the arena's own [Sean 12/31, 2:29 AM: "just trophies and quick access to practice"]. */
const prizes = (r: Realm) => TROPHIES.filter((t) => (['arena', 'drums', 'perfect'] as ShelfId[]).includes(t.shelf) && shown(r, t));
function shelfScreen(ctx: ArenaCtx): void {
  const r = ctx.realm(), all = prizes(r);
  screen('play arena trophies', h('div', { class: 'arbody arshelf', style: hall() },
    h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, '🏆 Drums and arena', speaker(() => all.map((t) => trophyWords(r, t)).join(' '))), h('button', { type: 'button', class: 'quiet arback', on: { click: () => arenaScreen(ctx) } }, '◀ Practice arena')),
    r.arena?.any ? null : h('p', { class: 'lead' }, '🎭 Earn every arena trophy, and any unit can be your fighter here. Even a Fire Wyrm!'),
    h('div', { class: 'trophygrid' }, ...all.map((t) => trophyCard(r, t)))));
}
function play(ctx: ArenaCtx, g: ArenaGame): void { ({ jam: () => void jam(ctx), battle: () => battle(ctx), potion: () => potions(ctx), stall: () => stall(ctx), pins: () => pins(ctx) })[g](); }

/* ---------------------------------------------------------------- my facts */

/** The whole table, 0 × 0 to 10 × 10: tap a square to see its fact and what helps. The student's own page: no counts of misses, and nobody else's numbers. */
function factsScreen(ctx: ArenaCtx, at?: [number, number]): void {
  const l = ctx.realm().facts, nums = Array.from({ length: TOP + 1 }, (_, k) => k), says = h('div', { class: 'myfact', role: 'status' });
  const SAYS = { both: 'It comes back right away, turned around, too.', steady: 'It comes back right away. Next: turning it around.', coming: 'Almost: the last number is hidden now.', echo: 'You’re learning its beat.', new: 'You haven’t met this one yet.' };
  const show = (a: number, b: number): void => {
    const s = factState(l, keyOf(a, b)), p = a * b, words = `${a} × ${b} = ${p}`, turned = a && s === 'both' ? `${p} ÷ ${a} = ${b}` : '';
    says.replaceChildren(h('b', { class: 'big' }, words), turned ? h('b', null, turned) : '', h('p', { class: `fg-${s}` }, `${FACT_MARK[s]} ${SAYS[s]}`.trim()), h('p', null, helper(a, b)), speaker(() => `${words}. ${turned ? `${turned}. ` : ''}${SAYS[s]} ${helper(a, b)}`, 'Read this aloud'));
    document.querySelectorAll('.mygrid button.sel').forEach((x) => x.classList.remove('sel'));
    document.querySelectorAll(`.mygrid button[data-key="${keyOf(a, b)}"]`).forEach((x) => x.classList.add('sel'));
  };
  const cell = (a: number, b: number) => { const s = factState(l, keyOf(a, b)); return h('button', { type: 'button', class: `fg-${s}`, 'data-key': keyOf(a, b), 'data-at': `${a},${b}`, tabindex: a || b ? '-1' : '0', 'aria-label': `${a} × ${b} = ${a * b}. ${SAYS[s]}`, on: { click: () => show(a, b), keydown: (e: Event) => {
    const d = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, number[]>)[(e as KeyboardEvent).key]; if (!d) return; e.preventDefault();
    const to = document.querySelector<HTMLButtonElement>(`.mygrid button[data-at="${a + d[0]},${b + d[1]}"]`); if (!to) return; (e.currentTarget as HTMLElement).tabIndex = -1; to.tabIndex = 0; to.focus(); show(a + d[0], b + d[1]); } } }, String(a * b), FACT_MARK[s] ? h('i', { 'aria-hidden': 'true' }, FACT_MARK[s]) : null); };
  const lead = `${factsGot(l)} of ${TABLE} facts come back right away.`;
  screen('play arena', h('div', { class: 'arbody myfacts', style: hall() },
    h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, '📋 My facts', speaker(() => `My facts. ${lead} Tap a square to see what helps.`)), h('button', { type: 'button', class: 'quiet arback', on: { click: () => arenaScreen(ctx) } }, '◀ Practice arena')),
    h('div', { class: 'mycols' },
      h('div', { class: 'mygrid', role: 'group', 'aria-label': 'Multiplication table, 0 to 10' }, h('span', null, '×'), ...nums.map((n) => h('span', null, String(n))), ...nums.flatMap((a) => [h('span', null, String(a)), ...nums.map((b) => cell(a, b))])),
      h('div', { class: 'myside' }, h('p', { class: 'mylead' }, lead), says, h('p', { class: 'fkey' }, h('span', { class: 'fg-both' }, '✓÷ both ways'), h('span', { class: 'fg-steady' }, '✓ right away'), h('span', { class: 'fg-coming' }, '◆ almost'), h('span', { class: 'fg-echo' }, '○ learning')),
        h('button', { type: 'button', class: 'go', on: { click: () => play(ctx, 'jam') } }, '🥁 Drum jam')))));
  const first = at ?? ((k) => (k ? (k.split('x').map(Number) as [number, number]) : [3, 4] as [number, number]))(l?.last.at(-1));
  show(...first);
}

/** The end of a round: what happened, and what's next. */
function over(ctx: ArenaCtx, g: ArenaGame, lines: string[], more: (HTMLElement | null)[] = []): void {
  const won = waitingTrophies(ctx.realm()).slice(0, 3);
  if (!ctx.realm().arena?.any && arenaDone(ctx.realm())) { ctx.commit({ ...ctx.realm(), arena: { ...(ctx.realm().arena ?? newArena()), any: true } }); lines = [...lines, '🎭 That’s every arena trophy! Now any unit can be your fighter here, even a Fire Wyrm.']; }
  if (won.length) { ctx.commit(popped(ctx.realm(), won.map((t) => t.id))); trophyBells(); }
  const cups = won.map((t) => h('p', { class: 'arwon', 'data-trophy': t.id }, cup(t.shelf, t.icon), h('span', null, h('b', null, `Trophy: ${t.name}`), h('br'), saysOf(ctx.realm(), t).did)));
  const again = h('button', { type: 'button', class: 'go big again', on: { click: () => play(ctx, g) } }, '▶ Play again');
  screen('play arena arover', h('div', { class: 'arbody', style: hall() }, h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, `${ARENA[g].icon} ${ARENA[g].name}`, speaker(() => [...lines, ...won.map((t) => `Trophy! ${t.name.replace(/[!?.]$/, '')}. ${saysOf(ctx.realm(), t).did}`)].join(' ')))),
    h('div', { class: 'arend' }, face(ctx, g), h('div', { class: 'arsaid' }, ...lines.map((x, k) => h('p', { class: k ? '' : 'big' }, x)), cups.length ? h('div', { class: 'arcups' }, ...cups) : null, ...more)),
    h('div', { class: 'actions' }, again, h('button', { type: 'button', class: 'quiet big', on: { click: () => arenaScreen(ctx) } }, '◀ Practice arena'))));
  const said = document.querySelector('.arsaid'); if (said && said.scrollHeight > said.clientHeight + 2) said.classList.add('tight'); // three trophies, three facts and what wins it
  setTimeout(() => again.focus(), 0);
}
/** Facts missed this round, each with the fact that helps. Three at most. */
const toRemember = (missed: FactCard[]): HTMLElement | null => (missed.length ? h('div', { class: 'arhelp' }, h('b', null, 'To remember them:'), h('ul', null, ...missed.slice(0, 3).map((c) => h('li', null, h('b', null, `${factText(c)}: `), factHelp(c))))) : null);
const stars = (log: FactLog, had: number): string[] => log.steps.slice(had).map((_, k) => `⭐ ${stepWords(had + k + 1)} A gift is waiting on Look What I Can Do.`);

/* ---------------------------------------------------------------- the drum jam */

const BIG = 2.5, FLOOR = 346; // how big the two stand, and where, in the stage's pixels
/**
 * Facts in a row, as many as the level has, played as a bout (arena.ts's `Bout`, boutview.ts): the drums do the same as in a battle, every right number is a
 * hit, and a miss lets the other side hit back. Some of the facts are the other side's (M5b, block.ts): it plays the numbers, and the student can finish
 * them to block. After the last one, whoever has won finishes it.
 */
async function jam(ctx: ArenaCtx): Promise<void> {
  const seed = fresh(), still = lessMotion(), lv = level(ctx), L = RANKS[lv - 1], unit = fighterAt(ctx.realm(), ctx.ruler, lv), foe = L.foes[seed % L.foes.length];
  const player = (u: UnitId, x: number, dir: 1 | -1): Side => { const f = fighter(u, { big: BIG, dir, still, cls: 'jamunit' }); f.el.style.cssText = `left:${x}px;top:${FLOOR}px`; return { unit: u, f, x, dir }; };
  const me = player(unit, 360, 1), them = player(foe, 640, -1), chest = FLOOR - 84;
  let facts = ctx.realm().facts ?? newFacts(), stopped = false, track: ReturnType<typeof openTrack> | null = null, bout = startBout(lv), attacks = 0, blocked = 0, blocks = L.blocks, lastFact = '';
  const had = facts.steps.length, outs: Outcome[] = [], missed: FactCard[] = [], own = ctx.realm().teacher.pace === 'own';
  const stop = h('button', { type: 'button', class: 'quiet jamstop', on: { click: () => { stopped = true; track?.close(); if (!track) finish(); } } }, '■ Stop');
  const bars = boutBars(unit, foe, `Level ${lv}`, stop), box = h('div', { class: `jambox ${still ? 'still' : ''}`, style: `background-image:url("${ground() ?? ''}")` }, bars.el, them.f.el, me.f.el);
  bars.set(bout);
  screen('play arena arjam', box);
  hush(true);
  const save = () => ctx.commit({ ...ctx.realm(), facts }), name = (u: UnitId) => UNITS[u].name;
  let ended = false;
  function finish(): void {
    if (ended) return;
    ended = true; hush(false);
    if (!box.isConnected) return;
    if (!outs.length) { arenaScreen(ctx); return; }
    const right = outs.filter((x) => x === 'on' || x === 'off').length, on = outs.filter((x) => x === 'on').length, a = ctx.realm().arena, records = own ? { right: a?.best[lv - 1][1] ?? 0, on: 0 } : { right: bestRight(a, lv), on: a?.best[lv - 1][0] ?? 0 }, whole = outs.length === L.facts, won = whole && wonBout(bout), was = ctx.realm().arena?.top ?? 0;
    ctx.commit(noteRound(ctx.realm(), 'jam', today(), whole ? { level: lv, right, on, own, won } : undefined));
    const clear = won && was < lv && lv < 4 && !ctx.realm().arena?.any ? [`⭐ That’s level ${lv}! The ${name(unitAt(ctx.ruler, (lv + 1) as Rank))} is next.`] : [];
    over(ctx, 'jam', [...(!whole ? [] : [won ? `🏆 Your ${name(unit)} won the bout!` : `The ${name(foe)} won this bout, and everyone shook hands.`]), jamWords(outs, own, records, whole), ...(whole && !won ? [boutTakes(bout, own)] : []), ...clear, ...stars(facts, had)], [toRemember(missed)]);
  }
  await wait(still ? 0 : 250);
  if (box.isConnected && !stopped) { shout(box, `${name(unit)} and ${name(foe)}!`, '', 1300); await wait(still ? 700 : 1000); }
  const landing = still ? 0 : RIFF.ms * RIFF.lands;
  /** One fact is over: it goes in the record, and somebody takes a hit. */
  const count = (card: FactCard, j: Judged, strong: boolean): { star: boolean } => {
    const was = facts.steps.length;
    facts = recordFact(facts, card, j.out, { at: j.at, own, day: ctx.realm().day, power: strong });
    if (!own) facts = settleLag(facts, j);
    facts = markSteps(facts, Date.now()); save();
    outs.push(j.out); attacks++; bout = strikeBout(bout, j.out); lastFact = factText(card);
    const now = bout;
    if (j.out === 'on' || j.out === 'off') { cue(j.out === 'on' ? 'onbeat' : 'offbeat'); setTimeout(() => { if (!box.isConnected) return; bars.set(now); if (j.out === 'on') quake(box, still, 3); if (now.run > 1) shout(box, `${now.run}-hit combo!`, 'combo', 900); }, landing + 60); }
    return { star: facts.steps.length > was };
  };
  let charged = null as Power | null; // the last fact's, still held
  /** The other side's turn (M5b): it plays the numbers and winds up, and the student can finish the fact to block. */
  const foes = async (card: FactCard, s: number): Promise<void> => {
    const beats = blockBeats({ level: L.beat }, card, s, own), fresh = newToBlocks(facts), last = beats.notes.length - 1, turn = (outs.length % 3) as Drum;
    const strikes = (drum: Drum, reach: number) => { them.f.riff(drum, 4.2); swingSound(foe, 'melee'); setTimeout(() => { if (!box.isConnected) return; slashAt(box, drum, me.x + 26, chest, -1, ''); if (reach) { me.f.hurt(reach); hitSound(unit, null, false); } }, landing); };
    me.f.guard('ready');
    track = openTrack(box, { beats, own, lag: facts.lag, still, block: { foe, waits: own || fresh }, hint: fresh ? 'Their turn! When the answers show up, hit the right one to block.' : null, onHit: (k, drum) => { if (k < last) strikes(drum, 0); }, onCharge: (ms) => them.f.charge(ms) });
    const out = (await track.play())[0].out;
    if (stopped || !box.isConnected) return;
    facts = noteBlock(facts, card, out); save(); outs.push(out); blocked++; bout = strikeBout(bout, out, true); lastFact = factText(card);
    const now = bout, right = out === 'on' || out === 'off';
    if (right) {
      cue(out === 'on' ? 'onbeat' : 'offbeat'); strikes(turn, 0); setTimeout(() => { if (box.isConnected) { me.f.guard('held', out === 'on' ? undefined : 600); hitSound(foe, null, false); shout(box, out === 'on' ? 'Countered!' : 'Blocked!', 'combo', 900); } }, landing);
      if (out === 'on') setTimeout(() => { if (!box.isConnected) return; me.f.guard('back', 620); swingSound(unit, 'melee'); slashAt(box, 2, them.x - 26, chest, 1, ''); them.f.hurt(0.8); quake(box, still, 4); bars.set(now); }, landing + (still ? 0 : 240));
      track.say(out === 'on' ? 'good' : 'ok', out === 'on' ? '🛡️ A perfect block, and you hit back!' : '🛡️ Blocked!', out === 'on' ? undefined : 'On the beat, you hit back, too.');
    } else {
      strikes(turn, 0.7); setTimeout(() => { if (box.isConnected) { factFlash(box, factText(card)); quake(box, still, 4); bars.set(now); } }, landing);
      track.say(out === 'flub' ? 'oops' : 'plain', 'The hit lands.', out === 'flub' ? factHelp(card) : undefined);
      if (out === 'flub') { missed.push(card); track.replay(); }
    }
    await wait(right ? 1200 : out === 'flub' ? 3300 : 1500);
    track.close(); track = null; me.f.pose('stand'); them.f.pose('stand');
    if (outs.length < L.facts) await wait(240);
  };
  for (let n = 0; outs.length < L.facts && !stopped && box.isConnected; n++) {
    const s = (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0, theirs = blocks - blocked, left = L.facts - outs.length - theirs, three = !own && left >= 3 && stringNext(L.beat, s, 50) ? stringOf(facts, s) : [], final = left <= Math.max(1, three.length), beats = three.length ? stringBeats({ level: L.beat }, three, s) : beatsFor({ level: L.beat }, factCard(facts, s, final ? weakest(facts) : undefined), s, own, final), combo = beats.cards.length > 1;
    if (theirs && (final || foesTurn(lv, attacks, blocked))) { const card = blockCard(facts, s); if (card) await foes(card, s); else blocks = blocked; continue; } // too few facts to block with yet: it's one more for the student
    let star = false, blow: Power | null = null; const strong = combo || final; // a power fact, the one they miss most: the end of a string, and the last one of the bout
    track = openTrack(box, { beats, own, lag: facts.lag, still, hint: Object.keys(facts.by).length ? null : own ? 'Hit the numbers in order: A, W, D, or tap. Take all the time you want.' : 'Listen… then hit each number at the ring: A, W, D, or tap. It waits for you.',
      onHit: (_k, drum) => { // one of its three attacks, as on the battlefield, and it lands
        me.f.riff(drum, 4.2); swingSound(unit, 'melee');
        setTimeout(() => { if (box.isConnected) { slashAt(box, drum, them.x - 26, chest, 1, ''); them.f.hurt(0.2); } }, landing);
      },
      onCharge: (ms) => me.f.charge(ms), ...(strong ? { power: (ms: number) => { blow = power(document.getElementById('stage')!, { unit, foe, still, below: topOf(track!.el) - 6 }); blow.charge(ms); } } : {}),
      onRight: (i, j) => { star = count(beats.cards[i], j, strong && i === beats.cards.length - 1).star || star; } });
    const js = await track.play(), j = js.at(-1)!, card = beats.cards[js.length - 1];
    if (stopped || !box.isConnected || j.out === 'pass') break;
    const big = blow as Power | null, ends = final && outs.length + (j.out === 'flub' ? 1 : 0) >= L.facts;
    if (big && j.out !== 'flub' && !(ends && wonBout(bout))) { if (ends) big.close(); else { await wait(still ? 0 : 140); await big.release(factText(beats.cards.at(-1)!), combo ? `${beats.cards.length}-fact combo!` : ''); if (stopped || !box.isConnected) break; } } else if (big && j.out === 'flub') big.fizzle();
    const forgot = j.out === 'flub' && card.mode === 'recall' && j.at === 2;
    if (j.out !== 'flub') {
      const all = together(js).out === 'on';
      if (all && combo) { facts = { ...facts, strings: (facts.strings ?? 0) + 1 }; save(); }
      track.say(all ? 'good' : 'ok', combo ? (all ? '🎵 The whole combo, on the beat!' : '🎵 The whole combo!') : own ? '🎵 Right numbers' : all ? '🎵 On the beat: a big hit!' : '🎵 Right numbers: a hit', star ? `⭐ ${stepWords(facts.steps.length)} 🎁` : undefined);
      if (j.out === 'on') setTimeout(() => me.f.pose('cheer'), 480);
    } else { // the other side takes its turn
      count(card, j, strong && js.length === beats.cards.length); cue('flub'); if (forgot) { missed.push(card); setTimeout(() => track?.replay(), 0); }
      const turn = (n % 3) as Drum;
      track.say('oops', factText(card), forgot ? factHelp(card) : `The beat goes ${beats.notes.filter((_, k) => beats.part[k] === js.length - 1).map((x) => x.say).join(' ')}.`);
      them.f.riff(turn, 4.2); swingSound(foe, 'melee');
      setTimeout(() => { if (!box.isConnected) return; slashAt(box, turn, me.x + 26, chest, -1, ''); me.f.hurt(0.7); hitSound(unit, null, false); bars.set(bout); }, landing);
    }
    if (big?.on && ends) charged = big; // and straight on to the finish
    await wait(charged ? 350 : forgot ? 3600 : j.out === 'flub' ? 1900 : star ? 2400 : 900);
    track.close(); track = null; me.f.pose('stand'); them.f.pose('stand');
    if (outs.length < L.facts) await wait(240);
  }
  if (!stopped && box.isConnected && outs.length === L.facts) {
    stop.hidden = true; const won = wonBout(bout), [w, l] = won ? [me, them] : [them, me];
    setTimeout(() => { if (box.isConnected) bars.out(won ? 'foe' : 'me'); }, still ? 1200 : 2600);
    await finishBout(box, w, l, still, won ? `Your ${name(unit)} wins!` : `The ${name(foe)} wins!`, lastFact, won ? charged : null);
  }
  finish();
}

/* ---------------------------------------------------------------- a practice battle */

function battle(ctx: ArenaCtx): void {
  const seed = fresh(), r = ctx.realm(), { army, monster } = practiceFight(fighterAt(r, ctx.ruler, level(ctx)), level(ctx), seed), before = r.facts ?? newFacts();
  playMusic('battle');
  fightScreen({
    start: startFight({ seed, army, monster, fights: () => true, skill: rulerSkill(ctx.ruler) }), ruler: ctx.ruler, foeName: `the pretend ${UNITS[monster.unit].plural}`, field: fieldFor(monster, 'grass'), canWait: isOpen(r, 'tactics'),
    rhythm: { facts: before, pace: r.teacher.pace, seed, day: r.day, level: RANKS[level(ctx) - 1].beat, save: (facts) => ctx.commit({ ...ctx.realm(), facts }) },
    done: (f) => {
      const now = ctx.realm().facts ?? before, own = now.own[0] - before.own[0], on = now.beat[0] - before.beat[0], off = now.beat[1] - before.beat[1], flubs = now.beat[2] + now.own[1] - before.beat[2] - before.own[1], right = own + on + off;
      ctx.commit(noteRound(ctx.realm(), 'battle', today()));
      over(ctx, 'battle', [f.over === 'won' ? 'Your soldiers won the practice battle.' : f.over === 'lost' ? 'The pretend monsters won this one. Everyone shakes hands.' : 'You called it off. Everyone shakes hands.',
        right + flubs ? `You played ${plural(right + flubs, 'fact', 'facts')}: ${right} right${on + off ? `, and ${on} on the beat` : ''}.` : 'No facts this time: play an attack by hand to bring out the drums.', ...stars(now, before.steps.length)]);
    },
  });
}

/* ---------------------------------------------------------------- potions, orders and pins */

/** A round's own bar: which one this is, and the way out. The potion room and the stall have their names on bars of their own. */
const rail = (ctx: ArenaCtx, g: ArenaGame, k: number, n: number): HTMLElement => h('div', { class: 'arrail' }, h('b', null, g === 'pins' ? `${ARENA[g].icon} ${ARENA[g].name}` : '🏟️ Practice arena'), h('span', { class: 'jamdots' }, ...Array.from({ length: n }, (_, i) => h('i', { class: i < k ? 'on' : i === k ? 'now' : '' }))), h('button', { type: 'button', class: 'quiet jamstop', on: { click: () => arenaScreen(ctx) } }, '■ Stop'));

function potions(ctx: ArenaCtx, k = 0, good = 0, ups: string[] = []): void {
  if (k >= POTIONS_A_ROUND) { ctx.commit(noteRound(ctx.realm(), 'potion', today())); over(ctx, 'potion', [`${good} of ${POTIONS_A_ROUND} stories read right the first time.`, ...ups]); return; }
  playMusic('lore');
  const r = ctx.realm(), packs = ctx.packs(), base = fresh();
  for (let i = 0; i < 60; i++) {
    const seed = (base + i * 7919) >>> 0, c = castingAsk({ ...r, seed }, k, packs), tale = c.brew && planOf(c.problem, undefined, c.words?.(c.problem)), ask = tale && askPlan(tale, planRung(r, packs), seed, true);
    if (!ask || !c.brew) continue;
    let line = '', first = false;
    const board = brewBoard(ask, c.brew, { misses: 0, note: () => undefined, extra: null, on: k < POTIONS_A_ROUND - 1 ? 'Next potion ▶' : 'Done ▶',
      built: (b) => { const s = recordPlan(ctx.realm(), ask, b, packs); first = !b.pickMisses && !b.spotMisses && !b.shown; line = s.line; ctx.commit(s.realm); return line; },
      done: () => potions(ctx, k + 1, good + (first ? 1 : 0), line ? [...ups, `⭐ ${line}`] : ups) });
    screen('play cardscreen arpotion', rail(ctx, 'potion', k, POTIONS_A_ROUND), h('div', { class: 'cardwrap2 brewing' }, board.el));
    setTimeout(() => board.focus(), 0);
    return;
  }
  arenaScreen(ctx);
}

function stall(ctx: ArenaCtx): void {
  const packs = ctx.packs(), c = cartsToday({ ...ctx.realm(), seed: fresh() }, packs), hook = testHook();
  if (hook) hook.carts = c.orders.map((x) => x.kind);
  const board = cartBoard(c, { people: ctx.ruler.people, title: h('h2', { class: 'cardhead' }, '🛞 Hank’s stall'), face: courtPortrait('hank', 62, 'Honest Hank'), extra: () => null, done: (misses, fixed) => {
    const x = practiceCarts(ctx.realm(), c.step, misses, packs), said = [misses ? 'All three orders are in their trays.' : 'All three orders are in the right trays, the first time.', ...(x.line ? [`⭐ ${x.line}`] : [])];
    ctx.commit(noteRound(x.realm, 'stall', today()));
    const go = h('button', { class: 'go big cartgo', type: 'button', on: { click: () => over(ctx, 'stall', said) } }, 'Done ▶');
    setTimeout(() => go.focus(), 0);
    return h('div', { class: 'cartend' }, h('p', { class: 'goldplan' }, '🛞 ', [fixed, said[0]].filter(Boolean).join(' ')), go);
  } });
  screen('play cartscreen arcart', rail(ctx, 'stall', 0, 0), board.el);
  setTimeout(() => board.focus(), 0);
}

function pins(ctx: ArenaCtx, k = 0, green = 0, bulls = 0): void {
  if (k >= PINS_A_ROUND) { ctx.commit(noteRound(ctx.realm(), 'pins', today())); over(ctx, 'pins', [`${green} of ${PINS_A_ROUND} in the green${bulls ? `, and ${plural(bulls, 'bull’s-eye', 'bull’s-eyes')}` : ''}.`]); return; }
  playMusic('map');
  const r = ctx.realm(), packs = ctx.packs(), open = openSkills(packs), seed = fresh(), skills = leastPracticed(r, (['cmp', 'round', 'fest'] as const).filter((s) => open.includes(s)), seed & 0xffff);
  let line: PinLine | null = null;
  for (let i = 0; i < 80 && !line; i++) { const s = skills[(k + i) % skills.length]; line = pinLine(generate(s, rungFor(r, s, packs), (seed + i * 104729) >>> 0)); }
  if (!line) { arenaScreen(ctx); return; }
  const l = line, body = h('div', { class: 'arpins pinning' }), board = pinBoard(l, { note: 'Best guess. Then the real spot shows.', done: (ats) => {
    const was = ctx.realm(), done = settlePins(was, ctx.ruler, l, ats).realm.pins!; // counted, and not paid
    ctx.commit({ ...was, pins: done });
    const hit = pinCloseAll(l, ats), says = pinLines(l, ats), next = h('button', { type: 'button', class: 'go big', on: { click: () => pins(ctx, k + 1, green + (hit.green ? 1 : 0), bulls + (hit.bull ? 1 : 0)) } }, k < PINS_A_ROUND - 1 ? 'Next one ▶' : 'Done ▶');
    body.replaceChildren(pinFigure(l, ats), h('div', { class: 'arpinsaid', role: 'status' }, ...says.map((x) => h('p', null, x))), h('div', { class: 'cardbtns' }, next, speaker(() => says.join(' '), 'Read this aloud')));
    pinCheer(l, ats);
    setTimeout(() => next.focus(), 0);
  } });
  body.append(board.el);
  screen('play arena arpinscreen', rail(ctx, 'pins', k, PINS_A_ROUND), body);
  setTimeout(() => board.focus(), 0);
}
const pinCloseAll = (l: PinLine, ats: number[]): { green: boolean; bull: boolean } => ({ green: allClose(l, ats) && !wrongOrder(l, ats), bull: allBull(l, ats) });
