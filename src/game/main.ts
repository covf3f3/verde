/**
 * Verde · Milestone 1 · the title screen and ruler creation. The realm itself is city.ts.
 * Loaded by play/launch.js inside the Apps Script launcher; the student's account is parent.VERDE_ACCOUNT.
 */
import { h, svg } from './dom';
import { portrait, unitFrame } from './art';
import { englishVoices, genderOf, getReady, onVoicesChanged, pickVoice, rememberVoice, savedVoice, say, voices, type Role } from './speech';
import { READERS, canRun, expectReader, loadReader, onReaders, ownVoice, readerSoon, readerState, setOwnVoice } from './voices';
import { LEAVES, PEOPLES, PICKS, RULERS, TALENTS, choiceProblems, fullName, type PeopleId, type Ruler, type RulerChoice, type TalentId, type Title } from './data';
import { NAME_MAX, REALM_MAX, cleanName, nameBlocked, rollName, rollRealm } from './names';
import { SLOTS, labelOf, toCode, type SaveData, type Slot, type SlotInfo } from './save';
import { staff } from './emblems';
import { emblem, saves, screen, speaker, stage, testHook } from './ui';
import { newRealm, realmProblem } from './realm';
import { hasMath, joined, planted as withMath, recordOf, type MathRecord } from './player';
import { playRealm } from './city';
import { askToJoin } from './classview';
import { newGuide, playedBefore } from './guide';
import { playCut } from './lore';
import { SCENES, type SceneId } from './popup';
import { fightScreen, type FightCtx } from './fightview';
import { arenaGames } from './arena';
import { startFight, type FightMagic, type Gate, type RivalRuler, type Skill } from './fight';
import { fieldFor, type Field } from './fields';
import { TRAINS, type Monster, type Slots, type UnitId } from './army';
import { hornToot, setSoundOn, soundOn } from './sound';
import { playMusic } from './music';
import { soundControls } from './soundpanel';
import { CREDITS, creditsWords } from './credits';
import { sparkleLayer } from './sparkles';
import { art } from './art';
import { nameIcons } from './icons';
import { loadHexArt } from './mapground';
import { setToday } from '../math/skills';

/* ---------------------------------------------------------------- the title screen */

async function title(note = ''): Promise<void> {
  playMusic('title'); // the choir, for the title screen and making a ruler [Sean 12/18]
  screen('title', h('div', { class: 'loading' }, '🌱 Opening your realms…'));
  if (await askToJoin(() => void title(note))) return; // from a class's link in Google Classroom (M4a)
  const realms = await saves.list();
  const full = realms.length >= SLOTS.length;
  const intro = realms.length ? 'Welcome back to Verde. Continue a realm, or plant a new one.' : 'Welcome to Verde. Plant your first realm.';
  const rows = realms.map((r) => h('div', { class: 'realm' },
    h('button', { class: 'go realmgo', type: 'button', on: { click: () => void open(r.slot) } },
      r.portrait ? portrait(r.portrait, 42).el : h('span', { class: 'crown' }, '👑'),
      h('span', { class: 'rl' }, h('b', null, '▶ ', r.label),
        h('small', null, [r.where.includes('device') ? '💻 Saved on this Chromebook' : '', r.where.includes('account') ? '👤 Saved in your account' : ''].filter(Boolean).join('   ')))),
    h('button', { class: 'quiet', type: 'button', on: { click: () => confirmRemove(r) } }, '🗑 Remove')));
  // The painted title screen [Sean 12/19]: the art carries the VERDE title, so the page's own title is for read-aloud tools only,
  // and everything live (welcome, realms, actions) sits inside the painting's green panel.
  const el = screen(`title home ${art().title ? 'painted' : ''}`,
    h('h1', { class: 'srOnly' }, 'Verde'),
    h('div', { class: 'titlepanel' },
      h('div', { class: 'tphead' }, h('p', { class: 'lead' }, intro), speaker(() => intro)),
      note ? h('p', { class: 'note', role: 'status' }, note) : null,
      h('div', { class: 'realms' }, ...rows),
      h('div', { class: 'actions' },
        h('button', { class: 'go big', type: 'button', disabled: full, on: { click: () => create() } }, '🌱 Plant a new realm'),
        h('button', { class: 'quiet', type: 'button', on: { click: () => void codes() } }, '📋 Save codes'),
        h('button', { class: 'quiet', type: 'button', on: { click: () => voicePanel() } }, '🔊 Voices'),
        h('button', { class: 'quiet', type: 'button', on: { click: () => creditsPage() } }, '📜 Credits')),
      full ? h('p', { class: 'note' }, 'Three realms are growing. Remove one to plant another.') : null));
  sparkleLayer(el, { title: true });
  // The practice arena, for the student's newest realm, once they've met a game to practice (M5) [Sean 12/31: "Sometimes they might just have 5 minutes"].
  if (realms.length) void newest(realms).then((d) => {
    if (!d?.realm || !el.isConnected || !arenaGames(d.realm).length) return;
    el.querySelector('.actions')?.insertBefore(h('button', { class: 'quiet arenabtn', type: 'button', title: `Practice with ${fullName(d.ruler)}`, on: { click: () => void open(d.slot as Slot, true) } }, '🏟️ Practice'), el.querySelector('.actions')!.children[1]);
  });
}
/** The realm played last. */
async function newest(realms: SlotInfo[]): Promise<SaveData | null> {
  const all = (await Promise.all(realms.map((r) => saves.load(r.slot)))).filter((d): d is SaveData => !!d);
  return all.sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;
}

