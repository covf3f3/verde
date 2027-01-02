/**
 * Verde · the practice arena's screens (M5; arena.ts has the rules): the lobby, the drum jam, and the realm's own battle, potion room, stall and number
 * line, each on its own with nothing at stake. Everything is saved as it's played, so stopping loses nothing.
 */
import { h } from './dom';
import { screen, speaker, testHook } from './ui';
import type { RulerChoice } from './data';
import type { Realm } from './realm';
import { ARENA, FIGHTERS, PINS_A_ROUND, POTIONS_A_ROUND, RANKS, arenaGames, boutTakes, farOf, riposteBout, TIERS, tierOf, strikeBout, wonBout, fighterAt, newArena, noteLevel, noteRound, pickFighter, pickLevel, practiceCarts, practiceFight, runWords, unitAt, type ArenaGame, type Bout, type Rank } from './arena';
import { CHALLENGERS, levelAt, meet, startsFor } from './challengers';
import { FACT_MARK, TABLE, TOP, divides, factState, firstTurn, keyOf, helper, factHelp, factText, factsGot, markSteps, newFacts, recordFact, stepWords, type Drum, type FactCard, type FactLog, type Outcome } from './facts';
import { power, topOf, type Power } from './ultimate';
import { endingOf } from './finishers';
import { foesNote, lastOf, lineBeats, settleLag, type Judged } from './beat';
import { factFlash, fighter, openTrack, slashAt } from './beatview';
import { newToBlocks, noteBack, noteBlock } from './block';
import { coachFor, noteTaught } from './coach';
import { lineUp } from './lineup';
import { POINTS, flashOf, keepScore, newTally, points, scoreOf, scoreWords, tallyUp } from './score';
import { popMath, boutBars, finishBout, flurryAt, quake, scoreCard, shout, type Side } from './boutview';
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
import { BED, hush, nextBattle, playMusic } from './music';
import { musicButton } from './soundpanel';
import { trophyBells } from './sound';
import { TROPHIES, arenaDone, hasTrophy, popped, saysOf, shown, waitingTrophies, type ShelfId } from './trophies';
import { cup, trophyCard, trophyWords } from './trophyview';
import { lessMotion } from './mapview';
import { arenaDrums } from './drumtime';

