/**
 * Verde · a math fact played as a rhythm, along the bottom of the battle (M5) [Sean 12/30, 10:28 PM: "This would be assisted with something like the
 * Guitar Hero streaming tool on the bottom of the screen where the huge combat math normally goes… I'm thinking of a mashup of Guitar Hero and Sekiro"].
 *
 * The drummer, a cricket, taps the rhythm once while the fact's parts light up. Then three notes slide in to the same rhythm, and the student hits the
 * drum with the right number as each one reaches the ring: A, W, D, the arrow keys, or a tap. Each right hit is one of the group's attacks (`onHit`).
 *
 * - **At a student's own pace** nothing is timed: each note waits at the ring for as long as it takes.
 * - With less motion the notes don't slide. They stand in a row, and each one lights up on its beat.
 * - Taps during the drummer's turn sound and count for nothing, so a student can drum along.
 * - The product's three drums are shown from the start (the small number under each drum), so there's time to find it.
 *
 * Screen only: facts.ts picks the fact, beat.ts keeps time and says how it went.
 */
import { h } from './dom';
import { speaker, testHook } from './ui';
import type { Drum, FactCard } from './facts';
import { WINDOW, judge, type Beats, type Judged, type Tap } from './beat';
import { countCue, drumCue } from './sfx';
import { beatPic } from './art';

export const DRUM_KEYS = ['A', 'W', 'D'] as const;
const KEYS: Record<string, Drum> = { a: 0, arrowleft: 0, w: 1, arrowup: 1, d: 2, arrowright: 2 };
/** The ring's middle on the lane, how fast a note comes (px a ms), and how big it is. */
const RING = 150, SPEED = 0.25, NOTE = 58;
/** The drummer's pictures, in the strip's order. */
const POSE = { up: 0, left: 1, right: 2, both: 3, cheer: 4, bonk: 5 } as const;
/** Where the track's pictures are, for style.css: a strip of frames for each. None of them, and the coded ones stay. */
const PICS = ['lane', 'note', 'ring', 'cricket', 'drum0', 'drum1', 'drum2', 'on', 'off', 'oops'];
export const BEAT_PICS = [...PICS, 'slash0', 'slash1', 'slash2'];
export const beatStyle = (): string | null => (PICS.every((n) => beatPic(n)) ? PICS.map((n) => `--${n}:url("${beatPic(n)}")`).join(';') : null);

export interface Track {
  /** Play the fact; settles when it's over, one way or the other. */
  play(): Promise<Judged>;
  /** Words where the fact was, in a color. */
  say(kind: 'good' | 'ok' | 'oops' | 'plain', words: string, more?: string): void;
  close(): void;
  el: HTMLElement;
}