function confirmRemove(r: SlotInfo): void {
  const line = `Remove ${r.label}? This can't be undone. Your math steps stay with you.`;
  const el = screen(`title confirm ${art().title ? 'painted' : ''}`,
    h('div', { class: 'titlepanel' },
      h('h2', null, '🗑 Remove a realm', speaker(() => line)),
      h('p', { class: 'lead' }, line),
      h('div', { class: 'actions' },
        h('button', { class: 'go big', type: 'button', on: { click: () => void title() } }, '🌱 Keep it'),
        h('button', { class: 'danger', type: 'button', on: { click: async () => { await saves.remove(r.slot); void title(`${r.label} was removed.`); } } }, '🗑 Remove'))));
  sparkleLayer(el);
}

async function open(slot: Slot, arena = false): Promise<void> {
  const [d, rec] = await Promise.all([saves.load(slot), saves.player()]);
  if (!d) { void title('That realm could not be opened. Try again in a moment.'); return; }
  const kept = d.realm, was = kept ?? newRealm(d.ruler, d.createdAt, newGuide()); // none: planted before the city was built
  const now = joined(was, rec, Date.now()); // the student's newest math, wherever they last played (M3t)
  d.realm = now === was || !realmProblem(now) ? now : was;
  if (d.realm !== kept) await saves.save(d);
  playRealm(d, { toTitle: (note) => void title(note), welcome: !arena, arena });
}

/** The math a new realm starts with (M3t). With no shared copy yet, the newest realm from before then hands its own over. */
async function mathToBring(): Promise<MathRecord | null | undefined> {
  const rec = await saves.player();
  if (rec !== null) return rec;
  for (const r of await saves.list()) {
    const d = await saves.load(r.slot);
    if (!d?.realm || d.realm.demo || d.realm.math?.id || !hasMath(d.realm)) continue;
    d.realm = joined(d.realm, null, Date.now());
    await saves.save(d);
    return recordOf(d.realm);
  }
  return null;
}

/* ---------------------------------------------------------------- save codes */

