"""Verde · build the Apps Script launcher into one file, Code.gs, for Sean to paste once.

Run:  python3 tools/launcher/build_code_gs.py [andika-latin-400-normal.woff2]
In:   launcher/apps-script/server.js, launcher/apps-script/page.html
Out:  launcher/apps-script/Code.gs

Guards (the build stops if any fails):
- The server uses only HtmlService and PropertiesService. Any other Google service would add a
  permission, and students saw no permission screen on 12/18; that has to stay true.
- Nothing reads identity: no Session, no getActiveUser/getEffectiveUser, no email.
- The page has its preview placeholder and font, and no banned phrases.
"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'launcher', 'apps-script')
FONT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tmp', 'node_modules', '@fontsource', 'andika', 'files', 'andika-latin-400-normal.woff2')

server = open(os.path.join(SRC, 'server.js'), encoding='utf-8').read()
page = open(os.path.join(SRC, 'page.html'), encoding='utf-8').read()
font = base64.b64encode(open(FONT, 'rb').read()).decode('ascii')
page = page.replace('{{ANDIKA}}', font)

services = set(re.findall(r'\b([A-Z][A-Za-z]*(?:App|Service))\b', server))
assert services <= {'HtmlService', 'PropertiesService'}, f'extra Google services would add a permission: {services}'
for banned in ('Session.', 'getActiveUser', 'getEffectiveUser', 'getEmail', 'UrlFetchApp', 'ScriptApp.getOAuthToken'):
    assert banned not in server and banned not in page, banned
assert page.count('__VERDE_PREVIEW__') == 1 and page.count('__VERDE_JOIN__') == 1 and '{{' not in page
for phrase in ('add a zero', 'count the decimal places', 'Excellent!', 'Perfect!', 'Amazing!'):
    assert phrase.lower() not in page.lower(), phrase

body = server.rstrip() + '\n\n// The launcher page (launcher/apps-script/page.html), as one string.\nvar PAGE = ' + json.dumps(page, ensure_ascii=False) + ';\n'
out = os.path.join(SRC, 'Code.gs')
open(out, 'w', encoding='utf-8').write(body)
print(f'wrote {os.path.relpath(out, ROOT)} ({len(body):,} characters; Google services: {", ".join(sorted(services))})')
