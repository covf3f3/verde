/**
 * Verde · music, voice and motion controls (M5k, comfort.ts) for this Chromebook [Sean 12/18]: music on or off, the music's
 * volume, and the reading voice's volume. Students reach them from 🎵 in the top bar during play
 * and in the practice arena, and from the Voices panel on the title screen. Music starts on, quietly.
 */
import { h } from './dom';
import { musicOn, musicVolume, setMusicOn, setMusicVolume } from './music';

import { lessMotion, setMotion, setShakes, shakes } from './comfort';
import { say, setVoiceVolume, voiceVolume } from './speech';
import { speaker } from './ui';

function slider(label: string, value: number, set: (v: number) => void, tryIt?: () => void): [HTMLInputElement, HTMLElement] {
  const input = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(value * 100)), 'aria-label': label }) as HTMLInputElement;
  const out = h('output', { class: 'pct' }, `${Math.round(value * 100)}%`);
  input.addEventListener('input', () => { set(Number(input.value) / 100); out.textContent = `${input.value}%`; });
  if (tryIt) input.addEventListener('change', tryIt);
  return [input, out];
}

/** Two buttons, one of them on. */
const pair = (on: boolean, yes: string, no: string, set: (v: boolean) => void): HTMLElement[] => ([[true, yes], [false, no]] as [boolean, string][]).map(([v, label]) =>
  h('button', { type: 'button', class: `pill ${on === v ? 'on' : ''}`, 'aria-pressed': String(on === v), on: { click: () => set(v) } }, label));
/** The screen shake switch by itself, for the ⏸ screen (M5k, comfort.ts). */
export function shakeRow(): HTMLElement {
  const row = h('div', { class: 'shakerow', role: 'group', 'aria-label': 'Screen shake' }), fill = (): void => row.replaceChildren(h('b', null, '📳 Screen shake'), ...pair(shakes(), 'On', 'Off', (v) => { setShakes(v); fill(); if (v) jolt(row); }));
  fill(); return row;
}
/** What a shake looks like, as it's turned on. */
const jolt = (el: HTMLElement): void => { el.animate([{ translate: '0 0' }, { translate: '5px 2px' }, { translate: '-5px -2px' }, { translate: '2px 0' }, { translate: '0 0' }], { duration: 240 }); };
/** Screen shake, and how much moves. Less motion has no shaking either, and says so. */
function motionControls(redo: () => void): HTMLElement[] {
  const less = lessMotion();
  return [h('div', { class: 'shakerow', role: 'group', 'aria-label': 'Screen shake' }, ...(less ? [h('span', { class: 'note' }, 'Off, with less motion')] : pair(shakes(), 'On', 'Off', (v) => { setShakes(v); redo(); if (v) { const box = document.querySelector<HTMLElement>('.shakerow'); if (box) jolt(box); } }))),
    h('div', { class: 'shakerow', role: 'group', 'aria-label': 'Motion' }, ...pair(!less, 'Full', 'Less', (v) => { setMotion(!v); redo(); }))];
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
    const [shakeCtl, motionCtl] = motionControls(fill);
    if (opts.rows) {
      box.replaceChildren(
        h('div', { class: 'voice' }, h('b', null, '🎵 Music'), h('div', { class: 'musicline' }, pill(true, '🎵 On'), pill(false, '🔕 Off'), music), musicPct),
        h('div', { class: 'voice' }, h('b', null, '🔉 Reading'), voice, voicePct),
        h('div', { class: 'voice motionrow' }, h('b', null, '📳 Screen shake'), h('div', { class: 'musicline' }, shakeCtl, h('b', null, '✨ Motion'), motionCtl), null));
    } else {
      box.replaceChildren(
        h('div', { class: 'musicrow' }, h('b', null, '🎵 Music'), h('div', { class: 'titles' }, pill(true, '🎵 On'), pill(false, '🔕 Off'))),
        h('div', { class: 'slider' }, h('b', null, '🎵 Music volume'), music, musicPct),
        h('div', { class: 'slider' }, h('b', null, '📖 Reading voice volume'), voice, voicePct),
        h('div', { class: 'musicrow' }, h('b', null, '📳 Screen shake'), shakeCtl), h('div', { class: 'musicrow' }, h('b', null, '✨ Motion'), motionCtl));
    }
  };
  fill();
  return box;
}

/** 🎵 opens the music and voice controls for this Chromebook: music on or off, and both volumes [Sean 12/18]. */
export function musicButton(): HTMLElement {
  const label = () => (musicOn() ? 'Music, voice and motion: music is on' : 'Music, voice and motion: music is off');
  const b = h('button', { class: `quiet hudbtn musicbtn ${musicOn() ? '' : 'off'}`, type: 'button', title: label(), 'aria-label': label(), 'aria-expanded': 'false' }, '🎵');
  const mark = () => { b.classList.toggle('off', !musicOn()); b.setAttribute('aria-label', label()); b.title = label(); };
  b.addEventListener('click', () => {
    document.querySelector('.details')?.remove();
    const open = document.querySelector('.soundpop');
    if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
    const words = 'Music, voice and motion. Turn the music on or off, and set how loud the music and the reading voice are. Turn screen shake off, or have fewer things move. This stays on this Chromebook.';
    const pop = h('div', { class: 'soundpop', role: 'dialog', 'aria-label': 'Music, voice and motion' },
      h('div', { class: 'pophead' }, h('b', null, '🎵 Music, voice and motion'), speaker(() => words, 'Read these controls aloud'),
        h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close', on: { click: () => { pop.remove(); b.setAttribute('aria-expanded', 'false'); b.focus(); } } }, '✕')),
      soundControls({ onChange: mark }));
    document.querySelector('#stage .screen')?.append(pop);
    b.setAttribute('aria-expanded', 'true');
  });
  return b;
}
