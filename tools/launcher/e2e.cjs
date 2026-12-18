/* Verde · end-to-end test of the Apps Script launcher, in Chromium (Playwright).
 *
 * Run:  node tools/launcher/e2e.cjs [screenshot.png]
 * Needs: the built launcher/apps-script/Code.gs, and Playwright (pre-installed in Claude's workspace).
 *
 * - The launcher page is served by the built Code.gs's own doGet(), and google.script.run calls the
 *   built Code.gs's server functions, backed by a stand-in for Apps Script user storage that
 *   enforces Google's limits (9 KB a value, 500 KB a store). One stand-in = one student account.
 * - jsDelivr is answered from this repo: a commit SHA is read with `git show`, and `main` is the
 *   working tree's play/launch.js (the version about to be merged).
 */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SHOT = process.argv[2] || '';
const codeGs = fs.readFileSync(path.join(ROOT, 'launcher/apps-script/Code.gs'), 'utf8');
const siteEmbed = fs.readFileSync(path.join(ROOT, 'launcher/site-embed.html'), 'utf8');

function account() {
  const data = {};
  const check = () => {
    let total = 0;
    for (const [k, v] of Object.entries(data)) { if (v.length > 9216) throw new Error('value over 9 KB'); total += k.length + v.length; }
    if (total > 512000) throw new Error('store over 500 KB');
  };
  const api = {
    getProperties: () => ({ ...data }),
    getProperty: (k) => (k in data ? data[k] : null),
    setProperty: (k, v) => { data[k] = String(v); check(); },
    setProperties: (o) => { Object.assign(data, o); check(); },
    deleteProperty: (k) => { delete data[k]; },
  };
  let served = '';
  const HtmlService = { XFrameOptionsMode: { ALLOWALL: 1 }, createHtmlOutput(h) { served = h; const o = { setTitle: () => o, addMetaTag: () => o, setXFrameOptionsMode: () => o }; return o; } };
  const gs = new Function('PropertiesService', 'HtmlService', codeGs + '; return { doGet, verdeList, verdeLoad, verdeSave, verdeRemove };')({ getUserProperties: () => api }, HtmlService);
  return { data, gs, page: (params) => { gs.doGet({ parameter: params }); return served; } };
}

// The launcher is tested with launch.js pinned to check E (commit b9c0d29, kept in main's history),
// so this test keeps testing the launcher whatever game launch.js points at now.
const CHECK_E = "var GAME = { version: 'E', ref: 'b9c0d290f5e020bd50902ffe9ce59047b368f3b9', file: 'play/check/verde-check-E.html' };";
function repoFile(ref, file) {
  if (file === 'play/launch.js') {
    const js = ref === 'main' ? fs.readFileSync(path.join(ROOT, file), 'utf8') : execFileSync('git', ['-C', ROOT, 'show', `${ref}:${file}`], { encoding: 'utf8' });
    return js.replace(/var GAME = \{[^}]*\};/, CHECK_E);
  }
  if (ref === 'main') return fs.readFileSync(path.join(ROOT, file), 'utf8');
  return execFileSync('git', ['-C', ROOT, 'show', `${ref}:${file}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
}

async function wire(ctx, acct, opts = {}) {
  const log = [];
  await ctx.route(/^https:\/\/(cdn|fastly|gcore)\.jsdelivr\.net\/gh\/covf3f3\/verde@([^/]+)\/(.+)$/, (route) => {
    if (opts.cdnDown) return route.abort();
    const m = route.request().url().match(/@([^/]+)\/(.+)$/);
    log.push(`${m[1].slice(0, 7)}:${m[2]}`);
    try { route.fulfill({ body: repoFile(m[1], m[2]), contentType: 'text/plain; charset=utf-8', headers: { 'access-control-allow-origin': '*' } }); }
    catch (e) { route.fulfill({ status: 404, body: 'not found' }); }
  });
  await ctx.route(/^https:\/\/script\.test\/exec/, (route) => {
    const u = new URL(route.request().url());
    route.fulfill({ body: acct.page(Object.fromEntries(u.searchParams)), contentType: 'text/html' });
  });
  await ctx.route('https://sites.test/', (route) => route.fulfill({ body: `<!doctype html><html><body>${siteEmbed}</body></html>`, contentType: 'text/html' }));
  await ctx.exposeBinding('__gas', async (_src, name, args) => {
    await new Promise((r) => setTimeout(r, 120));
    try { return { ok: JSON.parse(JSON.stringify(acct.gs[name](...args) ?? null)) }; }
    catch (e) { return { err: String(e.message) }; }
  });
  await ctx.addInitScript(() => {
    if (window !== window.top || location.hostname !== 'script.test') return; // google.script.run exists only in the Apps Script page
    const runner = (h = {}) => new Proxy({}, { get(_t, k) {
      if (k === 'withSuccessHandler') return (f) => runner({ ...h, ok: f });
      if (k === 'withFailureHandler') return (f) => runner({ ...h, fail: f });
      return (...args) => { window.__gas(k, args).then((r) => (r.err ? h.fail && h.fail(new Error(r.err)) : h.ok && h.ok(r.ok))); };
    } });
    window.google = { script: { run: runner() } };
  });
  return log;
}

async function report(page) {
  const frame = await (await page.waitForSelector('iframe[title="Verde"]', { timeout: 15000 })).contentFrame();
  await frame.waitForFunction(() => !document.getElementById('report').value.includes('checking') && !document.getElementById('report').value.startsWith('Waiting'), null, { timeout: 15000 });
  return { frame, text: await frame.$eval('#report', (e) => e.value) };
}

const fails = [];
function expect(label, cond, detail) { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}${cond ? '' : '  <- ' + detail}`); if (!cond) fails.push(label); }

