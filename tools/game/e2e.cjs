/* Verde · end-to-end test of the title, ruler creation and the realm's first week, in Chromium (Playwright).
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

const { checkSums, countSums } = require('../math/check_sums.cjs');
const ROOT = path.resolve(__dirname, '..', '..');
const SHOTS = process.argv[2] || '';
const codeGs = fs.readFileSync(path.join(ROOT, 'launcher/apps-script/Code.gs'), 'utf8');
const launchJs = fs.readFileSync(path.join(ROOT, 'play/launch.js'), 'utf8')
  .replace(/var GAME = \{[^}]*\};/, "var GAME = { version: 'test', ref: 'worktree', file: 'play/game/verde.html' };");
const crypto = require('crypto');
// The teacher code's stand-in for this test: the repo is public, so the test never uses the real passphrase.
const TEST_PHRASE = 'moss grows on the north side';
const TEST_HASH = crypto.createHash('sha256').update('verde-teacher-v1:' + TEST_PHRASE).digest('hex');
const rot13 = (s) => s.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b); });

function account(owner = {}) { // owner: the launcher project's own script properties (class codes, M3l)
  const data = {};
  const api = {
    getProperties: () => ({ ...data }), getProperty: (k) => (k in data ? data[k] : null),
    setProperty: (k, v) => { data[k] = String(v); }, setProperties: (o) => { Object.assign(data, o); }, deleteProperty: (k) => { delete data[k]; },
  };
  let served = '';
  const HtmlService = { XFrameOptionsMode: { ALLOWALL: 1 }, createHtmlOutput(h) { served = h; const o = { setTitle: () => o, addMetaTag: () => o, setXFrameOptionsMode: () => o }; return o; } };
  const gs = new Function('PropertiesService', 'HtmlService', codeGs + '; return { doGet, verdeList, verdeLoad, verdeSave, verdeRemove, verdeClass };')({ getUserProperties: () => api, getScriptProperties: () => ({ getProperty: (k) => owner[k] ?? null }) }, HtmlService);
  return { data, gs, page: (url) => { gs.doGet({ parameter: Object.fromEntries(new URL(url || 'https://script.test/exec').searchParams) }); return served; } };
}

/* ---- music (music.ts) [Sean 12/18] */
const { media } = require('../media.cjs'); // the music and the events' pictures, from the commits that hold them (M5a)
const musicUrls = [];
const MUSIC_REF = fs.readFileSync(path.join(ROOT, 'src/game/music.ts'), 'utf8').match(/MUSIC_REF = '([0-9a-f]{40})'/)[1];
/* ---- the events' pictures (eventart.ts, M2p) [Sean 12/22] */
const eventUrls = [];
const EVENTS_REF = fs.readFileSync(path.join(ROOT, 'src/game/eventart.ts'), 'utf8').match(/EVENTS_REF = '([0-9a-f]{40})'/)[1];
let noPictures = false; // the last check: a Chromebook that can't reach them
/* ---- the game's own pictures and sounds, one file each (boot.ts, M3n) [Sean 12/25] */
const artUrls = [];
let artDown = () => false; // which of these requests fail (`pictures`)
const ART_MIME = { avif: 'image/avif', webp: 'image/webp', png: 'image/png', ogg: 'audio/ogg' };
const musicNow = (f) => f.evaluate(() => window.__VERDE_TEST.music || {});
async function musicIs(f, id, what) {
  const ids = [].concat(id);
  await f.waitForFunction((want) => { const m = window.__VERDE_TEST.music || {}; return want.includes(m.id) && m.playing; }, ids, { timeout: 4000 }).catch(() => undefined);
  const m = await musicNow(f);
  ok(`music: ${what}`, ids.includes(m.id) && m.playing, JSON.stringify(m));
}
const BATTLE = ['battle-boss', 'battle-legend', 'battle-theme', 'battle-choir', 'battle-pursuit'];

let slowBook = 0; // how long each of the pop-up book's pictures takes to come, in ms
/** A Chromebook's tab. `motion`: 'reduce' skips the walk animation (the first two Chromebooks); the third one watches it. */
async function chromebook(browser, acct, motion = 'reduce') {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 647 }, reducedMotion: motion });
  await ctx.route(/jsdelivr\.net\/gh\/covf3f3\/verde@([^/]+)\/(.+)$/, async (route) => {
    const url = route.request().url(), file = url.match(/@[^/]+\/(.+)$/)[1];
    if (file.startsWith('art/')) {
      artUrls.push(url);
      if (artDown(url)) route.abort(); else route.fulfill({ body: fs.readFileSync(path.join(ROOT, file)), contentType: ART_MIME[file.split('.').pop()], headers: { 'access-control-allow-origin': '*' } });
      return;
    }
    if (file.endsWith('.ogg')) { musicUrls.push(url); route.fulfill({ body: fs.readFileSync(media(file)), contentType: 'audio/ogg', headers: { 'access-control-allow-origin': '*' } }); return; }
    if (/\.(avif|webp)$/.test(file)) { eventUrls.push(url); if (file.includes('/popup/') && slowBook) await new Promise((ok) => setTimeout(ok, slowBook)); if (noPictures) route.abort(); else route.fulfill({ body: fs.readFileSync(media(file)), contentType: ART_MIME[file.split('.').pop()], headers: { 'access-control-allow-origin': '*' } }); return; }
    const body = file === 'play/launch.js' ? launchJs : fs.readFileSync(path.join(ROOT, file), 'utf8');
    route.fulfill({ body, contentType: 'text/plain; charset=utf-8', headers: { 'access-control-allow-origin': '*' } });
  });
  await ctx.route(/^https:\/\/script\.test\/exec/, (route) => route.fulfill({ body: acct.page(route.request().url()), contentType: 'text/html' }));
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
    // The game reports its realm and problem here (ui.ts testHook). Its calendar day is set too: dividing decimals opens on 1/11 and fair shares on 1/19 (skills.ts). The first jobs, taxes and festivals multiply decimals here, unless a scenario says otherwise (M4b). The test picks its map (1028) and the first week's events (events.ts).
    window.__VERDE_TEST = { today: '2026-12-23', plans: 'none', signs: 'none', drums: 'none', voices: 'device', seed: 1028, everything: true, party: 'none', raids: 'none', checks: 'none', neighbors: 'none', keepers: 'none', asks: { found: 'mulw', taxes: 'mulw', festival: 'mulw' }, sounds: [], eventPlan: { 2: 'bumper', 3: 'trickster', 4: 'caravan', 5: 'storm', 6: 'none', 7: 'chekhovsky', 8: 'none', 9: 'none', 85: 'none', 86: 'none', 87: 'none', 88: 'none' } };
    // A line shows only its answers, with the working a tap away (M3q). Here, reading a line's text reads its working too, so a check can ask for either; `shownText` is what a student sees.
    const inner = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');
    window.shownText = (el) => inner.get.call(el);
    Object.defineProperty(HTMLElement.prototype, 'innerText', { configurable: true, set: inner.set, get() {
      let s = inner.get.call(this), at = 0;
      const all = [...(this.matches('[data-full]') ? [this] : []), ...this.querySelectorAll('[data-full]')];
      for (const e of all) {
        if (all.some((o) => o !== e && o.contains(e))) continue;
        const q = inner.get.call(e), i = q ? s.indexOf(q, at) : -1;
        if (i < 0) continue;
        s = s.slice(0, i) + e.dataset.full + s.slice(i + q.length); at = i + e.dataset.full.length;
      }
      return s;
    } });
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
        (window.__said = window.__said || []).push({ text: u.text, voice: (u.voice && u.voice.name) || '', pitch: u.pitch, volume: u.volume });
        const words = u.text.split(/\s+/);
        setTimeout(() => {
          u.onstart && u.onstart();
          let i = 0, at = 0;
          timer = setInterval(() => {
            if (i < words.length) { u.onboundary && u.onboundary({ name: 'word', charIndex: at, charLength: words[i].length }); at += words[i].length + 1; i++; return; }
            clearInterval(timer); u.onend && u.onend();
          }, 120);
        }, 20);
      },
      addEventListener() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  });
  await ctx.addInitScript((h) => { window.__VERDE_TEST.teacherHash = h; }, TEST_HASH);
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
/** Which painted stage of a building going up shows (1 foundation … 4 finished), or '' when not exactly one shows fully. */
const stageShown = (f, id) => f.$$eval(`.townscene [data-b="${id}"] .stg`, (xs) => {
  const on = xs.filter((x) => x.getAttribute('opacity') === '1'), off = xs.filter((x) => x.getAttribute('opacity') === '0');
  return on.length === 1 && off.length === xs.length - 1 ? on[0].getAttribute('data-stage') : '';
});
/** Everything on screen stays inside the 1024 x 576 stage. */
const fits = (f) => f.evaluate(() => {
  const st = document.getElementById('stage').getBoundingClientRect(), k = st.width / 1024, bad = document.querySelector('.screen.toolong') ? ['a button ran off, so the whole screen scrolls (ui.ts keepReach)'] : [];
  for (const el of document.querySelectorAll('.screen *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || el.closest('.codes')) continue;
    const x1 = (r.right - st.left) / k, y1 = (r.bottom - st.top) / k, x0 = (r.left - st.left) / k, y0 = (r.top - st.top) / k;
    if (el.closest('.maparea svg, .maparea .ground')) continue; // the map's hexes and painted land are clipped to the map box, which is checked itself
    if (el.parentElement?.closest('.townscene')) continue; // the town's picture is clipped to its own frame, which is checked itself
    const scene = el.parentElement?.closest('.pscene'); // a number line's landscape is clipped to its own frame too (M4c), but every word on it has to show whole
    if (scene) { const q = scene.getBoundingClientRect(); if (el.tagName === 'text' && (r.left < q.left - 1 || r.right > q.right + 1 || r.bottom > q.bottom + 1 + (/^[\d.]+$/.test(el.textContent) ? 5 : 0) || r.top < q.top - 1)) bad.push(`cut off on the number line: ${el.textContent}`); continue; }
    if (el.parentElement?.closest('.bmlist') || (el.closest('details:not([open])') && !el.closest('summary'))) continue; // the battle's math scrolls inside its box; folded away, it isn't on screen
    if (el.parentElement?.closest('ul.news.long')) continue; // a long harvest scrolls inside its box, which is checked itself
    if (el.closest('.flashbox') || el.closest('.fmrays') || el.classList.contains('pagefx')) continue; // a flash is a strip of frames behind a window one frame wide (M4d)
    if (el.closest('.rtowns')) continue; // Your realm's towns scroll in a box of their own (M4e)
    if (el.closest('.beattrack')) continue; // the drums' notes slide in from past the edge, and the track clips them (M5)
    if (el.closest('.popstage')) continue; // the pop-up book is clipped to the stage (its pages reach past the edges)
    if (el.parentElement?.closest('.tsettings > div, .tcounts, .escroll, .book .spread, .fwall svg, .fspelllist')) continue; // the teacher's lists and the spellbook's scroll inside their boxes, and a wall is cut off at its own; the boxes are checked themselves
    if (el.parentElement?.closest('.crdbox')) continue; // the credits scroll inside their box, which is checked itself
    if (x0 < -1 || y0 < -1 || x1 > 1025 || y1 > 577) bad.push(`${el.tagName}.${el.className} ${Math.round(x0)},${Math.round(y0)}-${Math.round(x1)},${Math.round(y1)}`);
  }
  const tip = document.querySelector('.bar .tip')?.getBoundingClientRect(), bar = document.querySelector('.bar')?.getBoundingClientRect();
  if (tip && (tip.top < bar.top - 1 || tip.bottom > bar.bottom + 1)) bad.push(`the bottom bar's words run past it: ${Math.round((tip.top - bar.top) / k)} above, ${Math.round((tip.bottom - bar.bottom) / k)} below`);
  return bad;
});
async function shot(f, page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}
/** The same save with big stores and a later day, as a fresh save code (deflate-raw + base64url, save.ts). */
function richCode(code, near, ruler) {
  const zlib = require('zlib');
  const d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8'));
  d.seq += 1000;
  d.ruler.realm = 'Goldmere';
  d.ruler.talents = d.ruler.talents.map((t) => (t === 'beast-friend' ? 'drillmaster' : t)); // its battle is drilled: hits × 1.1 and × 0.9 [Sean 12/22]
  d.realm.steps = { ...d.realm.steps, fest: [1766070000000, 1766070000001, 1766070000002, 1766070000003] }; // every estimating step: a keepsake waits
  Object.assign(d.realm, { day: 84, gold: '999999/100', food: 9999, wood: 9999, stone: 9999, harvest: 'done', report: 'done', movesLeft: 6 });
  // M1k: a lair of 4 Rock Golems (10.0) and a band of 3 Thistle Wolves (3.6) right next to the ruler, and an army of 5 Bee Guards (7.5)
  const at = (i) => ({ x: i % COLS, y: Math.floor(i / COLS) });
  d.realm.monsters = [{ id: 1, kind: 'lair', unit: 'golem', count: 4, ...at(near[0]) }, { id: 2, kind: 'wanderer', unit: 'wolf', count: 3, ...at(near[1]) }];
  d.realm.army = { 'bee-guard': 5 }; // the army as it was saved before M1q: counts, not slots
  delete d.realm.towns[0].training; // before M2i every town came with its dwelling
  Object.assign(d.realm.towns[0], { recruits: 5, garrison: [{ unit: 'drone', count: 2 }, null, null, null, null, null, null], built: d.realm.towns[0].built.filter((b) => b !== 'dwelling') });
  if (ruler) d.realm.hero = { x: d.realm.towns[0].x, y: d.realm.towns[0].y }; // M1q: the ruler stands in the first town, next to the monsters
  // M1p: lots of mana, and no spell chosen yet (the top bar's 🔮 shows ✨): it must still fit
  d.realm.magic = { v: 2, split: { n: 20, mana: 7, lore: 7, cast: 6 }, mana: 9999, lore: 0, research: null, known: [], fresh: [], charging: null, globals: [], asleep: false, cutscene: null };
  return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
}

/**
 * The same save with magic under way (M1p): Moonlit Roads 1 Casting short of taking hold, Busy Hands
 * 1 Lore short of blooming, four spells known, and a lair of 4 Rock Golems (10.0) next to the ruler.
 */
function magicCode(code, near) {
  const zlib = require('zlib');
  const d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8'));
  d.seq += 2000;
  d.ruler.realm = 'Starfall';
  const at = (i) => ({ x: i % COLS, y: Math.floor(i / COLS) });
  Object.assign(d.realm, { harvest: 'done', report: 'done', event: null, movesLeft: 6 });
  d.realm.monsters = [{ id: 1, kind: 'lair', unit: 'golem', count: 4, ...at(near[0]) }];
  d.realm.army = { 'bee-guard': 5 };
  d.realm.magic = { v: 2, split: { n: 5, mana: 2, lore: 1, cast: 2 }, mana: 60, lore: 42, research: 'busy-hands', known: ['thornskin', 'lightning', 'pixies', 'moonlit-roads'], fresh: [],
    charging: { spell: 'moonlit-roads', town: 0, need: 540, done: 539, was: 531, quick: true }, globals: [], asleep: false, cutscene: null };
  return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
}

/** Nothing on the Builder's Yard hides under the bottom bar (the stage fit check can't see that). */
const clearOfBar = (f) => f.evaluate(() => {
  const bar = document.querySelector('footer.bar').getBoundingClientRect().top;
  return [...document.querySelectorAll('.bcard, .bcard .go, .seedbox, .skillcard')].every((e) => e.getBoundingClientRect().bottom <= bar + 1);
});

/** A citizen in a job's clothes: Sean's two pictures, loaded and at the button's spot, with just one showing (M2y1); or the coded drawing, by a color of its clothes. */
const dressed = (f, job, color) => f.evaluate(([job, color]) => [...document.querySelectorAll('.folk.' + job)].length > 0 && [...document.querySelectorAll('.folk.' + job)].every((b) => {
  const who = b.querySelector('.fperson');
  if (!who) return !!b.querySelector(`svg path[fill="${color}"], svg path[stroke="${color}"]`);
  const two = [...who.querySelectorAll('img')], at = b.getBoundingClientRect(), seen = two.filter((i) => getComputedStyle(i).opacity === '1');
  const name = { entertainer: /^(hive-dancer|bramble-banjo)$/, laborer: /-laborer$/, farmer: /-farmer$/ }[job];
  return name.test(who.dataset.who) && two.length === 2 && two.every((i) => i.naturalWidth > 60) && seen.length === 1 && Math.abs(seen[0].getBoundingClientRect().bottom - at.bottom) < 12 * at.height / 46;
}), [job, color]);

/** In town, no building's name, empty lot, citizen or the strip of numbers covers another (the fit check can't see that). */
const townClear = (f) => f.evaluate(() => {
  const st = document.getElementById('stage').getBoundingClientRect(), k = st.width / 1024, bad = [];
  const els = [...document.querySelectorAll('.play.town .tag, .play.town .plotbtn, .play.town .folk')].map((e) => [e.className.replace('folk', 'citizen') + ' ' + (e.textContent || '').slice(0, 24), e.getBoundingClientRect()]);
  els.forEach(([a, r], i) => els.slice(i + 1).forEach(([b, q]) => {
    const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
    if (w > 2 * k && h > 2 * k) bad.push(`${a} / ${b} (${Math.round(w / k)} x ${Math.round(h / k)})`);
  }));
  // A keepsake statue may stand in front of another, but no name, sign or citizen may cover one (M3t).
  for (const s of document.querySelectorAll('.play.town .keepsake')) { const q = s.getBoundingClientRect(); for (const [a, r] of els) if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 * k && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2 * k) bad.push(`${a} / a statue`); }
  return bad;
});

/**
 * Every line on screen with an = in it, as text (stacked fractions as 1/3). The engine's own problems
 * and pictures are left out: their verifier re-solves them, and "28 tenths ÷ 4 = 7 tenths" isn't
 * for this reader. An advisor's work (M3a) is left out too: half of it is wrong on purpose, and the verifier
 * works out every step of it.
 */
const sumLines = (f) => f.evaluate(() => {
  const out = [], skip = 'figure, svg, .ask, .choices, .helpbox, .example, .feedback, .result p:not(.pay), .steplist, .calc, .crdbox, .cardwrap2 .answerrow, .teacher, .tdetail, .advwork, .blane';
  const read = (n) => (n.nodeType === 3 ? n.data : n.nodeType !== 1 ? '' : n.matches('.frac') ? n.children[0].textContent + '/' + n.children[1].textContent : n.matches('.whole') ? n.textContent + ' ' : [...n.childNodes].map(read).join(''));
  for (const el of document.querySelectorAll('#stage *')) {
    if (!el.textContent.includes('=') || [...el.children].some((c) => c.textContent.includes('=')) || el.closest(skip) || el.closest('.eqpop') || !el.getClientRects().length) continue; // (the big equation is read from its data-full, below: M4e)
    let at = el;
    while (/^\s*=/.test(read(at)) && at.parentElement) at = at.parentElement; // "5 workers × 1 | = 5": the line is the row
    out.push(read(at));
  }
  // and the working behind every number that can be tapped (M3q)
  for (const el of document.querySelectorAll('#stage [data-full]')) if (el.getClientRects().length && !el.closest(skip.replace(', .cardwrap2 .answerrow', '')) && el.dataset.full.includes('=')) out.push(el.dataset.full);
  return [...new Set(out)];
});
let sumsSeen = 0;

/**
 * How much math a student sees on a screen before tapping anything (12/27) [Sean: "having too many equations on screen at once
 * could be off putting to some kids"]: the equations in view, the ones on a math card apart, and every number. The run ends by
 * naming the busiest screens, and `census.json` beside the pictures has them all.
 */
const census = [];
const mathInView = (f) => f.evaluate(() => {
  const stage = document.querySelector('#stage').getBoundingClientRect(), card = 'figure, .ask, .choices, .helpbox, .example, .feedback, .result, .steplist, .cardwrap2, .teacher, .tdetail';
  const inView = (el) => { if (el.checkVisibility && !el.checkVisibility()) return false; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (!r.width || x < stage.left || x > stage.right || y < stage.top || y > stage.bottom) return false;
    for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflowY !== 'visible' && p.id !== 'stage') { const q = p.getBoundingClientRect(); if (y < q.top || y > q.bottom || x < q.left || x > q.right) return false; }
    return getComputedStyle(el).visibility !== 'hidden'; };
  let eq = 0, onCard = 0, nums = 0;
  const walk = document.createTreeWalker(document.querySelector('#stage'), NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const t = walk.currentNode, el = t.parentElement, n = (t.data.match(/=/g) || []).length, d = (t.data.match(/[0-9][0-9.,]*/g) || []).length; if (!n && !d) continue;
    if (el.closest('.moment, .eqpop.passing, .jpop') || (el.closest('.map, svg, .frac') && !n)) continue; if (!inView(el)) continue; if (el.closest(card)) onCard += n; else { eq += n; nums += d; } }
  return { eq, onCard, nums };
});

/** A gold frame hangs from a pop-up's ::after, so it fits only if the pop-up itself is what it's measured from [Sean 12/28: "the blue background box size doesn't match"]. */
const looseFrames = (f) => f.$$eval('.toast, .newsnote, .armybox', (xs) => (document.body.classList.contains('framed') ? xs : []).filter((x) => x.offsetWidth).flatMap((x) => {
  const a = getComputedStyle(x, '::after'), w = parseFloat(a.width) + 34, t = parseFloat(a.height) + 34; // 26 of border on each side, 9 of it outside
  return Math.abs(w - x.clientWidth) > 2 || Math.abs(t - x.clientHeight) > 2 ? [`${x.className} ${x.clientWidth}x${x.clientHeight}, frame ${Math.round(w)}x${Math.round(t)}`] : [];
}));

async function step(f, page, name) {
  await f.evaluate(() => new Promise((done) => setTimeout(done, 20))); // a long tip gets smaller a moment after its screen is up
  const bad = await fits(f);
  if (await f.$('.play.town')) {
    // Nothing but names, citizens, empty lots and the statues' sparkles [Sean 12/27] lies on the painting [Sean 12/21: "We need to not have the art covered"].
    const on = await f.$$eval('.scenebox > *', (xs) => xs.filter((x) => !x.matches('svg, .tag, .plotbtn, .folk, .glint')).map((x) => x.className));
    const clear = await f.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(); return b('.townpanel').bottom <= b('.scenebox').top + 1 && b('.play.town .bar').top >= b('.scenebox').bottom - 1; });
    ok(`${name}: the town's painting isn't covered by the town's numbers or the bars`, on.length === 0 && clear, on.join());
    const over = await townClear(f); ok(`${name}: nothing on the town's lawn covers anything else`, over.length === 0, over.slice(0, 3).join(' | ')); }
  ok(`${name}: everything fits the 1024 x 576 stage`, bad.length === 0, bad.slice(0, 3).join(' | '));
  ok(`${name}: has a read-aloud button`, (await f.$$('.speak')).length > 0);
  const lines = await sumLines(f), wrong = lines.flatMap(checkSums);
  sumsSeen += lines.reduce((n, l) => n + countSums(l), 0);
  if (lines.length) ok(`${name}: every sum on screen is true (${lines.length})`, wrong.length === 0, wrong.slice(0, 4).join(' | '));
  const v = await mathInView(f); census.push({ name, ...v });
  // Three at most before a tap [Sean 12/27], except where the math is the thing itself: a battle, the Lore Tree's bar, two artifacts worked out after a guess, and a panel the student opened.
  if (v.eq > 3 && !(await f.$('.fightbox, .play.lore, .gcompare, .details, .whybox, .battlemath[open], .scard'))) ok(`${name}: no more than three equations before a tap (${v.eq})`, false, (await f.evaluate(() => window.shownText(document.querySelector('#stage')))).replace(/\s+/g, ' ').slice(0, 600));
  const loose = await looseFrames(f); if (loose.length) ok(`${name}: a pop-up's gold frame fits it`, false, loose.join(' | '));
  await shot(f, page, name);
}


/* ---- the realm's first week (city.ts) */
const hundredths = (dec) => { const [w, fr = ''] = dec.replace(/,/g, '').split('.'); return Number(w) * 100 + Number((fr + '00').slice(0, 2)); };
const copper = (r) => { const [n, d] = r.gold.split('/').map(Number); return (n * 100) / d; };
const realmNow = (f) => f.evaluate(() => window.__VERDE_TEST.realm);
/** The spellbook's tab for a kind of spell (M3k): town, global, summon, combat, across or hex. With only one kind there are no tabs. */
const bookTab = async (f, kind) => { const b = await f.$(`.booktabs [data-kind="${kind}"]`); if (b) await b.click(); };
const saved = (f) => f.evaluate(() => window.__VERDE_TEST.saving());
async function clickAt(f, page, sel) {
  const b = await (await f.$(sel)).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

const pageErrors = [];

/** The map (island.ts): 144 × 144 hexes in odd-r rows. */
const COLS = 144;
function hexDist(i, j) {
  const cube = (k) => { const x = k % COLS, y = Math.floor(k / COLS), q = x - (y - (y & 1)) / 2; return [q, y, -q - y]; };
  const [a, b] = [cube(i), cube(j)];
  return Math.max(...a.map((v, n) => Math.abs(v - b[n])));
}
function hexNeighbors(i) {
  const x = i % COLS, y = Math.floor(i / COLS);
  const d = y & 1 ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  return d.map(([dx, dy]) => (y + dy) * COLS + x + dx);
}
/**
 * The walkable hexes a student could tap now: [index, moves], for hexes whose middle is in view and
 * not under the map's buttons or the overview map. (Hexes just outside the view are drawn too.)
 */
const walkHexes = (f) => f.$$eval('.hex.walk', (gs) => gs.filter((g) => {
  const r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  return !!hit && g.contains(hit);
}).map((g) => [Number(g.getAttribute('data-i')), Number(/, (\d+) moves? away$/.exec(g.getAttribute('aria-label'))[1])]));
const camNow = (f) => f.evaluate(() => window.__VERDE_TEST.cam);

/** Put an answer in, the way a student would: the number box, or the stacked fraction boxes. */
async function putAnswer(f, p, text) {
  if (p.entry === 'fraction') {
    const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
    await f.fill('.fbox.w', m ? m[1] || '' : text);
    await f.fill('.fbox.n', m ? m[2] : '');
    await f.fill('.fbox.d', m ? m[3] : '');
  } else await f.fill('.answer', text);
}

/** An event's picture shows whole, on the stage, with no words or buttons on it [Sean 12/21: "We need to not have the art covered"]. */
const artClear = (f) => f.evaluate(() => {
  const k = document.getElementById('stage').getBoundingClientRect().width / 1024, p = document.querySelector('.evpic').getBoundingClientRect(), im = document.querySelector('.evpic img'), bad = [];
  if (Math.abs(p.width / p.height - im.naturalWidth / im.naturalHeight) > 0.02) bad.push(`cropped: ${Math.round(p.width / k)} x ${Math.round(p.height / k)}`);
  if (p.width / k < 470) bad.push(`only ${Math.round(p.width / k)} wide`);
  for (const e of document.querySelectorAll('.screen button, .screen p, .screen h2, .evband, .evline')) { const q = e.getBoundingClientRect(); if (q.width && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) bad.push(e.className || e.tagName); }
  return bad;
});
/** A painted event opens on its picture, with the story below it (M2p). Look, then go on to the problem. */
async function meet(f, page, name, id, title) {
  await f.waitForSelector('.evopen .evpic img');
  const t = await text(f), bad = await artClear(f);
  ok(`${name}: the event opens on its own picture, with the story below and no math yet`, t.includes(title) && !(await f.$('.cardwrap2')) && (await f.$eval('.evpic img', (i) => i.src)).endsWith(`/play/events/${id}-1.avif`) && (await f.$eval('.evpic img', (i) => i.alt)).length > 30, t.slice(0, 120));
  ok(`${name}: the whole picture shows, and nothing covers it`, bad.length === 0, bad.join());
  await step(f, page, `${name}-picture`);
  if (id === 'bumper') {
    await f.click('.evlook');
    const [a, b] = await f.evaluate(() => ['.evpic', '#stage'].map((q) => { const x = document.querySelector(q).getBoundingClientRect(); return [x.x, x.y, x.width, x.height].map(Math.round); }));
    ok(`${name}: 🔍 shows the picture as big as the screen, and a tap puts it back`, a.every((v, i) => Math.abs(v - b[i]) <= 2) && (await f.click('.evpic').then(() => artClear(f))).length === 0, `${a} / ${b}`);
  }
  await page.waitForTimeout(400); // the button ignores presses for a moment, so the key that ended the day can't skip the picture
  await f.click('.evopen .go');
  await f.waitForSelector('.cardwrap2');
  ok(`${name}: only the picture's tall middle stays beside the problem, and the advisor can tell the story again`, (await f.$$('.evstrip img')).length === 1 && !(await f.$('.evpic')) && (await f.$$('.evwho .speak')).length === 1);
}

/** What an event says for the problem on the card (tales.ts), or null; and how many steps the card shows, with the story's first step. */
const wordsNow = (f) => f.evaluate(() => window.__VERDE_TEST.words);
const stepsIn = (p, w) => p.worked.length + (w && w.setup ? 1 : 0);

/** Put a sort's three cards in their lanes, or the first one in a lane where it doesn't belong (scaling, M3h). */
async function sortIt(f, p, right) {
  for (const [k, c] of p.sort.cards.entries()) await f.click(`.sortrow >> nth=${k} >> .slot >> nth=${right || k ? c.lane : (c.lane + 1) % p.sort.lanes.length}`);
  await f.click('.sortside button:has-text("Check")');
}

/** Answer a problem right or wrong, wherever it is (the card's own, or its win-back twin). */
async function answerIt(f, p, right, k = 0) {
  if (await f.$('.pinboard')) await pinFirst(f, f.page(), 'a direct answer');
  if (p.sort) { await sortIt(f, p, right); return; }
  if (p.entry === 'choice') { await f.click(`.choice >> nth=${p.choices.map((c, i) => [c, i]).filter(([c]) => c.correct === right).map(([, i]) => i)[k]}`); return; }
  const w = p.choices.find((c) => !c.correct && c.value);
  await putAnswer(f, p, right ? p.answer.display : w ? w.label : '999');
  await f.click('button:has-text("Check")');
}

/**
 * "Where does it live?" (M2o): if the card starts with a number line, put each pin `off` hundredths of the
 * line from its real spot (far off by default, so it earns nothing) and pin it.
 */
async function pinFirst(f, page, name, off = [45, 45]) {
  if (!(await f.$('.pinboard'))) return false;
  const { right, from, to, scene, land } = await f.evaluate(() => window.__VERDE_TEST.pins), hidden = !(await f.$('.answer:visible, .fbox:visible, .choice:visible, .sortside:visible'));
  if (scene) ok(`${name}: the number line lies in the world (${scene}), and nothing on it is the answer yet (M4c)`, hidden && !(await f.$('.preal')) && !!(await f.$('.pinbox .pscene')));
  else ok(`${name}: a number line comes first, with only its ends labeled, and the answer waits`, hidden && !land && (await f.$$('.pinhouse')).length === 0 && (await f.$$('.pinbox .pinsvg text')).length === 2);
  for (const [k, spot] of right.entries()) {
    const b = await (await f.$('.pinboard svg')).boundingBox(), at = spot + off[k] > 100 || spot + off[k] < 0 ? spot - off[k] : spot + off[k];
    await page.mouse.click(b.x + b.width * (from + ((to - from) * at) / 100), b.y + b.height * 0.5);
  }
  await step(f, page, `${name}-pins`);
  await f.click('.pinbox .go');
  ok(`${name}: the student's pins stay up while they solve, with no real spots yet`, (await f.$$('.pinstrip .pinflag')).length === right.length && (await f.$$('.pinhouse, .preal')).length === 0);
  return true;
}

/**
 * Work one math card through a plan ('right', 'enter', 'wrong', 'help', 'later'); returns what it paid, in copper (hundredths).
 * After two misses: 'win' or 'lose' tries the twin; with neither, the win-back is skipped.
 */
async function settle(f, page, plan, name) {
  await f.waitForSelector('.cardwrap2');
  if (await f.$('.example')) {
    ok(`${name}: a new rung starts with a different problem, worked out, with a picture`, /Here’s one (like it, )?worked out first/.test(await text(f)) && (await f.$$('.example figure.model svg')).length > 0);
    await step(f, page, `${name}-example`);
    if (plan[0] === 'later') { await f.click('.example button:has-text("Not now"), .example button:has-text("Back")'); return null; }
    await f.click('.example .go');
    const { skill } = await f.evaluate(() => window.__VERDE_TEST.problem);
    if (['cmp', 'round', 'fest'].includes(skill)) ok(`${name}: after the worked example, the student's own ${skill} problem starts on its number line (M2u)`, !!(await f.$('.pinboard:visible, .pinstrip:visible, .feedback .miss')));
  }
  if (plan[0] === 'later') { await f.click('.cardwrap2 button:visible:has-text("Not now"), .cardwrap2 button:visible:has-text("Back")'); return null; }
  await pinFirst(f, page, name);
  let wrongs = 0;
  for (const a of plan) {
    if (a === 'win' || a === 'lose') continue; // after the two misses, below
    const p = await f.evaluate(() => window.__VERDE_TEST.problem);
    if (a === 'help') {
      await f.click('button:has-text("Help me start")');
      const shown = await f.$$eval('.helpbox li', (li) => li.length);
      const all = stepsIn(p, await wordsNow(f));
      ok(`${name}: help shows every step but the last`, shown === all - 1, `${shown} of ${all}`);
      await step(f, page, `${name}-help`);
      continue;
    }
    const right = a !== 'wrong';
    if (p.entry === 'fraction' && !wrongs) {
      ok(`${name}: fractions are stacked, and the answer goes in a whole box and a stacked top-over-bottom box`,
        (await f.$$('.fbox')).length === 3 && (!p.ask.includes('/') || (await f.$$('.ask .frac')).length > 0) && !(await f.$eval('.ask', (e) => e.innerText)).includes('/'));
    }
    if (p.sort) await sortIt(f, p, right);
    else if (p.entry === 'choice') {
      const pick = p.choices.map((c, i) => [c, i]).filter(([c]) => right === c.correct).map(([, i]) => i);
      await f.click(`.choice >> nth=${pick[right ? 0 : wrongs]}`);
    } else {
      const w = p.choices.find((c) => !c.correct && c.value);
      await putAnswer(f, p, right ? p.answer.display : w ? w.label : '999');
      if (a === 'enter') {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(700);
        ok(`${name}: Enter checks the answer and the answer screen stays up`, (await f.$$('.result .pay')).length === 1 && (await f.$$('.cardwrap2')).length === 1);
      } else await f.click('button:has-text("Check")');
    }
    if (a === 'wrong') {
      wrongs++;
      if (wrongs === 1) {
        const steps = await f.$$eval('.helpbox:not([hidden]) li', (li) => li.length);
        ok(`${name}: a miss explains that answer, opens the first steps by itself, and asks for one more try [Sean 12/22]`, (await text(f)).includes('try once more') && !(await text(f)).includes('open the model') && steps === stepsIn(p, await wordsNow(f)) - 1, `${steps} of ${p.worked.length}`);
        await step(f, page, `${name}-miss`);
      }
    }
  }
  if (plan.filter((x) => x === 'wrong').length >= 2) await winBack(f, page, plan.includes('win') ? 'win' : plan.includes('lose') ? 'lose' : 'skip', name);
  const pictured = !!(await f.$('.evstrip')); // an event with its own pictures (its card is gone once it's solved)
  await f.waitForSelector('.result .pay, .tohappened');
  if (await f.$('.tohappened')) { // an event: the math's own picture first, drawn a piece at a time, and then what happened (M3v)
    ok(`${name}: solved, the math’s picture is drawn before the event’s`, (await f.$$('.model.demo svg .lay')).length > 0 && (await f.$$('.demorow .plancap')).length === 1);
    await page.waitForTimeout(400);
    await step(f, page, `${name}-drawn`);
    await f.click('.tohappened');
    await f.waitForSelector('.result .pay, .evend .pay');
  }
  await step(f, page, name);
  if (pictured || (await f.$('.evend'))) {
    const won = !!(await f.$('.evend')), missed = plan.filter((x) => x === 'wrong').length >= 2 && !plan.includes('win');
    ok(`${name}: ${missed ? 'a miss keeps the first picture and ends on its card' : 'solved, the event ends on its second picture, whole, with the answer below'}`, won !== missed && (missed ? !!(await f.$('.evstrip')) : (await f.$eval('.evpic img', (i) => i.src)).endsWith('-2.avif') && (await artClear(f)).length === 0), JSON.stringify([won, missed]));
  }
  const line = await f.$eval('.result .pay', (e) => e.innerText);
  await page.waitForTimeout(400); // Continue ignores presses for a moment after the answer screen opens
  await f.click('button:has-text("Continue")');
  const gold = line.match(/bring in ([\d.]+) gold\.$/); // Harvest Day's taxes
  return gold ? hundredths(gold[1]) : line;
}

/** After two misses (M2m) [Sean 12/22]: the whole problem worked out, then a twin to win back what they cost. */
async function winBack(f, page, how, name) {
  await f.waitForSelector('.winback');
  const p = await f.evaluate(() => window.__VERDE_TEST.problem);
  ok(`${name}: after two misses the whole problem is worked out with its picture, and a win-back is offered`, (await f.$$('.result .worked li')).length === stepsIn(p, await wordsNow(f)) && ((await f.$$('.result figure.model svg')).length > 0 || !p.model) && (await text(f)).includes('Win it back!') && !(await f.$('.result .pay')));
  await step(f, page, `${name}-offer`);
  await page.waitForTimeout(400);
  if (how === 'skip') { await f.click('button:has-text("Skip it")'); return; }
  await f.click('.winback');
  await f.waitForSelector('.twin');
  const q = await f.evaluate(() => window.__VERDE_TEST.twin);
  ok(`${name}: the twin is the same kind of problem with new numbers`, q.skill === p.skill && q.rung === p.rung && q.entry === p.entry && (q.sort ? q.sort.brief !== p.sort.brief : q.ask !== p.ask) && (await text(f)).includes('one try'), `${p.ask} / ${q.ask}`);
  await step(f, page, `${name}-twin`);
  await answerIt(f, q, how === 'win');
  await f.waitForSelector('.result .pay');
  ok(`${name}: the twin is ${how === 'win' ? 'won, and the card says so' : 'worked out too after a miss'}`, how === 'win' ? (await text(f)).includes('You won it all back!') : (await f.$$('.result .worked li')).length === stepsIn(q, await wordsNow(f)) && (await text(f)).includes('Here’s that one, worked out'));
}

/**
 * Rusty's report on a stack (M2l): work it out right, then make the call. A close fight is a comparison
 * whose answer is the call; any other report leads to the call screen, which never says which is greater.
 */
async function workOut(f, page, name, choice, plan = ['right'], first = '1.5') {
  await f.waitForSelector('.cardwrap2');
  const rep = await f.evaluate(() => window.__VERDE_TEST.report), p = await f.evaluate(() => window.__VERDE_TEST.problem);
  const starts = await text(f); // what the card says as it opens; a new kind of problem shows the worked example first
  ok(`${name}: Rusty’s report asks for ${{ cmp: 'a comparison', read: 'a number to write', addsub: 'a total or what’s left', round: 'a number to round' }[rep.skill]}, and says what working it out earns`,
    p.skill === rep.skill && (rep.skill === 'cmp' ? p.spec.args.includes(rep.army) : p.answer.display.replace(/,/g, '') === rep.foe) && (starts.includes(`first hit is × ${first}`) || /Here’s one (like it, )?worked out first/.test(starts)), JSON.stringify([rep, p.ask]));
  const said = String(await settle(f, page, plan, name));
  if (choice === 'attack') ok(`${name}: once it’s worked out, the card says the army’s first hit is × ${first}`, plan.filter((a) => a === 'wrong').length >= 2 || said.includes(`first hit is × ${first}`), said);
  if (rep.skill !== 'cmp') {
    await f.waitForSelector('.callscreen');
    const t = await text(f);
    ok(`${name}: the call screen shows both strengths, and leaves the call to the student`, t.includes(rep.army) && t.includes(rep.foe) && !/is (greater|less|more) than/.test(t));
    await step(f, page, `${name}-call`);
    await f.click(`.callscreen button:has-text("${choice === 'attack' ? 'Attack' : 'Back off'}")`);
  }
  return { rep, said };
}

/** The same save with a rounding event waiting and comparing trades at the market, on steps already met (M2o). */
function lineCode(code) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8'));
  d.seq += 4000;
  d.ruler.realm = 'Lineford';
  const met = (rung) => ({ rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: 1, rung, outcome: 'first' }] });
  Object.assign(d.realm, { day: 20, gold: '20/1', food: '60/1', harvest: 'none', event: { id: 'meteor', state: 'waiting', skill: 'round' }, skills: { ...d.realm.skills, round: met(2), cmp: met(3) }, traded: { day: 20, kinds: [], asks: { wood: 'cmp', stone: 'cmp', food: 'cmp' } } });
  if (!d.realm.towns[0].built.includes('market')) d.realm.towns[0].built.push('market');
  delete d.realm.pins;
  delete d.realm.tried;
  delete d.realm.math; // a realm of somebody else's: linked, it would take on the first student's newer math (M3t)
  return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
}

/**
 * A brand-new student (M2q) [Sean 12/22: just-in-time, and "the complexity needs to build gradually"]: only the
 * farm on day 1, one short tip at a time that never blocks, and each new thing on its own morning.
 */
async function newStudent(browser) {
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { everything: false, quiet: 1500, keepers: 'on', seed: 1030, eventPlan: Object.fromEntries(Array.from({ length: 30 }, (_, k) => [k, 'none'])) }); }); // this start has no forest or hills next door, like 1 in 5: the goods come from the map (M3v)
  await page.goto('https://script.test/exec');
  let g = await game(page);
  await g.click('button:has-text("Plant a new realm")');
  await g.click('footer .go');
  await g.fill('#f-name', 'Marigold'); await g.fill('#f-realm', 'Newleaf'); await g.click('[data-title="Queen"]'); await g.click('[data-voice="cori"]'); await g.click('footer .go');
  await g.click('.people >> nth=0'); await g.click('footer .go');
  for (const n of [0, 6, 9]) await g.click(`.talent >> nth=${n}`);
  await g.click('footer .go');
  ok('new student: with no other realm growing, nobody asks how fast to go', !(await g.$('.pace')));
  await g.click('.plant'); await g.click('text=🗺️ Go to the map');
  await g.waitForSelector('.play.island');
  const tip = async (id) => { await g.waitForFunction((want) => window.__VERDE_TEST.tip?.id === want, id, { timeout: 5000 }).catch(() => undefined); return (await g.evaluate(() => window.__VERDE_TEST.tip?.id)) === id && (await g.$$('.tipbox')).length === 1; };
  /** One tip, on the thing it's about: ringed, in view, not covered by its own bubble, and it can be read aloud. */
  const tipSits = () => g.evaluate(() => {
    const st = document.getElementById('stage').getBoundingClientRect(), b = document.querySelector('.tipbox').getBoundingClientRect(), q = document.querySelector('.tiplines rect').getBoundingClientRect();
    return !document.querySelector('.tiplines.lost') && b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom && !(Math.min(b.right, q.right) > Math.max(b.left, q.left) && Math.min(b.bottom, q.bottom) > Math.max(b.top, q.top)) && !!document.querySelector('.tipbox .speak');
  });
  const endDay = async () => { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(200); if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], `new-taxes-${(await realmNow(g)).day}`); await g.waitForSelector('.play.harvest'); await g.click('button:has-text("Continue")'); await page.waitForTimeout(200); }
    if (await g.$('.rvbtns')) { // a spell bloomed. The first is always Homeward Vine (M4d), which works at once, so the tip about gathering waits for one that gathers
      await g.click('button:has-text("Open the spellbook")');
      const now = await realmNow(g);
      if (now.magic.known.join() === 'homeward') ok('new student: the first spell is the way home, and its page needs no tip', !(await tip('cast')) && !!(await g.$('.castbtn, .homebtn')));
      else if (!now.guide.seen.cast) { if (await g.$('.newsnote')) await g.click('.newsnote .close'); ok('new student: the tip about casting waits in the spellbook for the first spell that gathers', (await tip('cast')) && (await tipSits())); await step(g, page, '68b-cast-tip'); await g.click('.tipgot'); }
      await g.click('.gotown');
    }
    await g.waitForSelector('.play.town');
  };

  ok('new student: the first tip is the Seedling, on the Seedling', (await tip('seedling')) && (await tipSits()));
  ok('new student: day 1 shows no mana, and its bottom line is one sentence', !(await g.$('.magicbtn')) && (await g.$eval('.bar .tip', (e) => e.textContent)) === 'Walk your Seedling 🌱 to a good spot, then plant your first town.');
  await step(g, page, '60-first-tip');
  await clickAt(g, page, `.hex.walk[data-i="${(await walkHexes(g))[0][0]}"]`);
  ok('new student: a tip never blocks: the map takes the tap under it, and the tip stays until it’s done', (await g.$$('.site .go')).length > 0 && (await tip('seedling')));
  await g.click('.site .go');
  await page.waitForTimeout(300);
  ok('new student: walking is doing it, and the next tip points at planting', (await tip('plant')) && (await tipSits()) && !!(await realmNow(g)).guide.seen.seedling);
  await g.click('button:has-text("Plant a town here")');
  await g.fill('#f-town', 'Fernhill'); await g.click('text=🌱 Plant it');
  await g.waitForSelector('.play.town');
  ok('new student: the first town offers a farm, and says nothing of troops, magic or trade', (await tip('farm')) && (await g.$$eval('.plotbtn', (xs) => xs.map((x) => x.dataset.b))).join() === 'farm' && !(await g.$('.troopsbtn, .magicbtn')) && !/Troops|Market|mana|Seedling/.test(await text(g)), (await text(g)).slice(0, 300));
  await step(g, page, '61-first-town');
  await g.click('.plotbtn[data-b="farm"]');
  ok('new student: the Yard has one card, the farm', (await g.$$('.bcard')).length === 1 && !(await g.$('.seedbox')));
  await step(g, page, '62-first-yard');
  await g.click('.bcard .go');
  await settle(g, page, ['right'], '63-first-foundation');
  await g.waitForSelector('.play.town');
  ok('new student: then the tip is End Day', await tip('night'));
  await endDay();
  await g.click('.newsnote .close');
  await g.waitForFunction(() => document.querySelector('.toast'), null, { timeout: 8000 });
  ok('new student: when the farm opens, one voice says what to do', !(await g.$eval('.toast', (e) => e.textContent)).includes('Tap a citizen') && (await tip('farmers')));
  await step(g, page, '64-farmers-tip');
  await g.click('.tipgot');
  ok('new student: "Got it" puts the tip away and remembers it, and the map has the next one (M5h: there are soldiers to take there)', (await tip('explore')) && (await tipSits()) && (await realmNow(g)).guide.seen.farmers[0] === 2, JSON.stringify(await g.evaluate(() => window.__VERDE_TEST.tip)));
  await g.click('.tipgot');
  ok('new student: and then it’s quiet', !(await g.$('.tipbox')));
  await g.click('.howbtn');
  ok('new student: ❔ shows this screen’s tips again', (await g.$$('.tipbox')).length === 1);
  await g.click('.tipgot');
  for (let k = 0; k < 3; k++) await g.click('.folk:not(.farmer)'); // three, now that there are soldiers to feed (M5h)
  ok('new student: three farmers turn the food arrow up', /food\s*(▲|●)/.test((await g.$eval('.hud', (e) => e.innerText)).replace(/\s+/g, ' ')), (await g.$eval('.hud', (e) => e.innerText)).replace(/\s+/g, ' ').slice(0, 160));
  await page.reload();
  g = await game(page);
  await g.click('.realmgo');
  await g.waitForSelector('.play.town');
  await page.waitForTimeout(400);
  ok('new student: a tip that’s done stays done after reopening', !(await g.$('.tipbox')) && (await realmNow(g)).guide.seen.farmers[1] === 2);

  const opened = {};
  for (let day = 3; day <= 17; day++) {
    await endDay();
    const r = await realmNow(g), here = { plots: await g.$$eval('.plotbtn', (xs) => xs.map((x) => x.dataset.b)), troops: !!(await g.$('.gotroops')), mana: !!(await g.$('.magicbtn')) };
    const news = r.news.filter((n) => n.startsWith('✨'));
    if (news.length) opened[r.day] = news.length;
    if (r.day === 4) { ok('new student: day 4 brings wood and stone, and with no forest or hills next door the news sends them to the map [Sean 12/28]', here.plots.includes('lumber') && r.news[0].startsWith('✨ Now you can gather wood and stone. No forest or hills touch Fernhill') && !here.plots.includes('dwelling'), JSON.stringify([here.plots, r.news])); await step(g, page, '65-day4'); await g.click('.newsnote .close'); ok('new student: and the tip points at the Map button', (await tip('goods')) && (await tipSits())); await step(g, page, '65b-goods-tip'); }
    if (r.day === 7) ok('new student: on Harvest Day the caravan has its tip', await tip('caravan'));
    if (r.day === 7) ok('new student: no artifacts are out there before the troops', !r.monsters.some((m) => m.relic) && !r.gear);
    if (r.day === 8) ok('new student: the artifacts come with the first troops, quietly [Sean 12/25]', r.monsters.filter((m) => m.relic).length === 35 && !/artifact/i.test(r.news.join(' ')) && !(await g.$('.gearbtn')));
    if (r.day === 8) { ok('new student: day 8 brings troops, and Rusty’s 2 gold is worked out', here.plots.includes('dwelling') && here.troops && !here.mana && r.news[1].startsWith('🪙 Rusty chips in for them:')); await step(g, page, '66-day8'); await g.click('.newsnote .close'); ok('new student: the nest’s tip shows once the news is closed, never over it', await tip('nest'), JSON.stringify([await g.evaluate(() => window.__VERDE_TEST.tip), r.gold, r.wood, r.works])); await g.click('.tipgot'); }
    if (r.day === 11) ok('new student: still no magic on day 11, and no mana has piled up unseen', !here.mana && r.magic.mana === 0);
    if (r.day === 12) { ok('new student: day 12 brings the Lore Tree', here.mana && (await (await g.$('.newsnote .close')).click().then(() => tip('lore'))) && (await tipSits())); await step(g, page, '67-lore-tip'); await g.click('.magicbtn'); ok('new student: tapping it is doing it, and the Tree’s own tip comes next', (await tip('research')) && (await tipSits())); await step(g, page, '68-research-tip'); await g.click('.offers button'); await g.click('.gotown'); await g.waitForSelector('.play.town'); }
  }
  ok('new student: each new thing came on its own morning', JSON.stringify(opened) === JSON.stringify({ 4: 1, 8: 1, 10: 1, 12: 1, 16: 1 }), JSON.stringify(opened));

  // 💡 hardly ever got pressed, so its tip waits for a student who has stopped (40 quiet seconds; 1.5 in this test)
  await g.click('.goyard');
  const can = await g.$('.bcard .go:not([disabled])');
  if (can) {
    await can.click();
    await g.waitForSelector('.cardwrap2');
    if (await g.$('.example .go')) await g.click('.example .go');
    ok('new student: 💡’s tip waits while the student is still guessing on the line (M4c)', !!(await g.$('.pinboard')) && (await page.waitForTimeout(1900), !(await g.$('.tipbox'))));
    await pinFirst(g, page, '69-help');
    ok('new student: a card that sits quiet points out 💡, once', (await tip('help')) && (await tipSits()));
    await step(g, page, '69-help-tip');
    await g.click('.helpbtn');
    ok('new student: pressing 💡 is doing it', !(await g.$('.tipbox')) && (await realmNow(g)).guide.seen.help[1] > 0);
  } else ok('new student: something can be built by day 17', false);
  await ctx.close();
}

/** A Chromebook that can't reach the pictures still gets the event, the way it looked before them (M2p). */
async function noConnection(browser, code) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8'));
  d.seq += 6000;
  d.ruler.realm = 'Farfield';
  Object.assign(d.realm, { day: 20, wood: 20, harvest: 'none', event: { id: 'storm', state: 'waiting' } });
  noPictures = true;
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await page.goto('https://script.test/exec');
  const g = await game(page);
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Farfield") .go');
  await g.waitForSelector('.cardwrap2');
  ok('events: with no connection to the pictures, the event comes on its card with its advisor, as before', !(await g.$('.evstrip, .evscene')) && (await text(g)).includes('A storm rolls in') && (await g.$$('.advisor .bubble')).length === 1);
  await step(g, page, '56-no-pictures');
  await ctx.close();
  noPictures = false;
}

/**
 * The game's pictures and sounds, one file each (boot.ts, M3n) [Sean 12/25]: the first visit downloads them all from
 * the commit that holds them, the next visit downloads nothing, and an update downloads only what changed. With no
 * way to reach them, or half of them, the game still opens and plays.
 */
async function pictures(browser) {
  const html = fs.readFileSync(path.join(ROOT, 'play/game/verde.html'), 'utf8'), list = JSON.parse(/window\.VERDE_FILES = (\{.*?\}\});<\/script>/.exec(html)[1]), all = Object.keys(list.files);
  let version = 'one', served = html;
  const chrome = async (ctx) => { // this Chromebook's launch.js and game, so a "release" can change them
    await ctx.route(/jsdelivr\.net\/gh\/covf3f3\/verde@[^/]+\/play\/(launch\.js|game\/verde\.html)$/, (route) => route.fulfill({ body: route.request().url().endsWith('launch.js') ? launchJs.replace(/version: 'test', ref: 'worktree'/, `version: '${version}', ref: '${version}'`) : served, contentType: 'text/plain; charset=utf-8', headers: { 'access-control-allow-origin': '*' } }));
    return ctx;
  };
  const visit = async (ctx, words = false) => {
    const was = artUrls.length, page = await ctx.newPage(); page.on('pageerror', (e) => pageErrors.push(e.message));
    if (words) await page.addInitScript(() => { const seen = (window.top.__bootWords = window.top.__bootWords || []); new MutationObserver(() => { const w = document.querySelector('.bw2'); if (w && seen[seen.length - 1] !== w.textContent) seen.push(w.textContent); }).observe(document, { childList: true, subtree: true, characterData: true }); });
    await page.goto('https://script.test/exec');
    const g = await game(page); await g.waitForSelector('.screen.title.home');
    return { page, g, asked: artUrls.slice(was), was: await g.evaluate(() => window.VERDE_BOOTED), painted: await g.$eval('.screen.title.home', (e) => e.classList.contains('painted')) };
  };
  let ctx = await chrome(await chromebook(browser, account()));
  let v = await visit(ctx, true);
  ok('pictures: the first visit downloads every one, once, from the commit that holds them', v.asked.length === all.length && new Set(v.asked).size === all.length && v.asked.every((u) => u.includes(`@${list.ref}/art/`)) && v.was.got === all.length && v.was.as === 'blob' && v.painted, JSON.stringify({ asked: v.asked.length, all: all.length, ...v.was, missing: v.was.missing.length }));
  const words = await v.page.evaluate(() => window.__bootWords || []);
  ok('pictures: while they come, the screen says how many', words.length > 2 && words.some((w) => new RegExp(`^\\d+ of ${all.length} pictures\\.`).test(w)) && !(await v.g.$('.bootwait')), JSON.stringify(words.slice(0, 3)));
  await v.g.waitForTimeout(400); await v.page.close();
  v = await visit(ctx);
  ok('pictures: the next visit downloads none of them', v.asked.length === 0 && v.was.had === all.length && v.painted, JSON.stringify({ asked: v.asked.length, had: v.was.had, ms: v.was.ms }));
  await v.page.close();
  // A release that changes one picture and drops another.
  const changed = 'art/court/hank.avif', gone = 'art/court/rusty.avif', next = { ref: list.ref, files: { ...list.files, [changed]: 'ffffffffffffff' } };
  delete next.files[gone];
  served = html.replace(/window\.VERDE_FILES = \{.*?\}\};/, () => `window.VERDE_FILES = ${JSON.stringify(next)};`); version = 'two';
  v = await visit(ctx);
  ok('pictures: an update downloads only the one that changed', v.asked.length === 1 && v.asked[0].endsWith(changed), v.asked.join());
  await v.g.waitForTimeout(400);
  const kept = await v.g.evaluate(() => new Promise((yes) => { const r = indexedDB.open('verde-art', 1); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').getAllKeys(); q.onsuccess = () => yes(q.result); }; }));
  ok('pictures: the Chromebook lets go of the ones no picture uses anymore', kept.includes('ffffffffffffff') && !kept.includes(list.files[changed]) && !kept.includes(list.files[gone]) && kept.length === new Set(Object.values(next.files)).size, String(kept.length));
  await v.page.close(); await ctx.close();
  // The first host is blocked: the next one answers.
  served = html; version = 'one'; artDown = (u) => u.startsWith('https://cdn.jsdelivr.net');
  ctx = await chrome(await chromebook(browser, account())); v = await visit(ctx);
  ok('pictures: when one jsDelivr address doesn’t answer, the next one does', v.was.missing.length === 0 && v.painted && v.asked.length < all.length + 64, `${v.asked.length} asked, ${v.was.missing.length} missing`);
  await ctx.close();
  // None can be reached: the game opens with its own drawings, then asks again next time.
  artDown = () => true;
  ctx = await chrome(await chromebook(browser, account())); const t0 = Date.now(); v = await visit(ctx);
  ok('pictures: with no way to reach any of them, the game still opens, and soon', !v.painted && v.was.got === 0 && Date.now() - t0 < 15000 && (await text(v.g)).length > 40, `${Date.now() - t0} ms ${(await text(v.g)).slice(0, 80)}`);
  await step(v.g, v.page, '75-no-paintings');
  await v.page.close();
  // Next time half of them come. The rest wait for the visit after.
  artDown = (u) => /[02468bdf]/.test(crypto.createHash('md5').update(u.replace(/^https:..[^/]+/, '')).digest('hex')[0]);
  v = await visit(ctx);
  const half = v.was.got;
  await v.page.close();
  artDown = () => false;
  v = await visit(ctx);
  ok('pictures: a visit that got half of them keeps those, and the next one gets the rest', half > 100 && half < all.length - 100 && v.was.had === half && v.was.got === all.length - half && v.painted, `${half} then ${v.was.got}`);
  await ctx.close();
  // A page that won't show blobs gets them as data.
  served = html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="img-src data: https:">');
  ctx = await chrome(await chromebook(browser, account())); v = await visit(ctx);
  ok('pictures: a page whose rules forbid blobs still shows them all', v.was.as === 'data' && v.painted && (await v.g.$eval('#frame', (i) => i.src.startsWith('data:') && i.naturalWidth > 0)), JSON.stringify({ as: v.was.as }));
  await ctx.close();
}

/** A big town from before moods (M2v) [Sean 12/22]: BB's free festival, a stage, entertainers, a gloomy town and a content one, a festival paid for that makes it joyful [Sean 12/23], and joyful taxes. */
async function moods(browser, code, people) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), act = people === 'hive' ? ['Dance Floor', 'dancer', 'dancers'] : ['Bandstand', 'musician', 'musicians'];
  d.seq += 7000;
  d.ruler.realm = 'Danceford';
  d.ruler.people = people;
  const t0 = d.realm.towns[0];
  Object.assign(d.realm, { day: 40, wood: 20, stone: 9, gold: '20/1', food: '300/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], traded: { day: 0, kinds: [] }, magic: undefined, workShare: undefined,
    towns: [{ ...t0, citizens: 14, jobs: { farmer: 6 }, built: ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market'], recruits: 3, training: null, dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  delete d.realm.festival;
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) }); });
  await page.goto('https://script.test/exec');
  const g = await game(page), n = (x) => `60-${people}-${x}`, chip = () => g.$eval('.moodchip', (e) => e.innerText.replace(/\s+/g, ' ')), panel = () => g.$eval('.details', (e) => e.innerText.replace(/\s+/g, ' '));
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Danceford") .go');
  await g.waitForSelector('.play.town');
  let r = await realmNow(g);
  ok(`${people} moods: a big town from an older save opens on a free festival, and BB says why`, r.festival?.gift === true && r.festival.until === 47 && (await text(g)).includes('This festival is on me') && (await chip()).includes('Content'), JSON.stringify(r.festival));
  await step(g, page, n('1-gift'));
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  await g.click('.goyard');
  await g.waitForSelector('.builtrow');
  ok(`${people} yard: what’s built steps back to a line of chips, and the ${act[0]} has the room`, (await g.$$('.builtchip:not(.hallchip)')).length === 5 && (await g.$$('.hallchip')).length === 1 && (await g.$$('.bcard')).length === (people === 'hive' ? 3 : 2) && (await text(g)).includes(act[0]) && (await text(g)).includes(act[2]) && !(await text(g)).includes('Thorn Hedge')); // the stage, the Hive's wall (M2z; the Bramble's hedge is never for sale), then the dwelling's second level (M2y)
  await step(g, page, n('2-yard'));
  await g.click('.bcard[data-b="stage"] .go');
  await settle(g, page, ['right'], n('3-foundation'));
  await g.waitForSelector('.play.town');
  for (let k = 0; k < 7 && !(await realmNow(g)).towns[0].built.includes('stage'); k++) { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(250); }
  await g.waitForSelector('.jobstep.entertainer', { timeout: 8000 });
  ok(`${people} stage: it opens, and the town can have ${act[2]}`, (await g.$eval('.jobstep.entertainer', (e) => e.innerText)).includes(act[2]), await g.$eval('.jobstep.entertainer', (e) => e.innerText));
  while ((await realmNow(g)).festival.until > (await realmNow(g)).day) {
    await g.click('footer button:has-text("End Day")');
    await page.waitForTimeout(250);
    if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('4-gift-taxes')); await g.click('button:has-text("Continue")'); }
    await g.waitForSelector('.play.town');
  }
  r = await realmNow(g);
  const c0 = r.towns[0].citizens;
  ok(`${people} moods: when the festival ends, the town is short of cheer, and the news says so`, r.towns[0].mood === 'gloomy' && r.news.some((x) => x.includes('festival is over')) && r.news.some((x) => x.includes('is gloomy')) && (await chip()).includes('Gloomy'), JSON.stringify(r.news));
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  await step(g, page, n('5-gloomy'));
  const base = c0 - 6 + 6 * 0.5;
  ok(`${people} moods: a gloomy town does 3/4 of its work, worked out on its chip`, /× 3\s*4/.test(await chip()) && Math.abs(Number(await g.$eval('.workdone b', (e) => e.textContent)) - base * 0.75) < 1e-9, await chip());
  await g.click('.moodchip');
  await g.waitForSelector('.details');
  ok(`${people} moods: a tap shows the cheer made and needed, and how far short it is`, (await panel()).includes(`${c0} − 8`) && (await panel()).includes(`${c0 - 8} − 2 = ${c0 - 10} short, so the town is gloomy.`) && (await panel()).includes('A festival would lift it to content'), await panel());
  await step(g, page, n('6-panel'));
  await g.click('.details .close');
  // a tap on a citizen goes round the jobs; ＋ does the same
  await g.click('.folk:not(.farmer):not(.entertainer) >> nth=0');
  ok(`${people} jobs: a tap makes a worker a farmer`, (await realmNow(g)).towns[0].jobs.farmer === 7);
  await g.click('.folk.farmer >> nth=0');
  ok(`${people} jobs: a tap makes a farmer a ${act[1]}, dressed for the show`, JSON.stringify((await realmNow(g)).towns[0].jobs) === '{"farmer":6,"entertainer":1}' && await dressed(g, 'entertainer', '#7a4fb0'), JSON.stringify((await realmNow(g)).towns[0].jobs));
  while (!(await chip()).includes('Content')) await g.click('.jobstep.entertainer .jobbtn.more');
  r = await realmNow(g);
  ok(`${people} moods: enough ${act[2]} make it content`, 2 + 3 * r.towns[0].jobs.entertainer >= c0 - 8 && 2 + 3 * (r.towns[0].jobs.entertainer - 1) < c0 - 8, JSON.stringify(r.towns[0].jobs));
  await g.click('.jobstep.entertainer .jobbtn.more');
  ok(`${people} moods: more ${act[2]} never make it joyful [Sean 12/23]`, (await chip()).includes('Content'), await chip());
  await g.click('.jobstep.entertainer .jobbtn:not(.more)');
  await g.click('.moodchip');
  ok(`${people} moods: the panel works out what a festival would do`, (await panel()).includes('Only a festival makes a town joyful') && /1 1\s*4|1 1\/4/.test(await panel()), await panel());
  await step(g, page, n('7-content'));
  await g.click('.details .close');
  const free = c0 - 6 - r.towns[0].jobs.entertainer;
  // BB's festival: the student works out the price
  await g.click('.moodchip');
  await g.click('.festgo');
  await g.waitForSelector('.cardwrap2');
  const p = await g.evaluate(() => window.__VERDE_TEST.problem), before = copper(await realmNow(g));
  ok(`${people} festival: BB asks for the price of the snacks`, p.skill === 'mulw' && (await text(g)).includes('BB’s festival'));
  const paid = String(await settle(g, page, people === 'hive' ? ['right'] : ['wrong', 'wrong'], n('8-festival')));
  r = await realmNow(g);
  const price = people === 'hive' ? hundredths(p.answer.display) : c0 * 30;
  ok(`${people} festival: ${people === 'hive' ? 'the answer is the price' : 'after two misses BB guesses high, and it still goes on'}, to the copper`, before - copper(r) === price && r.festival.until === r.day + 3 && !r.festival.gift && paid.includes('Every town’s mood is up one step until day'), `${before - copper(r)} vs ${price} · ${paid}`);
  await g.waitForSelector('.play.town');
  ok(`${people} festival: it lifts the content town to joyful, which does 1 1/4 times its work`, (await chip()).includes('Joyful') && /× 1 1\s*4/.test(await chip()) && Math.abs(Number(await g.$eval('.workdone b', (e) => e.textContent)) - (free + 3) * 1.25) < 1e-9, await chip());
  await step(g, page, n('8b-joyful'));
  await g.click('.moodchip');
  ok(`${people} festival: one at a time`, await g.$eval('.festgo', (b) => b.disabled) && (await panel()).includes(`lifts it one step, to joyful, until day ${r.day + 3}`) && (await panel()).includes(`The next one can start on day ${r.day + 7}.`), await panel());
  await step(g, page, n('9-festival-on'));
  await g.click('.details .close');
  // a joyful town's taxes
  while ((await realmNow(g)).harvest !== 'waiting') { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(250); }
  r = await realmNow(g);
  await settle(g, page, ['right'], n('10-taxes'));
  await g.waitForSelector('.play.harvest');
  const c1 = r.towns[0].citizens;
  ok(`${people} taxes: a joyful town’s are a quarter bigger, worked out`, (await text(g)).replace(/\s+/g, ' ').includes(`woke up joyful. Its taxes are usually`) && r.towns[0].mood === 'joyful' && (await realmNow(g)).news !== undefined && c1 >= 14, (await text(g)).slice(0, 400));
  await step(g, page, n('11-joyful-harvest'));
  await ctx.close();
}

/** Town Hall levels, a build in three parts, laborers, the Wizard's Tower and the palace (M2w) [Sean 12/22 and 12/23]: a full town from an older save, then a Capital. */
async function halls(browser, code, people) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', palace = hive ? 'Golden Hive' : 'Great Abbey', n = (x) => `61-${people}-${x}`;
  const open = async (realmName, seq, change, town) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d, { seq: d.seq + seq });
    Object.assign(d.ruler, { realm: realmName, people });
    Object.assign(d.realm, { day: 43, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, traded: { day: 0, kinds: [] }, workShare: undefined, ...change,
      towns: [{ ...d.realm.towns[0], citizens: 10, jobs: { farmer: 4 }, built: ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage'], recruits: 3, training: null, hall: undefined, dawn: undefined, used: undefined, enchants: undefined, mood: undefined, ...town }] });
    const ctx = await chromebook(browser, account()), page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
    await page.goto('https://script.test/exec');
    const g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${realmName}") .go`);
    await g.waitForSelector('.play.town');
    return { ctx, page, g };
  };
  const flat = async (g, q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const quiet = async (g) => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const night = async (g, page) => { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(250); if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('taxes')); await g.click('button:has-text("Continue")'); } await g.waitForSelector('.play.town'); };
  const work = (r) => { const [a, b] = r.works[0].done.split('/').map(Number); return a / b; };
  // --- a full town from before halls had levels
  let { ctx, page, g } = await open('Hallford', 8000, {}, {}), r = await realmNow(g);
  ok(`${people} halls: a town from an older save keeps its 10 citizens, its hall is level 1 and full, and the ruler says why`, r.towns[0].hall === 1 && r.towns[0].citizens === 10 && (await text(g)).includes('outgrown a level 1 hall') && (await flat(g, '.halltag')).includes('Town Hall 1 · full'), await flat(g, '.halltag'));
  await step(g, page, n('1-full'));
  await quiet(g);
  await g.click('.halltag');
  await g.waitForSelector('.hallscreen');
  const hallPage = (await text(g)).replace(/\s+/g, ' ');
  ok(`${people} halls: the page shows all four levels, what level 2 costs and brings, and what a right answer does`, (await g.$$('.hlevel')).length === 4 && ['Room for 14 citizens', 'Opens the Workshop', '2 × 2 = 4', 'Three parts, three problems', '60 − 8 = 52 gold left', palace].every((x) => hallPage.includes(x)), hallPage.slice(0, 500));
  await step(g, page, n('2-page'));
  await g.click('.hallgo');
  await settle(g, page, ['right'], n('3-foundation'));
  await g.waitForSelector('.play.town');
  r = await realmNow(g);
  ok(`${people} halls: a right foundation does 1/6 × 30 = 5 of the work`, r.works[0].id === 'hall' && r.works[0].level === 2 && work(r) === 5 && copper(r) === 5200, JSON.stringify(r.works));
  for (let k = 0; k < 6 && !(await g.$('.partbtn')); k++) await night(g, page);
  await quiet(g);
  ok(`${people} halls: at a third of the work, the hall’s sign says the beams are ready`, (await flat(g, '.partbtn')).includes('Set the beams!') && work(await realmNow(g)) >= 10, JSON.stringify((await realmNow(g)).works));
  await step(g, page, n('4-beams-ready'));
  let before = work(await realmNow(g));
  await g.click('.partbtn');
  await g.waitForSelector('.cardwrap2');
  const beams = await g.evaluate(() => window.__VERDE_TEST.problem);
  const card = await g.$eval('.cardwrap2', (el) => el.textContent); // all of the card: a student new to fractions sees a worked example first
  ok(`${people} beams: a fraction problem about wood, with its own numbers in the story`, beams.skill === 'fadd' && card.includes('yard') && card.includes('wood'), `${beams.ask} | ${card.slice(0, 200)}`);
  const said = String(await settle(g, page, hive ? ['right'] : ['wrong', 'wrong'], n('5-beams')));
  await g.waitForSelector('.play.town');
  r = await realmNow(g);
  ok(`${people} beams: ${hive ? 'right, so the crew jumps ahead by 5 work' : 'missed twice, so the crew sets them at its own pace'}`, Math.abs(work(r) - before - (hive ? Math.min(5, 30 - before) : 0)) < 1e-9 && r.works[0].parts.join() === 'foundation,beams' && said.includes(hive ? 'jumps ahead' : 'measures again'), `${before} to ${work(r)} · ${said}`);
  await g.click('.halltag');
  await g.waitForSelector('.hparts');
  await step(g, page, n('6-parts'));
  await g.click('.gotown');
  for (let k = 0; k < 8 && (await realmNow(g)).works.length; k++) {
    await night(g, page);
    if (await g.$('.partbtn') && hive) {
      const roof = work(await realmNow(g));
      await g.click('.partbtn');
      const p = await g.evaluate(() => window.__VERDE_TEST.problem);
      await settle(g, page, ['help', 'right'], n('7-roof'));
      await g.waitForSelector('.play.town');
      ok('hive roof: a decimal problem about tiles; right after 💡 counts in full', p.skill === 'addsub' && Math.abs(work(await realmNow(g)) - Math.min(30, roof + 5)) < 1e-9, `${p.ask} ${roof}`);
    }
  }
  r = await realmNow(g);
  ok(`${people} halls: level 2 opens, whether or not the roof was faced`, r.towns[0].hall === 2 && !r.works.length && r.news.some((x) => x.includes('It’s level 2 now!')), JSON.stringify(r.news));
  await g.waitForFunction(() => /is level 2! It has room for 14 citizens/.test(document.body.innerText), null, { timeout: 9000 });
  ok(`${people} halls: the horn says what it brings, and the Workshop has a lot to go up on`, (await text(g)).includes('Now you can build the Workshop') && (await flat(g, '.halltag')).includes('Town Hall 2') && !!(await g.$('.plotbtn[data-b="workshop"]')));
  await step(g, page, n('8-level-2'));
  await quiet(g);
  await g.click('.plotbtn[data-b="workshop"]');
  await g.waitForSelector('.bcard[data-b="workshop"]');
  await step(g, page, n('9-yard'));
  await g.click('.bcard[data-b="workshop"] .go');
  await settle(g, page, ['right'], n('10-workshop'));
  await g.waitForSelector('.play.town');
  for (let k = 0; k < 6 && !(await realmNow(g)).towns[0].built.includes('workshop'); k++) await night(g, page);
  await g.waitForSelector('.jobstep.laborer', { timeout: 9000 });
  await quiet(g);
  // a tap goes round: worker, farmer, laborer, entertainer, worker
  await g.click('.folk.farmer >> nth=0');
  r = await realmNow(g);
  ok(`${people} laborers: a tap makes a farmer a laborer, in a red bandana`, r.towns[0].jobs.laborer === 1 && await dressed(g, 'laborer', '#d6322f'), JSON.stringify(r.towns[0].jobs));
  for (let k = 0; k < 3; k++) await g.click('.jobstep.laborer .jobbtn.more');
  r = await realmNow(g);
  const j = r.towns[0].jobs, base2 = (r.towns[0].citizens - j.farmer - 4) + j.farmer * 0.5 + 8;
  ok(`${people} laborers: four at the benches, each doing 2 work, and the sum says so`, j.laborer === 4 && (await flat(g, '.workdone')).includes(`${base2} work a day`), await flat(g, '.workdone'));
  await g.click('.workdone'); await g.waitForSelector('.details');
  ok(`${people} laborers: a tap on it works it out [Sean 12/28: the equations "push the troops and garrison off the side"]`, (await flat(g, '.details')).includes('4 laborers × 2'), (await flat(g, '.details')).slice(0, 300));
  await g.click('.details .close');
  await step(g, page, n('11-laborers'));
  await g.click('.jobstep.laborer .jobbtn.more');
  ok(`${people} laborers: a fifth has no bench, and the note works out why`, (await text(g)).includes('Every workbench is taken: 2 × level 2 = 4.') && (await realmNow(g)).towns[0].jobs.laborer === 4);
  await step(g, page, n('12-no-bench'));
  await ctx.close();
  // --- a Capital with a palace nearly done
  ({ ctx, page, g } = await open('Kingsmoor', 8100, { day: 101, magic: { ...(base.realm.magic ?? {}), v: 2, split: { n: 20, mana: 8, lore: 6, cast: 6 }, mana: 60, lore: 0, research: null, known: ['pixies'], fresh: [], charging: null, globals: [], asleep: false, cutscene: null }, works: [{ id: 'palace', town: 0, start: 95, need: 150, done: '130/1', was: '110/1', quick: true, parts: ['foundation', 'beams'], partDay: 99 }] },
    { citizens: 22, hall: 4, built: ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage', 'workshop', 'tower'], jobs: { farmer: 7, laborer: 8, entertainer: 5 } }));
  await quiet(g);
  ok(`${people} palace: its roof is ready, on its own lot`, (await flat(g, '.partbtn')).includes('Raise the roof!'), await flat(g, '.partbtn'));
  await step(g, page, n('13-palace-roof'));
  await g.click('.partbtn');
  await settle(g, page, ['right'], n('14-palace-roof-card'));
  await g.waitForSelector('.play.town');
  ok(`${people} palace: a right roof does 1/6 × 150 = 25 of the work, and never more than it needs`, work(await realmNow(g)) === 150, JSON.stringify((await realmNow(g)).works));
  await night(g, page);
  await g.waitForFunction(() => /There’s nothing else like it/.test(document.body.innerText), null, { timeout: 9000 });
  ok(`${people} palace: the ${palace} opens with the horn`, (await realmNow(g)).towns[0].built.includes('palace') && (await text(g)).includes(palace));
  await step(g, page, n('15-capital'));
  await quiet(g);
  await g.click('.halltag');
  ok(`${people} halls: at the top, the page says so and offers nothing more to build`, (await text(g)).includes('The grandest Town Hall there is') && !(await g.$('.hallgo')));
  await step(g, page, n('16-top'));
  await g.click('.gotown');
  await g.click('.magicbtn');
  await g.waitForSelector('.play.lore');
  ok(`${people} palace: the Lore Tree adds its Power up`, (await text(g)).replace(/\s+/g, ' ').includes('20 from your town + 20 from the palace = 40'));
  await g.click('.lorebook');
  await g.click('.castbtn >> nth=0');
  await settle(g, page, ['wrong', 'wrong'], n('17-cast'));
  if (!(await g.$('.treestatus'))) await g.click('.magicbtn').catch(() => undefined);
  ok(`${people} tower: the Lore Tree shows what it adds to a night’s charge`, (await text(g)).replace(/\s+/g, ' ').includes('12 Casting + 6 from the Wizard’s Tower = 18 a night.'), (await text(g)).slice(0, 900));
  await step(g, page, n('18-tower-charge'));
  await ctx.close();
}

/** The dwelling grows on its own spot, and the second units come (M2y) [Sean 12/22 and 12/23]: the Yard, the beams, both kinds in one line, and each one's trick in a battle. */
async function secondUnits(browser, code, people) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', n = (x) => `62-${people}-${x}`;
  const [home, grand, one, two, twoId, oneId] = hive ? ['Drone Nest', 'Grand Nest', 'Drone Fighter', 'Rhino Beetle', 'beetle', 'drone'] : ['Acorn Drey', 'Grand Drey', 'Squirrel Shooter', 'Badger Warrior', 'badger', 'squirrel'];
  Object.assign(d, { seq: d.seq + 9500 });
  Object.assign(d.ruler, { realm: 'Nestford', people });
  Object.assign(d.realm, { day: 43, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, traded: { day: 0, kinds: [] }, workShare: undefined, army: Array(7).fill(null),
    towns: [{ ...d.realm.towns[0], citizens: 8, jobs: { farmer: 3 }, built: ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage'], recruits: 3, training: null, garrison: Array(7).fill(null), hall: 1, dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
  await page.goto('https://script.test/exec');
  const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Nestford") .go');
  await g.waitForSelector('.play.town');
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const night = async () => { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(250); if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('taxes')); await g.click('button:has-text("Continue")'); } await g.waitForSelector('.play.town, .play.troops'); };
  await quiet();
  await g.click('.gotroops');
  ok(`${people} second unit: before the ${home} grows, its tab says what it is and where to build its home`, (await g.$$('.traintab')).length === 2 && (await flat('.traincard')).includes(`The ${home}`));
  await g.click('.traintab.second');
  ok(`${people} second unit: its card shows its strength, health and trick, and nothing to pay yet`, await (async (t) => ['Strength 4.5', two, `No ${grand} yet`, 'grows on the same spot'].every((x) => t.includes(x)))(await flat('.traincard')) && !(await g.$('.traincount')), await flat('.traincard'));
  await step(g, page, n('1-not-yet'));
  await g.click('.traincard button:has-text("Builder’s Yard")');
  await g.waitForSelector('.yardscreen');
  const card = await flat('.bcard[data-b="dwelling"]');
  ok(`${people} ${grand}: the Yard offers it beside the built ${home}, with its cost, its work and what right beams do`, card.includes(grand) && card.includes('60 − 5 = 55 gold left') && card.includes('Needs 14 work') && card.includes('Right beams') && (await flat('.builtrow')).includes(home), card);
  await step(g, page, n('2-yard'));
  await g.click('.bcard[data-b="dwelling"] .go');
  await g.waitForSelector('.cardwrap2');
  const p = await g.evaluate(() => window.__VERDE_TEST.problem);
  ok(`${people} ${grand}: it starts with a beam to measure in fractions, not a foundation`, p.skill === 'fadd' && (await text(g)).includes(`The ${grand}’s beams`) && !(await text(g)).includes('foundation'), p.ask);
  await settle(g, page, ['right'], n('3-beams'));
  await g.waitForSelector('.play.town');
  let r = await realmNow(g);
  ok(`${people} ${grand}: it goes up on the ${home}’s own spot, which still trains troops`, r.works.length === 1 && r.works[0].id === 'dwelling' && r.works[0].level === 2 && copper(r) === 5500 && (await flat('.tag.nest')).includes(`${grand} opens day`) && (await g.$$('.townscene [data-built="dwelling"]')).length === 1, JSON.stringify(r.works));
  await quiet();
  await step(g, page, n('4-going-up'));
  for (let k = 0; k < 6 && (await realmNow(g)).works.length; k++) await night();
  await g.waitForFunction((x) => new RegExp(`${x.toLowerCase()} in .* is finished`).test(document.body.innerText), grand, { timeout: 9000 });
  r = await realmNow(g);
  ok(`${people} ${grand}: when it opens, 2 recruits move in for the second unit`, r.towns[0].nest === 2 && r.towns[0].elites >= 2 && r.towns[0].built.filter((b) => b === 'dwelling').length === 1 && (await text(g)).includes(`Tap it to train ${two}s`), JSON.stringify([r.towns[0].nest, r.towns[0].elites]));
  await quiet();
  await step(g, page, n('5-grown'));
  await g.click('.tag.nest');
  await g.click('.traintab.second');
  const had = copper(await realmNow(g));
  ok(`${people} second unit: the card works out what one costs and when it’s ready`, (await flat('.traincard')).includes('1 × 3.75 = 3.75 gold') && /1 × 10 = 10 work: ready day \d+/.test(await flat('.traincard')), await flat('.traincard'));
  await g.click('.trainbtn');
  await g.click('.traintab >> nth=0');
  await g.click('.trainbtn');
  r = await realmNow(g);
  ok(`${people} second unit: both kinds wait in one line, first come first trained, each at its own price`, copper(r) === had - 375 - 125 && r.towns[0].training.unit === twoId && r.towns[0].training.next[0].unit === oneId && (await flat('.trainstrip')).includes(`1 ${two}, then 1 ${one}`), JSON.stringify(r.towns[0].training));
  await step(g, page, n('6-one-line'));
  for (let k = 0; k < 6 && (await realmNow(g)).towns[0].training; k++) await night();
  r = await realmNow(g);
  ok(`${people} second unit: the town’s work trains them both into the garrison`, [twoId, oneId].every((u) => r.towns[0].garrison.some((x) => x && x.unit === u && x.count >= 1)), JSON.stringify(r.towns[0].garrison));
  await quiet();
  if (!(await g.$('.play.troops'))) await g.click('.gotroops');
  await step(g, page, n('7-troops'));
  // The trick, in a battle set up for it.
  await g.evaluate(([unit]) => window.__VERDE_TEST.battle({ army: [{ unit, count: 4 }, null, null, null, null, null, null], luck: { good: 0, bad: 0 } }, { id: 1, kind: 'lair', unit: 'newt', count: 12, x: 0, y: 0 }), [twoId]);
  await g.waitForSelector('.fightbox');
  const ready = () => g.waitForFunction(() => !document.querySelector('.fightbox.busy'), null, { timeout: 60000 });
  await g.waitForFunction((x) => !document.querySelector('.fightbox.busy') && document.querySelector('.fcard.army')?.textContent.includes(x), two, { timeout: 60000 }); // the newts are quicker than the beetles
  ok(`${people} battle: the card says its trick`, (await flat('.fcard')).includes(hive ? 'Hits two lined up' : 'Always hits back'));
  let seen = false;
  for (let k = 0; k < 14 && !seen && !(await g.$('.fover')); k++) {
    await ready();
    if (hive) {
      const both = await g.$('.ftbtn.two:not([disabled])');
      if (both) {
        const says = (await both.innerText()).replace(/\s+/g, ' ');
        ok('hive battle: with two groups lined up, the target’s button says the horn hits both', /and the \d+ Marsh Newts? behind/.test(says), says);
        await step(g, page, n('8-two-lined-up'));
        await both.click();
        await g.waitForFunction(() => window.__VERDE_TEST.fight.log.some((h) => h.kind === 'through'), null, { timeout: 60000 }).catch(() => undefined);
        seen = true;
        break;
      }
    }
    await g.click('.fbtop button:has-text("Skip")').catch(() => undefined);
    await page.waitForTimeout(150);
    await ready();
    if (!hive) { const t = await flat('.flog'); if (/Badger Warriors? strikes? back/.test(t)) seen = true; }
  }
  if (hive) ok('hive battle: the same hit lands on both, and the battle’s words say so', seen && (await g.evaluate(() => window.__VERDE_TEST.fight.log)).some((h) => h.kind === 'through') && (await flat('.flog')).length > 20, await flat('.flog'));
  else ok('bramble battle: the badgers hit back at every group that reaches them', seen, await flat('.flog'));
  await step(g, page, n('9-trick'));
  await ctx.close();
}

/**
 * The third and fourth units, and the monsters from farther out (M3r) [Sean 12/27]: a Wizard's Tower brings one and a level 4
 * Town Hall with a Workshop the other; four tabs on the training card; each one's trick in a battle; and a hydra on the map.
 */
async function laterUnits(browser, code, people) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', n = (x) => `77-${people}-${x}`, seven = (o) => { const a = Object.entries(o).map(([unit, count]) => ({ unit, count })); while (a.length < 7) a.push(null); return a; };
  const [third, fourth, id3, id4] = hive ? ['Coccinellid Conjurer', 'Hornet Harrier', 'conjurer', 'hornet'] : ['Lagomorph Incantor', 'Masked Marauder', 'incantor', 'marauder'];
  Object.assign(d, { seq: d.seq + 9600 });
  Object.assign(d.ruler, { realm: 'Fourford', people, talents: ['green-thumb', 'coin-keeper', 'wayfinder'] });
  const t0 = d.realm.towns[0];
  Object.assign(d.realm, { day: 85, wood: 60, stone: 60, gold: '90/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, traded: { day: 0, kinds: [] }, workShare: undefined, army: seven({ [hive ? 'drone' : 'squirrel']: 6 }), wilds: undefined,
    towns: [{ ...t0, citizens: 16, jobs: { farmer: 6 }, built: ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage', 'workshop', 'tower'], recruits: 3, elites: 2, nest: 2, third: undefined, fourth: undefined, training: null, garrison: Array(7).fill(null), hall: 4, dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Fourford") .go');
  await g.waitForSelector('.play.town');
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const night = async () => { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(250); if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('taxes')); await g.click('button:has-text("Continue")'); } await g.waitForSelector('.play.town, .play.troops'); };
  await quiet();
  await night();
  let r = await realmNow(g);
  ok(`${people} later units: a town with a tower, a level 4 hall and a Workshop gets both overnight, and the news says so`, r.towns[0].third === 2 && r.towns[0].fourth === 1 && r.news.join(' ').includes(`2 ${third}s moved into`) && r.news.join(' ').includes(`A ${fourth} moved into`), JSON.stringify([r.towns[0].third, r.towns[0].fourth]));
  await quiet();
  await g.click('.gotroops');
  ok(`${people} later units: four tabs, each with its full name for read-aloud`, (await g.$$('.traintab')).length === 4 && (await g.$$eval('.traintab', (xs) => xs.map((x) => x.getAttribute('aria-label')))).slice(2).join() === `${third}s,${fourth}s`);
  await g.click('.traintab.t3');
  ok(`${people} ${third}: its card has its home, strength, price and trick`, await (async (t) => ['Wizard’s Tower', third, 'Strength 7.5', '1 × 6.25 = 6.25 gold', hive ? 'never halved' : 'its roots hold one group still'].every((x) => t.includes(x)))(await flat('.traincard')), await flat('.traincard'));
  const inCard = async () => (await g.$$eval('.traincard > *', (xs) => { const c = xs[0].parentElement.getBoundingClientRect(); return xs.filter((x) => x.getBoundingClientRect().bottom > c.bottom + 1).map((x) => x.className); })).join();
  ok(`${people} ${third}: everything on its card fits inside it`, (await inCard()) === '', await inCard());
  await step(g, page, n('1-third'));
  const had = copper(await realmNow(g));
  await g.click('.trainbtn');
  await g.click('.traintab.t4');
  ok(`${people} ${fourth}: its card has its home, strength, price and trick`, await (async (t) => ['Workshop', fourth, 'Strength 13.5', '1 × 11.25 = 11.25 gold', hive ? 'nobody hits it back' : 'Each hex it runs adds a tenth'].every((x) => t.includes(x)))(await flat('.traincard')), await flat('.traincard'));
  ok(`${people} ${fourth}: everything on its card fits inside it`, (await inCard()) === '', await inCard());
  await g.click('.tipgot', { timeout: 1500 }).catch(() => undefined);
  await step(g, page, n('2-fourth'));
  await g.click('.trainbtn');
  r = await realmNow(g);
  ok(`${people} later units: both wait in one line, each at its own price`, copper(r) === had - 625 - 1125 && r.towns[0].training.unit === id3 && r.towns[0].training.next[0].unit === id4, JSON.stringify(r.towns[0].training));
  for (let k = 0; k < 9 && (await realmNow(g)).towns[0].training; k++) await night();
  r = await realmNow(g);
  ok(`${people} later units: the town’s work trains them into the garrison`, [id3, id4].every((u) => r.towns[0].garrison.some((x) => x && x.unit === u)), JSON.stringify(r.towns[0].garrison));
  await quiet();
  if (!(await g.$('.play.troops'))) await g.click('.gotroops');
  await step(g, page, n('3-garrison'));
  // Their tricks, in a battle set up for them.
  const fight = (army, m) => g.evaluate(([a, x]) => window.__VERDE_TEST.battle({ army: a, luck: { good: 0, bad: 0 } }, { id: 1, kind: 'lair', x: 0, y: 0, ...x }), [seven(army), m]);
  const log = () => g.evaluate(() => window.__VERDE_TEST.fight.log), ready = () => g.waitForFunction(() => !document.querySelector('.fightbox.busy'), null, { timeout: 60000 });
  await fight({ [id4]: 2 }, { unit: 'iron', count: 1 });
  await g.waitForSelector('.fightbox');
  await ready();
  ok(`${people} ${fourth}: its card in battle says its trick`, (await flat('.fcard')).includes(hive ? 'Nobody hits it back' : 'A tenth more each hex'), await flat('.fcard'));
  if (hive) {
    const was = await g.evaluate(() => { const x = window.__VERDE_TEST.fight.fighters[0]; return [x.x, x.y]; });
    await g.click('.ftbtn:not([disabled])');
    await g.waitForFunction(() => window.__VERDE_TEST.fight.log.length > 0, null, { timeout: 60000 });
    const f = await g.evaluate(() => window.__VERDE_TEST.fight), first = f.log.filter((h) => h.by === 1);
    ok('hive Hornet Harrier: it strikes from beside them, nobody hits it back, and it’s home again', !!first[0].dash && !f.log.some((h) => h.kind === 'back' && h.on === 1) && JSON.stringify([f.fighters[0].x, f.fighters[0].y]) === JSON.stringify(was), JSON.stringify(f.log.map((h) => [h.kind, h.by, h.on])));
  } else {
    for (let k = 0; k < 6 && !(await g.$('.ftbtn.two:not([disabled])')); k++) { await g.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(150); await ready(); }
    const says = (await g.$eval('.ftbtn.two:not([disabled])', (e) => e.innerText)).replace(/\s+/g, ' '), run = Number(/(\d+) hex(es)?: × 1\.(\d)/.exec(says)?.[1]);
    ok('bramble Masked Marauder: the target’s button says how far it runs and what that does', run > 0 && says.includes(`× 1.${run}`), says);
    await step(g, page, n('4-run'));
    const at = (await log()).length;
    await g.click('.ftbtn.two:not([disabled])');
    await g.waitForFunction((k) => window.__VERDE_TEST.fight.log.length > k, at, { timeout: 60000 });
    const h = (await log())[at];
    ok('bramble Masked Marauder: the run adds a tenth a hex, worked out in the battle’s words', h.charge === run && (await g.$$eval('.flog .whyline', (es) => es.map((e) => e.dataset.full).join(' '))).includes(`1 + 0.${run} = 1.${run}`), await flat('.flog'));
  }
  await ready();
  await step(g, page, n('5-battle'));
  await fight({ [id3]: 2, [hive ? 'beetle' : 'badger']: 3 }, { unit: 'hydra', count: 2 });
  await ready();
  await g.waitForFunction((x) => document.querySelector('.fcard.army')?.textContent.includes(x), third, { timeout: 60000 }).catch(() => undefined);
  ok(`${people} ${third}: it shoots, and says its trick`, await (async (t) => t.includes('shoots') && t.includes(hive ? 'Never hits at half' : 'Its roots: ready'))(await flat('.fcard')), await flat('.fcard'));
  if (!hive) { await g.click('.frootbtn'); await g.click('.ftbtn:not([disabled])'); await page.waitForTimeout(400); await ready(); ok('bramble Lagomorph Incantor: its roots go out, free, and then they’re used', (await flat('.fcard')).includes('Its roots: used') && !(await g.$('.frootbtn')) && (await g.evaluate(() => window.__VERDE_TEST.fight.fighters)).some((x) => x.rooted)); }
  await g.click('.ftbtn:not([disabled])');
  await g.waitForFunction(() => window.__VERDE_TEST.fight.log.some((h) => h.kind === 'shot'), null, { timeout: 60000 });
  await ready();
  await step(g, page, n('6-shot'));
  // The far-off monsters: a hydra beside the ruler says how it fights, on the map and at the call.
  Object.assign(d.realm, { day: 85, wilds: true, keepers: true, monsters: [] });
  await g.click('[aria-label="Save and go to the title"]').catch(() => undefined);
  await ctx.close();
  const ctx2 = await chromebook(browser, account()), p2 = await ctx2.newPage(), hero = { x: t0.x, y: t0.y };
  await ctx2.addInitScript(() => { Object.assign(window.__VERDE_TEST, { keepers: 'on', eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
  p2.on('pageerror', (e) => pageErrors.push(e.message));
  const near = (await (async () => { const odd = hero.y & 1; return [[1, 0], [-1, 0], [odd ? 1 : 0, -1], [odd ? 0 : -1, 1]]; })()).map(([x, y]) => ({ x: hero.x + x, y: hero.y + y }));
  const kinds = ['hydra', 'iron', 'wyrm', 'bandit'];
  Object.assign(d, { seq: d.seq + 1 });
  Object.assign(d.realm, { hero, movesLeft: 8, wilds: undefined, army: seven({ [hive ? 'beetle' : 'badger']: 3 }), monsters: near.map((h, k) => ({ id: 900 + k, kind: 'wanderer', unit: kinds[k], count: 2, ...h })) });
  await p2.goto('https://script.test/exec');
  const m = await game(p2), said = async (q) => (await m.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await m.click('text=Save codes');
  await m.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await m.click('text=Load');
  await m.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await m.click('text=Back to the title');
  await m.click('.realm:has-text("Fourford") .go');
  await m.waitForSelector('.play.town');
  r = await realmNow(m);
  ok(`${people} wilds: an older realm gets its far-off bands when it opens, once`, r.wilds === true && ['bandit', 'hydra', 'iron', 'wyrm', 'drone'].every((u) => r.monsters.some((x) => x.kind === 'wanderer' && x.unit === u && x.id < 900 || x.id > 903 && x.unit === u)), String(r.monsters.length));
  for (const c of await m.$$('.notestack .close')) await c.click().catch(() => undefined);
  await m.click('.gomap');
  await m.waitForSelector('.play.island');
  for (const [k, h] of near.entries()) {
    const i = h.y * 144 + h.x;
    await m.click(`.map .hex[data-i="${i}"]`);
    const t = await said('.site');
    ok(`${people} wilds: the map says how ${kinds[k]}s fight`, t.includes({ hydra: 'it bites every group beside it', iron: 'hard to dent', wyrm: 'goes through two groups lined up', bandit: 'They shoot, but at half up close' }[kinds[k]]), t);
    if (!k) await step(m, p2, n('7-map'));
  }
  // An army of slow troops against shooters: Rusty says so at the call, because the numbers alone aren't a fair guide there.
  await m.click('.site .go:has-text("Face them")');
  await m.waitForSelector('.cardwrap2, .callscreen');
  if (!(await m.$('.callscreen'))) { await settle(m, p2, ['right'], n('8-report')); await m.waitForSelector('.callscreen'); }
  const call = await said('.callscreen');
  ok(`${people} wilds: the call says how they fight, and warns an army of slow troops`, call.includes('at half past 3 hexes') && call.includes(`🐢 Your ${hive ? 'Rhino Beetles' : 'Badger Warriors'} are slow, and these shoot.`), call);
  await step(m, p2, n('8-call'));
  await ctx2.close();
}

/**
 * An advisor's finished work (M3a) [Sean 12/22: "Catch the advisor's mistake, and say why"]: caught, trusted when it's right,
 * and trusted when it isn't; then the four favors, the Insight panel, the teacher's tab and the switch that turns it off.
 */
async function advisors(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `64-${x}`;
  const COUNT = { pv: 4, p10: 4, read: 4, cmp: 5, round: 4, addsub: 5, mulw: 5, fadd: 5, fest: 4 };
  const save = (seq, name, insight, extra = {}) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d, { seq: d.seq + seq });
    Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['wayfinder', 'sharp-ear', 'beloved'] });
    Object.assign(d.realm, { day: 44, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined,
      skills: Object.fromEntries(Object.entries(COUNT).map(([s, c]) => [s, { rung: c, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] }])), steps: Object.fromEntries(Object.entries(COUNT).map(([s, c]) => [s, Array(c).fill(9)])),
      traded: { day: 44, kinds: [], asks: { wood: 'addsub', stone: 'pv', food: 'p10' } }, hero: { x: d.realm.towns[0].x, y: d.realm.towns[0].y },
      magic: { v: 2, split: { n: 20, mana: 7, lore: 7, cast: 6 }, mana: 60, lore: 0, research: 'busy-hands', known: ['golden-pollen'], fresh: [], charging: { spell: 'golden-pollen', town: 0, need: 18, done: 1, was: 1, quick: false }, globals: [], asleep: false, cutscene: null },
      insight: { next: 0, coins: '', right: [0, 0], wrong: [0, 0], fixed: [0, 0, 0], why: [0, 0], last: '', skills: {}, ideas: {}, spent: {}, ...insight },
      towns: [{ ...d.realm.towns[0], citizens: 10, jobs: { farmer: 3, entertainer: 1 }, built: ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'market', 'stage'], recruits: 3, training: null, garrison: Array(7).fill(null), hall: 1, dawn: undefined, used: undefined, enchants: undefined, mood: undefined }], ...extra });
    return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
  };
  const open = async (name, saveCode) => {
    const ctx = await chromebook(browser, account()), page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { checks: undefined, eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    const g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', saveCode);
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
    return { ctx, page, g, flat: async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ') };
  };
  const market = async (g, trade) => { if (!(await g.$('[data-trade]'))) await g.click('.gomarket'); await g.click(`[data-trade="${trade}"]`); await g.waitForSelector('.cardwrap2'); };
  const right = async (g) => { const p = await g.evaluate(() => window.__VERDE_TEST.problem); await putAnswer(g, p, p.answer.display); await g.click('button:has-text("Check")'); };
  const goOn = async (g, page) => { await page.waitForTimeout(400); await g.click('button:has-text("Continue")'); };

  // ---- wrong work, caught: fix it, say what went wrong
  let { ctx, page, g, flat } = await open('Ledgermere', save(9700, 'Ledgermere', { coins: 'rrr' }));
  const ladder = JSON.stringify([(await realmNow(g)).skills, (await realmNow(g)).tally]);
  await market(g, 'wood');
  const c = await g.evaluate(() => window.__VERDE_TEST.claim), sheet = await flat('.advwork');
  ok('advisor’s work: Hank’s order comes already worked out, with two answers to choose from, and nothing to type yet', c && c.right === false && sheet.includes('Honest Hank’s work') && (await g.$$('.callbtn')).length === 2 && !(await g.$('.answer:visible, .fbox:visible, .pinboard')), sheet);
  ok('advisor’s work: nothing on it gives the mistake away before the student decides', !(await g.$('.slip')) && !/✗|mistake/.test(sheet));
  await step(g, page, n('1-wrong-work'));
  await g.click('.judgecol button:has-text("Back")');
  await market(g, 'wood');
  ok('advisor’s work: leaving and coming back shows the same work', (await flat('.advwork')) === sheet);
  await g.click('.callbtn.wrong');
  ok('advisor’s work: “I see a mistake” asks for the right answer, with the work still there and no step marked', (await text(g)).includes('What should the answer be?') && !!(await g.$('.advwork:visible')) && !(await g.$('.slip')) && !!(await g.$('.answer:visible')));
  await step(g, page, n('2-fix-it'));
  await right(g);
  await g.waitForSelector('.whybtn');
  ok('advisor’s work: then three things that could have gone wrong, one of them true', (await g.$$('.whybtn')).length === 3 && c.whys.filter((w) => w.idea === c.idea).length === 1);
  await step(g, page, n('3-what-went-wrong'));
  await page.waitForTimeout(400);
  await g.click(`.whybtn >> nth=${c.whys.findIndex((w) => w.idea === c.idea)}`);
  await g.waitForSelector('.result .pay');
  let r = await realmNow(g);
  ok('advisor’s work: it ends with Hank’s work, its bad step marked, beside the right work', (await g.$$('.advpair .advwork')).length === 2 && (await g.$$('.advpair .slip')).length === 1 && (await flat('.result')).includes('You said it: Honest Hank'));
  ok('advisor’s work: Sharp Ear doubles a catch and its reason: 2 × 2 = 4 Insight', (await flat('.result')).includes('2 × 2 = 4. You have 0 + 4 = 4.') && r.insight.wrong[0] === 1 && r.insight.why[0] === 1 && r.insight.fixed[0] === 1);
  ok('advisor’s work: the ladder and the counts of solved problems stay as they were', JSON.stringify([r.skills, r.tally]) === ladder);
  await step(g, page, n('4-caught'));
  await goOn(g, page);
  await market(g, 'sell-stone');
  ok('advisor’s work: one a day, so the next order is an ordinary problem', !(await g.$('.advwork')) && !(await g.$('.callbtn')));
  await g.click('.cardwrap2 button:visible:has-text("Back")');
  // ---- favors, where they help
  ok('favors: with enough Insight, Hank’s market has a button for his', (await flat('.favorbtn')).includes('3 of your 4 Insight'));
  await step(g, page, n('5-market'));
  await g.click('.favorbtn[data-who="hank"]');
  ok('favors: asking takes 3 and Hank owes one', (await text(g)).includes('4 − 3 = 1 Insight left') && (await text(g)).includes('owes you one') && (await realmNow(g)).insight.owed.hank === true && !(await g.$('.favorbtn')));
  const had = copper(await realmNow(g));
  await market(g, 'sell-stone');
  const p = await g.evaluate(() => window.__VERDE_TEST.problem);
  await pinFirst(g, page, n('5-pins'));
  await right(g);
  await g.waitForSelector('.result .pay');
  r = await realmNow(g);
  const paid = /Hank’s favor: ([\d.]+) \+ 0\.5 = ([\d.]+) gold/.exec(await flat('.result'));
  ok('favors: the next trade comes out 0.5 gold better, worked out on the card, and then it’s used up', !!paid && hundredths(paid[2]) - hundredths(paid[1]) === 50 && copper(r) - had === hundredths(paid[2]) && !r.insight.owed, `${p.ask} ${paid} ${copper(r) - had}`);
  await step(g, page, n('6-favor-used'));
  await ctx.close();

  // ---- right work, trusted; the other favors; the panel; the teacher's tab and switch
  ({ ctx, page, g, flat } = await open('Trustwell', save(9710, 'Trustwell', { coins: 'www', right: [6, 1], wrong: [5, 1], why: [4, 1], fixed: [4, 1, 0], last: 'ccctcc', skills: { addsub: [6, 2], pv: [5, 0] }, ideas: { 'addsub:regroup-skip': [30, 0, 0] } })));
  await market(g, 'wood');
  ok('advisor’s work: this time it’s right', (await g.evaluate(() => window.__VERDE_TEST.claim)).right === true);
  const before = (await realmNow(g)).insight.right[0];
  await g.click('.callbtn.right');
  await g.waitForSelector('.result .pay');
  ok('advisor’s work: trusting right work settles it at once, for 1 Insight, with the work still on screen', (await realmNow(g)).insight.right[0] === before + 1 && (await flat('.result')).includes('1 Insight for checking good work. You have 24 + 1 = 25.') && !!(await g.$('.result .advwork')), await flat('.result'));
  await step(g, page, n('7-right-work'));
  await goOn(g, page);
  await g.click('.gotown');
  await g.click('.moodchip');
  await g.click('.favorbtn[data-who="bb"]');
  ok('favors: BB owes one festival', (await realmNow(g)).insight.owed.bb === true && (await text(g)).includes('1 gold less'));
  await g.click('.moodchip');
  await step(g, page, n('8-festival-owed'));
  const purse = copper(await realmNow(g));
  await g.click('.festgo');
  await settle(g, page, ['right'], n('9-festival'));
  r = await realmNow(g);
  const cost = purse - copper(r);
  ok('favors: the festival costs 1 gold less than its answer', !r.insight.owed && cost > 0 && r.festival, `${cost}`);
  if (!(await g.$('.play.town'))) await g.click('.gotown');
  await g.click('.goods .good');
  await g.click('.details button:has-text("Insight")');
  ok('Insight panel: what it’s made of, what it bought, and the four favors', ['7 good checks × 1', '5 mistakes caught × 2', '4 mistakes named × 2', '1 favor × 3', 'Honest Hank', 'Rusty', 'BB', 'Cornelius'].every(((t) => (x) => t.includes(x))(await flat('.details'))), await flat('.details'));
  await step(g, page, n('10-panel'));
  await g.click('.details .close');
  await g.click('.magicbtn');
  await g.click('.favorbtn[data-who="cornelius"]');
  ok('favors: Cornelius adds 9 charge to the spell right away', (await realmNow(g)).magic.charging.done === 10 && (await text(g)).includes('1 + 9 = 10 of 18'));
  await step(g, page, n('11-charge'));
  await g.click('.gotown');
  await g.click('.gomap');
  const fog = (await realmNow(g)).explored;
  await g.click('.favorbtn[data-who="rusty"]');
  ok('favors: Rusty asks where to look, and nothing is spent yet', (await g.$$('.aim .fog')).length > 0 && (await realmNow(g)).explored === fog && /Here they clear \d+ hexes of fog/.test(await text(g)));
  const aims = await g.$$eval('.map g[aria-hidden][data-i]', (xs) => { const m = document.querySelector('.mapbox, .map').getBoundingClientRect(); return xs.filter((x) => { const b = x.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2; return cx > m.left + 60 && cx < m.right - 160 && cy > m.top + 60 && cy < m.bottom - 120 && document.elementFromPoint(cx, cy)?.closest('[data-i]') === x; }).map((x) => x.dataset.i); });
  if (aims.length) await g.click(`.map g[data-i="${aims[aims.length - 1]}"]`);
  ok('favors: a tap in the fog moves the spot', aims.length > 0 && (await g.$$('.aim .fog')).length > 0);
  await step(g, page, n('12a-aim'));
  await g.click('.scoutgo');
  ok('favors: Rusty’s scouts clear the fog where the student picked [Sean 12/24]', (await realmNow(g)).explored !== fog && /cleared the fog from \d+ hexes/.test(await text(g)) && !(await g.$('.aim')));
  // A hex the ruler can see but can't reach today says how many days the walk takes [Sean 12/24].
  const far = await g.evaluate(() => { const m = document.querySelector('.map').getBoundingClientRect(); return [...document.querySelectorAll('.map .hex:not(.walk)[data-i]')].filter((x) => { const b = x.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2; return cx > m.left + 60 && cx < m.right - 160 && cy > m.top + 60 && cy < m.bottom - 120 && document.elementFromPoint(cx, cy)?.closest('[data-i]') === x; }).map((x) => x.dataset.i); });
  let days = '';
  for (const i of far) { await g.click(`.map .hex[data-i="${i}"]`); days = await g.$eval('.site', (e) => e.textContent); if (/more days? to walk/.test(days)) break; }
  ok('map: a hex too far for today says how many days it takes, worked out, and flags it [Sean 12/24]', /It takes \d+ more days? to walk (here|up to it): .*moves?(, starting tomorrow)?\..*would get there on day \d+\./.test(days) && !!(await g.$('.trekflag')), days.slice(0, 200));
  await step(g, page, n('12-fog'));
  await g.click('[aria-label^="Look what I can do"]');
  await g.waitForSelector('.play.growth .skillcard');
  ok('growth: the mistakes the student caught are counted', (await text(g)).includes('5 mistakes caught') && (await clearOfBar(g)));
  await step(g, page, n('13-growth'));
  await g.click('text=🔑 Teacher');
  await g.fill('.unlock input', TEST_PHRASE);
  await page.keyboard.press('Enter');
  await g.waitForSelector('.play.teacher');
  await g.click('.pill:has-text("Insight")');
  ok('teacher: the Insight tab shows both numbers, and the same mistake before and since', (await text(g)).includes('Caught 5 of 6 mistakes. Trusted 7 of 8 pieces of right work.') && (await g.$$('.tstats tbody tr')).length === 1);
  await step(g, page, n('14-teacher'));
  await g.click('text=⚙️ Settings');
  await g.click('.tsetting:has-text("work to check") button:has-text("Off")');
  ok('teacher settings: advisors’ work can be turned off for this realm', (await realmNow(g)).teacher.noChecks === true);
  await step(g, page, n('15-settings'));
  await ctx.close();

  // ---- wrong work, trusted: the step is marked, and the student puts it right for part of the prize
  ({ ctx, page, g, flat } = await open('Slipford', save(9720, 'Slipford', { coins: 'rrr' })));
  await g.click('.goyard');
  await g.click('.bcard[data-b="wall"] .go');
  await g.waitForSelector('.cardwrap2');
  ok('advisor’s work: Cornelius’s too, on a foundation', (await flat('.advwork')).includes('Cornelius’s work') && (await g.evaluate(() => window.__VERDE_TEST.claim)).right === false);
  await g.click('.callbtn.right');
  ok('advisor’s work: trusting wrong work marks the step that isn’t right and asks for the answer', (await g.$$('.advwork .slip')).length === 1 && (await text(g)).includes('The step marked ✗ isn’t right'));
  await step(g, page, n('16-trusted'));
  await right(g);
  await g.waitForSelector('.result .pay');
  r = await realmNow(g);
  ok('advisor’s work: it ends with what went wrong and the right work, no Insight, and no head start', r.insight.wrong[1] === 1 && (await flat('.result')).includes('What went wrong: Cornelius') && !(await flat('.result')).includes('Insight') && r.works[0].done === '0/1' && (await g.$$('.advpair .advwork')).length === 2, `${await flat('.result')} ${JSON.stringify(r.works)}`);
  await step(g, page, n('17-put-right'));
  await ctx.close();
}

/**
 * What a building asks first, and what the taxes and BB ask (M4b) [Sean 12/29, 8:11 AM: 216 multiplying problems and 79 of the next]:
 * the beams, the plan, the supplies and the roof as well as the foundation, each paying the same head start; and the same gold
 * from the taxes whatever they ask.
 */
async function firstJobs(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `88-jobs-${x}`, T = base.realm.towns[0], ALL = ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv'];
  let ctx, page, g, seq = 12400;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (asks, rung, extra = {}, today = '2027-02-16') => {
    if (ctx) await ctx.close();
    const d = JSON.parse(JSON.stringify(base)), name = 'Beamsworth';
    d.seq += seq++;
    Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day: 30, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, asks: undefined, places: undefined, rivals: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, tally: Object.fromEntries(ALL.map((s) => [s, Array(5).fill([1, 0, 0, 0, 0])])),
      skills: Object.fromEntries(ALL.map((s) => { const top = Math.min(rung, ['pv', 'p10', 'read', 'round', 'fest'].includes(s) ? 4 : 5); return [s, { rung: top, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: 5, rung: top, outcome: 'first' }] }]; })),
      towns: [{ ...T, founded: 1, citizens: 7, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }], ...extra });
    ctx = await chromebook(browser, account(), 'reduce'); page = await ctx.newPage();
    await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { today, asks, eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island, .cardwrap2');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  const WANT = { fadd: ['beams', 2, 'dwelling'], fest: ['beams', 2, 'market'], fword: ['beams', 1, 'market'], addsub: ['plan', 3, 'market'], round: ['plan', 2, 'dwelling'], read: ['plan', 1, 'market'], p10: ['supplies', 3, 'market'], divd: ['supplies', 4, 'dwelling'], share: ['supplies', 2, 'market'], udiv: ['roof', 1, 'market'] };
  for (const [skill, [kind, rung, id]] of Object.entries(WANT)) {
    await open({ found: skill }, rung);
    await g.click('.goyard');
    const card = await flat(`.bcard[data-b="${id}"]`);
    ok(`first jobs: before a ${id}, the Yard says it’s the ${kind} this time`, card.includes(kind === 'plan' || kind === 'roof' ? `A right ${kind} starts with` : `Right ${kind} start with`), card);
    if (skill === 'fadd') await step(g, page, n('0-yard'));
    await g.click(`.bcard[data-b="${id}"] .go`);
    await g.waitForSelector('.cardwrap2');
    await pinFirst(g, page, n(`0-${skill}`)); // a guess before solving (M4c)
    const p = await g.evaluate(() => window.__VERDE_TEST.problem), says = (await text(g)).replace(/\s+/g, ' ');
    ok(`first jobs: ${skill} is the ${kind}, on the student’s own step`, p.skill === skill && p.rung === rung && says.includes(`’s ${kind}`) && says.includes('the crew can start'), `${p.skill} ${p.rung}: ${says.slice(0, 200)}`);
    await step(g, page, n(`1-${skill}`));
    const said = String(await settle(g, page, skill === 'addsub' ? ['wrong', 'wrong'] : ['right'], n(`2-${skill}`))), w = (await realmNow(g)).works[0];
    ok(`first jobs: ${skill}: ${skill === 'addsub' ? 'after two misses the crew starts from the ground up' : 'right gives the crew a day’s head start'}`, w.id === id && w.quick === (skill !== 'addsub') && said.includes(skill === 'addsub' ? 'checks the plan again and starts from the ground up' : `The ${kind} ${/s$/.test(kind) ? 'are' : 'is'} right, so the crew gets a day’s head start`), said);
  }
  // stepping out and back brings the same problem, whatever else was practiced
  await open({}, 2);
  await g.click('.goyard'); await g.click('.bcard[data-b="market"] .go'); await g.waitForSelector('.cardwrap2');
  const ask = await g.evaluate(() => window.__VERDE_TEST.problem.ask);
  await g.click('button:visible:has-text("Back to the Yard")');
  await g.click('.bcard[data-b="market"] .go'); await g.waitForSelector('.cardwrap2');
  ok('first jobs: stepping out and back brings the same problem', (await g.evaluate(() => window.__VERDE_TEST.problem.ask)) === ask && Object.keys((await realmNow(g)).asks.by).join() === 'found:market:0', ask);

  // the taxes, five ways: the gold is what the student worked with, in the realm's band, to the copper
  for (const [skill, rung] of [['addsub', 3], ['pv', 2], ['p10', 3], ['round', 2]]) {
    await open({ taxes: skill }, rung, { day: 35, harvest: 'waiting', gold: '10/1' });
    if (!(await g.$('.cardwrap2'))) await g.click('button:has-text("Collect the taxes")');
    await g.waitForSelector('.cardwrap2');
    const p = await g.evaluate(() => window.__VERDE_TEST.problem);
    await step(g, page, n(`3-taxes-${skill}`));
    const paid = await settle(g, page, ['right'], n(`4-taxes-${skill}`)), num = (q) => { const [a, b = '1'] = q.split('/'); return Math.round((100 * a) / b); };
    const gold = skill === 'pv' || skill === 'round' ? Math.round(100 * Number(p.spec.args[0])) : num(p.answer.value);
    ok(`taxes: ${skill} brings in the gold it was about, in the realm’s band (7 × 0.8 = 5.6)`, p.skill === skill && paid === gold && gold >= 448 && gold <= 672 && copper(await realmNow(g)) >= 1000 + gold, `${paid} vs ${gold}: ${p.ask}`);
  }
  // BB's festival before Lesson 18: juices to pour together, and a bill to add up
  for (const skill of ['fadd', 'addsub']) {
    await open({ festival: skill }, 3, { towns: [{ ...T, founded: 1, citizens: 14, hall: 2, jobs: { farmer: 3 }, built: ['hall', 'farm', 'market', 'stage'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] }, '2027-01-08');
    await g.click('.moodchip'); await g.click('.festgo'); await g.waitForSelector('.cardwrap2');
    const p = await g.evaluate(() => window.__VERDE_TEST.problem), before = copper(await realmNow(g));
    await step(g, page, n(`5-festival-${skill}`));
    await settle(g, page, ['right'], n(`6-festival-${skill}`));
    const cost = before - copper(await realmNow(g)), [a, b] = p.answer.value.split('/').map(Number);
    ok(`festival: ${skill === 'fadd' ? 'punch to pour together costs 14 × 0.25 = 3.50 gold' : 'the bill’s answer is the price'}`, p.skill === skill && cost === (skill === 'fadd' ? 350 : Math.round((100 * a) / b)), `${cost}: ${p.ask}`);
  }
  // the teacher sees where a skill's problems came from
  const r = await realmNow(g);
  ok('where they came from: the save counts what asked, by skill', r.places.by.festivals.addsub === 1 && r.places.day === 30, JSON.stringify(r.places));
  await ctx.close();
}

/**
 * Number lines in the world (M4c) [Sean 12/29, 9:27 PM]: Rusty's trail with packs at their real strengths, a guess before the
 * problem and a bull's-eye after it, a wrong answer held up against a good guess, a building and a spell part of the way, once a
 * day, and the teacher's goals.
 */
/** Rhythm games outside of battle (M5c, songs.ts) [Sean 12/31, 4:43 PM: "I want the math to follow them wherever"]: a crew's, a harvest's, a neighbor's and a wand's. */
async function songGames(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `89-songs-${x}`, T = base.realm.towns[0];
  let ctx, page, g, seq = 13400;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (extra = {}, motion = 'reduce', people = 'hive') => {
    if (ctx) await ctx.close();
    const d = JSON.parse(JSON.stringify(base)), name = 'Drumlin';
    d.seq += seq++;
    Object.assign(d.ruler, { realm: name, people, talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day: 30, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, asks: undefined, places: undefined, rivals: undefined, facts: undefined, songs: { last: 28, n: {}, got: [0, 0] },
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, skills: { mulw: { rung: 2, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: 5, rung: 2, outcome: 'first' }] } },
      towns: [{ ...T, founded: 1, citizens: 7, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }], ...extra });
    ctx = await chromebook(browser, account(), motion); page = await ctx.newPage();
    await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { songs: 'on', eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island, .cardwrap2, .songbox');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  /** Every line of it, by the clock the track itself keeps. `miss`: the line whose answer is wrong. Gives back what each fact was. */
  const drumAll = async (name, miss = -1) => {
    const facts = []; let theirs = 0, k = 0;
    while (true) {
      await g.waitForSelector('.beattrack:not(.gone):not(.over):not([data-mine]), .songend', { timeout: 30000 });
      if (await g.$('.songend')) break;
      const line = await g.evaluate((bad) => {
        const el = document.querySelector('.beattrack:not(.gone):not(.over):not([data-mine])'); el.setAttribute('data-mine', '');
        const b = window.__VERDE_TEST.beat, B = b.beats, keys = ['a', 'w', 'd'], end = B.part.lastIndexOf(0); let next = performance.now() + 300;
        const go = () => {
          if (!b.open()) return; const at = b.at(), its = B.theirs && B.theirs[B.part[at]] && B.part[at + 1] === B.part[at];
          if (!its && (b.own ? performance.now() > next : b.lap() >= B.due[at] - 8)) { next = performance.now() + 260; const key = keys[bad && at === end ? [0, 1, 2].find((q) => B.shows[at][q] !== B.notes[at].say) : B.hits[at]], o = { key, bubbles: true, cancelable: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); setTimeout(() => document.dispatchEvent(new KeyboardEvent('keyup', o)), 100); }
          requestAnimationFrame(go);
        }; go();
        return { facts: B.cards.map((c) => `${c.nums[0]} ${c.op} ${c.nums[1]} = ${c.nums[2]}`), theirs: (B.theirs || []).filter(Boolean).length };
      }, k === miss);
      if (k === 0) { await page.waitForTimeout(500); await step(g, page, `${name}-1-plays`); }
      if (k === miss) { await g.waitForSelector('.beattrack .bw.oops', { timeout: 20000 }); ok(`${name}: a miss shows the whole fact, and what helps`, /=/.test(await flat('.beattrack .bsay')), await flat('.beattrack .bsay')); }
      facts.push(...line.facts); theirs += line.theirs; k++;
      await g.waitForSelector('.beattrack[data-mine]:not(.gone)', { state: 'detached', timeout: 30000 }).catch(() => undefined);
    }
    await page.waitForTimeout(500);
    await step(g, page, `${name}-2-end`);
    return { facts, theirs, says: await flat('.songend') };
  };
  const Qn = (x) => { const [a, b = '1'] = String(x).split('/'); return Number(a) / Number(b); };

  // the crew's: a building starts, and the drums come after its own problem
  await open({}, 'no-preference');
  await g.click('.goyard'); await g.click('.bcard[data-b="market"] .go'); await settle(g, page, ['right'], n('0-foundation'));
  await g.waitForSelector('.songbox.s-build');
  const before = (await realmNow(g)).works[0];
  ok('songs: a building starts, and after its own problem the crew’s work song comes [Sean 12/31, 4:43 PM]', (await flat('.songhead')).includes('work song') && before.id === 'market' && before.quick, await flat('.songhead'));
  const a1 = await drumAll(n('1-build')), after = (await realmNow(g));
  ok('songs: four facts, all of them right, and the pay is worked out: 4 × 0.5 = 2', a1.facts.length === 4 && a1.says.includes('4 of 4 right') && a1.says.includes('4 × 0.5 = 2 more work done'), JSON.stringify(a1));
  ok('songs: the building has 2 more work, and the screen says so', Qn(after.works[0].done) - Qn(before.done) === 2 && a1.says.includes(`has ${Qn(after.works[0].done)} of its ${before.need} work`), `${before.done} → ${after.works[0].done}: ${a1.says}`);
  ok('songs: the facts are in the student’s own record, the same as in a battle', Object.keys(after.facts.by).length >= 1 && after.facts.beat[0] + after.facts.beat[1] === 4 && after.songs.last === 30 && after.songs.n.build === 1 && after.songs.got.join() === '4,4', JSON.stringify([after.facts.beat, after.songs]));
  await page.waitForTimeout(400); await g.click('.songgo'); await g.waitForSelector('.play.town');
  await g.evaluate(() => window.__VERDE_TEST.realm);
  // once a day at most, and not the day after
  await open({ songs: { last: 29, n: { harvest: 1 }, got: [4, 4] } });
  await g.click('.goyard'); await g.click('.bcard[data-b="market"] .go'); await settle(g, page, ['right'], n('2-soon'));
  await g.waitForSelector('.play.town');
  ok('songs: none the day after another one', !(await g.$('.songbox')));

  // after three quiet days, looking in at the town is enough, and its games take turns
  await open({ songs: { last: 27, n: { harvest: 1 }, got: [4, 4] }, works: [{ id: 'market', town: 0, start: 29, need: 12, done: '3/1', was: '1/1', quick: false }] });
  await g.click('.gomap'); await g.waitForSelector('.play.island'); await g.click('.gotown');
  await g.waitForSelector('.songbox.s-build', { timeout: 8000 });
  ok('songs: after three quiet days, a look at a town with something going up brings its crew, beside the building itself', (await g.$$('.songprop')).length === 1 && (await g.$$('.songplayer.laborer.own')).length === 1, String((await g.$$('.songprop')).length));
  const a5 = await drumAll(n('2b-look')); ok('songs: with less motion, too', a5.says.includes('4 of 4 right') && a5.says.includes('of its 12 work'), a5.says);
  await page.waitForTimeout(400); await g.click('.songgo'); await g.waitForSelector('.play.town');

  // Harvest Day's, at a pace the teacher set: no clock, and a miss is only a miss
  await open({ day: 35, harvest: 'waiting', teacher: { ...base.realm.teacher, pace: 'own' } });
  if (!(await g.$('.cardwrap2'))) await g.click('button:has-text("Collect the taxes")');
  await settle(g, page, ['right'], n('3-taxes'));
  await g.waitForSelector('.play.harvest'); const food = Qn((await realmNow(g)).food);
  await g.click('.play.harvest .go');
  await g.waitForSelector('.songbox.s-harvest');
  const a2 = await drumAll(n('4-harvest'), 1), h = await realmNow(g);
  ok('songs: after the harvest report, the farmer catches the crops: 3 × 0.5 = 1.5 more food', a2.says.includes('3 of 4 right') && a2.says.includes('3 × 0.5 = 1.5 more food') && Math.abs(Qn(h.food) - food - 1.5) < 1e-9, `${food} → ${h.food}: ${a2.says}`);
  ok('songs: at their own pace, nothing is counted as off the beat', h.facts.own[0] === 3 && h.facts.own[1] === 1 && h.facts.beat.join() === '0,0,0,0', JSON.stringify(h.facts.own));
  await page.waitForTimeout(400); await g.click('.songgo'); await g.waitForSelector('.songbox', { state: 'detached' });
  ok('songs: and on with the day', !!(await g.$('.play.town, .play.island')));

  // a neighbor's: they start a fact and wait, and finishing it is no block, and no evidence
  const known = Object.fromEntries([['2x3', 0], ['2x4', 0], ['2x5', 0], ['5x6', 0], ['5x7', 0], ['2x7', 0], ['2x8', 0], ['3x5', 0]].map(([k]) => [k, [1, 2, 2, 0, 3, 0, 20, 0, 0, 0, 0, 0, 0]]));
  await open({ facts: { by: known, last: [], recent: [1, 1, 1, 1], beat: [10, 4, 0, 0], own: [0, 0, 0], level: 2, run: 0, rough: 0, lag: 0, steps: [] } }, 'no-preference', 'bramble');
  await g.evaluate(() => window.__VERDE_TEST.song1('dance'));
  await g.waitForSelector('.songbox.s-dance');
  ok('songs: two players stand on the stage, the student’s and the neighbor’s', (await g.$$('.songplayer')).length === 2, String((await g.$$('.songplayer')).length));
  const gold = Qn((await realmNow(g)).gold), a3 = await drumAll(n('5-dance')), d3 = await realmNow(g);
  ok('songs: they start two facts, and the student finishes both', a3.theirs === 2 && a3.facts.length === 4 && a3.says.includes('4 × 0.1 = 0.4 gold'), JSON.stringify(a3));
  ok('songs: finishing theirs is no block and no evidence about a fact', !d3.facts.guard && d3.facts.beat[0] + d3.facts.beat[1] === 16 && Math.abs(Qn(d3.gold) - gold - 0.4) < 1e-9, JSON.stringify([d3.facts.guard, d3.facts.beat]));
  await page.waitForTimeout(400); await g.click('.songgo'); await g.waitForSelector('.play.town');
  // and a wand's
  await g.evaluate(() => window.__VERDE_TEST.song1('wand'));
  await g.waitForSelector('.songbox.s-wand');
  const a4 = await drumAll(n('6-wand'));
  ok('songs: a wand swishes for a spell', a4.says.includes('4 × 1 = 4 more charge'), a4.says);
  await ctx.close();
}

/**
 * The 1/2/2027 playtests (M5j): the drums join a student's first battle, a pause in them, no song on the screen a realm opens on, news that a tap puts away,
 * and a bloom that comes after the morning's other screens, so that "Open the spellbook" opens it.
 */
async function janPlaytest(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `88-jan-${x}`, T = base.realm.towns[0], spot = { x: T.x + 1, y: T.y };
  let ctx, page, g, seq = 14400;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' '), quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const open = async (extra, hooks) => {
    if (ctx) await ctx.close();
    const d = JSON.parse(JSON.stringify(base)), name = 'Larkmoor';
    d.seq += seq++;
    Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day: 30, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, asks: undefined, facts: undefined, songs: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] },
      towns: [{ ...T, founded: 1, citizens: 7, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }], ...extra });
    ctx = await chromebook(browser, account(), 'no-preference'); page = await ctx.newPage();
    await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { songs: 'none', drums: 'on', checks: 'none', party: 'none', neighbors: 'none', raids: 'none', eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])), ...hooks });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play');
    await page.waitForTimeout(400);
  };

  // 1. the very first battle, on day 3: one attack that's only about the field, and then the drums
  await open({ day: 3, guide: { seen: {} }, feats: undefined, army: [{ unit: 'drone', count: 3 }, ...Array(6).fill(null)], monsters: [{ id: 1, kind: 'lair', unit: 'newt', count: 4, ...spot }] });
  await quiet(); await g.click('.gomap'); await g.waitForSelector('.play.island'); await quiet();
  await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), spot.y * 144 + spot.x); await page.waitForTimeout(250);
  await g.click(`[data-i="${spot.y * 144 + spot.x}"]`, { force: true }); await g.click('button:has-text("Face them")');
  await settle(g, page, ['right'], n('0-rusty'));
  await g.waitForSelector('.callscreen, .fightbox', { timeout: 20000 }); if (await g.$('.callscreen')) { ok('first battle: the call screen says nothing yet of drums', !/drums/.test(await flat('.callscreen')), await flat('.callscreen')); await g.click('.callscreen .go'); }
  await g.waitForSelector('.fightbox');
  const turn = () => g.waitForFunction(() => !document.querySelector('.fmath, .fwin, .beattrack') && !!document.querySelector('.ftbtn:not([disabled]), .fbtop button:not([disabled]), .battle .go') && !document.querySelector('.fightbox.busy'), null, { timeout: 30000 });
  const attack = async () => { await turn(); for (let k = 0; k < 14 && !(await g.$('.ftbtn:not([disabled])')); k++) { await g.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(250); await turn(); } await g.click('.ftbtn:not([disabled])'); }, mineOf = () => g.evaluate(() => { const f = window.__VERDE_TEST.fight; return f.log.filter((h) => h.by !== null && h.kind !== 'back' && f.fighters.find((x) => x.id === h.by)?.side === 'army').length; });
  let drummed = false; await g.evaluate(() => { window.__drums = 0; new MutationObserver(() => { if (document.querySelector('.beattrack')) window.__drums++; }).observe(document.body, { childList: true, subtree: true }); });
  await attack(); await g.waitForFunction(() => window.__VERDE_TEST.fight.log.length > 0, null, { timeout: 20000 }); await turn(); drummed = (await g.evaluate(() => window.__drums)) > 0;
  ok('first battle: the first attack is only about the field', !drummed && (await mineOf()) === 1, `${drummed} ${await mineOf()}`);
  await attack(); await g.waitForSelector('.beattrack', { timeout: 20000 }); await page.waitForTimeout(500);
  ok('first battle: the drums join in from the second attack, and the cricket shows how (M5j: a playtester fought on day 3 and heard none until day 16)', /Watch me first!/.test(await flat('.bcoach')), await flat('.beattrack'));
  ok('first battle: nobody fights in step against somebody who has just met the drums', !(await g.evaluate(() => window.__VERDE_TEST.fight.drums)));

  // 2. and a pause in them
  const at = () => g.evaluate(() => { const b = window.__VERDE_TEST.beat; return [Math.round(b.lap()), b.at(), ...Array.from(document.querySelectorAll('.beattrack .bnote')).map((x) => Math.round(x.getBoundingClientRect().left))].join(); });
  await step(g, page, n('1-pause-button'));
  await g.click('.bpausebtn'); await g.waitForSelector('.bpause'); await page.waitForTimeout(150);
  const before = await at(); await page.keyboard.press('a'); await page.waitForTimeout(1600);
  ok('pause: the line, the time and the drums all stand still', (await at()) === before && (await flat('.bpause')).includes('Paused') && !(await g.isVisible('.beattrack .bmid')), `${before} -> ${await at()}`);
  await step(g, page, n('2-paused'));
  await g.click('.bpause .go'); await g.waitForSelector('.bpause', { state: 'detached' });
  const back = await at(); ok('pause: it goes on from where it was, after a breath', Number(back.split(',')[0]) - Number(before.split(',')[0]) < 1100 && (await g.isVisible('.beattrack .bmid')), `${before} -> ${back}`);
  await g.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__away === true }); window.__away = true; document.dispatchEvent(new Event('visibilitychange')); });
  ok('pause: looking away from the tab pauses it, too', !!(await g.$('.bpause'))); await g.evaluate(() => { window.__away = false; document.dispatchEvent(new Event('visibilitychange')); });
  await page.keyboard.press('Enter'); await g.waitForSelector('.bpause', { state: 'detached' });
  const hits = await g.evaluate(() => new Promise((done) => { const b = window.__VERDE_TEST.beat, keys = ['a', 'w', 'd'], go = () => { if (!b.open()) { done(b.at()); return; } const k = b.at(); if (b.lap() >= b.beats.due[k] - 8) document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[b.beats.hits[k]], bubbles: true })); requestAnimationFrame(go); }; go(); }));
  await g.waitForFunction(() => window.__VERDE_TEST.fight.log.some((h) => h.beat), null, { timeout: 20000 }).catch(() => undefined); const hit = await g.evaluate(() => window.__VERDE_TEST.fight.log.filter((h) => h.beat).at(-1)); await turn();
  ok('pause: and after two of them, a fact played in time is still on the beat', hits === 3 && hit?.beat === 2 && (await realmNow(g)).facts.beat[0] === 1, JSON.stringify([hits, hit, (await realmNow(g)).facts?.beat]));

  // screen shake and motion (M5k) [Sean 1/2/2027, 12:06 PM], on the ⏸ screen, under 🎵 and in ⚙️ Settings
  await turn(); if (!(await g.$('.battle .go'))) {
    await attack(); await g.waitForSelector('.beattrack'); await g.evaluate(() => { window.__moved = []; const was = Element.prototype.animate; Element.prototype.animate = function (...a) { if (this.matches('.blane, .blow')) window.__moved.push(this.className); return was.apply(this, a); }; });
    await g.click('.bpausebtn'); await g.click('.bpause .shakerow .pill:has-text("Off")'); await step(g, page, n('2b-shake-off'));
    ok('screen shake: the ⏸ screen turns it off, and keeps it off', (await g.evaluate(() => localStorage.getItem('verde-shake'))) === 'off' && (await g.$eval('.bpause .shakerow .on', (e) => e.textContent)) === 'Off' && (await g.evaluate(() => document.body.classList.contains('noshake'))));
    await g.click('.bpause .go'); await g.waitForSelector('.bpause', { state: 'detached' });
    await g.evaluate(() => new Promise((done) => { const b = window.__VERDE_TEST.beat, keys = ['a', 'w', 'd'], go = () => { if (!b.open()) { done(0); return; } if (b.lap() >= b.beats.due[b.at()] - 8) document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[b.beats.hits[b.at()]], bubbles: true })); requestAnimationFrame(go); }; go(); }));
    ok('screen shake: off, and a fact on the beat moves neither the track nor the deck', (await g.evaluate(() => window.__moved.length)) === 0, String(await g.evaluate(() => window.__moved)));
  } else ok('screen shake: the battle lasted long enough to try it', false);

  // 3. a realm that's been quiet for a while: no song until the student has gone somewhere, and then it says that it's a new one
  await open({ songs: { last: 14, n: { harvest: 1 }, got: [4, 4] }, day: 20 }, { songs: 'on' }); await page.waitForTimeout(500);
  ok('songs: none on the screen the realm opens on (M5j: a playtester took it for the one from day 14)', !!(await g.$('.play.town')) && !(await g.$('.songbox')));
  await quiet(); await g.click('.gomap'); await g.waitForSelector('.play.island'); await g.click('.gotown'); await g.waitForSelector('.songbox.s-harvest');
  ok('songs: it comes on the way, and says the crops are new', /More crops are ready today!/.test(await flat('.songhead')), await flat('.songhead'));

  // 4. a bloom on a Harvest Day: the taxes first, and its button goes straight to the book
  await open({ day: 13, harvest: 'none', magic: { ...base.realm.magic, v: 2, split: { n: 10, mana: 3, lore: 4, cast: 3 }, known: ['homeward'], fresh: [], research: 'thornskin', lore: 500, charging: null, globals: [], asleep: false, cutscene: null } });
  await quiet(); await g.click('.gomap'); await g.waitForSelector('.play.island'); await quiet();
  await g.click('footer button:has-text("End Day")'); await g.waitForSelector('.cardwrap2, .revealbox');
  ok('bloom: on Harvest Day the taxes come first', !(await g.$('.revealbox')) && (await realmNow(g)).magic.fresh.length === 1, JSON.stringify((await realmNow(g)).magic.fresh));
  await settle(g, page, ['right'], n('3-taxes')); await g.waitForSelector('.play.harvest'); await g.click('.play.harvest .go');
  await g.waitForSelector('.revealbox'); await g.waitForSelector('.rvbtns.shown', { timeout: 9000 }); await step(g, page, n('4-bloom'));
  await g.click('button:has-text("Open the spellbook")'); await page.waitForTimeout(300);
  ok('bloom: “Open the spellbook” opens the spellbook, with nothing in between', !!(await g.$('.openbook')) && !(await g.$('.cardwrap2, .songbox, .play.harvest')), await g.$eval('.screen', (e) => e.className));

  // 5. the news lies on the map, and a tap on it puts it away
  await open({ day: 15, works: [{ id: 'market', town: 0, start: 14, need: 5, done: '4/1', was: '1/1', quick: false }] });
  await quiet(); await g.click('.gomap'); await g.waitForSelector('.play.island'); await quiet(); await g.click('footer button:has-text("End Day")');
  await g.waitForSelector('.newsnote'); await g.click('.newsnote .head b');
  ok('news: a tap on it puts it away, as its ✕ does', !(await g.$('.newsnote')) && !!(await g.$('.play.island')));

  // 6. the switches under 🎵: less motion answers for every style that asks the browser about it
  const moving = () => g.evaluate(() => { const p = document.createElement('i'); p.className = 'glint'; document.querySelector('.screen').append(p); const d = getComputedStyle(p).display; p.remove(); return d !== 'none'; });
  await g.click('.musicbtn'); await g.waitForSelector('.soundpop .shakerow'); await step(g, page, n('5-motion')); const full = await moving();
  await g.click('.soundpop [aria-label="Motion"] .pill:has-text("Less")'); const less = await moving();
  ok('motion: Less turns the moving pictures off at once, and the shaking with them', full && !less && /Off, with less motion/.test(await flat('.soundpop')) && (await g.evaluate(() => localStorage.getItem('verde-motion'))) === 'less', `${full} ${less} ${await flat('.soundpop')}`);
  await g.click('.soundpop [aria-label="Motion"] .pill:has-text("Full")'); ok('motion: and Full turns them on again', await moving()); await g.click('.soundpop .close');
  await g.click('[aria-label="Save and go to the title"]'); await g.click('text=⚙️ Settings'); await g.waitForSelector('.voicepanel .motionrow'); await page.waitForTimeout(600); await step(g, page, n('6-settings'));
  ok('settings: the title’s panel has both switches', (await g.$$('.voicepanel .motionrow .pill')).length === 4, await flat('.voicepanel .motionrow'));
  await ctx.close();
}

async function worldLines(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `89-lines-${x}`, T = base.realm.towns[0], ALL = ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest'];
  const d = JSON.parse(JSON.stringify(base)), name = 'Trailsworth', DAY = 30, at = Date.parse('2027-01-12T18:00:00Z');
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' '), spot = { x: T.x + 1, y: T.y };
  d.seq += 12990;
  Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['keen-eye', 'sage', 'beloved'] });
  Object.assign(d.realm, { day: DAY, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, opened: [], news: [], seedlings: [], festival: null, workShare: undefined, tried: undefined, asks: undefined, pins: undefined, howFar: undefined, places: undefined,
    works: [{ id: 'market', town: 0, start: 28, need: 12, done: '7/1', was: '7/1', quick: false }], magic: { ...d.realm.magic, known: ['golden-pollen'], fresh: [], charging: { spell: 'golden-pollen', town: 0, need: 18, done: 12, was: 12, quick: false } },
    army: [{ unit: 'drone', count: 4 }, ...Array(6).fill(null)], monsters: [{ id: 1, kind: 'lair', unit: 'newt', count: 4, ...spot, asked: { day: DAY, skill: 'addsub' } }], raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8,
    sits: { last: at, from: [0, 0, 0, 0, 0, 0], list: [[at - 3 * 864e5, 960, 10, 7, 1, 1, 1, 3], [at - 2 * 864e5, 1080, 9, 6, 1, 1, 0, 2], [at - 864e5, 1000, 8, 6, 1, 0, 0, 2]] },
    tally: Object.fromEntries(ALL.map((s) => [s, Array(5).fill([1, 0, 0, 0, 0])])), skills: Object.fromEntries(ALL.map((s) => [s, { rung: 3, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: 5, rung: 3, outcome: 'first' }] }])),
    towns: [{ ...T, founded: 1, citizens: 7, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  const ctx = await chromebook(browser, account(), 'no-preference'), page = await ctx.newPage();
  await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { today: '2027-01-12', eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page);
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click(`.realm:has-text("${name}") .go`);
  await g.waitForSelector('.play.town, .play.island');
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);

  // Rusty's trail
  if (!(await g.$('.play.island'))) await g.click('.gomap');
  await g.waitForSelector('.play.island');
  await g.click(`[data-i="${spot.y * 144 + spot.x}"]`);
  await g.click('text=⚔️ Face them');
  await g.waitForSelector('.pinboard');
  const l = await g.evaluate(() => window.__VERDE_TEST.pins), p = await g.evaluate(() => window.__VERDE_TEST.problem), words = await flat('.pinbox');
  ok('lines: Rusty’s report opens on his trail, with the problem still on the card', l.scene === 'scout' && l.land && !!(await g.$('.pinboard .pscene')) && (await flat('.main')).includes('Marsh Newt'), words);
  const marks = await g.$$eval('.pinboard .pscene text', (es) => es.map((e) => e.textContent.trim())), value = p.answer.display;
  ok('lines: the army stands at its own strength, and no landmark is the answer', marks.includes('6.0') && marks.includes('Your army') && !marks.includes(value), marks.join(' | '));
  await step(g, page, n('1-trail'));
  await g.focus('.pinboard');
  await page.keyboard.press('Home');
  for (let k = 0; k < l.right[0]; k++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await g.waitForSelector('.pinstrip');
  const had = copper(await realmNow(g));
  // a wrong answer far from a good guess hears about it: ten times too big
  const big = Number(p.answer.display) * 100;
  await putAnswer(g, p, String(Math.round(big)));
  await g.click('button:has-text("Check")');
  await g.waitForSelector('.feedback .miss');
  ok('lines: a wrong answer is held up against the student’s own guess', /Look at your guess: [\d.]+ is (off the end of the line|far to the (left|right) of it)/.test(await flat('.feedback')), await flat('.feedback'));
  await step(g, page, n('2-guess-says'));
  await putAnswer(g, p, p.answer.display);
  await g.click('button:has-text("Check")');
  await g.waitForSelector('.pinpay');
  let r = await realmNow(g);
  ok('lines: a bull’s-eye pays two silvers, and Keen Eye doubles them (2 × 0.2 = 0.4)', copper(r) - had === 40 && /Bull’s-eye!.*two silvers\. Keen Eye doubles it: 2 × 0\.2 = 0\.4/.test(await flat('.pinpay')) && !!(await g.$('.flash.bullseye')), await flat('.pinpay'));
  ok('lines: a guess at an answer is counted by where it lay, apart from the first ten pins', r.pins.n === 0 && r.pins.early.length === 0 && r.pins.bull === 1 && r.pins.land.scout[0] === 1, JSON.stringify(r.pins));
  await page.waitForTimeout(2300);
  const heardIt = async () => (await g.evaluate(() => window.__VERDE_TEST.sounds || [])).filter((x) => x.startsWith('cue:'));
  ok('lines: the flag has a sound as it goes in, and the bull’s-eye has its own [Sean 12/30]', (await heardIt()).join() === 'cue:pin,cue:bull', (await heardIt()).join());
  await step(g, page, n('3-bullseye'));
  await g.click('.seemath');
  ok('lines: the math’s own drawn picture is a tap away, in the landscape’s place', !!(await g.$('.demorow svg .lay')) && !(await g.$('.pinfigure')) && !!(await g.$('.pinpay')) && (await flat('.seemath')).includes('See the line'));
  await page.waitForTimeout(2000);
  await step(g, page, n('3b-math'));
  await g.click('.seemath');
  ok('lines: and another tap brings the landscape back', !!(await g.$('.pinfigure')) && !(await g.$('.demorow')));
  await g.click('button:has-text("Continue")');
  await g.waitForSelector('.callscreen');
  await g.click('.callscreen button:has-text("Back off")');
  await g.waitForSelector('.battle:not(.callscreen)');
  await g.click('.battle button:has-text("Continue")');
  await g.waitForSelector('.play.island');

  // a building part of the way up: nothing yet, because a student meets the line on problems first
  if (!(await g.$('.play.town'))) await g.click('.gotown');
  await g.waitForSelector('.play.town');
  ok('lines: “How far along?” waits until three pins are down', !(await g.$('.guesstag')) && (await flat('.tag.going')).includes('of 12 work'));
  await ctx.close();

  const d2 = JSON.parse(JSON.stringify(d));
  d2.seq += 5; d2.realm.pins = { day: 20, n: 25, close: 9, early: [300, 250, 280, 310, 220, 270, 300, 260, 240, 290], late: [120, 100, 140, 90, 110, 130, 80, 120, 100, 110], by: { round: [25, 4000, 9] }, order: [0, 0], whole: 0, recent: [] };
  await teacherLines(browser, d2, name, n, zlib);
}
async function teacherLines(browser, d, name, n, zlib) {
  const ctx = await chromebook(browser, account(), 'reduce'), page = await ctx.newPage();
  await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { today: '2027-01-12', eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click(`.realm:has-text("${name}") .go`);
  await g.waitForSelector('.play.town, .play.island');
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  if (!(await g.$('.play.town'))) await g.click('.gotown');
  await g.waitForSelector('.guesstag');
  ok('lines: a rising building’s sign asks how far along it is, and hides the bar that would say', (await flat('.guesstag')).includes('How far along?') && !(await g.$('.guesstag .fill')) && !/work/.test(await flat('.guesstag')), await flat('.guesstag'));
  await step(g, page, n('4-sign'));
  await g.click('.guesstag');
  await g.waitForSelector('.pinboard');
  let l = await g.evaluate(() => window.__VERDE_TEST.pins);
  ok('lines: the building’s line runs from an empty lot to opening day', l.scene === 'lot' && l.right[0] === 58 && /7 of its 12 work is done\. Where does 7\/12 live/.test((await g.$eval('.pinbox', (e) => e.textContent)).replace(/\s+/g, ' ').replace(/7\s*12 live/, '7/12 live')) , (await g.$eval('.pinbox', (e) => e.textContent)) + ' ' + JSON.stringify(l.right));
  await step(g, page, n('5-building'));
  await g.click('button:has-text("◀ Back")');
  ok('lines: backing out costs nothing, and the sign still asks', !!(await g.waitForSelector('.guesstag')) && (await realmNow(g)).howFar === undefined);
  await g.click('.guesstag');
  await g.waitForSelector('.pinboard');
  const b = await (await g.$('.pinboard svg')).boundingBox(), had = copper(await realmNow(g));
  await page.mouse.click(b.x + b.width * (l.from + ((l.to - l.from) * (l.right[0] + 6)) / 100), b.y + b.height * 0.5);
  await g.click('.pinbox .go');
  await g.waitForSelector('.pinpay');
  const r = await realmNow(g);
  ok('lines: a close guess pays, once a day, and the picture shows the building as it stands', r.howFar === d.realm.day && copper(r) - had === 20 && r.pins.n === 25 && r.pins.land.lot[0] === 1 && !!(await g.$('.preal')), JSON.stringify(r.pins.land) + (copper(r) - had));
  await step(g, page, n('6-building-answer'));
  await g.click('button:has-text("Continue")');
  await g.waitForSelector('.play.town');
  ok('lines: the sign goes back to its bar for the rest of the day', !(await g.$('.guesstag')) && (await flat('.tag.going')).includes('7 of 12 work'));
  await g.click('[aria-label^="Look what I can do"]');
  await g.waitForSelector('.play.growth');
  await g.click('text=🔑 Teacher');
  await g.fill('.unlock input', TEST_PHRASE);
  await page.keyboard.press('Enter');
  await g.click('text=🎯 Goals');
  const t = (await text(g)).replace(/\s+/g, ' ');
  ok('teacher: Goals shows each goal, set on Dec 29 before anyone played, and where this student is', /Dec 29, 2026/.test(t) && /8 or more problems in a 15 to 20 minute sitting/.test(t) && /60% to 85% right on the first try/.test(t) && /January 22, 2027/.test(t), t.slice(0, 900));
  await step(g, page, n('7-goals'));
  await g.click('text=📍 Pins');
  await g.waitForSelector('.tpins');
  ok('teacher: guesses before solving have their own table, apart from the class’s number line', /Guesses before solving/.test(await text(g)));
  await step(g, page, n('8-pins'));
  await ctx.close();
}

/** A wooden piece (M4d, puzzle.ts) dragged with the mouse held down all the way, as a student's finger would. */
async function dragTo(g, page, from, to) {
  const mid = async (q) => { const b = await (await g.waitForSelector(q)).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [x, y] = await mid(from), [u, v] = await mid(to);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move((x + u) / 2, (y + v) / 2, { steps: 5 });
  await page.mouse.move(u, v, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(350);
}

/**
 * Your realm (M4e) [Sean 12/30, 1:48 PM: "there's nowhere to see them in the game besides the ruler creation screen, so that's kind of hidden math,
 * nor is there a place to see an overview of the whole realm"]: with nine towns and three rulers, from the picture at the top left.
 */
async function realmPage(browser, code) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), T = d.realm.towns[0], DAY = 66, n = (x) => `92-realm-${x}`, NAMES = ['Clover Hollow', 'Honeywick', 'Dewfall', 'Mossy Bend', 'Petalton', 'Wickerby', 'Sunmeadow', 'Fern Rise', 'Brambleford-on-Marsh'];
  d.seq += 14300;
  Object.assign(d.ruler, { realm: 'Widerealm', people: 'hive', talents: ['wayfinder', 'keen-eye', 'silver-tongue'] });
  const town = (k) => ({ ...T, name: NAMES[k], x: T.x + (k % 3) * 9, y: T.y + Math.floor(k / 3) * 9, founded: 1, citizens: 4 + k * 2, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm'], recruits: 0, training: null, garrison: [{ unit: 'drone', count: 1 + k }, ...Array(6).fill(null)], dawn: undefined, used: undefined, enchants: undefined, mood: undefined, people: k % 2 ? 'bramble' : undefined });
  const meet = (all) => all.map((v, i) => ({ ...v, met: 41 + i, how: 'letter', hello: undefined, trust: [7, 3, 0][i], note: undefined, warning: undefined, offer: undefined, ...(i === 0 ? { peace: { from: 50, until: 78 } } : i === 1 ? { truce: 69 } : { war: 60 }), next: 999 }));
  Object.assign(d.realm, { day: DAY, wood: 60, stone: 60, gold: '60/1', food: '900/1', harvest: 'none', event: null, opened: [], news: [], seedlings: [], festival: null, workShare: undefined, tried: undefined, asks: undefined, howFar: undefined, goal: undefined, works: [], monsters: [], raids: { n: 1, held: 1, lost: 0, next: 999 }, army: Array(7).fill(null), hero: { x: T.x, y: T.y }, movesLeft: 8, towns: NAMES.map((_, k) => town(k)) });
  const ctx = await chromebook(browser, account(), 'reduce'), page = await ctx.newPage();
  await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { today: '2027-01-12', neighbors: undefined, eventPlan: Object.fromEntries(Array.from({ length: 90 }, (_, k) => [k, 'none'])) });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async () => {
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${d.ruler.realm}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  await open();
  await g.click('.whobtn');
  await g.waitForSelector('.realmpage');
  ok('realm page: with nobody met yet, it says so and no more', !(await g.$('.rruler')) && /You haven’t met another ruler yet/.test(await text(g)));
  d.realm.rivals = meet((await realmNow(g)).rivals); d.seq += 500; d.ruler.realm = 'Farhaven'; // now three of them are out there, and met: a realm of its own, beside the first
  await g.click('.hudbtn[title="Save and go to the title"]');
  await open();
  await g.click('.whobtn');
  await g.waitForSelector('.rruler');
  const total = NAMES.reduce((s, _, k) => s + 4 + k * 2, 0);
  ok('realm page: the ruler’s three talents, each with what it does in numbers', (await g.$$('.rtalent')).length === 3 && /10 moves a day/.test(await flat('[data-talent="wayfinder"]')) && /0\.2 gold/.test(await flat('[data-talent="keen-eye"]')) && /0\.2 gold/.test(await flat('[data-talent="silver-tongue"]')), await flat('.rside'));
  ok('realm page: every citizen in one number, and a tap adds them up', (await flat('.rtotals')).includes(`${NAMES.map((_, k) => 4 + k * 2).join(' + ')} = ${total}`) && await g.$eval('.rtotals .why', (e) => e.textContent) === String(total), await flat('.rtotals'));
  await step(g, page, n('1-all'));
  await g.click('.rtotals .why');
  ok('realm page: the sum has every town in it', (await text(g)).replace(/\s+/g, ' ').includes(`${NAMES.map((_, k) => 4 + k * 2).join(' + ')} = ${total}`));
  await step(g, page, n('2-sum'));
  await page.keyboard.press('Escape');
  for (const c of await g.$$('.whybox .close, .whypop .close')) await c.click().catch(() => undefined);
  ok('realm page: a button for each of nine towns, in a box that scrolls', (await g.$$('.rtown')).length === 9 && await g.$eval('.rtowns', (e) => e.scrollHeight > e.clientHeight + 10 && getComputedStyle(e).overflowY === 'auto'));
  ok('realm page: where things stand with each ruler', /Treaty: 12 days/.test(await flat('.rruler >> nth=0')) && /Truce: 3 days/.test(await flat('.rruler >> nth=1')) && /At war/.test(await flat('.rruler >> nth=2')), await flat('.rrulers'));
  await g.click('.rtown[data-town="7"]');
  await g.waitForSelector('.play.town');
  ok('realm page: a town’s button goes to that town, the ones down the list too', (await flat('.townname')).includes(NAMES[7]), await flat('.townname'));
  await g.click('.whobtn');
  await g.click('.rruler >> nth=0');
  await g.waitForSelector('.neighborscreen');
  ok('realm page: and a ruler’s button goes to that ruler', !!(await g.$('.nbtrust')));
  await g.click('.whobtn');
  await g.click('.gomap');
  ok('realm page: the places are there, too', !!(await g.waitForSelector('.play.island')));
  await g.click('.whobtn');
  ok('realm page: it opens from the map as well', !!(await g.waitForSelector('.realmpage')));
  // Another title, and another voice, any time (M5h). This realm is from before there was a choice of voice: a Queen has always had Voice 2.
  const calls = () => g.evaluate(() => [...document.querySelectorAll('.tvpills .pill.on')].map((b) => b.textContent));
  await g.click('.tvopen');
  ok('realm page: an older realm’s title and voice are the ones it has always had', JSON.stringify(await calls()) === '["Queen","🔊 Voice 2"]', JSON.stringify(await calls()));
  await g.click('[data-title="Keeper"]'); await g.click('[data-voice="john"]'); await page.waitForTimeout(400);
  ok('realm page: a tap changes the title at once, and plays the voice', /^Keeper /.test(await flat('.rhead2 h2')) && JSON.stringify(await calls()) === '["Keeper","🔊 Voice 3"]' && /^Hello! This is how I sound/.test((await g.evaluate(() => window.__said)).at(-1)?.text ?? ''), await flat('.rhead2'));
  await step(g, page, n('3-title'));
  await g.click('.tvdone');
  ok('realm page: and the talents come back', (await g.$$('.rtalent')).length === 3);
  await g.click('.hudbtn[title="Save and go to the title"]');
  await g.waitForSelector('.realm:has-text("Farhaven")');
  ok('realm page: the title screen calls the ruler by the new title', /Keeper \w+ of Farhaven/.test((await text(g)).replace(/\s+/g, ' ')), (await text(g)).slice(0, 300));
  await ctx.close();
}

/**
 * Cornelius's potion room (M4e) [Sean 12/30, 1:10 PM: a friend's idea, "carving up the sentence"]: before a spell is cast, its story is cut into
 * parts, the right crystal goes between the two amounts, and it all pours in. Once with a mouse and mistakes, once with the keys and none.
 */
async function potionRoom(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), T = base.realm.towns[0], ALL = ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest'];
  for (const clean of [false, true]) {
    const d = JSON.parse(JSON.stringify(base)), name = clean ? 'Brewford' : 'Steamley', DAY = 30, n = (x) => `91-potion-${clean ? 'clean' : 'slips'}-${x}`, skill = clean ? 'divd' : 'mulw';
    d.seq += 14100 + (clean ? 1 : 0);
    Object.assign(d.ruler, { realm: name, people: clean ? 'bramble' : 'hive', talents: [clean ? 'silver-tongue' : 'keen-eye', 'sage', 'beloved'] });
    Object.assign(d.realm, { day: DAY, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, opened: [], news: [], seedlings: [], festival: null, workShare: undefined, tried: undefined, asks: undefined, pins: undefined, howFar: undefined, plans: { skill: { rung: 1, upStreak: 0, missStreak: 0, seen: 0, onRung: 0, history: [] }, tally: [], steps: [], by: {}, spots: [0, 0], early: [], late: [], golden: 0, carts: [0, 0, 0] }, goal: undefined,
      works: [], magic: { ...d.realm.magic, mana: 40, known: ['homeward', 'golden-pollen'], fresh: [], charging: null, research: null, asleep: false, globals: [], lore: 0 }, army: Array(7).fill(null), monsters: [], raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8,
      tally: Object.fromEntries(ALL.map((s) => [s, Array(5).fill([1, 0, 0, 0, 0])])), skills: Object.fromEntries(ALL.map((s) => [s, { rung: s === 'divd' ? 2 : 1, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: s === skill ? 1 : 5, rung: 1, outcome: 'first' }] }])),
      towns: [{ ...T, founded: 1, citizens: 7, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
    const ctx = await chromebook(browser, account(), clean ? 'reduce' : 'no-preference'), page = await ctx.newPage();
    await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { today: '2027-01-12', plans: 'all', signs: 'none', eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
    await g.click('.magicbtn');
    await g.click('.lorebook');
    await g.click('.spellcard:has-text("Golden Pollen") .castbtn');
    if (!(await g.waitForSelector('.brewroom', { timeout: 6000 }).catch(() => null))) await shot(g, page, n('0-stuck'));
    await g.waitForSelector('.brewroom');
    const { plan, brew } = await g.evaluate(() => ({ plan: window.__VERDE_TEST.plan, brew: window.__VERDE_TEST.brew })), at = { join: 0, take: 1, comp: 1, group: 2, part: 2, area: 2, fit: 3, share: 3 }[plan.kind], op = '+−×÷'[at], text = (r) => brew.parts.find((x) => x.role === r).bits.map((b) => (typeof b === 'string' ? b : b.num)).join('');
    ok(`${name}: the potion room opens on its story, with four parts to tap and its numbers under leaves`, (await g.$$('.brewpart.live')).length === 4 && (await g.$$('.brewpart[data-part="a"] .leafnum, .brewpart[data-part="b"] .leafnum')).length === 2 && !(await flat('.brewtext')).includes(plan.vals[1]), await flat('.brewtext'));
    ok(`${name}: the crystals wait until the parts are found, and nothing says which one`, !(await g.$('.brewgem[data-piece]')) && await g.$eval('.brewgap', (e) => e.disabled) && !/Join|Take away|Compare|Groups|Share|Fit/.test(await flat('.brewroom')));
    await step(g, page, n('1-parts'));
    const tap = async (r) => { if (clean) { await g.focus(`[data-part="${r}"]`); await page.keyboard.press('Enter'); } else await g.click(`[data-part="${r}"]`); await page.waitForTimeout(clean ? 60 : 560); };
    if (!clean) {
      await tap('x');
      ok(`${name}: a part that doesn’t belong goes up in smoke, and costs nothing`, (await flat('.brewhead .planline')).startsWith('The potion doesn’t need that') || (await flat('.brewhead .planline')).startsWith('That’s true'), await flat('.brewhead'));
      ok(`${name}: it’s crossed out, and it can’t be tapped again`, !!(await g.$('.brewpart.gone[data-part="x"]')) && (await g.$$('.brewpart.live')).length === 3);
      await step(g, page, n('2-smoke'));
    }
    await tap('h');
    ok(`${name}: the whole phrase that tells what happens turns the pot violet`, !!(await g.$('.brewroom.violet')) && (await flat('.brewpart.does')) === text('h'), await flat('.brewpart.does'));
    await tap('a');
    const drawn = await g.$eval('.brewfx', (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x > 0)).catch(() => null);
    ok(`${name}: ${clean ? 'with less motion, nothing sparkles' : 'the ingredient leaves a trail of its own'}`, clean ? drawn === null : drawn === true, String(drawn)); // (M4e) [Sean 12/30: "Some particle effects with the potion ingredients"]
    await tap('b');
    await g.waitForSelector('.brewgem[data-piece]');
    ok(`${name}: each amount is on the shelf with its number on the label`, (await g.$$eval('.jarlabel', (xs) => xs.map((x) => x.innerText.replace(/\s+/g, '')))).join('|') === plan.vals.map((v) => v.replace(/[\s/]+/g, '')).join('|'), JSON.stringify(plan.vals));
    await step(g, page, n('3-crystals'));
    let had = copper(await realmNow(g));
    if (!clean) {
      await dragTo(g, page, `[data-piece="o${(at + 1) % 4}"]`, '.brewgap');
      await g.waitForSelector('.brewhead .planline.miss');
      ok(`${name}: a wrong crystal knocks, says what it does, and opens a shape under every crystal`, (await g.$$('.brewspot .shape .shapepic')).length === 4 && (await g.$$('.brewgem[data-piece]')).length === 3 && !(await g.$('.brewroom.done')), await flat('.brewhead .planline'));
      await step(g, page, n('4-miss'));
      await dragTo(g, page, `[data-piece="o${at}"]`, '.brewgap');
    } else { await g.focus(`[data-piece="o${at}"]`); await page.keyboard.press('Enter'); await g.waitForFunction(() => document.activeElement?.classList.contains('brewgap')); await page.keyboard.press('Enter'); }
    await g.waitForSelector('.brewroom.done .plango');
    await page.waitForTimeout(900);
    const cues = (await g.evaluate(() => window.__VERDE_TEST.sounds || [])).filter((x) => x.startsWith('cue:')).map((x) => x.slice(4)).join();
    ok(`${name}: every choice has its sound, then the pour, then ready [Sean 12/30]`, new RegExp(`^${clean ? 'phrase,amount,amount,gem' : 'extra,phrase,amount,amount,gemno,(op.,)?gem'},op.,pour,ready$`).test(cues), cues); // a crystal's sign has its own instrument, just after it lands (M5d)
    let r = await realmNow(g);
    ok(`${name}: it all pours in, the room lights up, and the equation is there with its name`, (await g.$eval('.eqpop.inroom', (e) => e.getAttribute('aria-label'))).replace(/\s/g, '') === `${plan.equation}=?`.replace(/\s/g, '') && (await flat('.brewhead .planname b')).startsWith(op) && await g.$eval('.brewback.glow', (e) => getComputedStyle(e).opacity === '1') && await g.$eval('.brewpot.p4', (e) => getComputedStyle(e).opacity === '1'), await flat('.eqpop'));
    ok(`${name}: it counts the parts apart from the operation${clean ? ', and Silver Tongue doubles the silver' : ''}`, JSON.stringify(r.plans.read) === (clean ? '[1,0]' : '[0,1]') && r.plans.by[plan.kind][clean ? at : (at + 1) % 4] === 1 && copper(r) - had === (clean ? 20 : 0) && (!clean || (await flat('.brewhead')).includes('2 × 0.1 = 0.2')), `${JSON.stringify(r.plans)} ${await flat('.brewhead')}`);
    await step(g, page, n('5-ready'));
    await g.click('.plango');
    await g.waitForSelector('.answer:visible, .fbox:visible');
    ok(`${name}: then the story is the question, beside its finished picture`, !(await g.$('.brewroom')) && !!(await g.$('.planstrip .planpic')) && (await flat('.ask')).includes(text('a')), await flat('.cardwrap2'));
    await step(g, page, n('6-solve'));
    await settle(g, page, ['right'], n('7-right'));
    r = await realmNow(g);
    ok(`${name}: and the spell starts a third of the way`, r.magic.charging?.spell === 'golden-pollen' && r.magic.charging.done * 3 === r.magic.charging.need, JSON.stringify(r.magic.charging));
    ok(`${name}: ${clean ? 'the plan and the answer, both right the first time, are golden' : 'nothing golden after a second try'}`, r.plans.golden === (clean ? 1 : 0), JSON.stringify(r.plans.golden));
    await ctx.close();
  }
}

/**
 * Story plans (M4d) [Sean 12/30, 10:00 AM]: a story starts with what tells it, a picture or a sentence, and its numbers go in their spots
 * before anything is solved. Hank's wagons sort three at a glance. And the way home (M4d) [Sean 12/30, 10:45 AM].
 */
async function storyPlans(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `90-plans-${x}`, T = base.realm.towns[0], ALL = ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest'];
  const d = JSON.parse(JSON.stringify(base)), name = 'Planwick', DAY = 30;
  d.seq += 13990;
  Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['keen-eye', 'sage', 'beloved'] });
  Object.assign(d.realm, { day: DAY, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, opened: [], news: [], seedlings: [], festival: null, workShare: undefined, tried: undefined, asks: { day: DAY, by: { 'found:dwelling:0': 'mulw' } }, pins: undefined, howFar: undefined, plans: undefined, goal: undefined,
    works: [], magic: { ...d.realm.magic, mana: 14, known: ['homeward'], fresh: [], charging: null, research: null, asleep: false, globals: [] }, army: [{ unit: 'drone', count: 4 }, ...Array(6).fill(null)], monsters: [], raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8,
    traded: { day: DAY, kinds: [], asks: { wood: 'addsub', stone: 'addsub', food: 'addsub' } },
    tally: Object.fromEntries(ALL.map((s) => [s, Array(5).fill([1, 0, 0, 0, 0])])), skills: Object.fromEntries(ALL.map((s) => [s, { rung: 1, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at: 5, rung: 1, outcome: 'first' }] }])),
    towns: [{ ...T, founded: 1, citizens: 7, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm', 'market'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  const ctx = await chromebook(browser, account(), 'no-preference'), page = await ctx.newPage();
  await ctx.addInitScript((x) => { Object.assign(window.__VERDE_TEST, x); }, { today: '2027-01-12', plans: 'all', eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click(`.realm:has-text("${name}") .go`);
  await g.waitForSelector('.play.town, .play.island');
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  if (!(await g.$('.play.town'))) await g.click('.gotown');
  await g.waitForSelector('.play.town');

  // Hank's wagons first: they bring the ladder up to nothing yet, because the market is where they are
  await g.click('.gomarket');
  await g.waitForSelector('.cartboard');
  let r = await realmNow(g);
  const kinds = await g.evaluate(() => window.__VERDE_TEST.carts), load = async (k, kind) => { await g.click(`[data-piece="${k}"]`); await g.click(`.bay[data-cart="${kind}"]`); await page.waitForTimeout(700); };
  // a real drag, with the mouse held down all the way
  const drag = (from, to) => dragTo(g, page, from, to);
  ok('stall: the market opens on the first of three orders, its goods on the back of the wagon, and four trays, with the numbers under leaves', (await g.$$('.outfront [data-piece]')).length === 1 && (await g.$$('.waiting')).length === 2 && (await g.$$('.bay')).length === 4 && (await g.$$('.leafnum')).length === 2 && !/\d/.test((await g.$$eval('.cartorder .planstory', (es) => es.map((e) => e.innerText).join(' ')))), JSON.stringify(kinds));
  ok('stall: some plans are pictures and some are sentences', !!(await g.$('.bayboard.pic svg')) && !!(await g.$('.bayboard.words .planstem')));
  await step(g, page, n('1-stall'));
  const had = copper(r);
  await drag('[data-piece="0"]', `.bay[data-cart="${kinds[1]}"]`);
  await g.waitForSelector('.planline.miss');
  ok('stall: goods dragged to the wrong tray knock and slide home, and the line says what that tray’s sign means', /^Order 1: .*\?|^Order 1: .*asks for\.$/.test(await flat('.planline')) && !(await g.$('.bay.full')) && !!(await g.$('[data-piece="0"]')) && (await g.evaluate(() => window.__VERDE_TEST.sounds ?? ['wood:knock'])).includes('wood:knock'), await flat('.planline'));
  await step(g, page, n('2-stall-miss'));
  await drag('[data-piece="0"]', `.bay[data-cart="${kinds[0]}"]`);
  await g.waitForSelector('.bay.full');
  const played = async () => (await g.evaluate(() => window.__VERDE_TEST.sounds || [])).filter((x) => /^cue:op/.test(x)).length;
  ok('stall: the right tray plays its operation once, because the student put it there, and the wrong one played nothing [Sean 1/1, 3:30 PM]', (await played()) === 1, String(await played()));
  ok('stall: dragged to the right one, it stands in the tray with the operation’s name, and the next order comes out', (await g.$$('.bay.full .bayslot .wpiece')).length === 1 && !!(await g.$('.bay.full .cartname')) && !!(await g.$('.outfront [data-piece="1"]')) && (await g.$$('.waiting')).length === 1 && (await flat('.cartorder')).startsWith('Order 2 of 3'));
  ok('stall: the order’s two numbers flash up around its sign, and nothing is worked out', /^[\d\/ .]+ [+−×÷] [\d\/ .]+$/.test(await g.$eval('.eqpop.atstall', (e) => e.getAttribute('aria-label'))) && !(await g.$('.eqpop.atstall .eqres')));
  ok('stall: the trays all look alike, so no shape gives an answer away', new Set(await g.$$eval('.bay .bayslot', (es) => es.map((e) => `${e.offsetWidth} ${e.offsetHeight}`))).size === 1);
  await page.waitForTimeout(400);
  await step(g, page, n('2b-stall-one'));
  await load(1, kinds[1]); // a tap on the piece and a tap on the wagon do it, too
  await g.focus('[data-piece="2"]'); await page.keyboard.press('Enter'); // and so do the keys
  await g.focus(`.bay[data-cart="${kinds[2]}"]`); await page.keyboard.press('Enter');
  await g.waitForSelector('.cartgo');
  await page.waitForTimeout(1100);
  ok('stall: set up, it opens for business: the second picture shows, and nothing is left on the signs', await g.$eval('.stallpic.opened', (e) => getComputedStyle(e).opacity === '1') && await g.$eval('.bayboard', (e) => getComputedStyle(e).opacity === '0'));
  r = await realmNow(g);
  ok('stall: packed with one second try, a silver, counted once', copper(r) - had === 10 && JSON.stringify(r.plans.carts) === '[0,1,0]' && r.plans.cart.day === DAY && !r.plans.cart.gold, JSON.stringify(r.plans));
  await step(g, page, n('3-stall-set'));
  await g.click('.cartgo');
  await g.waitForSelector('.bcards');
  await g.click('.gotown'); await g.waitForSelector('.play.town'); await g.click('.gomarket');
  ok('stall: once a day, so the market is just the market after that', !!(await g.waitForSelector('.bcards')) && !(await g.$('.cartboard')));

  // a plan on a trade: the pick, the spots, and the golden line
  await g.click('[data-trade="food"]');
  await g.waitForSelector('.planboard');
  const planNow = () => g.evaluate(() => { const p = window.__VERDE_TEST.plan; return { kind: p.kind, picks: p.picks, vals: p.vals, told: p.told, any: p.any, step: p.step, equation: p.equation }; });
  let a = await planNow();
  const right = () => a.picks.findIndex((x) => x.kind === a.kind), shown = async (q) => !!(await g.$(`${q}:visible`));
  ok('plans: the story comes first, and the bare problem waits, because it would give the operation away', !(await shown('.ask')) && !(await shown('.answer')) && a.picks.length === 3 && !(await flat('.planboard')).includes(a.equation), await flat('.planboard'));
  await step(g, page, n('4-pick'));
  const fit = async (i) => { await g.click('[data-piece="story"]'); await g.click(`.planpick >> nth=${i}`); };
  await drag('[data-piece="story"]', `.planpick:nth-child(${((right() + 1) % 3) + 1})`);
  await g.waitForSelector('.planline.miss');
  ok('plans: a wrong pick says what that one means and asks about this story', /\?$/.test(await flat('.planline')) && (await g.$$('.planpick:disabled')).length === 1, await flat('.planline'));
  await step(g, page, n('5-pick-miss'));
  await g.click('button:has-text("◀ Back to the market")');
  await g.waitForSelector('.bcards');
  await g.click('[data-trade="food"]');
  await g.waitForSelector('.planboard');
  r = await realmNow(g);
  ok('plans: leaving keeps the miss, and the same choices are waiting', Object.values(r.tried.cards).some((c) => c.plan && c.plan.m === 1 && !c.plan.done) && JSON.stringify((await planNow()).picks) === JSON.stringify(a.picks), JSON.stringify(r.tried));
  await fit(right());
  await g.waitForSelector('.chipnum.live');
  await step(g, page, n('6-spots'));
  const turned = a.told.vals[0] !== a.vals[0], place = async (k, v) => { await g.click(`.chipnum[data-num="${k}"]`); await g.click(`.planboard [data-spot="${v}"]`); };
  await drag('.chipnum[data-num="0"]', `.planboard [data-spot="${turned ? 1 : 0}"]`);
  await g.waitForSelector('.plango');
  r = await realmNow(g);
  ok('plans: the numbers are in, the equation is there without its answer, and the plan is counted apart from the skill', (await g.$eval('.eqpop.inline', (e) => e.getAttribute('aria-label'))).replace(/\s/g, '') === `${a.equation}=?`.replace(/\s/g, '') && Object.values(r.plans.by).flat().reduce((x, y) => x + y, 0) === 1 && r.tally.addsub.flat().reduce((x, y) => x + y, 0) === 5, JSON.stringify([a.equation, r.plans.by, r.tally.addsub]));
  await step(g, page, n('7-built'));
  await g.click('.plango');
  await g.waitForSelector('.answer:visible');
  ok('plans: the finished plan stays up while the student solves', !!(await g.$('.planstrip svg')) && (await shown('.ask')));
  await step(g, page, n('8-solving'));
  let p = await g.evaluate(() => window.__VERDE_TEST.problem);
  await putAnswer(g, p, p.answer.display);
  await g.click('button:has-text("Check")');
  await g.waitForSelector('.result .pay');
  ok('plans: a plan that took two picks isn’t golden, and the problem still counts in full', !(await g.$('.goldplan')) && (await realmNow(g)).plans.golden === 0 && (await realmNow(g)).tally.addsub[0][0] === 2);
  await page.waitForTimeout(400);
  await g.click('button:has-text("Continue")');
  await g.waitForSelector('.bcards');

  // right the first time, both ways: golden
  await g.click('[data-trade="wood"]');
  await g.waitForSelector('.planboard');
  a = await planNow();
  const before = copper(await realmNow(g));
  await fit(right());
  await g.waitForSelector('.chipnum.live');
  await place(1, a.told.vals[0] !== a.vals[0] ? 0 : 1); // the last number first: the other one falls in
  await g.waitForSelector('.planpay');
  ok('plans: right the first time pays a silver', copper(await realmNow(g)) - before === 10 && /a silver/.test(await flat('.planpay')));
  await g.click('.plango');
  await g.waitForSelector('.answer:visible');
  p = await g.evaluate(() => window.__VERDE_TEST.problem);
  await putAnswer(g, p, p.answer.display);
  await g.click('button:has-text("Check")');
  await g.waitForSelector('.goldplan');
  ok('plans: the equation comes back big with its answer, like a hit in battle, and then goes', (await g.$eval('.eqpop.oncard', (e) => e.getAttribute('aria-label'))).endsWith(` = ${p.answer.display}`) && await g.waitForSelector('.eqpop.oncard', { state: 'detached', timeout: 6000 }).then(() => true, () => false));
  ok('plans: the plan and the answer, both right the first time, make a golden plan', /A golden plan!.*another silver/.test(await flat('.goldplan')) && (await realmNow(g)).plans.golden === 1, await flat('.goldplan'));
  await page.waitForTimeout(1800);
  await step(g, page, n('9-golden'));
  await g.click('button:has-text("Continue")');
  await g.waitForSelector('.bcards');

  // the sign is missing (M4e) [Sean 12/30, 12:53 PM]: the equation is there with a gap, and the help shows the shape each sign makes
  await g.evaluate(() => { window.__VERDE_TEST.signs = 'all'; });
  await g.click('[data-trade="stone"]');
  await g.waitForSelector('.signtray');
  a = await planNow();
  const SIGN = { join: 0, take: 1, comp: 1, group: 2, part: 2, area: 2, fit: 3, share: 3 }, need = SIGN[a.kind];
  ok('signs: the equation has a gap and four signs under it, and on an early step its numbers wait under leaves', (await g.$$('.signpiece[data-piece]')).length === 4 && (await g.$$('.eqboard .leafnum')).length === 2 && !(await g.$('.shapes')) && !(await flat('.planboard')).includes(a.equation), await flat('.planboard'));
  await step(g, page, n('9b-sign'));
  await dragTo(g, page, `[data-piece="o${(need + 1) % 4}"]`, '.signgap');
  await g.waitForSelector('.planline.miss');
  ok('signs: a wrong sign knocks, says what it does, and every sign shows its shapes', /Look at its shapes? below\. .*\?$/.test(await flat('.planline')) && (await g.$$('.signcol .shapes')).length === 4 && (await g.$$('.shapepic')).length >= 4 && (await g.$$('.signpiece[data-piece]')).length === 3, await flat('.planline'));
  await step(g, page, n('9c-sign-miss'));
  await dragTo(g, page, `[data-piece="o${need}"]`, '.signgap');
  await g.waitForSelector('.plango');
  ok('signs: the right one finishes the equation, and its shape comes with its name', (await g.$eval('.eqpop.inline', (e) => e.getAttribute('aria-label'))).replace(/\s/g, '') === `${a.equation}=?`.replace(/\s/g, '') && (await flat('.planname b')).startsWith('+−×÷'[need]) && !!(await g.$('.plandone .planpic')), await flat('.plansum'));
  await step(g, page, n('9d-sign-done'));
  await g.click('.plango');
  await g.waitForSelector('.answer:visible');
  await g.click('button:has-text("Help me start")');
  ok('signs: the hint keeps the sign and its shape together', !!(await g.$('.helpbox .shapechip .shapepic')) && (await flat('.helpbox .shapechip')).includes(` ${'+−×÷'[need]} `), await flat('.helpbox'));
  await step(g, page, n('9e-sign-help'));
  await g.click('button:has-text("◀ Back to the market")');
  await g.waitForSelector('.bcards');
  await g.evaluate(() => { window.__VERDE_TEST.signs = 'none'; });

  // the student's page and the teacher's
  await g.click('[aria-label^="Look what I can do"]');
  await g.waitForSelector('.play.growth');
  await step(g, page, n('10-growth'));
  await g.click('.plansbtn');
  ok('plans: the student’s own page has five steps, each with a picture', (await g.$$('.planrow .planface svg')).length === 5 && /3 plans built, and 1 golden one/.test(await text(g)), (await text(g)).slice(0, 300));
  await step(g, page, n('11-steps'));
  await g.click('button:has-text("My plants")');
  await g.click('text=🔑 Teacher');
  await g.fill('.unlock input', TEST_PHRASE);
  await page.keyboard.press('Enter');
  await g.click('.pill:has-text("Plans")');
  await g.waitForSelector('.tplans');
  ok('teacher: Plans shows what each story needed against what was picked first', /First picks: 1 of 3 chose the right operation/.test(await text(g)) && (await g.$$('.planok')).length >= 1 && (await g.$$('.planoff')).length >= 1, (await flat('.tplans')).slice(0, 300));
  await step(g, page, n('12-teacher'));
  await g.click('.pill:has-text("Settings")');
  await g.click('.tsetting:has-text("Story plans") button:has-text("Off")');
  ok('teacher: a switch turns story plans off for this student', (await realmNow(g)).teacher.noPlans === true);
  await g.click('text=🔒 Close');
  await g.click('.gomarket');
  await g.waitForSelector('.bcards');
  await g.click('[data-trade="stone"]');
  await g.waitForSelector('.cardwrap2');
  ok('teacher: with plans off, a trade goes straight to its problem', !(await g.$('.planboard')));
  await g.click('button:has-text("◀ Back to the market")');

  // the way home
  await g.waitForSelector('.bcards');
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  ok('home: no button while the ruler is home already', !(await g.$('.homebtn')));
  const to = await g.evaluate(() => { const t = window.__VERDE_TEST; return t.walkHexes ? t.walkHexes()[0] : null; }).catch(() => null);
  const hex = to ?? (await g.$$eval('[data-i].go, [data-i]', (es) => es.length));
  const cells = await g.$$eval('.hexmap [data-i], [data-i]', (es) => es.filter((e) => /moves?\b/.test(e.getAttribute('aria-label') || '') && !/0 moves/.test(e.getAttribute('aria-label'))).map((e) => e.getAttribute('data-i')));
  let walked = false;
  for (const c of cells.slice(0, 30)) { await g.click(`[data-i="${c}"]`, { timeout: 1500 }).catch(() => undefined); const b = await g.$('button:has-text("👑 Walk here")'); if (b) { await b.click(); await page.waitForTimeout(1500); walked = true; break; } }
  r = await realmNow(g);
  ok('home: the ruler is out of town', walked && (r.hero.x !== T.x || r.hero.y !== T.y), JSON.stringify([hex, cells.slice(0, 5), r.hero]));
  await g.waitForSelector('.homebtn');
  await step(g, page, n('13-away'));
  const moves = r.movesLeft, mana = r.magic.mana; // an older save starts with more than the 14 set above, once its magic is brought up to date
  await g.click('.homebtn');
  await page.waitForTimeout(500);
  r = await realmNow(g);
  ok('home: the vine brings the ruler back at once, for 10 mana and no moves', r.hero.x === T.x && r.hero.y === T.y && r.magic.mana === mana - 10 && r.movesLeft === moves && !(await g.$('.homebtn')) && /The vine set your ruler down in/.test(await text(g)), JSON.stringify([r.hero, mana, r.magic.mana, r.movesLeft, moves]));
  await step(g, page, n('14-home'));
  await ctx.close();
}

/**
 * A fraction of a number and areas with fractional sides (M3c) [Sean 12/23, 7:30 and 7:40 PM]: each opens on its lesson's
 * day and not before, the area goes into the foundation, and the crew lays the tiles the student counted.
 */
async function fractions(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `67-fractions-${x}`, T = base.realm.towns[0];
  const st = (rung, at) => ({ rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at, rung, outcome: 'first' }] });
  let ctx, page, g, seq = 9950;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (today, rung, extra = {}, motion = 'reduce') => { // a fresh Chromebook, on that date, with areas practiced longest ago
    if (ctx) await ctx.close();
    const d = JSON.parse(JSON.stringify(base)), name = 'Tilebury';
    d.seq += seq++;
    Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] });
    const known = [[1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 0, 0, 0, 0]]; // met before, so no ★ example
    Object.assign(d.realm, { day: 30, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, rivals: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, tally: { ...d.realm.tally, farea: known, fmul: known },
      skills: Object.fromEntries([...['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share'].map((s) => [s, st(2, 5)]), ['fmul', st(rung, 2)], ['farea', st(rung, 1)]]),
      towns: [{ ...T, founded: 1, citizens: 7, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm', 'market'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }], ...extra });
    ctx = await chromebook(browser, account(), motion); page = await ctx.newPage();
    await ctx.addInitScript((day) => { Object.assign(window.__VERDE_TEST, { today: day, asks: { found: day < '2027-01-28' ? 'mulw' : 'farea' } }); }, today);
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  const foundation = async () => { await g.click('.goyard'); await g.click('.bcard[data-b="dwelling"] .go'); await g.waitForSelector('.cardwrap2'); return g.evaluate(() => window.__VERDE_TEST.problem); };

  await open('2027-01-27', 3);
  ok('fractions: the day before Lesson 20, a foundation still multiplies decimals', (await foundation()).skill === 'mulw');
  await open('2027-01-28', 3, {}, 'no-preference');
  let p = await foundation(), [top] = [p.spec.args.map((x) => Number(x.split('/')[0])).reduce((a, b) => a * b, 1)];
  ok('fractions: on Lesson 20’s day, the foundation is an area with fractional sides, asked as a story', p.skill === 'farea' && p.rung === 3 && /The drone nest’s cornerstone is .* long and .* wide\. How many square yards/i.test(await flat('.ask')) && !(await flat('.ask')).includes('×'), p.ask);
  await step(g, page, n('1-foundation'));
  await answerIt(g, p, true);
  await g.waitForSelector('.result .laidrow');
  ok('fractions: solved, the crew lays every tile of the area, one after another', (await g.$$('.laying .lay')).length === top && (await flat('.laidrow')).includes('just like your plan') && await g.$eval('.laying .lay', (e) => getComputedStyle(e).animationName) === 'laytile', `${top}`);
  await page.waitForTimeout(1800);
  await step(g, page, n('2-laid'));
  let r = await realmNow(g);
  ok('fractions: the foundation counts on the area ladder and gives its day’s head start', r.tally.farea[2][0] === 2 && r.works.length === 1 && r.works[0].quick === true, JSON.stringify(r.works));

  await open('2027-02-11', 5);
  ok('fractions: mixed-number sides wait for the end of Lesson 22', (await foundation()).rung === 4);
  await open('2027-02-12', 5);
  p = await foundation();
  ok('fractions: then the foundation has mixed-number sides', p.rung === 5 && p.spec.args.every((x) => x.includes(' ')), p.ask);
  const said = await settle(g, page, ['wrong', 'wrong', 'win'], n('3-mixed'));
  ok('fractions: a missed foundation can be won back, and the plan is the one that was solved', said !== null && (await realmNow(g)).works.length === 1);

  await open('2027-01-25', 1, { traded: { day: 30, kinds: [], asks: { wood: 'fmul', stone: 'fmul', food: 'divd' } } });
  await g.click('.gomarket');
  await g.waitForSelector('.bcards.three');
  ok('fractions: Hank asks for a fraction of what’s on his wagon', (await text(g)).includes('Find a fraction of what’s on his wagon'));
  await g.click('[data-trade="wood"]');
  await g.waitForSelector('.cardwrap2');
  p = await g.evaluate(() => window.__VERDE_TEST.problem);
  ok('fractions: step 1 is equal groups of a fraction that make a whole number [Sean 12/23, 7:40 PM]', p.skill === 'fmul' && /^\d+$/.test(p.answer.display) && /^\d+$/.test(p.spec.args[0]), `${p.ask} ${p.answer.display}`);
  await settle(g, page, ['wrong', 'right'], n('4-hank'));

  await open('2027-02-12', 2);
  await g.click('[aria-label^="Look what I can do"]');
  await g.waitForSelector('.play.growth .skillcard');
  await unitPage(g, 3);
  ok('fractions: every Unit 3 plant is open after Lesson 23 begins, and none hides under the bottom bar', (await g.$$('.skillcard')).length === UNIT[3].length && !(await g.$('.skillcard.closed')) && await clearOfBar(g));
  await step(g, page, n('5-plants'));
  await ctx.close();
}

/**
 * Scaling (M3h) [Sean 12/24]: it opens on Lesson 21's day, the three cards go into lanes, and it comes up without an ally:
 * at Hank's, at BB's festival, in a potion, and in Rusty's report, where the answer is the call.
 */
async function scaling(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `68-scaling-${x}`, T = base.realm.towns[0], name = 'Stretchford';
  const st = (rung, at) => ({ rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at, rung, outcome: 'first' }] });
  let ctx, page, g, seq = 9970;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const prob = () => g.evaluate(() => window.__VERDE_TEST.problem);
  const open = async (today, rung, extra = {}, motion = 'reduce') => {
    if (ctx) await ctx.close();
    const d = JSON.parse(JSON.stringify(base));
    d.seq += seq++;
    Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day: 30, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, rivals: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] },
      skills: Object.fromEntries([...['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share', 'fmul', 'farea'].map((s) => [s, st(2, 5)]), ['scale', st(rung, 1)]]),
      towns: [{ ...T, founded: 1, citizens: 14, hall: 2, jobs: { farmer: 3 }, built: ['hall', 'farm', 'market'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }], ...extra });
    ctx = await chromebook(browser, account(), motion); page = await ctx.newPage();
    await ctx.addInitScript((day) => { Object.assign(window.__VERDE_TEST, { today: day, asks: { found: 'mulw', taxes: 'mulw', festival: 'scale' } }); }, today);
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  const hank = async () => { await g.click('.gomarket'); await g.waitForSelector('.bcards.three'); };

  await open('2027-02-02', 2);
  await hank();
  ok('scaling: the day before Lesson 21, Hank doesn’t ask it', !(await text(g)).includes('Size up his new sacks'));
  await open('2027-02-03', 2, {}, 'no-preference');
  await hank();
  ok('scaling: on Lesson 21’s day, he does', (await text(g)).includes('Size up his new sacks, without multiplying'));
  const good = await g.$$eval('.bcard', (els) => els.findIndex((e) => e.innerText.includes('Size up')));
  await g.click(`.bcard >> nth=${good} >> .go >> nth=0`);
  await g.waitForSelector('.sortboard');
  let p = await prob();
  ok('scaling: three cards with names, three lanes, and no box to type a product in', p.skill === 'scale' && (await g.$$('.sortrow')).length === 3 && (await g.$$('.sorthead b')).length === 3 && !(await g.$('.answer, .fbox')) && (await flat('.ask')).includes('You don’t have to multiply'), p.sort.brief);
  await g.click('.sortside button:has-text("Check")');
  ok('scaling: Check waits for all three cards', (await flat('.feedback')).includes('Put all three cards in a lane first'));
  await g.focus('.sortrow >> nth=0 >> .slot >> nth=0');
  await page.keyboard.press('Enter');
  ok('scaling: a card can be placed from the keyboard, and it says where it is', await g.$eval('.sortrow .slot', (e) => e.getAttribute('aria-checked') === 'true' && /times .*less than/i.test(e.getAttribute('aria-label')) && !!e.querySelector('.sortcard')));
  await dragTo(g, page, '.sortrow >> nth=1 >> .sortcard >> nth=0', '.sortrow >> nth=1 >> .slot >> nth=2');
  ok('scaling: a card can be dragged along its row into a lane', await g.$$eval('.sortrow', (rows) => [...rows[1].querySelectorAll('.slot')].map((s) => s.getAttribute('aria-checked')).join()) === 'false,false,true');
  await dragTo(g, page, '.sortrow >> nth=1 >> .slot >> nth=2 >> .sortcard', '.sortrow >> nth=1 >> .slot >> nth=1');
  ok('scaling: and dragged again, out of that lane and into the next', await g.$$eval('.sortrow', (rows) => [...rows[1].querySelectorAll('.slot')].map((s) => s.getAttribute('aria-checked')).join()) === 'false,true,false');
  await g.click('.sortrow >> nth=1 >> .slot >> nth=1'); // a tap on a card that's in a lane already picks it up; the next row's tap is still about the next row
  await g.click('.sortrow >> nth=2 >> .slot >> nth=0');
  ok('scaling: a card in hand doesn’t block a tap in another row', await g.$$eval('.sortrow', (rows) => rows[2].querySelector('.slot').getAttribute('aria-checked')) === 'true');
  await step(g, page, n('1-cards'));
  await sortIt(g, p, false);
  ok('scaling: a miss says how many are in place, marks the card, and asks about it without saying where it goes', /2 of the 3 cards are in the right place\. .*\? Move the marked card, and try once more/.test(await flat('.feedback')) && (await g.$$('.sortrow.off')).length === 1, await flat('.feedback'));
  await step(g, page, n('2-miss'));
  await sortIt(g, p, true);
  await g.waitForSelector('.result .pay');
  ok('scaling: solved, each bar starts at the first number and stretches or shrinks to its own', (await g.$$('.stretching .stretchbar')).length === 3 && await g.$eval('.stretching .stretchbar', (e) => getComputedStyle(e).animationName) === 'stretchto' && (await flat('.result')).includes('stops short'));
  await page.waitForTimeout(2200);
  await step(g, page, n('3-solved'));
  let r = await realmNow(g);
  ok('scaling: it counts on its own ladder', r.tally.scale[1][1] === 1, JSON.stringify(r.tally.scale));

  await open('2027-02-03', 5, { traded: { day: 30, kinds: [], asks: { wood: 'scale', stone: 'scale', food: 'scale' } } });
  await hank();
  await g.click('[data-trade="wood"]');
  await g.waitForSelector('.sortboard.four');
  p = await prob();
  ok('scaling: the last step works backward, with four numbers to choose from', p.spec.op === 'scale-back' && (await g.$$('.sorthead b')).length === 4 && /What was it multiplied by\?/.test(await flat('.ask')), p.sort.brief);
  await settle(g, page, ['wrong', 'wrong', 'win'], n('4-backward'));

  // Rusty: three bands, and the call that comes from them
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const tiles = await g.evaluate(() => window.__VERDE_TEST.tiles ?? null);
  const spot = near.map(([x, y]) => ({ x: T.x + x, y: T.y + y })).find((h) => !tiles || !['water', 'mountain'].includes(tiles[h.y * 144 + h.x])) ?? { x: T.x + 1, y: T.y };
  await open('2027-02-03', 2, { army: [{ unit: 'drone', count: 8 }, ...Array(6).fill(null)], monsters: [{ id: 1, kind: 'lair', unit: 'golem', count: 5, ...spot, asked: { day: 30, skill: 'scale' } }, { id: 2, kind: 'wanderer', unit: 'wolf', count: 5, x: T.x + 4, y: T.y }, { id: 3, kind: 'wanderer', unit: 'fairy', count: 6, x: T.x + 5, y: T.y }, { id: 4, kind: 'lair', unit: 'newt', count: 6, x: T.x + 6, y: T.y }] });
  if (!(await g.$('.play.island'))) await g.click('.gomap');
  await g.waitForSelector('.play.island');
  await g.click(`[data-i="${spot.y * 144 + spot.x}"]`);
  await g.click('text=⚔️ Face them');
  await g.waitForSelector('.cardwrap2');
  p = await prob();
  ok('scaling: Rusty sizes up three bands against the army', p.skill === 'scale' && /Our army’s strength is 12\./.test(await flat('.main')) && (await flat('.sortboard')).includes('The Rock Golems here'), await flat('.main'));
  await step(g, page, n('5-rusty'));
  await sortIt(g, p, true);
  await g.waitForSelector('.result .pay');
  await page.waitForTimeout(400);
  await g.click('button:has-text("Continue")');
  await g.waitForSelector('.callscreen');
  ok('scaling: the call shows the strength worked out from that card', /\d+ ?\/? ?\d* × 12 = [\d.]+/.test((await text(g)).replace(/\s+/g, ' ')), (await text(g)).slice(0, 400));
  await step(g, page, n('6-call'));

  await open('2027-02-03', 3, { towns: [{ ...T, founded: 1, citizens: 14, hall: 2, jobs: { farmer: 3 }, built: ['hall', 'farm', 'market', 'stage'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  await g.click('.moodchip');
  await g.click('.festgo');
  await g.waitForSelector('.cardwrap2');
  ok('scaling: BB’s festival sizes up punch recipes, and the price is shown apart from them', (await flat('.main')).includes('14 × 0.25 = 3.5 gold') && (await flat('.main')).includes('punch'), await flat('.main'));
  await settle(g, page, ['help', 'right'], n('7-festival'));

  await open('2027-02-12', 2);
  await g.click('[aria-label^="Look what I can do"]');
  await g.waitForSelector('.play.growth .skillcard');
  for (const u of [2, 3]) { await unitPage(g, u); ok(`scaling: all of Unit ${u}’s plants are open, and none hides under the bottom bar`, (await g.$$('.skillcard')).length === 8 && !(await g.$('.skillcard.closed')) && await clearOfBar(g)); }
  await step(g, page, n('8-plants'));
  await ctx.close();
}

/**
 * Fraction stories and little pieces (KY.5.NF.6 and NF.7, M3k) [Sean 12/24, 4:27 PM]: they open on Lessons 22's and 23's days, a hint
 * starts with the class flowchart, one tap a question, and a wrong tap costs nothing; the right operation with a slip gets the
 * chart already answered; and three stories go with what they ask.
 */
/**
 * The ruler's gear (M3o) [Sean 12/25: six places, artifacts guarded on the map, "Guess, then see it worked out"]: an older realm
 * gets its artifacts, guards are faced and beaten, the find is held, two things are compared, and a ring starts tomorrow.
 */
async function rulerGear(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), T = base.realm.towns[0];
  const slots = (o = {}) => [...Object.entries(o).map(([unit, count]) => ({ unit, count })), ...Array(7).fill(null)].slice(0, 7);
  const save = (seq, extra) => {
    const d = JSON.parse(JSON.stringify(base));
    d.seq += seq;
    Object.assign(d.ruler, { realm: 'Gearford', people: 'hive', talents: ['green-thumb', 'sage', 'beloved'] });
    Object.assign(d.realm, { day: 20, harvest: 'none', event: null, news: [], opened: [], works: [], festival: null, seedlings: [], tried: undefined, army: slots({ drone: 8 }), items: [], gear: undefined, keepers: undefined, hero: { x: T.x, y: T.y }, movesLeft: 8, towns: [{ ...T, citizens: 8, built: ['hall', 'farm', 'dwelling'], garrison: slots(), training: null, people: undefined }] }, extra);
    return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
  };
  let ctx, page, g;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const quiet = async () => { for (const c of await g.$$('.notestack .close, .tipgot')) await c.click().catch(() => undefined); };
  const open = async (saveCode) => {
    if (ctx) await ctx.close();
    ctx = await chromebook(browser, account(), 'reduce'); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { keepers: 'on', eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', saveCode);
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click('.realm:has-text("Gearford") .go');
    await g.waitForSelector('.play');
    await quiet();
  };
  const toMap = async () => { if (!(await g.$('.play.island'))) await g.click('.gomap'); await g.waitForSelector('.play.island'); await quiet(); };

  // An older realm: 35 artifacts move in, and the Starsteel Blade is in the ruler's hand.
  await open(save(9910, { items: ['starsteel'] }));
  let r = await realmNow(g);
  ok('gear: an older realm gets 35 artifacts on its map, each with its guards', r.monsters.filter((m) => m.kind === 'keeper' && m.relic && m.count > 0).length === 35 && new Set(r.monsters.map((m) => m.relic).filter(Boolean)).size === 35 && r.keepers === true);
  ok('gear: its Starsteel Blade is in the ruler’s hand', r.gear.on.right === 'starsteel-blade' && r.items.length === 0);
  await toMap();
  ok('gear: 🎒 is on the map once there’s something to wear', !!(await g.$('.mapbtn.gear')));
  await saved(g);

  // Guards next door: what they guard shows before the fight.
  const near = (await g.evaluate(() => window.__VERDE_TEST.nearTown ?? window.__VERDE_TEST.near))[0], spot = { x: near % COLS, y: Math.floor(near / COLS) };
  const keeper = { id: 700, kind: 'keeper', unit: 'fairy', count: 4, ...spot, relic: 'dandelion-banner', scouted: { text: '3.2', day: 20 } };
  await open(save(9920, { keepers: true, monsters: [keeper], gear: { on: { right: 'hickory-club' }, since: { right: 3 }, bag: [] } }));
  await toMap();
  await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), near);
  await page.waitForTimeout(250);
  await clickAt(g, page, `.hex[data-i="${near}"]`);
  ok('gear: the map says what the monsters are guarding, and what it does', /4 Stray Fairies, guarding an artifact/.test(await flat('.site')) && /Dandelion Banner\. Every soldier hits 0\.2 harder/.test(await flat('.site')), await flat('.site'));
  ok('gear: the artifact glows on its pedestal, with its guards beside it', !!(await g.$('.relic .relicglow')) && !!(await g.$('.foe.keeper')));
  await step(g, page, '75-gear-1-guarded');
  await g.click('.site .go:has-text("Face them")');
  await g.waitForSelector('.callscreen');
  ok('gear: a club counts in the strength, worked out', /8 × 1\.5 \+ (🏏 )?1\.0 = 13\.0/.test(await flat('.callbox.mine')), await flat('.callbox.mine'));
  await step(g, page, '75-gear-2-call');
  await g.click('button:has-text("Attack")');
  await g.waitForSelector('.fightbox');
  await g.click('button:has-text("Auto-battle"):not([disabled])', { timeout: 60000 });
  await g.waitForSelector('.battle .go', { timeout: 90000 });
  ok('gear: the results say what they were guarding', /They were guarding the 🚩 Dandelion Banner!/.test(await flat('.battle')), (await flat('.battle')).slice(0, 200));
  await page.waitForTimeout(400);
  await g.click('.battle .go');
  await g.waitForSelector('.gfound');
  ok('gear: the find has its own screen, with what it does for this army worked out', /You found the Dandelion Banner!/.test(await flat('.gfoundbox')) && / × 1\.7 = /.test(await flat('.gfoundbox')), await flat('.gfoundbox'));
  await step(g, page, '75-gear-3-found');
  await g.click('.gfound .gwear');
  await g.waitForSelector('.gearscreen');
  r = await realmNow(g);
  ok('gear: held in the free hand, and saved', r.gear.on.left === 'dandelion-banner' && r.gear.bag.length === 0 && !r.gear.fresh && !r.monsters.length, JSON.stringify([r.gear, r.monsters]).slice(0, 300));
  await step(g, page, '75-gear-4-held');
  await g.click('.gversus');
  ok('gear: two that make the army hit harder ask a question first, and give nothing away', (await g.$$('button.gside')).length === 2 && !/ = /.test(await flat('.gcompare')), await flat('.gcompare'));
  await step(g, page, '75-gear-5-ask');
  await g.click('.gside[data-w="new"]');
  ok('gear: a tap works both out, says which is greater, and names the guess', (await g.$$('.gside.done')).length === 2 && /is greater than/.test(await flat('.gask')) && (await flat('.gwho')).length > 10 && (await realmNow(g)).gear.guesses[0] === 1);
  await step(g, page, '75-gear-6-told');
  const math = await realmNow(g);
  ok('gear: the guess isn’t graded: no step and no count of problems moves', JSON.stringify(math.tally) === JSON.stringify(r.tally) && JSON.stringify(math.skills) === JSON.stringify(r.skills));
  await g.click('.gdone');

  // A close fight is a comparison. Its answer used to be the call; with a banner on, the student still makes the call after it.
  await open(save(9925, { keepers: true, monsters: [{ ...keeper, unit: 'wolf', count: 10, relic: 'acorn-cap', scouted: undefined, asked: { day: 20, skill: 'cmp' } }], gear: { on: { right: 'dandelion-banner' }, since: { right: 3 }, bag: [] } }));
  await toMap();
  await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), near);
  await page.waitForTimeout(250);
  await clickAt(g, page, `.hex[data-i="${near}"]`);
  await g.click('.site .go:has-text("Face them")');
  await g.waitForSelector('.cardwrap2');
  ok('gear: a comparison doesn’t say to attack or back off when gear can tilt it', !/attack\. If not, back off/.test(await text(g)) && (await g.evaluate(() => window.__VERDE_TEST.report.skill)) === 'cmp');
  await settle(g, page, ['right'], '75-gear-6b-compare');
  await g.waitForSelector('.callscreen');
  ok('gear: the call comes after it, with a round of hits worked out', /× 1\.7 = 13\.6/.test(await flat('.callextras')), await flat('.callextras'));

  // Both hands full, a ring for the realm, and the no-switching rule.
  await open(save(9930, { day: 22, keepers: true, monsters: [], army: slots({ drone: 8, beetle: 3 }), gear: { on: { right: 'hickory-club', left: 'dandelion-banner', ring: 'vine-ring' }, since: { right: 3, left: 3, ring: 3 }, bag: ['briar-sword', 'honeycomb-ring', 'puddle-boots'] } }));
  await toMap();
  await g.click('.mapbtn.gear');
  await g.waitForSelector('.gearscreen');
  await g.click('.gitem[data-g="briar-sword"]');
  ok('gear: with both hands full, it offers each hand', (await g.$$('.gswap')).length === 2);
  await step(g, page, '75-gear-7-full');
  await g.click('.gswap[data-p="left"]');
  await g.click('.gsame');
  const told = await flat('.gcompare'), [now, next] = await g.$$eval('.gtotal', (xs) => xs.map((x) => Number(x.textContent)));
  ok('gear: three strong soldiers turn it round: the sword beats the banner', next > now && /so the Briar Sword hits harder/.test(told), told);
  await step(g, page, '75-gear-8-sword');
  await g.click('.gcompare .gwear');
  r = await realmNow(g);
  ok('gear: the sword goes on and the banner goes in the bag', r.gear.on.left === 'briar-sword' && r.gear.bag.includes('dandelion-banner'));
  const gold = async () => (await g.$eval('.hud', (e) => e.innerText)).match(/▲ ([\d.]+) a day|even/)?.[0], was = await gold();
  await g.click('.gitem[data-g="honeycomb-ring"]');
  await g.click('.gswap');
  ok('gear: a ring for the realm says it starts tomorrow, and today’s gold a day doesn’t change', /starts tomorrow morning/.test(await flat('.gcard')) && (await gold()) === was, `${was} ${await gold()}`);
  await step(g, page, '75-gear-9-tomorrow');
  await g.click('.gitem[data-g="puddle-boots"]');
  await g.click('.gwear');
  const night = await realmNow(g);
  await g.click('footer button:has-text("End Day")');
  await g.waitForSelector('.play.town, .play.island, .play.gearscreen');
  await page.waitForTimeout(300);
  await quiet();
  r = await realmNow(g);
  ok('gear: in the morning the boots give their move, and the ring its gold a day', r.day === night.day + 1 && r.movesLeft === 9 && (await gold()) !== was, `${r.movesLeft} ${await gold()}`);
  await toMap();
  await g.click('.mapbtn.gear');
  await g.waitForSelector('.gearscreen');
  await g.click('.gslot[data-p="ring"]');
  await g.click('.gtake');
  ok('gear: anything can go back in the bag', !(await realmNow(g)).gear.on.ring && (await realmNow(g)).gear.bag.includes('honeycomb-ring'));
  await page.reload();
  g = await game(page);
  await g.click('.realmgo');
  await g.waitForSelector('.play');
  r = await realmNow(g);
  ok('gear: everything is where it was after reopening', r.gear.on.left === 'briar-sword' && r.gear.on.boots === 'puddle-boots' && r.gear.bag.length === 3, JSON.stringify(r.gear));

  // All 36, and a big army.
  const all = ['hickory-club', 'dandelion-banner', 'briar-sword', 'barkwood-buckler', 'sprout-wand', 'burr-shield', 'firefly-lantern', 'starsteel-blade', 'thornwood-spear', 'sunflower-shield', 'oakheart-hammer', 'moonpetal-staff', 'acorn-cap', 'straw-hat', 'stargazer-hat', 'captains-plume', 'thistle-helm', 'oak-crown', 'clover-charm', 'berry-beads', 'honey-locket', 'dewdrop-pendant', 'amber-heart', 'dragons-tear', 'copper-band', 'vine-ring', 'honeycomb-ring', 'ladybug-ring', 'moonstone-ring', 'four-seasons', 'puddle-boots', 'moss-slippers', 'goat-boots', 'fern-striders', 'windleaf-boots', 'cloudhopper-boots'];
  const on = { right: 'thornwood-spear', left: 'dandelion-banner', hat: 'oak-crown', neck: 'dragons-tear', ring: 'four-seasons', boots: 'goat-boots' };
  await open(save(9940, { keepers: true, monsters: [{ ...keeper, unit: 'golem', count: 9, relic: undefined, kind: 'lair', scouted: { text: '22.5', day: 20 } }], army: slots({ drone: 12, beetle: 6, wolf: 4, fairy: 5, dragonling: 1 }), gear: { on, since: Object.fromEntries(Object.keys(on).map((k) => [k, 3])), bag: all.filter((x) => !Object.values(on).includes(x)) } }));
  await toMap();
  await g.click('.mapbtn.gear');
  await g.waitForSelector('.gearscreen');
  let fine = 0;
  for (const id of all) { await g.click((await g.$(`.gitem[data-g="${id}"]`)) ? `.gitem[data-g="${id}"]` : `.gslot[data-p="${Object.keys(on).find((k) => on[k] === id)}"]`); const bad = await fits(g), wrong = (await sumLines(g)).flatMap(checkSums); if (!bad.length && !wrong.length) fine++; else console.log(`     ${id}: ${[...bad, ...wrong].slice(0, 2).join(' | ')}`); }
  ok('gear: each of the 36 fits the screen with a big army and a full bag, and its sums are true', fine === 36, `${fine} of 36`);
  await step(g, page, '75-gear-10-all');
  await toMap();
  await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), near);
  await page.waitForTimeout(250);
  await clickAt(g, page, `.hex[data-i="${near}"]`);
  await g.click('.site .go:has-text("Face them")');
  await g.waitForSelector('.callscreen');
  ok('gear: the call says the gear isn’t in the strength, and works out a round of hits with it', /isn’t in your strength/.test(await flat('.callscreen')) && / × 1\.5 = /.test(await flat('.callextras')), await flat('.callextras'));
  await step(g, page, '75-gear-11-big-call');
  await ctx.close();
}

/** Old Man Chekhovsky comes back with a story this realm hasn't had (M3m) [Sean 12/25]. */
async function comesBack(browser, code) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), had = ['sandwich', 'windmill'];
  d.seq += 9900;
  Object.assign(d.ruler, { realm: 'Returnia' });
  Object.assign(d.realm, { day: 30, harvest: 'none', news: [], opened: [], festival: null, monsters: [], tried: undefined, reading: [2, 0, 0, 0], event: { id: 'chekhovsky', state: 'later' }, eventLog: { last: 30, special: 0, seen: ['chekhovsky'], prev: 'chekhovsky', read: had } });
  const ctx = await chromebook(browser, account(), 'reduce'), page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page);
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Returnia") .go');
  await g.waitForSelector('.play.town, .play.island');
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  await g.click('.bar.held button:has-text("Chekhovsky"), button:has-text("Chekhovsky")');
  await g.waitForFunction(() => document.querySelector('.evopen, .readcard'));
  ok('Chekhovsky again: he says he’s back, with a new story', (await text(g)).includes('Old Man Chekhovsky is back') && (await text(g)).includes('a new story'), (await text(g)).slice(0, 300));
  await step(g, page, '74-chekhovsky-again');
  if (await g.$('.evopen .go')) { await page.waitForTimeout(400); await g.click('.evopen .go'); }
  await g.waitForSelector('.readcard');
  await step(g, page, '74-chekhovsky-again-card');
  const rd = await g.evaluate(() => window.__VERDE_TEST.reading);
  await g.click(`.choice.quote >> nth=${rd.order.indexOf(rd.right)}`);
  await g.waitForSelector('.readcard .result .ok');
  const r = await realmNow(g);
  ok('Chekhovsky again: it’s one he hasn’t told here, and the realm remembers it', r.eventLog.read.length === 3 && new Set(r.eventLog.read).size === 3 && JSON.stringify(r.reading) === '[3,0,0,0]', `${r.eventLog.read} ${JSON.stringify(r.reading)}`);
  await ctx.close();
}

async function stories(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `72-stories-${x}`, T = base.realm.towns[0], name = 'Storyford';
  const st = (rung, at) => ({ rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at, rung, outcome: 'first' }] });
  let ctx, page, g, seq = 9990;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const T0 = () => g.evaluate(() => ({ p: window.__VERDE_TEST.problem, flow: window.__VERDE_TEST.words?.flow ?? null }));
  const open = async (today, skill, rung, pinned = true) => { // pinned: Hank already asked for it this morning
    if (ctx) await ctx.close();
    const d = JSON.parse(JSON.stringify(base));
    d.seq += seq++;
    Object.assign(d.ruler, { realm: name, people: 'bramble', talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day: 30, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, rivals: undefined, stories: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: pinned ? { day: 30, kinds: [], asks: { wood: skill, stone: skill, food: skill } } : { day: 0, kinds: [] },
      skills: Object.fromEntries([...ORDER.filter((s) => s !== skill).map((s) => [s, st(2, 5)]), [skill, st(rung, 1)]]),
      towns: [{ ...T, founded: 1, citizens: 14, hall: 2, jobs: { farmer: 3 }, built: ['hall', 'farm', 'market'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
    ctx = await chromebook(browser, account(), 'reduce'); page = await ctx.newPage();
    await ctx.addInitScript((day) => { Object.assign(window.__VERDE_TEST, { today: day }); }, today);
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
    await g.click('.gomarket');
    await g.waitForSelector('.bcards.three');
  };
  const card = async () => { await g.click('[data-trade="wood"]'); await g.waitForSelector('.cardwrap2'); return T0(); };
  const typed = async (v) => { const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(v); await g.fill('.fbox.w', m ? m[1] || '' : v); await g.fill('.fbox.n', m ? m[2] : ''); await g.fill('.fbox.d', m ? m[3] : ''); await g.click('button:has-text("Check")'); };
  const mixedOf = (q) => { const [a, b] = q.split('/').map(Number), w = Math.floor(a / b); return b === 1 ? String(a) : `${w ? `${w} ` : ''}${a % b}/${b}`; };

  const asks = async () => Object.values((await realmNow(g)).traded.asks);
  await open('2027-02-05', 'fword', 2, false);
  let x = await card();
  ok('stories: the school day before Lesson 22, Hank asks no fraction stories, though it’s the skill practiced longest ago', !(await asks()).includes('fword'), (await asks()).join());
  await open('2027-02-08', 'fword', 2, false);
  ok('stories: on Lesson 22’s day, he does', (await card()) && (await asks()).includes('fword'), (await asks()).join());
  await open('2027-02-08', 'fword', 1);
  x = await card();
  ok('stories: on Lesson 22’s day, the story asks the question, and the bare problem stays hidden', x.p.skill === 'fword' && (await flat('.ask span')).endsWith('?') && !(await text(g)).includes('= ?'), await flat('.ask'));
  await step(g, page, n('1-story'));
  await g.click('button:has-text("Help me start")');
  const total = x.flow.asks.length;
  for (let k = 0; k < total; k++) {
    ok(`stories: the chart asks one question at a time (${k + 1} of ${total})`, (await g.$$('.fcask')).length === 1 && (await g.$$('.fcbtn')).length === 2 && !(await g.$('.flowwork')), await flat('.helpbox'));
    if (k === 1) await step(g, page, n('2-chart'));
    await g.click(`.fcbtn >> nth=${k === 0 ? 1 - x.flow.asks[k].right : x.flow.asks[k].right}`); // the first tap wrong
  }
  ok('stories: then it lands on the operation with this story’s numbers, and the steps and the bars open, without the answer', (await g.$$('.fcop')).length === 1 && (await flat('.fcop')).includes('Multiply') && !!(await g.$('.flowwork svg')) && !!(await g.$('.fbox.w')), await flat('.helpbox'));
  await step(g, page, n('3-landed'));
  let r = await realmNow(g);
  ok('stories: the taps are counted, the wrong one too, and nothing else is', JSON.stringify(r.stories.asks) === JSON.stringify({ of: [0, 1], total: [1, 0], equal: [1, 0] }) && Object.keys(r.stories.by).length === 0 && !r.ideas['fword:?'], JSON.stringify(r.stories));
  await typed(x.p.answer.display);
  await g.waitForSelector('.result .pay');
  r = await realmNow(g);
  ok('stories: solved with the chart counts as help', r.tally.fword[0][2] === 1, JSON.stringify(r.tally.fword));

  // the right operation with a slip: the chart comes already answered
  await open('2027-02-08', 'fword', 4);
  x = await card();
  const slip = x.p.traps.find((t) => ['partial-missing', 'fraction-left-alone', 'one-part', 'wholes-only', 'add-across'].includes(t.misconception));
  await typed(mixedOf(slip.value));
  await g.waitForSelector('.missrow');
  ok('stories: a slip in the right operation says so, with the chart already answered', (await flat('.helpbox')).includes('You picked the right operation') && !(await g.$('.fcask')) && (await g.$$('.fcop')).length === 1, await flat('.helpbox'));
  await step(g, page, n('4-slip'));
  r = await realmNow(g);
  ok('stories: the first answer counts as the right operation with another mistake', Object.values(r.stories.by).flat().join() === '0,1,0' && r.stories.out.join() === '0,1,0', JSON.stringify(r.stories));
  await typed(x.p.answer.display);
  await g.waitForSelector('.result .pay');

  // a different operation: the chart asks
  await open('2027-02-08', 'fword', 3);
  x = await card();
  await typed(mixedOf(x.p.traps.find((t) => ['story-operation', 'part-or-amount'].includes(t.misconception)).value));
  await g.waitForSelector('.missrow');
  ok('stories: an answer from a different operation opens the chart to work through', !!(await g.$('.fcask')) && !(await flat('.helpbox')).includes('You picked the right operation'));
  r = await realmNow(g);
  ok('stories: and it counts as a different operation', r.stories.out.join() === '0,0,1', JSON.stringify(r.stories));
  await typed('99');
  await g.waitForSelector('.winback');
  ok('stories: worked out, the chart’s strip sits over the steps', (await g.$$('.result .flowstrip')).length === 1 && !!(await g.$('.result .flowwork svg')));
  await step(g, page, n('5-worked'));

  // little pieces: three stories, matched
  await open('2027-02-11', 'udiv', 3, false);
  ok('stories: little pieces wait for Lesson 23', (await card()) && !(await asks()).includes('udiv'), (await asks()).join());
  await open('2027-02-12', 'udiv', 3);
  x = await card();
  ok('stories: three stories and three choices, each with the same two numbers', x.p.spec.op === 'match' && (await g.$$('.stories .sortrow')).length === 3 && (await g.$$('.stories .sorthead b')).length === 3, x.p.sort.brief);
  await step(g, page, n('6-three'));
  await dragTo(g, page, '.stories .sorthead b >> nth=0', '.stories .sortrow >> nth=1 >> .slot >> nth=0');
  ok('stories: what’s asked can be dragged down to a story, and it stays at the top for the others', await g.$$eval('.stories .sortrow', (rows) => rows[1].querySelector('.slot').getAttribute('aria-checked')) === 'true' && (await g.$$('.stories .sorthead b')).length === 3);
  await sortIt(g, x.p, false);
  ok('stories: a miss says how many match, and asks about the marked one', /of the 3 stories match(es)?\. .*\? Read the marked stor(y|ies) again, and try once more/.test(await flat('.feedback')), await flat('.feedback'));
  await step(g, page, n('7-three-miss'));
  await sortIt(g, x.p, true);
  await g.waitForSelector('.result .pay');
  ok('stories: solved, every story stands beside what it asks', (await g.$$('.matchrow li .storytile')).length === 3 && !!(await g.$('.matchrow svg')));
  await step(g, page, n('8-three-solved'));
  r = await realmNow(g);
  ok('stories: the three stories are counted apart', r.stories.by.match.reduce((a, b) => a + b, 0) === 1, JSON.stringify(r.stories));
  await ctx.close();
}

/**
 * Class codes (M3l) [Sean 12/24, 5:40 PM]: nothing shows until the launcher's owner turns them on; then a student joins with a code,
 * sees what the teacher will see, and sends the numbers to the teacher's own Form. Automatic sending needs both switches.
 */
/**
 * One student, several realms (M3t) [Sean 12/27: "I don't want the math level matching to reset every time"]: a new realm starts at
 * the steps they've reached, an older one catches up when it opens, and the steps outlast every realm, on any Chromebook. A realm
 * somebody else plays has math of its own.
 */
async function oneStudent(browser, code, motion = 'no-preference') {
  const still = motion === 'reduce';
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `78-student-${x}`, me = account(), at = Date.now() - 86400000;
  const state = (rung, k) => ({ rung, upStreak: 1, missStreak: 0, seen: k, onRung: 2, history: Array.from({ length: k }, (_, i) => ({ at: at + i * 1000, rung: Math.min(rung, 1 + Math.floor(i / 3)), outcome: 'first' })) });
  Object.assign(d, { seq: d.seq + 9700 });
  d.ruler.realm = 'Firstford';
  Object.assign(d.realm, { day: 30, math: undefined, mathMoves: undefined, before: undefined, harvest: 'none', news: [], event: null, keepsakes: ['cmp'], title: 'cmp', gifts: { cmp: 5, mulw: 3 }, skills: { cmp: state(5, 15), mulw: state(4, 11) }, steps: { cmp: [at, at, at, at, at], mulw: [at, at, at] },
    tally: { cmp: [[3, 0, 0, 0, 0], [3, 0, 0, 0, 0], [3, 0, 0, 0, 0], [3, 0, 0, 0, 0], [3, 0, 0, 0, 0]], mulw: [[3, 0, 0, 0, 0], [3, 0, 0, 0, 0], [3, 0, 0, 0, 0], [2, 0, 0, 0, 0]] }, wins: {}, ideas: {}, strange: [] });
  let ctx = await chromebook(browser, me, motion), page = await ctx.newPage(), g;
  const start = async () => { page.on('pageerror', (e) => pageErrors.push(e.message)); await page.goto('https://script.test/exec'); g = await game(page); };
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const home = async () => { await quiet(); await g.click('button[title="Save and go to the title"]'); await g.waitForSelector('text=Plant a new realm', { timeout: 15000 }); };
  const plant = async (name) => {
    await g.click('button:has-text("Plant a new realm")'); await g.click('footer .go');
    await g.fill('#f-name', 'Marigold'); await g.fill('#f-realm', name); await g.click('[data-title="Queen"]'); await g.click('[data-voice="cori"]'); await g.click('footer .go');
    await g.click('.people >> nth=0'); await g.click('footer .go');
    for (const k of [0, 6, 9]) await g.click(`.talent >> nth=${k}`);
    await g.click('footer .go');
    await g.waitForSelector('.mathcomes', { timeout: 6000 }).catch(() => undefined);
    const says = await g.$eval('.mathcomes', (e) => e.innerText).catch(() => '');
    await step(g, page, n(`ready-${name.toLowerCase()}`));
    await g.click('.plant'); await g.click('text=🗺️ Go to the map'); await g.waitForSelector('.play.island');
    return says;
  };
  const math = async () => { const r = await realmNow(g); return { cmp: r.skills.cmp?.rung, mulw: r.skills.mulw?.rung, calc: r.teacher.calculator, day: r.day, id: r.math.id, realms: r.math.realms, keeps: r.keepsakes.join(), moves: r.mathMoves }; };
  await start();
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load'); await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText)); await g.click('text=Back to the title');
  // A realm from before M3t, never opened since: planting a new one takes its math along.
  ok('one student: making a ruler says the math steps come along', (await plant('Secondford')) .includes('Your math steps and statues come with you.'));
  let m = await math();
  ok('one student: the new realm starts at the steps they had reached, with the statue they earned', m.cmp === 5 && m.mulw === 4 && m.day === 1 && m.keeps === 'cmp' && m.realms === 2, JSON.stringify(m));
  ok('one student: and no gifts to collect again', !/🎁/.test(await g.$eval('[aria-label^="Look what I can do"]', (e) => e.textContent)) && (await realmNow(g)).gold === '6/1', (await realmNow(g)).gold);
  ok('one student: this realm counts its own math moves', m.moves === 0, JSON.stringify(m));
  // A teacher turns a support on here: it's the student's, so the older realm has it too.
  const teacher = async () => { await quiet(); await g.click('[aria-label^="Look what I can do"]'); await g.waitForSelector('.play.growth .skillcard'); await g.click('text=🔑 Teacher'); await g.fill('.unlock input', TEST_PHRASE); await page.keyboard.press('Enter'); await g.waitForSelector('.play.teacher'); await g.click('.pill:has-text("Settings")'); };
  const shut = async () => { await g.click('footer button:has-text("Close")'); await g.waitForSelector('.play.growth .skillcard'); await g.click('.gomap'); await g.waitForSelector('.play.island'); };
  await teacher();
  await g.click('.tsetting:has-text("Calculator") .pill:has-text("On")');
  await step(g, page, n('settings'));
  await shut();
  await home();
  ok('one student: the account keeps the math beside the realms', !!me.data['v1:math:meta'] && JSON.parse(me.data['v1:math:meta']).label === 'Math steps', Object.keys(me.data).join());
  await g.click('.realm:has-text("Firstford") .go'); await g.waitForSelector('.play.town, .play.island');
  m = await math();
  ok('one student: the older realm opens with the newest math, and stays on its own day', m.calc === true && m.cmp === 5 && m.realms === 2 && m.day === 30 && m.moves === 26, JSON.stringify(m));
  // The keepsake statue twinkles in town [Sean 12/27], and holds still for a Chromebook that asks for less motion.
  if (await g.$('.play.island')) { await quiet(); await g.click('.site .go:has-text("Visit"), .tomap, button:has-text("Visit")').catch(() => undefined); }
  const glints = async (h) => h.evaluate(() => [document.querySelectorAll('.townscene .keepsake').length, document.querySelectorAll('.glint.again').length]);
  await g.waitForSelector('.play.town');
  ok('one student: the statue stands in town, with sparkles of its own', JSON.stringify(await glints(g)) === (still ? '[1,0]' : '[1,2]'), JSON.stringify(await glints(g)));
  if (!still) {
    const at = await g.evaluate(() => { const b = document.querySelector('.townscene .keepsake').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    const fb = await page.evaluate(() => { const f = document.querySelector('iframe'); if (!f) return [0, 0]; const b = f.getBoundingClientRect(); return [b.x, b.y]; });
    await page.mouse.move(fb[0] + at[0] - 4, fb[1] + at[1]); await page.waitForTimeout(100); await page.mouse.move(fb[0] + at[0], fb[1] + at[1] - 3); await page.mouse.down(); await page.mouse.up();
    const more = await g.evaluate(() => document.querySelectorAll('.glint:not(.again)').length);
    ok('one student: the cursor leaves more there, and a tap makes a burst', more >= 6, String(more));
    await step(g, page, n('statue'));
  }
  // Every realm goes, and the steps stay.
  await home();
  for (const name of ['Firstford', 'Secondford']) {
    await g.click(`.realm:has-text("${name}") >> text=Remove`);
    if (name === 'Firstford') { ok('one student: removing a realm says the math steps stay', (await text(g)).includes('Your math steps stay with you.')); await step(g, page, n('remove')); }
    await g.click('.danger'); await g.waitForFunction(() => /was removed/.test(document.body.innerText));
  }
  await ctx.close();
  // Another Chromebook, the same account, and no realms anywhere.
  ctx = await chromebook(browser, me); page = await ctx.newPage(); await start();
  ok('one student: another Chromebook, with every realm removed, still knows them', (await plant('Thirdford')).includes('come with you'));
  m = await math();
  ok('one student: at the same steps, with the support on', m.cmp === 5 && m.mulw === 4 && m.calc === true && m.day === 1, JSON.stringify(m));
  // Someone else plays this one: the teacher gives it math of its own.
  await teacher();
  await g.click('.whosemath .pill:has-text("Off")');
  await step(g, page, n('someone-else'));
  ok('one student: turning it off asks first, and says what happens', (await g.$eval('.askmath', (e) => e.innerText)).includes('stay safe for their other realms'));
  await g.click('.askmath .danger');
  await g.waitForSelector('.whosemath .pill.on:has-text("Off")');
  m = await math();
  ok('one student: that realm starts at step 1', m.cmp === undefined && m.mulw === undefined && m.keeps === '' && m.realms === 1, JSON.stringify(m));
  await shut();
  await home();
  await plant('Fourthford');
  m = await math();
  ok('one student: and the student’s next realm still has their own', m.cmp === 5 && m.mulw === 4, JSON.stringify(m));
  await ctx.close();
}

/**
 * Trophies, and a statue's first day in town (M3u) [Sean 12/27, 9:35 PM]: the pop-up lies over the top bar and never over the picture
 * or a problem, goes away by itself and comes once; the page has its shelves; and a new statue has its moment in the first town.
 */
async function trophyDay(browser, code, motion = 'no-preference') {
  const still = motion === 'reduce', zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `79-trophy-${still ? 'still-' : ''}${x}`, at = Date.now() - 86400000;
  Object.assign(d, { seq: d.seq + 9800 });
  d.ruler.realm = 'Cupford';
  const t0 = d.realm.towns[0];
  Object.assign(d.realm, { day: 30, math: undefined, harvest: 'none', news: [], event: { id: 'bumper', state: 'waiting' }, keepsakes: ['cmp'], title: null, gifts: { cmp: 5 }, steps: { cmp: [at, at, at, at, at] }, wins: { cmp: [1, 0, 0] }, trophies: undefined, unveiled: undefined, feats: undefined,
    towns: [t0, { ...t0, name: 'Second Hollow', x: t0.x + 9, y: t0.y, founded: 20 }], works: [], opened: [] });
  const ctx = await chromebook(browser, account(), motion), page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { party: 'on' }); });
  await page.goto('https://script.test/exec');
  let g = await game(page);
  const popup = () => g.waitForSelector('.trophypop:not(.leaving)', { timeout: 9000 }).then(() => true, () => false), sounds = () => g.evaluate(() => window.__VERDE_TEST.sounds.join());
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  // A new student's first trophy.
  await g.click('button:has-text("Plant a new realm")'); await g.click('footer .go');
  await g.fill('#f-name', 'Marigold'); await g.fill('#f-realm', 'Rootford'); await g.click('[data-title="Queen"]'); await g.click('[data-voice="cori"]'); await g.click('footer .go');
  await g.click('.people >> nth=0'); await g.click('footer .go');
  for (const k of [0, 6, 9]) await g.click(`.talent >> nth=${k}`);
  await g.click('footer .go'); await g.click('.plant'); await g.click('text=🗺️ Go to the map');
  await g.waitForSelector('.play.island');
  ok('trophies: none before the student has done anything', !(await g.$('.trophypop')) && !(await realmNow(g)).trophies);
  await g.click('button:has-text("Plant a town here")'); await g.fill('#f-town', 'Fernhill'); await g.click('text=🌱 Plant it');
  await g.waitForSelector('.play.town');
  ok('trophies: planting the first town pops the first one up, with its bells', (await popup()) && (await g.$eval('.trophypop', (e) => e.innerText)).includes('Put Down Roots') && (await sounds()).includes('trophy'));
  await page.waitForTimeout(still ? 100 : 700);
  const lies = await g.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(), p = b('.trophypop'), st = b('#stage'); return [p.bottom <= b('.scenebox').top + 1, p.left >= st.left && p.right <= st.right && p.top >= st.top - 1, !!document.querySelector('.trophypop .speak')]; });
  ok('trophies: it lies over the top bars, never the picture, and can be read aloud', lies.every(Boolean), lies.join());
  await step(g, page, n('1-first'));
  await g.click('.plotbtn[data-b="farm"]');
  ok('trophies: it never blocks: the Yard opens under it, and it stays its time', !!(await g.$('.bcard')) && !!(await g.$('.trophypop')));
  await g.waitForSelector('.trophypop', { state: 'detached', timeout: 9000 });
  await page.reload(); g = await game(page); await g.click('.realm .go'); await g.waitForSelector('.play.town, .play.island'); await page.waitForTimeout(900);
  ok('trophies: it goes away by itself, and comes once', !(await g.$('.trophypop')) && (await realmNow(g)).trophies.roots[1] === 1, JSON.stringify((await realmNow(g)).trophies));
  await quiet(); await g.click('button[title="Save and go to the title"]'); await g.waitForSelector('text=Plant a new realm', { timeout: 15000 });
  // An older realm: trophies it had already earned, a statue nobody has seen in town, and an event this morning.
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load'); await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText)); await g.click('text=Back to the title');
  await g.click('.realm:has-text("Cupford") .go');
  await g.waitForSelector('.evopen, .cardwrap2'); await page.waitForTimeout(900);
  ok('trophies: nothing pops up over an event or its problem', !(await g.$('.trophypop, .unveil')));
  if (await g.$('.evopen .go')) await g.click('.evopen .go');
  await g.waitForSelector('.cardwrap2');
  await page.waitForTimeout(400);
  ok('trophies: nor once the problem is up, and they’re kept waiting', !(await g.$('.trophypop')) && Object.values((await realmNow(g)).trophies).some((x) => x[1] === 0));
  await g.click('button:has-text("Not now")');
  await g.waitForSelector('.unveil');
  await page.waitForTimeout(1200);
  const during = await g.evaluate(() => [document.querySelectorAll('.unstatue').length, document.querySelector('.keepsake[data-statue="cmp"]').style.opacity, !!document.querySelector('.unwords .speak'), !!document.querySelector('.trophypop')]);
  ok('statue: its first day in town is a moment of its own, before any trophy', during.join() === '1,0,true,false' && (await g.$eval('.unwords', (e) => e.innerText)).includes('Your Balance Statue stands in Clover Hollow!') && (await sounds()).includes('horn'), `${during} ${await g.$eval('.unwords', (e) => e.innerText)}`);
  await step(g, page, n('2-statue'));
  const t1 = Date.now();
  await g.click('.unveil', { position: { x: 60, y: 60 }, timeout: 2500 }).catch(() => undefined); // on a busy machine its own three seconds can be up first
  await g.waitForSelector('.unveil', { state: 'detached', timeout: 2500 });
  ok('statue: a tap hurries it to its place on the lawn', Date.now() - t1 < 2400 && (await g.$eval('.keepsake[data-statue="cmp"]', (e) => getComputedStyle(e).opacity)) === '1', `${Date.now() - t1} ms`);
  ok('statue: and its trophy comes next, with the others it had earned', await popup());
  await page.waitForTimeout(still ? 100 : 700);
  const many = await g.$eval('.trophypop', (e) => e.innerText), have = (await realmNow(g)).trophies;
  ok('trophies: a crowd of them comes as one', /\d+ trophies!/.test(many) && Object.values(have).every((x) => x[1] === 1) && !!have.statue && !!have.back && !!have.star, `${many} ${Object.keys(have)}`);
  await step(g, page, n('3-crowd'));
  await quiet();
  await g.click('.popmain');
  await g.waitForSelector('.trophygrid');
  ok('trophies: a tap on the pop-up opens the page', !(await g.$('.trophypop')) && (await g.$$('.trophy.got')).length >= 3 && (await text(g)).includes('You are not racing anyone.'));
  for (const s of ['Math', 'Realm', 'Quests', 'Magic', 'Friends', 'Surprises']) {
    await g.click(`.shelves .pill:has-text("${s}")`);
    const fit = await g.evaluate(() => Array.from(document.querySelectorAll('.trophy')).filter((e) => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2).map((e) => e.innerText.slice(0, 20)));
    ok(`trophies: every word fits on the ${s} shelf`, fit.length === 0 && (await g.$$('.trophy')).length > 0, fit.join(' | '));
    await step(g, page, n(`4-${s.toLowerCase()}`));
  }
  ok('trophies: a surprise stays a surprise until it happens', (await g.$$eval('.trophy:not(.got)', (xs) => xs.every((x) => x.innerText.includes('A surprise') && x.getAttribute('aria-label') === 'A surprise.'))));
  await g.click('.gotown');
  await g.waitForSelector('.play.town, .play.island');
  await g.click('[aria-label^="Look what I can do"]');
  ok('trophies: Look What I Can Do has the button, with how many', (await g.$eval('.trophybtn', (e) => e.innerText)).includes('My Trophies') && (await g.$eval('.trophybtn em', (e) => e.textContent)) === String(Object.keys((await realmNow(g)).trophies).length));
  await step(g, page, n('5-button'));
  await g.click('.trophybtn'); await g.waitForSelector('.trophygrid'); await g.click('.backbtn'); await g.waitForSelector('.skillgrid');
  await g.click('.gotown');
  await g.waitForSelector('.play.town, .play.island');
  if (await g.$('.play.island')) await g.click('.site .go:has-text("Visit"), button:has-text("Visit")');
  await g.waitForSelector('.play.town'); await page.waitForTimeout(500);
  ok('statue: it has its moment once', !(await g.$('.unveil')) && (await g.$$('.townscene .keepsake')).length === 1);
  await g.click('.townpanel button[aria-label*="ext town"], .townpanel .towns button >> nth=-1').catch(() => undefined);
  await page.waitForTimeout(400);
  ok('statue: the statues stand in the first town, and not in the others', (await g.$eval('.townname', (e) => e.innerText)).includes('Second Hollow') && (await g.$$('.townscene .keepsake')).length === 0, await g.$eval('.townname', (e) => e.innerText));
  await ctx.close();
}

async function classes(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `73-class-${x}`, name = 'Classford';
  const FORM = '1FAIpQLSd-made-up-form-id-for-the-tests_0123456789', BOOK = 'https://script.google.com/a/macros/school.test/s/AKfycb-made-up-book-id-0123456789/exec';
  const long = (o) => `VC1.${Buffer.from(JSON.stringify(o)).toString('base64url')}`, room = { n: 'Room 7 Math', f: FORM, e: '1234567890' };
  let ctx, page, g, seq = 10010, opened, sent;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (owner, extra = {}, answers = 'ok') => {
    if (ctx) await ctx.close();
    opened = []; sent = [];
    const d = JSON.parse(JSON.stringify(base));
    d.seq += seq++;
    Object.assign(d.ruler, { realm: name });
    Object.assign(d.realm, { harvest: 'none', event: null, news: [], ...extra });
    ctx = await chromebook(browser, account(owner), 'reduce'); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-01-15', classGap: 0, eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) }); });
    await ctx.route(/^https:\/\/docs\.google\.com\//, (route) => { opened.push(route.request().url()); route.fulfill({ body: '<h1>The teacher’s Form</h1>', contentType: 'text/html; charset=utf-8' }); });
    await ctx.route(/^https:\/\/script\.google\.com\//, (route) => { const q = route.request(); sent.push({ how: q.method(), url: q.url(), body: q.postData() ?? '' }); route.fulfill({ body: `<script>(function(){var w=window;for(var i=0;i<6;i++){if(w.parent===w)break;w=w.parent;w.postMessage({verdeClass:'${answers}'},"*");}})()</script>`, contentType: 'text/html' }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    await page.waitForTimeout(400); // the launcher answers whether class codes are on
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  const plants = async () => { await g.click('[aria-label^="Look what I can do"]'); await g.waitForSelector('.play.growth .skillcard'); };
  const endDay = async () => { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(900); };

  await open({ 'class-TULIP27': long(room) });
  await plants();
  ok('class: with class codes off (as they are until the district says yes), nothing about them shows', !(await g.$('.classkey')) && !(await text(g)).includes('My class'));

  await open({ classes: 'send', 'class-TULIP27': long(room) });
  await plants();
  await g.click('.classkey');
  await g.waitForSelector('.myclass');
  await step(g, page, n('1-code'));
  await g.fill('.classcode', 'rose 11');
  await g.click('text=Find my class');
  await g.waitForFunction(() => document.querySelector('.myclass .miss')?.textContent.includes('No class has that code'));
  ok('class: a code nobody has says so', true);
  await g.fill('.classcode', 'tulip 27');
  await page.keyboard.press('Enter');
  await g.waitForSelector('.joinbtn');
  const sees = await flat('.classbody');
  ok('class: before joining, it says whose class it is, what the teacher will see, and how the teacher knows whose numbers they are', sees.includes('Room 7 Math: is this your class?') && sees.includes('mistakes to work on together') && sees.includes('about how long you play, and how much of it is on the drums') && sees.includes('Your school sign-in tells your teacher'), sees);
  await step(g, page, n('2-join'));
  await g.click('.joinbtn');
  await g.waitForSelector('.sendclass');
  await step(g, page, n('3-joined'));
  const [form] = await Promise.all([ctx.waitForEvent('page'), g.click('.sendclass')]);
  await form.waitForLoadState();
  const url = opened[0] || '', line = decodeURIComponent((url.split('entry.1234567890=')[1] || '').replace(/\+/g, ' '));
  ok('class: Send opens the teacher’s own Form with the numbers in it', url.startsWith(`https://docs.google.com/forms/d/e/${FORM}/viewform?`) && /^verde1 on\.2027-01-15 day\.\d+ realm\.\d /.test(line) && / end\.[a-z0-9]+$/.test(line), url);
  ok('class: the ruler’s and the realm’s names aren’t in it', !new RegExp(`${name}|${base.ruler.name}|${base.realm.towns[0].name}`, 'i').test(url), line);
  let r = await realmNow(g);
  ok('class: the save keeps the class, and the day the page was opened', r.myClass.code === 'TULIP27' && r.myClass.asked === '2027-01-15' && !r.myClass.sent, JSON.stringify(r.myClass));
  await step(g, page, n('4-sent'));
  await g.click('.backbtn');
  await g.waitForSelector('.play.growth');
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
  await endDay();
  ok('class: with only the button on, nothing goes by itself', sent.length === 0 && opened.length === 1, JSON.stringify(sent));

  const mine = { code: 'TULIP27', info: { name: room.n, form: FORM, entry: room.e } };
  await open({ classes: 'send', 'class-TULIP27': long({ ...room, b: BOOK }) }, { myClass: mine });
  r = await realmNow(g);
  ok('class: when the teacher’s class book starts taking numbers, a student who joined earlier doesn’t have to do anything', r.myClass.info.book === BOOK, JSON.stringify(r.myClass));
  await g.waitForFunction(() => window.__VERDE_TEST.realm.myClass.sent === '2027-01-15');
  await page.waitForTimeout(300);
  ok('class: the numbers go by themselves when the realm opens, so the last sitting’s aren’t lost', sent.length === 1 && / day\.\d+ /.test(decodeURIComponent(sent[0].body).replace(/\+/g, ' ')), JSON.stringify(sent));
  ok('class: they go in the body of a POST, and nothing about the student is in the address [Sean 12/31]', sent[0].how === 'POST' && sent[0].url === BOOK && /^n=verde1\+on\./.test(sent[0].body), JSON.stringify(sent[0]).slice(0, 300));
  await endDay();
  await g.waitForFunction((n) => !document.querySelector('.classframe'));
  ok('class: and again at the end of the day, with the new day in them, and the frame that carried them is gone', sent.length === 2 && sent[0].body !== sent[1].body && sent[1].how === 'POST' && sent[1].url === BOOK && !(await g.$('.classframe')) && opened.length === 0, JSON.stringify(sent));
  await plants();
  { // a visit that's all arena has no problems and no End Day, so the end of a round sends them too (M5h)
    await g.evaluate(() => { window.__VERDE_TEST.realm.facts ??= { by: {}, last: [], recent: [], beat: [0, 0, 0, 0], own: [0, 0, 0], level: 0, run: 0, rough: 0, lag: 0, steps: [] }; window.__VERDE_TEST.realm.day += 1; });
    await g.click('.gotown'); await g.waitForSelector('.play.town'); await plants(); await g.click('.arenabtn'); await g.click('.arcard.battle'); await g.waitForSelector('.fightbox'); await g.waitForSelector('.fbtop button:has-text("Retreat"):not([disabled])', { timeout: 30000 }); const had = sent.length;
    await g.click('.fbtop button:has-text("Retreat")'); await g.waitForSelector('.arend', { timeout: 30000 }); await g.waitForFunction(() => !document.querySelector('.classframe')); await page.waitForTimeout(300);
    ok('class: a round in the practice arena sends them, too (M5h)', sent.length === had + 1 && sent.at(-1).how === 'POST', JSON.stringify([had, sent.length]));
    await g.click('text=◀ Practice arena'); await g.click('.arback'); await g.waitForSelector('.play.growth'); }
  await g.click('.classkey');
  await g.waitForSelector('.myclass');
  ok('class: the screen says they go by themselves, and when they last went', (await flat('.classbody')).includes('by themselves while you play. They last went on 1/15.'), await flat('.classbody'));
  await step(g, page, n('5-auto'));
  await g.click('.leavebtn');
  await step(g, page, n('6-leave'));
  await g.click('text=Yes, leave');
  await g.waitForSelector('.classcode');
  ok('class: a student can leave', !(await realmNow(g)).myClass);

  await open({ classes: 'auto', 'class-TULIP27': long({ ...room, b: BOOK }) }, { myClass: mine }, 'off');
  for (let k = 0; k < 3 && ((await realmNow(g)).myClass.missed ?? 0) < 3; k++) { await endDay(); await page.waitForTimeout(500); }
  r = await realmNow(g);
  ok('class: if the class book says no, nothing is marked as sent, and each try is counted', sent.length >= 3 && !r.myClass.sent && r.myClass.missed >= 3, JSON.stringify(r.myClass));
  await plants();
  await g.click('.classkey');
  await g.waitForSelector('.myclass');
  ok('class: after three of those, the button is the way again, and the screen says why', (await flat('.classbody')).includes('can’t go by themselves right now') && !!(await g.$('.sendclass.go')), await flat('.classbody'));
  await step(g, page, n('7-fallback'));
  await open({ classes: 'auto', 'class-TULIP27': long(room) }, { myClass: mine });
  await endDay();
  ok('class: without the teacher’s switch, the launcher’s alone sends nothing', sent.length === 0);
  await ctx.close();

  // A class's own link, posted in Google Classroom (M4a) [Sean 12/28, 11:35 PM]: one question on the way in, and one tap.
  const link = { classes: 'link', 'class-TULIP27': long(room) }, arrive = async (owner, url, say) => {
    ctx = await chromebook(browser, account(owner), 'reduce'); page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-01-15', eventPlan: {} }); });
    await page.goto(`https://script.test/exec${url}`);
    g = await game(page);
    await g.waitForSelector(say || '.titlepanel');
  };
  await arrive(link, '');
  ok('class link: the plain address shows nothing about classes', !!(await g.$('.titlepanel')) && !(await g.$('.classjoin')));
  await ctx.close();
  await arrive(link, '?class=ROSE11');
  ok('class link: a link to no class goes straight to the title', !!(await g.$('.titlepanel')));
  await ctx.close();
  await arrive(link, '?class=tulip27', '.classjoin');
  const said = await flat('.joincard');
  ok('class link: it asks once, says what the teachers will see, and needs no code', said.includes('Room 7 Math: is this your class?') && said.includes('mistakes to work on together') && said.includes('Your school sign-in tells your teachers') && !(await g.$('input')), said);
  await step(g, page, n('7-link'));
  await g.click('.joinbtn');
  await g.waitForSelector('.titlepanel');
  await page.reload();
  g = await game(page);
  await g.waitForSelector('.titlepanel');
  ok('class link: once joined, the same link goes straight to the title', !(await g.$('.classjoin')));
  const d = JSON.parse(JSON.stringify(base));
  d.seq += 99999; Object.assign(d.ruler, { realm: name }); Object.assign(d.realm, { harvest: 'none', event: null, news: [], myClass: { code: 'ROSE11', info: { name: 'Room 9 Math', form: FORM, entry: room.e } } });
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click(`.realm:has-text("${name}") .go`);
  await g.waitForSelector('.play.town, .play.island');
  await g.waitForFunction(() => window.__VERDE_TEST.realm.myClass?.code === 'TULIP27');
  ok('class link: the realm they play is in the new class, though it was in another', (await realmNow(g)).myClass.info.name === 'Room 7 Math');
  await plants();
  await g.click('.classkey');
  await g.waitForSelector('.sendclass');
  ok('class link: and they can send their numbers', (await flat('.classbody')).includes('You’re in Room 7 Math.'));
  await ctx.close();
  await arrive(link, '?class=TULIP27', '.classjoin');
  await g.click('.nojoin');
  await g.waitForSelector('.titlepanel');
  ok('class link: “Not my class” goes on to the title, and joins nothing', !(await g.evaluate(() => localStorage.getItem('verde-class'))));
  await ctx.close();
}

/**
 * The first neighbor (M3b) [Sean 12/23]: a Hive player walks up on King Otto's town, and Queen Bea's messenger comes to
 * a Bramble player on day 45. Then gifts and a peace treaty, with fair shares (Lesson 18 is open here), every sum shown.
 */
async function neighbors(browser, code, people) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', n = (x) => `66-${people}-${x}`, who = hive ? 'King Otto' : 'Queen Bea', home = hive ? 'Riverholt' : 'Honeycrest';
  const T = base.realm.towns[0], day = hive ? 43 : 44, name = hive ? 'Ottershore' : 'Beasedge', KEEPS = ['mulw', 'addsub', 'fadd', 'cmp'];
  const save = (seq, extra) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d, { seq: d.seq + seq });
    Object.assign(d.ruler, { realm: name, people, talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, rivals: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, skills: Object.fromEntries(KEEPS.map((s) => [s, { rung: 2, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] }])),
      towns: [{ ...T, founded: 1, citizens: 9, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm', 'dwelling'], recruits: 3, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }], ...extra });
    return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
  };
  let ctx, page, g;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (saveCode) => { // a fresh Chromebook for each save
    if (ctx) await ctx.close();
    ctx = await chromebook(browser, account()); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-01-20', raids: 'on', neighbors: 'first', eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', saveCode);
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  await open(save(9900, {}));
  let r = await realmNow(g);
  const v0 = r.rivals && r.rivals[0], at = (t) => t.y * COLS + t.x;
  ok(`${people} neighbor: a realm from before M3b gets its neighbor, two towns, far off and under the fog`, r.rivals.length === 1 && v0.id === (hive ? 'otto' : 'bea') && v0.towns.length === 2 && v0.met === undefined && hexDist(at(v0.towns[0]), at(T)) >= 14, JSON.stringify(v0));
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  ok(`${people} neighbor: nothing on the map gives them away`, !(await g.$('.nbtown')) && !(await g.$('.nbtalk')) && !(await text(g)).includes(home));

  if (hive) {
    // Stand a short walk away, and take the walk: their town comes into view, and King Otto comes out.
    const tiles = await g.evaluate(() => window.__VERDE_TEST.tiles), land = (i) => ['grass', 'forest', 'sand', 'hills'].includes(tiles[i]);
    const seen = new Map([[at(v0.towns[0]), 0]]); let edge = [at(v0.towns[0])];
    for (let k = 1; k <= 9; k++) { const next = []; for (const i of edge) for (const j of hexNeighbors(i)) if (!seen.has(j) && land(j)) { seen.set(j, k); next.push(j); } edge = next; }
    const spot = [...seen].filter(([i]) => hexDist(i, at(v0.towns[0])) === 5)[0][0]; // one hex past what a Wayfinder sees
    const known = new Set([...seen.keys()].filter((i) => hexDist(i, at(v0.towns[0])) >= 2)); // everything but the town itself (packBits, island.ts)
    let fogged = ''; for (let i = 0; i < COLS * COLS; i += 6) { let bits = 0; for (let b = 0; b < 6; b++) if (known.has(i + b)) bits |= 1 << b; fogged += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[bits]; }
    await open(save(9910, { hero: { x: spot % COLS, y: Math.floor(spot / COLS) }, explored: fogged, rivals: r.rivals }));
    if (!(await g.$('.play.island'))) await g.click('.gomap');
    await g.waitForSelector('.play.island');
    for (let k = 0; k < 6 && !(await g.$('.nbmeet')); k++) {
      const step1 = (await walkHexes(g)).filter(([i]) => seen.has(i) && i !== at(v0.towns[0])).sort((a, b) => seen.get(a[0]) - seen.get(b[0]) || a[1] - b[1])[0];
      await g.click(`.hex[data-i="${step1[0]}"]`, { force: true });
      await page.waitForTimeout(400);
    }
  } else { await g.click('footer button:has-text("End Day")'); }
  await g.waitForSelector('.nbmeet');
  r = await realmNow(g);
  ok(`${people} neighbor: ${hive ? 'found on a walk, King Otto comes out and starts with 1 trust' : 'Queen Bea’s messenger comes on day 45'}`, (await text(g)).includes(hive ? 'You found King Otto!' : 'A messenger from Queen Bea!') && r.rivals[0].trust === (hive ? 1 : 0) && (hive || r.day === 45), `day ${r.day}, trust ${r.rivals[0].trust}`);
  ok(`${people} neighbor: the painted portrait, with its talking mouth ready`, (await g.$$('.nbmeet .portrait img')).length >= 1 && /hexes from Clover Hollow/.test(await text(g)));
  await step(g, page, n('1-meeting'));
  await g.click('.nbmeet .go');
  await g.waitForSelector('.neighborscreen');
  let says = await flat('.neighborscreen');
  ok(`${people} neighbor: the visit shows their trust, four gifts and what a treaty brings`, says.includes(`${r.rivals[0].trust} of 12`) && (await g.$$('.nbgift')).length === 4 && says.includes('Neither realm will attack') && says.includes('turn back 2 raiders') && !!(await g.$('.nbsign:disabled')), says);
  await step(g, page, n('2-visit'));
  const kind = hive ? 'wood' : 'fancy', before = await realmNow(g);
  await g.click(`.nbgift[data-gift="${kind}"]`);
  await g.waitForSelector('.cardwrap2');
  const p = await g.evaluate(() => window.__VERDE_TEST.problem);
  ok(`${people} neighbor: a gift brings a fair shares problem, asked as a story`, p.skill === 'share' && (await text(g)).includes(who) && !(await g.$('.example .ask:has-text("undefined")')), p.ask);
  const pay = await settle(g, page, hive ? ['right'] : ['wrong', 'right'], n('3-gift'));
  r = await realmNow(g);
  const v = r.rivals[0], added = v.trust - before.rivals[0].trust;
  ok(`${people} neighbor: the gift goes, trust goes up, and both are worked out`, (hive ? before.wood - r.wood === 4 : copper(before) - copper(r) === 150) && added >= 3 && pay.includes(`= ${v.trust}`) && pay.includes(hive ? '60 − 4 = 56 wood' : '60 − 1.5 = 58.5 gold') && sumRows(r.tally.share).slice(0, 4).reduce((a, b) => a + b, 0) === 1, pay);
  await g.waitForSelector('.neighborscreen');
  ok(`${people} neighbor: one gift a week, and the next day is worked out`, (await g.$$('.nbgift:disabled')).length === 4 && (await flat('.nbgifts')).includes(`${r.day} + 7 = ${r.day + 7}`));
  ok(`${people} neighbor: with 3 trust or more, a treaty can be offered`, !(await g.$('.nbsign:disabled')), String(v.trust));
  await step(g, page, n('4-after-gift'));
  const fog = r.explored;
  await g.click('.nbsign');
  const line = await settle(g, page, hive ? ['help', 'right'] : ['wrong', 'wrong'], n('5-treaty'));
  r = await realmNow(g);
  ok(`${people} neighbor: the treaty is signed${hive ? '' : ', even after two misses'}: 28 days, worked out, and the fog lifts`, r.rivals[0].peace.until === r.day + 28 && line.includes(`${r.day} + 28 = ${r.day + 28}`) && r.explored !== fog && r.rivals[0].trust === v.trust + (hive ? 1 : 0), line);
  await g.waitForSelector('.nbtreaty.signed');
  await step(g, page, n('6-signed'));
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); // the morning's news waited for the map
  await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), at(r.rivals[0].towns[0]));
  await page.waitForTimeout(200);
  await g.click(`.nbtown[data-i="${at(r.rivals[0].towns[0])}"]`, { force: true });
  says = await text(g);
  ok(`${people} neighbor: their towns are on the map now, and tapping one offers a talk`, (await g.$$('.nbtown')).length >= 1 && new RegExp(`${who}’s (Hamlet|Holdfast|Town|City), with \\d+ citizens`).test(says) && !!(await g.$('.nbtalk.go')));
  await step(g, page, n('7-map'));
  await g.click('.gorulers');
  await g.waitForSelector('.neighborscreen');
  says = await flat('.nbrealm');
  ok(`${people} neighbor: the visit says what kind of ruler they are, their towns and citizens added up, and how strong (M3d) [Sean 12/23, 8:56 PM]`, says.includes(hive ? 'Builds strong towns' : 'Plants new towns') && /\d+ towns · 👥 [\d +]+ = \d+ citizens/.test(says) && /strong/.test(says), says);
  // Their Seedling is a step from the land it's looking for: it shows on the map, and by morning there's a town.
  const x = JSON.parse(JSON.stringify(r));
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  const land = await g.evaluate(() => ({ tiles: window.__VERDE_TEST.tiles, sites: window.__VERDE_TEST.sites })), flatLand = (i) => ['grass', 'sand'].includes(land.tiles[i]), theirs = r.rivals[0].towns;
  const plant = [...land.tiles.keys()].filter((i) => flatLand(i) && theirs.every((t) => hexDist(i, at(t)) >= 8) && hexDist(i, at(T)) >= 12 && land.sites.every((q) => hexDist(i, at(q)) >= 2) && hexNeighbors(i).some(flatLand)).sort((a, b) => hexDist(a, at(theirs[0])) - hexDist(b, at(theirs[0])))[0];
  const step0 = hexNeighbors(plant).find(flatLand), xy = (i) => ({ x: i % COLS, y: Math.floor(i / COLS) });
  await open(save(9915, { ...x, day: r.day, raids: { n: 1, held: 1, lost: 0, next: 999 }, explored: '_'.repeat((COLS * COLS) / 6), rivals: [{ ...r.rivals[0], seed: { ...xy(step0), to: xy(plant), from: 0 } }] }));
  if (!(await g.$('.play.island'))) await g.click('.gomap');
  await g.waitForSelector('.play.island');
  await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), step0);
  await page.waitForTimeout(200);
  await g.click(`.hex[data-i="${step0}"]`, { force: true });
  ok(`${people} neighbor: their Seedling walks the map with their badge, and a tap says whose it is`, (await g.$$('.rivalseed')).length === 1 && (await text(g)).includes(`${who}’s Seedling, on its way to plant a new town`));
  await step(g, page, n('8-seedling'));
  await g.click('footer button:has-text("End Day")');
  await g.waitForSelector('.notestack');
  r = await realmNow(g);
  ok(`${people} neighbor: by morning it’s a town of 2 citizens, and the news adds it up`, r.rivals[0].towns.length === theirs.length + 1 && !r.rivals[0].seed && r.rivals[0].towns.at(-1).start === 2 && (await flat('.notestack')).includes(`${who} planted a new town`) && (await flat('.notestack')).includes(`${theirs.length} + 1 = ${theirs.length + 1}`), await flat('.notestack'));
  if (await g.$('.play.town')) await g.click('.gomap');
  await g.waitForSelector('.play.island');
  await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), plant);
  await page.waitForTimeout(200);
  ok(`${people} neighbor: the new town stands on the map`, !!(await g.$(`.nbtown[data-i="${plant}"]`)) && !(await g.$('.rivalseed')));
  await step(g, page, n('9-new-town'));

  // Their scouts turn back 2 of the next raiding band.
  await open(save(9920, { ...x, day: r.day, raids: { n: 2, held: 0, lost: 0, next: r.day + 1 }, towns: x.towns.map((t) => ({ ...t, citizens: 9 })) }));
  await g.click('footer button:has-text("End Day")');
  await g.waitForSelector('.raidbtn');
  ok(`${people} neighbor: with a treaty, their scouts turn back 2 of the raiders, and the news works it out`, /turned 2 of them back: (\d+) − 2 = \d+/.test(await text(g)), (await flat('.notestack')).slice(0, 300));
  await step(g, page, n('10-raid'));
  await ctx.close();
}

/**
 * Magic across the realms (M3f) [Sean 12/23, 9:23 PM]: a neighbor's spell over the world, with its cutscene and
 * Cornelius's page; the one math gate, missed and then opened; a hex in a war, and the peace that ends it; the Olive Branch.
 */
async function across(browser, code, people) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', n = (x) => `68-${people}-${x}`, who = hive ? 'King Otto' : 'Queen Bea';
  const T = base.realm.towns[0], day = 64, name = hive ? 'Mistmeadow' : 'Nectarvale', slots = () => Array(7).fill(null), st = { rung: 2, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  const town = (x) => ({ ...T, founded: 1, citizens: 9, hall: 1, jobs: { farmer: 4 }, built: ['hall', 'farm', 'dwelling'], recruits: 3, training: null, garrison: slots(), dawn: undefined, used: undefined, enchants: undefined, mood: undefined, ...x });
  const save = (seq, extra, magic = {}) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d, { seq: d.seq + seq });
    Object.assign(d.ruler, { realm: name, people, talents: ['green-thumb', 'sage', 'beloved'] });
    Object.assign(d.realm, { day, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: slots(), monsters: [], tried: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, skills: Object.fromEntries(['mulw', 'addsub', 'fadd', 'fest', 'share', 'fmul', 'farea'].map((s) => [s, st])), rivals: undefined, teacher: { ...d.realm.teacher, noPins: true },
      magic: { ...d.realm.magic, known: ['thornskin'], v: 2, mana: 40, split: { n: 20, mana: 7, lore: 0, cast: 13 }, research: null, fresh: [], charging: null, globals: [], asleep: false, cutscene: null, ...magic },
      towns: [town(), town({ name: 'Fernhollow', x: T.x + 9, citizens: 7, jobs: { farmer: 3 }, founded: 30 })], ...extra });
    return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
  };
  let ctx, page, g;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (saveCode) => {
    if (ctx) await ctx.close();
    ctx = await chromebook(browser, account()); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-02-20', raids: 'on', neighbors: 'first', eventPlan: Object.fromEntries(Array.from({ length: 160 }, (_, k) => [k, 'none'])) }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', saveCode);
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island, .nbmeet, .cutscene');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); }; // the morning's news, read
  const night = async () => { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(300); };
  await open(save(9960, {}));
  const v0 = (await realmNow(g)).rivals[0], met = { ...v0, met: 46, how: 'letter', trust: 0, next: 999 };

  if (hive) {
    await open(save(9965, { rivals: [{ ...met, again: { sky: day + 1, hex: 999, charm: 999 } }] }));
    await night();
    await g.waitForSelector('.cutscene .theirs');
    let says = await flat('.cutcap');
    ok(`${people} across: ${who}’s spell over the world has its own scene, and says what it does, worked out`, /King Otto cast a spell over the whole world/.test(says) && /Creeping Mist/.test(says) && /8 − 2 = 6 moves a day/.test(says), says);
    await page.waitForTimeout(400);
    await step(g, page, n('1-mist'));
    await g.click('.cutbtns .go');
    await g.waitForSelector('.revealbox');
    ok(`${people} across: Cornelius’s page about breaking spells comes with it`, /Spellbreaker/.test(await g.$eval('.rvcard', (e) => e.getAttribute('aria-label'))));
    await step(g, page, n('2-page'));
    await g.click('.rvbtns button:has-text("spellbook")');
    await g.waitForSelector('.lorebox.book');
    let r = await realmNow(g);
    ok(`${people} across: the mist takes 2 moves that very morning`, r.movesLeft === 6 && !!r.rivals[0].sky);
    await step(g, page, n('3-book'));
    await g.click('.lockbtn');
    if (await g.$('.example')) await g.click('.example .go'); // a new skill comes with a worked example first (scaling, M3h); the stakes are on the student's own problem
    says = await flat('.cardwrap2');
    ok(`${people} across: the card says what a miss does before the student starts`, /If not, it stays, your mana stays too, and you can try again tomorrow/.test(says), says.slice(0, 300));
    const mana = r.magic.mana;
    await settle(g, page, ['wrong', 'wrong'], n('4-missed'));
    r = await realmNow(g);
    ok(`${people} across: missed, the spell stays and the mana does, too [Sean 12/23: "Fail the problem and the enchantment stays"]`, !!r.rivals[0].sky && r.magic.mana === mana && r.magic.locks.join() === '1,0');
    await g.waitForSelector('.lorebox.book');
    ok(`${people} across: the next try is tomorrow, and the page says so`, !(await g.$('.lockbtn')) && /new problem tomorrow/.test(await text(g)));
    await step(g, page, n('5-tomorrow'));
    await night();
    if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('taxes')); await g.click('.play.harvest .go').catch(() => undefined); }
    r = await realmNow(g);
    ok(`${people} across: a new day starts with 6 moves`, r.movesLeft === 6);
    await quiet();
    if (!(await g.$('.lorebox.book'))) { await g.click('.magicbtn'); await g.click('button:has-text("pellbook")'); }
    await g.click('.lockbtn');
    await settle(g, page, ['right'], n('6-solved'));
    await g.waitForSelector('.revealbox.broke.done');
    says = await flat('.brokefacts');
    const now = await realmNow(g);
    ok(`${people} across: solved, it ends for 14 mana, and the 2 moves come right back`, !now.rivals[0].sky && r.magic.mana - now.magic.mana === 14 && now.movesLeft === 8 && /6 \+ 2 = 8 moves/.test(says) && /21 days/.test(says), says);
    await step(g, page, n('7-broken'));
    await g.click('.rvbtns .go');
    ok(`${people} across: there’s nothing left to break`, /No rival has a spell for you to break/.test(await text(g)));
  } else {
    await open(save(9970, { rivals: [{ ...met, war: day - 5, sky: { since: 60 }, again: { sky: 60, hex: day + 1, charm: 999 } }] }, { known: ['thornskin', 'spellbreaker', 'olive-branch'] }));
    const quietBar = await flat('.foodmade'), inFull = async (q) => { await g.click(q); await g.waitForSelector('.details'); const t = await flat('.details'); await g.click('.details .close'); return t; };
    { const t = await inFull('.foodmade'); ok(`${people} across: the nectar takes half a food from each farmer, worked out with a tap on the town’s food`, /farmers? × 1\.5/.test(t), `${quietBar} | ${t}`); }
    await night();
    await g.waitForSelector('.nbmeet');
    let says = await flat('.nbmeet'), r = await realmNow(g);
    const k = r.towns.findIndex((t) => t.hex);
    ok(`${people} across: a hex in the war says which town, what it costs and both ways out`, k >= 0 && says.includes(`Sticky Honey on ${r.towns[k].name}`) && /− 2 =/.test(says) && /Spellbreaker can end it, and so can peace/.test(says), says);
    await step(g, page, n('1-honey'));
    await g.click('.nbmeet .go');
    await g.waitForSelector('.play.town');
    await quiet();
    if (k) await g.click('.pickbtn[aria-label^="Next town"]');
    { const t = await inFull('.workdone'); ok(`${people} across: a tap on the town’s work shows what the honey takes`, /Sticky Honey − 2 /.test(t) && /− 2 =/.test(t) && (await flat('footer')).includes('Sticky Honey'), t); }
    await step(g, page, n('2-honeyed-town'));
    if (!(await g.$('.play.island'))) await g.click('.gomap');
    await g.click('.gorulers');
    await g.waitForSelector('.neighborscreen');
    ok(`${people} across: her screen has a button for each of her spells`, (await g.$$('.nbspells .lockbtn')).length === 2);
    await step(g, page, n('3-her-spells'));
    await g.click('.nbsign');
    await settle(g, page, ['wrong', 'wrong'], n('4-peace'));
    r = await realmNow(g);
    ok(`${people} across: peace ends them both, even with the math missed: the gate is never the only way out`, !r.rivals[0].sky && !r.towns.some((t) => t.hex) && r.rivals[0].truce > r.day);
    await g.waitForSelector('.neighborscreen');
    await step(g, page, n('5-peace'));
    // The Olive Branch: sent today, it lands with a morning a few days on.
    await g.click('.magicbtn');
    await g.click('button:has-text("pellbook")');
    await bookTab(g, 'across');
    await g.click('.spellcard:has-text("Olive Branch") .castbtn');
    await settle(g, page, ['right'], n('6-branch'));
    await g.waitForSelector('.lorebox.book');
    await step(g, page, n('7-charging'));
    for (let j = 0; j < 4 && (await realmNow(g)).rivals[0].branch === undefined; j++) {
      await night();
      if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('taxes')); await g.click('.play.harvest .go').catch(() => undefined); }
    }
    r = await realmNow(g);
    ok(`${people} across: the Olive Branch adds 3 trust [Sean 12/23: "magic that affects diplomacy"]`, r.rivals[0].branch === r.day && r.rivals[0].trust === 3 && r.news.some((x) => /0 \+ 3 = 3/.test(x)), r.news.join(' | ').slice(0, 300));
    await step(g, page, n('8-landed'));
  }
  await ctx.close();
}

/**
 * The student's own hexes, and Wallflowers (M3g) [Sean 12/24]. Hive: turn away from breaking a treaty, then break it, feel
 * the war start, watch the hex take hold and pay, and end it with a peace. Bramble: a siege of a hexed town, with flowers
 * in its wall.
 */
async function hexes(browser, code, people) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', n = (x) => `69-${people}-${x}`, who = hive ? 'King Otto' : 'Queen Bea';
  const T = base.realm.towns[0], day = 72, name = hive ? 'Magpie Rise' : 'Wallflower', slots = (o = {}) => [...Object.entries(o).map(([unit, count]) => ({ unit, count })), ...Array(7).fill(null)].slice(0, 7), st = { rung: 2, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  const town = (x) => ({ ...T, founded: 1, citizens: 9, hall: 1, jobs: { farmer: 4 }, built: ['hall', 'farm', 'dwelling'], recruits: 3, training: null, garrison: slots(), dawn: undefined, used: undefined, enchants: undefined, mood: undefined, ...x });
  const save = (seq, extra, magic = {}) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d, { seq: d.seq + seq });
    Object.assign(d.ruler, { realm: name, people, talents: ['green-thumb', 'sage', 'beloved'] });
    Object.assign(d.realm, { day, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: slots(), monsters: [], tried: undefined, explored: '_'.repeat((COLS * COLS) / 6),
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, skills: Object.fromEntries(['mulw', 'addsub', 'fadd', 'fest', 'share', 'fmul', 'farea', 'cmp', 'read', 'round'].map((s) => [s, st])), rivals: undefined, teacher: { ...d.realm.teacher, noPins: true },
      magic: { ...d.realm.magic, known: ['golden-pollen', 'busy-hands', 'magpie-moon', 'butterfingers'], v: 2, mana: 40, split: { n: 20, mana: 7, lore: 0, cast: 13 }, research: null, fresh: [], charging: null, globals: [], asleep: false, cutscene: null, ...magic },
      towns: [town(), town({ name: 'Fernhollow', x: T.x + 9, citizens: 7, jobs: { farmer: 3 }, founded: 30 })], ...extra });
    return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
  };
  let ctx, page, g;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (saveCode) => {
    if (ctx) await ctx.close();
    ctx = await chromebook(browser, account()); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-02-20', raids: 'on', neighbors: 'first', eventPlan: Object.fromEntries(Array.from({ length: 160 }, (_, k) => [k, 'none'])) }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', saveCode);
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island');
    await quiet();
  };
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const at = (t) => t.y * COLS + t.x, xy = (i) => ({ x: i % COLS, y: Math.floor(i / COLS) }), toMap = async () => { if (!(await g.$('.play.island'))) await g.click('.gomap'); await g.waitForSelector('.play.island'); };
  const tapTown = async (t) => { await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), at(t)); await page.waitForTimeout(200); await g.click(`.nbtown[data-i="${at(t)}"]`, { force: true }); await page.waitForTimeout(150); };
  await open(save(9980, {}));
  const v0 = (await realmNow(g)).rivals[0], met = { ...v0, met: 46, how: 'letter', trust: 0, next: 999, again: { sky: 999, hex: 999, charm: 999 } };

  if (hive) {
    await open(save(9985, { rivals: [{ ...met, trust: 5, treaties: 1, peace: { from: 60, until: 88 } }] }));
    await g.click('.magicbtn');
    await g.click('button:has-text("pellbook")');
    await g.waitForSelector('.lorebox.book');
    await bookTab(g, 'hex');
    ok(`${people} hexes: each hex has its page in the spellbook, with its own way in`, (await g.$$('.hexbtn')).length === 2);
    await step(g, page, n('1-book'));
    await g.click('.spellcard:has-text("Magpie Moon") .hexbtn');
    await g.waitForSelector('.play.hexscreen');
    let says = await flat('.hexside');
    ok(`${people} hexes: it says what it is, what it does, worked out, and that it breaks the treaty, before anything starts [Sean 12/24]`, /Golden Pollen, turned inside out/.test(says) && /7 × 0\.5 = 3\.5 gold/.test(says) && /You promised peace until day 88\. A hex is an attack, so it breaks the treaty/.test(says) && /gifts have 12 to mend/.test(says) && /40 − 14 = 26 mana left/.test(says), says);
    ok(`${people} hexes: keeping the peace is the big gold button`, (await flat('.hexside .go')).includes('Keep the peace'));
    await step(g, page, n('2-choose'));
    await g.click('.hexside .go');
    await g.waitForSelector('.lorebox.book');
    ok(`${people} hexes: turning away changes nothing`, (await realmNow(g)).rivals[0].peace.until === 88 && (await realmNow(g)).magic.mana === 40);
    await g.click('.spellcard:has-text("Magpie Moon") .hexbtn');
    await g.click('.hextown >> nth=1');
    const town1 = (await realmNow(g)).rivals[0].towns[1];
    ok(`${people} hexes: another town, and the screen is about that one`, (await flat('.hexdo')).includes(`On ${town1.name}`));
    await g.click('.hexcast');
    await settle(g, page, ['right'], n('3-potion'));
    await g.waitForSelector('.nbmeet');
    says = await flat('.nbmeet');
    let r = await realmNow(g);
    ok(`${people} hexes: ${who} felt it: it’s a war, with the trust gone and a promise to mend, exactly as after an attack`, r.rivals[0].war === day && r.rivals[0].trust === 0 && r.rivals[0].grudge === 12 && !r.rivals[0].peace && /5 − 5 = 0/.test(says) && /12 to go/.test(says) && /We had a promise/.test(says), says);
    ok(`${people} hexes: the spell gathers like any other, a third of the way along`, r.magic.mana === 26 && r.magic.charging.spell === 'magpie-moon' && r.magic.charging.on.x === town1.x && r.magic.charging.done > 0);
    await step(g, page, n('4-felt'));
    await g.click('.nbmeet .go');
    await g.waitForSelector('.lorebox.book');
    await step(g, page, n('5-gathering'));
    for (let j = 0; j < 3 && !(await realmNow(g)).rivals[0].towns[1].hexes; j++) {
      await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(300);
      if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('taxes')); await g.click('.play.harvest .go').catch(() => undefined); }
    }
    r = await realmNow(g);
    ok(`${people} hexes: it takes hold, and the news says of whom and what it does`, String(r.rivals[0].towns[1].hexes) === 'magpie-moon' && r.news.some((x) => x.includes(`Magpie Moon took hold of ${town1.name}. Magpies bring you 0.5 gold a day.`)), r.news.join(' | ').slice(0, 300));
    const gold = copper(r);
    await quiet();
    await g.click('.treasury');
    ok(`${people} hexes: the treasury’s own sum counts the magpies`, /Magpie Moon hex/.test(await text(g)));
    await step(g, page, n('5b-treasury'));
    await g.click('.treasury');
    await g.click('.gotown');
    await toMap();
    await tapTown(town1);
    ok(`${people} hexes: the town’s panel on the map says which hex is on it`, /Your hex: 🐦 Magpie Moon/.test(await text(g)));
    await step(g, page, n('6-on-the-map'));
    await g.click('.gorulers');
    await g.waitForSelector('.neighborscreen');
    await g.click('.nbsign');
    await settle(g, page, ['right'], n('7-peace'));
    r = await realmNow(g);
    ok(`${people} hexes: peace ends the student’s hexes, too`, !r.rivals[0].towns.some((t) => t.hexes) && r.rivals[0].truce > r.day && copper(r) === gold - 200);
    await step(g, page, n('8-peace'));
  } else {
    // A town of hers with a wall and towers, the ruler beside its gate, a hex on it, and Wallflowers in the spellbook.
    await toMap();
    const t = v0.towns[0], tiles = await g.evaluate(() => window.__VERDE_TEST.tiles), land = (i) => ['grass', 'forest', 'sand', 'hills'].includes(tiles[i]), beside = hexNeighbors(at(t)).find(land);
    await open(save(9990, { rivals: [{ ...met, war: 66, towns: [{ ...t, start: 19, since: day, guard: 12, hexes: ['stubborn-weeds'] }, ...v0.towns.slice(1)] }], hero: xy(beside), army: slots({ squirrel: 16, badger: 4 }) }, { known: ['bountiful-earth', 'stubborn-weeds', 'thornskin', 'wallflowers'] }));
    await toMap();
    await tapTown(t);
    await g.click('.attackbtn');
    await settle(g, page, ['right'], n('1-report'));
    let says = await flat('.siegecall');
    ok(`${people} hexes: the call before the siege says what the hex does to the guard`, /Your hexes: 🌵 its hungry soldiers hit for 2 tenths less/.test(says), says);
    await step(g, page, n('2-call'));
    await g.click('.siegecall .go');
    await g.waitForSelector('.fightbox');
    await g.waitForSelector('.fcast:not([disabled])', { timeout: 60000 });
    const whole = (await g.$$('.fwall.theirs')).length;
    await g.click('.fcast');
    await step(g, page, n('3-spells'));
    await g.click('[data-spell="wallflowers"]');
    await g.waitForSelector('.fcastcard');
    says = await flat('.fcastcard');
    ok(`${people} hexes: Wallflowers says how much of the wall is left, worked out`, /6 − 2 = 4 sections of wall left/.test(says) && /− 6 =/.test(says), says);
    await g.waitForSelector('.fcast:not([disabled]), .battle .go', { timeout: 60000 });
    let f = await g.evaluate(() => window.__VERDE_TEST.fight);
    ok(`${people} hexes: two sections are down, and the field shows the gaps [Sean 12/24: "destroy random sections of an opponent’s wall"]`, whole === 6 && f.gate.down.length === 2 && (await g.$$('.fwall.gap')).length === 2 && (await g.$$('.fwall.theirs')).length === 4, JSON.stringify(f.gate));
    ok(`${people} hexes: a tower on a section that fell is quiet`, (f.gate.towers ? f.gate.towers.n : 0) === 2 - f.gate.down.filter((y) => y === 1 || y === 5).length);
    await step(g, page, n('4-gaps'));
    await g.click('button:has-text("Auto-battle"):not([disabled])', { timeout: 60000 });
    await g.waitForSelector('.battle .go', { timeout: 60000 });
    f = await g.evaluate(() => window.__VERDE_TEST.fight);
    const back = f.log.filter((x) => x.by !== null && f.fighters.find((y) => y.id === x.by).side === 'foe');
    ok(`${people} hexes: every hit of the hungry guard is 2 tenths smaller`, back.length > 0 && back.every((x) => x.weeds === 2));
    const story = await g.$('.bmbox summary, details summary');
    if (story) await story.click();
    await step(g, page, n('5-after'));
  }
  await ctx.close();
}

/**
 * The two bolder rivals (M3i) [Sean 12/24]: a weak town tempts Count Antonio, a strong guard keeps him home, a friend
 * turns half of his army round, his toll drains gold until there's peace, and Emperor Peng's treaty runs on tribute.
 */
async function bold(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `70-bold-${x}`;
  const T = base.realm.towns[0], day = 88, name = 'Boldwick', slots = (o) => [...Object.entries(o).map(([unit, count]) => ({ unit, count })), ...Array(7).fill(null)].slice(0, 7);
  const st = { rung: 2, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  const town = (x) => ({ ...T, founded: 1, citizens: 9, hall: 2, jobs: { farmer: 4 }, built: ['hall', 'farm', 'dwelling', 'market', 'wall'], wall: 1, recruits: 3, training: null, garrison: slots({}), dawn: undefined, used: undefined, enchants: undefined, mood: undefined, people: undefined, ...x });
  let near = { x: T.x + 9, y: T.y };
  const save = (seq, extra, guard = 2) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d, { seq: d.seq + seq });
    Object.assign(d.ruler, { realm: name, people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: slots({}), monsters: [], tried: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, skills: Object.fromEntries(['mulw', 'addsub', 'fadd', 'cmp', 'read', 'round', 'share', 'fmul', 'farea', 'scale'].map((x) => [x, st])), rivals: undefined, teacher: { ...d.realm.teacher, noPins: true },
      magic: { ...d.realm.magic, known: ['thornskin'], v: 2, mana: 60, split: { n: 20, mana: 7, lore: 0, cast: 13 }, research: null, fresh: [], charging: null, globals: [], asleep: false, cutscene: null }, towns: [town(), town({ name: 'Fernhollow', ...near, citizens: 7, founded: 30, garrison: slots({ drone: guard }) })], ...extra });
    return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
  };
  let ctx, page, g;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (saveCode) => {
    if (ctx) await ctx.close();
    ctx = await chromebook(browser, account()); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-02-20', raids: 'on', neighbors: 'on', eventPlan: Object.fromEntries(Array.from({ length: 160 }, (_, k) => [k, 'none'])) }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', saveCode);
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    ok(`bold: save ${saveCode.length} characters loads`, /is back/.test(await text(g)));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play, .nbmeet');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  await open(save(9960, {}));
  const all = (await realmNow(g)).rivals, at = (t) => t.y * COLS + t.x;
  ok('bold: an older realm gets all three rulers, each with two towns, and no two towns closer than 8 hexes', all.map((v) => v.id).join() === 'otto,antonio,peng' && all.every((v) => v.towns.length === 2) && all.flatMap((v) => v.towns).every((a, i, xs) => xs.every((b, j) => i === j || hexDist(at(a), at(b)) >= 8)));
  // The student's second town stands beside the Count's first one from here on.
  await g.click('.gomap'); await g.waitForSelector('.play.island');
  const tiles = await g.evaluate(() => window.__VERDE_TEST.tiles), A = all[1].towns[0];
  const spot = Array.from({ length: COLS * COLS }, (_, i) => i).filter((i) => ['grass', 'sand', 'forest', 'hills'].includes(tiles[i]) && hexDist(i, at(A)) >= 8 && hexDist(i, at(A)) <= 14 && all.every((v) => v.towns.every((t) => hexDist(i, at(t)) >= 8))).sort((a, b) => hexDist(a, at(A)) - hexDist(b, at(A)))[0];
  near = { x: spot % COLS, y: Math.floor(spot / COLS) };
  const guards = (v, k) => ({ ...v, towns: v.towns.map((t) => ({ ...t, guard: k })) }), calm = { again: { sky: 999, hex: 999, charm: 999 } };
  const [otto, count, peng] = [{ ...all[0], met: 46, how: 'found', trust: 6, next: 999, ...calm }, { ...guards(all[1], 9), met: 80, how: 'letter', trust: 6, next: day + 1, ...calm }, { ...guards(all[2], 9), met: 87, how: 'letter', trust: 5, next: 999, ...calm }];

  // A letter: he trusts the student enough for a treaty, and comes for the weak town anyway.
  await open(save(9961, { rivals: [otto, count, peng] }));
  await g.click('.gomap'); await g.waitForSelector('.play.island');
  ok('bold: with three rulers met, the bottom bar has one way to them all', (await g.$$('.gorulers')).length === 1);
  await step(g, page, n('1-map'));
  await g.click('footer button:has-text("End Day")');
  await g.waitForSelector('.nbmeet');
  let r = await realmNow(g), w = r.rivals[1].warning, says = await flat('.nbmeet');
  ok('bold: a weak town near his tempts Count Antonio, even with 6 trust [Sean 12/24: "particularly if there are weakly defended towns near them"]', w && w.town === 1 && w.weak === true && w.n === 6 && w.go - r.day >= 7, JSON.stringify(w));
  ok('bold: his letter says how strong they are, and how much more guard keeps them home', /6 × 1\.5 = 9\.0/.test(says) && /2 × 1\.5 = 3\.0/.test(says) && /9\.0 − 3\.0 = 6\.0 more keeps them home/.test(says) && /A gift or a treaty stops it/.test(says), says);
  await step(g, page, n('2-letter'));
  await g.click('.nbmeet .go'); await g.waitForSelector('.neighborscreen');
  ok('bold: his screen keeps saying it, with the guard that would stop it', /An army sets out for Fernhollow/.test(await flat('footer')) && /a guard of 9\.0/.test(await flat('footer')));
  await step(g, page, n('3-visit'));

  // The day they'd set out: a guard as strong as the army keeps them home; a weak one doesn't.
  const go = { ...count, next: day, warning: { day: day - 7, go: day + 1, town: 1, n: 6, weak: true } };
  await open(save(9962, { rivals: [otto, go, peng] }, 6));
  await g.click('footer button:has-text("End Day")'); await g.waitForSelector('.nbmeet');
  r = await realmNow(g);
  ok('bold: a guard as strong as the army keeps it home', !r.rivals[1].warning && !r.monsters.length && r.rivals[1].war === undefined && r.rivals[1].next === r.day + 14 && /staying home/.test(await text(g)));
  await step(g, page, n('4-strong'));

  await open(save(9963, { rivals: [otto, go, peng] }));
  await g.click('footer button:has-text("End Day")'); await g.waitForSelector('.raidbtn');
  r = await realmNow(g);
  ok('bold: with a weak guard they set out, as many as the letter said, and the news says who could help', r.monsters.length === 1 && r.monsters[0].count === 6 && r.news.some((x) => /just as the letter said/.test(x)) && r.news.some((x) => /King Otto could turn some of them round/.test(x)), JSON.stringify(r.news));
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  await g.click('.raidbtn'); await g.waitForSelector('.raidscreen');
  await step(g, page, n('5-coming'));
  await g.click('.aidbtn');
  says = await flat('.cardwrap2');
  ok('bold: asking for help says what right and wrong both do, and asks for scaling (KY.5.NF.5)', /army of 6 is on the road/.test(says) && (await g.evaluate(() => window.__VERDE_TEST.problem)).skill === 'scale', says);
  await settle(g, page, ['right'], n('6-help'));
  await g.waitForSelector('.raidscreen');
  r = await realmNow(g);
  ok('bold: King Otto’s scouts turn half of them round, and they walk home', r.monsters[0].count === 3 && r.rivals[0].aided === r.day && r.rivals[1].towns.reduce((a, t) => a + t.guard, 0) === 15);
  ok('bold: a friend helps once, and then rests', !(await g.$('.aidbtn')));
  await step(g, page, n('7-half'));

  // The Count's toll: a scene, a drain on the gold, and gone with a treaty.
  await open(save(9964, { rivals: [otto, { ...count, next: 999, sky: { since: day }, showing: 'sky' }, peng] }));
  await g.waitForSelector('.cutscene .cutwords'); // the book waits for its pictures first (M5f)
  ok('bold: his spell covers the whole world, and its cost is worked out', /A Small Toll/.test(await text(g)) && /− 0\.5 =/.test(await text(g)));
  await step(g, page, n('8-toll'));
  await g.click('.cutbtns .go'); await g.waitForSelector('.play');
  await g.click('.hud [data-topic="gold"], .hud .treasury, .hud [aria-label*="reasury"]').catch(() => undefined);
  await page.waitForTimeout(200);
  ok('bold: a tap on the gold shows the toll draining it', /toll/i.test(await text(g)));
  await step(g, page, n('9-gold'));
  await page.keyboard.press('Escape');
  await g.click('.detail .close, .detailbox .close, button[aria-label^="Close"]').catch(() => undefined);
  await g.click('.gomap').catch(() => undefined); await g.waitForSelector('.play.island');
  await g.click('.gorulers'); await g.click('.nbtab >> nth=1'); await g.waitForSelector('.neighborscreen');
  await g.click('.nbsign');
  await settle(g, page, ['right'], n('10-treaty'));
  r = await realmNow(g);
  ok('bold: a treaty at 5 trust or more ends the toll', !r.rivals[1].sky && r.rivals[1].peace.until === r.day + 28);

  // Emperor Peng: 14 days, and a gift starts them over.
  await open(save(9965, { rivals: [otto, { ...count, next: 999 }, { ...peng, peace: { from: day - 6, until: day + 8 }, treaties: 1 }] }));
  await g.click('.gomap'); await g.waitForSelector('.play.island');
  await g.click('.gorulers'); await g.click('.nbtab >> nth=2'); await g.waitForSelector('.neighborscreen');
  ok('bold: Emperor Peng’s terms say how long his treaty lasts, and what starts it over', /It lasts 14 days, and every gift starts them over/.test(await flat('.nbtreaty')));
  await step(g, page, n('11-emperor'));
  await g.click('.nbgift[data-gift="food"]');
  await settle(g, page, ['right'], n('12-tribute'));
  r = await realmNow(g);
  ok('bold: his gift is a tribute, and the treaty starts over', r.rivals[2].peace.until === r.day + 14 && r.rivals[2].gift === r.day);
  await ctx.close();
}

/**
 * War with a neighbor (M3e) [Sean 12/23]. Hive: take one of King Otto's towns in spite of a treaty, see what the broken
 * promise costs, train his people's troops there, and make peace. Bramble: Queen Bea's letter, a gift that stops her
 * army, her army at the gate with the queen casting, and a town that falls and can be won back.
 */
async function war(browser, code, people) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', n = (x) => `67-${people}-${x}`, who = hive ? 'King Otto' : 'Queen Bea';
  const T = base.realm.towns[0], day = 58, name = hive ? 'Hedgeward' : 'Waxwatch', one = hive ? 'drone' : 'squirrel', two = hive ? 'beetle' : 'badger', slots = (o) => [...Object.entries(o).map(([unit, count]) => ({ unit, count })), ...Array(7).fill(null)].slice(0, 7);
  const st = { rung: 2, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [] };
  const town = (x) => ({ ...T, founded: 1, citizens: 9, hall: 1, jobs: { farmer: 3 }, built: ['hall', 'farm', 'dwelling', 'wall'], wall: 1, recruits: 3, training: null, garrison: slots({}), dawn: undefined, used: undefined, enchants: undefined, mood: undefined, ...x });
  const second = (x = {}) => town({ name: 'Fernhollow', x: T.x + 9, citizens: 6, jobs: { farmer: 2 }, founded: 30, ...x });
  const save = (seq, extra) => {
    const d = JSON.parse(JSON.stringify(base));
    Object.assign(d, { seq: d.seq + seq });
    Object.assign(d.ruler, { realm: name, people, talents: ['wayfinder', 'sage', 'beloved'] });
    Object.assign(d.realm, { day, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, workShare: undefined, army: slots({}), monsters: [], tried: undefined,
      raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, skills: Object.fromEntries(['mulw', 'addsub', 'fadd', 'cmp', 'read', 'round', 'share'].map((s) => [s, st])), rivals: undefined, teacher: { ...d.realm.teacher, noPins: true },
      magic: { ...d.realm.magic, known: ['thornskin', 'roots', 'unravel'], v: 2, mana: 60, split: { n: 20, mana: 7, lore: 0, cast: 13 }, research: null, fresh: [], charging: null, globals: [], asleep: false, cutscene: null }, towns: [town(), second()], ...extra });
    return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
  };
  let ctx, page, g;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const open = async (saveCode) => { // a fresh Chromebook for each save
    if (ctx) await ctx.close();
    ctx = await chromebook(browser, account()); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-01-20', raids: 'on', neighbors: 'first', eventPlan: Object.fromEntries(Array.from({ length: 160 }, (_, k) => [k, 'none'])) }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec');
    g = await game(page);
    await g.click('text=Save codes');
    await g.fill('textarea[aria-label="Paste a save code"]', saveCode);
    await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    await g.click('text=Back to the title');
    await g.click(`.realm:has-text("${name}") .go`);
    await g.waitForSelector('.play.town, .play.island, .play.harvest, .nbmeet');
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  };
  const at = (t) => t.y * COLS + t.x, xy = (i) => ({ x: i % COLS, y: Math.floor(i / COLS) }), toMap = async () => { if (!(await g.$('.play.island'))) await g.click('.gomap'); await g.waitForSelector('.play.island'); };
  const tapTown = async (t) => { await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), at(t)); await page.waitForTimeout(200); await g.click(`.nbtown[data-i="${at(t)}"]`, { force: true }); await page.waitForTimeout(150); };
  const autoPlay = async () => { await g.click('button:has-text("Auto-battle"):not([disabled])', { timeout: 60000 }); await g.waitForSelector('.battle .go', { timeout: 60000 }); };
  await open(save(9930, {}));
  const v0 = (await realmNow(g)).rivals[0], met = { ...v0, met: 46, how: 'letter', trust: 0 };

  if (hive) {
    await toMap();
    const k = 1, t = v0.towns[k], tiles = await g.evaluate(() => window.__VERDE_TEST.tiles), land = (i) => ['grass', 'forest', 'sand', 'hills'].includes(tiles[i]), beside = hexNeighbors(at(t)).find(land), all = '_'.repeat((COLS * COLS) / 6);
    await open(save(9935, { rivals: [{ ...met, trust: 6, treaties: 1, peace: { from: 50, until: 78 } }], hero: xy(beside), explored: all, army: slots({ [one]: 14, [two]: 4 }) }));
    await toMap();
    await tapTown(t);
    ok(`${people} war: a neighbor’s town says who guards it, and the army can scout its gate`, /Its guard/.test(await text(g)) && !!(await g.$('.attackbtn')));
    await step(g, page, n('1-gate'));
    await g.click('.attackbtn');
    await settle(g, page, ['right'], n('2-report'));
    let says = await flat('.siegecall');
    ok(`${people} war: the call says what isn’t in the strength, and what a broken treaty costs, before anything starts`, /You promised peace until day 78/.test(says) && /gifts have 12 to mend/.test(says) && /Thorn Hedge/.test(says) && /isn’t here/.test(says), says);
    ok(`${people} war: keeping the peace is the big gold button`, (await flat('.siegecall .go')).includes('Keep the peace'));
    await step(g, page, n('3-call'));
    await g.click('.siegecall .go');
    await g.waitForSelector('.play.island');
    ok(`${people} war: backing away leaves the treaty as it was`, (await realmNow(g)).rivals[0].peace.until === 78 && (await realmNow(g)).rivals[0].trust === 6);
    await tapTown(t);
    await g.click('.attackbtn');
    await g.waitForSelector('.siegecall');
    await g.click('.siegecall button:has-text("Break the treaty")');
    await g.waitForSelector('.fightbox');
    const f = await g.evaluate(() => window.__VERDE_TEST.fight), walls = await g.$$eval('.fwall', (xs) => xs.map((x) => x.getBoundingClientRect().left)), mid = await g.$eval('.fbfield', (e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; });
    ok(`${people} war: their hedge stands on their side of the field, with their guard behind it`, f.gate.side === 'foe' && walls.length >= 7 && walls.every((x) => x > mid) && f.fighters.filter((x) => x.side === 'foe').every((x) => x.x > 8));
    await step(g, page, n('4-siege'));
    await autoPlay();
    let r = await realmNow(g);
    const v = r.rivals[0];
    says = await flat('.battle');
    ok(`${people} war: the town is won, with its people, and the war is on`, r.towns.length === 3 && r.towns[2].name === t.name && r.towns[2].people === 'bramble' && v.towns.length === v0.towns.length - 1 && v.war === r.day && says.includes(`${t.name} is yours`) && says.includes('2 + 1 = 3'), says.slice(0, 200));
    ok(`${people} war: the treaty is broken: no trust, and 12 to mend`, v.trust === 0 && v.grudge === 12 && !v.peace && /6 − 6 = 0/.test(says));
    await step(g, page, n('5-won'));
    await g.click('.battle .go');
    await g.waitForSelector('.play.town');
    ok(`${people} war: it’s still a Bramble town, and trains Squirrel Shooters for a Hive ruler [Sean 12/23]`, (await text(g)).includes('Acorn Drey') && !(await text(g)).includes('Drone Nest'));
    await step(g, page, n('6-their-town'));
    await g.click('.gotroops');
    await g.waitForSelector('.traincard');
    ok(`${people} war: its troops screen offers them`, (await flat('.traincard')).includes('Squirrel Shooter'));
    await step(g, page, n('7-their-troops'));
    await g.click('.gotown');
    await toMap();
    await g.click('.gorulers');
    await g.waitForSelector('.neighborscreen');
    says = await flat('.neighborscreen');
    ok(`${people} war: ${who} says so, and the screen says how to make peace and what it costs`, /At war since day/.test(says) && /You’re asking, so you pay: 2 gold/.test(says) && /12 to mend/.test(says), says.slice(0, 260));
    await step(g, page, n('8-at-war'));
    const before = await realmNow(g);
    await g.click('.nbsign');
    await settle(g, page, ['wrong', 'wrong'], n('9-peace'));
    r = await realmNow(g);
    ok(`${people} war: two misses still make peace, for 3 gold`, r.rivals[0].war === undefined && r.rivals[0].truce === r.day + 28 && copper(before) - copper(r) === 300);
    await g.waitForSelector('.neighborscreen');
    await step(g, page, n('10-truce'));
    // With both rulers at the gate: King Otto casts, the student ends his spell, and an Elder Treant sends out its roots.
    const home = v0.towns[0], by = hexNeighbors(at(home)).find(land);
    await open(save(9938, { rivals: [met], hero: xy(by), explored: all, army: slots({ [one]: 12, [two]: 3, treant: 1 }) }));
    await toMap();
    await tapTown(home);
    await g.click('.attackbtn');
    await settle(g, page, ['right'], n('11-report'));
    ok(`${people} war: with ${who} home, the call says what he casts and his Casting worked out`, /is home, and casts Thornskin and Befuddle\. Casting: \d towns? × 6 = \d+/.test(await flat('.siegecall')));
    await step(g, page, n('12-call'));
    await g.click('.siegecall button:has-text("Attack")');
    await g.waitForSelector('.fightbox');
    let rooted = false, unraveled = false, cast = false;
    for (let turn = 0; turn < 60 && !(rooted && unraveled); turn++) {
      await g.waitForSelector('button:has-text("Skip"):not([disabled]), .battle .go', { timeout: 60000 });
      if (!(await g.$('.fightbox'))) break;
      const now = await g.evaluate(() => window.__VERDE_TEST.fight);
      cast = cast || now.casts.some((c) => c.side === 'foe');
      if (await g.$('.frootbtn')) {
        await g.click('.frootbtn'); await step(g, page, n('13-roots'));
        await g.click('.ftargets .ftbtn');
        await g.waitForFunction(() => window.__VERDE_TEST.fight.fighters.some((x) => x.rooted));
        rooted = true;
        await g.waitForSelector('button:has-text("Skip"):not([disabled]), .battle .go', { timeout: 60000 });
        ok(`${people} war: an Elder Treant’s roots hold a group, for free, and it still has its turn`, (await g.evaluate(() => { const q = window.__VERDE_TEST.fight; return q.fighters.find((x) => x.id === q.queue[0]).unit; })) === 'treant' && !(await g.$('.frootbtn')) && !!(await g.$('.froots')));
      } else if (now.casts.some((c) => c.side === 'foe') && !unraveled) {
        await g.click('.fcast:not([disabled])');
        const u = await g.$('[data-spell="unravel"]:not([disabled])');
        if (u) {
          await step(g, page, n('14-spells'));
          await u.click();
          if (await g.$('.ftargets')) await g.click('.ftargets .ftbtn');
          await g.waitForFunction(() => window.__VERDE_TEST.fight.casts.some((c) => c.spell === 'unravel'), null, { timeout: 20000 });
          unraveled = true;
          ok(`${people} war: Unravel ends one of ${who}’s spells, and the log says which`, await g.evaluate(() => { const c = window.__VERDE_TEST.fight.casts.find((x) => x.spell === 'unravel'); return c.ended.length === 1 && c.ended[0].side === 'foe'; }));
          continue;
        }
        await g.click('.fback');
      }
      await g.click('button:has-text("Skip"):not([disabled])');
    }
    ok(`${people} war: ${who} cast, and both of the student’s new tricks worked`, cast && rooted && unraveled, `${cast} ${rooted} ${unraveled}`);
    if (await g.$('.fightbox')) { await step(g, page, n('15-battle')); await g.waitForSelector('button:has-text("Auto-battle"):not([disabled]), .battle .go', { timeout: 60000 }); if (await g.$('.fightbox')) await autoPlay(); }
    await step(g, page, n('16-after'));
    // Rivals train what a student can (M3s) [Sean 12/27: "rivals should have access to the same units"]: a guard of four kinds.
    const full = { ...t, start: 16, since: 120, guard: 12, elites: { badger: 3, incantor: 2, marauder: 1 } };
    await open(save(9952, { day: 120, rivals: [{ ...met, trust: 2, towns: v0.towns.map((x, i) => (i === k ? full : x)) }], hero: xy(beside), explored: all, army: slots({ [one]: 20, [two]: 8 }) }));
    await toMap();
    await tapTown(t);
    ok(`${people} war: the panel names a town’s stronger soldiers, and leaves the count to Rusty’s rounding`, /Its guard: about \d+ strong, to the nearest ten, with Badger Warriors, Lagomorph Incantors and Masked Marauders\./.test(await flat('.play.island')), (await flat('.play.island')).slice(-420));
    await step(g, page, n('17-four-kinds'));
    await g.click('.attackbtn');
    await settle(g, page, ['right'], n('18-report'));
    ok(`${people} war: the call shows who’s in the strength, by picture`, /🐿️ 6 · 🦡 3 · 🐇 2 · 🦝 1/.test(await flat('.callbox.foe')), await flat('.callbox.foe'));
    await step(g, page, n('19-call'));
    await g.click('.siegecall button:has-text("Attack")');
    await g.waitForSelector('.fightbox');
    const kinds = await g.evaluate(() => window.__VERDE_TEST.fight.fighters.filter((x) => x.side === 'foe').map((x) => [x.unit, x.start]));
    ok(`${people} war: each kind stands as its own group, and together they’re the guard`, kinds.length === 4 && ['squirrel', 'badger', 'incantor', 'marauder'].every((u) => kinds.some(([x]) => x === u)) && kinds.reduce((a, [, c]) => a + c, 0) === 12, JSON.stringify(kinds));
    await step(g, page, n('20-four-groups'));
    await autoPlay();
    ok(`${people} war: the results count them as soldiers`, /knocked out \d+ soldiers?/.test(await flat('.battle')), (await flat('.battle')).slice(0, 300));
    await step(g, page, n('21-after'));
  } else {
    // A letter in the morning; a gift stops the army.
    await open(save(9940, { rivals: [{ ...met, next: day + 1 }] }));
    await g.click('footer button:has-text("End Day")');
    await g.waitForSelector('.nbmeet');
    let r = await realmNow(g), w = r.rivals[0].warning;
    ok(`${people} war: ${who}’s letter names the town and the day, a week ahead [Sean 12/23]`, w && w.town === 1 && w.go - r.day >= 7 && (await text(g)).includes('Fernhollow') && (await text(g)).includes(`${w.go} − ${r.day} = ${w.go - r.day}`));
    await step(g, page, n('1-letter'));
    await g.click('.nbmeet .go');
    await g.waitForSelector('.neighborscreen');
    ok(`${people} war: her screen keeps saying it`, (await flat('footer')).includes('An army sets out for Fernhollow'));
    await step(g, page, n('2-her-screen'));
    await g.click('.nbgift[data-gift="fancy"]');
    await settle(g, page, ['right'], n('3-gift'));
    await g.waitForSelector('.neighborscreen');
    await g.click('footer button:has-text("End Day")');
    await g.waitForSelector('.nbmeet');
    r = await realmNow(g);
    ok(`${people} war: a gift stops it`, !r.rivals[0].warning && /staying home/.test(await text(g)));
    await step(g, page, n('4-stopped'));

    // The army at the gate, with the ruler home.
    const m = { id: 900, kind: 'raider', unit: 'drone', count: 6, x: T.x + 10, y: T.y, raid: { town: 1, day, from: 'bea' } }, fought = { ...met, war: day - 3, out: true };
    await open(save(9945, { rivals: [fought], monsters: [m], hero: { x: T.x + 9, y: T.y }, army: slots({ [one]: 12, [two]: 3 }) }));
    await g.waitForSelector('.raidscreen');
    let says = await flat('.raidscreen');
    ok(`${people} war: her army is at the gate: who’s with it, and what’s at stake`, /Queen Bea’s army is here/.test(says) && /casts Rally\. Casting: \d towns? × 6 = \d+/.test(says) && /until you win it back/.test(says) && !!(await g.$('.raidscreen button:has-text("Make peace")')), says);
    await step(g, page, n('5-at-the-gate'));
    await g.click('.raidscreen .go');
    await settle(g, page, ['right'], n('6-report'));
    await step(g, page, n('7-call'));
    await g.click('button:has-text("Hold the gate")');
    await g.waitForSelector('.fightbox');
    ok(`${people} war: ${who} is in the fight`, !!(await g.$('.frival .portrait')) && (await g.evaluate(() => window.__VERDE_TEST.fight.rival.name)) === who);
    await step(g, page, n('8-battle'));
    await autoPlay();
    r = await realmNow(g);
    ok(`${people} war: the gate holds, and the town is still the student’s`, r.towns.length === 2 && !r.monsters.some((x) => x.raid) && /The gate held/.test(await text(g)));
    await step(g, page, n('9-held'));

    // Nobody on guard, and nobody faces it: the town falls in the night, and shows on the map as one to win back.
    await open(save(9950, { rivals: [fought], monsters: [m], explored: '_'.repeat((COLS * COLS) / 6) }));
    await g.waitForSelector('.raidscreen');
    await g.click('.raidscreen button:has-text("Not yet")');
    await g.click('footer button:has-text("End Day")');
    await g.waitForFunction(() => window.__VERDE_TEST.realm.towns.length === 1);
    r = await realmNow(g);
    const fell = r.rivals[0].towns.at(-1);
    ok(`${people} war: a town nobody guards falls, whole, and the first town never can`, r.towns[0].name === T.name && fell.name === 'Fernhollow' && fell.held.built.includes('dwelling') && r.rivals[0].won === 1);
    await g.waitForSelector('.notestack');
    ok(`${people} war: the morning news says so, added up`, (await flat('.notestack')).includes('2 − 1 = 1'));
    await step(g, page, n('10-fallen'));
    for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
    await toMap();
    await tapTown(fell);
    ok(`${people} war: on the map it’s one to win back`, /This was your town\. Win it back/.test(await text(g)));
    await step(g, page, n('11-win-it-back'));

    // Her army with all four kinds (M3s), and the news the morning a new kind joins.
    const mixed = { ...m, count: 12, elites: { beetle: 3, conjurer: 2, hornet: 1 }, raid: { ...m.raid, day: 120 } };
    await open(save(9956, { day: 120, rivals: [{ ...fought, war: 117 }], monsters: [mixed], hero: { x: T.x + 9, y: T.y }, army: slots({ [one]: 14, [two]: 6 }) }));
    await g.waitForSelector('.raidscreen');
    ok(`${people} war: the army’s screen says who is coming`, (await flat('.raidscreen')).includes('6 Drone Fighters, 3 Rhino Beetles, 2 Coccinellid Conjurers and 1 Hornet Harrier.') && (await flat('.raidscreen')).includes('12 soldiers'), await flat('.raidscreen'));
    await step(g, page, n('12-four-kinds'));
    await g.click('.raidscreen .go');
    await settle(g, page, ['right'], n('13-report'));
    ok(`${people} war: the call shows who’s in the strength, by picture`, /🐝 6 · 🪲 3 · 🐞 2 · 🦟 1/.test(await flat('.callbox.foe')), await flat('.callbox.foe'));
    await step(g, page, n('14-call'));
    await g.click('button:has-text("Hold the gate")');
    await g.waitForSelector('.fightbox');
    ok(`${people} war: four groups come at the gate`, (await g.evaluate(() => new Set(window.__VERDE_TEST.fight.fighters.filter((x) => x.side === 'foe').map((x) => x.unit)).size)) === 4);
    await step(g, page, n('15-battle'));
    await autoPlay();
    await step(g, page, n('16-after'));
    await open(save(9958, { day: 118, rivals: [{ ...met, trust: 4, next: 999, peace: { from: 110, until: 138 }, treaties: 1, towns: v0.towns.map((x, i) => ({ ...x, start: 11, since: 118, guard: 6, elites: i ? { beetle: 4 } : { beetle: 2 } })) }] }));
    await g.click('footer button:has-text("End Day")');
    await g.waitForSelector('.play.harvest, .notestack, .nbmeet, .cardscreen');
    r = await realmNow(g);
    ok(`${people} war: on Harvest Day her town trains a stronger soldier`, r.day === 119 && r.rivals[0].towns[1].elites.conjurer === 1 && r.rivals[0].towns[0].elites.conjurer === undefined, JSON.stringify(r.rivals[0].towns.map((x) => x.elites)));
    ok(`${people} war: the news says so, so nobody meets one by surprise`, JSON.stringify(r.news).includes('Queen Bea’s towns train Coccinellid Conjurers now.'), JSON.stringify(r.news).slice(0, 400));
  }
  await ctx.close();
}

/** What Sean's own playtest asked for (M3v, 12/28): the same places on every screen, things that stay put, long walks, splitting, and simplest form. */
/** Which side a group strikes from (M3y) [Sean 12/28: "select which angle you attack from"]: by mouse, 🧭, touch and keyboard, and the walk there. */
async function sides(browser, code) {
  const n = (x) => `90-sides-${x}`, seven = (a) => [...Object.entries(a).map(([unit, count]) => ({ unit, count })), ...Array(7 - Object.keys(a).length).fill(null)];
  const open = async (calm) => {
    const ctx = await chromebook(browser, account(), calm ? 'reduce' : 'no-preference'), page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { party: 'none' }); });
    await page.goto('https://script.test/exec');
    const g = await game(page);
    // The title draws itself again when the account answers, so a battle opened before that would be drawn over: open it until it stays.
    const fight = async (army, m) => { for (let k = 0; k < 6; k++) { await g.evaluate(([a, x]) => window.__VERDE_TEST.battle({ army: a, luck: { good: 0, bad: 0 } }, { id: 1, kind: 'lair', x: 0, y: 0, ...x }), [seven(army), m]); await page.waitForTimeout(k || !fresh ? 200 : 1500); fresh = false; if (await g.$('.fightbox')) return; } };
    let fresh = true;
    const now = () => g.evaluate(() => window.__VERDE_TEST.fight), mine = () => g.waitForFunction(() => { const f = window.__VERDE_TEST.fight, me = f.fighters.find((x) => x.id === f.queue[0]); return !!f.over || (me?.side === 'army' && !document.querySelector('.fightbox.busy, .fmath, .fwin') && !!document.querySelector('.ftbtn')); }, null, { timeout: 90000 });
    return { ctx, page, g, fight, now, mine };
  };
  const { ctx, page, g, fight, now, mine } = await open(true);
  await fight({ marauder: 2 }, { unit: 'treant', count: 3 }); // one group with plenty of health
  await mine();
  for (let k = 0; k < 8 && !(await g.$('.ftbtn.two:not([disabled])')); k++) { await g.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(150); await mine(); }
  const target = async () => { const f = await now(); return f.fighters.find((x) => x.side === 'foe'); }, us = async () => (await now()).fighters[0];
  const point = async (dx, dy) => { const b = await (await g.$('.fhex.ftarget')).boundingBox(); await page.mouse.move(b.x + b.width * (0.5 + dx), b.y + b.height * (0.5 + dy)); await page.waitForTimeout(60); };
  // The mouse picks the side, and shows it first
  let t = await target(), was = await us();
  await point(-0.38, 0);
  ok('sides: pointing at an enemy’s left edge shows the group on its left, before anything happens', (await g.$$('.fside.on')).length === 1 && (await g.$$('.funit.ghost')).length === 1 && (await g.$$('.fsarrow.big')).length === 1 && (await us()).x === was.x);
  ok('sides: every side a rider could take shows what its run is worth', (await g.$$eval('.fslabel', (xs) => xs.map((x) => x.textContent))).every((x) => /^× 1\.\d$/.test(x)) && (await g.$$('.fside')).length === (await g.$$('.fslabel')).length);
  await step(g, page, n('1-pointing'));
  const b = await (await g.$('.fhex.ftarget')).boundingBox();
  await page.mouse.click(b.x + b.width * 0.12, b.y + b.height / 2);
  await g.waitForFunction(() => window.__VERDE_TEST.fight.log.length > 0, null, { timeout: 60000 });
  await mine();
  let u = await us();
  ok('sides: a click there strikes from there', u.y === t.y && u.x === t.x - 1, `${u.x},${u.y} by ${t.x},${t.y}`);
  // Already beside it: 🧭 offers the other sides, and riding round is worth a little more
  ok('sides: a group already beside an enemy can still go round it [Sean 12/28]', !!(await g.$('.ftside')) && /\d hex(es)?: × 1\.\d/.test((await g.$eval('.ftbtn.two', (e) => e.innerText)).replace(/\s+/g, ' ')));
  await page.mouse.move(5, 5);
  await g.click('.ftside');
  const list = await g.$$eval('.fsidebtns button', (xs) => xs.map((x) => x.innerText.replace(/\s+/g, ' ')));
  ok('sides: 🧭 lists every side in words, best first, with “From here” for staying put', list.length === (await g.$$('.fhex.strikehex')).length && list.some((x) => x.includes('From here')) && /From the .*hexes? to run: × 1\.\d/.test(list[0]), list.join(' | '));
  ok('sides: the panel holds them all without scrolling', await g.$eval('.fpanel', (e) => e.scrollHeight <= e.clientHeight + 1));
  await step(g, page, n('2-choosing'));
  await g.click('.ftbtn:has-text("◀ Back")');
  ok('sides: ◀ Back puts the choice away', !(await g.$('.fsidebtns')) && !(await g.$('.fside')) && !!(await g.$('.fhex.reach')));
  // A touch screen has no pointing: the first tap shows the sides, and a gold hex strikes
  const touch = (sel) => g.$eval(sel, (e) => e.dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'touch' })));
  let at = (await now()).log.length;
  await touch('.fhex.ftarget');
  ok('sides: on a touch screen, the first tap on an enemy shows its sides', !!(await g.$('.fsidebtns')) && (await now()).log.length === at);
  const far = await g.$eval('.fhex.best', (e) => Number(e.getAttribute('data-k')));
  await touch('.fhex.best');
  await g.waitForFunction((k) => window.__VERDE_TEST.fight.log.length > k, at, { timeout: 60000 });
  u = (await now()); const hit = u.log[at];
  ok('sides: a tap on a gold hex strikes from it, with the run worked out', u.fighters[0].y * 11 + u.fighters[0].x === far && hit.charge > 0, JSON.stringify(hit));
  const again = async () => { for (let k = 0; k < 8 && !(await g.$('.fhex.many')); k++) { await g.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(150); await mine(); } };
  await mine();
  await fight({ marauder: 2 }, { unit: 'treant', count: 3 });
  await mine(); await again();
  {
    at = (await now()).log.length;
    await g.focus('.fhex.many'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    ok('sides: with the keyboard, Enter on an enemy moves to its best side, named out loud', await g.evaluate(() => !!document.activeElement?.classList.contains('best') && /^From .*strike the /.test(document.activeElement.getAttribute('aria-label'))));
    await page.keyboard.press('Enter');
    await g.waitForFunction((k) => window.__VERDE_TEST.fight.log.length > k, at, { timeout: 60000 });
    ok('sides: and Enter again strikes', true);
  }
  await ctx.close();
  // Its tip, in a real battle on the map: once, on an enemy with sides to pick, and using it is learning it
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), T = d.realm.towns[0];
  d.seq += 8100; Object.assign(d.ruler, { realm: 'Sidestep' });
  const LEARNED = ['found', 'seedling', 'plant', 'explore', 'foe', 'battle', 'wait', 'battlespell', 'trick', 'gear', 'relic', 'quirk'];
  Object.assign(d.realm, { day: 40, harvest: 'none', event: null, news: [], looks: undefined, hero: { x: T.x, y: T.y }, movesLeft: 8, army: [{ unit: 'drone', count: 9 }, ...Array(6).fill(null)], teacher: { ...d.realm.teacher, noPins: true },
    monsters: [{ id: 900, kind: 'lair', unit: 'golem', count: 2, x: T.x + 1, y: T.y }], guide: { all: true, seen: Object.fromEntries(LEARNED.map((x) => [x, [1, 1]])) } });
  const ctx3 = await chromebook(browser, account()), p3 = await ctx3.newPage();
  p3.on('pageerror', (e) => pageErrors.push(e.message));
  await ctx3.addInitScript(() => { Object.assign(window.__VERDE_TEST, { party: 'none', neighbors: 'none', raids: 'none', eventPlan: { 40: 'none' } }); });
  await p3.goto('https://script.test/exec');
  const m = await game(p3);
  await m.click('text=Save codes');
  await m.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await m.click('text=Load'); await m.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  ok('sides: the made-up realm loads', (await text(m)).includes('is back'), (await text(m)).slice(0, 200));
  await m.click('text=Back to the title'); await m.click('.realm:has-text("Sidestep") .go'); await m.waitForSelector('.play.town, .play.island');
  if (!(await m.$('.play.island'))) await m.click('.gomap');
  await m.waitForSelector('.play.island');
  for (const c of await m.$$('.notestack .close')) await c.click().catch(() => undefined);
  await m.click(`[data-i="${T.y * 144 + T.x + 1}"]`);
  await m.click('text=⚔️ Face them');
  await workOut(m, p3, n('3-scout'), 'attack');
  await m.waitForSelector('.fightbox');
  await m.waitForFunction(() => window.__VERDE_TEST.tip?.id === 'side', null, { timeout: 60000 }).catch(() => undefined);
  const said = await m.evaluate(() => { const st = document.getElementById('stage').getBoundingClientRect(), b = document.querySelector('.tipbox')?.getBoundingClientRect(), t = document.querySelector('.fhex.many')?.getBoundingClientRect(); return b && t ? { id: window.__VERDE_TEST.tip.id, inside: b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom, clear: b.right <= t.left || b.left >= t.right || b.bottom <= t.top || b.top >= t.bottom } : null; });
  ok('sides: the first enemy with sides to pick brings the tip, clear of that enemy', said?.id === 'side' && said.inside && said.clear, JSON.stringify([said, await m.evaluate(() => window.__VERDE_TEST.tip?.id)]));
  await step(m, p3, n('4-tip'));
  await m.click('.ftside');
  ok('sides: picking a side is learning it, and the tip goes', !(await m.$('.tipbox')) && !!(await realmNow(m)).guide.seen.side?.[1]);
  await ctx3.close();
  // Shooters have no sides to pick; and with motion on, a walk goes hop by hop, and a strike throws its weight
  const q = await open(false);
  await q.fight({ squirrel: 8 }, { unit: 'newt', count: 3 });
  await q.mine();
  ok('sides: a shooter just shoots', !(await q.g.$('.ftside')));
  await q.fight({ badger: 4 }, { unit: 'newt', count: 3 });
  await q.mine();
  const trip = await q.g.evaluate(() => new Promise((done) => {
    const el = document.querySelector('.funit.army'), pic = el.querySelector('.fpic'), xs = [], ups = new Set(), feet = new Set(), t0 = performance.now(), goal = [...document.querySelectorAll('.fhex.reach')].at(-1);
    goal.dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType: 'mouse' }));
    const look = () => { const r = el.getBoundingClientRect(); if (el.isConnected) { xs.push(Math.round(r.left)); ups.add(getComputedStyle(pic).translate); for (const i of el.querySelectorAll('img:not(.off)')) feet.add(i.dataset.idle ?? 'stand'); } if (performance.now() - t0 < 900) requestAnimationFrame(look); else done({ places: new Set(xs).size, back: xs.some((x, k) => k && x < xs[k - 1] - 20), ups: ups.size, feet: [...feet] }); };
    look();
  }));
  ok('motion: a walk moves smoothly along its way, hopping, with one foot and then the other [Sean 12/28]', trip.places > 8 && trip.ups > 5 && trip.feet.includes('step') && trip.feet.includes('stand'), JSON.stringify(trip));
  await q.ctx.close();
}

/**
 * The game's own voices (M3x) [Sean 12/28: Norman, Cori and John]. A stand-in engine makes a hum as long as the line, so this plays
 * what the game does around it: getting them once, the panel, 🔊, making a line ahead, stopping, and the device's voice until then.
 */
async function ownVoices(browser, code) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `89-voices-${x}`;
  d.seq += 7900; Object.assign(d.ruler, { realm: 'Hummingwood' }); Object.assign(d.realm, { harvest: 'none', event: null, news: [], looks: undefined, seedlings: [] });
  const engine = "var ort={env:{wasm:{}},Tensor:class{constructor(t,d,s){this.data=d;this.dims=s}},InferenceSession:{create:async()=>({outputNames:['output'],release:async()=>{},run:async(f)=>({output:{data:Float32Array.from({length:f.input.data.length*260},(_,i)=>Math.sin(i/9)/3)}})})}}";
  let down = true, fetched = [];
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await ctx.route(/onnxruntime-web|\/(norman|cori|john)\.(json|onnx|w8)$/, (route) => {
    const file = route.request().url().split('/').pop();
    if (down) { route.abort(); return; }
    fetched.push(file);
    route.fulfill({ body: file.endsWith('.json') ? '{"bytes":8,"parts":[[1,1],[0,1]]}' : file.endsWith('.w8') ? Buffer.from([0, 0, 128, 63, 0, 60, 5]) : engine, headers: { 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { voices: undefined, eventPlan: {} }); Object.defineProperty(navigator, 'deviceMemory', { value: 4 }); }); // a small Chromebook
  await page.goto('https://script.test/exec');
  let g = await game(page);
  const heard = () => g.evaluate(() => (window.__VERDE_TEST.voiced || []).map((x) => x.who)), device = () => g.evaluate(() => (window.__said || []).length);
  // No connection to the voices: nothing breaks, and the device's own voice reads
  await g.click('text=⚙️ Settings');
  await g.waitForFunction(() => /couldn’t get here/.test(document.body.innerText), null, { timeout: 15000 });
  ok('voices: when Norman can’t be reached, the panel says so in plain words', true);
  let was = await device();
  await g.click('.voice >> nth=0 >> button'); await page.waitForTimeout(300);
  ok('voices: and the device’s own voice reads', (await device()) === was + 1 && !(await heard()).length);
  // The next visit, they come
  down = false;
  await page.reload(); g = await game(page);
  await g.click('text=⚙️ Settings');
  await g.waitForFunction(() => /✓ Norman is ready/.test(document.body.innerText), null, { timeout: 15000 });
  ok('voices: Norman comes with the first look, and John and Cori wait until they’re needed [Sean 12/28: Norman reads]', fetched.includes('norman.w8') && !fetched.includes('cori.w8') && /Tap Try, and Cori comes along/.test(await text(g)));
  ok('voices: each role’s own voice is the one that’s picked', (await g.$$eval('.voice select', (xs) => xs.map((x) => x.selectedOptions[0].textContent.split(',')[0]))).join() === 'Norman,Cori,John');
  await step(g, page, n('1-panel'));
  was = await device();
  await g.click('.voice >> nth=0 >> button');
  await g.waitForFunction(() => window.__VERDE_TEST.voiced?.length === 1);
  ok('voices: now Norman reads, and the device’s voice stays quiet', (await heard()).join() === 'norman' && (await device()) === was);
  await g.click('.voice:has(#voice-Queen) >> button');
  await g.waitForFunction(() => window.__VERDE_TEST.voiced?.length === 2, null, { timeout: 15000 });
  ok('voices: Voice 2 is Cori, and Try waits for her: nothing stands in [Sean 12/31: "the queen voice is still terrible on Chromebook"]', (await heard()).at(-1) === 'cori' && (await device()) === was && /✓ Cori is ready/.test(await text(g)));
  await g.click('.voice:has(#voice-King) >> button');
  await g.waitForFunction(() => /✓ John is ready/.test(document.body.innerText), null, { timeout: 15000 });
  ok('voices: with John here, Cori steps out, so there are never more than two at once on a small Chromebook', !/Cori is ready/.test(await text(g)));
  // Somebody who likes the device's voice can have it
  await g.selectOption('#voice-narrator', ''); was = await device();
  await g.click('.voice >> nth=0 >> button'); await page.waitForTimeout(300);
  ok('voices: picking the Chromebook’s own voice brings it back', (await device()) === was + 1);
  await g.selectOption('#voice-narrator', 'verde');
  await g.click('text=🏠 Back to the title');
  // Making a ruler: a tap on a voice brings it, says how it's coming along, and plays it in that voice and no other (M5h)
  await g.click('text=Plant a new realm'); await g.click('footer .go');
  const before = (await heard()).length; was = await device();
  await g.click('[data-voice="cori"]');
  await g.waitForFunction((k) => (window.__VERDE_TEST.voiced?.length ?? 0) > k, before, { timeout: 15000 });
  ok('voices: a ruler’s voice can be heard before it’s picked for good, and nothing stands in for it', (await heard()).at(-1) === 'cori' && (await device()) === was, JSON.stringify(await heard()));
  await g.click('[data-voice="norman"]');
  await g.waitForFunction((k) => (window.__VERDE_TEST.voiced?.length ?? 0) > k, before + 1, { timeout: 15000 });
  ok('voices: and another tap plays another one', (await heard()).at(-1) === 'norman' && (await g.$$('[data-voice].on')).length === 1, JSON.stringify(await heard()));
  await g.click('footer .quiet'); await g.click('footer .quiet'); await g.waitForSelector('.titlepanel');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load'); await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title'); await g.click('.realmgo:has-text("Hummingwood")'); await g.waitForSelector('.screen.play');
  await page.waitForTimeout(500);
  was = await device(); await page.waitForTimeout(1500); ok('voices: a ruler’s own voice is ready before they need it, and no ruler speaks in the device’s', (await device()) === was);
  const count = (await heard()).length; fetched = [];
  await g.click('.hud .speak');
  await g.waitForFunction((c) => window.__VERDE_TEST.voiced.length > c, count);
  ok('voices: in the realm, 🔊 is Norman', (await heard()).at(-1) === 'norman' && (await device()) === was);
  await g.click('.goyard, .gomap'); await page.waitForTimeout(300);
  ok('voices: a new screen stops the reading, and nothing is stuck getting ready', !(await g.$('.speak.warming')));
  await page.reload(); g = await game(page);
  await g.click('text=⚙️ Settings');
  await g.waitForFunction(() => /✓ Norman is ready/.test(document.body.innerText), null, { timeout: 15000 });
  ok('voices: the next time, Norman is already on the Chromebook: nothing is downloaded again', fetched.length === 0, fetched.join());
  await ctx.close();
}

/**
 * The demo realm (M5) [Sean 12/30, 11:29 PM: "the perfect save file to pull up to showcase the mechanics of the game for a teacher"], and what it
 * shows off: the drums in battle at every kind of play, a teacher's settings for them, the moonlit gates, and Doom Bolt in a battle.
 * (tools/game/demo_walk.ts plays the walkthrough itself, stop by stop, with pictures.)
 */
async function demoRealm(browser) {
  const n = (x) => `92-demo-${x}`, file = path.join(require('os').tmpdir(), `verde-demo-${process.pid}.txt`);
  require('child_process').execFileSync('npx', ['tsx', 'tools/game/demo_realm.ts', file], { cwd: ROOT, stdio: 'pipe' });
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'base64url')).toString('utf8'));
  const golems = base.realm.monsters.find((m) => m.unit === 'golem' && m.id >= 9000), army = [{ unit: 'drone', count: 9 }, { unit: 'beetle', count: 3 }, { unit: 'squirrel', count: 9 }, null, null, null, null];
  const code = (change) => { const d = JSON.parse(JSON.stringify(base)); change(d.realm); return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'); };
  let ctx, page, g;
  const flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const open = async (change) => {
    if (ctx) await ctx.close();
    ctx = await chromebook(browser, account(), 'no-preference'); page = await ctx.newPage();
    await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-01-20', drums: 'on', songs: 'none', checks: 'none', party: 'none' }); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('https://script.test/exec'); g = await game(page);
    await g.click('text=Save codes'); await g.fill('textarea[aria-label="Paste a save code"]', code(change)); await g.click('text=Load');
    await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
    ok('demo: the save code loads', (await text(g)).includes('is back'));
    await g.click('text=Back to the title'); await g.click('.realm:has-text("Mossmere") .go'); await g.waitForSelector('.play'); await page.waitForTimeout(400); await quiet();
  };
  const face = async () => {
    await g.click('.gomap'); await g.waitForSelector('.play.island'); await quiet();
    await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), golems.y * COLS + golems.x); await page.waitForTimeout(250);
    await g.click(`[data-i="${golems.y * COLS + golems.x}"]`, { force: true }); await g.click('button:has-text("Face them")');
    await settle(g, page, ['right'], n('rusty')); if (await g.$('.callscreen')) await g.click('.callscreen .go'); await g.waitForSelector('.fightbox');
  };
  /** The other side's fact (M5b): finish it, on the beat or as soon as the answers show; or let it go. What it came to goes in `duels`. */
  const duels = []; let how = () => 'right';
  const guard = async () => {
    const way = how(duels.length), from = await g.evaluate(() => window.__VERDE_TEST.sounds.length), at = await g.evaluate(() => window.__VERDE_TEST.fight.log.length), blank = await flat('.bdrums'), hint = await flat('.bcoach');
    await g.waitForSelector('.beattrack.duel.third', { timeout: 20000 });
    const seen = await g.evaluate(() => { const b = window.__VERDE_TEST.beat.beats; return { shows: Array.from(document.querySelectorAll('.bdrum>b')).map((x) => x.textContent), take: !!document.querySelector('.btake'), fact: document.querySelector('.beq:not([hidden])').textContent, fighters: document.querySelectorAll('.atring').length, back: !!b.back }; });
    if (way === 'wait') await page.waitForTimeout(3500);
    /** One press, held down for a while; `beat`: right as its note reaches the ring. */
    const press = (k, beat) => g.evaluate(([k, beat]) => { const b = window.__VERDE_TEST.beat, go = () => { if (!b.open()) return; if (beat && (b.at() < k || b.lap() < b.beats.due[k] - 8)) { requestAnimationFrame(go); return; } const o = { key: ['a', 'w', 'd'][b.beats.hits[k]], bubbles: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); setTimeout(() => document.dispatchEvent(new KeyboardEvent('keyup', o)), 900); }; go(); }, [k, beat]);
    const end = await g.evaluate(() => window.__VERDE_TEST.beat.beats.part.lastIndexOf(0)); let riposte = null;
    const inTime = async () => (await g.waitForFunction(() => { const m = document.querySelector('.fwin.health:not(.off)'), q = document.querySelector('.beq:not([hidden])'); return !!m && { math: m.innerText.replace(/\s+/g, ' '), fact: q.textContent, over: !!document.querySelector('.beattrack.over') }; }, null, { timeout: 15000 })).jsonValue(); // a hit's equation, whole, with the drums still up (M5d)
    if (way !== 'let go') await press(end, way === 'beat');
    let down = !!(await g.$('.bdrum.down')); // for as long as the key is
    const live = way === 'let go' ? [] : [await inTime()];
    if (way !== 'let go' && seen.back) { // the riposte (M5d): another fact, whole but for its answer; the second one is left to wait, and then answered
      await g.waitForFunction((k) => window.__VERDE_TEST.beat.at() === k + 1 && !!document.querySelector('.beattrack>.bplate:not([hidden])'), end, { timeout: 20000, polling: 'raf' }); const alone = await g.evaluate(() => Array.from(document.querySelectorAll('.bdrum>b')).map((x) => x.textContent).join('') + (document.querySelector('.bgoes:not([hidden])') ? 'go' : ''));
      await g.waitForSelector('.bgoes:not([hidden])', { timeout: 5000 }); await page.waitForTimeout(700);
      // The sign is off the track, and the numbers sit on the buttons where they always do [Sean 1/1, 2:45 PM].
      const sits = await g.evaluate(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(), sign = box('.bplate:not([hidden])'), lane = box('.blane'), one = lane.width / document.querySelector('.blane').offsetWidth, still = document.createElement('b'); still.textContent = '8'; document.querySelector('.bdrum').append(still); const want = getComputedStyle(still).transform; still.remove(); return { off: sign.bottom <= lane.top + 4 * one, nums: Array.from(document.querySelectorAll('.bdrum>b')).every((b) => getComputedStyle(b).transform === want && ['none', '1'].includes(getComputedStyle(b).scale)), want }; });
      riposte = { sits, alone, go: await flat('.bgoes'), fact: (await flat('.bplate:not([hidden])')).replace(/^.*Hit back! */, ''), says: await flat('.bcoach'), shows: await flat('.bdrums') }; await shot(g, page, n(`4b-block-${duels.length}-riposte`));
      if (way === 'beat') { await g.waitForSelector('.beattrack.bhold', { timeout: 20000 }); await page.waitForTimeout(1800); riposte.waits = !!(await g.$('.beattrack.bhold')) && !(await g.$('.beattrack.over')); }
      await press(end + 1, way !== 'beat'); down = down || !!(await g.$('.bdrum.down')); await g.waitForFunction(() => /⚔️/.test(document.querySelector('.fwin.health:not(.off)')?.innerText ?? ''), null, { timeout: 15000 }); live.push(await inTime());
    }
    await g.waitForSelector('.beattrack.duel.over', { timeout: 20000 }); const flash = await flat('.bfact').catch(() => ''); await shot(g, page, n(`4b-block-${duels.length}-${way.replace(' ', '-')}`)); // held down for as long as the key is
    if (way === 'let go') live.push(await inTime());
    await g.waitForFunction((k) => window.__VERDE_TEST.fight.log.length > k, at, { timeout: 30000 }).catch(() => undefined);
    const heard = (await g.evaluate((k) => window.__VERDE_TEST.sounds.slice(k), from)).filter((x) => /^cue:(foe|charge|parry|lands|letgo|thud)$/.test(x)).map((x) => x.slice(4)).join();
    const alone = (await g.evaluate((k) => window.__VERDE_TEST.sounds.slice(k), from)).filter((x) => /^cue:(op|math)/.test(x)).join(); // an instrument nobody played
    duels.push({ alone, way, blank, hint, ...seen, riposte, down, flash, heard, live, hits: await g.evaluate((k) => window.__VERDE_TEST.fight.log.slice(k), at), guard: (await facts()).guard });
  };
  const mine = async () => {
    for (let k = 0; k < 12; k++) {
      await g.waitForFunction(() => !!document.querySelector('.beattrack.duel:not(.over):not(.gone)') || (!document.querySelector('.fmath, .fwin, .beattrack') && !!document.querySelector('.ftbtn:not([disabled]), .fbtop button:not([disabled]), .battle .go') && !document.querySelector('.fightbox.busy')), null, { timeout: 60000 });
      if (!(await g.$('.beattrack.duel:not(.over):not(.gone)'))) return;
      await guard();
    }
  };
  { // A world spell's storybook again, from the spellbook, in a later sitting (M5f) [Sean 1/1, 9:12 AM: the replay "used the coded assets rather than the ones we made with Gemini"]: with its pictures slow to come, the book waits for them.
    slowBook = 9000; await open((r) => { r.magic.charging = null; r.magic.globals = ['endless-summer']; });
    await g.click('.magicbtn'); await g.waitForSelector('.treestatus'); await g.click('.lorebook'); await g.waitForSelector('.openbook'); await bookTab(g, 'global');
    await g.click('.againbtn'); await g.waitForSelector('.cutscene'); const waits = !!(await g.$('.popwait')) && !!(await g.$('.popsoon .speak'));
    await shot(g, page, n('0-book-waits')); await g.waitForSelector('.popstage', { timeout: 15000 }); const how = () => g.$$eval('.poplayer', (es) => es.map((e) => (e.querySelector('img.popcut') ? 'painted' : 'drawn')).join()), layers = await how(); await g.waitForSelector('.cutcap.on', { timeout: 20000 }); await shot(g, page, n('0-book-again'));
    ok('storybook: again from the spellbook, it waits for its paintings and stands them up', waits && layers === 'painted,painted,painted,painted,painted', JSON.stringify([waits, layers]));
    await g.click('.cutbtns .go'); await g.waitForSelector('.openbook'); await g.click('.againbtn'); await g.waitForSelector('.cutscene'); ok('storybook: back to the spellbook, and a second time there’s nothing to wait for', !(await g.$('.popwait')) && (await how()) === layers, await how()); await g.click('.skipbtn'); await g.waitForSelector('.openbook'); slowBook = 0; await ctx.close(); ctx = null; }
  /** Start an attack, and wait for the drums. */
  const attack = async () => { await mine(); for (let k = 0; k < 12 && !(await g.$('.ftbtn:not([disabled])')); k++) { await g.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(200); await mine(); } await g.click('.ftbtn:not([disabled])'); };
  /** Play the three hits: `late` ms after each beat, with the drums in `hits` (the right ones, if not given). */
  const drum = async (late = 0, hits = null, seen = null) => {
    await g.waitForSelector('.beattrack'); await g.waitForFunction(() => !!window.__VERDE_TEST.beat && document.querySelector('.beattrack')); await page.waitForTimeout(80);
    const at = (await g.evaluate(() => window.__VERDE_TEST.fight.log.length));
    const b = await g.evaluate(([late, hits]) => {
      const b = window.__VERDE_TEST.beat, keys = ['a', 'w', 'd'], play = hits ?? b.beats.hits;
      play.forEach((d, i) => setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[d], bubbles: true })), b.own ? 250 * (i + 1) : Math.max(0, b.t0 + b.beats.due[i] + late - performance.now())));
      return { card: b.card, own: b.own };
    }, [late, hits]);
    if (seen) { await g.waitForSelector('.fwin.health', { timeout: 20000 }); await seen(); }
    await g.waitForFunction((k) => window.__VERDE_TEST.fight.log.length > k, at, { timeout: 20000 });
    return { ...b, hit: await g.evaluate((k) => window.__VERDE_TEST.fight.log[k], at) };
  };
  const facts = async () => (await realmNow(g)).facts;
  /** What the last fact's hits sounded like: how many had bass under them, and how many were light (M5j). */
  const felt = () => g.evaluate(() => { const s = window.__VERDE_TEST.sounds, from = window.__from ?? 0; window.__from = s.length; return [s.slice(from).filter((x) => x === 'cue:bass').length, s.slice(from).filter((x) => x === 'cue:light').length].join(); });

  await open((r) => { r.army = army; r.facts = undefined; delete r.facts; });
  await step(g, page, n('0-opens'));
  { // reading along: the words light up, and a tap anywhere stops it
    const now = () => g.evaluate(() => { const m = (n) => [...(CSS.highlights.get(n) || [])].map((r) => r.toString()).join(''); return { word: m('verde-word'), line: m('verde-line'), stop: document.querySelectorAll('.speak.reading').length }; }), seen = [];
    const speak = (await g.$$('.bar .speak, .actionbar .speak, .speak')).at(-1); await speak.click();
    await g.waitForFunction(() => (CSS.highlights.get('verde-word') || new Set()).size > 0, null, { timeout: 8000 }).catch(() => undefined);
    for (let k = 0; k < 6; k++) { const s = await now(); if (s.word && seen.at(-1) !== s.word) seen.push(s.word); await page.waitForTimeout(110); }
    const during = await now(); await shot(g, page, n('0b-reading'));
    ok('read aloud: the words light up as they’re read, and the 🔊 turns into a stop button [Sean 12/31]', seen.length >= 3 && during.stop === 1 && during.line.length > 0, JSON.stringify([seen, during]));
    const box = await (await g.$('.play .hud, .play')).boundingBox(); await page.mouse.click(box.x + 3, box.y + 3); await page.waitForTimeout(500); const after = await now();
    ok('read aloud: a tap anywhere stops it, and the light goes out', !after.word && !after.line && after.stop === 0, JSON.stringify(after));
    await speak.click(); await page.waitForTimeout(400); const again = (await now()).stop; await speak.click(); await page.waitForTimeout(400);
    ok('read aloud: its own button starts it, and only stops it the second time', again === 1 && (await now()).stop === 0, String(again));
    await speak.click(); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(200); ok('read aloud: Escape stops it, too', (await now()).stop === 0);
  }
  await face();
  await attack();
  await g.waitForSelector('.beattrack'); await page.waitForTimeout(500);
  ok('drums: the cricket shows the first fact himself, up at the ring, with notes of his own and one line about how [Sean 12/31, 6:32 PM]', /Watch me first!/.test(await flat('.bcoach')) && (await g.$$('.beattrack.showing .bghost')).length === 3 && !(await g.$('.beatask, .bswap')) && !/own pace/i.test(await flat('.beattrack')), await flat('.bcoach'));
  { const [c, r, note] = await g.evaluate(() => ['.bdrummer', '.bring', '.bghost'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width]; })); ok('drums: the cricket is right beside the ring, and bigger than a note', Math.abs(c[0] - r[0]) < 170 && c[2] > note[2] * 1.5, JSON.stringify([c, r, note])); await shot(g, page, n('1b-cricket')); }
  ok('drums: the group’s own fighter stands at the ring', !!(await g.$('.blane .fgunit img')));
  ok('drums: a new fact shows whole, and each drum has its number', /^\d+ × \d+ = \d+/.test(await flat('.beq')) && (await g.$$('.bdrum')).length === 3, await flat('.beattrack'));
  await step(g, page, n('2-drums'));
  let p = await drum(20, null, async () => { ok('drums: the hit’s small window has the beat’s × in it, and the health it takes, and the drums are still up [Sean 12/31, 8:24 PM]', /× 1\.\d ?🎵 ?= [\d.]+ .*❤️/u.test(await flat('.fwin')) && !!(await g.$('.beattrack')), await flat('.fwin')); await shot(g, page, n('3-on-the-beat')); });
  ok('drums: played on the beat, the hit is 2 tenths harder', p.hit.beat === 2, JSON.stringify(p.hit));
  ok('drums: each hit on the beat has bass under it [Sean 1/2/2027, 11:07 AM]', (await felt()) === '3,0');
  await attack(); await g.waitForSelector('.beattrack.bhold', { timeout: 20000 }); await page.waitForTimeout(2500); await felt();
  ok('drums: the cricket says that it waits, and a right answer still lands [Sean 12/31, 6:32 PM]', /It waits for you!.*still lands/.test(await flat('.bcoach')), await flat('.bcoach'));
  ok('drums: a number nobody plays waits in the ring, for as long as it takes', !!(await g.$('.beattrack.bhold')) && !(await g.$('.beattrack.over')) && (await g.$$('.bnote.played:not(.bghost)')).length === 0, await g.evaluate(() => [document.querySelector('.beattrack')?.className, ...Array.from(document.querySelectorAll('.bnote')).map((x) => x.className)].join(' | ')));
  await step(g, page, n('2b-waits'));
  p = await drum(330);
  ok('drums: the right numbers off the beat are worth a tenth', p.hit.beat === 1, JSON.stringify(p.hit));
  { const f = await felt(); ok('drums: and off the beat they’re lighter, with no bass', f === '0,3', f); }
  await attack();
  await g.waitForSelector('.beattrack'); await page.waitForTimeout(80);
  { const c = await g.evaluate(() => window.__VERDE_TEST.beat.beats.hits); p = await drum(0, [c[1], c[0], c[2]].join() === c.join() ? [c[2], c[0], c[1]] : [c[2], c[1], c[0]]); }
  ok('drums: a wrong drum takes a tenth off, and the attack still lands [Sean 12/30]', p.hit.beat === -1 && Number(p.hit.dmg) > 0, JSON.stringify(p.hit));
  const theirs = await g.evaluate(() => { const f = window.__VERDE_TEST.fight; return f.log.filter((h) => h.by !== null && f.fighters.find((x) => x.id === h.by)?.side === 'foe' && h.kind !== 'back').map((h) => h.step ?? 0); });
  ok('drums: the monsters fight in step, a tenth harder on their own turns', theirs.every((x) => x === 1 || x === 0) && (!theirs.length || theirs.includes(1)), theirs.join());
  let f = await facts();
  ok('drums: each play is counted, on the beat, off it, and missed', f.beat.join() === '1,1,1,0' && f.own.join() === '0,0,0' && f.pace === undefined, JSON.stringify([f.beat, f.own, f.pace]));
  { const s = (await realmNow(g)).sits, d = s?.drums?.at(-1); ok('time: a real battle’s drums are the realm’s own, never the arena’s (M5h) [Sean 1/1, 8:22 PM]', !!d && d[0] === s.list.at(-1)[0] && d[1] === 0 && d[2] >= 3 && d[2] < s.list.at(-1)[1], JSON.stringify([d, s?.list.at(-1)])); }
  // Doom Bolt isn't learned yet; the others can still be cast between plays.
  await mine(); await g.click('.fbtop button:has-text("Auto-battle")'); await g.waitForSelector('.battle .go', { timeout: 60000 });
  ok('drums: Auto-battle plays without them', (await facts()).beat.join() === '1,1,1,0');
  await step(g, page, n('4-over')); await g.click('.battle .go'); await page.waitForTimeout(500); await quiet();
  // The teacher sees the facts, and can set the pace
  await g.click('[aria-label^="Look what I can do"]'); await g.waitForSelector('.play.growth .skillcard'); await g.click('text=🔑 Teacher'); await g.fill('.unlock input', TEST_PHRASE); await page.keyboard.press('Enter');
  await g.waitForSelector('.play.teacher'); await g.click('.pill:has-text("Facts")'); await g.waitForSelector('.tfacts');
  ok('drums: the teacher’s Facts tab counts them, and shows the facts in practice', (await g.$$('.fgrid td')).length === 121 && /With the beat 1 1 1 0/.test(await flat('.tfacts')), (await flat('.tfacts')).slice(0, 400));
  await step(g, page, n('5-teacher-facts'));
  await ctx.close(); ctx = null;

  // A student who knows their facts, at the last level: the signs are beats of their own, the fighter charges through the pause, and three facts can come on one line
  { const known = {}; for (let a = 0; a <= 10; a++) for (let b = a; b <= 10; b++) known[`${a}x${b}`] = [1, 5, 2, 0, 5, 0, 1, 1, 5, 5, 0, 1, 0];
    await open((r) => { r.army = army; r.facts = { ...f, by: known, last: [], recent: Array(10).fill(1), level: 6, run: 0, rough: 0, steps: f.steps }; });
    await g.evaluate(() => { Object.assign(window.__VERDE_TEST, { luck: { good: 12, bad: 0 }, endings: [] }); }); // every hit lucky, so the combo ends in the finishing move
    await face(); let combo = null, chant = null;
    for (let k = 0; k < 14 && !(combo && chant) && !(await g.$('.battle .go')); k++) {
      await attack(); await g.waitForSelector('.beattrack'); await page.waitForTimeout(120);
      const b = await g.evaluate(() => { const x = window.__VERDE_TEST.beat.beats; return { rhythm: x.rhythm, notes: x.notes.map((q) => q.say), facts: x.cards.length, big: x.big[0], due: x.due, t0: window.__VERDE_TEST.beat.t0 }; });
      const was = await flat('.bdrums'), go = drum(20);
      await g.waitForFunction((n) => document.querySelectorAll('.bnote.played:not(.bghost)').length >= n, b.big, { timeout: 20000 });
      if (b.notes.length === 5 && !chant) { await page.waitForTimeout(330); chant = { ...b, was, now: await flat('.bdrums'), burning: await g.evaluate(() => { const c = document.querySelector('.blong'), d = c.getContext('2d').getImageData(270, 0, 300, c.height).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 60) n++; return n; }), charging: !!(await g.$('.fgunit.charging')), eq: await flat('.beq') }; await shot(g, page, n('5b-chant')); }
      if (b.facts === 3 && !combo) { await g.waitForFunction(() => document.querySelectorAll('.bpips .got').length === 1, null, { timeout: 20000 }); await page.waitForTimeout(420); await step(g, page, n('5c-combo')); const name = await g.waitForSelector('.ult.open .uname', { timeout: 20000 }).then((e) => e.getAttribute('aria-label')).catch(() => ''); const face = await g.waitForFunction(() => { const i = document.querySelector('.ult .uface.painted'); return !!i && i.naturalWidth > 300; }, null, { timeout: 4000 }).then(() => true).catch(() => false); /* asked before the picture is taken: on 12/31 the picture took so long on a busy computer that the close-up it shows had already gone by the time this looked */ await page.waitForTimeout(300); await shot(g, page, n('5d-finish')); const attack = await g.waitForFunction(() => { const u = document.querySelector('.ult.open'); return !!u && !u.querySelector('.ucut') && getComputedStyle(u.querySelector('.uscene')).visibility === 'visible' && u.querySelectorAll('.usprite').length > 1; }, null, { timeout: 6000 }).then(() => true).catch(() => false); combo = { ...b, name, face, attack, hit: (await go).hit }; } else await go;
    }
    ok('drums: 2 times 6 is … 12: the signs are beats of their own, the answers come up in the pause, and the fighter charges [Sean 12/31]', !!chant && /[×÷]/.test(chant.was) && chant.was !== chant.now && chant.charging && /\?/.test(chant.eq), JSON.stringify(chant));
    ok('drums: the pause burns on the track, a long note from the ring to the answer [Sean 12/31, 12:24 PM]', !!chant && chant.burning > 1500, JSON.stringify(chant && chant.burning));
    ok('drums: a combo string is three facts on one line, and all of it on the beat is 3 tenths', !!combo && combo.notes.length >= 9 && combo.hit.beat === 3, JSON.stringify(combo));
    ok('drums: the painted close-up comes, and then the attack: the band never goes straight to the end [Sean 12/31]', !!combo && combo.face && combo.attack, JSON.stringify(combo && [combo.face, combo.attack]));
    ok('drums: its last one is a power fact, with the unit’s own finishing move, and nothing is left over the battle after it [Sean 12/31]', !!combo && /[a-z]!$/.test(combo.name) && !(await g.$('.ult')), JSON.stringify(combo && combo.name));
    ok('drums: each fact of a string is counted', (await facts()).beat[0] > f.beat[0] + 2, JSON.stringify((await facts()).beat));
    await ctx.close(); ctx = null; }

  // When the finishing move comes, and when it's a flurry (M5f): a power fact right on the beat with a lucky hit, without one, and a lucky hit that's off the beat
  for (const [lucky, late, want] of [[true, 0, 'move on lucky'], [false, 0, 'flurry on'], [true, 330, 'plain off lucky']]) {
    await open((r) => { r.army = army; r.facts = { ...f, last: [], recent: [], level: 0, run: 2, rough: 0 }; });
    await g.evaluate((lucky) => { window.__VERDE_TEST.luck = { good: lucky ? 12 : 0, bad: 0 }; }, lucky);
    await face(); await attack(); await drum(0); // the army's first hit is Rusty's planned one, and that isn't luck
    await g.evaluate(() => { window.__seen = []; window.__said = ''; new MutationObserver(() => { const w = document.querySelector('.bsay')?.textContent; if (w && !window.__said.endsWith(w)) window.__said += ` ${w}`; for (const q of ['.ult', '.ult.open', '.flurry', '.fblur']) if (document.querySelector(q) && !window.__seen.includes(q)) window.__seen.push(q); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); window.__VERDE_TEST.endings = []; });
    await attack(); const hit = (await drum(late)).hit; await page.waitForTimeout(900); await shot(g, page, n(`5e-ending-${want.replace(/ /g, '-')}`));
    const got = await g.evaluate(() => ({ seen: window.__seen, ends: window.__VERDE_TEST.endings.join() })), said = await g.evaluate(() => window.__said);
    ok(`endings: ${lucky ? 'a lucky hit' : 'a power fact that isn’t lucky'} ${late ? 'off' : 'on'} the beat ends in ${want.split(' ')[0] === 'move' ? 'the finishing move' : want.split(' ')[0] === 'flurry' ? 'a flurry, and nothing takes over the screen' : 'a plain hit, and it says what would have done it'} [Sean 1/1, 4:11 PM]`,
      got.ends === want && got.seen.includes('.ult') === lucky && got.seen.includes('.ult.open') === (want[0] === 'm') && got.seen.includes('.flurry') === (want[0] === 'f') && got.seen.includes('.fblur') === (want[0] === 'f') && !(await g.$('.ult, .flurry, .fblur')) && hit.beat === (late ? 1 : 2) && (!late || /A lucky hit on the beat is your special move!/.test(said)), JSON.stringify([got, said, hit]));
    await ctx.close(); ctx = null;
  }

  // The other side's own facts (M5b): one a round. The first waits, one is blocked on the beat, and one is let go.
  { const by = {}; for (const k of ['2x3', '2x4', '2x6', '3x5', '4x5', '5x6']) by[k] = [1, 1, 2, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0];
    await open((r) => { r.army = army; r.facts = { ...f, by, last: [], recent: [1, 1, 0], level: 0, run: 0, rough: 0 }; });
    duels.length = 0; how = (k) => ['wait', 'beat', 'let go'][k % 3];
    await face(); await mine(); for (let k = 0; k < 24 && duels.length < 3 && !(await g.$('.battle .go')); k++) { await g.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(250); await mine(); }
    const [a, b, c] = duels, foe = (d) => d?.hits[0];
    ok('block: they play the numbers, and the answers show up only in the pause [Sean 12/31, 3:07 PM]', !!a && /^\s*A\s+W\s+D\s*$/.test(a.blank) && a.shows.every((x) => /^\d+$/.test(x)) && /\?/.test(a.fact) && a.fighters === 2, JSON.stringify(a));
    ok('block: the first one says what to do, and waits, with a way to let it go', !!a && /They attack with a fact!/.test(a.hint) && a.take && foe(a)?.block === 1, JSON.stringify(a));
    ok('block: right on the beat takes 2 tenths off', !!b && !b.take && foe(b)?.block === 2, JSON.stringify(b));
    ok('riposte: a block goes into another fact, whole but for its answer, and the cricket says so the first time [Sean 12/31, 6:32 PM]', !!a?.riposte && /^\d+ [×÷] \d+ = \?$/.test(a.riposte.fact) && a.riposte.fact !== a.fact && /Now hit back/.test(a.riposte.says) && !b?.riposte?.says, JSON.stringify([a?.riposte, b?.riposte]));
    ok('drums: no instrument plays for an equation that comes up by itself, like a hit’s working or a riposte’s sign [Sean 1/1, 3:30 PM]', duels.length > 0 && duels.every((d) => !d.alone), duels.map((d) => d.alone).join('|'));
    ok('riposte: its sign stands off the track, and the numbers sit on the buttons where they always do [Sean 1/1, 2:45 PM]', [a, b].every((x) => x?.riposte?.sits.off && x.riposte.sits.nums), JSON.stringify([a?.riposte?.sits, b?.riposte?.sits]));
    ok('riposte: its fact comes up by itself, and then its answers come up on the buttons [Sean 1/1, 9:12 AM]', [a, b].every((x) => x?.riposte && x.riposte.alone === '' && /Hit the answer!/.test(x.riposte.go) && /A.*\d.*W.*\d.*D.*\d|\d+ A \d+ W \d+ D/.test(x.riposte.shows)), JSON.stringify([a?.riposte, b?.riposte]));
    ok('math in time: the block’s own equation goes up at the block, worked out, while its fact is still there and the next one isn’t [Sean 12/31, 7:59 PM]', /× [01]\.\d ?🛡️ ?= /u.test(a?.live[0].math ?? '') && /❤️.* − .* = /u.test(a.live[0].math) && !a.live[0].over && a.live[0].fact.replace(/\d+$/, '') === a.fact.replace(/(\?|\d+)$/, ''), JSON.stringify([a?.live, a?.fact]));
    ok('math in time: and the riposte’s goes up at the riposte, with its own fact', /× 1\.\d ?⚔️ ?= /u.test(a?.live[1]?.math ?? '') && a.live[1].fact !== a.live[0].fact, JSON.stringify(a?.live));
    ok('drums: their numbers, the charge, the block, the second charge and the hit back each have their sound, in order [Sean 12/31, 7:26 PM]', /^(foe,)+charge,parry,charge,letgo$/.test(a?.heard ?? ''), JSON.stringify([a?.way, a?.heard, b?.heard]));
    ok('riposte: on the beat the hit back is 2 tenths harder; off it, a tenth, however long it waited', !!b?.riposte?.waits && a.hits.find((x) => x.kind === 'back')?.counter === 2 && b.hits.find((x) => x.kind === 'back')?.counter === 1, JSON.stringify([a?.hits, b?.hits]));
    ok('block: the button is down while the key is', !!b && b.down, JSON.stringify(b?.down));
    ok('block: let go, the hit is the one it always was, and the whole fact flashes', !!c && foe(c) && foe(c).block === undefined && /^\d+ × \d+ = \d+$/.test(c.flash), JSON.stringify(c));
    const now = await facts(); ok('block: counted apart, and never evidence about a fact', now.guard.slice(0, 1).join() === '1' && now.guard[3] === 1 && JSON.stringify(Object.values(now.by).map((x) => x.slice(0, 6))) === JSON.stringify(Object.values(by).map((x) => x.slice(0, 6))), JSON.stringify([now.guard, now.by]));
    ok('math in time: a hit that got through has its equation as it lands, too', /❤️.* − .* = /.test(c?.live[0]?.math ?? '') && c.live[0].math.split('=').length <= 3, JSON.stringify(c?.live));
    how = () => 'right'; await ctx.close(); ctx = null; }

  // A teacher's own-pace setting: no question, no clock, and the full 2 tenths
  await open((r) => { r.army = army; delete r.facts; r.teacher = { ...r.teacher, pace: 'own' }; r.magic.known.push('doom-bolt'); r.magic.research = null; r.magic.globals = ['moonlit-roads']; r.magic.charging = null; });
  // Moonlit Roads: any town to any other
  await g.click('.gomap'); await g.waitForSelector('.play.island'); await quiet();
  { // the ruler stands in the first town, and steps through to the third
    const from = (await realmNow(g)).towns[0], to = (await realmNow(g)).towns[2], at = (t) => t.y * COLS + t.x;
    await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), at(from)); await page.waitForTimeout(250); await g.click(`[data-i="${at(from)}"]`, { force: true });
    const walk = await g.$('button:has-text("Walk here"), button:has-text("Go home"), .walkbtn'); if (walk) { await walk.click(); await page.waitForTimeout(3000); }
    await g.evaluate((i) => window.__VERDE_TEST.lookAt(i), at(to)); await page.waitForTimeout(250); await g.click(`[data-i="${at(to)}"]`, { force: true }); await page.waitForTimeout(200);
    const here = (await realmNow(g)).hero, home = here.x === from.x && here.y === from.y;
    ok('moonlit roads: another town’s panel says how to step through, or why not yet', home ? !!(await g.$('.gatebtn')) : /🌙|moon/i.test(await flat('.mapside, .hexpanel, .sidebar').catch(async () => text(g))), JSON.stringify([here, from]));
    await step(g, page, n('6-moonlit'));
    if (home) { const moves = (await realmNow(g)).movesLeft; await g.click('.gatebtn'); await page.waitForTimeout(500); const r = await realmNow(g); ok('moonlit roads: one tap, and the ruler is there [Sean 12/30: a world spell worth its week]', r.hero.x === to.x && r.hero.y === to.y && r.movesLeft <= moves, JSON.stringify(r.hero)); }
  }
  await open((r) => { r.army = army; delete r.facts; r.teacher = { ...r.teacher, pace: 'own' }; r.magic.known.push('doom-bolt'); r.magic.research = null; });
  await face();
  await mine(); await g.click('.fcast'); await g.waitForSelector('[data-spell="doom-bolt"]');
  await step(g, page, n('7-spells'));
  await g.click('[data-spell="doom-bolt"]');
  if (await g.$('.fpanel .ftbtn:not([disabled])')) await g.click('.fpanel .ftbtn:not([disabled])');
  await page.waitForTimeout(700); await shot(g, page, n('8-doom-bolt'));
  await g.waitForFunction(() => window.__VERDE_TEST.fight.log.some((h) => h.spell === 'doom-bolt'), null, { timeout: 15000 });
  { const h = await g.evaluate(() => window.__VERDE_TEST.fight.log.find((x) => x.spell === 'doom-bolt')); ok('Doom Bolt: 30.0 on one group [Sean 12/30: an homage]', Number(h.dmg) === 30 && !h.beat, JSON.stringify(h)); }
  await attack();
  await g.waitForSelector('.beattrack');
  ok('drums: with the teacher’s own-pace setting there’s no beat to be off', !!(await g.$('.beattrack.own')));
  await page.waitForTimeout(4000); // nothing runs out
  ok('drums: at your own pace, the numbers wait', !!(await g.$('.beattrack.own')));
  await step(g, page, n('9-own-pace'));
  p = await drum();
  ok('drums: and right is worth the full 2 tenths there', p.own === true && p.hit.beat === 2, JSON.stringify(p.hit));
  f = await facts();
  ok('drums: a play at their own pace is counted apart', f.own.join() === '1,0,0' && f.beat.join() === '0,0,0,0', JSON.stringify([f.beat, f.own]));

  // The practice arena [Sean 12/31]: its own game mode, from the title. A level is a fighter; nothing in the realm is paid or spent.
  await open((r) => { delete r.arena; r.army = army; r.facts = { ...f, by: Object.fromEntries(['2x3', '2x4', '2x6', '3x5', '4x5', '5x6'].map((k) => [k, [1, 1, 2, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0]])), guard: [1, 0, 0, 0] }; r.teacher = { ...r.teacher, pace: 'own' }; });
  const before = await realmNow(g);
  await page.goto('https://script.test/exec'); g = await game(page);
  await g.waitForSelector('.titlepanel .arenabtn'); await page.waitForTimeout(300); await shot(g, page, n('12-title-five'));
  { const cut = await g.evaluate(() => { const p = document.querySelector('.titlepanel').getBoundingClientRect(); return [...document.querySelectorAll('.titlepanel button')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < p.left - 0.5 || r.right > p.right + 0.5; }).map((b) => b.innerText.trim()); }); ok('title: with Practice there, all five buttons show whole', cut.length === 0, cut.join(', ')); }
  await g.click('.titlepanel .arenabtn'); await g.waitForSelector('.arranks');
  ok('arena: the four fighters are the people’s own units, weakest first, and level 1 is picked', (await g.$$('.arrank')).length === 4 && (await g.$eval('.arrank[aria-checked="true"]', (e) => e.dataset.level)) === '1' && /Drone Fighter.*Rhino Beetle.*Coccinellid Conjurer.*Hornet Harrier/.test(await flat('.arranks')), await flat('.arranks'));
  await step(g, page, n('10-arena'));
  await g.click('.mytable'); await g.waitForSelector('.mygrid'); await g.click('.mygrid button[data-at="6,7"]');
  ok('arena: My facts has the whole table, 0 × 0 to 10 × 10, and what helps', (await g.$$('.mygrid button')).length === 121 && /6 × 7 = 42/.test(await flat('.myfact')) && /5 × 7 = 35/.test(await flat('.myfact')), await flat('.myfact'));
  await step(g, page, n('11-my-facts'));
  // The drum jam is one run (M5e) [Sean 12/31, 8:46 PM]: the first two challengers beaten with every number right, and the third one, where every number of the student's own goes wrong, gets away.
  await g.click('.arback'); await g.click('.arrank[data-level="2"]'); const jamFrom = Date.now(); await g.click('.arcard.jam'); await g.waitForSelector('.inline9'); await g.waitForSelector('.jshout.big'); await shot(g, page, n('12a-jam-in'));
  ok('arena: a run starts with the weakest challenger, whoever the fighter is', /Level 1 Grumpy Mushroom!/.test(await flat('.jshout')) && /Rhino Beetle/.test(await flat('.jside.me')) && (await g.$$('.inline9 span')).length === 9, await flat('.jamhead'));
  const lines = {}, names = {}, songs = {}, dips = [], music = () => g.evaluate(() => window.__VERDE_TEST.music);
  await g.evaluate(() => { window.__VERDE_TEST.endings = []; window.__pops = []; new MutationObserver((ms) => { for (const m of ms) for (const x of m.addedNodes) if (x.classList?.contains('jpop')) window.__pops.push([x.querySelector('.jpw').textContent, Array.from(x.querySelectorAll('.jpm b')).map((b) => b.textContent).join(' ')]); }).observe(document.body, { childList: true, subtree: true }); }); // every hit's points, as they flash (M5f)
  for (let k = 0; k < 24 && !(await g.$('.arend')); k++) { // every line of it: the right number for each note that's the student's (M5b)
    await g.waitForSelector('.beattrack:not(.gone):not(.over), .arend', { timeout: 30000 }); if (await g.$('.arend')) break;
    const lv = Number((await flat('.jtitle')).replace(/\D/g, '')), bad = lv > 2; names[lv] = (await flat('.jside.foe')).trim(); songs[lv] = (await music()).id;
    await page.waitForTimeout(120); (lines[lv] ??= []).push(await g.evaluate(() => window.__VERDE_TEST.beat.beats.cards.map((_, i) => (window.__VERDE_TEST.beat.beats.theirs?.[i] ? 'f' : window.__VERDE_TEST.beat.beats.back?.[i] ? 'r' : 'm')).join('')));
    if (k === 1) { // the first block of this jam: the track waits, and there's a way out of it
      await step(g, page, n('12-jam'));
      await g.evaluate(() => { const b = window.__VERDE_TEST.beat; window.__keys = setInterval(() => { const at = b.at(), its = b.beats.theirs?.[b.beats.part[at]]; if (!b.open() || its) { if (!b.open() || its) clearInterval(window.__keys); return; } const o = { key: ['a', 'w', 'd'][b.beats.hits[at]], bubbles: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); document.dispatchEvent(new KeyboardEvent('keyup', o)); }, 160); });
      await g.waitForSelector('.beattrack.third.foes .btake', { timeout: 20000 }); await page.waitForTimeout(300); await step(g, page, n('12b-jam-block'));
    }
    if (k % 3 === 2) { await page.waitForTimeout(1500); const m = await music(); dips.push({ on: m.on && m.playing, v: m.volume }); } // well into a level: as quiet as it gets
    await g.evaluate((bad) => { const b = window.__VERDE_TEST.beat; clearInterval(window.__keys); window.__keys = setInterval(() => { if (!b.open()) { clearInterval(window.__keys); return; } const at = b.at(), its = b.beats.theirs?.[b.beats.part[at]], last = b.beats.part[at + 1] !== b.beats.part[at]; if (its && !last) return; const d = bad && last && !its ? [0, 1, 2].find((q) => b.beats.shows[at][q] !== b.beats.notes[at].say) : b.beats.hits[at], o = { key: ['a', 'w', 'd'][d], bubbles: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); document.dispatchEvent(new KeyboardEvent('keyup', o)); }, 160); }, bad);
    await g.waitForSelector('.beattrack.over, .arend', { timeout: 30000 }); await g.waitForFunction(() => !document.querySelector('.beattrack.over'), null, { timeout: 30000 });
  }
  ok('arena: their facts and the student’s share a line, back and forth [Sean 12/31, 3:46 PM]', lines[1]?.join() === 'm,mfrm,m' && lines[2]?.join() === 'mfrm,mm,m', JSON.stringify(lines));
  ok('arena: the next challenger comes straight in, and the run ends with the first bout that gets away', Object.keys(names).join() === '1,2,3' && /Mushroom/.test(names[1]) && /Newt/.test(names[2]) && /Wolf/.test(names[3]), JSON.stringify(names));
  ok('arena: every challenger has battle music of their own [Sean 1/1, 10:11 AM]', [1, 2, 3].every((k) => BATTLE.includes(songs[k])) && new Set(Object.values(songs)).size === 3, JSON.stringify(songs));
  { const d = dips.filter((x) => x.on).map((x) => x.v), full = 0.4; ok('arena: the music steps back for the drums, and doesn’t go away', d.length >= 2 && d.every((v) => v > full * 0.3 && v < full * 0.5), JSON.stringify(dips)); }
  await g.waitForSelector('.arend', { timeout: 30000 }); const jamFor = (Date.now() - jamFrom) / 1000; await g.waitForFunction(() => !document.querySelector('.scard .wait'), null, { timeout: 15000 }); await page.waitForTimeout(700); await step(g, page, n('13-jam-end')); // (the score lands with a bounce, and it's wider for a moment)
  { const ends = await g.evaluate(() => window.__VERDE_TEST.endings); ok('arena: the finishing move is only for the last fact of a bout that’s won, and there’s none anywhere else [Sean 1/1, 4:11 PM]', ends.filter((x) => x === 'move on last').length === 2 && ends.filter((x) => x.startsWith('move')).length === 2 && !ends.some((x) => x.endsWith('last') && !x.startsWith('move')), ends.join()); }
  ok('arena: the end says how far, and who stopped the run', /You won level 2!/.test(await flat('.arsaid')) && /The Thistle Wolf (was still standing|got too many hits in)\./.test(await flat('.arsaid')), await flat('.arsaid'));
  { const card = await flat('.scard'), num = (x) => Number(x.replace(/,/g, '')), lines = card.split('Added up')[0], each = [...lines.matchAll(/(\d+) × (\d+) = ([\d,]+)/g)], plus = [...lines.matchAll(/ \+ ([\d,]+)/g)].reduce((x, m) => x + num(m[1]), 0), sum = num(/Added up ([\d,]+)/.exec(card)[1]), more = [...card.matchAll(/×(\d) added ([\d,]+)/g)], score = num(/Your score ([\d,]+)/.exec(card)[1]);
    ok('arena: the score is worked out line by line, and then what each multiplier added [Sean 12/31, 3:53 PM]', each.length >= 4 && each.reduce((x, m) => x + num(m[3]), 0) + plus === sum && more.length >= 2 && sum + more.reduce((x, m) => x + num(m[2]), 0) === score, card);
    const pops = await g.evaluate(() => window.__pops), sums = pops.map(([, t]) => { const [l, r] = t.split(/ ?= /); return r === undefined ? [num(t.replace('+ ', '')), true] : [num(r), l.split(' + ').map((p) => p.split(' × ').map(num).reduce((x, y) => x * y, 1)).reduce((x, y) => x + y, 0) === num(r)]; });
    ok('arena: every hit’s points flash on the stage, worked out, with the multiplier, and they add up to the score [Sean 1/1, 9:12 AM]', pops.length >= 14 && sums.every(([, right]) => right) && pops.some(([, t]) => /^\d+ × 2 = /.test(t)) && pops.some(([, t]) => /^\d+ × 3 = /.test(t)) && pops.some(([w]) => w === 'Riposte!' || /!.*!/.test(w)) && sums.reduce((x, [n]) => x + n, 0) === score, JSON.stringify([pops, score])); }
  { const now = await realmNow(g), same = ['gold', 'wood', 'stone', 'food', 'day', 'army', 'towns', 'insight', 'magic'].filter((k) => JSON.stringify(now[k]) !== JSON.stringify(before[k])), A = now.arena;
    ok('arena: every fact is in the student’s own record, and so is how far they got', now.facts.own[0] === 10 && now.facts.guard[0] + now.facts.own[1] === 10 && now.facts.guard[0] >= 4 /* with enough misses, a fact of theirs becomes the student's: fewer than four are known well enough to block (lineup.ts) */ && A.n.jam === 1 && A.far.join() === '0,2' && A.clean === 2 && A.sweet.join() === '1,2' && A.high.length === 1 && A.top === 0, JSON.stringify([now.facts.own, now.facts.guard, A]));
    ok('arena: every fact of a level right, and no hits, are on the Flawless shelf [Sean 12/31, 3:07 PM]', !!now.trophies?.['clean-one'] && !!now.trophies?.untouched && !now.trophies?.['clean-two'], Object.keys(now.trophies ?? {}).join());
    ok('arena: nothing in the realm changed', same.length === 0, same.join());
    const [d, was] = [now, before].map((x) => x.sits?.drums?.at(-1) ?? [0, 0, 0]); ok('time: a whole jam counts as the arena’s drums, the walk-ins and the finishes too, and nothing else does (M5h)', d[1] - was[1] >= jamFor - 6 && d[1] - was[1] <= jamFor + 2 && d[2] === was[2], JSON.stringify([d, was, jamFor])); }
  await g.click('text=◀ Practice arena'); await g.waitForSelector('.arranks'); ok('arena: the card says the farthest and the best', /Farthest: level 2 Best: [\d,]+/.test(await flat('.arcard.jam')), await flat('.arcard.jam'));
  { // a practice battle is the arena's, too: the field is drawn again for every turn, and it still is (M5h)
    await g.click('.arrank[data-level="1"]'); await g.waitForSelector('.arranks'); const was = (await realmNow(g)).sits.drums.at(-1); /* picking a level saves, so the last look at the jam's score is in already */ await page.waitForTimeout(3000); await g.click('.arcard.battle'); await g.waitForSelector('.fightbox'); const from = Date.now(); await page.waitForTimeout(2500); if (await g.$('.fbtop button:has-text("Skip"):not([disabled])')) await g.click('.fbtop button:has-text("Skip")'); await page.waitForTimeout(3500);
    await g.waitForSelector('.fbtop button:has-text("Retreat"):not([disabled])', { timeout: 60000 }); await g.click('.fbtop button:has-text("Retreat")'); await g.waitForSelector('.battle .go, .arend', { timeout: 30000 }); const secs = (Date.now() - from) / 1000; if (!(await g.$('.arend'))) { await g.click('.battle .go'); await g.waitForSelector('.arend'); }
    const d = (await realmNow(g)).sits.drums.at(-1); ok('time: so does a practice battle, and the lobby doesn’t', d[1] - was[1] >= secs - 2 && d[1] - was[1] <= secs + 3 && d[2] === was[2], JSON.stringify([d, was, secs]));
    await g.click('text=◀ Practice arena'); await g.waitForSelector('.arranks'); }
  await g.click('.arback'); await g.waitForSelector('.titlepanel');
  // Somebody who's been farther can start farther on.
  await open((r) => { r.arena = { ...r.arena, n: { jam: 1 }, far: [0, 7] }; }); await page.goto('https://script.test/exec'); g = await game(page); await g.waitForSelector('.titlepanel .arenabtn'); await g.click('.titlepanel .arenabtn'); await g.waitForSelector('.arranks'); await g.click('.arcard.jam'); await g.waitForSelector('.startcard');
  ok('arena: a run can start at any third level the student has fought their way to', (await g.$$eval('.startcard', (es) => es.map((e) => e.dataset.from).join())) === '1,4,7', await flat('.startgrid')); await step(g, page, n('14-starts'));
  await g.click('.startcard[data-from="4"]'); await g.waitForSelector('.jshout.big'); ok('arena: and it does', /Level 4 Goblin!/.test(await flat('.jshout')), await flat('.jshout')); await g.click('.jamstop'); await g.waitForSelector('.arranks'); ok('arena: Stop before a fact is played goes back, and counts nothing', (await realmNow(g)).arena.n.jam === 1);
  await g.click('.arback'); await g.waitForSelector('.titlepanel');
  ok('arena: and back to the title', true);
  await ctx.close();
}

async function playtest(browser, code) {
  const zlib = require('zlib'), base = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), n = (x) => `88-playtest-${x}`, T = base.realm.towns[0];
  const st = (rung, at) => ({ rung, upStreak: 0, missStreak: 0, seen: 9, onRung: 2, history: [{ at, rung, outcome: 'first' }] }), known = Array(5).fill([1, 0, 0, 0, 0]);
  const ctx = await chromebook(browser, account(), 'reduce'), page = await ctx.newPage(), d = JSON.parse(JSON.stringify(base));
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { today: '2027-03-01', neighbors: 'none', raids: 'none', checks: 'none', party: 'none', asks: { found: 'farea' } }); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  Object.assign(d.ruler, { realm: 'Stayput', people: 'hive', talents: ['wayfinder', 'sage', 'beloved'] });
  const COLS = 144, skills = ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'mulw', 'divd', 'fadd', 'fest', 'share', 'fmul', 'scale', 'fword', 'udiv'];
  Object.assign(d.realm, { day: 30, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, eventLog: { last: 30, special: 999, seen: [] }, works: [], opened: [], news: [], festival: null, workShare: undefined, tried: undefined, monsters: [], goal: undefined,
    raids: { n: 1, held: 1, lost: 0, next: 999 }, hero: { x: T.x, y: T.y }, movesLeft: 8, traded: { day: 0, kinds: [] }, explored: '_'.repeat((COLS * COLS) / 6), seedlings: [],
    army: [{ unit: 'drone', count: 9 }, ...Array(6).fill(null)], tally: { ...d.realm.tally, farea: known }, forms: undefined, magic: { ...d.realm.magic, known: ['thornskin'], v: 2, mana: 40, split: { n: 10, mana: 4, lore: 3, cast: 3 } },
    skills: Object.fromEntries([...skills.map((s) => [s, st(2, 5)]), ['farea', st(4, 1)]]),
    towns: [{ ...T, founded: 1, citizens: 9, hall: 2, jobs: { farmer: 3, laborer: 1 }, built: ['hall', 'farm', 'market', 'workshop', 'stage'], recruits: 0, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  await page.goto('https://script.test/exec');
  const g = await game(page);
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Stayput") .go');
  await g.waitForSelector('.play.town, .play.island');
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  await quiet();
  if (!(await g.$('.play.town'))) await g.click('.gotown');
  await g.waitForSelector('.play.town');

  // 12: the same row of places, in the same spot, on every screen
  const spots = () => g.$$eval('.places .place', (xs) => xs.map((x) => `${x.innerText.trim()} ${Math.round(x.getBoundingClientRect().left)} ${Math.round(x.getBoundingClientRect().top)}`).join(' | ')), first = await spots(), odd = [];
  for (const [go, there] of [['.gomap', '.play.island'], ['.goyard', '.play.yardscreen'], ['.gotroops', '.play.troops'], ['.gomarket', '.bcards'], ['.golore', '.powerpanel, .treepic'], ['.lorebook', '.play'], ['.gomap', '.play.island'], ['[aria-label^="Look what I can do"]', '.skillgrid'], ['.trophybtn', '.trophygrid'], ['.gotown', '.play.town']]) {
    await g.click(go); await g.waitForSelector(there); await quiet();
    if ((await spots()) !== first) odd.push(`${go}: ${await spots()}`);
  }
  ok('places: the same buttons are in the same spot on all ten screens, and every one of them leads straight to the map [Sean 12/28: "a consistent set of buttons in consistent places"]', !odd.length && first.split(' | ').length === 6, odd.join(' // ') || first);
  ok('places: the one you’re on is lit', (await g.$$eval('.place.on small', (xs) => xs.map((x) => x.textContent))).join() === 'Town', (await g.$$eval('.place.on', (xs) => xs.map((x) => x.outerHTML))).join().slice(0, 300));

  // 4: a tapped citizen changes, and only that one
  const jobs = () => g.$$eval('.folk', (xs) => xs.map((x) => [...x.classList].find((c) => ['farmer', 'laborer', 'entertainer'].includes(c)) || 'worker'));
  let before = await jobs();
  await g.click('.folk >> nth=6'); await page.waitForTimeout(80);
  let after = await jobs();
  ok('citizens: the one that was tapped changes, and nobody else moves [Sean 12/28]', before[6] !== after[6] && before.every((x, k) => k === 6 || x === after[k]), `${before} -> ${after}`);
  await g.click('.folk >> nth=2'); await page.waitForTimeout(80);
  const third = await jobs();
  ok('citizens: a farmer in the middle of the row, too', after[2] !== third[2] && after.every((x, k) => k === 2 || x === third[k]), `${after} -> ${third}`);
  await step(g, page, n('1-town'));

  // the Lore Tree's Power bar works the same way, and Sort is its own button
  await g.click('.golore'); await g.waitForSelector('.piece'); await quiet();
  const bar = () => g.$$eval('.piece', (xs) => xs.map((x) => ['mana', 'lore', 'cast'].find((c) => x.classList.contains(c)) || x.className));
  before = await bar();
  await g.click('.piece >> nth=2'); await page.waitForTimeout(60); await g.click('.piece >> nth=2'); await page.waitForTimeout(60);
  after = await bar();
  ok('lore: tapping a piece changes that piece, and it can go all the way round [Sean 12/28]', before.length === 10 && before[2] !== after[2] && before.every((x, k) => k === 2 || x === after[k]), `${before} -> ${after}`);
  await step(g, page, n('2-lore'));
  await g.click('.piece >> nth=0'); await page.waitForTimeout(60); after = await bar();
  await g.click('.sortbtn'); await page.waitForTimeout(60);
  const sorted = await bar();
  ok('lore: Sort puts the like ones together, and then it’s gone', [...sorted].sort().join() === [...after].sort().join() && sorted.every((x, k) => sorted.indexOf(x) === k || sorted[k - 1] === x) && !(await g.$('.sortbtn')), sorted.join());
  await g.click('.piece >> nth=0'); await g.click('.piece >> nth=0'); await page.waitForTimeout(60);
  await g.click('.gotown'); await g.click('.golore'); await g.waitForSelector('.piece');
  const back = await bar();
  ok('lore: leaving and coming back sorts them', back.every((x, k) => back.indexOf(x) === k || back[k - 1] === x), back.join());

  // 11: a stack splits in two, and either half goes where it's put
  await g.click('.gotroops'); await g.waitForSelector('.play.troops'); await quiet();
  await g.click('[aria-label^="Army slot 1: 9 Drone Fighters"]'); await g.waitForSelector('.splitbtn');
  ok('troops: the button says what the split would be', /Split: 5 and 4/.test(await g.$eval('.splitbtn', (e) => e.innerText)));
  await step(g, page, n('3-split'));
  await g.click('.splitbtn'); await page.waitForTimeout(80);
  let r = await realmNow(g);
  ok('troops: 9 split into 5 and 4 [Sean 12/28: "Need the ability to split stacks of troops"]', r.army[0].count === 5 && r.army[1].count === 4);
  await g.click('[aria-label^="Army slot 2: 4 Drone Fighters"]'); await g.click('[aria-label^="Garrison slot 1"]'); await page.waitForTimeout(80);
  r = await realmNow(g);
  ok('troops: and one half goes into the garrison', r.towns[0].garrison[0].count === 4 && r.army[0].count === 5 && !r.army[1]);

  // 7 and 6: the panel folds away, and a far walk goes on by itself
  await g.click('.gomap'); await g.waitForSelector('.play.island'); await quiet();
  const wide = () => g.$eval('.mapbox', (e) => Math.round(e.getBoundingClientRect().width)), w0 = await wide();
  await g.click('.mapbtn.fold'); await page.waitForTimeout(120);
  const w1 = await wide();
  await step(g, page, n('4-folded'));
  ok('map: folding the panel gives the map its room', w1 > w0 * 1.2, `${w0} -> ${w1}`);
  await g.click('.mapbtn.fold'); await page.waitForTimeout(120);
  const tiles = await g.evaluate(() => window.__VERDE_TEST.tiles), at = (h) => h.y * COLS + h.x, home = at(T);
  const mine = (await realmNow(g)), far = tiles.map((t, i) => i).filter((i) => ['grass', 'sand'].includes(tiles[i]) && hexDist(i, home) >= 14 && hexDist(i, home) <= 16 && !mine.rivals.some((v) => v.towns.some((t) => hexDist(i, at(t)) < 3)));
  let goal = -1;
  for (const i of far.slice(0, 40)) {
    await g.evaluate((k) => window.__VERDE_TEST.lookAt(k), i); await page.waitForTimeout(80);
    await g.click(`.hex[data-i="${i}"]`, { force: true }).catch(() => undefined); await page.waitForTimeout(60);
    if (await g.$('.setout')) { goal = i; break; }
  }
  const says = await g.$eval('.site', (e) => e.innerText), days = Number(/It takes (\d+) more day/.exec(says)?.[1]);
  ok('walk: a far hex says how many days, and offers to set out', goal >= 0 && days >= 1, says);
  await step(g, page, n('5-far'));
  await g.click('.setout'); await page.waitForTimeout(500);
  r = await realmNow(g);
  ok('walk: today’s part of it happens now, and the way is kept', r.movesLeft < 2 && at(r.hero) !== home && at(r.goal) === goal && !!(await g.$('.stopwalk')), JSON.stringify([r.hero, r.goal, r.movesLeft]));
  await step(g, page, n('6-on-the-way'));
  let last = hexDist(at(r.hero), goal);
  for (let k = 0; k < days; k++) {
    await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(900);
    for (let j = 0; j < 4 && !(await g.$('footer .place')); j++) { const b = await g.$('button:has-text("Continue"), button:has-text("Not now"), .harvestbox .go'); if (b) await b.click().catch(() => undefined); await page.waitForTimeout(400); }
    await quiet();
  }
  r = await realmNow(g);
  ok('walk: each morning the ruler walks on by themselves, and gets there on the day it said [Sean 12/28: "Similar to Heroes movement"]', at(r.hero) === goal && !r.goal && last > 0, JSON.stringify([r.day, r.hero, goal, r.goal]));
  await g.click('.gotown');

  // 14: right, but not in simplest form yet: one more step, which costs nothing
  await g.waitForSelector('.play.town'); await quiet();
  await g.click('.goyard'); await g.click('.bcard[data-b="dwelling"] .go, .bcard[data-b="lumber"] .go, .bcard .go'); await g.waitForSelector('.cardwrap2');
  const q = await g.evaluate(() => window.__VERDE_TEST.problem), type = async (w, a, b) => { for (const [box, v] of [['.fbox.w', w], ['.fbox.n', a], ['.fbox.d', b]]) await g.fill(box, v === '' ? '' : String(v)); await g.click('button:has-text("Check")'); await page.waitForTimeout(60); };
  ok('simplest form: the foundation asks for area with fractional sides', q.skill === 'farea' && q.entry === 'fraction', q.ask);
  await pinFirst(g, page, n('7-line'));
  ok('simplest form: the card asks for it before anyone answers [Sean 12/28: "should prompt for an answer in simplest terms and mixed numbers"]', /Simplest form\. More than 1\? Use a mixed number\./.test(await text(g)));
  await step(g, page, n('7-ask'));
  const [top, bot] = q.answer.value.split('/').map(Number), tallied = (x) => (x.tally.farea || []).flatMap((c) => c.slice(0, 4)).reduce((a, b) => a + b, 0), t0 = tallied(r);
  await type('', top * 2, bot * 2);
  const said = await text(g);
  ok('simplest form: it says the amount is right, and what the next step is', said.includes('is right. One more step:') && !(await g.$('.answerrow[hidden]')) && !!(await g.$('.formhint')), said.slice(0, 500));
  ok('simplest form: nothing was counted as a miss', !(await realmNow(g)).tried || !(await realmNow(g)).tried.cards || !Object.values((await realmNow(g)).tried.cards).some((x) => x.misses));
  await step(g, page, n('8-one-more-step'));
  await g.click('.formhint'); await page.waitForTimeout(60);
  ok('simplest form: 💡 starts it, and leaves the last step', (await g.$$('.formhelp li')).length === 2 && (await text(g)).includes('The last step is yours') && !!(await g.$('.formhelp svg')));
  await step(g, page, n('9-hint'));
  const whole = Math.floor(top / bot), left = top - whole * bot;
  await type(whole || '', left || '', left ? bot : '');
  ok('simplest form: written the simplest way, it’s done, and it counts as right on the first try', !!(await g.$('button:has-text("Continue")')) && (await text(g)).includes(q.answer.display.split(/[ /]/)[0]));
  ok('demo: the solved problem draws its own picture, a piece at a time, with a line beside it [Sean 12/28: "as many math problems as possible"]', !!(await g.$('.laidrow svg .lay')) && (await g.$$('.laidrow .plancap, .laidrow .pinfigure')).length === 1); // the student's guess stands beside a plan (M4c)
  await step(g, page, n('a-done'));
  r = await realmNow(g);
  ok('simplest form: the teacher’s count says how it got there', JSON.stringify(r.forms) === '[0,0,1,0]' && tallied(r) === t0 + 1, JSON.stringify([r.forms, tallied(r), t0]));
  await ctx.close();

  // 1: a rival's portrait can be the student's own, and then that ruler isn't out there
  const ctx2 = await chromebook(browser, account()), page2 = await ctx2.newPage();
  page2.on('pageerror', (e) => pageErrors.push(e.message));
  await page2.goto('https://script.test/exec');
  const g2 = await game(page2);
  await g2.click('button:has-text("Plant a new realm")'); await g2.waitForSelector('.gallery');
  ok('creation: sixteen portraits, the four rivals’ too [Sean 12/28: "Add rival portraits as options for students to select"]', (await g2.$$('.gallery .thumb')).length === 16);
  await g2.click('.gallery .thumb >> nth=12'); await step(g2, page2, n('b-rival-portrait'));
  await g2.click('footer .go');
  const called = await g2.$eval('#f-name', (e) => e.value);
  ok('creation: a rival brings their own name', ['Bea', 'Otto', 'Antonio', 'Peng'].includes(called), called);
  await g2.fill('#f-realm', 'Ottermere'); await g2.click('[data-title="Captain"]'); await g2.click('[data-voice="john"]'); await step(g2, page2, n('c-names')); await g2.click('footer .go');
  await g2.click('.people >> nth=0'); await step(g2, page2, n('d-people')); await g2.click('footer .go');
  await g2.click('button:has-text("This ruler’s picks")');
  ok('creation: three leaves grow on the staff', (await g2.$$('.talent.on')).length === 3 && /3 of 3/.test(await g2.$eval('.staffside', (e) => e.innerText)));
  await step(g2, page2, n('e-talents')); await g2.click('footer .go'); await step(g2, page2, n('f-ready'));
  await g2.click('.plant'); await g2.click('text=🗺️ Go to the map'); await g2.waitForSelector('.play.island');
  const cast = (await realmNow(g2)).rivals.map((v) => v.id);
  ok('creation: three rulers are still out there, and none of them is the student', cast.length === 3 && !cast.includes(called.toLowerCase()), cast.join());
  await ctx2.close();
}

/**
 * Which math shows, and when (M3q) [Sean 12/27: "the screens you mostly see will generally just show the major numbers… and
 * clicking on a section will provide more detailed information"]. The answer shows, a tap shows the working, and an act shows
 * one equation, big, that goes by itself and never blocks a tap.
 */
async function quietMath(browser, code) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), t0 = d.realm.towns[0], n = (x) => `76-quiet-${x}`;
  d.seq += 7700;
  Object.assign(d.ruler, { realm: 'Quietwood', people: 'hive', talents: ['green-thumb', 'coin-keeper', 'wayfinder'] });
  Object.assign(d.realm, { day: 40, wood: 40, stone: 30, gold: '30/1', food: '300/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], traded: { day: 0, kinds: [] }, workShare: undefined, festival: null, looks: undefined, army: Array(7).fill(null),
    towns: [{ ...t0, citizens: 8, jobs: { farmer: 4 }, hall: 1, built: ['hall', 'farm', 'dwelling'], recruits: 5, training: null, garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { eventPlan: Object.fromEntries(Array.from({ length: 60 }, (_, k) => [k, 'none'])) }); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page), shown = (q) => g.$eval(q, (e) => window.shownText(e).replace(/\s+/g, ' ').trim()), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Quietwood") .go');
  await g.waitForSelector('.play.town');
  for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined);
  // The Yard: prices, a sentence and a number of days, and no equations until a tap
  await g.click('.goyard');
  await g.waitForSelector('.bcards');
  const yard = await shown('.bcards');
  ok('quiet: the Yard shows prices and days, and not one equation [Sean 12/27]', !yard.includes('=') && /⏳ \d+ days?/.test(yard) && (await g.$$('.bcards .why')).length >= 6, yard.slice(0, 400));
  await step(g, page, n('1-yard'));
  const cost = await g.$('.bcards .bcard .why'), full = await cost.evaluate((e) => e.dataset.full);
  await cost.click();
  await g.waitForSelector('.whybox');
  const box = await flat('.whybox'), first = /[\d,.]+ − [\d,.]+ = [\d,.]+/.exec(full)[0];
  ok('quiet: a tap on a price shows what paying it leaves, worked out', box.includes(first), `${box} <- ${full}`);
  ok('quiet: the box is on the stage and off the number it explains', await g.evaluate(() => { const b = document.querySelector('.whybox').getBoundingClientRect(), a = document.querySelector('.why[aria-expanded="true"]').getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect(); return b.left >= st.left && b.right <= st.right && b.top >= st.top && b.bottom <= st.bottom && (b.top >= a.bottom - 1 || b.bottom <= a.top + 1); }));
  ok('quiet: opening it is counted for the teacher, with the day', JSON.stringify((await realmNow(g)).looks) === '[1,1,40]', JSON.stringify((await realmNow(g)).looks));
  await step(g, page, n('2-box'));
  await page.keyboard.press('Escape');
  ok('quiet: Escape puts it away, and the keyboard is back on the number', !(await g.$('.whybox')) && (await g.evaluate(() => document.activeElement.classList.contains('why'))));
  await page.keyboard.press('Enter');
  ok('quiet: it opens from the keyboard, too', !!(await g.$('.whybox')));
  await g.click('.play h2');
  ok('quiet: a tap anywhere else puts it away', !(await g.$('.whybox')));
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
  // An act: training. One equation, big, that never blocks the next tap and then goes.
  await g.click('.gotroops');
  await g.waitForSelector('button:has-text("Train 1")');
  const gold = copper(await realmNow(g));
  await g.click('button:has-text("Train 1")');
  await g.waitForSelector('.moment');
  const moment = await shown('.moment');
  ok('quiet: a price makes no drum sound, because nobody is playing it [Sean 1/1, 3:30 PM]', !(await g.evaluate(() => window.__VERDE_TEST.sounds || [])).some((x) => /^cue:(op|math)/.test(x)));
  ok('quiet: training shows one equation, big: what it did to the gold', gold - copper(await realmNow(g)) === 125 && /30 − 1\.25 = 28\.75 gold/.test(moment) && (moment.match(/=/g) || []).length === 1, moment);
  await page.waitForTimeout(500);
  await shot(g, page, n('3-moment'));
  ok('quiet: taps go straight through it', await g.evaluate(() => getComputedStyle(document.querySelector('.moment')).pointerEvents === 'none'));
  await page.waitForTimeout(2600);
  ok('quiet: and it goes by itself', !(await g.$('.moment')));
  // The top bar's gold keeps the last change
  await g.click('.treasury');
  await g.waitForSelector('.details');
  ok('quiet: the gold’s own panel keeps the last change', /The last change: 30 − 1\.25 = 28\.75/.test(await flat('.details')), await flat('.details'));
  ok('quiet: that look is counted, too', (await realmNow(g)).looks[0] === 3 && (await realmNow(g)).looks[1] === 1, JSON.stringify((await realmNow(g)).looks));
  await step(g, page, n('4-gold'));
  await page.keyboard.press('Escape');
  // A night's news: one row of goods, each a tap from its sum
  await g.click('footer button:has-text("End Day")');
  await g.waitForSelector('.newsnote .goodsrow');
  await g.evaluate(() => { const t = document.createElement('div'); t.className = 'toast'; t.id = 'both'; t.innerHTML = '<p>The sawmill is yours!</p>'; document.querySelector('.notestack').prepend(t); });
  ok('quiet math: a notification over the news has a gold frame of its own size [Sean 12/28]', (await g.$$('.notestack > .toast, .notestack > .newsnote')).length === 2 && !(await looseFrames(g)).length, (await looseFrames(g)).join(' | '));
  await g.evaluate(() => document.getElementById('both').remove());
  const news = await shown('.newsnote');
  ok('quiet: the morning’s news is the goods in one row, with no equations', !news.includes('=') && /🍞 [\d,.]+ (▲|▼|●)/u.test(news), news);
  await step(g, page, n('5-news'));
  await g.click('.goodsrow .why');
  await g.waitForSelector('.whybox');
  ok('quiet: a tap on the food shows the night’s sum', /300 \+ [\d.]+ .*− [\d.]+ .*= [\d.]+/.test(await flat('.whybox')), await flat('.whybox'));
  await step(g, page, n('6-news-box'));
  ok('quiet: a new day is a second day with a look', JSON.stringify((await realmNow(g)).looks) === '[4,2,41]', JSON.stringify((await realmNow(g)).looks));
  await ctx.close();
}

/**
 * Harvest Day with six towns [Sean 12/23: "it can be locked into place and you can't move forward without exiting the
 * game"]: 20 lines of math, and Continue has to stay on screen. Then a screen made too tall on purpose has to scroll.
 */
async function bigHarvest(browser, code) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), t = d.realm.towns[0], n = (x) => `65-${x}`;
  Object.assign(d, { seq: d.seq + 9800 });
  Object.assign(d.ruler, { realm: 'Sixholm', people: 'hive', talents: ['green-thumb', 'coin-keeper', 'beloved'] });
  Object.assign(d.realm, { day: 84, gold: '123456/100', food: '1975/2', wood: 988, stone: 977, harvest: 'waiting', event: null, works: [], opened: [], seedlings: [], festival: null, workShare: undefined, army: Array(7).fill(null), monsters: [], tried: undefined, traded: { day: 0, kinds: [] },
    news: Array.from({ length: 12 }, (_, k) => `🔨 Town ${k + 1} had a very busy night: ${k} + 1,234.56 = ${(k + 1234.56).toFixed(2).replace(/^1/, '1,')} work.`),
    towns: ['Clover Hollow', 'Fern Gap', 'Mossy Bend', 'Thistle Down', 'Honey Glen', 'Amber Ford'].map((name, i) => ({ ...t, name, x: t.x + 9 * i, citizens: 9 + 2 * i, jobs: { farmer: 3 }, hall: 4, nest: 2, elites: 1, recruits: 4, training: null, mood: i % 2 ? 'gloomy' : 'joyful', built: ['hall', 'farm', 'dwelling', 'stage', 'market'], garrison: Array(7).fill(null), dawn: undefined, used: undefined, enchants: undefined })) });
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Sixholm") .go');
  await settle(g, page, ['right'], n('1-taxes'));
  await g.waitForSelector('.play.harvest .harvesttotals');
  const inside = () => g.evaluate(() => { const b = [...document.querySelectorAll('.play.harvest .go')].at(-1).getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect(); return b.bottom <= st.bottom + 1 && b.top >= st.top - 1; });
  ok('big harvest: a report of 15 lines or more keeps Continue on screen', (await g.$$('.play.harvest ul.news li')).length >= 15 && (await inside()) && !(await g.$('.screen.toolong')), `${(await g.$$('.play.harvest ul.news li')).length} lines`);
  ok('big harvest: it starts with the totals, and the lines under them scroll', /gold/.test(await flat('.harvesttotals')) && /citizens/.test(await flat('.harvesttotals')) && (await g.$eval('.play.harvest ul.news', (e) => e.scrollHeight > e.clientHeight)), await flat('.harvesttotals'));
  await step(g, page, n('2-report'));
  // The safety net, for a screen nobody planned to be this tall
  await g.evaluate(() => { const ul = document.querySelector('.play.harvest ul.news'); ul.style.flex = 'none'; ul.style.overflow = 'visible'; ul.parentElement.style.maxHeight = 'none'; window.__VERDE_TEST.keepReach(); });
  ok('no screen locks a student in: one that runs past its button scrolls', !!(await g.$('.screen.toolong')) && !(await inside()));
  await g.$eval('.play.harvest .go', (b) => b.scrollIntoView());
  ok('no screen locks a student in: and the button can be reached', await inside());
  await g.click('.play.harvest .go');
  await g.waitForSelector('.play.town, .play.island');
  ok('big harvest: Continue goes on to the realm', !!(await g.$('.play.town, .play.island')));
  await step(g, page, n('3-after'));
  // Six towns on different ground, with the same lots still empty: no sign covers another in any of them.
  for (let k = 2; k <= 6; k++) { await g.click('.play.town [aria-label^="Next town"], .play.town .townpanel button:has-text("▶")'); await page.waitForTimeout(150); const over = await townClear(g); ok(`big harvest: town ${k} of 6, no sign covers another`, over.length === 0, over.join(' | ')); }
  await ctx.close();
}

/**
 * A raid from the drum to the gate (M2z) [Sean 12/23]: it's seen three days ahead, the town gets ready, and the garrison
 * and towers defend. The Hive builds a wall, has its ruler home and holds; the Bramble's hedge is free, its towers go up,
 * a wrecked market is put back, its ruler is away and one squirrel can't hold.
 */
async function raids(browser, code, people) {
  const zlib = require('zlib'), d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8')), hive = people === 'hive', n = (x) => `63-${people}-${x}`, unit = hive ? 'drone' : 'squirrel';
  const T = d.realm.towns[0], built = ['hall', 'farm', 'dwelling', 'lumber', 'quarry', 'stage'];
  Object.assign(d, { seq: d.seq + 9700 });
  Object.assign(d.ruler, { realm: 'Wallford', people });
  Object.assign(d.realm, { day: 36, wood: 60, stone: 60, gold: '60/1', food: '400/1', harvest: 'none', event: null, works: [], opened: [], news: [], seedlings: [], festival: null, traded: { day: 0, kinds: [] }, workShare: undefined, raids: { n: 0, held: 0, lost: 0, next: 37 }, monsters: [], hero: { x: T.x, y: T.y },
    army: hive ? [{ unit, count: 4 }, null, null, null, null, null, null] : Array(7).fill(null),
    towns: [{ ...T, founded: 1, citizens: 10, hall: 2, jobs: { farmer: 3 }, built: hive ? [...built, 'market'] : built, wrecked: hive ? undefined : ['market'], recruits: 3, training: null, garrison: [{ unit, count: hive ? 5 : 1 }, null, null, null, null, null, null], dawn: undefined, used: undefined, enchants: undefined, mood: undefined }] });
  const ctx = await chromebook(browser, account()), page = await ctx.newPage();
  await ctx.addInitScript(() => { Object.assign(window.__VERDE_TEST, { raids: 'on', eventPlan: Object.fromEntries(Array.from({ length: 140 }, (_, k) => [k, 'none'])) }); });
  await page.goto('https://script.test/exec');
  const g = await game(page), flat = async (q) => (await g.$eval(q, (e) => e.innerText)).replace(/\s+/g, ' ');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url'));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Wallford") .go');
  await g.waitForSelector('.play.town');
  const quiet = async () => { for (const c of await g.$$('.notestack .close')) await c.click().catch(() => undefined); };
  const night = async () => { await g.click('footer button:has-text("End Day")'); await page.waitForTimeout(300); };
  await quiet();
  ok(`${people} raid: no drum before raiders set out`, !(await g.$('.raidbtn')));
  if (!hive) {
    ok('bramble raid: a wrecked building shows its rubble and a sign, and it isn’t standing', (await flat('.tag.wrecked')).includes('Market: rebuild') && !!(await g.$('[data-wrecked="market"]')) && !(await g.$('[data-built="market"]')));
    await step(g, page, n('0-wrecked'));
    await g.click('.tag.wrecked');
    const card = await flat('.bcard[data-b="market"]');
    ok('bramble raid: putting it back up is about half the work, and free', card.includes('half the work, and free') && card.includes('Needs 6 work') && card.includes('Put it back up') && !card.includes('left'), card);
    await g.click('.bcard[data-b="market"] .go');
    await g.waitForSelector('.play.town');
    const w = (await realmNow(g)).works[0];
    ok('bramble raid: with its foundation still there, no math card comes first, and nothing is paid', w.id === 'market' && w.need === 6 && copper(await realmNow(g)) === 6000 && !(await g.$('.cardwrap2')), JSON.stringify(w));
    await quiet();
  }
  await night();
  await g.waitForSelector('.raidbtn');
  let r = await realmNow(g), m = r.monsters.find((x) => x.kind === 'raider');
  ok(`${people} raid: a band sets out three days ahead, and the news says who, where and when`, r.day === 37 && m.count === 4 && m.raid.day === 40 && (await text(g)).includes('4 Goblin raiders set out for') && (await flat('.raidbtn')) === '🥁 3 days', JSON.stringify(m));
  await quiet();
  if (!hive) { r = await realmNow(g); ok('bramble raid: every Bramble town has its hedge, free, and no building was charged', r.towns[0].wall === 1 && r.towns[0].built.includes('wall') && !!(await g.$('.townscene .rampart'))); }
  await step(g, page, n('1-coming'));
  await g.click('.raidbtn');
  await g.waitForSelector('.raidscreen');
  const says = await flat('.raidscreen');
  ok(`${people} raid: its screen works out the days left and the defenders’ strength, and doesn’t give the raiders’`, says.includes('day 40: 40 − 37 = 3 days from now') && says.includes(hive ? '🐝 9 × 1.5 = 13.5' : '🐿️ 1 × 1.5 = 1.5') && says.includes('?') && says.includes('0.75 gold and 2 food'), says);
  ok(`${people} raid: it says what the wall and the ruler do`, says.includes('is home. The army and your spells are in this fight') && says.includes(hive ? 'There’s no wall' : 'The Thorn Hedge helps'), says);
  await step(g, page, n('2-raid-screen'));
  await g.click('.raidscreen button:has-text("Builder’s Yard")');
  await g.waitForSelector('.yardscreen');
  const wall = await flat('.bcard[data-b="wall"]');
  ok(`${people} raid: the Yard offers ${hive ? 'a wall' : 'the hedge’s towers, worked out'}`, hive ? wall.includes('Wax Wall') && /6\d − 7 = 5\d wood left/.test(wall) : wall.includes('Acorn Gate') && wall.includes('2 × 2.5 = 5.0') && (await flat('.builtrow')).includes('Thorn Hedge'), wall);
  await step(g, page, n('3-yard'));
  if (hive) {
    await g.click('.bcard[data-b="wall"] .go');
    await g.waitForSelector('.cardwrap2');
    ok('hive raid: a wall starts with its foundation, an area to work out', (await g.evaluate(() => window.__VERDE_TEST.problem.skill)) === 'mulw' && (await text(g)).includes('The wax wall’s foundation'));
    await settle(g, page, ['right'], n('4-foundation'));
    await g.waitForSelector('.play.town');
    ok('hive raid: the wall goes up along the front of the town, with its work on its own sign', (await flat('.walltag')).includes('Wax Wall opens day') && !!(await g.$('.rising[data-b="wall"]')) && !!(await g.$('.lifted')), await flat('.walltag'));
  } else {
    await g.click('.gotown');
    await g.waitForSelector('.play.town');
  }
  await quiet();
  await step(g, page, n('5-getting-ready'));
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  await g.evaluate(([x, y]) => window.__VERDE_TEST.lookAt(y * 144 + x), [m.x, m.y]);
  await page.waitForTimeout(200);
  ok(`${people} raid: the map shows them walking, with the days they have left`, (await g.$eval('.raiddays', (e) => e.textContent)) === '3 days');
  await step(g, page, n('6-map'));
  if (!hive) { // the Bramble's ruler goes out, and won't be home in time
    const t = r.towns[0], i = await g.evaluate(([x, y]) => { window.__VERDE_TEST.lookAt(y * 144 + x); return window.__VERDE_TEST.nearTown[0]; }, [t.x, t.y]);
    await page.waitForTimeout(200);
    await clickAt(g, page, `.hex[data-i="${i}"]`);
    await g.click('.site .go:has-text("Walk here")');
    await page.waitForTimeout(500);
  }
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
  const far = () => realmNow(g).then((x) => { const q = x.monsters.find((y) => y.kind === 'raider'), t = x.towns[0]; return Math.max(Math.abs(q.x - t.x), Math.abs(q.y - t.y)); });
  const was = await far();
  await night(); await quiet();
  ok(`${people} raid: they walk closer each night`, (await far()) < was && (await flat('.raidbtn')) === '🥁 2 days');
  await night(); await quiet();
  if (hive) { r = await realmNow(g); ok('hive raid: the wall is up before they arrive', r.towns[0].built.includes('wall') && r.day === 39, JSON.stringify(r.works)); await g.waitForFunction(() => !document.querySelector('.rising'), null, { timeout: 15000 }).catch(() => undefined); }
  await night();
  await g.waitForSelector('.raidscreen');
  r = await realmNow(g); m = r.monsters.find((x) => x.kind === 'raider');
  ok(`${people} raid: the morning they reach the gate, their screen comes first`, r.day === 40 && (await flat('.raidscreen')).includes('Raiders at the gate!') && Math.max(Math.abs(m.x - r.towns[0].x), Math.abs(m.y - r.towns[0].y)) === 1);
  await step(g, page, n('7-gate'));
  if (!hive) ok('bramble raid: with the ruler away, only the garrison defends', (await flat('.raidscreen')).includes('1 hex away') && (await flat('.callbox.mine')).includes('1 × 1.5 = 1.5'), await flat('.raidscreen'));
  await g.click('button:has-text("Not yet")');
  await g.waitForSelector('.play.town');
  ok(`${people} raid: "Not yet" leaves the day free, with the drum and the tip saying what happens`, (await flat('.raidbtn.now')).includes('The gate!') && (await text(g)).includes('the garrison fights alone at End Day'));
  await quiet();
  await step(g, page, n('8-not-yet'));
  await g.click('.raidbtn');
  await g.click('button:has-text("Hear Rusty")');
  await g.waitForSelector('.cardwrap2');
  const report = await g.evaluate(() => window.__VERDE_TEST.report);
  ok(`${people} raid: Rusty’s report is about the defenders`, report.army === (hive ? '13.5' : '1.5'), JSON.stringify(report));
  await settle(g, page, ['right'], n('9-report'));
  await g.waitForSelector('.callscreen');
  const call = await flat('.callscreen');
  ok(`${people} raid: the call shows both strengths, what’s at stake worked out, and that the wall isn’t counted`, call.includes('4 × 0.75 = 3 gold') && call.includes('4 × 2 = 8 food') && call.includes(report.foe) && call.includes(`Not counted: the ${hive ? 'Wax Wall' : 'Thorn Hedge'}`) && call.includes('Stay indoors'), call);
  await step(g, page, n('10-call'));
  const before = await realmNow(g);
  await g.click('button:has-text("Hold the gate")');
  await g.waitForSelector('.fightbox');
  const f0 = await g.evaluate(() => window.__VERDE_TEST.fight);
  ok(`${people} raid: the battle has the wall, its open gate and ${hive ? 'the garrison and the army' : 'only the garrison'}`, (await g.$$('.fwall')).length === 8 && !!(await g.$('.fgate')) && (await g.$$('.fhex.walled')).length === 6 && f0.fighters.filter((x) => x.side === 'army').reduce((a, x) => a + x.start, 0) === (hive ? 9 : 1) && f0.gate.ruler === hive, JSON.stringify(f0.gate));
  ok(`${people} raid: ${hive ? 'the ruler is home, and in the fight' : 'with the ruler away there are no spells to cast'}`, hive ? (await flat('.fruler')).includes('is home, and in the fight') : (await flat('.fruler')).includes('is away') && !(await g.$('.fcast')) && f0.thorns === '1.0');
  await g.waitForFunction(() => !document.querySelector('.fightbox.busy'), null, { timeout: 60000 });
  await step(g, page, n('11-fight'));
  await g.click('.fbtop button:has-text("Auto-battle")');
  await g.waitForSelector('.news.big', { timeout: 60000 });
  r = await realmNow(g);
  const end = await flat('.battle');
  if (hive) ok('hive raid: held, and every bag they drop is counted', end.includes('The gate held!') && end.includes('4 × 0.75 = 3 gold') && copper(r) - copper(before) === 300 && r.raids.held === 1, end);
  else ok('bramble raid: lost, and what they carry off is worked out; the Town Hall, farm and hedge still stand', end.includes('The raiders got in') && /[34] × 0\.75 = (2\.25|3) gold/.test(end) && copper(before) - copper(r) >= 225 && r.raids.lost === 1 && ['hall', 'farm', 'wall', 'dwelling'].every((b) => r.towns[0].built.includes(b)), end);
  ok(`${people} raid: the raiders are off the map, and the battle’s math can be opened`, !r.monsters.some((x) => x.kind === 'raider') && !!(await g.$('.battlemath')));
  await g.click('.battlemath summary');
  await step(g, page, n('12-over'));
  await g.click('button:has-text("Continue")');
  await g.waitForSelector('.play.town');
  ok(`${people} raid: back in town, the drum is gone, and the next one is weeks away`, !(await g.$('.raidbtn')) && r.raids.next >= 54, JSON.stringify(r.raids));
  await quiet();
  await step(g, page, n('13-after'));
  if (hive) { await ctx.close(); return; }
  // The towers go up on the hedge that's there: the stone for two towers, in decimals.
  await g.click('.walltag');
  await g.waitForSelector('.yardscreen');
  await g.click('.bcard[data-b="wall"] .go');
  await g.waitForSelector('.cardwrap2');
  ok('bramble raid: towers start with their stone, adding or taking away decimals', (await g.evaluate(() => window.__VERDE_TEST.problem.skill)) === 'addsub' && (await text(g)).includes('The Acorn Gate’s towers'));
  await settle(g, page, ['right'], n('14-stone'));
  await g.waitForSelector('.play.town');
  ok('bramble raid: they rise on the hedge that’s already there', (await flat('.walltag')).includes('Acorn Gate opens day') && !!(await g.$('[data-built="wall"][data-level="1"] .rising')));
  await quiet();
  await step(g, page, n('15-towers-rising'));
  for (let k = 0; k < 7 && (await realmNow(g)).works.length; k++) { await night(); if ((await realmNow(g)).harvest === 'waiting') { await settle(g, page, ['right'], n('taxes')); await g.click('button:has-text("Continue")'); } await quiet(); }
  r = await realmNow(g);
  ok('bramble raid: two shooter towers stand at the gate', r.towns[0].wall === 2 && !!(await g.$('[data-built="wall"][data-level="2"]')), JSON.stringify(r.works));
  await page.waitForTimeout(600); await quiet();
  await step(g, page, n('16-towers'));
  // Both towers shoot first, and their math is shown.
  await g.evaluate(() => window.__VERDE_TEST.battle({ army: Array(7).fill(null), guard: [{ unit: 'squirrel', count: 3 }, null, null, null, null, null, null], gate: { wall: true, thorns: '1.0', towers: { n: 2, each: '2.5' }, ruler: false }, luck: { good: 0, bad: 0 } }, { id: 1, kind: 'raider', unit: 'goblin', count: 9, x: 0, y: 0, raid: { town: 0, day: 1 } }, 'meadow', { town: 'Clover Hollow', people: 'bramble', home: false }));
  await g.waitForSelector('.fwin.boom');
  const big = await flat('.fwin');
  ok('bramble raid: the towers’ hit comes first, with its math big on the field', /2 ?× ?2\.5/.test(big) && big.includes('5.0') && (await g.$$('.ftower')).length === 2, big);
  await step(g, page, n('17-towers-shoot'));
  await ctx.close();
}

/** "Where does it live?" from start to finish (M2o) [Sean 12/22]: keyboard and taps, leaving and coming back, the silver, the counts, and the teacher's switch. */
/** How many mushroom houses stand on the finished line. */
const homes = (g) => g.$$eval('.pinhouse image', (xs) => xs.filter((x) => Number(x.getAttribute('height')) > 30).length);
/** A bull's-eye on the plain line: the sunflower has the spot to itself [Sean 12/30: "I don't know why some times the number line has a little mushroom house on the bullseye"]. */
async function bullLine(browser, code) {
  const ctx = await chromebook(browser, account(), 'no-preference'), page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('https://script.test/exec');
  const g = await game(page);
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', lineCode(code));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Lineford") .go');
  await g.waitForSelector('.evopen .evpic img');
  await page.waitForTimeout(2600);
  await g.click('.evopen .go');
  await g.waitForSelector('.pinboard');
  const pins = await g.evaluate(() => window.__VERDE_TEST.pins), p = await g.evaluate(() => window.__VERDE_TEST.problem);
  await g.focus('.pinboard');
  await page.keyboard.press('Home');
  for (let k = 0; k < pins.right[0]; k++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await g.waitForSelector('.pinstrip');
  await putAnswer(g, p, p.answer.display);
  await g.click('button:has-text("Check")');
  await g.waitForSelector('.pinpay');
  await page.waitForTimeout(700);
  await shot(g, page, '52c-bull-opening');
  const cues = (await g.evaluate(() => window.__VERDE_TEST.sounds || [])).filter((x) => x.startsWith('cue:')).join();
  ok('number line: a bull’s-eye opens its sunflower with no house on the spot, with its number still there and its own sound [Sean 12/30]', !!(await g.$('.pinfigure.bull .flash.bullseye')) && (await homes(g)) === 0 && (await g.$eval('.pinfigure .pinflag', (e) => e.textContent.trim())) === p.ask.match(/[\d.]+(?= )/)?.[0] && cues === 'cue:pin,cue:bull', `${await homes(g)} ${cues}`);
  await page.waitForTimeout(2500);
  await step(g, page, '52d-bull-after');
  await ctx.close();
}
async function numberLine(g, page, code) {
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', lineCode(code));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Lineford") .go');
  await g.waitForSelector('.evopen .evpic img'); // the falling star opens on its picture (M2x)
  await page.waitForTimeout(400);
  await g.click('.evopen .go');
  await g.waitForSelector('.pinboard');
  const pins = await g.evaluate(() => window.__VERDE_TEST.pins), p = await g.evaluate(() => window.__VERDE_TEST.problem), had = copper(await realmNow(g));
  ok('number line: a rounding event starts with where the number lives, on a line one place bigger than the place asked for', p.skill === 'round' && Number(pins.ends[1]) - Number(pins.ends[0]) === 1 && (await text(g)).includes('live? Tap the spot'), JSON.stringify([p.ask, pins]));
  ok('number line: only the ends are labeled, no real spot shows, and the keypad waits', (await g.$$('.pinhouse')).length === 0 && (await g.$$('.pinbox .pinsvg text')).length === 2 && !(await g.$('.answer:visible, .key:visible')) && (await g.$eval('.pinbox .go', (b) => b.disabled)));
  await step(g, page, '50-line');
  await g.focus('.pinboard');
  await page.keyboard.press('Home');
  for (let k = 0; k < pins.right[0] + 3 && k < 100; k++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await g.waitForSelector('.pinstrip');
  const at = Math.min(100, pins.right[0] + 3);
  ok('number line: the arrow keys and Enter pin it, and the save remembers the pin', Object.values((await realmNow(g)).tried.cards).some((t) => (t.pins || []).join() === String(at)) && !!(await g.$('.answer:visible')), JSON.stringify((await realmNow(g)).tried));
  await g.click('.cardwrap2 button:visible:has-text("Not now")');
  await g.click('.eventbtn');
  await g.waitForSelector('.cardwrap2');
  ok('number line: leaving and coming back keeps the pin', !(await g.$('.pinboard')) && (await g.$$('.pinstrip .pinflag')).length === 1);
  await step(g, page, '51-line-solving');
  await putAnswer(g, p, p.answer.display);
  await g.click('button:has-text("Check")');
  await g.waitForSelector('.pinpay');
  let r = await realmNow(g);
  const said = await g.$eval('.screen', (e) => e.innerText.replace(/\s+/g, ' '));
  ok('number line: the real spot shows once it’s solved, and a close pin earns a silver, worked out', (await g.$$('.pinhouse')).length === 1 && r.pins.n === 1 && r.pins.close === 1 && !r.pins.bull && copper(r) - had === 10 && said.includes('in the green: a silver') && said.includes('20 + 0.1 = 20.1 gold') && / − .* = .* away\./.test(said), said);
  await page.waitForTimeout(1200);
  const cues = (await g.evaluate(() => window.__VERDE_TEST.sounds || [])).filter((x) => x.startsWith('cue:')).join();
  ok('number line: the flag going in and the green each have a sound, and the number’s home stands on its spot [Sean 12/30]', cues.endsWith('cue:pin,cue:close') && (await homes(g)) === 1, cues);
  await step(g, page, '52-line-shown');
  await g.click('button:has-text("Continue")');
  await g.waitForSelector('.gfoundbox'); // the Starsteel Blade the falling star became is the ruler's first artifact (M3o)
  ok('gear: the blade from the falling star has its own screen, like any other find', /You found the Starsteel Blade!/.test(await text(g)));
  await step(g, page, '52b-blade-found');
  await g.click('.gfound .gwear');
  await g.waitForSelector('.gearscreen');
  ok('gear: the first find opens the gear screen, with the blade in the ruler’s hand', Object.values((await realmNow(g)).gear.on).includes('starsteel-blade') && !!(await g.$('.gslot.rank3')));
  await g.click('.gotown');

  // comparing: both numbers, pinned the wrong way round, then two misses
  await g.click('.gomarket');
  await g.click('.bcard >> nth=0 >> button.go');
  await g.waitForSelector('.pinboard');
  const two = await g.evaluate(() => window.__VERDE_TEST.pins), c = await g.evaluate(() => window.__VERDE_TEST.problem), before = copper(await realmNow(g));
  const box = await (await g.$('.pinboard svg')).boundingBox(), tap = (x) => page.mouse.click(box.x + (box.width * (40 + 5.6 * x)) / 640, box.y + box.height * 0.5);
  await tap(two.right[1]);
  await tap(two.right[0]);
  ok('number line: the second tap is for the second number', (await g.$$('.pinchip.set')).length === 2 && (await g.$$('.pinboard .pinflag')).length === 2);
  await step(g, page, '53-two-pins');
  await g.click('.pinbox .go');
  await answerIt(g, c, false, 0);
  await g.waitForSelector('.helpbox:not([hidden])');
  ok('number line: the steps after a miss take the pins’ room', !(await g.$('.pinstrip:visible')) && (await g.$$('.pinhouse')).length === 0);
  await answerIt(g, c, false, 1);
  await g.waitForSelector('.winback');
  r = await realmNow(g);
  ok('number line: after two misses the worked-out problem shows both real spots; pins in the wrong order count and earn nothing', (await g.$$('.pinhouse')).length === 2 && r.pins.n === 3 && r.pins.order.join() === '1,1' && copper(r) === before, JSON.stringify(r.pins));
  await page.waitForTimeout(1200);
  await step(g, page, '54-offer-with-spots');
  await g.click('button:has-text("Skip it")');
  await g.waitForSelector('.result .pay');
  ok('number line: each pin counts once', (await realmNow(g)).pins.n === 3);
  await page.waitForTimeout(400);
  await g.click('button:has-text("Continue")');

  // the teacher's numbers, and the switch
  await g.click('[aria-label^="Look what I can do"]');
  ok('number line: Look What I Can Do counts close pins', (await text(g)).includes('close pin'));
  await g.click('text=🔑 Teacher');
  await g.fill('.unlock input', TEST_PHRASE);
  await page.keyboard.press('Enter');
  await g.click('text=📍 Pins');
  await g.waitForSelector('.tpins');
  const t = (await text(g)).replace(/\s+/g, ' '), avg = Object.values(r.pins.by).reduce((n, x) => n + x[1], 0) / 3;
  ok('teacher: Pins shows how many pins, how many were close, and the average miss', t.includes('3 pins') && t.includes('1 of 1 pair pinned in the wrong order') && Math.abs(Number(/Average miss so far: ([\d.]+)%/.exec(t)[1]) - avg / 10) < 0.06 && (await g.$$('.tpins li')).length === 3, t.slice(0, 400));
  await step(g, page, '55-teacher-line');
  await g.click('text=⚙️ Settings');
  await g.click('.tsetting:has-text("Where does it live") button:has-text("Off")');
  await step(g, page, '56-teacher-switch');
  await g.click('text=🔒 Close');
  await g.click('.gomarket');
  await g.click('.bcard >> nth=2 >> button.go');
  await g.waitForSelector('.cardwrap2');
  ok('teacher: with the switch off, a comparing problem opens without the number line', !(await g.$('.pinboard')) && !!(await g.$('.choice:visible')) && (await g.evaluate(() => window.__VERDE_TEST.problem.skill)) === 'cmp');
  await g.click('.cardwrap2 button:visible:has-text("Back")');
  await g.click('[aria-label="Save and go to the title"]');
  await g.waitForSelector('.realm');
  await g.click('.realm:has-text("Lineford") >> text=Remove');
  await g.click('.danger');
  await g.waitForFunction(() => /was removed/.test(document.body.innerText));
}

/** Walk the ruler one day toward the nearest spot not yet claimed. Returns true if a claim card opened. */
async function heroDay(f, page) {
  await f.click('.gomap');
  await f.waitForSelector('.play.island');
  const { sites, realm } = await f.evaluate(() => ({ sites: window.__VERDE_TEST.sites, realm: window.__VERDE_TEST.realm }));
  const open = sites.filter((x) => !realm.claimed.includes(x.y * COLS + x.x));
  if (!open.length) return false;
  const at = realm.hero.y * COLS + realm.hero.x;
  const target = open.map((x) => x.y * COLS + x.x).sort((a, b) => hexDist(at, a) - hexDist(at, b))[0];
  const moves = await walkHexes(f);
  if (!moves.length) return false;
  moves.sort((a, b) => hexDist(a[0], target) - hexDist(b[0], target) || a[1] - b[1]);
  await clickAt(f, page, `.hex.walk[data-i="${moves[0][0]}"]`);
  await clickAt(f, page, `.hex.walk[data-i="${moves[0][0]}"]`);
  await page.waitForTimeout(150);
  return !!(await f.$('.cardwrap2'));
}

/** Where a hex's middle is, in map units (scenes.ts hexCenter). */
const HW = Math.sqrt(3) * 22;
const centerOf = (h) => [HW * (h.x + 0.5 * (h.y & 1)) + HW / 2, 33 * h.y + 22];

/** The map's camera: drag, the arrow buttons and keys, zoom, the overview map and 🎯. None of it walks. */
/**
 * Whether the painted land lies exactly under the hexes on screen: for each flat-land hex in view, the
 * canvas's most common ground color in the hex's middle must be that land's. Returns [right, checked].
 */
const groundLinesUp = (f) => f.evaluate(() => {
  const c = document.querySelector('.maparea .ground'), tiles = window.__VERDE_TEST.tiles;
  if (!c) return [0, 0];
  const { ground } = window.VERDE_ART.hexes.meta, rgb = Object.entries(ground).map(([t, x]) => [t, [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16))]);
  const cr = c.getBoundingClientRect(), box = document.querySelector('.mapbox').getBoundingClientRect(), g = c.getContext('2d'), k = c.width / cr.width;
  const busy = new Set([...document.querySelectorAll('.townmark')].map((e) => e.dataset.i));
  let right = 0, checked = 0;
  for (const e of document.querySelectorAll('.maparea .hex')) {
    const t = tiles[Number(e.dataset.i)], r = e.querySelector('polygon').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (t === 'forest' || t === 'mountain' || busy.has(e.dataset.i)) continue;
    if (x < box.left + 5 || x > box.right - 5 || y < box.top + 5 || y > box.bottom - 5) continue;
    const s = Math.round(r.width * 0.3 * k), d = g.getImageData(Math.round((x - cr.left) * k - s), Math.round((y - cr.top) * k - s), 2 * s, 2 * s).data, votes = {};
    for (let p = 0; p < d.length; p += 4) {
      const best = rgb.map(([n, v]) => [Math.abs(v[0] - d[p]) + Math.abs(v[1] - d[p + 1]) + Math.abs(v[2] - d[p + 2]), n]).sort((a, b) => a[0] - b[0])[0];
      if (best[0] < 60) votes[best[1]] = (votes[best[1]] ?? 0) + 1;
    }
    checked++;
    const [first, second] = Object.entries(votes).sort((a, b) => b[1] - a[1]).map((x) => x[0]); // grass and hills are shaded with the woods' own green since M5d, so that color can come first
    if (first === t || (first === 'forest' && second === t)) right++;
  }
  return [right, checked];
});
const linedUp = ([right, checked]) => checked >= 8 && right >= checked * 0.9;

async function mapControls(f, page) {
  const before = await realmNow(f), c0 = await camNow(f), head = await f.$eval('.site h3', (e) => e.textContent);
  let land = await groundLinesUp(f);
  ok('map: Sean’s painted hexes lie under the map, each land where it belongs [Sean 12/21]', linedUp(land), JSON.stringify(land));
  const b = await (await f.$('.mapbox')).boundingBox();
  await page.mouse.move(b.x + 330, b.y + 220);
  await page.mouse.down();
  await page.mouse.move(b.x + 230, b.y + 160, { steps: 8 });
  await page.mouse.up();
  let c = await camNow(f);
  ok('map: dragging moves the view, without walking or picking a hex', c.x > c0.x + 30 && c.y > c0.y + 20 && (await realmNow(f)).movesLeft === before.movesLeft && (await f.$eval('.site h3', (e) => e.textContent)) === head, JSON.stringify([c0, c]));
  land = await groundLinesUp(f);
  ok('map: the painted land slides with the map', linedUp(land), JSON.stringify(land));
  await f.click('.mapbtn.right');
  const c1 = await camNow(f);
  await page.keyboard.press('ArrowDown');
  const c2 = await camNow(f);
  ok('map: the arrow buttons and the arrow keys look around', c1.x > c.x && c2.y > c1.y, JSON.stringify([c, c1, c2]));
  await f.click('.mapbtn.zin');
  ok('map: 🔍＋ zooms in, as far as 2×', (await camNow(f)).z === 2 && await f.$eval('.mapbtn.zin', (e) => e.disabled));
  await f.click('.mapbtn.zout');
  await f.click('.mapbtn.zout');
  ok('map: 🔍－ zooms out, as far as Milestone 1’s size', (await camNow(f)).z === 0 && await f.$eval('.mapbtn.zout', (e) => e.disabled));
  land = await groundLinesUp(f);
  ok('map: the painted land is redrawn to fit the zoom', linedUp(land), JSON.stringify(land));
  await step(f, page, '09b-map-zoomed-out');
  await f.click('.mapbtn.zin');
  const m = await (await f.$('.minimap')).boundingBox();
  await page.mouse.click(m.x + m.width * 0.15, m.y + m.height * 0.2);
  c = await camNow(f);
  ok('map: tapping the overview map looks there', c.x < 1500 && c.y < 1500, JSON.stringify(c));
  await f.click('.mapbtn.find');
  c = await camNow(f);
  const [sx, sy] = centerOf((await realmNow(f)).seedling);
  ok('map: 🎯 brings the Seedling back into view', Math.abs(c.x - sx) < 1 && Math.abs(c.y - sy) < 1 && c.z === 1, JSON.stringify([c, sx, sy]));
  await step(f, page, '09c-map-controls');
}

/** The ruler walks hex to hex, the camera following; the move is saved at once, and a tap finishes the walk. */
async function walkAnimation(g, page) {
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  const sites = new Set((await g.evaluate(() => window.__VERDE_TEST.sites)).map((x) => x.y * COLS + x.x));
  const r0 = await realmNow(g), from = r0.hero.y * COLS + r0.hero.x;
  const far = (await walkHexes(g)).filter(([i, c]) => !sites.has(i) && c >= 2 && hexDist(from, i) >= 2).sort((a, b) => hexDist(from, b[0]) - hexDist(from, a[0]))[0];
  ok('walk: there is a hex two or more steps away to walk to', !!far, JSON.stringify(r0.hero));
  if (!far) return;
  const sel = `.hex.walk[data-i="${far[0]}"]`;
  await clickAt(g, page, sel);
  const start = await g.$eval('.walker', (e) => e.getAttribute('transform'));
  await clickAt(g, page, sel);
  await page.waitForTimeout(120);
  const mid = await g.$eval('.map.moving .walker', (e) => e.getAttribute('transform')).catch(() => null);
  const r1 = await realmNow(g);
  ok('walk: the move is saved at once, and the ruler steps across the map on screen', r1.hero.x === far[0] % COLS && r1.hero.y === Math.floor(far[0] / COLS) && !!mid && mid !== start, `${start} → ${mid}`);
  await step(g, page, '38-walking');
  const t0 = Date.now();
  await page.mouse.click(...(await (async () => { const b = await (await g.$('.mapbox')).boundingBox(); return [b.x + 120, b.y + 120]; })()));
  await g.waitForSelector('.map:not(.moving)', { timeout: 3000 });
  ok('walk: a tap finishes the walk, and picks nothing else', Date.now() - t0 < 1500 && /Your ruler: \d+ moves left today/.test(await text(g)) && (await realmNow(g)).movesLeft === r1.movesLeft);
  const [x, y] = centerOf(r1.hero), c = await camNow(g), w = 760 / 1.5, hh = 418 / 1.5;
  const land = await groundLinesUp(g);
  ok('walk: the painted land kept up with the walk', linedUp(land), JSON.stringify(land));
  ok('walk: the camera followed the ruler', Math.abs(x - c.x) < w / 2 && Math.abs(y - c.y) < hh / 2, JSON.stringify([x, y, c]));
}

/** A town of 6 grows a Seedling; it walks on its own moves and plants a second town; each town has its own screens (M1o). */
async function seedlingsAndTowns(g, page) {
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
  let r = await realmNow(g);
  ok('seedlings: a town of 6 citizens says it can grow a Seedling', r.towns[0].citizens === 6 && (await text(g)).includes('it can grow a Seedling'));
  await g.click('.goyard');
  await g.waitForSelector('.seedbox');
  ok('yard: every card and button stays above the bottom bar, with the Seedling box', await clearOfBar(g));
  await step(g, page, '40-yard-seedling');
  const food = r.food;
  await g.click('.seedbox .go');
  await g.waitForSelector('.play.island');
  r = await realmNow(g);
  ok('town titles: growing a Seedling takes Clover Hollow back to a Hamlet, and says so', (await text(g)).includes('Clover Hollow is a Hamlet again, with 4 citizens.'));
  ok('seedlings: growing one takes 2 citizens and 6 food, and it waits in town, ready to walk', r.towns[0].citizens === 4 && r.seedlings.length === 1 && r.seedlings[0].moves === 8 && r.food !== food && (await g.$$('.walkers .walkerbtn')).length === 2 && (await text(g)).includes('Walk your Seedling'));
  await step(g, page, '41-seedling-on-map');
  const tiles = await g.evaluate(() => window.__VERDE_TEST.tiles);
  const siteSet = new Set((await g.evaluate(() => window.__VERDE_TEST.sites)).map((x) => x.y * COLS + x.x));
  const home = r.towns[0].y * COLS + r.towns[0].x;
  const plantable = (i) => hexDist(i, home) >= 8 && !siteSet.has(i) && ['grass', 'sand', 'forest', 'hills'].includes(tiles[i]);
  // A new town needs 8 or more hexes from the others [Sean 12/18]: the Seedling may need more than a day to get there.
  const heroMoves = r.movesLeft;
  let planted = false;
  for (let day = 0; day < 4 && !planted; day++) {
    // Notes (the sprout's toast, the morning news) sit over the map's top corner: close them before tapping hexes by position.
    for (const b of await g.$$('.notestack .close')) await b.click();
    const options = await walkHexes(g);
    const ready = options.filter(([i]) => plantable(i)).sort((a, b) => a[1] - b[1])[0];
    const step1 = ready ?? options.sort((a, b) => hexDist(b[0], home) - hexDist(a[0], home))[0];
    if (!step1) break;
    if (day === 0 && !ready) {
      await clickAt(g, page, `.hex.walk[data-i="${step1[0]}"]`);
      ok('seedlings: a spot too close to town says so, with the distance', /✗ Too close to Clover Hollow: \d hex(es)?\. It takes 8\./.test(await text(g)), `${JSON.stringify(step1)} ${(await g.$eval('aside.site', (e) => e.innerText).catch(() => 'no panel')).slice(0, 300)}`);
    } else await clickAt(g, page, `.hex.walk[data-i="${step1[0]}"]`);
    await clickAt(g, page, `.hex.walk[data-i="${step1[0]}"]`);
    await g.waitForSelector('.map:not(.moving)', { timeout: 5000 });
    r = await realmNow(g);
    if (day === 0) ok('seedlings: it walks on its own moves; the ruler keeps theirs', r.seedlings[0].x === step1[0] % COLS && r.movesLeft === heroMoves && r.seedlings[0].moves === 8 - step1[1], JSON.stringify({ step1, s: r.seedlings[0], m: r.movesLeft, heroMoves, hero: r.hero }));
    if (ready) { planted = true; break; }
    await g.click('button:has-text("End Day")');
    await g.waitForSelector('.play.island');
    ok(`seedlings: day ${day + 2} of the walk: a full day of moves again`, (await realmNow(g)).seedlings[0].moves === 8);
  }
  ok('seedlings: it reached a spot 8 or more hexes from town', planted);
  if (!planted) return;
  ok('seedlings: the panel says the nearest town is far enough', /✓ Far enough from Clover Hollow: \d+ hexes\./.test(await text(g)));
  await g.click('text=Plant a town here');
  await g.fill('#f-town', 'Fern Gap');
  await g.click('text=Plant it');
  await g.waitForSelector('.play.town');
  r = await realmNow(g);
  ok('seedlings: it plants a second town of 3 citizens (2, and 1 more for Beloved), with a Town Hall', r.towns.length === 2 && r.towns[1].name === 'Fern Gap' && r.towns[1].citizens === 3 && r.towns[1].built.join() === 'hall' && r.seedlings.length === 0 && (await text(g)).includes('Fern Gap'));
  ok('towns: the town picker says which town this is', (await g.$eval('.townpick small', (e) => e.textContent)) === '2 of 2');
  await step(g, page, '42-second-town');
  await g.click('.townpick [aria-label^="Previous town"]');
  ok('towns: ◀ goes to the other town', (await g.$eval('.townname b', (e) => e.textContent)) === 'Clover Hollow');
  await g.click('.townpick [aria-label^="Next town"]');
  await g.click('.goyard');
  ok('towns: the Builder’s Yard is the town’s own', (await text(g)).includes('The Builder’s Yard · Fern Gap'));
  await g.click('.bcard >> nth=0 >> button:has-text("Build")');
  await settle(g, page, ['wrong', 'wrong', 'lose'], '43-second-town-foundation');
  await g.waitForSelector('.play.town');
  r = await realmNow(g);
  ok('towns: a building goes up in the second town, with its own work', r.works.some((w) => w.town === 1 && w.id === 'farm') && (await g.$eval('.townname b', (e) => e.textContent)) === 'Fern Gap' && /Farm opens day/.test(await text(g)));
  await step(g, page, '44-second-town-building');
}

/** A realm saved on Milestone 1's 20 × 12 island, as a save code: no `world`, old coordinates. */
function oldCode(code) {
  const zlib = require('zlib');
  const d = JSON.parse(zlib.inflateRawSync(Buffer.from(code, 'base64url')).toString('utf8'));
  d.seq += 2000;
  d.ruler.realm = 'Oldwood';
  delete d.realm.world;
  d.realm.towns = d.realm.towns.map((t) => ({ ...t, x: 9, y: 6 }));
  Object.assign(d.realm, { hero: { x: 11, y: 7 }, claimed: [], explored: 'A'.repeat(40), report: 'done', harvest: 'done' });
  d.realm.monsters = [{ id: 1, kind: 'lair', unit: 'golem', count: 3, x: 3, y: 3 }, { id: 2, kind: 'wanderer', unit: 'wolf', count: 4, x: 15, y: 8 }];
  return zlib.deflateRawSync(Buffer.from(JSON.stringify(d), 'utf8')).toString('base64url');
}

async function firstWeek(f, page, student) {
  await f.click('text=Go to the map');
  await f.waitForSelector('.play.island');
  let r = await realmNow(f);
  ok('map: day 1 opens on the map, with the Seedling, 6 gold and fog', r.day === 1 && !!r.seedling && copper(r) === 600 && (await f.$$('.hex.walk')).length > 0 && (await text(f)).includes('Walk your Seedling'));
  const box = await f.$eval('.map', (svg) => ({ vb: svg.getAttribute('viewBox').split(' ').map(Number), hexes: svg.querySelectorAll('.hex').length, fog: svg.querySelectorAll('g[aria-hidden]').length }));
  ok('map: a big map (144 × 144), zoomed in, with only the part near the view drawn', box.vb[2] < 600 && box.hexes + box.fog < 900 && box.hexes + box.fog > 100 && (await f.$$('.minimap')).length === 1, JSON.stringify(box));
  ok('map: day 1 brings no event and no report (events start on day 2)', (await f.$$('.eventbtn')).length === 0 && !(await text(f)).includes('Report'));
  await musicIs(f, 'map', 'the island plays the forest');
  await step(f, page, '09-island');

  await mapControls(f, page);

  // keyboard: Enter on a hex looks; Enter again walks there (a 1-move hex with forest next to it, for a lumber camp)
  const moves = r.movesLeft;
  const tiles = await f.evaluate(() => window.__VERDE_TEST.tiles);
  const siteSet = new Set((await f.evaluate(() => window.__VERDE_TEST.sites)).map((x) => x.y * COLS + x.x));
  const firstStep = (await walkHexes(f)).filter(([i, c]) => c === 1 && !siteSet.has(i) && ['grass', 'sand'].includes(tiles[i]) && hexNeighbors(i).some((n) => tiles[n] === 'forest'));
  ok('map: a meadow next to forest is one move away', firstStep.length > 0);
  const [target, cost] = firstStep[0];
  await f.focus(`.hex.walk[data-i="${target}"]`);
  await page.keyboard.press('Enter');
  ok('map: Enter on a hex shows what is there, and keeps focus', (await text(f)).includes('can walk here') && (await f.evaluate(() => document.activeElement.getAttribute('data-i'))) === String(target));
  await page.keyboard.press('Enter');
  r = await realmNow(f);
  ok('map: Enter again walks the Seedling there and spends its moves', r.seedling.x === target % COLS && r.seedling.y === Math.floor(target / COLS) && r.movesLeft < moves);
  ok('map: the walk costs what the hex showed', r.movesLeft === moves - cost);
  const another = (await walkHexes(f))[0];
  if (another) {
    const left = r.movesLeft;
    await clickAt(f, page, `.hex.walk[data-i="${another[0]}"]`);
    ok('map: one tap on a hex looks without walking', (await realmNow(f)).movesLeft === left && (await text(f)).includes('can walk here'));
    await clickAt(f, page, `[data-i="${target}"]`);
  }
  ok('map: the Seedling’s spot shows what a town there could build', /✓ Forest, for a Lumber Camp/.test(await text(f)) && (await text(f)).includes('Plant a town here'));
  await step(f, page, '10-site');

  await f.click('text=Plant a town here');
  await f.fill('#f-town', rot13('Shpxl'));
  ok('founding: a rude town name is turned away, kindly', (await text(f)).includes('Let’s choose a different name') && await f.$eval('.naming .go', (b) => b.disabled));
  await f.fill('#f-town', 'Clover Hollow');
  await step(f, page, '11-naming');
  await f.click('text=Plant it');
  await f.waitForSelector('.play.town');
  await page.waitForTimeout(1200);
  const said = await f.evaluate(() => window.__said);
  ok('founding: the queen plants the town in her own voice', said.some((s) => s.text.includes('I plant the town of Clover Hollow') && /tpc-network/.test(s.voice)), JSON.stringify(said.slice(-2)));
  r = await realmNow(f);
  ok('town: planted with 5 citizens (Beloved) and only a Town Hall; the ruler steps out with 8 moves', r.towns.length === 1 && r.towns[0].citizens === 5 && r.towns[0].built.join() === 'hall' && r.seedling === null && r.hero && r.movesLeft === 8);
  {
    const fr = await f.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), a = r('#frame'), b = r('#stage'); return { fits: a.left >= -1 && a.top >= -1 && a.right <= innerWidth + 1 && a.bottom <= innerHeight + 1, round: a.left < b.left && a.right > b.right && a.top < b.top && a.bottom > b.bottom, through: getComputedStyle(document.getElementById('frame')).pointerEvents, loaded: document.getElementById('frame').naturalWidth }; });
    ok('frame: Sean’s gold-and-ivy frame goes round the whole game, inside the window, and taps pass through it [Sean 12/21]', fr.fits && fr.round && fr.through === 'none' && fr.loaded > 2000, JSON.stringify(fr));
  }
  ok('town: six empty lots wait to be built on the open lawn, the Drone Nest’s and the Dance Floor’s too [Sean 12/21]', (await f.$$('.plotbtn')).length === 6 && (await text(f)).includes('＋ 🎭 Dance Floor') && (await text(f)).includes('Town Hall') && (await text(f)).includes('＋ 🐝 Drone Nest'));
  {
    const scene = await f.evaluate(() => ({ hall: !!document.querySelector('.townscene [data-built="hall"] image'), homes: document.querySelectorAll('.townscene .home image').length,
      edges: [...document.querySelectorAll('.townscene image.edge')].map((e) => e.dataset.edge) }));
    const near = await f.evaluate(() => window.__VERDE_TEST.townEdges);
    ok('town: Sean’s painted Town Hall and cottages stand in the Hive town (5 citizens: two homes) [Sean 12/19]', scene.hall && scene.homes === 2, JSON.stringify(scene));
    ok('town: students build the Drone Nest, so a new town has none [Sean 12/21]', !(await f.$('.townscene [data-built="dwelling"]')) && !(await f.$('.nest')) && r.towns[0].recruits === 0);
    ok('town: what lies beyond the town is laid over the horizon, as the town’s neighbors are', JSON.stringify(scene.edges) === JSON.stringify(near), JSON.stringify({ scene: scene.edges, near }));
  }
  await step(f, page, '12-town');
  await musicIs(f, 'hive', 'a Hive town plays Town Theme');
  await f.click('[aria-label="Read about the town"]');
  await f.waitForFunction(() => (window.__VERDE_TEST.music || {}).volume <= 0.13, null, { timeout: 3000 }).catch(() => undefined);
  ok('music: it dips while words are read aloud', (await musicNow(f)).volume <= 0.13, JSON.stringify(await musicNow(f)));
  await f.waitForFunction(() => (window.__VERDE_TEST.music || {}).volume >= 0.39, null, { timeout: 15000 }).catch(() => undefined);
  ok('music: it comes back up when the reading ends', (await musicNow(f)).volume >= 0.39, JSON.stringify(await musicNow(f)));
  // 🎵 opens the music and voice controls [Sean 12/18: on by default at low volume, with both volumes for students to change]
  await f.click('.musicbtn');
  await f.waitForSelector('.soundpop input[aria-label="Music volume"]');
  ok('music: 🎵 opens the controls, starting with music on at 40% and the reading voice at 100%',
    (await f.$eval('.soundpop input[aria-label="Music volume"]', (e) => e.value)) === '40' && (await f.$eval('.soundpop input[aria-label="Reading voice volume"]', (e) => e.value)) === '100' && !!(await f.$('.soundpop .speak')));
  await step(f, page, '12b-music-voice');
  await f.click('.soundpop button:has-text("Off")');
  await f.waitForFunction(() => !(window.__VERDE_TEST.music || {}).playing, null, { timeout: 4000 }).catch(() => undefined);
  ok('music: Off stops it, and the choice is kept on this Chromebook', !(await musicNow(f)).playing && (await f.evaluate(() => localStorage.getItem('verde-music'))) === 'off' && !!(await f.$('.musicbtn.off')));
  await f.click('.soundpop button:has-text("On")');
  await musicIs(f, 'hive', 'On brings it back');
  const slide = (label, v) => f.$eval(`.soundpop input[aria-label="${label}"]`, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
  await slide('Music volume', '20');
  await f.waitForFunction(() => Math.abs((window.__VERDE_TEST.music || {}).volume - 0.2) < 0.02, null, { timeout: 3000 }).catch(() => undefined);
  ok('music: the music volume slider sets the music’s volume, kept on this Chromebook', Math.abs((await musicNow(f)).volume - 0.2) < 0.02 && (await f.evaluate(() => localStorage.getItem('verde-music-volume'))) === '0.2', JSON.stringify(await musicNow(f)));
  await slide('Reading voice volume', '60');
  await f.waitForFunction(() => window.__said.at(-1).text.includes('how loud the reading voice is'), null, { timeout: 3000 }).catch(() => undefined);
  ok('voice: the reading voice volume slider sets how loud read-aloud is, and lets you hear it', (await f.evaluate(() => window.__said.at(-1))).volume === 0.6);
  await slide('Music volume', '40');
  await f.click('.soundpop [aria-label="Close"]');
  ok('music: ✕ closes the controls', !(await f.$('.soundpop')));

  // Build a farm: the foundation comes first
  await f.click('.goyard');
  await f.waitForSelector('.bcards');
  ok('yard: each building says the work it needs and about how long the town takes', (await text(f)).includes('Needs 7 work, at 5 a day: 5 + 2 = 7, so 2 days.') && (await text(f)).includes('A right foundation starts with 5 done: 5 + 2 = 7, so 1 day.'));
  ok('yard: six buildings, each with what it costs and what paying leaves', (await f.$$('.bcards.five .bcard')).length === 6 && (await text(f)).includes('6 − 2.5 = 3.5 gold left') && (await text(f)).includes('8 − 3 = 5 more wood') && (await text(f)).includes('Trains Drone Fighters'));
  await step(f, page, '13-yard');
  await f.click('.bcard >> nth=0 >> button:has-text("Build")');
  await f.waitForSelector('.cardwrap2');
  ok('foundation: Cornelius brings an area problem for the farm', (await text(f)).includes('foundation') && (await f.evaluate(() => window.__VERDE_TEST.problem.skill)) === 'mulw');
  const opens = await settle(f, page, ['right'], '13b-foundation');
  ok('foundation: right on the first try opens the farm a day sooner (day 2)', String(opens).includes('opens on day 2'), opens);
  await f.waitForSelector('.play.town');
  r = await realmNow(f);
  ok('yard: a farm costs exactly 2.5 gold and 2 wood, and goes up as scaffolding', copper(r) === 350 && r.wood === 1 && r.works.length === 1 && /Farm opens day 2\s*5 of 7 work · 71%/.test(await text(f)));
  ok('progress: the bar behind the farm’s tag is filled to the work done (5 of 7)', r.works[0].done === '5/1' && (await f.$eval('.tag.going .fill', (e) => e.style.width)) === '71%');
  await page.waitForTimeout(1700);
  ok('reveal: on the day it starts, the foundation’s head start shows: Sean’s painted farm rises from its foundation to nearly done (5 of 7 work)', (await stageShown(f, 'farm')) === '3', await stageShown(f, 'farm'));
  await step(f, page, '13c-scaffold');
  await f.click('.goyard');
  ok('yard: each town builds one at a time', (await text(f)).includes('Each town builds one at a time') && (await text(f)).includes('Being built: 71% done.'));
  await f.click('.gotown');
  ok('town: the treasury shows gold and silver, and no copper when there’s none [Sean 12/30]', /3\s*gold\s*S?\s*5\s*silver\s*Treasury/.test((await f.$eval('.treasury', (e) => e.innerText)).replace(/\n/g, ' ')) && !(await f.$('.coinchip.copper, .coinchip.platinum')), JSON.stringify(await f.evaluate(() => window.__VERDE_TEST.hudFit)));
  ok('town: its title follows its citizens [Sean 12/19]: a new town is a Hamlet', (await f.$eval('.titlechip', (e) => e.textContent)) === '🛖 Hamlet');
  let gold = 350;

  let paid;

  // The ruler walks toward a resource spot each day until one is claimed.
  let claimed = false;
  const claimDay = async (day) => {
    if (claimed) return;
    if (await heroDay(f, page)) {
      ok('claim: Rusty brings a problem when the ruler steps onto a spot', (await text(f)).includes('Claiming the') && (await text(f)).includes('Rusty'));
      const before = await realmNow(f);
      const line = await settle(f, page, ['right'], `16b-claim-day${day}`);
      const after = await realmNow(f);
      const kind = (await f.evaluate(() => window.__VERDE_TEST.sites)).find((x) => after.hero.x === x.x && after.hero.y === x.y).kind;
      const [key, bonus] = kind === 'sawmill' ? ['wood', 2] : ['stone', 2];
      ok('claim: the spot is the realm’s, with its bonus for a right answer', after.claimed.length === 1 && after[key] - before[key] === bonus && String(line).includes('is yours'), `${line}`);
      await f.waitForSelector('.play.island');
      await step(f, page, `16c-claimed`);
      claimed = true;
    }
    await f.click('button:has-text("Town")').catch(() => {});
  };
  await claimDay(1);

  // Events [Sean 12/18: they replace the morning report]. The plan is set in __VERDE_TEST.eventPlan.
  const plans = { 2: ['wrong', 'wrong'], 3: ['wrong', 'right'], 4: ['help', 'right'] };
  for (let day = 2; day <= 6; day++) {
    const before = await realmNow(f);
    if (day === 3) ok('events: tomorrow’s pictures load ahead of End Day, from the commit that holds them', ['trickster-1', 'trickster-2'].every((n) => eventUrls.some((u) => u.endsWith(`@${EVENTS_REF}/play/events/${n}.avif`))), eventUrls.join(' '));
    await f.click('button:has-text("End Day")');
    if (day === 6) {
      await f.waitForSelector('.play.town, .play.island');
      r = await realmNow(f);
      const soaked = Number(((await text(f)).match(/It soaked (\d+) wood/) || [])[1]);
      ok('day 6: with no event, the morning news comes in a panel, and the storm put off yesterday struck at End Day',
        !r.event && !!(await f.$('.newsnote')) && soaked === Math.min(4, before.wood) && r.news[0].startsWith('The storm hit while you were busy'), `${before.wood} wood, soaked ${soaked}`);
      ok('training: the Drone Fighter is ready in the garrison the next morning, and the news shows its work', r.towns[0].garrison[0]?.unit === 'drone' && r.towns[0].garrison[0].count === 1 && !r.towns[0].training && r.news.includes('🐝 A Drone Fighter is ready in Clover Hollow’s garrison: 0 + 4 = 4 of 4 work.'), JSON.stringify(r.news));
      await step(f, page, '15f-day6-news');
      await f.click('.newsnote .close');
      ok('day 6: ✕ closes the news', !(await f.$('.newsnote')));
      await claimDay(day);
      continue;
    }
    await meet(f, page, `15-day${day}`, ['bumper', 'trickster', 'caravan', 'storm'][day - 2], ['A bumper harvest', 'A toll-road trickster', 'A traveling caravan', 'A storm rolls in'][day - 2]);
    r = await realmNow(f);
    if (day === 2) {
      ok('day 2: the farm is finished, and the event comes first', r.day === 2 && r.news.includes('🔨 The farm in Clover Hollow: 5 + 2 = 7 of 7 work. It’s finished!') && r.food === '37/2' && r.towns[0].built.includes('farm'), r.food); // 23 - 8 eaten (5 citizens, 3 soldiers) + 3.5 made
      ok('event: the first one comes on day 2, a good one, with its stakes', (await text(f)).includes('A bumper harvest') && (await f.$eval('.card .story', (e) => e.textContent)) === 'Get it right for the whole prize: 10 food.' && r.event.id === 'bumper');
    }
    if (day === 5) {
      ok('event: a bad one says what it costs, and that putting it off lets it strike', (await text(f)).includes('A storm rolls in') && (await f.$eval('.card .story', (e) => e.textContent)) === 'Get it right: nothing is lost, and you get 6 wood. Miss twice, and you lose 4 wood. Put it off, and it strikes at End Day.');
      await settle(f, page, ['later'], '15-day5');
      await f.waitForSelector('.play.town');
      ok('event: "Not now" leaves it behind a button, and the tip warns it strikes at End Day',
        (await realmNow(f)).event.state === 'later' && (await f.$$('.eventbtn')).length === 1 && (await text(f)).includes('It strikes at End Day unless you face it first') && (await text(f)).includes('Strikes tonight') && (await text(f)).includes('It strikes first!'));
      await step(f, page, '15e-event-waiting');
      gold -= await firstDrone(f, page);
      await claimDay(day);
      continue;
    }
    const atCard = await realmNow(f); // the day's goods came in at End Day; the event's come now
    if (day === 3) { // a miss stays with its card: leaving and coming back isn't a new first try (M2k)
      if (await f.$('.example')) await f.click('.example .go');
      const p = await f.evaluate(() => window.__VERDE_TEST.problem), w = p.choices.findIndex((c) => !c.correct);
      await pinFirst(f, page, '15b-day3');
      if (p.entry === 'choice') await f.click(`.choice >> nth=${w}`); else { await putAnswer(f, p, p.choices[w].label); await f.click('button:has-text("Check")'); }
      await f.waitForSelector('.feedback .miss');
      await f.click('.cardwrap2 button:visible:has-text("Not now")');
      await f.click('.eventbtn');
      await f.waitForSelector('.cardwrap2');
      ok('event: its picture opens it once; coming back goes straight to the problem', !(await f.$('.evopen')));
      if (await f.$('.example')) await f.click('.example .go');
      const again = await f.evaluate(() => window.__VERDE_TEST.problem);
      ok('event: leaving after a miss and coming back brings the same problem, with the miss still there', again.ask === p.ask && (await f.$eval('.feedback', (e) => e.innerText)).includes('One more try'), `${p.ask} / ${again.ask}`);
      await step(f, page, '15c-back-on-a-card');
      plans[3] = ['right'];
    }
    if (await f.$('.example')) { // the event's own problem waits behind the worked example
      const words = await wordsNow(f), p = await f.evaluate(() => window.__VERDE_TEST.problem);
      ok(`day ${day}: the event has its own words for a ${p.skill} problem [Sean 12/22]`, !!words && !!(words.ask || words.story), JSON.stringify(words));
    } else {
      const words = await wordsNow(f), p = await f.evaluate(() => window.__VERDE_TEST.problem), shown = await f.$eval('.card .main', (e) => e.innerText.replace(/\s+/g, ' '));
      const plain = (x) => x.replace(/\d+\/\d+/g, '').replace(/\s+/g, ' ').slice(0, 25); // fractions are stacked on screen
      ok(`day ${day}: the event asks about what’s happening, and a computing problem hides its bare numbers until help or a miss [Sean 12/22]`,
        !!words && shown.includes(plain(words.ask || words.story)) && (!words.ask || day === 3 || !shown.includes(p.ask.replace(' = ?', ''))), JSON.stringify([words, p.ask]));
    }
    // Enter needs a typed problem; a choice problem is answered by tapping instead.
    const line = await settle(f, page, plans[day], `15-day${day}`);
    const after = await realmNow(f);
    if (day === 2) ok('event: two misses on a good event still bring a quarter of the prize (2.5 of 10 food)', String(line).includes('You got 2.5 food') && after.food === '21/1', `${line} ${after.food}`);
    if (day === 3) {
      ok('event: right on a second try loses only a quarter (0.37 of 1.5 gold, kept to copper)', copper(before) - copper(after) === 37 && String(line).includes('Pip got away with 0.37 gold') && String(line).includes('3.5 − 0.37 = 3.13 gold'), `${line}`);
      gold -= 37;
    }
    if (day === 4) ok('event: right after 💡 help wins the whole prize', after.wood - atCard.wood === 8 && after.stone - atCard.stone === 5 && String(line).includes('8 wood and 5 stone'), `${line}`);
    if (day === 2 || day === 4) {
      await f.waitForSelector('.play.town, .play.island');
      ok(`day ${day}: after the event, the morning news waits in its panel`, (await f.$$('.newsnote')).length === 1 && /🍞 Food: [\d.]+ \+ [\d.]+ made − 8 eaten = [\d.]+\./.test(await f.$eval('.newsnote', (e) => e.innerText)));
      if (day === 4) await step(f, page, '15d-news-after-event');
    }
    await f.waitForSelector('.play.town, .play.island');
    if (day === 2) {
      if (await f.$('.play.island')) await f.click('button:has-text("Town")');
      await f.waitForFunction(() => /is finished!/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 8000 });
      const opened = await realmNow(f);
      ok('reveal: the farm fills in, a horn toots, and a message says it’s done', (await f.evaluate(() => window.__VERDE_TEST.sounds)).includes('horn')
        && opened.opened.length === 0 && (await stageShown(f, 'farm')) === '4');
      await step(f, page, '15b-farm-opens');
      await page.reload();
      f = await game(page);
      await f.waitForSelector('.realm');
      await f.click('.realm .go');
      await f.waitForSelector('.play.town');
      await page.waitForTimeout(2500);
      ok('reveal: the horn plays once, not again after reopening', !(await text(f)).includes('is finished!') && (await f.$$('[data-b="farm"]')).length === 0);
      ok('town: the finished farm stands painted on its lot [Sean 12/21]', !!(await f.$('.townscene [data-built="farm"].bldpic image')));
      await farmers(f, page);
    }
    if (day === 4) gold -= await buildNest(f, page);
    await claimDay(day);
  }
  ok('days 1-6: the ruler claimed a resource spot', claimed);
  ok('day 6: the treasury is exactly right, to the copper', copper(await realmNow(f)) === gold, `${copper(await realmNow(f))} vs ${gold}`);
  await saved(f);
  const seq6 = JSON.parse(student.data['v1:realm-1:meta']).seq;

  // day 7: Harvest Day
  await f.click('button:has-text("End Day")');
  await f.waitForSelector('.cardwrap2');
  ok('Harvest Day: taxes come before the day’s event', (await text(f)).includes('Harvest Day') && (await text(f)).includes('tax') && (await realmNow(f)).event.id === 'chekhovsky');
  const tax = await f.evaluate(() => window.__VERDE_TEST.problem);
  r = await realmNow(f);
  const [lo, hi] = [r.towns[0].citizens * 0.8 * 0.8, r.towns[0].citizens * 0.8 * 1.2];
  const [tn, td] = tax.answer.value.split('/').map(Number);
  ok('Harvest Day: the taxes land in the realm’s band', tn / td >= lo - 1e-9 && tn / td <= hi + 1e-9, `${tax.answer.display} for ${r.towns[0].citizens} citizens`);
  paid = await settle(f, page, ['enter'], '16-taxes'); // a typed problem every time: the Enter key's check
  ok('Harvest Day: right on the first try brings in the whole tax', paid === Math.floor((tn * 100) / td), `${paid} for ${tax.answer.display}`);
  gold += paid;
  await f.waitForSelector('.play.harvest');
  ok('Harvest Day: a well-fed town grows', (await text(f)).includes('Clover Hollow grew: 5 + 1 = 6 citizens.') && (await text(f)).includes('Green Thumb'));
  await step(f, page, '17-harvest');
  await f.click('button:has-text("Continue")');
  // Old Man Chekhovsky: the one reading question (KY RL.5.1). Wrong once, then right.
  await meet(f, page, 'Chekhovsky', 'chekhovsky', 'Old Man Chekhovsky');
  await f.waitForSelector('.readcard');
  ok('Chekhovsky: a story, an inference, and four sentences quoted from the story', (await text(f)).includes('Old Man Chekhovsky') && (await text(f)).includes('Inference:') && (await f.$$('.choice.quote')).length === 4);
  await step(f, page, '18-chekhovsky');
  const rd = await f.evaluate(() => window.__VERDE_TEST.reading);
  const wrongAt = rd.order.findIndex((k) => k !== rd.right), rightAt = rd.order.indexOf(rd.right);
  await f.click(`.choice.quote >> nth=${wrongAt}`);
  ok('Chekhovsky: a wrong sentence says what it shows instead, and asks for one more try', (await text(f)).includes('Try once more') && await f.$eval(`.choice.quote >> nth=${wrongAt}`, (b) => b.disabled));
  await step(f, page, '18b-chekhovsky-miss');
  const goldBefore = copper(await realmNow(f));
  await f.click(`.choice.quote >> nth=${rightAt}`);
  await f.waitForSelector('.readcard .result .ok');
  r = await realmNow(f);
  ok('Chekhovsky: right on the second try: three quarters of 3 gold, and the proof lights up in the story', copper(r) - goldBefore === 225 && (await f.$$('.passage .sent.proof')).length === 1 && JSON.stringify(r.reading) === '[0,1,0,0]' && r.eventLog.read.length === 1, `${copper(r) - goldBefore} ${JSON.stringify(r.reading)} ${r.eventLog.read}`);
  await step(f, page, '18c-chekhovsky-right');
  gold += 225;
  await page.waitForTimeout(400);
  await f.click('button:has-text("Continue")');
  await f.waitForFunction(() => document.querySelector('.evend .evpic img')?.src.endsWith('chekhovsky-2.avif'));
  ok('Chekhovsky: after the proof, his visit ends on its second picture, whole, with what he left below', (await text(f)).includes('left 2.25 gold on the bench') && (await artClear(f)).length === 0, (await text(f)).slice(0, 200));
  await step(f, page, '18d-chekhovsky-end');
  await page.waitForTimeout(400);
  await f.click('.evend .go');
  await f.waitForSelector('.play.town, .play.island');
  r = await realmNow(f);
  ok('day 7: the treasury is exactly right after the harvest', copper(r) === gold && r.towns[0].citizens === 6, `${copper(r)} vs ${gold}`);
  const moves7 = Object.values(r.skills).reduce((n, s) => n + s.history.length, 0);
  console.log('     skills practiced:', Object.entries(r.skills).map(([k, v]) => `${k}×${v.history.length}`).join(' '));
  ok('day 7: the ladder kept every math move (two foundations, the claim, three events, taxes; reading is counted apart)', moves7 === 7, moves7);

  // Hank's caravan comes on Harvest Day
  if (await f.$('.play.island')) await f.click('button:has-text("Town")');
  ok('market: Hank’s caravan is in town on Harvest Day', (await text(f)).includes('Hank’s caravan is here'));
  await f.click('.gomarket');
  await f.waitForSelector('.bcards.three');
  ok('market: the caravan has a card for each good, buys wood and stone as well as selling them [Sean 12/22], and says Hank isn’t always right', (await f.$$('.bcards.three .bcard')).length === 3 && (await f.$$eval('[data-trade]', (b) => b.map((x) => x.dataset.trade).join(' '))) === 'wood sell-wood stone sell-stone food' && (await text(f)).includes('isn’t always right'));
  ok('market: a trade the stores can’t cover says what they hold', /Hank wants 4 stone\. The stores have \d+\./.test(await f.$eval('.bcard >> nth=1', (e) => e.innerText)) || (await realmNow(f)).stone >= 4, await f.$eval('.bcard >> nth=1', (e) => e.innerText));
  await step(f, page, '20-market');
  let before = await realmNow(f);
  const asks = Object.values(before.traded.asks);
  ok('market: the three trades ask for three different skills [Sean 12/21]', new Set(asks).size === 3 && asks.every((x) => ['cmp', 'p10', 'pv', 'addsub', 'read', 'round'].includes(x)), JSON.stringify(before.traded));
  await f.click('[data-trade="food"]');
  await f.waitForSelector('.cardwrap2');
  let order = await f.evaluate(() => window.__VERDE_TEST.order);
  const cents = (q) => { const [n, d] = q.split('/').map(Number); return (n * 100) / d; };
  ok('market: the order asks its skill, for a fair price of 1.something gold, to the copper', order.skill === before.traded.asks.food && (await f.evaluate(() => window.__VERDE_TEST.problem)).skill === order.skill && cents(order.fair) >= 100 && cents(order.fair) < 200 && Number.isInteger(cents(order.fair)), JSON.stringify(order));
  await settle(f, page, ['right'], '21-sell-food');
  let after = await realmNow(f);
  const best = cents(order.fair);
  const foodN = (x) => { const [n, d] = x.food.split('/').map(Number); return n / d; };
  ok('market: selling food for a right answer pays exactly the fair price', copper(after) - copper(before) === best && foodN(after) === foodN(before) - 6, `${copper(after) - copper(before)} vs ${best}`);
  gold += best;
  before = after;
  await f.click('[data-trade="wood"]');
  await f.waitForSelector('.cardwrap2');
  order = await f.evaluate(() => window.__VERDE_TEST.order);
  const missedLine = String(await settle(f, page, ['wrong', 'wrong'], '22-buy-wood-missed'));
  ok('market: after two misses, Hank does the counting, and the card shows what he kept', order.skill === 'cmp' || (missedLine.includes('Hank did the counting') && missedLine.includes('+ 0.25 =')), missedLine);
  after = await realmNow(f);
  const dear = cents(order.hanks);
  ok('market: after two misses the trade still happens, at Hank’s price', copper(before) - copper(after) === dear && after.wood === before.wood + 4, `${copper(before) - copper(after)} vs ${dear}`);
  gold -= dear;
  ok('market: each trade happens once a day', (await text(f)).includes('Traded today') && (await f.$$('.bcard.built')).length === 2);
  ok('market: the treasury is still exact', copper(after) === gold, `${copper(after)} vs ${gold}`);
  const tallied = Object.values(after.tally).flat(2).reduce((a, b) => a + b, 0);
  ok('tally: every math move of the week is counted for the teacher view (7 + 2 trades)', tallied === 9, tallied);
  await f.click('.gotown');
  await saved(f);
  ok('End Day: the account got the realm', JSON.parse(student.data['v1:realm-1:meta']).seq > seq6);
  if (await f.$('.play.island')) await f.click('button:has-text("Town")');
  await step(f, page, '19-town-day7');
  await growthAndTeacher(f, page);

  await f.click('[aria-label="Save and go to the title"]');
  return f; // the test reloads the page partway, so the caller gets the new game frame
}

/* ---- the Drone Nest, built by the student, and its first Drone Fighter [Sean 12/21] */
async function buildNest(f, page) {
  if (await f.$('.play.island')) await f.click('button:has-text("Town")');
  await f.waitForSelector('.play.town');
  for (const c of await f.$$('.notestack .close')) await c.click().catch(() => undefined);
  await f.click('.gotroops');
  await f.waitForSelector('.play.troops');
  ok('troops: with no Drone Nest yet, the card says to build one, and its button goes to the Yard', (await text(f)).includes('Build a Drone Nest, and Clover Hollow can train Drone Fighters.'));
  await step(f, page, '15j-no-nest');
  await f.click('.trainbtn');
  await f.waitForSelector('.bcards.five');
  const before = await realmNow(f);
  await f.click('.bcard:has-text("Drone Nest") button:has-text("Build")');
  const line = await settle(f, page, ['right'], '15k-nest-foundation');
  await f.waitForSelector('.play.town');
  const r = await realmNow(f);
  ok('nest: a right foundation, 4 of its 6 work done, opens it tomorrow; the receipt shows every sum', String(line).includes('4 + 2 = 6') && String(line).includes('opens on day 5') && /3\.13 − 0\.75 = 2\.38 gold/.test(String(line)), String(line));
  ok('nest: it costs exactly 0.75 gold and 1 wood, and goes up in stages like the other buildings', copper(before) - copper(r) === 75 && before.wood - r.wood === 1 && r.works[0].id === 'dwelling' && !!(await f.$('.townscene [data-b="dwelling"] .stg')));
  await page.waitForTimeout(1700);
  await step(f, page, '15l-nest-going-up');
  return 75;
}
async function firstDrone(f, page) {
  await f.waitForFunction(() => /The drone nest in Clover Hollow is finished! 3 recruits moved in\./.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 8000 }).catch(() => undefined);
  let r = await realmNow(f);
  ok('nest: it opens with the horn, and 3 recruits move in', r.towns[0].built.includes('dwelling') && r.towns[0].recruits === 3 && !!(await f.$('.nest')), JSON.stringify(r.towns[0].built));
  for (const c of await f.$$('.notestack .close')) await c.click().catch(() => undefined);
  await f.click('.nest');
  await f.waitForSelector('.trainbtn');
  ok('training: one Drone Fighter takes 4 work, a day in this town [Sean 12/21]', (await text(f)).includes('1 × 4 = 4 work: ready day 6'), (await f.$eval('.traincard', (e) => e.innerText)));
  await f.click('.trainbtn');
  await f.waitForSelector('.trainstrip');
  await step(f, page, '15m-first-drone');
  await f.click('.gotown');
  await f.waitForSelector('.play.town');
  ok('training: the nest’s tag shows the unit in training, the way a building shows its work', /Drone Nest\s*0 of 4 work · ready day 6/.test(await f.$eval('.nest.going', (e) => e.innerText)), await f.$eval('.nest', (e) => e.innerText));
  await step(f, page, '15n-training-tag');
  return 125;
}

/* ---- citizens' jobs, food and work (M1i) */
const trendText = (f) => f.$eval('.good .trend', (e) => e.textContent);
async function farmers(f, page) {
  ok('food: before any farmers, the top bar shows the town eating more than it makes', (await trendText(f)) === 'food ▼ 4.5 a day'); // five citizens and the ruler's first three soldiers (M5h)
  ok('jobs: every citizen stands in town as a button', (await f.$$('.folk')).length === 5 && (await f.$$('.folk.farmer')).length === 0);
  await f.click('.folk >> nth=0');
  await f.waitForSelector('.folk.farmer');
  await f.click('.folk:not(.farmer) >> nth=0');
  await f.waitForFunction(() => document.querySelectorAll('.folk.farmer').length === 2);
  const r = await realmNow(f);
  ok('jobs: tapping two workers makes two farmers, in straw hats', r.towns[0].jobs.farmer === 2 && (await f.$$('.folk.farmer')).length >= 2 && await dressed(f, 'farmer', '#a8743c'));
  ok('food: each farmer turns the top bar’s arrow: 4.5 a day less is 1.5 less with two of them', (await trendText(f)) === 'food ▼ 1.5 a day');
  const t = await text(f);
  ok('jobs: the town shows its jobs, its food and its work', /👷 3\s*workers/.test(t) && /2\s*farmers/.test(t) && /3 × 0\.5\s*\+\s*👒 2 × 2\s*\+\s*🏛️ 1 = 6\.5 food made/.test(t) && /3 × 1\s*\+\s*👒 2 × 0\.5 = 4 work a day/.test(t) && /5 × 1 eaten/.test(t), t.slice(0, 400));
  ok('jobs: the sums change on their own, so no message covers the town', !(await f.$('.toast')));
  await step(f, page, '15c-farmers');
  // Tap a number to see what adds to it and what drains it [Sean 12/21, 10:16 PM]
  const panel = () => f.$eval('.details', (e) => e.textContent);
  await f.click('.good >> nth=0');
  await f.waitForSelector('.details');
  ok('details: tapping 🍞 shows what adds (workers, farmers, the Town Hall) and what drains (citizens), and what it comes to',
    (await panel()).includes('👷 3 workers × 0.5= 1.5') && (await panel()).includes('👒 2 farmers × 2= 4') && (await panel()).includes('👥 5 citizens × 1= 5') && (await panel()).includes('🛡️ 3 soldiers × 1= 3') && /8 − 6\.5 = 1\.5/.test(await panel()), await panel());
  await step(f, page, '15g-food-details');
  await f.click('.dtab:has-text("Mana")');
  ok('details: the tabs go from one number to the next', (await panel()).includes('of 20 Power') && (await f.$eval('.dtab.on', (e) => e.textContent)) === '🔮 Mana');
  await step(f, page, '15h-mana-details');
  await f.click('.details .close');
  await f.click('.treasury');
  await f.waitForSelector('.details');
  ok('details: the treasury opens the gold, coin by coin', (await panel()).includes('The coins: 🪙 3 × 1 + ⚪ 5 × 0.1 = 3.5.'), await panel());
  await f.click('.treasury');
  ok('details: tapping the same number again closes it', !(await f.$('.details')));
  await f.click('.workdone');
  await f.waitForSelector('.details');
  ok('details: a town’s work shows who does it and where tonight’s goes', (await panel()).includes('Work in Clover Hollow: 4') && (await panel()).includes('With nothing to do'), await panel());
  await step(f, page, '15i-work-details');
  await f.click('.details .close');
  await f.click('[aria-label="Make a farmer a worker"]');
  await f.waitForFunction(() => document.querySelectorAll('.folk.farmer').length === 1);
  await f.click('[aria-label="Make a worker a farmer"]');
  await f.waitForFunction(() => document.querySelectorAll('.folk.farmer').length === 2);
  ok('jobs: the buttons in the town panel change jobs too', (await realmNow(f)).towns[0].jobs.farmer === 2);
}

/* ---- wanderers and lairs (M1k): recruits, Rusty's scouting call, a receipt */
async function armyAndMonsters(g, p3, near) {
  let rr = await realmNow(g);
  // M1q [Sean 12/19]: stacks in slots, a garrison in each town, hiring on its own screen
  ok('troops: an old army is in slots now: Bee Guards became Drone Fighters', JSON.stringify(rr.army[0]) === JSON.stringify({ unit: 'drone', count: 5 }));
  ok('troops: the town panel has a Troops button, and says the ruler is here', !!(await g.$('.gotroops')) && (await g.$eval('.garrison', (e) => e.textContent)).includes('ruler here'));
  ok('troops: a town from an older save keeps the Drone Nest it came with', rr.towns[0].built.includes('dwelling') && !!(await g.$('.townscene [data-built="dwelling"].bldpic image')) && (await g.$eval('.nest', (e) => e.textContent)) === '🐝 Drone Nest');
  await g.click('.nest'); // the Drone Nest opens the troops screen too [Sean 12/21]
  await g.waitForSelector('.play.troops');
  const tx = () => g.$eval('.troopsbox', (e) => e.innerText);
  ok('troops: the training card shows the Drone Fighter, what it does and costs, with its painted picture [Sean 12/19]', (await tx()).includes('The Drone Nest') && (await tx()).includes('Flies over anything') && (await tx()).includes('spear') && (await g.$eval('.trainpic img', (i) => i.src.startsWith('blob:') && i.naturalWidth > 0)));
  ok('troops: the garrison and the army are rows of 7 slots; the army has the 5 Drone Fighters', (await g.$$('.slotrow')).length === 2 && (await g.$$('.tslot')).length === 14 && (await g.$eval('.slotrow >> nth=1', (e) => e.querySelector('.cnt').textContent)) === '5');
  const goldBefore = copper(rr), recruits0 = rr.towns[0].recruits;
  await g.click('[aria-label="Train one more"]');
  await g.waitForFunction(() => /2 × 1\.25 = 2\.50 gold/.test(document.querySelector('.troopsbox').textContent));
  ok('troops: training 2 shows the cost and the work, worked out, and the mornings they’ll be ready [Sean 12/21]', (await tx()).includes('2 × 1.25 = 2.50 gold') && (await tx()).includes('2 × 4 = 8 work: ready day 85 and day 86'), await tx());
  await step(g, p3, '32a-troops');
  await g.click('.trainbtn');
  await g.waitForSelector('.trainstrip');
  rr = await realmNow(g);
  ok('troops: they’re paid for now and go into training, not into the garrison yet', goldBefore - copper(rr) === 250 && rr.towns[0].recruits === recruits0 - 2 && rr.towns[0].training.n === 2 && rr.towns[0].garrison[0].count === 2 && (await tx()).includes('In training: 2 Drone Fighters'), await tx());
  await step(g, p3, '32a2-training');
  await g.click('.trainstrip button:has-text("Take one out")');
  await g.waitForFunction(() => window.__VERDE_TEST.realm.towns[0].training.n === 1);
  rr = await realmNow(g);
  ok('troops: one taken out of line gives all its gold back', goldBefore - copper(rr) === 125 && rr.towns[0].recruits === recruits0 - 1);
  for (const c of await g.$$('.toast .close')) await c.click().catch(() => undefined);
  // move one of the two into the army: pick up, one fewer, then tap the army's stack
  await g.click('[aria-label^="Garrison slot 1: 2 Drone Fighters"]');
  await g.waitForSelector('.pickbar');
  await g.click('[aria-label="Move one fewer"]');
  await g.waitForFunction(() => /to move 1 there\. 2 − 1 = 1 stay/.test(document.querySelector('.pickbar').textContent));
  await step(g, p3, '32b-pick-up');
  await g.click('[aria-label^="Army slot 1: 5 Drone Fighters"]');
  await g.waitForFunction(() => (window.__VERDE_TEST.realm.army[0] || {}).count === 6);
  rr = await realmNow(g);
  ok('troops: the ruler, in town, takes 1 of the 2 along: the army has 6, the garrison 1', rr.towns[0].garrison[0].count === 1 && (await tx()).includes('🐝 6 × 1.5 = 9.0'));
  // send the other one home: asks first, half its cost back, back to the recruits
  await g.click('[aria-label^="Garrison slot 1: 1 Drone Fighter"]');
  await g.click('.pickbar .sendbtn');
  await g.waitForSelector('.pickbar.ask');
  ok('send home: asks first, and says the gold back', (await g.$eval('.pickbar', (e) => e.textContent)).includes('Send 1 Drone Fighter home?') && (await g.$eval('.pickbar', (e) => e.innerText)).includes('You get back half: 1/2 × 1.25 = 0.625, kept to copper: 0.62 gold.'));
  await step(g, p3, '32c-send-home');
  const goldSend = copper(rr);
  await g.click('.pickbar .sendyes');
  await g.waitForFunction(() => !window.__VERDE_TEST.realm.towns[0].garrison[0]);
  rr = await realmNow(g);
  ok('send home: a Drone Fighter goes home, 0.62 gold comes back, and it can train again', copper(rr) - goldSend === 62 && rr.towns[0].recruits === recruits0 && (await g.$eval('.toast', (e) => e.textContent)).includes('ready to train again'), `${copper(rr) - goldSend}`);
  // the formation: move the army's stack to its third slot
  await g.click('[aria-label^="Army slot 1: 6 Drone Fighters"]');
  await g.click('[aria-label^="Army slot 3: empty"]');
  await g.waitForFunction(() => (window.__VERDE_TEST.realm.army[2] || {}).count === 6);
  ok('troops: the army’s stacks can be put in any order (the formation)', !(await realmNow(g)).army[0]);
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
  rr = await realmNow(g);
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  ok('map: the golems’ quarry, the wolves and the town are Sean’s paintings [Sean 12/21]', await g.evaluate((citizens) => ['quarry', 'unit-wolf', `town-hive-${1 + [6, 10, 15, 20].filter((n) => citizens >= n).length}`].every((id) => { const u = document.querySelector(`.map use[href="#th-${id}"]`), d = document.getElementById(`th-${id}`); return !!u && !!d && d.getAttribute('href').startsWith('blob:') && u.getBoundingClientRect().width > 20; }), rr.towns[0].citizens), `${rr.towns[0].citizens} citizens`); // the town's own stage's picture (M2z1)
  ok('map: the lair and the wanderers show on the map', (await g.$$('.map .foe.lair')).length === 1 && (await g.$$('.map .foe.wanderer')).length === 1);
  ok('map: the ruler’s token shows the army’s strength at a glance [Sean 12/18]', (await g.$eval('.map .herotoken .strength.mine', (e) => e.textContent)).includes('9.0'));
  await step(g, p3, '33-monsters');
  // the ruler's army on the map: its slots, in order
  await g.click(`.townmark[data-i="${rr.hero.y * COLS + rr.hero.x}"]`); // the ruler stands in the town
  await g.click('.strengthbtn');
  await g.waitForSelector('.details');
  ok('map: tapping the army’s strength shows what adds to it [Sean 12/21]', (await g.$eval('.details', (e) => e.textContent)).includes('🐝 6 Drone Fighters × 1.5= 9.0'));
  await step(g, p3, '33a-strength-details');
  await g.click('.details .close');
  await g.click('button:has-text("⚔️ Your army")');
  await g.waitForSelector('.armybox .slotrow');
  ok('map: the army panel shows the ruler’s 7 slots, with the 6 Drone Fighters third', (await g.$$('.armybox .tslot')).length === 7 && (await g.$eval('.armybox .tslot >> nth=2', (e) => e.getAttribute('aria-label'))).startsWith('Army slot 3: 6 Drone Fighters'));
  ok('Drillmaster: the army panel says what the drill does', (await g.$eval('.armybox', (e) => e.textContent)).includes('your army’s hits are × 1.1 and the monsters’ are × 0.9'));
  await step(g, p3, '33b-army-panel');
  await g.click('.armybox .close');
  await g.waitForFunction(() => !document.querySelector('.armybox'));

  // the golems are stronger: the right answer backs off
  await g.click(`[data-i="${near[0]}"]`);
  await g.waitForFunction(() => /Rusty will scout them/.test(document.body.innerText));
  await g.click('text=⚔️ Face them');
  await g.waitForSelector('.cardwrap2');
  await musicIs(g, BATTLE, 'facing monsters plays one of the five battle tracks');
  const { rep: sc } = await workOut(g, p3, '34-scout-golems', 'back', ['right'], '1.6'); // the plan's half and the drill's tenth: 1 + 0.5 + 0.1
  ok('scouting: the army’s strength is its real one', sc.army === '9.0', sc.army);
  await g.waitForSelector('.battle');
  rr = await realmNow(g);
  ok('battle: backing off from a stronger lair is a good call, and the golems stay', (await text(g)).includes('a good call') && rr.monsters.some((m) => m.id === 1 && !m.done));
  const golems = rr.monsters.find((m) => m.id === 1);
  ok('scouting: a solved back-off remembers Rusty’s reading of the stack', !!golems.scouted && golems.scouted.text === sc.foe && golems.scouted.day === rr.day, JSON.stringify(golems.scouted));
  await step(g, p3, '35-back-off');
  await g.click('.battle button:has-text("Continue")');
  await g.waitForSelector('.play.island');
  ok('scouting: the map shows the scouted strength under the lair, beside the army’s', (await g.$eval('.map .foe.lair .strength.scouted', (e) => e.textContent)).includes(golems.scouted.text));
  // the lair is still the selected hex after the fight (a second tap would face it again)
  ok('scouting: the side panel says what Rusty scouted, and the army’s strength', (await text(g)).includes(`Rusty scouted them on day ${rr.day}: strength ${golems.scouted.text}. Your army’s strength is 9.0.`));
  await step(g, p3, '35b-scouted-on-map');
  // the same lair again today: it's already worked out, so the call comes with no second problem (M2l)
  const moves = (x) => Object.values(x.tally).flat(2).reduce((a, b) => a + b, 0), counted = moves(rr);
  await g.click('text=⚔️ Face them');
  await g.waitForSelector('.callscreen');
  ok('scouting: a stack worked out earlier today goes straight to the call, and isn’t counted again', (await text(g)).includes(sc.foe) && moves(await realmNow(g)) === counted);
  ok('Drillmaster: the call screen says what the drill does, and works out the planned first hit [Sean 12/22]', (await text(g)).includes('your army’s hits are × 1.1 and the monsters’ are × 0.9') && (await text(g)).includes('first hit is × 1.6: 1 + 0.5 for the plan + 0.1 for the drill = 1.6'));
  await step(g, p3, '35c-drilled-call');
  await g.click('.callscreen button:has-text("Back off")');
  await g.waitForSelector('.battle:not(.callscreen)');
  rr = await realmNow(g);
  await g.click('.battle button:has-text("Continue")');
  await g.waitForSelector('.play.island');

  // the wolves are weaker: the right answer attacks, and wins
  await g.waitForSelector('.play.island');
  await g.click(`[data-i="${near[1]}"]`);
  await g.waitForFunction(() => /Rusty will scout them/.test(document.body.innerText));
  await g.click('text=⚔️ Face them');
  await g.waitForSelector('.cardwrap2, .battle');
  if (await g.$('.battle')) { ok('join: the wolves may offer to join a much stronger army', (await text(g)).includes('offer to join')); await g.click('text=⚔️ Scout them instead'); }
  await g.waitForSelector('.cardwrap2');
  const goldWolves = copper(await realmNow(g)), before = await realmNow(g);
  await workOut(g, p3, '36-scout-wolves', 'attack', ['right'], '1.6');
  // M2a [Sean 12/19]: attacking opens the battlefield (HoMM's 2D side view)
  await g.waitForSelector('.fightbox');
  let fx = await g.evaluate(() => window.__VERDE_TEST.fight);
  ok('battle: attacking opens the battlefield, the army on the left and the wolves on the right', (await g.$$('.funit.army')).length === 1 && (await g.$$('.funit.foe')).length === 1 && (await g.$eval('.fbtop', (e) => e.textContent)).includes('Round 1'));
  ok('battle: the Drone Fighters stand in row 3, as in the army’s third slot (the formation)', fx.fighters[0].x === 0 && fx.fighters[0].y === 2 && fx.fighters[1].x === 10);
  ok('battle: the army goes first (speed 6 against 6: the army first on ties)', (await g.$eval('.fbtop', (e) => e.textContent)).includes('your turn') && !!(await g.$('.fhex.reach')) && !!(await g.$('.fhex.ftarget')));
  await step(g, p3, '36b-battlefield');
  const marks = await g.evaluate(() => {
    const look = (q) => { const e = document.querySelector(q), c = e && getComputedStyle(e); return c ? `${c.fill} ${c.stroke}` : ''; };
    return { plain: look('.fhex:not(.reach):not(.ftarget):not(.actor)') || 'none', lit: look('.fhex.reach'), actor: look('.fhex.actor'), target: look('.fhex.ftarget') };
  });
  ok('battle: on a painted field, the hexes in reach light up, the stack whose turn it is glows and enemies in reach are ringed', !!marks.lit && !!marks.actor && !!marks.target && new Set(Object.values(marks)).size === 4 && /rgb\(216, 48, 61\)/.test(marks.target), JSON.stringify(marks));
  // The idle animation [Sean 12/20]: waiting units trade Stand and Idle 1, one picture showing at a time.
  const idled = await g.evaluate(() => new Promise((done) => {
    const seen = {}, t0 = performance.now(); let bad = 0;
    const look = () => {
      for (const el of document.querySelectorAll('.funit')) {
        const on = [...el.querySelectorAll('img')].filter((i) => !i.classList.contains('off')).map((i) => i.dataset.idle ?? 'stand');
        if (on.length !== 1) bad++;
        (seen[el.classList.contains('army') ? 'drones' : 'wolves'] ??= new Set()).add(on[0]);
      }
      if (performance.now() - t0 < 3500) requestAnimationFrame(look); else done({ drones: [...seen.drones], wolves: [...seen.wolves], bad });
    };
    look();
  }));
  ok('battle: waiting units idle: the drones flap and the wolves wag, one picture at a time [Sean 12/20]', ['drones', 'wolves'].every((k) => idled[k].includes('stand') && idled[k].includes('idle1')) && idled.bad === 0, JSON.stringify(idled));
  const heardFrom = await g.evaluate(() => window.__VERDE_TEST.sounds.length), hornsBefore = (await g.evaluate(() => window.__VERDE_TEST.sounds)).filter((x) => x === 'horn').length;
  ok('battle: each target shows its health, and how it adds up is a tap away, on the hit’s number [Sean 12/31, 8:24 PM]', /❤️ 21\.0 health/.test(await g.$eval('.ftbtn', (e) => e.textContent)) && /6 × 1\.5 × 1\.1 = 9\.9 a hit.*3 × 7 = 21\.0/.test(await g.$eval('.fcard .why', (e) => e.dataset.full)), `${await g.$eval('.ftbtn', (e) => e.textContent)} ${await g.$eval('.fcard .why', (e) => e.dataset.full)}`);
  // The big math: what each hit's display shows, and how long it stays to be read.
  await g.evaluate(() => {
    const seen = window.__mathSeen = [];
    new MutationObserver((ms) => { for (const m of ms) {
      for (const n of m.addedNodes) if (n.classList?.contains('fwin')) seen.push({ from: performance.now(), text: [...n.querySelectorAll('.fwsum>b, .fwsum strong, .fwhp b')].map((x) => x.textContent), size: parseFloat(getComputedStyle(n.querySelector('.fwsum strong')).fontSize), box: null, el: n });
      for (const n of m.removedNodes) { const s = seen.find((x) => x.el === n); if (s) { s.to = performance.now(); delete s.el; } }
    } for (const s of seen) if (s.el?.isConnected) { const a = s.el.getBoundingClientRect(), b = s.el.parentElement.getBoundingClientRect(); s.box = a.left >= b.left - 2 && a.right <= b.right + 2 && a.top >= b.top - 2 && a.bottom <= b.bottom + 2; } }).observe(document.getElementById('stage'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await g.click('.ftbtn');
  await g.waitForSelector('.fwin.health', { timeout: 8000 });
  await step(g, p3, '36b2-battle-math');
  await g.waitForFunction(() => window.__VERDE_TEST.fight.log.length > 0 && !document.querySelector('.fightbox.busy'), null, { timeout: 20000 });
  const heard = (await g.evaluate(() => window.__VERDE_TEST.sounds)).slice(heardFrom);
  ok('battle sounds: the drones buzz as they fly and as they attack, the steel spear slices, and the hit lands [Sean 12/19]', heard.includes('wings:buzz') && heard.includes('swing:spear') && heard.includes('hit:thump'), heard.join(' '));
  const clips = fs.readdirSync(path.join(__dirname, '../../art/sfx')).filter((x) => x.endsWith('.ogg')).length + Object.values(JSON.parse(fs.readFileSync(path.join(__dirname, '../sfx/kit.json'), 'utf8')).clips).filter((c) => !c.spare).length; // and the drum kit's (M5d)
  await g.waitForFunction((n) => Object.keys(window.VERDE_ART.sfx).length >= n, clips, { timeout: 20000 }).catch(() => undefined); // each one is a file of its own since M3n, so on a busy computer the last few can still be on their way
  const decoded = await g.evaluate(async () => {
    const out = {}, a = new OfflineAudioContext(1, 48000, 48000);
    for (const [name, src] of Object.entries(window.VERDE_ART.sfx)) {
      try { const b = await a.decodeAudioData(await (await fetch(src)).arrayBuffer()), d = b.getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); out[name] = [Math.round(b.duration * 100) / 100, Math.round(pk * 100) / 100]; } catch (e) { out[name] = [0, 0]; }
    }
    return out;
  });
  ok(`sound files: all ${clips} clips are there, decode (Opus), and are loud, not silent`, clips > 40 && Object.keys(decoded).length === clips && Object.values(decoded).every(([d, pk]) => d > 0.05 && pk > 0.5), JSON.stringify(decoded));
  fx = await g.evaluate(() => window.__VERDE_TEST.fight);
  ok('battle: a hit is count × damage each, exactly: 6 × 1.5 = 9.0, then × 1.6 for the plan and the drill (1 + 0.5 + 0.1)', fx.log[0].count === 6 && fx.log[0].each === '1.5' && fx.log[0].total === '9.0' && fx.log[0].dmg === '14.4', JSON.stringify(fx.log[0]));
  const big = await g.evaluate(() => window.__mathSeen.map(({ el, ...x }) => x));
  ok('battle: every hit’s math pops up beside whoever it landed on: how many, how strong, what it comes to and the health it takes [Sean 12/31, 8:24 PM]', big.length === fx.log.length && big.every((b, k) => {
    const x = fx.log[k], shown = b.text.join(' | ');
    return b.size >= 30 && b.box && shown.includes(`${x.count} | ${x.each} | `) && shown.includes(x.dmg) && shown.includes(x.before);
  }), JSON.stringify(big));
  ok('battle: a tapped attack doesn’t hurry itself: its math stays long enough to read', big[0].to - big[0].from > 2000, JSON.stringify(big[0]));
  ok('battle: the line under the field says what a hit came to, and its work is a tap away', !/=/.test(await g.$eval('.flog', (e) => e.textContent)) && / × [\d.]+ = [\d.]+/.test(await g.$eval('.flog .whyline.last', (e) => e.dataset.full)), await g.$eval('.flog', (e) => e.textContent));
  await step(g, p3, '36c-battle-hits');
  if (!(await g.evaluate(() => window.__VERDE_TEST.fight.over))) await g.click('.fbtop button:has-text("Auto-battle")'); // a quick win can end it in round 1
  await g.waitForSelector('.battle', { timeout: 20000 });
  fx = await g.evaluate(() => window.__VERDE_TEST.fight);
  rr = await realmNow(g);
  const t = await text(g);
  const dronesLeft = rr.army.reduce((n, x) => n + (x && x.unit === 'drone' ? x.count : 0), 0), lostDrones = 6 - dronesLeft;
  ok('battle sounds: a victory toots the horn', (await g.evaluate(() => window.__VERDE_TEST.sounds)).filter((x) => x === 'horn').length === hornsBefore + 1);
  ok('battle: the army wins over weaker wanderers, and finds the treasure', fx.over === 'won' && t.includes('Your army wins!') && !rr.monsters.some((m) => m.id === 2) && copper(rr) - goldWolves === 200, t.slice(0, 300));
  ok('battle: the results say both strengths going in, the lead worked out, and that the greater one won [Sean 12/22]', /Strength going in: yours 9\.0, theirs .*Your lead: .*9\.0 − [\d.]+ = [\d.]+\)?\. The greater strength won\./.test(t.replace(/\s+/g, ' ')), t.slice(0, 500));
  ok('battle: knocked-out Drone Fighters go home to the town’s recruits [Sean 12/19]', rr.towns[0].recruits === Math.min(9, before.towns[0].recruits + lostDrones) && (lostDrones === 0 || t.includes('knocked silly')), `${lostDrones} lost`);
  ok('battle: the results can show the math of every hit, Auto-battle’s too [Sean 12/21]', (await g.$eval('.battlemath summary', (e) => e.textContent)).includes(`${fx.log.length} hit`));
  await g.click('.battlemath summary');
  ok('battle: the record has every hit, round by round', (await g.$$('.battlemath p')).length === fx.log.length && (await g.$$('.battlemath h4 .speak')).length === fx.round, `${fx.log.length} ${fx.round}`);
  await step(g, p3, '37-victory');
  await g.click('.battle button:has-text("Continue")');
  await g.waitForSelector('.play.island');
  await musicIs(g, 'map', 'after the fight, the map’s forest comes back');
  ok('battle: the scouting reports are counted for the teacher view', ['cmp', 'read', 'addsub', 'round'].some((k) => (rr.tally[k] || []).flat().reduce((a, b) => a + b, 0) > 0));
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
}

/* ---- Look What I Can Do (growth.ts) and the teacher code */
const STEP_COUNT = { pv: 4, p10: 4, read: 4, cmp: 5, round: 4, addsub: 5, mulw: 5, divd: 5, fadd: 5, fest: 4, share: 5, fmul: 5, farea: 5, scale: 5 };
const UNIT = { 2: ['pv', 'p10', 'read', 'cmp', 'round', 'addsub', 'fadd', 'fest'], 3: ['mulw', 'divd', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv'] }; // a page of plants each (M3k); the teacher's table has Unit 3 first
const ORDER = [...UNIT[3], ...UNIT[2]], skillRows = 'table.tstats tbody tr:not(.unitrow)';
/** Look What I Can Do, on one unit's page. */
async function unitPage(g, n) { await g.click(`.unitpages .pill:has-text("Unit ${n}")`); await g.waitForSelector(`.unitpages .pill.on:has-text("Unit ${n}")`); }
const LATER = ['divd', 'share', 'fmul', 'farea', 'scale', 'fword', 'udiv']; // their lessons are in January and February; the Chromebooks say it's Dec 23
const passedOf = (r, s) => { const st = r.skills[s], dated = (r.steps[s] || []).reduce((m, d, i) => (d > 0 ? i + 1 : m), 0); return Math.max(st ? st.rung - 1 : 0, dated); };
const sumRows = (rows) => (rows || []).reduce((a, row) => a.map((v, i) => v + (row[i] || 0)), [0, 0, 0, 0, 0]);

/* ---- the Lore Tree and spellbook (M1p) [Sean 12/18] */
async function magic(g, p3, code, near) {
  await g.click('[aria-label="Save and go to the title"]');
  await g.waitForSelector('.realm');
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', magicCode(code, near));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  ok('magic realm: a code with magic loads', (await text(g)).includes('is back'));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Starfall") .go');
  await g.waitForSelector('.play.town');
  ok('magic: the top bar’s 🔮 shows the mana and its change a day [Sean 12/19]', (await g.$eval('.magicbtn .mananum', (e) => e.textContent)) === '60' && (await g.$eval('.magicbtn .trend', (e) => e.textContent)) === 'mana ▲ 8 a day');
  // 🔮 opens the Lore Tree, with research and casting [Sean 12/19]
  await g.click('.magicbtn');
  await g.waitForSelector('.treestatus');
  const status = () => g.$eval('.treestatus', (e) => e.textContent);
  ok('Lore Tree: 🔮 opens it, with the mana a day and what’s charging', (await status()).includes('60 mana') && (await status()).includes('▲ 8 a day') && (await status()).includes('Charging 🌙 Moonlit Roads') && (await status()).includes('539 of 540'));
  await g.click('.lorebook');

  // the spellbook: one spell charges at a time
  await g.waitForSelector('.lorebox.book');
  const book = () => g.$eval('.lorebox', (e) => e.textContent);
  const kinds = await g.$$eval('.booktabs [role=tab]', (xs) => xs.map((x) => [x.dataset.kind, Number(x.querySelector('small').textContent)]));
  ok('spellbook: a tab for each kind of spell the student knows [Sean 12/24]', kinds.length > 1 && kinds.reduce((n, k) => n + k[1], 0) === (await realmNow(g)).magic.known.length, JSON.stringify(kinds));
  await bookTab(g, 'combat');
  ok('spellbook: combat spells wait for a battle, and say how much Casting they need', (await g.$eval('.spellcard:has-text("Thornskin")', (e) => e.textContent)).includes('Cast it in a battle. It needs 6 Casting, and yours is 8.'));
  await g.waitForFunction(() => !document.querySelector('.bpages.turning'));
  await bookTab(g, 'summon');
  const mid = await g.evaluate(() => new Promise((done) => setTimeout(() => { const c = document.querySelector('.pagefx'); done([!!document.querySelector('.bpages.turning'), !!c && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x > 0), document.querySelectorAll('.bpage.was').length]); }, 330)));
  ok('spellbook: Sean’s page turns over the book, with the old words still on it [Sean 12/30]', JSON.stringify(mid) === '[true,true,2]', JSON.stringify(mid));
  ok('spellbook: then it’s gone, and the new page can be used', !!(await g.waitForFunction(() => !document.querySelector('.bpages.turning, .pagefx, .bpage.was'))));
  ok('spellbook: each spell with what it does and costs', (await book()).includes('Pixie Swarm') && (await book()).includes('🔮 10 mana · ✨ 15 to charge · then 2 a day'));
  ok('spellbook: the charge shows like a building going up', (await book()).includes('Charging 🌙 Moonlit Roads') && (await book()).includes('539 of 540'));
  await g.click('.spellcard:has-text("Pixie Swarm") .castbtn');
  await g.waitForSelector('.spellcard:has-text("Pixie Swarm") .booknote');
  ok('spellbook: a second spell can’t charge while one is, said on its card', (await g.$eval('.booknote', (e) => e.textContent)).includes('Moonlit Roads is charging. One spell charges at a time.') && (await book()).includes('539 of 540'));
  await step(g, p3, '40-spellbook');

  // the Lore Tree: the power split as fractions [Sean: "Fraction power split"]
  await g.click('.lorebook');
  await g.waitForSelector('.powerpanel');
  ok('Lore Tree: the bar is cut into fifths, and each battery says its share as a fraction and a decimal [Sean 12/30]', (await g.$$('.powerbar .piece')).length === 5 && (await g.$$('.battery.mana .frac[aria-label="2 over 5"]')).length === 1 && (await g.$$eval('.battery .jfrac b', (xs) => xs.map((x) => x.textContent))).join() === '0.40,0.20,0.40', (await g.$$eval('.battery .jfrac', (xs) => xs.map((x) => x.textContent))).join());
  ok('Lore Tree: each share is a fraction of the day’s Power', (await g.$$eval('.battery .jmakes', (xs) => xs.map((x) => x.textContent))).join() === '8 a day,4 a day,8 a day', (await g.$$eval('.battery .jmakes', (xs) => xs.map((x) => x.textContent))).join());
  ok('Lore Tree: the growing spell is still runes, its letters hidden under them', (await g.$$('.researchpanel .runes .rn')).length > 20 && (await g.$eval('.researchpanel .runes .rn', (e) => getComputedStyle(e).color)) === 'rgba(0, 0, 0, 0)');
  await g.click('.cutbtn[data-n="10"]');
  await g.waitForFunction(() => window.__VERDE_TEST.realm.magic.split.n === 10);
  ok('Lore Tree: re-cut into tenths, 2 fifths is 4 tenths', JSON.stringify((await realmNow(g)).magic.split) === JSON.stringify({ n: 10, mana: 4, lore: 2, cast: 4 }) && (await g.$$('.battery.mana .frac[aria-label="4 over 10"]')).length === 1);
  await g.click('.cutbtn[data-n="4"]');
  await g.waitForSelector('.cutnote[role="status"]');
  ok('Lore Tree: 4 tenths can’t be cut into fourths, and it says why', (await g.$eval('.cutnote', (e) => e.textContent)).includes('can’t be cut into fourths') && (await realmNow(g)).magic.split.n === 10, await g.$eval('.cutnote', (e) => e.textContent));
  await g.click('.cutnote button');
  await g.click('.powerbar .piece.lore >> nth=0');
  await g.waitForFunction(() => window.__VERDE_TEST.realm.magic.split.cast === 5);
  ok('Lore Tree: tapping a Lore piece makes it Casting', JSON.stringify((await realmNow(g)).magic.split) === JSON.stringify({ n: 10, mana: 4, lore: 1, cast: 5 }));
  // the batteries: all the way up empties the other two, and all the way down shares it out [Sean 12/30]
  const jars = () => g.$$eval('.battery .jfrac b', (xs) => xs.map((x) => x.textContent).join()), panelIn = () => g.$eval('.researchpanel', (e) => e.getBoundingClientRect().height > 60 && e.getBoundingClientRect().bottom <= document.querySelector('footer.bar').getBoundingClientRect().top + 1);
  await g.focus('.jar.lore'); await p3.keyboard.press('End');
  ok('batteries: Lore filled to the top is 1, and the other two are 0', /^0(\.0+)?,1(\.0+)?,0(\.0+)?$/.test(await jars()) && (await realmNow(g)).magic.split.lore === (await realmNow(g)).magic.split.n && (await panelIn()), await jars());
  await step(g, p3, '40b-battery-full');
  await p3.keyboard.press('Home');
  ok('batteries: emptied, Lore’s half goes to each of the others', /^0\.50*,0(\.0+)?,0\.50*$/.test(await jars()) && (await panelIn()), await jars());
  { // a finger slides Lore's battery up: every number moves with it, and it's kept when the finger lifts
    const j = await (await g.$('.jar.lore')).boundingBox(), x = j.x + j.width / 2;
    await p3.mouse.move(x, j.y + j.height * 0.9); await p3.mouse.down(); await p3.mouse.move(x, j.y + j.height * 0.5, { steps: 6 });
    const during = await jars(), kept = (await realmNow(g)).magic.split.lore; await p3.mouse.up(); await g.waitForTimeout(120);
    const after = await jars(), sum = after.split(',').reduce((n, t) => n + Math.round(Number(t) * 100), 0);
    ok('batteries: sliding one moves all three numbers, always to 1 whole, and it’s kept when the finger lifts', during === after && kept === 0 && sum === 100 && (await realmNow(g)).magic.split.lore > 0, `${during} | ${after}`);
  }
  await g.evaluate(() => undefined);
  { const was = (await realmNow(g)).magic.split.lore; await g.click('.battery.lore .jbtn >> nth=1'); const m = (await realmNow(g)).magic.split; ok('batteries: ＋ moves one piece in, and the pieces are still 1 whole', m.lore === was + 1 && m.mana + m.lore + m.cast === m.n, JSON.stringify(m)); }
  for (let k = 0; k < 60; k++) { // back to 1/10 Lore, 1/2 Casting and 2/5 Mana for the rest: a tapped piece goes to the next share, round and round
    const m = (await realmNow(g)).magic.split, extra = ['mana', 'lore', 'cast'].find((c) => m[c] * 10 > m.n * { mana: 4, lore: 1, cast: 5 }[c]);
    if (!extra) break;
    await g.click(`.powerbar .piece.${extra} >> nth=0`); await g.waitForTimeout(30);
  }
  { const m = (await realmNow(g)).magic.split; ok('batteries: tapping pieces puts every share where the student wants it', m.lore * 10 === m.n && m.cast * 2 === m.n && m.mana * 5 === m.n * 2, JSON.stringify(m)); }
  await musicIs(g, 'lore', 'the Lore Tree plays Breves dies hominis [Sean 12/19]');
  // Sean's painting of the tree (M3j): whole, with the panel under it and only the bud on it
  const tree = await g.evaluate(() => {
    const [pic, low, bud, bar] = ['.treepic', '.treestatus', '.tpbud', 'footer.bar'].map((q) => document.querySelector(q).getBoundingClientRect()), img = document.querySelector('.tptree');
    return { loaded: img.naturalWidth, age: document.querySelector('.treepic').dataset.age, square: Math.abs(pic.width - pic.height) < 1.5, width: Math.round(pic.width), over: Math.round(pic.bottom - low.top), under: Math.round(low.bottom - bar.top), bud: bud.top >= pic.top && bud.bottom < pic.bottom && bud.left > pic.left && bud.right < pic.right };
  });
  ok('Lore Tree: the painting shows whole, nothing lies on it but its bud, and the panel fits under it [Sean 12/21]', tree.loaded === 600 && tree.square && tree.width >= 240 && tree.over <= 0 && tree.under <= 0 && tree.bud && tree.age === '2', JSON.stringify(tree));
  await step(g, p3, '41-lore-tree');

  // The ▲ on every good says what End Day brings [Sean 12/19]: read them, then check after the night.
  const hudTrend = (sel) => g.$eval(sel, (e) => e.textContent);
  const wayOf = (t) => (t.includes('even') ? 0 : Number(t.match(/[▲▼] ([\d.]+)/)[1]) * (t.includes('▼') ? -1 : 1));
  const shown = { gold: Math.round(wayOf(await hudTrend('.treasury .trend')) * 100), wood: wayOf(await hudTrend('.good:nth-child(2) .trend')), stone: wayOf(await hudTrend('.good:nth-child(3) .trend')), mana: wayOf(await hudTrend('.magicbtn .trend')) };
  ok('top bar: wood, stone and mana each show their change a day', /^wood [▲●]/.test(await hudTrend('.good:nth-child(2) .trend')) && /^stone [▲●]/.test(await hudTrend('.good:nth-child(3) .trend')) && shown.mana === 8, JSON.stringify(shown));
  const beforeNight = await realmNow(g);
  // End Day: the global enchantment takes hold (its cutscene) and the bud blooms (the reveal)
  // Watched all the way through: the full-window moment is a couple of seconds long, and a slow picture once made this look after it (1/1)
  await g.evaluate(() => { window.__scene = []; const look = () => { const r = document.querySelector('.poplayer.back .popcut')?.getBoundingClientRect(); if (r) window.__scene.push({ fills: Math.min(r.width / innerWidth, 1) >= 0.99 || r.height / innerHeight >= 0.99, big: document.body.classList.contains('bigscene'), frame: getComputedStyle(document.querySelector('#frame') ?? document.body).opacity, words: !!document.querySelector('.cutcap.on') }); window.__look = setTimeout(look, 60); }; look(); });
  await g.click('footer button:has-text("End Day")');
  await g.waitForSelector('.cutscene .cutwords');
  ok('cutscene: Moonlit Roads covers the world, with its cutscene', (await g.evaluate(() => window.__VERDE_TEST.cutscene)) === 'moonlit-roads' && (await realmNow(g)).magic.globals.includes('moonlit-roads'));
  const afterNight = await realmNow(g);
  ok('top bar: the night brought exactly what the ▲ said', copper(afterNight) - copper(beforeNight) === shown.gold && afterNight.wood - beforeNight.wood === shown.wood && afterNight.stone - beforeNight.stone === shown.stone && afterNight.magic.mana - beforeNight.magic.mana === shown.mana,
    JSON.stringify({ shown, gold: copper(afterNight) - copper(beforeNight), wood: afterNight.wood - beforeNight.wood, stone: afterNight.stone - beforeNight.stone, mana: afterNight.magic.mana - beforeNight.magic.mana }));
  await musicIs(g, 'title', 'a global enchantment’s cutscene plays the choir');
  await g.waitForTimeout(2600);
  await shot(g, p3, '42a-cutscene-roads');
  ok('pop-up book: its layers stand up one after another, the moon last [Sean 12/30]', (await g.$$('.poplayer')).length === 5 && (await g.$$('.poplayer.star')).length === 1 && !!(await g.$('.popbook')));
  await g.waitForTimeout(1900);
  const scenes = await g.evaluate(() => { clearTimeout(window.__look); return window.__scene; }), full = scenes.filter((x) => x.fills && x.big && x.frame === '0' && !x.words);
  ok('pop-up book: the whole scene fills the window, with no frame and no words on it [Sean 12/31]', full.length >= 8, JSON.stringify([scenes.length, full.length, scenes.at(-1)]));
  await g.waitForSelector('.cutcap.on .go', { timeout: 12000 }); await g.waitForTimeout(1300);
  ok('pop-up book: then the frame comes back, and the words come up', await g.evaluate(() => !document.body.classList.contains('bigscene')));
  await step(g, p3, '42b-cutscene');
  await g.click('.cutcap .go');
  await g.waitForSelector('.revealbox');
  ok('reveal: Busy Hands bloomed overnight', (await g.evaluate(() => window.__VERDE_TEST.revealing)) === 'busy-hands' && (await realmNow(g)).magic.known.includes('busy-hands') && (await realmNow(g)).magic.fresh.length === 0);
  await musicIs(g, 'lore', 'a spell’s reveal plays the Lore Tree’s music');
  ok('reveal: it starts as runes, with a chime', (await g.$$('.rvcard .rn')).length > 40 && (await g.evaluate(() => window.__VERDE_TEST.sounds)).includes('chime'));
  await g.waitForTimeout(1500);
  await shot(g, p3, '43a-reveal-turning');
  await g.waitForSelector('.rvbtns.shown', { timeout: 8000 });
  await g.waitForTimeout(600);
  ok('reveal: the runes turn into the spell’s words', (await g.$eval('.rvcard p.runes .rn', (e) => getComputedStyle(e).color)) !== 'rgba(0, 0, 0, 0)' && (await g.$eval('.rvcard', (e) => e.getAttribute('aria-label'))).includes('hammers sing'));
  await g.waitForFunction(() => getComputedStyle(document.querySelector('.rvbloom .rvpage')).opacity === '1', null, { timeout: 6000 }).catch(() => undefined);
  ok('reveal: the bud opened into its school’s flower, and the flower into the spell’s own picture (M3j, M5)', await g.evaluate(() => { const at = (q) => document.querySelector(`.rvbloom ${q}`), see = (q) => getComputedStyle(at(q)).opacity; return at('.flower').naturalHeight === 264 && at('.flower').dataset.school === 'wildwood' && at('.rvpage').naturalHeight > 200 && see('.rvpage') === '1' && see('.bud') === '0'; }), await g.evaluate(() => JSON.stringify(['.bud', '.flower', '.rvpage'].map((q) => { const e = document.querySelector(`.rvbloom ${q}`); return e && [q, e.naturalHeight, getComputedStyle(e).opacity]; }))));
  await step(g, p3, '43b-reveal');
  let r = await realmNow(g);
  ok('Moonlit Roads: 2 more moves a day', r.movesLeft >= 10, String(r.movesLeft));
  await g.click('text=🌳 Choose the next spell');
  await g.waitForSelector('.offers');
  ok('research: three spells to choose from', (await g.$$('.offer')).length === 3);
  await step(g, p3, '44-choose');
  const pick = await g.$eval('.offer >> nth=0', (e) => e.querySelector('b').lastChild.textContent);
  await g.click('.offer >> nth=0');
  await g.waitForSelector('.growing');
  ok('research: the chosen spell grows as a bud', (await g.$eval('.growing b', (e) => e.firstChild.textContent)) === pick && !!(await realmNow(g)).magic.research, pick);

  // casting a summon: Cornelius's channeling card [Sean: "In casting"]
  await g.click('.lorebook');
  await g.waitForSelector('.lorebox.book');
  await bookTab(g, 'town');
  ok('spellbook: Busy Hands is in it now, on the Town tab', (await book()).includes('Busy Hands'));
  await bookTab(g, 'global');
  await g.waitForSelector('.spellcard:has-text("Moonlit Roads")');
  ok('spellbook: the World tab has Moonlit Roads, and its cutscene to see again', (await g.$eval('.spellcard:has-text("Moonlit Roads")', (e) => e.textContent)).includes('See it again'));
  await step(g, p3, '44b-spellbook-world');
  await bookTab(g, 'summon');
  await g.waitForSelector('.spellcard:has-text("Pixie Swarm")');
  const manaBefore = (await realmNow(g)).magic.mana;
  await g.click('.spellcard:has-text("Pixie Swarm") .castbtn');
  await g.waitForSelector('.cardwrap2');
  const cardText = await g.$eval('#stage', (e) => e.textContent); // the card's words, even behind a ★ example
  ok('casting: Cornelius brings a problem while the spell gathers', cardText.includes('Casting Pixie Swarm') && cardText.includes('It brings 3 Pixies'));
  const said = String(await settle(g, p3, ['right'], '45-channel'));
  r = await realmNow(g);
  ok('casting: the mana is paid, and a right answer starts it a third of the way (M3w)', r.magic.mana === manaBefore - 10 && r.magic.charging.spell === 'pixies' && r.magic.charging.done === 5, JSON.stringify(r.magic.charging));
  ok('casting: the card says when it takes hold', said.includes('1/3 × 15 = 5 charged already') && said.includes('It takes hold tonight'), said);
  await g.waitForSelector('.lorebox.book');
  await g.click('footer button:has-text("End Day")');
  await g.waitForFunction(() => window.__VERDE_TEST.realm.army.some((x) => x && x.unit === 'pixie' && x.count === 3));
  r = await realmNow(g);
  ok('summon: 3 Pixies join the army in a slot of their own, drinking mana instead of food', JSON.stringify(r.army[1]) === JSON.stringify({ unit: 'pixie', count: 3 }) && r.magic.charging === null && r.magic.mana === manaBefore - 10 + 8 - 30, `${r.magic.mana}`);
  await g.waitForSelector('.play.lore');

  // combat spells are cast in the battle, not before Rusty scouts [Sean 12/22]
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
  await musicIs(g, ['hive', 'bramble'], 'back in town from the Lore Tree, the town’s music comes back');
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  await g.click(`[data-i="${near[0]}"]`);
  await g.waitForFunction(() => /Rusty will scout them/.test(document.body.innerText));
  await g.click('text=⚔️ Face them');
  const { rep: sc } = await workOut(g, p3, '47-scout-with-spells', 'attack');
  ok('combat: Rusty’s strengths don’t count spells (7.5 + 2.4 = 9.9)', sc.army === '9.9', sc.army);
  await g.waitForSelector('.fightbox');
  ok('combat: the battle has the Pixies on the field, and a button to cast with the realm’s Casting', (await g.$$('.funit.army')).length === 2 && /Casting: 10 to use this battle/.test(await g.$eval('.fmagic', (e) => e.textContent)));
  await g.waitForSelector('.fcast:not([disabled])', { timeout: 30000 });
  await g.click('.fcast');
  await g.waitForSelector('.fspells');
  const spellCard = (id) => g.$eval(`[data-spell="${id}"]`, (e) => ({ off: e.disabled, text: e.textContent }));
  ok('combat: with 10 Casting, half of 20, both spells can be cast, and each says what it does', !(await spellCard('thornskin')).off && !(await spellCard('lightning')).off && (await spellCard('thornskin')).text.includes('get 1.0 back') && (await spellCard('lightning')).text.includes('Hits one group for 10.0'), (await spellCard('thornskin')).text);
  await step(g, p3, '46-battle-spells');
  const turnOf = () => g.evaluate(() => window.__VERDE_TEST.fight.queue[0]);
  const actor = await turnOf();
  await g.click('[data-spell="thornskin"]');
  await g.waitForSelector('.fcastcard');
  ok('combat: casting shows the Casting it uses, worked out', (await g.$eval('.fcastcard', (e) => e.textContent)).includes('10 − 6 = 4 left this battle'));
  ok('spell sounds: casting Thornskin rustles', (await g.evaluate(() => window.__VERDE_TEST.sounds)).includes('spell:thornskin'));
  await g.waitForSelector('.fcast:not([disabled])', { timeout: 30000 });
  ok('combat: Thornskin is on, and the group whose turn it was still has it', (await g.$eval('.fruler', (e) => e.textContent)).includes('Thornskin') && (await turnOf()) === actor);
  await g.click('.fcast');
  ok('combat: then the list says why the next one has to wait [Sean 12/22: up to the Casting stat]', (await spellCard('lightning')).off && (await spellCard('lightning')).text.includes('Needs 9 Casting. You have 4 left this battle.'), (await spellCard('lightning')).text);
  await step(g, p3, '46b-casting-left');
  await g.click('.fback');
  await step(g, p3, '47b-battle-with-spell');
  // Wait: this group's turn comes back after everyone who hasn't waited has gone
  const round = await g.evaluate(() => window.__VERDE_TEST.fight.round);
  await g.click('.fwaitbtn');
  await g.waitForFunction((id) => window.__VERDE_TEST.fight.waited.includes(id), actor, { timeout: 8000 }).catch(() => undefined);
  ok('battle: Wait puts a group’s turn off until later in the round [Sean 12/22]', await g.evaluate(([id, n]) => { const f = window.__VERDE_TEST.fight; return f.waited.includes(id) && f.round === n && f.queue.at(-1) === id && f.queue[0] !== id; }, [actor, round]), JSON.stringify(await g.evaluate(() => { const f = window.__VERDE_TEST.fight; return [f.round, f.queue, f.waited]; })));
  await g.click('.fbtop button:has-text("Auto-battle")');
  await g.waitForSelector('.battle', { timeout: 20000 });
  const fz = await g.evaluate(() => window.__VERDE_TEST.fight);
  r = await realmNow(g);
  ok('combat: the battle ends, the golems’ lair cleared when it’s won, and the spell’s mana paid, worked out', (fz.over === 'won') === !!r.monsters.find((m) => m.id === 1).done && r.magic.mana === manaBefore - 10 + 8 - 30 - 6 && (await text(g)).includes(`You cast Thornskin: ${r.magic.mana + 6} − 6 = ${r.magic.mana} mana.`), fz.over);
  await step(g, p3, '48-after-battle-with-spell');
  await g.click('.battle button:has-text("Continue")');
  await g.waitForSelector(fz.over === 'won' ? '.play.island' : '.play.town');
  // three realms is the most a Chromebook keeps: make room for the next test
  await g.click('[aria-label="Save and go to the title"]');
  await g.waitForSelector('.realm');
  await g.click('.realm:has-text("Starfall") >> text=Remove');
  await g.click('.danger');
  await g.waitForFunction(() => /was removed/.test(document.body.innerText));
  await g.click('.realm:has-text("Goldmere") .go');
  await g.waitForSelector('.play.town');
}

async function growthAndTeacher(f, page) {
  let r = await realmNow(f);
  const waitingNow = ORDER.reduce((n, s) => n + Math.max(0, passedOf(r, s) - ((r.gifts || {})[s] || 0)), 0);
  ok('rewards: the 🌱 button shows the step rewards waiting', waitingNow > 0 && (await f.$eval('.giftbadge', (e) => e.textContent)) === `🎁${waitingNow}`, `${waitingNow}`);
  await f.click('[aria-label^="Look what I can do"]');
  await f.waitForSelector('.play.growth .skillcard');
  r = await realmNow(f);
  ok('rewards: opening Look What I Can Do is counted for the teacher', r.visits === 1);
  const solved = Object.values(r.tally).flat().reduce((n, row) => n + row[0] + row[1] + row[2], 0);
  let t = await text(f);
  ok('growth: Look What I Can Do shows the realm since day 1', t.includes('Look What I Can Do') && t.includes('Day 1 → Day 7') && /5 → 6 citizens/.test(t) && t.includes(`${solved} problems solved`), t.slice(0, 200));
  let stars = 0;
  for (const u of [3, 2]) { // a page for each unit (M3k)
    await unitPage(f, u);
    t = await text(f);
    ok(`growth: Unit ${u}’s page has one plant for each of its skills, and the ones still ahead wait for class`, (await f.$$('.skillcard')).length === UNIT[u].length && (await f.$$('.skillcard.closed')).length === UNIT[u].filter((s) => LATER.includes(s)).length && (u === 2 || t.includes('Opens when your class gets there')));
    ok(`growth: a unit’s button says how many rewards wait there (Unit ${u})`, (await f.$eval('.unitpages .pill.on', (e) => e.textContent)).includes('🎁') === UNIT[u].some((s) => passedOf(r, s) > ((r.gifts || {})[s] || 0)));
    stars += await f.$$eval('.skillcard .stars', (els) => els.map((e) => [...e.textContent].filter((c) => c === '★').length).reduce((a, b) => a + b, 0));
    if (u === 3) await step(f, page, '23-growth-unit3');
  }
  const want = ORDER.filter((s) => !LATER.includes(s)).reduce((n, s) => n + passedOf(r, s), 0);
  ok('growth: the stars are the steps passed', stars === want, `${stars} vs ${want}`);
  ok('growth: no word says "mastered"', !/master/i.test(t));
  const giftUnit = [3, 2].find((u) => UNIT[u].some((s) => passedOf(r, s) > ((r.gifts || {})[s] || 0)));
  await unitPage(f, giftUnit);
  ok('rewards: the screen says rewards are waiting, and the plants with gifts show 🎁', /rewards? (is|are) waiting/.test(t) && (await f.$$('.skillcard .giftchip')).length > 0);
  await step(f, page, '23-growth');
  ok('look what I can do: no plant hides under the bottom bar', await clearOfBar(f));

  // collect a gift: a look back at the step, then a pick
  const giftSkill = UNIT[giftUnit][(await f.$$eval('.skillcard', (cs) => cs.findIndex((c) => c.querySelector('.giftchip'))))];
  await f.click('.skillcard:has(.giftchip) >> nth=0');
  await f.waitForSelector('.steprow .collect');
  await f.click('.steprow .collect');
  await f.waitForSelector('.giftpanel');
  ok('rewards: the gift panel shows the step that was passed, with its example and a 🔊', (await f.$eval('.giftpanel', (e) => e.innerText)).includes('You passed: I can') && !!(await f.$('.giftpanel .speak')));
  await step(f, page, '24a-gift');
  const beforeGift = await realmNow(f);
  await f.click('.giftpanel button:has-text("1 wood")');
  await f.waitForSelector('.giftnote');
  const afterGift = await realmNow(f);
  ok('rewards: picking 1 wood puts it in the stores and counts the gift', afterGift.wood === beforeGift.wood + 1 && afterGift.gifts[giftSkill] === (beforeGift.gifts[giftSkill] || 0) + 1 && (await text(f)).includes('1 wood went into your stores'), giftSkill);
  await f.click('.backbtn');
  await f.waitForSelector('.skillcard');

  await unitPage(f, 2);
  await f.click('.skillcard >> nth=3'); // comparing
  await f.waitForSelector('.steprow');
  ok('growth: a skill opens its "I can" steps, one per rung, each with an example', (await f.$$('.steprow')).length === 5 && (await text(f)).includes('I can… ') && (await f.$$('.steprow .speak')).length === 5);
  ok('growth: the step being worked on is marked', (await f.$$('.steprow.now')).length === 1 && (await text(f)).includes('Working on it'));
  await step(f, page, '24-steps');
  await f.click('.backbtn');
  await f.waitForSelector('.skillcard');

  // the teacher code
  await f.click('text=🔑 Teacher');
  await f.waitForSelector('.unlock input');
  ok('teacher: the passphrase box hides what is typed', (await f.$eval('.unlock input', (i) => i.type)) === 'password');
  await f.fill('.unlock input', 'let me in');
  await f.click('text=🔓 Open');
  ok('teacher: a wrong code is turned away', (await text(f)).includes('That isn’t the teacher code') && !(await f.$('.play.teacher')));
  await step(f, page, '25-unlock');
  await f.fill('.unlock input', '  Moss Grows on the NORTH side ');
  await page.keyboard.press('Enter');
  await f.waitForSelector('.play.teacher table.tstats');
  r = await realmNow(f);
  const rows = await f.$$eval(skillRows, (trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.innerText.trim())));
  const total = ORDER.reduce((n, s) => { const x = sumRows(r.tally[s]); return n + x[0] + x[1] + x[2] + x[3]; }, 0);
  ok('teacher: the code opens the numbers, one row per skill', rows.length === ORDER.length);
  ok('teacher: the problem counts add up to every move this week', rows.reduce((n, row) => n + Number(row[3]), 0) === total && total === 9, `${rows.map((x) => x[3])} vs ${total}`);
  const cmp = sumRows(r.tally.cmp), n = cmp[0] + cmp[1] + cmp[2] + cmp[3];
  const pctOf = (x) => `${Math.floor((200 * x + n) / (2 * n))}%`;
  const at = rows[ORDER.indexOf('cmp')];
  ok('teacher: the comparing row shows its standard, first-try and missed percents', at[1] === 'NBT.3.b' && at[3] === String(n) && at[4] === pctOf(cmp[0]) && at[7] === pctOf(cmp[3]), JSON.stringify(at));
  ok('teacher: dividing decimals reads closed', rows[ORDER.indexOf('divd')][2] === 'closed');
  ok('teacher: the numbers say how often Look What I Can Do was opened, and the gifts collected', (await text(f)).includes('Look What I Can Do: opened 1 time. Gifts collected for 1 of'));
  ok('teacher: the numbers show math moves a game day (the practice-dose data gate) and the reading question', /Math moves a game day: \d+\.\d over the last \d+ days?, \d+\.\d since day 1/.test(await text(f)) && (await text(f)).includes('Reading (KY RL.5.1, Old Man Chekhovsky): 0 right first try, 1 second try'));
  await step(f, page, '26-teacher-numbers');
  await f.click('text=📋 Log');
  await f.waitForSelector('.tlog');
  const lg = (await text(f)).replace(/\s+/g, ' ');
  ok('teacher: the Log has the data log’s numbers in its order, and no name anywhere on the screen (M3k)', ['Game day', 'Unit 2 first tries, last 14 days', 'Unit 3 first tries, last 14 days', 'Win-backs', 'Stories', 'Checks', 'Number line', 'Flowchart taps', 'Resting now, and the day of the next check'].every((w, k, all) => lg.includes(w) && (!k || lg.indexOf(w) > lg.indexOf(all[k - 1]))) && await f.$eval('.hud .who b', (e) => getComputedStyle(e).visibility === 'hidden'), lg.slice(0, 700));
  await step(f, page, '26c-teacher-log');
  await f.click('text=🎲 Events');
  await f.waitForSelector('.tevents');
  const ec = r.eventCounts, evN = Object.values(ec.by).reduce((a, x) => a + x[0] + x[1] + x[2] + x[3], 0), evCells = await f.$$eval('.ecols > div:first-child tbody tr', (trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.innerText.trim())));
  ok('teacher: Events counts the week’s event problems apart, one row per event, with the one put off and never faced [Sean 12/22]',
    evN === 3 && evCells.length === 4 && evCells.reduce((a, x) => a + Number(x[1]), 0) === 3 && ec.by.storm[6] === 1 && ec.by.storm[7] === 1 && ec.by.trickster[1] === 1 && ec.by.caravan[2] === 1 && ec.by.bumper[3] === 1, JSON.stringify([ec, evCells]));
  const evSkills = Object.values(ec.skills).reduce((a, x) => a + x[0] + x[1] + x[2] + x[3], 0);
  ok('teacher: the same event problems are counted by skill, beside the same skills everywhere else', evSkills === 3 && (await f.$$('.ecols > div:last-child tbody tr')).length === Object.keys(ec.skills).length && (await text(f)).includes('Everywhere else'), JSON.stringify(ec.skills));
  await step(f, page, '26a-teacher-events');
  await f.click('text=🔍 Mistakes');
  await f.waitForSelector('.tmistakes');
  const misses = Object.values(r.ideas).reduce((a, x) => a + x[0], 0), named = Object.entries(r.ideas).filter(([k]) => !k.endsWith(':?')).reduce((a, [, x]) => a + x[0], 0);
  ok('teacher: Mistakes counts the week’s 5 wrong answers, and how many fit an idea the game knows [Sean 12/22]', misses === 5 && new RegExp(`${named} of 5 wrong answers fits? an idea`).test(await text(f)), JSON.stringify(r.ideas));
  await step(f, page, '26b-teacher-mistakes');
  await f.click('text=📊 Numbers');
  await f.waitForSelector('table.tstats');
  const pick = Math.max(0, ORDER.findIndex((s) => r.skills[s] && r.skills[s].history.some((a) => a.misconception)));
  console.log('     wrong answers with a named idea in:', ORDER[pick]);
  await f.click(`${skillRows} >> nth=${pick}`);
  await f.waitForSelector('.tdetail');
  const missedWith = (r.skills[ORDER[pick]] || { history: [] }).history.filter((a) => a.misconception);
  ok('teacher: a skill shows each step and its recent wrong answers, with where each idea comes from',
    (await f.$$('.tsteps li')).length === STEP_COUNT[ORDER[pick]] && (missedWith.length ? (await f.$$('.twrong li')).length === Math.min(6, missedWith.length) && /\((FCPS framework|Illustrative Math|Eedi|seen in class|Claude)/.test(await f.$eval('.twrong', (e) => e.innerText)) : (await text(f)).includes('None in the last 40')));
  await step(f, page, '27-teacher-detail');

  await f.click('text=⚙️ Settings');
  await f.waitForSelector('.tsettings');
  const flip = async (label, which) => { await f.click(`.tsetting:has-text("${label}") button:has-text("${which}")`); await f.waitForSelector('.tsettings'); };
  await flip('dividing decimals', 'On');
  await flip('Calculator', 'On');
  await flip('Read each problem aloud', 'On');
  r = await realmNow(f);
  ok('teacher settings: open dividing decimals, and turn on the calculator and read-aloud, for this realm', r.teacher.open.includes('decdiv') && r.teacher.calculator && r.teacher.autoRead && (await text(f)).includes('(changed for this student)'), JSON.stringify(r.teacher));
  await step(f, page, '28-teacher-settings');
  await f.click('text=🔒 Close');
  await f.waitForSelector('.play.growth .skillcard');
  await unitPage(f, 3);
  ok('growth: dividing decimals is open now, and the others still wait for their lessons', (await f.$$('.skillcard.closed')).length === LATER.length - 1);
  await f.click('.gotown');
  await f.waitForSelector('.play.town');

  // the supports on a math card
  await f.click('.gomarket');
  await f.waitForSelector('.bcards.three');
  const tallyBefore = (await realmNow(f)).tally;
  const heard = await f.evaluate(() => window.__said.length);
  await f.click('.bcard >> nth=1 >> button.go');
  await f.waitForSelector('.cardwrap2');
  await page.waitForTimeout(900);
  ok('supports: the card reads itself aloud when it opens', (await f.evaluate(() => window.__said.length)) > heard);
  if (await f.$('.example')) await f.click('.example .go');
  await pinFirst(f, page, '29-buy-stone');
  await f.click('.cardwrap2 [aria-label="Calculator"]');
  await f.waitForSelector('.calc');
  for (const k of ['0', '.', '1', '+', '0', '.', '2', '=']) await f.click(`.calc .ckey[aria-label="${{ '.': 'point', '+': 'plus', '=': 'equals' }[k] || k}"]`);
  ok('supports: the calculator works in exact numbers (0.1 + 0.2 = 0.3)', (await f.$eval('.calcscreen', (e) => e.textContent)) === '0.3');
  await step(f, page, '29-calculator');
  await f.click('[aria-label="Close the calculator"]');
  ok('supports: the calculator closes', !(await f.$('.calc')));
  // Two misses, then out of the game: the win-back is still on offer when the student comes back, and winning it gets the fair price.
  const stone = await f.evaluate(() => window.__VERDE_TEST.problem);
  await answerIt(f, stone, false, 0);
  await f.waitForSelector('.helpbox:not([hidden])');
  await answerIt(f, stone, false, 1);
  await f.waitForSelector('.winback');
  await f.click('[aria-label="Save and go to the title"]');
  await f.click('.realm .go');
  await f.waitForSelector('.play.town, .play.island');
  if (await f.$('.play.island')) await f.click('button:has-text("Town")');
  await f.click('.gomarket');
  await f.waitForSelector('.bcards.three');
  const poor = await realmNow(f);
  await f.click('.bcard >> nth=1 >> button.go');
  await winBack(f, page, 'win', '30-buy-stone');
  const fair = await f.evaluate(() => window.__VERDE_TEST.order.fair);
  await step(f, page, '30-buy-stone');
  await page.waitForTimeout(400);
  await f.click('button:has-text("Continue")');
  r = await realmNow(f);
  ok('win-back: a twin won gets the fair price, and the records still say the problem was missed', copper(poor) - copper(r) === Number(fair.split('/')[0]) * 100 / Number(fair.split('/')[1]) && sumRows(r.tally[stone.skill])[3] === sumRows(tallyBefore[stone.skill] || [])[3] + 1 && r.wins[stone.skill][0] === 1, `${copper(poor) - copper(r)} vs ${fair}, ${JSON.stringify(r.wins)}`);
  const orderSkill = await f.evaluate(() => window.__VERDE_TEST.order.skill), withCalc = (t) => (t[orderSkill] ? sumRows(t[orderSkill])[4] : 0);
  ok('teacher: the move is counted as done with the calculator on', withCalc(r.tally) === withCalc(tallyBefore) + 1, orderSkill);
  await f.click('.gotown');
  await f.waitForSelector('.play.town');
}

(async () => {
  const browser = await chromium.launch();
  const student = account();

  // ---- a first visit: plant a realm
  const book1 = await chromebook(browser, student);
  const page = await book1.newPage();
  page.on('pageerror', (e) => { pageErrors.push(e.message); console.log('PAGE ERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')); });
  await page.goto('https://script.test/exec');
  let f = await game(page);
  await f.waitForSelector('.title .actions');
  ok('title: welcomes a new player', (await text(f)).includes('Plant your first realm'));
  ok('title: the painted title screen, with no second title and no portrait parade [Sean 12/19]', (await f.$$('.screen.title.home.painted .titlepanel')).length === 1 && (await f.$$('.parade, .logo')).length === 0 && (await f.$eval('.screen.title.home', (e) => getComputedStyle(e).backgroundImage.startsWith('url("blob:'))));
  ok('title: the welcome, the actions and read-aloud sit inside the painting’s green panel (15–85% across, 35–79% down)', await f.evaluate(() => {
    const st = document.getElementById('stage').getBoundingClientRect(), k = st.width / 1024, p = document.querySelector('.titlepanel').getBoundingClientRect();
    const x0 = (p.left - st.left) / k, x1 = (p.right - st.left) / k, y0 = (p.top - st.top) / k, y1 = (p.bottom - st.top) / k;
    return x0 >= 1024 * 0.14 && x1 <= 1024 * 0.86 && y0 >= 576 * 0.33 && y1 <= 576 * 0.81;
  }));
  ok('title: sparkles rise off the title on a canvas that never takes a tap (and only with motion allowed)', await f.evaluate(() => {
    const c = document.querySelector('.sparkfx');
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? !c : !!c && getComputedStyle(c).pointerEvents === 'none';
  }));
  await step(f, page, '0-title');
  await f.click('text=Plant a new realm');

  const shown = (fr) => fr.$$eval('.mouth', (ms) => ms.filter((m) => getComputedStyle(m).display !== 'none' && m.getBoundingClientRect().width > 0).length);
  ok('step 1: every portrait shows its closed mouth until it speaks', (await shown(f)) === 0, `${await shown(f)} open mouths drawn`);
  await f.click('.thumb >> nth=4');
  ok('step 1: ruler 05 chosen', (await f.$$('.thumb.on')).length === 1 && (await text(f)).includes('From the marigold fields'));
  await step(f, page, '1-ruler');
  await f.click('footer .go');

  ok('step 2: Next waits for names', await f.$eval('footer .go', (b) => b.disabled));
  await f.fill('#f-name', rot13('Shpxl'));
  await f.fill('#f-realm', 'Mossmere');
  ok('step 2: a rude name is turned away, kindly', (await text(f)).includes('Let’s choose a different name') && await f.$eval('footer .go', (b) => b.disabled));
  await f.fill('#f-name', 'Mari<gold>9');
  ok('step 2: names keep letters only', (await f.inputValue('#f-name')) === 'Marigold');
  const calls = () => f.evaluate(() => [...document.querySelectorAll('.tvpills .pill.on')].map((b) => b.textContent));
  ok('step 2: no title and no voice is picked for the student, and Next waits for both (M5h) [Sean 1/1/2027]', !(await calls()).length && (await text(f)).includes('Now pick a title and a voice.') && await f.$eval('footer .go', (b) => b.disabled));
  await f.click('[data-title="Queen"]');
  ok('step 2: a title doesn’t bring a voice', JSON.stringify(await calls()) === '["Queen"]' && (await text(f)).includes('Now pick a voice.') && await f.$eval('footer .go', (b) => b.disabled), JSON.stringify(await calls()));
  await f.click('[data-voice="john"]'); await page.waitForTimeout(500);
  const john = (await f.evaluate(() => window.__said)).at(-1);
  ok('step 2: a tap on a voice plays it', /^Hello! This is how I sound/.test(john?.text ?? '') && !/tpc/.test(john.voice), JSON.stringify(john));
  await f.click('[data-voice="cori"]'); await page.waitForTimeout(500);
  ok('step 2: and any voice goes with any title', JSON.stringify(await calls()) === '["Queen","🔊 Voice 2"]' && /tpc-network/.test((await f.evaluate(() => window.__said)).at(-1)?.voice ?? ''), JSON.stringify(await calls()));
  ok('step 2: the full name shows', (await text(f)).includes('Queen Marigold of Mossmere') && !(await f.$eval('footer .go', (b) => b.disabled)));
  await f.click('[aria-label="Roll a realm name"]');
  ok('step 2: the dice roll a realm name', (await f.inputValue('#f-realm')).length > 3);
  await f.fill('#f-realm', 'Mossmere');
  await step(f, page, '2-names');
  await f.click('footer .go');

  await f.click('.people >> nth=0');
  ok('step 3: the Hive is chosen', (await text(f)).includes('✓ Chosen'));
  await musicIs(f, 'title', 'making a ruler plays the choir (after the first tap)');
  ok('music: it loads from jsDelivr at the commit that holds the music, never from inside the game file', musicUrls.some((u) => u.includes(`@${MUSIC_REF}/play/music/title.ogg`)), musicUrls.join(' '));
  await step(f, page, '3-people');
  await f.click('footer .go');

  for (const n of [0, 7, 10]) await f.click(`.talent >> nth=${n}`);
  const names = await text(f);
  ok('step 4: twelve talents that all do something: Drillmaster, Sharp Ear, back with Insight [Sean 12/22], and Peacemaker', (await f.$$('.talent')).length === 12 && ['Drillmaster', 'Sharp Ear', 'Peacemaker'].every((t) => names.includes(t)));
  ok('step 4: three leaves grown', (await text(f)).includes('3 of 3 leaves grown'));
  await f.click('.talent >> nth=2');
  ok('step 4: a fourth talent asks for a swap', (await text(f)).includes('Tap a chosen talent to swap it out') && (await f.$$('.talent.on')).length === 3);
  await step(f, page, '4-talents');
  ok('step 4: no talent reaches the Back and Next buttons', await f.evaluate(() => [...document.querySelectorAll('.talent')].every((t) => [...document.querySelectorAll('footer button')].every((b) => { const p = t.getBoundingClientRect(), q = b.getBoundingClientRect(); return p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top; }))));
  await f.click('[aria-label="Read this aloud"] >> nth=1').catch(() => {});
  await f.click('footer .go');

  // Watch the mouth from inside the game frame while the greeting plays.
  await f.evaluate(() => { window.__mouthOpen = 0; setInterval(() => { if ([...document.querySelectorAll('.mouth')].some((m) => getComputedStyle(m).display !== 'none')) window.__mouthOpen++; }, 40); });
  await page.waitForTimeout(3600);
  const spoken = await f.evaluate(() => window.__spoken);
  ok('step 5: the ruler greets the player by name', spoken.some((s) => s.includes('I am Queen Marigold of Mossmere')), JSON.stringify(spoken));
  const said = await f.evaluate(() => window.__said);
  const greeting = said.find((s) => s.text.includes('I am Queen'));
  ok('step 5: the ruler speaks in the voice the student picked', greeting && /tpc-network/.test(greeting.voice), JSON.stringify(greeting));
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

  f = await firstWeek(f, page, student);
  await f.waitForSelector('.realm');
  ok('title: the realm is listed on both', (await text(f)).includes('Queen Marigold of Mossmere') && (await text(f)).includes('Saved on this Chromebook') && (await text(f)).includes('Saved in your account'));
  await step(f, page, '7-title-again');
  await f.click('text=Voices');
  await f.waitForSelector('.voices select');
  ok('voices: each of the three can be changed on this Chromebook', (await f.$$('.voices select')).length === 3 && (await f.$$eval('#voice-King option', (o) => o.length)) === 4);
  await f.selectOption('#voice-Queen', 'Android Speech Services by Google en-us-x-iol-network');
  await f.click('.voice:has(#voice-Queen) >> text=Try');
  await page.waitForTimeout(200);
  ok('voices: a chosen voice is used', (await f.evaluate(() => window.__said.at(-1).voice)).endsWith('iol-network'));
  await f.selectOption('#voice-Queen', '');
  await step(f, page, '7b-voices');
  await f.click('text=Back to the title');
  await f.waitForSelector('.realm');
  // the credits [Sean 12/19]
  await f.click('text=📜 Credits');
  await f.waitForSelector('.crdbox');
  const credits = await f.$eval('.crdbox', (e) => e.textContent);
  ok('credits: Sean, Claudius, the picture tools, the framework, Learning Commons, the music and the sounds are all named', ['Sean', 'Claudius', 'indispensable colleague', 'ChatGPT', 'Gemini', 'Fayette County Public Schools', 'Learning Commons', 'Breves dies hominis', 'Determined Pursuit', 'Kenney'].every((x) => credits.includes(x)));
  ok('credits: the license notices for the fonts and the voice list are there, word for word', (await f.$$('.crdlic pre')).length === 4 && credits.includes('The Caveat Project Authors') && credits.includes('Copyright (c) 2024, Readium Foundation') && credits.includes('SIL Open Font License, Version 1.1'));
  ok('credits: the box scrolls inside the stage', await f.$eval('.crdbox', (e) => e.scrollHeight > e.clientHeight));
  await step(f, page, '7c-credits');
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
  p2.on('pageerror', (e) => { pageErrors.push(e.message); console.log('PAGE ERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')); });
  await p2.goto('https://script.test/exec');
  let g = await game(p2);
  await g.waitForSelector('.realm');
  ok('second Chromebook: the realm comes from the account', (await text(g)).includes('Queen Marigold of Mossmere') && !(await text(g)).includes('Saved on this Chromebook'));
  await g.click('.realm .go');
  await g.waitForSelector('.play.town');
  ok('second Chromebook: it opens on day 7, with the ruler’s welcome', (await text(g)).includes('Welcome back to Mossmere') && (await realmNow(g)).day === 7);

  // ---- a different student pastes the code (a brand-new account)
  const book3 = await chromebook(browser, account(), 'no-preference'); // this one watches the ruler walk
  const p3 = await book3.newPage();
  p3.on('pageerror', (e) => { pageErrors.push(e.message); console.log('PAGE ERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')); });
  await p3.goto('https://script.test/exec');
  g = await game(p3);
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', code);
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  ok('save code: a pasted code brings the realm back', (await text(g)).includes('Queen Marigold of Mossmere is back'));
  await g.click('text=Back to the title');
  await g.waitForSelector('.realm');
  ok('sparkles: with motion allowed, the title has its sparkle layer, and the cursor leaves sparkles [Sean 12/19]', await g.evaluate(async () => {
    const c = document.querySelector('.sparkfx');
    if (!c) return false;
    const b = c.getBoundingClientRect();
    for (let k = 0; k < 4; k++) c.parentElement.dispatchEvent(new PointerEvent('pointermove', { clientX: b.left + 300 + k * 40, clientY: b.top + 300, bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    const px = c.getContext('2d').getImageData(0, 0, 1024, 576).data;
    let lit = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) lit++;
    return lit > 20;
  }));
  await step(g, p3, '0b-title-sparkles');
  await g.click('.realm .go');
  await g.waitForSelector('.play.town');
  ok('sparkles: none during play', !(await g.$('.sparkfx')));
  ok('save code: the town and its week come back too', (await realmNow(g)).towns[0].name === 'Clover Hollow' && (await realmNow(g)).day === 7);
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  const near = await g.evaluate(() => window.__VERDE_TEST.near);
  const nearTown = await g.evaluate(() => window.__VERDE_TEST.nearTown);
  ok('map: there are free hexes next to the ruler for the test’s monsters', near.length >= 2, JSON.stringify(near));
  await g.click('[aria-label="Save and go to the title"]');
  await g.waitForSelector('.realm');

  // ---- a rich realm: big stores must still fit the top bar (12/18: Sean's Chromebook cut off the 🏠 button at 75 food, 103 wood, 50 stone)
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', richCode(code, nearTown, true));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  ok('rich realm: a code with big stores loads', (await text(g)).includes('is back'));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Goldmere") .go');
  await g.waitForSelector('.play.town');
  ok('rich realm: it opens with its big stores', (await realmNow(g)).wood === 9999);
  ok('town titles: Clover Hollow, with 6 citizens, is a Holdfast', (await g.$eval('.titlechip', (e) => e.textContent)) === '🏘️ Holdfast' && (await g.$eval('.titlechip', (e) => e.title)) === '4 more citizens and it grows into a Town.');
  ok('troops: a save with the old army opens with the ruler’s note about stacks and garrisons', (await text(g)).includes('troops stand in stacks') && (await text(g)).includes('Your Bee Guards are Drone Fighters now'));
  ok('rich realm: the realm’s name isn’t cut short by 🔮 9,999 mana', await g.$eval('.hud .who b', (e) => e.scrollWidth <= e.clientWidth + 1));
  await step(g, p3, '31-rich-realm');
  await g.click('[aria-label^="Look what I can do"]');
  await unitPage(g, 2);
  await g.click('.skillcard:has-text("Estimating")');
  await g.click('text=🏆 Collect your keepsake');
  await g.waitForSelector('.giftpanel .keepsakepic :is(img, svg)');
  await step(g, p3, '31b-keepsake');
  await g.click('text=🏆 Collect it');
  await g.waitForSelector('.giftnote');
  const kept = await realmNow(g);
  ok('keepsake: every step of a skill earns its keepsake and a title', kept.keepsakes.join() === 'fest' && kept.title === 'fest' && (await text(g)).includes('the Wise Estimator'));
  await g.click('.backbtn');
  ok('keepsake: the title shows on Look What I Can Do', (await g.$eval('.titlebtn', (e) => e.textContent)).includes('Queen Marigold the Wise Estimator'));
  await g.click('.gotown');
  await g.waitForSelector('.play.town');
  ok('keepsake: its statue stands in the town', (await g.$$('.townscene .keepsake')).length === 1);
  await step(g, p3, '31c-keepsake-in-town');
  await armyAndMonsters(g, p3, nearTown);
  await walkAnimation(g, p3);
  await seedlingsAndTowns(g, p3);
  await magic(g, p3, code, near);
  await g.click('[aria-label="Save and go to the title"]');
  await g.waitForSelector('.realm');

  // ---- a realm from Milestone 1's island moves to the big map [Sean 12/18]
  await g.click('text=Save codes');
  await g.fill('textarea[aria-label="Paste a save code"]', oldCode(code));
  await g.click('text=Load');
  await g.waitForFunction(() => /is back|didn’t work/.test(document.body.innerText));
  await g.click('text=Back to the title');
  await g.click('.realm:has-text("Oldwood") .go');
  await g.waitForSelector('.play.town');
  const moved = await realmNow(g);
  ok('old realm: it moves to the big map with its town, and the ruler says so', moved.world === 2 && moved.towns[0].name === 'Clover Hollow' && moved.towns[0].built.includes('farm') && (moved.towns[0].x !== 9 || moved.towns[0].y !== 6)
    && moved.hero.x === moved.towns[0].x && (await text(g)).includes('much bigger land'), JSON.stringify(moved.towns[0]));
  await step(g, p3, '39-old-realm-moved');
  await g.click('.gomap');
  await g.waitForSelector('.play.island');
  ok('old realm: its map opens around the town, with monsters farther off', (await g.$$('.map .townmark')).length === 1 && moved.monsters.length > 30);
  await step(g, p3, '39b-old-realm-map');
  await g.click('[aria-label="Save and go to the title"]');
  await g.waitForSelector('.realm');
  await g.click('.realm:has-text("Oldwood") >> text=Remove');
  await g.click('.danger');
  await g.waitForFunction(() => /was removed/.test(document.body.innerText));
  await g.click('text=Remove >> nth=1');
  await g.click('.danger');
  await g.waitForFunction(() => /was removed/.test(document.body.innerText));
  await numberLine(g, p3, code);
  // each one to its end, whatever the one before it did: until M4e, a scenario that broke hid all of the ones after it
  const play = async (name, go) => { try { await go(); } catch (e) { ok(`${name}: it plays to the end`, false, String(e.stack || e).replace(/\s+/g, ' ').slice(0, 600)); } };
  await play('pictures', () => pictures(browser));
  await play('noConnection', () => noConnection(browser, code));
  await play('moods', () => moods(browser, code, 'hive'));
  await play('moods', () => moods(browser, code, 'bramble'));
  await play('halls', () => halls(browser, code, 'hive'));
  await play('halls', () => halls(browser, code, 'bramble'));
  await play('secondUnits', () => secondUnits(browser, code, 'hive'));
  await play('secondUnits', () => secondUnits(browser, code, 'bramble'));
  await play('laterUnits', () => laterUnits(browser, code, 'hive'));
  await play('laterUnits', () => laterUnits(browser, code, 'bramble'));
  await play('raids', () => raids(browser, code, 'hive'));
  await play('raids', () => raids(browser, code, 'bramble'));
  await play('advisors', () => advisors(browser, code));
  await play('neighbors', () => neighbors(browser, code, 'hive'));
  await play('neighbors', () => neighbors(browser, code, 'bramble'));
  await play('war', () => war(browser, code, 'hive'));
  await play('war', () => war(browser, code, 'bramble'));
  await play('across', () => across(browser, code, 'hive'));
  await play('across', () => across(browser, code, 'bramble'));
  await play('hexes', () => hexes(browser, code, 'hive'));
  await play('hexes', () => hexes(browser, code, 'bramble'));
  await play('firstJobs', () => firstJobs(browser, code));
  await play('songGames', () => songGames(browser, code));
  await play('worldLines', () => worldLines(browser, code));
  await play('bullLine', () => bullLine(browser, code));
  await play('storyPlans', () => storyPlans(browser, code));
  await play('potionRoom', () => potionRoom(browser, code));
  await play('realmPage', () => realmPage(browser, code));
  await play('fractions', () => fractions(browser, code));
  await play('scaling', () => scaling(browser, code));
  await play('stories', () => stories(browser, code));
  await play('comesBack', () => comesBack(browser, code));
  await play('rulerGear', () => rulerGear(browser, code));
  await play('classes', () => classes(browser, code));
  await play('oneStudent', () => oneStudent(browser, code));
  await play('trophyDay', () => trophyDay(browser, code));
  await play('trophyDay', () => trophyDay(browser, code, 'reduce'));
  await play('bold', () => bold(browser, code));
  await play('bigHarvest', () => bigHarvest(browser, code));
  await play('quietMath', () => quietMath(browser, code));
  await play('playtest', () => playtest(browser, code));
  await play('janPlaytest', () => janPlaytest(browser, code));
  await play('ownVoices', () => ownVoices(browser, code));
  await play('sides', () => sides(browser, code));
  await play('demoRealm', () => demoRealm(browser));
  await play('newStudent', () => newStudent(browser));
  await g.click('text=Save codes');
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
  ok('no math hidden: the sums on every screen were worked out again and are true', sumsSeen > 200, String(sumsSeen));
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'census.json'), JSON.stringify(census));
  console.log(`\nMost equations in view before a tap: ${[...census].sort((a, b) => b.eq - a.eq).slice(0, 12).map((x) => `${x.name} ${x.eq}`).join(', ')}`);
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nAll title, ruler-creation and first-week checks passed.');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
