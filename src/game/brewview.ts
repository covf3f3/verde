/**
 * Verde · drawing Cornelius's potion room (M4e, brew.ts): the story on the parchment, the ingredients on the shelf, the four crystals in their
 * rack and the cauldron on the fire. One scene, 1024 by 516 (the stage under the top bar), and all of it is Sean's (art/potion).
 *
 * Quick on purpose [Sean 12/30, 1:12 PM: "These games are intended to be pretty quick and satisfying like the number line minigames"]: three taps
 * and one drag. Each amount hops up to the shelf as an ingredient with its number on the label, the phrase that tells what happens turns the brew
 * violet, and the part that doesn't belong goes up in smoke. The right crystal lights up, everything pours in, and the room lights up with it.
 * Colors aren't the only sign of anything: an amount is gold and its jar arrives, and what happens is violet with a line under it.
 */
import { art, courtPortrait, silverLeaf } from './art';
import { h } from './dom';
import { rich } from './fracs';
import { speaker, testHook } from './ui';
import { lessMotion } from './mapview';
import { OP_COLOR } from './models';
import { rng } from '../math/rng';
import { puzzle, type Puzzle } from './puzzle';
import { JAR_NAME, partText, type Brew, type JarId, type Part } from './brew';
import { KINDS, OPS, OP_WORD, shapesOf, type Built, type KindId, type Op, type PlanAsk } from './plans';
import { shapeEl } from './shapes';
import type { PlanBoard } from './planview';
import { bigEquation } from './bigeq';
import { brewFx, type FxKind } from './brewfx';
import { opHit } from './kit';
import { cue } from './sfx';

type Spot = [x: number, y: number];
export interface PotionArt { paper: [number, number, number, number]; hollows: Spot[]; stands: [Spot, Spot, Spot]; cauldron: Spot; labels: Record<JarId, [x: number, y: number, w: number, h: number, shape: number]>; disks: [x: number, y: number, w: number][] }
const HOME: PotionArt = { paper: [85, 120, 389, 198], hollows: [[111, 391], [223, 391], [335, 391], [446, 391]], stands: [[623, 199], [759, 204], [894, 199]], cauldron: [759, 452], labels: {} as PotionArt['labels'], disks: [] };
const JAR_H = 122, POT_W = 206, GEM = 92;

/** Without the paintings, a jar is a jar and a crystal is a round stone in its operation's color. */
const plainJar = '<svg viewBox="0 0 80 122" aria-hidden="true"><path d="M24 8h32v16q18 8 18 30v46q0 16 -16 16H22q-16 0 -16 -16V54q0 -22 18 -30z" fill="#bfe3f2" stroke="#24405a" stroke-width="3"/><rect x="22" y="2" width="36" height="14" rx="4" fill="#c08a4c" stroke="#5a3713" stroke-width="3"/></svg>';
const plainGem = (op: Op) => `<svg viewBox="0 0 92 92" aria-hidden="true"><path d="M46 4l36 21v42l-36 21l-36 -21V25z" fill="${OP_COLOR[op]}" stroke="#4a2c12" stroke-width="3.5" stroke-linejoin="round"/><circle cx="46" cy="46" r="22" fill="#fbf1da" stroke="#8a6420" stroke-width="4"/></svg>`;
const plainPot = (k: number) => `<svg viewBox="0 0 432 472" aria-hidden="true"><ellipse cx="216" cy="190" rx="160" ry="66" fill="${['#2f6a70', '#9a4be0', '#e2a72c', '#5bd05f'][k - 1]}" stroke="#20222c" stroke-width="20"/><path d="M52 210q-6 220 164 226q170 -6 164 -226q-60 60 -164 60t-164 -60z" fill="#3a3e4c" stroke="#20222c" stroke-width="8"/></svg>`;

/** A sentence that points at the story, never a word to look for. */
const ASK_PARTS = 'Tap both amounts, and the part that tells what happens. One part doesn’t belong!';
const ASK_GEM = 'What happens in this story? Put its crystal on the middle stand.';
const POOF = ['The potion doesn’t need that part. It doesn’t change any amount.', 'That’s true, but it doesn’t change what’s in the potion.'];

