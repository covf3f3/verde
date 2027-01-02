/**
 * Verde · background music [Sean 12/18].
 *
 * The tracks are CC0 recordings Sean chose (play/music/CREDITS.md), made small by
 * tools/music/make_music.py and kept in the repo once, at MUSIC_REF. They load from jsDelivr
 * pinned to that commit (the same hosts the launcher uses), never inside the game file, and they
 * stream: a track starts playing before it has all arrived. With no connection, there is no music,
 * and nothing else changes.
 *
 * What plays [Sean 12/18]: the title screen and ruler creation play the choir; a Hive town plays
 * Town Theme and a Bramble town The Old Tower Inn; the island plays the forest; the Lore Tree and
 * spellbook play Breves dies hominis [Sean 12/19]; a battle picks one of the battle tracks at random. Tracks fade into each other on clock time. The music dips while
 * words are read aloud, so read-aloud is always clear. 🎵 turns it off on this Chromebook.
 *
 * The practice arena's run goes through the battle tracks, one for each challenger (`nextBattle`, M5f) [Sean 1/1, 10:11 AM: "Need to add battle music to the
 * arena. We can just cycle through the combat tracks that we currently have"]. Its drums never stop for long, so there the music only steps back (`BED`).
 */
import { cdnUrl, hosts } from './cdn';

// The test hook is read directly (not through ui.ts), so speech.ts can import this file without a loop.
const testHook = () => ((window as unknown as { __VERDE_TEST?: Record<string, unknown> }).__VERDE_TEST) || null;

/** The commit that holds play/music/. Files at a commit never change, so jsDelivr keeps them for good. */
export const MUSIC_REF = '53a26fc496bd49f0d6f4fda381a8231ede9d8590';
const KEY = 'verde-music';
const VOLUME_KEY = 'verde-music-volume';
export const MUSIC_VOLUME = 0.4; // on by default, quietly, well under the read-aloud voice [Sean 12/18]
const DUCK = 0.3; // while words are read aloud, the music drops to this share of its volume
const FADE_MS = 1400;

export type TrackId = 'title' | 'hive' | 'bramble' | 'map' | 'lore' | 'battle-boss' | 'battle-legend' | 'battle-theme' | 'battle-choir' | 'battle-pursuit';
export type Mood = 'title' | 'hive' | 'bramble' | 'map' | 'lore' | 'battle';
/** A battle picks one of these at random [Sean 12/18; the last two 12/19]. */
export const BATTLE_TRACKS: TrackId[] = ['battle-boss', 'battle-legend', 'battle-theme', 'battle-choir', 'battle-pursuit'];

/** Every track is CC0, so no credit is required; we give it anyway (play/music/CREDITS.md). */
export const MUSIC_CREDITS = 'Music, all CC0 from OpenGameArt: Fantasy Choir 1 and 3 by César da Rocha (cesisco); Town Theme by cynicmusic; The Old Tower Inn by RandomMind; Forest Ambience by TinyWorlds; Breves dies hominis sung by Magdalen Kadel; Epic Boss Battle by Juhani Junkala; A Legend Will Rise by CodeManu; Battle Theme by Wolfgang_; Determined Pursuit by Emma_MA.';

/** The music's volume on this Chromebook, 0 to 1 (students change it with 🎵). */
export function musicVolume(): number {
  try { const v = Number(localStorage.getItem(VOLUME_KEY)); return localStorage.getItem(VOLUME_KEY) !== null && v >= 0 && v <= 1 ? v : MUSIC_VOLUME; } catch { return MUSIC_VOLUME; }
}
export function setMusicVolume(v: number): void {
  const x = Math.max(0, Math.min(1, v));
  try { localStorage.setItem(VOLUME_KEY, String(x)); } catch { /* storage may be blocked */ }
  if (playing) { playing.target = level(); ramp(playing.el, playing.target, 120); }
  report();
}
/** How far the music drops for the drums: nearly all the way in a battle, and under them in the arena, where the loudest it gets is 9 decibels below the quietest drum that matters (measured 1/1). */
const HUSH = 0.1;
export const BED = 0.45;
const level = () => musicVolume() * (ducked ? Math.min(DUCK, hushed) : hushed);

export function musicOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

interface Playing { id: TrackId; el: HTMLAudioElement; target: number }
let playing: Playing | null = null;
let fading: HTMLAudioElement[] = [];
let wanted: TrackId | null = null;
let ducked = false, hushed = 1; // hushed: the share of its volume that's left while the drums play
let battleTrack: TrackId | null = null, deck: TrackId[] = [], lastUp: TrackId | null = null; // deck: the ones the arena hasn't played yet, this time round; lastUp: the one it played last

