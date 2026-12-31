/**
 * Verde · read-aloud.
 *
 * Three voices: the narrator (every 🔊 button), and a king's and a queen's voice for rulers who
 * speak [Sean 12/18: a ruler's voice matches the King or Queen choice]. Browsers don't say which
 * voices are male or female, so voiceGenders.ts looks it up by name (Readium's curated list).
 * The narrator prefers the voice that tested best on a student Chromebook (12/17: Android Speech
 * Services by Google en-us-x-iol-network). Anyone can change a voice on the title screen; the
 * choice is kept on that device. If a device has no male or female voice, the pitch is shifted.
 *
 * Since M3x the game has voices of its own (voices.ts) [Sean 12/28]: Norman reads, Cori is a Queen and John is a King. The
 * device's voices are for the first few minutes, while those download, and for devices that can't run them.
 *
 * **A Chromebook's own voice never plays a King or a Queen while the game's is on its way (M5a) [Sean 12/31, 10:08 AM: "alas, the queen voice is still
 * terrible on Chromebook… The king and narrator voices sound pretty good, actually, especially the narrator"].** Until then a Queen's voice was only fetched
 * when she first spoke, so her first lines, and every line after a King's, came from the Chromebook. Now it's fetched ahead (`expect`), her line waits a
 * moment for it, and if it still isn't here, Norman reads it.
 *
 * The words light up as they're read, and a click anywhere stops it: readalong.ts.
 */
import { speakable } from '../math/words';
import { VOICE_CODES, VOICE_NAMES, type Gender } from './voiceGenders';
import { duck } from './music';
import { loadReader, makeReady, onItsWay, ownReady, readerSoon, speakReader, stopReader } from './voices';
import { follow, spokenWords } from './readalong';

export type Role = 'narrator' | 'King' | 'Queen';
export interface VoiceLike { name: string; lang: string; localService: boolean }

const synth: SpeechSynthesis | null = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;

export function genderOf(v: VoiceLike): Gender | undefined {
  const code = /\b([a-z]{2}-[a-z]{2}-x-[a-z]{3})-(?:network|local)\b/i.exec(v.name);
  if (code && VOICE_CODES[code[1].toLowerCase()]) return VOICE_CODES[code[1].toLowerCase()];
  if (VOICE_NAMES[v.name]) return VOICE_NAMES[v.name];
  if (/\bfemale\b/i.test(v.name)) return 'female';
  if (/\bmale\b/i.test(v.name)) return 'male';
  return undefined;
}

const english = (all: VoiceLike[]) => all.filter((v) => /^en([-_]|$)/i.test(v.lang));
const us = (v: VoiceLike) => /en[-_]US/i.test(v.lang);

/** Android voice codes in order of preference. The narrator is iol (tested best, 12/17), so kings
 * try the other male voices first and sound like themselves, not like the narrator. */
const PREFER: Record<Gender, string[]> = {
  male: ['en-us-x-iom', 'en-us-x-tpd', 'en-us-x-iol'],
  female: ['en-us-x-tpc', 'en-us-x-iob', 'en-us-x-iog', 'en-us-x-sfg', 'en-us-x-tpf'],
};

export interface VoicePick { voice: VoiceLike | null; pitch: number }

/** The voice for a role, from a list of voices and any saved choice. Pure, so it can be tested. */
export function pickVoice(all: VoiceLike[], role: Role, saved = ''): VoicePick {
  const en = english(all);
  const mine = en.find((v) => v.name === saved);
  if (mine) return { voice: mine, pitch: 1 };
  const byCode = (codes: string[]) => {
    for (const c of codes) {
      const hit = en.find((v) => v.name.includes(c + '-network')) || en.find((v) => v.name.includes(c + '-local'));
      if (hit) return hit;
    }
    return undefined;
  };
  if (role === 'narrator') {
    const v = byCode(['en-us-x-iol']) || en.find((v) => /Android Speech Services by Google/i.test(v.name) && us(v)) ||
      en.find((v) => v.name === 'Google US English') || en.find((v) => us(v) && v.localService) || en.find(us) || en[0] || null;
    return { voice: v, pitch: 1 };
  }
  const want: Gender = role === 'King' ? 'male' : 'female';
  const v = byCode(PREFER[want]) || en.find((v) => us(v) && genderOf(v) === want) || en.find((v) => genderOf(v) === want);
  if (v) return { voice: v, pitch: 1 };
  // No voice of that kind on this device: use the narrator's voice, a little lower or higher.
  return { voice: pickVoice(all, 'narrator').voice, pitch: want === 'male' ? 0.8 : 1.25 };
}

