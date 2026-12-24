/**
 * Verde · the battle screen (M2a) [Sean 12/19: "a more straightforward 2D setup like Heroes of Might &
 * Magic… we could replicate the way units moved in the Heroes games with just a few picture edits"].
 *
 * The whole stage: the hex field on the left (the army facing right, the monsters facing left), a
 * card for the stack whose turn it is on the right (with a button for each target, so the keyboard
 * and read-aloud reach every action), and the shown work of the last hits along the bottom. Tap a
 * lit hex to move there, or a ringed enemy to attack it. Every hit's math pops up big on the field as it
 * lands (hitmath.ts) [Sean 12/21: "No math should be hidden in Verde"]. The monsters take their turns on their own,
 * a step at a time, on clock time; a tap hurries them along; less motion skips the animations.
 *
 * Screen only: the rules are in fight.ts.
 */
import { Q } from '../math/rational';
import { h } from './dom';
import { screen, speaker, testHook } from './ui';
import { lessMotion } from './mapview';
import { unitSvg } from './unitart';
import { UNITS } from './army';
import { PALE, type Field } from './fields';
import { FIELD_COLS, FIELD_ROWS, GATE, isWall, active, alive, alsoHits, strikeSpot, attack, autoFight, canHit, canShoot, castSpell, castSum, castingLeft, eachOf, fieldHex, fighter, healthOf, hpOf, moveTo, rallySums, reach, retreat, skillTenths, skip, speedOf, spellProblem, spentOf, aiMove, timesOf, wait as waitTurn, waitProblem, type Cast, type Fight, type Fighter, type Hit } from './fight';
import { AIMED, SCHOOL_COLOR, THORNS, spell, type SpellId } from './spells';
import type { PeopleId, RulerChoice } from './data';
import { art, hasFrame, portrait, shooterSvg, unitFrame, wallPics, type UnitFrame } from './art';
import { block, openGate, paintedTower, tower } from './ramparts';
import { battleStory, hitMath } from './hitmath';
import { idleFrame } from './idle';
import { acornLands, hitSound, moveSound, spellSound, swingSound, warmSounds } from './sfx';
import type { Hex } from './island';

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
  /** Raiders at a town's gate (M2z): the town, its people (for the look of its wall), and whether the ruler is home, and so in the fight. */
  guard?: { town: string; people: PeopleId; home: boolean };
  /** The Wait button is open (opens.ts: it comes after the first battles). */
  canWait?: boolean;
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
/** The rows a town's two towers stand in, on the wall (M2z). */
const TOWER_ROWS = [1, 5];
/** Coded pictures drawn facing left (the army turns them to face the monsters). Painted frames all face right, and the monsters are turned [Sean 12/19]. */
const FACES_LEFT = new Set(['squirrel']);
/** Knocked out, these fall apart where they stand; the others turn and run off as they fade. */
const CRUMBLES = new Set(['golem']);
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
  const img = el.querySelector<HTMLImageElement>('img.fsprite');
  if (!img || !placeFrame(img, unit, side, frame)) return false;
  el.dataset.frame = frame;
  showIdle(el, 'stand');
  return true;
}

/**
 * Show an idle picture on a unit that's standing. Its idle pictures wait beside the main one, already
 * loaded and placed, and only trade places, so a fast wingbeat never blinks.
 */
function showIdle(el: HTMLElement, frame: 'stand' | 'idle1' | 'idle2'): void {
  if ((el.dataset.idle ?? 'stand') === frame) return;
  el.dataset.idle = frame;
  el.querySelectorAll<HTMLImageElement>('img.fsprite, img.fidle').forEach((img) => { img.style.visibility = (img.dataset.idle ?? 'stand') === frame ? 'visible' : 'hidden'; });
}

/** A battlefield's painting (the meadow's, for one without its own). */
export function fieldArt(field: Field = 'meadow'): string | null {
  const b = art().battle ?? {};
  return b[field] ?? b.meadow ?? null;
}

const plural = (n: number, u: { name: string; plural: string }) => `${n} ${n === 1 ? u.name : u.plural}`;
const stackName = (x: Fighter) => plural(x.count, UNITS[x.unit]);
/** A stack's health, with its math: "❤️ 3 × 12 = 36.0", or what's left once it's been hit. */
const healthWords = (x: Fighter) => (Q.fromJSON(x.hurt).eq(Q.int(0)) ? `❤️ ${x.count} × ${hpOf(x)} = ${healthOf(x).toDecimal(1)} health` : `❤️ ${healthOf(x).toDecimal(1)} health left`);
const sideWord = (x: Fighter) => (x.side === 'army' ? 'Your' : 'The');

