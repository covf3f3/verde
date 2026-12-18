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

function audio(): AudioContext | null {
  if (!ctx) {
    const AC = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

// Browsers only start sound after a tap or key press; wake the sound up on the first one.
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { if (soundOn()) audio(); }, { capture: true });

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
