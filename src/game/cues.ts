/**
 * Verde · the little sounds of the minigames (M4f) [Sean 12/30, 6:16 PM: "Pinning on the line should play a sound effect, pinning in the correct range
 * should play a positive sound effect, same for hitting a bullseye, same for making choices in the potion game. Serve me up a sound board to set those"].
 *
 * Each cue is a recipe: notes on a few made-in-code instruments, recorded clips from art/sfx, slides and puffs of air. sfx.ts plays them. The other
 * recipes Sean can choose from are in tools/sfx/cueboard.ts, where the first one of each is the one here. **His picks are his: don't swap one without asking.**
 * Every note is from one scale (C D E G A), so two sounds close together never clash. A miss is quiet or soft, never a buzzer.
 */
export type Voice = 'marimba' | 'bell' | 'harp' | 'kalimba' | 'horn';
export interface Cue {
  notes?: [voice: Voice, at: number, freq: number, gain?: number][];
  clips?: { clip: string; rate?: number; gain?: number; at?: number }[];
  slides?: { at: number; len: number; gain: number; from: number; to: number; wobble?: number }[]; // a tone that slides: drops and bloops
  air?: { at: number; len: number; gain: number; type: BiquadFilterType; from: number; to: number; q?: number; attack?: number }[];
  up?: number; // how much higher the second one in a row is (two amounts, two flags)
}
export type CueId = 'pin' | 'close' | 'bull' | 'amount' | 'phrase' | 'extra' | 'gem' | 'gemno' | 'pour' | 'ready';
/** The notes of the scale, so recipes read like music. */
export const N = { G3: 196, A3: 220, C4: 262, D4: 294, E4: 330, G4: 392, A4: 440, C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, D6: 1175, E6: 1319, G6: 1568, A6: 1760, C7: 2093 } as const;

/** What the potion room played until M4f, still on the board as "In the game before". */
export const DROP: Cue = { up: 1.15, slides: [{ at: 0.2, len: 0.13, gain: 0.42, from: 307, to: 968 }, { at: 0.33, len: 0.09, gain: 0.2, from: 732, to: 1475 }] };
export const SWIRL: Cue = { slides: [{ at: 0.02, len: 0.7, gain: 0.22, from: 240, to: 560, wobble: 9 }], notes: [['bell', 0.14, 659, 0.1], ['bell', 0.25, 831, 0.1], ['bell', 0.36, 988, 0.1]] };
export const POOF: Cue = { air: [{ at: 0.01, len: 0.34, gain: 1.1, type: 'lowpass', from: 1500, to: 260, q: 0.6, attack: 0.03 }] };
export const POUR: Cue = { air: [{ at: 0.02, len: 0.75, gain: 0.5, type: 'bandpass', from: 900, to: 480, q: 1.4, attack: 0.08 }], slides: [0, 0.12, 0.22, 0.31, 0.39, 0.46, 0.53].map((d, k) => ({ at: 0.02 + d, len: 0.1, gain: 0.3, from: 300 + 45 * k, to: 760 + 90 * k })) };
export const READY: Cue = { notes: [523, 659, 784, 1047, 1319].map((f, k) => ['bell', 0.01 + k * 0.075, f, 0.17] as [Voice, number, number, number]), air: [{ at: 0.11, len: 0.7, gain: 0.25, type: 'highpass', from: 5000, to: 8000, q: 0.7, attack: 0.2 }] };

export const CUES: Record<CueId, Cue> = {
  pin: { up: 1.12, clips: [{ clip: 'impactPlank_medium_004', rate: 1.6, gain: 1.25 }], slides: [{ at: 0.01, len: 0.12, gain: 0.3, from: 210, to: 110 }] }, // a peg going into soft wood
  close: { notes: [['marimba', 0.02, N.E5], ['marimba', 0.11, N.G5], ['marimba', 0.2, N.C6]] },
  bull: { notes: [['harp', 0.02, N.C5], ['harp', 0.065, N.D5], ['harp', 0.11, N.E5], ['harp', 0.155, N.G5], ['harp', 0.2, N.A5], ['harp', 0.245, N.C6], ['bell', 0.34, N.C6, 0.2], ['bell', 0.36, N.E6, 0.17], ['bell', 0.38, N.G6, 0.15], ['bell', 0.56, N.C7, 0.1]] },
  amount: { up: 1.19, slides: DROP.slides, notes: [['kalimba', 0.32, N.E5], ['kalimba', 0.4, N.A5]] },
  phrase: { slides: SWIRL.slides, notes: [['harp', 0.1, N.G5], ['harp', 0.2, N.A5], ['harp', 0.3, N.C6], ['harp', 0.4, N.E6]] },
  extra: POOF,
  gem: { clips: [{ clip: 'impactGeneric_light_000', rate: 1.6, gain: 0.5 }], notes: [['bell', 0.03, N.G5, 0.2], ['bell', 0.05, N.C6, 0.18], ['bell', 0.14, N.E6, 0.16], ['bell', 0.24, N.G6, 0.12]] },
  gemno: { clips: [{ clip: 'impactGeneric_light_000', rate: 0.6, gain: 0.8 }], slides: [{ at: 0.01, len: 0.14, gain: 0.18, from: 170, to: 90 }] },
  pour: POUR,
  ready: { notes: [['harp', 0.01, N.C5], ['harp', 0.07, N.E5], ['harp', 0.13, N.G5], ['harp', 0.19, N.C6], ['bell', 0.27, N.E6, 0.18], ['bell', 0.29, N.G6, 0.16], ['bell', 0.31, N.C7, 0.12]], air: READY.air },
};