export function brewBoard(a: PlanAsk, brew: Brew, o: { misses: number; first?: Op; shown?: boolean; extra?: HTMLElement | null; note: (misses: number, first?: Op, shown?: boolean) => void; built: (b: Built) => string; done: () => void; on?: string }): PlanBoard {
  const P = art().potion, at = P?.meta ?? HOME, pic = (k: string): string | null => P?.images[k] ?? null, K = KINDS[a.kind], right = OPS.indexOf(K.op), dice = rng((a.told.bits.length * 977) ^ a.equation.length * 7919 ^ a.equation.charCodeAt(0) || 1);
  const got = new Set<string>(); // which parts have been picked out: a, b and h
  let phase: 'notes' | 'gem' | 'pour' | 'done' = 'notes', pickMisses = Math.min(2, o.misses), first: Op | null = o.first ?? null, off: number[] = [], line = '', bad = false, payLine = '', extras = 0, poofed = false, shown = !!o.shown, shapes = shown || pickMisses > 0, just = '';
  const el = h('div', { class: `brewroom ${P ? 'painted' : ''}` }), hook = testHook();
  if (hook) { hook.plan = a; hook.brew = brew; }
  // One shape for each crystal: the story's own for its operation, and any of the others' for theirs, so the row of shapes gives nothing away.
  const shapeOf = OPS.map((op): KindId => (op === K.op ? a.kind : dice.pick(shapesOf(op, a.rung).length ? shapesOf(op, a.rung) : (Object.keys(KINDS) as KindId[]).filter((k) => KINDS[k].op === op))));
  const fx = brewFx(), POT: [number, number] = [at.cauldron[0], at.cauldron[1] - 150], stand = (k: 0 | 1): [number, number] => [at.stands[k ? 2 : 0][0], at.stands[k ? 2 : 0][1] - 58];
  /** The middle of something on the scene, in the scene's own pixels. */
  const mid = (x: HTMLElement): [number, number] => { const s = el.getBoundingClientRect(), b = x.getBoundingClientRect(), k = s.width / 1024 || 1; return [(b.left + b.width / 2 - s.left) / k, (b.top + b.height / 2 - s.top) / k]; };
  const later = (ms: number, then: () => void) => setTimeout(() => { if (el.isConnected) then(); }, lessMotion() ? Math.min(ms, 30) : ms);
  const ask = () => (phase === 'notes' ? ASK_PARTS : phase === 'gem' ? ASK_GEM : '');
  const said = (x: Part) => (a.hide && x.role !== null && x.role !== 'h' && !got.has(x.role) ? x.bits.map((b) => (typeof b === 'string' ? b : 'some number')).join('') : partText(x));
  const story = () => brew.parts.map(said).join('');
  const words = () => [story(), ask(), line, phase === 'gem' ? `On the shelf: ${a.vals[0]}, then a gap, then ${a.vals[1]}.` : '', phase === 'gem' && shapes ? OPS.map((op, i) => `${OP_WORD[op]}: ${KINDS[shapeOf[i]].name}. ${KINDS[shapeOf[i]].line}`).join(' ') : '', phase === 'done' ? `${K.name}: ${K.line} ${a.vals[0]} ${K.op} ${a.vals[1]}. ${payLine}` : ''].filter(Boolean).join(' ');

  const game: Puzzle = puzzle(el, {
    fits: (piece) => Number(piece[1]) === right,
    put: (piece, _slot, fits) => picked(Number(piece[1]), fits),
    snap: () => cue('gem'), knock: () => cue('gemno'),
    tapped: () => { tell('Press a crystal and drag it to the middle stand. Or tap the crystal, and then tap the stand.'); return null; },
  });
  const tell = (text: string, wrong = false) => { line = text; bad = wrong; const was = el.querySelector('.brewhead'); if (was) was.replaceWith(head()); };

  /** A part was tapped: an amount goes up on the shelf, what happens goes in the pot, and anything else is smoke. */
  function take(role: Part['role'], from: HTMLElement): void {
    if (phase !== 'notes' || !role || got.has(role)) return;
    const b = from.getBoundingClientRect(), at0 = mid(from);
    if (role === 'x') {
      if (poofed) return;
      extras += 1; poofed = true; just = 'x'; line = POOF[dice.int(0, POOF.length - 1)]; bad = false;
      cue('extra');
      fx?.burst(at0[0], at0[1], 'smoke', 16, 80);
      draw();
      return;
    }
    got.add(role); just = role; line = ''; bad = false;
    if (role === 'h') cue('phrase'); else cue('amount', (got.has('a') ? 1 : 0) + (got.has('b') ? 1 : 0));
    draw();
    if (role === 'h') { fx?.stream(at0, POT, 'violet', 560, 40, 34); fx?.drip('pot', POT[0], POT[1] + 6, 130, 'violet', 170); } // what happens streams into the pot
    else { // the amount trails its own ingredient behind it, and splashes a little as it lands
      const k = role === 'b' ? 1 : 0, kind: FxKind = brew.jars[k], to = stand(k);
      fx?.stream(at0, to, kind, 380, 26, 12);
      later(400, () => { fx?.burst(to[0], to[1], kind, 20, 130); fx?.drip(role, to[0], to[1] - 10, 78, kind, 300); });
    }
    if (role !== 'h' && !lessMotion()) { // it hops from the parchment to its stand
      const jar = el.querySelector<HTMLElement>(`.brewjar[data-jar="${role}"]`), j = jar?.getBoundingClientRect(), k = jar ? jar.offsetWidth / (j!.width || 1) : 1;
      if (jar && j) jar.animate([{ translate: `${(b.left + b.width / 2 - j.left - j.width / 2) * k}px ${(b.top + b.height / 2 - j.top - j.height / 2) * k}px`, scale: '.25', opacity: 0.4 }, { translate: '0 -26px', scale: '1.08', opacity: 1, offset: 0.75 }, { translate: '0 0', scale: '1' }], { duration: 460, easing: 'cubic-bezier(.3,.8,.4,1)' });
    }
    if (got.size === 3) later(just === 'h' ? 520 : 560, () => { phase = 'gem'; line = ''; just = ''; if (pickMisses >= 2) { fit(); return; } draw(); el.querySelector<HTMLElement>('[data-piece]')?.focus({ preventScroll: true }); });
    else (el.querySelector<HTMLElement>('.brewpart.live') ?? el).focus({ preventScroll: true });
  }
  function picked(i: number, fits: boolean): void {
    opHit(OPS[i], 0.7, 0.16); // the crystal's sign sounds like itself (kit.ts), just after it lands
    first ??= OPS[i];
    if (fits) { fit(); return; }
    pickMisses += 1;
    off = [...off, i];
    shapes = true;
    o.note(pickMisses, first, shown);
    if (pickMisses >= 2) { line = `It’s this one. ${K.name}: ${K.line} So ${OP_WORD[K.op].toLowerCase()}.`; bad = false; fit(); return; }
    line = KINDS[shapeOf[i]].miss; bad = true;
    draw();
  }
  /** The crystal lights up, everything pours in, and the potion's ready. */
  function fit(): void {
    phase = 'pour'; just = 'gem';
    draw();
    fx?.burst(at.stands[1][0], at.stands[1][1] - 40, OP_COLOR[K.op] as FxKind, 30, 190);
    const slow = line ? 900 : 0;
    later(420 + slow, () => { cue('pour'); el.classList.add('pouring'); fx?.still(); for (const k of [0, 1] as const) { const s = stand(k); fx?.stream([s[0] + (k ? -34 : 34), s[1] + 4], POT, brew.jars[k], 620, 42, 14); } });
    later(1000 + slow, () => { el.classList.add('gold'); for (const k of [0, 1] as const) fx?.burst(POT[0], POT[1], brew.jars[k], 12, 150); });
    later(1650 + slow, () => {
      cue('ready');
      for (const d of [0, 140, 280]) later(d, () => fx?.burst(POT[0], POT[1] - 6, 'ready', 26, 300 - d / 3)); // up out of the pot, like a fountain
      fx?.drip('pot', POT[0], POT[1], 150, 'ready', 130);
      phase = 'done'; just = '';
      payLine = o.built({ first: first ?? K.op, pickMisses, spotMisses: 0, given: true, read: extras, ...(shown ? { shown: true } : {}) });
      draw();
    });
  }

  const title = h('h2', { class: 'cardhead' }, '🧪 Potion room'), face = courtPortrait('cornelius', 62, 'Cornelius');
  const help = () => (phase === 'gem' && !shapes ? h('button', { type: 'button', class: 'quiet shapesbtn', on: { click: () => { shapes = true; if (first === null) shown = true; o.note(pickMisses, first ?? undefined, shown); draw(); el.querySelector<HTMLElement>('[data-piece]')?.focus({ preventScroll: true }); } } }, '💡 Shapes') : null);
  const name = () => h('p', { class: 'planname', style: `--op:${OP_COLOR[K.op]}` }, h('b', null, `${K.op} ${K.name}`), ' ', K.line);
  function head(): HTMLElement {
    if (phase === 'done') {
      const go = h('button', { type: 'button', class: 'go big plango', on: { click: () => o.done() } }, o.on ?? 'Work it out ▶');
      setTimeout(() => { if (go.isConnected) go.focus({ preventScroll: true }); }, 0);
      return h('div', { class: 'planhead carthead brewhead' }, face, h('div', { class: 'brewsum' }, name(), payLine ? h('p', { class: 'pay planpay' }, silverLeaf(), payLine) : null), speaker(words, 'Read this aloud'), go);
    }
    return h('div', { class: 'planhead carthead brewhead' }, title, face, line ? h('p', { class: `planline ${bad ? 'miss' : ''}`, role: 'status' }, ...rich(line)) : phase === 'pour' ? h('div', { class: 'brewsum' }, name()) : h('p', { class: 'planask' }, ask()), speaker(words, 'Read the story and the choices aloud'), help(), phase === 'pour' ? null : o.extra);
  }
  function parchment(): HTMLElement {
    const [x, y, w, hh] = at.paper;
    const kids = brew.parts.flatMap((p): (Node | string)[] => {
      const mine = p.role !== null && got.has(p.role), gone = p.role === 'x' && (poofed || phase !== 'notes');
      const bits = p.bits.flatMap((b): (Node | string)[] => (typeof b === 'string' ? rich(b) : a.hide && !mine ? [h('span', { class: 'leafnum', role: 'img', 'aria-label': 'some number' })] : [h('b', null, ...rich(b.num))]));
      if (p.role === null) return bits;
      const live = phase === 'notes' && !mine && !gone, cls = `brewpart ${live ? 'live' : ''} ${mine ? (p.role === 'h' ? 'does' : 'amount') : ''} ${gone ? 'gone' : ''} ${just === p.role ? 'just' : ''}`;
      const s = h('span', { class: cls, 'data-part': p.role, ...(live ? { role: 'button', tabindex: '0', 'aria-label': said(p) } : {}) }, ...bits, gone && just === 'x' ? h('i', { class: 'smoke', 'aria-hidden': 'true' }) : null);
      if (live) {
        s.addEventListener('click', () => take(p.role, s));
        s.addEventListener('keydown', (e) => { const k = (e as KeyboardEvent).key; if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopPropagation(); take(p.role, s); } });
      }
      return [s];
    });
    const text = h('p', { class: 'brewtext' }, ...kids), box = h('div', { class: 'brewpaper', style: `left:${x}px;top:${y}px;width:${w}px;height:${hh}px` }, text);
    setTimeout(() => { for (const c of ['small1', 'small2', 'small3']) { if (text.offsetHeight <= hh) return; text.classList.add(c); } }, 0);
    return box;
  }
  function jar(k: 0 | 1): HTMLElement | null {
    const role = k ? 'b' : 'a';
    if (!got.has(role)) return null;
    const id = brew.jars[k], src = pic(`jar-${id}`), [lx, ly, , , shape] = at.labels[id] ?? [0.5, 0.65, 0.5, 0.2, 0.656], tall = shape > 1 ? 92 : JAR_H, wide = Math.round(tall * shape), [sx, sy] = at.stands[k ? 2 : 0];
    const pot = h('span', { class: `brewjar j${k} ${just === role ? 'just' : ''}`, 'data-jar': role, role: 'img', 'aria-label': `${JAR_NAME[id]}: ${a.vals[k]}`, style: `left:${sx - wide / 2}px;top:${sy + 5 - tall}px;width:${wide}px;height:${tall}px` });
    if (src) pot.append(h('img', { src, alt: '', draggable: 'false' })); else pot.innerHTML = plainJar;
    pot.append(h('b', { class: 'jarlabel', style: `left:${lx * 100}%;top:${ly * 100}%` }, ...rich(a.vals[k])));
    return pot;
  }
  function gem(i: number, o1: { live?: boolean; lit?: boolean } = {}): HTMLElement {
    const op = OPS[i], src = pic(`mod-${i}${o1.lit ? '-lit' : ''}`), [dx, dy] = at.disks[i] ?? [0.5, 0.5], attrs = o1.live ? { type: 'button', 'data-piece': `o${i}`, 'aria-pressed': 'false', 'aria-label': `The crystal for ${OP_WORD[op].toLowerCase()}` } : { 'aria-hidden': 'true' };
    const e = h(o1.live ? 'button' : 'span', { class: `brewgem ${o1.lit ? 'lit' : ''}`, 'data-op': op, ...attrs });
    if (src) e.append(h('img', { src, alt: '', draggable: 'false' })); else e.innerHTML = plainGem(op);
    e.append(h('b', { style: `left:${dx * 100}%;top:${dy * 100}%` }, op));
    return e;
  }
  const back = [1, 2].map((k) => h('div', { class: `brewback ${k === 2 ? 'glow' : ''}`, 'aria-hidden': 'true', ...(pic(`potion-${k}`) ? { style: `background-image:url(${pic(`potion-${k}`)})` } : {}) }));
  const pots = [1, 2, 3, 4].map((k) => { const src = pic(`cauldron-${k}`), e = h('span', { class: `brewpot p${k}`, 'aria-hidden': 'true', style: `left:${at.cauldron[0] - POT_W / 2}px;top:${at.cauldron[1] - POT_W * (472 / 432)}px;width:${POT_W}px;height:${Math.round(POT_W * (472 / 432))}px` }); if (src) e.append(h('img', { src, alt: '', draggable: 'false' })); else e.innerHTML = plainPot(k); return e; });
  el.append(...back, ...pots, ...(fx ? [fx.canvas] : [])); // these stay, so one can fade into the next
  function draw(): void {
    const lit = phase === 'pour' || phase === 'done', ready = got.size === 3 && phase !== 'notes';
    el.className = `brewroom ${P ? 'painted' : ''} ${phase} ${got.has('h') ? 'violet' : ''} ${el.classList.contains('pouring') ? 'pouring' : ''} ${phase === 'done' ? 'gold ready' : ''}`;
    for (const x of Array.from(el.children)) if (!x.classList.contains('brewback') && !x.classList.contains('brewpot') && !x.classList.contains('brewfx')) x.remove();
    const [gx, gy] = at.stands[1];
    const gap = lit ? (phase === 'pour' ? h('span', { class: 'brewgap', style: `left:${gx - GEM / 2}px;top:${gy + 8 - GEM}px` }, gem(right, { lit: true })) : null)
      : h('button', { type: 'button', class: `brewgap ${ready ? 'open' : ''}`, disabled: !ready, 'data-slot': 'g', 'aria-label': 'The middle stand, for a crystal', style: `left:${gx - GEM / 2}px;top:${gy + 8 - GEM}px` }, h('span', { class: 'recess' }));
    const rack = OPS.map((op, i) => {
      const [cx, cy] = at.hollows[i], used = lit && i === right, out = off.includes(i);
      return h('div', { class: `brewspot ${out ? 'dim' : ''}`, style: `left:${cx - GEM / 2}px;top:${cy + 14 - GEM}px;--op:${OP_COLOR[op]}` }, h('span', { class: 'recess' }, used ? null : gem(i, { live: phase === 'gem' && !out })), shapes && phase !== 'notes' ? shapeEl(shapeOf[i], lit && i === right ? 'mine' : '') : null);
    });
    const jars = phase === 'done' ? [] : [jar(0), jar(1)];
    el.append(head(), parchment(), ...jars.filter((x): x is HTMLElement => !!x), ...(gap ? [gap] : []), ...rack);
    if (phase === 'done') { const big = bigEquation(a.kind, a.vals, { cls: 'inroom' }); big.style.left = `${gx}px`; el.append(big); }
    game.refresh();
  }
  draw();
  return { el, words, focus: () => (el.querySelector<HTMLElement>('.brewpart.live, [data-piece], .plango') ?? el).focus({ preventScroll: true }) };
}
