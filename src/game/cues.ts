/**
 * Verde · the little sounds of the minigames (M4f) [Sean 12/30, 6:16 PM: "Pinning on the line should play a sound effect, pinning in the correct range
 * should play a positive sound effect, same for hitting a bullseye, same for making choices in the potion game. Serve me up a sound board to set those"].
 *
 * Each cue is a recipe: notes on a few made-in-code instruments, recorded clips from art/sfx, slides and puffs of air. sfx.ts plays them. The other
 * recipes are in tools/sfx/cuetakes.ts, where the first one of each is the one here. **These are Sean's picks by ear (12/30, 6:55 PM): don't swap one without asking.**
 * Every note is from one scale (C D E G A), so two sounds close together never clash. A miss is quiet or soft, never a buzzer.
 */
export type Voice = 'marimba' | 'bell' | 'harp' | 'kalimba' | 'horn';
export interface Cue {
  notes?: [voice: Voice, at: number, freq: number, gain?: number][];
  clips?: { clip: string; rate?: number; gain?: number; at?: number }[];
  slides?: { at: number; len: number; gain: number; from: number; to: number; wobble?: number }[]; // a tone that slides: drops and bloops
  air?: { at: number; len: number; gain: number; type: BiquadFilterType; from: number; to: number; q?: number; attack?: number }[];
  up?: number; // how much higher the second one in a row is (two amounts, two flags)
  tune?: [higher: number, louder: number]; // Sean's Lower/Higher and Softer/Louder taps on the board: a half step each, and a quarter louder each
}
export type CueId = 'pin' | 'close' | 'bull' | 'amount' | 'phrase' | 'extra' | 'gem' | 'gemno' | 'pour' | 'ready' | 'drum' | 'count' | 'onbeat' | 'offbeat' | 'flub' | 'fold' | 'grand';
/** The notes of the scale, so recipes read like music. */
export const N = { G3: 196, A3: 220, C4: 262, D4: 294, E4: 330, G4: 392, A4: 440, C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, D6: 1175, E6: 1319, G6: 1568, A6: 1760, C7: 2093 } as const;

/** What the potion room played until M4f, still on the board as "In the game before". */
export const DROP: Cue = { up: 1.15, slides: [{ at: 0.2, len: 0.13, gain: 0.42, from: 307, to: 968 }, { at: 0.33, len: 0.09, gain: 0.2, from: 732, to: 1475 }] };
export const SWIRL: Cue = { slides: [{ at: 0.02, len: 0.7, gain: 0.22, from: 240, to: 560, wobble: 9 }], notes: [['bell', 0.14, 659, 0.1], ['bell', 0.25, 831, 0.1], ['bell', 0.36, 988, 0.1]] };
export const POOF: Cue = { air: [{ at: 0.01, len: 0.34, gain: 1.1, type: 'lowpass', from: 1500, to: 260, q: 0.6, attack: 0.03 }] };
export const POUR: Cue = { air: [{ at: 0.02, len: 0.75, gain: 0.5, type: 'bandpass', from: 900, to: 480, q: 1.4, attack: 0.08 }], slides: [0, 0.12, 0.22, 0.31, 0.39, 0.46, 0.53].map((d, k) => ({ at: 0.02 + d, len: 0.1, gain: 0.3, from: 300 + 45 * k, to: 760 + 90 * k })) };
export const READY: Cue = { notes: [523, 659, 784, 1047, 1319].map((f, k) => ['bell', 0.01 + k * 0.075, f, 0.17] as [Voice, number, number, number]), air: [{ at: 0.11, len: 0.7, gain: 0.25, type: 'highpass', from: 5000, to: 8000, q: 0.7, attack: 0.2 }] };

/** The wagon's wooden clack, as a recipe: sfx.ts's woodSnap. */
export const CLACK: Cue = { clips: [{ clip: 'impactPlank_medium_004', rate: 1.35, gain: 1.1 }, { clip: 'impactGeneric_light_000', rate: 1.15, gain: 0.7, at: 0.035 }], notes: [['bell', 0.08, N.G5, 0.1], ['bell', 0.17, N.D6, 0.09]] };

