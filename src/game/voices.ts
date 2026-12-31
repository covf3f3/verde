/**
 * Verde · the game's own voices (M3x) [Sean 12/28, 9:37 AM: "Gotta figure out something better for these voices if possible. All of the
 * Chromebook options sound extremely robotic"; 11:42 AM: Norman reads, Cori is a Queen and John is a King]. The Chromebook makes the
 * speech itself, so any number a problem comes up with can be read.
 *
 * - The pieces: an engine (onnxruntime-web, from npm through jsDelivr) and a voice (about 19 MB, on a branch of its own in this repo:
 *   tools/voice/pack.py). They're downloaded once, kept on the device in a database of their own, and never touch a save.
 * - It runs in a worker, so the game keeps moving. Measured on Sean's Chromebook (12/28): 0.9 of a second to make a second of speech, at
 *   60 frames a second. That keeps up, but only just, so lines are made ahead (`makeReady`), the first words of a line come first, and a
 *   line that's been made is kept.
 * - Until a voice is here, or if the device can't keep up, the Chromebook's own voice reads (speech.ts).
 */
import { hosts, cdnUrl } from './cdn';
import { pieces, readWords, soundIds, type Said, type WordList } from './pronounce';
import type { Role, SpeakHooks } from './speech';

export interface Reader { id: string; name: string; ref: string }
/** One reader for each role. `ref`: the commit on the voice's own branch. */
export const READERS: Record<Role, Reader> = {
  narrator: { id: 'norman', name: 'Norman', ref: '0e1b68fe4f4fec5d1e1a3e9cbba2d0c346b0d994' },
  Queen: { id: 'cori', name: 'Cori', ref: 'ca208796e85f0ce18cb29b39dfd038bf72eed5d0' },
  King: { id: 'john', name: 'John', ref: '52ab7d6e080e98ec8311fa74800dfd8c48797fd8' },
};
const ENGINE = 'npm/onnxruntime-web@1.22.0/dist/';
const RATE = 22050, SLOW = 1.06; // a little slower than they read by themselves

/* ------------------------------------------------------------------ the worker */

const WORKER = `
const open = new Map(), table = new Float32Array(65536);
for (let h = 0; h < 65536; h++) { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; table[h] = s * (e === 0 ? f * 2 ** -24 : (1 + f / 1024) * 2 ** (e - 15)); }
// 8-bit numbers with a scale for each row, and 16-bit ones for the parts that need more detail, back into 32-bit ones
function unpack(w8, layout) {
  const R = layout.parts.reduce((n, p) => n + p[0], 0), H = layout.parts.reduce((n, p) => n + (p[0] ? 0 : p[1]), 0);
  const scale = new Float32Array(w8, 0, R), half = new Uint16Array(w8, R * 4, H), q = new Int8Array(w8, R * 4 + H * 2), out = new Float32Array(layout.bytes / 4);
  let o = 0, a = 0, c = 0, d = 0;
  for (const [r, k] of layout.parts) {
    if (!r) { for (let i = 0; i < k; i++) out[o++] = table[half[d++]]; continue; }
    for (let i = 0; i < r; i++) { const s = scale[a++]; for (let j = 0; j < k; j++) out[o++] = q[c++] * s; }
  }
  return new Uint8Array(out.buffer);
}
let ort = null;
const asUrl = (b, type) => URL.createObjectURL(new Blob([b], { type }));
onmessage = async ({ data: m }) => {
  try {
    if (m.engine) { ort = new Function(m.engine.js + ';return ort')(); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { mjs: asUrl(m.engine.mjs, 'text/javascript'), wasm: asUrl(m.engine.wasm, 'application/wasm') }; }
    if (m.do === 'open') {
      const s = await ort.InferenceSession.create(new Uint8Array(m.graph), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', externalData: [{ path: 'w.bin', data: unpack(m.w8, m.layout) }] });
      open.set(m.who, s); postMessage({ id: m.id });
    } else if (m.do === 'close') { const s = open.get(m.who); open.delete(m.who); if (s) await s.release(); postMessage({ id: m.id }); }
    else {
      const t0 = performance.now(), s = open.get(m.who), T = ort.Tensor, ids = BigInt64Array.from(m.ids, BigInt);
      const got = await s.run({ input: new T('int64', ids, [1, ids.length]), input_lengths: new T('int64', BigInt64Array.of(BigInt(ids.length)), [1]), scales: new T('float32', Float32Array.of(0.667, m.slow, 0.8), [3]) });
      const pcm = Float32Array.from(got[s.outputNames[0]].data);
      postMessage({ id: m.id, pcm, ms: performance.now() - t0 }, [pcm.buffer]);
    }
  } catch (e) { postMessage({ id: m.id, error: String((e && e.message) || e) }); }
};`;

