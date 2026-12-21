/** Verde · a tiny DOM helper and the 1024 × 576 stage, scaled to fit whatever box the game gets. */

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
    else el.append(k instanceof Node ? k : String(k));
  }
}

/** An inline SVG from trusted markup written in this codebase (never from a player). */
export function svg(markup: string): Element {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as Element;
}

export const W = 1024, H = 576;

/** Window pixels to a stage pixel: the stage is drawn at 1024 × 576 and scaled to fit. */
export const stageScale = () => Math.min(window.innerWidth / W, window.innerHeight / H);

export function mountStage(): HTMLElement {
  const stage = document.getElementById('stage') || document.body.appendChild(h('div', { id: 'stage' }));
  const fit = () => {
    const s = stageScale();
    stage.style.transform = `translate(${(window.innerWidth - W * s) / 2}px, ${(window.innerHeight - H * s) / 2}px) scale(${s})`;
  };
  window.addEventListener('resize', fit);
  fit();
  return stage;
}
