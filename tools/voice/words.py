"""
Verde · the voices' word list (M3x): how every word in the game is said, in the sounds Norman, Cori and John learned.

The three voices were trained on espeak's sounds (its British set, on American readers too). espeak itself is under the GPL, so it
stays here, on the computer that builds the list, and never ships. The game looks words up in tools/voice/words.txt, and works out a
word it doesn't know (a name a student typed) by rule: src/game/pronounce.ts.

Each line: the word, how it's said in the middle of a sentence, and, when it's different, how it's said at the end of one.

    pip install piper-tts        (only for this script)
    python3 tools/voice/words.py            writes tools/voice/words.txt
    python3 tools/voice/words.py compare    how often pronounce.ts says a whole line the way espeak would
"""
import os, re, subprocess, sys, json, collections, difflib
from piper_tts.phonemize_espeak import EspeakPhonemizer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
OUT = os.path.join(ROOT, 'tools/voice/words.txt')
_es = EspeakPhonemizer()
# Words espeak says the other way: in Verde, people live in towns, and students use a spell.
SAID = {'live': 'lˈɪv', 'use': 'jˈuːz', 'mossmere': 'mˈɒsmiə', 'bea': 'bˈiː', 'peng': 'pˈɛŋ', 'chekhovsky': 'tʃɛkˈɒfski',
        # The words a place-value game can't mumble. Said espeak's way, a speech recognizer heard Norman's "hundredths" right 37 times in 60 and "thousandths" 34; this way, 52 and 45 (12/28, Whisper small.en). Cori and John come out about the same either way.
        'hundredths': 'hˈʌndɹɛtθs', 'hundredth': 'hˈʌndɹɛtθ', 'thousandths': 'θˈaʊzənd θs', 'thousandth': 'θˈaʊzənd θ'}


def sounds(text):
    return [''.join(s) for s in _es.phonemize('en', text)]


def one(text):
    return ' '.join(sounds(text)).strip()


def middle(w):
    s = one(f'Bring {w} Tom.')
    m = re.fullmatch(r'bɹˈɪŋ ?(.*?) ?tˈɒm\.?', s)
    return m.group(1).strip() if m and m.group(1).strip() else None


def last(w):
    s = one(f'Bring Tom {w}.')
    m = re.fullmatch(r'bɹˈɪŋ tˈɒm ?(.*?)\.?', s)
    return m.group(1).strip() if m and m.group(1).strip() else None


def build():
    words = subprocess.run(['npx', 'tsx', 'tools/voice/collect.ts'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    names = [w for l in open(os.path.join(ROOT, 'tools/voice/given_names.txt'), encoding='utf-8') if not l.startswith('#') for w in l.split()]
    words = sorted({*words, *names})
    lines = []
    for w in words:
        say = 'I' if w == 'i' else w
        if w in SAID:
            lines.append(f'{w}\t{SAID[w]}')
            continue
        alone = one(say).strip('.')
        mid, end = middle(say) or alone, last(say) or alone
        if not mid:
            continue
        lines.append(f'{w}\t{mid}' + (f'\t{end}' if end != mid else ''))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print(len(lines), 'words,', os.path.getsize(OUT) // 1000, 'KB,', sum(l.count('\t') == 2 for l in lines), 'said differently at the end of a sentence')


def compare():
    r = subprocess.run(['npx', 'tsx', 'tools/voice/lines.ts'], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    rows = [json.loads(l) for l in r.splitlines()]
    words = same = whole = 0
    off = collections.Counter()
    for x in rows:
        a, b = ' '.join(sounds(x['said'])).split(), x['sounds'].split()
        whole += a == b
        words += len(a)
        for op, i, j, k, l in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if op == 'equal':
                same += j - i
            else:
                off[(' '.join(a[i:j]), ' '.join(b[k:l]))] += 1
    print(f'{len(rows)} lines: {100 * same / words:.1f}% of words, and {100 * whole / len(rows):.1f}% of whole lines, sound just as espeak says them')
    for (a, b), n in off.most_common(40):
        print(f'  {n:4}  {a!r} came out {b!r}')


if __name__ == '__main__':
    compare() if sys.argv[1:] == ['compare'] else build()
