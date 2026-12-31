/* Verde · where the music and the events' pictures are (M5a) [Sean 12/31, 9:26 AM: "make sure our size is still on point"].
 *
 * The game has always loaded both from one old commit each: MUSIC_REF (src/game/music.ts) and EVENTS_REF (src/game/eventart.ts). jsDelivr stops
 * serving a commit over 50 MB, and `main` is the commit every student's launcher asks for, so the 17 MB of copies in new commits were only filling it
 * up. They're gone from here since M5a, and nothing a student loads has changed. The tests and the picture tools get them from those commits.
 *
 *   node tools/media.cjs                   fetches both once and keeps them in node_modules/.cache (run it before testing in a copy with no .git)
 *   node tools/media.cjs put play/events   puts the files back in this folder, to add to them
 *
 * To add a track or an event's pictures: `put` its folder, add the new files, commit and push all of it, point its REF at that commit, and then take the
 * files out again (git rm) in the next commit. Never rewrite `main`'s history: students' games load from those old commits.
 */
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const refIn = (file, name) => new RegExp(`${name} = '([0-9a-f]{40})'`).exec(fs.readFileSync(path.join(ROOT, file), 'utf8'))[1];
const HELD = { 'play/music': () => refIn('src/game/music.ts', 'MUSIC_REF'), 'play/events': () => refIn('src/game/eventart.ts', 'EVENTS_REF') };
const folderOf = (file) => Object.keys(HELD).find((d) => file === d || file.startsWith(`${d}/`));
/** The folder as its commit has it, fetched once. */
function kept(dir) {
  const ref = HELD[dir](), at = path.join(ROOT, 'node_modules/.cache/verde-media', ref.slice(0, 12)), out = path.join(at, dir);
  if (fs.existsSync(path.join(at, `${path.basename(dir)}.done`))) return out;
  fs.mkdirSync(at, { recursive: true });
  try { execFileSync('tar', ['-x', '-C', at], { input: execFileSync('git', ['archive', '--format=tar', ref, dir], { cwd: ROOT, maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] }) }); }
  catch { throw new Error(`${dir} is in commit ${ref.slice(0, 7)}, and this copy of the project has no git history to get it from. Run "node tools/media.cjs" in the real one first.`); }
  fs.writeFileSync(path.join(at, `${path.basename(dir)}.done`), '');
  return out;
}
/** Where a file is: in this folder if it's here (a new one being added), or in the kept copy of its commit. */
function media(file) {
  const here = path.join(ROOT, file), dir = folderOf(file);
  return !dir || (file !== dir && fs.existsSync(here)) ? here : path.join(kept(dir), path.relative(dir, file));
}
module.exports = { media, HELD };
if (require.main === module) {
  const [, , what, dir] = process.argv;
  if (what === 'put') {
    if (!HELD[dir]) { console.error(`Name one of: ${Object.keys(HELD).join(', ')}`); process.exit(1); }
    fs.cpSync(kept(dir), path.join(ROOT, dir), { recursive: true });
    console.log(`${dir} is back, from ${HELD[dir]().slice(0, 7)}. Take it out again after the new commit is pinned.`);
  } else for (const d of Object.keys(HELD)) { const files = fs.readdirSync(kept(d)); console.log(`${d}: ${files.length} files, ${(files.reduce((n, f) => n + fs.statSync(path.join(kept(d), f)).size, 0) / 1e6).toFixed(1)} MB, from ${HELD[d]().slice(0, 7)}`); }
}
