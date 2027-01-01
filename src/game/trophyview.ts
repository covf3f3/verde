/**
 * Verde · how trophies look (M3u) [Sean 12/27]: the pop-up, the page of shelves opened from Look What I Can Do, and a keepsake
 * statue's first appearance in town ("a cool little highlight animation when you go to your capital and see your keepsake statue
 * appear for the first time"). The rules are in trophies.ts.
 *
 * Nothing here can hold a student up: a pop-up lies over the top bar, never the picture, and goes away by itself, and a tap
 * anywhere hurries a statue to its place. Everything moves on clock time; with less motion it's all there, and still.
 */
import { cupPic } from './art';
import { h } from './dom';
import { hornToot, trophyBells } from './sound';
import { say } from './speech';
import { burst } from './sparkles';
import { lessMotion } from './mapview';
import { screen, speaker, stage, testHook } from './ui';
import { SHELVES, TROPHIES, hasTrophy, popped, progressOf, saysOf, shelvesShown, shown, trophyCount, waitingTrophies, type ShelfId, type Trophy } from './trophies';
import type { Realm } from './realm';

export interface TrophyCtx { realm(): Realm; commit(r: Realm): void; hud(): HTMLElement; bottom(tip: string, ...buttons: (HTMLElement | null)[]): HTMLElement; back(): void }

/** A cup with the trophy's own picture on it: the shelf's painted cup, or the game's drawing until there is one. */
export function cup(shelf: ShelfId, icon: string, got = true): HTMLElement {
  const box = h('span', { class: `cup ${got ? '' : 'later'}`, 'aria-hidden': 'true' }), pic = cupPic(shelf), band = SHELVES[shelf].color;
  box.innerHTML = pic ? `<img src="${pic}" alt="" draggable="false">`
    : '<svg viewBox="0 0 80 80"><g fill="none" stroke="#b67a1e" stroke-width="5" stroke-linecap="round"><path d="M18 18C2 18 4 42 24 42"/><path d="M62 18c16 0 14 24-6 24"/></g>'
      + '<path d="M35 52h10v10h10q3 0 3 3v5q0 2-2 2H24q-2 0-2-2v-5q0-3 3-3h10z" fill="#d99a2b" stroke="#6b3d1e" stroke-width="2"/>'
      + `<path d="M14 8h52v16c0 18-10 31-26 31S14 42 14 24z" fill="#f3c14b" stroke="#6b3d1e" stroke-width="2"/><path d="M14 8h52v6H14z" fill="${band}" stroke="#6b3d1e" stroke-width="2"/><path d="M20 18v8c0 10 4 17 9 21" stroke="#ffe9a8" stroke-width="4" fill="none" stroke-linecap="round"/>`
      + '<circle cx="40" cy="31" r="15" fill="#fff6dc" stroke="#b67a1e" stroke-width="2"/></svg>';
  box.append(h('i', null, icon));
  return box;
}

/* ---------------------------------------------------------------- the pop-up */

