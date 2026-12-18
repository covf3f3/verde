"""Verde · Milestone 0 · Chromebook check kit builder.

Builds:
  out/verde-chromebook-check.html   the capability check (open directly, or paste into a Google Sites embed)
  out/verde-chromebook-check.txt    the same code as plain text, for copying into Google Sites
  out/verde-size-probe-1MB.txt      size probes: paste into a Sites embed; the page reports whether every character arrived
  out/verde-size-probe-5MB.txt
  out/verde-size-probe-15MB.txt

Fonts: Andika (SIL OFL) latin 400/700 woff2 from the @fontsource/andika npm package, embedded as base64.
Run:   python3 build_m0.py <fontsource-files-dir> <out-dir>
"""
import base64, os, random, sys

FONT_DIR = sys.argv[1] if len(sys.argv) > 1 else 'tmp/node_modules/@fontsource/andika/files'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'out'
os.makedirs(OUT, exist_ok=True)


def b64(path):
    with open(path, 'rb') as f:
        return base64.b64encode(f.read()).decode('ascii')


A400 = b64(os.path.join(FONT_DIR, 'andika-latin-400-normal.woff2'))
A700 = b64(os.path.join(FONT_DIR, 'andika-latin-700-normal.woff2'))

CHECK = r'''<!doctype html>
<!-- VERDE CHROMEBOOK CHECK. To test an update: change the letter A on the next line to B, then republish the site. -->
<script>var VERDE_VERSION = "A";</script>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Verde chromebook check</title>
<style>
@font-face{font-family:"Andika";src:url(data:font/woff2;base64,{{A400}}) format("woff2");font-weight:400;font-display:block}
@font-face{font-family:"Andika";src:url(data:font/woff2;base64,{{A700}}) format("woff2");font-weight:700;font-display:block}
:root{--leaf:#2f7d4f;--leaf-dark:#1d5236;--moss:#e9f4ec;--sun:#f2b632;--sun-soft:#fff4d6;--berry:#b23a48;--berry-soft:#fbe7ea;--ink:#1f2a24;--muted:#56665c;--card:#ffffff;--bg:#f4f9f3;--line:#cfe3d4}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font-family:"Andika",Verdana,serif;font-size:17px;line-height:1.45}
.wrap{max-width:980px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;align-items:center;gap:14px;margin-bottom:6px}
header svg{flex:none}
h1{font-size:34px;line-height:1;margin:0;color:var(--leaf-dark);letter-spacing:.5px}
.sub{color:var(--muted);margin:2px 0 0}
.note{background:var(--moss);border:1.5px solid var(--line);border-radius:12px;padding:10px 14px;margin:14px 0 18px}
h2{font-size:21px;margin:26px 0 8px;color:var(--leaf-dark)}
.card{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:6px 16px}
.row{display:grid;grid-template-columns:128px 1fr;gap:12px;padding:12px 0;border-bottom:1px solid #e6efe8}
.row:last-child{border-bottom:none}
.badge{align-self:start;display:inline-flex;align-items:center;justify-content:center;gap:6px;font-weight:700;border-radius:999px;padding:4px 10px;font-size:15px;min-height:32px;border:2px solid transparent;text-align:center}
.pass{background:#e3f3e8;color:#17502f;border-color:#8cc7a0}
.fail{background:var(--berry-soft);color:#7d1f2c;border-color:#e3a3ad}
.warn{background:var(--sun-soft);color:#6b4b00;border-color:#efcf7c}
.wait{background:#eef1ef;color:#44514a;border-color:#d4dbd6}
.ask{background:#e8f0fb;color:#1f3f73;border-color:#a9c1e8}
.t{font-weight:700}
.why{color:var(--muted);font-size:15.5px}
.det{font-size:14.5px;color:#34443a;margin-top:3px;overflow-wrap:anywhere}
button{font-family:inherit;font-size:16px;font-weight:700;border-radius:10px;border:2px solid var(--leaf);background:var(--leaf);color:#fff;padding:8px 14px;min-height:44px;cursor:pointer;margin:6px 6px 0 0}
button.ghost{background:#fff;color:var(--leaf-dark)}
button:disabled{opacity:.5;cursor:default}
button:focus-visible{outline:3px solid var(--sun);outline-offset:2px}
.yn{display:none}
.yn.show{display:block}
canvas#speed{width:100%;height:260px;display:block;border-radius:12px;background:#dff0e3;margin:8px 0}
textarea{width:100%;min-height:96px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px;border:2px solid var(--line);border-radius:10px;padding:10px;background:#fbfdfb}
ul.visits{margin:6px 0 0;padding-left:20px}
.verdict{list-style:none;padding-left:4px}.verdict li{margin:6px 0}
@media (max-width:560px){.row{grid-template-columns:1fr}.badge{justify-self:start}}
</style>
</head>
<body>
<div class="wrap">
<header>
  <svg width="52" height="52" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 60 C32 44 32 34 32 24" stroke="#1d5236" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M32 30 C18 30 8 20 8 6 C22 6 32 16 32 30Z" fill="#3e9a62"/><path d="M32 26 C44 26 56 18 56 4 C42 4 32 12 32 26Z" fill="#2f7d4f"/><path d="M32 30 C22 22 16 14 12 9" stroke="#bfe5cc" stroke-width="2" fill="none"/><path d="M32 26 C40 18 46 12 51 8" stroke="#bfe5cc" stroke-width="2" fill="none"/></svg>
  <div><h1>Verde</h1><p class="sub">Chromebook check · version <b id="ver">?</b></p></div>
</header>
<div class="note">This page tests whether Verde can run here. It collects nothing about students and sends nothing anywhere. The only outside contact is the connection check, which tries to download two small public files.</div>

<h2>1 · Saves on this device</h2>
<div class="card" id="visits"><div class="row"><span class="badge wait">… Checking</span><div>Reading saved visits.</div></div></div>

<h2>2 · Automatic checks</h2>
<div class="card" id="auto"></div>

<h2>3 · Checks that need you</h2>
<div class="card" id="manual"></div>

<h2>4 · Report code</h2>
<p class="why">When you're done, copy this and paste it back to Claude.</p>
<textarea id="report" readonly></textarea>
<button id="copy" class="ghost">Copy report code</button> <span id="copied" class="why"></span>

<h2>5 · What this means for Verde</h2>
<div class="card"><ul class="verdict" id="verdict"><li>Checking…</li></ul></div>
</div>

<script>
(function(){
'use strict';
var V = (typeof VERDE_VERSION === 'string') ? VERDE_VERSION : '?';
var $ = function(s){ return document.querySelector(s); };
$('#ver').textContent = V;
var R = {};
var LABEL = {pass:'✓ Works', fail:'✗ No', warn:'! Partly', wait:'… Checking', ask:'? Your turn'};

function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

var AUTO = [
 ['frame','Where it is running','Inside Google Sites, code runs in a separate box served from its own Google address.'],
 ['box','Room to play','Verde is designed for about 1024 × 640 pixels or more.'],
 ['store','Saving on this device','Verde saves the realm here after every action.'],
 ['idb','Backup save space','A second, larger save space for big realms.'],
 ['crypto','Teacher code lock','Lets Verde check the teacher code without the code being readable in the game files.'],
 ['gl','Graphics chip','The map and battles draw with the Chromebook\'s graphics chip (WebGL).'],
 ['voices','Read-aloud voices','Every line in Verde can be read aloud.'],
 ['net','Outside connections','Whether this box can download files from other sites. Verde won\'t need this if the whole game fits in one paste.'],
 ['fsavail','Full screen allowed','Whether Verde could fill the whole screen.']
];
var MANUAL = [
 ['speed','Speed','Animates 800 leaves for 5 seconds, then times a computer-player turn.','Run speed test'],
 ['sound','Sound','Plays a short four-note chime.','Play chime'],
 ['speak','Read-aloud','Reads one sentence aloud and checks word timing (used to animate talking portraits).','Read aloud'],
 ['full','Full screen','Tries to fill the screen for 3 seconds, then comes back.','Try full screen'],
 ['download','Download a save file','Saves a small test file called verde-test-save.json.','Download test save'],
 ['load','Load a save file','Pick the verde-test-save.json file you just downloaded.','Choose file'],
 ['tab','Open a new tab','Tries to open a blank tab and closes it after a moment.','Try new tab']
];

function build(){
  $('#auto').innerHTML = AUTO.map(function(a){
    return '<div class="row" id="r-'+a[0]+'"><span class="badge wait">'+LABEL.wait+'</span><div><div class="t">'+a[1]+'</div><div class="why">'+a[2]+'</div><div class="det"></div></div></div>';
  }).join('');
  $('#manual').innerHTML = MANUAL.map(function(m){
    var extra = '';
    if (m[0] === 'speed') extra = '<canvas id="speed" aria-label="Speed test animation"></canvas>';
    if (m[0] === 'load') extra = '<input type="file" id="file" accept=".json,application/json" style="display:none">';
    if (m[0] === 'sound' || m[0] === 'speak' || m[0] === 'download') extra += '<div class="yn" id="yn-'+m[0]+'"><span class="why">'+(m[0]==='download'?'Did a file download?':'Did you hear it?')+'</span><br><button data-yn="'+m[0]+'" data-v="yes">Yes</button><button class="ghost" data-yn="'+m[0]+'" data-v="no">No</button></div>';
    return '<div class="row" id="r-'+m[0]+'"><span class="badge ask">'+LABEL.ask+'</span><div><div class="t">'+m[1]+'</div><div class="why">'+m[2]+'</div>'+extra+'<button data-run="'+m[0]+'">'+m[3]+'</button><div class="det"></div></div></div>';
  }).join('');
}

function set(id, status, detail, code){
  R[id] = {status:status, detail:detail||'', code:code||status};
  var row = document.getElementById('r-'+id);
  if (row){
    var b = row.querySelector('.badge'); b.className = 'badge '+status; b.textContent = LABEL[status];
    row.querySelector('.det').innerHTML = esc(detail||'');
  }
  report();
}

/* ---------- 1. saves ---------- */
var KEY = 'verde-check-v1', store = null;
function visits(){
  var box = $('#visits');
  try {
    localStorage.setItem('verde-probe','1');
    var ok = localStorage.getItem('verde-probe') === '1';
    localStorage.removeItem('verde-probe');
    if (!ok) throw new Error('read-back failed');
    var data = null;
    try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e) { data = null; }
    if (!data || !Array.isArray(data.visits)) data = {first:new Date().toISOString(), visits:[]};
    data.visits.push({t:new Date().toISOString(), v:V});
    if (data.visits.length > 40) data.visits = data.visits.slice(-40);
    localStorage.setItem(KEY, JSON.stringify(data));
    store = data;
    var vers = [];
    data.visits.forEach(function(x){ if (vers[vers.length-1] !== x.v) vers.push(x.v); });
    var n = data.visits.length;
    var fmt = function(iso){ var d = new Date(iso); return d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})+', '+d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}); };
    var days = {}; data.visits.forEach(function(x){ days[x.t.slice(0,10)] = 1; });
    var nd = Object.keys(days).length;
    var msg, st;
    if (n === 1){ st = 'warn'; msg = 'Saving works right now. This is the first visit on this device, so the test isn\'t finished: open this page again tomorrow, and again after changing the version letter.'; }
    else if (vers.length > 1 && nd > 1){ st = 'pass'; msg = 'Saves lasted across days and across an update.'; }
    else if (vers.length > 1){ st = 'pass'; msg = 'Saves lasted through an update. Still to check: a different day.'; }
    else if (nd > 1){ st = 'pass'; msg = 'Saves lasted across days. Still to check: an update (change the version letter and republish).'; }
    else { st = 'warn'; msg = 'Saves lasted between visits today. Still to check: a different day, and an update.'; }
    var list = data.visits.slice(-8).reverse().map(function(x){ return '<li>'+esc(fmt(x.t))+' · version '+esc(x.v)+'</li>'; }).join('');
    box.innerHTML = '<div class="row"><span class="badge '+st+'">'+LABEL[st]+'</span><div><div class="t">Opened '+n+' time'+(n===1?'':'s')+' on this device · versions seen: '+esc(vers.join(' → '))+'</div><div class="why">'+esc(msg)+'</div><div class="det">First opened '+esc(fmt(data.first))+'. Most recent visits:</div><ul class="visits">'+list+'</ul></div></div>';
    R.visits = {status:st, code:'n'+n+',d'+nd+',v'+vers.join('')};
    set('store','pass','Wrote and read back a test save.','ok');
  } catch(e){
    box.innerHTML = '<div class="row"><span class="badge fail">'+LABEL.fail+'</span><div><div class="t">This box can\'t keep saves.</div><div class="why">The browser refused: '+esc(e && (e.name||e.message) || e)+'. A realm saved here would be lost.</div></div></div>';
    R.visits = {status:'fail', code:'none'};
    set('store','fail','Blocked: '+(e && (e.name||e.message) || e),'blocked');
  }
}

/* ---------- 2. automatic checks ---------- */
function frame(){
  var inFrame = false; try { inFrame = window.self !== window.top; } catch(e){ inFrame = true; }
  var origin = (location.origin && location.origin !== 'null') ? location.origin : 'a sealed box with no address (origin "null")';
  var host = (location.hostname || 'none');
  set('frame', 'pass', (inFrame ? 'Inside a frame. ' : 'Its own page (not in a frame). ')+'Address: '+origin, (inFrame?'frame':'top')+':'+host.replace(/^[^.]*-/,'*-'));
}
function box(){
  var w = window.innerWidth, h = window.innerHeight, sw = screen.width, sh = screen.height, dpr = window.devicePixelRatio || 1;
  var st = (w >= 1024 && h >= 600) ? 'pass' : (w >= 800 && h >= 480 ? 'warn' : 'fail');
  set('box', st, 'This box: '+w+' × '+h+'. Screen: '+sw+' × '+sh+' at '+dpr+'× sharpness. Touch points: '+(navigator.maxTouchPoints||0)+'.', w+'x'+h+'/'+sw+'x'+sh+'@'+dpr);
}
function idb(){
  return new Promise(function(res){
    var done = false; var fin = function(r){ if (!done){ done = true; res(r); } };
    setTimeout(function(){ fin({ok:false, err:'timed out'}); }, 4000);
    try {
      var req = indexedDB.open('verde-check', 1);
      req.onupgradeneeded = function(){ req.result.createObjectStore('s'); };
      req.onerror = function(){ fin({ok:false, err:(req.error && req.error.name) || 'error'}); };
      req.onsuccess = function(){
        var db = req.result;
        try {
          var tx = db.transaction('s','readwrite'); tx.objectStore('s').put({v:V, t:Date.now()}, 'probe');
          tx.oncomplete = function(){
            var g = db.transaction('s','readonly').objectStore('s').get('probe');
            g.onsuccess = function(){ fin({ok:!!(g.result && g.result.v === V)}); db.close(); };
            g.onerror = function(){ fin({ok:false, err:'read failed'}); };
          };
          tx.onerror = function(){ fin({ok:false, err:'write failed'}); };
        } catch(e){ fin({ok:false, err:e.name||String(e)}); }
      };
    } catch(e){ fin({ok:false, err:e.name||String(e)}); }
  }).then(function(r){ set('idb', r.ok?'pass':'fail', r.ok?'Wrote and read back a test record.':'Blocked: '+r.err, r.ok?'ok':'blocked'); });
}
function cryptoCheck(){
  if (!window.isSecureContext || !window.crypto || !crypto.subtle){ set('crypto','fail','Not available here (the page is not treated as secure).','no'); return Promise.resolve(); }
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode('verde')).then(function(d){
    set('crypto', d.byteLength === 32 ? 'pass' : 'fail', d.byteLength === 32 ? 'Secure page; hashing works.' : 'Unexpected result.', d.byteLength === 32 ? 'ok' : 'odd');
  }).catch(function(e){ set('crypto','fail','Blocked: '+(e.name||e),'blocked'); });
}
function gl(){
  var c = document.createElement('canvas'), g = null, ver = 0;
  try { g = c.getContext('webgl2'); if (g) ver = 2; else { g = c.getContext('webgl') || c.getContext('experimental-webgl'); if (g) ver = 1; } } catch(e){}
  if (!g){ set('gl','fail','WebGL is not available. Verde would fall back to slower drawing.','none'); return; }
  var r = ''; try { var ext = g.getExtension('WEBGL_debug_renderer_info'); r = ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); } catch(e){}
  var mt = g.getParameter(g.MAX_TEXTURE_SIZE);
  set('gl', ver === 2 ? 'pass' : 'warn', 'WebGL '+ver+'. Largest image: '+mt+' px. Chip: '+(r||'not reported'), 'webgl'+ver+',tex'+mt);
}
function voices(){
  return new Promise(function(res){
    if (!('speechSynthesis' in window)){ res(null); return; }
    var done = false;
    var fin = function(force){
      var vs = speechSynthesis.getVoices();
      if (!vs.length && !force) return;
      if (done) return; done = true; res(vs);
    };
    fin(false);
    try { speechSynthesis.addEventListener('voiceschanged', function(){ fin(false); }); } catch(e){}
    setTimeout(function(){ fin(true); }, 2500);
  }).then(function(vs){
    if (!vs){ set('voices','fail','Read-aloud is not available in this browser.','none'); return; }
    var en = vs.filter(function(v){ return /^en/i.test(v.lang); });
    var local = en.filter(function(v){ return v.localService; }).length;
    var st = en.length ? 'pass' : (vs.length ? 'warn' : 'fail');
    set('voices', st, vs.length+' voices, '+en.length+' English ('+local+' work offline). '+en.slice(0,4).map(function(v){ return v.name; }).join(' · '), 'v'+vs.length+',en'+en.length+',off'+local);
  });
}
function fetchCheck(url, test){
  var ac = ('AbortController' in window) ? new AbortController() : null;
  var t = setTimeout(function(){ if (ac) ac.abort(); }, 6000);
  return fetch(url, {signal: ac ? ac.signal : undefined, cache:'no-store'}).then(function(r){
    return r.text().then(function(txt){ clearTimeout(t); return {reach:true, ok: test ? test(txt) : true, status:r.status}; });
  }).catch(function(e){ clearTimeout(t); return {reach:false, err:e.name||String(e)}; });
}
function net(){
  return Promise.all([
    fetchCheck('https://cdn.jsdelivr.net/npm/phaser@3.80.1/package.json', function(t){ return /"name"\s*:\s*"phaser"/.test(t); }),
    fetchCheck('https://mdn.github.io/dom-examples/', null)
  ]).then(function(rs){
    var j = rs[0], g = rs[1];
    var jt = j.reach && j.ok ? 'reachable' : 'blocked';
    var gt = g.reach ? 'reachable' : 'blocked';
    var st = (jt === 'reachable' && gt === 'reachable') ? 'pass' : ((jt === 'reachable' || gt === 'reachable') ? 'warn' : 'fail');
    set('net', st, 'jsDelivr (code library site): '+jt+'. GitHub Pages (github.io): '+gt+'.', 'jsd-'+(jt==='reachable'?'ok':'no')+',ghio-'+(gt==='reachable'?'ok':'no'));
  });
}
function fsavail(){
  var ok = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  set('fsavail', ok ? 'pass' : 'fail', ok ? 'The page is allowed to ask for full screen.' : 'This box is not allowed to go full screen.', ok ? 'yes' : 'no');
}

/* ---------- 3. checks that need you ---------- */
function leafSprite(){
  var c = document.createElement('canvas'); c.width = c.height = 40; var s = c.getContext('2d');
  s.translate(20,20); s.rotate(-0.6);
  var g = s.createLinearGradient(-16,0,16,0); g.addColorStop(0,'#2f7d4f'); g.addColorStop(1,'#6cc08a');
  s.fillStyle = g; s.beginPath(); s.moveTo(-17,0); s.quadraticCurveTo(0,-13,17,0); s.quadraticCurveTo(0,13,-17,0); s.fill();
  s.strokeStyle = '#d6f0de'; s.lineWidth = 1.4; s.beginPath(); s.moveTo(-15,0); s.lineTo(15,0); s.stroke();
  return c;
}
function speed(){
  var cv = $('#speed'), W = cv.clientWidth || 600, H = 260, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
  var ctx = cv.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
  var sp = leafSprite(), N = 800, L = [];
  var seed = 11; var rnd = function(){ seed = (seed*1103515245 + 12345) & 0x7fffffff; return seed/0x7fffffff; };
  for (var i=0;i<N;i++) L.push({x:rnd()*W, y:rnd()*H, vx:(rnd()-.5)*60, vy:20+rnd()*50, a:rnd()*6.28, va:(rnd()-.5)*3});
  var frames = [], start = performance.now(), last = start;
  set('speed','wait','Running for 5 seconds…','running');
  return new Promise(function(res){
    function step(now){
      var dt = Math.min(0.05, (now-last)/1000); if (now - start > 250) frames.push(now-last); last = now;
      ctx.fillStyle = '#dff0e3'; ctx.fillRect(0,0,W,H);
      for (var i=0;i<N;i++){
        var p = L[i]; p.x += p.vx*dt; p.y += p.vy*dt; p.a += p.va*dt;
        if (p.y > H+20){ p.y = -20; p.x = rnd()*W; } if (p.x < -20) p.x = W+20; if (p.x > W+20) p.x = -20;
        ctx.setTransform(dpr*Math.cos(p.a), dpr*Math.sin(p.a), -dpr*Math.sin(p.a), dpr*Math.cos(p.a), dpr*p.x, dpr*p.y);
        ctx.drawImage(sp, -20, -20);
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      if (now - start < 5250) requestAnimationFrame(step);
      else {
        var secs = (now - start - 250)/1000, fps = frames.length/secs;
        var sorted = frames.slice().sort(function(a,b){ return a-b; });
        var p95 = sorted[Math.floor(sorted.length*0.95)] || 1000, low = 1000/p95;
        res({fps:Math.round(fps), low:Math.round(low)});
      }
    }
    requestAnimationFrame(step);
  }).then(function(f){
    var c = cpu();
    var st = (f.fps >= 50 && c.ms <= 400) ? 'pass' : ((f.fps >= 30 && c.ms <= 1200) ? 'warn' : 'fail');
    var word = f.fps >= 50 ? 'smooth' : (f.fps >= 30 ? 'playable' : 'slow');
    set('speed', st, 'Animation: '+f.fps+' frames per second on average ('+word+'), '+f.low+' at its slowest moments. Computer-player turn: '+c.ms+' ms.', 'fps'+f.fps+'/'+f.low+',cpu'+c.ms);
  });
}
function cpu(){
  // 200 path searches on a 64 × 64 hex grid: roughly the work of one computer player's turn.
  var n = 64, N = n*n, grid = new Uint8Array(N), seed = 7;
  var rnd = function(){ seed = (seed*1103515245 + 12345) & 0x7fffffff; return seed/0x7fffffff; };
  for (var i=0;i<N;i++) grid[i] = rnd() < 0.22 ? 1 : 0;
  var dist = new Int32Array(N), q = new Int32Array(N), nb = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
  var t0 = performance.now(), reached = 0;
  for (var run=0; run<200; run++){
    dist.fill(-1); var s = (run*997) % N; if (grid[s]) continue;
    var h = 0, tl = 0; q[tl++] = s; dist[s] = 0;
    while (h < tl){
      var cur = q[h++], cx = cur % n, cy = (cur/n)|0;
      for (var k=0;k<6;k++){
        var x = cx+nb[k][0], y = cy+nb[k][1];
        if (x<0||y<0||x>=n||y>=n) continue;
        var j = y*n+x; if (grid[j] || dist[j] >= 0) continue;
        dist[j] = dist[cur]+1; q[tl++] = j;
      }
    }
    reached += tl;
  }
  return {ms: Math.round(performance.now()-t0), reached: reached};
}
function chime(){
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC){ set('sound','fail','Web Audio is not available.','none'); return; }
  try {
    var ac = new AC(), t = ac.currentTime + 0.05;
    [523.25, 659.25, 783.99, 1046.5].forEach(function(f,i){
      var o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t+i*0.13); g.gain.linearRampToValueAtTime(0.25, t+i*0.13+0.02); g.gain.exponentialRampToValueAtTime(0.0001, t+i*0.13+0.7);
      o.connect(g); g.connect(ac.destination); o.start(t+i*0.13); o.stop(t+i*0.13+0.75);
    });
    set('sound','ask','Played. Audio state: '+ac.state+'.', 'played');
    $('#yn-sound').classList.add('show');
  } catch(e){ set('sound','fail','Blocked: '+(e.name||e),'blocked'); }
}
var boundaries = 0;
function speak(){
  if (!('speechSynthesis' in window)){ set('speak','fail','Read-aloud is not available.','none'); return; }
  try {
    speechSynthesis.cancel(); boundaries = 0;
    var u = new SpeechSynthesisUtterance('Welcome to Verde. Your realm is ready to grow.');
    var vs = speechSynthesis.getVoices();
    var v = vs.filter(function(x){ return /en-US/i.test(x.lang) && x.localService; })[0] || vs.filter(function(x){ return /en-US/i.test(x.lang); })[0] || vs.filter(function(x){ return /^en/i.test(x.lang); })[0];
    if (v) u.voice = v;
    u.rate = 0.95;
    u.onboundary = function(){ boundaries++; };
    u.onend = function(){ set('speak','ask','Finished speaking'+(v?' with "'+v.name+'"':'')+'. Word timing: '+(boundaries>0 ? 'yes ('+boundaries+' marks), so talking portraits can move their mouths in time.' : 'no, so talking portraits would use a simple loop instead.'), 'b'+boundaries); $('#yn-speak').classList.add('show'); };
    u.onerror = function(e){ set('speak','fail','Speech error: '+(e.error||'unknown'),'error'); };
    speechSynthesis.speak(u);
    set('speak','wait','Speaking…','speaking');
  } catch(e){ set('speak','fail','Blocked: '+(e.name||e),'blocked'); }
}
function full(){
  var el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req){ set('full','fail','Not supported.','none'); return; }
  try {
    var p = req.call(el);
    var ok = function(){ set('full','pass','Filled the screen.','ok'); setTimeout(function(){ try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch(e){} }, 3000); };
    if (p && p.then) p.then(ok).catch(function(e){ set('full','fail','Refused: '+(e.name||e)+'.','refused'); });
    else setTimeout(function(){ if (document.fullscreenElement || document.webkitFullscreenElement) ok(); else set('full','fail','Refused.','refused'); }, 600);
  } catch(e){ set('full','fail','Refused: '+(e.name||e)+'.','refused'); }
}
function download(){
  try {
    var data = {marker:'verde-test-save', version:V, made:new Date().toISOString(), realm:{name:'Test Grove', day:12, gold:'14.6'}};
    var blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'verde-test-save.json'; document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 3000);
    set('download','ask','Asked the browser to download verde-test-save.json.','asked');
    $('#yn-download').classList.add('show');
  } catch(e){ set('download','fail','Blocked: '+(e.name||e),'blocked'); }
}
function loadFile(){
  var inp = $('#file');
  inp.onchange = function(){
    var f = inp.files && inp.files[0]; if (!f){ return; }
    var rd = new FileReader();
    rd.onload = function(){
      try { var d = JSON.parse(rd.result); if (d && d.marker === 'verde-test-save') set('load','pass','Read "'+f.name+'" and found the test realm ('+d.realm.name+', day '+d.realm.day+').','ok'); else set('load','warn','Read the file, but it isn\'t the Verde test save.','wrongfile'); }
      catch(e){ set('load','warn','Read the file, but it isn\'t the Verde test save.','wrongfile'); }
    };
    rd.onerror = function(){ set('load','fail','Could not read the file.','readfail'); };
    rd.readAsText(f);
  };
  try { inp.click(); } catch(e){ set('load','fail','The file picker is blocked: '+(e.name||e),'blocked'); }
}
function tab(){
  try {
    var w = window.open('', '_blank');
    if (!w){ set('tab','fail','New tabs are blocked from this box.','blocked'); return; }
    try { w.document.write('<p style="font:20px Verdana,sans-serif;padding:20px">Verde check: a new tab opened. It will close itself.</p>'); } catch(e){}
    setTimeout(function(){ try { w.close(); } catch(e){} }, 1500);
    set('tab','pass','A new tab opened (and closed itself).','ok');
  } catch(e){ set('tab','fail','Blocked: '+(e.name||e),'blocked'); }
}

document.addEventListener('click', function(ev){
  var b = ev.target.closest && ev.target.closest('button'); if (!b) return;
  var run = b.getAttribute('data-run'), yn = b.getAttribute('data-yn');
  if (run === 'speed'){ b.disabled = true; speed().then(function(){ b.disabled = false; b.textContent = 'Run again'; }); }
  else if (run === 'sound') chime();
  else if (run === 'speak') speak();
  else if (run === 'full') full();
  else if (run === 'download') download();
  else if (run === 'load') loadFile();
  else if (run === 'tab') tab();
  else if (yn){
    var yes = b.getAttribute('data-v') === 'yes', prev = R[yn] ? R[yn].detail : '';
    set(yn, yes ? 'pass' : 'fail', prev + (yes ? ' You confirmed it worked.' : ' You reported it did not work.'), yes ? 'yes' : 'no');
    $('#yn-'+yn).classList.remove('show');
  }
  if (b.id === 'copy'){
    var ta = $('#report'); ta.focus(); ta.select();
    var done = function(m){ $('#copied').textContent = m; };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(function(){ done('Copied.'); }).catch(function(){ done(document.execCommand('copy') ? 'Copied.' : 'Selected. Press Ctrl+C to copy.'); });
      else done(document.execCommand('copy') ? 'Copied.' : 'Selected. Press Ctrl+C to copy.');
    } catch(e){ done('Selected. Press Ctrl+C to copy.'); }
  }
});
$('#report').addEventListener('focus', function(){ this.select(); });

/* ---------- 4 & 5. report and verdict ---------- */
function code(id){ return R[id] ? R[id].code : '-'; }
function report(){
  var d = new Date(), date = d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);
  var parts = ['VERDE-CHECK v1', 'ver '+V, date, 'where '+code('frame'), 'box '+code('box'), 'saves '+code('store')+' ('+(R.visits?R.visits.code:'-')+')', 'idb '+code('idb'), 'lock '+code('crypto'), 'gfx '+code('gl'), 'voices '+code('voices'), 'net '+code('net'), 'fsallowed '+code('fsavail'), 'speed '+code('speed'), 'sound '+code('sound'), 'speak '+code('speak'), 'full '+code('full'), 'dl '+code('download'), 'load '+code('load'), 'tab '+code('tab')];
  $('#report').value = parts.join(' · ');
  verdict();
}
function st(id){ return R[id] ? R[id].status : null; }
function verdict(){
  var out = [];
  var sv = R.visits ? R.visits.status : null;
  if (st('store') === 'fail') out.push('✗ Saves: this box can\'t keep saves, so Verde can\'t live here as is. Next step: test the GitHub Pages route.');
  else if (sv === 'pass' && R.visits.code.indexOf('d1,') === -1 && /v[A-Z?]{2,}/.test(R.visits.code)) out.push('✓ Saves: they lasted across days and through an update.');
  else if (st('store') === 'pass') out.push('! Saves: working so far. Finish the test by opening this page tomorrow, and again after changing the version letter and republishing.');
  var s = R.speed;
  if (s && /fps/.test(s.code)){ out.push((s.status==='pass'?'✓':(s.status==='warn'?'!':'✗'))+' Speed: '+(s.status==='pass'?'smooth enough for Verde.':(s.status==='warn'?'playable; Verde would use lighter effects on this machine.':'too slow; Verde would need a reduced mode.'))); }
  else out.push('… Speed: press "Run speed test".');
  if (st('box') === 'pass') out.push('✓ Room to play: the box is big enough.');
  else if (st('box')) out.push('! Room to play: the box is small. '+(st('fsavail')==='pass'?'Full screen is allowed, so Verde can offer a full-screen button.':'Full screen is not allowed here, so the box size in the Site matters. Make the embed as large as the page allows.'));
  if (st('net') === 'pass') out.push('✓ Outside connections work, so a small launcher in the Site could load a larger game from elsewhere.');
  else if (st('net') === 'warn') out.push('! Only some outside sites are reachable (see row "Outside connections").');
  else if (st('net') === 'fail') out.push('! Outside sites are blocked from this box, so the whole game would have to fit in one paste.');
  out.push('… Size: paste the 1 MB, 5 MB and 15 MB size probes into embeds to find how big one paste can be.');
  $('#verdict').innerHTML = out.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('');
}

build(); report();
visits(); frame(); box(); gl(); fsavail();
idb(); cryptoCheck(); voices(); net();
window.addEventListener('resize', box);
})();
</script>
</body>
</html>
'''

