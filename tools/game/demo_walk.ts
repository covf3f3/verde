/**
 * Verde · play the demo's walkthrough on the built game, the way Sean will, and take a picture of every stop (M5). It fails if a stop isn't there.
 *
 * Run:  npx tsx tools/game/demo_walk.ts <code.txt> <folder>
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromCode, type SaveData } from '../../src/game/save';
import { idx } from '../../src/game/island';

const { chromium } = createRequire(import.meta.url)('playwright');
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const [, , CODE, OUT] = process.argv;
if (!OUT) { console.error('Name the code and a folder.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 1366, height: 647 } })).newPage();
page.on('pageerror', (e: Error) => { console.log('PAGE ERROR', e.message); process.exitCode = 1; });
if (!process.env.NET) await page.route(/jsdelivr/, (route: { abort(): void }) => route.abort());
await page.route('https://verde.test/', (route: { fulfill(o: object): void }) => route.fulfill({ body: gameHtml(), contentType: 'text/html' }));
await page.addInitScript((today: string) => { (window as unknown as { __VERDE_TEST: object }).__VERDE_TEST = today ? { today } : {}; }, process.env.TODAY ?? '');
let n = 0;
const shot = async (name: string, wait = 500) => { await page.waitForTimeout(wait); await page.screenshot({ path: join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) }); console.log(`${n}. ${name}`); };
const hook = <T>(k: string): Promise<T> => page.evaluate((x: string) => (window as unknown as { __VERDE_TEST: Record<string, unknown> }).__VERDE_TEST[x], k) as Promise<T>;
await page.goto('https://verde.test/');
await page.click('text=Save codes');
await page.fill('textarea[aria-label="Paste a save code"]', readFileSync(CODE, 'utf8').trim());
await page.click('text=⬇ Load');
await page.waitForSelector('text=is back');
await page.click('text=Back to the title');
await shot('title', 900);
await page.click('.realmgo');
await page.waitForSelector('.screen.play');
await shot('opens', 1500);
if (process.env.STOP === 'open') { await browser.close(); process.exit(); }

type P = { entry: string; answer: { display: string }; choices: { correct: boolean }[]; sort?: { cards: { lane: number }[] } };
const OF: Record<string, number> = { join: 0, take: 1, comp: 1, group: 2, part: 2, area: 2, fit: 3, share: 3 }; // which of + − × ÷ a story needs
const has = async (q: string) => !!(await page.$(q));
const close = async () => { for (const x of await page.$$('.notestack .close')) await x.click().catch(() => undefined); };
/** Work a math card to its end: the worked example, the number line, the story's board, the answer, and Continue. */
async function card(name: string): Promise<void> {
  for (let k = 0; k < 14; k++) {
    await page.waitForTimeout(400);
    if (await has('.example .go')) { await shot(`${name}-example`); await page.click('.example .go'); continue; }
    if (await has('.callbtn:visible')) { // an advisor's finished work to check
      const c = await hook<{ right: boolean }>('claim'); await shot(`${name}-check`); console.log(`   the work is ${c.right ? 'right' : 'wrong'}`);
      await page.click(`.callbtn.${c.right ? 'right' : 'wrong'}`); await page.waitForTimeout(700);
      if (c.right) { await shot(`${name}-checked`, 1500); await page.click('.cardwrap2 .go:visible, button:has-text("Continue"):visible'); await page.waitForTimeout(500); return; }
      continue;
    }
    if (await has('.whybtn:visible')) {
      const c = await hook<{ idea: string; whys: { idea: string }[] }>('claim'); await shot(`${name}-why`); await page.click(`.whybtn >> nth=${c.whys.findIndex((w) => w.idea === c.idea)}`);
      await shot(`${name}-named`, 1500); await page.click('.cardwrap2 .go:visible, button:has-text("Continue"):visible'); await page.waitForTimeout(500); return;
    }
    if (await has('.pinboard:visible')) {
      const { right, from, to } = await hook<{ right: number[]; from: number; to: number }>('pins');
      for (const at of right) { const b = (await (await page.$('.pinboard svg'))!.boundingBox())!, x = Math.max(2, Math.min(98, at + 4)); await page.mouse.click(b.x + b.width * (from + ((to - from) * x) / 100), b.y + b.height * 0.5); }
      await shot(`${name}-line`); await page.click('.pinbox .go'); continue;
    }
    if (await has('.brewroom')) {
      const { plan } = { plan: await hook<{ kind: string }>('plan') }, at = OF[plan.kind];
      await shot(`${name}-room`);
      for (const x of ['h', 'a', 'b']) { await page.click(`[data-part="${x}"]`); await page.waitForTimeout(700); }
      await page.waitForSelector('.brewgem[data-piece]'); await shot(`${name}-crystals`);
      const mid = async (q: string) => { const b = (await (await page.waitForSelector(q)).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2]; }, [x, y] = await mid(`[data-piece="o${at}"]`), [u, v] = await mid('.brewgap');
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move((x + u) / 2, (y + v) / 2, { steps: 6 }); await page.mouse.move(u, v, { steps: 6 }); await page.mouse.up();
      await page.waitForSelector('.brewroom.done .plango'); await shot(`${name}-ready`, 1200); await page.click('.plango'); continue;
    }
    if (await has('.planboard')) {
      const a = await hook<{ kind: string; told: { vals: string[] }; vals: string[]; sign?: boolean; picks: { kind: string }[] }>('plan');
      await shot(`${name}-boards`);
      if (await has('[data-piece="story"]')) { await page.click('[data-piece="story"]'); await page.click(`.planpick >> nth=${a.picks.findIndex((x) => x.kind === a.kind)}`); }
      else if (await has('.signgap')) { await page.click(`[data-piece="o${OF[a.kind]}"]`); await page.click('.signgap'); }
      await page.waitForSelector('.chipnum.live, .plango', { timeout: 5000 });
      if (await has('.chipnum.live')) { await page.click('.chipnum[data-num="0"]'); await page.click(`.planboard [data-spot="${a.told.vals[0] !== a.vals[0] ? 1 : 0}"]`); }
      await page.waitForSelector('.plango');
      await shot(`${name}-placed`, 900); await page.click('.plango'); continue;
    }
    if (await has('.answer:visible, .fbox:visible, .choice:visible, .sortside:visible')) {
      const p = await hook<P>('problem');
      await shot(name);
      if (p.sort) { for (const [i, c] of p.sort.cards.entries()) await page.click(`.sortrow >> nth=${i} >> .slot >> nth=${c.lane}`); await page.click('.sortside button:has-text("Check")'); }
      else if (p.entry === 'choice') await page.click(`.choice >> nth=${p.choices.findIndex((c) => c.correct)}`);
      else { if (p.entry === 'fraction') { const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(p.answer.display); await page.fill('.fbox.w', m ? m[1] ?? '' : p.answer.display); await page.fill('.fbox.n', m ? m[2] : ''); await page.fill('.fbox.d', m ? m[3] : ''); } else await page.fill('.answer', p.answer.display); await page.click('button:has-text("Check")'); }
      await page.waitForSelector('.whybtn:visible, .result .go:visible, .cardbtns .go:visible, button:has-text("Continue"):visible'); if (await has('.whybtn:visible')) continue; await shot(`${name}-solved`, 2200);
      await page.click('.cardwrap2 .go:visible, button:has-text("Continue"):visible'); await page.waitForTimeout(500); return;
    }
    if (!(await has('.cardwrap2'))) return;
  }
  await shot(`${name}-STUCK`); throw new Error(`${name}: the card didn't end`);
}
/** Play the drums on the beat until the battle is over. */
async function fight(name: string): Promise<void> {
  let plays = 0;
  for (let k = 0; k < 120; k++) {
    if (await has('.beattrack')) {
      await page.waitForTimeout(60);
      type Beat = { card: { hits: number[]; a: number; b: number; product: number }; beats: { due: number[]; hits: number[] }; t0: number; open?: boolean };
      const b = await hook<Beat>('beat'); { const x = (b as unknown as { beats: { rhythm: string; part: number[] }; card: { nums: number[]; op: string } }); console.log('   drums:', x.card.nums[0], x.card.op, x.card.nums[1], '=', x.card.nums[2], x.beats.rhythm, x.beats.part.at(-1)! + 1, 'fact'); }
      if (plays < 1) await shot(`${name}-drums`, 900);
      await page.evaluate((x: { b: Beat; keys: string[] }) => { x.b.beats.due.forEach((t, i) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: x.keys[x.b.beats.hits[i]], bubbles: true })), Math.max(0, x.b.t0 + t - performance.now()))); }, { b, keys: ['a', 'w', 'd'] });
      const left = await page.evaluate((x: number) => x - performance.now(), b.t0 + b.beats.due.at(-1)!);
      await page.waitForTimeout(Math.max(0, left) + 260); if (plays < 1) await shot(`${name}-on-the-beat`, 0);
      if (await has('.ult') && plays < 1) await shot(`${name}-power`, 1100); await page.waitForSelector('.beattrack', { state: 'detached', timeout: 20000 }); if (plays < 1) await shot(`${name}-the-hit`, 1500);
      plays++; continue;
    }
    if (await has('.fightbox') && (await page.$('.ftbtn:not([disabled])'))) { await page.click('.ftbtn:not([disabled])'); await page.waitForTimeout(500); continue; }
    if (!(await has('.fightbox'))) break;
    if (!(await has('.ftbtn:not([disabled])')) && (await has('button:has-text("Skip"):not([disabled])'))) { await page.click('button:has-text("Skip"):not([disabled])'); await page.waitForTimeout(400); continue; }
    await page.waitForTimeout(500);
  }
  await shot(`${name}-over`, 700); console.log(`   ${plays} attacks played`);
}

