/**
 * Verde · music and voice controls for this Chromebook [Sean 12/18]: music on or off, the music's
 * volume, and the reading voice's volume. Students reach them from 🎵 in the top bar during play
 * and in the practice arena, and from the Voices panel on the title screen. Music starts on, quietly.
 */
import { h } from './dom';
import { musicOn, musicVolume, setMusicOn, setMusicVolume } from './music';

import { say, setVoiceVolume, voiceVolume } from './speech';
import { speaker } from './ui';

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
export function soundControls(opts: { rows?: boolean; onChange?: () => void } = {}): HTMLElement {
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
  };
  fill();
  return box;
}

/** 🎵 opens the music and voice controls for this Chromebook: music on or off, and both volumes [Sean 12/18]. */
export function musicButton(): HTMLElement {
  const label = () => (musicOn() ? 'Music and voice: music is on' : 'Music and voice: music is off');
  const b = h('button', { class: `quiet hudbtn musicbtn ${musicOn() ? '' : 'off'}`, type: 'button', title: label(), 'aria-label': label(), 'aria-expanded': 'false' }, '🎵');
  const mark = () => { b.classList.toggle('off', !musicOn()); b.setAttribute('aria-label', label()); b.title = label(); };
  b.addEventListener('click', () => {
    document.querySelector('.details')?.remove();
    const open = document.querySelector('.soundpop');
    if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
    const words = 'Music and voice. Turn the music on or off, and set how loud the music and the reading voice are. This stays on this Chromebook.';
    const pop = h('div', { class: 'soundpop', role: 'dialog', 'aria-label': 'Music and voice' },
      h('div', { class: 'pophead' }, h('b', null, '🎵 Music and voice'), speaker(() => words, 'Read the music and voice controls aloud'),
        h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close', on: { click: () => { pop.remove(); b.setAttribute('aria-expanded', 'false'); b.focus(); } } }, '✕')),
      soundControls({ onChange: mark }));
    document.querySelector('#stage .screen')?.append(pop);
    b.setAttribute('aria-expanded', 'true');
  });
  return b;
}