async function codes(): Promise<void> {
  const realms = await saves.list();
  const list = h('div', { class: 'codes' });
  for (const r of realms) {
    const d = await saves.load(r.slot);
    if (!d) continue;
    const box = h('textarea', { readonly: true, rows: 2, 'aria-label': `Save code for ${r.label}` });
    box.value = await toCode(d);
    const done = h('span', { class: 'note', role: 'status' });
    list.append(h('div', { class: 'code' }, h('b', null, r.label),
      box, h('button', { class: 'quiet', type: 'button', on: { click: () => {
        box.focus(); box.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch { ok = false; }
        done.textContent = ok ? ' ✓ Copied. Paste it somewhere safe, like a Google Doc.' : ' Press Ctrl+C to copy it.';
      } } }, '📋 Copy'), done));
  }
  const paste = h('textarea', { rows: 2, placeholder: 'Paste a save code here', 'aria-label': 'Paste a save code' });
  const result = h('p', { class: 'note', role: 'status' });
  const intro = 'A save code is a backup of a realm. Copy it and keep it somewhere safe. Paste one here to bring a realm back.';
  sparkleLayer(screen('title savecodes',
    h('h2', null, '📋 Save codes', speaker(() => intro)),
    h('p', { class: 'lead' }, intro),
    list,
    h('div', { class: 'code' }, h('b', null, 'Bring back a realm'), paste,
      h('button', { class: 'go', type: 'button', on: { click: async () => {
        const d = await saves.importCode(paste.value);
        result.textContent = d ? `✓ ${labelOf(d)} is back.` : '⚠ That code didn’t work. Check that you copied all of it.';
      } } }, '⬇ Load')),
    result,
    h('div', { class: 'actions' }, h('button', { class: 'quiet', type: 'button', on: { click: () => void title() } }, '🏠 Back to the title'))));
}

/* ---------------------------------------------------------------- voices */

const SAMPLE: Record<Role, string> = {
  narrator: 'Welcome to Verde. This voice reads the words on the screen.',
  King: 'I am the King of Mossmere, and this is my voice.',
  Queen: 'I am the Queen of Mossmere, and this is my voice.',
};

const OWN = 'verde';
/** A few words about one of the game's own voices, for the panel. */
function voiceNews(role: Role): string {
  if (!canRun() || !ownVoice(role)) return '';
  const { state, part, slow } = readerState(role), who = READERS[role].name;
  if (slow) return `${who} can’t keep up on this Chromebook, so its own voice reads.`;
  return state === 'ready' ? `✓ ${who} is ready.` : state === 'opening' ? `${who} is warming up.` : state === 'loading' ? (part > 0 ? `Getting ${who}: ${Math.min(99, Math.round(part * 100))} of 100 parts.` : `${who} is next in line.`)
    : state === 'failed' ? `${who} couldn’t get here. This Chromebook’s voice reads until next time.` : role === 'narrator' ? `Tap Try, and ${who} comes along. This Chromebook’s voice reads until then.` : `Tap Try, and ${who} comes along. ${READERS.narrator.name} reads until then.`;
}

/** Hear a voice. One of the game's own is worth waiting for: until it's here, nothing stands in for it. */
async function tryIt(role: Role): Promise<void> {
  const mine = ++asked;
  loadReader(role);
  await readerSoon(role, 180000);
  if (mine === asked && document.querySelector('.voicepanel')) say(SAMPLE[role], {}, role);
}
let asked = 0;

