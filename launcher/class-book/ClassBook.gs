/**
 * VERDE · a teacher's class book · paste the built ClassBook.gs into the Apps Script of a new Google Sheet.
 *
 * It lives in ONE teacher's own Google Drive. Students' numbers go from their school sign-in straight into this Sheet, and only
 * the teacher (and anyone the teacher shares the Sheet with) can open it. Nothing here goes to GitHub, Claude or anyone else.
 *
 * Ask the district before any student sends numbers: this is student data, tied to a school email address.
 *
 * What the 🌱 Verde menu does:
 *   Set up my class            makes the Google Form students submit, and this class's code
 *   Show my class code         the code again
 *   Refresh the pages          reads everything that has come in, and fills in Class, Mistakes and Log
 *   Automatic sending…         off until the teacher turns it on; needs the district's okay and a web app (see "How to")
 *   Erase all the numbers…     for the end of the year
 *
 * Built from launcher/class-book/ in github.com/covf3f3/verde by tools/launcher/build_class_book.ts, which adds the names of the
 * skills and the mistakes (VERDE_NAMES) so they match the game's.
 */

/** When a student goes to the top of the Class page. Claude's cutoffs (12/24/2026), not anyone's rule: change them here. */
var VERDE_LOOK = { few: 5, low: 50, same: 3, stories: 6, stale: 7, most: 2 };

/* ================================================================ reading what a game sends (no Google calls) */

/** The same small check the game puts on the end of its line (classlink.ts, checkOf). */
function verdeCheck_(text) {
  var h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}

/** One line of numbers from the game, or null if it isn't a whole, unchanged one. */
function verdeRead_(raw) {
  var text = String(raw || '').trim().replace(/\s+/g, ' ');
  var m = /^(verde1 .+) end\.([a-z0-9]+)$/.exec(text);
  if (!m || text.length > 4000 || !/^[A-Za-z0-9. -]+$/.test(text) || verdeCheck_(m[1]) !== m[2]) return null;
  var out = { on: '', day: 0, realm: 1, units: {}, skills: {}, ideas: [], win: [0, 0, 0], story: [0, 0, 0], check: [0, 0, 0, 0], chart: [0, 0, 0, 0, 0, 0], pins: [0, 0, 0], see: [0, 0, 0, 0] };
  m[1].split(' ').slice(1).forEach(function (word) {
    var p = word.split('.'), k = p[0], n = p.slice(1).map(Number);
    if (k === 'on') { if (/^\d{4}-\d\d-\d\d$/.test(p[1])) out.on = p[1]; }
    else if (k === 'day') out.day = n[0];
    else if (k === 'realm') out.realm = n[0];
    else if (/^u\d+$/.test(k)) out.units[k.slice(1)] = n.slice(0, 2);
    else if (k === 'idea') out.ideas.push({ skill: p[1], idea: p[2], n: Number(p[3]), lately: Number(p[4]) || 0 });
    else if (out[k] && Array.isArray(out[k]) && k !== 'ideas') out[k] = n;
    else if (VERDE_NAMES.skills[k] && n.length >= 11) out.skills[k] = { step: n[0], steps: n[1], n: n[2], first: n[3], second: n[4], helped: n[5], missed: n[6], last: p[8], f14: n[8], n14: n[9], rest: n[10] };
  });
  return out.on ? out : null;
}

function verdePct_(x, n) { return n ? Math.floor((200 * x + n) / (2 * n)) : 0; }
function verdeDays_(from, to) { return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000); }
function verdeShort_(iso) { return iso ? Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10)) : ''; }
/** The Monday of a day's week. */
function verdeWeek_(iso) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }

/**
 * Everything that has come in, as the pages show it. `sent`: [{at (ms), who (email), text}]; `students`: {email: {name, group}};
 * `today`: 2027-01-15. Returns {latest, unread, classRows, mistakes, log}.
 */
