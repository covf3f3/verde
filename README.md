# Verde

A bright, plant-themed fantasy strategy game for 5th graders: build a realm, lead armies in turn-based battles, and use Unit 2 and Unit 3 fraction and decimal skills (FCPS 2026–27) to do it well. It's an extra-time activity for the Bohman–Chojnacki team.

The design doc lives in the Claude project *Resource Math Plan* as `claude/Verde_Design.md`. This repository holds the code.

## How Verde reaches students

```
Verde Apps Script web app (Sean's school account; students open its link, or the Site embeds it)
  └─ downloads play/launch.js from jsDelivr (cdn.jsdelivr.net/gh/covf3f3/verde@main/...)
       └─ downloads the game, pinned to one exact commit, and shows it
            └─ saves: to the device after every action, and to the student's own Google account
               (Apps Script per-user storage) at the end of each turn. Save codes are the backup.
```

**Why it's built this way:** a plain Google Sites embed box loses its storage on every reload (tested 12/18/2026), so it can't hold saves. An Apps Script page keeps both device storage and per-student account storage (tested 12/18/2026), and only the student can read their own saves. Students' Chromebooks can reach jsDelivr but not github.io, and jsDelivr serves files only from public repositories, so this repository is public. It holds no student data.

The Apps Script launcher is being built (Milestone 1). The first launcher, `launcher/site-embed.html`, still works for delivering the game but can't keep saves.

## For people outside the district

Anybody with the link can play the released game at **https://covf3f3.github.io/verde/** (`index.html`, on GitHub Pages). It needs no account. A realm is saved in that browser only, and a save code moves it to another one. Students keep using the Apps Script page: the district blocks github.io, and their account saves are there. It runs the same `play/launch.js`, so a release updates both. To turn it off: Settings → Pages → Unpublish site. Test it with `node tools/launcher/e2e_web.cjs`.

## Rules that protect students' saves

1. **Never delete, copy or replace the Verde Apps Script project.** Each student's account saves belong to that one project. To update it, edit the existing deployment (Deploy → Manage deployments → Edit → New version). A new deployment would give it a new address.
2. **Never rename** the GitHub account (`covf3f3`), this repository (`verde`), the `main` branch, or `play/launch.js`. The launcher's address points at exactly these names.
3. **Merge pull requests with "Create a merge commit"**, never squash or rebase, and never rewrite `main`'s history. The game is pinned to exact commits, and those commits have to stay in the history.

## Releasing an update

1. Commit the built game and note that commit's SHA.
2. In a later commit, change `GAME` at the top of `play/launch.js` to that SHA and file. Merge the pull request with "Create a merge commit".
3. jsDelivr caches `main` for up to 12 hours, so students get the update within 12 hours. Files pinned to a commit never change, so nobody gets half an update.

The game's pictures and sounds are separate files in `art/`. The game downloads each one once and keeps it on the Chromebook, so an update only downloads what changed. Commit and push `art/` before building a game that uses it.

If jsDelivr can't be reached, the launcher uses the last game stored on the device. Game updates never touch saves.

## Folders

- `launcher/`: `apps-script/` (the launcher and save home), `class-book/` (a teacher's Sheet for a whole class; off until the district says yes), `site-play-button.html` (the Play button embed for the Site, with the web app address pasted in), and `site-embed.html` (the first launcher, kept as it is).
- `play/`: what jsDelivr serves. `launch.js`, the built game (`play/game/verde.html`), and the Milestone 0 check pages.
- `src/`: the math engine (`src/math`) and the game (`src/game`). `art/`: game art, sized and compressed.
- `tools/`: build scripts. `tools/m0/` builds the Chromebook check pages; `tools/m0/apps-script/` is the save check.
