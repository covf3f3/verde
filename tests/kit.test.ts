import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A stand-in for the browser's sound: it writes down what starts, what stops, and when. */
const now = { t: 0 }, started: { clip: string; at: number; stopped?: number }[] = [], fell: string[] = [];
const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const node = (more: object = {}) => { const n = { gain: param(), frequency: param(), threshold: param(), ratio: param(), attack: param(), release: param(), connect: (to: unknown) => to, ...more }; return n; };
const ctx = {
  get currentTime() { return now.t; }, destination: {}, createGain: () => node(), createDynamicsCompressor: () => node(), createBiquadFilter: () => node(), createWaveShaper: () => node(),
  createBufferSource: () => { const it = { clip: '', at: 0 } as (typeof started)[0]; return { ...node(), playbackRate: param(), set buffer(b: { clip: string }) { it.clip = b.clip; }, start: (at: number) => { it.at = at; started.push(it); }, stop: (at?: number) => { it.stopped = at ?? now.t; } }; },
};
let have = true;
vi.mock('../src/game/sfx', () => ({
  clip: async (_: unknown, name: string) => ({ clip: name }), haveClip: () => have, hook: () => undefined, ready: () => ctx,
  ...Object.fromEntries(['callCue', 'chargeCue', 'countCue', 'drumCue', 'foeCue', 'letGoCue'].map((f) => [f, () => fell.push(f)])),
}));
vi.stubGlobal('window', { setTimeout, setInterval });
const kit = await import('../src/game/kit');
const { BASS, CLIPS, PICKS, TAKES, build, echo, foeStrike, hushKit, land, parry, pulse, strike, tap, thud } = kit;
const wait = () => new Promise((r) => setTimeout(r, 0));

const ROOT = join(__dirname, '..'), hits = (): { clip: string; gain: number }[] => [
  ...[null, 0, 1, 2].flatMap((k) => [...Object.values(TAKES.numbers), ...Object.values(TAKES.cricket)].flatMap((f) => f(k))), ...[TAKES.signs, TAKES.plus, TAKES.minus, TAKES.split].flatMap((t) => Object.values(t).flatMap((f) => [...f(0), ...f(1)])),
  ...[true, false].flatMap((on) => Object.values(TAKES.answer).flatMap((f) => f(on))), ...Object.values(TAKES.bright).flatMap((f) => f()), ...Object.values(TAKES.foe).flatMap((f) => f(0)), ...Object.values(TAKES.wrong).flatMap((f) => f()),
];