export interface ArenaCtx {
  realm(): Realm; ruler: RulerChoice; packs(): string[]; commit(r: Realm): void;
  /** Out of the arena, and what the button says. */
  back: () => void; backTo: string;
  /** A round is over: a class that gets numbers by itself can have them now, because a visit that's all arena has no problems and no End Day to send them (M5h). */
  round?: () => void;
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

/** The four fighters, weakest first. Any of them can take on the drum jam's challengers; in a practice battle, a stronger one meets stronger monsters. */
function fighters(ctx: ArenaCtx): HTMLElement {
  const r = ctx.realm(), on = level(ctx);
  return h('div', { class: 'arranks', role: 'radiogroup', 'aria-label': 'Pick your fighter.' }, ...RANKS.map((_, k) => {
    const lv = (k + 1) as Rank, u = fighterAt(r, ctx.ruler, lv), fr = unitFrame(u, 'stand'), battles = `Battles: level ${lv}`;
    return h('button', { type: 'button', role: 'radio', class: 'arrank', 'data-level': String(lv), 'aria-checked': lv === on ? 'true' : 'false', 'aria-label': `${UNITS[u].name}. ${battles}.`, on: { click: () => { ctx.commit(pickLevel(ctx.realm(), lv)); arenaScreen(ctx); document.querySelector<HTMLButtonElement>(`.arrank[data-level="${lv}"]`)?.focus(); } } },
      h('span', { class: 'arunit', 'aria-hidden': 'true' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : UNITS[u].icon),
      h('span', { class: 'arwho' }, h('b', null, UNITS[u].name), h('small', null, battles)));
  }));
}

export function arenaScreen(ctx: ArenaCtx, note = ''): void {
  playMusic('map');
  const r = ctx.realm(), games = arenaGames(r), drums = games.includes('jam'), lead = 'Play anything, any time. It’s all practice: no gold, no days, nobody gets hurt.';
  const cards = games.map((g) => { const a = ARENA[g], n = r.arena?.n[g] ?? 0;
    return h('button', { type: 'button', class: `arcard ${g}`, 'data-game': g, 'aria-label': `${a.name}. ${a.what}${n ? ` Played ${plural(n, 'time', 'times')}.` : ''}`, on: { click: () => play(ctx, g) } },
      face(ctx, g), h('b', null, `${a.icon} ${a.name}`), h('span', null, a.what), h('small', null, g === 'jam' ? (farOf(r.arena) ? `Farthest: level ${farOf(r.arena)}${r.arena?.high?.[0] ? `\nBest: ${points(r.arena.high[0])}` : ''}` : n ? `Played ${plural(n, 'time', 'times')}` : '') : [g === 'battle' ? `Level ${level(ctx)}` : '', n ? `Played ${plural(n, 'time', 'times')}` : ''].filter(Boolean).join(' · '))); });
  screen('play arena', h('div', { class: `arbody ${drums ? '' : 'nodrums'}`, style: hall() },
    h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, '🏟️ Practice arena', speaker(() => `Practice arena. ${lead} ${drums ? 'Pick your fighter for the drums. ' : ''}${games.map((g) => `${ARENA[g].name}. ${ARENA[g].what}`).join(' ')}`)), h('div', { class: 'arside' }, musicButton(), h('button', { type: 'button', class: 'quiet arback', on: { click: () => ctx.back() } }, ctx.backTo))),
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
function play(ctx: ArenaCtx, g: ArenaGame): void { ({ jam: () => jam(ctx), battle: () => battle(ctx), potion: () => potions(ctx), stall: () => stall(ctx), pins: () => pins(ctx) })[g](); }

/* ---------------------------------------------------------------- my facts */

/** The whole table, 0 × 0 to 10 × 10: tap a square to see its fact and what helps. The student's own page: no counts of misses, and nobody else's numbers. */
function factsScreen(ctx: ArenaCtx, at?: [number, number]): void {
  const l = ctx.realm().facts, turns = !!l && divides(l), nums = Array.from({ length: TOP + 1 }, (_, k) => k), says = h('div', { class: 'myfact', role: 'status' });
  const SAYS = { both: 'It comes back right away, turned around, too.', steady: turns ? 'It comes back right away. Next: turning it around.' : 'It comes back right away.', coming: 'Almost: the last number is hidden now.', echo: 'You’re learning its beat.', new: 'You haven’t met this one yet.' };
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
      h('div', { class: 'myside' }, h('p', { class: 'mylead' }, lead), says, h('p', { class: 'fkey' }, turns ? h('span', { class: 'fg-both' }, '✓÷ both ways') : null, h('span', { class: 'fg-steady' }, '✓ right away'), h('span', { class: 'fg-coming' }, '◆ almost'), h('span', { class: 'fg-echo' }, '○ learning')),
        h('button', { type: 'button', class: 'go', on: { click: () => play(ctx, 'jam') } }, '🥁 Drum jam')))));
  const first = at ?? ((k) => (k ? (k.split('x').map(Number) as [number, number]) : [3, 4] as [number, number]))(l?.last.at(-1));
  show(...first);
}

