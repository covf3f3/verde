/**
 * The minigames' sound board (tools/sfx/cueboard.mjs): the takes Sean picks from for each cue (M4f). **The first of each is the one in the game**
 * (cues.ts), so a pick means changing CUES there and putting that take first here. Everything plays through the game's own playCue.
 */
import { CUES, DROP, N, POOF, POUR, READY, SWIRL, type Cue, type CueId } from '../../src/game/cues';
import { playCue } from '../../src/game/sfx';
import { useAudio } from '../../src/game/sound';

export interface Take { says: string; cue: Cue }
export interface Row { id: CueId; name: string; when: string; pic: string; takes: Take[] }
const drop = DROP.slides!;

export const LINE: Row[] = [
  { id: 'pin', name: 'The flag goes in', when: 'Every pin, wherever it lands. The second flag is a little higher.', pic: 'line/flag', takes: [
    { says: 'A peg in soft wood', cue: CUES.pin },
    { says: 'A cork pop', cue: { up: 1.12, slides: [{ at: 0.005, len: 0.08, gain: 0.55, from: 280, to: 950 }], clips: [{ clip: 'impactGeneric_light_000', rate: 2.1, gain: 0.35 }] } },
    { says: 'A wooden tap', cue: { up: 1.12, clips: [{ clip: 'impactGeneric_light_000', rate: 1.35, gain: 0.95 }] } },
    { says: 'One plucked note', cue: { up: 1.12, notes: [['kalimba', 0.005, N.C5, 0.42]] } },
  ] },
  { id: 'close', name: 'In the green', when: 'When the real spot shows and the pin was close. A far pin stays quiet.', pic: 'line/cottage', takes: [
    { says: 'Three marimba notes up', cue: CUES.close },
    { says: 'Two plucked notes', cue: { notes: [['kalimba', 0.02, N.E5, 0.36], ['kalimba', 0.15, N.A5, 0.36]] } },
    { says: 'Two bells', cue: { notes: [['bell', 0.02, N.G5, 0.26], ['bell', 0.16, N.E6, 0.22]] } },
    { says: 'A coin (it earns a silver)', cue: { clips: [{ clip: 'coin3', rate: 0.9, gain: 0.5 }], notes: [['bell', 0.09, N.C6, 0.2], ['bell', 0.19, N.G6, 0.15]] } },
  ] },
  { id: 'bull', name: 'Bull’s-eye', when: 'As the sunflower opens.', pic: 'line/bullseye', takes: [
    { says: 'A harp run into bells', cue: CUES.bull },
    { says: 'A little fanfare', cue: { notes: [['horn', 0.01, N.G4], ['horn', 0.12, N.G4], ['horn', 0.23, N.C5], ['horn', 0.23, N.E5, 0.18], ['horn', 0.42, N.E5, 0.22], ['horn', 0.42, N.G5, 0.24], ['bell', 0.42, N.C6, 0.16], ['bell', 0.6, N.G6, 0.1]] } },
    { says: 'Marimba up to a big bell', cue: { notes: [['marimba', 0.02, N.C5], ['marimba', 0.09, N.E5], ['marimba', 0.16, N.G5], ['marimba', 0.23, N.C6], ['marimba', 0.3, N.E6], ['bell', 0.4, N.G6, 0.12]], clips: [{ clip: 'impactBell_heavy_000', rate: 1.38, gain: 0.7, at: 0.36 }] } },
    { says: 'All sparkle', cue: { notes: [['bell', 0.02, N.C6, 0.16], ['bell', 0.08, N.E6, 0.16], ['bell', 0.14, N.G6, 0.15], ['bell', 0.2, N.C7, 0.14], ['bell', 0.4, N.E6, 0.13], ['bell', 0.41, N.G6, 0.12], ['bell', 0.42, N.C7, 0.1]], air: [{ at: 0.1, len: 0.8, gain: 0.3, type: 'highpass', from: 5000, to: 8500, q: 0.7, attack: 0.2 }] } },
  ] },
];

