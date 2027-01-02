/** Screen shake and motion (M5k) [Sean 1/2/2027, 12:06 PM: "Make sure there's an option to turn off screen shake for those who want to"]. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SRC = join(__dirname, '../src/game');
const store = new Map<string, string>();
/** A Chromebook that does or doesn't ask for less motion, opening the game afresh. */
async function open(asks: boolean) {
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  vi.stubGlobal('matchMedia', () => ({ matches: asks }));
  return import('../src/game/comfort');
}

describe('screen shake and motion', () => {
  beforeEach(() => store.clear());
  it('start with the shaking on, and with what the Chromebook asks for', async () => {
    let c = await open(false); expect([c.shakes(), c.lessMotion()]).toEqual([true, false]);
    c = await open(true); expect([c.shakes(), c.lessMotion()]).toEqual([false, true]);
  });
  it('remember a pick on this Chromebook', async () => {
    (await open(false)).setShakes(false);
    let c = await open(false); expect([c.shakes(), c.lessMotion()]).toEqual([false, false]);
    c.setShakes(true); c.setMotion(true); c = await open(false); expect([c.shakes(), c.lessMotion()]).toEqual([false, true]); // less motion has no shaking, either
    c.setMotion(false); c = await open(true); expect([c.shakes(), c.lessMotion()]).toEqual([true, false]); // a pick beats what the Chromebook asks for
  });
  it('work with no storage at all', async () => {
    vi.resetModules(); vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } });
    const c = await import('../src/game/comfort'); c.setShakes(false); expect(c.shakes()).toBe(false);
  });
  it('are asked in one place: nothing else in the game reads the Chromebook’s setting for itself', () => {
    for (const f of readdirSync(SRC).filter((x) => x.endsWith('.ts') && x !== 'comfort.ts')) expect(readFileSync(join(SRC, f), 'utf8'), f).not.toMatch(/matchMedia\(/);
  });
  it('everything that jolts the whole picture asks first', () => {
    const read = (f: string) => readFileSync(join(SRC, f), 'utf8');
    for (const l of read('beatview.ts').split('\n').filter((x) => /(low|lane)\.animate\(/.test(x))) expect(l).toMatch(/shakes\(\)\) (low|lane)\.animate\(/);
    expect(read('boutview.ts')).toMatch(/quake = .*shakes\(\)/); expect(read('ultimate.ts')).toMatch(/scene\.style\.translate = shake && shakes\(\)/);
  });
});
