/**
 * Verde · sound effects for battles and spells [Sean 12/19: "golems clank when they walk, drone
 * soldiers buzz as they fly or attack, wolves/bears having an appropriate attack noise"].
 *
 * Recorded clips come from Kenney's RPG Audio and Impact Sounds (CC0), picked by Sean by ear: the
 * knife slices and the chop for steel weapons, a footstep for each kind of walking unit (army.ts,
 * UNIT_SOUNDS), the metal pots and the plate for armor being hit, the mining clink for stone, the
 * light wooden bonk for clubs and acorns, and the heavy bell for a curse or a blast. Creature voices,
 * whooshes, thumps and rustles come from artisticdude's RPG Sound Pack, rubberduck's creature SFX and
 * Kenney's Impact Sounds (all CC0) [Sean 12/21], one TAKE for each moment; tools/sfx/choices.json
 * keeps the runners-up for Sean's sound board. The build embeds them (art/sfx) as data, so they
 * play at once and offline. The rest (wings, the slingshot, sparkles, the slide whistle) are made
 * here with Web Audio, like sound.ts. Sounds follow the same on/off as every other sound.
 * The game test reads the names of the sounds played from __VERDE_TEST.sounds.
 */
import { audio, hornToot, soundOn } from './sound';
import { CUES, type Cue, type CueId, type Voice } from './cues';
import { testHook } from './ui';
import { UNIT_SOUNDS, type Swing, type UnitId } from './army';
import type { SpellId } from './spells';

const LEVEL = 0.55; // sound effects sit under the music and the reading voice

/* ---------------------------------------------------------------- one take for each moment [Sean 12/21] */

/** A recorded clip and how it's played: slower is lower and heavier; the gain evens out how loud each is on a Chromebook's small speaker. */
export interface Take { clip: string; rate?: number; gain?: number }
export type Moment = 'bite' | 'paw' | 'dragon' | 'tongue' | 'grump' | 'goblin' | 'fairy' | 'pixie' | 'slam' | 'creak' | 'thump' | 'timber' | 'leaves' | 'cast'
  | 'spark' | 'whirl' | 'sting' | 'lance' | 'clang' | 'heads' | 'fire' | 'bow';
/** Sean's picks by ear, 12/22: the first take of each in tools/sfx/choices.json (a test keeps them the same). Swapping one means changing both, and making the clip. */
export const TAKES: Record<Moment, Take> = {
  bite: { clip: 'mnstr12', gain: 0.77 },
  paw: { clip: 'ogre4', rate: 0.85, gain: 0.63 },
  dragon: { clip: 'giant3', rate: 1.35, gain: 0.78 },
  tongue: { clip: 'slime7', gain: 1.09 },
  grump: { clip: 'troll_03', rate: 1.3, gain: 0.42 },
  goblin: { clip: 'misc_08', rate: 1.1, gain: 0.62 },
  fairy: { clip: 'cute_05', rate: 1.2, gain: 0.5 },
  pixie: { clip: 'cute_08', rate: 1.5, gain: 0.43 },
  slam: { clip: 'impactMining_001', rate: 0.6, gain: 1.3 },
  creak: { clip: 'door', rate: 0.9, gain: 0.88 },
  thump: { clip: 'impactPunch_medium_002', gain: 1.3 },
  timber: { clip: 'impactPlank_medium_004', rate: 0.85, gain: 1.3 },
  leaves: { clip: 'footstep_snow_000', rate: 1.3, gain: 0.89 },
  cast: { clip: 'magic1', rate: 1.1, gain: 0.65 },
  // The third and fourth units and the monsters from farther out (M3r): Sean's picks by ear, 12/27.
  spark: { clip: 'cute_06', rate: 1.5, gain: 0.45 },
  whirl: { clip: 'breath', rate: 0.8, gain: 0.69 },
  sting: { clip: 'sword-unsheathe4', gain: 0.77 },
  lance: { clip: 'barking_01', rate: 0.85, gain: 0.56 },
  clang: { clip: 'impactMetal_heavy_001', rate: 0.5, gain: 1.3 },
  heads: { clip: 'mnstr7', rate: 0.85, gain: 0.59 },
  fire: { clip: 'mnstr5', rate: 0.8, gain: 0.69 },
  bow: { clip: 'swing', rate: 1.5, gain: 1.14 },
};

