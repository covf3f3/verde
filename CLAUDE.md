# Verde: instructions for Claude sessions

Verde is a turn-based fantasy strategy game (Civilization-style city building plus Heroes of Might & Magic / Master of Magic battles) for 5th graders on the Bohman–Chojnacki team at Liberty. It practices FCPS 2026–27 Math Units 2 and 3 (KY.5.NBT.1–4, NBT.7, NF.1–7). The owner is Sean, a special education teacher.

**Read first, every session:** the design doc `claude/Verde_Design.md` in the Claude project *Resource Math Plan*. It records every decision, tagged **[Sean]** where Sean decided. In that project, *AI Values* and the *AI Working Document* govern all work. If anything here conflicts with them, they win.

## Hard rules

- **No student data, ever.** No names, codes, IEP details or scores in code, commits, issues or test fixtures. Saves, including the names a student types, go only to the student's own device and the student's own Google account (Apps Script per-user storage) **[Sean 12/18, cleared with Rhonda and district policy]**. Nothing goes to Sean, Claude or any other server. Save codes are the backup.
- **Never delete, copy or replace the Verde Apps Script project.** Account saves belong to that one project. Update it by editing its existing deployment (Deploy → Manage deployments → Edit → New version), never with a new deployment, which would give students a new address.
- **Never rename** the GitHub account, the repo, `main`, or `play/launch.js` (see README): the launcher finds the game by those names. Leave `launcher/site-embed.html` as it is; it was the first launcher, and the Site embed turned out not to keep saves.
- **Exact numbers.** No JavaScript floating-point arithmetic on any value a student sees or is graded on (0.1 + 0.2 ≠ 0.3). Use the exact fraction/decimal core.
- **No misconceptions on screen.** Never use "add a zero," "move the decimal point" as a rule, or "count the decimal places." Feedback repeats the answer and names what the student did. No filler praise ("Excellent!", "Perfect!", "Amazing!"). A build verifier enforces these.
- **Unit 3 EOU items stay out.** No problem may reuse an item from the FCPS Unit 3 end-of-unit assessment (project file `Grade 5, Math, Unit 3, FCPS EOU Assessment 26-27.pdf`), e.g. 7 ÷ 4, 14/5, 10 ÷ 8, 2/3 × 10/9, 1/4 × 2/3, 3/5 × (5/5, 7/4, 4/7, 9/10), 2 3/5 × 1/2, 3/4 × 2/3, 5 ÷ 1/4, 2 ÷ 1/10, 1/2 ÷ 3, 2.5 × 4.36, 3.6 ÷ 0.6, 6 × 9.7, 4.8 ÷ 0.8, 13.5 + 25.7, 39.2 ÷ 4.
- **Math never locks a student out.** A wrong answer costs a little in the game and shows the model, and play continues. Hard mode is harder strategy, never harder math.
- **Before writing problem generators** for a standard, pull its misconceptions from the Learning Commons connector (jurisdiction Kentucky) and report whether each came from curated Illustrative Mathematics or the Eedi fallback.

## Platform facts (measured on a student Chromebook, 12/17–18/2026)

