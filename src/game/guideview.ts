/**
 * Verde · how a just-in-time tip looks (M2q, guide.ts): a small bubble with the advisor's face, a gold ring
 * round the thing it's about, and a line between them. The bubble finds the emptiest place near the
 * thing, so it covers as little as it can. Nothing is blocked: taps go to the game under it.
 */
import { h, svg, W, H } from './dom';
import { courtPortrait } from './art';
import { speaker, stage, testHook } from './ui';
import { say } from './speech';
import { ADVISOR_NAME, type Advisor } from './mathmove';

export interface Tip { id: string; who: Advisor; text: string; target: () => Element | null; got: () => void; tapped?: () => void; autoRead?: boolean }
interface Box { x: number; y: number; w: number; h: number }

let now: { tip: Tip; el: HTMLElement; place: () => void } | null = null;

const boxOf = (el: Element): Box => {
  const s = stage.getBoundingClientRect(), k = s.width / W, b = el.getBoundingClientRect();
  return { x: (b.left - s.left) / k, y: (b.top - s.top) / k, w: b.width / k, h: b.height / k };
};
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Things a bubble shouldn't sit on: other controls, names on the art, hexes to walk to, and the news. */
const BUSY = '.nbsay, .nbgift, .nbsign, .nbside h2, .hex.walk, .tag, .plotbtn, .folk, .newsnote, .toast, .bar button, .bar .speak, .townpanel button, .townpanel .tstat, .site button, .site p, .hud button, .mapzoom button, .fhex.reach, .fhex.ftarget, .funit, .fightbox button, .fcard, .bar .tip, .offers button, .powerbar, .traincard button, .traincard p, .tslot, .slotlabel, .choice, .answerrow, .cardbtns button, .keypad, .ask';

/** The spot near the target that covers the least. (A unit in a battle, a button in the map's panel and one in the bottom bar count several times over: with every hex lit, a bubble would sit on them as gladly as on grass.) */
function spot(size: { w: number; h: number }, at: Box, busy: Box[]): Box {
  const keep: Box = { x: at.x - 12, y: at.y - 12, w: at.w + 24, h: at.h + 24 };
  let best: Box = { x: (W - size.w) / 2, y: 70, ...size }, cost = Infinity;
  for (let y = 10; y + size.h <= H - 10; y += 14) for (let x = 12; x + size.w <= W - 12; x += 16) {
    const b = { x, y, ...size };
    if (over(b, keep)) continue;
    const dx = Math.max(0, Math.max(b.x - (at.x + at.w), at.x - (b.x + b.w))), dy = Math.max(0, Math.max(b.y - (at.y + at.h), at.y - (b.y + b.h)));
    const c = busy.reduce((n, o) => n + over(b, o), 0) / 25 + Math.hypot(dx, dy);
    if (c < cost) { cost = c; best = b; }
  }
  return best;
}

/** Take the tip off the screen. */
export function hideTip(): void {
  now?.el.remove();
  now = null;
  const hook = testHook();
  if (hook) hook.tip = null;
}

/** The camera moved, or the news closed: the ring follows its thing. */
export const followTip = (): void => { if (now) { if (now.el.isConnected) now.place(); else now = null; } };

