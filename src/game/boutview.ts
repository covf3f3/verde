/**
 * Verde · a drum jam the way a fighting game shows it (M5a) [Sean 12/31, 9:59 AM: "present more like a fighting game in the practice arena where you knock
 * down the opponents' health rather than an obvious number of hits/misses. If you get to the end with a sufficient number of on-beat attacks and having
 * whittled your opponents' health down, your unit does a flashy finishing flurry of attacks to win the bout. If not, then the opponent does the same to
 * your unit and knocks them silly"]. The rules are arena.ts's `Bout`; this is only how it looks: the two health bars, the shouts and the finish.
 *
 * - Nobody is hurt: the loser sits down with stars going round its head, and everyone shakes hands.
 * - A bar never empties before the finish, so there's always something to play for. The other side's says "Ready to finish!" once enough has landed.
 * - A tap, Enter or the space bar hurries the finish. With less motion the two just change their poses. Nothing flashes the whole screen.
 */
import { h } from './dom';
import { unitFrame } from './art';
import { UNITS, type UnitId } from './army';
import type { Bout } from './arena';
import type { Drum } from './facts';
import { slashAt, type Fighter } from './beatview';
import { cue, hitSound, swingSound } from './sfx';

export interface Side { unit: UnitId; f: Fighter; x: number; dir: 1 | -1 }
/** How full a bar looks: a sliver is always left until the finish. */
const share = (n: number, of: number) => Math.max(0.05, n / of), mood = (p: number) => (p > 0.5 ? 'high' : p > 0.25 ? 'mid' : 'low');
const SAYS = { high: 'more than half', mid: 'less than half', low: 'almost out' };

export function boutBars(me: UnitId, foe: UnitId, title: string, stop: HTMLElement): { el: HTMLElement; set(b: Bout): void; out(who: 'me' | 'foe'): void } {
  const side = (who: 'me' | 'foe', unit: UnitId) => {
    const fr = unitFrame(unit, 'stand'), late = h('i', { class: 'jlate' }), fill = h('i', { class: 'jfill' }), bar = h('span', { class: 'jbar', role: 'img' }, late, fill), tag = h('span', { class: 'jtag' });
    return { fill, late, bar, tag, el: h('div', { class: `jside ${who}` }, h('span', { class: 'jface', 'aria-hidden': 'true' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : UNITS[unit].icon), h('div', { class: 'jname' }, h('b', null, UNITS[unit].name, tag), bar)) };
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

/** The finish: a flurry from every side, one last blow, and the other one sits down seeing stars. */
export async function finishBout(stage: HTMLElement, win: Side, lose: Side, floor: number, still: boolean, words: string): Promise<void> {
  let hurry = false;
  const go = (e: Event) => { if (e instanceof KeyboardEvent && !['Enter', ' '].includes(e.key)) return; e.preventDefault(); hurry = true; };
  const nap = (ms: number) => new Promise<void>((ok) => { const t0 = performance.now(), tick = () => (hurry || performance.now() - t0 >= ms || !stage.isConnected ? ok() : void setTimeout(tick, 16)); tick(); });
  stage.addEventListener('pointerdown', go); document.addEventListener('keydown', go, true);
  const chest = floor - 84, at = (dx: number, dy = 0) => { win.f.el.style.translate = `${dx}px ${dy}px`; };
  shout(stage, 'Finish!', 'big', 900);
  await nap(still ? 700 : 620);
  if (!still) {
    win.f.el.style.transition = 'translate .1s ease-out'; win.f.el.style.zIndex = '30';
    for (let i = 0; i < 8 && !hurry && stage.isConnected; i++) { // from one side, then the other
      const side = (i % 2 ? win.dir : -win.dir) as 1 | -1, drum = ([0, 2, 1, 0, 2, 1, 0, 2] as Drum[])[i];
      at(lose.x + side * 96 - win.x, drum === 1 ? -18 : 0); win.f.face(-side as 1 | -1); win.f.riff(drum, 1.4);
      swingSound(win.unit, 'melee');
      setTimeout(() => { if (!stage.isConnected || hurry) return; slashAt(stage, drum, lose.x + [-14, 16, 0, 12, -18, 6, -6, 14][i], chest + [0, 14, -22, -10, 18, -26, 8, -4][i], -side as 1 | -1, ''); lose.f.face(side); lose.f.hurt(0.15); if (i % 2) hitSound(lose.unit, null, false); }, 60);
      await nap(i < 5 ? 165 : 130);
    }
    if (!hurry) { // it draws back, leaps, and comes down
      win.f.face(win.dir); lose.f.face(lose.dir); lose.f.pose('hit'); at(lose.x - win.dir * 170 - win.x); await nap(230);
      win.f.pose('high1'); win.f.el.style.transition = 'translate .2s cubic-bezier(.2,.8,.4,1)'; at(lose.x - win.dir * 100 - win.x, -78); await nap(230);
      win.f.pose('high2'); win.f.el.style.transition = 'translate .09s ease-in'; at(lose.x - win.dir * 92 - win.x, 0); await nap(90);
      slashAt(stage, 1, lose.x, chest - 6, win.dir, ''); slashAt(stage, 2, lose.x, chest + 6, win.dir, '');
    }
  } else { win.f.pose('high2'); lose.f.pose('hit'); await nap(500); }
  if (!stage.isConnected) { document.removeEventListener('keydown', go, true); return; }
  swingSound(win.unit, 'melee'); hitSound(lose.unit, null, true); quake(stage, still, 8);
  win.f.el.style.transition = 'none'; win.f.face(win.dir); lose.f.face(lose.dir); lose.f.pose('hit');
  const flung = `${win.dir * 128}px 0`;
  if (!still && !hurry) { const a = lose.f.el.animate([{ translate: '0 0', rotate: '0deg', easing: 'cubic-bezier(.2,.7,.5,1)' }, { offset: 0.5, translate: `${win.dir * 76}px -96px`, rotate: `${win.dir * 190}deg`, easing: 'cubic-bezier(.5,0,.8,.4)' }, { translate: flung, rotate: `${win.dir * 360}deg` }], { duration: 560 }); await Promise.race([a.finished, nap(560)]); a.cancel(); }
  lose.f.el.style.translate = flung;
  const fr = unitFrame(lose.unit, 'hit'), high = fr ? (fr.ay / fr.scale) * 2.5 : 190;
  lose.f.el.classList.add('silly'); lose.f.el.append(h('span', { class: 'jstars', style: `top:${-Math.round(high) - 4}px` }, h('i', null, '⭐'), h('i', null, '⭐'), h('i', null, '⭐')));
  win.f.pose('cheer'); win.f.el.classList.add('glad');
  cue(win.dir === 1 ? 'bull' : 'flub'); shout(stage, words, win.dir === 1 ? 'big win' : 'big', 4000);
  hurry = false;
  await nap(still ? 1700 : 2300);
  stage.removeEventListener('pointerdown', go); document.removeEventListener('keydown', go, true);
}