PROBE = r'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Verde size probe {{LABEL}}</title>
<style>body{margin:0;background:#f4f9f3;color:#1f2a24;font-family:Verdana,sans-serif;padding:20px}.card{background:#fff;border:2px solid #cfe3d4;border-radius:14px;padding:18px 20px;max-width:680px}.k{color:#56665c;font-size:15px}.big{font-size:26px;font-weight:700;margin:6px 0}code{background:#eef5ef;padding:2px 6px;border-radius:6px}</style></head>
<body><div class="card"><div class="k">Verde · size probe · {{LABEL}}</div><div class="big" id="res">Checking…</div><div id="det" class="k"></div><p>Report code: <code id="code">-</code></p></div>
<script type="text/plain" id="ballast">{{BALLAST}}</script>
<script>
(function(){
var el = document.getElementById('ballast'), s = el ? el.textContent : '';
var h = 0x811c9dc5; for (var i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
var want = {{LEN}}, wantH = {{HASH}};
var ok = (s.length === want && h === wantH);
document.getElementById('res').textContent = ok ? '✓ All {{LABEL}} arrived intact' : '✗ The paste arrived damaged or cut short';
document.getElementById('det').textContent = 'Expected ' + want.toLocaleString() + ' characters; found ' + s.length.toLocaleString() + '.';
document.getElementById('code').textContent = 'SIZE-{{LABEL}} ' + (ok ? 'ok' : 'bad ' + s.length);
})();
</script>
</body></html>
'''


def fnv1a(s):
    h = 0x811c9dc5
    for ch in s:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xffffffff
    return h


def ballast(n, seed):
    rng = random.Random(seed)
    alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    chars = []
    for i in range(n):
        if i % 1000 == 999:
            chars.append('\n')
        else:
            chars.append(alphabet[rng.randrange(64)])
    return ''.join(chars)


check = CHECK.replace('{{A400}}', A400).replace('{{A700}}', A700)
with open(os.path.join(OUT, 'verde-chromebook-check.html'), 'w', encoding='utf-8') as f:
    f.write(check)
with open(os.path.join(OUT, 'verde-chromebook-check.txt'), 'w', encoding='utf-8') as f:
    f.write(check)

for label, n in (('1MB', 1_000_000), ('5MB', 5_000_000), ('15MB', 15_000_000)):
    b = ballast(n, seed=n)
    page = (PROBE.replace('{{LABEL}}', label).replace('{{LEN}}', str(len(b)))
            .replace('{{HASH}}', str(fnv1a(b))).replace('{{BALLAST}}', b))
    with open(os.path.join(OUT, f'verde-size-probe-{label}.txt'), 'w', encoding='utf-8') as f:
        f.write(page)

for fn in sorted(os.listdir(OUT)):
    print(fn, os.path.getsize(os.path.join(OUT, fn)))
