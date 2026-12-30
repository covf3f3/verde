/**
 * Verde · wooden puzzle pieces a student picks up and fits (M4d) [Sean 12/30, 11:05 AM: "Make the player have to drag and drop the components,
 * so it's kinesthetically approximating loading a wagon. Provide a pleasing sound effect and visual when the correct match is made"; 11:12 AM:
 * "try to match that similar aesthetic with the other spots where operation selection comes up"].
 *
 * One way to play for every place an operation is chosen: Hank's stall, a story's plan, its sign, its two numbers, and stories matched to what they ask.
 * **Three ways to move a piece,** because dragging is hard for some hands and on some touchpads: press and drag it; tap it, then tap where it
 * goes; or Tab and Enter. A piece that fits flies into its spot and clacks. One that doesn't knocks and slides home, and nothing moves by itself
 * after that. The boards draw themselves: this only moves what's marked `data-piece` to what's marked `data-slot`. Everything runs on clock time.
 */
import { stageScale } from './dom';
import { lessMotion } from './mapview';
import { woodKnock, woodPick, woodSnap } from './sfx';

export interface PuzzleRules {
  /** Spots this piece could go in at all (a sort's card stays in its own row). */
  can?: (piece: string, slot: string) => boolean;
  /** Whether it belongs there. A sort's cards go anywhere until they're checked. */
  fits: (piece: string, slot: string) => boolean;
  /** It landed: the board takes it in, or says what went wrong, and draws itself again. */
  put: (piece: string, slot: string, fits: boolean) => void;
  /** A spot was tapped with nothing picked up: the piece to use, or null to show which ones can be picked up. */
  tapped?: (slot: string) => string | null;
  /** A tap puts the piece down at once: a sort's cards aren't judged until they're checked. */
  quick?: boolean;
  /** Its own sounds, where the pieces aren't wood: Cornelius's crystals. */
  snap?: () => void;
  knock?: () => void;
}
export interface Puzzle { refresh(): void }

