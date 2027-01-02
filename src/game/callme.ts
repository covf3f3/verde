/**
 * Verde · what a ruler is called, and the voice they speak in (M5h) [Sean 1/1/2027, 8:57 PM: "we have king/queen as a binary choice with an automatic voice that
 * attaches… allow players to choose from a range of titles, at least one of which sounds gender-neutral, and they pick their ruler's voice from one of the in-game
 * options"]. Two rows of buttons: in making a ruler, and on Your realm, where both can be changed any time.
 *
 * **Nothing is picked for a student, and neither row knows about the other, or about the portrait.** The titles are in alphabetical order, and the voices have
 * numbers, not names, so no row has a usual answer. data.ts has the lists.
 */
import { TITLES, VOICES, type RulerVoice, type Title } from './data';
import { h } from './dom';
import { stop, type Role } from './speech';
import { READERS, canRun, loadReader, onReaders, ownVoice, readerSoon, readerState } from './voices';

/** How one of the game's own voices is coming along, in a few words. '' when this Chromebook's own voices are the ones reading. */
export function voiceNews(role: Role, who = READERS[role].name): string {
  if (!canRun() || !ownVoice(role)) return '';
  const { state, part, slow } = readerState(role);
  if (slow) return `${who} can’t keep up on this Chromebook, so its own voice reads.`;
  return state === 'ready' ? `✓ ${who} is ready.` : state === 'opening' ? `${who} is warming up.` : state === 'loading' ? (part > 0 ? `Getting ${who}: ${Math.min(99, Math.round(part * 100))} of 100 parts.` : `${who} is next in line.`)
    : state === 'failed' ? `${who} couldn’t get here. This Chromebook’s voice reads until next time.` : role === 'narrator' ? `Tap Try, and ${who} comes along. This Chromebook’s voice reads until then.` : `Tap Try, and ${who} comes along. ${READERS.narrator.name} reads until then.`;
}

let asked = 0;
/** Hear a voice. One of the game's own is worth waiting for: until it's here, nothing stands in for it. `still`: the place that asked is on screen. */
export async function hear(role: Role, speak: () => void, still: () => boolean): Promise<void> {
  const mine = ++asked;
  stop();
  loadReader(role);
  await readerSoon(role, 180000);
  if (mine === asked && still()) speak();
}

export const HELLO = 'Hello! This is how I sound. Let’s grow our realm.';

/** What should people call this ruler? */
export function titleRow(now: Title | '', pick: (t: Title) => void): HTMLElement {
  return h('div', { class: 'field tvrow' }, h('span', null, 'What should people call you?'),
    h('div', { class: 'titles tvpills', role: 'group', 'aria-label': 'Title' }, ...TITLES.map((t) => h('button', { type: 'button', class: `pill ${now === t ? 'on' : ''}`, 'data-title': t, 'aria-pressed': String(now === t), on: { click: () => pick(t) } }, t))));
}
/** A tap picks a voice and plays it. `speak`: the ruler says hello in it. While one of the game's own is on its way, the line under the buttons says how far along it is. */
export function voiceRow(now: RulerVoice | '', pick: (v: RulerVoice) => void, speak: (role: Role) => void): HTMLElement {
  const of = (v: RulerVoice | '') => VOICES.find((x) => x.id === v), news = h('small', { class: 'tvnews', role: 'status' });
  const tell = () => { const v = of(now), said = v ? voiceNews(v.role, v.name) : ''; news.textContent = /^✓|^Tap/.test(said) ? '' : said; };
  const el = h('div', { class: 'field tvrow' }, h('span', null, 'How do you sound? ', h('i', null, 'Tap one to hear it.')),
    h('div', { class: 'titles tvpills', role: 'group', 'aria-label': 'Voice' }, ...VOICES.map((v) => h('button', { type: 'button', class: `pill ${now === v.id ? 'on' : ''}`, 'data-voice': v.id, 'aria-pressed': String(now === v.id), on: { click: () => { pick(v.id); void hear(v.role, () => speak(v.role), () => !!document.querySelector(`.tvpills [data-voice="${v.id}"].on`)); } } }, `🔊 ${v.name}`))), news);
  tell();
  const done = onReaders(() => { if (el.isConnected || !seen) tell(); else done(); });
  let seen = false; requestAnimationFrame(() => { seen = true; });
  return el;
}
