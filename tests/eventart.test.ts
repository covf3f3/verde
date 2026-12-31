import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ORDINARY, SPECIAL, eventDef, nextDay } from '../src/game/events';
import { EVENTS_REF, PAINTED } from '../src/game/eventart';
import { foundTown, newRealm, type Realm } from '../src/game/realm';
import type { RulerChoice } from '../src/game/data';

const { media } = createRequire(import.meta.url)('../tools/media.cjs') as { media(file: string): string }, dir = media('play/events'); // from the commit the game loads them from (M5a)
const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] };

/** A WebP's size, from its header (lossy VP8, or the extended form). */
function webpSize(file: string): [number, number] {
  const b = readFileSync(file), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

describe("the events' pictures (M2p)", () => {
  it('has two pictures, both wide ones, for every event it says is painted, and no strays', () => {
    const names = Object.keys(PAINTED).flatMap((id) => [`${id}-1.webp`, `${id}-2.webp`]).sort();
    expect(readdirSync(dir).filter((n) => n.endsWith('.webp')).sort()).toEqual(names);
    for (const n of names) {
      expect(webpSize(join(dir, n)), n).toEqual([1344, 756]);
      expect(statSync(join(dir, n)).size, n).toBeLessThan(300_000); // a student waits for these
    }
  });
  it('paints real events, all eight everyday ones among them', () => {
    for (const id of Object.keys(PAINTED)) expect(eventDef(id), id).toBeTruthy();
    for (const e of ORDINARY) expect(PAINTED[e.id], e.id).toBeTruthy();
    expect(SPECIAL.filter((e) => !PAINTED[e.id]).map((e) => e.id)).toEqual([]); // all 17 came 12/23
  });
  it('says in words what each picture shows, for a student who can’t see it, and gives no numbers away', () => {
    for (const [id, p] of Object.entries(PAINTED)) {
      expect(p.at, id).toBeGreaterThanOrEqual(0);
      expect(p.at, id).toBeLessThanOrEqual(100);
      for (const s of p.shows) { expect(s.length, s).toBeGreaterThan(30); expect(s, s).not.toMatch(/\d/); }
      expect(p.shows[0]).not.toBe(p.shows[1]);
    }
  });
  it('is pinned to one commit', () => { expect(EVENTS_REF).toMatch(/^[0-9a-f]{40}$/); });
  it('can look up tomorrow’s event today: working out the next day early changes nothing, and gives the same event', () => {
    let r: Realm = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
    let met = 0;
    for (let k = 0; k < 70; k++) {
      const before = JSON.stringify(r), early = nextDay(r, ruler).realm.event?.id;
      expect(JSON.stringify(r)).toBe(before);
      r = nextDay({ ...r, harvest: r.harvest === 'waiting' ? 'done' : r.harvest }, ruler).realm;
      expect(r.event?.id).toBe(early);
      if (early) met++;
    }
    expect(met).toBeGreaterThan(5);
  });
  it('keeps the public repo far under the 50 MB jsDelivr serves', () => {
    const size = (d: string): number => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
    expect(size(join(__dirname, '..', 'play')) + size(join(__dirname, '..', 'art'))).toBeLessThan(40e6);
  });
});
