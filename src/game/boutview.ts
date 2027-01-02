/**
 * Verde · a drum jam the way a fighting game shows it (M5a) [Sean 12/31, 9:59 AM: "present more like a fighting game in the practice arena where you knock
 * down the opponents' health rather than an obvious number of hits/misses. If you get to the end with a sufficient number of on-beat attacks and having
 * whittled your opponents' health down, your unit does a flashy finishing flurry of attacks to win the bout. If not, then the opponent does the same to
 * your unit and knocks them silly"]. The rules are arena.ts's `Bout`; this is only how it looks: the two health bars, the shouts and the finish.
 *
 * - **A rank, a live score, and a readout at the end (M5b) [Sean 12/31, 3:46 and 3:53 PM].** The rank (arena.ts's `TIERS`) hangs under the student's own
 *   bar and only ever says something good. The score (score.ts) goes up between the bars, and at the end every line of it is worked out and added up, one
 *   line at a time, like an old arcade machine.
 * - **Every hit's points flash on the stage (M5f) [Sean 1/1, 9:12 AM: "flash up math on the battler arena screen with combo multiplier X4 or whatever in colorful
 *   lettering like you'd get in an arcade game"]:** `popMath`. 150, × 4, = 600, one after another, big, in the rank's colors, and then it flies up into the score.
 *   It's above the two of them, never on them, and it's the same math the score is made of.
 * - Nobody is hurt: the loser sits down with stars going round its head, and everyone shakes hands.
 * - A bar never empties before the finish, so there's always something to play for. The other side's says "Ready to finish!" once enough has landed.
 * - The finish is the winner's finishing move, a power fact's (ultimate.ts) [Sean 12/31, 10:48 AM]. A tap, Enter or the space bar hurries it.
 */
import { h } from './dom';
import { shakes } from './comfort';
import { unitFrame } from './art';
import { UNITS, type UnitId } from './army';
import { TIERS, type Bout } from './arena';
import { TIMES, points, type Score } from './score';
import type { Fighter } from './beatview';
import { type Power } from './ultimate';
import { flurry } from './flurry';
import { countCue, cue, hitSound, swingSound } from './sfx';

export interface Side { unit: UnitId; f: Fighter; x: number; dir: 1 | -1 }
/** How full a bar looks: a sliver is always left until the finish. */
const share = (n: number, of: number) => Math.max(0.05, n / of), mood = (p: number) => (p > 0.5 ? 'high' : p > 0.25 ? 'mid' : 'low');
const SAYS = { high: 'more than half', mid: 'less than half', low: 'almost out' };