/* ---------------------------------------------------------------- recorded clips (art/sfx) */
const clips = new Map<string, Promise<AudioBuffer | null>>();
const sources = (): Record<string, string> => ((window as unknown as { VERDE_ART?: { sfx?: Record<string, string> } }).VERDE_ART?.sfx) ?? {};

export const haveClip = (name: string): boolean => !!sources()[name];
export function clip(a: AudioContext, name: string): Promise<AudioBuffer | null> {
  let p = clips.get(name);
  if (!p) {
    const src = sources()[name];
    p = !src ? Promise.resolve(null) : (async () => {
      try {
        // Decoded right here, never fetched: a page's rules can refuse even a fetch of its own data, and then every clip is silent (the sound board, 12/27).
        const bin = atob(src.slice(src.indexOf(',') + 1)), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return await a.decodeAudioData(bytes.buffer);
      } catch { return null; }
    })();
    clips.set(name, p);
  }
  return p;
}

/** Decode a battle's clips before the first step, so nothing plays late. */
export function warmSounds(units: UnitId[]): void {
  const a = soundOn() ? audio() : null;
  if (!a) return;
  const names = new Set(['knifeSlice', 'knifeSlice2', 'chop', 'metalPot1', 'metalPot3', 'impactPlate_heavy_001', 'impactMining_002', 'impactGeneric_light_000', 'footstep01', 'bite-small2', 'swing3', 'random4', 'footstep_grass_002', ...Object.values(TAKES).map((t) => t.clip)]);
  for (const u of units) { const s = UNIT_SOUNDS[u]?.step; if (s) names.add(s.file); }
  for (const n of names) void clip(a, n);
}

/** Play a clip `delay` seconds from now, a touch higher or lower each time so repeats don't drone. */
function play(a: AudioContext, name: string, o: { rate?: number; gain?: number; delay?: number; steady?: boolean } = {}): void {
  const asked = a.currentTime;
  void clip(a, name).then((buf) => {
    if (!buf) return;
    const s = a.createBufferSource(), g = a.createGain();
    s.buffer = buf;
    s.playbackRate.value = (o.rate ?? 1) * (o.steady ? 1 : 0.96 + Math.random() * 0.08); // steady: it's in tune with notes
    g.gain.value = (o.gain ?? 1) * LEVEL;
    s.connect(g).connect(a.destination);
    s.start(Math.max(a.currentTime, asked + (o.delay ?? 0)));
  });
}

/** Play a moment's take, `delay` seconds from now. */
const take = (a: AudioContext, m: Moment, delay = 0, louder = 1): void => { const t = TAKES[m]; play(a, t.clip, { rate: t.rate, gain: (t.gain ?? 1) * louder, delay }); };
/** The air a big swing moves. */
const whoosh = (a: AudioContext, delay = 0, rate = 1): void => play(a, 'swing3', { rate, gain: 0.7, delay });

/* ---------------------------------------------------------------- made in code */
let noiseBuf: AudioBuffer | null = null;
function noise(a: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** A gain that swells in and falls away: the shape of every made sound. */
function env(a: AudioContext, at: number, len: number, peak: number, attack = 0.01): GainNode {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak * LEVEL, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  g.connect(a.destination);
  return g;
}

/** Filtered noise: whooshes, rustles, crackles and the crack of lightning. */
function hiss(a: AudioContext, at: number, len: number, peak: number, type: BiquadFilterType, from: number, to = from, q = 1, attack = 0.01): void {
  const s = a.createBufferSource(), f = a.createBiquadFilter();
  s.buffer = noise(a);
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + len);
  s.connect(f).connect(env(a, at, len, peak, attack));
  s.start(at, Math.random() * 0.5);
  s.stop(at + len + 0.02);
}