(async () => {
  const browser = await chromium.launch();
  const student = account();

  // One Chromebook: open, reload twice, close the tab and open again.
  const book1 = await browser.newContext({ viewport: { width: 1366, height: 647 } });
  const log1 = await wire(book1, student);
  let page = await book1.newPage();
  await page.goto('https://script.test/exec');
  let r = await report(page);
  console.log('    ' + r.text);
  expect('first visit: through Apps Script, version E', /boot apps-script\/cdn\.jsdelivr\.net launch E@/.test(r.text), r.text);
  expect('first visit: account opened 1, save split into 3 pieces and back unchanged', /acct 1 first \d+ s same \d+ch\/3pc/.test(r.text), r.text);
  expect('older save turned away', /stale ok/.test(r.text), r.text);
  for (let i = 0; i < 2; i++) { await page.reload(); r = await report(page); }
  await page.close();
  page = await book1.newPage();
  await page.goto('https://script.test/exec');
  r = await report(page);
  console.log('    ' + r.text);
  expect('fourth visit, same Chromebook: device 4, account 4', /dev ls4\/idb4/.test(r.text) && /acct 4 /.test(r.text), r.text);
  expect('only the newest save is stored', Object.keys(student.data).filter((k) => k.startsWith('v1:check:')).length === 4, Object.keys(student.data).join(','));
  if (SHOT) await page.screenshot({ path: SHOT });

  // A second Chromebook, same student account: the account count carries over, the device count starts fresh.
  const book2 = await browser.newContext({ viewport: { width: 1366, height: 647 } });
  await wire(book2, student);
  const p2 = await book2.newPage();
  await p2.goto('https://script.test/exec');
  r = await report(p2);
  console.log('    ' + r.text);
  expect('second Chromebook: account 5, device 1', /acct 5 /.test(r.text) && /dev ls1\/idb1/.test(r.text), r.text);

  // jsDelivr unreachable on the first Chromebook: Verde opens from the copies on the device.
  await book1.unroute(/jsdelivr/);
  await book1.route(/jsdelivr/, (route) => route.abort());
  const p3 = await book1.newPage();
  await p3.goto('https://script.test/exec');
  r = await report(p3);
  console.log('    ' + r.text);
  expect('jsDelivr down: opens from the saved copies, account still 6', /boot apps-script\/saved copy launch E@\w+ from saved copy on this device/.test(r.text) && /acct 6 /.test(r.text), r.text);

  // Preview link: launch.js comes from the commit named in the link.
  const head = execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const book3 = await browser.newContext();
  const log3 = await wire(book3, account());
  const p4 = await book3.newPage();
  await p4.goto(`https://script.test/exec?preview=${head}`);
  r = await report(p4);
  expect('preview link loads launch.js from that commit', log3[0] === `${head.slice(0, 7)}:play/launch.js` && r.text.includes('/preview-' + head.slice(0, 7)), log3.join(' ') + ' | ' + r.text);

  // The first launcher (the Site box) still opens the page, and says it can't keep account saves.
  const book4 = await browser.newContext();
  await wire(book4, account());
  const p5 = await book4.newPage();
  await p5.goto('https://sites.test/');
  r = await report(p5);
  expect('old Site box: opens, no account', /boot site-box/.test(r.text) && /acct none/.test(r.text), r.text);

  console.log(`    jsDelivr requests on the first Chromebook: ${[...new Set(log1)].join(', ')}`);
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nAll launcher checks passed.');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
