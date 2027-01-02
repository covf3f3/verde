/* Verde · the page for people outside the district (index.html, on GitHub Pages), played in Chromium as a visitor would.
 *
 * Run:  node tools/launcher/e2e_web.cjs [folder for pictures]
 *
 * covf3f3.github.io is answered from the working tree and jsDelivr from git, at the very commits the released game names. It checks that the released game opens,
 * that a realm is still there after the page is closed and opened again, that there's no account to save to, and that the page asks nobody else for anything.
 */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..'), OUT = process.argv[2] || '', URL_ = 'https://covf3f3.github.io/verde/';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.json': 'application/json' };
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${yes ? '' : `  <- ${more}`}`); };

async function wire(ctx, others, opts = {}) {
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url()), type = TYPE[path.extname(u.pathname)] || 'application/octet-stream', cors = { 'access-control-allow-origin': '*' };
    if (['data:', 'blob:', 'about:'].includes(u.protocol)) return route.continue();
    if (u.host === 'covf3f3.github.io') { const f = path.join(ROOT, u.pathname.replace(/^\/verde\//, '') || 'index.html'); return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: type === 'application/octet-stream' ? TYPE['.html'] : type }) : route.fulfill({ status: 404, body: '' }); }
    const m = /^\/gh\/covf3f3\/verde@([0-9a-f]{40})\/(.+)$/.exec(u.pathname);
    if (/^(cdn|fastly|gcore)\.jsdelivr\.net$/.test(u.host) && m) { if (opts.down) return route.abort(); try { return route.fulfill({ body: fileAt(m[1], decodeURIComponent(m[2])), contentType: type, headers: cors }); } catch { return route.fulfill({ status: 404, body: '', headers: cors }); } }
    if (!/^(cdn|fastly|gcore)\.jsdelivr\.net$/.test(u.host)) others.push(u.href); // the recorded voices' own engine comes from jsDelivr, too; without it the computer's voice reads
    return route.abort();
  });
}
/** Every file at one commit, unpacked once: the first visit fetches about 1,100 pictures. */
const trees = {}, fileAt = (ref, f) => { trees[ref] ??= (() => { const d = fs.mkdtempSync(path.join(require('os').tmpdir(), 'verde-web-')); execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${ref} play art | tar -x -C "${d}"`]); return d; })(); return fs.readFileSync(path.join(trees[ref], f)); };
const game = async (p) => { await p.waitForSelector('iframe[title="Verde"]', { timeout: 30000 }); const g = await (await p.$('iframe[title="Verde"]')).contentFrame(); await g.waitForSelector('.titlepanel', { timeout: 90000 }); return g; };
const snap = async (p, name) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); } };

(async () => {
  const browser = await chromium.launch(), others = [], errors = [], want = /version: '([^']+)', ref: '([0-9a-f]{40})'/.exec(fs.readFileSync(path.join(ROOT, 'play/launch.js'), 'utf8'));
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' }); await wire(ctx, others);
  let p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(URL_); let g = await game(p); await p.waitForTimeout(1500); await snap(p, '1-title');
  const info = await p.evaluate(() => ({ launch: window.VERDE_LAUNCH, account: typeof window.VERDE_ACCOUNT, robots: document.querySelector('meta[name=robots]')?.content, title: document.title }));
  ok(`it opens the released game, ${want[1]}`, info.launch.version === want[1] && want[2].startsWith(info.launch.tag), JSON.stringify(info));
  ok('there’s no account to save to, and search engines are asked to leave it out', info.account === 'undefined' && info.robots === 'noindex' && info.title === 'Verde', JSON.stringify(info));
  const words = async () => (await g.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  console.log('     the title says:', (await words()).slice(0, 220));
  // A new realm, all the way to the map
  await g.click('text=Plant a new realm'); await p.waitForTimeout(600); await snap(p, '2-new');
  const next = async () => { await g.click('footer .go'); await p.waitForTimeout(500); };
  await g.click('.thumb >> nth=4'); await next();
  await g.fill('#f-name', 'Marigold'); await g.fill('#f-realm', 'Mossmere'); await g.click('[data-title="Keeper"]'); await g.click('[data-voice="norman"]'); await next();
  await g.click('.people >> nth=0'); await next();
  for (const n of [0, 1, 2]) await g.click(`.talent >> nth=${n}`).catch(() => undefined); await next();
  await g.click('.plant', { timeout: 15000 }); await g.waitForSelector('.planted'); await p.waitForTimeout(800); await snap(p, '3-planted');
  for (let k = 0; k < 4 && !(await g.$('.maparea')); k++) { await g.click('footer .go, .planted .go, button.go').catch(() => undefined); await p.waitForTimeout(1200); }
  const made = !!(await g.$('.maparea')); ok('a visitor can make a ruler and reach the map', made); await p.waitForTimeout(1200); await snap(p, '4-map');
  await p.close(); p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(URL_); g = await game(p); await p.waitForTimeout(1200); await snap(p, '5-again');
  ok('closed and opened again, the realm is still there, in this browser only', /Saved on this/.test(await words()) && !/Saved in your account/.test(await words()), (await words()).slice(0, 300));
  ok('the page asks nobody but GitHub Pages and jsDelivr for anything', others.length === 0, [...new Set(others)].slice(0, 4).join(' '));
  ok('no errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
  for (const [name, d] of [['ipad', { ...devices['iPad (gen 7) landscape'] }], ['phone', { ...devices['iPhone 13 landscape'] }]]) { const { defaultBrowserType, ...o } = d, c = await browser.newContext(o); await wire(c, others); const q = await c.newPage(); await q.goto(URL_); await game(q); await q.waitForTimeout(1500); await snap(q, `6-${name}`); await c.close(); }
  { const c = await browser.newContext(); await wire(c, [], { down: true }); const q = await c.newPage(); await q.goto(URL_); await q.waitForFunction(() => /can’t reach/.test(document.getElementById('verde-boot').textContent), null, { timeout: 15000 }).catch(() => undefined); ok('with jsDelivr down, it says so in plain words', /Verde can’t reach its files right now/.test(await q.innerText('#verde-boot'))); await c.close(); }
  await browser.close(); for (const d of Object.values(trees)) fs.rmSync(d, { recursive: true, force: true }); console.log(bad ? `${bad} FAILED` : 'All checks passed.'); process.exit(bad ? 1 : 0);
})();