function verdeBook_(sent, students, today) {
  var by = {}, unread = [];
  sent.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (s) {
    var who = String(s.who || '').trim().toLowerCase(), x = verdeRead_(s.text);
    if (!who || !x) { if (s.text) unread.push({ at: s.at, who: who }); return; }
    (by[who] = by[who] || []).push({ at: s.at, x: x });
  });
  var order = VERDE_NAMES.order, everyone = Object.keys(by), latest = {}, taught = {};
  Object.keys(students).forEach(function (w) { if (everyone.indexOf(w) < 0) everyone.push(w); });
  everyone.forEach(function (w) {
    var list = by[w] || [];
    latest[w] = list.length ? list[list.length - 1].x : null; // the newest one sent: a student with two realms sends the one being played
    if (latest[w]) Object.keys(latest[w].skills).forEach(function (s) { if (latest[w].skills[s].n) taught[s] = true; });
  });
  var name = function (w) { return (students[w] && students[w].name) || w.split('@')[0]; }, group = function (w) { return (students[w] && students[w].group) || ''; };
  var skills = order.filter(function (s) { return taught[s]; });
  var classRows = everyone.map(function (w) {
    var x = latest[w], why = [];
    if (!x) return { who: w, name: name(w), group: group(w), sent: '', day: '', units: {}, skills: {}, why: ['Has not sent any numbers yet'], score: 9 };
    var gap = verdeDays_(x.on, today);
    skills.forEach(function (s) {
      var k = x.skills[s];
      if (k && k.n14 >= VERDE_LOOK.few && verdePct_(k.f14, k.n14) < VERDE_LOOK.low) why.push({ at: 1 - k.f14 / k.n14, text: VERDE_NAMES.skills[s].name + ': ' + k.f14 + ' of ' + k.n14 + ' right on the first try, last 2 weeks' });
    });
    if (x.story[0] + x.story[1] + x.story[2] >= VERDE_LOOK.stories && x.story[1] * 3 >= x.story[0] + x.story[1] + x.story[2]) why.push({ at: 0.6, text: 'Stories: ' + x.story[1] + ' of ' + (x.story[0] + x.story[1] + x.story[2]) + ' first answers came from a different operation' });
    x.ideas.filter(function (i) { return i.lately >= VERDE_LOOK.same; }).forEach(function (i) { why.push({ at: 0.45 + i.lately / 100, text: verdeSkill_(i.skill) + ': ' + verdeIdea_(i.idea) + ' (' + i.lately + ' times in 2 weeks)' }); });
    why.sort(function (a, b) { return b.at - a.at; });
    var score = why.reduce(function (n, y) { return n + y.at; }, 0) + (gap > VERDE_LOOK.stale ? 5 : 0);
    why = why.slice(0, VERDE_LOOK.most).map(function (y) { return y.text; });
    if (gap > VERDE_LOOK.stale) why.unshift('No new numbers since ' + verdeShort_(x.on));
    return { who: w, name: name(w), group: group(w), sent: x.on, day: x.day, units: x.units, skills: x.skills, why: why, score: score };
  }).sort(function (a, b) { return b.score - a.score || a.name.localeCompare(b.name); });

  var groups = {};
  everyone.forEach(function (w) { if (latest[w]) latest[w].ideas.forEach(function (i) { var key = i.skill + ':' + i.idea, g = (groups[key] = groups[key] || { skill: i.skill, idea: i.idea, times: 0, who: [] }); g.times += i.n; g.who.push(name(w) + ' (' + i.n + ')'); }); });
  var mistakes = Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.who.length - a.who.length || b.times - a.times; });

  var log = []; // one row for each student and week: the week's last numbers, in the data log's order
  everyone.forEach(function (w) {
    var weeks = {};
    (by[w] || []).forEach(function (e) { weeks[verdeWeek_(e.x.on)] = e.x; });
    Object.keys(weeks).forEach(function (k) { log.push({ week: k, name: name(w), group: group(w), x: weeks[k] }); });
  });
  log.sort(function (a, b) { return a.week < b.week ? 1 : a.week > b.week ? -1 : a.name.localeCompare(b.name); });
  return { by: by, latest: latest, unread: unread, skills: skills, classRows: classRows, mistakes: mistakes, log: log };
}
function verdeIdea_(id) { return VERDE_NAMES.ideas[id] || id; }
function verdeSkill_(id) { return VERDE_NAMES.skills[id] ? VERDE_NAMES.skills[id].name : id; }