export function boutBars(me: UnitId, foe: UnitId, title: string, stop: HTMLElement, foeName = UNITS[foe].name, from = 0): { el: HTMLElement; rank: HTMLElement; set(b: Bout): void; score(n: number): void; out(who: 'me' | 'foe'): void } {
  const side = (who: 'me' | 'foe', unit: UnitId) => {
    const fr = unitFrame(unit, 'stand'), late = h('i', { class: 'jlate' }), fill = h('i', { class: 'jfill' }), bar = h('span', { class: 'jbar', role: 'img' }, late, fill), tag = h('span', { class: 'jtag' }), took = h('span', { class: 'jtook', hidden: true }); bar.append(took);
    return { fill, late, bar, tag, took, off: 0, el: h('div', { class: `jside ${who}` }, h('span', { class: 'jface', 'aria-hidden': 'true' }, fr ? h('img', { src: fr.src, alt: '', draggable: 'false' }) : UNITS[unit].icon), h('div', { class: 'jwho' }, h('b', { class: who === 'foe' && foeName.length > 18 ? 'long' : '' }, who === 'foe' ? foeName : UNITS[unit].name, tag), bar)) };
  };
  const mine = side('me', me), theirs = side('foe', foe), tally = h('span', { class: 'jscore' }, points(from)), letter = h('b', null), by = h('em', null), says = h('span', null), heat = h('i', null), rank = h('div', { class: 'jrank', 'aria-hidden': 'true', 'data-tier': '0' }, letter, h('div', null, h('span', null, by, says), h('span', { class: 'jheat' }, heat)));
  let shown = from, tier = 0, last: { me: number; foe: number } | null = null;
  const show = (s: typeof mine, unit: UnitId, p: number, words?: string) => { s.fill.style.width = s.late.style.width = `${100 * p}%`; s.bar.dataset.mood = mood(p); s.bar.setAttribute('aria-label', `${UNITS[unit].name}’s health: ${words ?? (p === 1 ? 'full' : SAYS[mood(p)])}`); };
  return {
    el: h('div', { class: 'jamhead bout' }, mine.el, h('div', { class: 'jmid' }, h('b', { class: 'jtitle' }, title), tally), theirs.el, stop),
    rank,
    /** The live score, counting up to where it is. */
    score(n) { const from = shown, t0 = performance.now(); shown = n; tally.classList.remove('up'); void tally.offsetWidth; tally.classList.add('up'); const tick = () => { if (shown !== n) return; const u = Math.min(1, (performance.now() - t0) / 420); tally.textContent = points(Math.round(from + (n - from) * u)); if (u < 1 && tally.isConnected) requestAnimationFrame(tick); }; tick(); },
    set(b) { show(mine, me, share(b.me, b.meMax)); show(theirs, foe, share(b.foe, b.foeMax)); theirs.el.classList.toggle('ready', b.foe === 0); theirs.tag.textContent = b.foe === 0 ? (foeName.length > 18 ? 'Finish it!' : 'Ready to finish!') : '';
      // What the blow took, worked out beside the bar as it lands (M5d): 21 − 4 = 17.
      for (const [s, n, had] of [[mine, b.me, last?.me], [theirs, b.foe, last?.foe]] as const) if (had !== undefined && n < had) { clearTimeout(s.off); s.took.textContent = `${had} − ${had - n} = ${n}`; s.took.hidden = false; s.took.classList.remove('hit'); void s.took.offsetWidth; s.took.classList.add('hit'); s.off = window.setTimeout(() => { s.took.hidden = true; }, 1700); }
      last = { me: b.me, foe: b.foe };
      const now = TIERS.filter((x) => b.heat >= x.at).length - 1, next = TIERS[now + 1], at = TIERS[now].at;
      rank.dataset.tier = String(now); if (now) { letter.textContent = TIERS[now].name; says.textContent = TIERS[now].says; by.textContent = `×${TIMES[now]}`; } heat.style.width = `${next ? Math.round(((b.heat - at) / (next.at - at)) * 100) : 100}%`;
      if (now > tier) { rank.classList.remove('up'); void rank.offsetWidth; rank.classList.add('up'); } tier = now; },
    out(who) { const [s, unit] = who === 'me' ? [mine, me] as const : [theirs, foe] as const; theirs.tag.textContent = ''; theirs.el.classList.remove('ready'); show(s, unit, 0, 'out'); },
  };
}

/**
 * The readout: each line worked out, then the sum, then what each multiplier added, a line at a time with a tick for each, and the total with a slam. A tap,
 * Enter or the space bar shows the rest at once, and so does less motion. `kept`: the student's own top scores, this one in them.
 */