export function fightScreen(ctx: FightCtx): void {
  let f = ctx.start;
  let busy = false, hurry = false, ended = false;
  let book = false, aim: SpellId | null = null, now: SpellId | null = null; // the spell list is open; a spell is waiting for its target; a spell is being cast
  const still = lessMotion();
  const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, still || hurry ? 0 : ms));
  /** Time to read: kept with less motion too (words staying put aren't motion), but a tap still hurries it. */
  const read = (ms: number) => new Promise<void>((ok) => {
    const end = performance.now() + ms, look = () => (hurry || performance.now() >= end || !fieldEl.isConnected ? ok() : void setTimeout(look, 40));
    look();
  });

  const unitEls = new Map<number, HTMLElement>();
  let fieldEl: HTMLElement, logEl: HTMLElement, panelEl: HTMLElement, topEl: HTMLElement;

  function hook() {
    const t = testHook();
    if (t) t.fight = f;
  }

  /** What to read aloud: whose turn it is, and the last hits. */
  function words(): string {
    const me = active(f);
    const turn = f.over ? '' : me ? `${me.side === 'army' ? 'Your' : 'The'} ${stackName(me)} ${me.side === 'army' ? 'are up.' : 'are moving.'}` : '';
    const last = battleStory(f).slice(-2).map((x) => x.text).join(' ');
    if (book && f.magic) return `Your spells. ${castingLine()} ${f.magic.known.map((id) => { const s = spell(id)!; return `${s.name}, ${s.mana} mana. ${s.short} ${spellProblem(f, id) ?? ''}`; }).join(' ')}`;
    return `Round ${f.round}. ${turn} ${last}`.trim();
  }

  function unitEl(x: Fighter): HTMLElement {
    const painted = !!unitFrame(x.unit, 'stand');
    const el = h('div', { class: `funit ${x.side} ${painted ? 'painted' : FACES_LEFT.has(x.unit) ? 'faces-left' : ''}`, style: `left:${cx(x.x, x.y) - UNIT_PX / 2}px;top:${cy(x.y) - UNIT_PX / 2 - 6}px;--row:${10 + x.y}`, 'data-u': x.unit, 'aria-hidden': 'true' });
    const pic = h('div', { class: 'fpic' });
    if (painted) {
      pic.append(h('img', { class: 'fsprite', alt: '', draggable: 'false' }));
      if (!still) for (const fr of ['idle1', 'idle2'] as const) {
        if (!hasFrame(x.unit, fr)) continue;
        const img = h('img', { class: 'fidle', alt: '', draggable: 'false', 'data-idle': fr }) as HTMLImageElement;
        placeFrame(img, x.unit, x.side, fr);
        img.style.visibility = 'hidden';
        pic.append(img);
      }
    } else pic.innerHTML = unitSvg(x.unit, UNIT_PX);
    el.append(pic, h('span', { class: 'fcount' }, String(x.count)));
    if (x.dizzy) el.append(h('span', { class: 'fdizzy' }, '🌀'));
    if (painted) setFrame(el, x.unit, x.side, 'stand');
    return el;
  }
  /** The town's wall, its open gate and its towers, standing on their hexes among the rows of units (M2z). */
  function rampart(): HTMLElement[] {
    const g = f.gate, people = ctx.guard?.people ?? 'hive', pics = wallPics(people);
    if (!g?.wall) return [];
    const piece = (cls: string, x: number, y: number, inside: string, z = 0) => { const el = h('div', { class: `fwall ${cls}`, style: `left:${cx(x, y) - 60}px;top:${cy(y) - 120}px;--row:${10 + y + z}`, 'aria-hidden': 'true' }); el.innerHTML = `<svg viewBox="-60 -120 120 160" width="120" height="160">${inside}</svg>`; return el; };
    const out: HTMLElement[] = [];
    for (let y = 0; y < FIELD_ROWS; y++) for (let x = 0; x < FIELD_COLS; x++) {
      if (!isWall(f, { x, y })) continue;
      const up = !!g.towers && TOWER_ROWS.includes(y), pic = up ? pics('tower') : null;
      // a painted tower stands on the hex itself; a drawn one stands on its block of wall
      out.push(piece('', x, y, pic ? `<g class="ftower" transform="translate(0 30)">${paintedTower(people, pic, shooterSvg(people, 40), 132)}</g>` : block(people, pics) + (up ? `<g class="ftower" transform="translate(0 6) scale(1.3)">${tower(people, shooterSvg(people, 32))}</g>` : '')));
    }
    const gate = openGate(people, pics);
    out.push(piece('fgate', GATE.x, GATE.y, gate.far, -1), piece('', GATE.x, GATE.y, gate.near, 1));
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

  function hexes(): SVGElement {
    const me = active(f), mine = me && me.side === 'army' && !busy ? me : null;
    const r = mine && !aim && !book ? reach(f, mine) : new Map<number, number>();
    const ns = 'http://www.w3.org/2000/svg';
    const svgEl = document.createElementNS(ns, 'svg');
    svgEl.setAttribute('viewBox', `0 0 ${FIELD_W} ${FIELD_H}`);
    svgEl.setAttribute('width', String(FIELD_W));
    svgEl.setAttribute('height', String(FIELD_H));
    svgEl.setAttribute('class', 'fhexes');
    const rings: SVGElement[] = [];
    for (let y = 0; y < FIELD_ROWS; y++) for (let x = 0; x < FIELD_COLS; x++) {
      const k = y * FIELD_COLS + x, who = alive(f).find((a) => a.x === x && a.y === y);
      const target = mine && who && !book && (aim ? (who.side === 'foe' ? 'spell' : null) : canHit(f, mine, who));
      const cls = ['fhex', isWall(f, { x, y }) ? 'walled' : '', r.has(k) ? 'reach' : '', who && me && who.id === me.id ? 'actor' : '', target ? `ftarget ${target}` : ''].join(' ');
      const p = document.createElementNS(ns, 'polygon');
      p.setAttribute('points', corner(x, y));
      p.setAttribute('class', cls);
      p.setAttribute('data-k', String(k));
      if (r.has(k) || target) {
        p.setAttribute('tabindex', '0');
        p.setAttribute('role', 'button');
        p.setAttribute('aria-label', target ? `${target === 'spell' ? `Cast ${spell(aim!)!.name} on` : target === 'shot' ? 'Shoot' : 'Attack'} the ${stackName(who!)}` : `Move to row ${y + 1}, column ${x + 1}`);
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
      if (aim) { if (who?.side === 'foe') void cast(aim, who.id); return; }
      if (who && mine && !book && canHit(f, mine, who)) void act(attack(f, who.id));
      else if (r.has(k)) void act(moveTo(f, hx));
    };
    svgEl.addEventListener('click', tap);
    svgEl.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); tap(e); } });
    return svgEl;
  }

  /** The card for the stack whose turn it is, with its targets as buttons. */
  function panel(): HTMLElement {
    const me = active(f);
    if (!me) return h('div', { class: 'fpanel' }, h('p', { class: 'fover' }, f.over === 'won' ? (ctx.guard ? '🏆 The gate held!' : '🏆 The battle is won!') : f.over === 'fled' ? (ctx.guard ? '🏳️ Everyone indoors…' : '🏳️ Falling back…') : f.over === 'lost' ? (ctx.guard ? '🥁 They’re in the town…' : '🏃 Back home to regroup…') : ''));
    const u = UNITS[me.unit], hurt = healthOf(me), each = eachOf(f, me), hp = hpOf(me);
    const top = hurt.sub(Q0(me.count - 1, hp)), skill = skillTenths(f, me.side), times = timesOf({ luck: null, skill });
    const pic = h('div', { class: 'fcardpic' });
    const card = unitFrame(me.unit, 'stand');
    if (card) pic.append(h('img', { src: card.src, alt: '', draggable: 'false', style: `max-width:72px;max-height:72px${me.side === 'foe' ? ';transform:scaleX(-1)' : ''}` }));
    else pic.innerHTML = unitSvg(me.unit, 72);
    const mine = me.side === 'army' && !busy;
    const targets = mine ? alive(f).filter((x) => x.side === 'foe') : [];
    if (mine && book) return h('div', { class: 'fpanel' }, spellList());
    return h('div', { class: 'fpanel' },
      h('div', { class: `fcard ${me.side}` }, pic,
        h('b', null, `${sideWord(me)} ${stackName(me)}`),
        h('small', null, `💥 ${me.count} × ${each.toDecimal(1)}${skill ? ` × ${times.toDecimal(1)}` : ''} = ${each.mul(Q0(me.count, 1)).mul(times).toDecimal(1)} a hit`),
        h('small', null, `❤️ ${hp} each${top.lt(Q0(hp, 1)) ? ` · the top one has ${top.toDecimal(1)} left` : ''}`),
        h('small', null, `👟 ${UNITS[me.unit].flies ? 'flies anywhere' : `${speedOf(me)} hexes`}${u.ranged ? ' · 🌰 shoots' : ''}`),
        u.trick ? h('small', { class: 'ftrick' }, u.trick === 'through' ? '🦏 Hits two lined up' : '💢 Always hits back') : null),
      mine && aim ? h('div', { class: 'ftargets' },
        h('small', null, `${spell(aim)!.icon} ${spell(aim)!.name}: pick a group.`),
        ...targets.map((t) => h('button', { class: 'quiet ftbtn', type: 'button', 'aria-label': `Cast ${spell(aim!)!.name} on the ${stackName(t)}`, on: { click: () => { if (!busy) void cast(aim!, t.id); } } }, `${spell(aim!)!.icon} ${stackName(t)}`, h('small', null, healthWords(t)))),
        h('button', { class: 'quiet ftbtn', type: 'button', on: { click: () => { aim = null; book = true; render(); } } }, '◀ Other spells'))
      : mine ? h('div', { class: 'ftargets' },
        h('small', null, canShoot(f, me) ? 'Shoot at:' : 'Attack:'),
        ...targets.map((t) => {
          const how = canHit(f, me, t), spot = how === 'melee' ? strikeSpot(f, me, t) : null, two = spot && alsoHits(f, me, t, spot); // a Rhino Beetle's horn goes on to the group behind (M2y)
          return h('button', { class: `quiet ftbtn ${two ? 'two' : ''}`, type: 'button', disabled: !how, 'aria-label': `${how === 'shot' ? 'Shoot' : 'Attack'} the ${stackName(t)}${how ? '' : ': out of reach this turn'}${two ? `. The same hit goes on through to the ${stackName(two)}` : ''}`,
            on: { click: () => { if (!busy && how) void act(attack(f, t.id)); } } },
          `${how === 'shot' ? '🎯' : how ? '⚔️' : '⏳'} ${stackName(t)}`, h('small', null, healthWords(t)), two ? h('small', { class: 'ftwo' }, `🦏 and the ${stackName(two)} behind`) : null);
        })) : h('p', { class: 'fwait' }, now ? `${spell(now)!.icon} ${ctx.ruler.title} ${ctx.ruler.name} casts ${spell(now)!.name}…` : `${UNITS[me.unit].icon} The ${UNITS[me.unit].plural} are ${me.dizzy ? 'dizzy…' : 'moving…'}`),
      f.magic && !aim ? h('div', { class: 'fmagic' },
        h('button', { class: 'quiet fcast', type: 'button', disabled: !mine, on: { click: () => { if (!busy) { book = true; render(); } } } }, '🔮 Cast a spell'),
        h('small', null, castingLine())) : null,
      h('div', { class: 'fruler' }, ctx.guard && !ctx.guard.home ? h('span', { class: 'fguard', 'aria-hidden': 'true' }, '🏰') : portrait(ctx.ruler.portrait, 40).el,
        h('small', null, `${rulerIs()}${f.ruler ? `. 🗡️ The ${f.ruler.label} strikes each round` : ''}${f.rally ? '. 🦁 Rallied' : ''}${thornWords()}${f.skill ? `. 🥁 Your hits × ${timesOf({ luck: null, skill: skillTenths(f, 'army') }).toDecimal(1)}, theirs × ${timesOf({ luck: null, skill: skillTenths(f, 'foe') }).toDecimal(1)}` : ''}.`)));
  }

  /** Where the ruler is: watching, home in the town being raided, or away from it (M2z) [Sean 12/23]. */
  const rulerIs = () => { const who = `${ctx.ruler.title} ${ctx.ruler.name}`; return !ctx.guard ? `${who} watches` : ctx.guard.home ? `${who} is home, and in the fight` : `The garrison stands on its own. ${who} is away`; };
  /** Thorns that hit back: the Bramble's hedge, Thornskin, or both. */
  const thornWords = () => { const spelled = f.casts.some((c) => c.spell === 'thornskin'), hedge = !!f.gate?.thorns; return !f.thorns ? '' : `. 🌿 ${spelled && hedge ? 'Thornskin and the hedge' : hedge ? 'The hedge’s thorns' : 'Thornskin'}${hedge ? `: ${f.thorns} back up close` : ''}`; };

  /** The Casting left for this battle, worked out from what's been spent. */
  const castingLine = () => { const m = f.magic!, spent = f.casts.map((c) => c.from - c.to); return `✨ Casting: ${spent.length ? `${[m.casting, ...spent].join(' − ')} = ${castingLeft(f)} left` : `${m.casting} to use this battle`}.`; };

  /** The spellbook's combat spells: what each does, what it costs, and why it can't be cast now. */
  function spellList(): HTMLElement {
    return h('div', { class: 'fspells' },
      h('b', null, '🔮 Your spells'), h('small', null, castingLine()), h('small', null, `🔮 A spell takes that much mana, too. You have ${f.magic!.mana - spentOf(f)}.`),
      ...f.magic!.known.map((id) => {
        const s = spell(id)!, no = spellProblem(f, id);
        return h('button', { class: 'quiet fspell', type: 'button', disabled: !!no, 'data-spell': id, on: { click: () => { if (busy) return; if (AIMED.includes(id)) { book = false; aim = id; render(); } else void cast(id); } } },
          h('b', null, `${s.icon} ${s.name}`), h('small', { class: 'fcost' }, `✨ ${s.mana}`), h('small', { class: no ? 'no' : '' }, no ?? s.short!));
      }),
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

  function logLines(): HTMLElement {
    const lines = battleStory(f).slice(-2);
    return h('div', { class: 'flog', 'aria-live': 'polite' },
      ...(lines.length ? lines.map((x, k) => h('p', { class: k === lines.length - 1 ? 'last' : '' }, k === lines.length - 1 ? x.text : x.short)) : [h('p', { class: 'last' }, `${ctx.guard ? `🥁 The raid on ${ctx.guard.town} begins.` : `⚔️ The battle against ${ctx.foeName} begins.`} ${f.plan ? `You worked out Rusty’s report, so your ${ctx.guard ? 'defenders’' : 'army’s'} first hit is × ${firstTimes()}. ` : ''}Tap a lit hex to move, or a ringed enemy to attack.`)]),
      speaker(() => words(), 'Read the battle aloud'));
  }

  function topBar(): HTMLElement {
    const me = active(f);
    const who = f.over ? 'The battle is over.' : me ? `${me.side === 'army' ? '🟢 Your' : '🔴 The'} ${stackName(me)}${me.side === 'army' ? ': your turn' : ' are moving'}` : '';
    const mine = !!me && me.side === 'army' && !busy && !f.over;
    return h('div', { class: 'fbtop' },
      h('b', null, `⚔️ Round ${f.round}`), f.plan ? h('span', { class: 'ffirst' }, `🎯 First hit × ${firstTimes()}`) : null, h('span', { class: 'fwho' }, who),
      ctx.canWait ? h('button', { class: 'quiet fwaitbtn', type: 'button', disabled: !mine || !!waitProblem(f), title: (mine && waitProblem(f)) || 'Go later this round, after everyone who hasn’t waited', on: { click: () => { if (mine && !waitProblem(f)) void act(waitTurn(f)); } } }, '⏳ Wait') : null,
      h('button', { class: 'quiet', type: 'button', disabled: !mine, title: 'Do nothing this turn', on: { click: () => { if (mine) void act(skip(f)); } } }, '⏭ Skip'),
      h('button', { class: 'quiet', type: 'button', disabled: busy || !!f.over, title: 'Let both sides fight on their own to the end', on: { click: () => { if (!busy && !f.over) void act(autoFight(f), true); } } }, '🤖 Auto-battle'),
      h('button', { class: 'quiet', type: 'button', disabled: busy || !!f.over, title: ctx.guard ? 'Everyone goes indoors, and the raiders take what they can carry' : 'Your army falls back to the nearest town', on: { click: () => { if (!busy && !f.over) void act(retreat(f)); } } }, ctx.guard ? '🏳️ Give up' : '🏳️ Retreat'));
  }

  function render(): void {
    unitEls.clear();
    const units = h('div', { class: 'funits' });
    for (const x of alive(f)) { const el = unitEl(x); unitEls.set(x.id, el); units.append(el); }
    units.append(...rampart());
    const ground = fieldArt(ctx.field);
    fieldEl = h('div', { class: `fbfield ${ground ? 'painted' : ''} ${ground && PALE.has(ctx.field ?? 'meadow') ? 'pale' : ''}`, 'data-field': ctx.field ?? 'meadow', style: ground ? `background-image:url("${ground}")` : '' }, hexes(), units);
    topEl = topBar(); panelEl = panel(); logEl = logLines();
    const box = h('div', { class: `fightbox ${busy ? 'busy' : ''} ${still ? 'still' : ''}` }, topEl, fieldEl, panelEl, logEl);
    // A tap while things are moving hurries them. Heard on the way down, before the tap that starts an attack
    // makes it busy: until 12/21 every attack a student tapped hurried itself, and its animation never showed.
    box.addEventListener('click', () => { if (busy) hurry = true; }, true);
    screen('play fight', box);
    tidyLog();
    hook();
  }

  /** Show what happened between two moments: the move, then each hit (a lunge or an acorn, a shake, the damage). */
  async function animate(prev: Fight, next: Fight, fast = false): Promise<void> {
    const me = active(prev);
    if (me) {
      const moved = next.fighters.find((x) => x.id === me.id)!;
      const el = unitEls.get(me.id);
      if (el && (moved.x !== me.x || moved.y !== me.y)) {
        const hexes = Math.max(1, Math.round(Math.hypot(moved.x - me.x, moved.y - me.y)));
        const ms = UNITS[me.unit].flies ? 520 : Math.max(360, 170 * hexes);
        if (!fast) el.style.transitionDuration = `${ms}ms`; // the slide lasts as long as the wait, so a unit arrives before it strikes
        if (!fast) moveSound(me.unit, still || hurry ? 1 : hexes, still || hurry ? 0 : ms / 1000); // its footsteps, or its wings [Sean 12/19]
        el.classList.add(UNITS[me.unit].flies ? 'flying' : 'walking');
        if (!fast) pose(el, me.id, 'step');
        el.style.left = `${cx(moved.x, moved.y) - UNIT_PX / 2}px`;
        el.style.top = `${cy(moved.y) - UNIT_PX / 2 - 6}px`;
        el.style.setProperty('--row', String(10 + moved.y));
        await wait(fast ? 0 : ms + 30);
        el.classList.remove('flying', 'walking');
        el.style.transitionDuration = '';
        pose(el, me.id, 'stand');
      }
    }
    for (const hit of next.log.slice(prev.log.length)) {
      if (fast) break;
      await showHit(next, hit);
    }
  }

  /**
   * The hit's math, big and bright over the field [Sean 12/21], in the attacker's colors: the factors fly
   * in as it swings, the answer slams down as it lands, then luck, the health that's left and who's still
   * up. It sits on the half of the field away from the fighting.
   */
  function mathCard(next: Fight, hit: Hit): HTMLElement {
    const m = hitMath(next, hit), rows = [hit.on, hit.by].map((id) => next.fighters.find((x) => x.id === id)?.y).filter((y) => y !== undefined);
    const low = rows.reduce((a, b) => a + b, 0) / rows.length < (FIELD_ROWS - 1) / 2;
    const side = hit.by !== null && next.fighters.find((x) => x.id === hit.by)?.side === 'foe' ? 'foe' : 'army';
    const tile = (n: string, words: string, k: number) => h('span', { class: `fmt k${k}` }, h('b', null, n), h('small', null, words));
    const burst = h('span', { class: 'fmres' }, h('i', { class: 'fmrays', 'aria-hidden': 'true' }), h('b', null, m.total), h('em', null, m.flair.word));
    return h('div', { class: `fmath ${low ? 'low' : 'high'} ${side}`, style: `--a:${m.flair.a};--b:${m.flair.b}`, 'aria-hidden': 'true' },
      h('div', { class: 'fmrow' }, ...(m.factors
        ? [tile(m.factors[0].n, m.factors[0].words, 1), h('i', { class: 'fmop k2' }, '×'), tile(m.factors[1].n, m.factors[1].words, 2), h('i', { class: 'fmop eq' }, '='), burst]
        : [tile(m.icon, m.single, 1), h('i', { class: 'fmop eq' }, '='), burst])),
      ...m.then.map((x) => h('div', { class: `fmthen fm-${x.kind}` }, h('span', null, x.words), h('span', { class: 'fmsum' }, `${x.math} = `, h('b', null, x.to)))),
      h('div', { class: 'fmhp' }, h('span', null, '❤️ ', h('b', null, m.health)), h('span', null, m.standing)));
  }

  async function showHit(next: Fight, hit: Hit): Promise<void> {
    const t = unitEls.get(hit.on), a = hit.by === null ? null : unitEls.get(hit.by);
    if (!t) return;
    fieldEl.querySelectorAll('.fmath').forEach((x) => x.remove());
    const card = mathCard(next, hit);
    fieldEl.append(card);
    await wait(420); // the factors come in before the swing
    const by = hit.by === null ? null : next.fighters.find((x) => x.id === hit.by)?.unit ?? null, on = next.fighters.find((x) => x.id === hit.on)!.unit;
    if (hit.kind === 'bolt') { spellSound('lightning'); if (!still) { const b = h('div', { class: 'fbolt', style: `left:${t.offsetLeft + UNIT_PX / 2}px;height:${t.offsetTop + 44}px` }); b.innerHTML = '<svg viewBox="0 0 40 100" preserveAspectRatio="none"><path d="M24 0 L8 52 L19 52 L10 100 L34 40 L22 40 L32 0 Z"/></svg>'; fieldEl.append(b); setTimeout(() => b.remove(), 700); } } else swingSound(by, hit.kind);
    if (a && hit.by !== null) pose(a, hit.by, 'strike');
    if (hit.kind === 'tower') { // both towers shoot at once
      const darts = TOWER_ROWS.map((y) => h('div', { class: `facorn ${ctx.guard?.people === 'hive' ? 'dart' : ''}`, style: `left:${cx(2, y)}px;top:${cy(y) - 92}px` }));
      fieldEl.querySelector('.funits')!.append(...darts);
      await wait(20);
      for (const x of darts) { x.style.left = `${t.offsetLeft + UNIT_PX / 2}px`; x.style.top = `${t.offsetTop + 28}px`; }
      await wait(330);
      darts.forEach((x) => x.remove());
      acornLands();
    } else if (hit.kind === 'shot' && a) {
      const acorn = h('div', { class: 'facorn', style: `left:${a.offsetLeft + UNIT_PX / 2}px;top:${a.offsetTop + 24}px` });
      fieldEl.querySelector('.funits')!.append(acorn);
      await wait(20);
      acorn.style.left = `${t.offsetLeft + UNIT_PX / 2}px`;
      acorn.style.top = `${t.offsetTop + 28}px`;
      await wait(330);
      acorn.remove();
      acornLands();
      if (hit.by !== null) pose(a, hit.by, 'stand');
    } else if (a) {
      a.classList.add(a.classList.contains('army') ? 'lunge-r' : 'lunge-l');
      await wait(a.classList.contains('painted') ? 280 : 180);
      a.classList.remove('lunge-r', 'lunge-l');
      if (hit.by !== null) pose(a, hit.by, 'stand');
    }
    card.classList.add('boom'); // the answer, as the hit lands
    t.classList.add('shake');
    pose(t, hit.on, hit.left ? 'hit' : 'flee');
    hitSound(on, hit.luck === 'plan' ? 'good' : hit.luck, !hit.left);
    const pop = h('div', { class: `fpop ${hit.luck === 'plan' ? 'good' : hit.luck ?? ''}`, style: `left:${t.offsetLeft + UNIT_PX / 2}px;top:${t.offsetTop}px` },
      `${hit.luck === 'good' ? '🍀 ' : hit.luck === 'plan' ? '🎯 ' : hit.luck === 'bad' ? '💨 ' : ''}${hit.dmg}${hit.ko ? ` · ${hit.ko} out` : ''}`);
    fieldEl.querySelector('.funits')!.append(pop);
    const c = t.querySelector('.fcount');
    if (c) c.textContent = String(hit.left);
    logEl.replaceWith(logEl = logFor(next, hit));
    tidyLog();
    await wait(520);
    t.classList.remove('shake');
    if (hit.left) pose(t, hit.on, 'stand');
    else { t.classList.add('gone', ...(CRUMBLES.has(on) ? ['crumbles'] : [])); await wait(CRUMBLES.has(on) ? 850 : t.classList.contains('painted') ? 600 : 300); } // the painted ones turn and run off [Sean]
    pop.remove();
    for (const [k, x] of Array.from(card.querySelectorAll('.fmthen')).entries()) { x.classList.add('on'); await read(!k && hit.skill && !hit.luck ? 500 : 850); } // the drill's own step comes on every hit, so it's quicker
    card.classList.add('health');
    await read(1500);
    card.classList.add('off');
    await wait(180);
    card.remove();
  }

  /** The log as it stands after `hit` (so the words appear with the hit). */
  function logFor(next: Fight, hit: Hit): HTMLElement {
    const at = next.log.indexOf(hit) + 1, upTo = battleStory({ ...next, log: next.log.slice(0, at), casts: next.casts.filter((c) => c.at < at) }).slice(-2);
    return h('div', { class: 'flog', 'aria-live': 'polite' }, ...upTo.map((x, k) => h('p', { class: k === upTo.length - 1 ? 'last' : '' }, k === upTo.length - 1 ? x.text : x.short)), speaker(() => words(), 'Read the battle aloud'));
  }

  /** The ruler casts a spell, and the stack whose turn it is still has it [Sean 12/22: one spell a round]. */
  async function cast(id: SpellId, target?: number): Promise<void> {
    if (busy) return;
    const next = castSpell(f, id, target), was = f;
    busy = true; hurry = false; book = false; aim = null; now = id;
    render();
    await showCast(next, next.casts.at(-1)!);
    await animate({ ...was, queue: [] }, next); // Lightning Bolt's hit
    f = next; busy = false; hurry = false; now = null;
    render();
    if (f.over && !ended) { ended = true; await wait(600); ctx.done(f); } else ctx.ready?.();
  }

  /** The spell, big over the field in its school's color: its name, what it does and the Casting it uses, worked out. */
  async function showCast(next: Fight, c: Cast): Promise<void> {
    const s = spell(c.spell)!, color = SCHOOL_COLOR[s.school];
    const does = c.spell === 'rally' ? rallySums(next).map((x) => `${x} strength each`) : c.spell === 'thornskin' ? [next.gate?.thorns ? `${next.gate.thorns} + ${THORNS} = ${next.thorns} back up close!` : `Hit them up close: ${THORNS} back!`] : [s.short!];
    // On the half of the field away from whoever it touches, like a hit's math.
    const on = alive(next).filter((x) => (c.on === null ? x.side === 'army' : x.id === c.on)), low = on.length > 0 && on.reduce((n, x) => n + x.y, 0) / on.length < (FIELD_ROWS - 1) / 2;
    const card = h('div', { class: `fmath fcastcard ${low ? 'low' : 'high'} army`, style: `--a:${color};--b:${color}`, 'aria-hidden': 'true' },
      h('div', { class: 'fcname' }, `${s.icon} ${s.name}!`),
      ...does.map((x) => h('div', { class: 'fcdoes' }, x)),
      h('div', { class: 'fchow' }, `✨ Casting: ${castSum(c)} left this battle`));
    fieldEl.append(card);
    if (c.spell !== 'lightning') spellSound(c.spell); // the bolt has its own, as it lands
    const lit = c.spell === 'lightning' ? [] : on.map((x) => unitEls.get(x.id));
    for (const el of lit) { el?.classList.add('spelled'); el?.style.setProperty('--glow', color); }
    if (c.spell === 'befuddle' && c.on !== null) unitEls.get(c.on)?.append(h('span', { class: 'fdizzy' }, '🌀'));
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

  /** Take a step (the army's choice, or Auto-battle), show it, then let the monsters move until it's the army's turn. */
  async function act(next: Fight, fast = false): Promise<void> {
    if (busy) return;
    if (active(f)?.side === 'army') ctx.acted?.();
    busy = true; hurry = false; book = false; aim = null;
    topEl.replaceWith(topEl = topBar());
    if (!fast && next.waited.length > f.waited.length && next.round === f.round) await say(active(f)!.id, '⏳ Waiting its turn', 650);
    await animate(f, next, fast);
    f = next;
    render();
    while (!f.over && active(f)?.side === 'foe') {
      if (active(f)!.dizzy) await say(active(f)!.id, '🌀 Dizzy: it misses this turn', 1300);
      await wait(450);
      const n = aiMove(f);
      await animate(f, n);
      f = n;
      render();
    }
    busy = false; hurry = false;
    render();
    if (f.over && !ended) { ended = true; await wait(600); ctx.done(f); } else ctx.ready?.();
  }

  warmSounds(f.fighters.map((x) => x.unit));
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
