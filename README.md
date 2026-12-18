# Verde

A bright, plant-themed fantasy strategy game for 5th graders: build a realm, lead armies in turn-based battles, and use Unit 2 and Unit 3 fraction and decimal skills (FCPS 2026–27) to do it well. It's an extra-time activity for the Bohman–Chojnacki team.

The design doc lives in the Claude project *Resource Math Plan* as `claude/Verde_Design.md`. This repository holds the code.

## How Verde reaches students

```
Google Site (school accounts only)
  └─ embed box: launcher/site-embed.html      ← pasted ONCE, never edited
       └─ downloads play/launch.js from jsDelivr (cdn.jsdelivr.net/gh/covf3f3/verde@main/...)
            └─ downloads the game, pinned to a git tag, and shows it
```

**Why it's built this way:** Google Sites gives each embed box an address based on its code. When the code changes, the address changes, and everything saved under the old address is gone (tested 12/17/2026). So the box holds a tiny launcher that never changes, and every update happens here on GitHub. Students' Chromebooks can reach jsDelivr but not github.io, and jsDelivr serves files only from public repositories, so this repository is public. It holds no student data.

## Rules that protect students' saves

1. **Never edit the launcher box in the Site.** Not a space, not a comment. To move Verde to another page, insert a fresh copy of `launcher/site-embed.html`, and know that saves start over there.
2. **Never rename** the GitHub account (`covf3f3`), this repository (`verde`), the `main` branch, or `play/launch.js`. The launcher's address points at exactly these names.
3. **Don't delete old tags.** Students' devices may still be running a tagged version.

## Releasing an update

1. Build the game into the repository and tag that commit (`v0.1.0`, `v0.1.1`, …).
2. Change `GAME` at the top of `play/launch.js` to the new tag and file, and merge to `main`.
3. jsDelivr caches `main` for up to 12 hours, so students get the update within 12 hours. Tagged files never change, so nobody gets half an update.

If jsDelivr can't be reached, the launcher uses its saved copy of `launch.js` and the last game stored on the device. Saves are never at risk.

## Folders

- `launcher/`: the permanent Site embed.
- `play/`: what jsDelivr serves. `launch.js`, plus the built game (and, for now, the Milestone 0 check pages).
- `tools/`: build scripts. `tools/m0/` builds the Chromebook check pages.