export function scoreCard(s: Score, tier: number, kept: number[], still: boolean): HTMLElement {
  const T = TIERS[tier], first = kept.length < 2, best = s.total >= (kept[0] ?? 0);
  const lines = [...s.rows.map((r) => h('div', { class: 'srow' }, h('span', null, `${r.icon} ${r.label}`), h('span', { class: 'sx' }, r.n > 1 || r.each < 300 ? `${r.n} × ${r.each} = ` : '+ ', h('b', null, points(r.total))))),
    h('div', { class: 'srow ssum' }, h('span', null, 'Added up'), h('span', { class: 'sx' }, h('b', null, points(s.sum)))),
    s.more.length ? h('div', { class: `srow srank t${tier}` }, h('span', null, h('em', null, T.name), ` ${T.says}`), h('span', { class: 'sx' }, '+ ', h('b', null, points(s.total - s.sum))), h('small', null, ...s.more.map((m) => h('i', { class: `t${m.tier}` }, `×${m.times} added ${points(m.n)}`)))) : null].filter((x): x is HTMLDivElement => !!x);
  const total = h('div', { class: 'stotal' }, h('small', null, first ? 'Your score' : best ? 'New high score!' : 'Your score'), h('b', null, points(s.total))), top = h('div', { class: 'stop3' }, h('span', null, first ? 'Your first score to beat' : 'Your best runs'), ...(first ? [] : kept.map((n, k) => h('b', { class: n === s.total && kept.indexOf(n) === k ? 'mine' : '' }, points(n)))));
  const el = h('div', { class: `scard ${best && !first ? 'best' : ''}`, role: 'group', 'aria-label': `Your score: ${points(s.total)}.` }, ...lines, total, top), all = [...lines, total, top];
  if (still) return el;
  all.forEach((x) => x.classList.add('wait'));
  let k = 0, done = false;
  const show = (loud: boolean) => { const x = all[k++]; x.classList.remove('wait'); if (loud) { if (x === total) cue('bull'); else if (x !== top) countCue(0); } if (k >= all.length) end(); };
  const end = () => { done = true; clearInterval(beat); document.removeEventListener('pointerdown', skip); document.removeEventListener('keydown', skip); }, skip = (e: Event) => { if (done || (e instanceof KeyboardEvent && !['Enter', ' '].includes(e.key))) return; while (k < all.length) show(all[k] === total); };
  const beat = window.setInterval(() => { if (!el.isConnected && k) { end(); return; } if (el.isConnected) show(true); }, 300);
  document.addEventListener('pointerdown', skip); document.addEventListener('keydown', skip);
  return el;
}

/** Big words over the stage, for a moment. */
export function shout(stage: HTMLElement, words: string, cls = '', ms = 1100, under = ''): void {
  stage.querySelectorAll('.jshout').forEach((x) => x.remove());
  const el = h('div', { class: `jshout ${cls}`, role: 'status' }, words, under ? h('small', null, under) : null); stage.append(el); setTimeout(() => el.remove(), ms);
}
/**
 * A hit's points, worked out over the stage in big arcade letters (M5f): what it's worth, the multiplier, and the answer, with a word above about what it was.
 * Then it flies up into the score. Another one takes its place at once. `home`: it's there, so the score goes up.
 */
