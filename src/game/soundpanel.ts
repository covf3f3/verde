/**
 * Verde · music and voice controls for this Chromebook [Sean 12/18]: music on or off, the music's
 * volume, and the reading voice's volume. Students reach them from 🎵 in the top bar during play,
 * and from the Voices panel on the title screen. Music starts on, quietly.
 */
import { h } from './dom';
import { MUSIC_CREDITS, musicOn, musicVolume, setMusicOn, setMusicVolume } from './music';

/** The sound effects are CC0, so no credit is required; we give it anyway (art/sfx/CREDITS.md). */
const SFX_CREDITS = 'Sound effects: RPG Audio and Impact Sounds by Kenney (kenney.nl), RPG Sound Pack by artisticdude, and 80 CC0 creature SFX by rubberduck, all CC0.';
import { say, setVoiceVolume, voiceVolume } from './speech';

function slider(label: string, value: number, set: (v: number) => void, tryIt?: () => void): [HTMLInputElement, HTMLElement] {
  const input = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(value * 100)), 'aria-label': label }) as HTMLInputElement;
  const out = h('output', { class: 'pct' }, `${Math.round(value * 100)}%`);
  input.addEventListener('input', () => { set(Number(input.value) / 100); out.textContent = `${input.value}%`; });
  if (tryIt) input.addEventListener('change', tryIt);
  return [input, out];
}

/**
 * The controls. `rows`: laid out like the Voices panel's rows (label, control, end column).
 * `onChange` runs when music turns on or off (to update 🎵 in the top bar).
 */
export function soundControls(opts: { credits?: boolean; rows?: boolean; onChange?: () => void } = {}): HTMLElement {
  const box = h('div', { class: `soundctl ${opts.rows ? 'rows' : ''}` });
  const fill = () => {
    const on = musicOn();
    const pill = (value: boolean, label: string) => h('button', { type: 'button', class: `pill ${on === value ? 'on' : ''}`, 'aria-pressed': String(on === value),
      on: { click: () => { setMusicOn(value); fill(); opts.onChange?.(); } } }, label);
    const [music, musicPct] = slider('Music volume', musicVolume(), setMusicVolume);
    const [voice, voicePct] = slider('Reading voice volume', voiceVolume(), setVoiceVolume, () => say('This is how loud the reading voice is.'));
    if (opts.rows) {
      box.replaceChildren(
        h('div', { class: 'voice' }, h('b', null, '🎵 Music'), h('div', { class: 'musicline' }, pill(true, '🎵 On'), pill(false, '🔕 Off'), music), musicPct),
        h('div', { class: 'voice' }, h('b', null, '🔉 Reading'), voice, voicePct));
    } else {
      box.replaceChildren(
        h('div', { class: 'musicrow' }, h('b', null, '🎵 Music'), h('div', { class: 'titles' }, pill(true, '🎵 On'), pill(false, '🔕 Off'))),
        h('div', { class: 'slider' }, h('b', null, '🎵 Music volume'), music, musicPct),
        h('div', { class: 'slider' }, h('b', null, '📖 Reading voice volume'), voice, voicePct));
    }
    if (opts.credits) box.append(h('small', { class: 'credits' }, MUSIC_CREDITS), h('small', { class: 'credits' }, SFX_CREDITS));
  };
  fill();
  return box;
}
