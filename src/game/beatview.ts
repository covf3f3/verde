/**
 * Verde · a math fact played as a rhythm, along the bottom of the battle (M5) [Sean 12/30, 10:28 PM: "This would be assisted with something like the
 * Guitar Hero streaming tool on the bottom of the screen where the huge combat math normally goes… I'm thinking of a mashup of Guitar Hero and Sekiro"].
 *
 * The drummer, a cricket, taps the rhythm while the fact's parts light up. Then the notes slide in to the same rhythm, and the student hits the
 * drum with the right number or sign as each one reaches the ring: A, W, D, the arrow keys, or a tap. Each right hit is one of the group's attacks (`onHit`).
 *
 * - **The group's own fighter stands at the ring (M5a) [Sean 12/31, 9:54 AM: "it makes it so you don't see your unit doing its cool move… have the
 *   animation of the unit be on top of the beat line (marking where the player needs to input) and it animates there the same as it does on the
 *   battlefield"].** Each right number is a hit at the ring, with the same poses, motion and slash as on the field above (`Fighter`).
 * - **The unit charges through the pause (M5a) [Sean 12/31, 10:17 AM: "a slight natural delay on the answer that matches with the unit charging up a big
 *   strike, which also gives them that extra natural beat to process"],** and lets go on the answer. It goes on charging for as long as a student thinks,
 *   so time to think looks like power, not like being late.
 * - **The pause is a long note on the track** (longnote.ts) [Sean 12/31, 12:24 PM]: a bar slides in between the two notes, and burns while the unit charges.
 * - **A note that isn't played waits in the ring,** and the drummer waits too. Nobody can opt out, and nobody runs out of time (beat.ts).
 * - **The cricket can't be missed (M5d) [Sean 12/31, 6:32 PM: "the cricket example needs to be louder and more present in player's view"].** He grows while he
 *   counts off, each part of the equation jumps as he hits it, and his sticks sound like the drums. When he's teaching (`o.coach.show`, coach.ts), he hops up
 *   to the ring and hits notes of his own there. What he says is in a bubble beside him.
 * - **After a block, the riposte (`Beats.back`, M5d):** the fighter winds up, another fact comes up whole but for its answer, and that answer is the hit back.
 * - **When a teacher sets a student to their own pace,** there's no beat at all: the notes stand in line, and each waits its turn.
 * - With less motion the notes don't slide. They stand in a row, and each one lights up on its beat.
 * - Taps during the drummer's turn sound and count for nothing, so a student can drum along.
 * - The three products come up when it's time for them, and not before [Sean 12/31, 9:54 AM: "being able to quickly recognize the product when three
 *   options are revealed is part of the intended mechanic"].
 *
 * - **The buttons are heavy (M5b) [Sean 12/31, 3:07 PM: "chunky arrow arcade buttons… weathered, like this thing has survived since the days of MSDOS. It's
 *   more the feeling of weight on the player end"].** There's no buzz to feel on a Chromebook, so the weight is all in what's seen and heard: a button goes
 *   down into its well the moment it's touched, stays down for as long as it's held, and springs back. A thunk under each press, a clack on the way up, and
 *   the whole deck gives a little. That comes first; whether it was right comes after.
 * - **Early shows to the left of the ring and late to the right (M5b),** the side the note was on. No blame: it's still right.
 * - **After a miss the fact goes by once more in its own rhythm** (`replay`), numbers lighting up in time, inside the pause that was there already. No voice
 *   says it: "the game showing the facts is sufficient".
 * - **The block (`o.block`, block.ts) [Sean 12/31, 3:07 PM].** The other side's fighter faces the student's across the ring and plays the numbers itself.
 *   Then it winds up, its color burning along the track, and the buttons show three answers. Nothing holds still for it, except the first time.
 * - **The riposte's fact comes up over the track (M5f) [Sean 1/1, 9:12 AM: "you're already looking at the tempo slider from timing up the block, which fed you the fact,
 *   then you have to quickly recognize the fact on the riposte without it going through the slider like all the other facts have… there needs to be a bit more
 *   support for the player to realize what the game is expecting them to input"].** One thing at a time, each where the eyes already are (`stageBack`): the whole fact
 *   drops in as one sign just above the ring, never on the track itself (`seat`), while the buttons are blank. Then its three answers come up on the buttons, one, two, three,
 *   and only then the charge starts. The numbers don't get beats of their own: the build-up from block to riposte is his, and he likes it.
 * - **A greeting (`block.greet`, M5c, songs.ts):** a neighbor's player starts a fact and the student finishes it. Nothing is a blow, and nobody is in a hurry.
 * - **Theirs and the student's can share a line** (`Beats.theirs`): a missed block is only a hit, and the beat goes on into the student's answer.
 *
 * - **⏸ Pause (M5j) [1/2/2027: the playtest found "no visible pause or exit, especially for classroom interruptions"].** The line, the charge and the sound all
 *   stop where they are, and go on from there after a breath. Looking away from the tab pauses it, too. It's a pause and not a way out: "Don't let students opt
 *   out of the fluency work" [Sean 12/31], and each fact is saved as it's played, so closing the game loses nothing. The fact is out of sight until they're back.
 *
 * Screen only: facts.ts picks the fact, beat.ts keeps time and says how it went.
 */
import { h } from './dom';
import { speaker, testHook } from './ui';
import { hush } from './readalong';
import { factText, type Drum, type FactCard } from './facts';
import type { Coach } from './coach';
import { HOLD, LATE, backNote, firstOf, foesNote, hits, judge, lastOf, roomFor, type Beats, type Judged, type Tap } from './beat';
import { clackCue, countCue, thunkCue } from './sfx';
import { build, calm, echo, foeLands, foeStrike, hushKit, land, parry, pulse, strike, tap, thud, warmKit } from './kit';
import { beatPic, hasFrame, unitFrame, type UnitFrame } from './art';
import { UNITS, type UnitId } from './army';
import { RIFF, knocked, riff } from './motion';
import { GOLD, hueOf } from './finishers';
import { longNote, type Span } from './longnote';
import { pauseDrums, trackUp } from './drumtime';
import { sleepAudio } from './sound';
import { shakes } from './comfort';
import { shakeRow } from './soundpanel';