function voicePanel(): void {
  const intro = 'Choose the voices, sounds and music on this Chromebook. Kings and queens speak in their own voices.';
  const rows = h('div', { class: 'voices' });
  const fill = () => {
    const list = englishVoices();
    rows.replaceChildren(...(['narrator', 'King', 'Queen'] as Role[]).map((role) => {
      const best = pickVoice(voices(), role).voice?.name || '';
      const sel = h('select', { id: `voice-${role}`, 'aria-label': `${role === 'narrator' ? 'Reader' : role} voice` },
        ...(canRun() ? [h('option', { value: OWN }, `${READERS[role].name}, Verde’s ${role === 'narrator' ? 'reader' : role.toLowerCase()}`)] : []),
        h('option', { value: '' }, `This Chromebook’s best voice${best ? ` (${best.replace(/^Android Speech Services by Google /, '')})` : ''}`),
        ...list.map((v) => h('option', { value: v.name }, `${v.name.replace(/^Android Speech Services by Google /, '')}${genderOf(v) ? ` · ${genderOf(v)}` : ''}`)));
      sel.value = canRun() && ownVoice(role) ? OWN : savedVoice(role);
      sel.addEventListener('change', () => { setOwnVoice(role, sel.value === OWN); if (sel.value !== OWN) rememberVoice(role, sel.value); loadReader(role); });
      return h('div', { class: 'voice' }, h('b', null, role === 'narrator' ? '📖 Reader' : `👑 ${role}s`), h('div', { class: 'voicepick' }, sel, h('small', { class: 'voicestate', 'data-role': role })),
        h('button', { class: 'quiet', type: 'button', on: { click: () => void tryIt(role) } }, '🔊 Try'));
    }));
    if (!list.length) rows.append(h('p', { class: 'note' }, 'No voices yet. They can take a moment to load.'));
    const on = soundOn();
    const pill = (value: boolean, label: string) => h('button', { type: 'button', class: `pill ${on === value ? 'on' : ''}`, 'aria-pressed': String(on === value), on: { click: () => { setSoundOn(value); fill(); } } }, label);
    rows.append(h('div', { class: 'voice' }, h('b', null, '🎺 Sounds'), h('div', { class: 'titles' }, pill(true, '🔔 On'), pill(false, '🔕 Off')),
      h('button', { class: 'quiet', type: 'button', on: { click: () => hornToot() } }, '🔊 Try')));
    rows.append(soundControls({ rows: true })); // who made them is on the Credits page
  };
  /** How far along each of the game's own voices is: downloading, opening or ready. */
  const tell = () => { for (const e of Array.from(rows.querySelectorAll<HTMLElement>('.voicestate'))) { const role = e.dataset.role as Role, now = voiceNews(role); if (e.textContent !== now) e.textContent = now; } };
  fill(); tell();
  onVoicesChanged(() => { fill(); tell(); });
  const done = onReaders(() => { if (rows.isConnected) tell(); else done(); });
  loadReader('narrator'); // the panel is where somebody would look for them
  sparkleLayer(screen('title voicepanel',
    h('h2', null, '🔊 Voices', speaker(() => intro)),
    h('p', { class: 'lead' }, intro),
    rows,
    h('div', { class: 'actions' }, h('button', { class: 'go', type: 'button', on: { click: () => void title() } }, '🏠 Back to the title'))));
}

/* ---------------------------------------------------------------- the credits [Sean 12/19] */

function creditsPage(): void {
  const licenses = ((window as unknown as { VERDE_ART?: { licenses?: Record<string, string> } }).VERDE_ART?.licenses) ?? {};
  const NOTICE: [string, string][] = [['andika', 'Andika, by SIL International'], ['caveat', 'Caveat, by The Caveat Project Authors'], ['brush', 'Caveat Brush, by Google'], ['readium', 'The speech voice list, by the Readium Foundation']];
  sparkleLayer(screen('title creditspage',
    h('h2', null, '📜 Credits', speaker(() => creditsWords(), 'Read the credits aloud')),
    h('div', { class: 'crdbox', tabindex: '0', role: 'region', 'aria-label': 'Credits' },
      h('div', { class: 'crdcols' }, ...CREDITS.map((sec) => h('section', { class: 'crdsec' },
        h('h3', null, `${sec.icon} ${sec.title}`),
        ...sec.lines.map((l) => h('p', { class: 'crdline' }, h('b', null, l.who), ' ', l.what))))),
      h('details', { class: 'crdlic' }, h('summary', null, '📜 License notices'),
        ...NOTICE.filter(([k]) => licenses[k]).map(([k, name]) => h('div', null, h('b', null, name), h('pre', null, licenses[k]))))),
    h('div', { class: 'actions' }, h('button', { class: 'go', type: 'button', on: { click: () => void title() } }, '🏠 Back to the title'))));
}

/* ---------------------------------------------------------------- ruler creation */

interface Draft { portrait: string; title: Title; titleTouched: boolean; name: string; realm: string; people: PeopleId | ''; talents: TalentId[] }

