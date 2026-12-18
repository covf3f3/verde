/* Verde · launch.js
 *
 * The launcher (the Verde Apps Script web app, launcher/apps-script/; formerly the Google Site box,
 * launcher/site-embed.html) downloads this file from jsDelivr
 * (cdn.jsdelivr.net/gh/covf3f3/verde@main/play/launch.js) and runs it. The game reaches the
 * student's account saves as parent.VERDE_ACCOUNT, which the Apps Script launcher provides.
 *
 * THIS file can change; the launcher rarely does. To release a game update:
 *   1. Commit the built game. Note that commit's full SHA.
 *   2. In a later commit, point GAME below at that SHA and file. Merge to main with
 *      "Create a merge commit" (never squash or rebase), so the pinned commit stays in main's history.
 *   jsDelivr serves branch files with a 12-hour cache, so students get the update within 12 hours.
 *   Files pinned to a commit never change, so a student is never handed a half-updated game.
 *
 * It keeps a copy of the current game on the device (IndexedDB), so Verde still opens if
 * jsDelivr can't be reached, and it shows the game in a same-origin frame, so the game's
 * saves live in the launcher box's storage, which no game update can move.
 */
(function () {
  'use strict';
  var GAME = { version: 'E', ref: 'b9c0d290f5e020bd50902ffe9ce59047b368f3b9', file: 'play/check/verde-check-E.html' };
  var REPO = 'covf3f3/verde';

  var boot = window.VERDE_BOOT || {};
  var HOSTS = boot.hosts || ['https://cdn.jsdelivr.net', 'https://fastly.jsdelivr.net', 'https://gcore.jsdelivr.net'];
  var msg = document.getElementById('verde-boot');
  function say(t) { if (msg) msg.textContent = t; }

  document.documentElement.style.height = '100%';
  document.body.style.margin = '0';
  document.body.style.height = '100%';

  function openDb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('verde-launch', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('games'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function getCached() {
    return openDb().then(function (db) {
      return new Promise(function (res) {
        var g = db.transaction('games').objectStore('games').get('current');
        g.onsuccess = function () { res(g.result || null); };
        g.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }
  function putCached(rec) {
    return openDb().then(function (db) {
      return new Promise(function (res) {
        var t = db.transaction('games', 'readwrite');
        t.objectStore('games').put(rec, 'current');
        t.oncomplete = function () { res(true); };
        t.onerror = function () { res(false); };
      });
    }).catch(function () { return false; });
  }
  function download(i) {
    if (i >= HOSTS.length) { return Promise.reject(new Error('unreachable')); }
    var url = HOSTS[i] + '/gh/' + REPO + '@' + GAME.ref + '/' + GAME.file;
    return fetch(url).then(function (r) {
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.text();
    }).then(function (html) {
      return { html: html, host: HOSTS[i].replace(/^https?:\/\//, '') };
    }).catch(function () { return download(i + 1); });
  }
  function show(html, info) {
    window.VERDE_LAUNCH = info;
    var f = document.createElement('iframe');
    f.setAttribute('title', 'Verde');
    f.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:0;display:block;background:#f4f9f3';
    f.srcdoc = html;
    document.body.appendChild(f);
    if (msg) { msg.style.display = 'none'; }
  }

  say('Loading Verde…');
  getCached().then(function (cached) {
    if (cached && cached.ref === GAME.ref && cached.file === GAME.file) {
      show(cached.html, { version: cached.version, tag: cached.ref.slice(0, 7), from: 'saved copy on this device' });
      return;
    }
    say('Downloading Verde…');
    return download(0).then(function (got) {
      putCached({ version: GAME.version, ref: GAME.ref, file: GAME.file, html: got.html, at: Date.now() });
      show(got.html, { version: GAME.version, tag: GAME.ref.slice(0, 7), from: got.host });
    }).catch(function () {
      if (cached) {
        show(cached.html, { version: cached.version, tag: String(cached.ref).slice(0, 7), from: 'saved copy (the update could not download)' });
      } else {
        say('Verde can\u2019t reach its files right now. Saved realms are safe. Try again later.');
      }
    });
  });
})();
