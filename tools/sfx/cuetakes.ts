/**
 * The minigames' sound board (tools/sfx/cueboard.mjs): the takes Sean picks from for each cue (M4f). **The first of each is the one in the game**
 * (cues.ts), so a pick means changing CUES there and putting that take first here. Everything plays through the game's own playCue.
 */
import { CUES, DROP, N, POOF, POUR, READY, SWIRL, type Cue, type CueId } from '../../src/game/cues';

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
    { says: 'A little fanfare', cue: CUES.bull },
    { says: 'A harp run into bells', cue: { tune: [-1, 0], notes: [['harp', 0.02, N.C5], ['harp', 0.065, N.D5], ['harp', 0.11, N.E5], ['harp', 0.155, N.G5], ['harp', 0.2, N.A5], ['harp', 0.245, N.C6], ['bell', 0.34, N.C6, 0.2], ['bell', 0.36, N.E6, 0.17], ['bell', 0.38, N.G6, 0.15], ['bell', 0.56, N.C7, 0.1]] } },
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
    { says: 'A fizz', cue: CUES.extra },
    { says: 'A poof (before)', cue: POOF },
    { says: 'A poof and a wobble', cue: { ...POOF, slides: [{ at: 0.05, len: 0.4, gain: 0.22, from: 392, to: 262, wobble: 8 }] } },
    { says: 'A low gloop', cue: { clips: [{ clip: 'bubble3', rate: 0.75, gain: 0.7 }] } },
  ] },
  { id: 'gem', name: 'The right crystal', when: 'It drops onto the middle stand.', pic: 'gem', takes: [
    { says: 'The wagon’s wooden clack', cue: CUES.gem },
    { says: 'A crystal ring', cue: { clips: [{ clip: 'impactGeneric_light_000', rate: 1.6, gain: 0.5 }], notes: [['bell', 0.03, N.G5, 0.2], ['bell', 0.05, N.C6, 0.18], ['bell', 0.14, N.E6, 0.16], ['bell', 0.24, N.G6, 0.12]] } },
    { says: 'A glass ting', cue: { clips: [{ clip: 'impactGlass_light_000', gain: 0.8 }], notes: [['bell', 0.02, N.C6, 0.13], ['bell', 0.13, N.E6, 0.13]] } },
    { says: 'A harp chord', cue: { clips: [{ clip: 'impactGeneric_light_000', rate: 1.6, gain: 0.4 }], notes: [['harp', 0.02, N.C5], ['harp', 0.04, N.G5], ['harp', 0.06, N.C6], ['harp', 0.08, N.E6, 0.2]] } },
  ] },
  { id: 'gemno', name: 'A crystal that doesn’t fit', when: 'It slides home. Never a buzzer.', pic: 'gemno', takes: [
    { says: 'A dull glass tap', cue: CUES.gemno },
    { says: 'A low knock (before)', cue: { clips: [{ clip: 'impactGeneric_light_000', rate: 0.6, gain: 0.8 }], slides: [{ at: 0.01, len: 0.14, gain: 0.18, from: 170, to: 90 }] } },
    { says: 'Two soft notes down', cue: { notes: [['marimba', 0.01, N.G4, 0.26], ['marimba', 0.14, N.E4, 0.24]] } },
    { says: 'A low bubble', cue: { clips: [{ clip: 'bubble', rate: 0.6, gain: 0.7 }] } },
  ] },
  { id: 'pour', name: 'Everything pours in', when: 'Both ingredients stream into the pot.', pic: 'pour', takes: [
    { says: 'Drips under a falling harp', cue: CUES.pour },
    { says: 'Drips, faster and faster (before)', cue: POUR },
    { says: 'A bubbling pot', cue: { clips: [{ clip: 'burble_01', rate: 0.9, gain: 0.6 }], air: [{ at: 0.02, len: 0.7, gain: 0.25, type: 'bandpass', from: 900, to: 480, q: 1.4, attack: 0.08 }] } },
    { says: 'Big slow bubbles', cue: { clips: [{ clip: 'bubble3', rate: 0.8, gain: 0.6 }, { clip: 'bubble', rate: 1.2, gain: 0.45, at: 0.45 }, { clip: 'bubble2', rate: 1.4, gain: 0.4, at: 0.62 }] } },
  ] },
  { id: 'ready', name: 'The potion is ready', when: 'The equation shows, and the math begins.', pic: 'ready', takes: [
    { says: 'A harp into bells', cue: CUES.ready },
    { says: 'Bells going up (before)', cue: READY },
    { says: 'Marimba and a bell', cue: { notes: [['marimba', 0.01, N.C5], ['marimba', 0.1, N.E5], ['marimba', 0.19, N.G5], ['marimba', 0.28, N.C6], ['bell', 0.38, N.G6, 0.16]] } },
    { says: 'A short, soft fanfare', cue: { notes: [['horn', 0.01, N.C5, 0.16], ['horn', 0.13, N.E5, 0.16], ['horn', 0.25, N.G5, 0.2], ['bell', 0.27, N.C6, 0.12]] } },
  ] },
];