/** Who stands in front of each people's town on their card: their first three kinds of soldier. */
const UNITS_SHOWN: Record<PeopleId, UnitId[]> = { hive: TRAINS.hive.slice(0, 3), bramble: TRAINS.bramble.slice(0, 3) };
/** A talent's painted leaf (tools/art/process_icons.py), or its little picture. */
const leafOf = (id: TalentId, cls = 'tleaf'): HTMLElement => { const src = art().talents?.[id]; return src ? h('img', { class: cls, src, alt: '', draggable: 'false' }) : h('span', { class: 'ticon' }, iconOf(id)); };
/** The student's staff: a leaf at the end of each of its three branches for each talent they've picked, and an empty one for each still to come. */
function staffPic(talents: TalentId[]): Element {
  const t = art().talents;
  if (!t?.staff) return svg(staff(talents.map(iconOf)));
  return h('div', { class: 'staffpic', 'aria-hidden': 'true' }, h('img', { class: 'wood', src: t.staff, alt: '', draggable: 'false' }),
    ...[0, 1, 2].map((k) => (talents[k] ? leafOf(talents[k], `leaf l${k} ${k === talents.length - 1 ? 'new' : ''}`)
      : h('span', { class: `leaf empty l${k}` }, svg('<svg viewBox="0 0 80 100"><path d="M40 96C40 88 34 84 24 78 6 68 4 44 14 30 22 18 34 12 40 4 46 12 58 18 66 30 76 44 74 68 56 78 46 84 40 88 40 96Z" fill="#0b1f1277" stroke="#bfe8b0" stroke-width="3" stroke-dasharray="8 6"/></svg>')))));
}
const iconOf = (id: TalentId): string => TALENTS.find((t) => t.id === id)!.icon;
const STEPS = ['Ruler', 'Names', 'People', 'Talents', 'Ready'];
/** On the last step, once the student has done some math in any realm (M3t). */
const COMES = '🌱 Your math steps and statues come with you.';

