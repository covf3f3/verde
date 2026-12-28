/**
 * Verde · check the sound board (preview.mjs) the way Sean opens it: served with a published page's rules, which refuse a
 * fetch of the page's own data. Presses every button and says which play no recorded clip. Only wings, Rally and the horn
 * should be on that list, because they're made in code. Run it before every publish of the page.
 *
 *     node tools/sfx/check_page.cjs <page.html>
 */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs');
(async () => {
  const html = '<!doctype html><html><head><meta charset=utf8></head><body>' + fs.readFileSync(process.argv[2], 'utf8') + '</body></html>';
  const csp = process.argv[3] === 'open' ? {} : { 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: blob:; media-src data: blob:; connect-src 'self'" };
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html', ...csp }); r.end(html); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 160))); p.on('pageerror', (e) => errs.push('page: ' + e.message));
  await p.addInitScript(() => { window.__n = []; const o = AudioContext.prototype.createBufferSource; AudioContext.prototype.createBufferSource = function () { const s = o.call(this), st = s.start.bind(s); s.start = (...a) => { const d = s.buffer?.getChannelData(0); let pk = 0; if (d) for (let i = 0; i < d.length; i += 7) pk = Math.max(pk, Math.abs(d[i])); window.__n.push([s.buffer?.duration.toFixed(3), pk.toFixed(2)]); return st(...a); }; return s; }; });
  await p.goto(`http://localhost:${srv.address().port}/`);
  const rows = await p.$$eval('#new [data-row]', (x) => x.map((e) => [e.dataset.row, e.querySelectorAll('.opts button').length]));
  let silent = 0, all = 0;
  for (const [row, n] of rows) { const seen = []; for (let i = 0; i < n; i++) { await p.evaluate(() => { window.__n = []; }); await p.click(`#new [data-row="${row}"] .opts button >> nth=${i}`); await p.waitForTimeout(700); const g = await p.evaluate(() => window.__n); all++; const rec = g.filter(([d, pk]) => d !== '1.000' && Number(pk) > 0.03); if (!rec.length) silent++; seen.push(rec.map(([d]) => d).join('+') || '-'); } console.log(row.padEnd(18), seen.join(' | ')); }
  console.log(`${silent} of ${all} options play no recorded clip`, [...new Set(errs)].slice(0, 3));
  await p.click('summary');
  for (const sel of ['#takes button', '#units button', '#other button', '#demo']) { const n = await p.locator(sel).count(), quiet = []; for (let i = 0; i < n; i++) { await p.evaluate(() => { window.__n = []; }); const l = p.locator(sel).nth(i); await l.click(); await p.waitForTimeout(sel === '#demo' ? 8000 : 520); const g = (await p.evaluate(() => window.__n)).filter(([d, pk]) => d !== '1.000' && Number(pk) > 0.03); if (!g.length) quiet.push(await l.evaluate((e) => `${e.closest('.card')?.querySelector('h3').textContent ?? ''} ${e.textContent}`)); } console.log(sel, n, 'buttons; no recorded clip:', quiet.join(', ') || 'none'); }
  console.log('warning shown:', await p.isVisible('#bad')); await p.evaluate(() => { window.VERDE_ART.sfx = {}; }); await p.click('#new [data-row="conjurer-attack"] .opts button >> nth=1'); await p.waitForTimeout(200); console.log('with no clips:', await p.textContent('#bad'));
  await b.close(); srv.close();
})();
