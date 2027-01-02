/**
 * Verde · the battle screen (M2a) [Sean 12/19: "a more straightforward 2D setup like Heroes of Might &
 * Magic… we could replicate the way units moved in the Heroes games with just a few picture edits"].
 *
 * The whole stage: the hex field on the left (the army facing right, the monsters facing left), a
 * card for the stack whose turn it is on the right (with a button for each target, so the keyboard
 * and read-aloud reach every action), and the shown work of the last hits along the bottom. Tap a
 * lit hex to move there, or a ringed enemy to attack it. A group strikes from the side the mouse points at, or the side
 * picked with 🧭 or a tap on a touch screen (M3y) [Sean 12/28: "select which angle you attack from"]. Every hit's math pops up big on the field as it
 * lands (hitmath.ts) [Sean 12/21: "No math should be hidden in Verde"]. The monsters take their turns on their own,
 * a step at a time, on clock time; a tap hurries them along; less motion skips the animations.
 *
 * When the student attacks, a math fact is played first, in rhythm, along the bottom (M5, beatview.ts) [Sean 12/30]: each right number is one of the
 * group's three attacks, and how it went adds tenths to the hit. Auto-battle has no rhythm. Once a round an enemy's attack is a fact the enemy plays,
 * and the student can finish it to block (M5b, block.ts).
 *
 * Screen only: the rules are in fight.ts.
 */
import { Q } from '../math/rational';
import { h } from './dom';
import { screen, speaker, testHook } from './ui';
import { lessMotion } from './mapview';
import { unitSvg } from './unitart';
import { SHOT_ICON, TRICK_WORDS, UNITS } from './army';
import { PALE, type Field } from './fields';
import { RIFF, STRIKE, riff, facings, flight, gaitOf, hops, knocked, lob, loose, ram, settle, strike, toward, tripMs, hopFor } from './motion';
import { FIELD_COLS, FIELD_ROWS, TOWER_ROWS, sectionAt, wallSum, gateOf, homeSide, against, canRoot, canSpit, spit, FIREBALL, sendRoots, workName, isWall, active, alive, othersHit, pathTo, runTo, sideWords, strikeFrom, strikeSpot, attack, autoFight, canHit, canShoot, castSpell, castSum, castingLeft, ANSWER, guardFrom, comingAt, GUARDS, eachOf, fieldHex, fighter, healthOf, hpOf, moveTo, rallySums, reach, retreat, skillTenths, skip, speedOf, spellProblem, spentOf, aiMove, timesOf, wait as waitTurn, waitProblem, type Cast, type Fight, type Fighter, type Hit, hedgeOf, hedgeWords } from './fight';
import { AIMED, BOLTS, SCHOOL_COLOR, THORNS, spell, type SpellId } from './spells';
import type { PeopleId, RulerChoice } from './data';
import { GEAR } from './gear';
import { art, beatPic, fxPic, gearPic, hasFrame, portrait, rivalPortrait, shooterSvg, unitFrame, wallPics, type UnitFrame } from './art';
import { block, gap, openGate, paintedTower, sprouts, tower, wallDefs, wallHex } from './ramparts';
import { battleStory, hitMath, hitWindow } from './hitmath';
import { why, whyLine, whyMarked } from './why';
import { idleFrame } from './idle';
import { acornLands, hitSound, moveSound, spellSound, swingSound, tumbleSound, warmSounds } from './sfx';
import { distance, type Hex } from './island';
import { factCard, firstTurn, stringOf, weakest, factHelp, factText, markSteps, recordFact, stepWords, type Drum, type FactLog } from './facts';
import { power, topOf, type Power } from './ultimate';
import { endingOf, powerNext } from './finishers';
import { flurry } from './flurry';
import { LEVELS, backNote, beatsFor, lastOf, settleLag, settleTempo, stringBeats, stringNext, tenthsFor, together } from './beat';
import { BEAT_PICS, openTrack, type Track } from './beatview';
import { backCard, blockBeats, blockCard, newToBlocks, noteBack, noteBlock } from './block';
import { coachFor, noteTaught } from './coach';
import { cue } from './sfx';
import { hush } from './music';
import { arenaDrums } from './drumtime';

export interface FightCtx {
  start: Fight;
  ruler: RulerChoice;
  /** The monsters' stack name ("the Rock Golems of the Golem Quarry"). */
  foeName: string;
  /** The battle is over (won, lost or fled): the realm takes it from here. */
  done: (f: Fight) => void;
  /** Where the battle is fought (`fieldFor`). */
  field?: Field;
  /** The field is ready for the student's turn, and the student has just acted (for the first battle's tip, guide.ts). */
  ready?: () => void; acted?: () => void;
  /** The student has picked a side to strike from (for its tip). */
  sided?: () => void;
  /** Raiders at a town's gate (M2z): the town, its people (for the look of its wall), and whether the ruler is home, and so in the fight. */
  guard?: { town: string; people: PeopleId; home: boolean };
  /** A neighbor's town the army is attacking (M3e), and its people. */
  siege?: { town: string; people: PeopleId };
  /** The rival ruler in this fight: their picture (M3e). */
  rival?: { portrait: string };
  /** The Wait button is open (opens.ts: it comes after the first battles). */
  canWait?: boolean;
  /** A practice battle in the arena: nothing is at stake, and its time is the arena's drums (M5h). */
  practice?: boolean;
  /** The rhythm (M5). `after`: how many of the student's attacks go by without it, in their very first battle (M5j). `pace`: the teacher's setting, if there is one. `save` keeps the facts after each play. */
  rhythm?: { facts: FactLog; pace?: 'beat' | 'own'; seed: number; day: number; save: (f: FactLog) => void; level?: number; after?: number }; // level: the rhythm is picked, as in the practice arena, and playing well doesn't move the student's own
}

/*
 * Hex geometry: pointy-top hexes in odd-r rows, as on the map, a little flatter than they are wide
 * (RY), as ground seen from the side is. That leaves TOP free above the first row: the painted
 * scenery shows there, and a tall unit in that row (the Elder Treant) stays clear of the bar above.
 */
const R = 40, RY = 36, W = Math.sqrt(3) * R, STEP = 1.5 * RY;
const FIELD_W = Math.round(W * FIELD_COLS + W / 2), FIELD_H = 440, TOP = FIELD_H - (2 * RY + STEP * (FIELD_ROWS - 1));
const cx = (x: number, y: number) => W / 2 + x * W + (y & 1 ? W / 2 : 0);
const cy = (y: number) => TOP + RY + y * STEP;
const corner = (x: number, y: number) => Array.from({ length: 6 }, (_, k) => {
  const a = (Math.PI / 180) * (60 * k - 30);
  return `${(cx(x, y) + R * Math.cos(a)).toFixed(1)},${(cy(y) + RY * Math.sin(a)).toFixed(1)}`;
}).join(' ');
const UNIT_PX = 60;
/** The mark each of the rhythm's three attacks leaves where it lands: a quick jab, one from above, and a wide swing (coded until Sean's `rhythm-slashes` come). */
const SLASH = ['<svg viewBox="-60 -40 120 80" width="120" height="80"><g fill="none" stroke-linecap="round"><path d="M-44 0H34" stroke="#fff6c8" stroke-width="11"/><path d="M-44 0H40" stroke="#f0a81c" stroke-width="5"/><path d="M26-15 44 0 26 15" stroke="#f0a81c" stroke-width="6"/></g></svg>',
  '<svg viewBox="-60 -70 120 110" width="120" height="110"><g fill="none" stroke-linecap="round"><path d="M-34-58C16-50 36-16 26 28" stroke="#efe2ff" stroke-width="14"/><path d="M-34-58C16-50 36-16 26 28" stroke="#8a55e0" stroke-width="6"/></g></svg>',
  '<svg viewBox="-70 -50 140 100" width="140" height="100"><g fill="none" stroke-linecap="round"><path d="M-54-18C-20 34 30 34 58-14" stroke="#e2ffd6" stroke-width="15"/><path d="M-54-18C-20 34 30 34 58-14" stroke="#3f9f48" stroke-width="7"/></g></svg>'];
/** The spells whose flipbook plays once, this big, over everyone they touch; and how long the ones that take their own time run (ms). */
const FX_BIG: Partial<Record<SpellId, number>> = { rally: 300, 'clean-sweep': 340, unravel: 210 }, FX_MS: Partial<Record<SpellId, number>> = { rally: 1450, lightning: 900, 'doom-bolt': 1350, 'clean-sweep': 1350 };
/** What each rival's enchantment on their own town throws: its place on the charms' sheet (flying in the first four, landing in the last four). Aurora Ward has no picture of its own. */
const CHARMS = ['Owl Watch', 'Candle Guard', 'Hidden Doors', 'Snowball Towers'];
/** The flash where a blow lands. */
const BURST = '<svg viewBox="-30 -30 60 60" width="60" height="60"><path d="M0-28 5-10 20-20 11-5 28 0 11 5 20 20 5 10 0 28-5 10-20 20-11 5-28 0-11-5-20-20-5-10Z"/><circle r="8"/></svg>';
/** The rows a town's two towers stand in, on the wall (M2z). */
/** Coded pictures drawn facing left (the army turns them to face the monsters). Painted frames all face right, and the monsters are turned [Sean 12/19]. */
const FACES_LEFT = new Set(['squirrel']);
/** Knocked out, these fall apart where they stand; the others turn and run off as they fade. */
const CRUMBLES = new Set(['golem', 'iron']);
/** Where a painted unit's feet stand inside its 60 x 60 box: the hex's middle is at (30, 36). */
const FEET_Y = 36 + RY * 0.45;

/** Lay a painted frame's picture on the unit by its feet. */
function placeFrame(img: HTMLImageElement, unit: string, side: string, frame: UnitFrame): boolean {
  const fr = unitFrame(unit, frame);
  if (!fr) return false;
  const k = 1 / fr.scale, ax = fr.ax * k;
  img.src = fr.src;
  img.style.cssText = `width:${fr.w * k}px;height:${fr.h * k}px;left:${30 - ax}px;top:${FEET_Y - fr.ay * k}px;transform-origin:${ax}px 100%;${side === 'foe' ? 'transform:scaleX(-1)' : ''}`;
  return true;
}

/** Put a painted frame on a unit (stand, step, strike, hit or flee); false when the unit has only its coded drawing. */
function setFrame(el: HTMLElement, unit: string, side: string, frame: UnitFrame): boolean {
  const img = el.querySelector<HTMLImageElement>('img.fsprite'), waiting = frame === 'step' && !!el.querySelector('[data-idle="step"]');
  if (!img || !placeFrame(img, unit, side, waiting ? 'stand' : frame)) return false;
  el.dataset.frame = frame;
  showIdle(el, waiting ? 'step' : 'stand');
  return true;
}
/** Which way a unit faces: 1 to the right, -1 to the left. The army's own way is right, the monsters' left. */
const ownWay = (side: string): 1 | -1 => (side === 'army' ? 1 : -1);
function face(el: HTMLElement | null | undefined, side: string, way: number): void { const pic = el?.querySelector<HTMLElement>('.fpic'); if (pic && way) pic.style.scale = Math.sign(way) === ownWay(side) ? '' : '-1 1'; }

/**
 * Show an idle picture on a unit that's standing, or its step on a walk. Those pictures wait beside the main one, already
 * loaded and placed, and only trade places, so a fast wingbeat never blinks. On a unit that stands on its feet, one fades
 * into the next (`.off` in style.css); wings and feet on the move trade at once.
 */
function showIdle(el: HTMLElement, frame: 'stand' | 'idle1' | 'idle2' | 'step'): void {
  if ((el.dataset.idle ?? 'stand') === frame) return;
  el.dataset.idle = frame;
  el.querySelectorAll<HTMLImageElement>('img.fsprite, img.fidle').forEach((img) => img.classList.toggle('off', (img.dataset.idle ?? 'stand') !== frame));
}

/** A battlefield's painting (the meadow's, for one without its own). */
export function fieldArt(field: Field = 'meadow'): string | null {
  const b = art().battle ?? {};
  return b[field] ?? b.meadow ?? null;
}

const plural = (n: number, u: { name: string; plural: string }) => `${n} ${n === 1 ? u.name : u.plural}`;
const stackName = (x: Fighter) => plural(x.count, UNITS[x.unit]);
/** A stack's health, with its math: "❤️ 3 × 12 = 36.0", or what's left once it's been hit. */
const healthWords = (x: Fighter) => `❤️ ${healthOf(x).toDecimal(1)} health${Q.fromJSON(x.hurt).eq(Q.int(0)) ? '' : ' left'}`;
/** And how that adds up, a tap away (M5d): "5 Rock Golems: 5 × 15 = 75.0", or with the one in front hurt, "4 × 15 + 6.4 = 66.4". */
const healthSum = (x: Fighter): string => { const top = healthOf(x).sub(Q.int((x.count - 1) * hpOf(x))), whole = top.eq(Q.int(hpOf(x))); return `❤️ ${stackName(x)}: ${whole ? `${x.count} × ${hpOf(x)} = ` : x.count > 1 ? `${x.count - 1} × ${hpOf(x)} + ${top.toDecimal(1)} = ` : ''}${healthOf(x).toDecimal(1)}`; };
/** The way a strike goes from each side. */
const SIDE_ARROW: Record<string, string> = { left: '➡️', right: '⬅️', 'upper left': '↘️', 'upper right': '↙️', 'lower left': '↗️', 'lower right': '↖️' };
const sideWord = (x: Fighter) => (x.side === 'army' ? 'Your' : 'The');