function create(): void {
  playMusic('title');
  let greeted = false, played = false, all = false; // another realm is growing, so this student may want everything open from day 1 (M2q)
  let bring: MathRecord | null | undefined; // the student's own math comes along to the new realm (M3t)
  void Promise.all([saves.list(), mathToBring()]).then(([xs, rec]) => { bring = rec; played = xs.length > 0 || !!rec; if (step === STEPS.length - 1) render(); });
  const first = RULERS[Math.floor(Math.random() * RULERS.length)];
  const d: Draft = { portrait: first.id, title: first.title, titleTouched: false, name: '', realm: '', people: '', talents: [] };
  let step = 0;
  let flash = '';

  const rulerOf = () => RULERS.find((r) => r.id === d.portrait)!;
  const canNext = (): boolean => [
    true,
    !!d.name.trim() && !!d.realm.trim() && !nameBlocked(d.name) && !nameBlocked(d.realm),
    !!d.people,
    d.talents.length === LEAVES,
    true,
  ][step];

  const go = (n: number) => { step = n; flash = ''; greeted = false; if (n) loadReader(d.title); render(); };

  function frame(heading: string, line: string, body: Node, nextLabel = 'Next ▶'): void {
    const nav = h('footer', null,
      h('button', { class: 'quiet big', type: 'button', on: { click: () => (step ? go(step - 1) : void title()) } }, step ? '◀ Back' : '🏠 Title'),
      h('nav', { class: 'steps', 'aria-label': 'Steps' }, ...STEPS.map((s, i) => h('span', { class: i === step ? 'on' : i < step ? 'done' : '' }, `${i < step ? '✓' : i + 1} ${s}`))),
      step < STEPS.length - 1 ? h('button', { class: 'go big', type: 'button', disabled: !canNext(), on: { click: () => go(step + 1) } }, nextLabel) : h('span', { class: 'nonext' }));
    const el = screen(`create step${step}`,
      h('div', { class: 'head' }, h('h2', null, heading), h('p', { class: 'lead' }, line), speaker(() => `${heading}. ${line}`)),
      h('div', { class: 'crbody' }, body),
      nav);
    sparkleLayer(el); // cursor sparkles while making a ruler [Sean 12/19]
  }
  /** A new face brings its title, and a rival's brings their name, unless the student has written their own. */
  const pick = (r: Ruler) => {
    const was = rulerOf().name;
    d.portrait = r.id;
    if (!d.titleTouched) d.title = r.title;
    if (!d.name || d.name === was) d.name = r.name ?? '';
    render();
  };

  function render(): void {
    if (step === 0) {
      const big = portrait(d.portrait, 356, 'big');
      const grid = h('div', { class: 'gallery' }, ...RULERS.map((r) => h('button', {
        class: `thumb ${r.id === d.portrait ? 'on' : ''}`, type: 'button', 'aria-label': `Ruler from ${r.scene}`, 'aria-pressed': String(r.id === d.portrait),
        on: { click: () => pick(r) },
      }, portrait(r.id, 112).el, r.id === d.portrait ? h('span', { class: 'tick' }, '✓') : null)));
      frame('Choose your ruler', 'Tap a portrait to pick it.', h('div', { class: 'row' }, h('div', { class: 'side' }, big.el, h('p', { class: 'scene' }, `From ${rulerOf().scene}`)), grid));
      return;
    }
    if (step === 1) {
      const preview = h('p', { class: 'fullname' });
      const warn = h('p', { class: 'warn', role: 'status' });
      const update = () => {
        preview.textContent = d.name && d.realm ? fullName({ title: d.title, name: d.name.trim(), realm: d.realm.trim() }) : `${d.title} … of …`;
        const bad = nameBlocked(d.name) || nameBlocked(d.realm);
        warn.textContent = bad ? '⚠ Let’s choose a different name.' : '';
        const next = stage.querySelector<HTMLButtonElement>('footer .go');
        if (next) next.disabled = !canNext();
      };
      const field = (label: string, key: 'name' | 'realm', max: number, roll: () => string) => {
        const input = h('input', { type: 'text', maxlength: max, autocomplete: 'off', spellcheck: 'false', 'aria-label': label, id: `f-${key}` });
        input.value = d[key];
        input.addEventListener('input', () => { const c = cleanName(input.value, max); if (c !== input.value) input.value = c; d[key] = c; update(); });
        return h('label', { class: 'field' }, h('span', null, label),
          h('span', { class: 'line' }, input, h('button', { class: 'quiet dice', type: 'button', title: 'Roll a plant name', 'aria-label': `Roll a ${key === 'name' ? 'ruler' : 'realm'} name`, on: { click: () => { input.value = d[key] = roll(); update(); } } }, '🎲')));
      };
      const titles = h('div', { class: 'titles', role: 'group', 'aria-label': 'Title' }, ...(['King', 'Queen'] as Title[]).map((t) => h('button', {
        type: 'button', class: `pill ${d.title === t ? 'on' : ''}`, 'aria-pressed': String(d.title === t), on: { click: () => { d.title = t; d.titleTouched = true; render(); } },
      }, '👑 ', t)));
      const body = h('div', { class: 'row' }, h('div', { class: 'side' }, portrait(d.portrait, 356, 'big').el),
        h('div', { class: 'form' }, titles, field('Ruler’s name', 'name', NAME_MAX, rollName), field('Realm’s name', 'realm', REALM_MAX, rollRealm),
          h('div', { class: 'previewline' }, preview, speaker(() => preview.textContent || '')), warn));
      frame('Name your ruler and realm', 'Type names, or tap the dice for a plant name.', body);
      update();
      return;
    }
    if (step === 2) {
      const cards = PEOPLES.map((p) => {
        const town = art().towns?.[p.id], who = UNITS_SHOWN[p.id].map((u) => unitFrame(u, 'stand')?.src).filter((x): x is string => !!x);
        return h('div', { class: 'cardwrap' },
          h('button', { type: 'button', class: `people ${d.people === p.id ? 'on' : ''}`, 'aria-pressed': String(d.people === p.id), on: { click: () => { d.people = p.id; render(); } } },
            h('span', { class: `peoplepic ${p.id}`, style: town ? `background-image:url("${town}")` : '', 'aria-hidden': 'true' }, ...who.map((src) => h('img', { src, alt: '', draggable: 'false' }))),
            h('span', { class: 'peoplehead' }, emblem(p.id), h('b', null, p.name), h('i', null, p.short)), h('span', { class: 'peopletext' }, p.text), d.people === p.id ? h('em', null, '✓ Chosen') : null),
          speaker(() => `${p.name}. ${p.text}`));
      });
      frame('Choose your people', 'The Hive or the Bramble?', h('div', { class: 'peoples' }, ...cards));
      return;
    }
    if (step === 3) {
      const toggle = (id: TalentId) => {
        if (d.talents.includes(id)) d.talents = d.talents.filter((t) => t !== id);
        else if (d.talents.length < LEAVES) d.talents = [...d.talents, id];
        else { flash = 'All three leaves are grown. Tap a chosen talent to swap it out.'; }
        render();
        flash = '';
      };
      const cards = PICKS.map((t) => {
        const on = d.talents.includes(t.id);
        return h('div', { class: 'cardwrap' },
          h('button', { type: 'button', class: `talent ${on ? 'on' : ''}`, 'aria-pressed': String(on), on: { click: () => toggle(t.id) } },
            leafOf(t.id), h('b', null, t.name), h('span', { class: 'ttext' }, t.text), on ? h('span', { class: 'tick' }, '✓') : null),
          speaker(() => `${t.name}. ${t.text}`));
      });
      const left = h('div', { class: 'staffside' }, staffPic(d.talents),
        flash ? h('p', { class: 'flash', role: 'status' }, flash) : h('p', { class: 'count' }, `${d.talents.length} of ${LEAVES} leaves grown`),
        h('button', { class: 'quiet', type: 'button', on: { click: () => { d.talents = [...rulerOf().suggested]; render(); } } }, '🌟 This ruler’s picks'));
      frame('Grow your talents', 'Your staff has three leaves. Each leaf is a talent. Pick three.',
        h('div', { class: 'row' }, left, h('div', { class: 'talents' }, ...cards)));
      return;
    }
    // step 4: ready
    const c: RulerChoice = { portrait: d.portrait, title: d.title, name: d.name.trim(), realm: d.realm.trim(), people: d.people as PeopleId, talents: d.talents };
    const people = PEOPLES.find((p) => p.id === c.people)!;
    const greet = `I am ${fullName(c)}! My people are ${people.name}. Let’s grow our realm.`;
    getReady(greet, c.title);
    const face = portrait(c.portrait, 356, 'big');
    const plant = h('button', { class: 'go big plant', type: 'button', on: { click: async () => {
      plant.disabled = true;
      plant.textContent = '🌱 Planting…';
      const slot = await freeSlot();
      if (!slot) { void title('Three realms are growing. Remove one to plant another.'); return; }
      const createdAt = Date.now(), math = await mathToBring();
      const island = (testHook()?.seed as number | undefined) ?? createdAt; // the end-to-end test picks its island
      const data: SaveData = { v: 1, seq: 0, slot, createdAt, savedAt: 0, ruler: c, day: 1, realm: withMath(newRealm(c, island, all || testHook()?.everything ? playedBefore() : newGuide()), math, createdAt) };
      await saves.save(data);
      const synced = await saves.flush();
      planted(data, synced);
    } } }, '🌱 Plant your realm');
    frame('Ready to plant', 'Check your ruler. Then plant your realm.',
      h('div', { class: 'row' }, h('div', { class: 'side' }, face.el, h('button', { class: 'quiet', type: 'button', on: { click: () => face.speak(greet, {}, c.title) } }, '🔊 Hear your ruler')),
        h('div', { class: 'summary' },
          h('p', { class: 'fullname' }, fullName(c)),
          h('p', { class: 'peopleline' }, emblem(c.people), people.name),
          h('div', { class: 'chips' }, ...c.talents.map((id) => h('span', { class: 'chip talentchip' }, leafOf(id), ' ', TALENTS.find((x) => x.id === id)!.name))),
          played ? h('div', { class: 'pace', role: 'group', 'aria-label': 'How your realm opens up' },
            h('button', { class: `pill ${all ? '' : 'on'}`, type: 'button', 'aria-pressed': String(!all), on: { click: () => { all = false; render(); } } }, '🌱 A little at a time'),
            h('button', { class: `pill ${all ? 'on' : ''}`, type: 'button', 'aria-pressed': String(all), on: { click: () => { all = true; render(); } } }, '⏩ I’ve played: open everything'),
            speaker(() => 'You have played before. Your new realm can open up a little at a time, or have everything open from day 1.', 'Read about how your realm opens up')) : null,
          bring && hasMath(bring.math) ? h('p', { class: 'mathcomes' }, COMES, speaker(() => COMES.slice(3), 'Read about your math steps')) : null,
          plant)));
    if (choiceProblems(c).length) { go(0); return; }
    if (!greeted) setTimeout(() => face.speak(greet, {}, c.title), 350);
    greeted = true;
  }

  render();
}

