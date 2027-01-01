/** The pictures and sounds come one file each, and stay on the Chromebook (boot.ts, M3n) [Sean 12/25]. */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fillArt, mimeOf, pool, whole } from '../src/game/boot';
import { EVENTS_REF, PAINTED } from '../src/game/eventart';
import { BATTLE_TRACKS, MUSIC_REF } from '../src/game/music';
import { POPPED, POPUP_REF } from '../src/game/popscenes';

const root = join(__dirname, '..'), html = readFileSync(join(root, 'play/game/verde.html'), 'utf8');
const list = JSON.parse(/window\.VERDE_FILES = (\{.*?\});<\/script>/.exec(html)![1]) as { ref: string; files: Record<string, string> };
const git = (...a: string[]) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 64e6 });

describe('loading the pictures', () => {
  it('puts each file in its place, and leaves out one that didn’t come', () => {
    const art = { size: [1, 2], court: { hank: 'art/court/hank.webp', bb: 'art/court/bb.webp' }, licenses: { andika: 'art is nice' }, units: { meta: { drone: { stand: { w: 3 } } }, frames: { 'drone-stand': 'art/units/drone-stand.webp' } } };
    const got = fillArt(art, (p) => (p.includes('bb') ? undefined : `blob:${p}`));
    expect(got).toEqual({ size: [1, 2], court: { hank: 'blob:art/court/hank.webp' }, licenses: { andika: 'art is nice' }, units: { meta: { drone: { stand: { w: 3 } } }, frames: { 'drone-stand': 'blob:art/units/drone-stand.webp' } } });
    expect(art.court.bb).toBe('art/court/bb.webp'); // a copy, so a second try can start over
  });
  it('drops a set that would look broken with a piece missing, so the game draws its own', () => {
    const face = { portrait: 'x', mouth: { src: 'y' } };
    const a = whole({ title: { sparkles: 's' }, frame: { screen: 'a', panel: 'b' }, rulers: { r1: face, r2: { portrait: 'x', mouth: {} } }, rivals: { otto: { mouth: { src: 'y' } } }, folk: { meta: { 'hive-citizen': {}, 'hive-farmer': {} }, images: { 'hive-citizen-1': 'a', 'hive-citizen-2': 'b', 'hive-farmer-1': 'c' } } });
    expect(a.title).toBeUndefined();
    expect(a.frame).toBeUndefined();
    expect(Object.keys(a.rulers)).toEqual(['r1']);
    expect(Object.keys(a.rivals)).toEqual([]);
    expect(Object.keys(a.folk.meta)).toEqual(['hive-citizen']);
  });
  it('downloads a few at a time, and each once', async () => {
    let now = 0, most = 0; const seen: number[] = [];
    await pool(Array.from({ length: 50 }, (_, i) => i), 8, async (i) => { now += 1; most = Math.max(most, now); await new Promise((r) => setTimeout(r, 1)); seen.push(i); now -= 1; });
    expect(most).toBe(8);
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 50 }, (_, i) => i));
    expect(['a.avif', 'a.webp', 'b.png', 'c.ogg'].map(mimeOf)).toEqual(['image/avif', 'image/webp', 'image/png', 'audio/ogg']);
  });
});

describe('the built game', () => {
  it('carries no picture inside it, and lists every one with its fingerprint', () => {
    expect(html).not.toMatch(/data:(image\/(webp|png)|audio\/ogg);base64/);
    expect(html.length).toBeLessThan(4e6);
    expect(Object.keys(list.files).length).toBeGreaterThan(300);
    for (const [p, print] of Object.entries(list.files)) expect(createHash('sha1').update(readFileSync(join(root, p))).digest('hex').slice(0, 14), p).toBe(print);
    const art = JSON.parse(/window\.VERDE_ART = (\{.*?\}); window\.VERDE_FILES/s.exec(html)![1]) as unknown, asked = new Set<string>();
    fillArt(art, (p) => { asked.add(p); return p; });
    expect([...asked].sort()).toEqual(Object.keys(list.files).sort());
  });
  it('asks for them at a commit that has these very files', () => {
    expect(git('rev-parse', `${list.ref}:art`)).toBe(git('rev-parse', 'HEAD:art'));
  });
});

describe('room in the repo', () => { // jsDelivr stops serving a GitHub repo over 50 MB, or any file over 20 MB
  it('stays well under what jsDelivr serves', () => {
    const files = git('ls-files', '-s').trim().split('\n').map((l) => l.split(/\s+/)[1]);
    const sizes = execFileSync('git', ['cat-file', '--batch-check=%(objectsize)'], { cwd: root, encoding: 'utf8', input: files.join('\n') }).trim().split('\n').map(Number);
    const total = sizes.reduce((a, b) => a + b, 0) / 1e6;
expect(total, `the repo is ${total.toFixed(1)} MB: make room before it reaches 50`).toBeLessThan(40); // 28.7 in M5a, down from 45.5 in M5
    const media = [[MUSIC_REF, 'play/music'], [EVENTS_REF, 'play/events']].flatMap(([ref, dir]) => git('ls-tree', '-r', '-l', ref, dir).trim().split('\n').map((l) => Number(l.split(/\s+/)[3]))).reduce((a, b) => a + b, 0) / 1e6;
    expect(total + media, `everything the game is made of is ${(total + media).toFixed(1)} MB: ask jsDelivr for more room before it passes 50 (CLAUDE.md)`).toBeLessThan(50); // 45.5
    expect(Math.max(...sizes) / 1e6).toBeLessThan(15);
  });
  it('keeps the notes short enough to load in one go, and every topic in its own file (M5a)', () => {
    const main = readFileSync(join(root, 'CLAUDE.md'), 'utf8'), named = [...main.matchAll(/`notes\/([\w-]+\.md)`/g)].map((m) => m[1]);
    expect(Buffer.byteLength(main) / 1e3).toBeLessThan(40); expect([...new Set(named)].sort()).toEqual(readdirSync(join(root, 'notes')).sort());
  });
  it('keeps the music and the events’ pictures in the commits the game loads them from, not here (M5a) [Sean 12/31]', () => {
    expect(git('ls-files', 'play/music', 'play/events').trim().split('\n')).toEqual(['play/music/CREDITS.md']);
    const tracks = (readFileSync(join(root, 'play/music/CREDITS.md'), 'utf8').match(/^\| `[\w-]+\.ogg`/gm) ?? []).map((l) => `play/music/${l.slice(3, -1)}`), painted = Object.keys(PAINTED).flatMap((id) => [1, 2].map((k) => `play/events/${id}-${k}.avif`));
    expect(tracks).toHaveLength(10); expect(painted).toHaveLength(50); for (const t of BATTLE_TRACKS) expect(tracks).toContain(`play/music/${t}.ogg`);
    for (const [ref, files] of [[MUSIC_REF, tracks], [EVENTS_REF, painted], [POPUP_REF, POPPED.map((id) => `play/popup/${id}-1.avif`)]] as const) {
      expect(() => git('merge-base', '--is-ancestor', ref, 'HEAD'), `${ref} is in this history, so it can’t disappear`).not.toThrow();
      const there = git('ls-tree', '-r', '-l', ref).trim().split('\n').map((l) => l.split(/\s+/)); expect(there.reduce((n, l) => n + Number(l[3]), 0) / 1e6, `${ref} is small enough to serve`).toBeLessThan(50);
      const names = new Set(there.map((l) => l[4])); for (const f of files) expect(names.has(f), f).toBe(true);
    }
  });
});