export function fightScreen(ctx: FightCtx): void {
  let f: Fight = { ...ctx.start, ...(ctx.rhythm && !ctx.rhythm.after ? { drums: true } : {}), ...(testHook()?.luck ? { luck: testHook()!.luck as Fight['luck'] } : {}) }; // with drums, the other side fights in step (M5)
  let busy = false, hurry = false, ended = false;
  let book = false, aim: SpellId | null = null, now: string | null = null; // the spell list is open; a spell is waiting for its target; what's being cast, in words
  let own = false; // the roots being aimed are an Elder Treant's own (M3e)
  let puffed = false; // the Dragonling's cheeks are full: it's waiting for somebody to spit at (M5)
  let pick: number | null = null; // the enemy whose side is being picked (M3y)
  let plainFirst = ctx.rhythm?.after ?? 0; // attacks still to go by without the drums. In that battle nobody fights in step, and nobody's attack is a fact to block
  let facts = ctx.rhythm?.facts, plays = 0, calm = 0, guarded = 0, answering = false; // answering: the last enemy fact was blocked on the beat, and nobody's hit back yet // the facts so far, how many this battle; until `calm` a tap belongs to the drums, and hurries nothing (M5)
  const still = lessMotion();
  const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, still || hurry ? 0 : ms));
  /** Time to read: kept with less motion too (words staying put aren't motion), but a tap still hurries it. */
  const read = (ms: number) => new Promise<void>((ok) => {
    const end = performance.now() + ms, look = () => (hurry || performance.now() >= end || !fieldEl.isConnected ? ok() : void setTimeout(look, 40));
    look();
  });

  /** What goes with the drums keeps its time: no tap hurries it, and less motion doesn't shorten it (M5d). */
  const hold = (ms: number) => new Promise<void>((ok) => { const end = performance.now() + ms, look = () => (performance.now() >= end || !fieldEl.isConnected ? ok() : void setTimeout(look, 16)); look(); });

  /** Play a movement on a unit's body (motion.ts): never with less motion, or while the student is hurrying. */
  const play = (el: HTMLElement | null | undefined, frames: Keyframe[], ms: number) => { if (el && !still && !hurry) el.querySelector('.fpic')?.animate(frames, { duration: ms }); };

  const unitEls = new Map<number, HTMLElement>();
  let fieldEl: HTMLElement, logEl: HTMLElement, panelEl: HTMLElement, topEl: HTMLElement;

  function hook() {
    const t = testHook();
    if (t) t.fight = f;
  }

  /** What to read aloud: whose turn it is, and the last hits. */
  function words(): string {
    const me = active(f);
    const turn = f.over ? '' : me ? `${me.side === 'army' ? 'Your' : 'The'} ${stackName(me)} ${me.count === 1 ? 'is' : 'are'} ${me.side === 'army' ? 'up.' : 'moving.'}` : '';
    const last = battleStory(f).slice(-2).map((x) => x.brief).join(' ');
    if (book && f.magic) return `Your spells. ${castingLine()} ${castable().map((id) => { const s = spell(id)!; return `${s.name}, ${s.mana} mana. ${s.short} ${spellProblem(f, id) ?? ''}`; }).join(' ')}`;
    return `Round ${f.round}. ${turn} ${last} ${f.rival ? rivalLine() : ''}`.trim();
  }

  function unitEl(x: Fighter): HTMLElement {
    const painted = !!unitFrame(x.unit, 'stand');
    const el = h('div', { class: `funit ${x.side} ${painted ? 'painted' : FACES_LEFT.has(x.unit) ? 'faces-left' : ''}`, style: `left:${cx(x.x, x.y) - UNIT_PX / 2}px;top:${cy(x.y) - UNIT_PX / 2 - 6}px;--row:${10 + x.y};--t:${-Math.round(performance.now() + x.id * 730)}ms`, 'data-u': x.unit, 'data-flies': UNITS[x.unit].flies ? '' : undefined, 'aria-hidden': 'true' });
    const pic = h('div', { class: 'fpic' });
    if (painted) {
      pic.append(h('img', { class: 'fsprite', alt: '', draggable: 'false' }));
      if (!still) for (const fr of ['idle1', 'idle2', 'step'] as const) {
        if (!hasFrame(x.unit, fr)) continue;
        const img = h('img', { class: 'fidle', alt: '', draggable: 'false', 'data-idle': fr }) as HTMLImageElement;
        placeFrame(img, x.unit, x.side, fr);
        img.classList.add('off');
        pic.append(img);
      }
    } else pic.innerHTML = unitSvg(x.unit, UNIT_PX);
    el.append(pic, h('span', { class: 'fcount' }, String(x.count)));
    if (x.dizzy) el.append(dizzyEl());
    if (x.rooted) el.append(rootsEl());
    if (painted) setFrame(el, x.unit, x.side, 'stand');
    return el;
  }
  /** The town's wall, its open gate and its towers, standing on their hexes among the rows of units (M2z). */
  function rampart(): HTMLElement[] {
    const g = f.gate, people = (ctx.guard ?? ctx.siege)?.people ?? 'hive', pics = wallPics(people), theirs = homeSide(f) === 'foe', turn = theirs ? ' scale(-1 1)' : '', G = gateOf(f); // a neighbor's archers face the other way (M3e)
    // A rival's enchantment on the town floats over its side of the field (M3f).
    const charms = g?.charm ? [0, 3, 6].map((y) => h('span', { class: 'fcharm', style: `left:${cx(theirs ? 9 : 1, y) - 14}px;top:${cy(y) - 62}px`, 'aria-hidden': 'true' }, g.charm!.icon)) : [];
    if (!g?.wall) return charms;
    const piece = (cls: string, x: number, y: number, inside: string, z = 0) => { const el = h('div', { class: `fwall ${cls}`, style: `left:${cx(x, y) - 60}px;top:${cy(y) - 120}px;--row:${10 + y + z}`, 'aria-hidden': 'true' }); el.innerHTML = `<svg viewBox="-60 -120 120 160" width="120" height="160">${inside}</svg>`; return el; };
    const out: HTMLElement[] = [...charms], joined = !!(pics('section') && pics('pillar') && pics('post'));
    if (joined) { const defs = h('div', { class: 'fwalldefs', 'aria-hidden': 'true' }); defs.innerHTML = `<svg width="0" height="0">${wallDefs(pics)}</svg>`; out.push(defs); }
    /** How far across the wall's hex in the next row is: past the front edge it goes on zigzagging, and it stops at the gate and at the back. */
    const across = (y: number, by: 1 | -1): number | null => { const to = y + by, near = to >= FIELD_ROWS ? y - by : to; if (to < 0 || to === G.y) return null; const a = sectionAt(f, y), b = sectionAt(f, near); return cx(b.x, near) - cx(a.x, y); };
    for (let y = 0; y < FIELD_ROWS; y++) for (let x = 0; x < FIELD_COLS; x++) {
      if (f.gate!.down?.includes(y) && sectionAt(f, y).x === x) { out.push(piece('gap', x, y, gap(people, pics), -1)); continue; } // knocked down (M3g): a unit can stand here
      if (!isWall(f, { x, y })) continue;
      const up = !!g.towers && TOWER_ROWS.includes(y), pic = up ? pics('tower') : null;
      const manned = pic ? `<g class="ftower" transform="translate(0 30)${turn}">${paintedTower(people, pic, shooterSvg(people, 40), 132)}</g>` : null; // a painted tower stands on the hex itself; a drawn one stands on its block of wall
      out.push(piece(`sec${y} ${theirs ? 'theirs' : ''}`, x, y, joined ? wallHex(people, pics, y, across(y, -1), across(y, 1), STEP, manned, Math.abs(y - G.y) === 1 ? 'gate' : y === FIELD_ROWS - 1 ? 'front' : undefined) : block(people) + (up ? `<g class="ftower" transform="translate(0 6) scale(1.3)${turn}">${tower(people, shooterSvg(people, 32))}</g>` : '')));
    }
    const gate = openGate(people, joined);
    out.push(piece('fgate', G.x, G.y, gate.far, -1), piece('', G.x, G.y, gate.near, 1));
    return out;
  }
  const pose = (el: HTMLElement | null | undefined, id: number, frame: UnitFrame) => {
    const x = f.fighters.find((a) => a.id === id);
    if (el && x) setFrame(el, x.unit, x.side, frame);
  };

  /** Units waiting on the field move a little, on clock time, until the battle leaves the screen [Sean 12/20]. */
  function idle(now: number): void {
    if (!fieldEl.isConnected) return;
    for (const [id, el] of unitEls) {
      if (el.dataset.frame !== 'stand') continue; // moving, striking, hit or running off
      const x = f.fighters.find((a) => a.id === id);
      if (x) showIdle(el, idleFrame(now, id, !!UNITS[x.unit].flies, { idle1: hasFrame(x.unit, 'idle1'), idle2: hasFrame(x.unit, 'idle2') }));
    }
    requestAnimationFrame(idle);
  }

  /* ---- which side to strike from (M3y) [Sean 12/28] */

  /** The enemy whose side is being picked, if it can still be struck up close. */
  const picked = (): Fighter | null => { const me = active(f), t = pick === null || busy || aim || book ? undefined : alive(f).find((x) => x.id === pick); return me && t && canHit(f, me, t) === 'melee' ? t : null; };
  /** What striking from there brings: a rider's run, or everyone the blow lands on. `short` goes on the hex. */
  function brings(me: Fighter, t: Fighter, from: Hex): { short: string; words: string } | null {
    const trick = UNITS[me.unit].trick, run = trick === 'charge' ? runTo(f, me, from) : 0, also = othersHit(f, me, t, from);
    if (run) { const by = `× ${timesOf({ luck: null, charge: run }).toDecimal(1)}`; return { short: by, words: `${run} ${run === 1 ? 'hex' : 'hexes'} to run: ${by.replace(' ', '\u00a0')}` }; }
    return also.length ? { short: `hits ${also.length + 1}`, words: `hits ${also.length + 1} groups` } : null;
  }
  const isHex = (a: Hex | null, b: Hex | null) => !!a && !!b && a.x === b.x && a.y === b.y;
  const here = (me: Fighter, s: Hex) => isHex(me, s);
  const fromWords = (me: Fighter, t: Fighter, s: Hex) => (here(me, s) ? 'From here' : `From the ${sideWords(s, t)}`);
  /** The side the mouse is on: near the enemy's middle, the side its button would use. */
  function sideAt(svgEl: SVGElement, e: MouseEvent, me: Fighter, t: Fighter): Hex {
    const box = svgEl.getBoundingClientRect(), px = ((e.clientX - box.left) * FIELD_W) / box.width - cx(t.x, t.y), py = ((e.clientY - box.top) * FIELD_H) / box.height - cy(t.y);
    if (Math.hypot(px, py) < R * 0.42) return strikeSpot(f, me, t)!;
    const off = (s: Hex) => { const d = Math.abs(Math.atan2(cy(s.y) - cy(t.y), cx(s.x, s.y) - cx(t.x, t.y)) - Math.atan2(py, px)); return Math.min(d, 2 * Math.PI - d); };
    return [...strikeFrom(f, me, t)].sort((a, b) => off(a) - off(b))[0];
  }
  /**
   * Show where a strike would come from: every side it could use ringed in gold, an arrow from the chosen one, the group
   * itself standing there, and what that side brings. Drawn over the field and never in the way of a tap.
   */
  function showSides(t: Fighter | null, at: Hex | null): void {
    fieldEl?.querySelectorAll('.fsides, .fghost').forEach((x) => x.remove());
    const me = active(f);
    if (!t || !at || !me || busy) return;
    const spots = strikeFrom(f, me, t), arrow = (s: Hex, big: boolean) => {
      const [dx, dy] = toward(cx(t.x, t.y) - cx(s.x, s.y), cy(t.y) - cy(s.y)), n = big ? 15 : 8, mx = (cx(t.x, t.y) + cx(s.x, s.y)) / 2, my = (cy(t.y) + cy(s.y)) / 2, p = (a: number, b: number) => `${(mx + dx * a - dy * b).toFixed(1)},${(my + dy * a + dx * b).toFixed(1)}`;
      return `<polygon class="fsarrow ${big ? 'big' : ''}" points="${p(n, 0)} ${p(-n * 0.7, n * 0.85)} ${p(-n * 0.3, 0)} ${p(-n * 0.7, -n * 0.85)}"/>`;
    };
    const layer = (cls: string, inside: string) => { const el = h('div', { class: `fsides ${cls}`, 'aria-hidden': 'true' }); el.innerHTML = `<svg viewBox="0 0 ${FIELD_W} ${FIELD_H}" width="${FIELD_W}" height="${FIELD_H}">${inside}</svg>`; return el; };
    fieldEl.querySelector('.fhexes')!.after(layer('under', spots.map((s) => `<polygon class="fside ${isHex(s, at) ? 'on' : ''}" points="${corner(s.x, s.y)}"/>`).join(''))); // the gold lies on the ground, under everyone's feet
    if (!here(me, at)) {
      const ghost = h('div', { class: `funit ghost painted ${me.side}`, style: `left:${cx(at.x, at.y) - UNIT_PX / 2}px;top:${cy(at.y) - UNIT_PX / 2 - 6}px;--row:${10 + at.y}`, 'aria-hidden': 'true' }, h('div', { class: 'fpic' }, h('img', { class: 'fsprite', alt: '', draggable: 'false' })));
      if (setFrame(ghost, me.unit, me.side, 'stand')) { face(ghost, me.side, cx(t.x, t.y) - cx(at.x, at.y)); ghost.classList.add('fghost'); fieldEl.querySelector('.funits')!.append(ghost); }
    }
    fieldEl.append(layer('over', spots.map((s) => arrow(s, isHex(s, at))).join('') + spots.map((s) => { const b = brings(me, t, s); return b ? `<text class="fslabel" x="${cx(s.x, s.y).toFixed(1)}" y="${(cy(s.y) + RY * 0.72).toFixed(1)}">${b.short}</text>` : ''; }).join('')));
  }
  /** Strike from a side the student chose. */
  const strikeAt = (t: Fighter, from: Hex) => { if (busy) return; ctx.sided?.(); void hitThem(t.id, from); };
  /** Open the choice of sides for an enemy (a tap on a touch screen, 🧭, or the keyboard). */
  const choose = (t: Fighter, keys = false) => { if (busy) return; ctx.sided?.(); pick = t.id; render(); if (keys) fieldEl.querySelector<SVGElement>('.fhex.best')?.focus(); };

  function hexes(): SVGElement {
    const me = active(f), mine = me && me.side === 'army' && !busy ? me : null;
    const at = picked(), sides = at ? strikeFrom(f, mine!, at) : [], best = at ? strikeSpot(f, mine!, at) : null;
    const r = mine && !aim && !puffed && !book && !at ? reach(f, mine) : new Map<number, number>();
    const ns = 'http://www.w3.org/2000/svg';
    const svgEl = document.createElementNS(ns, 'svg');
    svgEl.setAttribute('viewBox', `0 0 ${FIELD_W} ${FIELD_H}`);
    svgEl.setAttribute('width', String(FIELD_W));
    svgEl.setAttribute('height', String(FIELD_H));
    svgEl.setAttribute('class', 'fhexes');
    const rings: SVGElement[] = [];
    for (let y = 0; y < FIELD_ROWS; y++) for (let x = 0; x < FIELD_COLS; x++) {
      const k = y * FIELD_COLS + x, who = alive(f).find((a) => a.x === x && a.y === y);
      const target = mine && who && !book && (puffed ? (who.side === 'foe' ? 'spell' : null) : aim ? (who.side === 'foe' && AIMED.includes(aim) && !(aim === 'roots' && who.rooted) ? 'spell' : null) : canHit(f, mine, who));
      const side = sides.find((s) => s.x === x && s.y === y), many = target === 'melee' && strikeFrom(f, mine!, who!).length > 1;
      const cls = ['fhex', isWall(f, { x, y }) ? 'walled' : '', r.has(k) ? 'reach' : '', who && me && who.id === me.id ? 'actor' : '', target ? `ftarget ${target}${many ? ' many' : ''}` : '', side ? `strikehex ${isHex(side, best) ? 'best' : ''}` : ''].join(' ');
      const p = document.createElementNS(ns, 'polygon');
      p.setAttribute('points', corner(x, y));
      p.setAttribute('class', cls);
      p.setAttribute('data-k', String(k));
      if (r.has(k) || target || side) {
        p.setAttribute('tabindex', '0');
        p.setAttribute('role', 'button');
        p.setAttribute('aria-label', side ? `${fromWords(mine!, at!, side)}, strike the ${stackName(at!)}${brings(mine!, at!, side) ? `. ${brings(mine!, at!, side)!.words}` : ''}` : target ? `${target === 'spell' ? puffed ? 'Spit a fireball at' : `Cast ${spell(aim!)!.name} on` : target === 'shot' ? 'Shoot' : 'Attack'} the ${stackName(who!)}` : `Move to row ${y + 1}, column ${x + 1}`);
      }
      svgEl.append(p);
      if (target || (who && me && who.id === me.id)) {
        // Its ring again, drawn over the neighbors' lines (added to the field last, below).
        const ring = document.createElementNS(ns, 'polygon');
        ring.setAttribute('points', corner(x, y));
        ring.setAttribute('class', `fring ${target ? `at ${target}` : 'me'}`);
        rings.push(ring);
      }
    }
    svgEl.append(...rings);
    const tap = (e: Event) => {
      const g = (e.target as Element).closest('[data-k]');
      if (!g || busy || f.over) return;
      const k = Number(g.getAttribute('data-k')), hx = fieldHex(k), who = alive(f).find((a) => a.x === hx.x && a.y === hx.y);
      if (puffed) { if (who?.side === 'foe') void fireball(who.id); return; }
      if (aim) { if (who?.side === 'foe' && AIMED.includes(aim) && !(aim === 'roots' && who.rooted)) void cast(aim, who.id); return; }
      if (at && sides.some((s) => isHex(s, hx))) { strikeAt(at, hx); return; }
      if (at && who?.id === at.id) { strikeAt(at, best!); return; }
      const how = who && mine && !book ? canHit(f, mine, who) : null;
      if (how === 'shot' || (how && strikeFrom(f, mine!, who!).length < 2)) void hitThem(who!.id);
      else if (how && (e as PointerEvent).pointerType === 'mouse') { const s = sideAt(svgEl, e as MouseEvent, mine!, who!); if (!isHex(s, strikeSpot(f, mine!, who!))) ctx.sided?.(); void hitThem(who!.id, s); }
      else if (how) choose(who!, e.type === 'keydown');
      else if (r.has(k)) void act(moveTo(f, hx));
      else if (at) { pick = null; render(); } // a tap anywhere else puts the choice away
    };
    svgEl.addEventListener('click', tap);
    // The mouse shows the side it's on before anything happens.
    let shown = '';
    const look = (t: Fighter | null, s: Hex | null) => { const now = t && s ? `${t.id}:${s.x}:${s.y}` : ''; if (now !== shown) { shown = now; showSides(t, s); } };
    const rest = () => look(at, best);
    svgEl.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || busy || aim || book || !mine) return;
      const g = (e.target as Element).closest('[data-k]'), hx = g ? fieldHex(Number(g.getAttribute('data-k'))) : null, who = hx && alive(f).find((a) => a.x === hx.x && a.y === hx.y), side = at && hx ? sides.find((s) => isHex(s, hx)) : undefined;
      if (side) look(at, side);
      else if (who && who.side === 'foe' && canHit(f, mine, who) === 'melee') look(who, sideAt(svgEl, e, mine, who));
      else rest();
    });
    svgEl.addEventListener('pointerleave', rest);
    svgEl.addEventListener('focusin', (e) => { const g = (e.target as Element).closest('.strikehex'), hx = g ? fieldHex(Number(g.getAttribute('data-k'))) : null; if (at && hx) look(at, hx); });
    svgEl.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); tap(e); } });
    return svgEl;
  }

  /** The card for the stack whose turn it is, with its targets as buttons. */
  function panel(): HTMLElement {
    const me = active(f);
    if (!me) return h('div', { class: 'fpanel' }, h('p', { class: 'fover' }, f.over === 'won' ? (ctx.guard ? '🏆 The gate held!' : ctx.siege ? `🏆 ${ctx.siege.town} is yours!` : '🏆 The battle is won!') : f.over === 'fled' ? (ctx.guard ? '🏳️ Everyone indoors…' : '🏳️ Falling back…') : f.over === 'lost' ? (ctx.guard ? '🥁 They’re in the town…' : '🏃 Back home to regroup…') : ''));
    const u = UNITS[me.unit], hurt = healthOf(me), each = eachOf(f, me), hp = hpOf(me);
    const top = hurt.sub(Q0(me.count - 1, hp)), skill = skillTenths(f, me.side), times = timesOf({ luck: null, skill });
    const pic = h('div', { class: 'fcardpic' });
    const card = unitFrame(me.unit, 'stand');
    if (card) pic.append(h('img', { src: card.src, alt: '', draggable: 'false', style: `max-width:72px;max-height:72px${me.side === 'foe' ? ';transform:scaleX(-1)' : ''}` }));
    else pic.innerHTML = unitSvg(me.unit, 72);
    const mine = me.side === 'army' && !busy;
    const targets = mine ? alive(f).filter((x) => x.side === 'foe') : [], at = mine ? picked() : null;
    if (mine && book) return h('div', { class: 'fpanel' }, spellList());
    return h('div', { class: `fpanel ${targets.length + (canRoot(f) || canSpit(f) ? 1 : 0) > 3 ? 'tight' : ''}` }, // four groups to pick from, or a treant's roots: the card gives up room
      h('div', { class: `fcard ${me.side}` }, pic,
        h('b', null, `${sideWord(me)} ${stackName(me)}`),
        h('small', null, '💥 ', why(each.mul(Q0(me.count, 1)).mul(times).toDecimal(1), [`💥 ${me.count} × ${each.toDecimal(1)}${skill ? ` × ${times.toDecimal(1)}` : ''} = ${each.mul(Q0(me.count, 1)).mul(times).toDecimal(1)} a hit`, healthSum(me), ...targets.map(healthSum)].join(' · '), 'How it adds up'), ' a hit'), // the answer, and a tap for the rest, as everywhere else (M5d)
        h('small', null, `❤️ ${hp} each${top.lt(Q0(hp, 1)) ? ` · the top one has ${top.toDecimal(1)} left` : ''}`),
        h('small', null, `👟 ${UNITS[me.unit].flies ? 'flies anywhere' : `${speedOf(me)} hexes`}${u.ranged ? ` · ${SHOT_ICON[u.shot ?? 'acorn']} shoots` : ''}`),
        u.trick ? h('small', { class: 'ftrick' }, u.trick === 'roots' ? `🪴 Its roots: ${f.fighters.some((x) => x.side === me.side && x.unit === me.unit && x.used) ? 'used' : 'ready'}` : TRICK_WORDS[u.trick]) : null,
        me.rooted ? h('small', { class: 'frooted' }, '🪴 Roots hold it: it can’t move this turn') : null),
      mine && puffed ? h('div', { class: 'ftargets' },
        h('small', null, '🔥 Spit a fireball: pick a group.'),
        ...targets.map((t) => h('button', { class: 'quiet ftbtn', type: 'button', 'aria-label': `Spit a fireball at the ${stackName(t)}`, on: { click: () => { if (!busy) void fireball(t.id); } } }, `🔥 ${stackName(t)}`, h('small', null, healthWords(t)))),
        h('button', { class: 'quiet ftbtn', type: 'button', on: { click: () => { puffed = false; render(); } } }, '◀ Not now'))
      : mine && aim === 'unravel' ? h('div', { class: 'ftargets' },
        h('small', null, '🧵 Unravel: pick a spell to end.'),
        ...against(f, 'army').map((w, k) => { const s = spell(w.spell)!, name = workName(f, w).replace(/^the /, ''); return h('button', { class: 'quiet ftbtn', type: 'button', 'aria-label': `End ${workName(f, w)}`, on: { click: () => { if (!busy) void cast('unravel', k); } } }, `${s.icon} ${name}`, h('small', null, s.short!)); }),
        h('button', { class: 'quiet ftbtn', type: 'button', on: { click: () => { aim = null; book = true; render(); } } }, '◀ Other spells'))
      : mine && aim ? h('div', { class: 'ftargets' },
        h('small', null, own ? '🪴 Send out the roots: pick a group.' : `${spell(aim)!.icon} ${spell(aim)!.name}: pick a group.`),
        ...targets.filter((t) => !(aim === 'roots' && t.rooted)).map((t) => h('button', { class: 'quiet ftbtn', type: 'button', 'aria-label': `Cast ${spell(aim!)!.name} on the ${stackName(t)}`, on: { click: () => { if (!busy) void cast(aim!, t.id); } } }, `${spell(aim!)!.icon} ${stackName(t)}`, h('small', null, healthWords(t)))),
        h('button', { class: 'quiet ftbtn', type: 'button', on: { click: () => { const back = own; aim = null; own = false; book = !back; render(); } } }, own ? '◀ Not now' : '◀ Other spells'))
      : at ? h('div', { class: 'ftargets' },
        h('small', null, `🧭 Strike the ${stackName(at)} from which side?`),
        h('div', { class: 'fsidebtns' }, ...[...strikeFrom(f, me, at)].sort((a, b) => Number(isHex(b, strikeSpot(f, me, at))) - Number(isHex(a, strikeSpot(f, me, at)))).map((s) => {
          const more = brings(me, at, s), see = () => showSides(at, s);
          return h('button', { class: `quiet ftbtn ${more ? 'two' : ''}`, type: 'button', on: { click: () => strikeAt(at, s), pointerenter: see, focus: see } }, `${here(me, s) ? '⚔️' : SIDE_ARROW[sideWords(s, at)]} ${fromWords(me, at, s)}`, more ? h('small', { class: 'ftwo' }, more.words) : null);
        })),
        h('button', { class: 'quiet ftbtn', type: 'button', on: { click: () => { pick = null; render(); } } }, '◀ Back'))
      : mine ? h('div', { class: 'ftargets' },
        canSpit(f) ? h('button', { class: 'quiet ftbtn fspitbtn', type: 'button', on: { click: () => { if (!busy) { puffed = true; pick = null; showSides(null, null); render(); pose(unitEls.get(me.id)!, me.id, hasFrame(me.unit, 'high1') ? 'high1' : 'stand'); } } } }, '🔥 Spit a fireball', h('small', null, `Free: ${Q.dec(FIREBALL).mul(Q0(me.count, 1)).toDecimal(1)} at any group`)) : null,
        h('small', null, canShoot(f, me) ? 'Shoot at:' : canSpit(f) ? 'Then attack:' : 'Attack:'),
        ...targets.map((t) => {
          const how = canHit(f, me, t), spot = how === 'melee' ? strikeSpot(f, me, t) : null, two = spot && othersHit(f, me, t, spot)[0], run = spot && u.trick === 'charge' ? runTo(f, me, spot) : 0; // a Rhino Beetle's horn goes on to the group behind (M2y), and a rider's run adds up (M3r)
          const ran = run ? `${run} ${run === 1 ? 'hex' : 'hexes'}: ×\u00a0${timesOf({ luck: null, charge: run }).toDecimal(1)}` : '';
          const sides = how === 'melee' ? strikeFrom(f, me, t) : [], better = !two && u.trick !== 'charge' && sides.some((s) => othersHit(f, me, t, s).length), see = () => showSides(spot ? t : null, spot);
          const btn = h('button', { class: `quiet ftbtn ${two || ran ? 'two' : ''}`, type: 'button', disabled: !how, 'aria-label': `${how === 'shot' ? 'Shoot' : 'Attack'} the ${stackName(t)}${how ? '' : ': out of reach this turn'}${two ? `. The same hit goes on through to the ${stackName(two)}` : ''}${ran ? `. ${ran}` : ''}`,
            on: { click: () => { if (!busy && how) void hitThem(t.id); }, pointerenter: see, pointerleave: () => showSides(null, null) } },
          `${how === 'shot' ? '🎯' : how ? '⚔️' : '⏳'} ${stackName(t)}`, h('small', null, healthWords(t)), two ? h('small', { class: 'ftwo' }, `🦏 and the ${stackName(two)} behind`) : ran ? h('small', { class: 'ftwo' }, `🐕 ${ran}`) : better ? h('small', { class: 'ftwo' }, '🧭 another side hits two') : null);
          return sides.length < 2 ? btn : h('div', { class: 'ftrow' }, btn, h('button', { class: 'quiet ftside', type: 'button', title: 'Pick a side to strike from', 'aria-label': `Pick a side to strike the ${stackName(t)} from`, on: { click: () => choose(t) } }, '🧭'));
        }),
        canRoot(f) ? h('button', { class: 'quiet ftbtn frootbtn', type: 'button', on: { click: () => { if (!busy) { own = true; aim = 'roots'; pick = null; render(); } } } }, '🪴 Send out its roots', h('small', null, 'Free: one group can’t move')) : null) : h('p', { class: 'fwait' }, now ? `${now}…` : `${UNITS[me.unit].icon} ${me.side === 'army' ? 'Your' : 'The'} ${me.count === 1 ? `${UNITS[me.unit].name} is` : `${UNITS[me.unit].plural} are`} ${me.dizzy ? 'dizzy…' : 'moving…'}`),
      f.magic && !aim && !puffed ? h('div', { class: 'fmagic' },
        h('button', { class: 'quiet fcast', type: 'button', disabled: !mine, on: { click: () => { if (!busy) { book = true; pick = null; render(); } } } }, '🔮 Cast a spell'),
        whyLine('small', castingLine())) : null,
      h('div', { class: 'fruler' }, ctx.guard && !ctx.guard.home ? h('span', { class: 'fguard', 'aria-hidden': 'true' }, '🏰') : portrait(ctx.ruler.portrait, 40).el,
        h('small', null, `${rulerIs()}${f.ruler ? `. 🗡️ The ${f.ruler.label} strikes each round` : ''}${f.rally ? '. 🦁 Rallied' : ''}${thornWords()}${!f.rival && f.foeThorns ? `. 🌿 Their hedge: ${f.foeThorns} back` : ''}${f.skill ? `. 🥁 Your hits × ${timesOf({ luck: null, skill: skillTenths(f, 'army') }).toDecimal(1)}, theirs × ${timesOf({ luck: null, skill: skillTenths(f, 'foe'), ...hungry() }).toDecimal(1)}` : hungry().weeds ? `. 🌵 Their hits × ${timesOf({ luck: null, ...hungry() }).toDecimal(1)}` : ''}.`)));
  }

  /** Stubborn Weeds on the town being attacked (M3g). */
  const hungry = () => (f.gate?.weeds && homeSide(f) === 'foe' ? { weeds: f.gate.weeds } : {});
  /** Where the ruler is: watching, home in the town being raided, or away from it (M2z) [Sean 12/23]. */
  const rulerIs = () => { const who = `${ctx.ruler.title} ${ctx.ruler.name}`; return ctx.siege ? 'You lead the attack' : !ctx.guard ? `${who} watches` : ctx.guard.home ? `${who} is home, and in the fight` : `The garrison stands on its own. ${who} is away`; };
  /** Thorns that hit back: the Bramble's hedge, Thornskin, or both. */
  const thornWords = () => { const own = hedgeOf(f, 'army'), spelled = !!f.thorns && f.thorns !== own, whose = own ? hedgeWords(f, 'army') : ''; return !f.thorns ? '' : `. 🌿 ${spelled && own ? `Thornskin and ${whose}` : own ? `${whose[0].toUpperCase()}${whose.slice(1)}` : 'Thornskin'}${own ? `: ${f.thorns} back up close` : ''}`; };

  /** The rival ruler, watching from their own side of the field: the Casting they have left, and the spells of theirs at work. */
  const rivalBadge = () => {
    const spelled = !!f.foeThorns && f.foeThorns !== (homeSide(f) === 'foe' ? f.gate?.thorns : null);
    return h('div', { class: 'frival', role: 'img', 'aria-label': rivalLine(), title: rivalLine() }, ctx.rival ? rivalPortrait(ctx.rival.portrait, 38, '').el : null, h('b', null, `✨ ${castingLeft(f, 'foe')} left`), f.foeRally ? h('span', null, '🦁') : null, spelled ? h('span', null, `🌿 ${f.foeThorns}`) : null);
  };
  const rivalLine = () => {
    const v = f.rival!, spent = f.casts.filter((c) => c.side === 'foe' && c.by === undefined).map((c) => c.from - c.to), hedge = homeSide(f) === 'foe' ? f.gate?.thorns : null, spelled = !!f.foeThorns && f.foeThorns !== hedge;
    return `${v.name} casts too. ✨ ${spent.length ? `${[v.magic.casting, ...spent].join(' − ')} = ${castingLeft(f, 'foe')} left` : `${v.magic.casting} Casting`}${f.foeRally ? '. 🦁 Rallied' : ''}${f.foeThorns ? `. 🌿 ${spelled && hedge ? 'Thornskin and the hedge' : spelled ? 'Thornskin' : 'The hedge'}: ${f.foeThorns} back up close` : ''}.`;
  };
  /** The spells to offer, the ones that can be cast now first: ending a spell only makes sense against somebody who casts them, and Wallflowers against a wall of theirs. */
  const castable = () => { const all = f.magic!.known.filter((id) => (id === 'wallflowers' ? homeSide(f) === 'foe' && f.gate?.wall : f.rival || spell(id)!.opens !== 'war')), no = (id: SpellId) => !!spellProblem(f, id); return [...all.filter((id) => !no(id)), ...all.filter(no)]; };
  /** The Casting left for this battle, worked out from what's been spent. */
  const castingLine = () => { const m = f.magic!, spent = f.casts.filter((c) => c.side !== 'foe' && c.by === undefined).map((c) => c.from - c.to); return `✨ Casting: ${spent.length ? `${[m.casting, ...spent].join(' − ')} = ${castingLeft(f)} left` : `${m.casting} to use this battle`}.`; };

  /** The spellbook's combat spells: what each does, what it costs, and why it can't be cast now. */
  function spellList(): HTMLElement {
    return h('div', { class: 'fspells' },
      h('b', null, '🔮 Your spells'), h('small', null, castingLine()), f.magic!.mana - spentOf(f) < castingLeft(f) || castable().length < 5 ? h('small', null, `🔮 A spell takes that much mana, too. You have ${f.magic!.mana - spentOf(f)}.`) : null, // with a long list, only when the mana is what runs out first (M5)
      h('div', { class: 'fspelllist' }, ...castable().map((id) => {
        const s = spell(id)!, no = spellProblem(f, id);
        return h('button', { class: 'quiet fspell', type: 'button', disabled: !!no, 'data-spell': id, on: { click: () => { if (busy) return; if (AIMED.includes(id) || (id === 'unravel' && against(f, 'army').length > 1)) { book = false; aim = id; render(); } else void cast(id); } } },
          h('b', null, `${s.icon} ${s.name}`), h('small', { class: 'fcost' }, `✨ ${s.mana}`), h('small', { class: no ? 'no' : '' }, no ?? s.short!));
      })),
      h('button', { class: 'quiet ftbtn fback', type: 'button', on: { click: () => { book = false; render(); } } }, '◀ Back to the battle'));
  }

  /** How big the planned first hit is, with the ruler's skill added in: 1.5, or 1.6 for drilled troops. */
  const firstTimes = () => timesOf({ luck: 'plan', skill: skillTenths(f, 'army') }).toDecimal(1);

  /** The log holds three lines: a long hit stands alone (the one before it had its big display, and the battle's record keeps it). */
  function tidyLog(): void {
    const ps = Array.from(logEl.querySelectorAll('p')), tall = () => ps.reduce((a, p) => a + p.offsetHeight, 0) > logEl.clientHeight - 14;
    if (ps.length > 1 && tall()) ps.shift()!.remove();
    if (tall()) logEl.classList.add('long');
  }

  /** A line under the field: who, what it came to, and who's out. How it worked out is a tap away, and all of it is in the record after the fight (M5d). */
  const logLine = (x: { text: string; brief: string }, last: boolean): HTMLElement => (/=/.test(x.text) && /: [\d.]+\./.test(x.brief) ? whyMarked('p', x.brief.replace(/: ([\d.]+)\./, ': «$1».'), x.text, last ? 'last' : '', 'How it worked out') : h('p', { class: last ? 'last' : '' }, x.brief));
  function logLines(): HTMLElement {
    const lines = battleStory(f).slice(-2);
    return h('div', { class: 'flog', 'aria-live': 'polite' },
      ...(lines.length ? lines.map((x, k) => logLine(x, k === lines.length - 1)) : [h('p', { class: 'last' }, `${ctx.guard ? (f.rival ? `⚔️ ${f.rival.name}’s army attacks ${ctx.guard.town}.` : `🥁 The raid on ${ctx.guard.town} begins.`) : ctx.siege ? `⚔️ The attack on ${ctx.siege.town} begins.` : `⚔️ The battle against ${ctx.foeName} begins.`} ${f.plan ? `You worked out Rusty’s report, so your ${ctx.guard ? 'defenders’' : 'army’s'} first hit is × ${firstTimes()}. ` : ''}Tap a lit hex to move, or a ringed enemy to attack.`)]),
      speaker(() => words(), 'Read the battle aloud'));
  }

  function topBar(): HTMLElement {
    const me = active(f);
    const who = f.over ? 'The battle is over.' : me ? `${me.side === 'army' ? '🟢 Your' : '🔴 The'} ${stackName(me)}${me.side === 'army' ? ': your turn' : ` ${me.count === 1 ? 'is' : 'are'} moving`}` : '';
    const mine = !!me && me.side === 'army' && !busy && !f.over;
    return h('div', { class: 'fbtop' },
      h('b', null, `⚔️ Round ${f.round}`), f.plan ? h('span', { class: 'ffirst' }, `🎯 First hit × ${firstTimes()}`) : null, h('span', { class: 'fwho' }, who),
      ctx.canWait ? h('button', { class: 'quiet fwaitbtn', type: 'button', disabled: !mine || !!waitProblem(f), title: (mine && waitProblem(f)) || 'Go later this round, after everyone who hasn’t waited', on: { click: () => { if (mine && !waitProblem(f)) void act(waitTurn(f)); } } }, '⏳ Wait') : null,
      h('button', { class: 'quiet', type: 'button', disabled: !mine, title: 'Do nothing this turn', on: { click: () => { if (mine) void act(skip(f)); } } }, '⏭ Skip'),
      h('button', { class: 'quiet', type: 'button', disabled: busy || !!f.over, title: 'Let both sides fight on their own to the end', on: { click: () => { if (!busy && !f.over) void act(autoFight(f), true); } } }, '🤖 Auto-battle'),
      h('button', { class: 'quiet', type: 'button', disabled: busy || !!f.over, title: ctx.guard ? (f.rival ? 'Your defenders leave the town to the other army' : 'Everyone goes indoors, and the raiders take what they can carry') : 'Your army falls back to the nearest town', on: { click: () => { if (!busy && !f.over) void act(retreat(f)); } } }, ctx.guard ? '🏳️ Give up' : '🏳️ Retreat'));
  }

  function render(): void {
    unitEls.clear();
    const units = h('div', { class: 'funits' });
    for (const x of alive(f)) { const el = unitEl(x); unitEls.set(x.id, el); units.append(el); }
    units.append(...rampart());
    if (f.rival) units.append(rivalBadge());
    const ground = fieldArt(ctx.field);
    fieldEl = h('div', { class: `fbfield ${ground ? 'painted' : ''} ${ground && PALE.has(ctx.field ?? 'meadow') ? 'pale' : ''}`, 'data-field': ctx.field ?? 'meadow', style: ground ? `background-image:url("${ground}")` : '' }, hexes(), units);
    topEl = topBar(); panelEl = panel(); logEl = logLines();
    const box = h('div', { class: `fightbox ${busy ? 'busy' : ''} ${still ? 'still' : ''}` }, topEl, fieldEl, panelEl, logEl);
    // A tap while things are moving hurries them. Heard on the way down, before the tap that starts an attack
    // makes it busy: until 12/21 every attack a student tapped hurried itself, and its animation never showed.
    box.addEventListener('click', () => { if (busy && performance.now() > calm) hurry = true; }, true);
    screen('play fight', box); if (ctx.practice) arenaDrums();
    if (panelEl.scrollHeight > panelEl.clientHeight + 1) panelEl.classList.add('tight', 'tighter'); // four kinds of soldier with long names, and roots or spells at work (M3s): the picture on the card gives up its room
    tidyLog();
    const at = picked();
    if (at) showSides(at, strikeSpot(f, active(f)!, at));
    hook();
  }

  /** Show what happened between two moments: the move, then each hit (a lunge or an acorn, a shake, the damage). */
  async function animate(prev: Fight, next: Fight, fast = false, only?: 'way' | 'hits', from = 0): Promise<void> { // only: just the walk there, or just the hits, with the rhythm in between (M5); from: how many of the hits have been shown already, in time with the drums (M5d)
    const me = active(prev);
    /** Take a group along its way: a hop for each hex, or a flight, on clock time. It turns round when its way does (motion.ts). */
    const travel = async (me: Fighter, way: Hex[]): Promise<void> => {
      const el = unitEls.get(me.id), to = way.at(-1)!;
      if (!el || (to.x === way[0].x && to.y === way[0].y)) return;
      const flies = !!UNITS[me.unit].flies, gait = gaitOf(me.unit, flies), n = flies ? distance(way[0], to) : way.length - 1, ms = tripMs(gait, n), quiet = still || hurry;
      const xs = way.map((h) => cx(h.x, h.y)), ys = way.map((h) => cy(h.y));
      if (!fast) moveSound(me.unit, quiet ? 1 : n, quiet ? 0 : ms / 1000); // its footsteps, or its wings [Sean 12/19]
      el.classList.add(flies ? 'flying' : 'walking');
      el.style.left = `${xs.at(-1)! - UNIT_PX / 2}px`;
      el.style.top = `${ys.at(-1)! - UNIT_PX / 2 - 6}px`;
      el.style.setProperty('--row', String(10 + to.y));
      if (!fast) pose(el, me.id, 'step');
      if (!fast && !quiet) {
        el.animate(way.map((_, k) => ({ translate: `${xs[k] - xs.at(-1)!}px ${ys[k] - ys.at(-1)!}px` })), { duration: ms, easing: flies ? 'cubic-bezier(.4,.05,.35,1)' : 'linear' });
        play(el, gait === 'fly' ? flight(n) : hops(gait, n), ms);
        const turns = facings(xs, ownWay(me.side), W), from = performance.now();
        const tick = () => { // the other foot, the way it faces, and the row it's in
          const at = ((performance.now() - from) / ms) * (way.length - 1), k = Math.min(way.length - 2, Math.floor(at));
          if (!el.isConnected || el.dataset.frame !== 'step' || at >= way.length - 1) return;
          face(el, me.side, turns[k]);
          if (!flies) { showIdle(el, at % 1 < 0.55 ? 'step' : 'stand'); el.style.setProperty('--row', String(10 + Math.max(way[k].y, way[k + 1].y))); }
          requestAnimationFrame(tick);
        };
        tick();
      }
      await wait(fast ? 0 : ms + 20);
      el.classList.remove('flying', 'walking');
      el.style.setProperty('--row', String(10 + to.y));
      pose(el, me.id, 'stand');
      if (!fast) play(el, settle(), 170);
    };
    const news = next.log.slice(prev.log.length), dash = me ? news.find((x) => x.by === me.id && x.dash)?.dash : undefined; // a Hornet Harrier flies out, strikes and flies back (M3r)
    if (me && (!only || only === 'way')) { const to = dash ?? next.fighters.find((x) => x.id === me.id)!; await travel(me, pathTo(prev, me, { x: to.x, y: to.y })); }
    if (only === 'way') return;
    for (let k = from; k < news.length && !fast; k++) {
      const also = alsoOf(news, k);
      await showHit(next, news[k], also); k += also.length;
    }
    if (me && dash && next.fighters.find((x) => x.id === me.id)!.count) await travel(me, [dash, { x: me.x, y: me.y }]);
  }

  /**
   * Everyone else the same blow lands on: the one behind a Rhino Beetle's target, or everybody round a Hydra. It's one blow, so it lands on all of them at once,
   * with one equation for the hit and one for each group's health [Sean 12/31, 8:11 PM: "you'd see them do their move and hit both enemies at once, with both
   * damage equations appearing at the same time, rather than the 'and on through' current treatment"].
   */
  const alsoOf = (news: Hit[], k: number): Hit[] => { const end = news.findIndex((x, i) => i > k && !(['through', 'sweep'].includes(x.kind) && x.by === news[k].by)); return news.slice(k + 1, end < 0 ? undefined : end); };

  /**
   * A hit's math, in a small window right beside the group it landed on (M5d) [Sean 12/31, 8:24 PM: "The math in fight should be clean/simple and be in windows
   * that pop up right where the action is happening on screen"]: one equation for the blow, one for the health it takes. `boom` shows what it comes to as it
   * lands, `step` drops in what changed it (× 1.2) and the answer changes with it, and `health` takes it off. The record after the fight has all the rest.
   */
  interface Win { el: HTMLElement; on: number; steps: number; takes: boolean; boom(): void; step(k: number): void; health(): void; off(): void }
  function hitWin(next: Fight, hit: Hit): Win {
    const w = hitWindow(next, hit), side = hit.by !== null && next.fighters.find((x) => x.id === hit.by)?.side === 'foe' ? 'foe' : 'army', has = w.start.length || w.steps.length;
    const mine = hit.kind === 'ruler' ? GEAR.find((x) => x.strikes === (next.ruler?.by ?? 'starsteel')) : undefined, held = mine && gearPic(mine.id), icon = () => h('span', { class: 'fwicon' }, held ? h('img', { src: held.src, alt: '' }) : w.icon); // the club, the blade or the hammer, painted (12/27)
    const sum = h('strong', null, w.total), more = w.steps.map((x) => h('span', { class: `fwx fw${x.kind}` }, h('i', null, '×'), h('b', null, x.by), h('small', null, x.icon)));
    const el = h('div', { class: `fwin ${side}`, style: `--a:${w.flair.a};--b:${w.flair.b}`, 'aria-hidden': 'true' },
      has ? h('div', { class: 'fwsum' }, ...(w.start.length ? [h('b', { class: 'k1' }, w.start[0]), h('i', null, '×'), h('b', { class: 'k2' }, w.start[1])] : [icon(), h('b', null, w.total)]), ...more, h('i', { class: 'eq' }, '='), sum) : null,
      h('div', { class: 'fwhp' }, has ? h('span', null, '❤️') : icon(), h('b', null, w.health), w.out ? h('em', null, w.out) : null),
      hit.kind === 'through' || hit.kind === 'sweep' ? null : h('em', { class: 'fwword' }, w.flair.word), h('i', { class: 'fwtail' })); // one blow, one sound word
    const now = (t: string) => { sum.textContent = t; sum.classList.remove('hit'); void sum.offsetWidth; sum.classList.add('hit'); };
    return {
      el, on: hit.on, steps: w.steps.length, takes: w.health.includes('−'),
      boom() { el.classList.add('boom'); now(w.total); },
      step(k) { if (!w.steps[k]) return; more[k].classList.add('on'); now(w.steps[k].to); },
      health() { el.classList.add('health'); },
      off() { el.classList.add('off'); setTimeout(() => el.remove(), 180); },
    };
  }
  /** Put the windows up, each beside its own group: wherever it covers the least of the fight, clear of the drums and of each other, with its corner pointing at them. */
  function putUp(wins: Win[], by: HTMLElement | null | undefined, track?: Track): void {
    const box = fieldEl.parentElement!, b = box.getBoundingClientRect(), z = b.width / box.offsetWidth || 1, floor = track ? (track.el.getBoundingClientRect().top - b.top) / z - 22 : 486;
    type Box = { l: number; t: number; r: number; b: number };
    const body = (x: HTMLElement): Box => { const q = x.getBoundingClientRect(); return { l: (q.left - b.left) / z - 6, t: (q.top - b.top) / z - 34, r: (q.right - b.left) / z + 6, b: (q.bottom - b.top) / z + 12 }; };
    const over = (p: Box, q: Box) => Math.max(0, Math.min(p.r, q.r) - Math.max(p.l, q.l)) * Math.max(0, Math.min(p.b, q.b) - Math.max(p.t, q.t));
    box.querySelectorAll('.fwin').forEach((x) => x.remove());
    const fighting = new Set([...wins.map((w) => unitEls.get(w.on)), by]), others = [...unitEls.values()].filter((x) => x.isConnected && !fighting.has(x)).map(body), us = [...fighting].filter((x): x is HTMLElement => !!x).map(body), done: Box[] = [];
    for (const w of wins) {
      const t = unitEls.get(w.on); if (!t) continue;
      box.append(w.el);
      const last = w.el.querySelector('strong'), was = last?.textContent ?? ''; // as big as it will ever be, from the start, so nothing jumps
      w.el.classList.add('whole'); if (w.steps) w.step(w.steps - 1); const wide = Math.ceil(w.el.offsetWidth), high = Math.ceil(w.el.offsetHeight);
      w.el.querySelectorAll('.fwx').forEach((x) => x.classList.remove('on')); if (last) last.textContent = was; w.el.classList.remove('whole'); w.el.style.width = `${wide}px`; w.el.style.height = `${high}px`;
      const q = body(t), mx = (q.l + q.r) / 2, my = (q.t + q.b) / 2, fit = (l: number, top: number): Box => { const x = Math.max(12, Math.min(800 - wide, l)), y = Math.max(54, Math.min(floor - high, top)); return { l: x, t: y, r: x + wide, b: y + high }; };
      const spots = [fit(mx - wide / 2, q.t - high - 9), fit(q.r + 11, q.t - high * 0.3), fit(q.l - wide - 11, q.t - high * 0.3), fit(q.r + 11, my), fit(q.l - wide - 11, my), fit(q.r - 20, q.t - high - 9), fit(q.l - wide + 20, q.t - high - 9), fit(mx - wide / 2, q.b + 9), fit(q.r - 20, q.b + 9), fit(q.l - wide + 20, q.b + 9)];
      const cost = (p: Box) => us.reduce((n, x) => n + over(p, x) * 4, 0) + others.reduce((n, x) => n + over(p, x), 0) + done.reduce((n, x) => n + over(p, x) * 20, 0) + Math.hypot((p.l + p.r) / 2 - mx, (p.t + p.b) / 2 - my) * 9;
      const at = spots.reduce((best, p) => (cost(p) < cost(best) - 1 ? p : best)); done.push(at);
      w.el.style.left = `${Math.round(at.l)}px`; w.el.style.top = `${Math.round(at.t)}px`;
      const tail = w.el.querySelector<HTMLElement>('.fwtail')!, edge = my > at.b ? 'down' : my < at.t ? 'up' : mx > at.r ? 'right' : 'left', along = edge === 'down' || edge === 'up' ? Math.max(18, Math.min(wide - 18, mx - at.l)) : Math.max(16, Math.min(high - 16, my - at.t));
      tail.classList.add(edge); tail.style.setProperty('--at', `${Math.round(along)}px`);
    }
  }

  /**
   * A hit that isn't the student's own doing (M5d): once the drums are on, its whole equation comes up as it lands and is gone in two seconds, so nothing piles up
   * after an exchange. Before the drums, and for a spell the student picked, it comes a piece at a time, the way it always has.
   */
  const passing = (hit: Hit): boolean => !!facts && hit.kind !== 'bolt' && hit.kind !== 'fireball';
  async function showHit(next: Fight, hit: Hit, also: Hit[] = []): Promise<void> { // also: everyone else the same blow lands on
    const t = unitEls.get(hit.on), a = hit.by === null ? null : unitEls.get(hit.by);
    if (!t) return;
    const all = [hit, ...also], wins = all.map((x) => hitWin(next, x)), quick = passing(hit);
    if (quick) await wait(90); else { putUp(wins, a); await wait(420); } // how many and how strong come up before the swing
    const by = hit.by === null ? null : next.fighters.find((x) => x.id === hit.by)?.unit ?? null, on = next.fighters.find((x) => x.id === hit.on)!.unit;
    if (hit.kind === 'bolt') { const id = hit.spell ?? 'lightning'; spellSound(id); if (flipbook(id, [next.fighters.find((x) => x.id === hit.on)!])) await wait(id === 'doom-bolt' ? 640 : 420); else if (!still) { const b = h('div', { class: 'fbolt', style: `left:${t.offsetLeft + UNIT_PX / 2}px;height:${t.offsetTop + 44}px` }); b.innerHTML = '<svg viewBox="0 0 40 100" preserveAspectRatio="none"><path d="M24 0 L8 52 L19 52 L10 100 L34 40 L22 40 L32 0 Z"/></svg>'; fieldEl.append(b); setTimeout(() => b.remove(), 700); } } else if (!a || hit.kind === 'shot') swingSound(by, hit.kind);
    const side = (id: number) => next.fighters.find((x) => x.id === id)!.side, foe = side(hit.on);
    const dx = a ? t.offsetLeft - a.offsetLeft : -ownWay(foe), dy = a ? t.offsetTop - a.offsetTop : 0, dir = toward(dx, dy); // where the blow is going (a tower's or the ruler's: back the way they came)
    if (a && hit.by !== null) { face(a, side(hit.by), dx); if (Math.hypot(dx, dy) < W * 1.3) face(t, foe, -dx); } // up close, they look at each other
    const thrown = hit.kind === 'charm' ? CHARMS.indexOf(next.gate!.charm!.name) : -1, sheet = thrown >= 0 ? fxPic('charms') : null;
    if (sheet) { // what the rival's town throws drops out of the sky, and lands (M5)
      const x = t.offsetLeft + UNIT_PX / 2, y = t.offsetTop + 26, at = (k: number) => `background-position:${(k * 100) / 7}% 0`, el = h('div', { class: 'fthrown', style: `left:${x}px;top:${y}px;background-image:url("${sheet}");${at(thrown)}` });
      fieldEl.querySelector('.funits')!.append(el);
      if (!still && !hurry) el.animate([{ translate: `${ownWay(foe) * 170}px -190px`, rotate: '-50deg' }, { translate: '0 0', rotate: '0deg' }], { duration: 380, easing: 'cubic-bezier(.5,0,.9,.7)' });
      await wait(380);
      el.style.cssText += `;${at(thrown + 4)}`; setTimeout(() => el.remove(), 480);
      acornLands();
    } else if (hit.kind === 'tower') { // both towers shoot at once
      const darts = TOWER_ROWS.map((y) => h('div', { class: `facorn tower ${(ctx.guard ?? ctx.siege)?.people === 'hive' ? 'dart' : ''}`, style: `left:${cx(homeSide(f) === 'foe' ? 8 : 2, y)}px;top:${cy(y) - 92}px` }));
      fieldEl.querySelector('.funits')!.append(...darts);
      await wait(20);
      for (const x of darts) { x.style.left = `${t.offsetLeft + UNIT_PX / 2}px`; x.style.top = `${t.offsetTop + 28}px`; }
      await wait(330);
      darts.forEach((x) => x.remove());
      acornLands();
    } else if (hit.kind === 'fireball' && a) { // cheeks out, then out it comes, and it rolls through the air getting bigger
      if (by && hasFrame(by, 'high1')) pose(a, hit.by!, 'high1');
      await wait(380);
      swingSound(by, 'melee');
      pose(a, hit.by!, 'strike');
      const sx = Math.sign(dx || -ownWay(foe)), x0 = a.offsetLeft + UNIT_PX / 2 + sx * 34, y0 = a.offsetTop + 22, x1 = t.offsetLeft + UNIT_PX / 2, y1 = t.offsetTop + 28, ms = Math.round(Math.min(620, 240 + Math.hypot(dx, dy) * 0.6));
      const ball = h('div', { class: 'facorn fireball', style: `left:${x1}px;top:${y1}px;--turn:${Math.round(Math.atan2(y1 - y0, x1 - x0) * 57.3)}deg` });
      fieldEl.querySelector('.funits')!.append(ball);
      if (!still && !hurry) ball.animate([{ left: `${x0}px`, top: `${y0}px`, scale: '0.55' }, { left: `${x1}px`, top: `${y1}px`, scale: '1.15' }], { duration: ms });
      await wait(ms);
      ball.remove();
      setTimeout(() => { if (a.isConnected && a.dataset.frame === 'strike') pose(a, hit.by!, 'stand'); }, still || hurry ? 0 : 260);
    } else if (hit.kind === 'shot' && a) {
      const shot = by ? UNITS[by].shot ?? 'acorn' : 'acorn', turn = Math.atan2(dy, dx), far = Math.hypot(dx, dy), ms = Math.round(Math.min(560, 190 + far * 0.6)); // (only an arrow points where it's going)
      const t3 = ([null, 'high', 'wide'] as const)[(next.log.indexOf(hit) + hit.by!) % 3], draw = by && t3 && hasFrame(by, `${t3}1`) ? t3 : null; // the plain shot, a high one and a wide one take turns; the last two are drawn first (M5)
      if (draw) { pose(a, hit.by!, `${draw}1`); await wait(230); }
      pose(a, hit.by!, draw ? `${draw}2` : 'strike');
      play(a, loose(dir), 420);
      await wait(190);
      const x0 = a.offsetLeft + UNIT_PX / 2, y0 = a.offsetTop + 24, x1 = t.offsetLeft + UNIT_PX / 2, y1 = t.offsetTop + 28;
      const acorn = h('div', { class: `facorn ${shot === 'acorn' ? '' : shot}`, style: `left:${x1}px;top:${y1}px${shot === 'arrow' ? `;transform:rotate(${Math.round(turn * 57.3)}deg)` : ''}` });
      fieldEl.querySelector('.funits')!.append(acorn);
      if (!still && !hurry) { acorn.animate([{ left: `${x0}px`, top: `${y0}px` }, { left: `${x1}px`, top: `${y1}px` }], { duration: ms }); acorn.animate(lob(far, shot !== 'acorn'), { duration: ms }); }
      await wait(ms);
      acorn.remove();
      acornLands();
      pose(a, hit.by!, 'stand');
    } else if (a) {
      // It winds up, throws itself at them, and the hit lands while it's there; it steps back by itself. With Sean's extra poses (M5), a high swing and a wide one take turns with the plain one.
      const turn = (by === 'dragonling' ? (['high', 'wide', 'high'] as const) : ([null, 'high', 'wide'] as const))[(next.log.indexOf(hit) + hit.by!) % 3], swing = by && turn && hasFrame(by, `${turn}1`) ? turn : null, last: UnitFrame = hit.counter && by && hasFrame(by, 'guard3') ? 'guard3' : swing ? `${swing}2` : 'strike';
      if (swing) pose(a, hit.by!, `${swing}1`);
      play(a, also.length ? ram(dir, also[0].kind === 'sweep') : strike(dir), STRIKE.ms);
      await wait(STRIKE.ms * STRIKE.wind - 60);
      swingSound(by, hit.kind);
      await wait(60);
      pose(a, hit.by!, last);
      await wait(STRIKE.ms * (STRIKE.lands - STRIKE.wind));
      setTimeout(() => { if (a.isConnected && a.dataset.frame === last) pose(a, hit.by!, 'stand'); }, still || hurry ? 0 : STRIKE.ms * (0.85 - STRIKE.lands));
    }
    if (quick) putUp(wins, a);
    all.forEach((x) => lands(next, x, away(a, x, dir))); wins.forEach((w) => w.boom());
    const most = Math.max(...wins.map((w) => w.steps));
    if (quick) wins.forEach((w) => { for (let k = 0; k < w.steps; k++) w.step(k); w.health(); });
    await wait(quick ? 380 : 520);
    await Promise.all(all.map((x) => steady(next, x)));
    if (quick) await read(still ? 1800 : 1400);
    else {
      for (let k = 0; k < most; k++) { wins.forEach((w) => w.step(k)); await read(!k && hit.skill && !hit.luck ? 500 : 850); } // the drill's own step comes on every hit, so it's quicker
      wins.forEach((w) => w.health());
      await read(1500);
    }
    wins.forEach((w) => w.off());
    await wait(180);
  }

  /** Which way a blow throws somebody: away from the one who struck, or the way it was going. */
  const away = (a: HTMLElement | null | undefined, x: Hit, dir: [number, number]): [number, number] => { const t = unitEls.get(x.on); return a && t ? toward(t.offsetLeft - a.offsetLeft, t.offsetTop - a.offsetTop) : dir; };

  /** A blow lands on somebody: they're thrown back, and there are fewer of them. */
  function lands(next: Fight, hit: Hit, dir: [number, number]): void {
    const t = unitEls.get(hit.on)!, on = next.fighters.find((x) => x.id === hit.on)!.unit;
    t.classList.add('struck');
    pose(t, hit.on, !hit.left ? 'flee' : hit.block && hasFrame(on, 'guard2') ? 'guard2' : 'hit');
    if (hit.left) play(t, knocked(dir, hit.ko / (hit.ko + hit.left)), 480);
    if (!still && !hurry && hit.kind !== 'bolt') { const burst = h('div', { class: 'fburst', style: `left:${t.offsetLeft + UNIT_PX / 2 - dir[0] * 12}px;top:${t.offsetTop + 32 - dir[1] * 10}px;--a:${hitMath(next, hit).flair.a}`, 'aria-hidden': 'true' }); burst.innerHTML = BURST; fieldEl.querySelector('.funits')!.append(burst); setTimeout(() => burst.remove(), 340); }
    hitSound(on, hit.luck === 'plan' ? 'good' : hit.luck, !hit.left);
    const c = t.querySelector('.fcount');
    if (c) c.textContent = String(hit.left);
    logEl.replaceWith(logEl = logFor(next, hit));
    tidyLog();
  }
  /** Whoever was hit stands up again, or runs off. */
  async function steady(next: Fight, hit: Hit): Promise<void> {
    const t = unitEls.get(hit.on)!, on = next.fighters.find((x) => x.id === hit.on)!.unit;
    t.classList.remove('struck');
    if (hit.left) pose(t, hit.on, 'stand');
    else { t.classList.add('gone', ...(CRUMBLES.has(on) ? ['crumbles'] : [])); await wait(CRUMBLES.has(on) ? 850 : t.classList.contains('painted') ? 600 : 300); } // the painted ones turn and run off [Sean]
  }

  /**
   * A hit in time with the drums (M5d) [Sean 12/31, 7:59 PM: "Have the combat engine show the math as its happening in time with the drum game… when the player
   * executes a successful block, that damage equation fires off on screen, then the riposte hit happens and the successive damage equation goes off on screen in
   * time. It's gotta all connect together to reinforce on each other, rather than having a bunch of numbers scroll past at the end of the exchange"]. The swing is
   * on its way already, from the press itself (riffOn). Its window comes up beside whoever is hit, its answer slams down as the blow lands, and then a step comes on
   * each beat, with the cricket tapping it: what the rhythm did, and the health that's left. Nothing hurries it, and it's over in about three seconds.
   */
  async function liveHit(next: Fight, hit: Hit, also: Hit[], track: Track, ms: number): Promise<void> {
    const t = unitEls.get(hit.on), a = hit.by === null ? null : unitEls.get(hit.by), lag = still ? 0 : RIFF.ms * RIFF.lands, beat = Math.max(650, ms);
    if (!t) return;
    const all = [hit, ...also], wins = all.map((x) => hitWin(next, x)), dir = a ? toward(t.offsetLeft - a.offsetLeft, t.offsetTop - a.offsetTop) : [1, 0] as [number, number];
    if (also.length && a && !still) a.querySelector('.fpic')?.animate(ram(dir, also[0].kind === 'sweep'), { duration: RIFF.ms }); // one move, through them all
    putUp(wins, a, track);
    await hold(lag);
    if (!fieldEl.isConnected) return;
    all.forEach((x) => lands(next, x, away(a, x, dir))); wins.forEach((w) => w.boom());
    void wait(520).then(() => all.forEach((x) => void steady(next, x)));
    await hold(beat - lag);
    const most = Math.max(...wins.map((w) => w.steps));
    for (let k = 0; k < most; k++) { wins.forEach((w) => w.step(k)); track.tick(k); await hold(beat); }
    wins.forEach((w) => w.health()); track.tick(most);
    await hold(Math.max(1400, 2 * beat));
    wins.forEach((w) => w.off());
  }

  /** The log as it stands after `hit` (so the words appear with the hit). */
  function logFor(next: Fight, hit: Hit): HTMLElement {
    const at = next.log.indexOf(hit) + 1, upTo = battleStory({ ...next, log: next.log.slice(0, at), casts: next.casts.filter((c) => c.at < at) }).slice(-2);
    return h('div', { class: 'flog', 'aria-live': 'polite' }, ...upTo.map((x, k) => logLine(x, k === upTo.length - 1)), speaker(() => words(), 'Read the battle aloud'));
  }

  /** The ruler casts a spell, and the stack whose turn it is still has it [Sean 12/22: one spell a round]. */
  async function cast(id: SpellId, target?: number): Promise<void> {
    if (busy) return;
    const next = own ? sendRoots(f, target!) : castSpell(f, id, target), was = f;
    busy = true; hurry = false; book = false; aim = null; now = own ? '🪴 The Elder Treant sends out its roots' : `${spell(id)!.icon} ${ctx.ruler.title} ${ctx.ruler.name} casts ${spell(id)!.name}`; own = false;
    render();
    await showCast(next, next.casts.at(-1)!);
    await animate({ ...was, queue: [] }, next); // Lightning Bolt's hit
    f = next; busy = false; hurry = false; now = null;
    render();
    if (f.over && !ended) { ended = true; await over(); ctx.done(f); } else ctx.ready?.();
  }

  /** The Dragonling spits its fireball, and it still has its turn (M5). */
  async function fireball(target: number): Promise<void> {
    if (busy) return;
    const n = spit(f, target), was = f;
    ctx.acted?.();
    busy = true; hurry = false; book = false; puffed = false; now = '🔥 The Dragonling takes a deep breath';
    render();
    await animate({ ...was, queue: [] }, n);
    f = n; busy = false; hurry = false; now = null;
    render();
    if (f.over && !ended) { ended = true; await over(); ctx.done(f); } else ctx.ready?.();
  }

  /**
   * A combat spell's flipbook (M5) [Sean 12/30: "Spells all need their own special art… effects in battle"]: eight painted frames, played once on
   * clock time. Thornskin and the like go round each group it lands on; Rally's lion roars once over the whole army; a bolt's foot stands on its target.
   */
  function flipbook(id: SpellId, on: Hex[]): boolean {
    const strip = fxPic(id), units = fieldEl.querySelector('.funits'), big = FX_BIG[id], bolt = id in BOLTS;
    if (!strip || !units || !on.length) return false;
    const px = big ?? (id === 'doom-bolt' ? 270 : bolt ? 230 : id === 'wallflowers' ? 116 : 124), ms = FX_MS[id] ?? 1250, mid = (ns: number[], edge: number) => Math.min(edge - px / 2, Math.max(px / 2, ns.reduce((a, b) => a + b, 0) / ns.length));
    const spots = big ? [{ x: mid(on.map((h) => cx(h.x, h.y)), FIELD_W), y: mid(on.map((h) => cy(h.y)), FIELD_H) }] : on.map((h) => ({ x: cx(h.x, h.y), y: cy(h.y) }));
    for (const p of spots) {
      const el = h('div', { class: 'ffx', 'data-fx': id, style: `width:${px}px;height:${px}px;left:${p.x - px / 2}px;top:${big ? p.y - px / 2 : bolt ? p.y + 20 - px * 0.955 : id === 'befuddle' ? p.y - px * 0.56 : p.y + 25 - px * 0.94}px;background-image:url("${strip}");animation-duration:${ms}ms`, 'aria-hidden': 'true' });
      units.append(el);
      setTimeout(() => el.remove(), still ? 900 : ms + 60);
    }
    return true;
  }

  /** The spell, big over the field in its school's color: its name, what it does and the Casting it uses, worked out. */
  async function showCast(next: Fight, c: Cast): Promise<void> {
    const s = spell(c.spell)!, color = SCHOOL_COLOR[s.school], side = c.side ?? 'army', hedge = hedgeOf(next, side), who = next.rival?.name ?? '';
    const does = c.spell === 'rally' ? rallySums(next, side).map((x) => `${x} strength each`) : c.spell === 'thornskin' ? [hedge ? `${hedge} + ${THORNS} = ${side === 'foe' ? next.foeThorns : next.thorns} back up close!` : `Hit them up close: ${THORNS} back!`]
      : c.rows ? [c.rows.length === 1 ? 'One section comes down!' : `${c.rows.length} sections come down!`, wallSum(c)]
      : c.ended ? c.ended.slice(0, 3).map((w) => { const t = workName(next, w); return `${t[0].toUpperCase()}${t.slice(1)}: gone!`; }) : [s.short!];
    // On the half of the field away from whoever it touches, like a hit's math.
    const on = alive(next).filter((x) => (c.ended ? c.ended.some((w) => (w.on === null ? w.side === x.side : w.on === x.id)) : c.on === null ? x.side === side : x.id === c.on)), low = c.rows ? c.rows.reduce((n, y) => n + y, 0) / c.rows.length < (FIELD_ROWS - 1) / 2 : on.length > 0 && on.reduce((n, x) => n + x.y, 0) / on.length < (FIELD_ROWS - 1) / 2;
    const card = h('div', { class: `fmath fcastcard ${low ? 'low' : 'high'} ${side} ${c.rows ? (homeSide(next) === 'foe' ? 'clearright' : 'clearleft') : ''}`, style: `--a:${color};--b:${color}`, 'aria-hidden': 'true' },
      side === 'foe' || c.by !== undefined ? h('div', { class: 'fcwho' }, c.by !== undefined ? `${UNITS[fighter(next, c.by).unit].icon} ${UNITS[fighter(next, c.by).unit].name}` : `👑 ${who} casts`) : null,
      h('div', { class: 'fcname' }, `${s.icon} ${s.name}!`),
      ...does.map((x) => h('div', { class: 'fcdoes' }, x)),
      h('div', { class: 'fchow' }, c.by !== undefined ? 'Free, once a battle' : `✨ ${side === 'foe' ? `${who}’s Casting` : 'Casting'}: ${castSum(c)} left this battle`));
    fieldEl.append(card);
    if (!(c.spell in BOLTS)) spellSound(c.spell); // the bolt has its own, as it lands
    const lit = c.spell in BOLTS ? [] : on.map((x) => unitEls.get(x.id));
    const painted = !(c.spell in BOLTS) && flipbook(c.spell, c.rows ? c.rows.map((y) => sectionAt(next, y)) : on);
    for (const el of lit) { el?.classList.add('spelled'); el?.style.setProperty('--glow', color); }
    // Flowers push up through the sections that will fall, and then down they come (M3g).
    const falling = (c.rows ?? []).map((y) => fieldEl.querySelector<HTMLElement>(`.fwall.sec${y}`)).filter((x) => !!x);
    for (const el of painted ? [] : falling) { el.classList.add('sprouting'); el.querySelector('svg')!.insertAdjacentHTML('beforeend', `<g class="fsprouts">${sprouts()}</g>`); }
    if (falling.length) { await wait(750); for (const el of falling) el.classList.add('tumbling'); tumbleSound(); setTimeout(() => { for (const el of falling) { el.classList.remove('sprouting', 'tumbling'); el.classList.add('gap'); el.querySelector('svg')!.innerHTML = gap((ctx.guard ?? ctx.siege)?.people ?? 'hive', wallPics((ctx.guard ?? ctx.siege)?.people ?? 'hive')); } }, 650); }
    if (c.spell === 'befuddle' && c.on !== null) unitEls.get(c.on)?.append(dizzyEl());
    if (c.spell === 'roots' && c.on !== null) unitEls.get(c.on)?.append(rootsEl());
    for (const w of c.ended ?? []) if (w.on !== null) unitEls.get(w.on)?.querySelector(w.spell === 'roots' ? '.froots' : '.fdizzy')?.remove();
    await read(1900);
    card.classList.add('off');
    await wait(160);
    card.remove();
    for (const el of lit) el?.classList.remove('spelled');
  }

  /** A word over a stack that isn't hitting anyone: a dizzy one's turn comes and goes, or one waits. */
  async function say(id: number, words: string, ms: number): Promise<void> {
    const el = unitEls.get(id);
    if (!el) return;
    const pop = h('div', { class: 'fsay', style: `left:${Math.min(FIELD_W - 120, Math.max(120, el.offsetLeft + UNIT_PX / 2))}px;top:${el.offsetTop + UNIT_PX + 8}px` }, words);
    fieldEl.querySelector('.funits')!.append(pop);
    await read(ms);
    pop.remove();
  }

  /* ---- the rhythm (M5, beatview.ts) [Sean 12/30] */

  /** One of the group's three attacks, on a beat: its painted poses when it has them, and a mark where it lands. */
  function riffOn(me: Fighter, target: Fighter, drum: Drum): void {
    const a = unitEls.get(me.id), t = unitEls.get(target.id);
    if (!a || !t) return;
    const dir = toward(t.offsetLeft - a.offsetLeft, t.offsetTop - a.offsetTop), near = Math.hypot(t.offsetLeft - a.offsetLeft, t.offsetTop - a.offsetTop) < W * 1.3, up = ([null, 'high1', 'wide1'] as const)[drum], down = ([null, 'high2', 'wide2'] as const)[drum];
    pose(a, me.id, up && hasFrame(me.unit, up) ? up : drum ? 'step' : 'strike');
    if (drum) setTimeout(() => { if (a.isConnected) pose(a, me.id, down && hasFrame(me.unit, down) ? down : 'strike'); }, still ? 0 : RIFF.ms * RIFF.lands * 0.7);
    if (!still) a.querySelector('.fpic')?.animate(riff(drum, dir, near), { duration: RIFF.ms });
    swingSound(me.unit, near ? 'melee' : 'shot');
    setTimeout(() => {
      if (!t.isConnected) return;
      const mark = h('div', { class: `fslash s${drum}`, style: `left:${t.offsetLeft + UNIT_PX / 2}px;top:${t.offsetTop + 32}px;--turn:${dir[0] < 0 ? -1 : 1}`, 'aria-hidden': 'true' });
      const strip = beatPic(`slash${drum}`);
      if (strip) { mark.classList.add('painted'); mark.style.backgroundImage = `url("${strip}")`; mark.style.setProperty('--lean', `${drum === 1 ? 0 : Math.round(Math.atan2(dir[1], Math.abs(dir[0])) * 57.3)}deg`); } else mark.innerHTML = SLASH[drum];
      fieldEl.querySelector('.funits')!.append(mark);
      setTimeout(() => mark.remove(), 340);
      if (!still) t.querySelector('.fpic')?.animate(knocked(dir, 0.05), { duration: 260 });
    }, still ? 0 : RIFF.ms * RIFF.lands);
    setTimeout(() => { if (a.isConnected && a.dataset.frame !== 'stand') pose(a, me.id, 'stand'); }, RIFF.ms + 60);
  }

  /** A combo or a power fact on the beat: blows from every side, and then it's back for the last one (flurry.ts). */
  async function flurryOn(me: Fighter, target: Fighter, long: boolean): Promise<void> {
    const a = unitEls.get(me.id), t = unitEls.get(target.id); if (!a || !t) return;
    const dir = t.offsetLeft < a.offsetLeft ? -1 : 1, near = Math.hypot(t.offsetLeft - a.offsetLeft, t.offsetTop - a.offsetTop) < W * 1.3;
    await flurry(fieldEl.querySelector<HTMLElement>('.funits')!, { x: t.offsetLeft + UNIT_PX / 2, floor: t.offsetTop + FEET_Y, big: 1, dir, unit: me.unit, still, long, mine: a.querySelector<HTMLElement>('.fpic'), strike: (k, last) => {
      if (k % 2 === 0) swingSound(me.unit, near ? 'melee' : 'shot'); if (last) hitSound(target.unit, null, false); // not every one of them: eight swings in a second is a hiss
      if (!still) t.querySelector('.fpic')?.animate(knocked([k % 3 === 1 ? -dir : dir, 0], 0.05), { duration: 200 }); } });
  }

  /** The student's group attacks: it goes there, the fact is played, and the third beat is the hit. How the play went adds its tenths. */
  async function hitThem(id: number, from?: Hex): Promise<void> {
    if (busy) return;
    const plain = attack(f, id, from), was = f, me = active(f)!, r = ctx.rhythm;
    if (!r || !facts || plainFirst > 0) { plainFirst--; void act(plain); return; }
    getReady();
    await animate(was, plain, false, 'way');
    if (!fieldEl.isConnected) return;
    const own = r.pace === 'own', seed = (r.seed ^ Math.imul(++plays, 0x9e3779b1) ^ Math.imul(f.log.length + 1, 0x85ebca6b)) >>> 0, pace = r.level === undefined ? facts : { level: r.level }, three = !own && stringNext(pace.level, seed) ? stringOf(facts, seed) : [], lucky = plain.log.slice(was.log.length).find((x) => x.by === me.id)?.luck === 'good', strong = three.length > 0 || lucky || powerNext(facts, own), card = three[0] ?? factCard(facts, seed, strong ? weakest(facts) : undefined), beats = three.length ? stringBeats(pace, three, seed) : beatsFor(pace, card, seed, own, strong), target = fighter(was, id);
    // The track covers the bottom of the field, so a fight down there is lifted into view.
    const spot = plain.fighters.find((x) => x.id === me.id)!, low = Math.max(target.y, (plain.log.slice(was.log.length).find((x) => x.dash)?.dash ?? spot).y), lift = Math.max(0, low - 4) * STEP;
    if (lift) fieldEl.style.translate = `0 ${-lift}px`;
    hush(true); calm = Infinity; hurry = false;
    let blow: Power | null = null; // charging for a finishing move (ultimate.ts): only when this is a lucky hit, so the big one is never a tease
    const first = !Object.keys(facts.by).length;
    const coach = coachFor(facts, { own, level: pace.level, string: three.length > 0 });
    const track = openTrack(fieldEl.parentElement!, { beats, own, coach, lag: facts.lag, still, onHit: (_k, drum) => riffOn({ ...me, x: spot.x, y: spot.y }, target, drum),
      unit: me.unit, ...(strong ? { power: (ms: number) => { if (!lucky) return; blow = power(document.getElementById('stage')!, { unit: me.unit, foe: target.unit, still, below: topOf(track.el) - 6, says: own ? '🍀 Lucky hit!' : '🍀 Lucky hit! On the beat!' }); blow.charge(ms); } } : {}),
      hint: firstTurn(facts, card) ?? (answering ? `You blocked it! Hit right back${own ? '' : ' on the beat'} for + 0.${(three.length ? 3 : 2) + ANSWER}.` : null) });
    const js = await track.play(), j = together(js), combo = beats.cards.length > 1, back = answering && j.out === 'on', tenths = tenthsFor(js, beats.cards.length) + (back ? ANSWER : 0), level = facts.level; // a student whose teacher set their own pace gets everything the beat does
    js.forEach((x, i) => { facts = recordFact(facts!, beats.cards[i], x.out, { at: x.at, own, day: r.day, power: strong && i === beats.cards.length - 1 }); });
    facts = noteTaught(facts, { shown: coach.show || (own && !!coach.yours), waited: track.waited(), level: pace.level });
    if (!own) facts = r.level === undefined ? settleTempo(facts, j) : settleLag(facts, j);
    if (combo && j.out === 'on') facts = { ...facts, strings: (facts.strings ?? 0) + 1 };
    const had = facts.steps.length; // a step on the Math facts plant, maybe
    facts = markSteps(facts, Date.now());
    const star = facts.steps.length > had;
    r.save(facts);
    calm = performance.now() + 500; hurry = false;
    const right = j.out === 'on' || j.out === 'off', big = blow as Power | null;
    const next = attack(was, id, from, tenths, undefined, back), at = { ...me, x: spot.x, y: spot.y }, strikeNow = async () => { riffOn(at, target, 0); await land1(); }, news = next.log.slice(was.log.length), also = alsoOf(news, 0), land1 = () => liveHit(next, news[0], also, track, own ? 900 : beats.ms); // the hit this play made, and its equation with it
    answering = false;
    const ending = endingOf(j.out, { strong, lucky }); testHook()?.endings && (testHook()!.endings as string[]).push(`${ending} ${j.out} ${lucky ? 'lucky' : ''}`.trim());
    if (ending === 'move' && big) { await wait(still ? 0 : 140); await big.release(factText(beats.cards.at(-1)!), combo ? `${beats.cards.length}-fact combo!` : ''); hurry = false; if (!fieldEl.isConnected) return; riffOn(at, target, 2); }
    else { if (right) big?.close(); else big?.fizzle(); if (ending === 'flurry') { await wait(still ? 0 : 160); await flurryOn(at, target, combo); hurry = false; if (!fieldEl.isConnected) return; riffOn(at, target, 1); } }
    if (right) {
      cue(j.out === 'on' ? 'onbeat' : 'offbeat'); track.say(j.out === 'on' ? 'good' : 'ok', combo ? (j.out === 'on' ? `🎵 The whole combo, on the beat: + 0.${tenths}` : '🎵 The whole combo: + 0.1') : own ? `🎵 Right numbers: + 0.${tenths}` : back ? `⚔️ Right back, on the beat: + 0.${tenths}` : j.out === 'on' ? '🎵 On the beat: + 0.2' : '🎵 Right numbers: + 0.1', star ? `⭐ ${stepWords(facts.steps.length)} 🎁` : j.out === 'off' ? (lucky ? 'A lucky hit on the beat is your special move!' : `Hit them on the beat for + 0.${combo ? 3 : 2}.`) : facts.level > level ? `🥁 ${LEVELS[facts.level].says}` : undefined);
      if (j.out === 'on' && hasFrame(me.unit, 'cheer')) setTimeout(() => { const a = unitEls.get(me.id); if (a?.isConnected) { pose(a, me.id, 'cheer'); play(a, hopFor(), 460); setTimeout(() => { if (a.isConnected && a.dataset.frame === 'cheer') pose(a, me.id, 'stand'); }, 1500); } }, still ? 0 : RIFF.ms + 40); // the seventh pose: right on the beat (M5)
      await land1();
    } else if (j.out === 'flub') {
      cue('flub');
      const at2 = beats.cards[js.length - 1], missed = at2.mode === 'recall' && j.at === 2, fact = factText(at2), got = js.length - 1;
      track.say('oops', `${fact}. ${got ? `${got} right: ${tenths ? `+ 0.${tenths}` : 'a plain hit'}` : 'This hit: − 0.1'}`, missed ? factHelp(at2) : `The beat goes ${beats.notes.filter((_, i) => beats.part[i] === got).map((n) => n.say).join(' ')}.`);
      if (missed) await track.replay(); else await read(1700); // the fact goes by once more, and the hit lands on its last beat
      await strikeNow();
      if (missed) await read(600);
    } else { track.say('plain', factText(card), 'A plain hit this time.'); await read(700); await strikeNow(); }
    hurry = false; track.close(); hush(false);
    if (!fieldEl.isConnected) return;
    fieldEl.style.translate = '';
    await animate(was, next, false, 'hits', 1 + also.length);
    await onward(next);
  }

  /**
   * An enemy's attack as a fact (M5b, block.ts): it plays the numbers, winds up, and the student can finish it. Null when this isn't one, and it goes the
   * way it always has: one a round, the first that lands on one of the student's groups, once there are facts enough.
   */
  async function foeStrikes(plain: Fight): Promise<Fight | null> {
    const r = f.drums ? ctx.rhythm : undefined, was = f, hit = r && facts && guarded < f.round ? comingAt(f) : null;
    if (!r || !facts || !hit) return null;
    const seed = (r.seed ^ Math.imul(++plays, 0x9e3779b1) ^ Math.imul(f.log.length + 1, 0x85ebca6b)) >>> 0, card = blockCard(facts, seed);
    if (!card) return null;
    guarded = f.round;
    const own = r.pace === 'own', fresh = newToBlocks(facts), me = fighter(was, hit.by!), target = fighter(was, hit.on), 
      hitsBack = plain.log.slice(was.log.length).some((x) => x.kind === 'back' && x.by === target.id), rip = hitsBack ? backCard(facts, seed, [card.key]) : null, beats = blockBeats(r.level === undefined ? facts : { level: r.level }, card, seed, own, rip); // a riposte is the hit back (M5d), so there's one when there'd be one
    await animate(was, plain, false, 'way');
    if (!fieldEl.isConnected) return plain;
    const spot = plain.fighters.find((x) => x.id === me.id)!, low = Math.max(target.y, (hit.dash ?? spot).y), lift = Math.max(0, low - 4) * STEP;
    if (lift) fieldEl.style.translate = `0 ${-lift}px`;
    hush(true); calm = Infinity; hurry = false;
    const track = openTrack(fieldEl.parentElement!, { beats, own, lag: facts.lag, still, unit: target.unit, block: { foe: me.unit, waits: own || fresh }, coach: coachFor(facts, { own, level: r.level ?? facts.level, foes: true }), hint: null,
      onHit: (k, drum) => { const them = { ...me, x: spot.x, y: spot.y }; if (backNote(beats, k)) riffOn(target, them, drum); else riffOn(them, target, drum); },
      between: (_i, j) => (j.out === 'on' || j.out === 'off' ? blocked1(j.out) : undefined) });
    /** How many of its hits have been shown: what the block made of them goes with the block, and the hit back with the riposte. */
    let shown = 0;
    const pace = own ? 900 : beats.ms, shield = (o: 'on' | 'off') => (o === 'on' ? `🛡️ A perfect block: − 0.${GUARDS.on.block}` : `🛡️ Blocked: − 0.${GUARDS.off.block}`), sayBlock = (o: 'on' | 'off') => { cue(o === 'on' ? 'onbeat' : 'offbeat'); track.say(o === 'on' ? 'good' : 'ok', shield(o), o === 'on' ? undefined : `On the beat: − 0.${GUARDS.on.block}.`); };
    const blocked1 = async (o: 'on' | 'off'): Promise<void> => {
      const n = aiMove(was, 0, guardFrom(o)), news = n.log.slice(was.log.length), cut = news.findIndex((x) => x.kind === 'back' && x.by === target.id);
      shown = cut < 0 ? news.length : cut; sayBlock(o);
      await liveHit(n, news[0], alsoOf(news, 0), track, pace);
    };
    const js = await track.play(), out = js[0].out, blocked = out === 'on' || out === 'off', back = blocked && rip ? js[1]?.out ?? 'pass' : null, guard = blocked ? guardFrom(out, back ?? undefined) : undefined, next = aiMove(was, 0, guard);
    facts = noteBlock(facts, card, out); if (rip && back) facts = noteBack(facts, rip, back);
    facts = noteTaught(facts, { shown: false, waited: track.waited(), level: 0 });
    r.save(facts);
    answering = out === 'on' && !back; // a riposte is the answer to a block; without one (a shot, or a group that's hit back already), the next attack is
    calm = performance.now() + 500; hurry = false;
    const news = next.log.slice(was.log.length), live = () => { const k = shown, also = alsoOf(news, k); shown += 1 + also.length; return liveHit(next, news[k], also, track, pace); };
    if (guard && (back === 'on' || back === 'off')) { cue(back === 'on' ? 'onbeat' : 'offbeat'); track.say(back === 'on' ? 'good' : 'ok', `⚔️ Riposte${back === 'on' ? ', on the beat' : ''}: + 0.${GUARDS[back].counter}`, back === 'off' ? `On the beat, a riposte is + 0.${GUARDS.on.counter}.` : undefined); await live(); }
    else if (guard && back === 'flub') { cue('flub'); track.say('oops', `${factText(rip!)}. A plain hit back.`, factHelp(rip!)); await track.replay(); riffOn(target, { ...me, x: spot.x, y: spot.y }, 0); await live(); await read(600); }
    else if (guard) { if (!shown) { sayBlock(out as 'on' | 'off'); await live(); } }
    else { track.say(out === 'flub' ? 'oops' : 'plain', 'The hit lands.', out === 'flub' ? factHelp(card) : undefined); await live(); if (out === 'flub') { await track.replay(); await read(1100); } }
    hurry = false; track.close(); hush(false);
    if (!fieldEl.isConnected) return next;
    fieldEl.style.translate = '';
    await animate(was, next, false, 'hits', shown);
    return next;
  }

  const getReady = () => {
    ctx.acted?.();
    busy = true; hurry = false; book = false; aim = null; puffed = false; pick = null;
    showSides(null, null);
    topEl.replaceWith(topEl = topBar());
  };
  /** Take a step (the army's choice, or Auto-battle), show it, then let the monsters move until it's the army's turn. */
  async function act(next: Fight, fast = false): Promise<void> {
    if (busy) return;
    if (active(f)?.side === 'army') ctx.acted?.();
    busy = true; hurry = false; book = false; aim = null; puffed = false; pick = null;
    showSides(null, null);
    topEl.replaceWith(topEl = topBar());
    if (!fast && next.waited.length > f.waited.length && next.round === f.round) await say(active(f)!.id, '⏳ Waiting its turn', 650);
    await animate(f, next, fast);
    await onward(next);
  }
  /** What's happened is on screen: the monsters move until it's the army's turn. */
  async function onward(next: Fight): Promise<void> {
    f = next;
    render();
    while (!f.over && (active(f)?.side === 'foe' || active(f)?.dizzy)) { // (a rival's Befuddle can make one of the student's groups miss its turn, M3e)
      const me = active(f)!, n = aiMove(f), spelled = n.casts.length > f.casts.length ? n.casts.at(-1)! : null;
      if (spelled) { // a rival ruler's spell comes on its own, before the group's turn
        now = spelled.by !== undefined ? '🪴 Roots reach out' : `👑 ${f.rival!.name} casts ${spell(spelled.spell)!.name}`;
        render();
        await showCast(n, spelled);
        await animate({ ...f, queue: [] }, n);
        f = n; now = null;
        logEl.replaceWith(logEl = logLines());
        render();
        continue;
      }
      if (me.dizzy) await say(me.id, '🌀 Dizzy: it misses this turn', 1300);
      else if (me.rooted) await say(me.id, '🪴 Roots hold it in place', 1000);
      await wait(450);
      const struck = await foeStrikes(n);
      if (!fieldEl.isConnected) return;
      if (struck) f = struck;
      else { await animate(f, n); f = n; }
      render();
    }
    busy = false; hurry = false;
    render();
    if (f.over && !ended) { ended = true; await over(); ctx.done(f); } else ctx.ready?.();
  }

  /** The battle's over: whoever is left standing on the student's side cheers, if they've won (M5). */
  async function over(): Promise<void> {
    const glad = f.over === 'won' ? alive(f).filter((x) => x.side === 'army' && hasFrame(x.unit, 'cheer')) : [];
    for (const x of glad) { const a = unitEls.get(x.id); if (a) { pose(a, x.id, 'cheer'); play(a, hopFor(), 460); } }
    await wait(glad.length ? 1250 : 600);
  }
  /** Befuddle, still going round a group's heads. */
  function dizzyEl(): HTMLElement { const strip = fxPic('befuddle'); return strip ? h('span', { class: 'fdizzy painted', style: `background-image:url("${strip}")` }) : h('span', { class: 'fdizzy' }, '🌀'); }
  /** Grasping Roots, curled over a group's feet. */
  function rootsEl(): HTMLElement {
    const el = h('span', { class: 'froots' });
    const curls = 'M8 31C1 19 9 6 20 10C27 13 23 22 17 19M25 33C20 23 26 14 33 17C38 20 34 26 30 24M64 31C71 19 63 6 52 10C45 13 49 22 55 19M47 33C52 23 46 14 40 17';
    el.innerHTML = `<svg viewBox="0 0 72 36" width="72" height="36"><ellipse cx="36" cy="31" rx="34" ry="5" fill="#3f261155"/><g fill="none" stroke-linecap="round"><path d="${curls}" stroke="#3f2611" stroke-width="7.5"/><path d="${curls}" stroke="#a06a38" stroke-width="4.5"/></g><g fill="#7fd05a" stroke="#2c6330" stroke-width="1.4"><path d="M20 10q1-9 8-9 1 8-8 9z"/><path d="M52 10q-1-9-8-9-1 8 8 9z"/></g></svg>`;
    return el;
  }

  warmSounds(f.fighters.map((x) => x.unit));
  for (const src of [...(ctx.rhythm ? BEAT_PICS : []).map(beatPic), ...[...(f.magic?.known ?? []), ...(f.rival?.magic.known ?? []), ...(f.gate?.charm ? ['charms'] : [])].map(fxPic)]) if (src) new Image().src = src; // here before they're needed
  render();
  if (!still) requestAnimationFrame(idle);
  void begin();

  /** What struck before anyone's turn (the ruler's blade, the town's towers) shows its math first, then the turns begin. */
  async function begin(): Promise<void> {
    if (f.log.length) {
      busy = true; hurry = false;
      render();
      for (const hit of [...f.log].reverse()) { const c = unitEls.get(hit.on)?.querySelector('.fcount'); if (c) c.textContent = String(hit.left + hit.ko); } // as many as stood there before it
      await wait(500);
      for (const hit of f.log) await showHit(f, hit);
      busy = false; hurry = false;
      render();
    }
    // The monsters may be faster: let them go first.
    if (active(f)?.side === 'foe') void act(f); else ctx.ready?.();
  }
}

/** A whole number as Q, times a unit (local, to keep the drawing math exact). */
const Q0 = (n: number, each: number) => Q.int(n * each);
export type { Hex };