export const POTION: Row[] = [
  { id: 'phrase', name: 'What happens', when: 'The right words are tapped and stream into the pot.', pic: 'phrase', takes: [
    { says: 'A swirl with a harp', cue: CUES.phrase },
    { says: 'The swirl on its own (before)', cue: SWIRL },
    { says: 'Harp only, sweeping up', cue: { notes: ([N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6] as number[]).map((f, k) => ['harp', 0.03 + k * 0.045, f] as ['harp', number, number]) } },
    { says: 'The swoosh of a spell', cue: { clips: [{ clip: 'magic1', rate: 1.15, gain: 0.55 }], notes: [['harp', 0.22, N.C6, 0.16], ['harp', 0.32, N.E6, 0.16]] } },
  ] },
  { id: 'amount', name: 'An amount', when: 'An ingredient flies to its stand. The second one is higher.', pic: 'amount', takes: [
    { says: 'A drip and two plucks', cue: CUES.amount },
    { says: 'The drip on its own (before)', cue: DROP },
    { says: 'A bubble', cue: { up: 1.15, clips: [{ clip: 'bubble', rate: 1.05, gain: 0.8, at: 0.28 }] } },
    { says: 'A glass clink and a drip', cue: { up: 1.12, slides: drop.map((s) => ({ ...s, gain: s.gain * 0.7 })), clips: [{ clip: 'impactGlass_light_000', rate: 1.2, gain: 0.55, at: 0.34 }], notes: [['bell', 0.35, N.G6, 0.08]] } },
  ] },
  { id: 'extra', name: 'Words that don’t belong', when: 'They go up in smoke. It costs nothing, so it’s soft.', pic: 'extra', takes: [
    { says: 'A poof (before)', cue: CUES.extra },
    { says: 'A poof and a wobble', cue: { ...POOF, slides: [{ at: 0.05, len: 0.4, gain: 0.22, from: 392, to: 262, wobble: 8 }] } },
    { says: 'A fizz', cue: { air: [{ at: 0.01, len: 0.5, gain: 0.42, type: 'bandpass', from: 5200, to: 1500, q: 0.8, attack: 0.02 }], slides: [0.04, 0.13, 0.2, 0.31].map((d, k) => ({ at: d, len: 0.05, gain: 0.2, from: 500 + 130 * k, to: 1100 + 150 * k })) } },
    { says: 'A low gloop', cue: { clips: [{ clip: 'bubble3', rate: 0.75, gain: 0.7 }] } },
  ] },
  { id: 'gem', name: 'The right crystal', when: 'It drops onto the middle stand.', pic: 'gem', takes: [
    { says: 'A crystal ring', cue: CUES.gem },
    { says: 'The wagon’s wooden clack (before)', cue: { clips: [{ clip: 'impactPlank_medium_004', rate: 1.35, gain: 1.1 }, { clip: 'impactGeneric_light_000', rate: 1.15, gain: 0.7, at: 0.035 }], notes: [['bell', 0.08, N.G5, 0.1], ['bell', 0.17, N.D6, 0.09]] } },
    { says: 'A glass ting', cue: { clips: [{ clip: 'impactGlass_light_000', gain: 0.8 }], notes: [['bell', 0.02, N.C6, 0.13], ['bell', 0.13, N.E6, 0.13]] } },
    { says: 'A harp chord', cue: { clips: [{ clip: 'impactGeneric_light_000', rate: 1.6, gain: 0.4 }], notes: [['harp', 0.02, N.C5], ['harp', 0.04, N.G5], ['harp', 0.06, N.C6], ['harp', 0.08, N.E6, 0.2]] } },
  ] },
  { id: 'gemno', name: 'A crystal that doesn’t fit', when: 'It slides home. Never a buzzer.', pic: 'gemno', takes: [
    { says: 'A low knock (before)', cue: CUES.gemno },
    { says: 'A dull glass tap', cue: { clips: [{ clip: 'impactGlass_light_001', rate: 0.55, gain: 0.85 }], slides: [{ at: 0.01, len: 0.16, gain: 0.2, from: 240, to: 130 }] } },
    { says: 'Two soft notes down', cue: { notes: [['marimba', 0.01, N.G4, 0.26], ['marimba', 0.14, N.E4, 0.24]] } },
    { says: 'A low bubble', cue: { clips: [{ clip: 'bubble', rate: 0.6, gain: 0.7 }] } },
  ] },
  { id: 'pour', name: 'Everything pours in', when: 'Both ingredients stream into the pot.', pic: 'pour', takes: [
    { says: 'Drips, faster and faster (before)', cue: CUES.pour },
    { says: 'A bubbling pot', cue: { clips: [{ clip: 'burble_01', rate: 0.9, gain: 0.6 }], air: [{ at: 0.02, len: 0.7, gain: 0.25, type: 'bandpass', from: 900, to: 480, q: 1.4, attack: 0.08 }] } },
    { says: 'Drips under a falling harp', cue: { ...POUR, notes: ([N.E6, N.C6, N.A5, N.G5, N.E5, N.C5] as number[]).map((f, k) => ['harp', 0.05 + k * 0.1, f, 0.16] as ['harp', number, number, number]) } },
    { says: 'Big slow bubbles', cue: { clips: [{ clip: 'bubble3', rate: 0.8, gain: 0.6 }, { clip: 'bubble', rate: 1.2, gain: 0.45, at: 0.45 }, { clip: 'bubble2', rate: 1.4, gain: 0.4, at: 0.62 }] } },
  ] },
  { id: 'ready', name: 'The potion is ready', when: 'The equation shows, and the math begins.', pic: 'ready', takes: [
    { says: 'A harp into bells', cue: CUES.ready },
    { says: 'Bells going up (before)', cue: READY },
    { says: 'Marimba and a bell', cue: { notes: [['marimba', 0.01, N.C5], ['marimba', 0.1, N.E5], ['marimba', 0.19, N.G5], ['marimba', 0.28, N.C6], ['bell', 0.38, N.G6, 0.16]] } },
    { says: 'A short, soft fanfare', cue: { notes: [['horn', 0.01, N.C5, 0.16], ['horn', 0.13, N.E5, 0.16], ['horn', 0.25, N.G5, 0.2], ['bell', 0.27, N.C6, 0.12]] } },
  ] },
];

if (typeof window !== 'undefined') (window as unknown as Record<string, unknown>).VERDE_CUES = { LINE, POTION, playCue, useAudio };
