/**
 * Sound effects (sfx.ts, army.ts UNIT_SOUNDS) [Sean 12/19]: every unit sounds like itself, with one
 * footstep per kind of walking unit, and every recorded clip the game plays is in art/sfx, credited.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { UNITS, UNIT_SOUNDS, type UnitId } from '../src/game/army';

const CHOICES = JSON.parse(readFileSync(join(__dirname, '../tools/sfx/choices.json'), 'utf8')) as Record<string, { title: string; takes: { clip: string; rate?: number; gain: number }[] }>;

const ROOT = join(__dirname, '..');
const files = readdirSync(join(ROOT, 'art/sfx')).filter((n) => n.endsWith('.ogg')).map((n) => n.slice(0, -4));
const ids = Object.keys(UNITS) as UnitId[];
const fighters = ids.filter((id) => !UNITS[id].item);

describe('each unit sounds like itself', () => {
  it('every walking unit has a footstep, and every flier has wings', () => {
    for (const id of fighters) {
      const s = UNIT_SOUNDS[id];
      if (UNITS[id].flies) expect(s.wings, id).toBeTruthy();
      else expect(s.step, id).toBeTruthy();
    }
  });

  it('one footstep per kind of unit: no two walking units share a footstep [Sean]', () => {
    const steps = fighters.map((id) => UNIT_SOUNDS[id].step?.file).filter(Boolean);
    expect(new Set(steps).size).toBe(steps.length);
  });

  it('paws sound like paws, and a hit sounds like what it lands on [Sean]', () => {
    expect(UNIT_SOUNDS.wolf.step?.file).toBe('footstep05'); // the softest, closest to a paw
    expect(UNIT_SOUNDS.squirrel.step?.file).toBe('footstep_carpet_000'); // an even softer paw
    expect(UNIT_SOUNDS.golem.body).toBe('stone'); // the mining clink
    expect(UNIT_SOUNDS.goblin.body).toBe('armor'); // a pot-lid shield: the pots and the plate
    expect(UNIT_SOUNDS.treant.body).toBe('wood');
    const src = readFileSync(join(ROOT, 'src/game/sfx.ts'), 'utf8');
    expect(src).toMatch(/body === 'armor'\) play\(a, \['metalPot1', 'metalPot3', 'impactPlate_heavy_001'\]/);
    expect(src).toMatch(/body === 'stone'\) play\(a, 'impactMining_002'/);
    expect(src).toMatch(/id === 'lightning'[^\n]*impactBell_heavy_000/);
    expect(src).toMatch(/id === 'befuddle'[^\n]*impactBell_heavy_000/);
  });

  it('the Drone Fighter’s spear and the Starsteel Blade are steel: the knife slices and the chop [Sean]', () => {
    expect(UNIT_SOUNDS.drone.swing).toBe('spear');
    expect(UNIT_SOUNDS.starsteel.swing).toBe('blade');
    const src = readFileSync(join(ROOT, 'src/game/sfx.ts'), 'utf8');
    expect(src).toMatch(/case 'spear':[^\n]*knifeSlice[^\n]*knifeSlice2/);
    expect(src).toMatch(/case 'blade': play\(a, 'chop'/);
  });
});

describe('the recorded clips', () => {
  it('decodes its clips in the page, never with a fetch, which a page’s rules can refuse (12/27: a silent sound board)', () => {
    expect(readFileSync(join(ROOT, 'src/game/sfx.ts'), 'utf8')).not.toMatch(/\bfetch\s*\(/);
    expect(readFileSync(join(ROOT, 'src/game/boot.ts'), 'utf8')).toContain("!p.endsWith('.ogg')"); // sounds stay data, not blob addresses
  });
  it('every clip the game plays is in art/sfx', () => {
    const src = readFileSync(join(ROOT, 'src/game/sfx.ts'), 'utf8');
    const named = [...src.matchAll(/'((?:knifeSlice2?|chop|metalPot\d|footstep\w+|impact\w+|bite-small2|swing3|random4))'/g), ...src.matchAll(/clip: '([\w-]+)'/g)].map((m) => m[1]);
    const used = new Set([...named, ...fighters.map((id) => UNIT_SOUNDS[id].step?.file).filter((f): f is string => !!f)]);
    expect(used.size).toBeGreaterThan(8);
    for (const f of used) expect(files, f).toContain(f);
  });

  it('each moment plays the first take on Sean’s sound board, with runners-up to swap in [Sean 12/21]', () => {
    const src = readFileSync(join(ROOT, 'src/game/sfx.ts'), 'utf8');
    for (const [k, c] of Object.entries(CHOICES)) {
      const t = c.takes[0];
      expect(src, k).toContain(`  ${k}: { clip: '${t.clip}'${t.rate ? `, rate: ${t.rate}` : ''}, gain: ${t.gain} },`);
      expect(new Set(c.takes.map((x) => x.clip)).size, k).toBe(c.takes.length);
      expect(c.takes.length, k).toBeGreaterThanOrEqual(3);
      expect(src, k).toMatch(new RegExp(`take\\(a, [^)]*'${k}'|TAKES\\.${k}\\.clip`));
    }
  });

  it('each new unit walks or flies as the first take on the board does (M3r)', () => {
    const steps = JSON.parse(readFileSync(join(ROOT, 'tools/sfx/steps.json'), 'utf8')) as Record<string, { takes: { clip?: string; rate?: number; gain?: number; pitch?: number }[] }>;
    for (const u of ['conjurer', 'incantor', 'hornet', 'marauder', 'iron', 'hydra', 'wyrm', 'bandit'] as const) {
      const t = steps[u].takes[0], s = UNIT_SOUNDS[u];
      if (s.wings) expect(s.pitch, u).toBe(t.pitch); else expect(s.step, u).toEqual({ file: t.clip, rate: t.rate, gain: t.gain });
      expect(CHOICES[s.swing], `${u} attacks with a sound of its own`).toBeTruthy();
      expect(fighters.filter((x) => UNIT_SOUNDS[x].swing === s.swing), u).toEqual([u]);
    }
  });

  it('every clip is credited with its license, and they stay small (they ride in the game file)', () => {
    const credits = readFileSync(join(ROOT, 'art/sfx/CREDITS.md'), 'utf8');
    expect(credits).toContain('CC0');
    expect(readFileSync(join(ROOT, 'art/sfx/Kenney-RPG-Audio-License.txt'), 'utf8')).toContain('Creative Commons Zero, CC0');
    expect(readFileSync(join(ROOT, 'art/sfx/Kenney-Impact-Sounds-License.txt'), 'utf8')).toContain('Creative Commons Zero, CC0');
    let total = 0;
    for (const f of files) {
      expect(credits, f).toContain(`${f}.ogg`);
      const size = statSync(join(ROOT, 'art/sfx', `${f}.ogg`)).size;
      expect(size, f).toBeLessThan(8 * 1024);
      total += size;
    }
    expect(total).toBeLessThan(112 * 1024);
  });
});