/** Show a tip on this screen. A new screen takes it away with everything else. */
export function showTip(tip: Tip): void {
  hideTip();
  const screenEl = document.querySelector('#stage .screen');
  if (!screenEl || !tip.target()) return;
  const words = `${ADVISOR_NAME[tip.who]} says: ${tip.text}`;
  const bubble = h('div', { class: 'tipbox', role: 'status' }, courtPortrait(tip.who, 52, ADVISOR_NAME[tip.who]),
    h('div', { class: 'tipwords' }, h('p', null, tip.text),
      h('div', { class: 'tiprow' }, speaker(() => words, 'Read the tip aloud'),
        h('button', { class: 'quiet tipgot', type: 'button', on: { click: (e) => { e.stopPropagation(); hideTip(); tip.got(); } } }, '✓ Got it'))));
  const lines = svg(`<svg class="tiplines" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path/><rect rx="12"/></svg>`);
  bubble.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) bubble.querySelector<HTMLElement>('.tipgot')!.click(); }); // a tap anywhere on it is “Got it” (M5j): it may be lying on what they're reaching for
  const el = h('div', { class: 'tiplayer' }, lines, bubble);
  let where: Box | null = null;
  const place = () => {
    const t = tip.target(), ring = lines.querySelector('rect')!, path = lines.querySelector('path')!;
    const at = t ? boxOf(t) : null, seen = !!at && at.w > 0 && at.x + at.w / 2 > 0 && at.x + at.w / 2 < W && at.y + at.h / 2 > 0 && at.y + at.h / 2 < H && inMap(t!, at);
    lines.classList.toggle('lost', !seen);
    if (!seen) return;
    const pad = 5, a = { x: at.x - pad, y: at.y - pad, w: at.w + 2 * pad, h: at.h + 2 * pad };
    for (const [k, v] of [['x', a.x], ['y', a.y], ['width', a.w], ['height', a.h]] as const) ring.setAttribute(k, v.toFixed(1));
    if (!where) {
      where = spot({ w: bubble.offsetWidth, h: bubble.offsetHeight }, at, [...Array.from(screenEl.querySelectorAll(BUSY)), ...Array.from({ length: 4 }, () => Array.from(screenEl.querySelectorAll('.funit, .site button, .bar button'))).flat()].filter((x) => !x.contains(t) && x !== t).map(boxOf).filter((b) => b.w > 0));
      bubble.style.left = `${where.x}px`;
      bubble.style.top = `${where.y}px`;
    }
    // From the nearest point on the bubble's edge to the nearest point on the ring.
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const cx = a.x + a.w / 2, cy = a.y + a.h / 2, bx = clamp(cx, where.x + 16, where.x + where.w - 16), by = clamp(cy, where.y + 12, where.y + where.h - 12);
    const x1 = cx < where.x ? where.x : cx > where.x + where.w ? where.x + where.w : bx, y1 = cy < where.y ? where.y : cy > where.y + where.h ? where.y + where.h : by;
    path.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${clamp(x1, a.x, a.x + a.w).toFixed(1)} ${clamp(y1, a.y, a.y + a.h).toFixed(1)}`);
  };
  screenEl.append(el);
  now = { tip, el, place };
  place();
  tip.target()!.addEventListener('click', () => { if (now?.tip === tip) { hideTip(); tip.tapped?.(); } }, { once: true, capture: true });
  if (tip.autoRead) setTimeout(() => { if (now?.tip === tip) say(words); }, 500);
  const hook = testHook();
  if (hook) hook.tip = { id: tip.id, text: tip.text };
}
export const tipShowing = (): string | null => (now?.el.isConnected ? now.tip.id : null);

/** A hex outside the map's window is on the page but not in view. */
function inMap(t: Element, at: Box): boolean {
  const map = t.closest('.maparea');
  if (!map) return true;
  const m = boxOf(map);
  return at.x + at.w / 2 > m.x + 8 && at.x + at.w / 2 < m.x + m.w - 8 && at.y + at.h / 2 > m.y + 8 && at.y + at.h / 2 < m.y + m.h - 8;
}
/** The first thing on screen that a tip's selectors name, in their order. */
export const find = (sel: string): Element | null => sel.split(', ').filter(Boolean).map((x) => document.querySelector(`#stage .screen ${x}`)).find(Boolean) ?? null;
/** Whether it's there and in view. */
export function canSee(sel: string): boolean {
  const t = find(sel);
  if (!t) return false;
  const b = boxOf(t);
  return b.w > 0 && b.x > -20 && b.y > -20 && b.x + b.w < W + 20 && b.y + b.h < H + 20 && inMap(t, b);
}
