"""Verde · cut the fact rhythm's drums out of a CC0 drum library (M5d) [Sean 12/31, 7:26 PM: "I want to improve the drum sounds instead of using code and what we have"].

    python3 tools/sfx/make_kit.py <the library's Samples folder>

tools/sfx/kit.json says which file each clip comes from and how it's cut, so it's the source list, too. Writes art/kit/*.ogg and art/kit/kit.json. Only the files
named there are needed: a sparse checkout of https://github.com/sfzinstruments/virtuosity_drums has them in 33 MB, where the whole library is over a gigabyte.
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def peak(p):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(p), '-ac', '1', '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'max_volume: (-?[\d.]+) dB', out)[-1])


def run(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)


src, out = Path(sys.argv[1]), ROOT / 'art/kit'
out.mkdir(parents=True, exist_ok=True)
clips, total = json.loads((ROOT / 'tools/sfx/kit.json').read_text())['clips'], 0
for name, c in clips.items():
    wav, length, fade = out / f'{name}.wav', c['len'], c.get('fade', min(0.12, c['len'] * 0.4))
    lead = '' if 'from' in c else 'silenceremove=start_periods=1:start_threshold=-34dB,'  # the hit itself is what lands on the beat, so nothing comes before it
    steps = f"highpass=f={c.get('hp', 80)}:poles=2,{lead}atrim=0:{length},asetpts=N/SR/TB,afade=t=in:d=0.0015,afade=t=out:st={length - fade}:d={fade}" + (',areverse' if c.get('back') else '')
    run('-ss', str(c.get('from', 0)), '-i', str(src / c['file']), '-ac', '1', '-ar', '48000', '-af', f'volume={-1 - peak(src / c["file"]):.2f}dB,{steps}', str(wav))
    run('-i', str(wav), '-af', f'volume={-1.5 - peak(wav):.2f}dB', '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', str(out / f'{name}.ogg'))
    wav.unlink(); made = peak(out / f'{name}.ogg')
    if made < -5: raise SystemExit(f'{name}: came out too quiet ({made} dB)')
    total += (out / f'{name}.ogg').stat().st_size
print(len(clips), 'clips,', total // 1024, 'KB')