async function freeSlot(): Promise<Slot | null> {
  const used = new Set((await saves.list()).map((s) => s.slot));
  return SLOTS.find((s) => !used.has(s)) || null;
}

/* ---------------------------------------------------------------- planted */

function planted(d: SaveData, synced: boolean): void {
  const where = synced && saves.hasAccount ? 'Your realm is saved on this Chromebook and in your Google account.' : 'Your realm is saved on this Chromebook.';
  const lines = [`${d.ruler.realm} is planted.`, where, 'Your Seedling is waiting on the map. Walk it to a good spot and plant your first town.'];
  const face = portrait(d.ruler.portrait, 330, 'big');
  screen('planted',
    h('div', { class: 'row' }, h('div', { class: 'side' }, face.el),
      h('div', { class: 'summary' },
        h('h2', null, '🌱 ', lines[0], speaker(() => lines.join(' '))),
        h('p', { class: 'lead' }, lines[1]),
        h('p', { class: 'lead' }, lines[2]),
        h('button', { class: 'go big', type: 'button', on: { click: () => playRealm(d, { toTitle: (note) => void title(note) }) } }, '🗺️ Go to the map'))));
  setTimeout(() => face.speak(`${d.ruler.realm} is planted!`, {}, d.ruler.title), 300);
}