let worker: Worker | null = null, asked = 0;
const waits = new Map<number, [(d: Answer) => void, (e: Error) => void]>();
interface Answer { id: number; pcm?: Float32Array; ms?: number; error?: string }
function ask(m: Record<string, unknown>, move: Transferable[] = []): Promise<Answer> {
  worker ??= newWorker();
  return new Promise((yes, no) => { const id = ++asked; waits.set(id, [yes, no]); worker!.postMessage({ ...m, id }, move); });
}
function newWorker(): Worker {
  const w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
  w.onmessage = ({ data: d }: MessageEvent<Answer>) => { const x = waits.get(d.id); waits.delete(d.id); if (d.error) x?.[1](new Error(d.error)); else x?.[0](d); };
  w.onerror = (e) => { for (const x of waits.values()) x[1](new Error(e.message)); waits.clear(); };
  return w;
}

/* ------------------------------------------------------------------ the files: from this device, or downloaded once */

const DB = 'verde-voices';
function db(): Promise<IDBDatabase> {
  return new Promise((yes, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); }; r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
}
async function kept(path: string): Promise<ArrayBuffer | null> {
  try { const d = await db(); return await new Promise((yes) => { const g = d.transaction('files').objectStore('files').get(path); g.onsuccess = () => yes((g.result as ArrayBuffer) ?? null); g.onerror = () => yes(null); }); } catch { return null; }
}
async function isKept(path: string): Promise<boolean> {
  try { const d = await db(); return await new Promise((yes) => { const g = d.transaction('files').objectStore('files').count(path); g.onsuccess = () => yes(g.result > 0); g.onerror = () => yes(false); }); } catch { return false; }
}
async function keep(path: string, b: ArrayBuffer): Promise<void> {
  try { const d = await db(); await new Promise<void>((yes) => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(b, path); t.oncomplete = t.onerror = t.onabort = () => yes(); }); } catch { /* no room, or storage is blocked: it's downloaded again next time */ }
}
/** One file, from the device or through the launcher's hosts. `took`: bytes as they arrive. */
async function file(path: (host: string) => string, took: (n: number) => void): Promise<ArrayBuffer> {
  const key = path(''), have = await kept(key);
  if (have) { took(have.byteLength); return have; }
  let last: unknown = null;
  for (const host of hosts()) {
    let n = 0;
    try {
      const r = await fetch(path(host));
      if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
      const read = r.body.getReader(), parts: BlobPart[] = [];
      for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value as unknown as BlobPart); n += value.length; took(value.length); }
      const b = await new Blob(parts).arrayBuffer();
      await keep(key, b);
      return b;
    } catch (e) { took(-n); last = e; }
  }
  throw last instanceof Error ? last : new Error('unreachable');
}

/* ------------------------------------------------------------------ opening a voice */

export type VoiceState = 'none' | 'loading' | 'opening' | 'ready' | 'failed';
const state: Record<Role, VoiceState> = { narrator: 'none', King: 'none', Queen: 'none' }, got: Record<Role, number> = { narrator: 0, King: 0, Queen: 0 };
const SIZE = 18.8e6, ENGINE_SIZE = 11.3e6;
let engine = false, tooSlow = false;
const watchers = new Set<() => void>();
const changed = () => { for (const f of watchers) f(); };
/** Told whenever a voice gets closer to ready. Gives back a way to stop. */
export function onReaders(fn: () => void): () => void { watchers.add(fn); return () => { watchers.delete(fn); }; }
export const readerState = (role: Role): { state: VoiceState; part: number; slow: boolean } => ({ state: state[role], part: Math.min(1, got[role] / (SIZE + (role === 'narrator' ? ENGINE_SIZE : 0))), slow: tooSlow });

const KEY = 'verde-own-voices';
/** Verde's own voices are on unless somebody picks a voice of the device's for that role (the Voices panel). */
export function ownVoice(role: Role): boolean { try { return (localStorage.getItem(`${KEY}-${role}`) ?? 'on') === 'on'; } catch { return true; } }
export function setOwnVoice(role: Role, on: boolean): void { try { localStorage.setItem(`${KEY}-${role}`, on ? 'on' : 'off'); } catch { /* storage may be blocked */ } changed(); }

/** The device can run them: a worker, WebAssembly, a place to play, and 3 GB or more. */
export const canRun = (): boolean => hook()?.voices !== 'device' && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof AudioContext !== 'undefined' && typeof indexedDB !== 'undefined' && ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4) >= 3;
export const ownReady = (role: Role): boolean => ownVoice(role) && !tooSlow && state[role] === 'ready';