/* ---- the first day ---- */
const saved = (await fromCode(readFileSync(CODE, 'utf8').trim())) as SaveData, group = (k: number) => idx(saved.realm!.monsters.find((m) => m.id === 9000 + k)!);
const face = async (k: number) => { await page.click('.gomap'); await page.waitForSelector('.play.island'); await page.waitForTimeout(700); await page.click(`.mapbox [data-i="${group(k)}"], [data-i="${group(k)}"]`, { force: true }); await page.waitForTimeout(400); };
await close();
await page.click('.gomap'); await page.waitForSelector('.play.island'); await shot('map', 900);
await face(0); await shot('wolves');
await page.click('button:has-text("Face them")');
await card('rusty');
await page.waitForSelector('.callscreen'); await shot('call');
await page.click('.callscreen .go'); await page.waitForSelector('.fightbox'); await shot('battle', 1200);
await fight('wolves');
await page.click('button:has-text("Continue"):visible'); await page.waitForTimeout(900); await close(); await shot('after-the-battle');

await page.click('.gotown'); await page.waitForSelector('.play.town'); await close();
await page.click('button[aria-label^="Next town"]'); await shot('fern-gap', 900);
await page.click('.goyard'); await page.waitForTimeout(500); await shot('yard-short-of-wood');
await page.click('.gomarket'); await page.waitForTimeout(600);
if (await has('.cartboard')) {
  await shot('stall');
  const kinds = await hook<string[]>('carts'); for (const [k, kind] of kinds.entries()) { await page.click(`[data-piece="${k}"]`); await page.click(`.bay[data-cart="${kind}"]`); await page.waitForTimeout(900); }
  await page.waitForSelector('.cartgo'); await shot('stall-full', 1300); await page.click('.cartgo');
}
await page.waitForSelector('.bcards'); await shot('market');
await page.click('[data-trade="wood"]'); await card('buy-wood');
await page.waitForTimeout(500); await close(); await shot('market-after');
await page.click('.goyard'); await page.waitForTimeout(500); await shot('yard-enough-wood');
await page.click('.bcard:has-text("Wizard") button.go'); await page.waitForTimeout(400);
await card('foundation');
await page.waitForTimeout(600); await close(); await shot('tower-begun');