const key = (role: Role) => `verde-voice-${role}`;
export function savedVoice(role: Role): string {
  try { return localStorage.getItem(key(role)) || ''; } catch { return ''; }
}
export function rememberVoice(role: Role, name: string): void {
  try { if (name) localStorage.setItem(key(role), name); else localStorage.removeItem(key(role)); } catch { /* storage may be blocked */ }
}

export function voices(): VoiceLike[] {
  return synth ? synth.getVoices() : [];
}
export function englishVoices(): VoiceLike[] {
  return english(voices());
}
export function onVoicesChanged(fn: () => void): void {
  synth?.addEventListener?.('voiceschanged', fn);
}

const VOICE_VOLUME_KEY = 'verde-voice-volume';
/** The read-aloud voice's volume on this Chromebook, 0 to 1 (full unless a student turns it down) [Sean 12/18]. */
export function voiceVolume(): number {
  try { const raw = localStorage.getItem(VOICE_VOLUME_KEY), v = Number(raw); return raw !== null && v >= 0 && v <= 1 ? v : 1; } catch { return 1; }
}
export function setVoiceVolume(v: number): void {
  try { localStorage.setItem(VOICE_VOLUME_KEY, String(Math.max(0, Math.min(1, v)))); } catch { /* storage may be blocked */ }
}

export interface SpeakHooks { onWord?: (chars: number, k?: number) => void; onStart?: () => void; onEnd?: () => void }

let current: SpeechSynthesisUtterance | null = null, turn = 0, done: (() => void) | null = null;

export function stop(): void {
  turn++;
  const end = done; done = null; end?.(); // the words' light, and the 🔊
  stopReader();
  if (synth) synth.cancel();
  current = null;
  duck(false);
}

/** A line without its little pictures, which some voices read by name ("honeybee 6 times 1.5"). */
export const unpictured = (text: string): string => text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/ {2,}/g, ' ').trim();

/** Make a line ahead of time, so 🔊 can answer at once (voices.ts). Nothing happens while the device's voice is the one reading. */
export const getReady = (text: string, role: Role = 'narrator'): void => makeReady(speakable(unpictured(text)), role);

/** How long a ruler's line waits for the ruler's own voice before Norman reads it, in ms. */
const PATIENCE = 4000;
/** Speak a line in a role's voice. Numbers and symbols are turned into words first (speakable), and the words light up as they're said. */
export function say(text: string, hooks: SpeakHooks = {}, role: Role = 'narrator'): void {
  stop();
  const line = speakable(unpictured(text)), mine = turn, along = follow(text, line, stop);
  done = along.end;
  const h: SpeakHooks = { onStart: hooks.onStart, onWord: (n, k) => { if (k !== undefined) along.word(k); hooks.onWord?.(n, k); }, onEnd: () => { if (mine === turn) { done = null; along.end(); } hooks.onEnd?.(); } };
  const own = (r: Role) => void speakReader(line, r, voiceVolume(), { ...h, onStart: () => { duck(true); h.onStart?.(); }, onEnd: () => { duck(false); h.onEnd?.(); } });
  if (ownReady(role)) { own(role); return; }
  loadReader(role); // it isn't here yet
  if (role === 'narrator' || !onItsWay(role)) { device(line, h, role); return; }
  let waiting = true; const end = done; // stopped while it waits: whoever asked is told
  done = () => { end(); if (waiting) { waiting = false; hooks.onEnd?.(); } };
  void readerSoon(role, PATIENCE).then((here) => { if (!waiting || mine !== turn) return; waiting = false; if (here) own(role); else if (ownReady('narrator')) own('narrator'); else device(line, h, 'narrator'); });
}
/** The device's own voice for a role. */
function device(line: string, hooks: SpeakHooks, role: Role): void {
  if (!synth) { hooks.onEnd?.(); return; }
  const u = new SpeechSynthesisUtterance(line), words = spokenWords(line);
  const { voice, pitch } = pickVoice(voices(), role, savedVoice(role));
  if (voice) { u.voice = voice as SpeechSynthesisVoice; u.lang = voice.lang; }
  u.pitch = pitch;
  u.rate = 0.95;
  u.volume = voiceVolume();
  current = u;
  const finish = () => { if (current === u) { current = null; duck(false); } hooks.onEnd?.(); };
  u.onstart = () => { if (current === u) duck(true); hooks.onStart?.(); }; // the music dips while words are read aloud (only for the line still being read)
  u.onboundary = (e) => { if (e.name === 'word' || e.name === undefined) { const k = words.filter((w) => w.at <= e.charIndex).length - 1; hooks.onWord?.(e.charLength || 4, Math.max(0, k)); } };
  u.onend = finish;
  u.onerror = finish;
  synth.speak(u);
}
