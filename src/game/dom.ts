/** Verde · a tiny DOM helper and the 1024 × 576 stage, scaled to fit whatever box the game gets. */

import { iconed } from './icons';

type Child = Node | string | number | false | null | undefined | Child[];
type Attrs = Record<string, unknown> & { class?: string; style?: string; on?: Record<string, (e: Event) => void> };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs | null = null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'on') for (const [ev, fn] of Object.entries(v as Record<string, (e: Event) => void>)) el.addEventListener(ev, fn);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, String(v));
    }
  }
  add(el, kids);
  return el;
}

function add(el: Element, kids: Child[]): void {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else if (k instanceof Node) el.append(k);
    else el.append(...iconed(String(k), el.tagName));
  }
}

/** An inline SVG from trusted markup written in this codebase (never from a player). */
export function svg(markup: string): Element {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as Element;
}

export const W = 1024, H = 576;

/**
 * Sean's gold-and-ivy frame goes round the whole game [Sean 12/19, 12/21], in the room outside the stage
 * so it covers no words or pictures. This is that room, in stage pixels: at the sides, and above and below
 * (as little as its leaves need, because on a Chromebook the height decides how big everything is).
 */
export const FRAME = { x: 30, y: 13 };
const framed = () => !!window.VERDE_ART?.frame?.screen;

/** Window pixels to a stage pixel: the stage is drawn at 1024 × 576 and scaled to fit, with its frame. */
export const stageScale = () => {
  const [x, y] = framed() ? [FRAME.x, FRAME.y] : [0, 0];
  return Math.min(window.innerWidth / (W + 2 * x), window.innerHeight / (H + 2 * y));
};

export function mountStage(): HTMLElement {
  const stage = document.getElementById('stage') || document.body.appendChild(h('div', { id: 'stage' }));
  const frame = framed() ? document.body.appendChild(h('img', { id: 'frame', src: window.VERDE_ART!.frame!.screen, alt: '', 'aria-hidden': 'true', draggable: 'false', width: W + 2 * FRAME.x, height: H + 2 * FRAME.y })) : null;
  const fit = () => {
    const s = stageScale(), x = (window.innerWidth - W * s) / 2, y = (window.innerHeight - H * s) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    if (frame) frame.style.transform = `translate(${x - FRAME.x * s}px, ${y - FRAME.y * s}px) scale(${s})`;
  };
  window.addEventListener('resize', fit);
  fit();
  return stage;
}
