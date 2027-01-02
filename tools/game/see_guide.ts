/**
 * Verde · play a brand-new student's first weeks (M2q): do what each tip says, end the day when there's nothing
 * left to do, and take a picture of every tip and every morning. Prints what was new each day, how many words of
 * instruction the student has read, and anything wrong (a tip off the stage, or lying on what it points to).
 *
 * Run:  node tools/game/build.mjs && npx tsx tools/game/see_guide.ts <folder> [days] [hive|bramble] [everything]
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const { media } = createRequire(import.meta.url)('../media.cjs'); // the events' pictures, from the commit that holds them (M5a)
const { gameHtml } = createRequire(import.meta.url)('./game_html.cjs');
const ROOT = resolve(import.meta.dirname, '../..'), OUT = process.argv[2], DAYS = Number(process.argv[3] ?? 18), PEOPLE = process.argv[4] ?? 'hive';
if (!OUT) { console.error('Name a folder for the pictures.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
/* eslint-disable @typescript-eslint/no-explicit-any */
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: 'reduce' })).newPage();
page.on('pageerror', (e: Error) => console.log('PAGE ERROR', e.message));
await page.addInitScript((everything: boolean) => { (window as any).__VERDE_TEST = { party: 'none', seed: 1028, everything }; }, process.argv[5] === 'everything');
await page.route(/jsdelivr/, (r: any) => { const f = /@[^/]+\/(play\/events\/.+)$/.exec(r.request().url()); if (f) r.fulfill({ body: readFileSync(media(f[1])), contentType: 'image/avif' }); else r.abort(); });
await page.route('https://verde.test/', (r: any) => r.fulfill({ body: gameHtml(), contentType: 'text/html' }));
await page.goto('https://verde.test/');
const hook = () => page.evaluate(() => { const t = (window as any).__VERDE_TEST; return { tip: t.tip, realm: t.realm, problem: t.problem, claim: t.claim, fight: t.fight, plan: t.plan, carts: t.carts }; });
let n = 0, wordsRead = 0;
const told: string[] = [];
const shot = async (name: string) => { await page.waitForTimeout(320); await page.screenshot({ path: join(OUT, `${String(++n).padStart(3, '0')}-${name}.png`) }); };
/** A tip on screen: count its words, look at it once, and check where it sits. */
async function look(): Promise<string | null> {
  await page.waitForTimeout(260);
  if (!(await page.$('.tipbox'))) return null;
  const { tip, realm } = await hook();
  if (!told.includes(tip.id)) {
    told.push(tip.id);
    wordsRead += tip.text.split(/\s+/).length;
    const bad = await page.evaluate(() => {
      const st = document.getElementById('stage')!.getBoundingClientRect(), k = st.width / 1024, b = document.querySelector('.tipbox')!.getBoundingClientRect(), g = document.querySelector('.tiplines rect')!.getBoundingClientRect(), out: string[] = [];
      if (b.left < st.left || b.top < st.top || b.right > st.right || b.bottom > st.bottom) out.push('off the stage');
      if (document.querySelector('.tiplines.lost')) out.push('points at nothing');
      else if (Math.min(b.right, g.right) > Math.max(b.left, g.left) && Math.min(b.bottom, g.bottom) > Math.max(b.top, g.top)) out.push('covers what it points to');
      for (const e of Array.from(document.querySelectorAll('.screen button'))) { const r = e.getBoundingClientRect(); if (e.closest('.tipbox') || !r.width) continue; const w = Math.min(b.right, r.right) - Math.max(b.left, r.left), h = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top); if (w > 6 * k && h > 6 * k) out.push(`over ${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}`); }
      return out;
    });
    console.log(`  day ${realm.day}: ${tip.id}: “${tip.text}”${bad.length ? `  <- ${bad.join('; ')}` : ''}`);
    await shot(`day${realm.day}-${tip.id}`);
  }
  return tip.id;
}
/** A story's plan, or Hank's wagons (M4d): every piece in its place, and a picture of the first one on each day. */
async function pieces(): Promise<void> {
  if (await page.$('.cartboard')) {
    const kinds: string[] = (await hook()).carts;
    console.log(`  day ${(await hook()).realm.day}: Hank’s wagons`);
    await shot(`wagons-${(await hook()).realm.day}`);
    for (const [k, kind] of kinds.entries()) { await page.click(`[data-piece="${k}"]`); await page.click(`.bay[data-cart="${kind}"]`); await page.waitForTimeout(750); }
    await page.click('.cartgo');
    await page.waitForSelector('.bcards');
  }
  if (await page.$('.planboard')) {
    const a = (await hook()).plan, at = a.picks.findIndex((x: any) => x.kind === a.kind);
    console.log(`  day ${(await hook()).realm.day}: a plan (${a.kind}): ${a.told.bits.map((b: any) => (typeof b === 'string' ? b : a.told.vals[b])).join('')}`);
    await shot(`plan-${(await hook()).realm.day}`);
    if (a.sign) { await page.click(`[data-piece="o${'+−×÷'.indexOf(({ join: '+', take: '−', comp: '−', group: '×', part: '×', area: '×', fit: '÷', share: '÷' } as Record<string, string>)[a.kind])}"]`); await page.click('.signgap'); await page.waitForSelector('.plango'); await page.click('.plango'); return; }
    await page.click('[data-piece="story"]');
    await page.click(`.planpick >> nth=${at}`);
    await page.waitForSelector('.planboard.spots');
    await page.click('.chipnum[data-num="0"]');
    await page.click(`.planboard [data-spot="${a.vals[0] === a.told.vals[0] ? 0 : 1}"]`);
    await page.waitForSelector('.plango');
    await page.click('.plango');
  }
}
async function solve(): Promise<void> {
  await page.waitForSelector('.cardwrap2, .evopen');
  if (await page.$('.cartboard')) { await pieces(); return; }
  if (await page.$('.evopen .go')) { await page.waitForTimeout(450); await page.click('.evopen .go'); await page.waitForSelector('.cardwrap2'); }
  if (await page.$('.example .go')) await page.click('.example .go');
  await pieces();
  if (await page.$('.readcard')) { const rd = await page.evaluate(() => (window as any).__VERDE_TEST.reading); await page.click(`.choice >> nth=${rd.order.indexOf(rd.right)}`); } else {
    if (await page.$('.pinboard')) { const { right, from, to } = await page.evaluate(() => (window as any).__VERDE_TEST.pins); for (const at of right) { const b = (await (await page.$('.pinboard svg'))!.boundingBox())!; await page.mouse.click(b.x + b.width * (from + ((to - from) * at) / 100), b.y + b.height * 0.5); } await page.click('.pinbox .go'); }
    const p = (await hook()).problem, check = await page.$('.callbtn') ? (await hook()).claim : null; // an advisor's work (M3a): always called right
    if (check) { console.log(`  day ${(await hook()).realm.day}: ${check.right ? 'right' : 'wrong'} work to check: ${p.ask}`); await shot(`check-${(await hook()).realm.day}`); await page.click(`.callbtn.${check.right ? 'right' : 'wrong'}`); }
    if (check?.right) { /* settled already */ }
    else if (p.entry === 'choice') await page.click(`.choice >> nth=${p.choices.findIndex((c: any) => c.correct)}`);
    else {
      const f = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(p.answer.display);
      if (p.entry === 'fraction') { await page.fill('.fbox.w', f ? f[1] ?? '' : p.answer.display); if (f) { await page.fill('.fbox.n', f[2]); await page.fill('.fbox.d', f[3]); } } else await page.fill('.answer', p.answer.display.replace(/,/g, ''));
      await page.click('button:has-text("Check")');
    }
  }
  if (await page.$('.whybtn')) { const { whys, idea } = (await hook()).claim; await page.waitForTimeout(420); await page.click(`.whybtn >> nth=${whys.findIndex((w: any) => w.idea === idea)}`); }
  await page.waitForSelector('.result .pay, button:has-text("See what happened")', { timeout: 8000 }).catch(async (e: unknown) => { await shot('stuck'); throw e; });
  await page.waitForTimeout(420);
  if (await page.$('button:has-text("See what happened")')) { await page.click('button:has-text("See what happened")'); await page.waitForTimeout(500); }
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(150);
}
const toTown = async () => { for (const s of ['.gotown', 'button:has-text("Back to town")', 'button:has-text("◀ Town")', 'button:has-text("◀ Back")']) if (!(await page.$('.play.town')) && await page.$(s)) { await page.click(s); await page.waitForTimeout(150); } };
/** Walk the ruler toward a hex, as far as today's moves go. */
async function walkTo(x: number, y: number): Promise<void> {
  if (!(await page.$('.play.island'))) { await toTown(); await page.click('.gomap'); }
  await page.waitForTimeout(150);
  for (let k = 0; k < 5; k++) {
    const { realm } = await hook();
    if (realm.hero.x === x && realm.hero.y === y || !realm.movesLeft) return;
    const at = await page.$$eval('.hex.walk', (els: Element[], [tx, ty, C]: number[]) => els.map((e) => Number(e.getAttribute('data-i'))).sort((a, b) => Math.hypot(a % C - tx, Math.floor(a / C) - ty) - Math.hypot(b % C - tx, Math.floor(b / C) - ty))[0], [x, y, COLS]);
    if (at === undefined) return;
    await tapHex(at);
    if (await page.$('.cardwrap2')) await solve();
  }
}
/** Put up the building a tip led to. */
async function build(name: RegExp): Promise<void> {
  await page.waitForSelector('.yard');
  for (const c of await page.$$('.bcard')) if (name.test(await c.innerText())) { const b = await c.$('.go:not([disabled])'); if (b) { await b.click(); await solve(); return; } }
  await toTown();
}

