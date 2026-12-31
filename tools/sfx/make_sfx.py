#!/usr/bin/env python3
"""
Verde · make the sound effect files (art/sfx/*.ogg) from Sean's downloads.

Each clip is made mono, trimmed of silence at its end, given a 10 ms fade there so it never clicks,
brought to the same peak (-1 dB, so none clips), and encoded as Opus in Ogg: a footstep is a few
kilobytes. The build embeds art/sfx in the game file, so sounds play at once and offline.
Every clip must be CC0 (or CC BY, credited): the repo is public. Licenses: art/sfx/CREDITS.md.

    python3 tools/sfx/make_sfx.py <folder with the downloads>
    python3 tools/sfx/make_sfx.py <folder> --board <folder for the runners-up>   (tools/sfx/preview.mjs plays them)

M2j [Sean 12/21]: tools/sfx/choices.json lists three takes for each moment that was made in code. The
first is the one the game plays (art/sfx); the runners-up are only for Sean's sound board. Those
clips are also trimmed at the start, so a growl lands with its bite, and thuds lose the rumble a
Chromebook's small speaker can't play (HIGHPASS), which makes the part it can play louder.
"""
import json, re, subprocess, sys
from pathlib import Path

# Kenney's RPG Audio (CC0), chosen by Sean by ear 12/19, 8:17 AM.
KENNEY = ['chop', 'knifeSlice', 'knifeSlice2', 'metalPot1', 'metalPot3', 'handleCoins'] + [f'footstep0{k}' for k in range(10)]
# Kenney's Impact Sounds (CC0), Sean's picks 12/19, 8:23 AM.
KENNEY += ['impactBell_heavy_000', 'impactGeneric_light_000', 'impactMining_002', 'impactPlate_heavy_001', 'footstep_carpet_000', 'impactGlass_light_001']

CHOICES = json.loads((Path(__file__).parent / 'choices.json').read_text())
# A footstep for each of M3r's walkers, with the runners-up (the hornet's are wings, made in code).
STEPS = {k: v for k, v in json.loads((Path(__file__).parent / 'steps.json').read_text()).items() if k != '//' and not v.get('wings')}
KENNEY += [v['takes'][0]['clip'] for v in STEPS.values() if v['takes'][0]['clip'] not in KENNEY]
HIGHPASS = {'footstep_snow_002': 200, 'footstep_grass_000': 200, 'impactPunch_medium_002': 170, 'impactPunch_heavy_002': 170, 'impactPlank_medium_004': 150, 'impactWood_medium_000': 170, 'impactMining_001': 120,
            'footstep_grass_001': 200, 'footstep_snow_000': 200, 'door': 120, 'magic1': 120, 'cloth-heavy': 120}

def peak(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-ac', '1', '-af', 'volumedetect', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    return float(re.findall(r'max_volume: (-?[\d.]+) dB', out)[-1])

def main():
    src = Path(sys.argv[1])
    out = Path(__file__).resolve().parents[2] / 'art' / 'sfx'
    out.mkdir(parents=True, exist_ok=True)
    report = {}
    files = {p.stem.split('-', 1)[1] if re.match(r'[0-9a-f]{8}-', p.stem) else p.stem: p for p in src.rglob('*') if p.suffix in ('.ogg', '.wav') and '__MACOSX' not in str(p)}
    picks = [c['takes'][0]['clip'] for c in CHOICES.values()] + ['bite-small2', 'swing3', 'random4', 'footstep_grass_002']
    board = Path(sys.argv[sys.argv.index('--board') + 1]) if '--board' in sys.argv else None
    if board:  # the runners-up, for the sound board only
        board.mkdir(parents=True, exist_ok=True)
        for name in sorted({t['clip'] for c in [*CHOICES.values(), *STEPS.values()] for t in c['takes'][1:]} - set(picks) - set(KENNEY)): report[name] = make(files[name], board / f'{name}.ogg', name, True)
    else:
        for name in KENNEY:
            if name in files: report[name] = make(files[name], out / f'{name}.ogg', name, name in ('slime5', 'cloth-heavy'))  # those two as Sean heard them on the board, 12/27
        for name in dict.fromkeys(picks): report[name] = make(files[name], out / f'{name}.ogg', name, name not in ('swing3', 'swing'))  # a whoosh keeps its rise: trimmed, it was 0.08 seconds
    print(json.dumps(report), sum(report.values()) // 1024, 'KB in all')

def make(path, dest, name, front):
    """One clip: mono, trimmed, faded, at the same peak, as Opus. Returns its size."""
    first = f"highpass=f={HIGHPASS[name]}:poles=2," if name in HIGHPASS else ''
    lead = 'silenceremove=start_periods=1:start_threshold=-30dB,afade=t=in:d=0.004,' if front else ''
    shape = f'{first}{lead}areverse,silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:d=0.01,areverse'
    wav = dest.with_suffix('.wav')
    def run(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)
    run('-i', str(path), '-map_metadata', '-1', '-ac', '1', '-ar', '48000', '-af', f'volume={-1.0 - peak(path):.2f}dB,{shape}', str(wav))
    run('-i', str(wav), '-af', f'volume={-1.0 - peak(wav):.2f}dB', '-c:a', 'libopus', '-b:a', '40k', '-vbr', 'on', str(dest))  # after the filters, back to the same peak
    wav.unlink()
    made = peak(dest)
    if made < -4: raise SystemExit(f'{name}: came out too quiet ({made} dB at its peak); check the filters')  # 12/19: a fade once muted every clip
    return dest.stat().st_size

if __name__ == '__main__':
    main()
