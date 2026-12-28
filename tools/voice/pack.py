"""
Verde · packs a Piper voice for the web (M3x). A voice is about 62 MB, too big for a student to download and for jsDelivr to serve
(20 MB a file). This writes it as three files that come to about 19 MB:

    <name>.onnx   the voice's graph, slimmed, with no weights in it
    <name>.w8     its weights: 8-bit numbers with a scale for each row, but 16-bit ones for the part that makes the sound and the part
                  that sets how long each sound lasts. src/game/voiceworker.ts turns them back into 32-bit numbers.
    <name>.json   how the weights are laid out: [rows, columns], or [0, how many] for the 16-bit ones

    pip install onnx onnxslim
    python3 tools/voice/pack.py <voice.onnx> <name> <folder>

The voices come from https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models (vits-piper-en_US-norman-medium, en_US-john-medium,
en_GB-cori-medium): Piper is MIT, and Bryce Beattie trained these three on public-domain LibriVox recordings. Each one goes on a branch
of its own (voice-<name>), never on main: jsDelivr won't serve a commit over 50 MB. Then point VOICES in src/game/voices.ts at it.
"""
import json, os, sys
import numpy as np, onnx, onnxslim
from onnx import TensorProto, numpy_helper


def pack(src, name, out):
    m = onnxslim.slim(src); g = m.graph; parts = []; blobs = []; at = 0; use = {}
    for nd in g.node:
        for x in nd.input:
            use.setdefault(x, nd.name)
    for i in g.initializer:
        a = numpy_helper.to_array(i)
        if a.dtype != np.float32 or a.size < 1024:
            continue
        part = (i.name if '.' in i.name else use.get(i.name, '?')).replace('/', '.').strip('.').split('.')[0]
        if part in ('dec', 'dp'):
            parts.append((0, int(a.size))); blobs.append((b'', a.astype(np.float16).tobytes()))
        else:
            rows = a.reshape(a.shape[0], -1) if a.shape[0] > 1 else a.reshape(1, -1)
            s = np.abs(rows).max(axis=1) / 127.0; s[s == 0] = 1.0
            parts.append((int(rows.shape[0]), int(rows.shape[1])))
            blobs.append((s.astype(np.float32).tobytes(), np.clip(np.round(rows / s[:, None]), -127, 127).astype(np.int8).tobytes()))
        i.ClearField('raw_data'); i.ClearField('float_data'); i.data_location = TensorProto.EXTERNAL
        for k, v in (('location', 'w.bin'), ('offset', str(at)), ('length', str(a.size * 4))):
            e = i.external_data.add(); e.key = k; e.value = v
        at += a.size * 4
    os.makedirs(out, exist_ok=True)
    open(f'{out}/{name}.onnx', 'wb').write(m.SerializeToString())
    with open(f'{out}/{name}.w8', 'wb') as f:
        for s, _ in blobs: f.write(s)
        for (r, _), (_, q) in zip(parts, blobs): f.write(q if not r else b'')
        for (r, _), (_, q) in zip(parts, blobs): f.write(q if r else b'')
    json.dump({'bytes': at, 'parts': parts}, open(f'{out}/{name}.json', 'w'), separators=(',', ':'))
    print(name, os.path.getsize(f'{out}/{name}.w8') // 1000, 'KB of weights,', os.path.getsize(f'{out}/{name}.onnx') // 1000, 'KB of graph')


if __name__ == '__main__':
    pack(*sys.argv[1:4])
