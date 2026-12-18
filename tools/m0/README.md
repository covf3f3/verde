# Milestone 0 · Chromebook check

These scripts built the pages that tested whether Verde can run on student Chromebooks through Google Sites.

- `build_m0.py`: version A, plus the 1 / 5 / 15 MB size probes (pasted straight into a Sites embed).
- `build_m0b.py`: version B, pasted over A to test an update. That update **reset the saves**, which is why Verde uses the permanent launcher.
- `build_m0c.py`: versions C and D, loaded through the launcher (`play/check/`). C → D is the update test with the launcher in place.

Fonts: `npm i @fontsource/andika@5` in a scratch folder, then pass `…/node_modules/@fontsource/andika/files` as the first argument.

```
python3 tools/m0/build_m0c.py <andika-files-dir> play/check
```