/** One skill in a student's row: the step, and first tries over the last 2 weeks (all of them, when there have been too few). */
function verdeCell_(k) {
  if (!k) return { text: '', color: '' };
  var few = k.n14 < VERDE_LOOK.few, n = few ? k.n : k.n14, f = few ? k.first : k.f14, step = 'step ' + k.step + (k.rest ? ' 😴' : '');
  if (!k.n) return { text: 'not yet', color: '' };
  if (n < VERDE_LOOK.few) return { text: f + ' of ' + n + '\n' + step, color: '' }; // too few to color
  var p = verdePct_(f, n);
  return { text: p + '% of ' + n + (few ? '*' : '') + '\n' + step, color: p >= 80 ? '#cfe8c6' : p >= 60 ? '#fff0b8' : '#f8cfc4' };
}

/** The class code in its long form: what the launcher keeps for a short one (classlink.ts, readClass). */
function verdeLong_(info) {
  var json = JSON.stringify(info), out = '';
  for (var i = 0; i < json.length; i++) { var c = json.charCodeAt(i); out += c > 126 ? '\\u' + ('000' + c.toString(16)).slice(-4) : json[i]; }
  return 'VC1.' + Utilities.base64EncodeWebSafe(out).replace(/=+$/, '');
}

/* ================================================================ the Sheet */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🌱 Verde')
    .addItem('Set up my class', 'verdeSetUp').addItem('Show my class code', 'verdeShowCode').addSeparator()
    .addItem('Refresh the pages', 'verdeRefresh').addSeparator()
    .addItem('Automatic sending…', 'verdeAuto').addItem('Erase all the numbers…', 'verdeErase').addToUi();
  try { if (verdeProps_().getProperty('form')) verdeRefresh(); } catch (e) { /* the menu's Refresh does it */ }
}

function verdeProps_() { return PropertiesService.getDocumentProperties(); }
function verdeTab_(name) { var ss = SpreadsheetApp.getActiveSpreadsheet(); return ss.getSheetByName(name) || ss.insertSheet(name); }

/** Make the Form, once. The student's line of numbers is its only question. */
function verdeSetUp() {
  var ui = SpreadsheetApp.getUi(), props = verdeProps_();
  if (props.getProperty('form')) { verdeShowCode(); return; }
  var ask = ui.prompt('🌱 Set up my class', 'What should students see as the class’s name? (For example: Room 7 Math)', ui.ButtonSet.OK_CANCEL);
  if (ask.getSelectedButton() !== ui.Button.OK) return;
  var name = String(ask.getResponseText() || '').trim().slice(0, 60) || 'My math class', ss = SpreadsheetApp.getActiveSpreadsheet();
  var form = FormApp.create('Send my Verde numbers · ' + name);
  form.setDescription('Press Submit at the bottom. The line below is how your math is going in Verde. It has no names in it. Only your teacher can open what you send.')
    .setCollectEmail(true).setAllowResponseEdits(false).setShowLinkToRespondAgain(false).setConfirmationMessage('🌱 Sent! You can close this tab.');
  try { form.setRequireLogin(true); } catch (e) { /* newer forms set this with Publish instead */ }
  try { if (form.supportsAdvancedResponderPermissions()) form.setPublished(true); } catch (e) { /* older forms are open once made */ }
  var item = form.addParagraphTextItem().setTitle('My Verde numbers').setHelpText('Verde fills this in for you. Leave it just as it is.').setRequired(true);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  var link = form.createResponse().withItemResponse(item.createResponse('x')).toPrefilledUrl();
  var id = /\/forms\/d\/e\/([A-Za-z0-9_-]+)\//.exec(link), entry = /entry\.(\d+)=/.exec(link);
  if (!id || !entry) throw new Error('Google gave the form an address this script does not know: ' + link);
  props.setProperties({ form: form.getId(), formId: id[1], entry: entry[1], name: name, short: verdeWord_() });
  verdeTab_('Students').getRange(1, 1, 1, 3).setValues([['Email', 'Name or code', 'Group']]).setFontWeight('bold');
  verdeRefresh();
  verdeShowCode();
}
/** A code that's easy to read out and type: a garden word and two numbers. */
function verdeWord_() {
  var words = ['TULIP', 'CLOVER', 'ACORN', 'DAISY', 'MAPLE', 'POPPY', 'FERN', 'PETAL', 'WILLOW', 'BERRY', 'SPROUT', 'THISTLE'];
  return words[Math.floor(Math.random() * words.length)] + (20 + Math.floor(Math.random() * 80));
}