export const DRUM_KEYS = ['A', 'W', 'D'] as const;
const KEYS: Record<string, Drum> = { a: 0, arrowleft: 0, w: 1, arrowup: 1, d: 2, arrowright: 2 };
/** The ring's middle on the lane, how fast a note comes (px a ms), and how big it is. */
const SPEED = 0.25, NOTE = 58, ringAt = (fighter: boolean, foe = false) => (foe ? 262 : fighter ? 232 : 150);
/** When the cricket's teaching: time for him to hop up to the ring, and for what he says to be read, before his first note. */
const LEAD = 1100;
/** The arena's fighter starts here, in the stage's pixels: a riposte's sign stays left of it. */
const CLEAR = 262;
/** A riposte: when its fact comes up, and how long it's there by itself before its answers are. */
const FACT_UP = 300, FACT_ALONE = 620;
/** A button that's only been tapped stays down this long, so it can be seen. */
const PRESS = 100;
/** The drummer's pictures, in the strip's order. */
const POSE = { up: 0, left: 1, right: 2, both: 3, cheer: 4, bonk: 5 } as const;
/** Where the track's pictures are, for style.css: a strip of frames for each. None of them, and the coded ones stay. */
const PICS = ['lane', 'note', 'ring', 'cricket', 'drum0', 'drum1', 'drum2', 'bed0', 'bed1', 'bed2', 'deck', 'on', 'off', 'oops', 'blocked', 'partly', 'struck'];
export const BEAT_PICS = [...PICS, 'slash0', 'slash1', 'slash2'];
export const beatStyle = (): string | null => (PICS.every((n) => beatPic(n)) ? PICS.map((n) => `--${n}:url("${beatPic(n)}")`).join(';') : null);

