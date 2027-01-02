/**
 * Verde · sounds, made in the browser with Web Audio (it worked on the student Chromebook, 12/17),
 * so there are no sound files to download. Students can turn sounds off on the title screen's
 * Voices panel; the choice stays on that Chromebook.
 */
import { testHook } from './ui';

const KEY = 'verde-sound';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setSoundOn(on: boolean): void {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage may be blocked */ }
}

/** For the sound preview page's check only (tools/sfx/preview.mjs): play into this context instead. */
export function useAudio(a: AudioContext): void { ctx = a; }

let asleep = false;
/** A pause in the drums (M5j): everything that's sounding or about to sound stops where it is, and goes on from there. Nothing new starts in between. */
export function sleepAudio(on: boolean): void { asleep = on; if (ctx) void (on ? ctx.suspend() : ctx.resume()).catch(() => undefined); }

/** The one AudioContext (sfx.ts plays through it too), woken if the browser paused it. None during a pause. */
export function audio(): AudioContext | null {
  if (asleep) return null;
  if (!ctx) {
    const AC = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

// Browsers only start sound after a tap or key press; wake the sound up on the first one.
if (typeof document !== 'undefined') for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { if (soundOn()) audio(); }, { capture: true });

/** One brassy note: two detuned saws through a soft filter, with a quick swell and a gentle fall. */
function note(a: AudioContext, freq: number, at: number, len: number, peak = 0.16): void {
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, at);
  out.gain.exponentialRampToValueAtTime(peak, at + 0.03);
  out.gain.setValueAtTime(peak, at + len * 0.7);
  out.gain.exponentialRampToValueAtTime(0.0001, at + len);
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(900, at);
  filter.frequency.exponentialRampToValueAtTime(2600, at + 0.06);
  filter.connect(out).connect(a.destination);
  for (const [type, detune] of [['sawtooth', -6], ['square', 5]] as const) {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.detune.setValueAtTime(detune, at);
    o.connect(filter);
    o.start(at);
    o.stop(at + len + 0.02);
  }
}

/** A short victory toot when a building opens: ta-ta-ta-taaa. */
export function hornToot(): void {
  (testHook()?.sounds as string[] | undefined)?.push('horn');
  if (!soundOn()) return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.02;
  const G4 = 392, C5 = 523.25, E5 = 659.25, G5 = 783.99;
  note(a, G4, t, 0.12);
  note(a, C5, t + 0.13, 0.12);
  note(a, E5, t + 0.26, 0.12);
  note(a, G5, t + 0.39, 0.55, 0.18);
}

/** A soft bell, for magic. */
function bell(a: AudioContext, freq: number, at: number, len: number, gain = 0.12): void {
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, at);
  out.gain.exponentialRampToValueAtTime(gain, at + 0.015);
  out.gain.exponentialRampToValueAtTime(0.0001, at + len);
  out.connect(a.destination);
  for (const [mul, g] of [[1, 1], [2.76, 0.35], [5.4, 0.12]] as const) { // a bell's bright overtones
    const o = a.createOscillator(), og = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * mul, at);
    og.gain.setValueAtTime(g, at);
    o.connect(og).connect(out);
    o.start(at);
    o.stop(at + len + 0.05);
  }
}

/** A trophy (M3u): four quick bells, climbing. */
export function trophyBells(): void {
  (testHook()?.sounds as string[] | undefined)?.push('trophy');
  if (!soundOn()) return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.02;
  [783.99, 1046.5, 1318.51, 1567.98].forEach((f, k) => bell(a, f, t + k * 0.11, k === 3 ? 1.5 : 0.6, k === 3 ? 0.12 : 0.08));
}

/** A rising shimmer of bells: a spell blooms out of its runes (M1p). `done`: the last, lower bell. */
export function chime(done = false): void {
  (testHook()?.sounds as string[] | undefined)?.push(done ? 'chime-done' : 'chime');
  if (!soundOn()) return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.02;
  if (done) { bell(a, 523.25, t, 1.6, 0.14); bell(a, 783.99, t + 0.05, 1.4, 0.08); return; }
  [659.25, 783.99, 987.77, 1174.66, 1318.51].forEach((f, k) => bell(a, f, t + k * 0.09, 0.9, 0.07));
}