function verdeInfo_() {
  var p = verdeProps_(), info = { n: p.getProperty('name'), f: p.getProperty('formId'), e: p.getProperty('entry') };
  if (p.getProperty('auto') === 'on' && p.getProperty('book')) info.b = p.getProperty('book');
  return info;
}
function verdeShowCode() {
  var ui = SpreadsheetApp.getUi(), p = verdeProps_();
  if (!p.getProperty('form')) { ui.alert('Choose “Set up my class” first.'); return; }
  var long = verdeLong_(verdeInfo_()), html = HtmlService.createHtmlOutput(
    '<div style="font:15px/1.45 Verdana,sans-serif"><p>Your class code: <b style="font-size:26px">' + p.getProperty('short') + '</b></p>' +
    '<p>It works once the person who runs Verde for your school adds it. Send them these two lines:</p>' +
    '<textarea readonly style="width:100%;height:120px" onclick="this.select()">class-' + p.getProperty('short') + '\n' + long + '</textarea>' +
    '<p>Automatic sending is <b>' + (p.getProperty('auto') === 'on' ? 'on' : 'off') + '</b>.</p></div>').setWidth(520).setHeight(330);
  ui.showModalDialog(html, '🌱 My class code');
}

/** Automatic sending: off until a teacher turns it on here, after the district says yes. */
function verdeAuto() {
  var ui = SpreadsheetApp.getUi(), p = verdeProps_();
  if (p.getProperty('auto') === 'on') {
    if (ui.alert('Automatic sending is on', 'Turn it off? Students can still press the button in Verde.', ui.ButtonSet.YES_NO) === ui.Button.YES) { p.setProperty('auto', 'off'); verdeShowCode(); }
    return;
  }
  if (ui.alert('Before you turn this on', 'Has your district said yes to students’ numbers coming here by themselves, without pressing Submit?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  var ask = ui.prompt('The class book’s address', 'In Extensions → Apps Script, choose Deploy → New deployment → Web app. Set “Execute as” to Me, and “Who has access” to your school district. Then paste the address it gives you. It ends in /exec.', ui.ButtonSet.OK_CANCEL);
  if (ask.getSelectedButton() !== ui.Button.OK) return;
  var url = String(ask.getResponseText() || '').trim();
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[a-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) { ui.alert('That isn’t a web app address. It starts with https://script.google.com/ and ends in /exec.'); return; }
  p.setProperties({ auto: 'on', book: url });
  verdeShowCode(); // the two lines have changed, so they need sending again
}

/* ---------------------------------------------------------------- automatic sending: the web app part */

/** One line of numbers from a student's game. Returns what happened: ok, off, who (no sign-in to see), bad. */
function verdeTake_(text) {
  if (verdeProps_().getProperty('auto') !== 'on') return 'off';
  var x = verdeRead_(text);
  if (!x) return 'bad';
  var who = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!who) return 'who';
  var lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    var tab = verdeTab_('Automatic'), rows = tab.getLastRow() ? tab.getDataRange().getValues() : [], now = new Date();
    if (!rows.length) { tab.appendRow(['Time', 'Email', 'My Verde numbers', 'Day']); rows = [[]]; }
    for (var i = rows.length - 1; i > 0; i--) if (rows[i][1] === who && rows[i][3] === x.on + '.' + x.realm) { tab.getRange(i + 1, 1, 1, 3).setValues([[now, who, text]]); return 'ok'; } // one row a day for each student
    tab.appendRow([now, who, text, x.on + '.' + x.realm]);
  } finally { lock.releaseLock(); }
  return 'ok';
}
function doGet(e) {
  var said = verdeTake_((e && e.parameter && e.parameter.n) || '');
  // The game's page is a few frames up. It hears only the one word.
  return HtmlService.createHtmlOutput('<p style="font:16px Verdana,sans-serif">' + (said === 'ok' ? '🌱 Sent to your teacher.' : '🌱 Nothing was sent.') + '</p><script>(function(){var w=window;for(var i=0;i<6;i++){if(w.parent===w)break;w=w.parent;w.postMessage({verdeClass:' + JSON.stringify(said) + '},"*");}})();<\/script>')
    .setTitle('Verde class book').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------------------------------------------------------------- the pages */

function verdeSent_() {
  var out = [], ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.getSheets().forEach(function (tab) {
    if (!tab.getLastRow()) return;
    var auto = tab.getName() === 'Automatic', url = null;
    try { url = tab.getFormUrl(); } catch (e) { /* not a form's page */ }
    if (!auto && !url) return;
    var rows = tab.getDataRange().getValues(), head = rows[0].map(String), at = head.indexOf('My Verde numbers'), who = head.findIndex(function (h) { return /^email/i.test(h); });
    if (at < 0 || who < 0) return;
    rows.slice(1).forEach(function (r) { if (r[at]) out.push({ at: new Date(r[0]).getTime(), who: r[who], text: r[at] }); });
  });
  return out;
}
function verdeStudents_() {
  var tab = verdeTab_('Students'), rows = tab.getLastRow() > 1 ? tab.getRange(2, 1, tab.getLastRow() - 1, 3).getValues() : [], out = {};
  rows.forEach(function (r) { var w = String(r[0] || '').trim().toLowerCase(); if (w) out[w] = { name: String(r[1] || '').trim(), group: String(r[2] || '').trim() }; });
  return out;
}
/** Fill a page: a line on top, the headings, then the rows. */
function verdeFill_(name, top, head, rows, colors) {
  var tab = verdeTab_(name);
  tab.clear();
  tab.getRange(1, 1).setValue(top).setFontStyle('italic');
  tab.getRange(2, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e4efe0').setWrap(true).setVerticalAlignment('middle');
  if (rows.length) {
    var body = tab.getRange(3, 1, rows.length, head.length);
    body.setNumberFormat('@').setValues(rows).setWrap(true).setVerticalAlignment('top');
    if (colors) body.setBackgrounds(colors);
  }
  tab.setFrozenRows(2);
  return tab;
}
function verdeRefresh() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), today = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd'), students = verdeStudents_(), b = verdeBook_(verdeSent_(), students, today);
  var fresh = Object.keys(b.by).filter(function (w) { return !students[w]; }).sort();
  if (fresh.length) { var st = verdeTab_('Students'); st.getRange(st.getLastRow() + 1, 1, fresh.length, 3).setValues(fresh.map(function (w) { return [w, '', '']; })); }

  var units = VERDE_NAMES.units, tries = function (x, u) { var t = x[u]; return t && t[1] ? t[0] + ' of ' + t[1] : ''; };
  var head = ['Student', 'Group', 'Look at', 'Last sent', 'Game day'].concat(units.map(function (u) { return 'Unit ' + u + '\nfirst tries, 2 weeks'; }), b.skills.map(function (s) { return verdeSkill_(s) + '\n' + VERDE_NAMES.skills[s].standard + ', ' + VERDE_NAMES.skills[s].steps + ' steps'; }));
  var cells = b.classRows.map(function (r) { return b.skills.map(function (s) { return verdeCell_(r.skills[s]); }); });
  verdeFill_('Class', 'Students to look at first are on top. A % is right on the first try over the last 2 weeks: green 80 and up, yellow 60 to 79, red under 60, no color for fewer than ' + VERDE_LOOK.few + ' problems. * counts every problem since they started, because there were too few lately. 😴 means the skill is resting. A step or a % is a place to start, not a grade.' + (b.unread.length ? ' ' + b.unread.length + ' line(s) were changed or cut off, and are left out.' : ''), head,
    b.classRows.map(function (r, i) { return [r.name, r.group, r.why.join('\n'), verdeShort_(r.sent), String(r.day)].concat(units.map(function (u) { return tries(r.units, u); }), cells[i].map(function (c) { return c.text; })); }),
    b.classRows.map(function (r, i) { return ['', '', r.why.length ? '#fff6d8' : '', '', ''].concat(units.map(function () { return ''; }), cells[i].map(function (c) { return c.color; })).map(function (c) { return c || null; }); }));
  verdeFill_('Mistakes', 'Answers that fit a known mistake, two times or more, so they can be small groups. An answer that fits an idea doesn’t prove what a student was thinking.', ['Mistake', 'Skill', 'Students', 'Who (how many times)'],
    b.mistakes.map(function (g) { return [verdeIdea_(g.idea), verdeSkill_(g.skill), String(g.who.length), g.who.join(', ')]; }));
  var of = function (a, n) { return n ? a + ' of ' + n : '—'; };
  verdeFill_('Log', 'Each student’s last numbers of each week, in the January data log’s order.', ['Week of', 'Student', 'Group', 'Game day'].concat(units.map(function (u) { return 'Unit ' + u + ' first tries'; }), ['Win-backs: right / missed / skipped', 'Stories: right / other operation / other mistake', 'Checks: first ones, then later ones', 'Pins: first ten / latest ten', 'Flowchart: part of what / total / equal parts', 'Resting']),
    b.log.map(function (l) {
      var x = l.x, c = x.check, h = x.chart;
      return [verdeShort_(l.week), l.name, l.group, String(x.day)].concat(units.map(function (u) { return tries(x.units, u); }), [x.win.join(' / '), x.story.join(' / '), of(c[0], c[0] + c[1]) + ', then ' + of(c[2], c[2] + c[3]),
        x.pins[0] >= 20 ? x.pins[1] / 10 + '% / ' + x.pins[2] / 10 + '%' : 'not yet (' + x.pins[0] + ' of 20)', of(h[0], h[0] + h[1]) + ' / ' + of(h[2], h[2] + h[3]) + ' / ' + of(h[4], h[4] + h[5]), VERDE_NAMES.order.filter(function (s) { return x.skills[s] && x.skills[s].rest; }).map(verdeSkill_).join(', ')]);
    }));
  var cls = ss.getSheetByName('Class');
  cls.setFrozenColumns(1); cls.setColumnWidth(1, 130); cls.setColumnWidth(3, 330);
  ss.getSheetByName('Mistakes').setColumnWidth(1, 380); ss.getSheetByName('Mistakes').setColumnWidth(4, 420);
  ss.setActiveSheet(cls); ss.moveActiveSheet(1);
}