/** A tone that slides from one pitch to another: boings, zips, booms and whistles. */
function tone(a: AudioContext, at: number, len: number, peak: number, type: OscillatorType, from: number, to = from, wobble = 0): void {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + len);
  if (wobble) {
    const lfo = a.createOscillator(), depth = a.createGain();
    lfo.frequency.value = wobble; depth.gain.value = from * 0.06;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(at); lfo.stop(at + len + 0.02);
  }
  o.connect(env(a, at, len, peak));
  o.start(at);
  o.stop(at + len + 0.02);
}

const ping = (a: AudioContext, at: number, freq: number, peak = 0.16) => { tone(a, at, 0.35, peak, 'sine', freq); tone(a, at, 0.2, peak * 0.3, 'sine', freq * 2.76); };

/** Wings in flight, for `secs`: the drone's buzz, a fairy's flutter, the dragonling's flaps. */
function wingsAt(a: AudioContext, kind: 'buzz' | 'flutter' | 'flap', at: number, secs: number, pitch = 1): void {
  if (kind === 'buzz') {
    const o = a.createOscillator(), f = a.createBiquadFilter(), am = a.createOscillator(), amDepth = a.createGain(), g = env(a, at, secs, 0.6, 0.06);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(190 * pitch, at); o.frequency.linearRampToValueAtTime(220 * pitch, at + secs / 2); o.frequency.linearRampToValueAtTime(180 * pitch, at + secs);
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.9;
    am.frequency.value = 34 * pitch; amDepth.gain.value = 0.5; // the wingbeat
    const mix = a.createGain(); mix.gain.value = 0.6;
    am.connect(amDepth).connect(mix.gain);
    o.connect(f).connect(mix).connect(g);
    o.start(at); am.start(at); o.stop(at + secs + 0.05); am.stop(at + secs + 0.05);
  } else if (kind === 'flutter') {
    for (let k = 0; k * 0.07 < secs; k++) hiss(a, at + k * 0.07, 0.06, 1.2, 'bandpass', 2600, 1800, 1.2);
    ping(a, at + secs * 0.5, 2093, 0.12);
  } else {
    for (let k = 0; k * 0.18 < secs; k++) hiss(a, at + k * 0.18, 0.16, 2.2, 'lowpass', 900, 300, 0.7, 0.04);
  }
}

