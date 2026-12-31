/**
 * Verde · look at the Lore Tree (M3j): the painted tree at its four ages with its bud, the panel under it at its fullest,
 * and a spell of each school blooming. And the spellbook: a page for each kind of spell, and its pages turning (M4e).
 *
 *   npx tsx tools/game/see_lore.ts <folder> [name part]
 *
 * Every screen at 1024 x 576, with a line for anything that runs off the stage, lies on the painting, or is cut short.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Q } from '../../src/math/rational';
import type { RulerChoice } from '../../src/game/data';
import { SPELLS, type School, type SpellId } from '../../src/game/spells';
import { foundTown, newMagic, newRealm, type MagicState, type Realm, type Town } from '../../src/game/realm';
import { newInsight } from '../../src/game/insight';
import { playedBefore } from '../../src/game/guide';
import { toCode, type SaveData } from '../../src/game/save';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2], ONLY = process.argv[3] ?? '';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });

interface Scene { name: string; magic: Partial<MagicState>; towns?: number; tower?: true; insight?: number; tap?: string[]; film?: true; still?: true; turn?: string }
const first = (n: number): SpellId[] => SPELLS.filter((s) => !['combat', 'across', 'hex'].includes(s.kind) || s.tier < 2).slice(0, n).map((s) => s.id);
const by = (school: School): SpellId => SPELLS.find((s) => s.school === school)!.id;
const SCENES: Scene[] = [
  { name: 'tree-1-choose', magic: {} },
  { name: 'tree-2-saved', towns: 3, magic: { known: first(3), lore: 27, mana: 30 } }, // Lore left over, and made while nothing grew (M3v)
  { name: 'tree-2-poured', towns: 3, magic: { known: first(3), lore: 27, mana: 30 }, tap: ['.offers button >> nth=1'] },
  { name: 'tree-1-bud', magic: { research: 'busy-hands', lore: 3 } },
  { name: 'tree-2-charging', magic: { known: first(2), research: 'thornskin', lore: 8, charging: { spell: 'bountiful-earth', town: 0, need: 12, done: 4, was: 0, quick: false }, mana: 34 } },
  { name: 'tree-3-full', towns: 3, tower: true, insight: 9, magic: { known: first(7), globals: ['endless-summer'], research: 'lightning', lore: 26, charging: { spell: 'blossom-festival', town: 1, need: 18, done: 3, was: 0, quick: false }, mana: 134 } },
  { name: 'tree-3-asleep', magic: { known: first(8), research: 'lightning', lore: 2, mana: 0, asleep: true, globals: ['endless-summer', 'moonlit-roads'], split: { n: 20, mana: 2, lore: 10, cast: 8 } } },
  { name: 'tree-4-nearly', towns: 6, magic: { known: SPELLS.slice(0, 14).map((s) => s.id), research: 'olive-branch', lore: 29, mana: 1240 } },
  { name: 'tree-4-every', towns: 6, magic: { known: SPELLS.map((s) => s.id), mana: 9999 } },
  ...(['town', 'global', 'summon', 'combat', 'across', 'hex'] as const).map((kind, k): Scene => ({ name: `book-${kind}`, towns: 2, magic: { known: SPELLS.map((s) => s.id), mana: 40, globals: ['aurora-ward'], ...(k % 2 ? { charging: { spell: 'busy-hands', town: 0, need: 12, done: 4, was: 0, quick: false } } : {}) }, tap: ['.lorebook', `.booktabs [data-kind="${kind}"]`] })),
  // The page turns, on and back, and to another ribbon, and a corner lifts under the pointer (M4e)
  ...([['on', ['.lorebook', '.booktabs [data-kind="combat"]'], '.corner.next'], ['back', ['.lorebook', '.booktabs [data-kind="combat"]', '.corner.next'], '.corner.back'], ['ribbon', ['.lorebook'], '.booktabs [data-kind="summon"]'], ['lift', ['.lorebook', '.booktabs [data-kind="combat"]'], 'hover']] as [string, string[], string][]).map(([name, tap, turn]): Scene => ({ name: `turn-${name}`, towns: 2, film: true, magic: { known: SPELLS.map((s) => s.id), mana: 40 }, tap, turn })),
  ...(['sunleaf', 'stormbloom', 'deeproot', 'wildwood', 'moonpetal'] as School[]).map((s, k): Scene => ({ name: `bloom-${s}`, film: true, magic: { known: k === 1 ? [by('sunleaf'), by(s)] : [...first(3).filter((x) => x !== by(s)), by(s)], fresh: [by(s)] } })),
  // A spell's own page (M5): from the list, the next one, and back
  { name: 'own-1', towns: 2, magic: { known: SPELLS.map((s) => s.id), mana: 40 }, tap: ['.lorebook', '.scpic >> nth=1'] },
  { name: 'own-2-combat', towns: 2, magic: { known: SPELLS.map((s) => s.id), mana: 40 }, tap: ['.lorebook', '.booktabs [data-kind="combat"]', '.corner.next', '.corner.next', '.scpic >> nth=0'] },
  { name: 'own-3-hex', towns: 2, magic: { known: SPELLS.map((s) => s.id), mana: 40 }, tap: ['.lorebook', '.booktabs [data-kind="hex"]', '.scpic >> nth=3', '.corner.back'] },
  { name: 'own-4-list', towns: 2, magic: { known: SPELLS.map((s) => s.id), mana: 40 }, tap: ['.lorebook', '.scpic >> nth=2', '.backtolist'] },
  { name: 'own-5-across', towns: 2, magic: { known: SPELLS.map((s) => s.id), mana: 40 }, tap: ['.lorebook', '.booktabs [data-kind="across"]', '.scpic >> nth=1'] },
  { name: 'bloom-still', still: true, magic: { known: ['endless-summer'], fresh: ['endless-summer'] } },
  { name: 'bloom-page', still: true, magic: { known: ['spellbreaker'], fresh: ['spellbreaker'] } },
];

function save(s: Scene): SaveData {
  const ruler: RulerChoice = { portrait: 'ruler-05', title: 'Queen', name: 'Marigold', realm: 'Mossmere', people: 'hive', talents: ['sage', 'drillmaster', 'keen-eye'] };
  let r = foundTown(newRealm(ruler, 1766070000000), ruler, 'Clover Hollow');
  const names = ['Clover Hollow', 'Fern Gap', 'Duskfield', 'Willowmere', 'Otterby', 'Sandy Nook'];
  const town = (k: number): Town => ({ ...r.towns[0], x: r.towns[0].x + 9 * k, name: names[k], hall: 3, citizens: 14, built: ['hall', 'farm', ...(s.tower ? ['tower' as const] : [])], jobs: { farmer: 6 } });
  r = {
    ...r, towns: Array.from({ length: s.towns ?? 1 }, (_, k) => town(k)), day: 50, harvest: 'done', event: null, movesLeft: 6, gold: Q.int(12).toJSON(), food: Q.int(60).toJSON(), wood: 9, stone: 7,
    magic: { ...newMagic(), mana: 12, ...s.magic }, guide: playedBefore(),
    ...(s.insight ? { insight: { ...newInsight(), right: [s.insight, 0] as [number, number] } } : {}),
  } as Realm;
  return { v: 1, seq: 5, slot: 'realm-1', createdAt: 1766070000000, savedAt: 1766070000000, ruler, day: r.day, realm: r };
}

const browser = await chromium.launch();
for (const s of SCENES.filter((x) => x.name.includes(ONLY))) {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 576 }, reducedMotion: s.film ? 'no-preference' : 'reduce' })).newPage();
  page.on('pageerror', (e: Error) => console.log(s.name, 'PAGE ERROR', e.message));
  await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
  await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
  await page.addInitScript(() => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = { plans: 'none', party: 'none', today: '2027-02-20', checks: 'none', neighbors: 'none', raids: 'none' }; });
  await page.goto('https://verde.test/');
  await page.click('text=Save codes');
  await page.fill('textarea[aria-label="Paste a save code"]', await toCode(save(s)));
  await page.click('text=⬇ Load');
  await page.waitForSelector('text=is back', { timeout: 4000 }).catch(async () => console.log(s.name, 'REFUSED', (await page.textContent('.screen'))?.slice(0, 200)));
  await page.click('text=Back to the title');
  await page.click('.realmgo');
  const shot = (n = '') => page.screenshot({ path: join(OUT, `${s.name}${n}.png`) });
  if (s.magic.fresh) {
    await page.waitForSelector('.revealbox');
    if (s.film) for (let k = 0; k < 12; k++) { await page.waitForTimeout(210); await shot(`-${k}`); }
    await page.waitForSelector('.rvbtns.shown', { timeout: 9000 });
    await page.waitForTimeout(500);
  } else {
    await page.waitForSelector('.screen.play');
    for (const x of await page.$$('.notestack .close')) await x.click().catch(() => undefined);
    await page.click('.magicbtn');
    for (const q of s.tap ?? []) await page.click(q);
    await page.waitForTimeout(s.turn ? 1300 : 250);
    if (s.turn === 'hover') { await page.hover('.corner.next'); await page.waitForTimeout(300); }
    else if (s.turn) { // held still at each moment, because a picture takes longer than a frame does
      await page.evaluate(() => { const real = performance.now.bind(performance); let at = real(); const w = window as unknown as { tick(ms: number): void }; w.tick = (ms) => { at += ms; }; performance.now = () => at; });
      await page.click(s.turn);
      for (let k = 0; k < 12; k++) { await page.evaluate(() => (window as unknown as { tick(ms: number): void }).tick(68)); await page.waitForTimeout(60); await shot(`-${String(k).padStart(2, '0')}`); }
      await page.evaluate(() => (window as unknown as { tick(ms: number): void }).tick(400)); await page.waitForTimeout(80);
    }
  }
  await shot();
  for (const x of await page.evaluate(() => {
    const out: string[] = [], stage = document.querySelector('.screen')!.getBoundingClientRect();
    const [pic, low, bud, bar, hud, card, rib, btn] = ['.treepic', '.treestatus', '.tpbud', 'footer.bar', '.hud', '.rvcard', '.revealbox h2', '.rvbtns'].map((q) => document.querySelector(q)?.getBoundingClientRect());
    for (const e of Array.from(document.querySelectorAll<HTMLElement>('.screen button:not(.hud *, .spread *), .treestatus, .treestatus small, .researchpanel, .rvcard, .revealbox h2'))) {
      const b = e.getBoundingClientRect();
      if (b.width && (b.right > stage.right + 1 || b.bottom > stage.bottom + 1 || b.top < stage.top - 1)) out.push(`off the stage: ${(e.textContent ?? '').slice(0, 50)}`);
    }
    if (pic) out.push(`the tree is ${Math.round(pic.width)} x ${Math.round(pic.height)}`);
    if (pic && low && low.top < pic.bottom) out.push('the panel lies on the painting');
    if (low && bar && low.bottom > bar.top) out.push('the panel slides under the bottom bar');
    if (pic && bud && bud.top < pic.top) out.push(`the bud sticks out ${Math.round(pic.top - bud.top)} pixels over the painting`);
    for (const c of Array.from(document.querySelectorAll('.spellcard'))) {
      const f = c.querySelector('.scflower')!.getBoundingClientRect(), t = c.querySelector('.sctext')!, line = document.createRange();
      line.selectNodeContents(t);
      const y = line.getBoundingClientRect(), name = c.querySelector('b')!.textContent;
      if (f.bottom > y.top + 3) out.push(`${name}: the flower touches the words by ${Math.round(f.bottom - y.top)} pixels`);
      if (c.scrollHeight > c.clientHeight + 2) out.push(`${name}: its card runs over by ${c.scrollHeight - c.clientHeight}`);
    }
    if (card && rib && btn && hud && (rib.top < hud.bottom - 1 || btn.bottom > stage.bottom)) out.push(`the bloom doesn’t fit: ${Math.round(rib.top - hud.bottom)} above, ${Math.round(stage.bottom - btn.bottom)} below`);
    return out;
  })) console.log(`${s.name}: ${x}`);
  await page.context().close();
}
await browser.close();