- **Verde runs from an Apps Script web app** (12/18), opened in its own tab from a big Play button on the Site **[Sean]**. No permission screen appeared for a student account on the first visit, so the script must keep using Apps Script storage and nothing else (no email, Drive or URL-fetch permissions). In its own tab, its page lives in a frame at `n-…-0lu-script.googleusercontent.com` inside `script.google.com`, and the box was 1366 × 647. Embedded in a Google Site, the box was 1154 × 584. **Design for 1024 × 576** and scale to fit.
- In a Google Sites embed (12/17), **full screen was blocked and downloads were silently blocked.** The file picker, new tabs, Web Audio and WebGL 2 worked.
- The frame rate is capped at 30 fps on that machine. **Animate on clock time, not frame count.** A 200-search pathfinding test took ~86 ms.
- **Saves.** A raw Google Sites embed loses localStorage and IndexedDB on every reload, so it can't hold saves. In the Apps Script page (own tab, 12/18), **both persisted** across reloads and reopening (4 of 4 visits). Account storage persisted too: a call took ~1.3 s, and a 3,930-character save code round-tripped in ~1.5 s. Through the launcher (check E, 12/18), a 20,051-character save went in as 3 pieces and came back unchanged, each call ~1.1–1.3 s. So: **save to the device after every action** (teachers can close tabs remotely), and **sync to the account** at the end of each turn and when the tab is hidden. Newest save wins, across devices.
- Apps Script limits (Google's quota page, per user): 9 KB per stored value, 500 KB per user's store, 500,000 reads/writes a day on Workspace accounts, 30 calls at once. A save over ~8,000 characters is split across keys. The backup is a copy-and-paste save code (deflate + base64url); a large realm made a ~3,900-character code.
- Copying works through select + `execCommand('copy')`; the Clipboard API is blocked. Pasting works.
- Read-aloud: 482 voices, word-boundary events fire. The best voice tested was "Android Speech Services by Google en-us-x-iol-network" (starts in ~144 ms). Prefer that family, keep a picker, and fall back to an offline voice.
- jsDelivr is reachable from student accounts, including from inside the Apps Script page (162 ms, 12/18); github.io is blocked.

## The math engine (src/math, Milestone 1)

- `rational.ts` exact numbers · `words.ts` number names and `speakable()` for read-aloud · `skills.ts` ladders and packs · `generators.ts` problem makers · `misconceptions.ts` every wrong choice's source · `ladder.ts` the adaptive rules · `eou.ts` exclusions.
- Before any change ships: `npm test`, `npm run typecheck`, and `npm run verify` (18,000 problems, 400 per rung, re-solved by an independent Python solver). `npm run review` rebuilds the teacher review table.
- Wrong-choice explanations redirect without giving the answer. Correct-answer lines repeat the answer and name the reasoning.
- **Read the verifier's exit status before committing.** On 12/18, a filtered pipe hid 50 failures and the commit went up anyway.
- **Decimal dividing (NBT.7 ÷) opens Jan 11, 2027** (Lesson 17, most of that week) **[Sean]**. Built 12/18 as skill `divd` (5 rungs, Sean-approved) in pack `decdiv`, closed by default: open it for Lesson 17 (teacher code, or `openByDefault: true` in a release merged on Jan 11). Hints rename in tenths/hundredths and use partial quotients with the area model **[Sean]**. `zero-dropped` and `div-reversed` are "Claude, unconfirmed" (source `claude`): review them with Sean after Lesson 17.

## The game (src/game, Milestone 1)

- `main.ts` screens · `data.ts` rulers, talents, peoples · `names.ts` roll-a-name and the name filter (word lists in ROT13) · `save.ts` saves and save codes · `speech.ts` read-aloud · `art.ts` talking portraits · `emblems.ts` coded SVG · `style.css` · `index.html` template.
- **Build:** `npm run build:game -- <version>` writes `play/game/verde.html`: one file with Andika and the art embedded (opens offline from launch.js's device copy). The build refuses banned phrases and missing art. Keep it far under jsDelivr's 20 MB file limit; when art outgrows embedding, load it from jsDelivr at the pinned commit instead.
- **Test:** `npm test`, then `npm run e2e`: the launcher, then the game through the real Code.gs with a stand-in voice. The game checks that every screen fits the 1024 × 576 stage and has a read-aloud button. Look at the screenshots too (`node tools/game/e2e.cjs <dir>`): the fit check can't see things overlapping each other.
- Every screen has a 🔊 for its words; cards have their own. A ruler's portrait talks (mouth patch on word boundaries) only when the ruler is the one speaking.
- **Voices:** the reader (narrator) uses `en-us-x-iol-network`; a King speaks in a male voice and a Queen in a female one **[Sean 12/18]**. Gender comes from `voiceGenders.ts`, generated from Readium's voice list by `tools/game/voice_genders.py`; with no voice of that kind, the pitch shifts. The title screen's Voices panel lets anyone change each voice on that device.

## How work is delivered

- **Branch + pull request for everything.** Sean merges after a playtest. Don't push to `main`.
- Game releases: commit the built game, then in a **later** commit point `GAME.ref` in `play/launch.js` at that commit's full SHA. jsDelivr caches `main` for 12 hours, and commit-pinned files are permanent. The session's git proxy refuses tag pushes (HTTP 403, 12/17), so commits, not tags. Sean merges with "Create a merge commit" so pinned commits stay in `main`'s history.
- Every build has a verifier (exact answers, banned phrases, EOU exclusion, read-aloud coverage), the way Sean's weekly math builds do.
- **The launcher** is `launcher/apps-script/` (built into `Code.gs` by `tools/launcher/build_code_gs.py`, tested by `tests/apps-script.test.ts` and `node tools/launcher/e2e.cjs`). The game reaches the student's account as `parent.VERDE_ACCOUNT` (`list`, `load`, `save(slot, saveCode, {seq, label, game})`, `remove`). Sean only re-pastes Code.gs when the launcher itself changes; game releases go through `play/launch.js`.
- **Preview before merging:** Sean opens the web app address with `?preview=<full SHA>` on the end, naming a commit whose `play/launch.js` points at the build to try. Put that link in every release pull request.
- Student-facing text uses Andika (embedded), with icons beside words, color never alone, and plain sentences.
- **Keep the repo under jsDelivr's limits:** it stops serving a GitHub repo over 50 MB, or any file over 20 MB. The repo was 2.4 MB on 12/18. Art goes in compressed and sized for the game; Sean keeps the full-size originals (see `art/README.md`).
- **Art** that needs more than coded SVG or pixel drawing comes from Sean via ChatGPT or Gemini (Nano Banana), from prompt sheets Claude writes **[Sean 12/18]**. `tools/art/` processes it into `art/`. A talking portrait is the portrait plus a see-through mouth patch (`art/rulers/rulers.json`).
