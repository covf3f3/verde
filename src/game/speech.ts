/**
 * Verde · read-aloud. Prefers the voice that tested best on a student Chromebook (12/17:
 * "Android Speech Services by Google en-us-x-iol-network"), remembers a student's own pick on
 * the device, and reports word boundaries so a portrait's mouth can move with the words.
 */
import { speakable } from '../math/words';

const KEY = 'verde-voice';
const synth: SpeechSynthesis | null = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;

function voices(): SpeechSynthesisVoice[] {
  return synth ? synth.getVoices() : [];
}

export function englishVoices(): SpeechSynthesisVoice[] {
  return voices().filter((v) => /^en([-_]|$)/i.test(v.lang));
}

export function chooseVoice(): SpeechSynthesisVoice | null {
  const all = englishVoices();
  let saved = '';
  try { saved = localStorage.getItem(KEY) || ''; } catch { /* storage may be blocked */ }
  const tests: ((v: SpeechSynthesisVoice) => boolean)[] = [
    (v) => v.name === saved,
    (v) => /en-us-x-iol-network/i.test(v.name),
    (v) => /Android Speech Services by Google/i.test(v.name) && /en[-_]US/i.test(v.lang),
    (v) => v.name === 'Google US English',
    (v) => /en[-_]US/i.test(v.lang) && v.localService,
    (v) => /en[-_]US/i.test(v.lang),
    () => true,
  ];
  for (const t of tests) { const v = all.find(t); if (v) return v; }
  return null;
}

export function rememberVoice(name: string): void {
  try { localStorage.setItem(KEY, name); } catch { /* storage may be blocked */ }
}

export interface SpeakHooks { onWord?: (chars: number) => void; onStart?: () => void; onEnd?: () => void }

let current: SpeechSynthesisUtterance | null = null;

export function stop(): void {
  if (synth) synth.cancel();
  current = null;
}

/** Speak a line. Numbers and symbols are turned into words first (speakable). */
export function say(text: string, hooks: SpeakHooks = {}): void {
  if (!synth) { hooks.onEnd?.(); return; }
  stop();
  const u = new SpeechSynthesisUtterance(speakable(text));
  const v = chooseVoice();
  if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = 0.95;
  current = u;
  const finish = () => { if (current === u) current = null; hooks.onEnd?.(); };
  u.onstart = () => hooks.onStart?.();
  u.onboundary = (e) => { if (e.name === 'word' || e.name === undefined) hooks.onWord?.(e.charLength || 4); };
  u.onend = finish;
  u.onerror = finish;
  synth.speak(u);
}
