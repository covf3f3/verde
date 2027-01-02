/**
 * Verde · Your realm: the ruler and their talents, everyone who lives there, a button to each town, and where things stand with the other rulers
 * (M4e, overview.ts) [Sean 12/30, 1:48 PM]. It opens from the ruler's picture at the top left, on every screen.
 *
 * Totals show, and a tap works them out (why.ts). The towns are in a box that scrolls, because that list grows with the realm.
 */
import { art, mapThings, portrait, rivalPortrait, type Portrait } from './art';
import { PEOPLES, TALENTS, VOICES, voiceOf, type RulerChoice } from './data';
import { HELLO, titleRow, voiceRow } from './callme';
import { h } from './dom';
import { unpictured } from './speech';
import { emblem, screen, speaker } from './ui';
import { icon } from './icons';
import { isOpen } from './opens';
import { townRank, type Realm } from './realm';
import { rulerWithTitle } from './rewards';
import { metRivals, type RivalId } from './rivals';
import { citizensSum, rulerName, soldiersIn, standing, talentWork, townRow, trustLine } from './overview';
import { RIVALS } from './rivals';
import { townThing } from './scenes';
import { whyLine } from './why';

/** `call`: the student wants another title, or another voice (M5h). */
export interface RealmCtx { realm: () => Realm; ruler: () => RulerChoice; call: (x: Partial<Pick<RulerChoice, 'title' | 'voice'>>) => void; hud: () => HTMLElement; bottom: (tip: string, ...b: (HTMLElement | null)[]) => HTMLElement; goTown: (i: number) => void; visit: (id: RivalId) => void; toMap: () => void; gear: HTMLElement | null }
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
let shownFace: Portrait | null = null;

