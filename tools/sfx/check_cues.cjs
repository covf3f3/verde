/**
 * Verde · check the minigames' sound board (cueboard.mjs) the way Sean opens it, under a published page's rules (they refuse a fetch of the
 * page's own data). Presses every button, and renders every take to measure it: how long, how loud above 300 Hz (what a Chromebook's
 * speaker can play), and its peak. Says what's silent, clipped, or much louder or softer than its row. Claude can't hear, so this is its ear.
 *
 *     node tools/sfx/check_cues.cjs <page.html> [screenshot folder]
 */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs');
(async () => {
  const html = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width"></head><body>' + fs.readFileSync(process.argv[2], 'utf8') + '</body></html>';
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html', 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: blob:; media-src data: blob:; connect-src 'self'" }); r.end(html); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 900 } }), errs = [];
  p.on('console', (m) => m.type() === 'error' && !/fonts\.g|ERR_/.test(m.text()) && errs.push(m.text().slice(0, 160))); p.on('pageerror', (e) => errs.push('page: ' + e.message));
  await p.addInitScript(() => { window.__n = 0; for (const [C, f] of [[AudioBufferSourceNode, 'start'], [OscillatorNode, 'start']]) { const o = C.prototype[f]; C.prototype[f] = function (...a) { window.__n++; return o.apply(this, a); }; } });
  await p.goto('http://localhost:' + srv.address().port + '/');
  let bad = 0;
  const say = (t) => { bad++; console.log('  ✗ ' + t); };
  const table = await p.evaluate(async () => {
    const { LINE, POTION, RHYTHM, POPUP, playCue, useAudio } = window.VERDE_CUES, SR = 32000, out = [];
    for (const row of [...RHYTHM, ...POPUP, ...LINE, ...POTION]) for (const [i, t] of row.takes.entries()) {
      const a = new OfflineAudioContext(1, SR * 2, SR);
      useAudio(a); playCue(t.cue); await new Promise((r) => setTimeout(r, 60));
      const x = (await a.startRendering()).getChannelData(0);
      // what a small speaker plays: two passes of a 300 Hz high-pass
      const hp = (s) => { const k = Math.exp(-2 * Math.PI * 300 / SR), y = new Float32Array(s.length); for (let j = 1; j < s.length; j++) y[j] = k * (y[j - 1] + s[j] - s[j - 1]); return y; };
      const y = hp(hp(x)); let peak = 0, end = 0, start = -1, loud = 0;
      for (let j = 0; j < x.length; j++) { peak = Math.max(peak, Math.abs(x[j])); if (Math.abs(x[j]) > 0.01) { end = j; if (start < 0) start = j; } }
      for (let j = 0; j + 1600 < y.length; j += 400) { let e = 0; for (let m = j; m < j + 1600; m++) e += y[m] * y[m]; loud = Math.max(loud, Math.sqrt(e / 1600)); }
      out.push({ id: row.id, i, says: t.says, peak, start: start / SR, end: end / SR, db: 20 * Math.log10(loud + 1e-6) });
    }
    return out;
  });
  await p.reload();
  for (const id of [...new Set(table.map((t) => t.id))]) {
    const row = table.filter((t) => t.id === id), mid = row.map((t) => t.db).sort((x, y) => x - y)[2];
    console.log(id);
    for (const t of row) {
      console.log('  ' + 'ABCD'[t.i] + ' ' + t.says.padEnd(36) + ' ' + t.start.toFixed(2) + '–' + t.end.toFixed(2) + ' s  peak ' + t.peak.toFixed(2) + '  loud ' + t.db.toFixed(1) + ' dB');
      if (t.peak > 0.98) say('clips'); if (t.db < -34) say('too quiet'); if (Math.abs(t.db - mid) > 6) say('far from its row (' + mid.toFixed(1) + ')');
      await p.evaluate(() => { window.__n = 0; }); await p.click('[data-row="' + id + '"] [data-i="' + t.i + '"]'); await p.waitForTimeout(80);
      if (!(await p.evaluate(() => window.__n))) say('its button plays nothing');
    }
  }
  for (const r of ['beat', 'off', 'oops', 'book', 'two', 'bull', 'potion']) { await p.evaluate(() => { window.__n = 0; }); await p.click('[data-run="' + r + '"]'); await p.waitForTimeout(r === 'potion' ? 9400 : r === 'two' || r === 'bull' ? 3800 : 7000); const n = await p.evaluate(() => window.__n); if (n < 5) say('the ' + r + ' demo plays only ' + n); }
  await p.click('[data-row="bull"] [data-i="1"]'); await p.click('[data-row="bull"] [data-p="1"]'); await p.click('[data-row="bull"] [data-v="-1"]');
  const text = await p.inputValue('#picks'); console.log(text); if (!/eye B \(1 higher, 1 softer\)/.test(text)) say('the picks don’t match');
  if (process.argv[3]) for (const [w, h] of [[1200, 900], [390, 800]]) { await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(150); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) say(w + ' px wide: runs over by ' + over); await p.screenshot({ path: process.argv[3] + '/board-' + w + '.png', fullPage: true }); }
  if (errs.length) say(errs.join(' | '));
  console.log(bad ? bad + ' to look at' : 'Every take plays.');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