/** The rhythm in battle (M5): Sean's picks by ear are first (12/31, 1:34 AM). */
export const RHYTHM: Row[] = [
  { id: 'drum', name: 'A drum', when: 'Every time you hit one. The three drums go low, middle, high.', pic: 'drum', takes: [
    { says: 'A wooden block', cue: CUES.drum },
    { says: 'Marimba over a deep thump', cue: { notes: [['marimba', 0.004, N.C5, 0.42]], slides: [{ at: 0.002, len: 0.16, gain: 0.5, from: 190, to: 78 }] } },
    { says: 'A big hollow drum', cue: { slides: [{ at: 0.002, len: 0.26, gain: 0.75, from: 260, to: 110 }], clips: [{ clip: 'impactPunch_medium_002', rate: 1.3, gain: 0.5 }], notes: [['marimba', 0.004, N.C4, 0.3]] } },
    { says: 'A plucked string and a tap', cue: { clips: [{ clip: 'impactGeneric_light_000', rate: 1.5, gain: 0.55 }], notes: [['kalimba', 0.004, N.C5, 0.44]] } },
  ] },
  { id: 'count', name: 'The cricket keeps time', when: 'He plays the rhythm first, then again softly while you play.', pic: 'count', takes: [
    { says: 'A cricket’s chirp', cue: CUES.count },
    { says: 'A stick tap', cue: { clips: [{ clip: 'impactGeneric_light_000', rate: 1.9, gain: 1 }], slides: [{ at: 0.002, len: 0.05, gain: 0.22, from: 900, to: 620 }] } },
    { says: 'A shaker', cue: { air: [{ at: 0.002, len: 0.09, gain: 0.85, type: 'highpass', from: 4200, to: 6500, q: 0.8, attack: 0.012 }] } },
    { says: 'A small bell', cue: { notes: [['bell', 0.004, N.G5, 0.26]] } },
  ] },
  { id: 'onbeat', name: 'Right on the beat', when: 'All three right, in time.', pic: 'onbeat', takes: [
    { says: 'Sparkles and a cymbal', cue: CUES.onbeat },
    { says: 'A harp chord with bells on top', cue: { notes: [['harp', 0.03, N.C5], ['harp', 0.05, N.E5], ['harp', 0.07, N.G5], ['bell', 0.1, N.C6, 0.18], ['bell', 0.2, N.E6, 0.15], ['bell', 0.3, N.G6, 0.12]] } },
    { says: 'A little fanfare', cue: { notes: [['horn', 0.02, N.G4, 0.2], ['horn', 0.13, N.C5, 0.22], ['horn', 0.24, N.E5, 0.24], ['bell', 0.26, N.C6, 0.14]] } },
    { says: 'Marimba racing up', cue: { notes: ([N.C5, N.E5, N.G5, N.C6, N.E6] as number[]).map((f, k) => ['marimba', 0.02 + k * 0.055, f, 0.34] as ['marimba', number, number, number]) } },
  ] },
  { id: 'offbeat', name: 'Right, but off the beat', when: 'The numbers were right. It still helps.', pic: 'offbeat', takes: [
    { says: 'A quiet harp', cue: CUES.offbeat },
    { says: 'Two marimba notes up', cue: { notes: [['marimba', 0.05, N.E5, 0.28], ['marimba', 0.17, N.G5, 0.26]] } },
    { says: 'One soft bell', cue: { notes: [['bell', 0.03, N.E5, 0.24]] } },
    { says: 'Two plucked notes', cue: { notes: [['kalimba', 0.03, N.C5, 0.34], ['kalimba', 0.15, N.E5, 0.34]] } },
  ] },
  { id: 'flub', name: 'A wrong drum', when: 'The attack goes a little sideways. Funny, never a buzzer.', pic: 'flub', takes: [
    { says: 'A slide-whistle dip', cue: CUES.flub },
    { says: 'A wobble down', cue: { slides: [{ at: 0.02, len: 0.34, gain: 0.26, from: 330, to: 175, wobble: 9 }], clips: [{ clip: 'impactGeneric_light_000', rate: 0.7, gain: 0.5 }] } },
    { says: 'A boing', cue: { slides: [{ at: 0.01, len: 0.42, gain: 0.48, from: 210, to: 420, wobble: 14 }] } },
    { says: 'A drumstick dropped', cue: { clips: [{ clip: 'impactPlank_medium_004', rate: 1.5, gain: 0.8 }, { clip: 'impactPlank_medium_004', rate: 1.75, gain: 0.5, at: 0.16 }, { clip: 'impactPlank_medium_004', rate: 1.95, gain: 0.3, at: 0.27 }] } },
  ] },
];