// ---- the ruler
await page.click('button:has-text("Plant a new realm")');
await page.click('footer .go');
await page.fill('#f-name', 'Marigold'); await page.fill('#f-realm', 'Mossmere'); await page.click('[data-title="Captain"]'); await page.click('[data-voice="cori"]'); await page.click('footer .go');
await page.click(`.people >> nth=${PEOPLE === 'hive' ? 0 : 1}`); await page.click('footer .go');
await page.click('button:has-text("This ruler’s picks")'); await page.click('footer .go');
await page.click('.plant'); await page.click('text=🗺️ Go to the map'); await page.waitForSelector('.play.island');
console.log(`${PEOPLE}: a new student`);
await look();
await shot('day1-map');
const COLS = 144;
/** Bring a hex into view and tap it, then walk there. */
async function tapHex(i: number): Promise<void> {
  await page.evaluate((k: number) => (window as any).__VERDE_TEST.lookAt(k), i);
  await page.waitForTimeout(120);
  const b = await (await page.$(`.hex[data-i="${i}"]`))?.boundingBox();
  if (!b) return;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(120);
  const go = await page.$('.site .go');
  if (go && !/Visit/.test(await go.innerText())) { await go.click(); await page.waitForTimeout(280); }
}
const step = async () => { const h = await page.$$eval('.hex.walk', (els: Element[]) => els.map((e) => Number(e.getAttribute('data-i')))); if (h.length) await tapHex(h[Math.floor(h.length / 2)]); };
if ((await look()) === 'seedling') await step();
await look();
await page.click('button:has-text("Plant a town here")').catch(async () => { await step(); await page.click('button:has-text("Plant a town here")'); });
await page.fill('#f-town', 'Clover Hollow'); await page.click('text=🌱 Plant it');
await page.waitForSelector('.play.town');
for (let day = 1; day <= DAYS; day++) {
  for (let k = 0; k < 14; k++) { // cards first, then whatever the tips say, until the day is quiet
    if (await page.$('.evopen, .cardwrap2')) { await solve(); continue; }
    if (await page.$('.songbox')) { // a rhythm game (M5c): each note waits, so press the right drum whenever one does
      await shot(`day${day}-song`);
      for (let n = 0; n < 400 && !(await page.$('.songgo')); n++) { await page.evaluate(() => { const b = (window as any).__VERDE_TEST.beat; if (b?.open() && b.lap() >= b.beats.due[b.at()] - 8) document.dispatchEvent(new KeyboardEvent('keydown', { key: ['a', 'w', 'd'][b.beats.hits[b.at()]], bubbles: true })); }); await page.waitForTimeout(90); }
      await page.waitForTimeout(450); await page.click('.songgo'); await page.waitForTimeout(200); continue;
    }
    if (await page.$('.rvbtns')) { await page.waitForSelector('.rvbtns.shown'); await page.click('.rvbtns .go'); await page.waitForTimeout(200); await toTown(); continue; }
    if (await page.$('.tohappened')) { await page.waitForTimeout(400); await page.click('.tohappened'); await page.waitForTimeout(150); continue; }
    if (await page.$('.evend .go')) { await page.waitForTimeout(400); await page.click('.evend .go'); await page.waitForTimeout(150); continue; } // Old Man Chekhovsky's second picture
    if (await page.$('.raidscreen')) { // raiders (M2z): look, then face them if they're here
      await shot(`day${day}-raid`);
      if (await page.$('.raidscreen button:has-text("Hear Rusty")')) { await page.click('.raidscreen button:has-text("Hear Rusty")'); await page.waitForTimeout(200); await solve(); await shot(`day${day}-raid-call`); await page.click('button:has-text("Hold the gate")'); await page.waitForTimeout(400); }
      else if (await page.$('.raidscreen button:has-text("Stay indoors")')) await page.click('.raidscreen button:has-text("Stay indoors")');
      else await page.click('.raidscreen button:has-text("Back to town")');
      await page.waitForTimeout(200); continue;
    }
    if (await page.$('.fightbox')) {
      await page.waitForSelector('.fbtop button:has-text("Auto-battle"):not([disabled])', { timeout: 60000 }); await look(); await shot(`day${day}-battle`);
      if (await page.$('.tipgot')) await page.click('.tipgot');
      await page.click('.fbtop button:has-text("Auto-battle")'); await page.waitForSelector('.news.big', { timeout: 60000 }); await shot(`day${day}-battle-over`); await page.click('button:has-text("Continue")'); await page.waitForTimeout(200); continue;
    }
    if (await page.$('.play.harvest .go')) { await page.click('.play.harvest .go'); await page.waitForTimeout(150); continue; }
    if (await page.$('.callscreen')) { await page.click('.callscreen button:has-text("Attack")'); await page.waitForTimeout(300); continue; }
    if (await page.$('.newsnote')) { if (k < 3) await shot(`day${day}-morning`); await page.click('.newsnote .close'); await page.waitForTimeout(150); }
    if (await page.$('.play.town')) await page.waitForTimeout(900); // a building may still be filling in
    const id = await look();
    if (id === 'farm') { await page.click('.plotbtn[data-b="farm"]'); await shot(`day${day}-yard`); await build(/Farm/); }
    else if (id === 'goods') { await page.click('.plotbtn[data-b="lumber"]:not(.needs), .plotbtn[data-b="quarry"]:not(.needs)'); await shot(`day${day}-yard`); await build(/Lumber|Quarry/); }
    else if (id === 'nest') { await page.click('.plotbtn[data-b="dwelling"]'); await shot(`day${day}-yard`); await build(/Nest|Drey/); }
    else if (id === 'market') { await page.click('.plotbtn[data-b="market"]'); await build(/Market/); }
    else if (id === 'stage') { await page.click('.plotbtn[data-b="stage"]'); await shot(`day${day}-yard`); await build(/Dance Floor|Bandstand/); }
    else if (id === 'hall') { await page.click('.halltag'); await shot(`day${day}-hall-page`); const go = await page.$('.hallgo:not([disabled])'); if (go) { await go.click(); await solve(); } }
    else if (id === 'part') { await page.click('.partbtn'); await shot(`day${day}-part`); await solve(); }
    else if (id === 'workshop' || id === 'tower' || id === 'palace') { await page.click(`.plotbtn[data-b="${id}"]`); await build(id === 'workshop' ? /Workshop/ : id === 'tower' ? /Tower/ : /Golden Hive|Great Abbey/); }
    else if (id === 'raid') { await page.click('.raidbtn'); await page.waitForTimeout(200); }
    else if (id === 'wall') { if (PEOPLE === 'hive') { await page.click('.goyard'); await shot(`day${day}-yard-wall`); await build(/Wall/); } else await page.click('.tipgot'); }
    else if (id === 'grand') { await page.click('.goyard'); await shot(`day${day}-yard-grand`); await build(/Grand/); }
    else if (id === 'second') { await page.click('.traintab.second'); await page.waitForTimeout(200); await shot(`day${day}-second`); const go = await page.$('.trainbtn:not([disabled])'); if (go) await go.click(); await page.waitForTimeout(200); await toTown(); }
    else if (id === 'laborer') { await page.click('.jobstep.laborer .jobbtn.more'); await page.waitForTimeout(200); await shot(`day${day}-laborer`); }
    else if (id === 'show') { await page.click('.jobstep.entertainer .jobbtn.more'); await page.waitForTimeout(200); await shot(`day${day}-show`); }
    else if (id === 'festival') { await page.click('.moodchip'); await page.waitForTimeout(200); await page.click('.festgo'); await shot(`day${day}-festival`); await solve(); }
    else if (id === 'farmers') { await page.click('.folk:not(.farmer)'); await page.click('.folk:not(.farmer)').catch(() => {}); }
    else if (id === 'explore') await page.click('.gomap');
    else if (id === 'numbers') { await page.click('.goods .good'); await page.waitForTimeout(200); await shot(`day${day}-details`); await page.click('.details .close'); }
    else if (id === 'caravan') { await page.click('.caravan'); await page.waitForTimeout(600); if (await page.$('.cartboard')) await pieces(); const go = await page.$('.bcard .go:not([disabled])'); if (go) { await go.click(); await solve(); } await toTown(); }
    else if (id === 'gift') { await page.click('.growthbtn'); await page.waitForTimeout(300); await page.click('.gotown'); await page.waitForTimeout(200); } // (the bar at the bottom has gone everywhere since M3v)
    else if (id === 'lore') { await page.click('.magicbtn'); await page.waitForTimeout(200); }
    else if (id === 'research') { await page.click('.offers button'); await page.waitForTimeout(200); }
    else if (id === 'train') { await page.click('.trainbtn'); await page.waitForTimeout(200); }
    else if (id === 'cast') { await page.click('.castbtn'); await page.waitForTimeout(200); if (await page.$('.cardwrap2')) await solve(); }
    else if (id === 'sprout') { await page.click('.goyard'); await page.click('.seedbox .go'); await page.waitForTimeout(300); }
    else if (id && id !== 'night') { await page.click('.tipgot'); }
    else if (await page.$('.play.island')) { // look around: walk, or face what a tip showed
      const r = (await hook()).realm;
      if (r.movesLeft > 0 && k < 9) { await step(); if (await page.$('.cardwrap2, .fightbox')) continue; if (k > 6) await toTown(); } else await toTown();
      if (await page.$('.play.town') && k > 6) break;
    } else {
      const r = (await hook()).realm;
      if (r.towns[0].built.includes('dwelling') && (await page.$('.gotroops')) && !told.includes('take') && k < 6 && !(await page.$('.troopsbox'))) { await page.click('.gotroops'); await page.waitForTimeout(150); await look(); if (!(await page.$('.tipbox'))) await toTown(); if (k > 3) break; continue; }
      if (r.towns[0].nest && !told.includes('second') && (await page.$('.gotroops')) && k < 6) { await page.click('.gotroops'); await page.waitForTimeout(200); if ((await look()) === 'second') continue; await toTown(); }
      if (day > 12 && !told.includes('power') && (await page.$('.magicbtn'))) { await page.click('.magicbtn'); await page.waitForTimeout(150); await look(); if (await page.$('.tipgot')) await page.click('.tipgot'); await toTown(); continue; }
      if (r.magic.known.length && !told.includes('cast') && (await page.$('.magicbtn'))) { await page.click('.magicbtn'); await page.waitForTimeout(150); await look(); if (await page.$('.tipgot')) await page.click('.tipgot'); await page.click('button:has-text("Spellbook")').catch(() => {}); await page.waitForTimeout(150); continue; }
      const g = r.towns[0].garrison.some(Boolean), a = r.army.some(Boolean), t = r.towns[0];
      if (g && !a && k < 12) { // the first troops: fetch them, then look for the first fight
        await walkTo(t.x, t.y); await toTown(); await page.click('.gotroops'); await page.waitForTimeout(200); await look();
        if (await page.$('.slotrow:not(.away)')) { if (await page.$('.tipgot')) await page.click('.tipgot'); await page.click('.slotrow >> nth=0 >> .tslot:not(.empty)'); await page.click('.slotrow >> nth=1 >> .tslot >> nth=0'); await page.waitForTimeout(150); }
        await toTown(); break;
      }
      if (a && !told.includes('battle')) {
        await toTown(); await page.click('.gomap'); await page.waitForTimeout(200); await look(); if (await page.$('.tipgot')) await page.click('.tipgot');
        const near = r.monsters.filter((m: any) => !m.done).sort((p: any, q: any) => Math.hypot(p.x - r.hero.x, p.y - r.hero.y) - Math.hypot(q.x - r.hero.x, q.y - r.hero.y))[0];
        await walkTo(near.x, near.y);
        await page.waitForTimeout(300);
        if (await page.$('.cardwrap2')) await solve();
        if (await page.$('.callscreen')) { await page.click('.callscreen button:has-text("Attack")'); await page.waitForTimeout(500); }
        if (await page.$('.fightbox')) { await look(); if (await page.$('.tipgot')) await page.click('.tipgot'); await page.click('button:has-text("Auto-battle")'); await page.waitForSelector('.play.harvest .go', { timeout: 60000 }); await page.click('.play.harvest .go'); }
        await toTown(); break;
      }
      break;
    }
  }
  for (let k = 0; k < 4 && !(await page.$('.play.town, .play.island')); k++) await toTown();
  await toTown();
  if (day === 1) console.log(`  words of instruction on day 1: ${wordsRead}`);
  if (day === 7) console.log(`  words of instruction in the first week: ${wordsRead}`);
  await page.click('button:has-text("End Day")', { timeout: 4000 }).catch(async () => { await shot(`day${day}-stuck`); console.log(`  day ${day}: no End Day on screen`); });
  await page.waitForTimeout(250);
}
const { realm } = await hook();
console.log(`  ${told.length} tips by day ${realm.day}, ${wordsRead} words: ${told.join(', ')}`);
console.log(`  math problems each day, days 1 to ${realm.dayMoves.length}: ${realm.dayMoves.join(' ')} (first week: ${realm.dayMoves.slice(0, 7).reduce((x: number, y: number) => x + y, 0)})`);
console.log(`  built: ${realm.towns.map((t: any) => t.built.join(' ')).join(' | ')}; army and garrisons: ${JSON.stringify([realm.army, ...realm.towns.map((t: any) => t.garrison)].flat().filter(Boolean))}`);
await browser.close();
