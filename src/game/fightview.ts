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
import { FIELD_COLS, FIELD_ROWS, active, alive, attack, autoFight, canHit, canShoot, eachOf, fieldHex, fighter, healthOf, hitWords, hpOf, moveTo, reach, retreat, skillTenths, skip, speedOf, aiMove, timesOf, type Fight, type Fighter, type Hit } from './fight';
import type { RulerChoice } from './data';
import { art, hasFrame, portrait, unitFrame, type UnitFrame } from './art';
import { hitMath, hitStory } from './hitmath';
import { idleFrame } from './idle';
import { acornLands, hitSound, moveSound, swingSound, warmSounds } from './sfx';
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
    const last = f.log.slice(-2).map((x) => hitStory(f, x)).join(' ');
    return `Round ${f.round}. ${turn} ${last}`.trim();
  }

  function unitEl(x: Fighter): HTMLElement {
    const painted = !!unitFrame(x.unit, 'stand');
    const el = h('div', { class: `funit ${x.side} ${painted ? 'painted' : FACES_LEFT.has(x.unit) ? 'faces-left' : ''}`, style: `left:${cx(x.x, x.y) - UNIT_PX / 2}px;top:${cy(x.y) - UNIT_PX / 2 - 6}px;--row:${10 + x.y}`, 'aria-hidden': 'true' });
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
    if (painted) setFrame(el, x.unit, x.side, 'stand');
    return el;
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
    const r = mine ? reach(f, mine) : new Map<number, number>();
    const ns = 'http://www.w3.org/2000/svg';
    const svgEl = document.createElementNS(ns, 'svg');
    svgEl.setAttribute('viewBox', `0 0 ${FIELD_W} ${FIELD_H}`);
    svgEl.setAttribute('width', String(FIELD_W));
    svgEl.setAttribute('height', String(FIELD_H));
    svgEl.setAttribute('class', 'fhexes');
    const rings: SVGElement[] = [];
    for (let y = 0; y < FIELD_ROWS; y++) for (let x = 0; x < FIELD_COLS; x++) {
      const k = y * FIELD_COLS + x, who = alive(f).find((a) => a.x === x && a.y === y);
      const target = mine && who && canHit(f, mine, who);
      const cls = ['fhex', r.has(k) ? 'reach' : '', who && me && who.id === me.id ? 'actor' : '', target ? `ftarget ${target}` : ''].join(' ');
      const p = document.createElementNS(ns, 'polygon');
      p.setAttribute('points', corner(x, y));
      p.setAttribute('class', cls);
      p.setAttribute('data-k', String(k));
      if (r.has(k) || target) {
        p.setAttribute('tabindex', '0');
        p.setAttribute('role', 'button');
        p.setAttribute('aria-label', target ? `${target === 'shot' ? 'Shoot' : 'Attack'} the ${stackName(who!)}` : `Move to row ${y + 1}, column ${x + 1}`);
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
      if (who && mine && canHit(f, mine, who)) void act(attack(f, who.id));
      else if (r.has(k)) void act(moveTo(f, hx));
    };
    svgEl.addEventListener('click', tap);
    svgEl.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); tap(e); } });
    return svgEl;
  }

  /** The card for the stack whose turn it is, with its targets as buttons. */
  function panel(): HTMLElement {
    const me = active(f);
    if (!me) return h('div', { class: 'fpanel' }, h('p', { class: 'fover' }, f.over === 'won' ? '🏆 The battle is won!' : f.over === 'fled' ? '🏳️ Falling back…' : f.over === 'lost' ? '🏃 Back home to regroup…' : ''));
    const u = UNITS[me.unit], hurt = healthOf(me), each = eachOf(f, me), hp = hpOf(me);
    const top = hurt.sub(Q0(me.count - 1, hp)), skill = skillTenths(f, me.side), times = timesOf({ luck: null, skill });
    const pic = h('div', { class: 'fcardpic' });
    const card = unitFrame(me.unit, 'stand');
    if (card) pic.append(h('img', { src: card.src, alt: '', draggable: 'false', style: `max-width:72px;max-height:72px${me.side === 'foe' ? ';transform:scaleX(-1)' : ''}` }));
    else pic.innerHTML = unitSvg(me.unit, 72);
    const mine = me.side === 'army' && !busy;
    const targets = mine ? alive(f).filter((x) => x.side === 'foe') : [];
    return h('div', { class: 'fpanel' },
      h('div', { class: `fcard ${me.side}` }, pic,
        h('b', null, `${sideWord(me)} ${stackName(me)}`),
        h('small', null, `💥 ${me.count} × ${each.toDecimal(1)}${skill ? ` × ${times.toDecimal(1)}` : ''} = ${each.mul(Q0(me.count, 1)).mul(times).toDecimal(1)} a hit`),
        h('small', null, `❤️ ${hp} each${top.lt(Q0(hp, 1)) ? ` · the top one has ${top.toDecimal(1)} left` : ''}`),
        h('small', null, `👟 ${UNITS[me.unit].flies ? 'flies anywhere' : `${speedOf(me)} hexes`}${u.ranged ? ' · 🌰 shoots' : ''}`)),
      mine ? h('div', { class: 'ftargets' },
        h('small', null, canShoot(f, me) ? 'Shoot at:' : 'Attack:'),
        ...targets.map((t) => {
          const how = canHit(f, me, t);
          return h('button', { class: 'quiet ftbtn', type: 'button', disabled: !how, 'aria-label': `${how === 'shot' ? 'Shoot' : 'Attack'} the ${stackName(t)}${how ? '' : ': out of reach this turn'}`,
            on: { click: () => { if (!busy && how) void act(attack(f, t.id)); } } },
          `${how === 'shot' ? '🎯' : how ? '⚔️' : '⏳'} ${stackName(t)}`, h('small', null, healthWords(t)));
        })) : h('p', { class: 'fwait' }, `${UNITS[me.unit].icon} The ${UNITS[me.unit].plural} are moving…`),
      h('div', { class: 'fruler' }, portrait(ctx.ruler.portrait, 40).el,
        h('small', null, `${ctx.ruler.title} ${ctx.ruler.name} watches${f.ruler ? `. 🗡️ The ${f.ruler.label} strikes each round` : ''}${f.rally ? '. 🦁 Rallied' : ''}${f.thorns ? '. 🌿 Thornskin' : ''}${f.skill ? `. 🥁 Your hits × ${timesOf({ luck: null, skill: skillTenths(f, 'army') }).toDecimal(1)}, theirs × ${timesOf({ luck: null, skill: skillTenths(f, 'foe') }).toDecimal(1)}` : ''}.`)));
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
    const lines = f.log.slice(-2);
    return h('div', { class: 'flog', 'aria-live': 'polite' },
      ...(lines.length ? lines.map((x, k) => h('p', { class: k === lines.length - 1 ? 'last' : '' }, k === lines.length - 1 ? hitStory(f, x) : hitWords(f, x))) : [h('p', { class: 'last' }, `⚔️ The battle against ${ctx.foeName} begins. ${f.plan ? `You worked out Rusty’s report, so your army’s first hit is × ${firstTimes()}. ` : ''}Tap a lit hex to move, or a ringed enemy to attack.`)]),
      speaker(() => words(), 'Read the battle aloud'));
  }

  function topBar(): HTMLElement {
    const me = active(f);
    const who = f.over ? 'The battle is over.' : me ? `${me.side === 'army' ? '🟢 Your' : '🔴 The'} ${stackName(me)}${me.side === 'army' ? ': your turn' : ' are moving'}` : '';
    const mine = !!me && me.side === 'army' && !busy && !f.over;
    return h('div', { class: 'fbtop' },
      h('b', null, `⚔️ Round ${f.round}`), f.plan ? h('span', { class: 'ffirst' }, `🎯 First hit × ${firstTimes()}`) : null, h('span', { class: 'fwho' }, who),
      h('button', { class: 'quiet', type: 'button', disabled: !mine, on: { click: () => { if (mine) void act(skip(f)); } } }, '⏭ Skip'),
      h('button', { class: 'quiet', type: 'button', disabled: busy || !!f.over, title: 'Let both sides fight on their own to the end', on: { click: () => { if (!busy && !f.over) void act(autoFight(f), true); } } }, '🤖 Auto-battle'),
      h('button', { class: 'quiet', type: 'button', disabled: busy || !!f.over, title: 'Your army falls back to the nearest town', on: { click: () => { if (!busy && !f.over) void act(retreat(f)); } } }, '🏳️ Retreat'));
  }

  function render(): void {
    unitEls.clear();
    const units = h('div', { class: 'funits' });
    for (const x of alive(f)) { const el = unitEl(x); unitEls.set(x.id, el); units.append(el); }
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
        : [tile('🗡️', m.single, 1), h('i', { class: 'fmop eq' }, '='), burst])),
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
    swingSound(by, hit.kind);
    if (a && hit.by !== null) pose(a, hit.by, 'strike');
    if (hit.kind === 'shot' && a) {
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
    const upTo = next.log.slice(0, next.log.indexOf(hit) + 1).slice(-2);
    return h('div', { class: 'flog', 'aria-live': 'polite' }, ...upTo.map((x, k) => h('p', { class: k === upTo.length - 1 ? 'last' : '' }, k === upTo.length - 1 ? hitStory(next, x) : hitWords(next, x))), speaker(() => words(), 'Read the battle aloud'));
  }

  /** Take a step (the army's choice, or Auto-battle), show it, then let the monsters move until it's the army's turn. */
  async function act(next: Fight, fast = false): Promise<void> {
    if (busy) return;
    if (active(f)?.side === 'army') ctx.acted?.();
    busy = true; hurry = false;
    topEl.replaceWith(topEl = topBar());
    await animate(f, next, fast);
    f = next;
    render();
    while (!f.over && active(f)?.side === 'foe') {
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
  // The monsters may be faster: let them go first.
  if (active(f)?.side === 'foe') { busy = false; void act(f); } else ctx.ready?.();
}

/** A whole number as Q, times a unit (local, to keep the drawing math exact). */
const Q0 = (n: number, each: number) => Q.int(n * each);
export type { Hex };
