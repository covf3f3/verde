/* The kit page's own code: the game's real kit.ts, so what Sean hears is what plays (tools/sfx/kit_page.mjs). */
import { PICKS, TAKES, build, calm, echo, foeLands, foeStrike, hushKit, land, opHit, parry, pulse, step, strike, tap, thud, warmKit, type PartId } from '../../src/game/kit';
import { countCue, cue } from '../../src/game/sfx';

type Step = { at: number; do: () => void; lit?: number };
const $ = <T extends HTMLElement>(q: string) => document.querySelector(q) as T, eq = () => Array.from(document.querySelectorAll<HTMLElement>('#eq b'));
let timers: number[] = [];
const stop = () => { timers.forEach(clearTimeout); timers = []; hushKit(); document.querySelectorAll('.playing').forEach((x) => x.classList.remove('playing')); eq().forEach((b) => b.classList.remove('lit')); $('#says').textContent = ''; };
function run(steps: Step[], btn: HTMLElement, end: number): void {
  stop(); warmKit(); btn.classList.add('playing');
  for (const s of steps) timers.push(window.setTimeout(() => { s.do(); if (s.lit !== undefined) { const b = eq()[s.lit]; if (b) { b.classList.remove('lit'); void b.offsetWidth; b.classList.add('lit'); } } }, 120 + s.at));
  timers.push(window.setTimeout(() => btn.classList.remove('playing'), 120 + end));
}
const say = (t: string): Step['do'] => () => { $('#says').textContent = t; };
/** 2 × 6 = 12, said at talking speed: where its five beats fall, `ms` for a slow beat. */
const beats = (ms: number, from = 0) => { const u = ms * 0.7; return [0, u, 2 * u, 3 * u, 3 * u + Math.max(800, 2 * u)].map((t) => from + t); };
let op: '×' | '÷' = '×';
const say1 = (k: number) => (k % 2 ? op : 'num') as 'num' | '×' | '÷', DRUM = [0, 1, 2, 1, 1];
const show = (parts: string[]) => eq().forEach((b, k) => { b.textContent = parts[k]; });
const speed = () => Number($<HTMLInputElement>('input[name=speed]:checked').value);
/** The cricket plays it, and then the student does. `late`: how long after the beat the answer comes; `how`: what comes of it. */
function fact(how: 'on' | 'late' | 'wrong', late = 0): { steps: Step[]; end: number } {
  const ms = speed(), call = beats(ms, 200), due = beats(ms, call[4] + 1.3 * ms), steps: Step[] = [{ at: 0, do: say('The cricket shows it') }];
  call.forEach((t, k) => steps.push({ at: t, lit: k, do: () => { countCue(0); tap(0, k === 4 ? null : DRUM[k], say1(k)); } }));
  steps.push({ at: due[0] - 250, do: say('Now the student plays it') });
  due.slice(0, 4).forEach((t, k) => steps.push({ at: t, lit: k, do: () => { pulse(0); strike(DRUM[k], say1(k)); if (k === 3) build(due[4] - due[3], 'mine'); } }));
  const at = due[4] + late;
  if (how === 'late') steps.push({ at: due[4] + 500, do: say('Nobody has answered yet: it settles, and waits') });
  if (how === 'wrong') {
    steps.push({ at, do: () => { strike(0, 'num'); thud(); cue('flub'); say('A wrong number')(); } });
    const again = beats(ms, at + 1300); again.forEach((t, k) => steps.push({ at: t, lit: k, do: () => { if (!k) say('The fact goes by once more')(); echo(say1(k), k === 4, DRUM[k]); } }));
    return { steps, end: again[4] + 1200 };
  }
  steps.push({ at, lit: 4, do: () => { strike(1, 'num'); land(how === 'on'); cue(how === 'on' ? 'onbeat' : 'offbeat'); say(how === 'on' ? 'Right, on the beat' : 'Right, and late. It still lands')(); } });
  return { steps, end: at + 1500 };
}
/** They attack with 2 × 6, the student blocks, and hits back with another fact. */
function duel(): { steps: Step[]; end: number } {
  const ms = speed(), u = ms * 0.7, due = [0, u, 2 * u, 3 * u, 3 * u + 1400], back = due[4] + Math.ceil(2200 / u) * u, steps: Step[] = [{ at: 0, do: say('They attack with a fact') }];
  due.slice(0, 4).forEach((t, k) => steps.push({ at: t, lit: k, do: () => { foeStrike(k); if (k === 3) build(1400, 'foe'); } }));
  steps.push({ at: due[4], lit: 4, do: () => { strike(1, 'num'); parry(true); cue('onbeat'); say('Blocked! The charge for the riposte builds')(); build(back - due[4], 'big'); } });
  steps.push({ at: back, do: () => { strike(2, 'num'); land(true); cue('onbeat'); say('Riposte, on the beat')(); } });
  return { steps, end: back + 1500 };
}
/** What a hit's own equation sounds like, on the beats after it: 4 × 1.5, × 1.2, and then 21.0 − 7.2. */
function math(): { steps: Step[]; end: number } {
  const ms = speed();
  return { steps: [{ at: 0, do: () => { strike(1, 'num'); land(true); cue('onbeat'); say('The hit lands: 4 × 1.5 = 6.0')(); } }, { at: ms, do: () => { step(0, '×'); say('× 1.2 drops in: 7.2')(); } }, { at: 2 * ms, do: () => { step(1, '−'); say('And it comes off their health: 21.0 − 7.2 = 13.8')(); } }], end: 2 * ms + 1500 };
}
const PARTS: { id: PartId; name: string; what: string; takes: Record<string, string>; play: () => number }[] = [
  { id: 'numbers', name: 'Numbers', what: 'The three buttons, low to high', takes: { bongos: 'Bongos', toms: 'Toms', both: 'Bongos over a muted tom' }, play: () => { [0, 1, 2].forEach((d, k) => timers.push(window.setTimeout(() => strike(d, 'num'), 60 + k * 320))); return 1200; } },
  { id: 'plus', name: 'Plus', what: 'Whenever something is added', takes: { agogo: 'Two bells, going up', cowbell: 'Two cowbells, going up', triangle: 'Two triangles, going up' }, play: () => { [0, 1].forEach((k) => timers.push(window.setTimeout(() => opHit('+', 1), 60 + k * 620))); return 1400; } },
  { id: 'minus', name: 'Minus', what: 'Whenever something is taken away', takes: { guiro: 'A scrape (guiro)', cabasa: 'A short rub of beads', vibraslap: 'A rattle that dies away' }, play: () => { [0, 1].forEach((k) => timers.push(window.setTimeout(() => opHit('−', 1), 60 + k * 620))); return 1900; } },
  { id: 'split', name: 'Divided by', what: 'The ÷ and the = of a division fact', takes: { tambourine: 'Tambourine', sleighbells: 'Sleigh bells', shaker: 'Three quick shakes, all alike' }, play: () => { [0, 1].forEach((k) => timers.push(window.setTimeout(() => opHit('÷', 1), 60 + k * 620))); return 1500; } },
  { id: 'signs', name: 'Times', what: 'The × and the = of a multiplication fact', takes: { stick: 'Cross-stick', claves: 'Claves', shaker: 'Shaker' }, play: () => { [0, 1].forEach((k) => timers.push(window.setTimeout(() => strike(0, '×'), 60 + k * 380))); return 900; } },
  { id: 'cricket', name: 'The cricket', what: 'His sticks, with the chirp he already had', takes: { claves: 'Claves', stick: 'Cross-stick', bongos: 'Bongos, the same as the student’s' }, play: () => { [0, 1, 2].forEach((d, k) => timers.push(window.setTimeout(() => { countCue(0); tap(0, d, 'num'); }, 60 + k * 420))); return 1500; } },
  { id: 'charge', name: 'The charge', what: 'Builds to the beat, then settles if nobody has answered', takes: { roll: 'Snare roll', swell: 'Snare roll and a rising cymbal', toms: 'Low toms, louder and louder' }, play: () => { build(1400); timers.push(window.setTimeout(() => land(true), 1410)); return 2900; } },
  { id: 'answer', name: 'The right answer', what: 'On the beat, and then off it', takes: { crash: 'Kick, rimshot and a cymbal', flam: 'Kick, a double snare and a cymbal', toms: 'Two toms and a cymbal' }, play: () => { land(true); timers.push(window.setTimeout(() => land(false), 1300)); return 2600; } },
  { id: 'bright', name: 'On the beat', what: 'The bright one that rings on top of the answer', takes: { triangle: 'Triangle', bell: 'The bell of a cymbal', tree: 'A little run of bells' }, play: () => { land(true); return 1500; } },
  { id: 'foe', name: 'Their numbers', what: 'When the other side attacks, and its hit lands', takes: { toms: 'Muted toms', low: 'Open low toms', snare: 'A dry snare' }, play: () => { [0, 1, 2].forEach((k) => timers.push(window.setTimeout(() => foeStrike(k), 60 + k * 420))); timers.push(window.setTimeout(foeLands, 1500)); return 2400; } },
  { id: 'wrong', name: 'A wrong number', what: 'Soft and low, never a buzzer', takes: { thud: 'Muted toms', snare: 'A muted snare', sticks: 'Two sticks' }, play: () => { thud(); return 800; } },
];
const KEY = 'verde-kit-picks-2';
try { Object.assign(PICKS, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* a private window */ }
const words = () => PARTS.map((p) => `${p.name}: ${p.takes[PICKS[p.id] as string]}`).join('\n');
function draw(): void {
  $('#parts').replaceChildren(...PARTS.map((p) => {
    const card = document.createElement('div'); card.className = 'card'; card.innerHTML = `<h3>${p.name}</h3><p class="muted">${p.what}</p>`;
    for (const [i, id] of Object.keys(TAKES[p.id]).entries()) {
      const row = document.createElement('div'), on = PICKS[p.id] === id; row.className = `take${on ? ' mine' : ''}`;
      const play = document.createElement('button'), pick = document.createElement('button');
      play.textContent = `▶ ${'ABC'[i]}. ${p.takes[id]}`; play.className = 'hear'; pick.textContent = on ? '✓ My pick' : 'Pick'; pick.className = on ? 'pick on' : 'pick'; pick.setAttribute('aria-pressed', String(on));
      play.addEventListener('click', () => { stop(); warmKit(); const was = PICKS[p.id]; (PICKS as Record<string, string>)[p.id] = id; play.classList.add('playing'); const ms = p.play(); timers.push(window.setTimeout(() => { (PICKS as Record<string, string>)[p.id] = was as string; play.classList.remove('playing'); }, ms)); held = () => { (PICKS as Record<string, string>)[p.id] = was as string; }; });
      pick.addEventListener('click', () => { held(); held = () => undefined; stop(); (PICKS as Record<string, string>)[p.id] = id; try { localStorage.setItem(KEY, JSON.stringify(PICKS)); } catch { /* a private window */ } draw(); });
      row.append(play, pick); card.append(row);
    }
    return card;
  }));
  $<HTMLTextAreaElement>('#out').value = words();
}
let held: () => void = () => undefined;
for (const [id, make] of Object.entries({ '#f-on': () => fact('on'), '#f-late': () => fact('late', 4200), '#f-wrong': () => fact('wrong', 200), '#f-duel': duel, '#f-div': () => { const x = fact('on'); op = '÷'; show(['12', '÷', '6', '=', '2']); return x; }, '#f-math': math })) $(id).addEventListener('click', () => { held(); held = () => undefined; op = '×'; show(['2', '×', '6', '=', '12']); const x = make(); run(x.steps, $(id), x.end); });
$('#stop').addEventListener('click', () => { held(); held = () => undefined; stop(); });
$('#copy').addEventListener('click', () => { const o = $<HTMLTextAreaElement>('#out'); o.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed here */ } void navigator.clipboard?.writeText(o.value).then(() => { $('#copied').textContent = 'Copied. Paste it to Claude.'; }, () => undefined); $('#copied').textContent = ok ? 'Copied. Paste it to Claude.' : 'Select the text above and copy it.'; });
(window as unknown as { kitCheck: unknown }).kitCheck = { calm, parts: PARTS.map((p) => p.id) };
draw();
