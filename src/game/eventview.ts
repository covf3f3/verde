/**
 * Verde · the event screens (M2p) [Sean 12/22: events "should stand out a bit more with their own artwork"].
 *
 * 1. The picture opens the event (`eventOpening`): it fills the screen for a moment, then draws back to
 *    make room for the story below it. Nothing ever covers it [Sean 12/21].
 * 2. The problem gets a quiet screen. Only the picture's tall middle part stays (`eventSide`), where the
 *    advisor's portrait used to be: story pictures beside a problem haven't helped sixth graders learn, so
 *    the big one stays off it (design doc §11a).
 * 3. Solving it, on any try or by winning it back, fades to the second picture (`eventEnding`), with the
 *    answer and what it paid below. A miss has no picture of its own, so nobody misses on purpose to see it.
 *
 * Everything moves on clock time (CSS transitions); with less motion, each picture is simply there.
 */
import { h } from './dom';
import { courtPortrait } from './art';
import { speaker, testHook } from './ui';
import { say } from './speech';
import { ADVISOR_NAME } from './mathmove';
import { lessMotion } from './mapview';
import { PAINTED, eventPicture, pictured, pictureNow, warm } from './eventart';
import type { EventDef } from './events';

const HOLD = 1300; // how long the picture has the whole screen to itself
const STAGE = { w: 1024, h: 576 };

/** The same picture, tiny and stretched, fills the room at its sides. (A canvas, because a blur filter is slow on a Chromebook.) */
function glow(im: HTMLImageElement): HTMLElement {
  const c = h('canvas', { class: 'evglow', width: 32, height: 18, 'aria-hidden': 'true' });
  c.getContext('2d')?.drawImage(im, 0, 0, 32, 18);
  return c;
}
const shown = (im: HTMLImageElement, alt: string, cls = '') => h('img', { src: im.src, alt, draggable: 'false', class: cls });

/** The move that makes a picture in its place cover the whole stage. */
function whole(pic: HTMLElement): string {
  let x = pic.offsetWidth / 2, y = 0;
  for (let el: HTMLElement | null = pic; el && !el.classList.contains('evscene'); el = el.offsetParent as HTMLElement | null) { x += el.offsetLeft; y += el.offsetTop; }
  return `translate(${STAGE.w / 2 - x}px, ${-y}px) scale(${STAGE.h / pic.offsetHeight})`;
}

/** A picture in the room above the words. A tap (or 🔍) shows it as big as the screen; another puts it back. */
function gallery(icon: string) {
  const pic = h('div', { class: 'evpic' }, h('span', { class: 'evwait', 'aria-hidden': 'true' }, icon));
  const look = h('button', { class: 'speak evlook', type: 'button', 'aria-label': 'See the picture as big as the screen', title: 'See it bigger', on: { click: () => big(!pic.classList.contains('big')) } }, '🔍');
  const view = h('div', { class: 'evview' }, pic, look);
  look.hidden = true;
  const big = (on: boolean) => { pic.classList.toggle('big', on); pic.style.transform = on ? whole(pic) : ''; };
  pic.addEventListener('click', () => { if (!look.hidden) big(!pic.classList.contains('big')); });
  return {
    view, pic, big,
    hang(im: HTMLImageElement, alt: string): void { pic.querySelector('.evwait')?.remove(); pic.prepend(shown(im, alt)); view.prepend(glow(im)); look.hidden = false; },
  };
}

const report = (at: string, id: string) => { const hook = testHook(); if (hook) hook.eventScreen = { at, id }; };

