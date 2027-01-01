/**
 * Verde · the pop-up storybook (M5) [Sean 12/30, 11:29 PM: "My vision for the cutscene is to be like this folding storybook type thing where more
 * and more layers open up to create the whole scene that fits the concept of the spell - sort of like an elaborate Magic: the Gathering card art
 * that builds itself element by element starting from the background"].
 *
 * A spell over the whole world opens the book. Its scene stands up out of the pages one paper layer at a time, the sky first and the flowers in
 * front last, and then the piece the spell is about (`star`) rises into the middle of it. The layers stand at real distances (CSS 3D), so when the
 * book turns a little from side to side, the near ones slide past the far ones.
 *
 * - Sean paints each scene as layers that share one frame (`play/popup/<scene>-<1..5>.avif`, made by tools/art/process_popup.py and lighter.py). They load late,
 *   like the events' pictures, pinned to POPUP_REF. Until a scene's come, or with no connection, the layers here are cut out of code.
 * - **The book is one book, from shut to open (M5c) [Sean 12/31, 4:43 PM: "clean up the transition between the book opening and the start of the global
 *   enchantment… it's just in how the pieces connect"].** His animation of it closing, played backward (`riffle`; tools/art/process_opening.py), so its
 *   last moment is the open book that was already here. Then the sky comes up on the pages as a picture, lying flat, and that picture is what stands up.
 *   Until M5c the cover swung off like a card while a second book faded in behind it, and the sky came out of nowhere. If his animation won't load, the
 *   two pictures do the same in 3D (`table`): the book leans back as its cover turns over the spine, with the open book's left page on its other side.
 * - It runs by the clock (CSS), and only transforms and opacity move, so a Chromebook has nothing to paint again. A tap stands everything up at
 *   once. With less motion it's standing from the start.
 * - **It takes the whole window [Sean 12/31, 1:35 AM: "moving all of the menu bars out of the way for maximum real estate"].** `big` moves the camera
 *   (`.popcam`) in while the layers stand up, until the scene fills the window: the gold frame goes, and the room beside a 16:9 scene is the same
 *   scene, blurred (a tiny canvas, stretched). Then it eases back to the book, and the words come up under the picture, never on it.
 */
import { cdnUrl, hosts } from './cdn';
import { h, stageScale, svg } from './dom';
import { lessMotion } from './mapview';
import { MOMENTS } from './opening';
import { folded } from './sfx';

import { BLOOM, BOOK_PAINTED, BUILT, DRAWN, EACH, OPENING, POPPED, POPUP_REF, SCENES, bloom, leaf, seq, type SceneId } from './popscenes';
export { SCENES, type SceneId };

const paper = (inner: string): Element => svg(`<svg viewBox="0 0 1024 576" class="popcut" aria-hidden="true">${inner}</svg>`);