// The title painting backs every title screen and ruler creation (style.css, --titleart) [Sean 12/19].
if (art().title) document.documentElement.style.setProperty('--titleart', `url("${art().title!.bg}")`);
// Sean's icons and blank buttons, everywhere, and the greenhouse behind making a ruler (M3v) [Sean 12/28].
nameIcons(art());
if (art().title?.newruler) { document.documentElement.style.setProperty('--newruler', `url("${art().title!.newruler}")`); document.body.classList.add('arted'); }
// Sean's frame for pop-ups and ribbon for titles (style.css, body.framed) [Sean 12/21].
if (art().frame) {
  document.documentElement.style.setProperty('--panelframe', `url("${art().frame!.panel}")`);
  document.documentElement.style.setProperty('--ribbon', `url("${art().frame!.ribbon}")`);
  document.body.classList.add('framed');
}
if (testHook()?.today) setToday(String(testHook()!.today)); // the end-to-end test picks its day
void loadHexArt(); // the map's painted land, ready before anyone reaches the map
void title();
setTimeout(() => loadReader('narrator'), 3000); // Norman, once the title is up (M3x): from this Chromebook, or downloaded the first time

// Tests and tools/game/see_town.ts open a battle straight away, to look at it. Students never have this hook.
const hook = testHook();
if (hook) {
  hook.popup = (scene: SceneId) => playCut({ scene, kicker: '🌍 A spell over the whole world', name: 'The pop-up book', text: SCENES[scene].says, words: SCENES[scene].says }, () => location.reload());
  hook.battle = (o: { army: Slots; stand?: [number, number][]; rally?: boolean; skill?: Skill; luck?: { good: number; bad: number }; magic?: FightMagic; guard?: Slots; gate?: Gate; rival?: RivalRuler; portrait?: string; rhythm?: Omit<NonNullable<Parameters<typeof fightScreen>[0]['rhythm']>, 'save'> }, monster: Monster, field?: Field, guard?: FightCtx['guard'], siege?: FightCtx['siege']) => {
    const f = startFight({ seed: 77, army: o.army, monster, fights: () => true, rally: o.rally, skill: o.skill, magic: o.magic, guard: o.guard, gate: o.gate, rival: o.rival });
    fightScreen({ guard, siege, ...(o.rhythm ? { rhythm: { ...o.rhythm, save: (f) => { hook.facts = f; } } } : {}), ...(o.portrait ? { rival: { portrait: o.portrait } } : {}), start: { ...f, luck: o.luck ?? f.luck, ...(o.stand ? { fighters: f.fighters.map((x, i) => (o.stand![i] ? { ...x, x: o.stand![i][0], y: o.stand![i][1] } : x)) } : {}) }, foeName: 'the monsters', field: field ?? fieldFor(monster, 'grass'), done: () => undefined, canWait: true,
      ruler: { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'drillmaster', 'keen-eye'] } });
  };
}