/** The end of the year, or a fresh start: every number that came in, and the Form's own copies. */
function verdeErase() {
  var ui = SpreadsheetApp.getUi(), p = verdeProps_();
  if (ui.alert('Erase all the numbers?', 'This erases everything students have sent, here and in the Form. It can’t be undone. The class and its code stay.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  if (p.getProperty('form')) FormApp.openById(p.getProperty('form')).deleteAllResponses();
  SpreadsheetApp.getActiveSpreadsheet().getSheets().forEach(function (tab) {
    var url = null; try { url = tab.getFormUrl(); } catch (e) { /* not a form's page */ }
    if ((url || ['Automatic', 'Students'].indexOf(tab.getName()) >= 0) && tab.getLastRow() > 1) tab.deleteRows(2, tab.getLastRow() - 1);
  });
  verdeRefresh();
}

/* The game's own names for its skills and mistakes (built from src/). */
var VERDE_NAMES = {
 "units": [
  2,
  3
 ],
 "order": [
  "mulw",
  "divd",
  "share",
  "fmul",
  "farea",
  "scale",
  "fword",
  "udiv",
  "pv",
  "p10",
  "read",
  "cmp",
  "round",
  "addsub",
  "fadd",
  "fest"
 ],
 "skills": {
  "mulw": {
   "name": "Multiplying decimals",
   "steps": 5,
   "standard": "NBT.7"
  },
  "divd": {
   "name": "Dividing decimals",
   "steps": 5,
   "standard": "NBT.7"
  },
  "share": {
   "name": "Fair shares",
   "steps": 5,
   "standard": "NF.3"
  },
  "fmul": {
   "name": "A fraction of a number",
   "steps": 5,
   "standard": "NF.4.a"
  },
  "farea": {
   "name": "Area with fraction sides",
   "steps": 5,
   "standard": "NF.4.b"
  },
  "scale": {
   "name": "Stretch or shrink",
   "steps": 5,
   "standard": "NF.5"
  },
  "fword": {
   "name": "Fraction stories",
   "steps": 5,
   "standard": "NF.6"
  },
  "udiv": {
   "name": "Little pieces",
   "steps": 5,
   "standard": "NF.7"
  },
  "pv": {
   "name": "What a digit is worth",
   "steps": 4,
   "standard": "NBT.1"
  },
  "p10": {
   "name": "Times and divided by 10, 100, 1,000",
   "steps": 4,
   "standard": "NBT.2"
  },
  "read": {
   "name": "Reading and writing decimals",
   "steps": 4,
   "standard": "NBT.3.a"
  },
  "cmp": {
   "name": "Comparing decimals",
   "steps": 5,
   "standard": "NBT.3.b"
  },
  "round": {
   "name": "Rounding decimals",
   "steps": 4,
   "standard": "NBT.4"
  },
  "addsub": {
   "name": "Adding and subtracting decimals",
   "steps": 5,
   "standard": "NBT.7"
  },
  "fadd": {
   "name": "Adding and subtracting fractions",
   "steps": 5,
   "standard": "NF.1"
  },
  "fest": {
   "name": "Estimating with fractions",
   "steps": 4,
   "standard": "NF.2.b"
  }
 },
 "ideas": {
  "face-value": "Takes a digit to be worth its face value, whatever its place",
  "place-shift": "Puts a digit one place off",
  "placeholder-zero": "Ignores or drops a placeholder zero (9.04 read as 9.4)",
  "ignore-point": "Ignores the decimal point and treats the number as whole",
  "expanded-ones": "In expanded form, takes every digit times 1",
  "ths-mixup": "Reads hundredths as hundreds, or tenths as tens",
  "right-to-left": "Reads the digits right to left",
  "extra-zeros": "Writes too many zeros for a power of 10",
  "short-shift": "Shifts digits one place too few for the power of 10",
  "long-shift": "Shifts digits one place too many for the power of 10",
  "wrong-direction": "Multiplies when it should divide by a power of 10, or the reverse",
  "exponent-times": "Reads 10³ as 10 × 3",
  "append-zeros": "Writes zeros on the end of a decimal to multiply it by 10",
  "longer-is-larger": "Thinks a decimal with more digits is greater",
  "shorter-is-larger": "Thinks a decimal with fewer digits is greater",
  "truncate": "Cuts the number off instead of rounding",
  "always-up": "Thinks rounding always makes the number bigger",
  "round-wrong-place": "Rounds to the wrong place",
  "double-round": "Rounds digit by digit from the right (7.49 → 7.5 → 8)",
  "nine-no-carry": "Rounding up from a 9, writes 0 without adding 1 to the next place",
  "round-down-less": "Rounding down, takes 1 from the digit",
  "round-both-parts": "Rounds the whole number and the decimal part separately (3.87 → 4.9)",
  "wrong-operation": "Adds instead of subtracting, or the reverse",
  "right-align": "Lines decimals up by the last digit, not by place",
  "regroup-skip": "Writes 11 tenths as 0.11 instead of 1.1",
  "smaller-from-larger": "Subtracts the smaller digit from the larger in each place",
  "whole-minus-decimal": "Subtracts the whole numbers and keeps the decimal part (5 − 1.37 → 4.37)",
  "borrow-skip": "Regroups for the decimal part but forgets to take 1 from the ones",
  "point-misplaced": "Gets the digits right but the place wrong in a decimal product",
  "story-operation": "Uses a different operation than the story needs",
  "times-as-add": "Adds when the sign says multiply",
  "quotient-place": "Gets the digits of a quotient right but puts them in the wrong place",
  "div-smaller": "Expects a quotient to be less than the number divided, even when dividing by less than 1",
  "partial-quotient": "Leaves part of the sharing out (a partly correct quotient)",
  "zero-dropped": "Drops a zero inside a quotient (6.24 ÷ 3 answered as 2.8)",
  "div-reversed": "Divides the other way round (2.8 ÷ 4 worked as 4 ÷ 2.8)",
  "share-order": "Shares in the wrong order (13 ÷ 4 worked as 4 ÷ 13), or swaps what is shared with how many share it",
  "share-partway": "Stops partway, with something left unshared (13 ÷ 4 answered as 3)",
  "share-pieces": "Cuts what is left over into the wrong number of pieces (13 ÷ 4 answered as 3 1/13 or 3 1/2)",
  "one-part": "Finds one part and stops (2/3 of 18 answered as 6)",
  "one-fraction": "Uses only one of the two fractions (1/2 of 3/5 answered as 3/5)",
  "pieces-count": "Counts pieces or tiles as if each one were a whole (2/3 × 4/5 answered as 8)",
  "fraction-divide": "Divides by the fraction, so the answer comes out bigger (2/3 of 18 answered as 27)",
  "times-add-across": "Adds the tops and the bottoms to multiply (2/3 × 4/5 answered as 6/8)",
  "scale-both": "Multiplies the top and the bottom by the whole number (6 × 2/3 answered as 12/18)",
  "times-bigger": "Expects multiplying to make a number bigger, even when it’s times less than 1 (5/6 × 12 sorted as more than 12)",
  "fraction-smaller": "Expects any fraction to make a number smaller, even one greater than 1 (7/6 × 12 sorted as less than 12)",
  "one-changes": "Thinks a fraction equal to 1 changes the number (6/6 × 12 sorted as less or more)",
  "scale-amount": "Knows which way the number changes, but not about how much (1/9 chosen for “a little less”)",
  "part-or-amount": "Mixes up a fraction of the amount with a fraction of a unit (2/5 of the rope, or 2/5 of a yard)",
  "fraction-left-alone": "Multiplies the wholes and leaves the fraction as it is (3 × 1 3/4 answered as 3 3/4)",
  "div-kinds": "Mixes up the two kinds of dividing (3 ÷ 1/4 answered as 1/12, or 1/4 ÷ 3 as 12)",
  "one-whole": "Counts the pieces in just one whole (3 ÷ 1/4 answered as 4)",
  "wrong-whole": "Names the part of the wrong whole (1/4 ÷ 3 answered as 1/3, the part of the piece)",
  "bottoms-added": "Adds the whole number to the bottom number (1/4 ÷ 3 answered as 1/7)",
  "partial-missing": "Leaves a partial product out of the area model",
  "parts-separately": "Multiplies whole parts and decimal parts separately (2.4 × 3.5 → 6.2)",
  "add-across": "Adds (or subtracts) tops and bottoms",
  "subtract-tops-add-bottoms": "Subtracts the tops and adds the bottoms",
  "keep-one-denominator": "Combines the tops and keeps one bottom, without making the pieces the same size",
  "multiply-bottoms-only": "Makes a common bottom but does not change the tops (1/2 + 1/3 → 2/6)",
  "denominators-cancel": "Subtracting same-size pieces, drops the bottom number (5/8 − 2/8 → 3)",
  "fraction-smaller-from-larger": "In mixed numbers, subtracts the smaller fraction from the larger instead of regrouping",
  "wholes-only": "Adds or subtracts the whole numbers and drops a fraction part",
  "estimate-exact": "Thinks an estimate means working out the exact answer",
  "bench-by-size": "Judges a fraction by how big its numbers look, not by comparing to the benchmark"
 }
};