await page.click('.golore, button:has-text("Lore")'); await page.waitForSelector('.play.lore'); await shot('lore-tree', 900);
await page.focus('.jar.lore'); await page.keyboard.press('End'); await shot('lore-battery-full', 700);
await page.keyboard.press('Home'); await shot('lore-battery-empty', 700);
for (let k = 0; k < 6; k++) await page.keyboard.press('ArrowUp');
await shot('batteries-back', 500);
await page.click('.lorebook'); await page.waitForSelector('.openbook'); await shot('book', 900);
await page.click('.scpic >> nth=1'); await shot('spell-page', 1300);

/* ---- the night, and the second morning ---- */
await page.click('button:has-text("End Day")');
await page.waitForSelector('.cutscene'); await shot('popup-opens', 2200); await shot('popup-builds', 1500); await page.waitForSelector('.cutcap.on', { timeout: 15000 }); await shot('popup-built', 900);
await page.click('.cutcap .go'); await page.waitForSelector('.revealbox'); await shot('doom-bolt-runes', 700); await page.waitForSelector('.rvbtns.shown', { timeout: 12000 }); await shot('doom-bolt');
await page.click('.rvbtns button:has-text("Open the spellbook")'); await shot('doom-bolt-page', 1200);
const next = await hook<{ day: number; event: { id: string } | null; harvest: string }>('realm').catch(() => null); console.log('   next morning:', next?.day, next?.event?.id ?? 'no event', next?.harvest);
await page.click('.booktabs [data-kind="town"]'); await page.waitForTimeout(1100);
if (await has('.backtolist')) { await page.click('.backtolist'); await page.waitForTimeout(1100); }
await page.click('.spellcard:has-text("Blossom Festival") .castbtn'); await card('potion');
await page.waitForTimeout(700); await shot('charging');
await page.click('.gorulers, button:has-text("Rulers")'); await shot('rulers', 900);
await page.click('.gotown'); await page.waitForTimeout(700); await close(); await shot('food-goes-up');
/* ---- five minutes left: the practice arena ---- */
await page.click('[aria-label^="Look what I can do"]'); await page.waitForSelector('.play.growth'); await shot('plants', 700);
await page.click('.arenabtn'); await page.waitForSelector('.arranks'); await shot('arena', 700);
await page.click('.mytable'); await page.waitForSelector('.mygrid'); await page.click('.mygrid button[data-at="7,8"]'); await shot('my-facts');
await page.click('.arback'); await page.click('.anyone'); await page.waitForSelector('.anygrid'); await shot('any-fighter'); await page.click('.anycard[data-unit="wyrm"]'); await page.click('.arrank[data-level="4"]'); await page.click('.arcard.jam'); await page.waitForSelector('.startcard'); await shot('jam-starts');
await page.click('.startcard[data-from="7"]'); await page.waitForSelector('.beattrack'); await shot('jam-level-7', 1800);
// The same code again starts it over, and nothing is left of the first time.
await page.goto('https://verde.test/'); await page.click('text=Save codes'); await page.fill('textarea[aria-label="Paste a save code"]', readFileSync(CODE, 'utf8').trim()); await page.click('text=⬇ Load'); await page.waitForSelector('text=is back'); await page.click('text=Back to the title'); await page.click('.realmgo'); await page.waitForSelector('.screen.play'); await page.waitForTimeout(600);
if ((await hook<{ day: number }>('realm')).day !== saved.day) { console.log('   the code didn’t start it over'); process.exitCode = 1; }
await browser.close();
console.log('Every stop is there.');