export function realmScreen(ctx: RealmCtx, calling = false): void { // calling: the title and the voice are out to change, where the talents were
  const r = ctx.realm(), ruler = ctx.ruler(), name = rulerWithTitle(ruler.title, ruler.name, r.title), people = PEOPLES.find((p) => p.id === ruler.people)!;
  const talents = ruler.talents.map((id) => TALENTS.find((t) => t.id === id)).filter((t): t is (typeof TALENTS)[number] => !!t);
  const towns = r.towns.map((_, i) => townRow(r, i, ruler)), rulers = metRivals(r), army = soldiersIn(r), things = mapThings();
  const read = () => [`${name} of ${ruler.realm}. ${people.name}. Day ${r.day}.`, 'Talents.', ...talents.map((t) => `${t.name}. ${unpictured(talentWork(t.id, r, ruler))}`),
    towns.length ? `${plural(r.towns.length, 'town', 'towns')}. Citizens: ${citizensSum(r)}.${army ? ` ${plural(army, 'soldier', 'soldiers')}.` : ''}` : 'Your first town is still a Seedling.',
    ...towns.map((t) => `${t.name}, a ${t.title}, with ${plural(t.citizens, 'citizen', 'citizens')}${t.guard ? ` and ${plural(t.guard, 'guard', 'guards')}` : ''}. ${t.now}.`),
    ...(rulers.length ? ['Other rulers.', ...rulers.map((v) => `${rulerName(v)}. ${standing(r, v).words}. Trust: ${unpictured(trustLine(v)).replace(' ·', ',')}.`)] : [])].join(' ');

  const talentRow = (t: (typeof talents)[number]) => {
    const src = art().talents?.[t.id];
    return h('div', { class: 'rtalent', 'data-talent': t.id }, h('span', { class: 'rticon', 'aria-hidden': 'true' }, src ? h('img', { src, alt: '', draggable: 'false' }) : t.icon), h('div', null, h('b', null, t.name), whyLine('p', talentWork(t.id, r, ruler))));
  };
  const townButton = (t: (typeof towns)[number]) => {
    const pic = things?.[townThing(things, t.people, townRank(t.citizens)) ?? ''];
    return h('button', { class: 'rtown', type: 'button', 'data-town': String(t.i), 'aria-label': `Go to ${t.name}, a ${t.title} with ${plural(t.citizens, 'citizen', 'citizens')}. ${t.now}.`, on: { click: () => ctx.goTown(t.i) } },
      h('span', { class: 'rtpic', 'aria-hidden': 'true' }, pic ? h('img', { src: pic.src, alt: '', draggable: 'false' }) : emblem(t.people)),
      h('span', { class: 'rtsay' }, h('b', null, t.i === 0 && r.towns.length > 1 ? '👑 ' : '', t.name), h('small', null, `${t.icon} ${t.title} · 👥 ${t.citizens}${t.guard ? ` · 🛡️ ${t.guard}` : ''}${t.mood === 'gloomy' ? ' · 😟' : t.mood === 'joyful' ? ' · 🎉' : ''}`), h('small', { class: 'rtnow' }, t.now)));
  };
  const rulerButton = (v: (typeof rulers)[number]) => {
    const s = standing(r, v);
    return h('button', { class: `rruler ${s.id}`, type: 'button', 'data-ruler': v.id, 'aria-label': `Visit ${rulerName(v)}. ${s.words}.`, on: { click: () => ctx.visit(v.id) } }, rivalPortrait(RIVALS[v.id].portrait, 48, '').el,
      h('span', { class: 'rtsay' }, h('b', null, rulerName(v)), h('small', { class: 'rstand' }, `${s.icon} ${s.words}`), h('small', null, trustLine(v))));
  };
  const face = portrait(ruler.portrait, 92);
  shownFace = face;
  screen('play realmscreen', ctx.hud(),
    h('div', { class: 'realmpage' },
      h('aside', { class: 'rside' },
        h('div', { class: 'rhead2' }, face.el, h('div', null, h('h2', { class: name.length > 24 ? 'long' : '' }, name), h('p', { class: 'rof' }, emblem(ruler.people), `${ruler.realm} · ${people.name}`), calling ? null : h('button', { class: 'quiet tvopen', type: 'button', on: { click: () => realmScreen(ctx, true) } }, '✏️ Title and voice'))),
        ...(calling ? [titleRow(ruler.title, (title) => { ctx.call({ title }); realmScreen(ctx, true); }), voiceRow(VOICES.find((v) => v.role === voiceOf(ruler))!.id, (voice) => { ctx.call({ voice }); realmScreen(ctx, true); }, (role) => (shownFace ?? face).speak(HELLO, {}, role)),
          h('button', { class: 'go tvdone', type: 'button', on: { click: () => realmScreen(ctx) } }, '✓ Done')]
          : [h('h3', null, 'Talents', speaker(read, 'Read this page aloud')), ...talents.map(talentRow)])),
      h('div', { class: 'rmain' },
        h('div', { class: 'rtotals' }, towns.length ? whyLine('p', `👥 Citizens: ${citizensSum(r)}`) : h('p', null, '🌱 Your first town is still a Seedling.'), army ? h('p', null, `🛡️ ${plural(army, 'soldier', 'soldiers')}`) : null, h('p', null, icon('map', '🗺️'), ` Day ${r.day}`), ctx.gear),
        h('h3', null, towns.length === 1 ? 'Your town' : 'Your towns'),
        towns.length ? h('div', { class: `rtowns ${rulers.length ? '' : 'tall'}` }, ...towns.map(townButton)) : h('button', { class: 'go big', type: 'button', on: { click: ctx.toMap } }, '🌱 Go to your Seedling'),
        rulers.length ? h('h3', null, 'Other rulers') : isOpen(r, 'rivals') && (r.rivals ?? []).length ? h('p', { class: 'small rnobody' }, '🤝 You haven’t met another ruler yet.') : null,
        rulers.length ? h('div', { class: 'rrulers' }, ...rulers.map(rulerButton)) : null)),
    ctx.bottom(r.towns.length ? 'Tap a town to go there.' : 'Plant your Seedling, and your first town will be here.'));
}