export function openTrack(host: HTMLElement, o: { card: FactCard; beats: Beats; own: boolean; lag: number; still: boolean; hint: string | null; swap: { words: string; go: () => void } | null; onHit: (k: 0 | 1 | 2, drum: Drum) => void }): Track {
  const { card, beats, own, still } = o, recall = card.mode === 'recall', nums = card.nums;
  const signs = [card.op, '='];
  const slots = nums.map((n, k) => h('b', { class: `beqn n${k}` }, k === 2 && recall ? '?' : String(n)));
  const eq = h('div', { class: 'beq', 'aria-hidden': 'true' }, slots[0], h('i', null, card.op), slots[1], h('i', null, '='), slots[2]);
  const notes = nums.map((n, k) => h('span', { class: `bnote n${k}`, style: `width:${NOTE}px;height:${NOTE}px` }, h('b', null, k === 2 && recall ? '?' : String(n)), k < 2 ? h('i', null, signs[k]) : null));
  const ring = h('span', { class: 'bring', style: `left:${RING}px` }), lane = h('div', { class: 'blane', 'aria-hidden': 'true' }, h('div', { class: 'bin' }, ...notes), ring), pics = beatStyle();
  const drums = ([0, 1, 2] as Drum[]).map((d) => h('button', { class: `bdrum d${d}`, type: 'button', 'data-d': String(d) }, h('b', null, String(card.first[d])), h('kbd', null, DRUM_KEYS[d]), recall ? h('span', { class: 'bnext' }, '? ', h('b', null, String(card.last[d]))) : null));
  const label = () => drums.forEach((b, d) => { const n = taps.length === 2 && recall ? card.last[d] : card.first[d]; b.setAttribute('aria-label', `Drum ${DRUM_KEYS[d]}: ${n}`); });
  const cricket = h('div', { class: 'bdrummer', 'aria-hidden': 'true' }, pics ? null : h('span', null, '🦗')), says = h('div', { class: 'bsay', 'aria-live': 'polite' }, o.hint ? h('span', { class: 'bhint' }, o.hint) : null);
  const words = () => `${nums[0]} ${card.op === '×' ? 'times' : 'divided by'} ${nums[1]} equals ${recall ? 'what?' : `${nums[2]}.`} ${own ? 'Hit the numbers in order. Take all the time you want.' : 'Hit each number as it reaches the ring.'} The drums: ${drums.map((_, d) => `${DRUM_KEYS[d]}, ${card.first[d]}`).join('. ')}.${recall ? ` For the answer: ${drums.map((_, d) => `${DRUM_KEYS[d]}, ${card.last[d]}`).join('. ')}.` : ''}`;
  const el = h('div', { class: `beattrack ${pics ? 'painted' : ''} ${own ? 'own' : ''} ${still ? 'still' : ''} ${recall ? 'recall' : 'echo'}`, role: 'group', 'aria-label': 'A math fact to play', style: pics ?? undefined },
    lane, h('div', { class: 'blow' }, h('div', { class: 'bdrums' }, ...drums), h('div', { class: 'bmid' }, eq, says),
      h('div', { class: 'bside' }, speaker(words, 'Read the fact aloud'), o.swap ? h('button', { class: 'quiet bswap', type: 'button', on: { click: () => o.swap!.go() } }, o.swap.words) : null)), cricket);
  host.append(el);

  const taps: Tap[] = [];
  let t0 = 0, open = false, done: ((j: Judged) => void) | null = null, raf = 0, last = -1;
  const x = (k: number, at: number) => RING + (beats.due[k] - at) * SPEED; // where a note is, `at` ms from the start
  const settle = (j: Judged) => { if (!done) return; open = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', key, true); el.classList.add('over'); const f = done; done = null; f(j); };
  /** The drummer: one picture, and back to his sticks up after `ms` (0: he stays that way). */
  let rest = 0;
  const pose = (p: keyof typeof POSE, ms = 170) => { clearTimeout(rest); cricket.style.setProperty('--f', String(POSE[p])); if (ms) rest = window.setTimeout(() => cricket.style.setProperty('--f', '0'), ms); };
  /** A flash at the ring as a note is played: gold on the beat, silver off it, a puff of dust for a wrong drum. */
  const pop = (kind: 'on' | 'off' | 'oops') => { if (!pics) return; const b = h('span', { class: `bpop ${kind}`, style: `left:${RING}px` }); lane.append(b); setTimeout(() => b.remove(), 420); };
  const flash = (node: HTMLElement, cls: string) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  function hit(d: Drum, at: number): void {
    const b = drums[d];
    flash(b, 'hit'); drumCue(d);
    if (!open) return;
    const now = at - t0;
    if (!own && now < beats.due[0] - Math.max(300, beats.ms * 0.45)) return; // the drummer's turn: drum along
    const k = taps.length as 0 | 1 | 2;
    if (k > 2) return;
    taps.push({ drum: d, at: now });
    const j = judge(card, beats, taps, o.lag, own);
    if (d !== card.hits[k]) { notes[k].classList.add('cracked'); b.classList.add('wrong'); drums[card.hits[k]].classList.add('right'); pop('oops'); settle(j); return; }
    const off = now - beats.due[k] - o.lag, near = own || Math.abs(off) <= WINDOW;
    notes[k].getAnimations().forEach((a) => { if (!still) { a.commitStyles?.(); a.cancel(); } });
    notes[k].classList.add('played'); slots[k].classList.add('lit'); if (k === 2) slots[2].textContent = String(nums[2]);
    flash(ring, near ? 'on' : 'off'); pop(near ? 'on' : 'off');
    if (!own) lane.append(h('em', { class: `bword ${near ? 'on' : ''}`, style: `left:${RING}px` }, near ? '♪' : off < 0 ? 'early' : 'late'));
    o.onHit(k, d);
    if (k === 1 && recall) { el.classList.add('third'); drums.forEach((q, i) => { q.querySelector('b')!.textContent = String(card.last[i]); }); }
    label();
    if (k === 2) settle(j); else if (own) line();
  }
  function key(e: KeyboardEvent): void {
    const d = KEYS[e.key.toLowerCase()];
    if (d === undefined || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    hit(d, e.timeStamp);
  }
  for (const [d, b] of drums.entries()) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(d as Drum, e.timeStamp); });
    b.addEventListener('click', (e) => { if (e.detail === 0) hit(d as Drum, e.timeStamp); }); // the keyboard's own press on a button
  }
  /** At their own pace: the next note waits at the ring, and the others stand in line behind it. */
  function line(): void { notes.forEach((n, k) => { const at = k - taps.length; n.style.transform = `translateX(${RING - NOTE / 2 + Math.max(0, at) * 190}px)`; n.classList.toggle('now', at === 0); }); }
  /** With the beat: the drummer's taps, then the notes, on clock time. */
  function frame(): void {
    if (!open || !el.isConnected) { if (!el.isConnected) settle({ out: 'pass', offs: [] }); return; }
    const now = performance.now() - t0;
    const at = [...beats.call, ...beats.due].filter((t) => t <= now).length;
    if (at !== last) {
      last = at;
      if (at >= 1 && at <= 3) { flash(slots[at - 1], 'called'); flash(cricket, at % 2 ? 'left' : 'right'); pose(at === 3 ? 'both' : at % 2 ? 'left' : 'right'); }
      else if (at > 3) { flash(cricket, at % 2 ? 'left' : 'right'); pose(at % 2 ? 'left' : 'right', 130); notes.forEach((n, k) => n.classList.toggle('now', k === at - 4)); }
      if (at === 3) el.classList.add('yours');
    }
    if (!taps.length && now > beats.quit) { settle({ out: 'pass', offs: [] }); return; }
    if (now > beats.end) { settle(judge(card, beats, taps, o.lag, own)); return; }
    raf = requestAnimationFrame(frame);
  }
  return {
    el,
    play: () => new Promise<Judged>((ok) => {
      done = ok; open = true; t0 = performance.now() + 40;
      document.addEventListener('keydown', key, true);
      label();
      if (own) { el.classList.add('yours'); line(); }
      else {
        for (const [k, t] of [...beats.call, ...beats.due].entries()) countCue((t + 40) / 1000, k > 2);
        if (still) notes.forEach((n, k) => { n.style.transform = `translateX(${RING + 120 + k * 190}px)`; });
        else notes.forEach((n, k) => {
          // It slides in, passes the ring, and waits just past it, so a late one can still be played.
          const past = 66 - k * 6, to = beats.due[k] + past / SPEED;
          n.animate([{ transform: `translateX(${Math.round(x(k, -40) - NOTE / 2)}px)` }, { transform: `translateX(${Math.round(RING - past - NOTE / 2)}px)` }], { duration: to + 40, fill: 'both' });
        });
        raf = requestAnimationFrame(frame);
      }
      const t = testHook();
      if (t) t.beat = { card, beats, own, t0, open: () => open };
    }),
    say(kind, text, more) { says.replaceChildren(h('b', { class: `bw ${kind}` }, text), ...(more ? [h('span', { class: 'bmore' }, more)] : [])); el.dataset.kind = kind; pose(kind === 'good' ? 'cheer' : kind === 'oops' ? 'bonk' : kind === 'ok' ? 'both' : 'up', 0); slots.forEach((s) => s.classList.add('lit')); slots[2].textContent = String(nums[2]); },
    close() { settle({ out: 'pass', offs: [] }); el.classList.add('gone'); setTimeout(() => el.remove(), still ? 0 : 220); },
  };
}