const BOOK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 300" class="popbookart" aria-hidden="true"><defs><linearGradient id="pop-l" x1="0" x2="1"><stop offset="0" stop-color="#f7ebcb"/><stop offset=".86" stop-color="#ecd9a8"/><stop offset="1" stop-color="#b99a5e"/></linearGradient><linearGradient id="pop-r" x1="1" x2="0"><stop offset="0" stop-color="#f7ebcb"/><stop offset=".86" stop-color="#ecd9a8"/><stop offset="1" stop-color="#b99a5e"/></linearGradient></defs>
  <path d="M112 62Q300 26 512 60Q724 26 912 62L1010 262Q760 226 512 282Q264 226 14 262Z" fill="#2f5a35"/><path d="M112 62Q300 26 512 60Q724 26 912 62L1010 262Q760 226 512 282Q264 226 14 262Z" fill="none" stroke="#e7b13e" stroke-width="5"/>
  <path d="M126 58Q320 18 512 56V268Q270 212 34 246Z" fill="url(#pop-l)"/><path d="M898 58Q704 18 512 56V268Q754 212 990 246Z" fill="url(#pop-r)"/><path d="M512 56V268" stroke="#8a6a34" stroke-width="3"/>
  <path d="M34 246Q270 212 512 268Q754 212 990 246" fill="none" stroke="#cdb57d" stroke-width="7"/></svg>`;
const COVER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 340" class="popcoverart" aria-hidden="true"><rect x="4" y="6" width="292" height="330" rx="16" fill="#24482a"/><rect x="14" y="16" width="272" height="310" rx="11" fill="#33663b" stroke="#e7b13e" stroke-width="5"/>${[[22, 24], [278, 24], [22, 318], [278, 318]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" fill="#e7b13e"/>`).join('')}${bloom(150, 170, 58, '#b4a7d6', '#ffd57a', 9)}${bloom(150, 170, 34, '#e8e0ff', '#ffd57a', 9)}${seq(8).map((k) => leaf(150 + Math.round(92 * Math.cos((k * Math.PI) / 4)), 170 + Math.round(92 * Math.sin((k * Math.PI) / 4)), 34, 90 + k * 45, '#86cf86')).join('')}</svg>`;

/* ---------------------------------------------------------------- the pictures */

const here = new Map<string, HTMLImageElement>(), coming = new Map<string, Promise<HTMLImageElement | null>>();
function picture(name: string): Promise<HTMLImageElement | null> {
  let p = coming.get(name);
  if (!p) {
    p = (async () => {
      for (const host of hosts()) {
        const im = await new Promise<HTMLImageElement | null>((done) => { const x = new Image(), late = setTimeout(() => done(null), 9000); x.onload = () => { clearTimeout(late); x.decode().then(() => done(x), () => done(x)); }; x.onerror = () => { clearTimeout(late); done(null); }; x.src = cdnUrl(host, POPUP_REF, `play/popup/${name}.avif`); });
        if (im) { here.set(name, im); return im; }
      }
      coming.delete(name); // another visit may try again
      return null;
    })();
    coming.set(name, p);
  }
  return p;
}
const layersOf = (id: SceneId) => seq(5).map((k) => `${id}-${k + 1}`);
const partsOf = (id: SceneId): string[] => [...(BOOK_PAINTED ? ['opening', 'cover', 'open'] : []), ...(POPPED.includes(id) ? layersOf(id) : [])];
/** Bring a scene's pictures ahead of its morning. */
export function warmScene(id: SceneId | undefined): void { if (id) for (const n of partsOf(id)) void picture(n); }
/**
 * The scene's pictures, here or on their way (M5f) [Sean 1/1, 9:12 AM: the spellbook's replay "used the coded assets rather than the ones we made with Gemini"].
 * They used to come only while a spell was charging, so a replay in a later sitting, or a page opened again on its morning, stood up the drawn ones. Now the
 * book waits for them, shut, up to `WAIT`; only a connection that's gone or very slow still gets the drawn scene. True: they're all here.
 */
export const sceneHere = (id: SceneId): boolean => partsOf(id).every((n) => here.has(n));
export const WAIT = 12000;
export function sceneReady(id: SceneId, ms = WAIT): Promise<boolean> { return Promise.race([Promise.all(partsOf(id).map(picture)).then((ps) => ps.every(Boolean)), new Promise<boolean>((ok) => setTimeout(() => ok(false), ms))]); }
/** The book lying shut while its pictures come: its own painted cover, as soon as that's here. */
export function shutBook(): HTMLElement { const el = h('div', { class: 'popwait', 'aria-hidden': 'true' }); void picture('cover').then((im) => el.replaceChildren(h('img', { src: im?.src ?? asPicture(COVER), alt: '', draggable: 'false' }))); return el; }

/* ---------------------------------------------------------------- the book */

/**
 * How the open picture lies on its table, worked out from its own corners (1020 × 312 on the stage; its front edge is 279 down, 1020 wide, and its back
 * edge 45 down, 761 wide): seen from FAR away and UP pixels above the front edge, tilted LEAN degrees back. `FLAT` takes the picture back to
 * flat paper, so when the table has leaned all the way the two cancel out, and what's there is the picture itself.
 */
const FAR = 1900, LEAN = 76, UP = 447, FRONT = 279, K = UP * Math.sin((LEAN * Math.PI) / 180) + FAR * Math.cos((LEAN * Math.PI) / 180);
const FLAT = `matrix3d(1,0,0,0,0,${(FAR / K).toFixed(6)},0,${(Math.sin((LEAN * Math.PI) / 180) / K).toFixed(8)},0,0,1,0,0,0,0,1)`;
const asPicture = (s: string): string => `data:image/svg+xml,${encodeURIComponent(s)}`;
/** The book, with no animation: shut and facing us, then lying down as its cover turns over. */
function table(open: string, shut: string): HTMLElement {
  const pic = (cls: string, src: string) => h('img', { class: cls, src, alt: '', draggable: 'false' }), half = (side: 'l' | 'r') => h('div', { class: `pophalf ${side}`, style: `transform:${FLAT}` }, pic('', open));
  return h('div', { class: 'popbook', style: `perspective:${FAR}px;perspective-origin:510px ${FRONT - UP}px` },
    h('div', { class: 'poptable', style: `--lean:${LEAN}deg;top:${FRONT}px` }, half('r'), h('div', { class: 'popflap' }, half('l'), pic('popcover', shut))),
    pic('popbookart', open));
}

const LIES = 420, TURNS = 1120, TOP = 420, FINE = 1.25; // ms the book lies shut, and ms it takes to open; how far above the open book its pages reach, in the stage's pixels; the canvas's pixels for each of those
/** Sean's own animation: the cover goes over, and the pages riffle after it. It runs by the clock. */
function riffle(open: string, sheet: HTMLImageElement): HTMLElement {
  const W = 1060, H = 330 + TOP, canvas = h('canvas', { class: 'popmoves', width: String(W * FINE), height: String(H * FINE), style: `left:-20px;top:-${TOP}px;width:${W}px;height:${H}px`, 'aria-hidden': 'true' }) as unknown as HTMLCanvasElement, g = canvas.getContext('2d');
  const draw = (n: number): void => { if (!g) return; const [sx, sy, sw, sh, x, y, w, t] = MOMENTS[n]; g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(sheet, sx, sy, sw, sh, (20 + x * 1020) * FINE, (TOP + y * 312) * FINE, w * 1020 * FINE, t * 312 * FINE); };
  if (g) g.imageSmoothingQuality = 'high';
  let on = 0, t0 = 0;
  const step = (): void => {
    if (!canvas.isConnected || canvas.closest('.popstage.up')) return;
    t0 ||= performance.now();
    const t = Math.min(1, Math.max(0, (performance.now() - t0 - LIES) / TURNS)), n = Math.round((t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)) * 0.45 * (MOMENTS.length - 1) + t * 0.55 * (MOMENTS.length - 1)); // a gentle start and finish
    if (n !== on) { on = n; draw(n); }
    if (t < 1) requestAnimationFrame(step);
  };
  draw(0); requestAnimationFrame(step);
  return h('div', { class: 'popbook real' }, canvas as unknown as HTMLElement, h('img', { class: 'popbookart', src: open, alt: '', draggable: 'false' }));
}

const EYE = 1300, DEEP = 36; // how far away the eye is, and from one layer to the next, in pixels
/** The book, shut; then it opens, and the scene builds itself. `hurry` stands it all up at once. */
export function popBook(id: SceneId): { el: HTMLElement; hurry: () => void; big: (on: boolean) => void; ms: number } {
  const pics = layersOf(id).map((n) => here.get(n)), own = POPPED.includes(id) && pics.every(Boolean), drawn = own ? [] : DRAWN[id]();
  const still = lessMotion(), S = { ...SCENES[id], ...(own && SCENES[id].painted ? { star: SCENES[id].painted! } : {}) }, order = seq(5).filter((k) => k !== S.star), at = (k: number) => OPENING + (k === order[0] ? 0 : BLOOM) + (k === S.star ? 4 * EACH : order.indexOf(k) * EACH); // the sky first: it spreads across the pages, then stands
  const layer = (k: number) => {
    const z = k * DEEP, art = own ? h('img', { class: 'popcut', src: pics[k]!.src, alt: '', draggable: 'false' }) : paper(drawn[k]);
    return h('div', { class: `poplayer ${k === S.star ? `star ${S.by}` : ''} ${k ? '' : 'back'}`, style: `--z:${z}px;--s:${(EYE - z) / EYE};--at:${at(k)}ms` }, h('div', { class: 'popfold' }, h('div', { class: 'popin' }, art)));
  };
  const open = here.get('open'), shut = here.get('cover'), moves = here.get('opening');
  // what's beside the scene on a wide window: the scene itself, blurred
  const veil = h('div', { class: 'popveil', 'aria-hidden': 'true' }), soft = own ? h('canvas', { width: '48', height: '27' }) as unknown as HTMLCanvasElement : null;
  if (soft) { const c = soft.getContext('2d'); if (c) for (const k of seq(5)) c.drawImage(pics[k]!, 0, 0, 48, 27); veil.append(soft); }
  const el = h('div', { class: `popstage ${still ? 'up' : ''}`, role: 'img', 'aria-label': S.says },
    veil, h('div', { class: 'popcam' },
    h('div', { class: 'popglow' }),
    open && moves && !still ? riffle(open.src, moves) : table(open?.src ?? asPicture(BOOK), shut?.src ?? asPicture(COVER)),
    h('div', { class: 'poplight', 'aria-hidden': 'true' }),
    h('div', { class: 'poprig' }, h('div', { class: 'popturn' }, ...seq(5).map(layer))),
    h('div', { class: 'popsparks', 'aria-hidden': 'true' }, ...seq(18).map((k) => h('i', { style: `left:${10 + ((k * 137) % 81)}%;top:${8 + ((k * 71) % 58)}%;animation-delay:${OPENING + BLOOM + 4 * EACH + 500 + ((k * 173) % 1300)}ms` })))));
  const timers: number[] = [];
  if (!still) {
    timers.push(window.setTimeout(() => { if (el.isConnected) folded('open'); }, LIES + 80));
    order.forEach((k, i) => timers.push(window.setTimeout(() => { if (el.isConnected) folded('up', i); }, at(k) + (i ? 120 : BLOOM))));
    timers.push(window.setTimeout(() => { if (el.isConnected) folded('star'); }, at(S.star) + 250));
  }
  /** Where the camera goes: the scene (768 × 432 at 128, 16) in the middle of the window and as big as it fits, a little over so its paper edge is out of sight. */
  const aim = () => {
    const s = stageScale(), w = window.innerWidth / s, t = window.innerHeight / s, k = Math.min(w / 768, t / 432) * 1.015;
    el.style.setProperty('--cam', `translate(${512 - 512 * k}px, ${288 - 232 * k}px) scale(${k})`);
    veil.style.cssText = `left:${512 - w / 2 - 4}px;top:${288 - t / 2 - 4}px;width:${w + 8}px;height:${t + 8}px`;
  };
  const big = (on: boolean) => {
    if (still || !el.isConnected || el.classList.contains('big') === on) return;
    if (on) { aim(); window.addEventListener('resize', aim); document.body.classList.add('bigscene'); }
    else { window.removeEventListener('resize', aim); setTimeout(() => { if (el.isConnected) document.body.classList.remove('bigscene'); }, 1000); }
    el.classList.toggle('big', on);
  };
  return { el, big, ms: still ? 0 : BUILT, hurry: () => { if (el.classList.contains('up')) return; timers.forEach(clearTimeout); el.classList.add('up'); folded('star'); } };
}