/** A unit standing by itself, posed by its painted frames: at the ring in a battle, and on the practice arena's stage. Its feet are at the element's own spot. */
/** The poses of a guard (M5b): ready, hit, and hitting back. Until a unit's are painted, its own nearest ones. */
const GUARD: Record<'ready' | 'held' | 'back', UnitFrame[]> = { ready: ['stand'], held: ['guard2', 'step'], back: ['guard3', 'wide2', 'strike'] };
export interface Fighter { el: HTMLElement; guard(how: keyof typeof GUARD, ms?: number): void; pose(f: UnitFrame): void; face(dir: 1 | -1): void; riff(drum: Drum, reach?: number): void; hurt(share?: number): void; charge(ms: number): void }
export function fighter(unit: UnitId, o: { big: number; dir: 1 | -1; still: boolean; cls: string }): Fighter {
  const img = h('img', { alt: '', draggable: 'false' }) as HTMLImageElement, turn = h('span', { class: 'fgturn' }, img), body = h('span', { class: 'fgbody' }, turn), el = h('div', { class: `fgunit ${o.cls}`, 'aria-hidden': 'true' }, h('i', { class: 'fglow' }), body);
  let back = 0, soon = 0, now: UnitFrame = 'stand', dir = o.dir;
  const pose = (f: UnitFrame) => { now = f; const fr = unitFrame(unit, f) ?? unitFrame(unit, 'stand'); el.dataset.frame = f; if (!fr) { turn.textContent = UNITS[unit].icon; return; } const k = o.big / fr.scale; img.src = fr.src; img.style.cssText = `width:${fr.w * k}px;left:${-fr.ax * k}px;top:${-fr.ay * k}px`; };
  const face = (d: 1 | -1) => { dir = d; turn.style.transform = d < 0 ? 'scaleX(-1)' : ''; };
  const stand = (ms: number) => { clearTimeout(back); back = window.setTimeout(() => { if (now !== 'cheer') pose('stand'); }, ms); };
  const calm = () => { clearTimeout(soon); el.classList.remove('charging'); };
  pose('stand'); face(o.dir);
  return {
    el, pose: (f) => { clearTimeout(back); calm(); pose(f); }, face,
    /** Drawn back, shaking, with the light gathering round it, until its next move. `ms`: how long the light takes to grow. */
    charge(ms) { calm(); soon = window.setTimeout(() => { clearTimeout(back); pose((['high1', 'wide1', 'step'] as const).find((f) => hasFrame(unit, f)) ?? 'stand'); el.style.setProperty('--grow', `${Math.max(300, ms - 260)}ms`); el.classList.add('charging'); }, o.still ? 0 : Math.min(260, ms / 3)); },
    /** One of its three attacks, the way the battlefield plays it: a quick one, a high one that comes down, or a wide one. */
    riff(drum, reach = 1) {
      const [up, down] = ([['strike', 'strike'], ['high1', 'high2'], ['wide1', 'wide2']] as const)[drum], has = (f: UnitFrame, or: UnitFrame) => (hasFrame(unit, f) ? f : or);
      calm(); pose(has(up, 'step')); clearTimeout(back);
      if (up !== down) setTimeout(() => pose(has(down, 'strike')), o.still ? 0 : RIFF.ms * RIFF.lands * 0.7);
      if (!o.still) body.animate(riff(drum, [dir * reach, 0]), { duration: RIFF.ms });
      stand(RIFF.ms + 60);
    },
    /** Behind its guard; `ms`: and back on its feet after that long. */
    guard(how, ms) { calm(); clearTimeout(back); pose(GUARD[how].find((f) => hasFrame(unit, f)) ?? 'stand'); el.classList.toggle('guarding', how !== 'back'); if (!o.still && how === 'held') body.animate([{ translate: '0 0' }, { translate: `${-dir * 9}px 0`, offset: 0.3 }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' }); if (!o.still && how === 'back') body.animate(riff(2, [dir * 2.4, 0]), { duration: RIFF.ms }); if (ms) { back = window.setTimeout(() => { el.classList.remove('guarding'); if (now !== 'cheer') pose('stand'); }, ms); } },
    hurt(share = 0.3) { calm(); el.classList.remove('guarding'); pose('hit'); if (!o.still) body.animate(knocked([-dir as 1 | -1, 0], share), { duration: 300 }); stand(360); },
  };
}
/** The mark an attack leaves where it lands: a jab, one from above, or a wide swing. */
export function slashAt(host: HTMLElement, drum: Drum, x: number, y: number, dir: 1 | -1, coded: string, lean = 0): void {
  const strip = beatPic(`slash${drum}`), mark = h('div', { class: `fslash s${drum}`, style: `left:${x}px;top:${y}px;--turn:${dir};--lean:${lean}deg`, 'aria-hidden': 'true' });
  if (strip) { mark.classList.add('painted'); mark.style.backgroundImage = `url("${strip}")`; } else mark.innerHTML = coded;
  host.append(mark); setTimeout(() => mark.remove(), 340);
}

/** The whole fact, big, as a blow lands: on the track, and over the field (M5b). */
export function factFlash(host: HTMLElement, text: string, cls = ''): void { host.querySelectorAll('.bfact').forEach((x) => x.remove()); const el = h('b', { class: `bfact ${cls}`, 'aria-hidden': 'true' }, text); host.append(el); setTimeout(() => el.remove(), 1500); }

export interface Track {
  /** Whether the cricket said that a note waits. */
  waited(): boolean;
  /** Play the fact, or the string; settles when it's over, one way or the other, with how each fact that was reached came out. */
  play(): Promise<Judged[]>;
  /** Words where the fact was, in a color. */
  say(kind: 'good' | 'ok' | 'oops' | 'plain', words: string, more?: string): void;
  /** The last fact once more, in its own rhythm, numbers lighting up in time: what helps after a miss. Settles on its last beat. */
  replay(): Promise<void>;
  /** A step of the hit's own equation, on the next beat: the cricket taps it, and the ring beats with him (M5d). */
  tick(k: number): void;
  close(): void;
  el: HTMLElement;
}

export function openTrack(host: HTMLElement, o: { beats: Beats; own: boolean; lag: number; still: boolean; hint: string | null; unit?: UnitId; onHit: (k: number, drum: Drum) => void; onRight?: (i: number, j: Judged) => void; onBlock?: (i: number, j: Judged) => void; onBack?: (i: number, j: Judged) => void; between?: (i: number, j: Judged) => Promise<void> | undefined; coach?: Coach; onCharge?: (ms: number, foes: boolean, back: boolean) => void; power?: (ms: number) => void; block?: { foe: UnitId; waits: boolean; greet?: true }; note?: string | null }): Track { // note: another picture for the notes, three in a row like the gold one (a rhythm game outside of battle, M5c).
  //  // block: the other side plays the numbers, and the student may finish it; `waits`: for as long as that takes. onRight: a fact of it was played, and right; onBlock: one of theirs is over, any way at all; onBack: a riposte was played, and right; between: one of theirs is over and there's more to come: the line stands still until this is done (the hit's equation, in a battle, M5d); coach: what the cricket shows and says; onCharge: the pause before an answer began; power: the last answer is a power fact, and its pause began (ultimate.ts)
  const { own, still } = o, late = o.coach?.show && !o.own && o.beats.call.length ? LEAD : 0, beats: Beats = late ? { ...o.beats, call: o.beats.call.map((t) => t + late), due: o.beats.due.map((t) => t + late) } : o.beats, { cards, part } = beats, recall = (k: number) => cards[part[k]].mode === 'recall', RING = ringAt(!!o.unit, !!o.block && !!o.unit), duel = o.block, greet = !!duel?.greet, waits = !duel || own || duel.waits, isTheirs = (k: number) => foesNote(beats, k), isBack = (k: number) => k <= end && backNote(beats, k), coach: Coach = o.coach ?? { show: false }, lone = !!duel && cards.length === 1;
  const away = trackUp(); // time on the drums, until this closes (M5h)
  const plays = beats.notes, N = plays.length, end = N - 1, text = (k: number) => (lastOf(beats, k) && recall(k) ? '?' : plays[k].say), aloud = (x: string) => ({ '×': 'times', '÷': 'divided by', '=': 'is' }[x] ?? x);
  const signs = cards.map((_, i) => plays.some((p, k) => part[k] === i && p.sign)), color = (k: number) => (plays[k].sign ? 'sg' : `n${lastOf(beats, k) ? 2 : firstOf(beats, k) ? 0 : 1}`), after = (k: number) => (signs[part[k]] || lastOf(beats, k) ? null : h('i', null, firstOf(beats, k) ? cards[part[k]].op : '='));
  let armed = true; // false: a riposte's fact is up, and its answers aren't yet
  const slots = plays.map((p, k) => h('b', { class: `beqn ${color(k)}`, 'data-word': p.sign ? aloud(p.say) : undefined }, text(k)));
  const eqs = cards.map((_, i) => h('div', { class: `beq ${signs[i] ? 'signed' : ''} ${beats.back?.[i] ? 'bplate' : ''}`, 'aria-hidden': 'true', hidden: i > 0 }, ...(beats.back?.[i] ? [h('small', null, '⚔️ Hit back!'), h('b', { class: 'beqn n0 lit' }, String(cards[i].nums[0])), h('i', null, cards[i].op), h('b', { class: 'beqn n1 lit' }, String(cards[i].nums[1])), h('i', null, '=')] : []), ...slots.flatMap((b, k) => (part[k] === i ? [b, after(k)] : []))));
  const pips = cards.length > 1 ? h('div', { class: 'bpips', 'aria-hidden': 'true' }, ...cards.map((_, i) => h('i', { class: beats.theirs?.[i] ? 'foe' : beats.back?.[i] ? 'back' : '' }))) : null;
  const notes = plays.map((_, k) => h('span', { class: `bnote ${isBack(k) ? 'unlit' : ''} ${color(k)} ${isTheirs(k) ? `foe ${lastOf(beats, k) ? 'pow' : ''}` : o.power && k === end ? 'pow' : ''}`, style: `width:${NOTE}px;height:${NOTE}px` }, h('b', null, text(k)), after(k)));
  const fr = o.unit ? unitFrame(o.unit, 'stand') : null, mine = o.unit ? fighter(o.unit, { big: Math.min(1.35, 112 / (fr ? fr.h / fr.scale : 80)), dir: 1, still, cls: 'atring' }) : null;
  if (mine) mine.el.style.left = `${RING - (duel ? 104 : 116)}px`;
  const ff = duel ? unitFrame(duel.foe, 'stand') : null, theirs = duel && o.unit ? fighter(duel.foe, { big: Math.min(1.35, 116 / (ff ? ff.h / ff.scale : 80)), dir: -1, still, cls: 'atring theirs' }) : null;
  if (theirs) { theirs.el.style.left = `${RING + 108}px`; mine?.guard('ready'); }
  const ring = h('span', { class: 'bring', style: `left:${RING}px` }), pics = beatStyle(), glow = lone ? hueOf(duel!.foe) : o.power && o.unit ? hueOf(o.unit) : GOLD, foeGlow = duel ? hueOf(duel.foe) : GOLD, fire = longNote(872, pics ? 108 : 74, pics ? 61 : 37, pics ? 26 : 0, ...glow), lane = h('div', { class: 'blane', 'aria-hidden': 'true' }, fire.el, h('div', { class: 'bin' }, ...notes), ring, theirs?.el, mine?.el, theirs ? h('i', { class: 'bshield' }) : null);
  const drums = ([0, 1, 2] as Drum[]).map((d) => h('button', { class: `bdrum d${d}`, type: 'button', 'data-d': String(d) }, ...['bwell', 'bs3', 'bs2', 'bs1', 'bface'].map((c) => h('i', { class: c, 'aria-hidden': 'true' })), h('b', null, isTheirs(0) ? '' : beats.shows[0][d]), h('kbd', null, DRUM_KEYS[d])));
  let at = 0; // the note the drums are showing; never the next one
  const showing = () => ((isTheirs(at) && !lastOf(beats, at)) || (isBack(at) && !armed) ? ['', '', ''] : beats.shows[at]);
  const label = () => drums.forEach((b, d) => b.setAttribute('aria-label', `Drum ${DRUM_KEYS[d]}: ${aloud(showing()[d]) || 'wait for the answers'}`));
  const cricket = h('div', { class: 'bdrummer', 'aria-hidden': 'true' }, pics ? null : h('span', null, '🦗')), bubble = h('div', { class: 'bcoach', 'aria-live': 'polite', hidden: true }), says = h('div', { class: 'bsay', 'aria-live': 'polite' }, o.hint ? h('span', { class: 'bhint' }, o.hint) : null);
  const words = () => { const c = cards[part[at]], said = bubble.hidden ? '' : `${bubble.textContent} `; if (isBack(at)) return `${said}Hit back! ${c.nums[0]} ${aloud(c.op)} ${c.nums[1]} is what? The drums: ${drums.map((_, d) => `${DRUM_KEYS[d]}, ${aloud(showing()[d])}`).join('. ')}.`; return said + ask(c); }, ask = (c: FactCard) => { if (isTheirs(at)) return `They play ${c.nums[0]} ${aloud(c.op)} ${c.nums[1]} is what? ${greet ? 'You finish it. Take all the time you want.' : 'Hit the answer as it reaches the ring, and you block it. Or let it go.'} ${!lastOf(beats, at) ? '' : `The drums: ${drums.map((_, d) => `${DRUM_KEYS[d]}, ${aloud(showing()[d])}`).join('. ')}.`}`; return `${c.nums[0]} ${aloud(c.op)} ${c.nums[1]} is ${c.mode === 'recall' ? 'what?' : `${c.nums[2]}.`} ${own ? 'Hit the numbers in order. Take all the time you want.' : signs[part[at]] ? 'Hit each number and sign as it reaches the ring, and say it. It waits for you.' : 'Hit each number as it reaches the ring. It waits for you.'} The drums: ${drums.map((_, d) => `${DRUM_KEYS[d]}, ${aloud(showing()[d])}`).join('. ')}.`; }; // only what's on the drums now
  const goes = h('b', { class: 'bgoes', hidden: true }, h('i', { 'aria-hidden': 'true' }, '◀'), ' Hit the answer!');
  const low = h('div', { class: 'blow' }, h('div', { class: 'bdrums' }, ...drums), h('div', { class: 'bmid' }, pips, ...eqs.filter((_, i) => !beats.back?.[i]), goes, says), h('div', { class: 'bside' }, speaker(words, 'Read the fact aloud'), h('button', { class: 'quiet bpausebtn', type: 'button', on: { click: () => rest1() } }, '⏸ Pause')));
  const el = h('div', { class: `beattrack ${pics ? 'painted' : ''} ${own ? 'own' : ''} ${still ? 'still' : ''} ${cards[0].mode} ${cards.length > 1 ? 'string' : ''} ${duel ? 'duel' : ''} ${isTheirs(0) ? 'foes' : ''}`, role: 'group', 'aria-label': isTheirs(0) && !greet ? 'They attack with a math fact. Finish it to block' : 'A math fact to play', style: `${pics ?? ''}${pics && o.note ? `;--note:url("${o.note}")` : ''};--pl:${(isTheirs(0) ? foeGlow : glow)[0]};--pd:${(isTheirs(0) ? foeGlow : glow)[1]}` },
    lane, low, cricket, bubble, ...eqs.filter((_, i) => beats.back?.[i]));
  /** The cricket says something: one line at a time, in a bubble beside him. Nothing: he's quiet again. */
  const tell = (t?: string) => { bubble.hidden = !t; if (t) { bubble.textContent = t; flash(bubble, 'fresh'); } };
  let waited = false;
  host.append(el); warmKit();

  /** The cricket's own notes, when he's showing how it goes. An answer that's still a question stays one. */
  const hidden = (k: number) => lastOf(beats, k) && recall(k), ghosts = coach.show && !own ? beats.call.map((_, k) => h('span', { class: `bnote bghost ${color(k)}`, style: `width:${NOTE}px;height:${NOTE}px` }, h('b', null, text(k)))) : [];
  if (!still) lane.querySelector('.bin')!.prepend(...ghosts);
  /** He hops up to the ring, or back to his mushroom. */
  const hop = (up: boolean) => {
    if (!coach.show) return;
    const to = up ? `translate(${lane.offsetLeft + RING - 108 - cricket.offsetLeft - cricket.offsetWidth / 2}px, ${lane.offsetTop + lane.offsetHeight + 2 - cricket.offsetTop - cricket.offsetHeight}px) scale(1.12)` : 'none';
    const from = getComputedStyle(cricket).transform; cricket.style.transform = to;
    if (!still) cricket.animate([{ transform: from === 'none' ? 'translate(0,0)' : from }, { transform: `${up ? `${to} translate(0,-60px)` : 'translate(-200px,-90px)'}`, offset: 0.55 }, { transform: up ? to : 'translate(0,0)' }], { duration: up ? 380 : 460, easing: 'ease-in-out' });
  };
  const taps: Tap[] = [];
  const over: Judged[] = []; // the facts of it that are done
  let frozen = false; // the line is standing still, for `between`
  let t0 = 0, open = false, done: ((j: Judged[]) => void) | null = null, raf = 0, last = -1, held = 0, holdAt = 0, rung = 0, slides: Animation[] = []; // held: how long the lane has waited so far; holdAt: when it stopped, or 0
  /** Where the lane is, in ms from the start. It stands still while a note waits. */
  const lap = () => (holdAt || paused || performance.now()) - t0 - held;
  /** Paused (M5j): since when, what was moving, whose turn was coming up, and who's waiting to hear that it's over. */
  let paused = 0, moving: Animation[] = [], sheet: HTMLElement | null = null;
  const timers = new Set<{ left: number; from: number; id: number; run: () => void }>(), woken: (() => void)[] = [];
  /** A `setTimeout` that stands still with everything else. */
  const later = (f: () => void, ms: number): void => { const t = { left: ms, from: performance.now(), id: 0, run: () => { timers.delete(t); f(); } }; timers.add(t); if (!paused) t.id = window.setTimeout(t.run, ms); };
  function rest1(): void {
    if (paused || !open || !el.isConnected) return;
    paused = performance.now(); hush(); sleepAudio(true); pauseDrums(true);
    for (const t of timers) { clearTimeout(t.id); t.left -= paused - t.from; }
    moving = el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running'); moving.forEach((a) => a.pause());
    el.classList.add('resting'); el.inert = true;
    const go = h('button', { type: 'button', class: 'go big', on: { click: () => { const mine = sheet; sheet?.replaceChildren(h('p', { class: 'bready', role: 'status' }, 'Get ready…')); setTimeout(() => { if (sheet === mine) wake(); }, own ? 0 : 900); } } }, '▶ Keep going');
    sheet = h('div', { class: 'bpause', role: 'dialog', 'aria-label': 'Paused' }, h('div', null, h('h2', null, '⏸ Paused'), h('p', null, 'Your place is saved. Come back when you’re ready.'), h('div', { class: 'cardbtns' }, go, speaker(() => 'Paused. Your place is saved. Come back when you’re ready.', 'Read this aloud')), still ? null : shakeRow()));
    (el.closest('.screen') ?? host).append(sheet); go.focus();
    const look = () => { if (!paused) return; if (el.isConnected) setTimeout(look, 500); else wake(); }; look(); // the screen went away under it: the sound comes back for the next one
  }
  function wake(): void {
    if (!paused) return;
    const now = performance.now(), gone = now - paused; paused = 0;
    t0 += gone; outAt += gone; if (holdAt) holdAt += gone; if (lit) lit.since += gone; // as if it never happened
    for (const t of timers) { t.from = now; t.id = window.setTimeout(t.run, Math.max(0, t.left)); }
    moving.forEach((a) => a.play()); moving = []; sheet?.remove(); sheet = null; el.inert = false; el.classList.remove('resting');
    sleepAudio(false); pauseDrums(false); woken.splice(0).forEach((f) => f());
  }
  const lookedAway = () => { if (document.hidden) rest1(); };
  const x = (k: number, ms: number) => RING + (beats.due[k] - ms) * SPEED; // where a note is, `ms` from the start
  const settle = (j: Judged | null) => { if (!done) return; if (j) over.push(j); open = false; cancelAnimationFrame(raf); wake(); slides.forEach((a) => a.pause()); document.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', lookedAway); el.classList.add('over'); const f = done; done = null; f(over); };
  /** The drummer: one picture, and back to his sticks up after `ms` (0: he stays that way). */
  let rest = 0;
  const pose = (p: keyof typeof POSE, ms = 170) => { clearTimeout(rest); cricket.style.setProperty('--f', String(POSE[p])); if (ms) rest = window.setTimeout(() => cricket.style.setProperty('--f', '0'), ms); };
  /** A flash at the ring as a note is played: gold on the beat, silver off it, a puff of dust for a wrong drum. For a block, a golden shield, a glass one that breaks, or the hit getting through. */
  const pop = (kind: 'on' | 'off' | 'oops' | 'blocked' | 'partly' | 'struck') => { if (!pics) return; const b = h('span', { class: `bpop ${kind}`, style: `left:${RING}px` }); lane.append(b); setTimeout(() => b.remove(), duel ? 620 : 420); };
  const flash = (node: HTMLElement, cls: string) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  /** A button goes down the moment it's touched, whatever comes of it, and the deck gives under it. */
  const since: number[] = [0, 0, 0];
  function press(d: Drum, feel?: 'on' | 'off'): void {
    const b = drums[d];
    since[d] = performance.now(); b.classList.add('down'); flash(b, 'hit'); thunkCue(); strike(d, /[×÷=]/.test(showing()[d]) ? cards[part[at]].op : 'num', showing()[d] === '=', feel);
    if (!still && shakes()) low.animate([{ translate: '0 0' }, { translate: '0 3px', offset: 0.35 }, { translate: '0 0' }], { duration: 120, easing: 'ease-out' });
  }
  /** And springs back when it's let go. */
  function lift(d: Drum): void {
    const b = drums[d], at = since[d];
    if (!b.classList.contains('down')) return;
    setTimeout(() => { if (since[d] !== at) return; b.classList.remove('down'); clackCue(); }, Math.max(0, PRESS - (performance.now() - at)));
  }
  /** The buttons change as soon as there's a pause to do it in, and only the ones that do. In the long pause, somebody winds up. */
  function onward(k: number): void {
    const was = showing(); at = k + 1; goes.hidden = true; if (isBack(at)) armed = false;
    if (k < end && isTheirs(k + 1) && firstOf(beats, k + 1)) tell(coach.theirs);
    drums.forEach((q, i) => { if (showing()[i] !== was[i]) { q.querySelector('b')!.textContent = showing()[i]; flash(q, 'fresh'); } });
    el.classList.toggle('foes', isTheirs(k + 1));
    if (isBack(k + 1)) stageBack(k + 1);
    else if (beats.big.includes(k + 1)) { const ms = own ? 900 : beats.due[k + 1] - beats.due[k], foes = isTheirs(k + 1); el.classList.add('third'); lit = { since: performance.now(), ms }; if (still) burn(); (foes ? theirs : mine)?.charge(ms); o.onCharge?.(ms, foes, false); if (!foes && part[k + 1] === cards.length - 1) o.power?.(ms); build(ms, foes && !greet ? 'foe' : (!!o.power && part[k + 1] === cards.length - 1) ? 'big' : 'mine'); if (foes && waits) offer(); }
    label();
  }
  /**
   * Where a riposte's sign stands (M5f) [Sean 1/1, 2:45 PM: on the track it "covers up the upcoming factors. Needs to be not be obscuring the slider. Maybe above the arrow buttons"]:
   * over the buttons and above the track, pointing down at the ring. In the arena that's the open ground beside the fighter. In a battle it's above the two of them,
   * or farther along when somebody on the field is standing there.
   */
  function seat(sign: HTMLElement): void {
    if (!duel && sign.offsetWidth > CLEAR - 8) sign.classList.add('wide'); // 100 ÷ 10
    const w = sign.offsetWidth, at = Math.max(8, Math.min(RING - w / 2, duel ? 1000 : CLEAR - w)), px = el.getBoundingClientRect(), one = px.width / el.offsetWidth || 1, put = (x: number) => { sign.style.left = `${x}px`; };
    put(at); sign.style.setProperty('--tip', `${RING - at}px`); if (!duel) return;
    const under = (x: number) => Array.from(document.querySelectorAll('.funit:not(.ghost) img')).filter((u) => { const b = u.getBoundingClientRect(), l = px.left + x * one, t = px.top + sign.offsetTop * one; return b.width > 0 && getComputedStyle(u).visibility !== 'hidden' && b.right > l && b.left < l + w * one && b.bottom > t && b.top < t + sign.offsetHeight * one; }).length;
    const far = RING + 205; if (under(far) < under(at)) { put(far); sign.classList.add('aside'); }
  }
  /** A riposte, a step at a time: its fact is on its way in (`turnTo`), and when it's had a moment there, its answers come up on the buttons, one, two, three, and the charge starts. */
  function stageBack(k: number): void {
    later(() => {
      if (!open || !el.isConnected || taps.length !== k) return;
      armed = true; const ms = own ? 900 : Math.max(700, beats.due[k] - lap());
      drums.forEach((q, i) => { q.querySelector('b')!.textContent = showing()[i]; q.style.setProperty('--late', `${i * 90}ms`); flash(q, 'comes'); });
      goes.hidden = false; notes[k].classList.remove('unlit'); el.classList.add('third'); lit = { since: performance.now(), ms }; if (still) burn();
      mine?.charge(ms); o.onCharge?.(ms, false, true); if (part[k] === cards.length - 1) o.power?.(ms); build(ms, 'big'); label();
    }, FACT_UP + FACT_ALONE);
  }
  /** The other side's note goes past, or a note that waited lets the others come on again. */
  const release = (k: number, when: number) => {
    if (!still && !own) { slides[k].commitStyles?.(); slides[k].cancel(); }
    if (holdAt) { held += Math.max(0, when - holdAt); holdAt = 0; el.classList.remove('bhold'); slides.forEach((a, i) => { if (i > k) a.play(); }); }
  };
  /** The other side plays one of its own numbers: a blow at the ring, and the student's fighter stands behind its guard. */
  function blow(k: number): void {
    const d = beats.hits[k];
    taps.push({ drum: d, at: beats.due[k] + o.lag }); release(k, performance.now());
    notes[k].classList.add('played'); slots[k].classList.add('lit'); flash(ring, 'off'); foeStrike(k);
    theirs?.riff(d, 0.8); mine?.guard('ready');
    if (o.unit) setTimeout(() => { if (lane.isConnected) slashAt(lane, d, RING - 34, 58, -1, ''); }, still ? 0 : RIFF.ms * RIFF.lands * 0.5);
    o.onHit(k, d); onward(k);
    if (own) line();
  }
  /** The next fact of the line comes up where this one was. */
  function turnTo(k: number): void { el.classList.remove('third'); later(() => { eqs.forEach((e, i) => { e.hidden = i !== part[k + 1]; }); if (isBack(k + 1)) seat(eqs[part[k + 1]]); if (still) { row(part[k + 1]); burn(); } }, still && !isBack(k + 1) ? 0 : FACT_UP); }
  /** One of theirs is over: blocked, or it landed. The line goes on, if there's more of it. */
  function answered(k: number, j: Judged): void {
    const good = j.out === 'on' || j.out === 'off'; if (!good && isBack(k + 1)) { missedBack(k, j); return; }
    tell(); pips?.children[part[k]].classList.add(good ? 'got' : 'hit'); o.onBlock?.(part[k], j); if (k === end) { settle(j); return; } over.push(j); says.replaceChildren();
    const go = () => { if (good && isBack(k + 1)) tell(coach.back); turnTo(k); onward(k); if (own) line(); }, stop = o.between?.(part[k], j);
    if (!stop) { go(); return; }
    frozen = true; holdAt = performance.now(); slides.forEach((a, i) => { if (i > k) a.pause(); });
    void stop.then(async () => { if (paused) await new Promise<void>((ok) => { woken.push(ok); }); if (!open || !el.isConnected) return; held += performance.now() - holdAt; holdAt = 0; frozen = false; slides.forEach((a, i) => { if (i > k) a.play(); }); says.replaceChildren(); delete el.dataset.kind; pose('up', 0); go(); });
  }
  /** No block, so no riposte. Its time goes to the fact that got through, once more in its own rhythm, and the line picks up after it. */
  function missedBack(k: number, j: Judged): void {
    tell(); pips?.children[part[k]].classList.add('hit'); o.onBlock?.(part[k], j); over.push(j); notes[k + 1].remove();
    if (k + 1 === end) { settle(null); return; }
    taps.push({ drum: -2, at: beats.due[k + 1] }); over.push({ out: 'pass', offs: [] }); says.replaceChildren(); again(part[k]);
    const next = part[k + 2], wait = own || still ? 1500 : Math.max(900, beats.due[k + 2] - lap() - 1100);
    el.classList.remove('third'); at = k + 2; later(() => { if (!el.isConnected || !open) return; eqs.forEach((e, i) => { e.hidden = i !== next; }); drums.forEach((q, i) => { q.querySelector('b')!.textContent = showing()[i]; flash(q, 'fresh'); }); el.classList.toggle('foes', isTheirs(k + 2)); label(); if (still) { row(next); burn(); } if (own) line(); }, wait);
  }
  /** Nobody finished it, so they do, and the whole fact flashes as it lands. */
  function landed(k: number, j: Judged): void {
    const d = beats.hits[k];
    if (taps.length === k) { taps.push({ drum: -1, at: beats.due[k] }); release(k, performance.now()); }
    notes[k].classList.add('played'); slots[k].classList.add('lit'); slots[k].textContent = plays[k].say; if (greet) calm(); else foeLands(); douse(); theirs?.riff(d, 1.2); factFlash(lane, factText(cards[part[k]]));
    setTimeout(() => { if (!lane.isConnected || greet) return; pop('struck'); if (o.unit) slashAt(lane, d, RING - 44, 58, -1, ''); mine?.hurt(0.8); }, still ? 0 : RIFF.ms * RIFF.lands * 0.5);
    o.onHit(k, d); answered(k, j);
  }
  /** The first time, and at a pace the teacher set, it waits, and there's a way to let it go. */
  function offer(): void { tell(coach.block); if (greet) { says.replaceChildren(h('span', { class: 'bhint' }, 'They stopped for you. Finish it!')); return; } says.replaceChildren(h('button', { type: 'button', class: 'quiet btake', on: { click: () => { if (open) landed(taps.length, { out: 'pass', offs: [] }); } } }, 'Take the hit')); }

  function hit(d: Drum, when: number): void {
    if (paused) return;
    const b = drums[d];
    hush(); // the reader stops for the drums
    const now = when - t0 - held; // a note that waited in the ring is as late as it really is
    const k = taps.length;
    const foes = isTheirs(k), along = !open || frozen || k > end || (foes && !lastOf(beats, k)) || (isBack(k) && !armed) || (!own && !foes && !isBack(k) && firstOf(beats, k) && now < beats.due[k] - Math.max(300, beats.ms * 0.45)); // standing still, the drummer's turn, or theirs, or the breath between two facts: drum along
    const off = along ? 0 : now - beats.due[k] - o.lag, near = !along && (own || Math.abs(off) <= roomFor(beats, k)), last1 = !along && lastOf(beats, k);
    press(d, along || !hits(beats, k, d) || (last1 && near) ? undefined : near ? 'on' : 'off'); // an answer on the beat has its bass in `land`
    if (along) return;
    taps.push({ drum: d, at: now }); goes.hidden = true;
    const j = judge(beats, taps, o.lag, own, part[k]), fin = lastOf(beats, k);
    if (!hits(beats, k, d)) {
      notes[k].classList.add('cracked'); b.classList.add('wrong'); drums[beats.hits[k]].classList.add('right'); tell();
      if (foes) { setTimeout(() => { b.classList.remove('wrong'); drums.forEach((q) => q.classList.remove('right')); }, 700); landed(k, j); return; }
      pop('oops'); thud();
      mine?.hurt(0.6); douse(); settle(j); return;
    }
    if (!foes) tell(); // he's said it
    release(k, when); // and the rest come on again
    notes[k].classList.add('played'); slots[k].classList.add('lit'); if (fin) slots[k].textContent = plays[k].say;
    if (near && !still && shakes()) lane.animate([{ translate: '0 0' }, { translate: `0 ${fin ? 9 : 6}px`, offset: 0.22 }, { translate: '0 -2px', offset: 0.6 }, { translate: '0 0' }], { duration: fin ? 260 : 210, easing: 'ease-out' }); // on the beat the whole track jumps with the bass (M5j)
    flash(ring, near ? 'on' : 'off'); pop(foes && !greet ? (near ? 'blocked' : 'partly') : near ? 'on' : 'off');
    if (!own && !(greet && foes)) lane.append(h('em', { class: `bword ${near ? 'on' : off < 0 ? 'early' : 'late'}`, style: `left:${RING}px` }, near ? '♪' : off < 0 ? '◂ early' : 'late ▸'));
    if (fin) { if (foes && !greet) parry(near); else land(near); douse(); if (!still && shakes()) low.animate([{ translate: '0 0' }, { translate: '3px 4px' }, { translate: '-3px 1px' }, { translate: '0 0' }], { duration: 200 }); }
    if (foes) { // blocked: the blow stops at the guard, and right on the beat it goes straight back
      if (isBack(k + 1)) { mine?.guard('held', 420); theirs?.hurt(near ? 0.5 : 0.25); } // the riposte is the hit back
      else if (near) { mine?.guard('held'); setTimeout(() => { if (lane.isConnected && mine) { mine.guard('back', 520); slashAt(lane, 2, RING + 66, 58, 1, ''); theirs?.hurt(0.9); } }, still ? 0 : 170); } else { mine?.guard('held', 700); theirs?.hurt(0.25); }
      o.onHit(k, d); answered(k, j); return;
    }
    if (isBack(k)) { setTimeout(() => { if (lane.isConnected) { theirs?.hurt(0.9); slashAt(lane, d, RING + 66, 58, 1, ''); } }, still ? 0 : RIFF.ms * RIFF.lands * 0.5); tell(); }
    if (mine) { mine.riff(d, fin ? 1.7 : 1); setTimeout(() => { if (lane.isConnected) slashAt(lane, d, RING, 58, 1, ''); }, still ? 0 : RIFF.ms * RIFF.lands * 0.5); }
    o.onHit(k, d);
    if (k < end) onward(k); else label();
    if (fin) {
      if (isBack(k)) o.onBack?.(part[k], j); else o.onRight?.(part[k], j); pips?.children[part[k]].classList.add('got');
      if (k < end) { over.push(j); turnTo(k); }
    }
    if (k === end) settle(j); else if (own) line();
  }
  function key(e: KeyboardEvent): void {
    const d = KEYS[e.key.toLowerCase()];
    if (d === undefined || paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    hit(d, e.timeStamp);
  }
  const keyUp = (e: KeyboardEvent) => { const d = KEYS[e.key.toLowerCase()]; if (d !== undefined) lift(d); };
  for (const [d, b] of drums.entries()) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); hit(d as Drum, e.timeStamp); });
    for (const up of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(up, () => lift(d as Drum));
    b.addEventListener('click', (e) => { if (e.detail === 0) { hit(d as Drum, e.timeStamp); lift(d as Drum); } }); // the keyboard's own press on a button
  }
  const GAP = Math.min(190, (800 - RING) / Math.max(...cards.map((_, i) => part.filter((q) => q === i).length - 1))); // how far apart they stand in line
  /** At their own pace: the next note waits at the ring, and the others stand in line behind it. */
  function line(): void { notes.forEach((n, k) => { const back = k - taps.length; n.style.transform = `translateX(${RING - NOTE / 2 + Math.max(0, back) * GAP}px)`; n.classList.toggle('now', back === 0); n.hidden = part[k] !== part[Math.min(end, taps.length)]; }); if (still) burn(); }
  /** With less motion, a fact's notes stand in a row, and a string shows one fact at a time. */
  function row(i: number): void { const s = part.indexOf(i), n = part.filter((p) => p === i).length; notes.forEach((x, k) => { x.hidden = part[k] !== i; const from = theirs ? 200 : 90; x.style.transform = `translateX(${RING + from + (k - s) * Math.min(190, (780 - from - RING) / Math.max(1, n - 1))}px)`; }); }
  /** The pauses, as long notes: the ones on their way, the one that's burning, and one going out. */
  let lit: { since: number; ms: number } | null = null, out: Span | null = null, outAt = 0;
  const heat = (t: number) => { const e = lit ? t - lit.since : 0; return !lit ? 0 : e < lit.ms ? 0.2 + 0.8 * (e / lit.ms) : 1 + 0.35 * (1 - Math.exp(-(e - lit.ms) / 2200)); };
  /** Where a note's middle is on the lane right now. */
  const spot = (k: number) => (own || still ? new DOMMatrixReadOnly(getComputedStyle(notes[k]).transform).m41 + NOTE / 2 : Math.max(RING - HOLD * SPEED, x(k, Math.min(lap(), beats.due[Math.min(end, taps.length)] + HOLD))));
  const isBig = (k: number) => !!o.power && part[k] === cards.length - 1, hueAt = (k: number) => (isTheirs(k) ? foeGlow : glow);
  function burn(): void {
    if (paused) { if (!still) requestAnimationFrame(burn); return; }
    const t = performance.now(), spans: Span[] = [];
    for (const b of beats.big) if (b > taps.length && !isBack(b) && !(still && part[b] !== part[Math.min(end, taps.length)])) if (!own || part[b] === part[Math.min(end, taps.length)]) spans.push({ from: spot(b - 1), to: spot(b), heat: 0, big: isBig(b), hue: hueAt(b), fade: el.classList.contains('over') ? 0 : 1 });
    if (lit) { const k = Math.min(end, taps.length), to = Math.max(RING, spot(k)); spans.push({ from: still && !own ? spot(k - 1) : RING, to, heat: still ? 0.8 : heat(t), big: isBig(k), hue: hueAt(k), fade: 1, ...(still && !own ? { hoop: to } : {}) }); }
    else if (out) { const f = still ? 0 : 1 - (t - outAt) / 280; if (f > 0) spans.push({ ...out, fade: f }); else out = null; }
    fire.draw(t, spans);
    if (!still && el.isConnected && !(el.classList.contains('over') && !out)) requestAnimationFrame(burn);
  }
  /** It goes out: used up by the answer, or let go by a wrong one. */
  const douse = () => { if (!lit) return; const t = performance.now(), k = Math.min(end, taps.length - 1); out = { from: RING, to: RING, heat: heat(t), big: isBig(k), hue: hueAt(k), fade: 1 }; outAt = t; lit = null; if (still) burn(); };
  /** With the beat: the drummer's taps, then the notes, on clock time. */
  function frame(): void {
    if (!open || !el.isConnected) { if (!el.isConnected) { hushKit(); settle({ out: 'pass', offs: [] }); } return; }
    if (paused) { raf = requestAnimationFrame(frame); return; }
    if (isTheirs(taps.length) && !lastOf(beats, taps.length) && lap() >= beats.due[taps.length]) blow(taps.length);
    if (isTheirs(taps.length) && lastOf(beats, taps.length) && !waits && lap() >= beats.due[taps.length] + LATE + o.lag) { landed(taps.length, { out: 'pass', offs: [] }); if (!open) return; }
    const now = lap(), next = beats.due[taps.length], holds = waits || !isTheirs(taps.length);
    if (holds && !holdAt && now >= next + HOLD) { // nobody's played this one yet: it stops in the ring, and everything behind it stops, too
      holdAt = t0 + held + next + HOLD; el.classList.add('bhold');
      slides.forEach((a, i) => { if (i >= taps.length) { a.pause(); a.currentTime = next + HOLD + 40; } });
    }
    if (holdAt && !frozen && !waited && coach.waits && !isTheirs(taps.length) && performance.now() - holdAt > 1300) { waited = true; tell(coach.waits); }
    while (rung < N && now >= beats.due[rung] - 150) { pulse(Math.max(0, beats.due[rung] - now) / 1000); rung++; } // the drummer's soft tap under each beat, a moment ahead, so a wait never leaves one behind
    const beat = [...beats.call, ...beats.due].filter((t) => t <= now).length, C = beats.call.length;
    if (beat !== last) {
      last = beat;
      const side = beat % 2 ? 'left' : 'right';
      if (beat >= 1 && beat <= C) { const n = beat - 1; flash(slots[n], 'called'); flash(cricket, side); pose(beat === part.lastIndexOf(0) + 1 ? 'both' : side); if (coach.show) { if (still) notes.forEach((x, k) => x.classList.toggle('now', k === n)); ghosts[n]?.classList.add('played'); flash(ring, 'on'); if (!hidden(n)) { const b = drums[beats.hits[n]]; b.classList.add('down', 'shown'); setTimeout(() => b.classList.remove('down', 'shown'), 300); } } }
      else if (beat > C) { flash(cricket, side); flash(ring, 'pulse'); pose(beat === C + N ? 'both' : side, 130); notes.forEach((n, k) => n.classList.toggle('now', k === beat - C - 1)); }
      if (beat === C) { el.classList.add('yours'); if (C) later(() => { if (!el.isConnected || taps.length) return; el.classList.remove('calling', 'showing'); hop(false); tell(coach.yours); }, still ? 0 : 420); }
    }
    raf = requestAnimationFrame(frame);
  }
  return {
    el, waited: () => waited,
    play: () => new Promise<Judged[]>((ok) => {
      done = ok; open = true; t0 = performance.now() + 40;
      document.addEventListener('keydown', key, true); document.addEventListener('keyup', keyUp, true); document.addEventListener('visibilitychange', lookedAway);
      label();
      if (own) { el.classList.add('yours'); tell(isTheirs(0) ? coach.theirs : coach.yours); line(); if (duel) { const turn = () => { if (!open || !el.isConnected) return; if (isTheirs(taps.length) && !lastOf(beats, taps.length)) blow(taps.length); later(turn, 760); }; later(turn, 760); } }
      else {
        beats.call.forEach((t, n) => { countCue((t + 40) / 1000); tap((t + 40) / 1000, hidden(n) ? null : beats.hits[n], plays[n].sign ? cards[part[n]].op : 'num', 1, plays[n].say === '='); }); // his chirp, and his sticks
        if (beats.call.length) { el.classList.add('calling'); if (coach.show) { el.classList.add('showing'); hop(true); } }
        tell(isTheirs(0) ? coach.theirs : coach.listen);
        if (still) row(0);
        else slides = notes.map((n, k) => n.animate([{ transform: `translateX(${Math.round(x(k, -40) - NOTE / 2)}px)` }, { transform: `translateX(${Math.round(RING - HOLD * SPEED - NOTE / 2)}px)` }], { duration: beats.due[k] + HOLD + 40, fill: 'both' })); // it slides in, and stops in the ring if nobody plays it
        if (!still) ghosts.forEach((n, k) => n.animate([{ transform: `translateX(${Math.round(RING + (beats.call[k] + 40) * SPEED - NOTE / 2)}px)` }, { transform: `translateX(${Math.round(RING - NOTE / 2)}px)` }], { duration: beats.call[k] + 40, fill: 'both' }));
        raf = requestAnimationFrame(frame);
      }
      burn(); lookedAway();
      const t = testHook();
      if (t) t.beat = { card: cards[0], beats, own, t0, open: () => open, at: () => taps.length, lap };
    }),
    say(kind, text, more) { tell(); says.replaceChildren(h('b', { class: `bw ${kind}` }, text), ...(more ? [h('span', { class: 'bmore' }, more)] : [])); el.dataset.kind = kind; if (mine) { if (kind === 'good') setTimeout(() => { if (el.isConnected) mine.pose('cheer'); }, still ? 0 : RIFF.ms + 40); } pose(kind === 'good' ? 'cheer' : kind === 'oops' ? 'bonk' : kind === 'ok' ? 'both' : 'up', 0); const i = part[Math.min(end, Math.max(0, taps.length - 1))]; slots.forEach((s, k) => { if (part[k] !== i) return; s.classList.add('lit'); if (lastOf(beats, k)) s.textContent = plays[k].say; }); eqs.forEach((e, k) => { e.hidden = k !== i; }); },
    replay: () => again(part[Math.min(end, Math.max(0, taps.length - 1))]),
    tick(k) { flash(ring, 'pulse'); flash(cricket, k % 2 ? 'left' : 'right'); pose(k % 2 ? 'left' : 'right', 130); },
    close() { away(); document.removeEventListener('keyup', keyUp, true); if (open) hushKit(); else calm(0.2); settle({ out: 'pass', offs: [] }); el.classList.add('gone'); setTimeout(() => el.remove(), still ? 0 : 220); },
  };
  /** One of the line's facts, once more in its own rhythm. Settles as its answer sounds. */
  function again(i: number): Promise<void> {
      const ks = plays.map((_, k) => k).filter((k) => part[k] === i); let t = 420;
      for (const [n, k] of ks.entries()) { if (n) t += Math.min(900, beats.due[k] - beats.due[k - 1]); later(() => { if (!el.isConnected || el.classList.contains('gone')) return; flash(slots[k], 'called'); echo(plays[k].sign ? cards[i].op : 'num', n === ks.length - 1, beats.hits[k], plays[k].say === '='); if (n === ks.length - 1) flash(slots[k], 'home'); pose(n % 2 ? 'left' : 'right'); }, t); }
      return new Promise((ok) => later(ok, t));
  }
}

export type { FactCard };
