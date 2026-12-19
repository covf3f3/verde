#!/usr/bin/env python3
"""
Verde · make the sound effect files (art/sfx/*.ogg) from Sean's downloads.

Each clip is made mono, trimmed of silence at its end, given a 10 ms fade there so it never clicks,
brought to the same peak (-1 dB, so none clips), and encoded as Opus in Ogg: a footstep is a few
kilobytes. The build embeds art/sfx in the game file, so sounds play at once and offline.
Every clip must be CC0 (or CC BY, credited): the repo is public. Licenses: art/sfx/CREDITS.md.

    python3 tools/sfx/make_sfx.py <folder with the downloads>
"""
import json, re, subprocess, sys
from pathlib import Path

# Kenney's RPG Audio (CC0), chosen by Sean by ear 12/19, 8:17 AM.
KENNEY = ['chop', 'knifeSlice', 'knifeSlice2', 'metalPot1', 'metalPot3', 'handleCoins'] + [f'footstep0{k}' for k in range(10)]
# Kenney's Impact Sounds (CC0), Sean's picks 12/19, 8:23 AM.
KENNEY += ['impactBell_heavy_000', 'impactGeneric_light_000', 'impactMining_002', 'impactPlate_heavy_001', 'footstep_carpet_000']

def peak(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-ac', '1', '-af', 'volumedetect', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    return float(re.findall(r'max_volume: (-?[\d.]+) dB', out)[-1])

def main():
    src = Path(sys.argv[1])
    out = Path(__file__).resolve().parents[2] / 'art' / 'sfx'
    out.mkdir(parents=True, exist_ok=True)
    report = {}
    for name in KENNEY:
        path = next(p for p in src.iterdir() if p.name.endswith(f'-{name}.ogg') or p.name == f'{name}.ogg')
        gain = -1.0 - peak(path)
        dest = out / f'{name}.ogg'
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(path), '-map_metadata', '-1', '-ac', '1',
                        '-af', f'volume={gain:.2f}dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:d=0.01,areverse',  # trim the end, then a 10 ms fade there
                        '-c:a', 'libopus', '-b:a', '40k', '-vbr', 'on', '-ar', '48000', str(dest)], check=True)
        made = peak(dest)
        if made < -4: raise SystemExit(f'{name}: came out too quiet ({made} dB at its peak); check the filters')  # 12/19: a fade once muted every clip
        report[name] = dest.stat().st_size
    print(json.dumps(report), sum(report.values()) // 1024, 'KB in all')

if __name__ == '__main__':
    main()
