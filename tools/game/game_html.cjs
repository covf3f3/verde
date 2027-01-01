/* Verde · the built game with its pictures and sounds handed over from art/, for the picture tools (see_*.ts):
 * they open it at a stand-in address with no jsDelivr behind it. src/game/boot.ts looks for VERDE_EMBEDDED first.
 * Students never get this: the end-to-end test downloads the files the way a Chromebook does. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const MIME = { avif: 'image/avif', webp: 'image/webp', png: 'image/png', ogg: 'audio/ogg' };
module.exports.gameHtml = function gameHtml() {
  const html = fs.readFileSync(path.join(ROOT, 'play/game/verde.html'), 'utf8');
  const { files } = JSON.parse(/window\.VERDE_FILES = (\{.*?\}\});<\/script>/.exec(html)[1]);
  const given = Object.fromEntries(Object.keys(files).map((p) => [p, `data:${MIME[p.split('.').pop()]};base64,${fs.readFileSync(path.join(ROOT, p)).toString('base64')}`]));
  return html.replace('</head>', () => `<script>window.VERDE_EMBEDDED = ${JSON.stringify(given)};</script>\n</head>`);
};