/** The first time: with the beat, or at their own pace? Asked once, and a button on the track changes it. */
export function askPace(host: HTMLElement): Promise<'beat' | 'own'> {
  const said = 'Your army fights to a beat! Each attack is a math fact in three hits. How do you want to play?', pics = beatStyle();
  return new Promise((ok) => {
    const pick = (p: 'beat' | 'own') => { el.remove(); ok(p); };
    const el = h('div', { class: 'beatask', role: 'dialog', 'aria-label': 'How do you want to play?', style: pics ?? undefined }, h('div', { class: 'bahead' }, h('span', { class: pics ? 'bacricket' : '', 'aria-hidden': 'true' }, pics ? '' : '🦗'), h('p', null, said), speaker(() => `${said} With the beat: hit each number as it reaches the ring. Two tenths more on the beat. Or at your own pace: each number waits for you. One tenth more when they’re right.`, 'Read this aloud')),
      h('div', { class: 'bacards' },
        h('button', { type: 'button', class: 'go', on: { click: () => pick('beat') } }, h('b', null, '🎵 With the beat'), h('small', null, 'Hit each number as it reaches the ring. Up to 0.2 more.')),
        h('button', { type: 'button', class: 'quiet', on: { click: () => pick('own') } }, h('b', null, '🐢 At my own pace'), h('small', null, 'Each number waits for you. Up to 0.1 more.'))));
    host.append(el);
    el.querySelector<HTMLElement>('.go')!.focus();
  });
}
export type { FactCard };
