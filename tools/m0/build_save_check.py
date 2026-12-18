"""Verde · Milestone 0 · save check for Google Apps Script.

The Google Sites embed loses localStorage and IndexedDB on every page load on a student
Chromebook (12/18: "Opened 1 time" after reloads). This check tests the next candidate
home for saves: an Apps Script web app, run as the student, keeping the save in the
student's own account (PropertiesService user storage). Nothing identifying is read:
no email, no name. The page reports only counts, sizes, timings and frame origins.

Builds one file, Code.gs, so Sean pastes once into script.google.com.

Run:  python3 tools/m0/build_save_check.py
Out:  tools/m0/apps-script/Code.gs
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'apps-script', 'check.html')
OUT = os.path.join(HERE, 'apps-script', 'Code.gs')

page = open(SRC, encoding='utf-8').read()

# Guards: this page must never read identity.
for banned in ('getActiveUser', 'getEffectiveUser', 'getEmail', 'userinfo'):
    assert banned not in page, banned

SERVER = r'''/**
 * VERDE SAVE CHECK · paste this whole file into Code.gs at script.google.com.
 *
 * Deploy > New deployment > Web app
 *   Execute as:      User accessing the web app
 *   Who has access:  Anyone within your school district
 *
 * What it stores, in the visitor's own account only (Apps Script user storage):
 *   a visit count with a first-visit time, and one random test code.
 * It never reads a name or an email address. "Start the counts over" deletes both.
 * Built from tools/m0/apps-script/check.html in github.com/covf3f3/verde.
 */

function doGet() {
  return HtmlService.createHtmlOutput(PAGE)
    .setTitle('Verde save check')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function accountVisit() {
  var store = PropertiesService.getUserProperties();
  var raw = store.getProperty('verde-check-visits');
  var v = raw ? JSON.parse(raw) : { n: 0, first: Date.now() };
  v.n += 1;
  v.last = Date.now();
  store.setProperty('verde-check-visits', JSON.stringify(v));
  return v;
}

function accountRoundTrip(code) {
  if (typeof code !== 'string' || code.length > 8000 || !/^[A-Za-z0-9_-]+$/.test(code)) {
    throw new Error('Not a test code.');
  }
  var store = PropertiesService.getUserProperties();
  store.setProperty('verde-check-save', code);
  return { back: store.getProperty('verde-check-save') };
}

function accountForget() {
  var store = PropertiesService.getUserProperties();
  store.deleteProperty('verde-check-visits');
  store.deleteProperty('verde-check-save');
  return true;
}

// The page itself (tools/m0/apps-script/check.html), as one string.
var PAGE = '''

body = SERVER + json.dumps(page, ensure_ascii=False) + ';\n'
for banned in ('getActiveUser', 'getEffectiveUser', 'getEmail'):
    assert banned not in body, banned
open(OUT, 'w', encoding='utf-8').write(body)
print(f'wrote {OUT} ({len(body):,} characters)')
