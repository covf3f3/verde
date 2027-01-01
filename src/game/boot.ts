/**
 * Verde · the pictures and sounds, before the game starts (M3n) [Sean 12/25: "Are we getting close to the
 * point where jsdelivr is capped out?"].
 *
 * Until M3n every picture was packed into the game file, so each one sat in the repo twice, and a one-word
 * fix made every student download all of them again. Now the build writes only their paths into VERDE_ART,
 * with a short fingerprint of each file (VERDE_FILES). This runs first: it takes what this Chromebook
 * already has (IndexedDB, by fingerprint), downloads the rest from jsDelivr at the commit that holds them,
 * keeps them, swaps each path for something an <img> can show, and starts the game. So the first visit
 * downloads everything, an update downloads only the pictures that changed, and Verde still opens with no
 * connection.
 *
 * It never keeps a student out: a picture that won't come is left out, the game draws its own version (as it
 * did before the paintings), and the next visit tries again.
 */
import { cdnUrl, hosts } from './cdn';

/** What the build lists: the commit that holds the files, and each file's fingerprint. */
export interface FileList { ref: string; files: Record<string, string> }
/** How the pictures got here this time (the end-to-end test reads it). */
export interface BootReport { had: number; got: number; missing: string[]; ms: number; as: 'blob' | 'data' }
declare global { interface Window { VERDE_FILES?: FileList; VERDE_GAME?: () => void; VERDE_BOOTED?: BootReport; VERDE_EMBEDDED?: Record<string, string> } }

const ASSET = /^art\/.+\.(avif|webp|png|ogg)$/;
const MIME: Record<string, string> = { avif: 'image/avif', webp: 'image/webp', png: 'image/png', ogg: 'audio/ogg' };
export const mimeOf = (path: string): string => MIME[path.slice(path.lastIndexOf('.') + 1)] ?? 'application/octet-stream';

/** Put each file in its place in the art: a path becomes its address, and a file that isn't here loses its place, so the game draws its own. */
export function fillArt<T>(node: T, url: (path: string) => string | undefined): T {
  if (Array.isArray(node)) return node.map((x) => fillArt(x, url)) as unknown as T;
  if (!node || typeof node !== 'object') return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node)) {
    if (typeof v !== 'string' || !ASSET.test(v)) { out[k] = fillArt(v, url); continue; }
    const u = url(v);
    if (u) out[k] = u;
  }
  return out as T;
}

/** Sets that only work whole: a frame with a piece missing, a title with no painting, or a portrait with no mouth would look broken, so the game draws its own. */
export function whole<T>(art: T): T {
  const a = art as { title?: { bg?: string; sparkles?: string }; frame?: Record<string, string>; rulers?: Record<string, { portrait?: string; mouth?: { src?: string } }>; rivals?: Record<string, { portrait?: string; mouth?: { src?: string } }>; folk?: { meta: Record<string, unknown>; images: Record<string, string> } };
  if (a.title && !(a.title.bg && a.title.sparkles)) delete a.title;
  if (a.frame && !(a.frame.screen && a.frame.panel && a.frame.ribbon)) delete a.frame;
  for (const set of [a.rulers, a.rivals]) for (const [id, r] of Object.entries(set ?? {})) if (!(r.portrait && r.mouth?.src)) delete set![id];
  for (const who of Object.keys(a.folk?.meta ?? {})) if (!(a.folk!.images[`${who}-1`] && a.folk!.images[`${who}-2`])) delete a.folk!.meta[who];
  return art;
}

/** Run `job` on each item, `n` at a time. */
export async function pool<T>(items: T[], n: number, job: (x: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) await job(items[next++]); }));
}

/* ---------------------------------------------------------------- what this Chromebook keeps */
type Kept = Map<string, ArrayBuffer>;
const done = <T,>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
function openShelf(): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    try {
      const r = indexedDB.open('verde-art', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('files'); };
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
}
async function readShelf(db: IDBDatabase | null): Promise<Kept> {
  if (!db) return new Map();
  try {
    const s = db.transaction('files').objectStore('files'), [keys, all] = await Promise.all([done(s.getAllKeys()), done(s.getAll())]);
    return new Map(keys.map((k, i) => [String(k), all[i] as ArrayBuffer]));
  } catch { return new Map(); }
}
/** Keep files, and let go of the ones no picture uses anymore. A full or locked store only means downloading again next time. */
function toShelf(db: IDBDatabase | null, add: [string, ArrayBuffer][], drop: string[] = []): Promise<void> {
  return new Promise((ok) => {
    if (!db || (!add.length && !drop.length)) { ok(); return; }
    try {
      const t = db.transaction('files', 'readwrite'), s = t.objectStore('files');
      for (const [k, v] of add) s.put(v, k);
      for (const k of drop) s.delete(k);
      t.oncomplete = () => ok();
      t.onerror = t.onabort = () => ok();
    } catch { ok(); }
  });
}

