/** Verde · the panel behind every tapped number [Sean 12/21]: what adds to it, what drains it, and what that comes to (ledger.ts has the sums). */
import { armySize } from './army';
import { isOpen } from './opens';
import { realmTroops } from './realm';
import { h } from './dom';
import { mathText } from './fracs';
import { speaker } from './ui';
import { lastChange } from './moment';
import { noteOpened } from './why';
import type { RulerChoice } from './data';
import type { Realm } from './realm';
import { detail, detailWords, partLine, totalLine, type Detail, type Topic } from './ledger';

/** What there is to look into: magic and the army only once they're part of the game (M2q). */
const TABS: [Topic, string, string][] = [['gold', '🪙', 'Gold'], ['food', '🍞', 'Food'], ['wood', '🪵', 'Wood'], ['stone', '🪨', 'Stone'], ['mana', '🔮', 'Mana'], ['army', '⚔️', 'Army'], ['insight', '👁️', 'Insight']];

/** Open the panel on a topic, over whatever screen is up; tapping the same number again closes it. `more`: something to do about it, under the numbers (BB's festival, under a town's mood). */
export function toggleDetail(r: () => Realm, ruler: RulerChoice, topic: Topic, town = 0, more?: () => HTMLElement | null): void {
  const open = document.querySelector<HTMLElement>('.details');
  open?.remove();
  document.querySelector('.soundpop')?.remove();
  if (open?.dataset.topic === topic) return;
  noteOpened();
  const show = (t: Topic, focus = false): void => {
    const d = detail(r(), ruler, t, town);
    const side = (x: Detail['up'], cls: 'up' | 'down') => h('div', { class: `dside ${cls}` },
      h('h4', null, `${t === 'mood' ? (cls === 'up' ? '🎵' : '👥') : cls === 'up' ? '▲' : t === 'work' ? '🌙' : t === 'insight' ? '🤝' : '▼'} ${x.title}`),
      ...(x.sum.parts.length ? x.sum.parts.map((p) => { const [a, b] = partLine(p); return h('p', { class: 'dpart' }, h('span', null, ...mathText(a)), h('b', null, b)); }) : [h('p', { class: 'dnone' }, x.none)]),
      totalLine(x.sum) ? h('p', { class: 'dtotal' }, totalLine(x.sum)) : null);
    pop.dataset.topic = t;
    pop.replaceChildren(
      h('div', { class: 'dtabs', role: 'group', 'aria-label': 'What to look into' }, ...TABS.filter(([k]) => (k !== 'insight' || isOpen(r(), 'insight')) && (k !== 'mana' || isOpen(r(), 'lore')) && (k !== 'army' || isOpen(r(), 'battles') || armySize(realmTroops(r())) > 0)).map(([k, icon, name]) => h('button', { class: `quiet dtab ${k === t ? 'on' : ''}`, type: 'button', 'aria-pressed': String(k === t), on: { click: () => show(k, true) } }, `${icon} ${name}`)),
        h('button', { class: 'quiet close', type: 'button', 'aria-label': 'Close', on: { click: () => pop.remove() } }, '✕')),
      h('div', { class: 'dhead' }, h('b', null, `${d.icon} ${d.name}${d.now ? `: ${d.now}` : ''}`), speaker(() => detailWords(detail(r(), ruler, t, town)), 'Read this aloud')),
      h('div', { class: 'dbody', tabindex: '0', role: 'region', 'aria-label': `How the ${d.name.toLowerCase()} adds up` }, side(d.up, 'up'), d.down ? side(d.down, 'down') : null),
      ...[...d.ends, lastChange(t, d.now ?? '')].filter(Boolean).map((l) => h('p', { class: 'dend' }, ...mathText(l))), ...[t === topic ? more?.() : null].filter((x): x is HTMLElement => !!x));
    if (focus) pop.querySelector<HTMLElement>('.dtab.on')?.focus();
  };
  const pop = h('div', { class: 'soundpop details', role: 'dialog', 'aria-label': 'How it adds up' });
  show(topic);
  document.querySelector('#stage .screen')?.append(pop);
}