/** The end of a round: what happened, and what's next. */
function over(ctx: ArenaCtx, g: ArenaGame, lines: string[], more: (HTMLElement | null)[] = [], card: HTMLElement | null = null, aloud = ''): void { // aloud: the score, read out. card: a jam's score, where the picture goes
  const won = waitingTrophies(ctx.realm()).slice(0, 3);
  if (!ctx.realm().arena?.any && arenaDone(ctx.realm())) { ctx.commit({ ...ctx.realm(), arena: { ...(ctx.realm().arena ?? newArena()), any: true } }); lines = [...lines, '🎭 That’s every arena trophy! Now any unit can be your fighter here, even a Fire Wyrm.']; }
  if (won.length) { ctx.commit(popped(ctx.realm(), won.map((t) => t.id))); trophyBells(); }
  const cups = won.map((t) => h('p', { class: 'arwon', 'data-trophy': t.id }, cup(t.shelf, t.icon), h('span', null, h('b', null, `Trophy: ${t.name}`), h('br'), saysOf(ctx.realm(), t).did)));
  const again = h('button', { type: 'button', class: 'go big again', on: { click: () => play(ctx, g) } }, '▶ Play again');
  screen('play arena arover', h('div', { class: 'arbody', style: hall() }, h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, `${ARENA[g].icon} ${ARENA[g].name}`, speaker(() => [...lines, aloud, ...won.map((t) => `Trophy! ${t.name.replace(/[!?.]$/, '')}. ${saysOf(ctx.realm(), t).did}`)].join(' ')))),
    h('div', { class: `arend ${card ? 'scored' : ''}` }, card ?? face(ctx, g), h('div', { class: 'arsaid' }, ...lines.map((x, k) => h('p', { class: k ? '' : 'big' }, x)), cups.length ? h('div', { class: 'arcups' }, ...cups) : null, ...more)),
    h('div', { class: 'actions' }, again, h('button', { type: 'button', class: 'quiet big', on: { click: () => arenaScreen(ctx) } }, '◀ Practice arena'))));
  if (g === 'jam' || g === 'battle') arenaDrums(); // how it came out is part of it, and “Play again” is one tap away
  ctx.round?.();
  const said = document.querySelector('.arsaid'); if (said && said.scrollHeight > said.clientHeight + 2) said.classList.add('tight'); // three trophies, three facts and what wins it
  setTimeout(() => again.focus(), 0);
}
/** Facts missed this round, each with the fact that helps. Three at most. */
const toRemember = (missed: FactCard[]): HTMLElement | null => (missed.length ? h('div', { class: 'arhelp' }, h('b', null, 'To remember them:'), h('ul', null, ...missed.slice(0, 3).map((c) => h('li', null, h('b', null, `${factText(c)}: `), factHelp(c))))) : null);
const stars = (log: FactLog, had: number): string[] => log.steps.slice(had).map((_, k) => `⭐ ${stepWords(had + k + 1)} A gift is waiting on Look What I Can Do.`);

/* ---------------------------------------------------------------- the drum jam */