/* ---------------------------------------------------------------- downloading */
const SLOW = 12000; // a file that takes longer than this: try the next host
const QUIET = 20000; // nothing at all has come for this long: play without the rest, and ask again next time
const AT_ONCE = 16;
const inFlight = new Set<AbortController>();
async function fetchFrom(url: string): Promise<ArrayBuffer | null> {
  const c = new AbortController(), late = setTimeout(() => c.abort(), SLOW);
  inFlight.add(c);
  try { const r = await fetch(url, { signal: c.signal }); return r.ok ? await r.arrayBuffer() : null; } catch { return null; } finally { clearTimeout(late); inFlight.delete(c); }
}

/** Whether this page can show a picture kept as a blob. If a page's rules forbid it, the pictures go in as data instead. */
function blobsShow(buf: ArrayBuffer, path: string): Promise<boolean> {
  return new Promise((ok) => {
    const u = URL.createObjectURL(new Blob([buf], { type: mimeOf(path) })), im = new Image(), end = (yes: boolean) => { URL.revokeObjectURL(u); ok(yes); };
    im.onload = () => end(true); im.onerror = () => end(false); im.src = u;
  });
}
function asData(buf: ArrayBuffer, path: string): string {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return `data:${mimeOf(path)};base64,${btoa(s)}`;
}

/* ---------------------------------------------------------------- the wait, the first time */
function waiting(): { show(n: number, of: number): void; end(): void } {
  let el: HTMLElement | null = null, bar: HTMLElement | null = null, words: HTMLElement | null = null;
  return {
    show(n, of) {
      if (!el) {
        el = document.createElement('div'); el.className = 'bootwait'; el.setAttribute('role', 'status');
        el.innerHTML = '<p class="bw1">🌱 Verde is growing…</p><div class="bwbar"><i></i></div><p class="bw2"></p>';
        bar = el.querySelector('i'); words = el.querySelector('.bw2');
        document.body.appendChild(el);
      }
      bar!.style.width = `${(100 * n) / of}%`; // how full the bar is drawn, not a number anyone reads
      words!.textContent = `${n} of ${of} pictures. They stay on this Chromebook, so next time is quick.`;
    },
    end() { el?.remove(); el = null; },
  };
}

export async function boot(): Promise<void> {
  const t0 = performance.now(), list = window.VERDE_FILES, start = () => window.VERDE_GAME?.();
  if (!list || !window.VERDE_ART) { start(); return; }
  if (window.VERDE_EMBEDDED) { const given = window.VERDE_EMBEDDED; window.VERDE_ART = fillArt(window.VERDE_ART, (p) => given[p]); start(); return; } // the picture tools hand the files over (tools/game/game_html.cjs)
  const paths = Object.keys(list.files), db = await openShelf(), kept = await readShelf(db), had = paths.filter((p) => kept.has(list.files[p])).length;
  const need = paths.filter((p) => !kept.has(list.files[p])), missing: string[] = [], wait = waiting();
  if (need.length) {
    const H = hosts(); let host = 0, n = 0, batch: [string, ArrayBuffer][] = [], last = performance.now(), failed = 0, quit = false;
    const stop = () => { quit = true; for (const c of inFlight) c.abort(); };
    const watch = setInterval(() => { if (performance.now() - last > QUIET) stop(); }, 1000);
    const tick = need.length > 8 ? (wait.show(0, need.length), () => wait.show(n, need.length)) : () => undefined;
    await pool(need, AT_ONCE, async (p) => {
      let buf: ArrayBuffer | null = null;
      for (let k = 0; k < H.length && !buf && !quit; k++) {
        const from = (host + k) % H.length;
        buf = await fetchFrom(cdnUrl(H[from], list.ref, p));
        if (buf && k) host = from; // that one answers, so ask it first from now on
      }
      n += 1; tick();
      if (!buf) { missing.push(p); if (++failed >= AT_ONCE && failed === missing.length && n === failed) stop(); return; } // none of the first ones came: jsDelivr can't be reached
      last = performance.now();
      kept.set(list.files[p], buf); batch.push([list.files[p], buf]);
      if (batch.length >= 24) { const b = batch; batch = []; void toShelf(db, b); } // a closed tab keeps what it already had
    });
    clearInterval(watch);
    void toShelf(db, batch);
  }
  const first = paths.find((p) => /\.(avif|webp)$/.test(p) && kept.has(list.files[p])), as = !first || (await blobsShow(kept.get(list.files[first])!, first)) ? 'blob' : 'data';
  const urls = new Map<string, string>();
  for (const p of paths) {
    const buf = kept.get(list.files[p]);
    if (buf) urls.set(p, as === 'blob' && !p.endsWith('.ogg') ? URL.createObjectURL(new Blob([buf], { type: mimeOf(p) })) : asData(buf, p));
  }
  window.VERDE_ART = whole(fillArt(window.VERDE_ART, (p) => urls.get(p)));
  window.VERDE_BOOTED = { had, got: need.length - missing.length, missing, ms: Math.round(performance.now() - t0), as };
  wait.end();
  start();
  if (!missing.length) { const now = new Set(Object.values(list.files)); void toShelf(db, [], [...kept.keys()].filter((k) => !now.has(k))); }
}