export const CUES: Record<CueId, Cue> = {
  pin: { up: 1.12, clips: [{ clip: 'impactPlank_medium_004', rate: 1.6, gain: 1.25 }], slides: [{ at: 0.01, len: 0.12, gain: 0.3, from: 210, to: 110 }] }, // a peg going into soft wood
  close: { notes: [['marimba', 0.02, N.E5], ['marimba', 0.11, N.G5], ['marimba', 0.2, N.C6]] },
  bull: { tune: [-1, 0], notes: [['harp', 0.02, N.C5], ['harp', 0.065, N.D5], ['harp', 0.11, N.E5], ['harp', 0.155, N.G5], ['harp', 0.2, N.A5], ['harp', 0.245, N.C6], ['bell', 0.34, N.C6, 0.2], ['bell', 0.36, N.E6, 0.17], ['bell', 0.38, N.G6, 0.15], ['bell', 0.56, N.C7, 0.1]] },
  amount: { up: 1.19, slides: DROP.slides, notes: [['kalimba', 0.32, N.E5], ['kalimba', 0.4, N.A5]] },
  phrase: { tune: [-1, 1], slides: SWIRL.slides, notes: [['harp', 0.1, N.G5], ['harp', 0.2, N.A5], ['harp', 0.3, N.C6], ['harp', 0.4, N.E6]] },
  extra: { air: [{ at: 0.01, len: 0.5, gain: 0.42, type: 'bandpass', from: 5200, to: 1500, q: 0.8, attack: 0.02 }], slides: [0.04, 0.13, 0.2, 0.31].map((d, k) => ({ at: d, len: 0.05, gain: 0.2, from: 500 + 130 * k, to: 1100 + 150 * k })) }, // a fizz
  gem: CLACK,
  gemno: { clips: [{ clip: 'impactGlass_light_001', rate: 0.55, gain: 0.85 }], slides: [{ at: 0.01, len: 0.16, gain: 0.2, from: 240, to: 130 }] },
  pour: { ...POUR, tune: [0, -1], notes: ([N.E6, N.C6, N.A5, N.G5, N.E5, N.C5] as number[]).map((f, k) => ['harp', 0.05 + k * 0.1, f, 0.16] as [Voice, number, number, number]) }, // drips under a falling harp
  // The rhythm in battle (M5). Not picked by ear yet: these are Claude's, and the board has three more of each for Sean.
  drum: { notes: [['marimba', 0.004, N.C5, 0.42]], slides: [{ at: 0.002, len: 0.16, gain: 0.5, from: 190, to: 78 }] },
  count: { clips: [{ clip: 'impactGeneric_light_000', rate: 1.9, gain: 1 }], slides: [{ at: 0.002, len: 0.05, gain: 0.22, from: 900, to: 620 }] },
  onbeat: { notes: [['harp', 0.03, N.C5], ['harp', 0.05, N.E5], ['harp', 0.07, N.G5], ['bell', 0.1, N.C6, 0.18], ['bell', 0.2, N.E6, 0.15], ['bell', 0.3, N.G6, 0.12]] },
  offbeat: { notes: [['marimba', 0.05, N.E5, 0.28], ['marimba', 0.17, N.G5, 0.26]] },
  flub: { slides: [{ at: 0.02, len: 0.34, gain: 0.26, from: 330, to: 175, wobble: 9 }], clips: [{ clip: 'impactGeneric_light_000', rate: 0.7, gain: 0.5 }] },
  // The pop-up book (M5): a paper layer standing up, a note higher each time, and the star of the scene coming in.
  fold: { up: 1.19, air: [{ at: 0.01, len: 0.2, gain: 0.5, type: 'bandpass', from: 1300, to: 3400, q: 0.8, attack: 0.05 }], clips: [{ clip: 'cloth-heavy', rate: 1.3, gain: 0.5, at: 0.02 }], notes: [['kalimba', 0.16, N.C5, 0.3], ['kalimba', 0.17, N.G5, 0.16]] },
  grand: { notes: [['harp', 0.02, N.C5], ['harp', 0.08, N.E5], ['harp', 0.14, N.G5], ['harp', 0.2, N.C6], ['harp', 0.26, N.E6], ['horn', 0.36, N.C5, 0.18], ['horn', 0.37, N.G5, 0.16], ['bell', 0.4, N.C6, 0.2], ['bell', 0.42, N.E6, 0.16], ['bell', 0.46, N.G6, 0.13], ['bell', 0.62, N.C7, 0.09]], air: [{ at: 0.1, len: 0.8, gain: 0.2, type: 'highpass', from: 5000, to: 8000, q: 0.7, attack: 0.25 }] },
  ready: { notes: [['harp', 0.01, N.C5], ['harp', 0.07, N.E5], ['harp', 0.13, N.G5], ['harp', 0.19, N.C6], ['bell', 0.27, N.E6, 0.18], ['bell', 0.29, N.G6, 0.16], ['bell', 0.31, N.C7, 0.12]], air: READY.air },
};