const BIG = 2.5, FLOOR = 346; // how big the two stand, and where, in the stage's pixels
/** 🥁 From the first challenger, or from a place the student has already fought their way to: the first one, and the last three. */
function jam(ctx: ArenaCtx): void {
  const all = startsFor(farOf(ctx.realm().arena)), starts = all.length > 4 ? [1, ...all.slice(-3)] : all;
  if (starts.length < 2) { void run(ctx, 1); return; }
  const lead = 'Where do you want to start? You’ve won your way to each of these.';
  screen('play arena', h('div', { class: 'arbody arstarts', style: hall() },
    h('div', { class: 'arhead' }, h('h2', { class: 'ribbon' }, '🥁 Drum jam', speaker(() => `Drum jam. ${lead} ${starts.map((n) => `Level ${n}: ${levelAt(n).name}.`).join(' ')}`)), h('button', { type: 'button', class: 'quiet arback', on: { click: () => arenaScreen(ctx) } }, '◀ Practice arena')),
    h('p', { class: 'lead' }, lead),
    h('div', { class: 'startgrid' }, ...starts.map((n) => { const L = levelAt(n), fr = unitFrame(L.foe, 'stand');
      return h('button', { type: 'button', class: `startcard ${L.lap ? 'champ' : ''}`, 'data-from': String(n), 'aria-label': `Start at level ${n}: ${L.name}`, on: { click: () => void run(ctx, n) } }, h('span', { class: 'arunit', 'aria-hidden': 'true' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : UNITS[L.foe].icon), h('b', null, `Level ${n}`), h('span', null, L.name)); }))));
  setTimeout(() => document.querySelector<HTMLButtonElement>('.startcard:last-child')?.focus(), 0);
}
/** The nine who take turns, on the sand while the next one comes in: the ones beaten this time round, the one who's here, and who's still to come, in shadow. */
const inLine = (n: number): HTMLElement => h('div', { class: 'inline9', 'aria-hidden': 'true' }, ...CHALLENGERS.map((u, k) => { const at = (n - 1) % 9, fr = unitFrame(u, 'stand'); return h('span', { class: k < at ? 'beat' : k === at ? 'here' : '' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : UNITS[u].icon); }));
/**
 * One run (M5e) [Sean 12/31, 8:46 PM: "a continuous arena kind of presentation where you take your unit up against progressively stronger units"]: a challenger, its
 * facts, the finish, and the next one is already hopping in. It ends with the first bout that gets away, or with Stop, and the score is for all of it. Each level is
 * challengers.ts's `levelAt`, and each bout arena.ts's `Bout`: the drums do the same as in a battle, every right number is a hit, and a miss lets the other side hit.
 *
 * **It's one rhythm, back and forth (M5b) [Sean 12/31, 3:46 PM]:** the student attacks, the other side answers with a fact of its own, and the student blocks it and
 * hits right back, all on one line with the beat never stopping (beat.ts's `lineBeats`). A miss of the student's own ends the line there, so there's time to see the
 * whole fact, and what was left of it is the next one. A hit that gets through ends nothing.
 */
async function run(ctx: ArenaCtx, from: number): Promise<void> {
  const seed = fresh(), still = lessMotion(), unit = fighterAt(ctx.realm(), ctx.ruler, level(ctx)), own = ownPace(ctx.realm()), farWas = farOf(ctx.realm().arena), name = UNITS[unit].name, chest = FLOOR - 84, landing = still ? 0 : RIFF.ms * RIFF.lands;
  const player = (u: UnitId, x: number, dir: 1 | -1, cls = ''): Side => { const f = fighter(u, { big: BIG, dir, still, cls: `jamunit ${cls}` }); f.el.style.cssText = `left:${x}px;top:${FLOOR}px`; return { unit: u, f, x, dir }; };
  let facts = ctx.realm().facts ?? newFacts(), stopped = false, ended = false, track: ReturnType<typeof openTrack> | null = null, tally = newTally(), lastFact = '', won = 0, playing = from, rank = 0, lastBout: Bout | null = null, lastFoe = '', turn = 0, star = false;
  const had = facts.steps.length, all: Outcome[] = [], missed: FactCard[] = [];
  const me = player(unit, 360, 1), stop = h('button', { type: 'button', class: 'quiet jamstop', on: { click: () => { stopped = true; track?.close(); if (!track) finish(); } } }, '■ Stop'), box = h('div', { class: `jambox ${still ? 'still' : ''}`, style: `background-image:url("${ground() ?? ''}")` }, me.f.el);
  const save = () => ctx.commit({ ...ctx.realm(), facts });
  screen('play arena arjam', box); arenaDrums();
  function finish(): void {
    if (ended) return;
    ended = true; hush(false);
    if (!box.isConnected) return;
    if (!all.length) { arenaScreen(ctx); return; }
    const score = scoreOf(tally, own), kept = keepScore(ctx.realm().arena?.high ?? [], score.total);
    ctx.commit(noteRound(ctx.realm(), 'jam', today(), score.total));
    const next = levelAt(won + 1);
    over(ctx, 'jam', [...runWords(won, farWas, all, own, stopped ? playing : 0), ...(lastBout && !stopped ? [boutTakes(lastBout, own, lastFoe)] : won ? [`Next in line: the ${next.name}, level ${next.n}.`] : []), ...stars(facts, had)], [toRemember(missed)], score.total ? scoreCard(score, rank, kept, still) : null, score.total ? scoreWords(score) : '');
  }
  let bars: ReturnType<typeof boutBars> | null = null;
  for (let n = from; n < 1000 && !stopped && box.isConnected; n++) {
    playing = n; const L = levelAt(n, own), them = player(L.foe, 640, -1, L.lap ? `champ lap${Math.min(3, L.lap)}` : ''), outs: Outcome[] = []; let bout = meet(L);
    const was = bars; bars = boutBars(unit, L.foe, `Level ${n}`, stop, L.name, scoreOf(tally).total); const now = bars;
    if (was) { was.el.replaceWith(now.el); was.rank.replaceWith(now.rank); } else box.prepend(now.el, now.rank);
    now.set(bout); box.append(them.f.el);
    if (!still) { them.f.el.animate([{ translate: '420px 0' }, { offset: 0.34, translate: '230px -44px' }, { offset: 0.5, translate: '170px 0' }, { offset: 0.8, translate: '20px -30px' }, { translate: '0 0' }], { duration: 720, easing: 'ease-in-out' }); setTimeout(() => { if (box.isConnected) { swingSound(L.foe, 'melee'); quake(box, still, 2 + Math.min(4, n / 3)); } }, 700); }
    nextBattle(); // everybody has music of their own, and it's loud while they walk in
    const row = inLine(n); box.querySelectorAll('.jshout').forEach((x) => x.remove()); box.append(row);
    await wait(still ? 250 : 760);
    if (!box.isConnected || stopped) break;
    shout(box, `Level ${n}`, 'big next', 1500, `${L.name}!`); await wait(still ? 1300 : 1500); row.remove();
    let points1 = null as (() => void) | null; const pay = () => { points1?.(); points1 = null; }; // a power fact's points, waiting for its move or its flurry to land
    /** One fact is over, the student's or the other side's: it goes in the record, the score goes up, and somebody takes a hit. */
    const count = (card: FactCard, j: Judged, x: { block?: boolean; back?: boolean; power?: boolean } = {}): void => {
      if (x.back) facts = noteBack(facts, card, j.out);
      else if (x.block) facts = noteBlock(facts, card, j.out);
      else {
        facts = recordFact(facts, card, j.out, { at: j.at, own, day: ctx.realm().day, power: x.power });
        if (!own) facts = settleLag(facts, j);
        const k = facts.steps.length; facts = markSteps(facts, Date.now()); if (facts.steps.length > k) star = true;
      }
      save(); if (!x.back) { outs.push(j.out); all.push(j.out); } lastFact = factText(card);
      const was = tierOf(bout.heat); bout = x.back ? riposteBout(bout, j.out) : strikeBout(bout, j.out, x.block);
      const at = bout, tier = tierOf(at.heat), up = tier > was; tally = tallyUp(tally, j.out, { ...x, tier });
      if (j.out !== 'on' && j.out !== 'off') { setTimeout(() => { if (box.isConnected) now.set(at); }, landing); return; }
      cue(j.out === 'on' ? 'onbeat' : 'offbeat');
      setTimeout(() => {
        if (!box.isConnected) return;
        now.set(at); if (j.out === 'on') quake(box, still, up ? 6 : 3);
        const word = up ? `${TIERS[tier].name}! ${TIERS[tier].says}` : x.back ? 'Riposte!' : x.block ? (j.out === 'on' ? 'Perfect block!' : 'Blocked!') : x.power ? 'Power fact!' : at.run > 1 ? `${at.run} ${own ? 'in a row' : 'on the beat'}!` : j.out === 'on' && !own ? 'On the beat!' : 'Right!';
        const flash = () => { if (!box.isConnected) return; const sum = scoreOf(tally).total; popMath(box, { word, ...flashOf(j.out, { ...x, tier }), tier, up }, still, () => { if (box.isConnected) now.score(sum); }); };
        if (x.power && j.out === 'on' && !still) points1 = flash; else flash(); // its big ending has the stage first, and its points are the most of all
      }, landing + 60);
    };
    /** The other side swings; `hurt`: and it lands. */
    const swing = (drum: Drum, hurt: boolean): void => { them.f.riff(drum, 4.2); swingSound(L.foe, 'melee'); setTimeout(() => { if (!box.isConnected) return; slashAt(box, drum, me.x + 26, chest, -1, ''); if (hurt) { me.f.hurt(0.7); hitSound(unit, null, false); } }, landing); };
    /** How one of its facts came out: it bounces off, and the riposte comes next (M5d), or it lands, and the whole fact flashes. The beat goes on. */
    const theirs = (card: FactCard, j: Judged): void => {
      const drum = (outs.length % 3) as Drum;
      count(card, j, { block: true });
      if (j.out === 'on' || j.out === 'off') {
        swing(drum, false); setTimeout(() => { if (box.isConnected) { me.f.guard('held', 420); hitSound(L.foe, null, false); if (j.out === 'on') them.f.hurt(0.3); } }, landing);
      } else { if (j.out === 'flub') missed.push(card); swing(drum, true); setTimeout(() => { if (box.isConnected) { factFlash(box, factText(card)); quake(box, still, 4); } }, landing); }
    };
    let charged = null as Power | null; // the last fact's, still held
    const plan = [...L.lines]; hush(true, BED); // the drums are in front now
    while (plan.length && !stopped && box.isConnected) {
      const s = (seed ^ Math.imul(++turn, 0x9e3779b1)) >>> 0, { line, mixed } = lineUp(facts, plan.shift()!, s, own, true), beats = lineBeats({ level: L.beat }, line, s, { own, mixed }), end = line.length - 1, final = !plan.length, strong = !!line[end].power, foes = line.some((x) => x.theirs), first = foes && newToBlocks(facts), coach = coachFor(facts, { own, level: L.beat, string: mixed, foes: line[0].theirs });
      let blow: Power | null = null; star = false;
      track = openTrack(box, { beats, own, lag: facts.lag, still, ...(foes ? { block: { foe: L.foe, waits: own || first } } : {}), hint: firstTurn(facts, line[0].card), coach,
        onHit: (k, drum) => {
          if (foesNote(beats, k)) { if (!lastOf(beats, k)) { me.f.guard('ready'); swing(drum, false); } return; }
          me.f.riff(drum, 4.2); swingSound(unit, 'melee'); // one of its three attacks, as on the battlefield, and it lands
          setTimeout(() => { if (box.isConnected) { slashAt(box, drum, them.x - 26, chest, 1, ''); them.f.hurt(0.2); } }, landing);
        },
        onCharge: (ms, its) => (its ? them : me).f.charge(ms), ...(strong ? { power: (ms: number) => { if (!final || !wonBout(strikeBout(bout, 'on'))) return; blow = power(document.getElementById('stage')!, { unit, foe: L.foe, still, below: topOf(track!.el) - 6, says: own ? '⚡ Finish it!' : '⚡ Finish it on the beat!' }); blow.charge(ms); } } : {}), // only for the one that could end it
        onRight: (i, j) => count(beats.cards[i], j, { power: line[i].power }), onBlock: (i, j) => theirs(beats.cards[i], j), onBack: (i, j) => count(beats.cards[i], j, { back: true }) });
      const js = await track.play(); facts = noteTaught(facts, { shown: coach.show || (own && !!coach.yours), waited: track.waited(), level: L.beat }); const j = js.at(-1)!, at = js.length - 1, card = beats.cards[at], big = blow as Power | null;
      if (stopped || !box.isConnected || (j.out === 'pass' && !line[at].theirs)) break;
      const lost = j.out === 'flub' && !line[at].theirs, ends = final && !lost, combo = mixed && !lost && line.slice(-3).length === 3 && js.slice(-3).every((x) => x.out === 'on');
      if (lost && at < end) plan.unshift(line.slice(at + 1).map((x) => (x.back ? '' : x.theirs ? 'f' : x.power ? 'M' : 'm')).join('')); // what was left of the line
      if (lost && !plan[0]) plan.shift();
      if (combo) { facts = { ...facts, strings: (facts.strings ?? 0) + 1 }; save(); tally = { ...tally, strings: tally.strings + 1 }; }
      const forgot = lost && card.mode === 'recall' && j.at === 2;
      if (lost) { // the other side takes its turn, unless it was a riposte that went wrong: that's only no hit back
        count(card, j, { power: line[at].power, back: line[at].back }); cue('flub'); if (forgot) { missed.push(card); setTimeout(() => void track?.replay(), 0); }
        track.say('oops', factText(card), forgot ? factHelp(card) : `The beat goes ${beats.notes.filter((_, k) => beats.part[k] === at).map((x) => x.say).join(' ')}.`);
        if (!line[at].back) swing((turn % 3) as Drum, true); big?.fizzle();
      } else {
        const good = js.every((x) => x.out === 'on');
        track.say(good ? 'good' : 'ok', mixed ? (combo ? '🎵 The whole combo, on the beat!' : '🎵 The whole combo!') : own ? '🎵 Right numbers!' : good ? (line.length > 1 ? '🎵 All of it, on the beat!' : '🎵 On the beat: a big hit!') : '🎵 Right numbers!', star ? `⭐ ${stepWords(facts.steps.length)} 🎁` : undefined);
        const ending = endingOf(j.out, { strong: strong && at === end, finish: !!big && ends && wonBout(bout) }); testHook()?.endings && (testHook()!.endings as string[]).push(`${ending} ${j.out} ${ends ? 'last' : ''}`.trim());
        if (ending === 'move') charged = big; else big?.close(); // it goes off in the finish, below
        if (ending === 'flurry') { await wait(still ? 0 : 160); await flurryAt(box, me, them, still, combo); if (stopped || !box.isConnected) break; }
        if (j.out === 'on') setTimeout(() => me.f.pose('cheer'), 480);
      }
      if (!charged) pay(); // and straight on to the finish
      await wait(charged ? 350 : forgot ? 3600 : lost ? 1900 : star ? 2400 : 800);
      track.close(); track = null; me.f.pose('stand'); them.f.pose('stand');
      if (plan.length) await wait(200);
    }
    if (stopped || !box.isConnected || outs.length < L.facts) break;
    const beaten = wonBout(bout), [w, l] = beaten ? [me, them] : [them, me], onAll = outs.every((x) => x === 'on'), clean = outs.every((x) => x === 'on' || x === 'off');
    lastBout = bout; lastFoe = L.name; rank = Math.max(rank, bout.top); if (beaten) { won = n; tally = { ...tally, won: tally.won + 1, clean: tally.clean + (clean ? 1 : 0) }; }
    ctx.commit(noteLevel(ctx.realm(), { n, own, won: beaten, rank: bout.top, clean, sweet: onAll }));
    hush(false); setTimeout(() => { if (box.isConnected) now.out(beaten ? 'foe' : 'me'); }, still ? 1200 : charged && beaten ? 2600 : beaten ? 1700 : 700);
    stop.hidden = true;
    await finishBout(box, w, l, still, beaten ? `Level ${n} is yours!` : `The ${L.name} wins!`, lastFact, beaten ? charged : null, beaten, pay);
    stop.hidden = false;
    if (!beaten || !box.isConnected) break;
    const extra = [POINTS.won, ...(clean ? [POINTS.clean] : [])], sum = scoreOf(tally).total; popMath(box, { word: clean ? 'Level clear, and not one hit!' : 'Level clear!', from: clean ? extra.join(' + ') : '', by: '', total: extra.reduce((x, y) => x + y, 0), tier: 0 }, still, () => { if (box.isConnected) bars?.score(sum); });
    // The beaten one is carried off, seeing stars, and the next is on its way.
    if (!still) await them.f.el.animate([{ translate: `${128}px 0` }, { translate: '520px 0' }], { duration: 420, easing: 'ease-in' }).finished.catch(() => undefined);
    them.f.el.remove(); me.f.el.classList.remove('glad'); me.f.pose('stand');
  }
  finish();
}

/* ---------------------------------------------------------------- a practice battle */

function battle(ctx: ArenaCtx): void {
  const seed = fresh(), r = ctx.realm(), { army, monster } = practiceFight(fighterAt(r, ctx.ruler, level(ctx)), level(ctx), seed), before = r.facts ?? newFacts();
  playMusic('battle');
  fightScreen({
    start: startFight({ seed, army, monster, fights: () => true, skill: rulerSkill(ctx.ruler) }), ruler: ctx.ruler, foeName: `the pretend ${UNITS[monster.unit].plural}`, field: fieldFor(monster, 'grass'), practice: true, canWait: isOpen(r, 'tactics'),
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