const urlOf = (id: TrackId, host: string) => cdnUrl(host, MUSIC_REF, `play/music/${id}.ogg`);

function report(): void {
  const hook = testHook();
  if (hook) hook.music = { id: playing?.id ?? null, wanted, on: musicOn(), playing: !!playing && !playing.el.paused, volume: playing ? Math.round(playing.el.volume * 100) / 100 : 0 };
}

/** Each element's latest fade: a newer one (a volume change, a dip for reading) replaces an older one. */
const latest = new WeakMap<HTMLAudioElement, number>();
let fades = 0;

/** Move an element's volume to a target over a time, on the clock (the Chromebook runs at 30 fps). */
function ramp(el: HTMLAudioElement, to: number, ms: number, done?: () => void): void {
  const from = el.volume, t0 = performance.now(), me = ++fades;
  latest.set(el, me);
  const tick = () => {
    if (latest.get(el) !== me) return;
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(tick); else { done?.(); report(); }
  };
  if (ms <= 0) { el.volume = to; done?.(); report(); } else requestAnimationFrame(tick);
}

function start(id: TrackId): void {
  const list = hosts();
  const el = new Audio();
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  let i = 0;
  el.addEventListener('error', () => { if (++i < list.length) { el.src = urlOf(id, list[i]); void el.play().catch(() => undefined); } });
  el.src = urlOf(id, list[0]);
  const target = level();
  playing = { id, el, target };
  el.play().then(() => { if (playing?.el === el) ramp(el, playing.target, FADE_MS); }).catch(() => { /* waits for a tap (see below) */ });
  report();
}

function fadeOut(p: Playing | null): void {
  if (!p) return;
  const el = p.el;
  fading.push(el);
  ramp(el, 0, FADE_MS, () => { el.pause(); el.removeAttribute('src'); el.load(); fading = fading.filter((x) => x !== el); });
}

/** Play the music for a place; the same place keeps the same track going. A battle keeps its pick until it ends. */
export function playMusic(mood: Mood): void {
  let id: TrackId;
  if (mood === 'battle') {
    battleTrack = battleTrack ?? BATTLE_TRACKS[Math.floor(Math.random() * BATTLE_TRACKS.length)];
    id = battleTrack;
  } else { battleTrack = null; id = mood; }
  wanted = id;
  if (!musicOn() || MUSIC_REF.startsWith('MUSIC_REF')) { report(); return; }
  if (playing?.id === id) {
    if (playing.el.paused) void playing.el.play().then(() => ramp(playing!.el, playing!.target, FADE_MS)).catch(() => undefined);
    report();
    return;
  }
  fadeOut(playing);
  start(id);
}

/** Another battle track for the next challenger: all of them in some order before any comes again, and never the same one twice in a row. */
export function nextBattle(pick: () => number = Math.random): TrackId {
  if (!deck.length) { deck = [...BATTLE_TRACKS]; for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(pick() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } if (deck[0] === lastUp) deck.push(deck.shift()!); }
  battleTrack = lastUp = deck.shift()!; playMusic('battle');
  return battleTrack;
}

/** Turn the music on or off on this Chromebook. */
export function setMusicOn(on: boolean): void {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage may be blocked */ }
  if (!on) { fadeOut(playing); playing = null; }
  else if (wanted) { const w = wanted; wanted = null; playMusic(w.startsWith('battle') ? 'battle' : (w as Mood)); }
  report();
}

/** The music dips while words are read aloud (speech.ts), and comes back after. */
export function duck(on: boolean): void {
  ducked = on;
  if (!playing) return;
  playing.target = level();
  ramp(playing.el, playing.target, on ? 250 : 700);
}

/** The music all but stops while a fact is played in battle (beatview.ts), so the drummer is what a student hears. `to`: how much of it is left. */
export function hush(on: boolean, to = HUSH): void {
  const now = on ? to : 1;
  if (hushed === now) return;
  hushed = now;
  if (!playing) return;
  playing.target = level();
  ramp(playing.el, playing.target, on ? 200 : 900);
}

// Browsers start sound only after a tap or a key press: a track that couldn't start, starts on the first one.
for (const ev of typeof document === 'undefined' ? [] : ['pointerdown', 'keydown']) { // no document in the unit tests
  document.addEventListener(ev, () => {
    if (playing && playing.el.paused && musicOn()) void playing.el.play().then(() => ramp(playing!.el, playing!.target, FADE_MS)).catch(() => undefined);
  }, { capture: true });
}
