/* Verde · end-to-end test of the title and ruler-creation screens, in Chromium (Playwright).
 *
 * Run:  node tools/game/build.mjs && node tools/game/e2e.cjs [screenshot-dir]
 *
 * The game runs exactly as students get it: the Apps Script launcher page (served by the built
 * Code.gs, with google.script.run wired to its real server functions on a stand-in for one
 * student's account storage), then play/launch.js, then play/game/verde.html in its frame.
 * launch.js is pointed at the working tree's build. A stand-in voice records every spoken line and
 * sends word events, so the talking mouth can be checked.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SHOTS = process.argv[2] || '';
const codeGs = fs.readFileSync(path.join(ROOT, 'launcher/apps-script/Code.gs'), 'utf8');
const launchJs = fs.readFileSync(path.join(ROOT, 'play/launch.js'), 'utf8')
  .replace(/var GAME = \{[^}]*\};/, "var GAME = { version: 'test', ref: 'worktree', file: 'play/game/verde.html' };");
const rot13 = (s) => s.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b); });

function account() {
  const data = {};
  const api = {
    getProperties: () => ({ ...data }), getProperty: (k) => (k in data ? data[k] : null),
    setProperty: (k, v) => { data[k] = String(v); }, setProperties: (o) => { Object.assign(data, o); }, deleteProperty: (k) => { delete data[k]; },
  };
  let served = '';
  const HtmlService = { XFrameOptionsMode: { ALLOWALL: 1 }, createHtmlOutput(h) { served = h; const o = { setTitle: () => o, addMetaTag: () => o, setXFrameOptionsMode: () => o }; return o; } };
  const gs = new Function('PropertiesService', 'HtmlService', codeGs + '; return { doGet, verdeList, verdeLoad, verdeSave, verdeRemove };')({ getUserProperties: () => api }, HtmlService);
  return { data, gs, page: () => { gs.doGet({ parameter: {} }); return served; } };
}

async function chromebook(browser, acct) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 647 } });
  await ctx.route(/jsdelivr\.net\/gh\/covf3f3\/verde@([^/]+)\/(.+)$/, (route) => {
    const file = route.request().url().match(/@[^/]+\/(.+)$/)[1];
    const body = file === 'play/launch.js' ? launchJs : fs.readFileSync(path.join(ROOT, file), 'utf8');
    route.fulfill({ body, contentType: 'text/plain; charset=utf-8', headers: { 'access-control-allow-origin': '*' } });
  });
  await ctx.route(/^https:\/\/script\.test\/exec/, (route) => route.fulfill({ body: acct.page(), contentType: 'text/html' }));
  await ctx.exposeBinding('__gas', async (_s, name, args) => {
    await new Promise((r) => setTimeout(r, 60));
    try { return { ok: JSON.parse(JSON.stringify(acct.gs[name](...args) ?? null)) }; } catch (e) { return { err: String(e.message) }; }
  });
  await ctx.addInitScript(() => {
    if (window === window.top && location.hostname === 'script.test') {
      const runner = (h = {}) => new Proxy({}, { get(_t, k) {
        if (k === 'withSuccessHandler') return (f) => runner({ ...h, ok: f });
        if (k === 'withFailureHandler') return (f) => runner({ ...h, fail: f });
        return (...args) => { window.__gas(k, args).then((r) => (r.err ? h.fail && h.fail(new Error(r.err)) : h.ok && h.ok(r.ok))); };
      } });
      window.google = { script: { run: runner() } };
    }
    // A stand-in voice: records lines, fires a word event every 120 ms.
    window.__spoken = [];
    window.__mouthOpen = 0;
    class U { constructor(t) { this.text = t; } }
    window.SpeechSynthesisUtterance = U;
    let timer = 0;
    const fake = {
      getVoices: () => ['iol-network', 'iom-local', 'tpc-network'].map((c) => ({ name: 'Android Speech Services by Google en-us-x-' + c, lang: 'en-US', localService: c.endsWith('local') })),
      cancel() { clearInterval(timer); },
      speak(u) {
        window.__spoken.push(u.text);
        (window.__said = window.__said || []).push({ text: u.text, voice: (u.voice && u.voice.name) || '', pitch: u.pitch });
        const words = u.text.split(/\s+/);
        setTimeout(() => {
          u.onstart && u.onstart();
          let i = 0;
          timer = setInterval(() => {
            if (i < words.length) { u.onboundary && u.onboundary({ name: 'word', charLength: words[i].length }); i++; return; }
            clearInterval(timer); u.onend && u.onend();
          }, 120);
        }, 20);
      },
      addEventListener() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  });
  return ctx;
}

const fails = [];
const ok = (label, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}${cond ? '' : '  <- ' + detail}`); if (!cond) fails.push(label); };

async function game(page) {
  const handle = await page.waitForSelector('iframe[title="Verde"]', { timeout: 15000 });
  const f = await handle.contentFrame();
  await f.waitForSelector('.screen', { timeout: 15000 });
  return f;
}
const text = (f) => f.$eval('#stage', (s) => s.innerText);
/** Everything on screen stays inside the 1024 x 576 stage. */
const fits = (f) => f.evaluate(() => {
  const st = document.getElementById('stage').getBoundingClientRect(), k = st.width / 1024, bad = [];
  for (const el of document.querySelectorAll('.screen *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || el.closest('.codes')) continue;
    const x1 = (r.right - st.left) / k, y1 = (r.bottom - st.top) / k, x0 = (r.left - st.left) / k, y0 = (r.top - st.top) / k;
    if (x0 < -1 || y0 < -1 || x1 > 1025 || y1 > 577) bad.push(`${el.tagName}.${el.className} ${Math.round(x0)},${Math.round(y0)}-${Math.round(x1)},${Math.round(y1)}`);
  }
  return bad;
});
async function shot(f, page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}
async function step(f, page, name) {
  const bad = await fits(f);
  ok(`${name}: everything fits the 1024 x 576 stage`, bad.length === 0, bad.slice(0, 3).join(' | '));
  ok(`${name}: has a read-aloud button`, (await f.$$('.speak')).length > 0);
  await shot(f, page, name);
}

(async () => {
  const browser = await chromium.launch();
  const student = account();

  // ---- a first visit: plant a realm
  const book1 = await chromebook(browser, student);
  const page = await book1.newPage();
  await page.goto('https://script.test/exec');
  let f = await game(page);
  await f.waitForSelector('.title .actions');
  ok('title: welcomes a new player', (await text(f)).includes('Plant your first realm'));
  ok('title: the parade of rulers shows closed mouths', (await f.$$('.parade .portrait')).length === 12 && (await f.$$eval('.mouth', (ms) => ms.filter((m) => getComputedStyle(m).display !== 'none').length)) === 0);
  await step(f, page, '0-title');
  await f.click('text=Plant a new realm');

  const shown = (fr) => fr.$$eval('.mouth', (ms) => ms.filter((m) => getComputedStyle(m).display !== 'none' && m.getBoundingClientRect().width > 0).length);
  ok('step 1: every portrait shows its closed mouth until it speaks', (await shown(f)) === 0, `${await shown(f)} open mouths drawn`);
  await f.click('.thumb >> nth=4');
  ok('step 1: ruler 05 chosen, title follows the portrait', (await f.$$('.thumb.on')).length === 1 && (await text(f)).includes('From the marigold fields'));
  await step(f, page, '1-ruler');
  await f.click('footer .go');

  ok('step 2: Next waits for names', await f.$eval('footer .go', (b) => b.disabled));
  await f.fill('#f-name', rot13('Shpxl'));
  await f.fill('#f-realm', 'Mossmere');
  ok('step 2: a rude name is turned away, kindly', (await text(f)).includes('Let’s choose a different name') && await f.$eval('footer .go', (b) => b.disabled));
  await f.fill('#f-name', 'Mari<gold>9');
  ok('step 2: names keep letters only', (await f.inputValue('#f-name')) === 'Marigold');
  ok('step 2: the full name shows', (await text(f)).includes('Queen Marigold of Mossmere') && !(await f.$eval('footer .go', (b) => b.disabled)));
  await f.click('[aria-label="Roll a realm name"]');
  ok('step 2: the dice roll a realm name', (await f.inputValue('#f-realm')).length > 3);
  await f.fill('#f-realm', 'Mossmere');
  await step(f, page, '2-names');
  await f.click('footer .go');

  await f.click('.people >> nth=0');
  ok('step 3: the Hive is chosen', (await text(f)).includes('✓ Chosen'));
  await step(f, page, '3-people');
  await f.click('footer .go');

  for (const n of [0, 6, 9]) await f.click(`.talent >> nth=${n}`);
  ok('step 4: three leaves grown', (await text(f)).includes('3 of 3 leaves grown'));
  await f.click('.talent >> nth=2');
  ok('step 4: a fourth talent asks for a swap', (await text(f)).includes('Tap a chosen talent to swap it out') && (await f.$$('.talent.on')).length === 3);
  await step(f, page, '4-talents');
  await f.click('[aria-label="Read this aloud"] >> nth=1').catch(() => {});
  await f.click('footer .go');

  // Watch the mouth from inside the game frame while the greeting plays.
  await f.evaluate(() => { window.__mouthOpen = 0; setInterval(() => { if ([...document.querySelectorAll('.mouth')].some((m) => getComputedStyle(m).display !== 'none')) window.__mouthOpen++; }, 40); });
  await page.waitForTimeout(3600);
  const spoken = await f.evaluate(() => window.__spoken);
  ok('step 5: the ruler greets the player by name', spoken.some((s) => s.includes('I am Queen Marigold of Mossmere')), JSON.stringify(spoken));
  const said = await f.evaluate(() => window.__said);
  const greeting = said.find((s) => s.text.includes('I am Queen'));
  ok('step 5: a queen speaks in a female voice', greeting && /tpc-network/.test(greeting.voice), JSON.stringify(greeting));
  const reader = said.find((s) => s.text.startsWith('Beast Friend') || s.text.startsWith('Green Thumb') || s.text.startsWith('Coin Keeper'));
  ok('step 4: the reader voice reads the cards', reader && /iol-network/.test(reader.voice), JSON.stringify(said.slice(0, 3)));
  ok('step 5: the mouth moves while the ruler speaks', (await f.evaluate(() => window.__mouthOpen)) > 2);
  ok('step 5: the mouth closes when the ruler is done', (await shown(f)) === 0, `${await shown(f)} open mouths drawn`);
  await step(f, page, '5-ready');
  await f.click('.plant');
  await f.waitForSelector('.planted');
  ok('planted: saved on the Chromebook and in the account', (await text(f)).includes('saved on this Chromebook and in your Google account'));
  ok('planted: the account holds it, labeled with the names', JSON.parse(student.data['v1:realm-1:meta'] || '{}').label === 'Queen Marigold of Mossmere');
  await step(f, page, '6-planted');

  await f.click('text=Back to the title');
  await f.waitForSelector('.realm');
  ok('title: the realm is listed on both', (await text(f)).includes('Queen Marigold of Mossmere') && (await text(f)).includes('Saved on this Chromebook') && (await text(f)).includes('Saved in your account'));
  await step(f, page, '7-title-again');
  await f.click('text=Voices');
  await f.waitForSelector('.voices select');
  ok('voices: reader, king and queen can each be chosen', (await f.$$('.voices select')).length === 3 && (await f.$$eval('#voice-King option', (o) => o.length)) === 4);
  await f.selectOption('#voice-Queen', 'Android Speech Services by Google en-us-x-iol-network');
  await f.click('.voice >> nth=2 >> text=Try');
  await page.waitForTimeout(200);
  ok('voices: a chosen voice is used', (await f.evaluate(() => window.__said.at(-1).voice)).endsWith('iol-network'));
  await f.selectOption('#voice-Queen', '');
  await step(f, page, '7b-voices');
  await f.click('text=Back to the title');
  await f.waitForSelector('.realm');

  // ---- reload: still there
  await page.reload();
  f = await game(page);
  await f.waitForSelector('.realm');
  ok('reload: the realm is still there', (await text(f)).includes('Queen Marigold of Mossmere'));

  // ---- save codes
  await f.click('text=Save codes');
  await f.waitForSelector('.codes textarea');
  const code = await f.$eval('.codes textarea', (t) => t.value);
  ok('save codes: a code is shown', /^[A-Za-z0-9_-]{100,}$/.test(code), code.slice(0, 30));
  await step(f, page, '8-codes');

  // ---- a second Chromebook, same account
  const book2 = await chromebook(browser, student);
  const p2 = await book2.newPage();
  await p2.goto('https://script.test/exec');
  let g = await game(p2);
  await g.waitForSelector('.realm');
  ok('second Chromebook: the realm comes from the account', (await text(g)).includes('Queen Marigold of Mossmere') && !(await text(g)).includes('Saved on this Chromebook'));
  await g.click('.realm .go');
  await g.waitForSelector('.planted');
  ok('second Chromebook: it opens', (await text(g)).includes('Welcome back to Mossmere'));

  // ---- a different student pastes the code (a brand-new account)
  const book3 = await chromebook(browser, account());
  const p3 = await book3.newPage();
  await p3.goto('https://script.test/exec');
  g = await game(p3);
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', code);
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  ok('save code: a pasted code brings the realm back', (await text(g)).includes('Queen Marigold of Mossmere is back'));
  await g.fill('textarea[aria-label="Paste a save code"]', code.slice(0, 60));
  await g.click('text=Load');
  await g.waitForFunction(() => /didn’t work/.test(document.body.innerText));
  ok('save code: half a code is turned away', true);

  // ---- remove
  await g.click('text=Back to the title');
  await g.click('text=Remove');
  await g.click('.danger');
  await g.waitForFunction(() => /was removed/.test(document.body.innerText));
  ok('remove: the realm is gone', !(await text(g)).includes('▶'));

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nAll ruler-creation checks passed.');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