/** An attack, as it starts: each unit's own swing. */
function swingAt(a: AudioContext, swing: Swing, at: number, delay: number): void {
  switch (swing) {
    case 'spear': wingsAt(a, 'buzz', at, 0.3); play(a, Math.random() < 0.5 ? 'knifeSlice' : 'knifeSlice2', { gain: 0.9, delay: delay + 0.08 }); break; // drones buzz as they attack, too [Sean]
    case 'blade': play(a, 'chop', { gain: 1, delay }); ping(a, at + 0.05, 1568, 0.05); break;
    case 'branch': take(a, 'creak', delay); whoosh(a, delay + 0.22, 0.6); play(a, 'chop', { rate: 0.6, gain: 0.9, delay: delay + 0.3 }); break; // the creak of the branch, then down it comes
    case 'slam': play(a, 'footstep01', { rate: 0.4, gain: 1, delay: delay + 0.1 }); take(a, 'slam', delay + 0.12); tone(a, at + 0.1, 0.4, 0.5, 'sine', 90, 38); break;
    case 'club': take(a, 'goblin', delay); whoosh(a, delay + 0.05); play(a, 'impactGeneric_light_000', { rate: 0.85, gain: 0.9, delay: delay + 0.16 }); break; // "a small bonk with a wooden implement" [Sean]
    case 'bow': tone(a, at, 0.12, 0.35, 'triangle', 190, 95); take(a, 'bow', delay + 0.03); break; // the string, and the arrow going by (M3r)
    case 'spark': take(a, 'spark', delay); [1568, 2093, 2637].forEach((fq, k) => ping(a, at + 0.12 + k * 0.05, fq, 0.08)); break;
    case 'whirl': whoosh(a, delay, 0.8); take(a, 'whirl', delay + 0.04); play(a, 'footstep_grass_002', { rate: 1.3, gain: 0.8, delay: delay + 0.2 }); break; // the staff, and the leaves
    case 'sting': wingsAt(a, 'buzz', at, 0.3, UNIT_SOUNDS.hornet.pitch); take(a, 'sting', delay + 0.1); break;
    case 'lance': take(a, 'lance', delay); play(a, 'impactPlate_heavy_001', { gain: 0.6, delay: delay + 0.2 }); break; // the dog, then the lance landing
    case 'clang': take(a, 'clang', delay + 0.12); tone(a, at + 0.1, 0.4, 0.45, 'sine', 80, 36); break;
    case 'heads': [1, 1.2, 0.86].forEach((r, k) => play(a, TAKES.heads.clip, { rate: (TAKES.heads.rate ?? 1) * r, gain: (TAKES.heads.gain ?? 1) * [1, 0.7, 0.8][k], delay: delay + k * 0.1 })); play(a, 'bite-small2', { gain: 1.1, delay: delay + 0.32 }); break; // three heads, then the snap
    case 'fire': take(a, 'fire', delay); play(a, 'random4', { rate: 0.6, gain: 1, delay: delay + 0.2 }); break; // the breath, then the fire: bigger than the Dragonling's
    case 'sling': tone(a, at, 0.16, 0.4, 'triangle', 260, 120); hiss(a, at, 0.03, 0.4, 'highpass', 3000); break;
    case 'bite': take(a, 'bite', delay); play(a, 'bite-small2', { gain: 1.3, delay: delay + 0.2 }); break; // a snarl, then the snap
    case 'paw': take(a, 'paw', delay); whoosh(a, delay + 0.12, 0.8); break;
    case 'tongue': tone(a, at, 0.1, 0.3, 'sine', 300, 1300); take(a, 'tongue', delay + 0.1); break; // out it zips, and slap
    case 'bonk': take(a, 'grump', delay); tone(a, at + 0.12, 0.3, 0.3, 'sine', 520, 260, 14); break; // a grumble and a boing
    case 'pollen': case 'zap': take(a, swing === 'zap' ? 'pixie' : 'fairy', delay); [1319, 1568, 1976, 2349].forEach((fq, k) => ping(a, at + 0.06 + k * 0.05, swing === 'zap' ? fq * 1.25 : fq, 0.14)); break;
    case 'flame': take(a, 'dragon', delay); play(a, 'random4', { rate: 0.8, gain: 0.9, delay: delay + 0.12 }); break; // a small roar, then the fire
  }
}

/** Leaves and thorns: a few quick rustles. */
function rustle(a: AudioContext, n: number): void {
  for (let k = 0; k < n; k++) { if (k % 2) play(a, 'footstep_grass_002', { rate: 1.3, gain: 1.2, delay: k * 0.1 }); else take(a, 'leaves', k * 0.1); }
}

export const hook = (name: string) => (testHook()?.sounds as string[] | undefined)?.push(name);
export const ready = (): AudioContext | null => (soundOn() ? audio() : null);

/* ---------------------------------------------------------------- what the battle screen calls */

/** A stack moves: its footsteps, one a hex (`hexes`) over `secs`, or its wings for the flight. */
export function moveSound(unit: UnitId, hexes: number, secs: number): void {
  const s = UNIT_SOUNDS[unit];
  hook(s.wings ? `wings:${s.wings}` : `step:${s.step?.file}`);
  const a = ready();
  if (!a) return;
  if (s.wings) return wingsAt(a, s.wings, a.currentTime + 0.01, Math.max(0.25, secs), s.pitch);
  if (!s.step) return;
  const n = Math.max(1, hexes), gap = n > 1 ? secs / n : 0;
  for (let k = 0; k < n; k++) play(a, s.step.file, { rate: s.step.rate, gain: s.step.gain ?? 0.9, delay: k * gap });
}