const SLIDE = 'cubic-bezier(.3,1.15,.5,1)';
export function puzzle(root: HTMLElement, o: PuzzleRules): Puzzle {
  let held: string | null = null, busy = false, dragged = false;
  const near = (t: EventTarget | null, what: string): HTMLElement | null => { const x = (t as Element | null)?.closest?.(what) ?? null; return x && root.contains(x) ? (x as HTMLElement) : null; };
  const idOf = (el: Element) => el.getAttribute('data-piece')!, slotOf = (el: Element) => el.getAttribute('data-slot')!;
  const slots = (id: string) => Array.from(root.querySelectorAll('[data-slot]')).filter((s) => !(s as HTMLButtonElement).disabled && (o.can?.(id, slotOf(s)) ?? true));
  const wait = (ms: number, then: () => void) => { if (ms <= 0) then(); else setTimeout(() => { if (root.isConnected) then(); }, ms); };
  const refresh = () => {
    root.classList.toggle('holding', held !== null);
    for (const x of Array.from(root.querySelectorAll('[data-piece]'))) { const on = idOf(x) === held; x.classList.toggle('held', on); if (x.tagName === 'BUTTON') x.setAttribute('aria-pressed', String(on)); }
  };
  const hold = (id: string | null) => { if (id !== null && id !== held) woodPick(); held = id; refresh(); };

  /** The spot under the finger, or the one the piece mostly covers. */
  function under(id: string, x: number, y: number, r: DOMRect): Element | null {
    const all = slots(id).map((s) => ({ s, b: s.getBoundingClientRect() }));
    const on = all.find(({ b }) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);
    if (on) return on.s;
    const cover = all.map(({ s, b }) => ({ s, k: Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)) })).sort((a, b) => b.k - a.k)[0];
    return cover && cover.k > 0.2 * r.width * r.height ? cover.s : null;
  }
  const glide = (el: HTMLElement, from: [number, number], to: [number, number], ms: number) => { el.style.translate = `${to[0]}px ${to[1]}px`; if (ms > 0) el.animate([{ translate: `${from[0]}px ${from[1]}px` }, { translate: `${to[0]}px ${to[1]}px` }], { duration: ms, easing: SLIDE }); };
  function home(el: HTMLElement, at: [number, number], then?: () => void): void {
    const ms = lessMotion() ? 0 : 230;
    glide(el, at, [0, 0], ms);
    wait(ms, () => { el.style.translate = ''; el.classList.remove('up'); then?.(); });
  }
  function land(el: HTMLElement, slot: Element, at: [number, number], ms: number): void {
    const id = idOf(el), sid = slotOf(slot), fits = o.fits(id, sid), z = stageScale();
    const a = el.getBoundingClientRect(), b = (slot.querySelector('.recess') ?? slot).getBoundingClientRect();
    const to: [number, number] = [at[0] + (b.left + b.width / 2 - a.left - a.width / 2) / z, at[1] + (b.top + b.height / 2 - a.top - a.height / 2) / z];
    busy = true;
    el.classList.add('up');
    const go = fits || ms > 150 ? to : at; // a dragged piece that doesn't fit slides home from where it was let go
    glide(el, at, go, lessMotion() ? 0 : ms);
    wait(lessMotion() ? 0 : ms, () => {
      held = null;
      if (fits) { (o.snap ?? woodSnap)(); busy = false; el.style.translate = ''; el.classList.remove('up'); o.put(id, sid, true); refresh(); return; }
      (o.knock ?? woodKnock)();
      home(el, go, () => { busy = false; o.put(id, sid, false); refresh(); });
    });
  }

  root.addEventListener('pointerdown', (e) => {
    const el = near(e.target, '[data-piece]');
    if (busy || e.button || !el) return;
    const id = idOf(el), z = stageScale(), box = root.getBoundingClientRect(), r = el.getBoundingClientRect();
    let moved = false, over: Element | null = null, at: [number, number] = [0, 0];
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId || !el.isConnected) return;
      const px = ev.clientX - e.clientX, py = ev.clientY - e.clientY;
      if (!moved) { if (Math.hypot(px, py) < 5) return; moved = true; held = null; refresh(); el.classList.add('up'); woodPick(); }
      const keep = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)); // a piece never leaves the board, so the board never scrolls
      const x = keep(px, box.left - r.left, box.right - r.right), y = keep(py, box.top - r.top, box.bottom - r.bottom);
      at = [x / z, y / z];
      el.style.translate = `${at[0]}px ${at[1]}px`;
      const now = under(id, ev.clientX, ev.clientY, new DOMRect(r.x + x, r.y + y, r.width, r.height));
      if (now !== over) { over?.classList.remove('over'); now?.classList.add('over'); over = now; }
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (!moved || !el.isConnected) return; // a tap: the click picks it up
      dragged = true;
      setTimeout(() => { dragged = false; }, 60); // the click that ends a drag isn't a tap
      over?.classList.remove('over');
      if (over && ev.type === 'pointerup') land(el, over, at, 110); else home(el, at);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });

  function tap(e: Event, keys: boolean): void {
    if (busy) return;
    const el = near(e.target, '[data-piece]');
    if (el) {
      const id = idOf(el);
      hold(held === id ? null : id);
      if (keys && held) (slots(id)[0] as HTMLElement | undefined)?.focus();
      return;
    }
    const slot = near(e.target, '[data-slot]');
    if (!slot) return;
    const sid = slotOf(slot), can = (x: string) => o.can?.(x, sid) ?? true;
    if (held !== null && !can(held)) hold(null); // the piece in hand doesn't go in this row: this tap is about another one
    const id = held ?? o.tapped?.(sid) ?? null, piece = id === null ? null : root.querySelector<HTMLElement>(`[data-piece="${id}"]`);
    if (piece && can(id!)) { land(piece, slot, [0, 0], o.quick ? 0 : 240); return; }
    if (!piece) for (const x of Array.from(root.querySelectorAll('[data-piece]'))) { x.classList.remove('hop'); void (x as HTMLElement).offsetWidth; x.classList.add('hop'); } // these are what can be picked up
  }
  root.addEventListener('click', (e) => { if (dragged) { dragged = false; return; } tap(e, (e as MouseEvent).detail === 0); });
  root.addEventListener('keydown', (e) => { // a spot drawn in a picture isn't a button, so it hears the keys here
    const s = near(e.target, '[data-slot]');
    if (s && s.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tap(e, true); }
  });
  return { refresh };
}
