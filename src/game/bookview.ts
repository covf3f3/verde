/**
 * Verde · the spellbook's pages turn (M4e) [Sean 12/30, 3:19 PM: "an animated spell book turning for the spellbook in game to have smooth
 * animation, as well as improved ribbons and base art"].
 *
 * Sean's open book lies still, sharp, with the spells written on it, and only the page that turns is his animation: 28 pictures on one sheet
 * (art/book, made by tools/art/process_book.py), drawn on a canvas over the book. So the words stay put until the page covers them: what was on
 * the page goes with it, cut to the part still facing up, and what's on the next one is there underneath. Turning back is the same, mirrored.
 *
 * It runs by the clock, never blocks a tap, and with less motion the page is simply there. A corner under the pointer lifts a little.
 */
import { art } from './art';
import { h } from './dom';
import { lessMotion } from './mapview';
import { pageTurn } from './sfx';

/** [where it is on the sheet: x, y, w, h; where it goes, in parts of the book: x, y, w, h] */
type Frame = [number, number, number, number, number, number, number, number];
export interface BookArt { size: [number, number]; frames: Frame[]; fronts: [number, number][][] } // fronts: the part of the page still facing up, for the first frames
const MS = 820, LANDING = 21, SKY = 170; // how long a turn takes; the frame its words start to show; how far above the book the page can rise

export const bookArt = (): { meta: BookArt; images: Record<string, string> } | null => { const b = art().book; return b?.images.book && b.images.turn ? b : null; };
export const ribbonPic = (kind: string): string | undefined => (bookArt() ? art().book!.images[`ribbon-${kind}`] : undefined);

let sheet: HTMLImageElement | null = null;
/** Get the sheet ready, so the first turn doesn't wait for it. */
export function warmBook(): void { const b = bookArt(); if (b && !sheet && !lessMotion()) { sheet = new Image(); sheet.src = b.images.turn; void sheet.decode?.().catch(() => undefined); } }

export type Way = 'next' | 'back';
/** The two pages as they are now, before the book opens on something else. */
export function keepPages(): HTMLElement[] {
  if (!bookArt() || lessMotion() || !sheet?.complete) return [];
  return ['left', 'right'].map((side) => { const x = document.querySelector<HTMLElement>(`.bpage.${side}:not(.was)`)?.cloneNode(true) as HTMLElement | undefined; if (!x) return h('div'); x.classList.add('was'); x.setAttribute('aria-hidden', 'true'); x.inert = true; return x; });
}

interface Painter { draw(k: number, way: Way, lift?: boolean): void; clear(): void; canvas: HTMLCanvasElement }
function painter(pages: HTMLElement): Painter | null {
  const b = bookArt(), W = pages.offsetWidth, H = pages.offsetHeight;
  if (!b || !sheet) return null;
  const old = pages.querySelector<HTMLCanvasElement>('.pagefx'), canvas = old ?? h('canvas', { class: 'pagefx', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  if (!old) { canvas.width = W; canvas.height = H + SKY; canvas.style.width = `${W}px`; canvas.style.height = `${H + SKY}px`; canvas.style.top = `${-SKY}px`; pages.append(canvas); }
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.imageSmoothingQuality = 'high';
  return { canvas, clear: () => canvas.remove(), draw(k, way, lift) {
    const [sx, sy, sw, sh, x, y, w, hh] = b.meta.frames[k];
    g.clearRect(0, 0, W, H + SKY);
    g.save();
    if (way === 'back') { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(sheet!, sx, sy, sw, sh, x * W, y * H + SKY, w * W, hh * H);
    if (lift) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (const [px, py] of b.meta.fronts[k]) g.lineTo(px * W, py * H + SKY); g.fill(); } // just the corner: the page itself is the book's own, words and all
    g.restore();
  } };
}

/** Turn from the pages that were (`was`) to the ones that are there now. */
export function turnThePage(pages: HTMLElement, way: Way, was: HTMLElement[]): void {
  const b = bookArt(), p = was.length ? painter(pages) : null;
  if (!b || !p) return;
  const [oldLeft, oldRight] = was, left = pages.querySelector<HTMLElement>('.bpage.left:not(.was)')!, right = pages.querySelector<HTMLElement>('.bpage.right:not(.was)')!;
  const next = way === 'next', stays = next ? oldLeft : oldRight, goes = next ? oldRight : oldLeft, under = next ? right : left, lands = next ? left : right; // what waits under the page, and what's on its other side
  pages.append(stays, goes);
  stays.classList.add('stays'); goes.classList.add('goes'); lands.classList.add('lands');
  lands.style.opacity = '0'; under.style.visibility = 'hidden';
  pages.classList.add('turning');
  pageTurn();
  const W = pages.offsetWidth, H = pages.offsetHeight, ox = goes.offsetLeft, oy = goes.offsetTop, N = b.meta.frames.length, t0 = performance.now();
  const done = () => { p.clear(); stays.remove(); goes.remove(); lands.classList.remove('lands'); lands.style.opacity = under.style.visibility = ''; pages.classList.remove('turning'); };
  const step = () => {
    if (!pages.isConnected) return;
    const t = Math.min(1, (performance.now() - t0) / MS), k = Math.floor((t < 0.5 ? 2 * t * t * 0.55 + t * 0.45 : 1 - (2 * (1 - t) * (1 - t) * 0.55 + (1 - t) * 0.45)) * (N + 1)) - 1; // a gentle start and finish
    if (t >= 1) { done(); return; }
    if (k >= 0) {
      p.draw(Math.min(k, N - 1), way);
      under.style.visibility = '';
      const f = b.meta.fronts[k];
      if (f) { goes.style.clipPath = `polygon(${f.map(([x, y]) => `${Math.round((next ? x : 1 - x) * W - ox)}px ${Math.round(y * H - oy)}px`).join(',')})`; goes.style.opacity = String(Math.max(0, 1 - Math.max(0, k - 6) / 5)); }
      else goes.style.visibility = 'hidden';
      if (k >= LANDING) { const a = Math.min(1, (k - LANDING + 1) / (N - LANDING)); lands.style.opacity = String(a); stays.style.opacity = String(1 - a); }
    }
    requestAnimationFrame(step);
  };
  step();
}

/** The corner lifts a little under the pointer: here's where the page turns. */
export function liftCorner(pages: HTMLElement, btn: HTMLElement, way: Way): void {
  if (lessMotion() || !bookArt()) return;
  let on = false, k = -1;
  const run = () => {
    if (!pages.isConnected || pages.classList.contains('turning')) { k = -1; return; }
    const p = painter(pages);
    if (!p) return;
    k += on ? 1 : -1;
    if (k < 0) { k = -1; p.clear(); return; }
    k = Math.min(k, 3);
    p.draw(k, way, true);
    if (!on || k < 3) setTimeout(() => requestAnimationFrame(run), 34);
  };
  btn.addEventListener('pointerenter', () => { if (!on) { on = true; run(); } });
  btn.addEventListener('pointerleave', () => { if (on) { on = false; run(); } });
}
