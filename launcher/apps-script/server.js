/**
 * VERDE · the launcher and save home · paste this whole file into Code.gs at script.google.com.
 *
 * Deployment (set once, 12/18/2026): Web app · Execute as: User accessing the web app ·
 * Who has access: anyone in the district. To update, edit the EXISTING deployment
 * (Deploy > Manage deployments > Edit > Version: New version). Never make a new deployment,
 * and never delete or copy this project: every student's account saves belong to it.
 *
 * Class codes (M3l) are off until this project's owner adds a script property named classes, in Project Settings → Script
 * properties: classes = link (only someone who opens a class's own link sees anything), send (everyone has a place to type a code)
 * or auto (by itself). Each class is a property too: class-TULIP27 = the long code from the teacher's class book. Students can only
 * look a code up. No student's numbers are ever kept here.
 *
 * A class's own link is this web app's address with ?class=TULIP27 on the end, for the teacher to post in Google Classroom (M4a).
 *
 * It uses one Google permission only, Apps Script's own storage (PropertiesService), so students
 * see no permission screen. It never reads a name or an email address. Each save is kept in the
 * student's own account, where only that student can read it.
 *
 * Built from launcher/apps-script/ in github.com/covf3f3/verde by tools/launcher/build_code_gs.py.
 * The game itself is not in this file: the page below downloads it from jsDelivr.
 */

var VERDE_LIMITS = {
  slot: /^[a-z0-9-]{1,24}$/,   // save slot names the game chooses, never typed by a student
  data: /^[A-Za-z0-9_-]+$/,    // saves arrive as save codes (deflate + base64url)
  chunk: 8000,                 // Apps Script allows 9 KB per stored value
  maxChars: 60000,             // per save; 4 slots, plus one save in flight, stay far below 500 KB
  maxSlots: 4,
  labelMax: 80
};

function doGet(e) {
  var preview = e && e.parameter && e.parameter.preview;
  var ref = /^[0-9a-f]{40}$/.test(preview || '') ? preview : '';
  var join = String((e && e.parameter && e.parameter['class']) || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  join = /^[A-Z0-9]{4,12}$/.test(join) ? join : '';
  return HtmlService.createHtmlOutput(PAGE.replace('__VERDE_PREVIEW__', ref).replace('__VERDE_JOIN__', join))
    .setTitle('Verde')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function verdeStore_() {
  return PropertiesService.getUserProperties();
}

function verdeSlot_(slot) {
  if (typeof slot !== 'string' || !VERDE_LIMITS.slot.test(slot)) throw new Error('Verde: unknown save slot.');
  return slot;
}

function verdeMeta_(all, slot) {
  var raw = all['v1:' + slot + ':meta'];
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (err) { return null; }
}

/** Every save in this account: [{slot, seq, savedAt, len, chunks, label, game}] */
function verdeList() {
  var store = verdeStore_();
  var all = store.getProperties();
  ['verde-check-visits', 'verde-check-save'].forEach(function (k) { // left over from the 12/18 save check
    if (Object.prototype.hasOwnProperty.call(all, k)) store.deleteProperty(k);
  });
  var out = [];
  Object.keys(all).forEach(function (k) {
    var m = /^v1:([a-z0-9-]+):meta$/.exec(k);
    if (!m) return;
    var meta = verdeMeta_(all, m[1]);
    if (meta) { meta.slot = m[1]; out.push(meta); }
  });
  return out;
}

/** One save: {meta, data}, or null if the slot is empty. data is null if the save is incomplete. */
function verdeLoad(slot) {
  verdeSlot_(slot);
  var all = verdeStore_().getProperties();
  var meta = verdeMeta_(all, slot);
  if (!meta) return null;
  var parts = [];
  for (var i = 0; i < meta.chunks; i++) {
    var part = all['v1:' + slot + ':' + meta.seq + ':' + i];
    if (typeof part !== 'string') return { meta: meta, data: null };
    parts.push(part);
  }
  var data = parts.join('');
  return { meta: meta, data: data.length === meta.len ? data : null };
}

/**
 * Keep a save. info.seq must be larger than the stored save's seq (the game uses the save's
 * time in milliseconds, kept increasing), so an older save can never replace a newer one.
 * Returns {ok: true, meta} or {stale: true, meta} with the newer save's details.
 */
function verdeSave(slot, data, info) {
  verdeSlot_(slot);
  if (typeof data !== 'string' || !VERDE_LIMITS.data.test(data)) throw new Error('Verde: that is not a save code.');
  if (data.length > VERDE_LIMITS.maxChars) throw new Error('Verde: that save is too large.');
  info = info || {};
  var seq = Math.floor(Number(info.seq));
  if (!(seq > 0)) throw new Error('Verde: the save has no number.');

  var store = verdeStore_();
  var all = store.getProperties();
  var metaKey = 'v1:' + slot + ':meta';
  var old = verdeMeta_(all, slot);
  if (old && old.seq >= seq) return { stale: true, meta: old };
  if (!old) {
    var used = Object.keys(all).filter(function (k) { return /^v1:[a-z0-9-]+:meta$/.test(k); }).length;
    if (used >= VERDE_LIMITS.maxSlots) throw new Error('Verde: all save slots are full.');
  }

  var chunks = Math.ceil(data.length / VERDE_LIMITS.chunk);
  var meta = {
    seq: seq,
    savedAt: Date.now(),
    len: data.length,
    chunks: chunks,
    label: String(info.label || '').slice(0, VERDE_LIMITS.labelMax),
    game: String(info.game || '').slice(0, 40)
  };
  var put = {};
  for (var i = 0; i < chunks; i++) {
    put['v1:' + slot + ':' + seq + ':' + i] = data.slice(i * VERDE_LIMITS.chunk, (i + 1) * VERDE_LIMITS.chunk);
  }
  put[metaKey] = JSON.stringify(meta);
  store.setProperties(put); // the pieces and the pointer to them land together

  var prefix = 'v1:' + slot + ':';
  Object.keys(all).forEach(function (k) { // pieces of older saves in this slot
    if (k.indexOf(prefix) === 0 && k !== metaKey && !Object.prototype.hasOwnProperty.call(put, k)) store.deleteProperty(k);
  });
  return { ok: true, meta: meta };
}

/**
 * Class codes (M3l): whether they're on, and what one stands for (a teacher's own Form). Read-only: only this project's owner can
 * add or change one, in Project Settings, so a student can't point classmates at another page. Off unless the owner turns it on.
 */
function verdeClass(code) {
  var props = PropertiesService.getScriptProperties();
  var mode = props.getProperty('classes');
  if (mode !== 'link' && mode !== 'send' && mode !== 'auto') return { mode: 'off', info: null };
  code = String(code || '').toUpperCase();
  var long = /^[A-Z0-9]{4,12}$/.test(code) ? props.getProperty('class-' + code) : null;
  var info = typeof long === 'string' && /^VC1\.[A-Za-z0-9_-]{20,2000}$/.test(long.trim()) ? long.trim() : null;
  if (mode === 'link') return { mode: info ? 'send' : 'off', info: info }; // nobody else sees a thing about classes
  return { mode: mode, info: info };
}

/** Delete one save slot. */
function verdeRemove(slot) {
  verdeSlot_(slot);
  var store = verdeStore_();
  var prefix = 'v1:' + slot + ':';
  Object.keys(store.getProperties()).forEach(function (k) {
    if (k.indexOf(prefix) === 0) store.deleteProperty(k);
  });
  return true;
}
