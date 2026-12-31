/**
 * Verde · a drum jam the way a fighting game shows it (M5a) [Sean 12/31, 9:59 AM: "present more like a fighting game in the practice arena where you knock
 * down the opponents' health rather than an obvious number of hits/misses. If you get to the end with a sufficient number of on-beat attacks and having
 * whittled your opponents' health down, your unit does a flashy finishing flurry of attacks to win the bout. If not, then the opponent does the same to
 * your unit and knocks them silly"]. The rules are arena.ts's `Bout`; this is only how it looks: the two health bars, the shouts and the finish.
 *
 * - Nobody is hurt: the loser sits down with stars going round its head, and everyone shakes hands.
 * - A bar never empties before the finish, so there's always something to play for. The other side's says "Ready to finish!" once enough has landed.
 * - The finish is the winner's finishing move, a power fact's (ultimate.ts) [Sean 12/31, 10:48 AM]. A tap, Enter or the space bar hurries it.
 */
import { h } from './dom';
import { unitFrame } from './art';
import { UNITS, type UnitId } from './army';
import type { Bout } from './arena';
import type { Fighter } from './beatview';
import { power, type Power } from './ultimate';
import { cue, hitSound } from './sfx';

export interface Side { unit: UnitId; f: Fighter; x: number; dir: 1 | -1 }
/** How full a bar looks: a sliver is always left until the finish. */
const share = (n: number, of: number) => Math.max(0.05, n / of), mood = (p: number) => (p > 0.5 ? 'high' : p > 0.25 ? 'mid' : 'low');
const SAYS = { high: 'more than half', mid: 'less than half', low: 'almost out' };

export function boutBars(me: UnitId, foe: UnitId, title: string, stop: HTMLElement): { el: HTMLElement; set(b: Bout): void; out(who: 'me' | 'foe'): void } {
  const side = (who: 'me' | 'foe', unit: UnitId) => {
    const fr = unitFrame(unit, 'stand'), late = h('i', { class: 'jlate' }), fill = h('i', { class: 'jfill' }), bar = h('span', { class: 'jbar', role: 'img' }, late, fill), tag = h('span', { class: 'jtag' });
    return { fill, late, bar, tag, el: h('div', { class: `jside ${who}` }, h('span', { class: 'jface', 'aria-hidden': 'true' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : UNITS[unit].icon), h('div', { class: 'jwho' }, h('b', null, UNITS[unit].name, tag), bar)) };
  };
  const mine = side('me', me), theirs = side('foe', foe);
  const show = (s: typeof mine, unit: UnitId, p: number, words?: string) => { s.fill.style.width = s.late.style.width = `${100 * p}%`; s.bar.dataset.mood = mood(p); s.bar.setAttribute('aria-label', `${UNITS[unit].name}’s health: ${words ?? (p === 1 ? 'full' : SAYS[mood(p)])}`); };
  return {
    el: h('div', { class: 'jamhead bout' }, mine.el, h('b', { class: 'jtitle' }, title), theirs.el, stop),
    set(b) { show(mine, me, share(b.me, b.meMax)); show(theirs, foe, share(b.foe, b.foeMax)); theirs.el.classList.toggle('ready', b.foe === 0); theirs.tag.textContent = b.foe === 0 ? 'Ready to finish!' : ''; },
    out(who) { const [s, unit] = who === 'me' ? [mine, me] as const : [theirs, foe] as const; theirs.tag.textContent = ''; theirs.el.classList.remove('ready'); show(s, unit, 0, 'out'); },
  };
}

/** Big words over the stage, for a moment. */
export function shout(stage: HTMLElement, words: string, cls = '', ms = 1100): void {
  stage.querySelectorAll('.jshout').forEach((x) => x.remove());
  const el = h('div', { class: `jshout ${cls}`, role: 'status' }, words); stage.append(el); setTimeout(() => el.remove(), ms);
}
/** A little shake of the whole stage, for a heavy hit. */
export const quake = (stage: HTMLElement, still: boolean, px = 5): void => { if (!still) stage.animate([{ translate: '0 0' }, { translate: `${px}px 2px` }, { translate: `${-px}px -2px` }, { translate: `${px / 2}px 0` }, { translate: '0 0' }], { duration: 240 }); };

/** The finish: the winner's finishing move (ultimate.ts), and the other one sits down seeing stars. `fact`: the last one, which stands under it. `ready`: it's charged already, by that fact. */
export async function finishBout(stage: HTMLElement, win: Side, lose: Side, still: boolean, words: string, fact: string, ready: Power | null = null): Promise<void> {
  let hurry = false;
  const go = (e: Event) => { if (e instanceof KeyboardEvent && !['Enter', ' '].includes(e.key)) return; e.preventDefault(); hurry = true; };
  const nap = (ms: number) => new Promise<void>((ok) => { const t0 = performance.now(), tick = () => (hurry || performance.now() - t0 >= ms || !stage.isConnected ? ok() : void setTimeout(tick, 16)); tick(); });
  let blow = ready;
  if (!blow) { shout(stage, 'Finish!', 'big', 700); await nap(still ? 500 : 480); blow = power(document.getElementById('stage')!, { unit: win.unit, foe: lose.unit, still, below: 576, dir: win.dir }); blow.charge(900); await nap(still ? 300 : 1000); }
  if (!stage.isConnected) { blow.close(); return; }
  lose.f.el.style.visibility = 'hidden';
  await blow.release(fact);
  stage.addEventListener('pointerdown', go); document.addEventListener('keydown', go, true);
  if (!stage.isConnected) { document.removeEventListener('keydown', go, true); return; }
  win.f.face(win.dir); lose.f.face(lose.dir); lose.f.pose('hit'); lose.f.el.style.visibility = '';
  const flung = `${win.dir * 128}px 0`;
  if (!still) { // back from the sky it comes, and lands with a bump
    const a = lose.f.el.animate([{ translate: `${win.dir * 230}px -380px`, rotate: `${win.dir * -400}deg`, easing: 'cubic-bezier(.4,0,.9,.6)' }, { offset: 0.62, translate: flung, rotate: '0deg', easing: 'ease-out' }, { offset: 0.8, translate: `${win.dir * 132}px -26px`, easing: 'ease-in' }, { translate: flung }], { duration: 640 });
    await Promise.race([a.finished, nap(640)]).catch(() => undefined); a.cancel(); hitSound(lose.unit, null, false); quake(stage, still, 5);
  }
  lose.f.el.style.translate = flung;
  const fr = unitFrame(lose.unit, 'hit'), high = fr ? (fr.ay / fr.scale) * 2.5 : 190;
  lose.f.el.classList.add('silly'); lose.f.el.append(h('span', { class: 'jstars', style: `top:${-Math.round(high) - 4}px` }, h('i', null, '⭐'), h('i', null, '⭐'), h('i', null, '⭐')));
  win.f.pose('cheer'); win.f.el.classList.add('glad');
  cue(win.dir === 1 ? 'bull' : 'flub'); shout(stage, words, win.dir === 1 ? 'big win' : 'big', 4000);
  hurry = false;
  await nap(still ? 1500 : 1900);
  stage.removeEventListener('pointerdown', go); document.removeEventListener('keydown', go, true);
}