/** An attack begins: `kind` is the hit's kind from fight.ts (a shot, a melee strike, a strike back, thorns, the ruler's blade). */
export function swingSound(unit: UnitId | null, kind: string): void {
  const swing: Swing | 'thorns' = kind === 'ruler' ? 'blade' : kind === 'tower' ? 'sling' : kind === 'thorns' || !unit ? 'thorns' : kind === 'shot' && !['zap', 'pollen', 'bow', 'spark', 'whirl'].includes(UNIT_SOUNDS[unit].swing) ? 'sling' : UNIT_SOUNDS[unit].swing;
  hook(`swing:${swing}`);
  const a = ready();
  if (!a) return;
  const at = a.currentTime + 0.01;
  if (swing === 'thorns') { rustle(a, 2); return; }
  swingAt(a, swing, at, 0.01);
}

/** An acorn lands (the shot's second half). */
export function acornLands(): void {
  hook('acorn');
  const a = ready();
  if (!a) return;
  play(a, 'impactGeneric_light_000', { rate: 1.6, gain: 0.7 }); // a little wooden knock
}

/** A stack is hit: what its body is made of (stone, wood, armor) or a soft thump; a lucky hit sparkles and an unlucky one fizzles; a stack knocked out whistles away. */
export function hitSound(unit: UnitId, luck: 'good' | 'bad' | null, gone: boolean): void {
  const body = UNIT_SOUNDS[unit].body;
  hook(`hit:${body ?? 'thump'}`);
  if (luck) hook(`luck:${luck}`);
  if (gone) hook('gone');
  const a = ready();
  if (!a) return;
  const at = a.currentTime + 0.01;
  if (body === 'armor') play(a, ['metalPot1', 'metalPot3', 'impactPlate_heavy_001'][Math.floor(Math.random() * 3)], { gain: 0.45 });
  else if (body === 'stone') play(a, 'impactMining_002', { gain: 1.3 }); // a low clink: louder, so a Chromebook's speaker carries it
  else if (body === 'wood') { take(a, 'timber'); tone(a, at, 0.16, 0.3, 'sine', 120, 50); }
  else { take(a, 'thump'); tone(a, at, 0.16, 0.25, 'sine', 150, 55); }
  if (luck === 'good') [1568, 2093, 2637].forEach((fq, k) => ping(a, at + 0.05 + k * 0.06, fq, 0.16));
  if (luck === 'bad') hiss(a, at + 0.05, 0.35, 0.9, 'lowpass', 1800, 200, 0.7);
  if (gone) tone(a, at + 0.25, 0.5, 0.3, 'sine', 900, 240, 9); // a slide whistle, cartoon-style: off they go
}

/** A wooden puzzle piece lifted (M4d): a light tick. */
export function woodPick(): void {
  hook('wood:pick');
  const a = ready();
  if (a) play(a, 'impactGeneric_light_000', { rate: 1.9, gain: 0.35 });
}
/** It fits: a chunky clack as it drops in, and two soft notes going up. */
export function woodSnap(): void {
  hook('wood:snap');
  const a = ready();
  if (!a) return;
  const at = a.currentTime + 0.01;
  play(a, 'impactPlank_medium_004', { rate: 1.35, gain: 1.1 });
  play(a, 'impactGeneric_light_000', { rate: 1.15, gain: 0.7, delay: 0.035 });
  ping(a, at + 0.07, 784, 0.1);
  ping(a, at + 0.16, 1175, 0.09);
}
/** It doesn't: one low knock, never a buzzer. */
export function woodKnock(): void {
  hook('wood:knock');
  const a = ready();
  if (!a) return;
  play(a, 'impactGeneric_light_000', { rate: 0.6, gain: 0.8 });
  tone(a, a.currentTime + 0.01, 0.14, 0.18, 'sine', 170, 90);
}