/** A name without its own ! or ?, so it reads as one sentence before the next. */
const plain = (name: string): string => name.replace(/[!?.]$/, '');
const POP_MS = 5200;
let popping = 0; // the time the pop-up on screen goes away, or 0
/** Show the next trophy waiting, if nothing else is being shown. A crowd of them (an older realm's first day with trophies) comes as one. */
export function popTrophy(ctx: TrophyCtx, open: (shelf: ShelfId) => void): void {
  if (testHook()?.party === 'none' || stage.querySelector('.trophypop, .unveil') || !stage.querySelector('.screen.play footer.bar')) return; // a problem, a battle and the title have no bottom bar: the next one waits
  const all = waitingTrophies(ctx.realm());
  if (!all.length) return;
  const many = all.length > 3, t = all[0], ids = many ? all.map((x) => x.id) : [t.id];
  ctx.commit(popped(ctx.realm(), ids));
  const name = many ? `${all.length} trophies!` : t.name, line = many ? 'You earned them before there was a shelf to put them on.' : saysOf(ctx.realm(), t).did, words = many ? `${name} ${line}` : `Trophy! ${plain(t.name)}. ${line}`;
  const away = () => { if (!el.isConnected) return; el.classList.add('leaving'); setTimeout(() => { el.remove(); popTrophy(ctx, open); }, lessMotion() ? 0 : 320); };
  const wait = () => { const left = popping - performance.now(); if (left > 30) setTimeout(wait, left); else away(); };
  const el = h('div', { class: 'trophypop stays', role: 'status', 'data-trophy': ids.join(' ') },
    h('button', { class: 'popmain', type: 'button', 'aria-label': `${words} See your trophies`, on: { click: () => { el.remove(); open(many ? 'math' : t.shelf); } } },
      cup(t.shelf, many ? '🏆' : t.icon), h('span', { class: 'popwords' }, h('small', null, many ? 'You already have' : '🏆 Trophy!'), h('b', null, name), h('span', null, line))),
    speaker(() => { popping = performance.now() + POP_MS + 2500; return words; }, 'Read the trophy aloud'));
  stage.append(el);
  trophyBells();
  if (ctx.realm().teacher.autoRead) say(words);
  popping = performance.now() + POP_MS;
  wait();
}

/* ---------------------------------------------------------------- the page */

const num = (n: number): string => n.toLocaleString('en-US');
/** What one says when it's read out: what the student did, or what to do. */
export function trophyWords(r: Realm, t: Trophy): string {
  const at = progressOf(r, t);
  return hasTrophy(r, t.id) ? `${plain(t.name)}. ${saysOf(r, t).did}` : t.how ? `${plain(t.name)}. Not yet. ${saysOf(r, t).how}${t.need > 1 ? ` So far: ${num(at)} of ${num(t.need)}.` : ''}` : 'A surprise.';
}
export function trophyCard(r: Realm, t: Trophy): HTMLElement {
  const have = hasTrophy(r, t.id), at = progressOf(r, t), when = r.trophies?.[t.id]?.[0], known = have || t.shelf !== 'surprise';
  return h('button', { class: `trophy ${have ? 'got' : ''}`, type: 'button', 'data-trophy': t.id, 'aria-label': trophyWords(r, t), on: { click: () => say(trophyWords(r, t)) } },
    cup(t.shelf, known ? t.icon : '❓', have),
    h('span', { class: 'trwords' }, h('b', null, known ? t.name : 'A surprise'), known ? h('span', null, have ? saysOf(r, t).did : saysOf(r, t).how) : null,
      have ? h('small', null, `🏆 ${new Date(when!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`)
        : t.need > 1 && known ? h('small', { class: 'sofar' }, h('i', { 'aria-hidden': 'true' }, h('i', { style: `width:${Math.floor((100 * at) / t.need)}%` })), `${num(at)} of ${num(t.need)}`) : null));
}
export function trophyScreen(ctx: TrophyCtx, shelf: ShelfId = 'math'): void {
  const r = ctx.realm(), got = (s: ShelfId) => TROPHIES.filter((t) => t.shelf === s && hasTrophy(r, t.id)).length, all = TROPHIES.filter((t) => t.shelf === shelf), here = all.filter((t) => shown(r, t)), n = trophyCount(r);
  const total = n === 1 ? 'You have 1 trophy.' : `You have ${n} trophies.`;
  const more = shelf === 'surprise' ? 'Nobody will tell you what these are for. Keep playing!' : here.length < all.length ? 'More of them show up on this shelf as your realm grows.' : 'Tap one to hear it.';
  screen('play growth trophies', ctx.hud(),
    h('div', { class: 'growthbody' },
      h('h2', { class: 'ribbon' }, '🏆 My Trophies', speaker(() => `My trophies. ${total} This shelf is ${SHELVES[shelf].name}. ${here.map((t) => trophyWords(r, t)).join(' ')} ${more}`)),
      h('div', { class: 'pagehead' }, h('p', { class: 'lead' }, `${total} ${more}`)),
      h('div', { class: 'titles shelves', role: 'group', 'aria-label': 'Shelves' }, ...shelvesShown(r).map((s) => h('button', { type: 'button', class: `pill ${s === shelf ? 'on' : ''}`, 'aria-pressed': String(s === shelf), 'aria-label': `${SHELVES[s].name}: ${got(s)} earned`, on: { click: () => trophyScreen(ctx, s) } }, `${SHELVES[s].icon} ${SHELVES[s].name}`, h('em', null, String(got(s)))))),
      h('div', { class: 'trophygrid' }, ...here.map((t) => trophyCard(r, t)))),
    ctx.bottom('A trophy is for something you did. You are not racing anyone.',
      h('button', { class: 'quiet backbtn', type: 'button', on: { click: () => ctx.back() } }, '◀ Back')));
}