describe('the drum kit (M5d)', () => {
  beforeEach(() => { hushKit(); started.length = 0; fell.length = 0; now.t = 0; have = true; });

  it('has every clip it plays, each with its original file written down, in well under 200 KB', () => {
    const files = readdirSync(join(ROOT, 'art/kit')).filter((f) => f.endsWith('.ogg')), from = JSON.parse(readFileSync(join(ROOT, 'tools/sfx/kit.json'), 'utf8')).clips;
    for (const c of new Set([...CLIPS, ...hits().map((h) => h.clip)])) expect(existsSync(join(ROOT, `art/kit/${c}.ogg`)), c).toBe(true);
    expect([...CLIPS].sort()).toEqual(Object.keys(from).filter((c) => !from[c].spare).sort()); // what the build puts in the game
    for (const f of files) expect(from[f.slice(0, -4)]?.file, f).toMatch(/\.(wav|flac)$/);
    expect(files.reduce((n, f) => n + statSync(join(ROOT, 'art/kit', f)).size, 0)).toBeLessThan(220_000);
  });

  it('plays a take that exists for every part', () => { for (const [part, take] of Object.entries(PICKS)) expect(Object.keys(TAKES[part as keyof typeof TAKES]), part).toContain(take); });

  it('plays Sean’s picks [12/31, 7:44 PM], and every clip they need is in the game', async () => {
    expect(PICKS).toEqual({ numbers: 'toms', signs: 'claves', plus: 'cowbells', minus: 'congas', split: 'sleighbells', cricket: 'claves', charge: 'roll', answer: 'crash', bright: 'tree', foe: 'low', wrong: 'sticks' });
    for (const k of [0, 1, 2] as const) { strike(k, 'num'); tap(0, k, 'num'); foeStrike(k); } for (const op of ['+', '−', '×', '÷'] as const) { strike(0, op); kit.opHit(op); } tap(0, null, 'num'); pulse(0); land(true); land(false); parry(true); parry(false); kit.foeLands(); thud(); echo('num', true, 0);
    for (const who of ['mine', 'foe', 'big'] as const) { build(900, who); await wait(); }
    expect([...new Set(started.map((s) => s.clip.slice(4)))].sort()).toEqual([...CLIPS].sort());
  });

  it('gives each button its own note, low to high, and never tells which button a hidden number is on', async () => {
    for (const f of [...Object.values(TAKES.numbers), TAKES.cricket.claves, TAKES.cricket.stick]) expect(new Set([0, 1, 2, null].map((k) => JSON.stringify(f(k)))).size).toBe(4);
    tap(0, null, 'num'); await wait(); expect(started.map((s) => s.clip)).toEqual(TAKES.cricket[PICKS.cricket](null).map((h) => `kit-${h.clip}`));
  });

  it('puts bass under a right one on the beat, leaves it out of one off the beat, and never changes the note [Sean 1/2/2027, 11:07 AM]', async () => {
    const played = async (f: () => void) => { started.length = 0; f(); await wait(); return started.map((s) => s.clip.slice(4)).sort(); }, low = BASS.map((h) => h.clip);
    for (const [k, say] of [[0, 'num'], [1, '×'], [2, 'num'], [0, '+'], [1, '−'], [2, '÷']] as const) {
      const plain = await played(() => strike(k, say)), on = await played(() => strike(k, say, false, 'on')), off = await played(() => strike(k, say, false, 'off'));
      expect(on, say).toEqual([...plain, ...low].sort()); expect(off, say).toEqual(plain);
    }
    for (const f of [land, parry]) { const on = await played(() => f(true)), off = await played(() => f(false)); for (const c of low) expect(on.filter((x) => x === c).length, c).toBe(off.filter((x) => x === c).length + 1); }
    for (const h of BASS) expect(h.rate!, 'an octave or more under the buttons').toBeLessThan(0.8);
  });

  it('gives each operation an instrument nobody else has, whichever takes are picked [Sean 12/31, 8:27 PM]', () => {
    const named = (fs: object) => Object.values(fs as Record<string, (n: 0 | 1) => { clip: string }[]>).map((f) => new Set(f(0).map((x) => x.clip.replace(/-(low|high)$/, '')))), played = { '×': TAKES.signs[PICKS.signs](), '+': TAKES.plus[PICKS.plus](0), '−': TAKES.minus[PICKS.minus](0), '÷': TAKES.split[PICKS.split]() };
    const all = Object.values(played).map((hs) => [...new Set(hs.map((x) => x.clip.replace(/-(low|high)$/, '')))].join()); expect(new Set(all).size).toBe(4); expect(all).toEqual(['claves', 'cowbell', 'conga', 'sleighbells']);
    for (const a of named(TAKES.plus)) for (const b of [...named(TAKES.minus), ...named(TAKES.split)]) expect([...a].some((x) => b.has(x))).toBe(false);
    for (const a of named(TAKES.minus)) for (const b of named(TAKES.split)) expect([...a].some((x) => b.has(x))).toBe(false);
  });

  it('sounds only when a student plays it, or the cricket does: never as an equation comes up by itself [Sean 1/1, 3:30 PM]', () => {
    const src = join(ROOT, 'src/game'), uses = readdirSync(src).filter((f) => f.endsWith('.ts') && / from '\.\/kit'/.test(readFileSync(join(src, f), 'utf8'))).sort();
    expect(uses).toEqual(['beatview.ts', 'brewview.ts', 'planview.ts']); // the drums, and the two games where a student puts an operation somewhere
    const hits = ['brewview.ts', 'planview.ts'].flatMap((f) => readFileSync(join(src, f), 'utf8').split('\n').filter((l) => /opHit\(/.test(l)).map((l) => l.trim().slice(0, 60)));
    expect(hits).toEqual(['opHit(OPS[i], 0.7, 0.16); // the crystal\'s sign sounds like ', 'first ??= opAt(i); if (a.sign || fits) opHit(opAt(i)); // a ', 'if (fits) opHit(KINDS[c.orders[i].kind].op); // the student\'']); // each in a `put`: a new one belongs to something the student did
    expect(readFileSync(join(src, 'beatview.ts'), 'utf8')).not.toMatch(/opHit/);
  });

  it('keeps the same time for all four: two hits, the sign and the equals, just as far apart, and each one speaks at once [Sean 12/31, 8:38 PM]', async () => {
    const at: Record<string, number[]> = {};
    for (const op of ['+', '−', '×', '÷'] as const) { started.length = 0; kit.opHit(op, 0.7, 0.2); await wait(); at[op] = started.map((s) => Math.round(s.at * 1000)); }
    expect(new Set(Object.values(at).map(String)).size).toBe(1); expect(at['×']).toEqual([200, 200 + 1000 * kit.PAIR]);
    for (const op of ['+', '−', '×', '÷'] as const) { started.length = 0; strike(0, op); strike(0, op, true); await wait(); expect(started.map((s) => s.at)).toEqual([0, 0]); } // on a fact's own beats: right on them, every one
  });

  it('builds one charge at a time, and the answer ends it', async () => {
    build(1400); await wait(); const first = started.slice(); expect(first.length).toBeGreaterThan(1);
    build(900, 'foe'); await wait(); expect(first.every((s) => s.stopped! <= 0.1)).toBe(true);
    const second = started.slice(first.length); now.t = 1; land(true); await wait(); expect(second.every((s) => s.stopped! <= 1.1)).toBe(true);
  });

  it('builds to the beat and no faster near the end: every low tom is the same distance from the one before', async () => {
    build(1400, 'foe'); await wait(); const at = started.map((s) => s.at).sort((a, b) => a - b), gaps = at.slice(1).map((t, k) => t - at[k]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.001); expect(at.at(-1)).toBeCloseTo(1.41, 2);
  });

  it('stops everything when the drums leave, and a sound still on its way never plays', async () => {
    strike(0, 'num'); await wait(); build(2000); tap(1, 1, 'num'); hushKit(); const n = started.length; await wait();
    expect(started.length).toBe(n); expect(started.every((s) => s.stopped !== undefined)).toBe(true);
  });

  it('is never silent: with no recordings, the sounds made in code play', async () => {
    have = false; strike(0, 'num'); tap(0, 1, 'num'); pulse(0); foeStrike(0); build(900); land(true); parry(false); await wait();
    expect(fell).toEqual(['drumCue', 'callCue', 'countCue', 'foeCue', 'chargeCue', 'letGoCue', 'letGoCue']); expect(started.length).toBe(0);
  });

  it('ends a replay on its own smaller hit, and a wrong number is softer than a right one', () => {
    const loud = (hs: { gain: number }[]) => hs.reduce((n, h) => n + h.gain, 0);
    for (const w of Object.values(TAKES.wrong)) for (const a of Object.values(TAKES.answer)) expect(loud(w())).toBeLessThan(loud(a(false)) + 0.15);
    expect(() => { echo('num', true, 0); thud(); }).not.toThrow();
  });
});