export function popMath(stage: HTMLElement, x: { word: string; from: string; by: string; total: number; tier: number; up?: boolean }, still: boolean, home: () => void): void {
  stage.querySelectorAll<HTMLElement>('.jpop').forEach((e) => { e.dispatchEvent(new Event('home')); e.remove(); });
  const big = (cls: string, t: string) => h('b', { class: cls, 'data-t': t }, t), el = h('div', { class: `jpop t${x.tier} ${x.up ? 'up' : ''}`, role: 'status' }, h('span', { class: 'jpw' }, x.word), h('span', { class: 'jpm' }, x.from ? big('jpf', x.from) : null, x.by ? big('jpx', x.by) : null, big('jpt', `${x.from ? '=' : '+'} ${points(x.total)}`)));
  let there = false; const arrive = () => { if (!there) { there = true; home(); } };
  el.addEventListener('home', arrive); stage.append(el);
  if (still) { arrive(); setTimeout(() => el.remove(), 1300); return; }
  setTimeout(() => { if (!el.isConnected) { arrive(); return; } el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-52px) scale(.28)', opacity: 0.5 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => { arrive(); el.remove(); }, 200); }, x.by ? 1150 : 850);
}
/** A little shake of the whole stage, for a heavy hit. */
export const quake = (stage: HTMLElement, still: boolean, px = 5): void => { if (!still && shakes()) stage.animate([{ translate: '0 0' }, { translate: `${px}px 2px` }, { translate: `${-px}px -2px` }, { translate: `${px / 2}px 0` }, { translate: '0 0' }], { duration: 240 }); };

/** A power fact or a combo on the beat: blows from every side, and the one they land on can only take it (flurry.ts). */
export const flurryAt = (stage: HTMLElement, win: Side, lose: Side, still: boolean, long: boolean): Promise<void> => flurry(stage, { x: lose.x, floor: parseFloat(win.f.el.style.top), big: 2.5, dir: win.dir, unit: win.unit, still, long, mine: win.f.el,
  strike: (k, last) => { if (k % 2 === 0) swingSound(win.unit, 'melee'); if (last) { hitSound(lose.unit, null, false); quake(stage, still, 5); } lose.f.hurt(last ? 0.7 : 0.2); } });

/**
 * The finish, and the other one sits down seeing stars. `ready`: the last fact was charged, on the beat, and won it, so it's the finishing move (ultimate.ts) with
 * `fact` under it [Sean 1/1, 4:11 PM: "you only see it when it's the finishing move on a completed on-beat charge move"]. Any other win is a flurry, and when the
 * challenger wins it's one good bump.
 */
export async function finishBout(stage: HTMLElement, win: Side, lose: Side, still: boolean, words: string, fact: string, ready: Power | null = null, more = false, landed?: () => void): Promise<void> { // more: somebody else is waiting to come in; landed: the move has hit, and the stage is back
  let hurry = false;
  const go = (e: Event) => { if (e instanceof KeyboardEvent && !['Enter', ' '].includes(e.key)) return; e.preventDefault(); hurry = true; };
  const nap = (ms: number) => new Promise<void>((ok) => { const t0 = performance.now(), tick = () => (hurry || performance.now() - t0 >= ms || !stage.isConnected ? ok() : void setTimeout(tick, 16)); tick(); });
  if (ready) { lose.f.el.style.visibility = 'hidden'; await ready.release(fact); }
  else if (win.dir === 1) { shout(stage, 'Finish!', 'big', 700); await nap(still ? 500 : 480); if (stage.isConnected) await flurryAt(stage, win, lose, still, false); }
  else { win.f.riff(1, 4.2); swingSound(win.unit, 'melee'); await nap(still ? 60 : 190); }
  landed?.();
  if (!stage.isConnected) return;
  stage.addEventListener('pointerdown', go); document.addEventListener('keydown', go, true);
  win.f.face(win.dir); lose.f.face(lose.dir); lose.f.pose('hit'); lose.f.el.style.visibility = '';
  const flung = `${win.dir * 128}px 0`;
  if (!still) { // back from the sky it comes, or off its feet, and lands with a bump
    const a = lose.f.el.animate(ready ? [{ translate: `${win.dir * 230}px -380px`, rotate: `${win.dir * -400}deg`, easing: 'cubic-bezier(.4,0,.9,.6)' }, { offset: 0.62, translate: flung, rotate: '0deg', easing: 'ease-out' }, { offset: 0.8, translate: `${win.dir * 132}px -26px`, easing: 'ease-in' }, { translate: flung }]
      : [{ translate: '0 0', rotate: '0deg', easing: 'cubic-bezier(.2,.7,.5,1)' }, { offset: 0.38, translate: `${win.dir * 74}px -96px`, rotate: `${win.dir * 190}deg`, easing: 'cubic-bezier(.5,0,.9,.6)' }, { offset: 0.74, translate: flung, rotate: `${win.dir * 360}deg`, easing: 'ease-out' }, { offset: 0.86, translate: `${win.dir * 132}px -18px`, rotate: `${win.dir * 360}deg`, easing: 'ease-in' }, { translate: flung, rotate: `${win.dir * 360}deg` }], { duration: ready ? 640 : 560 });
    await Promise.race([a.finished, nap(ready ? 640 : 560)]).catch(() => undefined); a.cancel(); hitSound(lose.unit, null, false); quake(stage, still, 5);
  }
  lose.f.el.style.translate = flung;
  const fr = unitFrame(lose.unit, 'hit'), high = fr ? (fr.ay / fr.scale) * 2.5 : 190;
  lose.f.el.classList.add('silly'); lose.f.el.append(h('span', { class: 'jstars', style: `top:${-Math.round(high) - 4}px` }, h('i', null, '⭐'), h('i', null, '⭐'), h('i', null, '⭐')));
  win.f.pose('cheer'); win.f.el.classList.add('glad');
  cue(win.dir === 1 ? 'bull' : 'flub'); shout(stage, words, win.dir === 1 ? 'big win' : 'big', 4000);
  hurry = false;
  await nap(more ? 1300 : still ? 1500 : 1900);
  stage.removeEventListener('pointerdown', go); document.removeEventListener('keydown', go, true);
}