/** The pop-up book (M5), when a spell over the whole world takes hold. */
export const POPUP: Row[] = [
  { id: 'fold', name: 'A layer stands up', when: 'Four times in a row, a little higher each time.', pic: 'fold', takes: [
    { says: 'Paper on its own', cue: CUES.fold },
    { says: 'Paper and a plucked note', cue: { up: 1.19, air: [{ at: 0.01, len: 0.2, gain: 0.5, type: 'bandpass', from: 1300, to: 3400, q: 0.8, attack: 0.05 }], clips: [{ clip: 'cloth-heavy', rate: 1.3, gain: 0.5, at: 0.02 }], notes: [['kalimba', 0.16, N.C5, 0.3], ['kalimba', 0.17, N.G5, 0.16]] } },
    { says: 'A wooden click and a harp note', cue: { up: 1.19, clips: [{ clip: 'impactGeneric_light_000', rate: 1.5, gain: 0.6, at: 0.12 }], notes: [['harp', 0.13, N.C5, 0.3]] } },
    { says: 'A soft bell', cue: { up: 1.19, air: CUES.fold.air, notes: [['bell', 0.15, N.C5, 0.22]] } },
  ] },
  { id: 'grand', name: 'The big moment', when: 'The sunflower sun, the moon or the ring of light comes in.', pic: 'grand', takes: [
    { says: 'A full fanfare', cue: CUES.grand },
    { says: 'A harp, horns and bells', cue: { notes: [['harp', 0.02, N.C5], ['harp', 0.08, N.E5], ['harp', 0.14, N.G5], ['harp', 0.2, N.C6], ['harp', 0.26, N.E6], ['horn', 0.36, N.C5, 0.18], ['horn', 0.37, N.G5, 0.16], ['bell', 0.4, N.C6, 0.2], ['bell', 0.42, N.E6, 0.16], ['bell', 0.46, N.G6, 0.13], ['bell', 0.62, N.C7, 0.09]], air: [{ at: 0.1, len: 0.8, gain: 0.2, type: 'highpass', from: 5000, to: 8000, q: 0.7, attack: 0.25 }] } },
    { says: 'A big bell and sparkles', cue: { clips: [{ clip: 'impactBell_heavy_000', rate: 0.9, gain: 0.45, at: 0.02 }], notes: [['bell', 0.12, N.C6, 0.16], ['bell', 0.22, N.E6, 0.15], ['bell', 0.32, N.G6, 0.13], ['bell', 0.42, N.C7, 0.1]] } },
    { says: 'A spell’s swoosh into a chord', cue: { clips: [{ clip: 'magic1', rate: 0.9, gain: 0.55 }], notes: [['harp', 0.3, N.C5], ['harp', 0.32, N.E5], ['harp', 0.34, N.G5], ['bell', 0.38, N.C6, 0.2], ['bell', 0.5, N.E6, 0.14]] } },
  ] },
];
