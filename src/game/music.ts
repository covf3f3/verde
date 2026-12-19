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
 * Town Theme and a Bramble town The Old Tower Inn; the island plays the forest; a battle picks one
 * of the battle tracks at random. Tracks fade into each other on clock time. The music dips while
 * words are read aloud, so read-aloud is always clear. 🎵 turns it off on this Chromebook.
 */
// The test hook is read directly (not through ui.ts), so speech.ts can import this file without a loop.
const testHook = () => ((window as unknown as { __VERDE_TEST?: Record<string, unknown> }).__VERDE_TEST) || null;

/** The commit that holds play/music/. Files at a commit never change, so jsDelivr keeps them for good. */
export const MUSIC_REF = '0e03c10f1a0c4c36db5f3f016c164f1b3643352c';
const REPO = 'covf3f3/verde';
const KEY = 'verde-music';
const VOLUME = 0.4; // background: well under the read-aloud voice
const DUCKED = 0.12; // while words are read aloud
const FADE_MS = 1400;

export type TrackId = 'title' | 'hive' | 'bramble' | 'map' | 'battle-boss';
export type Mood = 'title' | 'hive' | 'bramble' | 'map' | 'battle';
/** The battle tracks to pick from. Two more wait for Sean to confirm their licenses. */
export const BATTLE_TRACKS: TrackId[] = ['battle-boss'];

/** Every track is CC0, so no credit is required; we give it anyway (play/music/CREDITS.md). */
export const MUSIC_CREDITS = 'Music: Town Theme by cynicmusic, The Old Tower Inn by RandomMind, Forest Ambience by TinyWorlds, Epic Boss Battle by Juhani Junkala, and Fantasy Choir from OpenGameArt. All CC0.';

export function musicOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

interface Playing { id: TrackId; el: HTMLAudioElement; target: number }
let playing: Playing | null = null;
let fading: HTMLAudioElement[] = [];
let wanted: TrackId | null = null;
let ducked = false;
let battleTrack: TrackId | null = null;

function hosts(): string[] {
  try {
    const boot = (parent as unknown as { VERDE_BOOT?: { hosts?: string[] } }).VERDE_BOOT;
    if (boot?.hosts?.length) return boot.hosts;
  } catch { /* a frame from another place */ }
  return ['https://cdn.jsdelivr.net', 'https://fastly.jsdelivr.net', 'https://gcore.jsdelivr.net'];
}

const urlOf = (id: TrackId, host: string) => `${host}/gh/${REPO}@${MUSIC_REF}/play/music/${id}.ogg`;

function report(): void {
  const hook = testHook();
  if (hook) hook.music = { id: playing?.id ?? null, wanted, on: musicOn(), playing: !!playing && !playing.el.paused, volume: playing ? Math.round(playing.el.volume * 100) / 100 : 0 };
}

/** Move an element's volume to a target over a time, on the clock (the Chromebook runs at 30 fps). */
function ramp(el: HTMLAudioElement, to: number, ms: number, done?: () => void): void {
  const from = el.volume, t0 = performance.now();
  const tick = () => {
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
  const target = ducked ? DUCKED : VOLUME;
  playing = { id, el, target };
  el.play().then(() => { ramp(el, target, FADE_MS); }).catch(() => { /* waits for a tap (see below) */ });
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
  playing.target = on ? DUCKED : VOLUME;
  ramp(playing.el, playing.target, on ? 250 : 700);
}

// Browsers start sound only after a tap or a key press: a track that couldn't start, starts on the first one.
for (const ev of typeof document === 'undefined' ? [] : ['pointerdown', 'keydown']) { // no document in the unit tests
  document.addEventListener(ev, () => {
    if (playing && playing.el.paused && musicOn()) void playing.el.play().then(() => ramp(playing!.el, playing!.target, FADE_MS)).catch(() => undefined);
  }, { capture: true });
}
