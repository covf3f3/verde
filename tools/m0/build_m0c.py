"""Verde · Milestone 0 · Chromebook check, versions C and D (loaded through the permanent launcher).

C and D are the same page with a different version letter. The launcher in the Google Site loads
play/launch.js from jsDelivr, and launch.js loads one of these pages, pinned to a git tag.
Switching launch.js from C to D is a real game update that never touches the Site's embed box,
so the save history should read C -> D.

Run:  python3 tools/m0/build_m0c.py <fontsource-files-dir> play/check
Fonts: npm i @fontsource/andika@5 (in a scratch folder), then pass .../node_modules/@fontsource/andika/files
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
<!-- VERDE CHROMEBOOK CHECK, VERSION {{VER}}. Loaded by the permanent launcher from jsDelivr. Never pasted into the Site. -->
<script>var VERDE_VERSION = "{{VER}}";</script>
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
 ['boot','How it was loaded','Through the permanent launcher in the Site, which downloads the game from GitHub by way of jsDelivr.'],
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
 ['voicepick','Pick the best voice','Lists the best-sounding English voices. Play a few, then choose one. Play the same voice twice to see whether the second start is quicker.','Show voices'],
 ['clip','Copy and paste','Copies a test line. Then click in the box and press Ctrl+V to paste it.','Copy test line'],
 ['savecode','Save code','Turns a large test realm into a code you can copy, then loads it back. This is the backup plan, since downloads are blocked in the Site.','Make save code']
];

function build(){
  $('#auto').innerHTML = AUTO.map(function(a){
    return '<div class="row" id="r-'+a[0]+'"><span class="badge wait">'+LABEL.wait+'</span><div><div class="t">'+a[1]+'</div><div class="why">'+a[2]+'</div><div class="det"></div></div></div>';
  }).join('');
  $('#manual').innerHTML = MANUAL.map(function(m){
    var extra = '';
    if (m[0] === 'speed') extra = '<canvas id="speed" aria-label="Speed test animation"></canvas>';
    if (m[0] === 'sound') extra += '<div class="yn" id="yn-'+m[0]+'"><span class="why">Did you hear it?</span><br><button data-yn="'+m[0]+'" data-v="yes">Yes</button><button class="ghost" data-yn="'+m[0]+'" data-v="no">No</button></div>';
    var after = '';
    if (m[0] === 'voicepick') after = '<div id="voicelist"></div>';
    if (m[0] === 'clip') after = '<input id="pastebox" placeholder="Click here, then press Ctrl+V" style="font:inherit;width:100%;max-width:420px;padding:8px 10px;border:2px solid var(--line);border-radius:10px;margin-top:8px">';
    if (m[0] === 'savecode') after = '<div id="savewrap" style="display:none"><div class="why" id="saveinfo"></div><textarea id="savecode" readonly style="min-height:70px"></textarea><button class="ghost" data-run="savecopy">Copy save code</button><div class="why" style="margin-top:8px">Now paste the save code here and load it:</div><textarea id="saveload" style="min-height:70px" placeholder="Paste the save code here (Ctrl+V)"></textarea><button data-run="saveload">Load save code</button></div>';
    return '<div class="row" id="r-'+m[0]+'"><span class="badge ask">'+LABEL.ask+'</span><div><div class="t">'+m[1]+'</div><div class="why">'+m[2]+'</div>'+extra+'<button data-run="'+m[0]+'">'+m[3]+'</button>'+after+'<div class="det"></div></div></div>';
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
  var o = window.origin || location.origin;
  var origin = (o && o !== 'null') ? o : 'a sealed box with no address (origin "null")';
  var host = (o && o !== 'null') ? o.replace(/^https?:\/\//,'') : 'none';
  set('frame', 'pass', (inFrame ? 'Inside a frame. ' : 'Its own page (not in a frame). ')+'Address: '+origin, (inFrame?'frame':'top')+':'+host);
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

function bootInfo(){
  var L = null, B = null;
  try { L = window.parent && window.parent.VERDE_LAUNCH; B = window.parent && window.parent.VERDE_BOOT; } catch(e){}
  if (!L){ set('boot','warn','Not loaded through the launcher (opened some other way).','direct'); return; }
  set('boot','pass','Launcher got its instructions from '+(B && B.from ? B.from : 'unknown')+'. Game version '+L.version+' (tag '+L.tag+') came from '+L.from+'.', 'v'+L.version+'@'+L.tag+',from-'+String(L.from).replace(/[^a-z0-9.]+/gi,'-')+',boot-'+String(B && B.from || '-').replace(/^https:\/\//,'').replace(/[^a-z0-9.]+/gi,'-'));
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
    var capped = Math.abs(f.fps-30) <= 2 && Math.abs(f.low-30) <= 3;
    var st = (f.fps >= 50 && c.ms <= 400) ? 'pass' : ((f.fps >= 28 && c.ms <= 1200) ? (capped ? 'pass' : 'warn') : 'fail');
    var word = f.fps >= 50 ? 'smooth' : (f.fps >= 28 ? 'playable' : 'slow');
    set('speed', st, 'Animation: '+f.fps+' frames per second on average ('+word+'), '+f.low+' at its slowest moments.'+(capped ? ' The rate is pinned at exactly 30, so the browser is capping it (battery saver usually does this). That\'s fine for a turn-based game.' : '')+' Computer-player turn: '+c.ms+' ms.', 'fps'+f.fps+'/'+f.low+(capped?'cap':'')+',cpu'+c.ms);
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
/* voice sampler */
var VOICE_KEY = 'verde-voice', VOICES = [];
function voiceScore(v){
  var n = v.name, s = 0;
  if (/natural/i.test(n)) s += 60;
  if (/neural|enhanced|premium|wavenet|studio/i.test(n)) s += 40;
  if (/google/i.test(n)) s += 20;
  if (/en-US/i.test(v.lang)) s += 10;
  if (v.localService) s += 5;
  if (/espeak|chrome ?os|robot/i.test(n)) s -= 30;
  return s;
}
function voicePick(){
  if (!('speechSynthesis' in window)){ set('voicepick','fail','Read-aloud is not available.','none'); return; }
  var vs = speechSynthesis.getVoices().filter(function(v){ return /^en/i.test(v.lang); });
  if (!vs.length){ set('voicepick','warn','No English voices reported yet. Wait a moment and press again.','none-yet'); return; }
  vs.sort(function(a,b){ return voiceScore(b) - voiceScore(a); });
  VOICES = vs.slice(0, 10);
  var saved = null; try { saved = localStorage.getItem(VOICE_KEY); } catch(e){}
  $('#voicelist').innerHTML = '<div class="why" style="margin-top:8px">'+(saved ? 'Saved choice: '+esc(saved)+'. ' : '')+'The '+VOICES.length+' most natural-sounding of '+vs.length+' English voices on this Chromebook:</div>' + VOICES.map(function(v,i){
    return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 0;border-top:1px solid #e6efe8"><span style="flex:1 1 260px"><b>'+esc(v.name)+'</b> <span class="why">'+esc(v.lang)+(v.localService?' · works offline':' · needs internet')+'</span><br><span class="why" id="vd-'+i+'"></span></span><button class="ghost" data-run="vplay" data-i="'+i+'">▶ Play</button><button class="ghost" data-run="vchoose" data-i="'+i+'">Choose</button></div>';
  }).join('');
  set('voicepick','ask','Play a few voices, then choose the one that sounds best.','listed'+VOICES.length);
}
function voicePlay(i){
  var v = VOICES[i]; if (!v) return;
  speechSynthesis.cancel();
  var u = new SpeechSynthesisUtterance('Hark! The harvest is in, Your Majesty. Shall we plant a new town by the river?');
  u.voice = v; u.lang = v.lang; u.rate = 0.95;
  var t0 = performance.now(), marks = 0, el = document.getElementById('vd-'+i);
  if (el) el.textContent = 'Waiting for the voice to start…';
  u.onstart = function(){ v.__delay = Math.round(performance.now() - t0); if (el) el.textContent = 'Started after '+v.__delay+' ms.'; };
  u.onboundary = function(){ marks++; };
  u.onend = function(){ if (el) el.textContent = 'Started after '+(v.__delay != null ? v.__delay : '?')+' ms · word timing: '+(marks > 0 ? 'yes' : 'no')+'.'; v.__marks = marks; };
  u.onerror = function(e){ if (el) el.textContent = 'Error: '+(e.error || 'unknown'); };
  speechSynthesis.speak(u);
}
function voiceChoose(i){
  var v = VOICES[i]; if (!v) return;
  var stored = false; try { localStorage.setItem(VOICE_KEY, v.name); stored = localStorage.getItem(VOICE_KEY) === v.name; } catch(e){}
  set('voicepick','pass','Chose "'+v.name+'"'+(v.__delay != null ? ' (started after '+v.__delay+' ms)' : '')+(stored ? '. Saved, so Verde can remember it.' : '.'), 'chose:'+v.name.replace(/·/g,' ')+(v.__delay != null ? '@'+v.__delay+'ms' : '')+(v.localService ? ',offline' : ',online'));
}

/* copy and paste */
var CLIP = '';
function copyText(text, done){
  var fallback = function(){
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch(e){}
    ta.remove(); done(ok, 'select-copy');
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ done(true, 'clipboard'); }).catch(fallback);
    else fallback();
  } catch(e){ fallback(); }
}
function clipTest(){
  CLIP = 'VERDE-PASTE-TEST-' + Math.floor(Math.random()*9000 + 1000);
  copyText(CLIP, function(ok, how){
    if (ok) set('clip','ask','Copied with '+how+'. Now click in the box and press Ctrl+V.','copied-'+how);
    else set('clip','warn','The Copy button is blocked here, so students would select and press Ctrl+C. Try it: select this code and copy it, then paste it in the box → '+CLIP,'copy-blocked');
  });
}
document.addEventListener('input', function(ev){
  if (ev.target && ev.target.id === 'pastebox' && CLIP && ev.target.value.indexOf(CLIP) !== -1){
    var prev = R.clip ? R.clip.code : 'copied';
    set('clip','pass','Copy and paste both work in this box.', prev.replace(/\+pasted$/,'')+'+pasted');
  }
});

/* save codes */
function fakeRealm(){
  var seed = 42, rnd = function(){ seed = (seed*1103515245 + 12345) & 0x7fffffff; return seed/0x7fffffff; };
  var W = 48, H = 48, tiles = [], fog = [], t = 0, f = 1;
  for (var y=0;y<H;y++){ var row = '', fr = ''; for (var x=0;x<W;x++){ if (rnd() < 0.3) t = Math.floor(rnd()*7); if (rnd() < 0.15) f = 1 - f; row += 'gfhmwsd'[t]; fr += f; } tiles.push(row); fog.push(fr); }
  var towns = []; for (var i=0;i<6;i++) towns.push({name:'Town '+(i+1), x:Math.floor(rnd()*W), y:Math.floor(rnd()*H), pop:3+Math.floor(rnd()*9), food:'12.75', stone:'4 3/8', queue:['granary','well'], built:['hall','market','farm','farm','workshop']});
  var units = []; for (var j=0;j<24;j++) units.push({kind:['archer','spear','bee','bear'][j%4], n:5+Math.floor(rnd()*20), x:Math.floor(rnd()*W), y:Math.floor(rnd()*H), mp:'2.5'});
  var garden = []; for (var k=0;k<400;k++) garden.push({s:['NBT3b','NBT7a','NBT7m','NF1','NF3'][k%5], d:1+Math.floor(k/8), ok:rnd() < 0.75 ? 1 : 0, e:rnd() < 0.2 ? 'tops-bottoms' : ''});
  return {marker:'verde-test-save', v:V, ruler:{name:'Queen Marigold', realm:'Mossmere'}, day:47, gold:'214.63', tiles:tiles, fog:fog, towns:towns, units:units, lore:['seedcraft','masonry','surveying'], garden:garden};
}
function squeeze(str){ var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)).catch(function(){}); w.close().catch(function(){}); return new Response(cs.readable).arrayBuffer().then(function(b){ return new Uint8Array(b); }); }
function unsqueeze(u8){ var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(u8).catch(function(){}); w.close().catch(function(){}); return new Response(ds.readable).text(); }
function toB64(u8){ var s = ''; for (var i=0;i<u8.length;i+=0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i+0x8000)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function fromB64(str){ str = str.replace(/-/g,'+').replace(/_/g,'/'); while (str.length % 4) str += '='; var bin = atob(str), u = new Uint8Array(bin.length); for (var i=0;i<bin.length;i++) u[i] = bin.charCodeAt(i); return u; }
var SAVELEN = 0;
function saveCode(){
  if (!('CompressionStream' in window)){ set('savecode','fail','This browser can\'t compress save codes.','nocompress'); return; }
  var json = JSON.stringify(fakeRealm());
  squeeze(json).then(function(u8){
    var c = 'VERDE1.' + toB64(u8); SAVELEN = c.length;
    $('#savewrap').style.display = 'block';
    $('#saveinfo').textContent = 'A test realm on day 47 with 6 towns and 24 armies: '+json.length.toLocaleString()+' characters of data, squeezed into a '+c.length.toLocaleString()+'-character save code.';
    $('#savecode').value = c;
    set('savecode','ask','Made a '+c.length.toLocaleString()+'-character save code. Copy it, paste it in the second box, and press Load.','len'+c.length);
  }).catch(function(e){ set('savecode','fail','Could not make a code: '+(e.name||e),'error'); });
}
function saveCopy(){
  copyText($('#savecode').value, function(ok){ $('#saveinfo').textContent = ok ? 'Copied. Now paste it in the box below (Ctrl+V) and press Load.' : 'The Copy button is blocked. Click in the code, press Ctrl+A, then Ctrl+C.'; });
}
function saveLoad(){
  var txt = ($('#saveload').value || '').replace(/\s+/g,''), lenTag = 'len'+SAVELEN;
  if (txt.indexOf('VERDE1.') !== 0){ set('savecode','warn','That isn\'t a Verde save code. Paste the whole code, starting with VERDE1.', lenTag+',badpaste'); return; }
  try {
    unsqueeze(fromB64(txt.slice(7))).then(function(s){
      var d = JSON.parse(s);
      if (d.marker === 'verde-test-save') set('savecode','pass','Loaded the realm back: '+d.ruler.name+' of '+d.ruler.realm+', day '+d.day+', '+d.towns.length+' towns. Save codes work here.', lenTag+',roundtrip-ok');
      else set('savecode','warn','The code opened, but it isn\'t the test realm.', lenTag+',odd');
    }).catch(function(){ set('savecode','fail','The pasted code was damaged or cut short.', lenTag+',damaged'); });
  } catch(e){ set('savecode','fail','The pasted code was damaged or cut short.', lenTag+',damaged'); }
}

document.addEventListener('click', function(ev){
  var b = ev.target.closest && ev.target.closest('button'); if (!b) return;
  var run = b.getAttribute('data-run'), yn = b.getAttribute('data-yn');
  if (run === 'speed'){ b.disabled = true; speed().then(function(){ b.disabled = false; b.textContent = 'Run again'; }); }
  else if (run === 'sound') chime();
  else if (run === 'voicepick') voicePick();
  else if (run === 'vplay') voicePlay(+b.getAttribute('data-i'));
  else if (run === 'vchoose') voiceChoose(+b.getAttribute('data-i'));
  else if (run === 'clip') clipTest();
  else if (run === 'savecode') saveCode();
  else if (run === 'savecopy') saveCopy();
  else if (run === 'saveload') saveLoad();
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
  var parts = ['VERDE-CHECK v3', 'ver '+V, date, 'boot '+code('boot'), 'where '+code('frame'), 'box '+code('box'), 'saves '+code('store')+' ('+(R.visits?R.visits.code:'-')+')', 'idb '+code('idb'), 'lock '+code('crypto'), 'gfx '+code('gl'), 'voices '+code('voices'), 'net '+code('net'), 'fsallowed '+code('fsavail'), 'speed '+code('speed'), 'sound '+code('sound'), 'voice '+code('voicepick'), 'clip '+code('clip'), 'savecode '+code('savecode')];
  $('#report').value = parts.join(' · ');
  verdict();
}
function st(id){ return R[id] ? R[id].status : null; }
function verdict(){
  var out = [];
  var vc = R.visits ? R.visits.code : '';
  var m = /n(\d+),d(\d+),v([A-Z?]+)/.exec(vc) || [];
  var n = +m[1] || 0, nd = +m[2] || 0, vers = m[3] || '';
  if (st('store') === 'fail') out.push('✗ Saves: this box can\'t keep saves.');
  else if (vers.length >= 2) out.push('✓ Saves survived a game update ('+vers.split('').join(' → ')+'), so updates won\'t wipe realms.' + (nd > 1 ? ' They also lasted across days.' : ' Still to check: open this page again tomorrow.'));
  else if (V === 'C' && n === 1) out.push('! First visit in the launcher\'s box. Saves work; next comes the update test (version D).');
  else if (V !== 'C' && n === 1) out.push('✗ This box has no record of version C. If C was opened on this same Chromebook and account, the update reset the saves.');
  else if (st('store') === 'pass') out.push('! Saves are working. Keep opening this page on the same Chromebook to finish the test.');
  var s = R.speed;
  if (s && /fps/.test(s.code)) out.push((s.status==='pass'?'✓':(s.status==='warn'?'!':'✗'))+' Speed: '+(s.status==='pass'?'fine for Verde.':(s.status==='warn'?'playable; Verde would use lighter effects here.':'too slow; Verde would need a reduced mode.')));
  else out.push('… Speed: press "Run speed test".');
  if (st('box') === 'pass') out.push('✓ Room to play: the box is big enough.');
  else if (st('box')) out.push('! Room to play: the box is small, and full screen is blocked in Sites. Verde is designed to fit 1024 × 576, scaled to whatever box it gets.');
  out.push('✓ Size: a 15 MB paste arrived intact (tested Dec 17).');
  out.push('✗ Downloads: blocked in the Site (Dec 17), so save codes are the backup.');
  var sc = R.savecode;
  if (sc && sc.status === 'pass') out.push('✓ Save codes: a big realm fits in a '+(SAVELEN ? SAVELEN.toLocaleString()+'-character' : '')+' code that copies and loads back.');
  else out.push('… Save codes: press "Make save code", then copy, paste and load.');
  var vp = R.voicepick;
  if (vp && vp.status === 'pass') out.push('✓ Voice: '+vp.detail.split('.')[0].replace(/^Chose /,'chose ')+'.');
  else out.push('… Voice: press "Show voices", play a few and choose one.');
  $('#verdict').innerHTML = out.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('');
}

build(); report();
bootInfo(); visits(); frame(); box(); gl(); fsavail();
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


base = CHECK.replace('{{A400}}', A400).replace('{{A700}}', A700)
for ver in ('C', 'D'):
    with open(os.path.join(OUT, f'verde-check-{ver}.html'), 'w', encoding='utf-8') as f:
        f.write(base.replace('{{VER}}', ver))
    print(f'verde-check-{ver}.html', os.path.getsize(os.path.join(OUT, f'verde-check-{ver}.html')))