/* ---------------------------------------------------------------- the minigames' cues (cues.ts) */
/** One note on one of the made-in-code instruments. */
function note(a: AudioContext, v: Voice, at: number, f: number, g: number): void {
  if (v === 'marimba') { tone(a, at, 0.42, g, 'sine', f); tone(a, at, 0.13, g * 0.35, 'sine', f * 4); tone(a, at, 0.04, g * 0.3, 'triangle', f * 9); }
  else if (v === 'bell') { tone(a, at, 0.85, g, 'sine', f); tone(a, at, 0.45, g * 0.3, 'sine', f * 2.76); tone(a, at, 0.2, g * 0.12, 'sine', f * 5.4); }
  else if (v === 'harp') { tone(a, at, 0.8, g, 'triangle', f); tone(a, at, 0.35, g * 0.3, 'sine', f * 2); }
  else if (v === 'kalimba') { tone(a, at, 0.6, g, 'sine', f); tone(a, at, 0.16, g * 0.3, 'sine', f * 3); hiss(a, at, 0.025, g * 0.8, 'bandpass', 2400, 1800, 2, 0.004); }
  else { for (const [m, k] of [[1, 1], [2, 0.5], [3, 0.3], [4, 0.14]]) tone(a, at, 0.42, g * k * 0.7, 'sine', f * m); }
}
const LOUD: Record<Voice, number> = { marimba: 0.34, bell: 0.2, harp: 0.24, kalimba: 0.3, horn: 0.26 };
/** Play a recipe. `n` is which one in a row it is (the second flag, the second amount): a little higher each time. */
export function playCue(c: Cue, n = 1, pitch = 1, gain = 1, delay = 0): void {
  const a = ready();
  if (!a) return;
  const t0 = a.currentTime + delay, [higher, louder] = c.tune ?? [0, 0], up = (c.up ?? 1) ** (n - 1) * pitch * 2 ** (higher / 12);
  gain *= 1.25 ** louder;
  for (const [v, at, f, g] of c.notes ?? []) note(a, v, t0 + at, f * up, (g ?? LOUD[v]) * gain);
  for (const s of c.slides ?? []) tone(a, t0 + s.at, s.len, s.gain * gain, 'sine', s.from * up, s.to * up, s.wobble);
  for (const x of c.air ?? []) hiss(a, t0 + x.at, x.len, x.gain * gain, x.type, x.from, x.to, x.q ?? 1, x.attack ?? 0.01);
  for (const k of c.clips ?? []) play(a, k.clip, { rate: (k.rate ?? 1) * up, gain: (k.gain ?? 1) * gain, delay: (k.at ?? 0) + delay, steady: !!c.notes });
}
export function cue(id: CueId, n = 1): void {
  hook(`cue:${id}`);
  playCue(CUES[id], n);
}
/** The rhythm in battle (M5, beatview.ts): one of the three drums, or the drummer's count, `delay` seconds from now. Low, middle and high make a chord. */
export function drumCue(drum: number): void { hook(`cue:drum${drum}`); playCue(CUES.drum, 1, [1, 1.26, 1.498][drum]); }
/** An old arcade button (M5b): the thunk as it bottoms out, and the switch's little clack as it comes back up. Made in code, and quiet, under the drum's own note. */
export function thunkCue(): void { hook('cue:thunk'); const a = ready(); if (!a) return; const at = a.currentTime + 0.002; tone(a, at, 0.07, 0.3, 'triangle', 210, 96); hiss(a, at, 0.022, 0.22, 'bandpass', 1900, 900, 1.1, 0.001); }
/** A number lands in a rhythm game outside of battle (M5c, songview.ts): a mallet on wood, a wand through the air, a crop in a basket, or a plucked string. `big`: the answer. */
export function songCue(id: 'build' | 'wand' | 'dance' | 'harvest', drum: number, big: boolean): void {
  hook(`cue:song-${id}`); const a = ready(); if (!a) return;
  const at = a.currentTime + 0.004, up = [1, 1.335, 1.189][drum], g = big ? 1.35 : 1;
  if (id === 'build') { play(a, 'impactPlank_medium_004', { rate: (big ? 0.8 : 1.05) * up, gain: 1.15 * g }); tone(a, at, 0.14, 0.24 * g, 'sine', 170 * up, 70); }
  else if (id === 'wand') { hiss(a, at, big ? 0.42 : 0.24, 0.24 * g, 'bandpass', 900 * up, 4200 * up, 1.4, 0.05); for (const [k, f] of (big ? [1319, 1760, 2217, 2637] : [1760, 2217]).entries()) ping(a, at + 0.07 + k * 0.05, f * up, 0.075 * g); }
  else if (id === 'harvest') { play(a, 'impactGeneric_light_000', { rate: 0.75 * up, gain: 0.6 * g }); hiss(a, at, 0.12, 0.2 * g, 'bandpass', 2600, 1500, 1.1, 0.005); tone(a, at, 0.12, 0.26 * g, 'sine', 210 * up, 110); }
  else { note(a, 'harp', at, 392 * up, 0.2 * g); note(a, 'harp', at + 0.02, 587 * up, 0.13 * g); if (big) note(a, 'harp', at + 0.09, 784 * up, 0.16); }
}
export function clackCue(): void { hook('cue:clack'); const a = ready(); if (!a) return; const at = a.currentTime + 0.002; hiss(a, at, 0.014, 0.1, 'bandpass', 3400, 2600, 1.6, 0.001); tone(a, at, 0.02, 0.05, 'triangle', 460, 380); }
/** The other side's own numbers, in a block: the same drum, a good deal lower. */
export function foeCue(k: number): void { hook('cue:foe'); playCue(CUES.drum, 0.78, [0.62, 0.7, 0.66, 0.74, 0.62][k % 5]); }
/** The cricket's own example (M5d) [Sean 12/31, 6:32 PM: "needs to be louder"]: a chirp and a wooden block together, the one the student's drum will make. No drum: the answer's still a question, so it says nothing about where it is. */
export function callCue(delay: number, drum: number | null): void { hook('cue:call'); const at = Math.max(0, delay); playCue(CUES.count, 1, 1, 1.7, at); playCue(CUES.drum, 1, drum === null ? 0.75 : [1, 1.26, 1.498][drum], 1.15, at); }
export function countCue(delay: number, soft = false): void { hook('cue:count'); playCue(CUES.count, 1, 1, soft ? 0.4 : 1, Math.max(0, delay)); }
/** Power gathering for as long as the pause lasts, and letting go of it on the answer (M5a). Made in code. */
export function chargeCue(sec: number): void { hook('cue:charge'); const a = ready(); if (!a) return; const at = a.currentTime + 0.12, len = Math.max(0.3, sec - 0.16); hiss(a, at, len, 0.1, 'bandpass', 300, 2400, 2.2, len * 0.85); tone(a, at, len, 0.035, 'triangle', 110, 330, 9); }
export function letGoCue(): void { hook('cue:letgo'); const a = ready(); if (!a) return; const at = a.currentTime + 0.01; tone(a, at, 0.42, 0.34, 'sine', 128, 42); hiss(a, at, 0.2, 0.2, 'lowpass', 2600, 300, 0.8, 0.004); }
/** A finishing move, a piece at a time (M5a, ultimate.ts). The big bell and the slam are clips the game already has; the rest is made in code. */
export function ultCue(what: 'cut' | 'beam' | 'fall' | 'blast' | 'ting' | 'fizzle'): void {
  hook(`cue:ult-${what}`);
  const a = ready();
  if (!a) return;
  const at = a.currentTime + 0.01;
  if (what === 'cut') { hiss(a, at, 0.32, 0.4, 'bandpass', 500, 5200, 0.9, 0.1); play(a, 'impactBell_heavy_000', { rate: 1.12, gain: 0.8, delay: 0.16 }); [392, 494, 587, 784].forEach((f, k) => tone(a, at + 0.2 + k * 0.07, 0.5, 0.07, 'sawtooth', f, f)); }
  else if (what === 'beam') { tone(a, at, 1.05, 0.3, 'sawtooth', 62, 118, 11); hiss(a, at, 1.05, 0.34, 'bandpass', 700, 2600, 0.7, 0.12); tone(a, at, 1, 0.09, 'triangle', 420, 1260, 14); }
  else if (what === 'fall') { tone(a, at, 0.26, 0.16, 'triangle', 1500, 300); hiss(a, at, 0.26, 0.3, 'bandpass', 3200, 700, 1, 0.05); }
  else if (what === 'blast') { play(a, 'impactBell_heavy_000', { rate: 0.5, gain: 0.8 }); play(a, 'footstep01', { rate: 0.32, gain: 1 }); tone(a, at, 1.3, 0.62, 'sine', 96, 24); hiss(a, at, 1.4, 0.5, 'lowpass', 3400, 120, 0.6, 0.012); hiss(a, at + 0.12, 0.9, 0.16, 'highpass', 2200, 900, 0.7, 0.02); }
  else if (what === 'ting') { ping(a, at, 2093, 0.2); ping(a, at + 0.07, 3136, 0.16); }
  else { tone(a, at, 0.75, 0.16, 'sawtooth', 330, 82, 21); hiss(a, at, 0.7, 0.14, 'bandpass', 1400, 380, 1.2, 0.02); } // a balloon let go
}
/** The pop-up book (M5): it opens, a layer stands up (each a little higher), and the scene's star comes in. */
export function folded(what: 'open' | 'up' | 'star', k = 0): void {
  hook(`cue:${what === 'star' ? 'grand' : 'fold'}`);
  if (what === 'open') pageTurn(); else playCue(what === 'star' ? CUES.grand : CUES.fold, k + 1);
}
/** A page of the spellbook turns: paper lifting, then settling (M4e). */
export function pageTurn(): void {
  hook('page');
  const a = ready();
  if (!a) return;
  const at = a.currentTime + 0.01;
  hiss(a, at, 0.34, 0.34, 'bandpass', 1500, 3600, 0.8, 0.14);
  hiss(a, at + 0.36, 0.26, 0.42, 'bandpass', 3000, 900, 0.7, 0.05);
}
/** A combat spell cast just before a fight (M1p). */
export function spellSound(id: SpellId): void {
  hook(`spell:${id}`);
  if (id === 'rally') { hornToot(); return; }
  const a = ready();
  if (!a) return;
  const at = a.currentTime + 0.01;
  // the heavy bell: "a great spell sound for a curse or blast" [Sean]
  // the elite one: the same bell, lower and twice, over a long roll of thunder. Claude's: not picked by ear yet
  if (id === 'doom-bolt') { hiss(a, at, 0.18, 0.7, 'highpass', 1200, 500); play(a, 'impactBell_heavy_000', { rate: 0.72, gain: 1, delay: 0.05 }); play(a, 'impactBell_heavy_000', { rate: 0.5, gain: 0.6, delay: 0.38 }); tone(a, at + 0.06, 1.8, 0.4, 'sine', 58, 26); hiss(a, at + 0.1, 1.5, 0.35, 'lowpass', 420, 90, 0.7, 0.05); return; }
  if (id === 'lightning') { hiss(a, at, 0.12, 0.6, 'highpass', 1500, 800); play(a, 'impactBell_heavy_000', { gain: 0.9, delay: 0.03 }); tone(a, at + 0.05, 1, 0.3, 'sine', 70, 35); }
  else if (id === 'befuddle') { play(a, 'impactBell_heavy_000', { rate: 0.7, gain: 0.8 }); tone(a, at + 0.1, 0.7, 0.12, 'sine', 700, 330, 7); tone(a, at + 0.45, 0.7, 0.09, 'sine', 560, 260, 6); }
  else if (id === 'thornskin' || id === 'roots' || id === 'wallflowers') rustle(a, id === 'thornskin' ? 5 : 8); // roots and flowers: the same leaves, more of them (M3e)
  else { take(a, 'cast', 0, 0.6); [784, 988, 1175].forEach((fq, k) => ping(a, at + 0.1 + k * 0.08, fq, 0.2)); }
}
/** Sections of a wall coming down (M3g): stones knocking together, and a low rumble under them. */
export function tumbleSound(): void {
  hook('tumble');
  const a = ready();
  if (!a) return;
  [0, 0.12, 0.3, 0.44].forEach((d, k) => play(a, 'impactMining_002', { rate: 0.62 + (k % 2) * 0.16, gain: 0.8 - k * 0.12, delay: d }));
  hiss(a, a.currentTime + 0.02, 0.8, 0.35, 'lowpass', 420, 140);
}