/** The event opens: its picture, then the story and what the advisor asks. */
export function eventOpening(o: { event: EventDef; day: number; autoRead?: boolean; next: () => void; later: () => void }): HTMLElement {
  const e = o.event, name = ADVISOR_NAME[e.who], g = gallery(e.icon), alt = PAINTED[e.id].shows[0];
  const words = () => `${e.title}. ${e.story} ${name} says: ${e.need}`;
  const openedAt = performance.now();
  const go = h('button', { class: 'go big', type: 'button', on: { click: () => { if (performance.now() - openedAt > 350) o.next(); } } }, e.reading ? 'Hear the story ▶' : 'See the problem ▶');
  const scene = h('div', { class: 'evscene evopen' }, g.view,
    h('div', { class: 'evband' }, courtPortrait(e.who, 88, name),
      h('div', { class: 'evwords' },
        h('h2', null, `${e.icon} Day ${o.day} · ${e.title}`, speaker(words, 'Read the story aloud')),
        h('p', null, e.story), h('p', null, h('b', null, `${name}: `), `“${e.need}”`)),
      h('div', { class: 'evbtns' }, go, h('button', { class: 'quiet', type: 'button', on: { click: () => o.later() } }, '🕒 Not now'))));
  warm(e.id); // the second picture has to be here by the time the problem is solved
  const now = pictureNow(e.id, 1);
  if (now) {
    g.hang(now, alt);
    if (!lessMotion()) {
      g.pic.style.transition = 'none';
      queueMicrotask(() => { // it's on the page by now, and not drawn yet: no flash of the small picture first
        g.big(true);
        void g.pic.offsetWidth;
        g.pic.style.transition = '';
        setTimeout(() => g.big(false), HOLD);
      });
    }
  } else {
    void eventPicture(e.id, 1).then((im) => {
      if (!scene.isConnected) return;
      if (im) { g.hang(im, alt); g.pic.classList.add('late'); } else o.next(); // no connection: on to the card, with its advisor
    });
  }
  setTimeout(() => go.focus(), 0);
  if (o.autoRead) setTimeout(() => say(words()), 400);
  report('open', e.id);
  return scene;
}

/** Beside the problem: the tall middle part of the first picture, and the advisor, who can tell the story again. */
export function eventSide(e: EventDef): HTMLElement {
  const name = ADVISOR_NAME[e.who], words = () => `${e.story} ${name} says: ${e.need}`;
  const strip = h('div', { class: 'evstrip' });
  const hang = (im: HTMLImageElement) => { const el = shown(im, PAINTED[e.id].shows[0]); el.style.objectPosition = `${PAINTED[e.id].at}% 50%`; strip.append(el); };
  const now = pictureNow(e.id, 1);
  if (now) hang(now); else void eventPicture(e.id, 1).then((im) => { if (im) hang(im); else strip.replaceWith(courtPortrait(e.who, 196, name)); });
  return h('div', { class: 'advisor evside' }, strip,
    h('div', { class: 'evwho' }, courtPortrait(e.who, 54, name), h('span', null, h('b', { class: 'who' }, name), h('small', null, 'Hear the story')), speaker(words, `Hear ${name} tell the story again`)));
}

/** What the ending shows: the answer, the finished number line if the card had one, and what it paid. */
export interface Ending { answer: HTMLElement[]; line: HTMLElement[]; paid: (HTMLElement | null)[]; say: () => string; go: HTMLElement }

/** Solved: the first picture fades into the second, as soon as the second is here. Null with no pictures (the card ends the way it always did). */
export function eventEnding(e: EventDef, x: Ending): HTMLElement | null {
  const one = pictureNow(e.id, 1), two = pictureNow(e.id, 2);
  if (!pictured(e.id)) return null;
  const g = gallery(e.icon), [first, last] = PAINTED[e.id].shows;
  if (two && (!one || lessMotion())) g.hang(two, last);
  else {
    g.hang(one!, first);
    const before = g.pic.querySelector('img')!;
    const turn = (im: HTMLImageElement) => { before.before(shown(im, last)); before.alt = ''; before.classList.add('before'); void before.offsetWidth; before.classList.add('gone'); report('turned', e.id); };
    if (two) setTimeout(() => turn(two), 450); else void eventPicture(e.id, 2).then((im) => { if (im) turn(im); });
  }
  if (x.line.length) g.view.append(h('div', { class: 'evline' }, ...x.line));
  report('end', e.id);
  return h('div', { class: `evscene evend ${x.line.length ? 'lined' : ''}` }, g.view,
    h('div', { class: 'evband' }, courtPortrait(e.who, 88, ADVISOR_NAME[e.who]),
      h('div', { class: 'evwords result' }, ...x.answer, ...x.paid),
      h('div', { class: 'evbtns row' }, speaker(x.say, 'Read this aloud'), x.go)));
}
