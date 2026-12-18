# Verde: instructions for Claude sessions

Verde is a turn-based fantasy strategy game (Civilization-style city building plus Heroes of Might & Magic / Master of Magic battles) for 5th graders on the Bohman–Chojnacki team at Liberty. It practices FCPS 2026–27 Math Units 2 and 3 (KY.5.NBT.1–4, NBT.7, NF.1–7). The owner is Sean, a special education teacher.

**Read first, every session:** the design doc `claude/Verde_Design.md` in the Claude project *Resource Math Plan*. It records every decision, tagged **[Sean]** where Sean decided. In that project, *AI Values* and the *AI Working Document* govern all work. If anything here conflicts with them, they win.

## Hard rules

- **No student data, ever.** No names, codes, IEP details or scores in code, commits, issues or test fixtures. Student-typed names stay on the device; the game sends nothing anywhere.
- **Never edit `launcher/site-embed.html`** after Sean has pasted it into the Site. **Never rename** the account, the repo, `main`, or `play/launch.js` (see README). Doing so wipes every student's saves.
- **Exact numbers.** No JavaScript floating-point arithmetic on any value a student sees or is graded on (0.1 + 0.2 ≠ 0.3). Use the exact fraction/decimal core.
- **No misconceptions on screen.** Never use "add a zero," "move the decimal point" as a rule, or "count the decimal places." Feedback repeats the answer and names what the student did. No filler praise ("Excellent!", "Perfect!", "Amazing!"). A build verifier enforces these.
- **Unit 3 EOU items stay out.** No problem may reuse an item from the FCPS Unit 3 end-of-unit assessment (project file `Grade 5, Math, Unit 3, FCPS EOU Assessment 26-27.pdf`), e.g. 7 ÷ 4, 14/5, 10 ÷ 8, 2/3 × 10/9, 1/4 × 2/3, 3/5 × (5/5, 7/4, 4/7, 9/10), 2 3/5 × 1/2, 3/4 × 2/3, 5 ÷ 1/4, 2 ÷ 1/10, 1/2 ÷ 3, 2.5 × 4.36, 3.6 ÷ 0.6, 6 × 9.7, 4.8 ÷ 0.8, 13.5 + 25.7, 39.2 ÷ 4.
- **Math never locks a student out.** A wrong answer costs a little in the game and shows the model, and play continues. Hard mode is harder strategy, never harder math.
- **Before writing problem generators** for a standard, pull its misconceptions from the Learning Commons connector (jurisdiction Kentucky) and report whether each came from curated Illustrative Mathematics or the Eedi fallback.

## Platform facts (measured on a student Chromebook, 12/17/2026)

- It runs inside a Google Sites embed: a frame at `*-atari-embeds.googleusercontent.com`. **Full screen is blocked. Downloads are silently blocked.** The file picker, new tabs, Web Audio and WebGL 2 work.
- The box was 1154 × 584 on a 1366 × 768 screen. **Design for 1024 × 576** and scale to fit.
- The frame rate is capped at 30 fps on that machine. **Animate on clock time, not frame count.** A 200-search pathfinding test took ~86 ms.
- **Inside the Google Sites embed, localStorage and IndexedDB do not survive a page reload** (12/18: "Opened 1 time" after reloads, with a current timestamp). They work within one visit only, so the Site embed cannot be where saves live. The candidate home is an Apps Script web app keeping each save in the student's own account (`tools/m0/apps-script`, check pending). **Save after every action**, because teachers can close tabs remotely. The backup is a copy-and-paste save code (deflate + base64url); a large realm made a ~3,900-character code.
- Copying works through select + `execCommand('copy')`; the Clipboard API is blocked. Pasting works.
- Read-aloud: 482 voices, word-boundary events fire. The best voice tested was "Android Speech Services by Google en-us-x-iol-network" (starts in ~144 ms). Prefer that family, keep a picker, and fall back to an offline voice.
- jsDelivr is reachable from student accounts; github.io is blocked.

## The math engine (src/math, Milestone 1)

- `rational.ts` exact numbers · `words.ts` number names and `speakable()` for read-aloud · `skills.ts` ladders and packs · `generators.ts` problem makers · `misconceptions.ts` every wrong choice's source · `ladder.ts` the adaptive rules · `eou.ts` exclusions.
- Before any change ships: `npm test`, `npm run typecheck`, and `npm run verify` (16,000 problems re-solved by an independent Python solver). `npm run review` rebuilds the teacher review table.
- Wrong-choice explanations redirect without giving the answer. Correct-answer lines repeat the answer and name the reasoning.

## How work is delivered

- **Branch + pull request for everything.** Sean merges after a playtest. Don't push to `main`.
- Game releases: commit the built game, then in a **later** commit point `GAME.ref` in `play/launch.js` at that commit's full SHA. jsDelivr caches `main` for 12 hours, and commit-pinned files are permanent. The session's git proxy refuses tag pushes (HTTP 403, 12/17), so commits, not tags. Sean merges with "Create a merge commit" so pinned commits stay in `main`'s history.
- Every build has a verifier (exact answers, banned phrases, EOU exclusion, read-aloud coverage), the way Sean's weekly math builds do.
- Student-facing text uses Andika (embedded), with icons beside words, color never alone, and plain sentences.