let line: Promise<void> = Promise.resolve(); // one voice opens at a time
/** It isn't ready, but it's coming. */
export const onItsWay = (role: Role): boolean => ownVoice(role) && !tooSlow && (state[role] === 'loading' || state[role] === 'opening');
/** Ready within `ms`? */
export const readerSoon = (role: Role, ms: number): Promise<boolean> => (ownReady(role) || !onItsWay(role) ? Promise.resolve(ownReady(role)) : new Promise((yes) => { const over = (v: boolean) => { stop(); clearTimeout(late); yes(v); }, stop = onReaders(() => { if (ownReady(role)) over(true); else if (!onItsWay(role)) over(false); }), late = window.setTimeout(() => over(ownReady(role)), ms); }));
/**
 * Somebody with this voice will be speaking before long: a ruler's portrait is on the screen, or a neighbor's messenger is due. The files are brought to
 * this device now. On one with room for it (8 GB), every voice stays open; on the others two do, the reader's and the last ruler's to be needed.
 */
export function expectReader(role: Role, soon = true): void {
  if (role === 'narrator' || !ownVoice(role) || !canRun() || state[role] !== 'none') return;
  if (soon) { loadReader(role); return; }
  const v = READERS[role];
  line = line.then(async () => { for (const x of ['json', 'onnx', 'w8']) { const at = (host: string) => cdnUrl(host, v.ref, `${v.id}.${x}`); if (!(await isKept(at('')))) await file(at, () => undefined); } }).catch(() => undefined);
}
/** Get a role's voice ready, if it's wanted and isn't yet. Safe to call again and again. */
export function loadReader(role: Role): void {
  if (!ownVoice(role) || !canRun() || !words() || state[role] !== 'none') return;
  state[role] = 'loading';
  line = line.then(() => bring(role)).catch((e) => { state[role] = 'failed'; const t = hook(); if (t) t.voiceError = String((e as Error).message); }).then(changed);
}
async function bring(role: Role): Promise<void> {
  const v = READERS[role], took = (n: number) => { got[role] += n; changed(); }, at = (name: string) => (host: string) => cdnUrl(host, v.ref, name), eng = (name: string) => (host: string) => `${host}/${ENGINE}${name}`, text = (b: ArrayBuffer) => new TextDecoder().decode(b);
  const e = engine ? null : { js: text(await file(eng('ort.wasm.min.js'), took)), mjs: text(await file(eng('ort-wasm-simd-threaded.mjs'), took)), wasm: await file(eng('ort-wasm-simd-threaded.wasm'), took) };
  const layout = JSON.parse(text(await file(at(`${v.id}.json`), took))) as object, graph = await file(at(`${v.id}.onnx`), took), w8 = await file(at(`${v.id}.w8`), took);
  state[role] = 'opening'; changed();
  // Two voices at most on a small device: the reader, and one ruler.
  if (((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4) < 8) for (const other of ['King', 'Queen'] as Role[]) if (other !== role && role !== 'narrator' && state[other] === 'ready') { state[other] = 'none'; got[other] = 0; await ask({ do: 'close', who: READERS[other].id }); }
  await ask({ do: 'open', who: v.id, graph, w8, layout, ...(e ? { engine: e } : {}) }, [graph, w8]);
  engine = true;
  state[role] = 'ready';
}

/* ------------------------------------------------------------------ making a line */

let list: WordList | null = null;
function words(): WordList | null {
  const raw = (globalThis as unknown as { VERDE_ART?: { words?: string } }).VERDE_ART?.words;
  return (list ??= raw ? readWords(raw) : null);
}
const hook = (): Record<string, unknown> | undefined => (globalThis as unknown as { __VERDE_TEST?: Record<string, unknown> }).__VERDE_TEST;

interface Made { pcm: Float32Array; gain: number }
const made = new Map<string, Made>(), MOST = 90 * RATE; // about a minute and a half of speech is kept
let queue: { key: string; who: string; sounds: string; yes: ((m: Made | null) => void)[]; now: boolean }[] = [], busy: (typeof queue)[number] | null = null, pace = 0, timed = 0;
const keyOf = (who: string, sounds: string) => `${who}|${sounds}`;

/** Every voice as loud as the others, and never past the top. */
function level(pcm: Float32Array): number {
  let sum = 0, top = 0.01, n = 1;
  for (const v of pcm) { const a = Math.abs(v); if (a > top) top = a; if (a > 0.01) { sum += v * v; n++; } }
  return Math.min(0.12 / Math.max(0.01, Math.sqrt(sum / n)), 0.97 / top);
}
function piece(who: string, sounds: string, now: boolean): Promise<Made | null> {
  const key = keyOf(who, sounds), have = made.get(key);
  if (have) { made.delete(key); made.set(key, have); return Promise.resolve(have); }
  return new Promise((yes) => {
    const same = busy?.key === key ? busy : queue.find((q) => q.key === key);
    if (same) { same.yes.push(yes); same.now ||= now; } else queue.push({ key, who, sounds, yes: [yes], now });
    work();
  });
}
function work(): void {
  if (busy || !queue.length) return;
  const i = Math.max(0, queue.findIndex((q) => q.now)); // a line somebody is waiting for goes first
  busy = queue.splice(i, 1)[0];
  const job = busy;
  void ask({ do: 'say', who: job.who, ids: soundIds(job.sounds), slow: SLOW }).then((d) => {
    const pcm = d.pcm!, m = { pcm, gain: level(pcm) }, long = pcm.length / RATE;
    if (long > 0.8) { timed++; pace = pace ? pace * 0.7 + (d.ms! / 1000 / long) * 0.3 : d.ms! / 1000 / long; if (timed > 4 && pace > 1.5) { tooSlow = true; changed(); } } // it can't keep up here: the device's voice reads from now on
    made.set(job.key, m);
    let all = [...made.values()].reduce((n, x) => n + x.pcm.length, 0);
    for (const [k, x] of made) { if (all <= MOST) break; made.delete(k); all -= x.pcm.length; }
    return m;
  }, () => null).then((m) => { busy = null; job.yes.forEach((f) => f(m)); work(); });
}

/** Make a line before anybody asks for it: at most about twenty seconds of it. `text` is already in words. */
export function makeReady(text: string, role: Role = 'narrator'): void {
  if (!ownReady(role) || !words()) return;
  let n = 0;
  for (const p of pieces(text, words()!)) { if ((n += p.sounds.length) > 320) break; void piece(READERS[role].id, p.sounds, false); }
}
/** The screen changed, so what nobody asked for isn't needed. */
export function forget(): void { const gone = queue.filter((q) => !q.now); queue = queue.filter((q) => q.now); gone.forEach((q) => q.yes.forEach((f) => f(null))); }

/* ------------------------------------------------------------------ saying it */

let ctx: AudioContext | null = null, out: GainNode | null = null, talk = 0, close: (() => void) | null = null, playing: AudioBufferSourceNode[] = [], beats: number[] = [];
export function stopReader(): void {
  talk++;
  const shut = close; close = null; shut?.(); // a portrait's mouth closes, and the music comes back up
  for (const s of playing) { s.onended = null; try { s.stop(); } catch { /* it hadn't started */ } }
  playing = [];
  beats.forEach((t) => clearTimeout(t)); beats = [];
  queue = queue.filter((q) => { if (q.now) q.yes.forEach((f) => f(null)); return !q.now; });
}
/** Say a line. The first words play as soon as they're made, and the rest follow. */
export async function speakReader(text: string, role: Role, volume: number, hooks: SpeakHooks): Promise<void> {
  stopReader();
  const mine = talk, who = READERS[role].id, said: Said[] = pieces(text, words()!), t0 = performance.now(), t = hook();
  close = () => hooks.onEnd?.();
  ctx ??= new AudioContext();
  if (!out) { out = ctx.createGain(); out.connect(ctx.destination); }
  out.gain.value = volume;
  void ctx.resume?.();
  const jobs = said.map((p) => piece(who, p.sounds, true));
  let at = 0, nth = 0, started = false, ended: Promise<void> = Promise.resolve();
  for (const [i, p] of said.entries()) {
    const m = await jobs[i];
    if (mine !== talk) return; // somebody asked for something else
    if (!m) { nth += p.words.length; continue; }
    const b = ctx.createBuffer(1, m.pcm.length, RATE), s = ctx.createBufferSource(), g = ctx.createGain();
    b.copyToChannel(m.pcm as Float32Array<ArrayBuffer>, 0); s.buffer = b; g.gain.value = m.gain; s.connect(g); g.connect(out);
    at = Math.max(at, ctx.currentTime + 0.03);
    s.start(at); playing.push(s);
    const wait = (at - ctx.currentTime) * 1000, all = p.words.reduce((x, y) => x + y, 0) || 1;
    if (!started) { started = true; if (t) t.voiceWait = Math.round(performance.now() - t0); beats.push(window.setTimeout(() => hooks.onStart?.(), wait)); }
    let done = 0;
    for (const n of p.words) { const k = nth++; beats.push(window.setTimeout(() => hooks.onWord?.(n, k), wait + (done / all) * b.duration * 1000)); done += n; }
    at += b.duration + (/[.!?]$/.test(p.sounds) ? 0.14 : 0.02);
    ended = new Promise((yes) => { s.onended = () => yes(); });
  }
  if (t) (t.voiced = (t.voiced as object[] | undefined) ?? []) && (t.voiced as object[]).push({ who, text, pieces: said.length });
  await ended;
  if (mine === talk) { playing = []; close = null; hooks.onEnd?.(); }
}
