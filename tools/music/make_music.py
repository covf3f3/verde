#!/usr/bin/env python3
"""
Verde · make the music files (play/music/*.ogg) from Sean's downloads.

Each track is trimmed of silence at its ends (so it loops cleanly), brought to an even loudness
(background music around -20 LUFS, the forest ambience lower), and encoded as Opus in Ogg, small
enough to load quickly from jsDelivr. The originals stay with Sean; only these files go in the repo.
Every track must be CC0 (or CC BY, credited): the repo is public. Licenses: play/music/CREDITS.md.

    python3 tools/music/make_music.py <folder with the downloads> [track ids...]
"""
import json, re, subprocess, sys
from pathlib import Path

# id: (file name ends with, seconds kept from, to (None = the end), target LUFS, kbps)
TRACKS = {
    'title':         ('Fantasy_Choir_1.wav', 0.0, 52.0, -20, 64),
    'hive':          ('TownTheme.mp3', 0.0, None, -20, 64),
    'bramble':       ('The_Old_Tower_Inn.mp3', 0.70, 98.9, -20, 64),
    'map':           ('Forest_Ambience.mp3', 0.0, None, -26, 48),
    'battle-boss':   ('Epic_Boss_Battle_Seamlessly_Looping.wav', 0.0, None, -20, 64),  # loop-ready as it is
    'battle-legend': ('A_Legend_Will_Rise.mp3', 0.0, 68.7, -20, 64),
    'battle-theme':  ('Battle.mp3', 0.0, 113.9, -20, 64),
    'battle-choir':  ('Fantasy_Choir_3.wav', 0.30, 89.1, -20, 64),      # [Sean 12/19] silence trimmed at both ends
    'battle-pursuit': ('determined_pursuit_loop.wav', 0.0, None, -20, 64),  # loop-ready as it is
    'lore':          ('breves_dies_hominis.ogg', 1.2, 174.5, -23, 64),  # [Sean 12/19] the Lore Tree; a solo voice, kept softer
}

def loudness(path, start, end):
    cut = ['-ss', str(start)] + (['-to', str(end)] if end else [])
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *cut, '-i', str(path), '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1])

def main():
    src = Path(sys.argv[1])
    want = sys.argv[2:] or list(TRACKS)
    out = Path(__file__).resolve().parents[2] / 'play' / 'music'
    out.mkdir(parents=True, exist_ok=True)
    report = {}
    for tid in want:
        name, start, end, target, kbps = TRACKS[tid]
        path = next(p for p in src.iterdir() if p.name.endswith(name))
        gain = target - loudness(path, start, end)
        cut = ['-ss', str(start)] + (['-to', str(end)] if end else [])
        dest = out / f'{tid}.ogg'
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *cut, '-i', str(path), '-map_metadata', '-1',
                        '-af', f'volume={gain:.2f}dB,alimiter=limit=0.93:level=false', '-c:a', 'libopus', '-b:a', f'{kbps}k',
                        '-vbr', 'on', '-ac', '2', str(dest)], check=True)
        report[tid] = {'from': path.name, 'gain_db': round(gain, 1), 'kb': dest.stat().st_size // 1024}
    print(json.dumps(report, indent=1))

if __name__ == '__main__':
    main()