/* ---------------------------------------------------------------- a statue's first day in town */

export interface NewStatue { id: string; name: string; art: string }
const SHOW_MS = 3000, FLY_MS = 800;
/**
 * The statues the student has just earned, big in the middle of the town with light behind them, and then each one goes to its
 * place on the lawn. `done` runs once they're standing there (or the student has left).
 */
export function unveil(el: HTMLElement, town: string, statues: NewStatue[], done: () => void): void {
  const still = lessMotion(), place = (id: string) => el.querySelector<SVGGElement>(`.keepsake[data-statue="${id}"]`);
  statues.forEach((s) => { const p = place(s.id); if (p) p.style.opacity = '0'; });
  const size = statues.length === 1 ? 236 : statues.length < 4 ? 168 : statues.length < 7 ? 118 : 84;
  const words = statues.length === 1 ? `Your ${statues[0].name} stands in ${town}!` : `Your ${statues.length} statues stand in ${town}!`;
  const row = h('div', { class: 'unrow' }, ...statues.map((s) => { const b = h('span', { class: 'unstatue', style: `width:${Math.round(size * 0.75)}px;height:${size}px` }); b.innerHTML = s.art; return b; }));
  let at = 0, over = false;
  const box = h('div', { class: `unveil ${still ? 'still' : ''}`, role: 'status', on: { click: () => { at = 0; next(); } } },
    row, h('div', { class: 'unwords' }, h('b', null, words), speaker(() => { at = performance.now() + 5000; return words; }, 'Read it aloud')));
  const next = () => { // the show is over: each one goes to its place
    if (over || performance.now() < at) return;
    over = true;
    const land = () => {
      statues.forEach((s) => { const p = place(s.id); if (!p) return; p.style.opacity = ''; p.classList.add('landed'); });
      const b = el.getBoundingClientRect(), k = b.width / el.offsetWidth || 1;
      statues.forEach((s) => { const q = place(s.id)?.getBoundingClientRect(); if (q) burst(el, (q.left + q.width / 2 - b.left) / k, (q.top + q.height / 2 - b.top) / k, statues.length > 3 ? 4 : 10); });
      box.remove();
      done();
    };
    if (still || !el.isConnected) { land(); return; }
    box.classList.add('going');
    const k = el.getBoundingClientRect().width / el.offsetWidth || 1;
    Array.from(row.children).forEach((c, i) => {
      const from = c.getBoundingClientRect(), to = place(statues[i].id)?.getBoundingClientRect();
      if (to) (c as HTMLElement).animate([{ transform: 'none' }, { transform: `translate(${(to.left + to.width / 2 - from.left - from.width / 2) / k}px, ${(to.top + to.height / 2 - from.top - from.height / 2) / k}px) scale(${to.height / from.height})` }], { duration: FLY_MS, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
    });
    setTimeout(land, FLY_MS);
  };
  el.append(box);
  at = performance.now() + SHOW_MS;
  const wait = () => { if (over) return; if (!el.isConnected) { over = true; done(); return; } if (performance.now() >= at) next(); else setTimeout(wait, 60); };
  wait();
  hornToot();
  if (!still) setTimeout(() => { if (box.isConnected) burst(box, el.offsetWidth / 2, el.offsetHeight / 2 - 30, 16, 150); }, 420);
}
